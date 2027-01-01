use crate::model::bindable;
use crate::model::common::decode_gbk;
use crate::model::text_reader::{HiddenLine, LineValue, Lines};
use eyre::{Result, eyre};
use macro_rules_attribute::apply;

mod hlsl_shader;
mod keypoint;
mod pixel_shader;
mod write;
use hlsl_shader::parse_hlsl_shader;
pub use hlsl_shader::{
    GfxHlslParam, GfxHlslParamChannel, GfxHlslParamKey, GfxHlslShader, GfxHlslTexture,
};
pub use keypoint::{KeyPoint, KeyPointSet, KpController, KpCtrlBody};
use keypoint::{parse_affector_list, parse_key_point, parse_key_point_set};
use pixel_shader::parse_pixel_shader;
pub use pixel_shader::{GfxPixelShader, GfxShaderConst, GfxShaderConstTarget};
pub use write::downgrade;

/// Type identifier for a GFX element.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GfxElementType {
    Decal3D,
    Decal2D,
    DecalBillboard,
    Trail,
    ParticlePoint,
    ParticleBox,
    ParticleMultiplane,
    ParticleEllipsoid,
    ParticleCylinder,
    ParticleCurve,
    Light,
    Ring,
    Lightning,
    LtnBolt,
    LightningEx,
    Model,
    Sound,
    LtnTrail,
    Paraboloid,
    GfxContainer,
    GridDecal3D,
    GridDecal2D,
    PhysEmitter,
    PhysPointEmitter,
    EcModel,
    Ribbon,
    Unknown(u32),
}

impl GfxElementType {
    pub fn from_id(id: u32) -> Self {
        match id {
            100 => Self::Decal3D,
            101 => Self::Decal2D,
            102 => Self::DecalBillboard,
            110 => Self::Trail,
            120 => Self::ParticlePoint,
            121 => Self::ParticleBox,
            122 => Self::ParticleMultiplane,
            123 => Self::ParticleEllipsoid,
            124 => Self::ParticleCylinder,
            125 => Self::ParticleCurve,
            130 => Self::Light,
            140 => Self::Ring,
            150 => Self::Lightning,
            151 => Self::LtnBolt,
            152 => Self::LightningEx,
            160 => Self::Model,
            170 => Self::Sound,
            180 => Self::LtnTrail,
            190 => Self::Paraboloid,
            200 => Self::GfxContainer,
            210 => Self::GridDecal3D,
            211 => Self::GridDecal2D,
            220 => Self::PhysEmitter,
            221 => Self::PhysPointEmitter,
            230 => Self::EcModel,
            240 => Self::Ribbon,
            other => Self::Unknown(other),
        }
    }

    pub fn to_id(&self) -> u32 {
        match self {
            Self::Decal3D => 100,
            Self::Decal2D => 101,
            Self::DecalBillboard => 102,
            Self::Trail => 110,
            Self::ParticlePoint => 120,
            Self::ParticleBox => 121,
            Self::ParticleMultiplane => 122,
            Self::ParticleEllipsoid => 123,
            Self::ParticleCylinder => 124,
            Self::ParticleCurve => 125,
            Self::Light => 130,
            Self::Ring => 140,
            Self::Lightning => 150,
            Self::LtnBolt => 151,
            Self::LightningEx => 152,
            Self::Model => 160,
            Self::Sound => 170,
            Self::LtnTrail => 180,
            Self::Paraboloid => 190,
            Self::GfxContainer => 200,
            Self::GridDecal3D => 210,
            Self::GridDecal2D => 211,
            Self::PhysEmitter => 220,
            Self::PhysPointEmitter => 221,
            Self::EcModel => 230,
            Self::Ribbon => 240,
            Self::Unknown(id) => *id,
        }
    }
}

/// A single visual effect element within a GFX file.
#[apply(bindable)]
pub struct GfxElement {
    /// Numeric element type id, e.g. 100 for Decal3D. Use
    /// `GfxElementType::from_id(type_id)` to recover the typed enum.
    pub type_id: u32,
    pub name: String,
    pub src_blend: i32,
    pub dest_blend: i32,
    pub repeat_count: i32,
    pub repeat_delay: i32,
    pub tex_file: String,
    /// Name of the element in the same file that this one follows; empty when
    /// there is none.
    pub bind_ele: String,
    pub tex_row: i32,
    pub tex_col: i32,
    pub tex_interval: i32,
    /// Non-zero when `tex_row` / `tex_col` are repeat counts of a tiled
    /// texture instead of a flipbook grid.
    pub tile_mode: i32,
    /// Texture scroll speed along (U, V), in texture sizes per second. The
    /// engine only applies it with `tile_mode` on.
    pub tex_speed: (f32, f32),
    pub u_reverse: i32,
    pub v_reverse: i32,
    /// Non-zero to swap U and V, after the reversals.
    pub uv_exchg: i32,
    /// Drawing layer, shared by all effects on screen: 0 is normal, odd values
    /// 1, 3, 5, 7 lie further and further behind it, even values 2, 4, 6, 8
    /// further and further in front.
    pub render_layer: i32,
    pub z_enable: i32,
    /// Non-zero for template elements, which the engine never draws on their
    /// own: see `dummy_ele`.
    pub is_dummy: i32,
    /// Name of the `is_dummy` element in the same file that an emitter
    /// clones onto each of its particles; empty when there is none.
    pub dummy_ele: String,
    /// Non-zero for space-warp elements. The engine doesn't draw them as
    /// color: their texture distorts the frame behind them, and only when
    /// the SpaceWarp graphics option is on.
    pub warp: i32,
    pub priority: i32,
    /// Custom pixel shader and its constants, if the file sets any.
    pub pixel_shader: Option<GfxPixelShader>,
    /// HLSL shader of newer files, if set.
    pub hlsl_shader: Option<GfxHlslShader>,
    /// Typed element-specific body; unparsed types keep their raw lines in
    /// `ElementBody::Unknown`.
    pub body: ElementBody,
    /// Particle affector controllers — always empty for non-particle
    /// element types (the engine only emits `AffectorCount:` inside
    /// `A3DParticleSystemEx::Load`).
    pub affectors: Vec<KpController>,
    /// Animation `KeyPointSet` appended to most elements. A small
    /// minority of real-world elements (~0.6%) omit it — in that case
    /// this field is `None`.
    pub key_point_set: Option<KeyPointSet>,
}

/// Element-type-specific body data. Each variant holds only its
/// structurally-parsed fields — the affector list (for particle types)
/// and the per-element `KeyPointSet` hang off `GfxElement` itself.
#[apply(bindable)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum ElementBody {
    /// Element body not structurally parsed — raw lines preserved.
    Unknown { lines: Vec<String> },
    /// 2D/3D/billboard textured quad (types 100 / 101 / 102).
    Decal {
        width: f32,
        height: f32,
        rot_from_view: bool,
        grnd_norm_only: Option<bool>,
        /// Two separate `NoScale:` lines in the file — (width, height).
        no_scale: Option<(bool, bool)>,
        /// Two separate `OrgPt:` lines in the file — (width, height).
        org_pt: Option<(f32, f32)>,
        z_offset: Option<f32>,
        match_surface: Option<bool>,
        surface_use_parent_dir: Option<bool>,
        max_extent: Option<f32>,
        yaw_effect: Option<bool>,
        /// `ScreenSpace: %d` (v>=115) — engine's `m_b2DScreenDimension`.
        screen_space: Option<bool>,
    },
    /// Ribbon trail between two moving endpoints (type 110).
    Trail {
        org_pos1: [f32; 3],
        org_pos2: [f32; 3],
        enable_mat: bool,
        enable_org_pos1: bool,
        enable_org_pos2: bool,
        seg_life: i32,
        bind: Option<bool>,
        /// 0 = line, 1 = spline, 2 = line_kp.
        spline: Option<i32>,
        sample_freq: Option<i32>,
        perturb_mode: Option<i32>,
        /// Perturb `Spreading` sub-block (v>=122 and `perturb_mode == 1`).
        trail_perturb: Option<TrailPerturbSpreading>,
        face_camera: Option<bool>,
    },
    /// Dynamic light source (type 130). Mirrors D3D D3DLIGHT9 parameters
    /// plus an engine-specific `inner_use` flag.
    Light {
        light_type: i32,
        diffuse: u32,
        specular: u32,
        ambient: u32,
        position: [f32; 3],
        direction: [f32; 3],
        range: f32,
        falloff: f32,
        attenuation0: f32,
        attenuation1: f32,
        attenuation2: f32,
        theta: f32,
        phi: f32,
        inner_use: Option<bool>,
    },
    /// Expanding ring effect (type 140).
    Ring {
        radius: f32,
        height: f32,
        pitch: f32,
        sects: Option<i32>,
        no_rad_scale: Option<bool>,
        no_hei_scale: Option<bool>,
        org_at_center: Option<bool>,
    },
    /// Embedded 3D model (type 160).
    Model {
        model_path: String,
        model_act_name: Option<String>,
        loops: Option<i32>,
        alpha_cmp: Option<bool>,
        write_z: Option<bool>,
        use_3d_cam: Option<bool>,
        facing_dir: Option<bool>,
    },
    /// Reference to another `.gfx` (type 200).
    Container {
        gfx_path: String,
        out_color: Option<bool>,
        loop_flag: Option<bool>,
        play_speed: Option<f32>,
        /// Engine emits a shortened key `DummyUseGScale:` for this field.
        dummy_use_g_scale: Option<bool>,
    },
    /// Model with its actions and effects, an `.ecm` (type 230).
    EcModel {
        ecm_path: String,
        act_name: String,
        /// The model wears the skins of the caster (v<=84).
        use_caster_skin: Option<bool>,
        /// 0 = `ecm_path` as is, 1 = with the skins of the caster, 2 = the game
        /// chooses the model (v>=85).
        loader_type: Option<i32>,
        /// Data for the loader (v>=85).
        user_cmd: Option<String>,
    },
    /// Particle system (types 120 / 121 / 122 / 123 / 124 / 125).
    Particle {
        quota: i32,
        particle_width: f32,
        particle_height: f32,
        three_d_particle: bool,
        facing: i32,
        scale_no_off: Option<bool>,
        /// Two separate `NoScale:` lines — (width, height).
        no_scale: Option<(bool, bool)>,
        /// Two separate `OrgPt:` lines — (width, height).
        org_pt: Option<(f32, f32)>,
        is_use_par_uv: Option<bool>,
        is_start_on_grnd: Option<bool>,
        stop_emit_when_fade: Option<bool>,
        init_random_texture: Option<bool>,
        z_offset: Option<f32>,
        emitter: Emitter,
    },
    /// Freeform w×h vertex grid with per-vertex colors: in 3D (type 210) or
    /// parallel to the screen (type 211).
    #[serde(rename = "grid_decal_3d")]
    GridDecal3D {
        w_number: i32,
        h_number: i32,
        /// Flattened row-major vertex array; length = `w_number * h_number`.
        vertices: Vec<GridVertex>,
        grid_size: f32,
        z_offset: Option<f32>,
        /// Grid-animation keyframes (v>=99). Each key holds the modified
        /// vertex array at a given point in time.
        animation_keys: Vec<GridAnimKey>,
        aff_by_scl: Option<bool>,
        rot_from_view: Option<bool>,
        offset_height: Option<f32>,
        always_on_ground: Option<bool>,
    },
    /// Segmented lightning bolt between two points (type 150).
    Lightning { fields: LightningFields },
    /// Branching lightning bolt with randomized paths (type 151). No
    /// `NoiseCtrl` prefix — just scalar parameters.
    LtnBolt {
        deviation: f32,
        step_min: f32,
        step_max: f32,
        width_start: f32,
        width_end: f32,
        alpha_start: f32,
        alpha_end: f32,
        stroke_amp: f32,
        max_steps: i32,
        max_branches: i32,
        interval: i32,
        per_bolts: i32,
        circles: i32,
    },
    /// Extended lightning with v>=67 tail fade / render-side flags (type 152).
    LightningEx {
        fields: LightningFields,
        is_append: Option<bool>,
        render_side: Option<i32>,
        is_tail_disappear: Option<bool>,
        verts_life: Option<i32>,
        is_tail_fadeout: Option<bool>,
    },
    /// 3D positional sound emitter (type 170).
    Sound {
        /// Sound file candidates. v<88 always has exactly one entry;
        /// v>=88 uses `PathNum:` + N × `Path:` for random selection.
        paths: Vec<String>,
        param_info: SoundParamInfo,
        /// New audio-event block (v>=96) — event path + distance /
        /// custom-attenuation flags.
        audio_event: Option<SoundAudioEvent>,
    },
}

