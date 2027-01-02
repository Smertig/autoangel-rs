use super::{BlockGrid, BlockRecords, KIND_OFFSETS, check_extents, put_at, write_blocks};
use crate::map::critters::{read_critter_group, read_route};
use crate::map::read_u32;
use crate::map::scene::{
    BlockLayout, DATA_REF_SIZE, ORNAMENT_SIZE, SCENE_HEADER_SIZE, read_building, read_data_ref,
    read_grass_area, read_grass_kinds, read_scene_version, read_shared_header, read_tree_kinds,
    read_water_ref,
};
use crate::map::zone::read_zone;
pub use crate::model::bmd_edit::BuildingOrientation;
use crate::model::bmd_edit::{BmdTransform, TransformedBmd, transform_bmd};
use crate::model::common::{detect_moxb_offset, read_count};
use crate::pck::package::FileEntry;
use crate::util::data_source::{DataReader, DataSource};
use encoding::{EncoderTrap, Encoding, all::GBK};
use eyre::{Result, WrapErr, bail, eyre};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::ops::Range;

const VERSION: u32 = 12;
const NUM_BUILDINGS: u64 = 16;

/// One change relative to the input map. Each existing ID may be changed once.
#[derive(Clone)]
#[cfg_attr(feature = "wasm", derive(serde::Deserialize, tsify_next::Tsify))]
#[cfg_attr(feature = "wasm", tsify(from_wasm_abi))]
#[cfg_attr(feature = "wasm", serde(tag = "type", rename_all = "lowercase"))]
pub enum BuildingEdit {
    Add {
        /// An available .bmd path relative to LitModels/<map>/.
        path: String,
        /// Model to copy, including its original transform and collision.
        #[cfg_attr(
            feature = "wasm",
            serde(with = "serde_bytes"),
            tsify(type = "Uint8Array")
        )]
        bmd: Vec<u8>,
        pos: [f32; 3],
        #[cfg_attr(feature = "wasm", tsify(optional))]
        orientation: Option<BuildingOrientation>,
        /// How many times larger than `bmd` to make the building around its position.
        #[cfg_attr(feature = "wasm", tsify(optional))]
        scale: Option<f32>,
        reflect: bool,
        refract: bool,
    },
    /// At least one of position, orientation and scale is needed.
    Move {
        export_id: u32,
        /// The current .bmd bytes for this building.
        #[cfg_attr(
            feature = "wasm",
            serde(with = "serde_bytes"),
            tsify(type = "Uint8Array")
        )]
        bmd: Vec<u8>,
        /// Omitted position or orientation stays as in the .bmd.
        #[cfg_attr(feature = "wasm", tsify(optional))]
        pos: Option<[f32; 3]>,
        #[cfg_attr(feature = "wasm", tsify(optional))]
        orientation: Option<BuildingOrientation>,
        /// How many times larger than `bmd` to make the building around its position.
        #[cfg_attr(feature = "wasm", tsify(optional))]
        scale: Option<f32>,
        /// An available path for a copy. If omitted, the current path is used when
        /// it belongs to only this building, and a fresh path is chosen otherwise.
        #[cfg_attr(feature = "wasm", tsify(optional))]
        new_path: Option<String>,
    },
    Delete {
        export_id: u32,
    },
}

/// Files made by a building edit.
#[cfg_attr(
    feature = "python",
    pyo3::pyclass(module = "autoangel", frozen, get_all)
)]
#[cfg_attr(feature = "wasm", derive(serde::Serialize, tsify_next::Tsify))]
#[cfg_attr(feature = "wasm", tsify(into_wasm_abi))]
pub struct BuildingEditResult {
    #[cfg_attr(
        feature = "wasm",
        serde(with = "serde_bytes"),
        tsify(type = "Uint8Array")
    )]
    pub ecwld: Vec<u8>,
    #[cfg_attr(
        feature = "wasm",
        serde(with = "serde_bytes"),
        tsify(type = "Uint8Array")
    )]
    pub ecbsd: Vec<u8>,
    /// Models to write with the two scene files, in edit order.
    pub bmds: Vec<EditedBmd>,
}

