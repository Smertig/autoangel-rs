use crate::model::bindable;
use crate::model::common::{
    decode_gbk_lossy, decode_truncated_gbk, detect_moxb_offset, read_astring, read_count,
    read_cstring,
};
use crate::util::data_source::{DataReader, DataSource};
use eyre::Result;
use macro_rules_attribute::apply;

pub(super) const WHITE: [f32; 4] = [1.0; 4];
const LIGHT_MAP_UV_SIZE: u64 = 8;

pub(super) const OUTER_COLLIDE_ONLY: u32 = 0x80000001;
const OUTER_SHARED_MESHES: u32 = 0x10000200;

const MESH_VERSION_V4: u32 = 0x10000004;
pub(super) const MESH_VERSION_V5: u32 = 0x10000005;
const MESH_VERSION_V6: u32 = 0x10000006;
const MESH_VERSION_V7: u32 = 0x10000007;
/// With texture coordinates of a light map, which come after everything else.
const MESH_VERSION_LIT: std::ops::RangeInclusive<u32> = 0x10000100..=0x10000102;

/// Models of newer clients, whose meshes have no versions of their own.
const COMPACT_VERSIONS: std::ops::RangeInclusive<u32> = 0x10000301..=0x10000305;

/// Parsed BMD ("MOXB"-prefixed A3DLitModel + optional convex-hull tail).
/// Hull data is parsed-past, never returned.
#[apply(bindable)]
pub struct BmdModel {
    pub version: u32,
    pub collide_only: bool,
    pub scale: [f32; 3],
    pub dir: [f32; 3],
    pub up: [f32; 3],
    pub pos: [f32; 3],
    pub meshes: Vec<BmdMesh>,
}

#[apply(bindable)]
pub struct BmdMesh {
    /// The model's own version if its meshes have none.
    pub version: u32,
    pub name: String,
    pub texture_map: String,
    pub positions: Vec<[f32; 3]>,
    pub normals: Vec<[f32; 3]>,
    pub uvs: Vec<[f32; 2]>,
    /// Baked light at each vertex by day, `0xAARRGGBB`; the color times two multiplies the
    /// texture's. The game adds no other light. Empty if a light map replaces the colors.
    pub day_colors: Vec<u32>,
    /// The same at night.
    pub night_colors: Vec<u32>,
    pub indices: Vec<u32>,
    pub aabb_min: [f32; 3],
    pub aabb_max: [f32; 3],
    pub material: Option<BmdMaterial>,
    /// RGBA stored for the whole mesh since version 0x10000304, white in older files.
    pub color: [f32; 4],
}

#[apply(bindable)]
pub struct BmdMaterial {
    pub diffuse: [f32; 4],
    pub ambient: [f32; 4],
    pub specular: [f32; 4],
    pub emissive: [f32; 4],
    pub power: f32,
    pub two_sided: bool,
}

async fn read_vec3<R: DataReader>(data: &DataSource<R>, offset: u64) -> Result<[f32; 3]> {
    Ok([
        data.get(offset..offset + 4)?.as_le::<f32>().await?,
        data.get(offset + 4..offset + 8)?.as_le::<f32>().await?,
        data.get(offset + 8..offset + 12)?.as_le::<f32>().await?,
    ])
}

/// Decode a fixed-size NUL-padded GBK byte buffer (e.g. szName[64]).
async fn read_fixed_gbk<R: DataReader>(
    data: &DataSource<R>,
    offset: u64,
    size: u64,
) -> Result<String> {
    decode_truncated_gbk(&read_fixed_bytes(data, offset, size).await?)
}

/// A NUL-padded buffer without the padding.
async fn read_fixed_bytes<R: DataReader>(
    data: &DataSource<R>,
    offset: u64,
    size: u64,
) -> Result<Vec<u8>> {
    let mut raw = data.get(offset..offset + size)?.to_bytes().await?.to_vec();
    raw.truncate(raw.iter().position(|&b| b == 0).unwrap_or(raw.len()));
    Ok(raw)
}

