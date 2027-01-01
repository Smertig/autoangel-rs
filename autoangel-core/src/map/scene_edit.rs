//! Changes of objects on a map. Everything else in the file stays as it is, byte for byte.

use super::scene::{
    AnimatedModel, BlockLayout, DATA_REF_SIZE, SCENE_HEADER_SIZE, read_animated_model, read_effect,
    read_scene_version, read_sound,
};
use super::{read_u32, read_vec3};
use crate::model::common::read_count;
use crate::util::data_source::{DataReader, DataSource};
use encoding::{EncoderTrap, Encoding, all::GBK};
use eyre::{Result, WrapErr, bail, eyre};
use std::collections::HashMap;
use std::ops::Range;

mod buildings;
pub use buildings::{
    BuildingEdit, BuildingEditResult, BuildingOrientation, EditedBmd, edit_buildings,
};

/// Offsets of the lists of tree and grass kinds, in the header.
const KIND_OFFSETS: [usize; 2] = [36, 40];
/// Offset of the number of animated models in a block.
const NUM_MODELS: u64 = 28;

/// Replacement of one list of records in a block.
struct BlockRecords {
    block: u64,
    range: Range<usize>,
    records: Vec<u8>,
    count: u32,
    changed: bool,
}

impl BlockRecords {
    fn add(&mut self, record: &[u8]) {
        self.records.extend(record);
        self.count += 1;
    }
}

/// Make a copy of an `.ecwld` that has `models` instead of its animated models.
///
/// Models are matched by `export_id`. Those that are not in `models` are removed, and those with
/// the ID 0 are added with new IDs, which grow in the order of `models`.
pub async fn replace_animated_models<R: DataReader>(
    ecwld: &DataSource<R>,
    models: &[AnimatedModel],
) -> Result<Vec<u8>> {
    let version = read_scene_version(ecwld).await?;
    let grid = BlockGrid::read(ecwld).await?;
    let bytes = ecwld.to_bytes().await?.to_vec();

    let mut wanted = HashMap::new();
    for model in models.iter().filter(|model| model.export_id != 0) {
        if wanted.insert(model.export_id, model).is_some() {
            bail!("Animated model {} is given twice", model.export_id);
        }
    }

    let mut max_id = 0;
    let mut blocks = Vec::new();
    let mut extents = Vec::new();
    // Models that are new in a block, by its index.
    let mut placed = Vec::new();
    for index in 0..grid.num_blocks {
        let layout = BlockLayout::read(ecwld, index as u64, version).await?;
        max_id = max_id.max(max_ref_id(ecwld, layout.waters, layout.effects).await?);
        let mut offset = layout.effects;
        for _ in 0..layout.num_effects {
            max_id = max_id.max(read_u32(ecwld, offset).await?);
            offset += read_effect(ecwld, offset, version).await?.1;
        }

        let models_start = offset;
        let mut block = BlockRecords {
            block: layout.start,
            range: 0..0,
            records: Vec::new(),
            count: 0,
            changed: false,
        };
        for _ in 0..layout.num_models {
            let (stored, size) = read_animated_model(ecwld, offset, version).await?;
            let record = offset as usize..(offset + size) as usize;
            offset += size;
            max_id = max_id.max(stored.export_id);
            match wanted.remove(&stored.export_id) {
                Some(model) if *model == stored => block.add(&bytes[record]),
                Some(model) => {
                    block.changed = true;
                    let record = write_animated_model(model, model.export_id, version)?;
                    match grid.block_at(model)? {
                        same if same == index => block.add(&record),
                        other => placed.push((other, record)),
                    }
                }
                None => block.changed = true,
            }
        }
        let models_end = offset;

        let refs_end = offset + (layout.num_critters + layout.num_routes) * DATA_REF_SIZE;
        max_id = max_id.max(max_ref_id(ecwld, offset, refs_end).await?);
        offset = refs_end;
        for _ in 0..layout.num_sounds {
            max_id = max_id.max(read_u32(ecwld, offset).await?);
            offset += read_sound(ecwld, offset, version).await?.1;
        }
        // Sizes come from counts, so nothing may have been read up to the end yet.
        if offset > bytes.len() as u64 {
            bail!("ecwld: block {index} goes past the end of the file");
        }
        block.range = models_start as usize..models_end as usize;
        blocks.push(block);
        extents.push((layout.start, offset));
    }
    check_extents(ecwld, extents).await?;
    if let Some(id) = wanted.keys().min() {
        bail!("There is no animated model {id} on the map");
    }

    for model in models.iter().filter(|model| model.export_id == 0) {
        max_id = max_id
            .checked_add(1)
            .ok_or_else(|| eyre!("No free IDs are left on the map"))?;
        let record = write_animated_model(model, max_id, version)?;
        placed.push((grid.block_at(model)?, record));
    }
    for (index, record) in placed {
        blocks[index].add(&record);
        blocks[index].changed = true;
    }

    write_blocks(bytes, blocks, NUM_MODELS)
}

