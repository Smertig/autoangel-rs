use super::critters::{CritterGroup, Route, read_critter_group, read_route};
use super::grass::{GrassArea, GrassCells, GrassKind, bitmap_size};
use super::zone::{Zone, read_zone};
use super::{read_f32, read_u16, read_u32, read_vec3, read_version};
use crate::model::bindable;
use crate::model::common::{detect_moxb_offset, read_astring, read_count};
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, bail, eyre};
use macro_rules_attribute::apply;
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::ops::Range;

pub(super) const SCENE_HEADER_SIZE: u64 = 116;
/// `ECBSDFILEORNAMENT`: 3 × vec3 + 2 bools, padded to 4 bytes.
pub(super) const ORNAMENT_SIZE: u64 = 40;
/// `ECWDFILEDATAREF`: export ID + offset in the `.ecbsd` file.
pub(super) const DATA_REF_SIZE: u64 = 8;
/// `ECWDFILEGRASSTYPE`, followed by the path.
const GRASS_KIND_SIZE: u64 = 24;
/// `ECBSDFILEGRASS`, the part of a grass area that is the same in every version.
const GRASS_AREA_SIZE: u64 = 28;
/// `ECBSDFILEHEADER`, followed by the names of sub-terrain data files.
const SHARED_HEADER_SIZE: u64 = 72;

/// Everything placed on a map, its zones and the scene blocks buildings belong to (`.ecwld`
/// with its `.ecbsd`).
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
    /// Each zone once.
    pub zones: Vec<Zone>,
    /// Each group once.
    pub critters: Vec<CritterGroup>,
    /// Each route once.
    pub routes: Vec<Route>,
    pub sounds: Vec<Sound>,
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
    /// Position in the map record. The game draws the building at its `.bmd` position.
    pub pos: [f32; 3],
    /// `.bmd` path relative to `LitModels\<map name>\`.
    pub model_path: String,
    pub reflect: bool,
    pub refract: bool,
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
#[derive(PartialEq, Deserialize)]
#[cfg_attr(feature = "wasm", tsify(from_wasm_abi))]
pub struct Effect {
    /// Unique among all objects of the map.
    pub export_id: u32,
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
    /// Flag of the scene editor for turning the effect off far away.
    pub attenuation: bool,
}

/// A model with a skeleton: a windmill, a school of fish, etc.
#[apply(bindable)]
#[derive(PartialEq, Deserialize)]
#[cfg_attr(feature = "wasm", tsify(from_wasm_abi))]
pub struct AnimatedModel {
    /// Unique among all objects of the map.
    pub export_id: u32,
    /// `.ecm` path from the root of the client.
    pub model_path: String,
    /// Combined action of the model that it plays. The game plays `休闲` when there is none.
    pub action: String,
    pub pos: [f32; 3],
    /// Where the Z axis of the model points.
    pub dir: [f32; 3],
    /// Where its Y axis points.
    pub up: [f32; 3],
    pub scale: f32,
}

/// A sound that comes from a point.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct Sound {
    /// Path relative to `sfx\`.
    pub path: String,
    pub pos: [f32; 3],
    /// Between these distances it fades out, in meters.
    pub min_distance: f32,
    pub max_distance: f32,
    pub group: i32,
    /// When the game plays it: 0 is by day, 1 is at night, 2 is always.
    pub valid_time: u32,
}

