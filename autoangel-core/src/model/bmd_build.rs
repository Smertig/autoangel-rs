//! Building models made from scratch.

use crate::model::bmd::{MESH_VERSION_V5, OUTER_COLLIDE_ONLY, WHITE};
use crate::model::bmd_edit;
use crate::model::common::encode_gbk;
use eyre::{Result, bail, ensure};
use std::collections::HashMap;

const NAME_SIZE: usize = 64;
const TEXTURE_MAP_SIZE: usize = 256;
/// Indices are 16-bit.
const MAX_VERTICES: usize = 1 << 16;

/// Triangles with one texture. All lists have an item for each vertex, except for `indices`.
#[derive(Clone, Copy, Debug)]
pub struct NewBmdMesh<'a> {
    /// Path as the game takes it, e.g. `building\textures\wall.dds`.
    pub texture_map: &'a str,
    pub positions: &'a [[f32; 3]],
    pub normals: &'a [[f32; 3]],
    pub uvs: &'a [[f32; 2]],
    /// Light at each vertex by day, `0xAARRGGBB`; the color times two multiplies the texture's.
    pub day_colors: &'a [u32],
    /// The same at night.
    pub night_colors: &'a [u32],
    /// Three for each triangle, clockwise seen from its front.
    pub indices: &'a [u32],
    pub two_sided: bool,
}

/// Makes a `.bmd` without collision, which stands at the origin and looks along Z.
#[derive(Default)]
pub struct BmdBuilder {
    meshes: Vec<u8>,
    count: u32,
}

impl BmdBuilder {
    pub fn new() -> Self {
        Self::default()
    }

    /// Add a mesh of any size: it is split if it has more vertices than one mesh can have.
    pub fn add_mesh(&mut self, mesh: NewBmdMesh) -> Result<()> {
        let size = mesh.positions.len();
        let sizes = [
            mesh.normals.len(),
            mesh.uvs.len(),
            mesh.day_colors.len(),
            mesh.night_colors.len(),
        ];
        ensure!(
            sizes == [size; 4],
            "BMD: normals, texture coordinates and colors are needed for each of {size} vertices"
        );
        ensure!(
            !mesh.indices.is_empty() && mesh.indices.len().is_multiple_of(3),
            "BMD: {} indices do not make triangles",
            mesh.indices.len()
        );
        if let Some(index) = mesh.indices.iter().find(|&&i| i as usize >= size) {
            bail!("BMD: index {index} is out of {size} vertices");
        }
        let is_finite = |values: &[f32]| values.iter().all(|value| value.is_finite());
        ensure!(
            is_finite(mesh.positions.as_flattened())
                && is_finite(mesh.normals.as_flattened())
                && is_finite(mesh.uvs.as_flattened()),
            "BMD: coordinates are not finite"
        );
        let texture_map = padded::<TEXTURE_MAP_SIZE>(mesh.texture_map)?;

        let mut vertices = Vec::new();
        let mut indices = Vec::new();
        let mut known = HashMap::new();
        for triangle in mesh.indices.as_chunks::<3>().0 {
            if vertices.len() + 3 > MAX_VERTICES {
                self.write_part(&mesh, &texture_map, &vertices, &indices)?;
                vertices.clear();
                indices.clear();
                known.clear();
            }
            for &vertex in triangle {
                let index = *known.entry(vertex).or_insert_with(|| {
                    vertices.push(vertex as usize);
                    vertices.len() - 1
                });
                indices.push(index as u16);
            }
        }
        self.write_part(&mesh, &texture_map, &vertices, &indices)
    }