impl ElementBody {
    /// Raw body text for debug display. Typed variants no longer carry
    /// trailing unparsed lines (affector list + `KeyPointSet` now live
    /// on `GfxElement`), so only the `Unknown` fallback emits text.
    pub fn raw_text(&self) -> String {
        match self {
            ElementBody::Unknown { lines } => lines.join("\n"),
            _ => String::new(),
        }
    }
}

/// Trail `Spreading` perturb sub-block (v>=122, `PerturbMode == 1`).
/// Mirrors `A3DTrail::Load`'s `eTrailPerturbMode_Spreading` branch.
#[apply(bindable)]
pub struct TrailPerturbSpreading {
    pub disappear_speed: f32,
    pub spread_speed: f32,
    pub spread_seg_count: i32,
    pub spread_acceleration: f32,
    pub spread_dir_min: [f32; 3],
    pub spread_dir_max: [f32; 3],
    pub disappear_acceleration: f32,
    pub spread_delay: f32,
    pub disappear_delay: f32,
}

/// Particle emitter block — shared emitter fields plus shape-specific
/// fields for the concrete emitter shape.
#[apply(bindable)]
pub struct Emitter {
    pub emission_rate: f32,
    pub angle: f32,
    pub speed: f32,
    pub par_acc: Option<f32>,
    pub acc_dir: [f32; 3],
    pub acc: f32,
    pub ttl: f32,
    pub color_min: u32,
    pub color_max: u32,
    pub scale_min: f32,
    pub scale_max: f32,
    pub rot_min: Option<f32>,
    pub rot_max: Option<f32>,
    pub is_surface: bool,
    pub is_bind: bool,
    pub is_drag: Option<bool>,
    pub drag_pow: Option<f32>,
    pub par_ini_dir: Option<[f32; 3]>,
    pub is_use_hsv_interp: Option<bool>,
    pub shape: EmitterShape,
}

/// Emitter-shape-specific fields. Point has none; Box / Ellipsoid /
/// Cylinder carry an AreaSize vec3 plus (for Ellipsoid/Cylinder)
/// subdivision parameters. MultiPlane is not yet structurally parsed —
/// its shape-specific lines are held as raw text.
#[apply(bindable)]
#[serde(tag = "shape", rename_all = "snake_case")]
pub enum EmitterShape {
    /// Represented as empty struct variant rather than unit — PyO3
    /// complex enums do not yet accept unit variants.
    Point {},
    Box {
        area_size: [f32; 3],
    },
    Ellipsoid {
        area_size: [f32; 3],
        is_avg_gen: Option<bool>,
        alpha_seg: Option<i32>,
        beta_seg: Option<i32>,
    },
    Cylinder {
        area_size: [f32; 3],
        is_avg_gen: Option<bool>,
        alpha_seg: Option<i32>,
        beta_seg: Option<i32>,
    },
    MultiPlane {
        raw_lines: Vec<String>,
    },
    /// Particles are born along the curve held by the first
    /// `KpCtrlBody::CurveMove` controller of `key_point`. Mirrors
    /// `A3DCurveEmitter::Load`.
    Curve {
        /// Max offset of a particle from the curve, perpendicular to it.
        radius: f32,
        /// v>=66: step along the curve by `1 / avg_gen_seg` instead of
        /// picking a random point.
        is_avg_gen: Option<bool>,
        avg_gen_seg: Option<i32>,
        /// v>=66: take the steps in order rather than at random.
        is_avg_gen_seq: Option<bool>,
        key_point: KeyPoint,
    },
}

/// A single grid vertex — position + packed ARGB color.
#[apply(bindable)]
pub struct GridVertex {
    pub pos: [f32; 3],
    pub color: u32,
}

/// Grid-animation keyframe: a modified vertex array at time `time_ms`.
#[apply(bindable)]
pub struct GridAnimKey {
    pub time_ms: i32,
    /// Same length and row-major order as `ElementBody::GridDecal3D::vertices`.
    pub vertices: Vec<GridVertex>,
}

/// Perlin noise parameters. Prefix of every Lightning / LightningEx
/// body.
#[apply(bindable)]
pub struct NoiseCtrl {
    pub buf_len: i32,
    pub amplitude: f32,
    pub wave_len: i32,
    pub persistence: f32,
    pub octave_num: i32,
}

/// Animatable float value track (v>=102 lightning amplitude).
#[apply(bindable)]
pub struct FloatValueTrans {
    pub dest_num: i32,
    pub start_time: i32,
    /// `dest_num + 1` values.
    pub dest_values: Vec<f32>,
    /// `dest_num` values.
    pub trans_times: Vec<i32>,
}

/// Scalar payload shared by `Lightning` and `LightningEx` variants.
#[apply(bindable)]
pub struct LightningFields {
    pub noise_ctrl: NoiseCtrl,
    pub start_pos: [f32; 3],
    pub end_pos: [f32; 3],
    pub segs: i32,
    pub light_num: i32,
    pub wave_len: f32,
    pub interval: i32,
    pub width_start: f32,
    /// At v<=5 the engine duplicates `width_start` here.
    pub width_end: f32,
    pub alpha_start: Option<f32>,
    pub alpha_end: Option<f32>,
    pub width_mid: Option<f32>,
    pub alpha_mid: Option<f32>,
    /// `Some` for v<=101 (single scalar); mutually exclusive with
    /// `amplitude_trans`.
    pub amplitude: Option<f32>,
    /// `Some` for v>=102 (animated amplitude track).
    pub amplitude_trans: Option<FloatValueTrans>,
    pub pos1_enable: bool,
    pub pos2_enable: bool,
    pub use_normal: Option<bool>,
    pub normal: Option<[f32; 3]>,
    pub filter_type: Option<i32>,
    pub wave_moving: Option<bool>,
    pub wave_moving_speed: Option<f32>,
    pub fix_wave_length: Option<bool>,
    pub num_waves: Option<f32>,
}

/// `GfxSoundParamInfo` — sound parameter block shared by both sound
/// implementations. Has its own internal version (`SoundVer`) distinct
/// from the GFX file version.
#[apply(bindable)]
pub struct SoundParamInfo {
    pub sound_ver: i32,
    pub force_2d: bool,
    pub is_loop: bool,
    pub volume_min: u32,
    pub volume_max: u32,
    pub absolute_volume: Option<bool>,
    pub pitch_min: Option<f32>,
    pub pitch_max: Option<f32>,
    pub min_dist: f32,
    pub max_dist: f32,
    pub fix_speed: Option<bool>,
    pub silent_header: Option<i32>,
    pub percent_start: Option<f32>,
    pub group: Option<i32>,
}

/// Audio-event sub-block (present at v>=96). Carries the event path
/// plus its own distance-attenuation overrides.
#[apply(bindable)]
pub struct SoundAudioEvent {
    pub event_path: String,
    pub use_custom: bool,
    pub min_dist: f32,
    pub max_dist: f32,
}

/// A parsed GFX visual effect container.
#[apply(bindable)]
pub struct GfxEffect {
    pub version: u32,
    pub default_scale: f32,
    pub play_speed: f32,
    pub default_alpha: f32,
    pub face_to_viewer: i32,
    pub fade_by_dist: i32,
    pub fade_start: f32,
    pub fade_end: f32,
    /// AABB minimum corner (present for v >= 25).
    pub aabb_min: Option<[f32; 3]>,
    /// AABB maximum corner (present for v >= 25).
    pub aabb_max: Option<[f32; 3]>,
    pub use_aabb: i32,
    pub elements: Vec<GfxElement>,
}

impl GfxEffect {
    pub fn parse(data: &[u8]) -> Result<Self> {
        let text = decode_gbk(data)?;
        Ok(Self::read(Lines::new(&text))?.0)
    }

    fn read(mut r: Lines) -> Result<(Self, GfxRest)> {
        let mut rest = GfxRest::default();

        let version;
        (rest.version_key, version) = r.read_version()?;
        r.skip(version, 89, "IsAngelica3", "0", &mut rest.angelica)?;

        let mut default_scale = 1.0_f32;
        if version >= 16 {
            // v103 fixed the "Dedault" typo to "Default"; accept both.
            default_scale = r.read_alt::<f32>(&["DedaultScale", "DefaultScale"])?;
        }

        let mut play_speed = 1.0_f32;
        if version >= 17 {
            play_speed = r.read::<f32>("PlaySpeed")?;
        }

        let mut default_alpha = 1.0_f32;
        if version >= 18 {
            default_alpha = r.read::<f32>("DefaultAlpha")?;
        }

        r.skip(version, 23, "Raytrace", "0", &mut rest.raytrace)?;

        let mut face_to_viewer = 0_i32;
        if version >= 38 {
            face_to_viewer = r.read::<i32>("FaceToViewer")?;
        }

        let mut fade_by_dist = 0_i32;
        let mut fade_start = 0.0_f32;
        let mut fade_end = 0.0_f32;
        if version >= 27 {
            fade_by_dist = r.read::<i32>("FadeByDist")?;
            fade_start = r.read::<f32>("FadeStart")?;
            fade_end = r.read::<f32>("FadeEnd")?;
        }

        let mut aabb_min: Option<[f32; 3]> = None;
        let mut aabb_max: Option<[f32; 3]> = None;
        if version >= 25 {
            aabb_min = Some(r.read::<[f32; 3]>("Vec")?);
            aabb_max = Some(r.read::<[f32; 3]>("Vec")?);
        }

        let mut use_aabb = 0_i32;
        if version >= 53 {
            use_aabb = r.read::<i32>("UseAABB")?;
        }

        read_scene_flags(&mut r, version, &mut rest.scene)?;

        let element_count = checked_count(r.read::<i32>("GFXELEMENTCOUNT")?, "GFXELEMENTCOUNT")?;
        let mut elements = Vec::with_capacity(element_count);

        for _ in 0..element_count {
            let (element, element_rest) = parse_element(&mut r, version)?;
            elements.push(element);
            if r.collects_hidden() {
                rest.elements.push(element_rest);
            }
        }
        if r.collects_hidden() {
            r.expect_end()?;
        }

        let effect = GfxEffect {
            version,
            default_scale,
            play_speed,
            default_alpha,
            face_to_viewer,
            fade_by_dist,
            fade_start,
            fade_end,
            aabb_min,
            aabb_max,
            use_aabb,
            elements,
        };
        Ok((effect, rest))
    }
}

/// What `GfxEffect` does not show. Empty unless the reader collects hidden lines.
#[derive(Default)]
struct GfxRest {
    /// `MOXTVersion` or `Version`.
    version_key: &'static str,
    angelica: Vec<HiddenLine>,
    raytrace: Vec<HiddenLine>,
    /// From `AccurateAABB` to `PhysExist`.
    scene: Vec<HiddenLine>,
    elements: Vec<ElementRest>,
}

/// What `GfxElement` does not show.
#[derive(Default)]
struct ElementRest {
    /// `MatchGrnd` and `GroundHeight`.
    ground: Vec<HiddenLine>,
    /// From `NoDownSample` to `TexAnimMaxTime`.
    texture: Vec<HiddenLine>,
    /// From `CanDoFadeOut` to the end of the HLSL block.
    shader: Vec<HiddenLine>,
    /// Keys of the animation of a grid as they are in the file.
    grid_animation: Vec<HiddenLine>,
}