/// Read the 4 × vec3 transform block. Returns (scale, dir, up, pos).
async fn read_transform_block<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
) -> Result<([f32; 3], [f32; 3], [f32; 3], [f32; 3])> {
    let scale = read_vec3(data, start).await?;
    let dir = read_vec3(data, start + 12).await?;
    let up = read_vec3(data, start + 24).await?;
    let pos = read_vec3(data, start + 36).await?;
    Ok((scale, dir, up, pos))
}

/// Where the parts of a model are in its file.
pub(super) struct BmdLayout {
    /// Scale, direction, up and position.
    pub transform: u64,
    /// End of the meshes. Convex hulls start there in models of version 0x10000002; others may
    /// have paths of light maps first.
    pub meshes_end: u64,
}

impl BmdModel {
    pub async fn parse<R: DataReader>(data: &DataSource<R>) -> Result<Self> {
        Ok(Self::parse_with_layout(data).await?.0)
    }

    /// Parse a model and tell where its parts are.
    pub(super) async fn parse_with_layout<R: DataReader>(
        data: &DataSource<R>,
    ) -> Result<(Self, BmdLayout)> {
        let mut off = detect_moxb_offset(data).await?;

        if data.size() < off + 4 {
            eyre::bail!("BMD too small for outer version: {} bytes", data.size());
        }
        let mut version = data.get(off..off + 4)?.as_le::<u32>().await?;
        off += 4;

        let mut collide_only = false;
        if version == OUTER_COLLIDE_ONLY {
            // The flag comes first, then the real version.
            if data.size() < off + 5 {
                eyre::bail!("BMD truncated after collide-only sentinel");
            }
            collide_only = data.get(off..off + 1)?.as_le::<u8>().await? != 0;
            off += 1;
            version = data.get(off..off + 4)?.as_le::<u32>().await?;
            off += 4;
        }

        if data.size() < off + 52 {
            eyre::bail!("BMD truncated in transform block");
        }
        let transform = off;
        let (scale, dir, up, pos) = read_transform_block(data, off).await?;
        off += 48;
        let meshes = if COMPACT_VERSIONS.contains(&version) {
            let (meshes, end) = parse_compact_meshes(data, off, version).await?;
            off = end;
            meshes
        } else if version == OUTER_SHARED_MESHES {
            eyre::bail!("BMD: meshes in another file are not supported");
        } else {
            let mut meshes = Vec::new();
            let num_meshes = read_count(data, off).await?;
            off += 4;
            for _ in 0..num_meshes {
                let (mesh, next) = parse_mesh(data, off).await?;
                meshes.push(mesh);
                off = next;
            }
            meshes
        };

        let model = BmdModel {
            version,
            collide_only,
            scale,
            dir,
            up,
            pos,
            meshes,
        };
        let layout = BmdLayout {
            transform,
            meshes_end: off,
        };
        Ok((model, layout))
    }
}

/// Nothing refers to a mesh by its name, so a broken one doesn't matter.
fn decode_mesh_name(name: &[u8]) -> String {
    decode_truncated_gbk(name).unwrap_or_else(|_| decode_gbk_lossy(name))
}

async fn parse_mesh<R: DataReader>(data: &DataSource<R>, start: u64) -> Result<(BmdMesh, u64)> {
    if data.size() < start + 4 {
        eyre::bail!("BMD truncated at mesh dmVersion");
    }
    let dm_version = data.get(start..start + 4)?.as_le::<u32>().await?;
    let off = start + 4;

    let (read_extra_colors_byte, has_material) = match dm_version {
        MESH_VERSION_V4 => (false, false),
        MESH_VERSION_V5 => (false, true),
        MESH_VERSION_V6 | MESH_VERSION_V7 => (true, true),
        lit if MESH_VERSION_LIT.contains(&lit) => (false, true),
        other => eyre::bail!("BMD: unsupported mesh dmVersion 0x{other:08X} at offset {off}"),
    };
    parse_mesh_body(data, dm_version, off, read_extra_colors_byte, has_material).await
}

