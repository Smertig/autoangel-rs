use super::{read_f32, read_u32, read_version, square, unpack};
use crate::model::bindable;
use crate::model::common::read_count;
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, eyre};
use macro_rules_attribute::apply;

const LAYER_SIZE: u64 = 28;
const AREA_LAYER_SIZE: u64 = 12;
const LIGHT_MAP_DDS: u32 = 0x01;

/// A texture spread over the ground.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct GroundLayer {
    /// Index in the `textures` of the terrain.
    pub texture: usize,
    /// Plane the texture is projected on: 0 is YZ (U along Z), 1 is XZ, 2 is XY. In newer
    /// clients 3 is all of them, blended by where the ground faces.
    pub projection: u8,
    /// Texture repeats per meter.
    pub u_scale: f32,
    pub v_scale: f32,
}

/// Textures of one mask area, from the bottom one up.
#[derive(Debug, Clone)]
pub struct GroundArea {
    pub layers: Vec<GroundLayer>,
    /// Opacity of each layer over the previous ones, a square image row by row from the
    /// maximum Z. Empty for the first layer, which covers everything.
    pub masks: Vec<Vec<u8>>,
}

struct MaskedLayer {
    layer: GroundLayer,
    mask_size: usize,
}

/// Texture masks of one sub-terrain (`.t2mk`), decoded one mask area at a time.
pub struct GroundMasks<R: DataReader> {
    data: DataSource<R>,
    compressed: bool,
    offsets: Vec<u32>,
    layers: Vec<MaskedLayer>,
}

impl<R: DataReader> GroundMasks<R> {
    pub async fn open(data: DataSource<R>) -> Result<Self> {
        read_version(&data, "t2mk", *b"TMKB", 2..=2).await?;
        let num_areas = read_count(&data, 8).await?;
        let num_layers = read_count(&data, 12).await?;
        let compressed = data.get_at(16, 1)?.to_bytes().await?[0] != 0;
        let offsets = read_offsets(&data, 20, num_areas).await?;

        let mut layers = Vec::new();
        for i in 0..num_layers as u64 {
            let at = 20 + num_areas as u64 * 4 + i * LAYER_SIZE;
            layers.push(MaskedLayer {
                layer: GroundLayer {
                    texture: read_count(&data, at).await?,
                    projection: data.get_at(at + 12, 1)?.to_bytes().await?[0],
                    u_scale: read_f32(&data, at + 16).await?,
                    v_scale: read_f32(&data, at + 20).await?,
                },
                mask_size: read_count(&data, at + 8).await?,
            });
        }
        Ok(Self {
            data,
            compressed,
            offsets,
            layers,
        })
    }

    /// Areas go row by row within the sub-terrain.
    pub async fn read(&self, index: usize) -> Result<GroundArea> {
        let offset = *self
            .offsets
            .get(index)
            .ok_or_else(|| eyre!("t2mk: no mask area {index}"))?;
        self.read_at(offset as u64)
            .await
            .wrap_err_with(|| format!("t2mk: mask area {index}"))
    }

    async fn read_at(&self, offset: u64) -> Result<GroundArea> {
        let data = &self.data;
        let mut area = GroundArea {
            layers: Vec::new(),
            masks: Vec::new(),
        };
        for i in 0..read_count(data, offset).await? as u64 {
            let at = offset + 4 + i * AREA_LAYER_SIZE;
            let index = read_count(data, at).await?;
            let MaskedLayer { layer, mask_size } = self
                .layers
                .get(index)
                .ok_or_else(|| eyre!("No layer {index}"))?;
            area.masks.push(if i == 0 {
                Vec::new()
            } else {
                let start = read_u32(data, at + 4).await? as u64;
                let size = square(*mask_size)?;
                let stored = if self.compressed {
                    read_u32(data, at + 8).await? as u64
                } else {
                    size as u64
                };
                let bytes = data.get_at(start, stored)?.to_bytes().await?;
                unpack(bytes, self.compressed, size).wrap_err("Mask")?
            });
            area.layers.push(layer.clone());
        }
        Ok(area)
    }
}

/// Baked light of one sub-terrain (`.t2lm` for day, `.t2lm1` for night).
pub struct GroundLightMaps<R: DataReader> {
    data: DataSource<R>,
    offsets: Vec<u32>,
    size: u64,
    /// Pixels on each side of an image that belong to the neighboring mask areas.
    pub border: usize,
}

