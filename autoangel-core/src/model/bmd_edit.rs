//! Moving, turning and scaling of building models together with their collision.
//!
//! The game places the meshes by the transform in the model's own header, while convex hulls are
//! stored where the building stands, as planes with outward normals: `normal · point = dist`.
//!
//! The game collides a box with a hull by moving each plane outwards by the extent of the box along
//! the normal. That is exact for faces, but corners and edges would stick out, so more planes,
//! "bevels", cut them off: six along the axes and some through the edges. They depend on the axes of
//! the world, so a turned hull needs new ones. Short edges get none, so a scaled hull does too.

use super::bindable;
use super::bmd::{BmdLayout, BmdModel};
use crate::util::data_source::DataSource;
use eyre::{Result, WrapErr, bail, eyre};
use macro_rules_attribute::apply;

/// The only version in clients whose hulls have this format.
pub(super) const VERSION: u32 = 0x10000002;

/// Distance in meters within which a point counts as lying on a plane. Coordinates on maps reach
/// thousands, where `f32` has steps of up to half a millimeter.
const ON_PLANE: f64 = 0.002;

/// How far planes may be from where they should be.
const ROUNDING: f64 = 0.02;

/// The editor has no place for more planes of a hull.
const MAX_SIDES: usize = 200;

// The editor's conditions for bevels.
const MIN_BEVEL_EDGE: f64 = 0.5;
/// For the sine of the angle between an edge and an axis.
const MIN_BEVEL_ANGLE: f64 = 0.5;
/// How far a hull may stick out of a bevel.
const BEVEL_TOLERANCE: f64 = 0.1;
/// For differences of normals and distances of planes that count as the same.
const SAME_PLANE: f64 = 0.01;
/// For the difference from 1 of a coordinate of a unit vector along an axis.
const ALONG_AXIS: f64 = 1e-5;

type Vec3 = [f64; 3];
/// Images of the three axes.
type Matrix = [Vec3; 3];

/// Where the Z and Y axes of a building point.
#[derive(Clone, Copy, Debug)]
#[cfg_attr(feature = "wasm", derive(serde::Deserialize, tsify_next::Tsify))]
pub struct BuildingOrientation {
    pub dir: [f32; 3],
    pub up: [f32; 3],
}

/// Changes of the place of a building model. What is omitted stays as in the `.bmd`.
#[derive(Clone, Copy, Default, Debug)]
#[cfg_attr(feature = "wasm", derive(serde::Deserialize, tsify_next::Tsify))]
#[cfg_attr(feature = "wasm", tsify(from_wasm_abi))]
pub struct BmdTransform {
    #[cfg_attr(feature = "wasm", tsify(optional))]
    pub pos: Option<[f32; 3]>,
    #[cfg_attr(feature = "wasm", tsify(optional))]
    pub orientation: Option<BuildingOrientation>,
    /// How many times larger to make the building around its position.
    #[cfg_attr(feature = "wasm", tsify(optional))]
    pub scale: Option<f32>,
}

/// A convex part of a building's collision, in the coordinates of the map.
#[apply(bindable)]
pub struct BmdHull {
    /// Corners of each face in order.
    pub faces: Vec<Vec<[f32; 3]>>,
}

/// Read the collision of a building model. It is stored where the building stands on the map.
pub async fn parse_bmd_hulls(data: &[u8]) -> Result<Vec<BmdHull>> {
    let (_, _, hulls) = read_model(data).await?;
    let hulls = hulls.brushes.into_iter().enumerate();
    hulls
        .map(|(index, brush)| {
            let hull = brush.into_hull();
            hull.wrap_err_with(|| format!("BMD: cannot build hull {index}"))
        })
        .collect()
}

/// Read a model with its hulls and the layout of the file.
async fn read_model(data: &[u8]) -> Result<(BmdModel, BmdLayout, Hulls)> {
    let source = DataSource::from_bytes(data.to_vec());
    let (model, layout) = BmdModel::parse_with_layout(&source).await?;
    if model.version != VERSION {
        bail!(
            "BMD: unknown format of hulls in version 0x{:08X}",
            model.version
        );
    }
    let hulls =
        Hulls::read(&data[layout.meshes_end as usize..]).wrap_err("BMD: wrong convex hulls")?;
    Ok((model, layout, hulls))
}

/// A copy of a model in its new place.
#[derive(Debug)]
pub struct TransformedBmd {
    pub data: Vec<u8>,
    pub pos: [f32; 3],
    pub dir: [f32; 3],
    pub up: [f32; 3],
    /// Bounds in the world: of boxes around the meshes, as the game computes them. Of the hulls if
    /// there are no meshes.
    pub min: [f32; 3],
    pub max: [f32; 3],
    /// Whether `data` differs from the original.
    pub changed: bool,
}