async fn parse_mesh_body<R: DataReader>(
    data: &DataSource<R>,
    version: u32,
    start: u64,
    read_extra_colors_byte: bool,
    has_material: bool,
) -> Result<(BmdMesh, u64)> {
    let name = decode_mesh_name(&read_fixed_bytes(data, start, 64).await?);
    let mut off = start + 64;
    let texture_map = read_fixed_gbk(data, off, 256).await?;
    off += 256;

    let n_verts = read_count(data, off).await?;
    off += 4;
    let n_faces = read_count(data, off).await?;
    off += 4;

    let has_extra_colors = if read_extra_colors_byte {
        let b = data.get(off..off + 1)?.to_bytes().await?[0] != 0;
        off += 1;
        b
    } else {
        false
    };

    let (geometry, after) =
        read_geometry(data, off, n_verts, n_faces, version == MESH_VERSION_V7).await?;
    off = after;

    let day_colors = read_colors(data, off, n_verts).await?;
    off += 4 * n_verts as u64;
    let night_colors = read_colors(data, off, n_verts).await?;
    off += 4 * n_verts as u64;
    // Another pair of the same size, which the game does not draw with.
    if has_extra_colors {
        off += 2 * 4 * n_verts as u64;
    }

    let (aabb_min, aabb_max, after_aabb) = read_aabb(data, off).await?;
    off = after_aabb;

    let material = if has_material {
        let (mat, after) = read_material(data, off).await?;
        off = after;
        Some(mat)
    } else {
        None
    };
    if MESH_VERSION_LIT.contains(&version) {
        // Newer ones also tell whether the light map replaces the colors.
        let flag_size = (version > *MESH_VERSION_LIT.start()) as u64;
        let size = LIGHT_MAP_UV_SIZE * n_verts as u64 + flag_size;
        data.get_at(off, size)?;
        off += size;
    }

    Ok((
        BmdMesh {
            version,
            name,
            texture_map,
            positions: geometry.positions,
            normals: geometry.normals,
            uvs: geometry.uvs,
            day_colors,
            night_colors,
            indices: geometry.indices,
            aabb_min,
            aabb_max,
            material,
            color: WHITE,
        },
        off,
    ))
}

struct Geometry {
    positions: Vec<[f32; 3]>,
    normals: Vec<[f32; 3]>,
    uvs: Vec<[f32; 2]>,
    indices: Vec<u32>,
}

/// Read vertices, indices and normals. Returns them and the offset after them.
async fn read_geometry<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
    n_verts: usize,
    n_faces: usize,
    wide_indices: bool,
) -> Result<(Geometry, u64)> {
    let mut off = start;
    // A3DLMVERTEX_WITHOUTNORMAL: float3 pos, u32 diffuse, float u, float v = 24 bytes
    const VERT_SIZE: u64 = 24;
    let vert_block = data.get(off..off + VERT_SIZE * n_verts as u64)?;
    let mut positions = Vec::with_capacity(n_verts);
    let mut uvs = Vec::with_capacity(n_verts);
    for i in 0..n_verts as u64 {
        let v = vert_block.get(i * VERT_SIZE..(i + 1) * VERT_SIZE)?;
        positions.push([
            v.get(0..4)?.as_le::<f32>().await?,
            v.get(4..8)?.as_le::<f32>().await?,
            v.get(8..12)?.as_le::<f32>().await?,
        ]);
        uvs.push([
            v.get(16..20)?.as_le::<f32>().await?,
            v.get(20..24)?.as_le::<f32>().await?,
        ]);
    }
    off += VERT_SIZE * n_verts as u64;

    let n_indices = 3 * n_faces as u64;
    let index_size = if wide_indices { 4 } else { 2 };
    let idx_block = data.get(off..off + index_size * n_indices)?;
    let mut indices = Vec::with_capacity(n_indices as usize);
    for i in 0..n_indices {
        let index = idx_block.get(i * index_size..(i + 1) * index_size)?;
        indices.push(if wide_indices {
            index.as_le::<u32>().await?
        } else {
            index.as_le::<u16>().await? as u32
        });
    }
    off += index_size * n_indices;

    let normal_block = data.get(off..off + 12 * n_verts as u64)?;
    let mut normals = Vec::with_capacity(n_verts);
    for i in 0..n_verts as u64 {
        let n = normal_block.get(i * 12..(i + 1) * 12)?;
        normals.push([
            n.get(0..4)?.as_le::<f32>().await?,
            n.get(4..8)?.as_le::<f32>().await?,
            n.get(8..12)?.as_le::<f32>().await?,
        ]);
    }
    off += 12 * n_verts as u64;

    let geometry = Geometry {
        positions,
        normals,
        uvs,
        indices,
    };
    Ok((geometry, off))
}