/// Skip the last fields before the elements: shaking of the camera and flags
/// of the whole effect.
fn read_scene_flags(r: &mut Lines, version: u32, hidden: &mut Vec<HiddenLine>) -> Result<()> {
    r.skip(version, 84, "AccurateAABB", "0", hidden)?;
    if version >= 24 && r.skip_count(24, "ShakeCam", hidden)? != 0 {
        r.skip_lines(24, 8, hidden)?; // Noise: a controller of type 112
        r.skip(version, 90, "ShakePeriod", "0", hidden)?;
        r.skip(version, 90, "ShakeByDistance", "1", hidden)?;
        r.skip(version, 97, "ShakeCamBlur", "0.000000, 0", hidden)?;
        r.skip(version, 98, "ShakeCamPixOff", "0.000000", hidden)?;
        // Distance where the shaking ends, built in older engines. Only
        // files of this version have it.
        r.skip_if_present(124, "ShakeCamAttenu", "30.000000", hidden)?;
    }
    r.skip(version, 82, "ShakeDamp", "0", hidden)?;
    r.skip(version, 46, "NoChangeDir", "0", hidden)?;
    r.skip(version, 50, "2DRender", "0", hidden)?;
    r.skip(version, 50, "2DBackLayer", "0", hidden)?;
    // Optional peek-and-read — the stock version gate for this field
    // (v>=112) doesn't match all real files; some variants emit it
    // earlier.
    r.skip_if_present(112, "SkipTime", "0", hidden)?;
    r.skip(version, 63, "PhysExist", "0", hidden)?;
    Ok(())
}

/// Dispatch element-body parsing by type. Unparsed types consume all lines
/// up to the next element into `ElementBody::Unknown`; parsed types first
/// skip past variant-specific pre-body header extensions (pixel shader block,
/// CanDoFadeOut, HLSL metadata, etc. whose layout varies across engine
/// builds), then read their typed fields, then collect any remaining tail.
fn parse_body(
    r: &mut Lines<'_>,
    version: u32,
    element_type: &GfxElementType,
    grid_animation: &mut Vec<HiddenLine>,
) -> Result<ElementBody> {
    use GfxElementType::*;
    match element_type {
        Decal3D | Decal2D | DecalBillboard => {
            skip_to_body_start(r, &["Width"])?;
            parse_decal_body(r, version)
        }
        Trail => {
            skip_to_body_start(r, &["OrgPos1"])?;
            parse_trail_body(r, version)
        }
        Light => {
            skip_to_body_start(r, &["LightType"])?;
            parse_light_body(r, version)
        }
        Ring => {
            skip_to_body_start(r, &["Radius"])?;
            parse_ring_body(r, version)
        }
        Model => {
            skip_to_body_start(r, &["ModelPath"])?;
            parse_model_body(r, version)
        }
        GfxContainer => {
            skip_to_body_start(r, &["GfxPath"])?;
            parse_container_body(r, version)
        }
        EcModel => {
            skip_to_body_start(r, &["ECMPath"])?;
            parse_ec_model_body(r, version)
        }
        ParticlePoint | ParticleBox | ParticleMultiplane | ParticleEllipsoid | ParticleCylinder
        | ParticleCurve => {
            skip_to_body_start(r, &["Quota"])?;
            parse_particle_body(r, version, element_type)
        }
        GridDecal3D | GridDecal2D => {
            skip_to_body_start(r, &["wNumber"])?;
            parse_grid_decal_body(r, version, grid_animation)
        }
        Lightning => {
            skip_to_body_start(r, &["BufLen"])?;
            parse_lightning_body(r, version)
        }
        LightningEx => {
            skip_to_body_start(r, &["BufLen"])?;
            parse_lightning_ex_body(r, version)
        }
        LtnBolt => {
            skip_to_body_start(r, &["Deviation"])?;
            parse_ltn_bolt_body(r, version)
        }
        Sound => {
            skip_to_body_start(r, &["PathNum", "Path"])?;
            parse_sound_body(r, version)
        }
        LtnTrail | Paraboloid | Ribbon if r.collects_hidden() => Ok(ElementBody::Unknown {
            lines: collect_body(r)?,
        }),
        _ if r.collects_hidden() => eyre::bail!("Unknown element type {}", element_type.to_id()),
        _ => Ok(ElementBody::Unknown {
            lines: collect_tail(r)?,
        }),
    }
}

/// Advance past pre-body header extensions until the first known body-start
/// key. Stops at EOF or the next element boundary (`GFXELEMENTID`) too, in
/// which case the subsequent body parser will error out on the missing
/// first field — that's the desired signal for malformed bodies.
fn skip_to_body_start(r: &mut Lines<'_>, starts: &[&str]) -> Result<()> {
    loop {
        match r.peek_key() {
            None | Some("GFXELEMENTID") => return Ok(()),
            Some(k) if starts.contains(&k) => return Ok(()),
            Some(k) if r.collects_hidden() => eyre::bail!("Unknown field '{k}' of an element"),
            _ => {
                r.next_line()?;
            }
        }
    }
}

/// Collect remaining lines up to the next element boundary (or EOF).
fn collect_tail(r: &mut Lines<'_>) -> Result<Vec<String>> {
    let mut out = Vec::new();
    while !r.done() && r.peek_key() != Some("GFXELEMENTID") {
        out.push(r.next_line()?.to_string());
    }
    Ok(out)
}

/// Collect the lines of a body that is not parsed, up to its `KeyPointSet`.
fn collect_body(r: &mut Lines<'_>) -> Result<Vec<String>> {
    let mut out = Vec::new();
    while !r.done() && !matches!(r.peek_key(), Some("StartTime" | "GFXELEMENTID")) {
        out.push(r.next_line()?.to_string());
    }
    Ok(out)
}

/// Parse a decimal u32 value. The engine emits D3D color DWORDs via
/// `sscanf("%d", ...)` — when the high bit is set the text is signed, so we
/// parse as `i32` first and reinterpret the bits.
pub(super) fn read_u32_dec(r: &mut Lines<'_>, key: &str) -> Result<u32> {
    let v = r.read_value(key)?;
    v.parse::<i32>()
        .map(|n| n as u32)
        .map_err(|_| eyre!("Invalid u32 for '{}': '{}'", key, v))
}

fn parse_decal_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    let width = r.read::<f32>("Width")?;
    let height = r.read::<f32>("Height")?;
    let rot_from_view = r.read::<bool>("RotFromView")?;
    let grnd_norm_only = r.read_if::<bool>(version >= 26, "GrndNormOnly")?;
    let no_scale = if version >= 36 {
        Some((r.read::<bool>("NoScale")?, r.read::<bool>("NoScale")?))
    } else {
        None
    };
    let org_pt = if version >= 36 {
        Some((r.read::<f32>("OrgPt")?, r.read::<f32>("OrgPt")?))
    } else {
        None
    };
    let z_offset = r.read_if::<f32>(version >= 42, "ZOffset")?;
    let match_surface = r.read_if::<bool>(version >= 54, "MatchSurface")?;
    let surface_use_parent_dir = r.read_if::<bool>(version >= 86, "SurfaceUseParentDir")?;
    let max_extent = r.read_if::<f32>(version >= 55, "MaxExtent")?;
    let yaw_effect = r.read_if::<bool>(version >= 61, "YawEffect")?;
    let screen_space = r.read_if::<bool>(version >= 115, "ScreenSpace")?;
    Ok(ElementBody::Decal {
        width,
        height,
        rot_from_view,
        grnd_norm_only,
        no_scale,
        org_pt,
        z_offset,
        match_surface,
        surface_use_parent_dir,
        max_extent,
        yaw_effect,
        screen_space,
    })
}

fn parse_light_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    // Attenuation1 and Attenuation2 are emitted under the key
    // `Attenuation0:` — engine format-string typo, read three lines under
    // the same name.
    let light_type = r.read::<i32>("LightType")?;
    let diffuse = read_u32_dec(r, "Diffuse")?;
    let specular = read_u32_dec(r, "Specular")?;
    let ambient = read_u32_dec(r, "Ambient")?;
    let position = r.read::<[f32; 3]>("Position")?;
    let direction = r.read::<[f32; 3]>("Direction")?;
    let range = r.read::<f32>("Range")?;
    let falloff = r.read::<f32>("FallOff")?;
    let attenuation0 = r.read::<f32>("Attenuation0")?;
    let attenuation1 = r.read::<f32>("Attenuation0")?;
    let attenuation2 = r.read::<f32>("Attenuation0")?;
    let theta = r.read::<f32>("Theta")?;
    let phi = r.read::<f32>("Phi")?;
    let inner_use = r.read_if::<bool>(version >= 119, "InnerUse")?;
    Ok(ElementBody::Light {
        light_type,
        diffuse,
        specular,
        ambient,
        position,
        direction,
        range,
        falloff,
        attenuation0,
        attenuation1,
        attenuation2,
        theta,
        phi,
        inner_use,
    })
}

fn parse_ring_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    let radius = r.read::<f32>("Radius")?;
    let height = r.read::<f32>("Height")?;
    let pitch = r.read::<f32>("Pitch")?;
    let sects = r.read_if::<i32>(version >= 14, "Sects")?;
    let no_rad_scale = r.read_if::<bool>(version >= 14, "NoRadScale")?;
    let no_hei_scale = r.read_if::<bool>(version >= 14, "NoHeiScale")?;
    let org_at_center = r.read_if::<bool>(version >= 15, "OrgAtCenter")?;
    Ok(ElementBody::Ring {
        radius,
        height,
        pitch,
        sects,
        no_rad_scale,
        no_hei_scale,
        org_at_center,
    })
}

fn parse_model_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    let model_path = r.read::<String>("ModelPath")?;
    let model_act_name = r.read_if::<String>(version >= 19, "ModelActName")?;
    let loops = r.read_if::<i32>(version >= 31, "Loops")?;
    let alpha_cmp = r.read_if::<bool>(version >= 29, "AlphaCmp")?;
    let write_z = r.read_if::<bool>(version >= 49, "WriteZ")?;
    let use_3d_cam = r.read_if::<bool>(version >= 77, "Use3DCam")?;
    let facing_dir = r.read_if::<bool>(version >= 99, "FacingDir")?;
    Ok(ElementBody::Model {
        model_path,
        model_act_name,
        loops,
        alpha_cmp,
        write_z,
        use_3d_cam,
        facing_dir,
    })
}

fn parse_particle_body(
    r: &mut Lines<'_>,
    version: u32,
    element_type: &GfxElementType,
) -> Result<ElementBody> {
    let quota = r.read::<i32>("Quota")?;
    let particle_width = r.read::<f32>("ParticleWidth")?;
    let particle_height = r.read::<f32>("ParticleHeight")?;
    let three_d_particle = r.read::<bool>("3DParticle")?;
    let facing = r.read::<i32>("Facing")?;
    let scale_no_off = r.read_if::<bool>(version >= 30, "ScaleNoOff")?;
    let no_scale = if version >= 37 {
        Some((r.read::<bool>("NoScale")?, r.read::<bool>("NoScale")?))
    } else {
        None
    };
    let org_pt = if version >= 37 {
        Some((r.read::<f32>("OrgPt")?, r.read::<f32>("OrgPt")?))
    } else {
        None
    };
    let is_use_par_uv = r.read_if::<bool>(version >= 72, "IsUseParUV")?;
    let is_start_on_grnd = r.read_if::<bool>(version >= 79, "IsStartOnGrnd")?;
    let stop_emit_when_fade = r.read_if::<bool>(version >= 92, "StopEmitWhenFade")?;
    let init_random_texture = r.read_if::<bool>(version >= 99, "InitRandomTexture")?;
    let z_offset = r.read_if::<f32>(version >= 108, "ZOffset")?;

    let emitter = parse_emitter(r, version, element_type)?;
    Ok(ElementBody::Particle {
        quota,
        particle_width,
        particle_height,
        three_d_particle,
        facing,
        scale_no_off,
        no_scale,
        org_pt,
        is_use_par_uv,
        is_start_on_grnd,
        stop_emit_when_fade,
        init_random_texture,
        z_offset,
        emitter,
    })
}

