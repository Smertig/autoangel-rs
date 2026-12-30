use super::{read_f32, read_u16, read_u32, read_version};
use crate::model::bindable;
use crate::model::common::{read_astring, read_count};
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, eyre};
use macro_rules_attribute::apply;
use miniz_oxide::inflate::decompress_to_vec_zlib_with_limit;
use std::f32::consts::TAU;

const TERRAIN_HEADER_SIZE: u64 = 140;
/// The loader that keeps blocks in separate `.t2bk` files; the only one maps use.
const SPLIT_LOADER: u32 = 1;

const HEIGHT_ZIP: u8 = 0x04;
const HEIGHT_DELTA: u8 = 0x08;
const NORMAL_ZIP: u8 = 0x10;
const NORMAL_ANGLES: u8 = 0x20;

const FLAG_NO_RENDER: u32 = 0x01;

/// General description of a terrain (`.trn2`).
#[apply(bindable)]
pub struct Terrain {
    /// Terrain size in meters; the terrain is centered on the origin.
    pub width: f32,
    pub length: f32,
    pub block_size: f32,
    /// Grid cells along a block's side; it has one more vertex than that.
    pub block_grid: usize,
    pub block_rows: usize,
    pub block_cols: usize,
    /// Sub-terrains are stored row by row, each in `<name>.t2bk`.
    pub sub_terrain_names: Vec<String>,
    /// Blocks along a sub-terrain's side.
    pub sub_terrain_blocks: usize,
    pub textures: Vec<String>,
}

impl Terrain {
    pub async fn parse<R: DataReader>(data: &DataSource<R>) -> Result<Self> {
        read_version(data, "trn2", *b"TRN2", 1..=1).await?;
        if data.size() < TERRAIN_HEADER_SIZE {
            eyre::bail!("trn2: truncated header");
        }
        let loader = read_u32(data, 76).await?;
        if loader != SPLIT_LOADER {
            eyre::bail!("trn2: unsupported terrain loader {loader}");
        }

        let block_grid = read_count(data, 20).await?;
        let sub_terrain_grid = read_count(data, 64).await?;
        if block_grid == 0 {
            eyre::bail!("trn2: empty blocks");
        }

        let num_textures = read_count(data, 36).await?;
        let textures_offset = read_u32(data, 72).await? as u64;
        let num_sub_terrains = read_count(data, 52).await?;
        // The loader section starts with the mask map size.
        let names_offset = read_u32(data, 80).await? as u64 + 4;

        Ok(Terrain {
            width: read_f32(data, 8).await?,
            length: read_f32(data, 12).await?,
            block_size: read_f32(data, 16).await?,
            block_grid,
            block_rows: read_count(data, 28).await?,
            block_cols: read_count(data, 32).await?,
            sub_terrain_names: read_strings(data, names_offset, num_sub_terrains).await?,
            sub_terrain_blocks: sub_terrain_grid / block_grid,
            textures: read_strings(data, textures_offset, num_textures).await?,
        })
    }
}

async fn read_strings<R: DataReader>(
    data: &DataSource<R>,
    mut offset: u64,
    count: usize,
) -> Result<Vec<String>> {
    let mut strings = Vec::new();
    for _ in 0..count {
        let (string, size) = read_astring(&data.get(offset..)?).await?;
        strings.push(string);
        offset += size;
    }
    Ok(strings)
}

/// Blocks of one sub-terrain (`.t2bk`), decoded one at a time.
pub struct TerrainBlocks<R: DataReader> {
    data: DataSource<R>,
    version: u32,
    compression: u8,
    offsets: Vec<u32>,
}

/// Vertices go row by row from the block's corner with the minimum X and
/// maximum Z; X grows along a row, Z decreases from row to row.
#[derive(Debug, Clone)]
pub struct TerrainBlock {
    /// Position in the whole terrain. Row 0 is at the maximum Z.
    pub row: u16,
    pub col: u16,
    /// Whether the game draws this block.
    pub visible: bool,
    /// Heights in meters.
    pub heights: Vec<f32>,
    pub normals: Vec<[f32; 3]>,
}

impl<R: DataReader> TerrainBlocks<R> {
    pub async fn open(data: DataSource<R>) -> Result<Self> {
        let version = read_version(&data, "t2bk", *b"TBKB", 1..=6).await?;
        let num_blocks = read_count(&data, 8).await?;
        let (compression, offsets_start) = match version {
            1 => (0, 12),
            2..5 => {
                let compressed = data.get_at(12, 1)?.to_bytes().await?[0] != 0;
                (
                    if compressed {
                        HEIGHT_ZIP | NORMAL_ZIP
                    } else {
                        0
                    },
                    16,
                )
            }
            _ => (data.get_at(12, 1)?.to_bytes().await?[0], 16),
        };

        let offsets = data
            .get_at(offsets_start, num_blocks as u64 * 4)?
            .to_bytes()
            .await?
            .as_chunks()
            .0
            .iter()
            .map(|&b| u32::from_le_bytes(b))
            .collect();
        Ok(Self {
            data,
            version,
            compression,
            offsets,
        })
    }

