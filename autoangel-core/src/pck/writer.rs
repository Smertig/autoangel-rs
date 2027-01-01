use std::io::Write;

use eyre::Result;

use crate::util::data_source::{DataReader, DataSource};

use super::package::{
    FileEntry, FileGbkEntry, KeyHeader, PackageConfig, PackageHeader, PackageMetaHeader,
    PckVersion, encode_gbk_filename, pad_filename, write_entry_table,
};

/// Size limits of the parts, as in the game: every offset up to `FIRST_PART_SIZE` is in the
/// `.pck`, and each of the following `.pkx`, `.pkx1`, `.pkx2`, … continues it.
const FIRST_PART_SIZE: u64 = 0x7fff_ff00;
const NEXT_PART_SIZE: u64 = 2 * FIRST_PART_SIZE;

/// Chunks are collected up to this size, so that small files don't cost a write each.
const CHUNK_SIZE: usize = 4 * 1024 * 1024;

/// Receives a package in the order of its bytes, part by part.
pub trait PackageSink {
    /// Append `chunk` to the part number `part`: 0 is the `.pck`, 1 the `.pkx`, 2 the `.pkx1`, …
    #[allow(async_fn_in_trait)] // Static dispatch only, as in `DataReader`
    async fn write(&mut self, part: usize, chunk: &[u8]) -> Result<()>;
}

/// Writes all parts one after another into a single stream.
pub(crate) struct SingleStream<'a, W: Write>(pub(crate) &'a mut W);

impl<W: Write> PackageSink for SingleStream<'_, W> {
    async fn write(&mut self, _part: usize, chunk: &[u8]) -> Result<()> {
        Ok(self.0.write_all(chunk)?)
    }
}

pub(crate) enum StoredData<'a, R: DataReader> {
    Bytes(&'a [u8]),
    Source {
        content: &'a DataSource<R>,
        offset: u64,
        size: u32,
    },
}

/// A file as it is stored in the package, compressed or not.
pub(crate) struct StoredFile<'a, R: DataReader> {
    pub(crate) name: &'a str,
    pub(crate) size: u32,
    pub(crate) data: StoredData<'a, R>,
}

impl<'a, R: DataReader> StoredFile<'a, R> {
    pub(crate) fn from_source(entry: &'a FileEntry, content: &'a DataSource<R>) -> Self {
        StoredFile {
            name: &entry.original_name,
            size: entry.size,
            data: StoredData::Source {
                content,
                offset: entry.offset,
                size: entry.compressed_size,
            },
        }
    }

    fn stored_size(&self) -> u32 {
        match self.data {
            StoredData::Bytes(bytes) => bytes.len() as u32,
            StoredData::Source { size, .. } => size,
        }
    }
}

/// What a package has besides its files.
pub(crate) struct PackageMeta {
    pub(crate) version: u32,
    pub(crate) flags: u32,
    pub(crate) description: [u8; 252],
    pub(crate) key1: u32,
    pub(crate) key2: u32,
    pub(crate) wide: bool,
}

/// A package ready to be written: everything but the data of the files is already known,
/// so it is written from start to end without returning to the header.
pub(crate) struct PackageLayout<'a, R: DataReader> {
    head: Vec<u8>,
    data: Vec<StoredData<'a, R>>,
    tail: Vec<u8>,
    size: u64,
}

