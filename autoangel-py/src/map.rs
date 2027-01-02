use autoangel_core::map::scene::{self, Building};
use autoangel_core::map::scene_edit::{
    self, BuildingEdit, BuildingEditResult, BuildingOrientation, EditedBmd,
};
use autoangel_core::model::bmd_build::{BmdBuilder, NewBmdMesh};
use autoangel_core::model::bmd_edit::{self, BmdHull, BmdTransform};
use autoangel_core::util::data_source::DataSource;
use pyo3::prelude::*;

/// Where the Z and Y axes of a building point.
#[pyclass(
    name = "BuildingOrientation",
    module = "autoangel",
    frozen,
    from_py_object
)]
#[derive(Clone, Copy)]
struct PyBuildingOrientation(BuildingOrientation);

#[pymethods]
impl PyBuildingOrientation {
    #[new]
    fn new(dir: [f32; 3], up: [f32; 3]) -> Self {
        Self(BuildingOrientation { dir, up })
    }
}

/// A new building for ``edit_buildings``.
#[pyclass(name = "AddBuilding", module = "autoangel", frozen)]
struct PyAddBuilding(BuildingEdit);

#[pymethods]
impl PyAddBuilding {
    #[new]
    #[pyo3(signature = (path, bmd, pos, orientation=None, scale=None, *, reflect, refract))]
    fn new(
        path: String,
        bmd: Vec<u8>,
        pos: [f32; 3],
        orientation: Option<PyBuildingOrientation>,
        scale: Option<f32>,
        reflect: bool,
        refract: bool,
    ) -> Self {
        Self(BuildingEdit::Add {
            path,
            bmd,
            pos,
            orientation: orientation.map(|o| o.0),
            scale,
            reflect,
            refract,
        })
    }
}

/// A change of the place of a building for ``edit_buildings``.
#[pyclass(name = "MoveBuilding", module = "autoangel", frozen)]
struct PyMoveBuilding(BuildingEdit);

#[pymethods]
impl PyMoveBuilding {
    #[new]
    #[pyo3(signature = (export_id, bmd, pos=None, orientation=None, new_path=None, scale=None))]
    fn new(
        export_id: u32,
        bmd: Vec<u8>,
        pos: Option<[f32; 3]>,
        orientation: Option<PyBuildingOrientation>,
        new_path: Option<String>,
        scale: Option<f32>,
    ) -> Self {
        Self(BuildingEdit::Move {
            export_id,
            bmd,
            pos,
            orientation: orientation.map(|o| o.0),
            scale,
            new_path,
        })
    }
}

/// A removal of a building for ``edit_buildings``.
#[pyclass(name = "DeleteBuilding", module = "autoangel", frozen)]
struct PyDeleteBuilding(BuildingEdit);

#[pymethods]
impl PyDeleteBuilding {
    #[new]
    fn new(export_id: u32) -> Self {
        Self(BuildingEdit::Delete { export_id })
    }
}

#[derive(FromPyObject)]
enum PyBuildingEdit<'py> {
    Add(Bound<'py, PyAddBuilding>),
    Move(Bound<'py, PyMoveBuilding>),
    Delete(Bound<'py, PyDeleteBuilding>),
}

impl From<PyBuildingEdit<'_>> for BuildingEdit {
    fn from(edit: PyBuildingEdit<'_>) -> Self {
        match edit {
            PyBuildingEdit::Add(edit) => edit.get().0.clone(),
            PyBuildingEdit::Move(edit) => edit.get().0.clone(),
            PyBuildingEdit::Delete(edit) => edit.get().0.clone(),
        }
    }
}

/// Read the buildings of a map from its ``.ecwld`` and ``.ecbsd`` files.
#[pyfunction]
fn read_buildings(ecwld: &[u8], ecbsd: &[u8]) -> PyResult<Vec<Building>> {
    let ecwld = DataSource::from_bytes(ecwld.to_vec());
    let ecbsd = DataSource::from_bytes(ecbsd.to_vec());
    Ok(pollster::block_on(scene::read_buildings(&ecwld, &ecbsd))?)
}

/// Add, move and delete buildings of a map.
#[pyfunction]
fn edit_buildings(
    ecwld: &[u8],
    ecbsd: &[u8],
    edits: Vec<PyBuildingEdit<'_>>,
) -> PyResult<BuildingEditResult> {
    let ecwld = DataSource::from_bytes(ecwld.to_vec());
    let ecbsd = DataSource::from_bytes(ecbsd.to_vec());
    let edits: Vec<BuildingEdit> = edits.into_iter().map(Into::into).collect();
    Ok(pollster::block_on(scene_edit::edit_buildings(
        &ecwld, &ecbsd, &edits,
    ))?)
}

/// Read the collision of a building from its ``.bmd``.
#[pyfunction]
fn read_bmd_hulls(data: &[u8]) -> PyResult<Vec<BmdHull>> {
    Ok(pollster::block_on(bmd_edit::parse_bmd_hulls(data))?)
}

/// Move, turn and scale a ``.bmd`` with its collision.
#[pyfunction]
#[pyo3(signature = (data, pos=None, orientation=None, scale=None))]
fn transform_bmd(
    data: &[u8],
    pos: Option<[f32; 3]>,
    orientation: Option<PyBuildingOrientation>,
    scale: Option<f32>,
) -> PyResult<Vec<u8>> {
    let transform = BmdTransform {
        pos,
        orientation: orientation.map(|o| o.0),
        scale,
    };
    Ok(pollster::block_on(bmd_edit::transform_bmd(data, transform))?.data)
}

/// Makes a building model from triangles.
#[pyclass(name = "BmdBuilder", module = "autoangel")]
struct PyBmdBuilder {
    inner: BmdBuilder,
}

#[pymethods]
impl PyBmdBuilder {
    #[new]
    fn new() -> Self {
        Self {
            inner: BmdBuilder::new(),
        }
    }

    #[allow(clippy::too_many_arguments)]
    #[pyo3(signature = (texture_map, positions, normals, uvs, day_colors, night_colors, indices, two_sided=false))]
    fn add_mesh(
        &mut self,
        texture_map: &str,
        positions: Vec<[f32; 3]>,
        normals: Vec<[f32; 3]>,
        uvs: Vec<[f32; 2]>,
        day_colors: Vec<u32>,
        night_colors: Vec<u32>,
        indices: Vec<u32>,
        two_sided: bool,
    ) -> PyResult<()> {
        Ok(self.inner.add_mesh(NewBmdMesh {
            texture_map,
            positions: &positions,
            normals: &normals,
            uvs: &uvs,
            day_colors: &day_colors,
            night_colors: &night_colors,
            indices: &indices,
            two_sided,
        })?)
    }

    fn build(&self) -> PyResult<Vec<u8>> {
        Ok(self.inner.build()?)
    }
}

pub fn fill_module(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_class::<Building>()?;
    m.add_class::<PyBuildingOrientation>()?;
    m.add_class::<PyAddBuilding>()?;
    m.add_class::<PyMoveBuilding>()?;
    m.add_class::<PyDeleteBuilding>()?;
    m.add_class::<EditedBmd>()?;
    m.add_class::<BuildingEditResult>()?;
    m.add_class::<BmdHull>()?;
    m.add_class::<PyBmdBuilder>()?;
    m.add_function(wrap_pyfunction!(read_buildings, m)?)?;
    m.add_function(wrap_pyfunction!(edit_buildings, m)?)?;
    m.add_function(wrap_pyfunction!(read_bmd_hulls, m)?)?;
    m.add_function(wrap_pyfunction!(transform_bmd, m)?)?;
    Ok(())
}