    pub fn len(&self) -> usize {
        self.offsets.len()
    }

    pub fn is_empty(&self) -> bool {
        self.offsets.is_empty()
    }

    /// `block_grid` is [`Terrain::block_grid`].
    pub async fn read(&self, index: usize, block_grid: usize) -> Result<TerrainBlock> {
        let offset = *self
            .offsets
            .get(index)
            .ok_or_else(|| eyre!("t2bk: no block {index}"))?;
        self.read_at(offset as u64, (block_grid + 1).pow(2))
            .await
            .wrap_err_with(|| format!("t2bk: block {index}"))
    }

    async fn read_at(&self, offset: u64, num_vertices: usize) -> Result<TerrainBlock> {
        let data = &self.data;
        let info_size = match self.version {
            1 => 16,
            2 => 24,
            3 => 28,
            4..6 => 32,
            _ => 36,
        };
        let (heights_size, normals_size) = if self.version == 1 {
            (num_vertices as u64 * 4, num_vertices as u64 * 12)
        } else {
            (
                read_u32(data, offset + 16).await? as u64,
                read_u32(data, offset + 20).await? as u64,
            )
        };
        let flags = if self.version < 6 {
            0
        } else {
            read_u32(data, offset + 32).await?
        };

        let heights = data.get_at(offset + info_size, heights_size)?;
        let normals = data.get_at(offset + info_size + heights_size, normals_size)?;
        Ok(TerrainBlock {
            row: read_u16(data, offset + 4).await?,
            col: read_u16(data, offset + 6).await?,
            visible: flags & FLAG_NO_RENDER == 0,
            heights: self
                .decode_heights(heights.to_bytes().await?, num_vertices)
                .wrap_err("Heights")?,
            normals: self
                .decode_normals(normals.to_bytes().await?, num_vertices)
                .wrap_err("Normals")?,
        })
    }

    fn decode_heights(&self, bytes: Vec<u8>, num_vertices: usize) -> Result<Vec<f32>> {
        let delta = self.compression & HEIGHT_DELTA != 0;
        let size = num_vertices * if delta { 2 } else { 4 } + if delta { 16 } else { 0 };
        let bytes = unpack(bytes, self.compression & HEIGHT_ZIP != 0, size)?;
        if !delta {
            return Ok(floats(&bytes));
        }

        // Version byte padded to 4, minimum, maximum, vertex count.
        let header = floats(&bytes[..16]);
        let (min, max) = (header[1], header[2]);
        let step = (max - min) / 32767.0;
        let mut level = 0i32;
        Ok(bytes[16..]
            .as_chunks()
            .0
            .iter()
            .map(|&b| {
                level += i16::from_le_bytes(b) as i32;
                min + level as f32 * step
            })
            .collect())
    }

    fn decode_normals(&self, bytes: Vec<u8>, num_vertices: usize) -> Result<Vec<[f32; 3]>> {
        let angles = self.compression & NORMAL_ANGLES != 0;
        let size = if angles {
            8 + num_vertices * 2
        } else {
            num_vertices * 12
        };
        let bytes = unpack(bytes, self.compression & NORMAL_ZIP != 0, size)?;
        if !angles {
            return Ok(floats(&bytes).as_chunks().0.to_vec());
        }

        // Skip the version byte padded to 4 and the vertex count.
        Ok(bytes[8..]
            .as_chunks()
            .0
            .iter()
            .map(|&[yaw, pitch]| {
                let (yaw_sin, yaw_cos) = (yaw as f32 / 256.0 * TAU).sin_cos();
                let (pitch_sin, pitch_cos) = (pitch as f32 / 256.0 * TAU).sin_cos();
                [pitch_sin * yaw_cos, pitch_cos, pitch_sin * yaw_sin]
            })
            .collect())
    }
}

fn unpack(bytes: Vec<u8>, zipped: bool, size: usize) -> Result<Vec<u8>> {
    let bytes = if zipped {
        decompress_to_vec_zlib_with_limit(&bytes, size)
            .map_err(|e| eyre!("Failed to decompress: {e}"))?
    } else {
        bytes
    };
    if bytes.len() != size {
        eyre::bail!("Expected {size} bytes, got {}", bytes.len());
    }
    Ok(bytes)
}

