use super::read_u32;
use crate::model::common::{detect_moxb_offset, read_count};
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, eyre};

/// Data of one sub-terrain (`bsdata\<number>.dat`): entries of water and grass, found by
/// their index.
pub(super) struct SubTerrainData<R: DataReader> {
    pub data: DataSource<R>,
    /// Where the list of offsets starts; it ends the file together with their number.
    offsets: u64,
    count: usize,
}

impl<R: DataReader> SubTerrainData<R> {
    pub async fn open(data: DataSource<R>) -> Result<Self> {
        let version = read_u32(&data, detect_moxb_offset(&data).await?).await?;
        if !(1..=2).contains(&version) {
            eyre::bail!("bsdata: unsupported version {version}");
        }
        let end = data.size() - 4;
        let count = read_count(&data, end).await?;
        let offsets = end
            .checked_sub(count as u64 * 4)
            .ok_or_else(|| eyre!("bsdata: no space for {count} offsets"))?;
        Ok(Self {
            data,
            offsets,
            count,
        })
    }

    /// Where an entry starts in the file.
    pub async fn offset(&self, index: usize) -> Result<u64> {
        if index >= self.count {
            eyre::bail!("bsdata: no entry {index}");
        }
        Ok(read_u32(&self.data, self.offsets + index as u64 * 4).await? as u64)
    }
}
