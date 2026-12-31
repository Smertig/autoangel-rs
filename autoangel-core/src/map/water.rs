use super::sub_terrain::SubTerrainData;
use super::{read_f32, read_u32};
use crate::model::bindable;
use crate::model::common::read_count;
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr};
use macro_rules_attribute::apply;

const CELL_VISIBLE: u8 = 0x01;

/// Water over square cells at one height. The ground hides it where it is higher.
#[apply(bindable)]
pub struct WaterArea {
    /// Y of the surface.
    pub height: f32,
    /// Corner with the minimum X and maximum Z.
    pub left: f32,
    pub top: f32,
    pub cell_size: f32,
    pub rows: usize,
    pub cols: usize,
    /// Which cells have water, row by row from the corner.
    pub cells: Vec<bool>,
}

/// Water in the data of one sub-terrain (`bsdata\<number>.dat`), found by the references
/// in `MapScene::waters`.
pub struct WaterAreas<R: DataReader> {
    file: SubTerrainData<R>,
}

impl<R: DataReader> WaterAreas<R> {
    pub async fn open(data: DataSource<R>) -> Result<Self> {
        let file = SubTerrainData::open(data).await?;
        Ok(Self { file })
    }

    /// Fails if the entry is not water: the file also keeps grass.
    pub async fn read(&self, index: usize) -> Result<WaterArea> {
        let offset = self.file.offset(index).await?;
        self.read_at(offset)
            .await
            .wrap_err_with(|| format!("bsdata: entry {index}"))
    }

    async fn read_at(&self, offset: u64) -> Result<WaterArea> {
        let data = &self.file.data;
        // In old versions the ID is followed by a color, which the game does not use. In new
        // ones colors and other parameters come between the size of the grid and its cells.
        let version = read_u32(data, offset).await?;
        let (height_at, grid_at, cells_at) = match version {
            0x1000_0000 => (8, 12, 36),
            0x1000_1000 => (12, 16, 40),
            0x1000_2000 => (12, 20, 44),
            0x1000_3000 => (12, 20, 45),
            1 => (8, 16, 104),
            2 => (8, 16, 108),
            3 => (8, 16, 116),
            4 | 0x1000_4000 => (8, 16, 124),
            _ => eyre::bail!("Not water or unsupported version 0x{version:08X}"),
        };
        let grid = offset + grid_at;
        let cols = read_count(data, grid).await?;
        let rows = read_count(data, grid + 4).await?;
        if cols == 0 || rows == 0 {
            // The other side could be of any size without going beyond the file.
            eyre::bail!("Empty grid of {cols}×{rows} cells");
        }
        let cell_size = read_f32(data, grid + 8).await?;
        let center_x = read_f32(data, grid + 12).await?;
        let center_z = read_f32(data, grid + 20).await?;
        let cells = data
            .get_at(offset + cells_at, cols as u64 * rows as u64)?
            .to_bytes()
            .await?;
        Ok(WaterArea {
            height: read_f32(data, offset + height_at).await?,
            left: center_x - cell_size * cols as f32 / 2.0,
            top: center_z + cell_size * rows as f32 / 2.0,
            cell_size,
            rows,
            cols,
            cells: cells
                .iter()
                .map(|flags| flags & CELL_VISIBLE != 0)
                .collect(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    /// Grass, then water of 3×2 cells of 10 meters.
    fn data_file(version: u32) -> Vec<u8> {
        let mut data = b"MOXB".to_vec();
        data.extend(words(&[2, 0, 0xF0]));
        let water = data.len() as u32;
        data.extend(words(&[version, 5]));
        let parameters = match version {
            1 => 64,
            2 => 68,
            3 => 76,
            4 | 0x1000_4000 => 84,
            _ => 0,
        };
        if version > 0x1000_0000 && parameters == 0 {
            data.extend(words(&[0xFFC0_C0C0]));
        }
        data.extend(words(&[216.5f32.to_bits()]));
        if version > 0x1000_1000 || parameters > 0 {
            data.extend(words(&[3.0f32.to_bits()]));
        }
        data.extend(words(&[3, 2]));
        data.extend(words(&[10.0f32, 100.0, 216.5, -50.0].map(f32::to_bits)));
        if version == 0x1000_3000 {
            data.push(1);
        }
        data.extend(vec![0xCC; parameters]);
        data.extend([1, 0, 3, 0, 2, 1]);
        data.extend(words(&[0, 12, water, 2]));
        data
    }

    fn read_area(data: Vec<u8>, index: usize) -> Result<WaterArea> {
        pollster::block_on(async {
            WaterAreas::open(DataSource::from_bytes(data))
                .await?
                .read(index)
                .await
        })
    }

    #[test]
    fn reads_water_of_every_version() {
        let old = [0x1000_0000, 0x1000_1000, 0x1000_2000, 0x1000_3000];
        for version in old.into_iter().chain([1, 2, 3, 4, 0x1000_4000]) {
            let area = read_area(data_file(version), 1).unwrap();
            assert_eq!(area.height, 216.5);
            assert_eq!((area.left, area.top), (85.0, -40.0));
            assert_eq!((area.rows, area.cols, area.cell_size), (2, 3, 10.0));
            assert_eq!(area.cells, [true, false, true, false, false, true]);
        }
    }

    #[test]
    fn rejects_other_entries_and_broken_files() {
        assert!(read_area(data_file(0x1000_3000), 0).is_err());
        assert!(read_area(data_file(0x1000_3000), 2).is_err());
        assert!(read_area(words(&[2]), 0).is_err());
        assert!(read_area(words(&[2, 9]), 0).is_err());
        assert!(read_area(vec![], 0).is_err());

        let mut huge = data_file(0x1000_3000);
        huge[16 + 20..][..8].copy_from_slice(&words(&[0x7FFF_FFFF; 2]));
        assert!(read_area(huge, 1).is_err());

        let mut empty = data_file(0x1000_3000);
        empty[16 + 20..][..8].copy_from_slice(&words(&[0x7FFF_FFFF, 0]));
        assert!(read_area(empty, 1).is_err());
    }
}