/// A BMD file made by a building edit.
#[derive(Clone)]
#[cfg_attr(
    feature = "python",
    pyo3::pyclass(module = "autoangel", frozen, get_all, skip_from_py_object)
)]
#[cfg_attr(feature = "wasm", derive(serde::Serialize, tsify_next::Tsify))]
pub struct EditedBmd {
    pub export_id: u32,
    /// Path relative to the map's folder in `LitModels`.
    pub path: String,
    #[cfg_attr(
        feature = "wasm",
        serde(with = "serde_bytes"),
        tsify(type = "Uint8Array")
    )]
    pub data: Vec<u8>,
    /// The path is new to the map. Check that it is available in the asset library before writing.
    pub is_new: bool,
}

/// Edit buildings in a version-12 .ecwld/.ecbsd pair, returning the files as one result.
/// The caller supplies and installs the .bmd assets. Deleting a building leaves its asset alone.
/// Empty edits validate the scene and return copies of the input files.
pub async fn edit_buildings<R: DataReader, S: DataReader>(
    ecwld: &DataSource<R>,
    ecbsd: &DataSource<S>,
    edits: &[BuildingEdit],
) -> Result<BuildingEditResult> {
    let version = read_scene_version(ecwld).await?;
    let (shared_version, data_files, header_end) = read_shared_header(ecbsd).await?;
    if version != VERSION || shared_version != VERSION {
        bail!("Building edits require ecwld and ecbsd version {VERSION}");
    }
    let prefix = detect_moxb_offset(ecbsd).await?;
    if ecbsd
        .get_at(prefix + 12, 60)?
        .to_bytes()
        .await?
        .iter()
        .any(|&b| b != 0)
    {
        bail!("ecbsd: unsupported data in the shared file header");
    }

    let grid = BlockGrid::read(ecwld).await?;
    if ![grid.width, grid.length, grid.block_size]
        .iter()
        .all(|n| n.is_finite() && *n > 0.0)
    {
        bail!("ecwld: invalid map dimensions");
    }
    let index = SceneIndex::read(ecwld, &grid).await?;
    let buildings = index.read_shared(ecbsd, header_end, &data_files).await?;
    let world = ecwld.to_bytes().await?.to_vec();
    let shared = ecbsd.to_bytes().await?;
    let changes = plan_edits(&grid, &index, &buildings, &shared, edits).await?;
    if changes.deleted.is_empty() && changes.placements.is_empty() {
        return Ok(BuildingEditResult {
            ecwld: world,
            ecbsd: shared.to_vec(),
            bmds: vec![],
        });
    }

    let edited_shared = write_shared(&shared, &index, &buildings, &changes)?;
    let edited_world = write_world(world, index, grid.cols, &changes, &edited_shared)?;
    Ok(BuildingEditResult {
        ecwld: edited_world,
        ecbsd: edited_shared.bytes,
        bmds: changes.placements.into_iter().map(|p| p.bmd).collect(),
    })
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Kind {
    Water,
    Building,
    Zone,
    Grass,
    Critter,
    Route,
}

struct SharedRecord {
    kind: Kind,
    /// Distinct building IDs using this record, in block order.
    owners: Vec<u32>,
}

struct BuildingRecord {
    path: String,
    size: usize,
}

#[derive(Default)]
struct SceneIndex {
    blocks: Vec<(BlockRecords, Vec<u32>)>,
    building_offsets: HashMap<u32, u32>,
    shared: BTreeMap<u32, SharedRecord>,
    other_refs: Vec<(usize, u32)>,
    max_id: u32,
}

impl SceneIndex {
    async fn read<R: DataReader>(world: &DataSource<R>, grid: &BlockGrid) -> Result<Self> {
        let below_table = SCENE_HEADER_SIZE + grid.num_blocks as u64 * 4;
        world.get(..below_table)?;
        let mut scene = Self::default();
        let mut other_ids = HashSet::new();
        let mut extents = Vec::new();
        for index in 0..grid.num_blocks {
            let block = BlockLayout::read(world, index as u64, VERSION).await?;
            let (row, col) = (usize::from(block.row), usize::from(block.col));
            if row != index / grid.cols || col != index % grid.cols {
                bail!("ecwld: block {index} has coordinates ({row}, {col})");
            }

            let tail = block.read_tail(world, VERSION).await?;
            other_ids.extend(tail.inline_ids());

            let mut ids = Vec::new();
            let mut block_ids = HashSet::new();
            for (kind, range) in [
                (Kind::Water, block.waters),
                (Kind::Building, block.buildings.clone()),
                (Kind::Zone, block.zones),
                (Kind::Grass, block.grasses),
                (Kind::Critter, tail.critters),
                (Kind::Route, tail.routes),
            ] {
                for at in range.step_by(DATA_REF_SIZE as usize) {
                    let id = scene.read_ref(world, at, kind).await?;
                    if kind == Kind::Building {
                        if !block_ids.insert(id) {
                            bail!("ecwld: building {id} appears twice in block {index}");
                        }
                        ids.push(id);
                    } else {
                        other_ids.insert(id);
                    }
                }
            }

            world.get(block.start..tail.end)?;
            extents.push((block.start, tail.end));
            scene.blocks.push((
                BlockRecords {
                    block: block.start,
                    range: block.buildings.start as usize..block.buildings.end as usize,
                    records: Vec::new(),
                    count: 0,
                    changed: false,
                },
                ids,
            ));
        }
        check_extents(world, extents.clone()).await?;
        check_kind_lists(world, &extents, below_table).await?;
        if let Some(id) = scene
            .building_offsets
            .keys()
            .filter(|id| other_ids.contains(id))
            .min()
        {
            bail!("ecwld: building ID {id} belongs to another object");
        }
        scene.max_id = scene.max_id.max(other_ids.into_iter().max().unwrap_or(0));
        Ok(scene)
    }

    async fn read_ref<R: DataReader>(
        &mut self,
        world: &DataSource<R>,
        at: u64,
        kind: Kind,
    ) -> Result<u32> {
        let (id, offset) = read_data_ref(world, at).await?;
        self.max_id = self.max_id.max(id);
        let shared = self.shared.entry(offset).or_insert_with(|| SharedRecord {
            kind,
            owners: Vec::new(),
        });
        if shared.kind != kind {
            bail!("ecbsd: conflicting record types at {offset}");
        }
        if kind == Kind::Building {
            match self.building_offsets.insert(id, offset) {
                Some(previous) if previous != offset => {
                    bail!("Building {id} has conflicting offsets")
                }
                None => shared.owners.push(id),
                _ => {}
            }
        } else {
            self.other_refs.push(((at + 4) as usize, offset));
        }
        Ok(id)
    }

    async fn read_shared<S: DataReader>(
        &self,
        shared: &DataSource<S>,
        header_end: u64,
        data_files: &[String],
    ) -> Result<HashMap<u32, BuildingRecord>> {
        let mut buildings = HashMap::new();
        let mut records = self.shared.iter().peekable();
        while let Some((&start, record)) = records.next() {
            if u64::from(start) < header_end {
                bail!(
                    "ecbsd: a {:?} record overlaps the header at {start}",
                    record.kind
                );
            }
            let end = records
                .peek()
                .map_or(shared.size(), |&(&next, _)| u64::from(next));
            let bytes = shared.get(u64::from(start)..end)?;
            let validate = async {
                match record.kind {
                    Kind::Building => {
                        let (building, size) =
                            read_building(&bytes, 0, record.owners[0], true, VERSION).await?;
                        buildings.insert(
                            start,
                            BuildingRecord {
                                path: building.model_path,
                                size: size as usize,
                            },
                        );
                    }
                    Kind::Water => {
                        read_water_ref(&bytes, 0, data_files).await?;
                    }
                    Kind::Zone => {
                        read_zone(&bytes, 0, VERSION).await?;
                    }
                    Kind::Grass => {
                        read_grass_area(&bytes, 0, VERSION, data_files).await?;
                    }
                    Kind::Critter => {
                        read_critter_group(&bytes, 0, VERSION).await?;
                    }
                    Kind::Route => {
                        read_route(&bytes, 0).await?;
                    }
                }
                Ok::<_, eyre::Report>(())
            };
            validate
                .await
                .wrap_err_with(|| format!("ecbsd: {:?} record at {start}", record.kind))?;
        }
        Ok(buildings)
    }
}

/// Read the two kind lists with a bound so that edits cannot overwrite part of a list.
async fn check_kind_lists<R: DataReader>(
    world: &DataSource<R>,
    blocks: &[(u64, u64)],
    table_end: u64,
) -> Result<()> {
    let [trees, grass] = KIND_OFFSETS;
    let trees = u64::from(read_u32(world, trees as u64).await?);
    let grass = u64::from(read_u32(world, grass as u64).await?);
    let num_trees = read_count(world, 44).await?;
    let num_grass = read_count(world, 48).await?;
    for (start, count, other, other_count, is_tree) in [
        (trees, num_trees, grass, num_grass, true),
        (grass, num_grass, trees, num_trees, false),
    ] {
        if count == 0 {
            continue;
        }
        if start < table_end || (start == other && other_count != 0) {
            bail!("ecwld: kind list at {start} overlaps other data");
        }
        let mut end = world.size();
        for &(block, _) in blocks {
            if block > start {
                end = end.min(block);
            }
        }
        if other > start && other_count != 0 {
            end = end.min(other);
        }
        let limited = world.get(..end)?;
        if is_tree {
            read_tree_kinds(&limited).await?;
        } else {
            read_grass_kinds(&limited).await?;
        }
    }
    Ok(())
}

#[derive(Default)]
struct Changes {
    deleted: HashSet<u32>,
    placements: Vec<Placement>,
}

struct Placement {
    bmd: EditedBmd,
    record: Vec<u8>,
    rows: Range<usize>,
    cols: Range<usize>,
}

/// The editor includes every block whose rectangle intersects the world-space model AABB in XZ.
fn blocks_for(
    grid: &BlockGrid,
    min: [f32; 3],
    max: [f32; 3],
) -> Result<(Range<usize>, Range<usize>)> {
    let closed_range = |min: f64, max: f64, len: usize| {
        let first = (min / grid.block_size).ceil() - 1.0;
        let last = (max / grid.block_size).floor();
        first.max(0.0).min(len as f64) as usize..(last + 1.0).max(0.0).min(len as f64) as usize
    };
    if !min
        .into_iter()
        .zip(max)
        .all(|(min, max)| min.is_finite() && max.is_finite() && min <= max)
    {
        bail!("Invalid building bounds");
    }
    let half_width = grid.width / 2.0;
    let half_length = grid.length / 2.0;
    let cols = closed_range(
        f64::from(min[0]) + half_width,
        f64::from(max[0]) + half_width,
        grid.cols,
    );
    let rows = closed_range(
        half_length - f64::from(max[2]),
        half_length - f64::from(min[2]),
        grid.rows,
    );
    if cols.is_empty() || rows.is_empty() {
        bail!("Building bounds are outside the map");
    }
    Ok((rows, cols))
}

async fn plan_edits(
    grid: &BlockGrid,
    index: &SceneIndex,
    buildings: &HashMap<u32, BuildingRecord>,
    shared: &[u8],
    edits: &[BuildingEdit],
) -> Result<Changes> {
    let mut changes = Changes::default();
    if edits.is_empty() {
        return Ok(changes);
    }
    let mut edited_ids = HashSet::new();
    let mut paths = HashMap::new();
    for offset in index.building_offsets.values() {
        *paths
            .entry(FileEntry::normalize_path(&buildings[offset].path))
            .or_insert(0usize) += 1;
    }
    let mut max_id = index.max_id;
    for edit in edits {
        let export_id = match edit {
            BuildingEdit::Move { export_id, .. } | BuildingEdit::Delete { export_id } => {
                if !index.building_offsets.contains_key(export_id) {
                    bail!("There is no building {export_id} on the map");
                }
                if !edited_ids.insert(*export_id) {
                    bail!("Building {export_id} is edited twice");
                }
                *export_id
            }
            BuildingEdit::Add { .. } => {
                max_id = max_id
                    .checked_add(1)
                    .ok_or_else(|| eyre!("No free IDs are left on the map"))?;
                max_id
            }
        };
        let (model, path, is_new, record) = match edit {
            BuildingEdit::Delete { .. } => {
                changes.deleted.insert(export_id);
                continue;
            }
            BuildingEdit::Move {
                bmd,
                pos,
                orientation,
                scale,
                new_path,
                ..
            } => {
                let transform = BmdTransform {
                    pos: *pos,
                    orientation: *orientation,
                    scale: *scale,
                };
                if pos.is_none() && orientation.is_none() && scale.is_none() {
                    bail!("Building {export_id}: move requires a position, orientation or scale");
                }
                let model = transform_bmd(bmd, transform)
                    .await
                    .wrap_err_with(|| format!("Building {export_id}"))?;
                if !model.changed && new_path.is_none() {
                    continue;
                }
                let start = index.building_offsets[&export_id];
                let building = &buildings[&start];
                let current = check_path(&building.path)?;
                let is_new = new_path.is_some() || paths[&FileEntry::normalize_path(&current)] > 1;
                let path = if let Some(path) = new_path {
                    reserve_path(&mut paths, path)?
                } else if is_new {
                    let path = copy_path(&current, export_id, &paths);
                    reserve_path(&mut paths, &path)?
                } else {
                    current
                };
                let record = move_record(
                    &shared[start as usize..start as usize + building.size],
                    &model,
                    pos.is_some(),
                    orientation.is_some(),
                    is_new.then_some(path.as_str()),
                )?;
                (model, path, is_new, record)
            }
            BuildingEdit::Add {
                path,
                bmd,
                pos,
                orientation,
                scale,
                reflect,
                refract,
            } => {
                let path = reserve_path(&mut paths, path)?;
                let transform = BmdTransform {
                    pos: Some(*pos),
                    orientation: *orientation,
                    scale: *scale,
                };
                let model = transform_bmd(bmd, transform)
                    .await
                    .wrap_err_with(|| format!("Building {export_id}"))?;
                let record = new_record(&model, &path, *reflect, *refract)?;
                (model, path, true, record)
            }
        };
        let (rows, cols) = blocks_for(grid, model.min, model.max)
            .wrap_err_with(|| format!("Building {export_id}"))?;
        changes.placements.push(Placement {
            bmd: EditedBmd {
                export_id,
                path,
                data: model.data,
                is_new,
            },
            record,
            rows,
            cols,
        });
    }
    Ok(changes)
}

fn check_path(path: &str) -> Result<String> {
    let path = path.replace('/', "\\");
    let invalid_part = |part: &str| {
        part.is_empty()
            || part.ends_with(['.', ' '])
            || part
                .chars()
                .any(|c| c.is_control() || "<>:\"|?*".contains(c))
    };
    if path.split('\\').any(invalid_part)
        || !path.rsplit_once('.').is_some_and(|(stem, ext)| {
            !stem.ends_with('\\') && !stem.is_empty() && ext.eq_ignore_ascii_case("bmd")
        })
    {
        bail!("Invalid relative BMD path {path:?}");
    }
    Ok(path)
}

fn reserve_path(paths: &mut HashMap<String, usize>, path: &str) -> Result<String> {
    let path = check_path(path)?;
    let key = FileEntry::normalize_path(&path);
    if paths.contains_key(&key) {
        bail!("Building path {path:?} is already in use");
    }
    paths.insert(key, 1);
    Ok(path)
}

fn copy_path(path: &str, id: u32, taken: &HashMap<String, usize>) -> String {
    let prefix = path.rfind('\\').map_or("", |end| &path[..end + 1]);
    let mut name = format!("{prefix}autoangel_{id}.bmd");
    let mut suffix = 1u64;
    while taken.contains_key(&FileEntry::normalize_path(&name)) {
        name = format!("{prefix}autoangel_{id}_{suffix}.bmd");
        suffix += 1;
    }
    name
}

fn append_path(record: &mut Vec<u8>, path: &str) -> Result<()> {
    let raw = GBK
        .encode(path, EncoderTrap::Strict)
        .map_err(|_| eyre!("Building path {path:?} is not encodable in GBK"))?;
    record.extend(i32::try_from(raw.len())?.to_le_bytes());
    record.extend(raw);
    Ok(())
}

fn write_vec3(bytes: &mut [u8], at: usize, vec: [f32; 3]) {
    for (i, n) in vec.into_iter().enumerate() {
        put_at(bytes, at + i * 4, n.to_bits());
    }
}

fn new_record(model: &TransformedBmd, path: &str, reflect: bool, refract: bool) -> Result<Vec<u8>> {
    let mut record = vec![0; ORNAMENT_SIZE as usize];
    write_vec3(&mut record, 0, model.pos);
    write_vec3(&mut record, 12, model.dir);
    write_vec3(&mut record, 24, model.up);
    record[36] = u8::from(reflect);
    record[37] = u8::from(refract);
    append_path(&mut record, path)?;
    Ok(record)
}

fn move_record(
    original: &[u8],
    model: &TransformedBmd,
    pos: bool,
    orientation: bool,
    new_path: Option<&str>,
) -> Result<Vec<u8>> {
    let mut record = original.to_vec();
    if pos {
        write_vec3(&mut record, 0, model.pos);
    }
    if orientation {
        write_vec3(&mut record, 12, model.dir);
        write_vec3(&mut record, 24, model.up);
    }
    if let Some(path) = new_path {
        record.truncate(ORNAMENT_SIZE as usize);
        append_path(&mut record, path)?;
    }
    Ok(record)
}

struct EditedShared {
    bytes: Vec<u8>,
    other_offsets: HashMap<u32, u32>,
    building_offsets: HashMap<u32, u32>,
}

fn write_shared(
    original: &[u8],
    index: &SceneIndex,
    buildings: &HashMap<u32, BuildingRecord>,
    changes: &Changes,
) -> Result<EditedShared> {
    let placements: HashMap<_, _> = changes
        .placements
        .iter()
        .map(|p| (p.bmd.export_id, p))
        .collect();
    let mut out = EditedShared {
        bytes: Vec::with_capacity(original.len()),
        other_offsets: HashMap::new(),
        building_offsets: HashMap::new(),
    };
    let mut copied = 0;
    for (&offset, record) in &index.shared {
        let start = offset as usize;
        out.bytes.extend_from_slice(&original[copied..start]);
        copied = start;
        let new_offset = u32::try_from(out.bytes.len())?;

        if record.kind != Kind::Building {
            out.other_offsets.insert(offset, new_offset);
            continue;
        }

        let unchanged = record
            .owners
            .iter()
            .copied()
            .filter(|id| !changes.deleted.contains(id) && !placements.contains_key(id));
        let mut keep_original = false;
        for id in unchanged {
            out.building_offsets.insert(id, new_offset);
            keep_original = true;
        }
        let end = start + buildings[&offset].size;
        if keep_original {
            out.bytes.extend_from_slice(&original[start..end]);
        } else if let Some(placement) = record.owners.iter().find_map(|id| placements.get(id)) {
            // Prefer the old slot for a move. With multiple owners, any further moved
            // instances get their own records at the end.
            out.building_offsets
                .insert(placement.bmd.export_id, new_offset);
            out.bytes.extend_from_slice(&placement.record);
        }
        copied = end;
    }
    out.bytes.extend_from_slice(&original[copied..]);
    for placement in &changes.placements {
        if let std::collections::hash_map::Entry::Vacant(slot) =
            out.building_offsets.entry(placement.bmd.export_id)
        {
            slot.insert(u32::try_from(out.bytes.len())?);
            out.bytes.extend_from_slice(&placement.record);
        }
    }
    u32::try_from(out.bytes.len())?;
    Ok(out)
}

fn write_world(
    mut bytes: Vec<u8>,
    index: SceneIndex,
    cols: usize,
    changes: &Changes,
    shared: &EditedShared,
) -> Result<Vec<u8>> {
    for (at, offset) in index.other_refs {
        put_at(&mut bytes, at, shared.other_offsets[&offset]);
    }
    let placements: HashMap<_, _> = changes
        .placements
        .iter()
        .map(|p| (p.bmd.export_id, p))
        .collect();
    let mut added = vec![Vec::new(); index.blocks.len()];
    for placement in &changes.placements {
        for row in placement.rows.clone() {
            for col in placement.cols.clone() {
                added[row * cols + col].push(placement.bmd.export_id);
            }
        }
    }
    let mut blocks = Vec::new();
    for (index, ((mut block, old), new)) in index.blocks.into_iter().zip(added).enumerate() {
        let mut seen = HashSet::new();
        for id in old {
            if changes.deleted.contains(&id)
                || placements.get(&id).is_some_and(|p| {
                    !p.rows.contains(&(index / cols)) || !p.cols.contains(&(index % cols))
                })
            {
                continue;
            }
            seen.insert(id);
            add_ref(&mut block, id, shared.building_offsets[&id]);
        }
        for id in new {
            if seen.insert(id) {
                add_ref(&mut block, id, shared.building_offsets[&id]);
            }
        }
        block.changed = bytes[block.range.clone()] != block.records;
        blocks.push(block);
    }
    write_blocks(bytes, blocks, NUM_BUILDINGS)
}

fn add_ref(block: &mut BlockRecords, id: u32, offset: u32) {
    let mut bytes = [0; DATA_REF_SIZE as usize];
    put_at(&mut bytes, 0, id);
    put_at(&mut bytes, 4, offset);
    block.add(&bytes);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::map::scene::MapScene;
    use crate::map::test_scene::{scene_files, scene_files_with_building_paths};
    use crate::model::bmd_edit::tests::collision_only_wall;
    use pollster::block_on;

    fn edit(world: &[u8], shared: &[u8], edits: &[BuildingEdit]) -> Result<BuildingEditResult> {
        block_on(edit_buildings(
            &DataSource::from_bytes(world.to_vec()),
            &DataSource::from_bytes(shared.to_vec()),
            edits,
        ))
    }

    fn parse(world: &[u8], shared: &[u8]) -> MapScene {
        block_on(MapScene::parse(
            &DataSource::from_bytes(world.to_vec()),
            &DataSource::from_bytes(shared.to_vec()),
        ))
        .unwrap()
    }

    #[test]
    fn adds_across_the_block_boundary_then_recovers_original_bytes() {
        let (world, shared) = scene_files(12, 12);
        let unchanged = edit(&world, &shared, &[]).unwrap();
        assert_eq!((&unchanged.ecwld, &unchanged.ecbsd), (&world, &shared));
        let added = edit(
            &world,
            &shared,
            &[BuildingEdit::Add {
                path: "objects/house.bmd".into(),
                bmd: collision_only_wall([0.0, 0.0, 1.0]),
                pos: [0.0, 2.0, 0.0],
                orientation: None,
                scale: None,
                reflect: true,
                refract: false,
            }],
        )
        .unwrap();
        let asset = &added.bmds[0];
        assert!(asset.is_new);
        assert_eq!(asset.path, "objects\\house.bmd");
        assert!(asset.export_id > 77);
        let map = parse(&added.ecwld, &added.ecbsd);
        assert_eq!(
            map.blocks
                .iter()
                .filter(|block| {
                    block
                        .buildings
                        .iter()
                        .any(|&i| map.buildings[i].export_id == asset.export_id)
                })
                .count(),
            2
        );
        let building = map
            .buildings
            .iter()
            .find(|building| building.export_id == asset.export_id)
            .unwrap();
        assert_eq!(building.pos, [0.0, 2.0, 0.0]);
        assert!(building.reflect);
        assert!(!building.refract);
        let undone = edit(
            &added.ecwld,
            &added.ecbsd,
            &[BuildingEdit::Delete {
                export_id: asset.export_id,
            }],
        )
        .unwrap();
        assert_eq!((undone.ecwld, undone.ecbsd), (world, shared));
    }

    #[test]
    fn moves_the_building_and_replaces_its_block_references() {
        let (world, shared) = scene_files(12, 12);
        let old_map = parse(&world, &shared);
        let changed = edit(
            &world,
            &shared,
            &[BuildingEdit::Move {
                export_id: 7,
                bmd: collision_only_wall([0.0, 0.0, 1.0]),
                pos: Some([-30.0, 5.0, 0.0]),
                orientation: Some(BuildingOrientation {
                    dir: [0.6, 0.0, 0.8],
                    up: [0.0, 1.0, 0.0],
                }),
                scale: None,
                new_path: None,
            }],
        )
        .unwrap();
        let asset = &changed.bmds[0];
        assert!(!asset.is_new);
        assert_eq!(asset.path, old_map.buildings[0].model_path);
        let map = parse(&changed.ecwld, &changed.ecbsd);
        let ids = |i: usize| {
            map.blocks[i]
                .buildings
                .iter()
                .map(|&j| map.buildings[j].export_id)
                .collect::<Vec<_>>()
        };
        assert_eq!(ids(0), [7]);
        assert_eq!(ids(1), [8]);
        assert_eq!(map.buildings[0].pos, [-30.0, 5.0, 0.0]);
        assert_eq!(map.buildings[1].pos, old_map.buildings[1].pos);
        assert_eq!(map.waters, old_map.waters);
        assert_eq!(map.critters, old_map.critters);
        assert_eq!(map.routes, old_map.routes);
    }

    #[test]
    fn scaled_building_reaches_more_blocks() {
        let (world, shared) = scene_files(12, 12);
        let scale = |scale| {
            let edit_scale = BuildingEdit::Move {
                export_id: 7,
                bmd: collision_only_wall([0.0, 0.0, 1.0]),
                pos: Some([-10.0, 0.0, 0.0]),
                orientation: None,
                scale,
                new_path: None,
            };
            let changed = edit(&world, &shared, &[edit_scale]).unwrap();
            let map = parse(&changed.ecwld, &changed.ecbsd);
            let has_building = |&&i: &&usize| map.buildings[i].export_id == 7;
            let blocks = map.blocks.iter();
            blocks
                .filter_map(|b| b.buildings.iter().find(has_building))
                .count()
        };
        assert_eq!(scale(None), 1);
        assert_eq!(scale(Some(2.0)), 2);
    }

    #[test]
    fn copies_a_shared_model_for_only_the_moved_id() {
        let (mut world, shared) = scene_files(12, 12);
        let offsets = DataSource::from_bytes(world.clone());
        let block = block_on(BlockLayout::read(&offsets, 1, VERSION)).unwrap();
        let first = block_on(read_u32(&offsets, block.buildings.start + 4)).unwrap();
        // Building 8 points at the very same shared record as 7.
        put_at(
            &mut world,
            (block.buildings.start + DATA_REF_SIZE + 4) as usize,
            first,
        );
        let old_map = parse(&world, &shared);
        let changed = edit(
            &world,
            &shared,
            &[BuildingEdit::Move {
                export_id: 8,
                bmd: collision_only_wall([0.0, 0.0, 1.0]),
                pos: Some([-30.0, 5.0, 0.0]),
                orientation: None,
                scale: None,
                new_path: None,
            }],
        )
        .unwrap();
        let asset = &changed.bmds[0];
        assert!(asset.is_new);
        assert_ne!(asset.path, old_map.buildings[0].model_path);
        let map = parse(&changed.ecwld, &changed.ecbsd);
        assert_eq!(map.buildings[0].model_path, old_map.buildings[0].model_path);
        assert_eq!(map.buildings[0].pos, old_map.buildings[0].pos);
        assert_eq!(map.buildings[1].model_path, asset.path);
        assert_eq!(map.buildings[1].pos, [-30.0, 5.0, 0.0]);
    }

    #[test]
    fn recognizes_a_shared_asset_in_distinct_records_by_its_package_path() {
        let (world, shared) =
            scene_files_with_building_paths(12, 12, ["area/house.bmd", "AREA\\HOUSE.lmd"]);
        let edit_move = |new_path| BuildingEdit::Move {
            export_id: 8,
            bmd: collision_only_wall([0.0, 0.0, 1.0]),
            pos: Some([-30.0, 5.0, 0.0]),
            orientation: None,
            scale: None,
            new_path,
        };
        let moved = edit(&world, &shared, &[edit_move(Some("copy.bmd".into()))]).unwrap();
        assert_eq!(moved.bmds[0].path, "copy.bmd");
        assert!(moved.bmds[0].is_new);
        let map = parse(&moved.ecwld, &moved.ecbsd);
        assert_eq!(map.buildings[0].model_path, "area/house.bmd");
        assert_eq!(map.buildings[1].model_path, "copy.bmd");
        assert!(edit(&world, &shared, &[edit_move(Some("aReA/House.bmd".into()))]).is_err());
    }

    #[test]
    fn rejects_conflicting_refs_truncation_and_duplicate_edits() {
        let (mut world, shared) = scene_files(12, 12);
        let truncated = &shared[..shared.len() - 1];
        assert!(edit(&world, truncated, &[]).is_err());
        assert!(edit(&world[..world.len() - 1], &shared, &[]).is_err());
        let twice = [
            BuildingEdit::Delete { export_id: 7 },
            BuildingEdit::Delete { export_id: 7 },
        ];
        assert!(edit(&world, &shared, &twice).is_err());

        let mut bad_grid = world.clone();
        put_at(&mut bad_grid, 16, f32::NAN.to_bits());
        assert!(edit(&bad_grid, &shared, &[]).is_err());

        let data = DataSource::from_bytes(world.clone());
        let block = block_on(BlockLayout::read(&data, 1, VERSION)).unwrap();
        put_at(&mut world, (block.buildings.start + 4) as usize, 0);
        let err = edit(&world, &shared, &[]).err().unwrap();
        assert!(err.to_string().contains("conflicting offsets"), "{err}");
    }
}
