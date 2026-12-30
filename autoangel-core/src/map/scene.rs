use super::grass::{GrassArea, GrassCells, GrassKind, bitmap_size};
use super::{read_f32, read_u16, read_u32, read_vec3, read_version};
use crate::model::bindable;
use crate::model::common::{detect_moxb_offset, read_astring, read_count};
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, bail, eyre};
use macro_rules_attribute::apply;
use std::collections::{HashMap, HashSet};

const SCENE_HEADER_SIZE: u64 = 116;
/// `ECBSDFILEORNAMENT`: 3 × vec3 + 2 bools, padded to 4 bytes.
const ORNAMENT_SIZE: u64 = 40;
/// `ECWDFILEDATAREF`: export ID + offset in the `.ecbsd` file.
const DATA_REF_SIZE: u64 = 8;
/// `ECWDFILEGRASSTYPE`, followed by the path.
const GRASS_KIND_SIZE: u64 = 24;
/// `ECBSDFILEGRASS`, the part of a grass area that is the same in every version.
const GRASS_AREA_SIZE: u64 = 28;
/// `ECWDFILEECMODEL`: export ID + 3 × vec3, followed by the paths.
const ANIMATED_MODEL_SIZE: u64 = 40;
/// `ECBSDFILEHEADER`, followed by the names of sub-terrain data files.
const SHARED_HEADER_SIZE: u64 = 72;

/// Trees, buildings, water, grass, effects and animated models of a map and the scene blocks
/// buildings belong to (`.ecwld` with its `.ecbsd`).
#[apply(bindable)]
pub struct MapScene {
    pub version: u32,
    /// World size in meters; the world is centered on the origin.
    pub width: f32,
    pub length: f32,
    pub block_size: f32,
    pub block_rows: usize,
    pub block_cols: usize,
    pub blocks: Vec<SceneBlock>,
    /// Each building once, even if several blocks refer to it.
    pub buildings: Vec<Building>,
    pub tree_kinds: Vec<TreeKind>,
    /// Empty for files older than version 5, which don't store the height of trees.
    pub trees: Vec<Tree>,
    /// Each water area once. Scenes before version 7 kept water in the `.ecbsd` itself,
    /// which is not supported: the list is empty.
    pub waters: Vec<WaterRef>,
    pub grass_kinds: Vec<GrassKind>,
    /// Each area once.
    pub grasses: Vec<GrassArea>,
    pub effects: Vec<Effect>,
    pub animated_models: Vec<AnimatedModel>,
}

/// Where a water area is stored; `WaterAreas` reads it.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct WaterRef {
    /// Path relative to the map's folder, e.g. `BSData\1.dat`.
    pub file: String,
    pub index: usize,
}

#[apply(bindable)]
pub struct SceneBlock {
    /// Row 0 is at the maximum Z.
    pub row: u16,
    pub col: u16,
    /// Indices in `MapScene::buildings`.
    pub buildings: Vec<usize>,
}

#[apply(bindable)]
pub struct Building {
    pub export_id: u32,
    /// Same as the model's own position. The game draws the building with the
    /// transform of its `.bmd`; the direction stored here may differ and is unused.
    pub pos: [f32; 3],
    /// `.bmd` path relative to `LitModels\<map name>\`.
    pub model_path: String,
}

/// All trees of a kind look the same.
#[apply(bindable)]
pub struct TreeKind {
    /// `.spt` path from the root of the client.
    pub model_path: String,
    /// Texture of leaves and fronds, also from the root.
    pub texture_path: String,
}

#[apply(bindable)]
pub struct Tree {
    /// Index in `MapScene::tree_kinds`.
    pub kind: usize,
    pub pos: [f32; 3],
}

/// A `.gfx` effect: fire, smoke, a waterfall, etc.
#[apply(bindable)]
pub struct Effect {
    /// `.gfx` path relative to `gfx\`.
    pub gfx_path: String,
    pub pos: [f32; 3],
    /// Where the Z axis of the effect points.
    pub dir: [f32; 3],
    /// Where its Y axis points.
    pub up: [f32; 3],
    pub scale: f32,
    /// Multiplies the speed set in the file.
    pub speed: f32,
    /// Opacity, may be above 1.
    pub alpha: f32,
    /// When the game shows it: 0 is by day, 1 is at night, 2 is always.
    pub valid_time: u32,
}