/// Replace one list in each changed block and shift the file's block and kind offsets.
fn write_blocks(
    mut bytes: Vec<u8>,
    mut blocks: Vec<BlockRecords>,
    count_offset: u64,
) -> Result<Vec<u8>> {
    let num_blocks = blocks.len();
    blocks.retain(|block| block.changed);
    if blocks.is_empty() {
        return Ok(bytes);
    }
    // Blocks may be in any order in the file.
    blocks.sort_by_key(|block| block.range.start);

    let mut total_shift = 0;
    let shifts: Vec<_> = blocks
        .iter()
        .map(|block| {
            total_shift += block.records.len() as i64 - block.range.len() as i64;
            (block.range.end, total_shift)
        })
        .collect();
    let offsets = KIND_OFFSETS
        .into_iter()
        .chain((0..num_blocks).map(|index| SCENE_HEADER_SIZE as usize + index * 4));
    for at in offsets {
        let old = u32::from_le_bytes(bytes[at..at + 4].try_into()?) as usize;
        let preceding = shifts.partition_point(|&(end, _)| end <= old);
        let shift = preceding.checked_sub(1).map_or(0, |i| shifts[i].1);
        put_at(&mut bytes, at, u32::try_from(old as i64 + shift)?);
    }
    for block in &blocks {
        put_at(
            &mut bytes,
            (block.block + count_offset) as usize,
            block.count,
        );
    }

    let mut out = Vec::with_capacity(u32::try_from(bytes.len() as i64 + total_shift)? as usize);
    let mut copied = 0;
    for block in &blocks {
        out.extend(&bytes[copied..block.range.start]);
        out.extend(&block.records);
        copied = block.range.end;
    }
    out.extend(&bytes[copied..]);
    Ok(out)
}

/// Check that blocks, given by their starts and ends, share no bytes with each other, the
/// header or the lists of kinds: a change of one would break the other.
async fn check_extents<R: DataReader>(
    ecwld: &DataSource<R>,
    mut extents: Vec<(u64, u64)>,
) -> Result<()> {
    extents.sort_unstable();
    let mut end = SCENE_HEADER_SIZE + extents.len() as u64 * 4;
    for &(start, block_end) in &extents {
        if start < end {
            bail!("ecwld: the block at {start} overlaps other data");
        }
        end = block_end;
    }
    for at in KIND_OFFSETS {
        let kinds = read_u32(ecwld, at as u64).await? as u64;
        if extents
            .iter()
            .any(|&(start, end)| start <= kinds && kinds < end)
        {
            bail!("ecwld: the list of kinds at {kinds} overlaps a block");
        }
    }
    Ok(())
}

fn put_at(bytes: &mut [u8], offset: usize, value: u32) {
    bytes[offset..offset + 4].copy_from_slice(&value.to_le_bytes());
}

/// The maximum ID of the references between two offsets, or 0 if there are none.
async fn max_ref_id<R: DataReader>(ecwld: &DataSource<R>, start: u64, end: u64) -> Result<u32> {
    let mut max_id = 0;
    for reference in (start..end).step_by(DATA_REF_SIZE as usize) {
        max_id = max_id.max(read_u32(ecwld, reference).await?);
    }
    Ok(max_id)
}

fn write_animated_model(model: &AnimatedModel, export_id: u32, version: u32) -> Result<Vec<u8>> {
    check_animated_model(model, version)
        .wrap_err_with(|| format!("Animated model {}", model.model_path))?;
    let mut record = export_id.to_le_bytes().to_vec();
    for value in [model.pos, model.dir, model.up].as_flattened() {
        record.extend(value.to_le_bytes());
    }
    if version >= 17 {
        record.extend(model.scale.to_le_bytes());
    }
    for text in [&model.model_path, &model.action] {
        let text = GBK
            .encode(text, EncoderTrap::Strict)
            .map_err(|_| eyre!("“{text}” has characters that are not in GBK"))?;
        record.extend((text.len() as u32).to_le_bytes());
        record.extend(text);
    }
    Ok(record)
}

