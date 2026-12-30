//! Client map files (`maps/<name>/`): object placement, terrain, its textures, water and grass.

pub mod grass;
pub mod ground;
pub mod scene;
mod sub_terrain;
pub mod terrain;
pub mod water;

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
