use autoangel_core::patch::{self, FileState, PatchFile};
use wasm_bindgen::prelude::*;

/// Creates a patch in the format of `git diff --binary` piece by piece: the patch is `header()`
/// followed by all that `addFile()` returned.
#[wasm_bindgen]
#[derive(Default)]
pub struct PatchBuilder {
    inner: patch::PatchBuilder,
}

#[wasm_bindgen]
impl PatchBuilder {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }

    /// Returns the part of the patch for one file, empty if it is not changed.
    /// Omit `oldContent` for an added file and `newContent` for a removed one.
    #[wasm_bindgen(js_name = "addFile")]
    pub fn add_file(
        &mut self,
        path: &str,
        #[wasm_bindgen(js_name = "oldContent")] old: Option<Vec<u8>>,
        #[wasm_bindgen(js_name = "newContent")] new: Option<Vec<u8>>,
    ) -> Result<Vec<u8>, JsError> {
        self.inner
            .add_file(path, old.as_deref(), new.as_deref())
            .map_err(|e| crate::format_error(&e))
    }

    /// The beginning of the patch: version, `description` if any, and the list of files given to
    /// `addFile()`.
    #[wasm_bindgen]
    pub fn header(&self, description: Option<String>) -> String {
        self.inner.header(&description.unwrap_or_default())
    }
}

/// A patch made by `PatchBuilder` or `git diff --binary`.
#[wasm_bindgen]
pub struct Patch {
    inner: patch::Patch,
}

#[wasm_bindgen]
impl Patch {
    #[wasm_bindgen]
    pub fn parse(bytes: Vec<u8>) -> Result<Patch, JsError> {
        let inner = patch::Patch::parse(bytes).map_err(|e| crate::format_error(&e))?;
        Ok(Self { inner })
    }

    /// Version of the format; `undefined` for a patch made by git.
    #[wasm_bindgen(getter)]
    pub fn version(&self) -> Option<String> {
        self.inner.version().map(str::to_string)
    }

    /// All text before the first file, except for the version.
    #[wasm_bindgen(getter)]
    pub fn description(&self) -> String {
        self.inner.description().to_string()
    }

    #[wasm_bindgen]
    pub fn files(&self) -> Vec<PatchFile> {
        self.inner.files().to_vec()
    }

    /// Whether a file is as before the patch, as after it, or neither.
    /// Omit `content` for a missing file.
    #[wasm_bindgen(unchecked_return_type = "'old' | 'new' | 'other'")]
    pub fn state(&self, path: &str, content: Option<Vec<u8>>) -> Result<String, JsError> {
        let state = self
            .inner
            .state(path, content.as_deref())
            .map_err(|e| crate::format_error(&e))?;
        Ok(match state {
            FileState::Old => "old",
            FileState::New => "new",
            FileState::Other => "other",
        }
        .to_string())
    }

    /// Change the old content of a file into the new one; `undefined` is for a missing file.
    /// A text may have other changes if the lines around those of the patch are the same,
    /// and a binary file must be exactly the one the patch was made for.
    #[wasm_bindgen]
    pub fn apply(&self, path: &str, content: Option<Vec<u8>>) -> Result<Option<Vec<u8>>, JsError> {
        self.inner
            .apply(path, content.as_deref())
            .map_err(|e| crate::format_error(&e))
    }

    /// Change the new content of a file back into the old one, see `apply()`.
    #[wasm_bindgen]
    pub fn revert(&self, path: &str, content: Option<Vec<u8>>) -> Result<Option<Vec<u8>>, JsError> {
        self.inner
            .revert(path, content.as_deref())
            .map_err(|e| crate::format_error(&e))
    }
}