/// Read the number of meshes in a model of `COMPACT_VERSIONS` and the meshes. Returns them and the
/// offset after them.
async fn parse_compact_meshes<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
    version: u32,
) -> Result<(Vec<BmdMesh>, u64)> {
    // Newer versions start with a number whose meaning is unknown, always -1.
    let mut off = start + if version >= 0x10000303 { 4 } else { 0 };
    let num_meshes = read_count(data, off).await?;
    // The first flag tells that paths of light maps follow the meshes.
    let shared = data.get(off + 5..off + 6)?.to_bytes().await?[0] != 0;
    if shared {
        eyre::bail!("BMD: meshes in another file are not supported");
    }
    off += 6;

    let mut meshes = Vec::new();
    for _ in 0..num_meshes {
        let (mesh, next) = parse_compact_mesh(data, off, version).await?;
        meshes.push(mesh);
        off = next;
    }
    Ok((meshes, off))
}

async fn parse_compact_mesh<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
    version: u32,
) -> Result<(BmdMesh, u64)> {
    let flags = data.get(start..start + 2)?.to_bytes().await?;
    let has_light_map_uvs = flags[0] != 0;
    let has_colors = !has_light_map_uvs || flags[1] == 0;
    let mut off = start + 2;
    let name_size = read_count(data, off).await? as u64;
    let name = data.get_at(off + 4, name_size)?.to_bytes().await?;
    let name = decode_mesh_name(&name);
    off += 4 + name_size;
    let (texture_map, size) = read_astring(&data.get(off..)?).await?;
    off += size;

    let n_verts = read_count(data, off).await?;
    let n_faces = read_count(data, off + 4).await?;
    let (geometry, after) =
        read_geometry(data, off + 8, n_verts, n_faces, version >= 0x10000302).await?;
    off = after;

    let color = match version {
        ..0x10000304 => WHITE,
        0x10000304 => {
            let [b, g, r, a] = data
                .get(off..off + 4)?
                .as_le::<u32>()
                .await?
                .to_le_bytes()
                .map(|channel| channel as f32 / 255.0);
            off += 4;
            [r, g, b, a]
        }
        _ => {
            off += 16;
            read_color4(data, off - 16).await?
        }
    };
    let (material, after) = read_material(data, off).await?;
    off = after;
    if has_light_map_uvs {
        off += LIGHT_MAP_UV_SIZE * n_verts as u64;
    }
    let (mut day_colors, mut night_colors) = (Vec::new(), Vec::new());
    if has_colors {
        day_colors = read_colors(data, off, n_verts).await?;
        off += 4 * n_verts as u64;
        night_colors = read_colors(data, off, n_verts).await?;
        off += 4 * n_verts as u64;
    }
    let (aabb_min, aabb_max, after) = read_aabb(data, off).await?;
    // A block that starts with its own size: a detail texture and unknown parameters.
    let extra_size = data.get_at(after, 4)?.as_le::<u32>().await? as u64;
    if extra_size < 4 {
        eyre::bail!("BMD: wrong size {extra_size} of the block after a mesh");
    }
    data.get_at(after, extra_size)?;
    let mesh = BmdMesh {
        version,
        name,
        texture_map,
        positions: geometry.positions,
        normals: geometry.normals,
        uvs: geometry.uvs,
        day_colors,
        night_colors,
        indices: geometry.indices,
        aabb_min,
        aabb_max,
        material: Some(material),
        color,
    };
    Ok((mesh, after + extra_size))
}

async fn read_colors<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
    count: usize,
) -> Result<Vec<u32>> {
    let block = data.get(start..start + 4 * count as u64)?;
    let mut colors = Vec::with_capacity(count);
    for i in 0..count as u64 {
        colors.push(block.get(i * 4..(i + 1) * 4)?.as_le::<u32>().await?);
    }
    Ok(colors)
}

