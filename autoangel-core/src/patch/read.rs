use std::collections::HashSet;
use std::ops::Range;

use diffy::apply_bytes;
use diffy::binary::BinaryPatch;
use diffy::patch_set::{FileOperation, FilePatch, ParseOptions, PatchKind, PatchSet};
use eyre::{OptionExt, Result, WrapErr, bail};
use itertools::Itertools;
use macro_rules_attribute::apply;

use crate::model::bindable;

use super::build::check_path;
use super::{NO_FILE, SUPPORTED_MAJOR, VERSION_KEY, git_hash};

/// A file changed by a patch.
#[apply(bindable)]
pub struct PatchFile {
    /// Path separated by `/`.
    pub path: String,
    /// Git hash of the old content, or its beginning; none if the patch adds the file.
    pub old_hash: Option<String>,
    /// Git hash of the new content, or its beginning; none if the patch removes the file.
    pub new_hash: Option<String>,
    pub binary: bool,
}

/// What a file is, compared with the versions in a patch.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileState {
    /// As before the patch.
    Old,
    /// As after the patch.
    New,
    Other,
}

/// A parsed patch. Contents of the files are decoded only on request.
pub struct Patch {
    data: Vec<u8>,
    version: Option<String>,
    description: String,
    files: Vec<PatchFile>,
    /// Where the changes of each file are in `data`
    sections: Vec<Range<usize>>,
}

impl Patch {
    /// Read a patch of [`PatchBuilder`](super::PatchBuilder) or of `git diff --binary`.
    pub fn parse(data: Vec<u8>) -> Result<Self> {
        // Inside the changes, no line can begin like this
        let mut starts = Vec::new();
        let mut position = 0;
        for line in data.split_inclusive(|&b| b == b'\n') {
            if line.starts_with(b"diff --git ") {
                starts.push(position);
            }
            position += line.len();
        }
        starts.push(data.len());

        let (version, description) = parse_header(&data[..starts[0]])?;
        let mut files: Vec<PatchFile> = Vec::new();
        let mut sections = Vec::new();
        let mut paths = HashSet::new();
        for (&start, &end) in starts.iter().tuple_windows() {
            if let Some(file) = parse_file(&data[start..end])? {
                if !paths.insert(file.path.clone()) {
                    bail!("The patch changes {} twice", file.path);
                }
                files.push(file);
                sections.push(start..end);
            }
        }

        Ok(Patch {
            version,
            description,
            files,
            sections,
            data,
        })
    }

    /// Version of the format, none for a patch made by git.
    pub fn version(&self) -> Option<&str> {
        self.version.as_deref()
    }

    /// All text before the first file, except for the version.
    pub fn description(&self) -> &str {
        &self.description
    }

    pub fn files(&self) -> &[PatchFile] {
        &self.files
    }

    fn find(&self, path: &str) -> Result<usize> {
        let index = self.files.iter().position(|f| f.path == path);
        index.ok_or_eyre("The patch doesn't change this file")
    }

    /// Compare a file with its versions in the patch; `None` is for a missing file.
    pub fn state(&self, path: &str, content: Option<&[u8]>) -> Result<FileState> {
        let file = &self.files[self.find(path)?];
        let hash = content.map(git_hash);
        Ok(if is_version(&file.old_hash, &hash) {
            FileState::Old
        } else if is_version(&file.new_hash, &hash) {
            FileState::New
        } else {
            FileState::Other
        })
    }

    /// Change the old content of a file into the new one; `None` is for a missing file.
    ///
    /// A text may have other changes if the lines around those of the patch are the same,
    /// and a binary file must be exactly the one the patch was made for.
    pub fn apply(&self, path: &str, content: Option<&[u8]>) -> Result<Option<Vec<u8>>> {
        self.change(path, content, false)
            .wrap_err_with(|| format!("Cannot apply the patch to {path}"))
    }

    /// Change the new content of a file back into the old one, see [`apply`](Self::apply).
    pub fn revert(&self, path: &str, content: Option<&[u8]>) -> Result<Option<Vec<u8>>> {
        self.change(path, content, true)
            .wrap_err_with(|| format!("Cannot revert the patch of {path}"))
    }

    fn change(&self, path: &str, content: Option<&[u8]>, revert: bool) -> Result<Option<Vec<u8>>> {
        let index = self.find(path)?;
        let file = &self.files[index];
        let (from, to) = match revert {
            false => (&file.old_hash, &file.new_hash),
            true => (&file.new_hash, &file.old_hash),
        };
        match (from, content) {
            (None, Some(_)) => bail!("The file already exists"),
            (Some(_), None) => bail!("The file is missing"),
            _ => {}
        }
        let exact = is_version(from, &content.map(git_hash));
        let content = content.unwrap_or_default();

        let changes = parse_section(&self.data[self.sections[index].clone()])?;
        let result = match changes.patch() {
            PatchKind::Text(patch) if patch.hunks().is_empty() && !exact => {
                bail!("The file is not empty")
            }
            PatchKind::Text(patch) => match revert {
                false => apply_bytes(content, patch),
                true => apply_bytes(content, &patch.reverse()),
            }
            .wrap_err("The lines changed by the patch are different in the file")?,
            PatchKind::Binary(_) if !exact => {
                bail!("The file is not the one the patch was made for")
            }
            PatchKind::Binary(patch) => match revert {
                false => patch.apply(content)?,
                true => patch.apply_reverse(content)?,
            },
        };

        if exact && to.is_some() {
            check_result(to, &result)?;
        }
        if to.is_none() {
            if !result.is_empty() {
                bail!("The file to remove has other changes");
            }
            return Ok(None);
        }
        Ok(Some(result))
    }
}

