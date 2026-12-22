use crate::model::bindable;
use crate::model::text_reader::Lines;
use eyre::Result;
use macro_rules_attribute::apply;

use super::checked_count;

/// Custom pixel shader of an element (v>=91). The engine binds the element's
/// own `tex_file` to stage 0 and `texture` to stage 1. Models keep their own
/// textures and only get `texture`.
#[apply(bindable)]
pub struct GfxPixelShader {
    /// Shader file name, e.g. `溶解.sdr`. Some files leave it empty and
    /// still set constants.
    pub path: String,
    /// Extra texture, relative to `gfx\textures`; may be empty.
    pub texture: String,
    pub consts: Vec<GfxShaderConst>,
}

/// A shader constant register animated over the element's lifetime.
#[apply(bindable)]
pub struct GfxShaderConst {
    /// Register number.
    pub index: i32,
    pub init_value: [f32; 4],
    /// Number of passes over `targets`, negative for endless. After the last
    /// one the constant keeps the value of the last target.
    pub loop_count: i32,
    pub targets: Vec<GfxShaderConstTarget>,
}

/// One step of a `GfxShaderConst` animation.
#[apply(bindable)]
pub struct GfxShaderConstTarget {
    /// Positive: ms to reach `value` linearly. Negative: hold the previous
    /// value for that many ms, then jump to `value`. Zero: never ends;
    /// the constant is the previous value plus `value` for every second since
    /// the whole animation began, not just this step.
    pub interval: i32,
    pub value: [f32; 4],
}

/// Read the shader block of an element header. `None` if nothing is set there.
pub(super) fn parse_pixel_shader(
    r: &mut Lines<'_>,
    version: u32,
) -> Result<Option<GfxPixelShader>> {
    // Some builds lay the header out differently; `skip_to_body_start` steps
    // over whatever is left.
    let first_key = if version >= 95 {
        "PSFileVersion"
    } else {
        "ShaderFile"
    };
    if version < 91 || r.peek_key() != Some(first_key) {
        return Ok(None);
    }

    if version >= 95 {
        r.read::<i32>("PSFileVersion")?;
    }
    let path = r.read::<String>("ShaderFile")?;
    let texture = r.read::<String>("ShaderTex")?;
    let count = checked_count(r.read::<i32>("PSConstCount")?, "PSConstCount")?;
    let mut consts = Vec::with_capacity(count);
    for _ in 0..count {
        consts.push(parse_shader_const(r, version)?);
    }

    if path.is_empty() && texture.is_empty() && consts.is_empty() {
        return Ok(None);
    }
    Ok(Some(GfxPixelShader {
        path,
        texture,
        consts,
    }))
}

fn parse_shader_const(r: &mut Lines<'_>, version: u32) -> Result<GfxShaderConst> {
    let index = r.read::<i32>("PSConstIndex")?;
    let init_value = r.read::<[f32; 4]>("PSConstValue")?;
    let loop_count = r.read_if::<i32>(version >= 93, "PSLoopCount")?.unwrap_or(1);
    let count = checked_count(r.read::<i32>("PSTargetCount")?, "PSTargetCount")?;
    let mut targets = Vec::with_capacity(count);
    for _ in 0..count {
        let mut interval = r.read::<i32>("PSInterval")?;
        // Holding came with version 93; before it any negative meant endless.
        if version < 93 {
            interval = interval.max(0);
        }
        let value = r.read::<[f32; 4]>("PSConstValue")?;
        targets.push(GfxShaderConstTarget { interval, value });
    }
    Ok(GfxShaderConst {
        index,
        init_value,
        loop_count,
        targets,
    })
}