fn floats(bytes: &[u8]) -> Vec<f32> {
    let (chunks, _) = bytes.as_chunks();
    chunks.iter().map(|&b| f32::from_le_bytes(b)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use miniz_oxide::deflate::compress_to_vec_zlib;

    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    fn string(s: &str) -> Vec<u8> {
        [&(s.len() as u32).to_le_bytes(), s.as_bytes()].concat()
    }

    #[test]
    fn parses_description() {
        let f = f32::to_bits;
        let mut data = words(&[
            0x54524E32,
            1,
            f(2048.0),
            f(1024.0),
            f(64.0),
            32,
            512,
            16,
            32,
        ]);
        data.extend(words(&[2, 32, 4, 128, 2, 1, 2, 512, f(2.0), 140, 1, 0]));
        data.resize(TERRAIN_HEADER_SIZE as usize, 0);
        data.extend([string("a.dds"), string("b.dds")].concat());
        let loader_offset = data.len() as u32;
        data[80..84].copy_from_slice(&loader_offset.to_le_bytes());
        data.extend([words(&[64]), string("map_1"), string("map_2")].concat());

        let terrain =
            pollster::block_on(Terrain::parse(&DataSource::from_bytes(data.clone()))).unwrap();
        assert_eq!((terrain.width, terrain.length), (2048.0, 1024.0));
        assert_eq!((terrain.block_rows, terrain.block_cols), (16, 32));
        assert_eq!((terrain.block_grid, terrain.sub_terrain_blocks), (32, 16));
        assert_eq!(terrain.textures, ["a.dds", "b.dds"]);
        assert_eq!(terrain.sub_terrain_names, ["map_1", "map_2"]);

        data.truncate(loader_offset as usize + 10);
        assert!(pollster::block_on(Terrain::parse(&DataSource::from_bytes(data))).is_err());
    }

    /// A single block of 1×1 cells, so 4 vertices.
    fn block_file(version: u32, compression: u8, heights: &[u8], normals: &[u8]) -> Vec<u8> {
        let mut data = words(&[0x54424B42, version, 1]);
        if version >= 2 {
            data.extend([compression, 0xCC, 0xCC, 0xCC]);
        }
        data.extend(words(&[data.len() as u32 + 4]));
        data.extend(words(&[0, 3 | 5 << 16, 0, 0]));
        if version >= 2 {
            data.extend(words(&[heights.len() as u32, normals.len() as u32]));
            let extra: &[u32] = match version {
                2 => &[],
                3 => &[0],
                4 | 5 => &[0, 0],
                _ => &[0, 0, FLAG_NO_RENDER],
            };
            data.extend(words(extra));
        }
        [&data, heights, normals].concat()
    }

    fn read_block(data: Vec<u8>) -> Result<TerrainBlock> {
        pollster::block_on(async {
            let blocks = TerrainBlocks::open(DataSource::from_bytes(data)).await?;
            assert_eq!(blocks.len(), 1);
            blocks.read(0, 1).await
        })
    }

    #[test]
    fn reads_plain_and_zipped_blocks() {
        let heights = words(&[1.0f32, 2.0, 3.0, 4.0].map(f32::to_bits));
        let normals = words(&[0.0f32, 1.0, 0.0].map(f32::to_bits)).repeat(4);
        let zipped = [&heights, &normals].map(|b| compress_to_vec_zlib(b, 6));

        for version in 1..=6 {
            let block = read_block(block_file(version, 0, &heights, &normals)).unwrap();
            assert_eq!((block.row, block.col), (3, 5));
            assert_eq!(block.heights, [1.0, 2.0, 3.0, 4.0]);
            assert_eq!(block.normals, [[0.0, 1.0, 0.0]; 4]);
            assert_eq!(block.visible, version < 6);
        }
        for (version, compression) in [(2, 1), (4, 1), (5, HEIGHT_ZIP | NORMAL_ZIP)] {
            let file = block_file(version, compression, &zipped[0], &zipped[1]);
            let block = read_block(file).unwrap();
            assert_eq!(block.heights, [1.0, 2.0, 3.0, 4.0]);
            assert_eq!(block.normals, [[0.0, 1.0, 0.0]; 4]);
        }
    }

    #[test]
    fn reads_delta_heights_and_angle_normals() {
        let mut heights = words(&[1, 10.0f32.to_bits(), 20.0f32.to_bits(), 4]);
        heights.extend(
            [0i16, 32767, -32767, 0]
                .iter()
                .flat_map(|v| v.to_le_bytes()),
        );
        // Up, down, +X, +Z.
        let normals = [words(&[1, 4]), vec![0, 0, 0, 128, 0, 64, 64, 64]].concat();
        let zipped = [&heights, &normals].map(|b| compress_to_vec_zlib(b, 6));

        let packed = HEIGHT_DELTA | NORMAL_ANGLES;
        for file in [
            block_file(5, packed, &heights, &normals),
            block_file(6, packed | HEIGHT_ZIP | NORMAL_ZIP, &zipped[0], &zipped[1]),
        ] {
            let block = read_block(file).unwrap();
            for (actual, expected) in block.heights.iter().zip([10.0, 20.0, 10.0, 10.0]) {
                assert!((actual - expected).abs() < 1e-4);
            }
            let expected = [
                [0.0, 1.0, 0.0],
                [0.0, -1.0, 0.0],
                [1.0, 0.0, 0.0],
                [0.0, 0.0, 1.0],
            ];
            for (actual, expected) in block.normals.iter().zip(expected) {
                for (a, e) in actual.iter().zip(expected) {
                    assert!((a - e).abs() < 1e-6, "{actual:?} != {expected:?}");
                }
            }
        }
    }

    #[test]
    fn rejects_wrong_vertex_data_size() {
        assert!(read_block(block_file(5, 0, &[0; 12], &[0; 48])).is_err());
    }
}