fn parse_emitter(
    r: &mut Lines<'_>,
    version: u32,
    element_type: &GfxElementType,
) -> Result<Emitter> {
    let emission_rate = r.read::<f32>("EmissionRate")?;
    let angle = r.read::<f32>("Angle")?;
    let speed = r.read::<f32>("Speed")?;
    let par_acc = r.read_if::<f32>(version >= 20, "ParAcc")?;
    let acc_dir = r.read::<[f32; 3]>("AccDir")?;
    let acc = r.read::<f32>("Acc")?;
    let ttl = r.read::<f32>("TTL")?;
    let color_min = read_u32_dec(r, "ColorMin")?;
    let color_max = read_u32_dec(r, "ColorMax")?;
    let (scale_min, scale_max) = if version <= 1 {
        let s = r.read::<f32>("Scale")?;
        (s, s)
    } else {
        (r.read::<f32>("ScaleMin")?, r.read::<f32>("ScaleMax")?)
    };
    let rot_min = r.read_if::<f32>(version >= 10, "RotMin")?;
    let rot_max = r.read_if::<f32>(version >= 10, "RotMax")?;
    let is_surface = r.read::<bool>("IsSurface")?;
    let is_bind = r.read::<bool>("IsBind")?;
    let is_drag = r.read_if::<bool>(version >= 43, "IsDrag")?;
    let drag_pow = r.read_if::<f32>(version >= 48, "DragPow")?;
    let par_ini_dir = r.read_if::<[f32; 3]>(version >= 62, "ParIniDir")?;
    let is_use_hsv_interp = r.read_if::<bool>(version >= 70, "IsUseHSVInterp")?;

    let shape = parse_emitter_shape(r, version, element_type)?;

    Ok(Emitter {
        emission_rate,
        angle,
        speed,
        par_acc,
        acc_dir,
        acc,
        ttl,
        color_min,
        color_max,
        scale_min,
        scale_max,
        rot_min,
        rot_max,
        is_surface,
        is_bind,
        is_drag,
        drag_pow,
        par_ini_dir,
        is_use_hsv_interp,
        shape,
    })
}

fn parse_emitter_shape(
    r: &mut Lines<'_>,
    version: u32,
    element_type: &GfxElementType,
) -> Result<EmitterShape> {
    use GfxElementType::*;
    match element_type {
        ParticlePoint => Ok(EmitterShape::Point {}),
        ParticleBox => {
            let area_size = r.read::<[f32; 3]>("AreaSize")?;
            Ok(EmitterShape::Box { area_size })
        }
        ParticleEllipsoid => {
            let area_size = r.read::<[f32; 3]>("AreaSize")?;
            let (is_avg_gen, alpha_seg, beta_seg) = if version >= 71 {
                (
                    Some(r.read::<bool>("IsAvgGen")?),
                    Some(r.read::<i32>("AlphaSeg")?),
                    Some(r.read::<i32>("BetaSeg")?),
                )
            } else {
                (None, None, None)
            };
            Ok(EmitterShape::Ellipsoid {
                area_size,
                is_avg_gen,
                alpha_seg,
                beta_seg,
            })
        }
        ParticleCylinder => {
            let area_size = r.read::<[f32; 3]>("AreaSize")?;
            let (is_avg_gen, alpha_seg, beta_seg) = if version >= 99 {
                (
                    Some(r.read::<bool>("IsAvgGen")?),
                    Some(r.read::<i32>("AlphaSeg")?),
                    Some(r.read::<i32>("BetaSeg")?),
                )
            } else {
                (None, None, None)
            };
            Ok(EmitterShape::Cylinder {
                area_size,
                is_avg_gen,
                alpha_seg,
                beta_seg,
            })
        }
        ParticleMultiplane if r.collects_hidden() => {
            eyre::bail!("Unknown fields of a multiplane emitter")
        }
        ParticleMultiplane => Ok(EmitterShape::MultiPlane {
            raw_lines: collect_emitter_tail(r)?,
        }),
        ParticleCurve => Ok(EmitterShape::Curve {
            radius: r.read::<f32>("Radius")?,
            is_avg_gen: r.read_if::<bool>(version >= 66, "IsAvgGen")?,
            avg_gen_seg: r.read_if::<i32>(version >= 66, "AvgGenSeg")?,
            is_avg_gen_seq: r.read_if::<bool>(version >= 66, "IsAvgGenSeq")?,
            key_point: parse_key_point(r, version)?,
        }),
        _ => Ok(EmitterShape::MultiPlane { raw_lines: vec![] }),
    }
}

/// Collect subclass-specific emitter lines up to the `AffectorCount`
/// boundary (or the next element). Used for emitter shapes we don't yet
/// structurally parse.
fn collect_emitter_tail(r: &mut Lines<'_>) -> Result<Vec<String>> {
    let mut out = Vec::new();
    while !r.done() && r.peek_key() != Some("GFXELEMENTID") && r.peek_key() != Some("AffectorCount")
    {
        out.push(r.next_line()?.to_string());
    }
    Ok(out)
}

fn parse_grid_decal_body(
    r: &mut Lines<'_>,
    version: u32,
    animation: &mut Vec<HiddenLine>,
) -> Result<ElementBody> {
    let w_number = r.read::<i32>("wNumber")?;
    let h_number = r.read::<i32>("hNumber")?;
    let vert_count = checked_grid_size(w_number, h_number)?;
    let mut vertices = Vec::with_capacity(vert_count);
    for i in 0..vert_count {
        let pos_line = r.next_line()?;
        let mut parts = pos_line.split_whitespace();
        let mut next_float = || -> Result<f32> {
            let s = parts
                .next()
                .ok_or_else(|| eyre!("grid vertex #{i}: missing float in '{pos_line}'"))?;
            f32::parse_line_value(s).ok_or_else(|| eyre!("grid vertex #{i}: invalid float '{s}'"))
        };
        let pos = [next_float()?, next_float()?, next_float()?];
        let color = r.read_hex_u32("dwColor")?;
        vertices.push(GridVertex { pos, color });
    }
    let grid_size = r.read::<f32>("fGridSize")?;
    let z_offset = r.read_if::<f32>(version >= 60, "fZOffset")?;
    let animation_keys = if version >= 99 {
        let start = r.position();
        let keys = read_grid_animation_keys(r, vert_count)?;
        r.hide_from(start, 99, Some("0"), animation);
        keys
    } else {
        Vec::new()
    };
    let aff_by_scl = r.read_if::<bool>(version >= 100, "AffByScl")?;
    let rot_from_view = r.read_if::<bool>(version >= 100, "RotFromView")?;
    let offset_height = r.read_if::<f32>(version >= 101, "fOffsetHeight")?;
    let always_on_ground = r.read_if::<bool>(version >= 114, "bAlwaysOnGround")?;
    Ok(ElementBody::GridDecal3D {
        w_number,
        h_number,
        vertices,
        grid_size,
        z_offset,
        animation_keys,
        aff_by_scl,
        rot_from_view,
        offset_height,
        always_on_ground,
    })
}

/// Validate a grid's `w × h` dimensions: reject negatives, overflow, or
/// absurd totals that would allow a hostile/corrupt file to trigger a
/// giant `Vec::with_capacity`. The limit is deliberately generous so
/// any realistic editor output still parses.
fn checked_grid_size(w: i32, h: i32) -> Result<usize> {
    const MAX: usize = 1_000_000;
    if w < 0 || h < 0 {
        eyre::bail!("grid dimensions invalid: w={w}, h={h}");
    }
    let n = (w as usize).checked_mul(h as usize).filter(|&n| n <= MAX);
    n.ok_or_else(|| eyre!("grid dimensions invalid: w={w}, h={h} (product exceeds {MAX})"))
}

/// Reject a negative or unreasonably huge count read from a file — the
/// same guard as `checked_grid_size` but for the common "read N, allocate
/// Vec of that size, loop N times" pattern. `MAX` is deliberately
/// generous so any realistic engine output still parses.
pub(super) fn checked_count(n: i32, what: &str) -> Result<usize> {
    const MAX: i32 = 1_000_000;
    if !(0..=MAX).contains(&n) {
        eyre::bail!("{what} out of range: {n}");
    }
    Ok(n as usize)
}

/// Read the v>=99 GridAnimation sub-block: `keyNumber` plus up to 5
/// keys (engine hard-cap), each with a `GridAnimationLines` count
/// followed by that many base64 payload lines. The concatenated base64
/// decodes to `int32 time` + `vert_count` × 16-byte (vec3 pos, u32 argb)
/// entries.
fn read_grid_animation_keys(r: &mut Lines<'_>, vert_count: usize) -> Result<Vec<GridAnimKey>> {
    use base64::{Engine as _, engine::general_purpose::STANDARD};
    let num_keys = r.read::<i32>("keyNumber")?.clamp(0, 5);
    let mut keys = Vec::with_capacity(num_keys as usize);
    for k in 0..num_keys {
        let line_count = checked_count(r.read::<i32>("GridAnimationLines")?, "GridAnimationLines")?;
        let mut b64 = String::with_capacity(line_count * 80);
        for _ in 0..line_count {
            b64.push_str(r.next_line()?);
        }
        let bytes = STANDARD
            .decode(&b64)
            .map_err(|e| eyre!("grid anim key #{k}: base64 decode: {e}"))?;
        let expected = 4 + vert_count * 16;
        if bytes.len() < expected {
            eyre::bail!(
                "grid anim key #{k}: payload {} bytes, expected {}",
                bytes.len(),
                expected
            );
        }
        let read_f32 = |b: &[u8]| f32::from_le_bytes(b.try_into().unwrap());
        let time_ms = i32::from_le_bytes(bytes[0..4].try_into().unwrap());
        let vertices = bytes[4..4 + vert_count * 16]
            .chunks_exact(16)
            .map(|c| GridVertex {
                pos: [read_f32(&c[0..4]), read_f32(&c[4..8]), read_f32(&c[8..12])],
                color: u32::from_le_bytes(c[12..16].try_into().unwrap()),
            })
            .collect();
        keys.push(GridAnimKey { time_ms, vertices });
    }
    Ok(keys)
}

pub(super) fn parse_noise_ctrl(r: &mut Lines<'_>) -> Result<NoiseCtrl> {
    Ok(NoiseCtrl {
        buf_len: r.read("BufLen")?,
        amplitude: r.read("Amplitude")?,
        wave_len: r.read("WaveLen")?,
        persistence: r.read("Persistence")?,
        octave_num: r.read("OctaveNum")?,
    })
}

fn parse_float_value_trans(r: &mut Lines<'_>) -> Result<FloatValueTrans> {
    let dest_num = checked_count(r.read::<i32>("DestNum")?, "FloatValueTrans DestNum")?;
    Ok(FloatValueTrans {
        dest_num: dest_num as i32,
        start_time: r.read("StartTime")?,
        dest_values: (0..=dest_num)
            .map(|_| r.read("DestVal"))
            .collect::<Result<_>>()?,
        trans_times: (0..dest_num)
            .map(|_| r.read("TransTime"))
            .collect::<Result<_>>()?,
    })
}

fn parse_lightning_fields(r: &mut Lines<'_>, version: u32) -> Result<LightningFields> {
    // width_end needs width_start; everything else inlines into the struct.
    let noise_ctrl = parse_noise_ctrl(r)?;
    let start_pos = r.read("StartPos")?;
    let end_pos = r.read("EndPos")?;
    let segs = r.read("Segs")?;
    let light_num = r.read("LightNum")?;
    let wave_len = r.read("WaveLen")?;
    let interval = r.read("Interval")?;
    let width_start = r.read::<f32>("Width")?;
    let width_end = if version >= 6 {
        r.read::<f32>("Width")?
    } else {
        width_start
    };
    Ok(LightningFields {
        noise_ctrl,
        start_pos,
        end_pos,
        segs,
        light_num,
        wave_len,
        interval,
        width_start,
        width_end,
        alpha_start: r.read_if(version >= 7, "Alpha")?,
        alpha_end: r.read_if(version >= 7, "Alpha")?,
        width_mid: r.read_if(version >= 35, "Width")?,
        alpha_mid: r.read_if(version >= 35, "Alpha")?,
        amplitude: r.read_if(version < 102, "Amplitude")?,
        amplitude_trans: (version >= 102)
            .then(|| parse_float_value_trans(r))
            .transpose()?,
        pos1_enable: r.read("Pos1Enable")?,
        pos2_enable: r.read("Pos2Enable")?,
        use_normal: r.read_if(version >= 39, "UseNormal")?,
        normal: r.read_if(version >= 39, "Normal")?,
        filter_type: r.read_if(version >= 73, "Filter")?,
        wave_moving: r.read_if(version >= 102, "WaveMoving")?,
        wave_moving_speed: r.read_if(version >= 102, "WaveMovingSpeed")?,
        fix_wave_length: r.read_if(version >= 102, "FixWaveLength")?,
        num_waves: r.read_if(version >= 102, "NumWaves")?,
    })
}

