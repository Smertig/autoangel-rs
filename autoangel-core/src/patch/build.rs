use std::collections::BTreeMap;
use std::fmt::Write;

use diffy::{DiffOptions, Line};
use eyre::{Result, bail};

use super::{NO_FILE, VERSION, VERSION_KEY, binary, git_hash};

struct FileStat {
    added: bool,
    removed: bool,
    size: String,
}

/// Creates a patch piece by piece, so that it doesn't have to fit into memory: the patch is
/// the [`header`](Self::header) followed by all that [`add_file`](Self::add_file) returned.
#[derive(Default)]
pub struct PatchBuilder {
    files: BTreeMap<String, FileStat>,
}

impl PatchBuilder {
    pub fn new() -> Self {
        Self::default()
    }

    /// Returns the part of the patch for one file, empty if it is not changed. `None` is for
    /// a file that doesn't exist.
    pub fn add_file(
        &mut self,
        path: &str,
        old: Option<&[u8]>,
        new: Option<&[u8]>,
    ) -> Result<Vec<u8>> {
        if old == new {
            return Ok(Vec::new());
        }
        let path = path.replace('\\', "/");
        check_path(&path)?;
        if self.files.contains_key(&path) {
            bail!("{path} is already in the patch");
        }

        let hash = |content: Option<&[u8]>| content.map_or(NO_FILE.into(), git_hash);
        let mut head = format!("diff --git {} {}\n", quote("a", &path), quote("b", &path));
        let mut mode = " 100644";
        if old.is_none() {
            head += "new file mode 100644\n";
            mode = "";
        } else if new.is_none() {
            head += "deleted file mode 100644\n";
            mode = "";
        }
        writeln!(head, "index {}..{}{mode}", hash(old), hash(new))?;

        let (old_bytes, new_bytes) = (old.unwrap_or_default(), new.unwrap_or_default());
        let mut out = head.into_bytes();
        let size;
        if old_bytes.contains(&0) || new_bytes.contains(&0) {
            size = format!("Bin {} -> {} bytes", old_bytes.len(), new_bytes.len());
            binary::write(old_bytes, new_bytes, &mut out);
        } else {
            let name = |side, exists| match exists {
                true => format!("{side}/{path}"),
                false => "/dev/null".to_string(),
            };
            let diff = DiffOptions::new()
                .set_original_filename(name("a", old.is_some()))
                .set_modified_filename(name("b", new.is_some()))
                .create_patch_bytes(old_bytes, new_bytes);
            let lines = || diff.hunks().iter().flat_map(|hunk| hunk.lines());
            let added = lines().filter(|line| matches!(line, Line::Insert(_)));
            let removed = lines().filter(|line| matches!(line, Line::Delete(_)));
            size = format!("+{} -{}", added.count(), removed.count());
            if !diff.hunks().is_empty() {
                out.extend_from_slice(&diff.to_bytes());
            }
        }

        let stat = FileStat {
            added: old.is_none(),
            removed: new.is_none(),
            size,
        };
        self.files.insert(path, stat);
        Ok(out)
    }

    /// The beginning of the patch: version, `description` if any, and the list of files given to
    /// [`add_file`](Self::add_file).
    pub fn header(&self, description: &str) -> String {
        let mut text = String::new();
        let description = description.trim();
        if !description.is_empty() {
            text += &format!("{description}\n\n");
        }

        let mut totals: BTreeMap<&str, [usize; 3]> = BTreeMap::new();
        for (path, file) in &self.files {
            let dir = path.split_once('/').map_or(".", |(dir, _)| dir);
            let kind = match file {
                FileStat { added: true, .. } => 0,
                FileStat { removed: true, .. } => 2,
                _ => 1,
            };
            totals.entry(dir).or_default()[kind] += 1;
        }
        for (dir, counts) in totals {
            let counts: Vec<String> = ["added", "changed", "removed"]
                .iter()
                .zip(counts)
                .filter(|(_, count)| *count > 0)
                .map(|(kind, count)| format!("{count} {kind}"))
                .collect();
            text += &format!("{dir}: {}\n", counts.join(", "));
        }
        text.push('\n');
        for (path, file) in &self.files {
            text += &format!(" {path} | {}\n", file.size);
        }

        let mut out = format!("{VERSION_KEY}{VERSION}\n\n");
        for line in text.lines() {
            // Git would take such a line for a beginning of changes
            let starts = ["diff --git ", "--- ", "@@ -"];
            if starts.iter().any(|start| line.starts_with(start)) {
                out.push(' ');
            }
            out += line;
            out.push('\n');
        }
        out.push('\n');
        out
    }
}

/// Patches get applied to folders too, so a path must not lead out of them.
pub(super) fn check_path(path: &str) -> Result<()> {
    let bad = |part: &str| matches!(part, "" | "." | "..") || part.contains(':');
    if path.split(['/', '\\']).any(bad) || path.contains(char::is_control) {
        bail!("Invalid path in a patch: {path:?}");
    }
    Ok(())
}

/// Git needs quotes only for control characters, which `check_path` forbids, and for these two.
fn quote(side: &str, path: &str) -> String {
    if path.contains(['"', '\\']) {
        format!(
            "\"{side}/{}\"",
            path.replace('\\', "\\\\").replace('"', "\\\"")
        )
    } else {
        format!("{side}/{path}")
    }
}