impl<R: DataReader> GroundLightMaps<R> {
    pub async fn open(data: DataSource<R>) -> Result<Self> {
        let version = read_version(&data, "t2lm", *b"T2LM", 2..=3).await?;
        let num_areas = read_count(&data, 8).await?;
        if read_u32(&data, 16).await? & LIGHT_MAP_DDS == 0 {
            eyre::bail!("t2lm: only DDS light maps are supported");
        }
        Ok(Self {
            size: read_u32(&data, 20).await? as u64,
            border: if version < 3 { 0 } else { 16 },
            offsets: read_offsets(&data, 24, num_areas).await?,
            data,
        })
    }

    /// The DDS image of a mask area with the `border` around it; its color times two multiplies the ground's.
    pub async fn read(&self, index: usize) -> Result<Vec<u8>> {
        let offset = *self
            .offsets
            .get(index)
            .ok_or_else(|| eyre!("t2lm: no mask area {index}"))?;
        self.data.get_at(offset as u64, self.size)?.to_bytes().await
    }
}

async fn read_offsets<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
    count: usize,
) -> Result<Vec<u32>> {
    let bytes = data.get_at(start, count as u64 * 4)?.to_bytes().await?;
    let (chunks, _) = bytes.as_chunks();
    Ok(chunks.iter().map(|&b| u32::from_le_bytes(b)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use miniz_oxide::deflate::compress_to_vec_zlib;

    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    /// One area with two layers and a 2×2 mask.
    fn mask_file(compressed: bool, mask: &[u8]) -> Vec<u8> {
        let f = f32::to_bits;
        let mut data = words(&[0x544D4B42, 2, 1, 2, compressed as u32, 80]);
        data.extend(words(&[7, 0, 0, 1, f(0.1), f(0.2), 0]));
        data.extend(words(&[3, 0, 2, 0xCCCC_CC02, f(0.5), f(0.5), 0]));
        assert_eq!(data.len(), 80);
        data.extend(words(&[2, 0, 0, 0, 1, 108, mask.len() as u32]));
        [&data, mask].concat()
    }

    fn read_area(data: Vec<u8>) -> Result<GroundArea> {
        pollster::block_on(async {
            let masks = GroundMasks::open(DataSource::from_bytes(data)).await?;
            assert!(masks.read(1).await.is_err());
            masks.read(0).await
        })
    }

    #[test]
    fn reads_layers_and_masks() {
        let mask = [0, 85, 170, 255];
        for file in [
            mask_file(false, &mask),
            mask_file(true, &compress_to_vec_zlib(&mask, 6)),
        ] {
            let area = read_area(file).unwrap();
            assert_eq!(area.layers[0].texture, 7);
            assert_eq!(area.layers[0].projection, 1);
            assert_eq!(area.layers[1].texture, 3);
            assert_eq!(area.layers[1].projection, 2);
            assert_eq!((area.layers[0].u_scale, area.layers[0].v_scale), (0.1, 0.2));
            assert!(area.masks[0].is_empty());
            assert_eq!(area.masks[1], mask);
        }
    }

    #[test]
    fn rejects_wrong_mask_size() {
        assert!(read_area(mask_file(true, &compress_to_vec_zlib(&[0; 5], 6))).is_err());
    }

    #[test]
    fn rejects_mask_size_that_overflows() {
        let mut file = mask_file(true, &compress_to_vec_zlib(&[], 6));
        file[24 + 28 + 8..][..4].copy_from_slice(&0x1_0000u32.to_le_bytes());
        let error = read_area(file).unwrap_err();
        assert!(format!("{error:#}").contains("too large"), "{error:#}");
    }

    #[test]
    fn reads_light_maps() {
        let mut data = words(&[0x54324C4D, 2, 2, 128, 1, 4, 36, 32]);
        data.extend(b"oneDtwoD");
        for (version, border) in [(2, 0), (3, 16)] {
            data[4] = version;
            let source = DataSource::from_bytes(data.clone());
            let maps = pollster::block_on(GroundLightMaps::open(source)).unwrap();
            assert_eq!(maps.border, border);
            assert_eq!(pollster::block_on(maps.read(0)).unwrap(), b"twoD");
            assert_eq!(pollster::block_on(maps.read(1)).unwrap(), b"oneD");
        }

        data[16] = 0;
        assert!(pollster::block_on(GroundLightMaps::open(DataSource::from_bytes(data))).is_err());
    }
}