/// Patches of git may have only the beginning of a hash.
fn is_version(expected: &Option<String>, hash: &Option<String>) -> bool {
    match (expected, hash) {
        (Some(expected), Some(hash)) => hash.starts_with(expected.as_str()),
        (None, None) => true,
        _ => false,
    }
}

fn check_result(expected: &Option<String>, content: &[u8]) -> Result<()> {
    if !is_version(expected, &Some(git_hash(content))) {
        bail!("The patch is damaged: the result doesn't match its hash");
    }
    Ok(())
}

/// Returns the version and the description.
fn parse_header(header: &[u8]) -> Result<(Option<String>, String)> {
    let header = String::from_utf8_lossy(header);
    let Some(rest) = header.strip_prefix(VERSION_KEY) else {
        return Ok((None, header.trim().to_string()));
    };

    let mut lines = rest.lines();
    let version = lines.next().unwrap_or_default().trim();
    match version.split('.').next().unwrap_or_default().parse::<u32>() {
        Ok(major) if major <= SUPPORTED_MAJOR => {}
        Ok(_) => bail!("The patch has a newer format ({version}), update AutoAngel to read it"),
        Err(_) => bail!("Invalid version of the patch: {version:?}"),
    }
    // `Name: value` lines up to an empty one, unknown to this version
    let description = lines.skip_while(|line| !line.trim().is_empty()).join("\n");
    Ok((Some(version.to_string()), description.trim().to_string()))
}

fn parse_section(section: &[u8]) -> Result<FilePatch<'_, [u8]>> {
    let patch = PatchSet::parse_bytes(section, ParseOptions::gitdiff()).next();
    Ok(patch.ok_or_eyre("No changes")??)
}

/// Returns `None` if nothing but the mode of the file is changed.
fn parse_file(section: &[u8]) -> Result<Option<PatchFile>> {
    let mut lines = section.split(|&b| b == b'\n');
    let title = String::from_utf8_lossy(lines.next().unwrap_or_default());
    // index <old>..<new> [<mode>], which `diffy` skips
    let index = lines
        .take_while(|line| !line.starts_with(b"--- ") && !line.starts_with(b"GIT "))
        .find_map(|line| line.strip_prefix(b"index "));
    parse_changes(section, index).wrap_err_with(|| format!("Cannot read the patch: {title}"))
}

fn parse_changes(section: &[u8], index: Option<&[u8]>) -> Result<Option<PatchFile>> {
    let changes = parse_section(section)?;
    let operation = changes.operation().strip_prefix(1);
    let path = match &operation {
        FileOperation::Create(path) | FileOperation::Delete(path) => path,
        FileOperation::Modify { original, modified } if original == modified => original,
        _ => bail!("Renames are not supported, make the patch with --no-renames"),
    };
    let path = std::str::from_utf8(path)?.to_string();
    check_path(&path)?;

    let (binary, empty) = match changes.patch() {
        PatchKind::Text(patch) => (false, patch.hunks().is_empty()),
        PatchKind::Binary(BinaryPatch::Full { .. }) => (true, false),
        PatchKind::Binary(BinaryPatch::Marker) => {
            bail!("The patch has no content of the file, make it with --binary")
        }
    };
    let Some(index) = index else {
        if !empty {
            bail!("No hashes of the file");
        }
        return Ok(None);
    };
    let (old, new) = std::str::from_utf8(index)?
        .split_whitespace()
        .next()
        .and_then(|hashes| hashes.split_once(".."))
        .ok_or_eyre("Invalid index")?;
    // Git itself doesn't make them shorter. And it requires whole hashes of binary files,
    // as their content is replaced without looking at it.
    let min_len = if binary { NO_FILE.len() } else { 4 };
    if old.len().min(new.len()) < min_len {
        bail!("The hashes of the file are too short, make the patch with --binary");
    }
    let hash = |hash: &str| (!NO_FILE.starts_with(hash)).then(|| hash.to_string());
    let (old_hash, new_hash) = (hash(old), hash(new));
    if empty && old_hash.is_some() == new_hash.is_some() {
        bail!("No changes, the patch is cut off");
    }
    Ok(Some(PatchFile {
        path,
        old_hash,
        new_hash,
        binary,
    }))
}
