use super::sub_terrain::SubTerrainData;
use super::{read_u32, unpack};
use crate::model::bindable;
use crate::model::common::detect_moxb_offset;
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, eyre};
use macro_rules_attribute::apply;

/// `ECWDDTFILECHUNK`: size in the file and unpacked size.
const CHUNK_HEADER_SIZE: u64 = 8;

/// Tufts of a kind look the same but for their size.
///
/// The game ignores the transparency settings that follow in the file: a texel is drawn
/// when its opacity is above 84/255.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct GrassKind {
    /// `.mox` path from the root of the client.
    pub model_path: String,
    pub scale: f32,
    /// How much the scale of a tuft may differ, as a part of `scale`.
    pub scale_variation: f32,
    /// How far wind bends the tufts.
    pub softness: f32,
    /// Opacity falls to zero at this distance from the camera, in meters.
    pub sight_range: f32,
}

/// Square cells, some of which have a tuft of grass each.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct GrassArea {
    /// Index in `MapScene::grass_kinds`.
    pub kind: usize,
    /// Corner with the minimum X and maximum Z.
    pub left: f32,
    pub top: f32,
    pub cell_size: f32,
    pub rows: usize,
    /// Divisible by 8.
    pub cols: usize,
    pub cells: GrassCells,
}

/// Which cells have grass: a bit for each, row by row from the corner, starting from the
/// highest bit of a byte.
#[apply(bindable)]
#[derive(PartialEq)]
pub enum GrassCells {
    /// `GrassAreas` reads them.
    Stored {
        /// Path relative to the map's folder, e.g. `BSData\1.dat`.
        file: String,
        index: usize,
    },
    /// In scenes before version 7.
    Inline { bits: Vec<u8> },
}

/// Grass in the data of one sub-terrain (`bsdata\<number>.dat`).
pub struct GrassAreas<R: DataReader> {
    file: SubTerrainData<R>,
    has_chunks: bool,
    zipped: bool,
}

impl<R: DataReader> GrassAreas<R> {
    pub async fn open(data: DataSource<R>) -> Result<Self> {
        let file = SubTerrainData::open(data).await?;
        let header = detect_moxb_offset(&file.data).await?;
        let has_chunks = read_u32(&file.data, header).await? >= 2;
        let zipped = has_chunks && file.data.get_at(header + 4, 1)?.as_le::<u8>().await? != 0;
        Ok(Self {
            file,
            has_chunks,
            zipped,
        })
    }

    /// Read cells of an area by the `index` in its `GrassCells`. Fails if the entry does
    /// not have as many cells, so it is something else.
    pub async fn read(&self, index: usize, rows: usize, cols: usize) -> Result<Vec<u8>> {
        let offset = self.file.offset(index).await?;
        self.read_at(offset, bitmap_size(rows, cols)?)
            .await
            .wrap_err_with(|| format!("bsdata: entry {index}"))
    }

    async fn read_at(&self, offset: u64, size: u64) -> Result<Vec<u8>> {
        let data = &self.file.data;
        let (start, stored_size) = if self.has_chunks {
            let unpacked_size = read_u32(data, offset + 4).await? as u64;
            if unpacked_size != size {
                eyre::bail!("Not grass of {size} bytes");
            }
            let stored_size = read_u32(data, offset).await? as u64;
            (offset + CHUNK_HEADER_SIZE, stored_size)
        } else {
            (offset, size)
        };
        let bytes = data.get_at(start, stored_size)?.to_bytes().await?;
        unpack(bytes, self.zipped, size as usize)
    }
}

/// Size of a map of cells in bytes.
pub(super) fn bitmap_size(rows: usize, cols: usize) -> Result<u64> {
    (rows as u64)
        .checked_mul(cols as u64 / 8)
        .ok_or_else(|| eyre!("Too many cells: {rows} x {cols}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use miniz_oxide::deflate::compress_to_vec_zlib;

    const CELLS: [u8; 4] = [0b1000_0000, 0b0000_0001, 0, 0xFF];

    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    /// Two rows of 16 cells after an entry of water.
    fn data_file(version: u32, zipped: bool) -> Vec<u8> {
        let mut data = b"MOXB".to_vec();
        data.extend(words(&[version]));
        if version > 1 {
            data.extend(words(&[0xCCCC_CC00 | zipped as u32]));
        }
        let water = data.len() as u32;
        data.extend(words(&[0x1000_2000, 3]));
        let grass = data.len() as u32;
        let stored = if zipped {
            compress_to_vec_zlib(&CELLS, 6)
        } else {
            CELLS.to_vec()
        };
        if version > 1 {
            data.extend(words(&[stored.len() as u32, 4]));
        }
        data.extend(stored);
        data.extend(words(&[water, grass, 2]));
        data
    }

    fn read_cells(data: Vec<u8>, index: usize, rows: usize) -> Result<Vec<u8>> {
        pollster::block_on(async {
            GrassAreas::open(DataSource::from_bytes(data))
                .await?
                .read(index, rows, 16)
                .await
        })
    }

    #[test]
    fn reads_cells_of_every_version() {
        for (version, zipped) in [(1, false), (2, false), (2, true)] {
            assert_eq!(read_cells(data_file(version, zipped), 1, 2).unwrap(), CELLS);
        }
    }

    #[test]
    fn rejects_other_entries_and_broken_files() {
        assert!(read_cells(data_file(2, true), 0, 2).is_err());
        assert!(read_cells(data_file(2, true), 1, 3).is_err());
        assert!(read_cells(data_file(2, true), 2, 2).is_err());
        assert!(read_cells(data_file(1, false), 1, 0x7FFF_FFFF).is_err());
        assert!(read_cells(data_file(2, true), 1, usize::MAX / 2 + 1).is_err());
        assert!(read_cells(words(&[3, 0]), 0, 2).is_err());

        let mut broken = data_file(2, true);
        broken[28] ^= 0xFF;
        assert!(read_cells(broken, 1, 2).is_err());
    }
}