/// Make a copy of a `.bmd` in another place, moving its collision too. Everything else stays byte
/// for byte, including the baked light.
pub async fn transform_bmd(data: &[u8], transform: BmdTransform) -> Result<TransformedBmd> {
    let (model, layout, mut hulls) = read_model(data).await?;
    let hulls_start = layout.meshes_end as usize;

    let BuildingOrientation { dir, up } = transform.orientation.unwrap_or(BuildingOrientation {
        dir: model.dir,
        up: model.up,
    });
    let new_pos = transform.pos.unwrap_or(model.pos);
    let factor = transform.scale.unwrap_or(1.0);
    let new_scale = model.scale.map(|value| value * factor);
    let is_valid = factor > 0.0 && new_scale.iter().all(|value| value.is_normal());
    if transform.scale.is_some() && !is_valid {
        bail!("BMD: wrong scale {factor}");
    }
    let turned = (dir, up) != (model.dir, model.up);
    let reshaped = turned || factor != 1.0;
    let changed = reshaped || new_pos != model.pos;
    let old_basis = basis(model.dir, model.up)?;
    let new_basis = basis(dir, up)?;
    if turned {
        check_orientation(dir, up)?;
    }

    let mut out = data.to_vec();
    if changed {
        let from = model.pos.map(f64::from);
        let to = new_pos.map(f64::from);
        let turn = Turn::new(&old_basis, &new_basis, factor.into());
        for (index, brush) in hulls.brushes.iter_mut().enumerate() {
            if reshaped {
                brush
                    .turn(from, &turn, to)
                    .wrap_err_with(|| format!("BMD: cannot rebuild hull {index}"))?;
            } else {
                brush.shift(sub(to, from));
            }
        }
        out.truncate(hulls_start);
        let mut at = layout.transform as usize;
        for value in [new_scale, dir, up, new_pos].as_flattened() {
            out[at..at + 4].copy_from_slice(&value.to_le_bytes());
            at += 4;
        }
        out.extend(&data[hulls_start..][..hulls.brushes_start]);
        for brush in &hulls.brushes {
            brush.write(&mut out);
        }
    }

    let bounds = if model.meshes.is_empty() {
        Bounds::around(
            hulls
                .brushes
                .iter()
                .flat_map(|b| [b.bounds.min, b.bounds.max]),
        )
    } else {
        let corners = model.meshes.iter().flat_map(|mesh| {
            let [min, max] = [mesh.aabb_min, mesh.aabb_max].map(|v| v.map(f64::from));
            corners(min, max)
        });
        Bounds::around(corners.map(|corner| {
            let scaled = [0, 1, 2].map(|i| corner[i] * f64::from(new_scale[i]));
            add(apply(scaled, &new_basis), new_pos.map(f64::from))
        }))
    };
    let Bounds { min, max } = bounds.ok_or_else(|| eyre!("BMD: the model is empty"))?;
    let result = TransformedBmd {
        data: out,
        pos: new_pos,
        dir,
        up,
        min: to_f32(min),
        max: to_f32(max),
        changed,
    };
    let is_finite = |values: &[f32]| values.iter().all(|value| value.is_finite());
    let brushes_are_finite = hulls.brushes.iter().all(Brush::is_finite);
    if !(is_finite([new_pos, result.min, result.max].as_flattened()) && brushes_are_finite) {
        bail!("BMD: coordinates are not finite or too large");
    }
    Ok(result)
}

/// The end of a file after the meshes.
struct Hulls {
    /// Offset of the brushes, after their number and the lists of meshes that each one belongs to.
    brushes_start: usize,
    brushes: Vec<Brush>,
}

impl Hulls {
    fn read(tail: &[u8]) -> Result<Self> {
        let mut input = Input { left: tail };
        // Old files end right after the meshes.
        let count = if tail.is_empty() { 0 } else { input.count()? };
        for _ in 0..count {
            let size = input.count()?.checked_mul(4);
            input.take(size.ok_or_else(|| eyre!("Too many meshes of a hull"))?)?;
        }
        let brushes_start = tail.len() - input.left.len();
        // Counts may be wrong, so nothing is reserved for them.
        let mut brushes = Vec::new();
        for index in 0..count {
            brushes.push(Brush::read(&mut input).wrap_err_with(|| format!("Hull {index}"))?);
        }
        if !input.left.is_empty() {
            bail!("{} unknown bytes after them", input.left.len());
        }
        Ok(Self {
            brushes_start,
            brushes,
        })
    }
}

struct Input<'a> {
    left: &'a [u8],
}

impl<'a> Input<'a> {
    fn take(&mut self, size: usize) -> Result<&'a [u8]> {
        let (taken, left) = self
            .left
            .split_at_checked(size)
            .ok_or_else(|| eyre!("The file is truncated"))?;
        self.left = left;
        Ok(taken)
    }

    fn u32(&mut self) -> Result<u32> {
        Ok(u32::from_le_bytes(self.take(4)?.try_into()?))
    }

    fn count(&mut self) -> Result<usize> {
        let count = self.u32()? as i32;
        usize::try_from(count).map_err(|_| eyre!("Invalid negative count: {count}"))
    }

    fn f32(&mut self) -> Result<f64> {
        let value = f32::from_bits(self.u32()?);
        if !value.is_finite() {
            bail!("{value} instead of a number");
        }
        Ok(f64::from(value))
    }

    fn vec3(&mut self) -> Result<Vec3> {
        Ok([self.f32()?, self.f32()?, self.f32()?])
    }
}

/// A convex hull with its bevels.
struct Brush {
    bounds: Bounds,
    flags: u32,
    sides: Vec<Side>,
}

#[derive(Clone, Copy)]
struct Side {
    normal: Vec3,
    dist: f64,
    is_bevel: bool,
}

impl Brush {
    fn read(input: &mut Input) -> Result<Self> {
        // The center and the half of the size come first.
        input.vec3()?;
        input.vec3()?;
        let (min, max) = (input.vec3()?, input.vec3()?);
        if (0..3).any(|i| min[i] > max[i]) {
            bail!("The minimum is greater than the maximum");
        }
        let flags = input.u32()?;
        let num_sides = input.count()?;
        if num_sides == 0 {
            bail!("No planes");
        }
        let mut sides = Vec::new();
        for _ in 0..num_sides {
            let normal = input.vec3()?;
            if (dot(normal, normal) - 1.0).abs() > 0.01 {
                bail!("The length of a normal is not 1");
            }
            sides.push(Side {
                normal,
                dist: input.f32()?,
                is_bevel: input.take(1)?[0] != 0,
            });
        }
        Ok(Self {
            bounds: Bounds { min, max },
            flags,
            sides,
        })
    }

    fn write(&self, out: &mut Vec<u8>) {
        let Bounds { min, max } = self.bounds;
        let half = scale(sub(max, min), 0.5);
        for value in [self.bounds.center(), half, min, max].as_flattened() {
            out.extend((*value as f32).to_le_bytes());
        }
        out.extend(self.flags.to_le_bytes());
        out.extend((self.sides.len() as u32).to_le_bytes());
        for side in &self.sides {
            for value in side.normal.into_iter().chain([side.dist]) {
                out.extend((value as f32).to_le_bytes());
            }
            out.push(side.is_bevel as u8);
        }
    }

    fn is_finite(&self) -> bool {
        let Bounds { min, max } = self.bounds;
        let dists = self.sides.iter().map(|side| side.dist);
        (min.into_iter().chain(max).chain(dists)).all(|value| (value as f32).is_finite())
    }

    fn shift(&mut self, by: Vec3) {
        self.bounds.min = add(self.bounds.min, by);
        self.bounds.max = add(self.bounds.max, by);
        for side in &mut self.sides {
            side.dist += dot(side.normal, by);
        }
    }