fn parse_lightning_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    Ok(ElementBody::Lightning {
        fields: parse_lightning_fields(r, version)?,
    })
}

fn parse_lightning_ex_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    Ok(ElementBody::LightningEx {
        fields: parse_lightning_fields(r, version)?,
        is_append: r.read_if(version >= 67, "isappend")?,
        render_side: r.read_if(version >= 67, "renderside")?,
        is_tail_disappear: r.read_if(version >= 68, "istaildisappear")?,
        verts_life: r.read_if(version >= 68, "vertslife")?,
        is_tail_fadeout: r.read_if(version >= 69, "tailfadeout")?,
    })
}

fn parse_ltn_bolt_body(r: &mut Lines<'_>, _version: u32) -> Result<ElementBody> {
    Ok(ElementBody::LtnBolt {
        deviation: r.read("Deviation")?,
        step_min: r.read("StepMin")?,
        step_max: r.read("StepMax")?,
        width_start: r.read("WidthStart")?,
        width_end: r.read("WidthEnd")?,
        alpha_start: r.read("AlphaStart")?,
        alpha_end: r.read("AlphaEnd")?,
        stroke_amp: r.read("StrokeAmp")?,
        max_steps: r.read("MaxSteps")?,
        max_branches: r.read("MaxBranches")?,
        interval: r.read("Interval")?,
        per_bolts: r.read("PerBolts")?,
        circles: r.read("Circles")?,
    })
}

fn parse_sound_param_info(r: &mut Lines<'_>) -> Result<SoundParamInfo> {
    let sound_ver = r.read::<i32>("SoundVer")?;
    // Engine quirk: at sound_ver == 0, no separate Force2D line is
    // consumed — the SoundVer line is reused (sscanf silently fails
    // against the Force2D format, leaving 0). Replicate by skipping.
    let force_2d = if sound_ver != 0 {
        r.read::<bool>("Force2D")?
    } else {
        false
    };
    let is_loop = r.read::<bool>("IsLoop")?;
    let (volume_min, volume_max) = if sound_ver <= 1 {
        let v = r.read::<i32>("Volume")? as u32;
        (v, v)
    } else {
        (
            r.read::<i32>("VolMin")? as u32,
            r.read::<i32>("VolMax")? as u32,
        )
    };
    Ok(SoundParamInfo {
        sound_ver,
        force_2d,
        is_loop,
        volume_min,
        volume_max,
        absolute_volume: r.read_if(sound_ver >= 4, "AbsoluteVolume")?,
        pitch_min: r.read_if(sound_ver >= 2, "PitchMin")?,
        pitch_max: r.read_if(sound_ver >= 2, "PitchMax")?,
        min_dist: r.read("MinDist")?,
        max_dist: r.read("MaxDist")?,
        fix_speed: r.read_if(sound_ver >= 3, "FixSpeed")?,
        silent_header: r.read_if(sound_ver >= 5, "SilentHeader")?,
        percent_start: r.read_if(sound_ver >= 6, "PercentStart")?,
        group: r.read_if(sound_ver >= 7, "Group")?,
    })
}

fn parse_sound_audio_event(r: &mut Lines<'_>) -> Result<SoundAudioEvent> {
    Ok(SoundAudioEvent {
        event_path: r.read("Path")?,
        use_custom: r.read("UseCustom")?,
        min_dist: r.read("MinDist")?,
        max_dist: r.read("MaxDist")?,
    })
}

fn parse_sound_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    let paths = if version >= 88 {
        let n = checked_count(r.read::<i32>("PathNum")?, "Sound PathNum")?;
        (0..n)
            .map(|_| r.read::<String>("Path"))
            .collect::<Result<_>>()?
    } else {
        vec![r.read::<String>("Path")?]
    };
    Ok(ElementBody::Sound {
        paths,
        param_info: parse_sound_param_info(r)?,
        audio_event: (version >= 96)
            .then(|| parse_sound_audio_event(r))
            .transpose()?,
    })
}

fn parse_container_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    let gfx_path = r.read::<String>("GfxPath")?;
    let out_color = r.read_if::<bool>(version >= 47, "OutColor")?;
    let loop_flag = r.read_if::<bool>(version >= 56, "LoopFlag")?;
    let play_speed = r.read_if::<f32>(version >= 78, "PlaySpeed")?;
    let dummy_use_g_scale = r.read_if::<bool>(version >= 94, "DummyUseGScale")?;
    Ok(ElementBody::Container {
        gfx_path,
        out_color,
        loop_flag,
        play_speed,
        dummy_use_g_scale,
    })
}

fn parse_ec_model_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    Ok(ElementBody::EcModel {
        ecm_path: r.read("ECMPath")?,
        act_name: r.read("ECMActName")?,
        use_caster_skin: r.read_if(version <= 84, "UseCasterSki")?,
        loader_type: r.read_if(version >= 85, "LDType")?,
        user_cmd: r.read_if(version >= 85, "UsrCmd")?,
    })
}

fn parse_trail_body(r: &mut Lines<'_>, version: u32) -> Result<ElementBody> {
    let org_pos1 = r.read::<[f32; 3]>("OrgPos1")?;
    let org_pos2 = r.read::<[f32; 3]>("OrgPos2")?;
    let enable_mat = r.read::<bool>("EnableMat")?;
    let enable_org_pos1 = r.read::<bool>("EnableOrgPos1")?;
    let enable_org_pos2 = r.read::<bool>("EnableOrgPos2")?;
    let seg_life = r.read::<i32>("SegLife")?;
    let bind = r.read_if::<bool>(version >= 18, "Bind")?;
    let spline = r.read_if::<i32>(version >= 87, "Spline")?;
    let sample_freq = r.read_if::<i32>(version >= 111, "SampleFreq")?;
    let perturb_mode = r.read_if::<i32>(version >= 122, "PerturbMode")?;
    // v>=122 + PerturbMode == 1 (eTrailPerturbMode_Spreading) emits a
    // nine-line Spreading block before the v>=123 FaceCamera field.
    let trail_perturb = if version >= 122 && perturb_mode == Some(1) {
        Some(TrailPerturbSpreading {
            disappear_speed: r.read::<f32>("DisappearSpeed")?,
            spread_speed: r.read::<f32>("SpreadSpeed")?,
            spread_seg_count: r.read::<i32>("SpreadSegCount")?,
            spread_acceleration: r.read::<f32>("SpreadAcceleration")?,
            spread_dir_min: r.read::<[f32; 3]>("SpreadDirRangeMin")?,
            spread_dir_max: r.read::<[f32; 3]>("SpreadDirRangeMax")?,
            disappear_acceleration: r.read::<f32>("DisappearAcceleration")?,
            spread_delay: r.read::<f32>("SpreadDelay")?,
            disappear_delay: r.read::<f32>("DisappearDelay")?,
        })
    } else {
        None
    };
    let face_camera = r.read_if::<bool>(version >= 123, "FaceCamera")?;
    Ok(ElementBody::Trail {
        org_pos1,
        org_pos2,
        enable_mat,
        enable_org_pos1,
        enable_org_pos2,
        seg_life,
        bind,
        spline,
        sample_freq,
        perturb_mode,
        trail_perturb,
        face_camera,
    })
}