impl<'a, R: DataReader> PackageLayout<'a, R> {
    /// The entry table keeps the order of `files`. Their data is placed in the order of the source
    /// package, which is then read sequentially; new files come last.
    pub(crate) fn new(
        files: Vec<StoredFile<'a, R>>,
        meta: PackageMeta,
        config: &PackageConfig,
    ) -> Result<Self> {
        let version = PckVersion::from_raw(meta.version)?;
        let mut key_header = KeyHeader {
            key1: meta.key1,
            headers_end_offset: 0,
            key2: meta.key2,
            wide: meta.wide,
        };

        let mut entries = files
            .iter()
            .map(|file| {
                Ok(FileGbkEntry {
                    filename: pad_filename(&encode_gbk_filename(file.name)?)?,
                    offset: 0,
                    size: file.size,
                    compressed_size: file.stored_size(),
                })
            })
            .collect::<Result<Vec<_>>>()?;

        let mut files: Vec<_> = files.into_iter().enumerate().collect();
        files.sort_by_key(|(_, file)| match file.data {
            StoredData::Source { offset, .. } => offset,
            StoredData::Bytes(_) => u64::MAX,
        });

        let mut offset = key_header.size() as u64;
        for (index, file) in &files {
            entries[*index].offset = offset;
            offset += file.stored_size() as u64;
        }

        let mut tail = Vec::new();
        write_entry_table(&entries, version, config, &mut tail)?;
        PackageHeader {
            guard1: config.guard1,
            version: meta.version,
            entry_offset: offset ^ version.entry_offset_key(config.key1),
            flags: meta.flags,
            description: meta.description,
            guard2: config.guard2,
        }
        .save(&mut tail, version)?;
        PackageMetaHeader {
            version: meta.version,
            file_count: entries.len() as u32,
        }
        .save(&mut tail)?;

        let size = offset + tail.len() as u64;
        key_header.headers_end_offset = size;
        let mut head = Vec::new();
        key_header.save(&mut head)?;

        Ok(PackageLayout {
            head,
            data: files.into_iter().map(|(_, file)| file.data).collect(),
            tail,
            size,
        })
    }

    pub(crate) fn part_sizes(&self) -> Vec<u64> {
        part_sizes(self.size, FIRST_PART_SIZE, NEXT_PART_SIZE)
    }

    pub(crate) async fn write_to(&self, sink: &mut impl PackageSink) -> Result<()> {
        self.write_parts(sink, self.part_sizes(), CHUNK_SIZE).await
    }

    async fn write_parts(
        &self,
        sink: &mut impl PackageSink,
        part_sizes: Vec<u64>,
        chunk_size: usize,
    ) -> Result<()> {
        let mut splitter = Splitter {
            sink,
            part: 0,
            left: part_sizes,
        };
        let mut buffer = self.head.clone();

        for data in &self.data {
            match *data {
                StoredData::Bytes(bytes) => buffer.extend_from_slice(bytes),
                StoredData::Source {
                    content,
                    offset,
                    size,
                } => {
                    content
                        .read_at(offset, size as usize, |b| buffer.extend_from_slice(b))
                        .await?
                }
            }
            if buffer.len() >= chunk_size {
                splitter.write(&buffer).await?;
                buffer.clear();
            }
        }

        splitter.write(&buffer).await?;
        splitter.write(&self.tail).await
    }
}

fn part_sizes(total: u64, first: u64, next: u64) -> Vec<u64> {
    let mut sizes = vec![total.min(first)];
    let mut left = total - sizes[0];
    while left > 0 {
        let size = left.min(next);
        sizes.push(size);
        left -= size;
    }
    sizes
}

struct Splitter<'a, S: PackageSink> {
    sink: &'a mut S,
    part: usize,
    /// Bytes still to be written into each part.
    left: Vec<u64>,
}

impl<S: PackageSink> Splitter<'_, S> {
    async fn write(&mut self, mut bytes: &[u8]) -> Result<()> {
        while !bytes.is_empty() {
            if self.left[self.part] == 0 {
                self.part += 1;
            }
            let left = &mut self.left[self.part];
            let (chunk, rest) = bytes.split_at((*left).min(bytes.len() as u64) as usize);
            *left -= chunk.len() as u64;
            self.sink.write(self.part, chunk).await?;
            bytes = rest;
        }
        Ok(())
    }
}

#[cfg(feature = "fs")]
pub(crate) use files::save_files;

#[cfg(feature = "fs")]
mod files {
    use super::*;
    use std::ffi::OsString;
    use std::fs::File;
    use std::io::ErrorKind;
    use std::path::{Path, PathBuf};