    fn write_part(
        &mut self,
        mesh: &NewBmdMesh,
        texture_map: &[u8],
        vertices: &[usize],
        indices: &[u16],
    ) -> Result<()> {
        let name = padded::<NAME_SIZE>(&format!("mesh{}", self.count))?;
        let out = &mut self.meshes;
        out.extend(MESH_VERSION_V5.to_le_bytes());
        out.extend(name);
        out.extend(texture_map);
        out.extend((vertices.len() as u32).to_le_bytes());
        out.extend((indices.len() as u32 / 3).to_le_bytes());
        for &i in vertices {
            put_floats(out, &mesh.positions[i]);
            out.extend(mesh.day_colors[i].to_le_bytes());
            put_floats(out, &mesh.uvs[i]);
        }
        out.extend(indices.iter().flat_map(|index| index.to_le_bytes()));
        for &i in vertices {
            put_floats(out, &mesh.normals[i]);
        }
        for colors in [mesh.day_colors, mesh.night_colors] {
            out.extend(vertices.iter().flat_map(|&i| colors[i].to_le_bytes()));
        }

        let mut min = [f32::INFINITY; 3];
        let mut max = [f32::NEG_INFINITY; 3];
        for &i in vertices {
            for axis in 0..3 {
                min[axis] = min[axis].min(mesh.positions[i][axis]);
                max[axis] = max[axis].max(mesh.positions[i][axis]);
            }
        }
        let half = [0, 1, 2].map(|axis| (max[axis] - min[axis]) / 2.0);
        let center = [0, 1, 2].map(|axis| min[axis] + half[axis]);
        put_floats(out, [center, half, min, max].as_flattened());

        out.extend(b"MATERIAL: \0");
        const BLACK: [f32; 4] = [0.0, 0.0, 0.0, 1.0];
        // Ambient, diffuse, emissive and specular.
        put_floats(out, [WHITE, WHITE, BLACK, BLACK].as_flattened());
        // The power of the specular light, which is black. The game joins meshes with the same texture
        // and material, even if there are too many vertices for 16-bit indices then. It clamps the
        // power to 128.
        put_floats(out, &[self.count as f32 / 1024.0]);
        out.push(mesh.two_sided as u8);
        self.count += 1;
        Ok(())
    }

    /// The file with the meshes that were added.
    pub fn build(&self) -> Result<Vec<u8>> {
        ensure!(self.count > 0, "BMD: the model is empty");
        let mut out = b"MOXB".to_vec();
        out.extend(OUTER_COLLIDE_ONLY.to_le_bytes());
        // It is drawn, and not only collides.
        out.push(0);
        out.extend(bmd_edit::VERSION.to_le_bytes());
        let scale = [1.0; 3];
        let (dir, up, pos) = ([0.0, 0.0, 1.0], [0.0, 1.0, 0.0], [0.0; 3]);
        put_floats(&mut out, [scale, dir, up, pos].as_flattened());
        out.extend(self.count.to_le_bytes());
        out.extend(&self.meshes);
        // No convex hulls.
        out.extend(0u32.to_le_bytes());
        Ok(out)
    }
}

fn put_floats(out: &mut Vec<u8>, values: &[f32]) {
    out.extend(values.iter().flat_map(|value| value.to_le_bytes()));
}

