//! Client map files (`maps/<name>/`): object placement, zones, terrain, its textures, water and grass.

pub mod critters;
pub mod grass;
pub mod ground;
pub mod scene;
pub mod scene_edit;
mod sub_terrain;
pub mod terrain;
#[cfg(test)]
mod test_scene;
pub mod water;
pub mod zone;

use crate::model::common::{read_astring, read_count};
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, eyre};
use miniz_oxide::inflate::decompress_to_vec_zlib_with_limit;

async fn read_u16<R: DataReader>(data: &DataSource<R>, offset: u64) -> Result<u16> {
    data.get_at(offset, 2)?.as_le().await
}

async fn read_u32<R: DataReader>(data: &DataSource<R>, offset: u64) -> Result<u32> {
    data.get_at(offset, 4)?.as_le().await
}

async fn read_f32<R: DataReader>(data: &DataSource<R>, offset: u64) -> Result<f32> {
    data.get_at(offset, 4)?.as_le().await
}

async fn read_vec3<R: DataReader>(data: &DataSource<R>, offset: u64) -> Result<[f32; 3]> {
    Ok([
        read_f32(data, offset).await?,
        read_f32(data, offset + 4).await?,
        read_f32(data, offset + 8).await?,
    ])
}

/// Reads values that go one after another.
struct Cursor<'a, R: DataReader> {
    data: &'a DataSource<R>,
    offset: u64,
}

impl<'a, R: DataReader> Cursor<'a, R> {
    fn new(data: &'a DataSource<R>, offset: u64) -> Self {
        Self { data, offset }
    }

    /// Move past `size` bytes. Returns where they start.
    fn skip(&mut self, size: u64) -> u64 {
        self.offset += size;
        self.offset - size
    }

    async fn u32(&mut self) -> Result<u32> {
        read_u32(self.data, self.skip(4)).await
    }

    async fn f32(&mut self) -> Result<f32> {
        read_f32(self.data, self.skip(4)).await
    }

    async fn vec3(&mut self) -> Result<[f32; 3]> {
        read_vec3(self.data, self.skip(12)).await
    }

    async fn count(&mut self) -> Result<usize> {
        read_count(self.data, self.skip(4)).await
    }

    async fn string(&mut self) -> Result<String> {
        let (text, size) = read_astring(&self.data.get(self.offset..)?).await?;
        self.offset += size;
        Ok(text)
    }
}

/// Check the identity and version that start every map file. Returns the version.
async fn read_version<R: DataReader>(
    data: &DataSource<R>,
    kind: &str,
    identity: [u8; 4],
    supported: std::ops::RangeInclusive<u32>,
) -> Result<u32> {
    // The engine compares a big-endian multi-char constant with a LE dword.
    let actual = read_u32(data, 0).await?;
    if actual != u32::from_be_bytes(identity) {
        eyre::bail!("{kind}: wrong file identity 0x{actual:08X}");
    }
    let version = read_u32(data, 4).await?;
    if !supported.contains(&version) {
        eyre::bail!("{kind}: unsupported version {version}");
    }
    Ok(version)
}

/// Cells of a square grid. A side from a broken file could overflow sizes in bytes on
/// 32-bit targets, so there must be space for 16 bytes per cell.
fn square(side: usize) -> Result<usize> {
    side.checked_pow(2)
        .filter(|&cells| cells <= u32::MAX as usize / 16)
        .ok_or_else(|| eyre!("Grid of {side} cells is too large"))
}

/// Decompress `bytes` if they are zipped and check that there are `size` of them.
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
