use autoangel_core::map::{grass, ground, scene, scene_edit, terrain, water};
use autoangel_core::util::data_source::DataSource;
use wasm_bindgen::prelude::*;

/// Parse a map's object placement from its `.ecwld` and `.ecbsd` files.
#[wasm_bindgen(js_name = "parseMapScene")]
pub fn parse_map_scene(ecwld: &[u8], ecbsd: &[u8]) -> Result<scene::MapScene, JsError> {
    let ecwld = DataSource::from_bytes(ecwld.to_vec());
    let ecbsd = DataSource::from_bytes(ecbsd.to_vec());
    pollster::block_on(scene::MapScene::parse(&ecwld, &ecbsd)).map_err(|e| crate::format_error(&e))
}

/// Make a copy of an `.ecwld` file that has `models` instead of its animated models.
///
/// Models are matched by `export_id`. Those that are not in `models` are removed, and those with
/// the ID 0 are added with new IDs. The rest of the file stays the same.
#[wasm_bindgen(js_name = "replaceAnimatedModels")]
pub fn replace_animated_models(
    ecwld: Vec<u8>,
    models: Vec<scene::AnimatedModel>,
) -> Result<Vec<u8>, JsError> {
    let ecwld = DataSource::from_bytes(ecwld);
    pollster::block_on(scene_edit::replace_animated_models(&ecwld, &models))
        .map_err(|e| crate::format_error(&e))
}

/// Make a copy of an `.ecwld` file that has `effects` instead of its effects.
///
/// Effects are matched by `export_id`. Those that are not in `effects` are removed, and those with
/// the ID 0 are added with new IDs. The rest of the file stays the same.
#[wasm_bindgen(js_name = "replaceEffects")]
pub fn replace_effects(ecwld: Vec<u8>, effects: Vec<scene::Effect>) -> Result<Vec<u8>, JsError> {
    let ecwld = DataSource::from_bytes(ecwld);
    pollster::block_on(scene_edit::replace_effects(&ecwld, &effects))
        .map_err(|e| crate::format_error(&e))
}

/// Add, move and delete buildings of a map. Existing buildings keep their IDs. Without edits
/// the files are only checked and returned as they are.
#[wasm_bindgen(js_name = "editBuildings")]
pub fn edit_buildings(
    ecwld: Vec<u8>,
    ecbsd: Vec<u8>,
    edits: Vec<scene_edit::BuildingEdit>,
) -> Result<scene_edit::BuildingEditResult, JsError> {
    let ecwld = DataSource::from_bytes(ecwld);
    let ecbsd = DataSource::from_bytes(ecbsd);
    pollster::block_on(scene_edit::edit_buildings(&ecwld, &ecbsd, &edits))
        .map_err(|e| crate::format_error(&e))
}

/// Parse the general terrain description from a `.trn2` file.
#[wasm_bindgen(js_name = "parseTerrain")]
pub fn parse_terrain(data: &[u8]) -> Result<terrain::Terrain, JsError> {
    let data = DataSource::from_bytes(data.to_vec());
    pollster::block_on(terrain::Terrain::parse(&data)).map_err(|e| crate::format_error(&e))
}

/// Blocks of one sub-terrain (`.t2bk`), decoded one at a time.
#[wasm_bindgen]
pub struct TerrainBlocks {
    inner: terrain::TerrainBlocks<Vec<u8>>,
}

#[wasm_bindgen]
impl TerrainBlocks {
    #[wasm_bindgen]
    pub fn open(data: Vec<u8>) -> Result<TerrainBlocks, JsError> {
        let inner = pollster::block_on(terrain::TerrainBlocks::open(DataSource::from_bytes(data)))
            .map_err(|e| crate::format_error(&e))?;
        Ok(TerrainBlocks { inner })
    }

    /// Number of blocks.
    #[wasm_bindgen(getter)]
    pub fn count(&self) -> usize {
        self.inner.len()
    }

    /// Decode a block. `block_grid` is the terrain's `block_grid`.
    #[wasm_bindgen]
    pub fn read(&self, index: usize, block_grid: usize) -> Result<TerrainBlock, JsError> {
        let inner = pollster::block_on(self.inner.read(index, block_grid))
            .map_err(|e| crate::format_error(&e))?;
        Ok(TerrainBlock { inner })
    }
}

/// Vertices go row by row from the corner with the minimum X and maximum Z.
#[wasm_bindgen]
pub struct TerrainBlock {
    inner: terrain::TerrainBlock,
}

#[wasm_bindgen]
impl TerrainBlock {
    /// Row in the whole terrain; row 0 is at the maximum Z.
    #[wasm_bindgen(getter)]
    pub fn row(&self) -> u16 {
        self.inner.row
    }

    /// Column in the whole terrain.
    #[wasm_bindgen(getter)]
    pub fn col(&self) -> u16 {
        self.inner.col
    }

    /// Whether the game draws this block.
    #[wasm_bindgen(getter)]
    pub fn visible(&self) -> bool {
        self.inner.visible
    }