/// A model with a skeleton: a windmill, a school of fish, etc.
#[apply(bindable)]
pub struct AnimatedModel {
    /// `.ecm` path from the root of the client.
    pub model_path: String,
    /// Combined action of the model that it plays. The game plays `休闲` when there is none.
    pub action: String,
    pub pos: [f32; 3],
    /// Where the Z axis of the model points.
    pub dir: [f32; 3],
    /// Where its Y axis points.
    pub up: [f32; 3],
}

impl MapScene {
    pub async fn parse<R: DataReader, S: DataReader>(
        ecwld: &DataSource<R>,
        ecbsd: &DataSource<S>,
    ) -> Result<Self> {
        // Before version 4 buildings were stored in the .ecwld itself.
        let version = read_version(ecwld, "ecwld", *b"ECWD", 4..=12).await?;
        // Offsets in the file count from its start, including the prefix.
        let shared_header = ecbsd.get(detect_moxb_offset(ecbsd).await?..)?;
        let shared_version = read_version(&shared_header, "ecbsd", *b"BSDF", 4..=12).await?;

        let mut data_files = Vec::new();
        if shared_version >= 7 {
            let mut offset = SHARED_HEADER_SIZE;
            for _ in 0..read_count(&shared_header, 8).await? {
                let (name, size) = read_astring(&shared_header.get(offset..)?).await?;
                data_files.push(name);
                offset += size;
            }
        }

        let num_blocks = read_count(ecwld, 24).await?;
        let made_by_editor = read_u32(ecwld, 52).await? == 0;
        let tree_size = if version < 5 { 12 } else { 16 };
        let tree_kinds = read_tree_kinds(ecwld).await?;
        let grass_kinds = read_grass_kinds(ecwld).await?;

        let mut blocks = Vec::new();
        let mut buildings = Vec::new();
        let mut trees = Vec::new();
        let mut index_by_id = HashMap::new();
        let mut waters = Vec::new();
        let mut water_ids = HashSet::new();
        let mut grasses = Vec::new();
        let mut grass_ids = HashSet::new();
        let mut effects = Vec::new();
        let mut animated_models = Vec::new();
        for i in 0..num_blocks as u64 {
            let block = read_u32(ecwld, SCENE_HEADER_SIZE + i * 4).await? as u64;
            let num_trees = read_count(ecwld, block + 4).await? as u64;
            let num_waters = read_count(ecwld, block + 8).await? as u64;
            let num_grasses = read_count(ecwld, block + 12).await? as u64;
            let num_buildings = read_count(ecwld, block + 16).await? as u64;
            let num_box_areas = read_count(ecwld, block + 20).await? as u64;
            let num_effects = read_count(ecwld, block + 24).await?;
            let num_models = read_count(ecwld, block + 28).await?;

            let info_size = match version {
                ..7 => 36,
                7..9 => 40,
                _ => 44,
            };
            let block_trees = block + info_size;
            if version >= 5 {
                for j in 0..num_trees {
                    let tree = block_trees + j * tree_size;
                    let kind = read_u32(ecwld, tree).await? as usize;
                    if kind >= tree_kinds.len() {
                        bail!("ecwld: tree of unknown kind {kind}");
                    }
                    trees.push(Tree {
                        kind,
                        pos: read_vec3(ecwld, tree + 4).await?,
                    });
                }
            }

            let water_refs = block_trees + num_trees * tree_size;
            if shared_version >= 7 {
                for (id, offset) in
                    read_new_refs(ecwld, water_refs, num_waters, &mut water_ids).await?
                {
                    let water = read_water_ref(ecbsd, offset, &data_files)
                        .await
                        .wrap_err_with(|| format!("Water {id}"))?;
                    waters.push(water);
                }
            }

            let building_refs = water_refs + num_waters * DATA_REF_SIZE;
            let mut block_buildings = Vec::new();
            for j in 0..num_buildings {
                let reference = building_refs + j * DATA_REF_SIZE;
                let export_id = read_u32(ecwld, reference).await?;
                let index = match index_by_id.get(&export_id) {
                    Some(&index) => index,
                    None => {
                        let offset = read_u32(ecwld, reference + 4).await? as u64;
                        let building =
                            read_building(ecbsd, offset, export_id, made_by_editor, shared_version)
                                .await
                                .wrap_err_with(|| format!("Building {export_id}"))?;
                        buildings.push(building);
                        index_by_id.insert(export_id, buildings.len() - 1);
                        buildings.len() - 1
                    }
                };
                block_buildings.push(index);
            }

            let grass_refs = building_refs + (num_buildings + num_box_areas) * DATA_REF_SIZE;
            for (id, offset) in
                read_new_refs(ecwld, grass_refs, num_grasses, &mut grass_ids).await?
            {
                let grass = read_grass_area(ecbsd, offset, shared_version, &data_files)
                    .await
                    .wrap_err_with(|| format!("Grass {id}"))?;
                if grass.kind >= grass_kinds.len() {
                    bail!("ecwld: grass of unknown kind {}", grass.kind);
                }
                grasses.push(grass);
            }

            let mut effect = grass_refs + num_grasses * DATA_REF_SIZE;
            for _ in 0..num_effects {
                let (parsed, size) = read_effect(ecwld, effect, version)
                    .await
                    .wrap_err_with(|| format!("Effect at {effect}"))?;
                effects.push(parsed);
                effect += size;
            }

            let mut model = effect;
            for _ in 0..num_models {
                let (parsed, size) = read_animated_model(ecwld, model)
                    .await
                    .wrap_err_with(|| format!("Animated model at {model}"))?;
                animated_models.push(parsed);
                model += size;
            }

            blocks.push(SceneBlock {
                row: read_u16(ecwld, block).await?,
                col: read_u16(ecwld, block + 2).await?,
                buildings: block_buildings,
            });
        }

        let [width, length, block_size] = read_vec3(ecwld, 8).await?;
        Ok(MapScene {
            version,
            width,
            length,
            block_size,
            block_rows: read_count(ecwld, 28).await?,
            block_cols: read_count(ecwld, 32).await?,
            blocks,
            buildings,
            tree_kinds,
            trees,
            waters,
            grass_kinds,
            grasses,
            effects,
            animated_models,
        })
    }
}

