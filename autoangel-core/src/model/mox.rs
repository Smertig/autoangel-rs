use super::text_reader::Lines;
use crate::model::bindable;
use crate::model::common::{MOXB_PREFIX, decode_gbk, read_count, read_cstring};
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, eyre};
use macro_rules_attribute::apply;

/// Prefix of the text form.
const MOXT_PREFIX: [u8; 4] = *b"MOXT";
/// Position, normal and texture coordinates.
const VERTEX_FLOATS: usize = 8;
/// Four colors, power and the two-sided flag.
const MATERIAL_SIZE: u64 = 69;

/// Still meshes of a simple `.mox` model, such as a tuft of grass.
///
/// Models with nested parts, bounding boxes, several key frames, levels of detail or
/// detail textures are rejected.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct MoxModel {
    pub meshes: Vec<MoxMesh>,
}

#[apply(bindable)]
#[derive(PartialEq)]
pub struct MoxMesh {
    /// File name in the `Textures` folder next to the model.
    pub texture: String,
    pub positions: Vec<[f32; 3]>,
    pub normals: Vec<[f32; 3]>,
    pub uvs: Vec<[f32; 2]>,
    /// Triangles.
    pub indices: Vec<u16>,
}

impl MoxModel {
    pub async fn parse<R: DataReader>(data: &DataSource<R>) -> Result<Self> {
        let prefix = data.get_at(0, 4)?.to_bytes().await?;
        if prefix == MOXB_PREFIX {
            return BinaryReader { data, offset: 4 }.read_model().await;
        }
        if prefix == MOXT_PREFIX {
            let text = decode_gbk(&data.get(4..)?.to_bytes().await?)?;
            return read_text_model(&mut Lines::new(&text));
        }
        eyre::bail!("mox: unknown prefix {prefix:02X?}")
    }
}

impl MoxMesh {
    fn new(texture: String, vertices: &[[f32; VERTEX_FLOATS]], indices: Vec<u16>) -> Result<Self> {
        if !indices.len().is_multiple_of(3) {
            eyre::bail!("mox: {} indices are not triangles", indices.len());
        }
        if indices.iter().any(|&i| i as usize >= vertices.len()) {
            eyre::bail!("mox: index out of {} vertices", vertices.len());
        }
        Ok(Self {
            texture,
            positions: vertices.iter().map(|v| [v[0], v[1], v[2]]).collect(),
            normals: vertices.iter().map(|v| [v[3], v[4], v[5]]).collect(),
            uvs: vertices.iter().map(|v| [v[6], v[7]]).collect(),
            indices,
        })
    }
}

fn expect(what: &str, actual: usize, expected: usize) -> Result<()> {
    if actual != expected {
        eyre::bail!("mox: unsupported {what}: {actual}");
    }
    Ok(())
}

struct BinaryReader<'a, R: DataReader> {
    data: &'a DataSource<R>,
    offset: u64,
}

impl<R: DataReader> BinaryReader<'_, R> {
    async fn read_model(mut self) -> Result<MoxModel> {
        self.read_version("FRAME").await?;
        expect("key frames", self.read_count().await?, 1)?;
        self.offset += 64; // The matrix, which the game does not apply to grass.
        expect("bounding boxes", self.read_count().await?, 0)?;
        let num_meshes = self.read_count().await?;
        let mut meshes = Vec::new();
        for i in 0..num_meshes {
            let mesh = self.read_mesh().await;
            meshes.push(mesh.wrap_err_with(|| format!("mox: mesh {i}"))?);
        }
        expect("nested parts", self.read_count().await?, 0)?;
        Ok(MoxModel { meshes })
    }

    async fn read_mesh(&mut self) -> Result<MoxMesh> {
        let version = self.read_version("MESH").await?;
        let num_vertices = self.read_count().await?;
        let num_indices = self.read_count().await?;
        expect("key frames", self.read_count().await?, 1)?;
        let flags = self.read_bytes(2).await?;
        expect("level of detail", flags[0] as usize, 0)?;
        expect("wire", flags[1] as usize, 0)?;
        self.offset += match version {
            1 => self.read_count().await? as u64,
            2 => 8,
            _ => eyre::bail!("unsupported version {version}"),
        };

        let indices = self.read_bytes(num_indices as u64 * 2).await?;
        let vertices = self
            .read_bytes(num_vertices as u64 * VERTEX_FLOATS as u64 * 4)
            .await?;
        let texture = self.read_value("TEXTURE").await?;
        self.read_value("MATERIAL").await?;
        self.offset += MATERIAL_SIZE;

        let floats: Vec<f32> = vertices
            .as_chunks()
            .0
            .iter()
            .map(|&bytes| f32::from_le_bytes(bytes))
            .collect();
        let indices = indices.as_chunks().0.iter();
        MoxMesh::new(
            texture,
            floats.as_chunks().0,
            indices.map(|&bytes| u16::from_le_bytes(bytes)).collect(),
        )
    }

    /// Read the name that starts a part and the version that may come before it.
    async fn read_version(&mut self, part: &str) -> Result<u32> {
        let (line, size) = read_cstring(&self.data.get(self.offset..)?).await?;
        let Some(version) = line.strip_prefix("VERSION: ") else {
            self.read_value(part).await?;
            return Ok(1);
        };
        self.offset += size;
        self.read_value(part).await?;
        version
            .parse()
            .map_err(|_| eyre!("Invalid version '{version}'"))
    }

    /// Read a `key: value` string.
    async fn read_value(&mut self, key: &str) -> Result<String> {
        let (line, size) = read_cstring(&self.data.get(self.offset..)?).await?;
        self.offset += size;
        line.strip_prefix(key)
            .and_then(|rest| rest.strip_prefix(": "))
            .map(str::to_owned)
            .ok_or_else(|| eyre!("Expected '{key}', got '{line}'"))
    }

    async fn read_count(&mut self) -> Result<usize> {
        self.offset += 4;
        read_count(self.data, self.offset - 4).await
    }

    async fn read_bytes(&mut self, size: u64) -> Result<Vec<u8>> {
        let bytes = self.data.get_at(self.offset, size)?.to_bytes().await?;
        self.offset += size;
        Ok(bytes)
    }
}