    /// Turn and scale around `from` and move that point to `to`.
    fn turn(&mut self, from: Vec3, turn: &Turn, to: Vec3) -> Result<()> {
        // Coordinates relative to the center are small, so they lose less precision.
        let center = self.bounds.center();
        let new_center = add(apply(sub(center, from), &turn.points), to);
        self.shift(scale(center, -1.0));

        let mut faces = self.solid_faces()?;
        for face in &mut faces {
            // Rounded as it will be stored, so that the plane is exact next to the hull and not at
            // the origin of the map.
            let normal = apply(face.side.normal, &turn.normals);
            face.side.normal = to_f32(normalize(normal)).map(f64::from);
            face.side.dist /= length(normal);
            for point in &mut face.polygon {
                *point = apply(*point, &turn.points);
            }
        }
        let points: Vec<Vec3> = polygon_points(&faces).collect();
        if let Some(bounds) = Bounds::around(points.iter().copied()) {
            self.bounds = bounds;
        }
        self.sides = add_bevels(faces, &points, &self.bounds);
        if self.sides.len() > MAX_SIDES {
            bail!("More than {MAX_SIDES} planes are needed");
        }
        self.shift(new_center);
        Ok(())
    }

    fn into_hull(mut self) -> Result<BmdHull> {
        // For precision, like in `turn`.
        let center = self.bounds.center();
        self.shift(scale(center, -1.0));
        let faces = self.solid_faces()?.into_iter().map(|face| face.polygon);
        Ok(BmdHull {
            faces: faces
                .filter(|polygon| polygon.len() > 2)
                .map(|polygon| {
                    polygon
                        .into_iter()
                        .map(|p| to_f32(add(p, center)))
                        .collect()
                })
                .collect(),
        })
    }

    /// The faces of the hull, also if it is not closed or its planes are imprecise. It must be
    /// close to the origin.
    fn solid_faces(&self) -> Result<Vec<Face>> {
        if self.sides.len() > MAX_SIDES {
            bail!("More than {MAX_SIDES} planes");
        }
        let mut faces = self.faces(0.0);
        let found = Bounds::around(polygon_points(&faces));
        let reaches = |bounds: &Bounds| found.as_ref().is_some_and(|found| found.reaches(bounds));
        if !reaches(&self.bounds) {
            // Corners where planes meet at small angles are off because of rounding, and flat hulls
            // may vanish. A slightly larger hull has all the corners, so new bevels don't cut
            // anything. If it is not larger, the bounds are just loose.
            let larger = self.faces(ROUNDING);
            let needed = Bounds::around(polygon_points(&larger));
            if !needed.is_some_and(|needed| reaches(&needed)) {
                faces = larger;
            }
        }
        let limits = axial_sides(&self.bounds);
        if polygon_points(&faces).next().is_none() {
            // The planes passed each other. They still stop boxes, somewhere inside of the bounds.
            faces.truncate(faces.len() - limits.len());
            faces.extend(faces_of(&limits, 0.0, &self.bounds));
        }
        Ok(faces)
    }

    /// The planes of the hull itself, each with the polygon that the others leave if all of them
    /// are moved outwards. If the hull is not closed, its bounds come last as six more planes.
    fn faces(&self, outwards: f64) -> Vec<Face> {
        let mut sides: Vec<Side> = self.sides.iter().filter(|s| !s.is_bevel).copied().collect();
        let faces = faces_of(&sides, outwards, &self.bounds);
        let found = Bounds::around(polygon_points(&faces));
        if found.is_some_and(|found| self.bounds.reaches(&found)) {
            return faces;
        }
        // Some hulls have no planes at their ends, where only the bevels along the axes stop boxes.
        // They turn together with the hull then, and become its own planes: as bevels they would be
        // lost the next time, and the larger bounds of the turned hull would replace them.
        sides.extend(axial_sides(&self.bounds).map(|side| Side {
            is_bevel: false,
            ..side
        }));
        faces_of(&sides, outwards, &self.bounds)
    }
}

fn faces_of(sides: &[Side], outwards: f64, bounds: &Bounds) -> Vec<Face> {
    let radius = 2.0 * length(sub(bounds.max, bounds.min)) + 1.0;
    let moved = |side: &Side| Side {
        dist: side.dist + outwards,
        ..*side
    };
    let polygon = |index: usize| {
        let others = sides.iter().enumerate().filter(|(i, _)| *i != index);
        others.fold(
            square_on(&moved(&sides[index]), radius),
            |polygon, (_, other)| clip(polygon, &moved(other)),
        )
    };
    let sides = sides.iter().enumerate();
    sides
        .map(|(index, side)| Face {
            side: *side,
            polygon: polygon(index),
        })
        .collect()
}

struct Face {
    side: Side,
    /// Points in order. Empty for an excess plane.
    polygon: Vec<Vec3>,
}

fn polygon_points(faces: &[Face]) -> impl Iterator<Item = Vec3> {
    faces.iter().flat_map(|face| &face.polygon).copied()
}

/// A large square on a plane, going around its normal like the edges of a face.
fn square_on(side: &Side, radius: f64) -> Vec<Vec3> {
    let n = side.normal;
    // The axis farthest from the normal.
    let axis = (0..3).min_by(|a, b| n[*a].abs().total_cmp(&n[*b].abs()));
    let u = normalize(cross(n, unit(axis.unwrap_or(0), 1.0)));
    let v = cross(n, u);
    let center = scale(n, side.dist);
    [(1.0, 1.0), (-1.0, 1.0), (-1.0, -1.0), (1.0, -1.0)]
        .map(|(a, b)| add(center, add(scale(u, a * radius), scale(v, b * radius))))
        .to_vec()
}

/// Cut off the part of a convex polygon in front of a plane. Points close to the plane stay, so
/// that flat hulls do not vanish.
fn clip(polygon: Vec<Vec3>, side: &Side) -> Vec<Vec3> {
    let height = |point: Vec3| dot(point, side.normal) - side.dist;
    let mut kept = Vec::with_capacity(polygon.len() + 1);
    for (i, &point) in polygon.iter().enumerate() {
        let next = polygon[(i + 1) % polygon.len()];
        let (from, to) = (height(point), height(next));
        if from <= ON_PLANE {
            kept.push(point);
        }
        if (from > ON_PLANE && to < 0.0) || (from < 0.0 && to > ON_PLANE) {
            kept.push(add(point, scale(sub(next, point), from / (from - to))));
        }
    }
    kept
}

