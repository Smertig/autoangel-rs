use crate::model::bindable;
use crate::model::text_reader::{HiddenLine, LineValue, Lines};
use eyre::{Result, eyre};
use macro_rules_attribute::apply;

use super::checked_count;

/// HLSL pixel shader of an element, written by newer clients next to the older
/// `GfxPixelShader`. The engine sources we have don't know this block.
#[apply(bindable)]
pub struct GfxHlslShader {
    /// Shader file with its full path, e.g.
    /// `shaders\2.2\hlsl\gfx2\粒子扰动复杂.hlslp`.
    pub path: String,
    pub textures: Vec<GfxHlslTexture>,
    pub params: Vec<GfxHlslParam>,
}

#[apply(bindable)]
pub struct GfxHlslTexture {
    /// Name of the sampler in the shader, e.g. `sBase`.
    pub sampler: String,
    /// Full path, unlike the other textures of an element, e.g.
    /// `gfx\textures\纹理\1.dds`.
    pub path: String,
}

/// A global variable of the shader, animated over time.
#[apply(bindable)]
pub struct GfxHlslParam {
    /// Name of the variable, e.g. `g_AlphaPower`.
    pub name: String,
    /// `float`, `color` or `vector4`.
    pub value_type: String,
    /// One per component: 1 for `float`, 4 for the other types.
    pub channels: Vec<GfxHlslParamChannel>,
}

#[apply(bindable)]
pub struct GfxHlslParamChannel {
    pub default_value: f32,
    pub keys: Vec<GfxHlslParamKey>,
}

#[apply(bindable)]
pub struct GfxHlslParamKey {
    /// Time in ms.
    pub time: i32,
    pub value: f32,
}

/// The oldest version where we have seen the block.
pub(super) const HLSL_SINCE: u32 = 111;

/// Read the HLSL block of an element header. `None` if no shader is set there.
pub(super) fn parse_hlsl_shader(
    r: &mut Lines<'_>,
    hidden: &mut Vec<HiddenLine>,
) -> Result<Option<GfxHlslShader>> {
    r.skip_if_present(92, "CanDoFadeOut", "1", hidden)?;
    r.skip_if_present(HLSL_SINCE, "SoftEdge", "0", hidden)?;
    // The oldest version with it among the files that we have seen.
    r.skip_if_present(119, "UseInnerLight", "0", hidden)?;
    let start = r.position();
    // Leave unknown versions to `skip_to_body_start`, so the rest of the file
    // still opens.
    if r.peek_key() != Some("gfxEleHLSLInfo version")
        || r.read::<i32>("gfxEleHLSLInfo version")? != 1
        || r.read::<i32>("HLPixelShader version")? != 2
    {
        return Ok(None);
    }

    let path = r.read::<String>("shaderFile")?;
    let count = checked_count(r.read::<i32>("samplerCount")?, "samplerCount")?;
    let mut textures = Vec::with_capacity(count);
    for _ in 0..count {
        let line = r.read_value("Sampler name")?;
        let (sampler, path) = split_field(line, "texFile:")?;
        textures.push(GfxHlslTexture {
            sampler: sampler.to_string(),
            path: path.to_string(),
        });
        // Address and filter modes, the same in every file we have seen.
        r.read_value("Sampler state")?;
    }
    let params = parse_params(r)?;
    // A second track of the same layout, empty in every file we have seen.
    parse_params(r)?;
    r.hide_from(start, HLSL_SINCE, None, hidden);

    if path.is_empty() {
        return Ok(None);
    }
    Ok(Some(GfxHlslShader {
        path,
        textures,
        params,
    }))
}