fn check_animated_model(model: &AnimatedModel, version: u32) -> Result<()> {
    if model.model_path.is_empty() {
        bail!("The path is empty");
    }
    let [dir, up] = [model.dir, model.up];
    let dot = |a: [f32; 3], b: [f32; 3]| a.iter().zip(b).map(|(a, b)| a * b).sum::<f32>();
    let is_near = |value: f32, expected: f32| (value - expected).abs() < 0.01;
    // Comparisons with NaN are false, so it does not pass either.
    if !(is_near(dot(dir, dir), 1.0) && is_near(dot(up, up), 1.0) && is_near(dot(dir, up), 0.0)) {
        bail!("Directions must be perpendicular and have the length of 1");
    }
    if !model.pos[1].is_finite() {
        bail!("The height is not a number");
    }
    if !(model.scale.is_finite() && model.scale > 0.0) {
        bail!("The scale must be above 0");
    }
    if version < 17 && model.scale != 1.0 {
        bail!("Maps of version {version} do not store the scale of models");
    }
    Ok(())
}

/// Scene blocks that cover the map, row by row from the corner with the minimum X and maximum Z.
struct BlockGrid {
    width: f64,
    length: f64,
    block_size: f64,
    num_blocks: usize,
    rows: usize,
    cols: usize,
}

impl BlockGrid {
    async fn read<R: DataReader>(ecwld: &DataSource<R>) -> Result<Self> {
        let [width, length, block_size] = read_vec3(ecwld, 8).await?.map(f64::from);
        let grid = Self {
            width,
            length,
            block_size,
            num_blocks: read_count(ecwld, 24).await?,
            rows: read_count(ecwld, 28).await?,
            cols: read_count(ecwld, 32).await?,
        };
        if Some(grid.num_blocks) != grid.rows.checked_mul(grid.cols) {
            bail!("ecwld: {} blocks do not make a grid", grid.num_blocks);
        }
        Ok(grid)
    }

    /// Index of the block that a model belongs to: the one with its position.
    fn block_at(&self, model: &AnimatedModel) -> Result<usize> {
        let [x, _, z] = model.pos.map(f64::from);
        // A block has its left and bottom edges, but not the other two.
        let col = ((x + self.width / 2.0) / self.block_size).floor();
        let row = ((self.length / 2.0 - z) / self.block_size).ceil() - 1.0;
        let is_inside = |value: f64, count: usize| value >= 0.0 && value < count as f64;
        if !is_inside(col, self.cols) || !is_inside(row, self.rows) {
            bail!("{} at {x}, {z} is outside of the map", model.model_path);
        }
        Ok(row as usize * self.cols + col as usize)
    }
}

#[cfg(test)]
mod tests {
    use super::super::scene::MapScene;
    use super::super::test_scene::scene_files;
    use super::*;

    const VERSIONS: [u32; 6] = [4, 5, 7, 9, 12, 17];

    fn replace(ecwld: &[u8], models: &[AnimatedModel]) -> Result<Vec<u8>> {
        let ecwld = DataSource::from_bytes(ecwld.to_vec());
        pollster::block_on(replace_animated_models(&ecwld, models))
    }

    fn parse(ecwld: &[u8], ecbsd: &[u8]) -> MapScene {
        pollster::block_on(MapScene::parse(
            &DataSource::from_bytes(ecwld.to_vec()),
            &DataSource::from_bytes(ecbsd.to_vec()),
        ))
        .unwrap()
    }

    /// Models of a scene and everything else in it.
    fn split(mut scene: MapScene) -> (Vec<AnimatedModel>, String) {
        let models = std::mem::take(&mut scene.animated_models);
        (models, format!("{scene:?}"))
    }

    fn lion(x: f32, z: f32) -> AnimatedModel {
        AnimatedModel {
            export_id: 0,
            model_path: "models\\狮子.ecm".into(),
            action: "站立".into(),
            pos: [x, 1.0, z],
            dir: [0.0, 0.0, 1.0],
            up: [0.0, 1.0, 0.0],
            scale: 1.0,
        }
    }

    /// A scene whose models have different IDs and are in the block of their position.
    fn scene(version: u32) -> (Vec<u8>, Vec<u8>, Vec<AnimatedModel>) {
        let (mut ecwld, ecbsd) = scene_files(version, 12);
        let mut id = 11u32;
        while let Some(at) = find_model(&ecwld, 11) {
            id += 10;
            put_at(&mut ecwld, at, id);
        }
        let (models, _) = split(parse(&ecwld, &ecbsd));
        (ecwld, ecbsd, models)
    }

    fn find_model(ecwld: &[u8], id: u32) -> Option<usize> {
        let record = [id.to_le_bytes(), 4f32.to_le_bytes(), 5f32.to_le_bytes()].concat();
        ecwld.windows(record.len()).position(|w| w == record)
    }

    #[test]
    fn changes_nothing_for_the_same_models() {
        for version in VERSIONS {
            let (ecwld, _, models) = scene(version);
            assert_eq!(replace(&ecwld, &models).unwrap(), ecwld);
        }
    }