/// A3DAABB: center(vec3) + extents(vec3) + mins(vec3) + maxs(vec3) = 48 bytes.
/// Center and extents are derivable from min/max, so we skip them.
async fn read_aabb<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
) -> Result<([f32; 3], [f32; 3], u64)> {
    if data.size() < start + 48 {
        eyre::bail!("BMD truncated at AABB");
    }
    let mins = read_vec3(data, start + 24).await?;
    let maxs = read_vec3(data, start + 36).await?;
    Ok((mins, maxs, start + 48))
}

async fn read_color4<R: DataReader>(data: &DataSource<R>, off: u64) -> Result<[f32; 4]> {
    Ok([
        data.get(off..off + 4)?.as_le::<f32>().await?,
        data.get(off + 4..off + 8)?.as_le::<f32>().await?,
        data.get(off + 8..off + 12)?.as_le::<f32>().await?,
        data.get(off + 12..off + 16)?.as_le::<f32>().await?,
    ])
}

/// A3DMaterial::Load (binary path): NUL-terminated "MATERIAL: <name>" string,
/// then 4 × A3DCOLORVALUE in the order Ambient, Diffuse, Emissive, Specular,
/// then power (f32) and 2-sided byte. Total = name_len + 1 + 64 + 4 + 1.
async fn read_material<R: DataReader>(
    data: &DataSource<R>,
    start: u64,
) -> Result<(BmdMaterial, u64)> {
    let view = data.get(start..)?;
    let (_name, name_consumed) = read_cstring(&view).await?;
    let mut off = start + name_consumed;

    if data.size() < off + 69 {
        eyre::bail!("BMD truncated at material body");
    }
    let ambient = read_color4(data, off).await?;
    off += 16;
    let diffuse = read_color4(data, off).await?;
    off += 16;
    let emissive = read_color4(data, off).await?;
    off += 16;
    let specular = read_color4(data, off).await?;
    off += 16;
    let power = data.get(off..off + 4)?.as_le::<f32>().await?;
    off += 4;
    let two_sided = data.get(off..off + 1)?.to_bytes().await?[0] != 0;
    off += 1;
    Ok((
        BmdMaterial {
            diffuse,
            ambient,
            specular,
            emissive,
            power,
            two_sided,
        },
        off,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::include_test_data_bytes;

    fn ds(bytes: &[u8]) -> DataSource<Vec<u8>> {
        DataSource::from_bytes(bytes.to_vec())
    }

    #[test]
    fn parse_v4_fixture() {
        let bytes = include_test_data_bytes!("models/bmd/v4_litmodel_268.bmd");
        let m = pollster::block_on(BmdModel::parse(&ds(bytes))).unwrap();
        assert_eq!(m.version, 0x10000002);
        assert!(!m.collide_only);
        assert_eq!(m.meshes.len(), 1);
        let mesh = &m.meshes[0];
        assert_eq!(mesh.version, MESH_VERSION_V4);
        assert!(mesh.name.starts_with("Object") || !mesh.name.is_empty());
        assert!(
            mesh.texture_map.to_lowercase().ends_with(".dds")
                || mesh.texture_map.to_lowercase().ends_with(".tga")
        );
        assert!(!mesh.positions.is_empty());
        assert_eq!(mesh.positions.len(), mesh.normals.len());
        assert_eq!(mesh.positions.len(), mesh.uvs.len());
        assert_eq!(mesh.indices.len() % 3, 0);
        assert!(mesh.material.is_none());
    }

    #[test]
    fn parse_v5_fixture() {
        let bytes = include_test_data_bytes!("models/bmd/v5_litmodel_5647.bmd");
        let m = pollster::block_on(BmdModel::parse(&ds(bytes))).unwrap();
        assert_eq!(m.meshes.len(), 1);
        let mesh = &m.meshes[0];
        assert_eq!(mesh.version, MESH_VERSION_V5);
        let mat = mesh.material.as_ref().expect("V5 must carry material");
        // Sanity check: power and colour components are finite.
        assert!(mat.power.is_finite());
        for c in [&mat.diffuse, &mat.ambient, &mat.specular, &mat.emissive] {
            for f in c {
                assert!(f.is_finite());
            }
        }
    }

    #[test]
    fn parse_v6_fixture() {
        let bytes = include_test_data_bytes!("models/bmd/v6_litmodel_669.bmd");
        let m = pollster::block_on(BmdModel::parse(&ds(bytes))).unwrap();
        assert_eq!(m.meshes.len(), 1);
        let mesh = &m.meshes[0];
        assert_eq!(mesh.version, MESH_VERSION_V6);
        assert!(mesh.material.is_some());
        assert!(!mesh.positions.is_empty());
    }

    /// A model of one mesh with two vertices and extra colors.
    fn model_with_mesh(name: &[u8]) -> Result<BmdModel> {
        let mut buf = b"MOXB".to_vec();
        buf.extend(0x10000002u32.to_le_bytes());
        buf.extend([0; 48]); // transform
        buf.extend(1i32.to_le_bytes());
        buf.extend(MESH_VERSION_V6.to_le_bytes());
        buf.extend(name);
        buf.extend(vec![0; 64 - name.len() + 256]); // the rest of the name, and texture
        buf.extend(2i32.to_le_bytes()); // vertices
        buf.extend(0i32.to_le_bytes()); // faces
        buf.push(1); // has extra colors
        buf.extend([0; 2 * (24 + 12)]); // vertices and normals
        for color in [1u32, 2, 3, 4, 5, 6, 7, 8] {
            buf.extend(color.to_le_bytes());
        }
        buf.extend([0; 24]);
        for bound in [-1f32, -2.0, -3.0, 1.0, 2.0, 3.0] {
            buf.extend(bound.to_le_bytes());
        }
        buf.extend(b"MATERIAL: \0");
        buf.extend([0; 69]);
        pollster::block_on(BmdModel::parse(&ds(&buf)))
    }

    fn put_floats(buf: &mut Vec<u8>, values: &[f32]) {
        buf.extend(values.iter().flat_map(|v| v.to_le_bytes()));
    }

    fn put_string(buf: &mut Vec<u8>, text: &[u8]) {
        buf.extend((text.len() as u32).to_le_bytes());
        buf.extend(text);
    }

    /// Three vertices, one face, normals.
    fn put_geometry(buf: &mut Vec<u8>, wide_indices: bool) {
        for x in [10.0, 20.0, 30.0] {
            put_floats(buf, &[x, 1.0, 2.0, 0.0, 0.25, 0.75]);
        }
        for index in [2u16, 0, 1] {
            buf.extend(index.to_le_bytes());
            if wide_indices {
                buf.extend([0; 2]);
            }
        }
        put_floats(buf, &[0.0, 1.0, 0.0].repeat(3));
    }

    fn check_geometry(mesh: &BmdMesh) {
        assert_eq!(mesh.positions[2], [30.0, 1.0, 2.0]);
        assert_eq!(mesh.uvs, [[0.25, 0.75]; 3]);
        assert_eq!(mesh.indices, [2, 0, 1]);
        assert_eq!(mesh.normals, [[0.0, 1.0, 0.0]; 3]);
        assert_eq!(mesh.aabb_max, [5.0; 3]);
        assert_eq!(mesh.material.as_ref().unwrap().power, 8.0);
    }

    fn put_material(buf: &mut Vec<u8>) {
        buf.extend(b"MATERIAL: \0");
        put_floats(buf, &[0.5; 16]);
        put_floats(buf, &[8.0]);
        buf.push(1);
    }

    fn parse(bytes: &[u8]) -> Result<BmdModel> {
        pollster::block_on(BmdModel::parse(&ds(bytes)))
    }

    /// Two meshes of a version from `COMPACT_VERSIONS`.
    fn compact_model(version: u32, shared: bool, mesh_flags: [u8; 2]) -> Vec<u8> {
        let mut buf = b"MOXB".to_vec();
        buf.extend(OUTER_COLLIDE_ONLY.to_le_bytes());
        buf.push(0);
        buf.extend(version.to_le_bytes());
        put_floats(&mut buf, &[3.0; 12]);
        if version >= 0x10000303 {
            buf.extend([0xFF; 4]);
        }
        buf.extend(2u32.to_le_bytes());
        buf.extend([mesh_flags[0], shared as u8]);
        // The second name is cut in the middle of a character.
        for name in [b"wall".as_slice(), b"wall\xC7\xBD\xC7"] {
            buf.extend(mesh_flags);
            put_string(&mut buf, name);
            put_string(&mut buf, b"wall.dds");
            buf.extend(3u32.to_le_bytes());
            buf.extend(1u32.to_le_bytes());
            put_geometry(&mut buf, version >= 0x10000302);
            match version {
                0x10000304 => buf.extend(0xFF336699u32.to_le_bytes()),
                0x10000305 => put_floats(&mut buf, &[0.25, 0.5, 0.75, 1.0]),
                _ => (),
            }
            put_material(&mut buf);
            if mesh_flags[0] != 0 {
                buf.extend([0xCC; 3 * 8]);
            }
            if mesh_flags != [1, 1] {
                buf.extend([1u32, 2, 3, 4, 5, 6].map(u32::to_le_bytes).as_flattened());
            }
            put_floats(&mut buf, &[5.0; 12]);
            buf.extend(9u32.to_le_bytes());
            buf.extend([0xCC; 5]);
        }
        buf
    }

    #[test]
    fn reads_meshes_without_own_versions() {
        for (version, color) in [
            (0x10000301, WHITE),
            (0x10000302, WHITE),
            (0x10000303, WHITE),
            (0x10000304, [0.2, 0.4, 0.6, 1.0]),
            (0x10000305, [0.25, 0.5, 0.75, 1.0]),
        ] {
            for flags in [[0, 0], [1, 0], [1, 1]] {
                let model = parse(&compact_model(version, false, flags)).unwrap();
                assert_eq!((model.version, model.pos), (version, [3.0; 3]));
                assert_eq!(model.meshes.len(), 2);
                let mesh = &model.meshes[1];
                assert_eq!((&*mesh.name, &*mesh.texture_map), ("wall墙", "wall.dds"));
                check_geometry(mesh);
                assert_eq!(mesh.color, color);
                if flags == [1, 1] {
                    assert!(mesh.day_colors.is_empty());
                    assert!(mesh.night_colors.is_empty());
                } else {
                    assert_eq!(mesh.day_colors, [1, 2, 3]);
                    assert_eq!(mesh.night_colors, [4, 5, 6]);
                }
            }
        }
    }

    #[test]
    fn rejects_broken_blocks_after_meshes() {
        let file = compact_model(0x10000305, false, [0, 0]);
        assert!(parse(&file[..file.len() - 1]).is_err());
        let mut file = file;
        let size_at = file.len() - 9;
        file[size_at] = 3;
        assert!(parse(&file).is_err());
    }

    #[test]
    fn rejects_meshes_kept_in_another_file() {
        for version in [OUTER_SHARED_MESHES, 0x10000305] {
            let error = parse(&compact_model(version, true, [0, 0])).unwrap_err();
            assert!(error.to_string().contains("another file"), "{error}");
        }
    }

    #[test]
    fn reads_wide_indices_and_light_map_coordinates() {
        for version in [0x10000007u32, 0x10000100, 0x10000101, 0x10000102] {
            let mut buf = 0x10000101u32.to_le_bytes().to_vec();
            buf.extend([0; 48]);
            buf.extend(2u32.to_le_bytes());
            for _ in 0..2 {
                buf.extend(version.to_le_bytes());
                buf.extend([0; 64 + 256]);
                buf.extend(3u32.to_le_bytes());
                buf.extend(1u32.to_le_bytes());
                if version == 0x10000007 {
                    buf.push(0); // no extra colors
                }
                put_geometry(&mut buf, version == 0x10000007);
                buf.extend([0; 2 * 4 * 3]);
                put_floats(&mut buf, &[5.0; 12]);
                put_material(&mut buf);
                match version {
                    0x10000007 => (),
                    0x10000100 => buf.extend([0xCC; 3 * 8]),
                    _ => buf.extend([0xCC; 3 * 8 + 1]),
                }
            }
            assert!(parse(&buf[..buf.len() - 1]).is_err());
            let model = parse(&buf).unwrap();
            assert_eq!(model.meshes[1].version, version);
            check_geometry(&model.meshes[1]);
        }
    }

    #[test]
    fn broken_mesh_name_does_not_hide_the_model() {
        let model = model_with_mesh(b"\xC7\xBD\xD60").unwrap();
        assert!(model.meshes[0].name.starts_with("墙\u{FFFD}"));
    }

    #[test]
    fn reads_baked_colors_before_the_extra_ones() {
        let model = model_with_mesh(b"wall").unwrap();
        let mesh = &model.meshes[0];
        assert_eq!(mesh.day_colors, [1, 2]);
        assert_eq!(mesh.night_colors, [3, 4]);
        assert_eq!(mesh.aabb_max, [1.0, 2.0, 3.0]);
    }

    #[test]
    fn fixed_string_cut_in_the_middle_of_a_character() {
        let read =
            |bytes: &[u8]| pollster::block_on(read_fixed_gbk(&ds(bytes), 0, bytes.len() as u64));
        assert_eq!(read(b"wall\xC7\xBD\0\0").unwrap(), "wall墙");
        assert_eq!(read(b"wall\xC7\xBD\xC7\0").unwrap(), "wall墙");
        assert_eq!(read(b"").unwrap(), "");
        assert!(read(b"\xFF\xFF\xFF").is_err());
    }

    #[test]
    fn collide_only_flag_is_read() {
        let parse = |flag: u8| {
            let mut buf = b"MOXB".to_vec();
            buf.extend_from_slice(&OUTER_COLLIDE_ONLY.to_le_bytes());
            buf.push(flag);
            buf.extend_from_slice(&0x10000002u32.to_le_bytes());
            buf.extend_from_slice(&[0u8; 52]); // transform and mesh count
            pollster::block_on(BmdModel::parse(&ds(&buf))).unwrap()
        };
        assert!(!parse(0).collide_only);
        assert!(parse(1).collide_only);
        assert_eq!(parse(0).version, 0x10000002);
    }

    #[test]
    fn reject_truncated_outer() {
        let buf = vec![0x4D, 0x4F, 0x58, 0x42, 0x02]; // MOXB + partial version
        assert!(pollster::block_on(BmdModel::parse(&ds(&buf))).is_err());
    }

    #[test]
    fn reject_unknown_mesh_version() {
        // MOXB + outer 0x10000002 + 4 zero vec3 + 1 mesh + dmVersion 0x10000008
        let mut buf = vec![0x4D, 0x4F, 0x58, 0x42];
        buf.extend_from_slice(&0x10000002u32.to_le_bytes());
        buf.extend_from_slice(&[0u8; 48]); // scale/dir/up/pos
        buf.extend_from_slice(&1i32.to_le_bytes()); // num meshes
        buf.extend_from_slice(&0x10000008u32.to_le_bytes()); // unsupported
        let err = pollster::block_on(BmdModel::parse(&ds(&buf))).unwrap_err();
        assert!(err.to_string().contains("unsupported mesh dmVersion"));
    }

    #[test]
    fn reject_negative_mesh_count() {
        let mut buf = vec![0x4D, 0x4F, 0x58, 0x42];
        buf.extend_from_slice(&0x10000002u32.to_le_bytes());
        buf.extend_from_slice(&[0u8; 48]);
        buf.extend_from_slice(&(-1i32).to_le_bytes()); // negative count
        assert!(pollster::block_on(BmdModel::parse(&ds(&buf))).is_err());
    }

    #[test]
    fn missing_moxb_magic_still_parses_when_outer_starts_directly() {
        // Engine source path supports raw A3DLitModel without MOXB prefix.
        // detect_moxb_offset returns 0 → outer version read directly.
        // Use an arbitrary non-collide-only outer version with 0 meshes — this
        // documents BMD's lenient outer-version policy: only mesh-version
        // dispatch validates content.
        let mut buf = vec![];
        buf.extend_from_slice(&0xDEADBEEFu32.to_le_bytes()); // bogus outer
        buf.extend_from_slice(&[0u8; 48]);
        buf.extend_from_slice(&0i32.to_le_bytes()); // 0 meshes
        let m = pollster::block_on(BmdModel::parse(&ds(&buf))).unwrap();
        assert_eq!(m.version, 0xDEADBEEF);
        assert_eq!(m.meshes.len(), 0);
    }
}