    struct PartFile {
        path: PathBuf,
        temp_path: PathBuf,
        file: File,
    }

    /// Parts in temporary files next to their final places; removed unless replaced by `commit`.
    pub(super) struct PartFiles {
        path: PathBuf,
        parts: Vec<PartFile>,
    }

    impl PartFiles {
        pub(super) fn new(path: &Path) -> Self {
            PartFiles {
                path: path.to_path_buf(),
                parts: Vec::new(),
            }
        }

        fn part_path(&self, part: usize) -> PathBuf {
            match part {
                0 => self.path.clone(),
                1 => self.path.with_extension("pkx"),
                _ => self.path.with_extension(format!("pkx{}", part - 1)),
            }
        }

        pub(super) fn commit(mut self) -> Result<()> {
            for part in &self.parts {
                part.file.sync_all()?;
            }
            // The `.pck` is last: it refers to the others.
            while let Some(part) = self.parts.last() {
                std::fs::rename(&part.temp_path, &part.path)?;
                self.parts.pop();
            }
            Ok(())
        }
    }

    impl Drop for PartFiles {
        fn drop(&mut self) {
            for part in &self.parts {
                let _ = std::fs::remove_file(&part.temp_path);
            }
        }
    }

    impl PackageSink for PartFiles {
        async fn write(&mut self, part: usize, chunk: &[u8]) -> Result<()> {
            if part == self.parts.len() {
                let path = self.part_path(part);
                let (temp_path, file) = create_temp_file(&path)?;
                self.parts.push(PartFile {
                    path,
                    temp_path,
                    file,
                });
            }
            Ok(self.parts[part].file.write_all(chunk)?)
        }
    }

    /// Create a new file next to `path`, never touching one that is already there.
    fn create_temp_file(path: &Path) -> Result<(PathBuf, File)> {
        let mut number = 0;
        loop {
            let mut temp_path = OsString::from(path);
            temp_path.push(format!(".{number}.tmp"));
            match File::create_new(&temp_path) {
                Ok(file) => return Ok((temp_path.into(), file)),
                Err(e) if e.kind() == ErrorKind::AlreadyExists => number += 1,
                Err(e) => return Err(e.into()),
            }
        }
    }