fn parse_params(r: &mut Lines<'_>) -> Result<Vec<GfxHlslParam>> {
    r.read::<i32>("AnimationTrack version")?;
    let count = checked_count(r.read::<i32>("animatableCount")?, "animatableCount")?;
    let mut params = Vec::with_capacity(count);
    for _ in 0..count {
        let line = r.read_value("name")?;
        let (name, rest) = split_field(line, "valueType:")?;
        let (value_type, _) = split_field(rest, "applyType:")?;
        r.read::<i32>("Animatable version")?;
        let channel_count = checked_count(r.read::<i32>("paramCount")?, "paramCount")?;
        let mut channels = Vec::with_capacity(channel_count);
        for _ in 0..channel_count {
            channels.push(parse_channel(r)?);
        }
        params.push(GfxHlslParam {
            name: name.to_string(),
            value_type: value_type.to_string(),
            channels,
        });
    }
    Ok(params)
}

fn parse_channel(r: &mut Lines<'_>) -> Result<GfxHlslParamChannel> {
    let line = r.read_value("param count")?;
    let (count, default_value) = split_field(line, "default:")?;
    let invalid = || eyre!("Invalid shader parameter: '{line}'");
    let count = checked_count(count.parse().map_err(|_| invalid())?, "param count")?;
    let default_value = f32::parse_line_value(default_value).ok_or_else(invalid)?;
    let mut keys = Vec::with_capacity(count);
    for _ in 0..count {
        keys.push(GfxHlslParamKey {
            time: r.read("time")?,
            value: r.read("value")?,
        });
    }
    Ok(GfxHlslParamChannel {
        default_value,
        keys,
    })
}

/// Split a line that holds several `key: value` fields before `key`.
fn split_field<'a>(line: &'a str, key: &str) -> Result<(&'a str, &'a str)> {
    let (before, after) = line
        .split_once(key)
        .ok_or_else(|| eyre!("Expected '{key}' in '{line}'"))?;
    Ok((before.trim(), after.trim()))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SHADER: &str = "CanDoFadeOut: 1
SoftEdge: 0
UseInnerLight: 0
gfxEleHLSLInfo version: 1
HLPixelShader version: 2
shaderFile: shaders\\2.2\\hlsl\\gfx2\\a.hlsl
samplerCount: 1
Sampler name: sBase texFile: gfx\\textures\\a b.dds
Sampler state: 1, 1, 1, 2, 2, 2
AnimationTrack version: 1
animatableCount: 2
name: g_Power valueType: float applyType: 1
Animatable version: 1
paramCount: 1
param count: 2 default: 0.500000
time: 0
value: 0.000000
time: 2000
value: 3.000000
name: g_Color valueType: color applyType: 1
Animatable version: 1
paramCount: 2
param count: 0 default: 1.000000
param count: 1 default: 0.000000
time: 50
value: 0.250000
AnimationTrack version: 1
animatableCount: 0
Width: 1.0";

    #[test]
    fn parse_shader() {
        let mut r = Lines::new(SHADER);
        let shader = parse_hlsl_shader(&mut r, &mut vec![]).unwrap().unwrap();
        assert_eq!(r.peek_key(), Some("Width"));
        assert_eq!(shader.path, "shaders\\2.2\\hlsl\\gfx2\\a.hlsl");
        assert_eq!(shader.textures[0].sampler, "sBase");
        assert_eq!(shader.textures[0].path, "gfx\\textures\\a b.dds");

        let power = &shader.params[0];
        assert_eq!(
            (power.name.as_str(), power.value_type.as_str()),
            ("g_Power", "float")
        );
        assert_eq!(power.channels[0].default_value, 0.5);
        let key = &power.channels[0].keys[1];
        assert_eq!((key.time, key.value), (2000, 3.0));

        let color = &shader.params[1];
        assert!(color.channels[0].keys.is_empty());
        assert_eq!(color.channels[1].keys[0].time, 50);
    }

    #[test]
    fn unknown_version_or_missing_block_means_no_shader() {
        for text in [
            "Width: 1.0".to_string(),
            SHADER.replace("HLPixelShader version: 2", "HLPixelShader version: 3"),
        ] {
            assert!(
                parse_hlsl_shader(&mut Lines::new(&text), &mut vec![])
                    .unwrap()
                    .is_none()
            );
        }
    }
}