/// Read `count` references to objects in the `.ecbsd`: several blocks may refer to the same
/// one. Returns export IDs and offsets of those that are not in `seen` yet.
async fn read_new_refs<R: DataReader>(
    ecwld: &DataSource<R>,
    offset: u64,
    count: u64,
    seen: &mut HashSet<u32>,
) -> Result<Vec<(u32, u64)>> {
    let mut refs = Vec::new();
    for i in 0..count {
        let reference = offset + i * DATA_REF_SIZE;
        let id = read_u32(ecwld, reference).await?;
        if seen.insert(id) {
            refs.push((id, read_u32(ecwld, reference + 4).await? as u64));
        }
    }
    Ok(refs)
}

async fn read_water_ref<R: DataReader>(
    ecbsd: &DataSource<R>,
    offset: u64,
    data_files: &[String],
) -> Result<WaterRef> {
    let file = read_count(ecbsd, offset).await?;
    Ok(WaterRef {
        file: data_files
            .get(file)
            .ok_or_else(|| eyre!("No data file {file}"))?
            .clone(),
        index: read_count(ecbsd, offset + 4).await?,
    })
}

async fn read_tree_kinds<R: DataReader>(ecwld: &DataSource<R>) -> Result<Vec<TreeKind>> {
    let mut offset = read_u32(ecwld, 36).await? as u64;
    let mut kinds = Vec::new();
    for _ in 0..read_count(ecwld, 44).await? {
        let (model_path, size) = read_astring(&ecwld.get(offset..)?).await?;
        offset += size;
        let (texture_path, size) = read_astring(&ecwld.get(offset..)?).await?;
        offset += size;
        kinds.push(TreeKind {
            model_path,
            texture_path,
        });
    }
    Ok(kinds)
}

async fn read_grass_kinds<R: DataReader>(ecwld: &DataSource<R>) -> Result<Vec<GrassKind>> {
    let mut offset = read_u32(ecwld, 40).await? as u64;
    let mut kinds = Vec::new();
    for _ in 0..read_count(ecwld, 48).await? {
        let path = offset + GRASS_KIND_SIZE;
        let (model_path, path_size) = read_astring(&ecwld.get(path..)?).await?;
        kinds.push(GrassKind {
            model_path,
            scale: read_f32(ecwld, offset + 8).await?,
            scale_variation: read_f32(ecwld, offset + 12).await?,
            softness: read_f32(ecwld, offset + 16).await?,
            sight_range: read_f32(ecwld, offset + 20).await?,
        });
        offset = path + path_size;
    }
    Ok(kinds)
}