fn axial_sides(bounds: &Bounds) -> [Side; 6] {
    [0, 1, 2, 3, 4, 5].map(|i| {
        let axis = i / 2;
        let (direction, dist) = match i % 2 {
            0 => (-1.0, -bounds.min[axis]),
            _ => (1.0, bounds.max[axis]),
        };
        Side {
            normal: unit(axis, direction),
            dist,
            is_bevel: true,
        }
    })
}

/// Add the planes that collisions with boxes need, choosing them like the editor. `points` are those
/// of the hull.
fn add_bevels(mut faces: Vec<Face>, points: &[Vec3], bounds: &Bounds) -> Vec<Side> {
    // Planes along the axes come first, and faces may serve as them.
    let axial = axial_sides(bounds).map(|bevel| {
        let is_same = |face: &Face| dot(face.side.normal, bevel.normal) > 1.0 - ALONG_AXIS;
        match faces.iter().position(is_same) {
            Some(index) => faces.remove(index).side,
            None => bevel,
        }
    });
    let mut sides = axial.to_vec();
    sides.extend(faces.iter().map(|face| face.side));

    for polygon in faces.iter().map(|face| &face.polygon) {
        for (i, &start) in polygon.iter().enumerate() {
            let edge = sub(polygon[(i + 1) % polygon.len()], start);
            if length(edge) < MIN_BEVEL_EDGE {
                continue;
            }
            let edge = normalize(edge);
            if edge.iter().any(|value| value.abs() > 1.0 - ALONG_AXIS) {
                continue;
            }
            for (axis, direction) in [0, 1, 2].into_iter().flat_map(|a| [(a, -1.0), (a, 1.0)]) {
                let normal = cross(edge, unit(axis, direction));
                if length(normal) < MIN_BEVEL_ANGLE {
                    continue;
                }
                let normal = to_f32(normalize(normal)).map(f64::from);
                let edge_dist = dot(start, normal);
                let dist = points
                    .iter()
                    .map(|&point| dot(point, normal))
                    .fold(edge_dist, f64::max);
                if dist - edge_dist > BEVEL_TOLERANCE {
                    continue;
                }
                // Use the editor's tolerance to choose the plane. Its distance must still
                // contain the hull, even if some points project beyond the candidate edge.
                let is_known = |side: &Side| {
                    (0..3).all(|i| (side.normal[i] - normal[i]).abs() < SAME_PLANE)
                        && (side.dist - dist).abs() < SAME_PLANE
                };
                if !sides.iter().any(is_known) {
                    sides.push(Side {
                        normal,
                        dist,
                        is_bevel: true,
                    });
                }
            }
        }
    }
    sides
}

#[derive(Clone, Copy)]
struct Bounds {
    min: Vec3,
    max: Vec3,
}

impl Bounds {
    fn around(points: impl Iterator<Item = Vec3>) -> Option<Self> {
        points
            .map(|point| Self {
                min: point,
                max: point,
            })
            .reduce(|a, b| Self {
                min: [0, 1, 2].map(|i| a.min[i].min(b.min[i])),
                max: [0, 1, 2].map(|i| a.max[i].max(b.max[i])),
            })
    }

    /// Whether no side is far inside of `outer`.
    fn reaches(&self, outer: &Self) -> bool {
        let gaps = sub(self.min, outer.min)
            .into_iter()
            .chain(sub(outer.max, self.max));
        gaps.into_iter().all(|gap| gap <= BEVEL_TOLERANCE)
    }

    fn center(&self) -> Vec3 {
        scale(add(self.min, self.max), 0.5)
    }
}

fn corners(min: Vec3, max: Vec3) -> [Vec3; 8] {
    [0, 1, 2, 3, 4, 5, 6, 7].map(|corner| {
        [0, 1, 2].map(|axis| {
            let bound = if corner >> axis & 1 == 0 { min } else { max };
            bound[axis]
        })
    })
}

/// How a hull turns and grows with its model.
struct Turn {
    points: Matrix,
    normals: Matrix,
}

impl Turn {
    /// The bases may be slightly skewed, so the normals need a matrix of their own to stay
    /// perpendicular to the planes.
    fn new(old_basis: &Matrix, new_basis: &Matrix, factor: f64) -> Self {
        let product = |a: &Matrix, b: &Matrix, by: f64| a.map(|row| scale(apply(row, b), by));
        Self {
            points: product(&inverse(old_basis), new_basis, factor),
            normals: transpose(&product(&inverse(new_basis), old_basis, 1.0 / factor)),
        }
    }
}

fn check_orientation(dir: [f32; 3], up: [f32; 3]) -> Result<()> {
    let [dir, up] = [dir, up].map(|v| v.map(f64::from));
    let is_near = |value: f64, expected: f64| (value - expected).abs() < 0.01;
    if !(is_near(dot(dir, dir), 1.0) && is_near(dot(up, up), 1.0) && is_near(dot(dir, up), 0.0)) {
        bail!("Directions must be perpendicular and have the length of 1");
    }
    Ok(())
}

/// The axes that the game makes of the direction and the up vector of a model. It doesn't make them
/// perpendicular.
fn basis(dir: [f32; 3], up: [f32; 3]) -> Result<Matrix> {
    let [z, y] = [dir, up].map(|v| normalize(v.map(f64::from)));
    let x = cross(y, z);
    // Zero vectors give NaN here.
    if length(x).is_nan() || length(x) < 0.01 {
        bail!("BMD: the direction and the up vector are zero or parallel");
    }
    Ok([normalize(x), y, z])
}

fn apply(v: Vec3, matrix: &Matrix) -> Vec3 {
    [0, 1, 2].map(|i| (0..3).map(|axis| v[axis] * matrix[axis][i]).sum())
}

fn transpose(m: &Matrix) -> Matrix {
    [0, 1, 2].map(|i| m.map(|row| row[i]))
}

fn inverse([x, y, z]: &Matrix) -> Matrix {
    let det = dot(*x, cross(*y, *z));
    let columns = [cross(*y, *z), cross(*z, *x), cross(*x, *y)];
    transpose(&columns.map(|column| scale(column, 1.0 / det)))
}

fn to_f32(v: Vec3) -> [f32; 3] {
    v.map(|value| value as f32)
}