    /// Write the package next to `path` and then replace the files there, so that they stay whole
    /// if writing fails, and the package being saved may itself be read from them.
    pub(crate) async fn save_files<R: DataReader>(
        layout: &PackageLayout<'_, R>,
        path: &Path,
    ) -> Result<()> {
        let mut files = PartFiles::new(path);
        layout.write_to(&mut files).await?;
        files.commit()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pck::builder::PackageBuilder;
    use crate::pck::package::{PackageInfo, PackageSource};
    use crate::util::data_source::MultiReader;
    use pollster::block_on;
    use std::sync::Arc;

    const V2: u32 = 0x20002;
    const V3: u32 = 0x20003;

    #[derive(Default)]
    struct Parts(Vec<Vec<u8>>);

    impl PackageSink for Parts {
        async fn write(&mut self, part: usize, chunk: &[u8]) -> Result<()> {
            assert!(!chunk.is_empty());
            if part == self.0.len() {
                self.0.push(Vec::new());
            }
            assert_eq!(part + 1, self.0.len(), "parts are written one by one");
            self.0[part].extend_from_slice(chunk);
            Ok(())
        }
    }

    fn meta(version: u32) -> PackageMeta {
        let mut description = [0; 252];
        description[..21].copy_from_slice(b"Angelica File Package");
        PackageMeta {
            version,
            flags: 0,
            description,
            key1: 1,
            key2: 2,
            wide: version == V3,
        }
    }

    fn parse<R: DataReader>(content: DataSource<R>) -> PackageSource<R> {
        let info = block_on(PackageInfo::parse(
            &content,
            Default::default(),
            Default::default(),
        ))
        .unwrap();
        PackageSource { info, content }
    }

    fn sample() -> Vec<u8> {
        let mut builder = PackageBuilder::<Vec<u8>>::new();
        builder.add_file("b.txt", vec![7; 5000]);
        builder.add_file("a.bin", (0..=255).collect());
        block_on(builder.to_bytes(V2, &Default::default())).unwrap()
    }

    #[test]
    fn parts_join_into_the_single_stream() {
        for version in [V2, V3] {
            let config = PackageConfig::default();
            let contents: Vec<Vec<u8>> = (0..20u8).map(|i| vec![i; 37 * i as usize]).collect();
            let names: Vec<String> = (0..20).map(|i| format!("dir\\{i:02}.bin")).collect();
            let files = names.iter().zip(&contents).map(|(name, data)| StoredFile {
                name,
                size: data.len() as u32,
                data: StoredData::<Vec<u8>>::Bytes(data),
            });
            let layout = PackageLayout::new(files.collect(), meta(version), &config).unwrap();
            let mut whole = Vec::new();
            block_on(layout.write_to(&mut SingleStream(&mut whole))).unwrap();
            assert_eq!(layout.part_sizes(), [whole.len() as u64]);

            for (first, next) in [(1, 7), (100, 200), (whole.len() as u64 - 1, 5)] {
                for chunk_size in [1, 150, CHUNK_SIZE] {
                    let sizes = part_sizes(whole.len() as u64, first, next);
                    let mut parts = Parts::default();
                    block_on(layout.write_parts(&mut parts, sizes.clone(), chunk_size)).unwrap();
                    let written: Vec<u64> = parts.0.iter().map(|p| p.len() as u64).collect();
                    assert_eq!(written, sizes);
                    assert_eq!(parts.0.concat(), whole);

                    let readers = parts.0.into_iter().map(Arc::new).collect();
                    let package =
                        parse(DataSource::from_reader(Arc::new(MultiReader::new(readers))));
                    for (name, data) in names.iter().zip(&contents) {
                        let read = block_on(package.info.get_file(&package.content, name));
                        assert_eq!(read.as_ref(), Some(data), "{name}");
                    }
                }
            }
        }
    }

    #[test]
    fn part_sizes_match_the_game() {
        let sizes = |total| part_sizes(total, FIRST_PART_SIZE, NEXT_PART_SIZE);
        assert_eq!(sizes(0x7fff_ff00), [0x7fff_ff00]);
        assert_eq!(sizes(0x7fff_ff01), [0x7fff_ff00, 1]);
        assert_eq!(sizes(0xffff_ffff), [0x7fff_ff00, 0x8000_00ff]);
        assert_eq!(
            sizes(3 * 0x7fff_ff00 + 5),
            [0x7fff_ff00, 2 * 0x7fff_ff00, 5]
        );
    }

    #[test]
    fn size_over_4_gb_needs_v3() {
        let content = DataSource::from_bytes(Vec::new());
        let layout = |version| {
            let files = ["a", "b", "c"].map(|name| StoredFile {
                name,
                size: 0x7000_0000,
                data: StoredData::Source {
                    content: &content,
                    offset: 0,
                    size: 0x7000_0000,
                },
            });
            PackageLayout::new(files.into(), meta(version), &Default::default())
        };
        assert!(layout(V2).is_err());

        let layout = layout(V3).unwrap();
        assert_eq!(layout.part_sizes().len(), 2);
        assert_eq!(layout.head[4..12], layout.size.to_le_bytes());
    }

    #[test]
    fn untouched_files_keep_stored_bytes_and_order() {
        let source = Arc::new(parse(DataSource::from_bytes(sample())));
        let mut builder = PackageBuilder::from_package(Arc::clone(&source));
        builder.add_file("0.txt", b"new".to_vec());
        let bytes = block_on(builder.to_bytes(V2, &Default::default())).unwrap();
        let saved = parse(DataSource::from_bytes(bytes));

        let stored = |package: &PackageSource<Vec<u8>>, name: &str| {
            let entry = &package.info.find_prefix(name)[0];
            let size = entry.compressed_size as usize;
            let read = package.content.read_at(entry.offset, size, |b| b.to_vec());
            (entry.offset, entry.size, block_on(read).unwrap())
        };
        for name in ["a.bin", "b.txt"] {
            assert_eq!(stored(&saved, name), stored(&source, name));
        }
        assert!(stored(&saved, "0.txt").0 > stored(&saved, "b.txt").0);
    }

    #[cfg(feature = "fs")]
    mod files {
        use super::*;
        use std::path::PathBuf;

        struct TempDir(PathBuf);

        impl TempDir {
            fn new(name: &str) -> Self {
                let dir =
                    std::env::temp_dir().join(format!("autoangel-{}-{name}", std::process::id()));
                std::fs::create_dir_all(&dir).unwrap();
                TempDir(dir)
            }

            fn names(&self) -> Vec<String> {
                let mut names: Vec<_> = std::fs::read_dir(&self.0)
                    .unwrap()
                    .map(|e| e.unwrap().file_name().into_string().unwrap())
                    .collect();
                names.sort();
                names
            }
        }

        impl Drop for TempDir {
            fn drop(&mut self) {
                let _ = std::fs::remove_dir_all(&self.0);
            }
        }

        #[test]
        fn parts_are_named_as_in_the_game() {
            let dir = TempDir::new("names");
            let mut files = super::super::files::PartFiles::new(&dir.0.join("models.pck"));
            for part in 0..4 {
                block_on(files.write(part, &[part as u8])).unwrap();
            }
            files.commit().unwrap();
            assert_eq!(
                dir.names(),
                ["models.pck", "models.pkx", "models.pkx1", "models.pkx2"]
            );
            assert_eq!(std::fs::read(dir.0.join("models.pkx1")).unwrap(), [2]);
        }

        #[test]
        fn temporary_files_do_not_overwrite_others() {
            let dir = TempDir::new("temporary");
            let path = dir.0.join("a.pck");
            let other = dir.0.join("a.pck.0.tmp");
            std::fs::write(&other, b"other").unwrap();

            // Two saves to the same path at once
            let mut saves = [1, 2].map(|i| (i, super::super::files::PartFiles::new(&path)));
            for (i, files) in &mut saves {
                block_on(files.write(0, &[*i])).unwrap();
            }
            for (i, files) in saves {
                files.commit().unwrap();
                assert_eq!(std::fs::read(&path).unwrap(), [i]);
            }
            assert_eq!(std::fs::read(&other).unwrap(), b"other");
            assert_eq!(dir.names(), ["a.pck", "a.pck.0.tmp"]);
        }

        #[test]
        fn failed_save_keeps_the_old_file() {
            let dir = TempDir::new("failed");
            let path = dir.0.join("a.pck");
            std::fs::write(&path, b"old").unwrap();

            // The first file is flushed to disk before reading the second one fails.
            let content = DataSource::from_bytes(vec![0; CHUNK_SIZE]);
            let file = |name, offset| StoredFile {
                name,
                size: CHUNK_SIZE as u32,
                data: StoredData::Source {
                    content: &content,
                    offset,
                    size: CHUNK_SIZE as u32,
                },
            };
            let save = |files| {
                let layout = PackageLayout::new(files, meta(V2), &Default::default()).unwrap();
                block_on(save_files(&layout, &path))
            };

            assert!(save(vec![file("a", 0), file("b", 1)]).is_err());
            assert_eq!(std::fs::read(&path).unwrap(), b"old");
            assert_eq!(dir.names(), ["a.pck"]);

            save(vec![file("a", 0)]).unwrap();
            assert!(std::fs::read(&path).unwrap().len() > CHUNK_SIZE);
            assert_eq!(dir.names(), ["a.pck"]);
        }
    }
}