fn parse_element(r: &mut Lines<'_>, version: u32) -> Result<(GfxElement, ElementRest)> {
    let mut rest = ElementRest::default();
    let type_id = r.read::<i32>("GFXELEMENTID")? as u32;
    let element_type = GfxElementType::from_id(type_id);

    let name = r.read::<String>("Name")?;
    let src_blend = r.read::<i32>("SrcBlend")?;
    let dest_blend = r.read::<i32>("DestBlend")?;
    let repeat_count = r.read::<i32>("RepeatCount")?;
    let repeat_delay = r.read::<i32>("RepeatDelay")?;
    let tex_file = r.read::<String>("TexFile")?;

    let mut bind_ele = String::new();
    if version >= 4 {
        bind_ele = r.read::<String>("BindEle")?;
    }

    let mut z_enable = 1_i32;
    if version >= 8 {
        z_enable = r.read::<i32>("ZEnable")?;
    }
    // The engine ignores the flag in files saved before version 76.
    if version < 76 {
        z_enable = 1;
    }

    r.skip(version, 22, "MatchGrnd", "0", &mut rest.ground)?;
    r.skip(version, 57, "GroundHeight", "0", &mut rest.ground)?;

    let mut tex_row = 1_i32;
    let mut tex_col = 1_i32;
    let mut tex_interval = 0_i32;
    if version >= 9 {
        tex_row = r.read::<i32>("TexRow")?;
        tex_col = r.read::<i32>("TexCol")?;
        tex_interval = r.read::<i32>("TexInterval")?;
    }

    let mut priority = 0_i32;
    if version >= 28 {
        priority = r.read::<i32>("Priority")?;
    }

    let mut is_dummy = 0_i32;
    let mut dummy_ele = String::new();
    if version >= 32 {
        is_dummy = r.read::<i32>("IsDummy")?;
        dummy_ele = r.read::<String>("DummyEle")?;
    }

    let mut warp = 0_i32;
    if version >= 33 {
        warp = r.read::<i32>("Warp")?;
    }
    // `A3DTrail::Load` drops the flag for trails saved before version 80.
    if matches!(element_type, GfxElementType::Trail) && version < 80 {
        warp = 0;
    }

    let mut tile_mode = 0_i32;
    let mut tex_speed = (0.0_f32, 0.0_f32);
    if version >= 34 {
        tile_mode = r.read::<i32>("TileMode")?;
        // Two separate `TexSpeed:` lines in the file — U, then V.
        tex_speed = (r.read::<f32>("TexSpeed")?, r.read::<f32>("TexSpeed")?);
    }

    let mut u_reverse = 0_i32;
    let mut v_reverse = 0_i32;
    let mut uv_exchg = 0_i32;
    if version >= 41 {
        u_reverse = r.read::<i32>("UReverse")?;
        v_reverse = r.read::<i32>("VReverse")?;
        uv_exchg = r.read::<i32>("UVExchg")?;
    }

    let mut render_layer = 0_i32;
    if version >= 45 {
        render_layer = r.read::<i32>("RenderLayer")?;
    }

    r.skip(version, 58, "NoDownSample", "0", &mut rest.texture)?;
    r.skip(version, 74, "ResetLoopEnd", "0", &mut rest.texture)?;
    r.skip(version, 75, "TexAnimMaxTime", "0", &mut rest.texture)?;

    let pixel_shader = parse_pixel_shader(r, version)?;
    let hlsl_shader = parse_hlsl_shader(r, &mut rest.shader)?;

    let body = parse_body(r, version, &element_type, &mut rest.grid_animation)?;

    // Particle types emit an `AffectorCount:` block (from
    // `A3DParticleSystemEx::Load`) before the `KeyPointSet`. Other
    // element types jump straight to the `KeyPointSet`.
    let is_particle = matches!(
        element_type,
        GfxElementType::ParticlePoint
            | GfxElementType::ParticleBox
            | GfxElementType::ParticleMultiplane
            | GfxElementType::ParticleEllipsoid
            | GfxElementType::ParticleCylinder
            | GfxElementType::ParticleCurve
    );
    let affectors = if is_particle {
        parse_affector_list(r, version)?
    } else {
        Vec::new()
    };

    // The engine always calls `m_KeyPointSet.Load`, but a small minority
    // of real-world archive files omit the block. Only consume it when
    // we can see a `StartTime:` line.
    let key_point_set = if !r.done() && r.peek_key() == Some("StartTime") {
        Some(parse_key_point_set(r, version)?)
    } else {
        None
    };

    let element = GfxElement {
        type_id,
        name,
        src_blend,
        dest_blend,
        repeat_count,
        repeat_delay,
        tex_file,
        bind_ele,
        tex_row,
        tex_col,
        tex_interval,
        tile_mode,
        tex_speed,
        u_reverse,
        v_reverse,
        uv_exchg,
        render_layer,
        z_enable,
        is_dummy,
        dummy_ele,
        warp,
        priority,
        pixel_shader,
        hlsl_shader,
        body,
        affectors,
        key_point_set,
    };
    Ok((element, rest))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Smallest `KeyPointSet` that still parses — one keypoint, no
    /// inner controllers. Append to a per-element fixture's `extra_body`
    /// so `parse_element`'s new `key_point_set` reader has something
    /// well-formed to consume.
    fn minimal_kpset() -> &'static str {
        concat!(
            "StartTime: 0\r\n",
            "KEYPOINTCOUNT: 1\r\n",
            "InterpolateMode: 0\r\n",
            "TimeSpan: -1\r\n",
            "Position: 0.000000, 0.000000, 0.000000\r\n",
            "Color: -1\r\n",
            "Scale: 1.000000\r\n",
            "Direction: 0.000000, 0.000000, 0.000000, 1.000000\r\n",
            "Rad_2D: 0.000000\r\n",
            "CtrlMethodCount: 0\r\n",
        )
    }

    fn make_gfx_v58_header(element_count: usize) -> String {
        // v58 activates: DedaultScale(16), PlaySpeed(17), DefaultAlpha(18),
        // Raytrace(23), FaceToViewer(38), FadeByDist/FadeStart/FadeEnd(27),
        // Vec x2(25), UseAABB(53), ShakeCam(24), NoChangeDir(46),
        // 2DRender/2DBackLayer(50)
        // NOT active: IsAngelica3(89), AccurateAABB(84), ShakeDamp(82),
        //             PhysExist(63 — version 58 < 63)
        let mut s = String::new();
        s.push_str("Version: 58\r\n");
        s.push_str("DedaultScale: 1.000000\r\n");
        s.push_str("PlaySpeed: 1.000000\r\n");
        s.push_str("DefaultAlpha: 1.000000\r\n");
        s.push_str("Raytrace: 0\r\n");
        s.push_str("FaceToViewer: 0\r\n");
        s.push_str("FadeByDist: 0\r\n");
        s.push_str("FadeStart: 0.000000\r\n");
        s.push_str("FadeEnd: 100.000000\r\n");
        s.push_str("Vec: 0.000000, 0.000000, 0.000000\r\n");
        s.push_str("Vec: 1.000000, 1.000000, 1.000000\r\n");
        s.push_str("UseAABB: 0\r\n");
        s.push_str("ShakeCam: 0\r\n");
        s.push_str("NoChangeDir: 0\r\n");
        s.push_str("2DRender: 0\r\n");
        s.push_str("2DBackLayer: 0\r\n");
        s.push_str(&format!("GFXELEMENTCOUNT: {}\r\n", element_count));
        s
    }

    fn make_element_v58(type_id: u32, name: &str, extra_body: &str) -> String {
        // v58 activates: BindEle(4), ZEnable(8), MatchGrnd(22), GroundHeight(57),
        // TexRow/Col/Interval(9), Priority(28), IsDummy/DummyEle(32),
        // Warp(33), TileMode/TexSpeed x2(34), UReverse/VReverse/UVExchg(41),
        // RenderLayer(45), NoDownSample(58)
        // NOT active: ResetLoopEnd(74), TexAnimMaxTime(75), pixel shader(95),
        //             CanDoFadeOut(92)
        let mut s = String::new();
        s.push_str(&format!("GFXELEMENTID: {}\r\n", type_id));
        s.push_str(&format!("Name: {}\r\n", name));
        s.push_str("SrcBlend: 5\r\n");
        s.push_str("DestBlend: 6\r\n");
        s.push_str("RepeatCount: 1\r\n");
        s.push_str("RepeatDelay: 0\r\n");
        s.push_str("TexFile: particle.dds\r\n");
        s.push_str("BindEle: \r\n");
        s.push_str("ZEnable: 1\r\n");
        s.push_str("MatchGrnd: 0\r\n");
        s.push_str("GroundHeight: 0\r\n");
        s.push_str("TexRow: 1\r\n");
        s.push_str("TexCol: 1\r\n");
        s.push_str("TexInterval: 100\r\n");
        s.push_str("Priority: 0\r\n");
        s.push_str("IsDummy: 0\r\n");
        s.push_str("DummyEle: \r\n");
        s.push_str("Warp: 0\r\n");
        s.push_str("TileMode: 0\r\n");
        s.push_str("TexSpeed: 0.000000\r\n");
        s.push_str("TexSpeed: 0.000000\r\n");
        s.push_str("UReverse: 0\r\n");
        s.push_str("VReverse: 0\r\n");
        s.push_str("UVExchg: 0\r\n");
        s.push_str("RenderLayer: 0\r\n");
        s.push_str("NoDownSample: 0\r\n");
        s.push_str(extra_body);
        s
    }

    #[test]
    fn parse_empty_gfx() {
        let input = make_gfx_v58_header(0);
        let effect = GfxEffect::parse(input.as_bytes()).unwrap();

        assert_eq!(effect.version, 58);
        assert!((effect.default_scale - 1.0).abs() < 1e-6);
        assert!((effect.play_speed - 1.0).abs() < 1e-6);
        assert!((effect.default_alpha - 1.0).abs() < 1e-6);
        assert_eq!(effect.face_to_viewer, 0);
        assert_eq!(effect.fade_by_dist, 0);
        assert!(effect.aabb_min.is_some());
        assert!(effect.aabb_max.is_some());
        assert_eq!(effect.use_aabb, 0);
        assert!(effect.elements.is_empty());
    }

    #[test]
    fn parse_gfx_with_one_element() {
        // Type 180 (LtnTrail) has no typed parser — fake body text survives
        // as `ElementBody::Unknown` raw lines.
        let mut input = make_gfx_v58_header(1);
        input.push_str(&make_element_v58(
            180,
            "fire_particle",
            "EmitSpeed: 3.0\r\n",
        ));

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();

        assert_eq!(effect.version, 58);
        assert_eq!(effect.elements.len(), 1);

        let elem = &effect.elements[0];
        assert_eq!(elem.type_id, 180);
        assert_eq!(elem.name, "fire_particle");
        assert_eq!(elem.src_blend, 5);
        assert_eq!(elem.dest_blend, 6);
        assert_eq!(elem.repeat_count, 1);
        assert_eq!(elem.tex_file, "particle.dds");
        assert_eq!(elem.tex_row, 1);
        assert_eq!(elem.tex_col, 1);
        assert_eq!(elem.tex_interval, 100);
        assert_eq!(elem.bind_ele, "");
        assert_eq!(elem.render_layer, 0);
        assert_eq!(elem.z_enable, 1);
        assert_eq!(elem.is_dummy, 0);
        assert_eq!(elem.warp, 0);
        assert_eq!(elem.priority, 0);
        let ElementBody::Unknown { lines } = &elem.body else {
            panic!("expected unknown body for type 180");
        };
        assert_eq!(lines, &vec!["EmitSpeed: 3.0".to_string()]);
    }

    #[test]
    fn parse_element_binding_and_layer() {
        let mut input = make_gfx_v58_header(1);
        input.push_str(
            &make_element_v58(180, "glow", "")
                .replace("BindEle: ", "BindEle: core")
                .replace("RenderLayer: 0", "RenderLayer: 3"),
        );

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();

        assert_eq!(effect.elements[0].bind_ele, "core");
        assert_eq!(effect.elements[0].render_layer, 3);
    }

    #[test]
    fn hlsl_shader_is_read_before_the_body() {
        let shader = concat!(
            "CanDoFadeOut: 1\r\nSoftEdge: 0\r\nUseInnerLight: 0\r\n",
            "gfxEleHLSLInfo version: 1\r\nHLPixelShader version: 2\r\n",
            "shaderFile: a.hlsl\r\nsamplerCount: 0\r\n",
            "AnimationTrack version: 1\r\nanimatableCount: 0\r\n",
            "AnimationTrack version: 1\r\nanimatableCount: 0\r\n",
            "Width: 0.5\r\n",
        );
        let mut input = make_gfx_v58_header(2);
        input.push_str(&make_element_v58(180, "with", shader));
        input.push_str(&make_element_v58(180, "without", "Width: 0.5\r\n"));

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        let path = |i: usize| effect.elements[i].hlsl_shader.as_ref().map(|s| &s.path[..]);
        assert_eq!((path(0), path(1)), (Some("a.hlsl"), None));
        for element in &effect.elements {
            let ElementBody::Unknown { lines } = &element.body else {
                panic!("expected an unknown body");
            };
            assert_eq!(lines, &["Width: 0.5"]);
        }
    }

    #[test]
    fn parse_z_enable_ignored_before_v76() {
        let mut input = make_gfx_v58_header(1);
        input.push_str(&make_element_v58(180, "glow", "").replace("ZEnable: 1", "ZEnable: 0"));

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();

        assert_eq!(effect.elements[0].z_enable, 1);
    }

    #[test]
    fn parse_gfx_multiple_elements() {
        // Use types with Unknown dispatch (190 Paraboloid, 180 LtnTrail) so
        // fake body text flows through as raw lines.
        let mut input = make_gfx_v58_header(2);
        input.push_str(&make_element_v58(
            190,
            "paraboloid_a",
            "EmitSpeed: 1.0\r\nLifeTime: 2.0\r\n",
        ));
        input.push_str(&make_element_v58(180, "ltn_trail_b", "Width: 0.5\r\n"));

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();

        assert_eq!(effect.elements.len(), 2);

        let e0 = &effect.elements[0];
        assert_eq!(e0.type_id, 190);
        assert_eq!(e0.name, "paraboloid_a");
        let ElementBody::Unknown { lines } = &e0.body else {
            panic!("expected unknown body for type 190");
        };
        assert_eq!(
            lines,
            &vec!["EmitSpeed: 1.0".to_string(), "LifeTime: 2.0".to_string()]
        );

        let e1 = &effect.elements[1];
        assert_eq!(e1.type_id, 180);
        assert_eq!(e1.name, "ltn_trail_b");
        let ElementBody::Unknown { lines } = &e1.body else {
            panic!("expected unknown body for type 180");
        };
        assert_eq!(lines, &vec!["Width: 0.5".to_string()]);
    }

    #[test]
    fn parse_accepts_default_scale_spelling() {
        // Late engine versions fixed the "Dedault" typo — both spellings coexist
        // across archive files.
        let input = make_gfx_v58_header(0).replace("DedaultScale:", "DefaultScale:");
        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        assert!((effect.default_scale - 1.0).abs() < 1e-6);
    }

    #[test]
    fn parse_reads_skip_time_when_present() {
        // Some engine variants emit `SkipTime:` between 2DBackLayer and
        // PhysExist earlier than the stock v≥112 gate.
        let header = make_gfx_v58_header(0)
            .replace("2DBackLayer: 0\r\n", "2DBackLayer: 0\r\nSkipTime: 0\r\n");
        let effect = GfxEffect::parse(header.as_bytes()).unwrap();
        assert_eq!(effect.version, 58);
        assert!(effect.elements.is_empty());
    }

    #[test]
    fn parse_decal_body_v58() {
        // v58 Decal3D. Engine gates: v>=26 GrndNormOnly, v>=36 NoScale×2
        // + OrgPt×2, v>=42 ZOffset, v>=54 MatchSurface, v>=55 MaxExtent,
        // v>=61 YawEffect (not at v58), v>=86 SurfaceUseParentDir (not
        // at v58).
        let mut input = make_gfx_v58_header(1);
        let mut extra = String::new();
        extra.push_str(concat!(
            "Width: 2.500000\r\n",
            "Height: 1.750000\r\n",
            "RotFromView: 1\r\n",
            "GrndNormOnly: 0\r\n",
            "NoScale: 0\r\n",
            "NoScale: 1\r\n",
            "OrgPt: 0.500000\r\n",
            "OrgPt: 0.750000\r\n",
            "ZOffset: 0.010000\r\n",
            "MatchSurface: 1\r\n",
            "MaxExtent: 50.000000\r\n",
        ));
        // Decal is non-particle: no `AffectorCount:` block. KeyPointSet
        // follows the body directly.
        extra.push_str(minimal_kpset());
        input.push_str(&make_element_v58(100, "ground_decal", &extra));

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        assert_eq!(effect.elements.len(), 1);
        let elem = &effect.elements[0];
        assert!(elem.affectors.is_empty());
        assert!(elem.key_point_set.is_some());
        let ElementBody::Decal {
            width,
            height,
            rot_from_view,
            grnd_norm_only,
            no_scale,
            org_pt,
            z_offset,
            match_surface,
            surface_use_parent_dir,
            max_extent,
            yaw_effect,
            screen_space,
        } = &elem.body
        else {
            panic!("expected decal body");
        };
        assert!((width - 2.5).abs() < 1e-6);
        assert!((height - 1.75).abs() < 1e-6);
        assert!(*rot_from_view);
        assert_eq!(*grnd_norm_only, Some(false));
        assert_eq!(*no_scale, Some((false, true)));
        assert_eq!(*org_pt, Some((0.5, 0.75)));
        assert_eq!(*z_offset, Some(0.01));
        assert_eq!(*match_surface, Some(true));
        assert_eq!(*max_extent, Some(50.0));
        assert_eq!(*surface_use_parent_dir, None);
        assert_eq!(*yaw_effect, None);
        assert_eq!(*screen_space, None);
    }

    #[test]
    fn grid_decals_of_both_types_share_a_body() {
        let grid = concat!(
            "wNumber: 2\r\nhNumber: 2\r\n",
            "-1.0 -1.0 0.0\r\ndwColor: ffffffff\r\n",
            "1.0 -1.0 0.0\r\ndwColor: 80ff0000\r\n",
            "-1.0 1.0 0.0\r\ndwColor: ffffffff\r\n",
            "1.0 1.0 0.0\r\ndwColor: ffffffff\r\n",
            "fGridSize: 2.0\r\n",
        );
        for type_id in [210, 211] {
            let mut input = make_gfx_v58_header(2);
            input.push_str(&make_element_v58(type_id, "grid", grid));
            input.push_str(&make_element_v58(180, "next", ""));

            let effect = GfxEffect::parse(input.as_bytes()).unwrap();

            assert_eq!(effect.elements.len(), 2);
            assert_eq!(effect.elements[0].type_id, type_id);
            let ElementBody::GridDecal3D {
                w_number, vertices, ..
            } = &effect.elements[0].body
            else {
                panic!("expected a grid body for type {type_id}");
            };
            assert_eq!(*w_number, 2);
            assert_eq!(vertices.len(), 4);
            assert_eq!(vertices[1].pos, [1.0, -1.0, 0.0]);
            assert_eq!(vertices[1].color, 0x80ff0000);
        }
    }

    #[test]
    fn texture_transform_and_dummy_name_are_kept() {
        let mut input = make_gfx_v58_header(1);
        input.push_str(
            &make_element_v58(180, "emitter", "EmitSpeed: 3.0\r\n")
                .replace("DummyEle: ", "DummyEle: halo 1")
                .replace("TileMode: 0", "TileMode: 1")
                .replacen("TexSpeed: 0.000000", "TexSpeed: 0.500000", 1)
                .replacen("TexSpeed: 0.000000", "TexSpeed: -0.250000", 1)
                .replace("VReverse: 0", "VReverse: 1")
                .replace("UVExchg: 0", "UVExchg: 1"),
        );

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        let elem = &effect.elements[0];
        assert_eq!(elem.dummy_ele, "halo 1");
        assert_eq!(elem.tex_speed, (0.5, -0.25));
        assert_eq!((elem.u_reverse, elem.v_reverse, elem.uv_exchg), (0, 1, 1));
    }

    #[test]
    fn warp_flag_is_kept_except_for_old_trails() {
        let trail_body = concat!(
            "OrgPos1: 0.000000, 0.000000, 0.000000\r\n",
            "OrgPos2: 0.000000, 0.800000, 0.000000\r\n",
            "EnableMat: 1\r\n",
            "EnableOrgPos1: 1\r\n",
            "EnableOrgPos2: 1\r\n",
            "SegLife: 300\r\n",
            "Bind: 1\r\n",
        );
        let mut input = make_gfx_v58_header(2);
        input.push_str(
            &make_element_v58(180, "warp_element", "EmitSpeed: 3.0\r\n")
                .replace("Warp: 0", "Warp: 1"),
        );
        input.push_str(
            &make_element_v58(
                110,
                "warp_trail",
                &(trail_body.to_string() + minimal_kpset()),
            )
            .replace("Warp: 0", "Warp: 1"),
        );

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        assert_eq!(effect.elements[0].warp, 1);
        // `A3DTrail::Load` resets the flag for files older than v80.
        assert_eq!(effect.elements[1].warp, 0);
    }

    #[test]
    fn parse_trail_body_v58() {
        // v58 Trail. No gates for fixed fields; v>=18 Bind (yes at v58),
        // v>=87 Spline (no at v58).
        let mut input = make_gfx_v58_header(1);
        let mut extra = String::new();
        extra.push_str(concat!(
            "OrgPos1: 0.000000, 0.000000, 0.000000\r\n",
            "OrgPos2: 0.000000, 0.800000, 0.000000\r\n",
            "EnableMat: 1\r\n",
            "EnableOrgPos1: 1\r\n",
            "EnableOrgPos2: 1\r\n",
            "SegLife: 300\r\n",
            "Bind: 1\r\n",
        ));
        extra.push_str(minimal_kpset());
        input.push_str(&make_element_v58(110, "sword_trail", &extra));

        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        let elem = &effect.elements[0];
        assert!(elem.affectors.is_empty());
        assert!(elem.key_point_set.is_some());
        let ElementBody::Trail {
            org_pos1,
            org_pos2,
            enable_mat,
            enable_org_pos1,
            enable_org_pos2,
            seg_life,
            bind,
            spline,
            ..
        } = &elem.body
        else {
            panic!("expected trail body");
        };
        assert_eq!(*org_pos1, [0.0, 0.0, 0.0]);
        assert_eq!(*org_pos2, [0.0, 0.8, 0.0]);
        assert!(*enable_mat);
        assert!(*enable_org_pos1);
        assert!(*enable_org_pos2);
        assert_eq!(*seg_life, 300);
        assert_eq!(*bind, Some(true));
        assert_eq!(*spline, None);
    }

    #[test]
    fn parse_ec_model_body_by_version() {
        for (version, lines, expected) in [
            (84, "UseCasterSki: 1\r\n", (Some(true), None, None)),
            (
                85,
                "LDType: 2\r\nUsrCmd: cmd\r\n",
                (None, Some(2), Some("cmd")),
            ),
        ] {
            let text =
                format!("ECMPath: fox\\fox.ecm\r\nECMActName: run\r\n{lines}StartTime: 0\r\n");
            let mut r = Lines::new(&text);
            let body = parse_body(&mut r, version, &GfxElementType::EcModel, &mut vec![]).unwrap();
            let ElementBody::EcModel {
                ecm_path,
                act_name,
                use_caster_skin,
                loader_type,
                user_cmd,
            } = body
            else {
                panic!("expected an EcModel body");
            };
            assert_eq!((&ecm_path[..], &act_name[..]), ("fox\\fox.ecm", "run"));
            assert_eq!(
                (use_caster_skin, loader_type, user_cmd.as_deref()),
                expected
            );
            assert_eq!(r.peek_key(), Some("StartTime"));
        }
    }

    #[test]
    fn parse_container_body_v58() {
        // v58 GfxContainer: GfxPath (always), OutColor (v>=47), LoopFlag
        // (v>=56), PlaySpeed (v>=78, not at v58), DummyUseGfxScale (v>=94).
        let mut input = make_gfx_v58_header(1);
        let mut extra = String::new();
        extra.push_str(concat!(
            "GfxPath: sub\\sparkle.gfx\r\n",
            "OutColor: 1\r\n",
            "LoopFlag: 0\r\n",
        ));
        extra.push_str(minimal_kpset());
        input.push_str(&make_element_v58(200, "nested_fx", &extra));
        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        let elem = &effect.elements[0];
        assert!(elem.affectors.is_empty());
        assert!(elem.key_point_set.is_some());
        let ElementBody::Container {
            gfx_path,
            out_color,
            loop_flag,
            play_speed,
            dummy_use_g_scale,
        } = &elem.body
        else {
            panic!("expected container body");
        };
        assert_eq!(gfx_path, "sub\\sparkle.gfx");
        assert_eq!(*out_color, Some(true));
        assert_eq!(*loop_flag, Some(false));
        assert_eq!(*play_speed, None);
        assert_eq!(*dummy_use_g_scale, None);
    }

    #[test]
    fn parse_ring_body_v58() {
        // v58 Ring: Radius/Height/Pitch (always), v>=14 Sects/NoRadScale/
        // NoHeiScale, v>=15 OrgAtCenter.
        let mut input = make_gfx_v58_header(1);
        let mut extra = String::new();
        extra.push_str(concat!(
            "Radius: 2.500000\r\n",
            "Height: 0.250000\r\n",
            "Pitch: 0.000000\r\n",
            "Sects: 32\r\n",
            "NoRadScale: 0\r\n",
            "NoHeiScale: 0\r\n",
            "OrgAtCenter: 1\r\n",
        ));
        extra.push_str(minimal_kpset());
        input.push_str(&make_element_v58(140, "shockwave", &extra));
        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        let elem = &effect.elements[0];
        assert!(elem.affectors.is_empty());
        assert!(elem.key_point_set.is_some());
        let ElementBody::Ring {
            radius,
            height,
            sects,
            org_at_center,
            ..
        } = &elem.body
        else {
            panic!("expected ring body");
        };
        assert!((radius - 2.5).abs() < 1e-6);
        assert!((height - 0.25).abs() < 1e-6);
        assert_eq!(*sects, Some(32));
        assert_eq!(*org_at_center, Some(true));
    }

    #[test]
    fn parse_particle_body_v58_box_emitter() {
        // v58 ParticleBox. Header has ScaleNoOff (v>=30) and NoScale×2 +
        // OrgPt×2 (v>=37). Emitter has ParAcc (v>=20), ScaleMin/Max (v>=2),
        // RotMin/Max (v>=10), IsDrag (v>=43), DragPow (v>=48). Box shape
        // adds AreaSize.
        let mut input = make_gfx_v58_header(1);
        let mut extra = String::new();
        extra.push_str(concat!(
            // Particle header
            "Quota: 100\r\n",
            "ParticleWidth: 0.200000\r\n",
            "ParticleHeight: 0.300000\r\n",
            "3DParticle: 0\r\n",
            "Facing: 0\r\n",
            "ScaleNoOff: 0\r\n",
            "NoScale: 0\r\n",
            "NoScale: 0\r\n",
            "OrgPt: 0.500000\r\n",
            "OrgPt: 0.500000\r\n",
            // Emitter — shared
            "EmissionRate: 25.000000\r\n",
            "Angle: 45.000000\r\n",
            "Speed: 2.000000\r\n",
            "ParAcc: 0.000000\r\n",
            "AccDir: 0.000000, -1.000000, 0.000000\r\n",
            "Acc: 9.800000\r\n",
            "TTL: 1.500000\r\n",
            "ColorMin: -1\r\n",
            "ColorMax: -1\r\n",
            "ScaleMin: 0.100000\r\n",
            "ScaleMax: 0.400000\r\n",
            "RotMin: 0.000000\r\n",
            "RotMax: 6.283185\r\n",
            "IsSurface: 0\r\n",
            "IsBind: 0\r\n",
            "IsDrag: 0\r\n",
            "DragPow: 1.000000\r\n",
            // Box shape
            "AreaSize: 1.000000, 0.500000, 2.000000\r\n",
            // Particle affector list (consumed by `parse_element`)
            "AffectorCount: 0\r\n",
        ));
        extra.push_str(minimal_kpset());
        input.push_str(&make_element_v58(121, "spark_box", &extra));
        let effect = GfxEffect::parse(input.as_bytes()).unwrap();
        let elem = &effect.elements[0];
        assert!(elem.affectors.is_empty());
        assert!(elem.key_point_set.is_some());
        let ElementBody::Particle {
            quota,
            particle_width,
            scale_no_off,
            no_scale,
            emitter,
            ..
        } = &elem.body
        else {
            panic!("expected particle body");
        };
        assert_eq!(*quota, 100);
        assert!((particle_width - 0.2).abs() < 1e-6);
        assert_eq!(*scale_no_off, Some(false));
        assert_eq!(*no_scale, Some((false, false)));
        assert!((emitter.emission_rate - 25.0).abs() < 1e-6);
        assert!((emitter.ttl - 1.5).abs() < 1e-6);
        assert_eq!(emitter.color_min, 0xFFFFFFFF);
        assert_eq!(emitter.color_max, 0xFFFFFFFF);
        assert!((emitter.scale_min - 0.1).abs() < 1e-6);
        let EmitterShape::Box { area_size } = emitter.shape else {
            panic!("expected Box emitter shape");
        };
        assert_eq!(area_size, [1.0, 0.5, 2.0]);
    }

    fn make_lines(body: &str) -> Lines<'_> {
        Lines::new(body)
    }

    const CURVE_KEY_POINT: &str = concat!(
        "InterpolateMode: 0\r\n",
        "TimeSpan: 0\r\n",
        "Position: 0.000000, 0.000000, 0.000000\r\n",
        "Color: -1\r\n",
        "Scale: 1.000000\r\n",
        "Direction: 0.000000, 0.000000, 0.000000, 1.000000\r\n",
        "Rad_2D: 0.000000\r\n",
        "CtrlMethodCount: 1\r\n",
        "CtrlType: 110\r\n",
        "StartTime: 0.000000\r\n",
        "EndTime: -1.000000\r\n",
        "CalcDir: 0\r\n",
        "Count: 3\r\n",
        "Pos: 0.000000, 1.000000, 0.000000\r\n",
        "Pos: 0.000000, 2.000000, 0.500000\r\n",
        "Pos: 0.000000, 3.000000, 0.000000\r\n",
        "AffectorCount: 0\r\n",
    );

    /// Parse a curve emitter tail and check that the parser stops exactly
    /// at the affector list.
    fn parse_curve_shape(input: &str, version: u32) -> EmitterShape {
        let mut r = make_lines(input);
        let shape =
            super::parse_emitter_shape(&mut r, version, &GfxElementType::ParticleCurve).unwrap();
        assert_eq!(r.peek_key(), Some("AffectorCount"));
        shape
    }

    #[test]
    fn parse_curve_emitter_v66() {
        let input = format!(
            "Radius: 0.200000\r\nIsAvgGen: 1\r\nAvgGenSeg: 12\r\nIsAvgGenSeq: 0\r\n{CURVE_KEY_POINT}"
        );
        let EmitterShape::Curve {
            radius,
            is_avg_gen,
            avg_gen_seg,
            is_avg_gen_seq,
            key_point,
        } = parse_curve_shape(&input, 66)
        else {
            panic!("expected Curve emitter shape");
        };
        assert_eq!(radius, 0.2);
        assert_eq!(is_avg_gen, Some(true));
        assert_eq!(avg_gen_seg, Some(12));
        assert_eq!(is_avg_gen_seq, Some(false));
        let KpCtrlBody::CurveMove { vertices, .. } = &key_point.controllers[0].body else {
            panic!("expected CurveMove controller");
        };
        assert_eq!(
            vertices,
            &[[0.0, 1.0, 0.0], [0.0, 2.0, 0.5], [0.0, 3.0, 0.0]]
        );
    }

    #[test]
    fn parse_curve_emitter_v65_has_no_avg_fields() {
        let input = format!("Radius: 0.500000\r\n{CURVE_KEY_POINT}");
        let EmitterShape::Curve {
            radius,
            is_avg_gen,
            avg_gen_seg,
            is_avg_gen_seq,
            ..
        } = parse_curve_shape(&input, 65)
        else {
            panic!("expected Curve emitter shape");
        };
        assert_eq!(radius, 0.5);
        assert_eq!(
            (is_avg_gen, avg_gen_seg, is_avg_gen_seq),
            (None, None, None)
        );
    }

    #[test]
    fn parse_decal_body_v115_reads_screen_space() {
        // v>=115 activates `ScreenSpace: %d` after `YawEffect`.
        let input = concat!(
            "Width: 1.000000\r\n",
            "Height: 1.000000\r\n",
            "RotFromView: 0\r\n",
            "GrndNormOnly: 0\r\n",
            "NoScale: 0\r\n",
            "NoScale: 0\r\n",
            "OrgPt: 0.500000\r\n",
            "OrgPt: 0.500000\r\n",
            "ZOffset: 0.000000\r\n",
            "MatchSurface: 0\r\n",
            "SurfaceUseParentDir: 0\r\n",
            "MaxExtent: 0.000000\r\n",
            "YawEffect: 0\r\n",
            "ScreenSpace: 1\r\n",
        );
        let mut r = make_lines(input);
        let body = super::parse_decal_body(&mut r, 115).unwrap();
        let ElementBody::Decal { screen_space, .. } = body else {
            panic!("expected decal body");
        };
        assert_eq!(screen_space, Some(true));
    }

    #[test]
    fn parse_trail_body_v122_with_spreading_perturb() {
        // v>=122 + PerturbMode == 1 emits the nine-line Spreading block
        // between PerturbMode and FaceCamera.
        let input = concat!(
            "OrgPos1: 0.000000, 0.000000, 0.000000\r\n",
            "OrgPos2: 0.000000, 1.000000, 0.000000\r\n",
            "EnableMat: 1\r\n",
            "EnableOrgPos1: 1\r\n",
            "EnableOrgPos2: 1\r\n",
            "SegLife: 300\r\n",
            "Bind: 1\r\n",
            "Spline: 0\r\n",
            "SampleFreq: 5\r\n",
            "PerturbMode: 1\r\n",
            "DisappearSpeed: 1.500000\r\n",
            "SpreadSpeed: 2.000000\r\n",
            "SpreadSegCount: 3\r\n",
            "SpreadAcceleration: 0.250000\r\n",
            "SpreadDirRangeMin: -1.000000, -0.500000, -0.250000\r\n",
            "SpreadDirRangeMax: 1.000000, 0.500000, 0.250000\r\n",
            "DisappearAcceleration: -0.125000\r\n",
            "SpreadDelay: 0.050000\r\n",
            "DisappearDelay: 0.100000\r\n",
            "FaceCamera: 1\r\n",
        );
        let mut r = make_lines(input);
        let body = super::parse_trail_body(&mut r, 123).unwrap();
        let ElementBody::Trail {
            perturb_mode,
            trail_perturb,
            face_camera,
            ..
        } = body
        else {
            panic!("expected trail body");
        };
        assert_eq!(perturb_mode, Some(1));
        let p = trail_perturb.expect("expected Spreading perturb block");
        assert!((p.disappear_speed - 1.5).abs() < 1e-6);
        assert!((p.spread_speed - 2.0).abs() < 1e-6);
        assert_eq!(p.spread_seg_count, 3);
        assert!((p.spread_acceleration - 0.25).abs() < 1e-6);
        assert_eq!(p.spread_dir_min, [-1.0, -0.5, -0.25]);
        assert_eq!(p.spread_dir_max, [1.0, 0.5, 0.25]);
        assert!((p.disappear_acceleration - -0.125).abs() < 1e-6);
        assert!((p.spread_delay - 0.05).abs() < 1e-6);
        assert!((p.disappear_delay - 0.1).abs() < 1e-6);
        assert_eq!(face_camera, Some(true));
    }

    #[test]
    fn parse_trail_body_v122_perturb_mode_zero_skips_spreading() {
        // v>=122 but PerturbMode != 1 → no Spreading block; parser
        // proceeds directly to FaceCamera.
        let input = concat!(
            "OrgPos1: 0.000000, 0.000000, 0.000000\r\n",
            "OrgPos2: 0.000000, 1.000000, 0.000000\r\n",
            "EnableMat: 0\r\n",
            "EnableOrgPos1: 0\r\n",
            "EnableOrgPos2: 0\r\n",
            "SegLife: 100\r\n",
            "Bind: 0\r\n",
            "Spline: 0\r\n",
            "SampleFreq: 5\r\n",
            "PerturbMode: 0\r\n",
            "FaceCamera: 0\r\n",
        );
        let mut r = make_lines(input);
        let body = super::parse_trail_body(&mut r, 123).unwrap();
        let ElementBody::Trail {
            perturb_mode,
            trail_perturb,
            face_camera,
            ..
        } = body
        else {
            panic!("expected trail body");
        };
        assert_eq!(perturb_mode, Some(0));
        assert!(trail_perturb.is_none());
        assert_eq!(face_camera, Some(false));
    }

    #[test]
    fn parse_reads_skip_time_followed_by_phys_exist() {
        // Verify SkipTime + PhysExist read in order when both are present
        // (v≥63 activates the PhysExist gate).
        let header = make_gfx_v58_header(0)
            .replace("Version: 58", "Version: 63")
            .replace(
                "2DBackLayer: 0\r\n",
                "2DBackLayer: 0\r\nSkipTime: 0\r\nPhysExist: 0\r\n",
            );
        let effect = GfxEffect::parse(header.as_bytes()).unwrap();
        assert_eq!(effect.version, 63);
        assert!(effect.elements.is_empty());
    }

    /// Shader block with one constant that has two targets, as written by
    /// `version`.
    fn shader_block(version: u32, first_interval: i32) -> String {
        let mut s = String::new();
        if version >= 95 {
            s.push_str("PSFileVersion: 1\r\n");
        }
        s.push_str("ShaderFile: dissolve.sdr\r\nShaderTex: noise.dds\r\nPSConstCount: 1\r\n");
        s.push_str("PSConstIndex: 2\r\nPSConstValue: 0.5, 0.0, 0.0, 1.0\r\n");
        if version >= 93 {
            s.push_str("PSLoopCount: -1\r\n");
        }
        s.push_str(&format!(
            "PSTargetCount: 2\r\nPSInterval: {first_interval}\r\n"
        ));
        s.push_str("PSConstValue: 0.4, 0.0, 0.0, 0.0\r\n");
        s.push_str("PSInterval: 600\r\nPSConstValue: 1.0, 0.0, 0.0, 0.0\r\n");
        s
    }

    #[test]
    fn parse_pixel_shader_block() {
        for version in [93, 95, 103] {
            let text = shader_block(version, -400);
            let mut r = Lines::new(&text);
            let shader = parse_pixel_shader(&mut r, version).unwrap().unwrap();
            assert!(r.done());
            assert_eq!(shader.path, "dissolve.sdr");
            assert_eq!(shader.texture, "noise.dds");
            let c = &shader.consts[0];
            assert_eq!((c.index, c.loop_count), (2, -1));
            assert_eq!(c.init_value, [0.5, 0.0, 0.0, 1.0]);
            assert_eq!((c.targets[0].interval, c.targets[1].interval), (-400, 600));
            assert_eq!(c.targets[1].value, [1.0, 0.0, 0.0, 0.0]);
        }
    }

    #[test]
    fn pixel_shader_before_v93_has_no_loops_or_holds() {
        let text = shader_block(91, -400);
        let mut r = Lines::new(&text);
        let shader = parse_pixel_shader(&mut r, 91).unwrap().unwrap();
        assert!(r.done());
        assert_eq!(shader.consts[0].loop_count, 1);
        assert_eq!(shader.consts[0].targets[0].interval, 0);
    }

    #[test]
    fn empty_shader_block_means_no_shader() {
        let text = "PSFileVersion: 1\r\nShaderFile: \r\nShaderTex: \r\nPSConstCount: 0\r\n";
        let mut r = Lines::new(text);
        assert!(parse_pixel_shader(&mut r, 103).unwrap().is_none());
        assert!(r.done());
    }
}