fn unit(axis: usize, value: f64) -> Vec3 {
    let mut v = [0.0; 3];
    v[axis] = value;
    v
}

fn add(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

fn sub(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

fn scale(a: Vec3, by: f64) -> Vec3 {
    a.map(|value| value * by)
}

fn dot(a: Vec3, b: Vec3) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn cross(a: Vec3, b: Vec3) -> Vec3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}

fn length(a: Vec3) -> f64 {
    dot(a, a).sqrt()
}

fn normalize(a: Vec3) -> Vec3 {
    scale(a, 1.0 / length(a))
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    const POS: [f32; 3] = [100.0, 20.0, -300.0];
    const Z: [f32; 3] = [0.0, 0.0, 1.0];
    const Y: [f32; 3] = [0.0, 1.0, 0.0];
    const DIAGONAL: [f32; 3] = [
        std::f32::consts::FRAC_1_SQRT_2,
        0.0,
        std::f32::consts::FRAC_1_SQRT_2,
    ];

    fn put_floats(buf: &mut Vec<u8>, values: &[f32]) {
        buf.extend(values.iter().flat_map(|value| value.to_le_bytes()));
    }

    /// A model twice the size of its only mesh, whose bounds are from (-4, 0, -1) to (4, 3, 1).
    fn model(dir: [f32; 3]) -> Vec<u8> {
        let mut buf = b"MOXB".to_vec();
        buf.extend(0x80000001u32.to_le_bytes());
        buf.push(0);
        buf.extend(VERSION.to_le_bytes());
        put_floats(&mut buf, &[2.0; 3]);
        put_floats(&mut buf, [dir, Y, POS].as_flattened());
        buf.extend(1u32.to_le_bytes());
        buf.extend(0x10000004u32.to_le_bytes());
        buf.extend([0; 64 + 256]); // name and texture
        buf.extend(1u32.to_le_bytes()); // vertices
        buf.extend(0u32.to_le_bytes()); // faces
        buf.extend([0xAB; 24 + 12 + 8]);
        put_floats(&mut buf, &[0.0, 1.5, 0.0, 4.0, 1.5, 1.0]);
        put_floats(&mut buf, &[-4.0, 0.0, -1.0, 4.0, 3.0, 1.0]);
        buf
    }

    fn add_hulls(buf: &mut Vec<u8>, brushes: &[Brush]) {
        buf.extend((brushes.len() as u32).to_le_bytes());
        for index in 0..brushes.len() as u32 {
            buf.extend([1, index].map(u32::to_le_bytes).as_flattened());
        }
        for brush in brushes {
            brush.write(buf);
        }
    }

    fn side(normal: Vec3, dist: f64) -> Side {
        Side {
            normal: normalize(normal),
            dist,
            is_bevel: false,
        }
    }

    /// A hull given by its planes and bounds relative to `POS`.
    fn brush(sides: Vec<Side>, min: Vec3, max: Vec3) -> Brush {
        let mut brush = Brush {
            bounds: Bounds { min, max },
            flags: 8,
            sides,
        };
        brush.shift(POS.map(f64::from));
        brush
    }

    /// 16 by 6 by 4 meters, like the model.
    fn wall() -> Brush {
        let (min, max) = ([-8.0, 0.0, -2.0], [8.0, 6.0, 2.0]);
        let faces = axial_sides(&Bounds { min, max }).map(|bevel| side(bevel.normal, bevel.dist));
        brush(faces.to_vec(), min, max)
    }

    pub(crate) fn collision_only_wall(dir: [f32; 3]) -> Vec<u8> {
        let mut data = b"MOXB".to_vec();
        data.extend(0x80000001u32.to_le_bytes());
        data.push(1);
        data.extend(VERSION.to_le_bytes());
        put_floats(&mut data, [[1.0; 3], dir, Y, POS].as_flattened());
        data.extend([0u32, 1, 0].map(u32::to_le_bytes).as_flattened());
        wall().write(&mut data);
        data
    }

    /// A wall whose top is a ridge at the height of 6, with slopes of 45 degrees.
    fn house() -> Brush {
        let (min, max) = ([-8.0, 0.0, -2.0], [8.0, 6.0, 2.0]);
        let mut sides = axial_sides(&Bounds { min, max }).to_vec();
        for side in &mut sides {
            side.is_bevel = side.normal[1] > 0.0;
        }
        let dist = 6.0 * std::f64::consts::FRAC_1_SQRT_2;
        sides.extend([-1.0, 1.0].map(|z| side([0.0, 1.0, z], dist)));
        brush(sides, min, max)
    }

    fn file(dir: [f32; 3], brushes: &[Brush]) -> Vec<u8> {
        let mut buf = model(dir);
        add_hulls(&mut buf, brushes);
        buf
    }

    fn transform(
        data: &[u8],
        pos: Option<[f32; 3]>,
        orientation: Option<([f32; 3], [f32; 3])>,
    ) -> Result<TransformedBmd> {
        let orientation = orientation.map(|(dir, up)| BuildingOrientation { dir, up });
        let transform = BmdTransform {
            pos,
            orientation,
            scale: None,
        };
        pollster::block_on(transform_bmd(data, transform))
    }

    fn rescale(data: &[u8], scale: f32) -> Result<TransformedBmd> {
        let transform = BmdTransform {
            scale: Some(scale),
            ..Default::default()
        };
        pollster::block_on(transform_bmd(data, transform))
    }

    fn polygons(data: &[u8]) -> Vec<BmdHull> {
        pollster::block_on(parse_bmd_hulls(data)).unwrap()
    }

    fn brushes(data: &[u8]) -> Vec<Brush> {
        Hulls::read(&data[model(Z).len()..]).unwrap().brushes
    }

    /// Whether a box overlaps a hull according to the game. A box of no size is a ray's point,
    /// which ignores bevels.
    fn overlaps(brush: &Brush, center: Vec3, half: f64) -> bool {
        let center = add(center, POS.map(f64::from));
        brush.sides.iter().all(|side| {
            let reach = side.normal.iter().map(|n| n.abs() * half).sum::<f64>();
            (half == 0.0 && side.is_bevel) || dot(center, side.normal) - side.dist < reach
        })
    }

    fn assert_near(actual: [f32; 3], expected: [f32; 3]) {
        let is_near = (0..3).all(|i| (actual[i] - expected[i]).abs() < 0.001);
        assert!(is_near, "{actual:?} instead of {expected:?}");
    }

    fn assert_same_planes(actual: &Brush, expected: &Brush) {
        assert_eq!(actual.sides.len(), expected.sides.len());
        assert_eq!(actual.flags, expected.flags);
        assert_near(to_f32(actual.bounds.min), to_f32(expected.bounds.min));
        assert_near(to_f32(actual.bounds.max), to_f32(expected.bounds.max));
        for side in &actual.sides {
            let is_same = |other: &Side| {
                length(sub(side.normal, other.normal)) < 1e-5
                    && (side.dist - other.dist).abs() < 0.001
                    && side.is_bevel == other.is_bevel
            };
            assert!(expected.sides.iter().any(is_same));
        }
    }

    #[test]
    fn same_place_keeps_every_byte() {
        let data = file(Z, &[wall(), house()]);
        for (pos, orientation) in [(None, None), (Some(POS), Some((Z, Y)))] {
            let result = transform(&data, pos, orientation).unwrap();
            assert!(!result.changed);
            assert_eq!(result.data, data);
            assert_eq!((result.pos, result.dir, result.up), (POS, Z, Y));
            assert_near(result.min, [92.0, 20.0, -302.0]);
            assert_near(result.max, [108.0, 26.0, -298.0]);
        }
    }

    #[test]
    fn moves_hulls_with_the_model() {
        let data = file(Z, &[wall(), house()]);
        let result = transform(&data, Some([90.0, 25.0, -280.0]), None).unwrap();
        assert!(result.changed);
        assert_near(result.min, [82.0, 25.0, -282.0]);
        assert_eq!(result.data.len(), data.len());

        for (moved, mut original) in brushes(&result.data).iter().zip([wall(), house()]) {
            original.shift([-10.0, 5.0, 20.0]);
            assert_same_planes(moved, &original);
        }
        // Only the position before the hulls.
        let changed = (0..model(Z).len()).filter(|i| result.data[*i] != data[*i]);
        assert!(changed.into_iter().all(|i| (49..61).contains(&i)));
        let back = transform(&result.data, Some(POS), None).unwrap();
        assert_eq!(back.data, data);
    }

    #[test]
    fn supports_models_without_hulls_and_wrapper() {
        let mut data = model(Z);
        data.drain(4..9);
        let result = transform(&data, Some([0.0; 3]), Some((DIAGONAL, Y))).unwrap();
        assert_eq!(result.data.len(), data.len());
        let reach = (8.0 + 2.0) * DIAGONAL[0];
        assert_near(result.min, [-reach, 0.0, -reach]);
        assert_near(result.max, [reach, 6.0, reach]);
    }

    #[test]
    fn a_bevel_contains_points_beyond_its_edge() {
        let edge_face = Face {
            side: side([1.0, -1.0, 0.0], 0.0),
            polygon: vec![[0.0, 0.0, 0.0], [2.0, 2.0, 2.0], [2.0, 2.0, 1.0]],
        };
        let beyond_edge = [2.0, 2.1, 2.06];
        let points: Vec<_> = edge_face
            .polygon
            .iter()
            .copied()
            .chain([beyond_edge])
            .collect();
        let bounds = Bounds::around(points.iter().copied()).unwrap();
        let sides = add_bevels(vec![edge_face], &points, &bounds);
        let normal = normalize([-1.0, 0.0, 1.0]);
        let bevel = sides
            .iter()
            .find(|side| side.is_bevel && dot(side.normal, normal) > 1.0 - ALONG_AXIS)
            .unwrap();
        assert!(dot(beyond_edge, bevel.normal) - bevel.dist < 1e-6);
    }

    #[test]
    fn turned_hull_stops_boxes_at_its_new_walls() {
        let data = file(Z, &[wall()]);
        let result = transform(&data, None, Some((DIAGONAL, Y))).unwrap();
        let [turned] = &brushes(&result.data)[..] else {
            panic!("the hull is lost");
        };
        assert_near(to_f32(turned.bounds.min), result.min);
        assert_near(to_f32(turned.bounds.max), result.max);

        // The long side goes from (-x, +z) to (+x, -z).
        let along = f64::from(DIAGONAL[0]);
        let on_wall = |distance: f64| [distance * along, 3.0, -distance * along];
        for half in [0.0, 1.0] {
            assert!(overlaps(turned, on_wall(7.9), half));
            assert!(!overlaps(turned, on_wall(10.0), half));
            assert!(!overlaps(turned, [5.0, 3.0, 5.0], half));
        }
        // Without bevels a box would be stopped by a part of the plane beyond the corner.
        assert!(overlaps(turned, [8.0, 3.0, -4.9], 1.0));
        assert!(!overlaps(turned, [8.2, 3.0, -4.0], 1.0));
    }

    #[test]
    fn turns_from_the_own_direction_of_the_model() {
        // A model that looks along X becomes one that looks along Z.
        let data = file([1.0, 0.0, 0.0], &[wall()]);
        let result = transform(&data, None, Some((Z, Y))).unwrap();
        let [turned] = &brushes(&result.data)[..] else {
            panic!("the hull is lost");
        };
        assert_eq!(turned.sides.len(), 6);
        assert!(turned.sides.iter().all(|side| !side.is_bevel));
        assert_near(to_f32(turned.bounds.min), [98.0, 20.0, -308.0]);
        assert_near(to_f32(turned.bounds.max), [102.0, 26.0, -292.0]);
    }

    #[test]
    fn hull_follows_a_skewed_model() {
        let skewed = to_f32(normalize([1.0, 0.009, 1.0]));
        let data = file(Z, &[wall()]);
        let result = transform(&data, None, Some((skewed, Y))).unwrap();
        // The mesh has the same size as the wall.
        let turned = &brushes(&result.data)[0];
        assert_near(to_f32(turned.bounds.min), result.min);
        assert_near(to_f32(turned.bounds.max), result.max);
        let corners = corners([-8.0, 0.0, -2.0], [8.0, 6.0, 2.0]);
        let basis = basis(skewed, Y).unwrap();
        for face in turned.sides.iter().filter(|side| !side.is_bevel) {
            let on_face = |corner: &&Vec3| {
                let point = add(apply(**corner, &basis), POS.map(f64::from));
                (dot(point, face.normal) - face.dist).abs() < 0.001
            };
            assert_eq!(corners.iter().filter(on_face).count(), 4);
        }

        let back = transform(&result.data, None, Some((Z, Y))).unwrap();
        assert_near(back.min, [92.0, 20.0, -302.0]);
        assert_near(to_f32(brushes(&back.data)[0].bounds.min), back.min);
    }

    #[test]
    fn slopes_get_bevels_and_turn_back() {
        let tilted = (normalize([0.3, -0.4, 0.8]), normalize([0.0, 0.8, 0.4]));
        let tilted = (to_f32(tilted.0), to_f32(tilted.1));
        let data = file(Z, &[house()]);
        let turned = transform(&data, Some([5.0, 6.0, 7.0]), Some(tilted)).unwrap();
        let sides = &brushes(&turned.data)[0].sides;
        assert_eq!(sides.iter().filter(|side| !side.is_bevel).count(), 7);
        assert!(sides.len() > 7 + 6);

        let back = transform(&turned.data, Some(POS), Some((Z, Y))).unwrap();
        let back = &brushes(&back.data)[0];
        // A box next to the ridge touches it, but not the slopes.
        assert!(overlaps(back, [0.0, 6.9, 0.0], 1.0));
        assert!(!overlaps(back, [0.0, 7.1, 0.0], 1.0));
        let faces = |brush: &Brush| Brush {
            sides: brush
                .sides
                .iter()
                .filter(|s| !s.is_bevel)
                .copied()
                .collect(),
            ..*brush
        };
        assert_same_planes(&faces(back), &faces(&house()));
    }

    #[test]
    fn flat_hull_keeps_its_ends() {
        // Two planes that passed each other because of rounding, and nothing at the ends.
        let planes = vec![
            side([0.0, 0.0, -1.0], -0.005),
            side([0.0, 0.0, 1.0], -0.005),
        ];
        let plate = brush(planes, [-8.0, 0.0, 0.0], [8.0, 6.0, 0.0]);
        let data = file(Z, &[plate]);
        let result = transform(&data, None, Some((DIAGONAL, Y))).unwrap();
        let turned = &brushes(&result.data)[0];
        let end = 8.0 * DIAGONAL[0];
        assert!((to_f32(turned.bounds.max)[0] - (POS[0] + end)).abs() < 0.05);
        assert!(overlaps(turned, [5.0, 3.0, -5.0], 1.0));
        assert!(!overlaps(turned, [7.5, 3.0, -7.5], 1.0));
        assert!(!overlaps(turned, [5.0, 3.0, -2.0], 1.0));
    }

    #[test]
    fn open_hull_stays_the_same_after_several_changes() {
        // A floor with nothing at the ends.
        let planes = vec![side([0.0, -1.0, 0.0], 0.0), side([0.0, 1.0, 0.0], 0.2)];
        let floor = brush(planes, [-8.0, 0.0, -2.0], [8.0, 0.2, 2.0]);
        let turned = transform(&file(Z, &[floor]), None, Some((DIAGONAL, Y))).unwrap();
        let grown = rescale(&turned.data, 2.0).unwrap();
        let reach = (8.0 + 2.0) * DIAGONAL[0];
        for (data, factor) in [(&turned.data, 1.0), (&grown.data, 2.0)] {
            let hull = &polygons(data)[0];
            // The corners of the turned floor and not those of its bounds.
            for [x, _, z] in hull.faces.iter().flatten() {
                let (x, z) = ((x - POS[0]).abs() / factor, (z - POS[2]).abs() / factor);
                let (far, near) = (x.max(z), x.min(z));
                assert!((far - reach).abs() < 0.001 && near < reach - 1.0, "{x} {z}");
            }
        }
        // Next to the long side.
        assert!(!overlaps(&brushes(&grown.data)[0], [5.0, 0.1, 5.0], 0.3));
    }

    #[test]
    fn thin_wedge_keeps_its_edge() {
        // The top goes down by 1 mm per meter and meets the bottom at x = 1, between the ends.
        let sides = vec![
            side([-1.0, 0.0, 0.0], 0.0),
            side([1.0, 0.0, 0.0], 4.0),
            side([0.0, 0.0, -1.0], 1.0),
            side([0.0, 0.0, 1.0], 1.0),
            side([0.0, -1.0, 0.0], 0.0),
            side([0.001, 1.0, 0.0], 0.001),
        ];
        let wedge = brush(sides, [0.0, 0.0, -1.0], [1.0, 0.001, 1.0]);
        let result = transform(&file(Z, &[wedge]), None, Some((DIAGONAL, Y))).unwrap();
        let Bounds { min, max } = brushes(&result.data)[0].bounds;
        // Neither cut nor expanded.
        let half = DIAGONAL[0];
        assert_near(to_f32(min), [100.0 - half, 20.0, -300.0 - 2.0 * half]);
        assert_near(to_f32(max), [100.0 + 2.0 * half, 20.001, -300.0 + half]);
    }

    #[test]
    fn hull_of_planes_that_passed_each_other_still_stops_boxes() {
        let planes = vec![side([0.0, 0.0, -1.0], -0.1), side([0.0, 0.0, 1.0], -0.1)];
        let plate = brush(planes, [-8.0, 0.0, -0.1], [8.0, 6.0, 0.1]);
        assert!(overlaps(&plate, [7.0, 3.0, 0.0], 1.0));
        let result = transform(&file(Z, &[plate]), None, Some((DIAGONAL, Y))).unwrap();
        let turned = &brushes(&result.data)[0];
        assert!(overlaps(turned, [5.0, 3.0, -5.0], 1.0));
        assert!(!overlaps(turned, [7.5, 3.0, -7.5], 1.0));
        assert!(!overlaps(turned, [5.0, 3.0, -2.0], 1.0));
    }

    #[test]
    fn scales_the_hull_with_the_model() {
        let data = file(Z, &[wall(), house()]);
        let half = rescale(&data, 0.5).unwrap();
        assert!(half.changed);
        assert_near(half.min, [96.0, 20.0, -301.0]);
        assert_near(half.max, [104.0, 23.0, -299.0]);
        assert_eq!(half.data[13..25], [1f32.to_le_bytes(); 3].concat());
        for brush in &brushes(&half.data) {
            assert_near(to_f32(brush.bounds.min), half.min);
            assert_near(to_f32(brush.bounds.max), half.max);
        }
        let house = &brushes(&half.data)[1];
        // Next to the slope, at half of the height of the ridge.
        assert!(overlaps(house, [0.0, 2.9, 0.0], 0.0));
        assert!(!overlaps(house, [0.0, 2.9, 0.2], 0.0));

        let same = rescale(&data, 1.0).unwrap();
        assert!(!same.changed);
        assert_eq!(same.data, data);
    }

    #[test]
    fn grown_edges_get_bevels() {
        // A tilted box of 0.4 m is too small for bevels.
        let tilt = normalize([1.0, 1.0, 1.0]);
        let side_up = normalize([1.0, -1.0, 0.0]);
        let axes = [tilt, side_up, cross(tilt, side_up)];
        let sides = axes
            .iter()
            .flat_map(|&n| [side(n, 0.2), side(scale(n, -1.0), 0.2)]);
        let mut small = brush(sides.collect(), [-1.0; 3], [1.0; 3]);
        small.shift(POS.map(|value| -f64::from(value)));
        let bounds = Bounds::around(polygon_points(&small.faces(0.0))).unwrap();
        let faces = small.faces(0.0);
        let points: Vec<_> = polygon_points(&faces).collect();
        small.sides = add_bevels(faces, &points, &bounds);
        small.bounds = bounds;
        small.shift(POS.map(f64::from));
        assert_eq!(small.sides.len(), 6 + 6);

        let grown = rescale(&file(Z, &[small]), 10.0).unwrap();
        assert!(brushes(&grown.data)[0].sides.len() > 6 + 6);
    }

    #[test]
    fn scales_turns_and_moves_at_once() {
        let data = file(Z, &[wall()]);
        let transform = BmdTransform {
            pos: Some([0.0; 3]),
            orientation: Some(BuildingOrientation {
                dir: [1.0, 0.0, 0.0],
                up: Y,
            }),
            scale: Some(2.0),
        };
        let result = pollster::block_on(transform_bmd(&data, transform)).unwrap();
        assert_near(result.min, [-4.0, 0.0, -16.0]);
        assert_near(result.max, [4.0, 12.0, 16.0]);
        let hull = &brushes(&result.data)[0];
        assert_near(to_f32(hull.bounds.min), result.min);
        assert_near(to_f32(hull.bounds.max), result.max);
    }

    #[test]
    fn rejects_wrong_scales() {
        let data = file(Z, &[wall()]);
        for scale in [0.0, -1.0, f32::NAN, f32::INFINITY, f32::MAX, 1e-40] {
            assert!(rescale(&data, scale).is_err(), "{scale}");
        }
    }

    #[test]
    fn gives_the_faces_of_hulls_on_the_map() {
        let hulls = polygons(&file(Z, &[wall(), house()]));
        let sizes = |hull: &BmdHull| {
            let mut sizes: Vec<_> = hull.faces.iter().map(Vec::len).collect();
            sizes.sort();
            sizes
        };
        assert_eq!(sizes(&hulls[0]), [4; 6]);
        // Two gables of five corners: the walls are 4 m high.
        assert_eq!(sizes(&hulls[1]), [4, 4, 4, 4, 4, 5, 5]);
        for hull in &hulls {
            let points = hull.faces.iter().flatten().map(|p| p.map(f64::from));
            let Bounds { min, max } = Bounds::around(points).unwrap();
            assert_near(to_f32(min), [92.0, 20.0, -302.0]);
            assert_near(to_f32(max), [108.0, 26.0, -298.0]);
        }
        assert!(polygons(&model(Z)).is_empty());
    }

    #[test]
    fn rejects_too_many_planes() {
        let many = brush(vec![side([1.0, 0.0, 0.0], 1.0); 201], [-1.0; 3], [1.0; 3]);
        let data = file(Z, &[many]);
        assert!(transform(&data, None, Some((DIAGONAL, Y))).is_err());
        // Moving needs only the planes.
        assert!(transform(&data, Some([0.0; 3]), None).is_ok());
    }

    #[test]
    fn rejects_wrong_places() {
        let data = file(Z, &[wall(), house()]);
        let nan = f32::NAN;
        for pos in [[nan, 0.0, 0.0], [f32::INFINITY, 0.0, 0.0], [f32::MAX; 3]] {
            assert!(transform(&data, Some(pos), None).is_err());
        }
        let skewed = [0.0, 0.1, 1.0];
        for dir in [Y, skewed, [0.0; 3], [nan; 3], [0.0, 0.0, 2.0]] {
            assert!(transform(&data, None, Some((dir, Y))).is_err());
        }
    }

    #[test]
    fn rejects_models_without_orientation() {
        // Only hulls give the bounds of a model without meshes.
        let move_hull = |dir| transform(&collision_only_wall(dir), Some([0.0; 3]), None);
        assert_near(move_hull(Z).unwrap().max, [8.0, 6.0, 2.0]);
        // Lengths don't matter: the game normalizes them.
        assert!(move_hull([0.0, 0.0, 3.0]).is_ok());
        for dir in [[0.0; 3], [0.0, -3.0, 0.0], [f32::NAN; 3]] {
            assert!(move_hull(dir).is_err());
        }
    }

    #[test]
    fn rejects_broken_files() {
        let data = file(Z, &[wall(), house()]);
        let hulls = model(Z).len();
        for size in (0..data.len()).filter(|size| *size != hulls) {
            assert!(transform(&data[..size], None, None).is_err(), "{size}");
        }
        assert!(transform(&[&data[..], &[0]].concat(), None, None).is_err());

        let first_brush = hulls + 4 + 2 * 8;
        let broken = [
            (9, 0x10000305),                        // version
            (hulls, u32::MAX),                      // number of hulls
            (hulls, i32::MAX as u32),               // the same
            (hulls + 4, i32::MAX as u32),           // number of meshes of a hull
            (first_brush + 24, f32::MAX.to_bits()), // minimum
            (first_brush + 36, f32::NAN.to_bits()), // maximum
            (first_brush + 52, 0),                  // number of planes
            (first_brush + 52, i32::MAX as u32),
            (first_brush + 56, 2f32.to_bits()), // normal
        ];
        for (at, value) in broken {
            let mut data = data.clone();
            data[at..at + 4].copy_from_slice(&value.to_le_bytes());
            assert!(transform(&data, None, None).is_err(), "{at}: {value}");
        }
    }
}