    /// Vertex heights in meters.
    #[wasm_bindgen(getter)]
    pub fn heights(&self) -> Vec<f32> {
        self.inner.heights.clone()
    }

    /// Flat vertex normals [nx,ny,nz,...].
    #[wasm_bindgen(getter)]
    pub fn normals(&self) -> Vec<f32> {
        self.inner.normals.as_flattened().to_vec()
    }
}

/// Texture masks of one sub-terrain (`.t2mk`), decoded one mask area at a time.
#[wasm_bindgen]
pub struct GroundMasks {
    inner: ground::GroundMasks<Vec<u8>>,
}

#[wasm_bindgen]
impl GroundMasks {
    #[wasm_bindgen]
    pub fn open(data: Vec<u8>) -> Result<GroundMasks, JsError> {
        let inner = pollster::block_on(ground::GroundMasks::open(DataSource::from_bytes(data)))
            .map_err(|e| crate::format_error(&e))?;
        Ok(GroundMasks { inner })
    }

    /// Decode a mask area; they go row by row within the sub-terrain.
    #[wasm_bindgen]
    pub fn read(&self, index: usize) -> Result<GroundArea, JsError> {
        let inner =
            pollster::block_on(self.inner.read(index)).map_err(|e| crate::format_error(&e))?;
        Ok(GroundArea { inner })
    }
}

/// Textures of one mask area, from the bottom one up.
#[wasm_bindgen]
pub struct GroundArea {
    inner: ground::GroundArea,
}

#[wasm_bindgen]
impl GroundArea {
    #[wasm_bindgen(getter)]
    pub fn layers(&self) -> Vec<ground::GroundLayer> {
        self.inner.layers.clone()
    }

    /// Opacity of a layer over the previous ones, a square image row by row from the
    /// maximum Z. Empty for the first layer, which covers everything.
    #[wasm_bindgen]
    pub fn mask(&self, layer: usize) -> Vec<u8> {
        self.inner.masks.get(layer).cloned().unwrap_or_default()
    }
}

/// Baked light of one sub-terrain (`.t2lm` for day, `.t2lm1` for night).
#[wasm_bindgen]
pub struct GroundLightMaps {
    inner: ground::GroundLightMaps<Vec<u8>>,
}

#[wasm_bindgen]
impl GroundLightMaps {
    #[wasm_bindgen]
    pub fn open(data: Vec<u8>) -> Result<GroundLightMaps, JsError> {
        let inner = pollster::block_on(ground::GroundLightMaps::open(DataSource::from_bytes(data)))
            .map_err(|e| crate::format_error(&e))?;
        Ok(GroundLightMaps { inner })
    }

    /// Pixels on each side of an image that belong to the neighboring mask areas.
    #[wasm_bindgen(getter)]
    pub fn border(&self) -> usize {
        self.inner.border
    }

    /// The DDS image of a mask area with the `border` around it; its color times two multiplies the ground's.
    #[wasm_bindgen]
    pub fn read(&self, index: usize) -> Result<Vec<u8>, JsError> {
        pollster::block_on(self.inner.read(index)).map_err(|e| crate::format_error(&e))
    }
}

/// Water in the data of one sub-terrain (`bsdata\<number>.dat`).
#[wasm_bindgen]
pub struct WaterAreas {
    inner: water::WaterAreas<Vec<u8>>,
}

#[wasm_bindgen]
impl WaterAreas {
    #[wasm_bindgen]
    pub fn open(data: Vec<u8>) -> Result<WaterAreas, JsError> {
        let inner = pollster::block_on(water::WaterAreas::open(DataSource::from_bytes(data)))
            .map_err(|e| crate::format_error(&e))?;
        Ok(WaterAreas { inner })
    }

    /// Read an area by its `index` in the scene's `waters`. Fails if it is not water.
    #[wasm_bindgen]
    pub fn read(&self, index: usize) -> Result<water::WaterArea, JsError> {
        pollster::block_on(self.inner.read(index)).map_err(|e| crate::format_error(&e))
    }
}

/// Grass in the data of one sub-terrain (`bsdata\<number>.dat`).
#[wasm_bindgen]
pub struct GrassAreas {
    inner: grass::GrassAreas<Vec<u8>>,
}

#[wasm_bindgen]
impl GrassAreas {
    #[wasm_bindgen]
    pub fn open(data: Vec<u8>) -> Result<GrassAreas, JsError> {
        let inner = pollster::block_on(grass::GrassAreas::open(DataSource::from_bytes(data)))
            .map_err(|e| crate::format_error(&e))?;
        Ok(GrassAreas { inner })
    }

    /// Read which cells of an area have grass: a bit for each, row by row from the corner,
    /// starting from the highest bit of a byte. `index`, `rows` and `cols` are the area's
    /// in the scene's `grasses`. Fails if the entry is not such grass.
    #[wasm_bindgen]
    pub fn read(&self, index: usize, rows: usize, cols: usize) -> Result<Vec<u8>, JsError> {
        pollster::block_on(self.inner.read(index, rows, cols)).map_err(|e| crate::format_error(&e))
    }
}
