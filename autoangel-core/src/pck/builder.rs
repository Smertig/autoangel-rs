use std::collections::{HashMap, HashSet};
use std::io::Write;
use std::sync::Arc;

#[cfg(feature = "fs")]
use std::path::Path;

use eyre::{Result, eyre};

use crate::util::data_source::DataReader;

use super::package::{FileEntry, PackageConfig, PackageSource, PckVersion, compress_package_entry};
#[cfg(feature = "fs")]
use super::writer::save_files;
use super::writer::{
    PackageLayout, PackageMeta, PackageSink, SingleStream, StoredData, StoredFile,
};

struct AddedFile {
    original_name: String,
    size: u32,
    /// The content as it goes into the package, compressed if that makes it smaller.
    stored: Vec<u8>,
}

pub struct PackageBuilder<R: DataReader> {
    source: Option<Arc<PackageSource<R>>>,
    /// by normalized name
    added: HashMap<String, AddedFile>,
    /// normalized names
    removed: HashSet<String>,
}

impl<R: DataReader> PackageBuilder<R> {
    /// Create an empty builder (from scratch).
    pub fn new() -> Self {
        PackageBuilder {
            source: None,
            added: HashMap::new(),
            removed: HashSet::new(),
        }
    }

    /// Create a builder pre-populated with an existing package's files (lazy reference).
    pub fn from_package(source: Arc<PackageSource<R>>) -> Self {
        PackageBuilder {
            source: Some(source),
            added: HashMap::new(),
            removed: HashSet::new(),
        }
    }

    /// Add or overwrite a file. Normalizes path via `FileEntry::normalize_path`.
    pub fn add_file(&mut self, path: &str, data: Vec<u8>) {
        let normalized = FileEntry::normalize_path(path);
        self.removed.remove(&normalized);
        let size = data.len() as u32;
        let compressed = compress_package_entry(&data, 3);
        let stored = if compressed.len() < data.len() {
            compressed
        } else {
            data
        };
        let file = AddedFile {
            original_name: path.to_string(),
            size,
            stored,
        };
        self.added.insert(normalized, file);
    }

    /// Remove a file. Returns true if file was present (in added or in source and not already
    /// removed), false otherwise.
    pub fn remove_file(&mut self, path: &str) -> bool {
        let normalized = FileEntry::normalize_path(path);

        if self.added.remove(&normalized).is_some() {
            return true;
        }

        if let Some(ref source) = self.source {
            let in_source = source
                .info
                .files
                .binary_search_by(|e| e.normalized_name.cmp(&normalized))
                .is_ok();

            if in_source && !self.removed.contains(&normalized) {
                self.removed.insert(normalized);
                return true;
            }
        }

        false
    }

    /// Return the final file set: (source files - removed - overwritten by added) + added, sorted.
    pub fn file_list(&self) -> Vec<&str> {
        let mut names: Vec<&str> = Vec::new();

        if let Some(ref source) = self.source {
            for entry in &source.info.files {
                if !self.removed.contains(&entry.normalized_name)
                    && !self.added.contains_key(&entry.normalized_name)
                {
                    names.push(&entry.normalized_name);
                }
            }
        }

        for normalized in self.added.keys() {
            names.push(normalized.as_str());
        }

        names.sort();
        names
    }

    /// Number of files in the final set.
    pub fn file_count(&self) -> usize {
        let source_count = self.source.as_ref().map_or(0, |s| {
            s.info
                .files
                .iter()
                .filter(|e| {
                    !self.removed.contains(&e.normalized_name)
                        && !self.added.contains_key(&e.normalized_name)
                })
                .count()
        });
        source_count + self.added.len()
    }

    /// Return source version if available, else 0x20002.
    pub fn default_version(&self) -> u32 {
        self.source
            .as_ref()
            .map(|s| s.info.meta_header.version)
            .unwrap_or(0x20002)
    }

    fn default_description() -> [u8; 252] {
        let mut desc = [0u8; 252];
        let msg = b"Angelica File Package";
        desc[..msg.len()].copy_from_slice(msg);
        desc
    }

    fn find_source_entry<'a>(source: &'a PackageSource<R>, name: &str) -> Option<&'a FileEntry> {
        source
            .info
            .files
            .binary_search_by(|e| e.normalized_name.as_str().cmp(name))
            .ok()
            .map(|idx| &source.info.files[idx])
    }

    fn layout(&self, version: u32, config: &PackageConfig) -> Result<PackageLayout<'_, R>> {
        let files = self
            .file_list()
            .into_iter()
            .map(|name| {
                if let Some(file) = self.added.get(name) {
                    return Ok(StoredFile {
                        name: &file.original_name,
                        size: file.size,
                        data: StoredData::Bytes(&file.stored),
                    });
                }
                let source = self
                    .source
                    .as_ref()
                    .expect("file in list but not in added implies source exists");
                let entry = Self::find_source_entry(source, name)
                    .ok_or_else(|| eyre!("Source entry not found: {}", name))?;
                Ok(StoredFile::from_source(entry, &source.content))
            })
            .collect::<Result<Vec<_>>>()?;

        let wide = PckVersion::from_raw(version)? == PckVersion::V3;
        let meta = match &self.source {
            Some(src) => PackageMeta {
                version,
                flags: src.info.package_header.flags,
                description: src.info.package_header.description,
                key1: src.info.key_header.key1,
                key2: src.info.key_header.key2,
                wide,
            },
            None => PackageMeta {
                version,
                flags: 0,
                description: Self::default_description(),
                key1: config.key1,
                key2: config.key2,
                wide,
            },
        };

        PackageLayout::new(files, meta, config)
    }

    /// Sizes of the files the package is split into by [`save_parts`](Self::save_parts):
    /// `.pck`, `.pkx`, `.pkx1`, …
    pub fn part_sizes(&self, version: u32, config: &PackageConfig) -> Result<Vec<u64>> {
        Ok(self.layout(version, config)?.part_sizes())
    }

    /// Write the package from start to end, split into parts like the game does it.
    /// Only a few megabytes, or the largest file, are kept in memory besides the added files.
    pub async fn save_parts(
        &self,
        sink: &mut impl PackageSink,
        version: u32,
        config: &PackageConfig,
    ) -> Result<()> {
        self.layout(version, config)?.write_to(sink).await
    }

    /// Serialize the package to a single stream.
    pub async fn save_to<W: Write>(
        &self,
        writer: &mut W,
        version: u32,
        config: &PackageConfig,
    ) -> Result<()> {
        self.save_parts(&mut SingleStream(writer), version, config)
            .await
    }

    /// Serialize the package to a `Vec<u8>`.
    pub async fn to_bytes(&self, version: u32, config: &PackageConfig) -> Result<Vec<u8>> {
        let mut bytes = Vec::new();
        self.save_to(&mut bytes, version, config).await?;
        Ok(bytes)
    }

    /// Save the package to `path`, continuing in `.pkx`, `.pkx1`, … next to it if it is too big for
    /// one file. Existing files are replaced only after everything is written.
    #[cfg(feature = "fs")]
    pub async fn save<P: AsRef<Path>>(
        &self,
        path: P,
        version: u32,
        config: &PackageConfig,
    ) -> Result<()> {
        save_files(&self.layout(version, config)?, path.as_ref()).await
    }
}

impl<R: DataReader> Default for PackageBuilder<R> {
    fn default() -> Self {
        Self::new()
    }
}