async fn read_grass_area<R: DataReader>(
    ecbsd: &DataSource<R>,
    offset: u64,
    shared_version: u32,
    data_files: &[String],
) -> Result<GrassArea> {
    let [center_x, _, center_z] = read_vec3(ecbsd, offset + 4).await?;
    let cell_size = read_f32(ecbsd, offset + 16).await?;
    let cols = read_count(ecbsd, offset + 20).await?;
    let rows = read_count(ecbsd, offset + 24).await?;
    if !cols.is_multiple_of(8) {
        bail!("Rows of {cols} cells do not take whole bytes");
    }
    let cells = offset + GRASS_AREA_SIZE;
    Ok(GrassArea {
        kind: read_count(ecbsd, offset).await?,
        left: center_x - cell_size * cols as f32 / 2.0,
        top: center_z + cell_size * rows as f32 / 2.0,
        cell_size,
        rows,
        cols,
        cells: if shared_version < 7 {
            let bits = ecbsd.get_at(cells, bitmap_size(rows, cols)?)?;
            GrassCells::Inline {
                bits: bits.to_bytes().await?,
            }
        } else {
            let WaterRef { file, index } = read_water_ref(ecbsd, cells, data_files).await?;
            GrassCells::Stored { file, index }
        },
    })
}

async fn read_building<R: DataReader>(
    ecbsd: &DataSource<R>,
    offset: u64,
    export_id: u32,
    made_by_editor: bool,
    shared_version: u32,
) -> Result<Building> {
    let (path, _) = read_astring(&ecbsd.get(offset + ORNAMENT_SIZE..)?).await?;
    // Older editor exports keep the source folder, which the game drops.
    let path = match path.rsplit_once('\\') {
        Some((_, name)) if made_by_editor && shared_version < 12 => name,
        _ => &path,
    };
    // Maps refer to the editor's .lmd models, the client ships them as .bmd.
    let stem = path.rsplit_once('.').map_or(path, |(stem, _)| stem);

    Ok(Building {
        export_id,
        pos: read_vec3(ecbsd, offset).await?,
        model_path: format!("{stem}.bmd"),
    })
}

/// Read an effect. Returns it and its size in the file.
async fn read_effect<R: DataReader>(
    ecwld: &DataSource<R>,
    offset: u64,
    version: u32,
) -> Result<(Effect, u64)> {
    // `ECWDFILEEFFECT` starts with an export ID and grows from version to version.
    let size = match version {
        ..6 => 44,
        6..8 => 48,
        8..12 => 52,
        _ => 60,
    };
    let (gfx_path, path_size) = read_astring(&ecwld.get(offset + size..)?).await?;
    let effect = Effect {
        gfx_path,
        scale: read_f32(ecwld, offset + 4).await?,
        pos: read_vec3(ecwld, offset + 8).await?,
        dir: read_vec3(ecwld, offset + 20).await?,
        up: read_vec3(ecwld, offset + 32).await?,
        speed: match version {
            ..6 => 1.0,
            _ => read_f32(ecwld, offset + 44).await?,
        },
        valid_time: match version {
            ..8 => 2,
            _ => read_u32(ecwld, offset + 48).await?,
        },
        alpha: match version {
            ..12 => 1.0,
            _ => read_f32(ecwld, offset + 52).await?,
        },
    };
    Ok((effect, size + path_size))
}

