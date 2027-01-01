//! Patches in the format of `git diff --binary`, which `git apply` understands too.
//!
//! Text before the first `diff --git` is ignored by git. [`PatchBuilder`] puts there the version
//! of the format, a description and a list of the files:
//!
//! ```text
//! AutoAngel-Patch: 1.0
//!
//! <description>
//!
//! models: 1 added, 1 changed
//!
//!  models/a.ecm | +1 -1
//!  models/b.ski | Bin 0 -> 51904 bytes
//!
//! diff --git a/models/a.ecm b/models/a.ecm
//! ```
//!
//! The major version is raised when older readers would apply a patch wrongly, so they refuse it.
//! Anything that is safe to ignore, such as new `Name: value` lines next to the version, raises
//! only the minor one.

mod binary;
mod build;
mod read;

pub use build::PatchBuilder;
pub use read::{FileState, Patch, PatchFile};

const VERSION_KEY: &str = "AutoAngel-Patch: ";
const VERSION: &str = "1.0";
const SUPPORTED_MAJOR: u32 = 1;

const NO_FILE: &str = "0000000000000000000000000000000000000000";

/// The name git gives to this content.
fn git_hash(content: &[u8]) -> String {
    use sha1::{Digest, Sha1};
    let digest = Sha1::new()
        .chain_update(format!("blob {}\0", content.len()))
        .chain_update(content)
        .finalize();
    digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests;