impl MapScene {
    pub async fn parse<R: DataReader, S: DataReader>(
        ecwld: &DataSource<R>,
        ecbsd: &DataSource<S>,
    ) -> Result<Self> {
        let version = read_scene_version(ecwld).await?;
        let (shared_version, data_files, _) = read_shared_header(ecbsd).await?;

        let num_blocks = read_count(ecwld, 24).await?;
        let made_by_editor = read_u32(ecwld, 52).await? == 0;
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
        let mut zones = Vec::new();
        let mut zone_ids = HashSet::new();
        let mut critters = Vec::new();
        let mut critter_ids = HashSet::new();
        let mut routes = Vec::new();
        let mut route_ids = HashSet::new();
        let mut route_by_id = HashMap::new();
        let mut sounds = Vec::new();
        for i in 0..num_blocks as u64 {
            let block = BlockLayout::read(ecwld, i, version).await?;
            if version >= 5 {
                for j in 0..block.num_trees {
                    let tree = block.trees + j * tree_size(version);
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

            if shared_version >= 7 {
                for (id, offset) in
                    read_new_refs(ecwld, block.waters.clone(), &mut water_ids).await?
                {
                    let water = read_water_ref(ecbsd, offset, &data_files)
                        .await
                        .wrap_err_with(|| format!("Water {id}"))?;
                    waters.push(water);
                }
            }

            let mut block_buildings = Vec::new();
            for at in block.buildings.clone().step_by(DATA_REF_SIZE as usize) {
                let (export_id, offset) = read_data_ref(ecwld, at).await?;
                let index = match index_by_id.get(&export_id) {
                    Some(&index) => index,
                    None => {
                        let (building, _) = read_building(
                            ecbsd,
                            offset.into(),
                            export_id,
                            made_by_editor,
                            shared_version,
                        )
                        .await
                        .wrap_err_with(|| format!("Building {export_id}"))?;
                        buildings.push(building);
                        index_by_id.insert(export_id, buildings.len() - 1);
                        buildings.len() - 1
                    }
                };
                block_buildings.push(index);
            }

            for (id, offset) in read_new_refs(ecwld, block.zones.clone(), &mut zone_ids).await? {
                let zone = read_zone(ecbsd, offset, shared_version)
                    .await
                    .wrap_err_with(|| format!("Zone {id}"))?;
                zones.push(zone);
            }

            for (id, offset) in read_new_refs(ecwld, block.grasses.clone(), &mut grass_ids).await? {
                let grass = read_grass_area(ecbsd, offset, shared_version, &data_files)
                    .await
                    .wrap_err_with(|| format!("Grass {id}"))?;
                if grass.kind >= grass_kinds.len() {
                    bail!("ecwld: grass of unknown kind {}", grass.kind);
                }
                grasses.push(grass);
            }

            let tail = block.read_tail(ecwld, version).await?;
            effects.extend(tail.effects.into_iter().map(|(_, effect)| effect));
            animated_models.extend(tail.models.into_iter().map(|(_, model)| model));

            for (id, offset) in read_new_refs(ecwld, tail.critters, &mut critter_ids).await? {
                let critter = read_critter_group(ecbsd, offset, shared_version)
                    .await
                    .wrap_err_with(|| format!("Critters {id}"))?;
                critters.push(critter);
            }

            for (id, offset) in read_new_refs(ecwld, tail.routes, &mut route_ids).await? {
                let route = read_route(ecbsd, offset)
                    .await
                    .wrap_err_with(|| format!("Route {id}"))?;
                route_by_id.insert(id, routes.len());
                routes.push(route);
            }

            sounds.extend(tail.sounds.into_iter().map(|(_, sound)| sound));

            blocks.push(SceneBlock {
                row: block.row,
                col: block.col,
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
            zones,
            critters: critters
                .into_iter()
                .map(|(group, route_id)| CritterGroup {
                    route: route_id.and_then(|id| route_by_id.get(&id).copied()),
                    ..group
                })
                .collect(),
            routes,
            sounds,
        })
    }
}

/// Before version 4 buildings were stored in the `.ecwld` itself.
pub(super) async fn read_scene_version<R: DataReader>(ecwld: &DataSource<R>) -> Result<u32> {
    read_version(ecwld, "ecwld", *b"ECWD", 4..=17).await
}

/// Shared file version, BSData paths and the first offset after the header.
pub(super) async fn read_shared_header<R: DataReader>(
    ecbsd: &DataSource<R>,
) -> Result<(u32, Vec<String>, u64)> {
    let prefix = detect_moxb_offset(ecbsd).await?;
    let header = ecbsd.get(prefix..)?;
    let version = read_version(&header, "ecbsd", *b"BSDF", 4..=18).await?;
    let mut files = Vec::new();
    let mut end = SHARED_HEADER_SIZE;
    if version >= 7 {
        for _ in 0..read_count(&header, 8).await? {
            let (path, size) = read_astring(&header.get(end..)?).await?;
            files.push(path);
            end += size;
        }
    }
    Ok((version, files, prefix + end))
}

/// Read each building once, in block order, from the two map files.
pub async fn read_buildings<R: DataReader, S: DataReader>(
    ecwld: &DataSource<R>,
    ecbsd: &DataSource<S>,
) -> Result<Vec<Building>> {
    let version = read_scene_version(ecwld).await?;
    let (shared_version, _, _) = read_shared_header(ecbsd).await?;
    let made_by_editor = read_u32(ecwld, 52).await? == 0;
    let mut offsets = HashMap::new();
    let mut buildings = Vec::new();
    for i in 0..read_count(ecwld, 24).await? as u64 {
        let block = BlockLayout::read(ecwld, i, version).await?;
        for at in block.buildings.step_by(DATA_REF_SIZE as usize) {
            let (id, offset) = read_data_ref(ecwld, at).await?;
            if let Some(old) = offsets.insert(id, offset) {
                if offset != old {
                    bail!("Building {id} has conflicting offsets");
                }
                continue;
            }
            let (building, _) =
                read_building(ecbsd, offset.into(), id, made_by_editor, shared_version)
                    .await
                    .wrap_err_with(|| format!("Building {id}"))?;
            buildings.push(building);
        }
    }
    Ok(buildings)
}

/// Where the data of a block is in the `.ecwld`. Effects, models, critters, routes and sounds
/// follow each other, and only reading them tells where the next ones start.
pub(super) struct BlockLayout {
    pub start: u64,
    pub row: u16,
    pub col: u16,
    pub num_trees: u64,
    num_effects: u64,
    pub num_models: u64,
    num_critters: u64,
    num_routes: u64,
    num_sounds: u64,
    pub trees: u64,
    pub waters: Range<u64>,
    pub buildings: Range<u64>,
    pub zones: Range<u64>,
    pub grasses: Range<u64>,
    effects: u64,
}

impl BlockLayout {
    pub async fn read<R: DataReader>(
        ecwld: &DataSource<R>,
        index: u64,
        version: u32,
    ) -> Result<Self> {
        let start = read_u32(ecwld, SCENE_HEADER_SIZE + index * 4).await? as u64;
        let count =
            async |offset| Ok::<_, eyre::Report>(read_count(ecwld, start + offset).await? as u64);
        let num_trees = count(4).await?;
        let num_waters = count(8).await?;
        let num_grasses = count(12).await?;
        let num_buildings = count(16).await?;
        let num_zones = count(20).await?;

        let info_size = match version {
            ..7 => 36,
            7..9 => 40,
            _ => 44,
        };
        let trees = start + info_size;
        let waters = trees + num_trees * tree_size(version);
        let buildings = waters + num_waters * DATA_REF_SIZE;
        let zones = buildings + num_buildings * DATA_REF_SIZE;
        let grasses = zones + num_zones * DATA_REF_SIZE;
        let effects = grasses + num_grasses * DATA_REF_SIZE;
        Ok(Self {
            start,
            row: read_u16(ecwld, start).await?,
            col: read_u16(ecwld, start + 2).await?,
            num_trees,
            num_effects: count(24).await?,
            num_models: count(28).await?,
            num_critters: count(32).await?,
            num_routes: if version < 7 { 0 } else { count(36).await? },
            num_sounds: if version < 9 { 0 } else { count(40).await? },
            trees,
            waters: waters..buildings,
            buildings: buildings..zones,
            zones: zones..grasses,
            grasses: grasses..effects,
            effects,
        })
    }

    /// Decode the inline objects and locate the references between them.
    pub async fn read_tail<R: DataReader>(
        &self,
        ecwld: &DataSource<R>,
        version: u32,
    ) -> Result<BlockTail> {
        let mut at = self.effects;
        let mut effects = Vec::new();
        for _ in 0..self.num_effects {
            let (effect, size) = read_effect(ecwld, at, version)
                .await
                .wrap_err_with(|| format!("Effect at {at}"))?;
            effects.push((at as usize..(at + size) as usize, effect));
            at += size;
        }

        let models_start = at;
        let mut models = Vec::new();
        for _ in 0..self.num_models {
            let (model, size) = read_animated_model(ecwld, at, version)
                .await
                .wrap_err_with(|| format!("Animated model at {at}"))?;
            models.push((at as usize..(at + size) as usize, model));
            at += size;
        }

        let model_bytes = models_start as usize..at as usize;
        let critters = at..at + self.num_critters * DATA_REF_SIZE;
        let routes = critters.end..critters.end + self.num_routes * DATA_REF_SIZE;
        at = routes.end;
        let mut sounds = Vec::new();
        for _ in 0..self.num_sounds {
            let (sound, size) = read_sound(ecwld, at, version)
                .await
                .wrap_err_with(|| format!("Sound at {at}"))?;
            sounds.push((read_u32(ecwld, at).await?, sound));
            at += size;
        }
        Ok(BlockTail {
            effects,
            effect_bytes: self.effects as usize..models_start as usize,
            models,
            model_bytes,
            critters,
            routes,
            sounds,
            end: at,
        })
    }
}

pub(super) struct BlockTail {
    pub effects: Vec<(Range<usize>, Effect)>,
    pub effect_bytes: Range<usize>,
    pub models: Vec<(Range<usize>, AnimatedModel)>,
    pub model_bytes: Range<usize>,
    pub critters: Range<u64>,
    pub routes: Range<u64>,
    pub sounds: Vec<(u32, Sound)>,
    pub end: u64,
}

impl BlockTail {
    pub fn inline_ids(&self) -> impl Iterator<Item = u32> + '_ {
        self.effects
            .iter()
            .map(|(_, effect)| effect.export_id)
            .chain(self.models.iter().map(|(_, model)| model.export_id))
            .chain(self.sounds.iter().map(|(id, _)| *id))
    }
}

fn tree_size(version: u32) -> u64 {
    if version < 5 { 12 } else { 16 }
}

/// Read an export ID and its offset in the shared file.
pub(super) async fn read_data_ref<R: DataReader>(
    ecwld: &DataSource<R>,
    at: u64,
) -> Result<(u32, u32)> {
    let fields = ecwld.get_at(at, DATA_REF_SIZE)?.as_le::<u64>().await?;
    Ok((fields as u32, (fields >> 32) as u32))
}

/// Several blocks may refer to a shared object. Return each one once.
async fn read_new_refs<R: DataReader>(
    ecwld: &DataSource<R>,
    range: Range<u64>,
    seen: &mut HashSet<u32>,
) -> Result<Vec<(u32, u64)>> {
    let mut refs = Vec::new();
    for at in range.step_by(DATA_REF_SIZE as usize) {
        let (id, offset) = read_data_ref(ecwld, at).await?;
        if seen.insert(id) {
            refs.push((id, offset.into()));
        }
    }
    Ok(refs)
}

pub(super) async fn read_water_ref<R: DataReader>(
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

pub(super) async fn read_tree_kinds<R: DataReader>(ecwld: &DataSource<R>) -> Result<Vec<TreeKind>> {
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

pub(super) async fn read_grass_kinds<R: DataReader>(
    ecwld: &DataSource<R>,
) -> Result<Vec<GrassKind>> {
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

pub(super) async fn read_grass_area<R: DataReader>(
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

pub(super) async fn read_building<R: DataReader>(
    ecbsd: &DataSource<R>,
    offset: u64,
    export_id: u32,
    made_by_editor: bool,
    shared_version: u32,
) -> Result<(Building, u64)> {
    let (path, path_size) = read_astring(&ecbsd.get(offset + ORNAMENT_SIZE..)?).await?;
    // Since version 12 the client keeps the stored folders and appends the entire path
    // to the map's folder in LitModels. Older editor exports lose the source folders.
    let path = match path.rsplit_once('\\') {
        Some((_, name)) if made_by_editor && shared_version < 12 => name,
        _ => &path,
    };
    // Maps refer to the editor's .lmd models, the client ships them as .bmd.
    let stem = path.rsplit_once('.').map_or(path, |(stem, _)| stem);

    let flags = ecbsd.get_at(offset + 36, 2)?.as_le::<u16>().await?;
    Ok((
        Building {
            export_id,
            pos: read_vec3(ecbsd, offset).await?,
            model_path: format!("{stem}.bmd"),
            reflect: flags & 0xFF != 0,
            refract: flags >> 8 != 0,
        },
        ORNAMENT_SIZE + path_size,
    ))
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
        export_id: read_u32(ecwld, offset).await?,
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
        attenuation: match version {
            ..12 => true,
            _ => ecwld.get_at(offset + 56, 1)?.as_le::<u8>().await? != 0,
        },
    };
    Ok((effect, size + path_size))
}

/// Read an animated model. Returns it and its size in the file.
async fn read_animated_model<R: DataReader>(
    ecwld: &DataSource<R>,
    offset: u64,
    version: u32,
) -> Result<(AnimatedModel, u64)> {
    // `ECWDFILEECMODEL` starts with an export ID.
    let size = if version < 17 { 40 } else { 44 };
    let paths = offset + size;
    let (model_path, path_size) = read_astring(&ecwld.get(paths..)?).await?;
    let (action, action_size) = read_astring(&ecwld.get(paths + path_size..)?).await?;
    let model = AnimatedModel {
        export_id: read_u32(ecwld, offset).await?,
        model_path,
        action,
        pos: read_vec3(ecwld, offset + 4).await?,
        dir: read_vec3(ecwld, offset + 16).await?,
        up: read_vec3(ecwld, offset + 28).await?,
        scale: match version {
            ..17 => 1.0,
            _ => read_f32(ecwld, offset + 40).await?,
        },
    };
    Ok((model, size + path_size + action_size))
}

/// Read a sound. Returns it and its size in the file.
async fn read_sound<R: DataReader>(
    ecwld: &DataSource<R>,
    offset: u64,
    version: u32,
) -> Result<(Sound, u64)> {
    // `ECWDFILESOUND` starts with an export ID.
    let size = if version < 10 { 28 } else { 32 };
    let (path, path_size) = read_astring(&ecwld.get(offset + size..)?).await?;
    let sound = Sound {
        path,
        pos: read_vec3(ecwld, offset + 4).await?,
        min_distance: read_f32(ecwld, offset + 16).await?,
        max_distance: read_f32(ecwld, offset + 20).await?,
        group: read_u32(ecwld, offset + 24).await? as i32,
        valid_time: match version {
            ..10 => 2,
            _ => read_u32(ecwld, offset + 28).await?,
        },
    };
    Ok((sound, size + path_size))
}

#[cfg(test)]
mod tests {
    use super::super::test_scene::{GRASS_CELLS, scene_files};
    use super::*;

    fn parse((ecwld, ecbsd): (Vec<u8>, Vec<u8>)) -> Result<MapScene> {
        pollster::block_on(MapScene::parse(
            &DataSource::from_bytes(ecwld),
            &DataSource::from_bytes(ecbsd),
        ))
    }

    #[test]
    fn parses_buildings_of_every_block_layout() {
        for version in [4, 5, 7, 9, 12, 17] {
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
        for version in [4, 5, 7, 9, 12, 17] {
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
            assert_eq!(effect.export_id, 9);
            assert_eq!(effect.gfx_path, "town\\smoke.gfx");
            assert_eq!(effect.pos, [1.0, 2.0, 3.0]);
            assert_eq!(effect.dir, [0.0, 0.0, 1.0]);
            assert_eq!(effect.up, [0.0, 1.0, 0.0]);
            assert_eq!((effect.scale, effect.speed), (1.5, speed));
            assert_eq!((effect.valid_time, effect.alpha), (valid_time, alpha));
            assert!(effect.attenuation);
        }
    }

    #[test]
    fn parses_animated_models_after_effects_of_every_version() {
        for version in [4, 5, 7, 9, 12, 17] {
            let models = parse(scene_files(version, 8)).unwrap().animated_models;
            let actions: Vec<_> = models.iter().map(|m| m.action.as_str()).collect();
            assert_eq!(actions, ["spin", ""]);
            for model in &models {
                assert_eq!(model.model_path, "models\\mill.ecm");
                assert_eq!(model.pos, [4.0, 5.0, 6.0]);
                assert_eq!(model.dir, [1.0, 0.0, 0.0]);
                assert_eq!(model.up, [0.0, 1.0, 0.0]);
                assert_eq!(model.scale, if version < 17 { 1.0 } else { 2.5 });
            }
        }
    }

    #[test]
    fn parses_what_follows_models_of_every_version() {
        for (version, route) in [
            (4, None),
            (5, None),
            (7, Some(0)),
            (9, Some(0)),
            (12, Some(0)),
        ] {
            let scene = parse(scene_files(version, 8)).unwrap();
            let group = CritterGroup {
                kind: 4,
                model_path: "eagle.smd".into(),
                count: 6,
                behavior: 1,
                pos: [1.0, 2.0, 3.0],
                radius: 25.0,
                route,
                speed: 0.5,
            };
            assert_eq!(scene.critters, [group]);
            assert_eq!(scene.routes.len(), route.iter().count());
            let sound = |valid_time| Sound {
                path: "wind.wav".into(),
                pos: [1.0, 2.0, 3.0],
                min_distance: 5.0,
                max_distance: 50.0,
                group: 4,
                valid_time,
            };
            match version {
                ..9 => assert!(scene.sounds.is_empty()),
                9 => assert_eq!(scene.sounds, [sound(2)]),
                _ => assert_eq!(scene.sounds, [sound(1)]),
            }
        }
    }

    #[test]
    fn parses_shared_objects_of_every_version() {
        for shared_version in 4..=12 {
            let scene = parse(scene_files(12, shared_version)).unwrap();
            assert_eq!(scene.zones.len(), 1);
            assert!(scene.zones[0].is_default);
            let (route, speed) = match shared_version {
                4 => (None, 0.0),
                _ => (Some(0), 0.5),
            };
            assert_eq!(
                (scene.critters[0].route, scene.critters[0].speed),
                (route, speed)
            );
            assert_eq!(scene.critters[0].model_path, "eagle.smd");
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
    fn parses_scenes_of_newer_clients() {
        for version in 13..=17 {
            for shared_version in 13..=18 {
                let scene = parse(scene_files(version, shared_version)).unwrap();
                assert_eq!(scene.zones.len(), 1);
                assert_eq!(scene.buildings.len(), 2);
                assert_eq!(scene.sounds.len(), 1);
            }
        }
    }

    #[test]
    fn rejects_other_files_and_versions() {
        let (ecwld, ecbsd) = scene_files(12, 12);
        assert!(parse((ecbsd.clone(), ecbsd)).is_err());
        assert!(parse((ecwld, vec![])).is_err());
        assert!(parse(scene_files(18, 12)).is_err());
        assert!(parse(scene_files(17, 19)).is_err());
    }
}