/// Text in an array of the given size, which ends with at least one zero.
fn padded<const SIZE: usize>(text: &str) -> Result<[u8; SIZE]> {
    let bytes = encode_gbk(text)?;
    ensure!(
        bytes.len() < SIZE,
        "BMD: {text:?} is longer than {} bytes",
        SIZE - 1
    );
    let mut out = [0; SIZE];
    out[..bytes.len()].copy_from_slice(&bytes);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::bmd::BmdModel;
    use crate::model::bmd_edit::{BmdTransform, parse_bmd_hulls, transform_bmd};
    use crate::util::data_source::DataSource;

    fn parse(data: &[u8]) -> BmdModel {
        pollster::block_on(BmdModel::parse(&DataSource::from_bytes(data.to_vec()))).unwrap()
    }

    const TRIANGLE: NewBmdMesh = NewBmdMesh {
        texture_map: "building\\textures\\墙.dds",
        positions: &[[0.0, 0.0, 0.0], [0.0, 2.0, 0.0], [4.0, 0.0, -1.0]],
        normals: &[[0.0, 0.0, -1.0]; 3],
        uvs: &[[0.0, 1.0], [0.0, 0.0], [1.0, 1.0]],
        day_colors: &[0xFF808080, 0xFF818181, 0xFF828282],
        night_colors: &[0xFF303030; 3],
        indices: &[0, 1, 2],
        two_sided: true,
    };

    fn build(mesh: NewBmdMesh) -> Result<Vec<u8>> {
        let mut builder = BmdBuilder::new();
        builder.add_mesh(mesh)?;
        builder.build()
    }

    #[test]
    fn built_model_reads_back() {
        let data = build(TRIANGLE).unwrap();
        let model = parse(&data);
        assert!(!model.collide_only);
        assert_eq!((model.pos, model.dir), ([0.0; 3], [0.0, 0.0, 1.0]));
        let [mesh] = &model.meshes[..] else {
            panic!("{} meshes", model.meshes.len())
        };
        assert_eq!(mesh.texture_map, TRIANGLE.texture_map);
        assert_eq!(mesh.positions, TRIANGLE.positions);
        assert_eq!(mesh.normals, TRIANGLE.normals);
        assert_eq!(mesh.uvs, TRIANGLE.uvs);
        assert_eq!(mesh.indices, TRIANGLE.indices);
        assert_eq!(mesh.day_colors, TRIANGLE.day_colors);
        assert_eq!(mesh.night_colors, TRIANGLE.night_colors);
        assert_eq!(mesh.aabb_min, [0.0, 0.0, -1.0]);
        assert_eq!(mesh.aabb_max, [4.0, 2.0, 0.0]);
        assert!(mesh.material.as_ref().unwrap().two_sided);
        assert!(
            pollster::block_on(parse_bmd_hulls(&data))
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn built_model_can_be_moved() {
        let transform = BmdTransform {
            pos: Some([10.0, 0.0, 0.0]),
            scale: Some(2.0),
            ..Default::default()
        };
        let data = build(TRIANGLE).unwrap();
        let moved = pollster::block_on(transform_bmd(&data, transform)).unwrap();
        assert_eq!(
            (moved.min, moved.max),
            ([10.0, 0.0, -2.0], [18.0, 4.0, 0.0])
        );
    }

    #[test]
    fn large_mesh_is_split() {
        let triangles = MAX_VERTICES / 3 + 10;
        let size = triangles * 3;
        let positions: Vec<_> = (0..size).map(|i| [i as f32, 0.0, 0.0]).collect();
        let indices: Vec<_> = (0..size as u32).collect();
        let data = build(NewBmdMesh {
            positions: &positions,
            normals: &vec![[0.0, 1.0, 0.0]; size],
            uvs: &vec![[0.0; 2]; size],
            day_colors: &vec![0; size],
            night_colors: &vec![0; size],
            indices: &indices,
            ..TRIANGLE
        })
        .unwrap();
        let meshes = parse(&data).meshes;
        assert_eq!(meshes.len(), 2);
        let corners = meshes
            .iter()
            .flat_map(|mesh| mesh.indices.iter().map(|&i| mesh.positions[i as usize]));
        assert!(corners.eq(positions.iter().copied()));
        // The game does not join them.
        let power = |i: usize| meshes[i].material.as_ref().unwrap().power;
        assert!(power(0) < power(1) && power(1) < 1.0);
    }

    #[test]
    fn wrong_meshes_are_rejected() {
        let long = "a".repeat(256);
        for (mesh, error) in [
            (
                NewBmdMesh {
                    indices: &[0, 1, 3],
                    ..TRIANGLE
                },
                "index 3",
            ),
            (
                NewBmdMesh {
                    indices: &[0, 1],
                    ..TRIANGLE
                },
                "2 indices",
            ),
            (
                NewBmdMesh {
                    indices: &[],
                    ..TRIANGLE
                },
                "0 indices",
            ),
            (
                NewBmdMesh {
                    uvs: &[],
                    ..TRIANGLE
                },
                "each of 3 vertices",
            ),
            (
                NewBmdMesh {
                    normals: &[[f32::NAN; 3]; 3],
                    ..TRIANGLE
                },
                "not finite",
            ),
            (
                NewBmdMesh {
                    texture_map: &long,
                    ..TRIANGLE
                },
                "longer than 255",
            ),
        ] {
            let message = build(mesh).unwrap_err().to_string();
            assert!(message.contains(error), "{message}");
        }
        assert!(BmdBuilder::new().build().is_err());
    }
}
