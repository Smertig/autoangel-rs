use autoangel_core::patch::{FileState, Patch, PatchBuilder, PatchFile};
use pyo3::prelude::*;
use pyo3::types::PyBytes;

type OptionalBytes<'py> = Option<Bound<'py, PyBytes>>;

/// Creates a patch in the format of ``git diff --binary``.
#[pyclass(name = "PatchBuilder", module = "autoangel")]
pub(crate) struct PyPatchBuilder {
    inner: PatchBuilder,
}

#[pymethods]
impl PyPatchBuilder {
    #[new]
    fn new() -> Self {
        Self {
            inner: PatchBuilder::new(),
        }
    }

    fn add_file<'py>(
        &mut self,
        py: Python<'py>,
        path: &str,
        old: Option<&[u8]>,
        new: Option<&[u8]>,
    ) -> PyResult<Bound<'py, PyBytes>> {
        Ok(PyBytes::new(py, &self.inner.add_file(path, old, new)?))
    }

    #[pyo3(signature = (description=""))]
    fn header(&self, description: &str) -> String {
        self.inner.header(description)
    }
}

/// A patch made by ``PatchBuilder`` or ``git diff --binary``.
#[pyclass(name = "Patch", module = "autoangel", frozen)]
pub(crate) struct PyPatch {
    inner: Patch,
}

#[pymethods]
impl PyPatch {
    #[getter]
    fn version(&self) -> Option<&str> {
        self.inner.version()
    }

    #[getter]
    fn description(&self) -> &str {
        self.inner.description()
    }

    #[getter]
    fn files(&self) -> Vec<PatchFile> {
        self.inner.files().to_vec()
    }

    fn state(&self, path: &str, content: Option<&[u8]>) -> PyResult<&'static str> {
        Ok(match self.inner.state(path, content)? {
            FileState::Old => "old",
            FileState::New => "new",
            FileState::Other => "other",
        })
    }

    fn apply<'py>(
        &self,
        py: Python<'py>,
        path: &str,
        content: Option<&[u8]>,
    ) -> PyResult<OptionalBytes<'py>> {
        let result = self.inner.apply(path, content)?;
        Ok(result.map(|bytes| PyBytes::new(py, &bytes)))
    }

    fn revert<'py>(
        &self,
        py: Python<'py>,
        path: &str,
        content: Option<&[u8]>,
    ) -> PyResult<OptionalBytes<'py>> {
        let result = self.inner.revert(path, content)?;
        Ok(result.map(|bytes| PyBytes::new(py, &bytes)))
    }

    fn __repr__(&self) -> String {
        format!("Patch(files={})", self.inner.files().len())
    }
}

/// Parse a patch.
#[pyfunction]
fn read_patch_bytes(content: &[u8]) -> PyResult<PyPatch> {
    let inner = Patch::parse(content.to_vec())?;
    Ok(PyPatch { inner })
}

pub fn fill_module(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_class::<PyPatchBuilder>()?;
    m.add_class::<PyPatch>()?;
    m.add_class::<PatchFile>()?;
    m.add_function(wrap_pyfunction!(read_patch_bytes, m)?)?;
    Ok(())
}