/// Read an animated model. Returns it and its size in the file.
async fn read_animated_model<R: DataReader>(
    ecwld: &DataSource<R>,
    offset: u64,
) -> Result<(AnimatedModel, u64)> {
    let paths = offset + ANIMATED_MODEL_SIZE;
    let (model_path, path_size) = read_astring(&ecwld.get(paths..)?).await?;
    let (action, action_size) = read_astring(&ecwld.get(paths + path_size..)?).await?;
    let model = AnimatedModel {
        model_path,
        action,
        pos: read_vec3(ecwld, offset + 4).await?,
        dir: read_vec3(ecwld, offset + 16).await?,
        up: read_vec3(ecwld, offset + 28).await?,
    };
    Ok((model, ANIMATED_MODEL_SIZE + path_size + action_size))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn put(buf: &mut Vec<u8>, values: &[u32]) {
        buf.extend(values.iter().flat_map(|v| v.to_le_bytes()));
    }

    fn building_record(x: f32, path: &str) -> Vec<u8> {
        let mut buf = vec![];
        let floats = [x, 2.0, 3.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0f32];
        put(&mut buf, &floats.map(f32::to_bits));
        buf.extend([1, 1, 0xCC, 0xCC]); // flags + padding
        put(&mut buf, &[path.len() as u32]);
        buf.extend(path.as_bytes());
        buf
    }

    fn effect_record(version: u32, path: &str) -> Vec<u8> {
        let mut buf = vec![];
        put(&mut buf, &[9]);
        let floats = [1.5, 1.0, 2.0, 3.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0f32];
        put(&mut buf, &floats.map(f32::to_bits));
        // Speed, time, opacity, then a flag with padding.
        let rest = [0.5f32.to_bits(), 1, 0.25f32.to_bits(), 0xCCCCCC01];
        let own = match version {
            ..6 => 0,
            6..8 => 1,
            8..12 => 2,
            _ => 4,
        };
        put(&mut buf, &rest[..own]);
        put(&mut buf, &[path.len() as u32]);
        buf.extend(path.as_bytes());
        buf
    }

    fn animated_model_record(path: &str, action: &str) -> Vec<u8> {
        let mut buf = vec![];
        put(&mut buf, &[11]);
        let floats = [4.0, 5.0, 6.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0f32];
        put(&mut buf, &floats.map(f32::to_bits));
        for text in [path, action] {
            put(&mut buf, &[text.len() as u32]);
            buf.extend(text.as_bytes());
        }
        buf
    }

    const TREE_PATHS: [&str; 4] = [
        "trees\\a.spt",
        "trees\\a.dds",
        "trees\\b.spt",
        "trees\\b.dds",
    ];
    const GRASS_PATHS: [&str; 2] = ["grasses\\a.mox", "grasses\\b.mox"];
    const GRASS_CELLS: [u8; 64] = [0x5A; 64];

    /// Two blocks: the first has a tree, water 5 and building 7, the second water 5,
    /// buildings 7 and 8, a box area, grass 6 twice, effects and animated models.
    fn scene_files(version: u32, shared_version: u32) -> (Vec<u8>, Vec<u8>) {
        // Newer files have the prefix.
        let mut ecbsd = if shared_version < 12 {
            vec![]
        } else {
            b"MOXB".to_vec()
        };
        put(&mut ecbsd, &[0x42534446, shared_version]);
        if shared_version >= 7 {
            put(&mut ecbsd, &[2]);
            put(&mut ecbsd, &[0; 15]);
            for name in ["BSData\\1.dat", "BSData\\2.dat"] {
                put(&mut ecbsd, &[name.len() as u32]);
                ecbsd.extend(name.as_bytes());
            }
        }
        let water = ecbsd.len() as u32;
        put(&mut ecbsd, &[1, 34]);
        let first = ecbsd.len() as u32;
        ecbsd.extend(building_record(10.0, "LitModels\\a01\\one.lmd"));
        let second = ecbsd.len() as u32;
        ecbsd.extend(building_record(20.0, "two.lmd"));
        let grass = ecbsd.len() as u32;
        put(&mut ecbsd, &[1]);
        put(&mut ecbsd, &[100.0f32, 0.0, -50.0, 0.5].map(f32::to_bits));
        put(&mut ecbsd, &[16, 32]);
        if shared_version < 7 {
            ecbsd.extend(GRASS_CELLS);
        } else {
            put(&mut ecbsd, &[0, 3]);
        }

        let extra_counts = match version {
            4..7 => 4,
            7..9 => 5,
            _ => 6,
        };
        let tree_words = if version < 5 { 3 } else { 4 };
        let block = |col: u32, trees: u32, waters: u32, refs: &[[u32; 2]], effects: &[&str]| {
            let (grasses, box_areas) = if effects.is_empty() { (0, 0) } else { (2, 1) };
            let num_effects = effects.len() as u32;
            let mut buf = vec![];
            put(&mut buf, &[col << 16, trees, waters, grasses]);
            put(&mut buf, &[refs.len() as u32, box_areas, num_effects]);
            // Animated models come with effects here.
            put(&mut buf, &[num_effects]);
            put(&mut buf, &vec![0; extra_counts - 3]);
            for _ in 0..trees {
                let words = [1, 5.0f32.to_bits(), 6.0f32.to_bits(), 7.0f32.to_bits()];
                put(&mut buf, &words[..tree_words]);
            }
            put(&mut buf, &[5, water].repeat(waters as usize));
            put(&mut buf, refs.as_flattened());
            put(&mut buf, &[77, 0].repeat(box_areas as usize));
            put(&mut buf, &[6, grass].repeat(grasses as usize));
            for path in effects {
                buf.extend(effect_record(version, path));
            }
            for action in ["spin", ""].iter().take(effects.len()) {
                buf.extend(animated_model_record("models\\mill.ecm", action));
            }
            buf
        };
        let blocks = [
            block(0, 1, 1, &[[7, first]], &[]),
            block(
                1,
                0,
                1,
                &[[7, first], [8, second]],
                &["fire.gfx", "town\\smoke.gfx"],
            ),
        ];

        let mut ecwld = vec![];
        put(&mut ecwld, &[0x45435744, version]);
        put(&mut ecwld, &[128.0f32, 64.0, 64.0].map(f32::to_bits));
        let start = SCENE_HEADER_SIZE as u32 + 8;
        let kinds = start + blocks.concat().len() as u32;
        let tree_kinds: usize = TREE_PATHS.iter().map(|path| 4 + path.len()).sum();
        let grass_kinds = kinds + tree_kinds as u32;
        put(
            &mut ecwld,
            &[
                32,
                2,
                1,
                2,
                kinds,
                grass_kinds,
                2,
                GRASS_PATHS.len() as u32,
                0,
            ],
        );
        ecwld.resize(SCENE_HEADER_SIZE as usize, 0);
        put(&mut ecwld, &[start, start + blocks[0].len() as u32]);
        ecwld.extend(blocks.concat());
        for path in TREE_PATHS {
            put(&mut ecwld, &[path.len() as u32]);
            ecwld.extend(path.as_bytes());
        }
        for path in GRASS_PATHS {
            // Flags of transparency come first.
            put(&mut ecwld, &[0xCCCCCC00, 84]);
            put(&mut ecwld, &[1.5f32, 0.25, 0.75, 50.0].map(f32::to_bits));
            put(&mut ecwld, &[path.len() as u32]);
            ecwld.extend(path.as_bytes());
        }
        (ecwld, ecbsd)
    }

    fn parse((ecwld, ecbsd): (Vec<u8>, Vec<u8>)) -> Result<MapScene> {
        pollster::block_on(MapScene::parse(
            &DataSource::from_bytes(ecwld),
            &DataSource::from_bytes(ecbsd),
        ))
    }

    #[test]
    fn parses_buildings_of_every_block_layout() {
        for version in [4, 5, 7, 9, 12] {
            let scene = parse(scene_files(version, 8)).unwrap();
            assert_eq!((scene.block_rows, scene.block_cols), (1, 2));
            assert_eq!(scene.block_size, 64.0);
            assert_eq!(scene.blocks[1].col, 1);
            assert_eq!(scene.blocks[0].buildings, [0]);
            assert_eq!(scene.blocks[1].buildings, [0, 1]);
            assert_eq!(scene.buildings.len(), 2);
            assert_eq!(scene.buildings[1].pos, [20.0, 2.0, 3.0]);
        }
    }

    #[test]
    fn finds_water_in_data_files() {
        let water = WaterRef {
            file: "BSData\\2.dat".into(),
            index: 34,
        };
        assert_eq!(parse(scene_files(12, 7)).unwrap().waters, [water]);
        assert!(parse(scene_files(12, 6)).unwrap().waters.is_empty());
    }

    #[test]
    fn parses_trees() {
        for version in [5, 12] {
            let scene = parse(scene_files(version, 8)).unwrap();
            assert_eq!(scene.tree_kinds.len(), 2);
            assert_eq!(scene.trees.len(), 1);
            assert_eq!(scene.trees[0].pos, [5.0, 6.0, 7.0]);
            let kind = &scene.tree_kinds[scene.trees[0].kind];
            assert_eq!(kind.model_path, "trees\\b.spt");
            assert_eq!(kind.texture_path, "trees\\b.dds");
        }
        assert!(parse(scene_files(4, 8)).unwrap().trees.is_empty());
    }

    #[test]
    fn parses_grass_of_every_version() {
        for version in [4, 5, 7, 9, 12] {
            let scene = parse(scene_files(version, 8)).unwrap();
            assert_eq!(scene.grass_kinds.len(), 2);
            let area = GrassArea {
                kind: 1,
                left: 96.0,
                top: -42.0,
                cell_size: 0.5,
                rows: 32,
                cols: 16,
                cells: GrassCells::Stored {
                    file: "BSData\\1.dat".into(),
                    index: 3,
                },
            };
            assert_eq!(scene.grasses, [area]);
            let kind = GrassKind {
                model_path: "grasses\\b.mox".into(),
                scale: 1.5,
                scale_variation: 0.25,
                softness: 0.75,
                sight_range: 50.0,
            };
            assert_eq!(scene.grass_kinds[1], kind);
        }
    }

    #[test]
    fn old_scenes_keep_cells_of_grass_themselves() {
        let bits = GRASS_CELLS.to_vec();
        for shared_version in [4, 6] {
            let scene = parse(scene_files(12, shared_version)).unwrap();
            assert_eq!(scene.grasses.len(), 1);
            assert_eq!(
                scene.grasses[0].cells,
                GrassCells::Inline { bits: bits.clone() }
            );
        }
    }

    #[test]
    fn rejects_grass_of_unknown_kinds() {
        let (mut ecwld, ecbsd) = scene_files(12, 12);
        ecwld[48] = 1;
        assert!(parse((ecwld, ecbsd)).is_err());
    }

    #[test]
    fn parses_effects_of_every_version() {
        for (version, speed, valid_time, alpha) in [
            (5, 1.0, 2, 1.0),
            (7, 0.5, 2, 1.0),
            (11, 0.5, 1, 1.0),
            (12, 0.5, 1, 0.25),
        ] {
            let effects = parse(scene_files(version, 8)).unwrap().effects;
            assert_eq!(effects.len(), 2);
            assert_eq!(effects[0].gfx_path, "fire.gfx");
            let effect = &effects[1];
            assert_eq!(effect.gfx_path, "town\\smoke.gfx");
            assert_eq!(effect.pos, [1.0, 2.0, 3.0]);
            assert_eq!(effect.dir, [0.0, 0.0, 1.0]);
            assert_eq!(effect.up, [0.0, 1.0, 0.0]);
            assert_eq!((effect.scale, effect.speed), (1.5, speed));
            assert_eq!((effect.valid_time, effect.alpha), (valid_time, alpha));
        }
    }

    #[test]
    fn parses_animated_models_after_effects_of_every_version() {
        for version in [4, 5, 7, 9, 12] {
            let models = parse(scene_files(version, 8)).unwrap().animated_models;
            let actions: Vec<_> = models.iter().map(|m| m.action.as_str()).collect();
            assert_eq!(actions, ["spin", ""]);
            for model in &models {
                assert_eq!(model.model_path, "models\\mill.ecm");
                assert_eq!(model.pos, [4.0, 5.0, 6.0]);
                assert_eq!(model.dir, [1.0, 0.0, 0.0]);
                assert_eq!(model.up, [0.0, 1.0, 0.0]);
            }
        }
    }

    #[test]
    fn rejects_trees_of_unknown_kinds() {
        let (mut ecwld, ecbsd) = scene_files(12, 12);
        ecwld[44] = 1;
        assert!(parse((ecwld, ecbsd)).is_err());
    }

    #[test]
    fn model_path_keeps_folders_since_version_12() {
        let old = parse(scene_files(12, 11)).unwrap();
        assert_eq!(old.buildings[0].model_path, "one.bmd");
        let new = parse(scene_files(12, 12)).unwrap();
        assert_eq!(new.buildings[0].model_path, "LitModels\\a01\\one.bmd");
    }

    #[test]
    fn rejects_other_files_and_versions() {
        let (ecwld, ecbsd) = scene_files(12, 12);
        assert!(parse((ecbsd.clone(), ecbsd)).is_err());
        assert!(parse((ecwld, vec![])).is_err());
        assert!(parse(scene_files(13, 12)).is_err());
    }
}