/// Lines of nested blocks in braces. Texts of version 2 are not known to exist.
fn read_text_model(lines: &mut Lines) -> Result<MoxModel> {
    lines.read_value("FRAME")?;
    skip(lines, "{")?;
    expect("key frames", read_text_count(lines, "FRAMECOUNT")?, 1)?;
    for _ in 0..7 {
        lines.next_line()?; // The matrix in braces with a title.
    }
    expect(
        "bounding boxes",
        read_text_count(lines, "BOUNDINGBOXNUM")?,
        0,
    )?;
    skip(lines, "{")?;
    skip(lines, "}")?;
    let num_meshes = read_text_count(lines, "MESHCOUNT")?;
    skip(lines, "{")?;
    let mut meshes = Vec::new();
    for i in 0..num_meshes {
        let mesh = read_text_mesh(lines);
        meshes.push(mesh.wrap_err_with(|| format!("mox: mesh {i}"))?);
    }
    skip(lines, "}")?;
    expect("nested parts", read_text_count(lines, "CHILDCOUNT")?, 0)?;
    Ok(MoxModel { meshes })
}

fn read_text_mesh(lines: &mut Lines) -> Result<MoxMesh> {
    lines.read_value("MESH")?;
    skip(lines, "{")?;
    let num_vertices = read_text_count(lines, "VERTCOUNT")?;
    let num_indices = read_text_count(lines, "INDEXCOUNT")?;
    expect("part of a triangle", num_indices % 3, 0)?;
    expect("key frames", read_text_count(lines, "FRAMECOUNT")?, 1)?;
    expect("level of detail", read_text_count(lines, "HASLOD")?, 0)?;
    expect("triangle list", read_text_count(lines, "TRIANGLELIST")?, 1)?;
    for key in [
        "2SIDED",
        "CANSHOOTTHROUGH",
        "NOMARK",
        "CANPICKTHROUGH",
        "MATERIALTYPE",
    ] {
        lines.read_value(key)?;
    }

    lines.read_value("INDEX")?;
    skip(lines, "{")?;
    let mut indices = Vec::new();
    for _ in 0..num_indices / 3 {
        indices.extend(read_numbers::<u16, 3>(lines.next_line()?)?);
    }
    skip(lines, "}")?;

    lines.read_value("VERTEX")?;
    skip(lines, "{")?;
    skip(lines, "FRAME0")?;
    skip(lines, "{")?;
    let mut vertices = Vec::new();
    for _ in 0..num_vertices {
        vertices.push(read_numbers(lines.next_line()?)?);
    }
    skip(lines, "}")?;
    skip(lines, "}")?;

    let texture = lines.read_value("TEXTURE")?.to_owned();
    lines.read_value("MATERIAL")?;
    while lines.next_line()? != "}" {}
    skip(lines, "}")?;
    MoxMesh::new(texture, &vertices, indices)
}

fn skip(lines: &mut Lines, expected: &str) -> Result<()> {
    let line = lines.next_line()?;
    if line != expected {
        eyre::bail!("mox: expected '{expected}', got '{line}'");
    }
    Ok(())
}

fn read_text_count(lines: &mut Lines, key: &str) -> Result<usize> {
    let count: i32 = lines.read(key)?;
    usize::try_from(count).map_err(|_| eyre!("mox: negative {key}"))
}

