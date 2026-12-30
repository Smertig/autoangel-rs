use autoangel_core::map::{scene, terrain};
use autoangel_core::util::data_source::DataSource;
use wasm_bindgen::prelude::*;

/// Parse a map's object placement from its `.ecwld` and `.ecbsd` files.
#[wasm_bindgen(js_name = "parseMapScene")]
pub fn parse_map_scene(ecwld: &[u8], ecbsd: &[u8]) -> Result<scene::MapScene, JsError> {
    let ecwld = DataSource::from_bytes(ecwld.to_vec());
    let ecbsd = DataSource::from_bytes(ecbsd.to_vec());
    pollster::block_on(scene::MapScene::parse(&ecwld, &ecbsd)).map_err(|e| crate::format_error(&e))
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