    #[test]
    fn adds_models_and_removes_them_again() {
        for version in VERSIONS {
            let (ecwld, ecbsd, models) = scene(version);
            let wanted = [&models[..], &[lion(-10.0, 0.0), lion(10.0, 0.0)]].concat();
            let edited = replace(&ecwld, &wanted).unwrap();
            let (added, rest) = split(parse(&edited, &ecbsd));
            assert_eq!(rest, split(parse(&ecwld, &ecbsd)).1);
            // The first block had no models.
            assert_eq!(added[0].pos[0], -10.0);
            assert_eq!(added[1..3], models);
            assert_eq!(added[3].model_path, "models\\狮子.ecm");
            // The greatest ID of the scene is that of its zone.
            assert_eq!([added[0].export_id, added[3].export_id], [78, 79]);
            assert_eq!(replace(&edited, &models).unwrap(), ecwld);
        }
    }

    #[test]
    fn moves_models_between_blocks() {
        for version in VERSIONS {
            let (ecwld, ecbsd, mut models) = scene(version);
            models[0].pos[0] = -4.0;
            models[1].action = "turn".into();
            let edited = replace(&ecwld, &models).unwrap();
            let (moved, rest) = split(parse(&edited, &ecbsd));
            assert_eq!(moved, models);
            assert_eq!(rest, split(parse(&ecwld, &ecbsd)).1);
            let ecwld = DataSource::from_bytes(edited);
            for index in 0..2 {
                let block = pollster::block_on(BlockLayout::read(&ecwld, index, version)).unwrap();
                assert_eq!(block.num_models, 1);
            }
        }
    }

    #[test]
    fn puts_models_on_an_edge_in_one_block() {
        let grid = BlockGrid {
            width: 128.0,
            length: 128.0,
            block_size: 64.0,
            num_blocks: 4,
            rows: 2,
            cols: 2,
        };
        assert_eq!(grid.block_at(&lion(0.0, 0.0)).unwrap(), 1);
        assert_eq!(grid.block_at(&lion(-0.5, -0.5)).unwrap(), 2);
        assert_eq!(grid.block_at(&lion(-64.0, -64.0)).unwrap(), 2);
        for (x, z) in [(64.0, 0.0), (0.0, 64.0), (-65.0, 0.0), (f32::NAN, 0.0)] {
            assert!(grid.block_at(&lion(x, z)).is_err());
        }
    }

    #[test]
    fn rejects_broken_blocks() {
        let (ecwld, _, models) = scene(12);
        let table = SCENE_HEADER_SIZE as usize;
        let wanted = [&models[..], &[lion(-10.0, 0.0)]].concat();
        let error = |ecwld: &[u8]| format!("{:?}", replace(ecwld, &wanted).unwrap_err());

        // Both blocks are the second one, without models for the IDs to stay unique.
        let empty = replace(&ecwld, &[]).unwrap();
        let mut aliased = empty.clone();
        aliased.copy_within(table + 4..table + 8, table);
        let result = replace(&aliased, &[lion(-10.0, 0.0)]);
        assert!(format!("{:?}", result.unwrap_err()).contains("overlaps other data"));

        let mut inside = ecwld.clone();
        let first = u32::from_le_bytes(ecwld[table..table + 4].try_into().unwrap());
        put_at(&mut inside, KIND_OFFSETS[0], first + 4);
        assert!(error(&inside).contains("overlaps a block"));

        // The last block only promises trees.
        let mut cut = ecwld.clone();
        let at = cut.len() as u32;
        put_at(&mut cut, table + 4, at);
        cut.extend([0, 1000].map(u32::to_le_bytes).concat());
        cut.resize(at as usize + 44, 0);
        let result = replace(&cut, &[lion(10.0, 0.0)]);
        assert!(format!("{:?}", result.unwrap_err()).contains("past the end"));
    }

    #[test]
    fn rejects_models_that_cannot_be_stored() {
        let (ecwld, _, models) = scene(12);
        let error = |model: AnimatedModel| format!("{:?}", replace(&ecwld, &[model]).unwrap_err());
        let base = || lion(0.0, 0.0);
        let unknown = AnimatedModel {
            export_id: 5,
            ..base()
        };
        assert!(error(unknown).contains("no animated model 5"));
        let scaled = AnimatedModel {
            scale: 2.0,
            ..base()
        };
        assert!(error(scaled).contains("do not store the scale"));
        let tilted = AnimatedModel {
            up: [0.0, 1.0, 1.0],
            ..base()
        };
        assert!(error(tilted).contains("perpendicular"));
        let emoji = AnimatedModel {
            action: "🦁".into(),
            ..base()
        };
        assert!(error(emoji).contains("not in GBK"));
        let twice = [models[0].clone(), models[0].clone()];
        assert!(replace(&ecwld, &twice).is_err());
    }
}