/// Read `N` numbers separated by commas, maybe in parentheses.
fn read_numbers<T: std::str::FromStr, const N: usize>(line: &str) -> Result<[T; N]> {
    let inner = line.trim_start_matches('(').trim_end_matches(')');
    let numbers: Option<Vec<T>> = inner.split(',').map(|s| s.trim().parse().ok()).collect();
    numbers
        .and_then(|numbers| numbers.try_into().ok())
        .ok_or_else(|| eyre!("mox: expected {N} numbers, got '{line}'"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use encoding::{EncoderTrap, Encoding, all::GBK};

    const VERTICES: [[f32; 8]; 3] = [
        [-0.5, 0.0, 0.25, 0.0, 0.0, -1.0, 0.0, 1.0],
        [0.5, 0.0, 0.25, 0.0, 0.0, -1.0, 1.0, 1.0],
        [0.0, 1.5, 0.25, 0.0, 0.0, -1.0, 0.5, 0.0],
    ];

    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    fn binary_model(version: u32, nested: u32) -> Vec<u8> {
        let title = match version {
            1 => String::new(),
            _ => format!("VERSION: {version}\0"),
        };
        let mut data = format!("MOXB{title}FRAME: \0").into_bytes();
        data.extend(words(&[1]));
        data.extend([0; 64]);
        data.extend(words(&[0, 1]));
        data.extend(format!("{title}MESH: leaf\0").as_bytes());
        data.extend(words(&[3, 3, 1]));
        data.extend([0, 0]);
        match version {
            1 => {
                data.extend(words(&[5]));
                data.extend([7; 5]);
            }
            _ => data.extend([7; 8]),
        }
        data.extend([0u16, 2, 1].iter().flat_map(|i| i.to_le_bytes()));
        data.extend(VERTICES.as_flattened().iter().flat_map(|v| v.to_le_bytes()));
        data.extend(b"TEXTURE: \xB2\xDD.dds\0MATERIAL: \0");
        data.extend([0; 69]);
        data.extend(words(&[nested]));
        data
    }

    fn text_model() -> Vec<u8> {
        let mut text = "MOXTFRAME: \r\n{\r\nFRAMECOUNT: 1\r\n{\r\n\t(0):\r\n".to_owned();
        text += &"\t\t[1.000000, 0.000000, 0.000000, 0.000000]\r\n".repeat(4);
        text += "}\r\nBOUNDINGBOXNUM: 0\r\n{\r\n}\r\nMESHCOUNT: 1\r\n{\r\nMESH: leaf\r\n{\r\n";
        text +=
            "VERTCOUNT: 3\r\nINDEXCOUNT: 3\r\nFRAMECOUNT: 1\r\nHASLOD: 0\r\nTRIANGLELIST: 1\r\n";
        text += "2SIDED: 0\r\nCANSHOOTTHROUGH: 0\r\nNOMARK: 0\r\nCANPICKTHROUGH: 0\r\n";
        text +=
            "MATERIALTYPE: 0\r\nINDEX: \r\n{\r\n0, 2, 1\r\n}\r\nVERTEX: \r\n{\r\nFRAME0\r\n{\r\n";
        for vertex in VERTICES {
            let numbers = vertex.map(|v| format!("{v:.6}")).join(", ");
            text += &format!("({numbers})\r\n");
        }
        text +=
            "}\r\n}\r\nTEXTURE: 草.dds\r\nMATERIAL: \r\n{\r\nPower:(9.999999)\r\n2Sided:(1)\r\n";
        text += "}\r\n}\r\n}\r\nCHILDCOUNT: 0\r\n{\r\n}\r\n}\r\n";
        GBK.encode(&text, EncoderTrap::Strict).unwrap()
    }

    fn parse(data: Vec<u8>) -> Result<MoxModel> {
        pollster::block_on(MoxModel::parse(&DataSource::from_bytes(data)))
    }

    #[test]
    fn parses_every_form() {
        let mesh = MoxMesh {
            texture: "草.dds".into(),
            positions: vec![[-0.5, 0.0, 0.25], [0.5, 0.0, 0.25], [0.0, 1.5, 0.25]],
            normals: vec![[0.0, 0.0, -1.0]; 3],
            uvs: vec![[0.0, 1.0], [1.0, 1.0], [0.5, 0.0]],
            indices: vec![0, 2, 1],
        };
        let model = MoxModel { meshes: vec![mesh] };
        for data in [binary_model(1, 0), binary_model(2, 0), text_model()] {
            assert_eq!(parse(data).unwrap(), model);
        }
    }

    #[test]
    fn rejects_unsupported_and_broken_files() {
        assert!(parse(binary_model(1, 2)).is_err());
        assert!(parse(binary_model(3, 0)).is_err());
        assert!(parse(b"MOXA".to_vec()).is_err());
        assert!(parse(vec![]).is_err());
        for data in [binary_model(2, 0), text_model()] {
            assert!(parse(data[..data.len() / 2].to_vec()).is_err());
        }

        let mut data = text_model();
        let count = data.windows(13).position(|w| w == b"INDEXCOUNT: 3");
        data[count.unwrap() + 12] = b'4';
        assert!(parse(data).is_err());

        let mut data = binary_model(1, 0);
        let indices = data.windows(6).position(|w| w == [0, 0, 2, 0, 1, 0]);
        data[indices.unwrap()] = 3;
        assert!(parse(data).is_err());
    }
}
