use crate::model::bindable;
use crate::model::common::decode_gbk;
use crate::model::text_reader::{HiddenLine, Lines};
use eyre::{Result, eyre};
use macro_rules_attribute::apply;

mod write;

pub use write::downgrade;

#[apply(bindable)]
#[derive(Default)]
pub struct BoneScaleEntry {
    pub bone_index: i32,
    /// Old format: (scale_x, scale_y, scale_z). New (BoneScaleEx): (len, thick, whole).
    pub scale: [f32; 3],
    /// `Some(type)` for old format, `None` for BoneScaleEx.
    pub scale_type: Option<i32>,
}

#[apply(bindable)]
#[derive(Default)]
pub struct ChildModel {
    pub name: String,
    pub path: String,
    pub hh_name: String,
    pub cc_name: String,
}

/// A visual/sound event triggered during animation or as persistent CoGfx.
#[apply(bindable)]
#[derive(Default)]
pub struct EcmEvent {
    pub event_type: i32, // 100=GFX, 101=Sound, 102+=other
    pub start_time: i32,
    pub time_span: i32, // -1 = infinite
    pub once: bool,
    pub fx_file_path: String,
    /// Other files of the event (v>=53): each time the engine plays a random
    /// one of these and `fx_file_path`.
    pub other_fx_file_paths: Vec<String>,
    pub hook_name: String,
    pub hook_offset: [f32; 3],
    pub hook_yaw: f32,
    pub hook_pitch: f32,
    pub hook_rot: f32,
    pub bind_parent: bool,
    pub fade_out: i32,
    pub use_model_alpha: bool,
    // EventType 100 (GFX) only:
    pub gfx_scale: Option<f32>,
    pub gfx_speed: Option<f32>,
    /// Opacity of the effect; may be above 1.
    pub gfx_alpha: Option<f32>,
    /// The effect follows the position of the hook but not its rotation: a
    /// guess from the field name (v>=72), missing in the engine sources.
    pub gfx_only_use_hook_pos: Option<bool>,
    // EventType 101 (Sound) only:
    pub volume: Option<i32>,
    pub min_dist: Option<f32>,
    pub max_dist: Option<f32>,
    pub force_2d: Option<bool>,
    pub is_loop: Option<bool>,
}

#[derive(Debug, Clone)]
pub struct BaseAction {
    pub name: String,
    pub start_time: i32,
    pub loop_count: i32,
}

#[derive(Debug, Clone)]
pub struct CombineAction {
    pub name: String,
    pub loop_count: i32,
    pub base_actions: Vec<BaseAction>,
    pub events: Vec<EcmEvent>,
}

#[derive(Debug, Clone)]
pub struct EcmModel {
    pub version: u32,
    pub skin_model_path: String,
    pub additional_skins: Vec<String>,
    pub org_color: u32,
    pub src_blend: i32,
    pub dest_blend: i32,
    pub outer_floats: Vec<f32>,
    pub new_bone_scale: bool,
    pub bone_scales: Vec<BoneScaleEntry>,
    pub scale_base_bone: Option<String>,
    pub def_play_speed: f32,
    pub child_models: Vec<ChildModel>,
    /// File of the physical model (v>=34), in the directory of the ECM.
    pub phys_file_name: Option<String>,
    pub co_gfx: Vec<EcmEvent>,
    pub combine_actions: Vec<CombineAction>,
}

/// What `EcmModel` does not show. Empty unless the reader collects hidden lines.
#[derive(Default)]
struct EcmRest {
    /// `MOXTVersion` or `Version`.
    version_key: &'static str,
    auto_update: Vec<HiddenLine>,
    emissive: Vec<HiddenLine>,
    /// From `CanCastShadow` to the masks of the channels.
    render: Vec<HiddenLine>,
    /// From `AudioEventGroupEnable` to the bones of particles.
    groups: Vec<HiddenLine>,
    co_gfx: Vec<EventRest>,
    actions: Vec<ActionRest>,
    scripts: Vec<HiddenLine>,
    /// Everything after `PhysFileName`.
    hooks: Vec<HiddenLine>,
}

/// What `CombineAction` does not show.
#[derive(Default)]
struct ActionRest {
    /// From `RankCount` to `ResetMtl`.
    params: Vec<HiddenLine>,
    /// `LoopMaxNum` of each base action.
    loop_max: Vec<HiddenLine>,
    events: Vec<EventRest>,
}

/// What `EcmEvent` does not show.
#[derive(Default)]
struct EventRest {
    /// End of the part that events of GFX and sounds share. For events of other
    /// types, everything after `Once`.
    base: Vec<HiddenLine>,
    sound_version: i32,
    /// `VolMin` and `VolMax` (v>=54).
    volumes: Option<[i32; 2]>,
    /// Between the fields that the model shows.
    middle: Vec<HiddenLine>,
    /// Parameters of the GFX, or the last fields of the sound.
    end: Vec<HiddenLine>,
}

/// Read the fields after `Once` of an event that the model does not show,
/// checking each of them.
fn skip_event_body(
    r: &mut Lines,
    version: u32,
    event_type: i32,
    hidden: &mut Vec<HiddenLine>,
) -> Result<()> {
    match event_type {
        // Action of a child model
        102 => {
            r.skip(version, 0, "ChildActName", "", hidden)?;
            r.skip(version, 12, "HHName", "", hidden)?;
            r.skip(version, 42, "TransTime", "200", hidden)?;
            r.skip(version, 12, "IsTrail", "0", hidden)?;
            r.skip(version, 12, "TrailSpan", "0", hidden)?;
            let segments = r.skip_count(12, "Segs", hidden)?;
            r.skip_lines(12, 2 * segments, hidden)?;
        }
        // Color: four values and ApplyChild
        103 => r.skip_lines(0, 5, hidden)?,
        // Point of an attack
        104 => {
            r.skip(version, 23, "AtkPath", "", hidden)?;
            r.skip(version, 23, "Divisions", "1", hidden)?;
            r.skip(version, 38, "AtkUseDelay", "0", hidden)?;
            let delays = r.skip_count(38, "AtkDelayNum", hidden)?;
            r.skip_lines(38, delays, hidden)?;
            r.skip(version, 64, "AtkOrient", "0", hidden)?;
        }
        // Script
        105 => {
            r.skip(version, 56, "ScriptCfgState", "0", hidden)?;
            r.skip(version, 63, "ScriptUsage", "1", hidden)?;
            let lines = r.skip_count(0, "ScriptLines", hidden)?;
            r.skip_lines(0, lines, hidden)?;
        }
        // Camera: two positions, two accelerations and IsInterp
        106 if version >= 47 => {
            r.skip_lines(47, 5, hidden)?;
            let points = r.skip_count(47, "BezierNum", hidden)?;
            r.skip_lines(47, points, hidden)?;
        }
        // Scale of bones
        107 => {
            for _ in 0..r.skip_count(0, "Num", hidden)? {
                r.skip(version, 0, "Name", "", hidden)?;
                let param = r.read::<String>("SclParam")?;
                let targets = param
                    .rsplit(' ')
                    .next()
                    .and_then(|n| n.parse::<usize>().ok())
                    .ok_or_else(|| eyre!("Invalid SclParam: '{param}'"))?;
                hidden.push(HiddenLine {
                    line: format!("SclParam: {param}"),
                    since: 0,
                    default: None,
                });
                r.skip_lines(0, targets, hidden)?;
            }
            // Every file since this version has it, the ones of v56 do not.
            r.skip(version, 67, "Use File Scale", "0", hidden)?;
        }
        // Change of the color over time
        108 => {
            r.skip(version, 51, "Col", "", hidden)?;
            let colors = r.skip_count(51, "DestNum", hidden)?;
            r.skip(version, 55, "ApplyChild", "0", hidden)?;
            r.skip_lines(51, 2 * colors, hidden)?;
        }
        _ => eyre::bail!("Unknown event type {event_type} in version {version}"),
    }
    Ok(())
}

/// Read the pixel shader (v>=57), the channels of bones (v>=31) and the masks
/// of events (v>=32).
fn skip_shader_and_channels(
    r: &mut Lines,
    version: u32,
    hidden: &mut Vec<HiddenLine>,
) -> Result<()> {
    if version >= 57 {
        r.skip(version, 60, "PSFileVersion", "1", hidden)?;
        r.skip(version, 57, "ShaderFile", "", hidden)?;
        r.skip(version, 57, "ShaderTex", "", hidden)?;
        for _ in 0..r.skip_count(57, "PSConstCount", hidden)? {
            r.skip_lines(57, 2, hidden)?;
            r.skip(version, 59, "PSLoopCount", "1", hidden)?;
            let targets = r.skip_count(57, "PSTargetCount", hidden)?;
            r.skip_lines(57, 2 * targets, hidden)?;
        }
    }
    if version >= 31 {
        for _ in 0..r.skip_count(31, "ChannelCount", hidden)? {
            r.skip_lines(31, 1, hidden)?;
            let bones = r.skip_count(31, "BoneNum", hidden)?;
            r.skip_lines(31, bones, hidden)?;
        }
    }
    if version >= 32 {
        let masks = r.skip_count(32, "ChannelCount", hidden)?;
        r.skip_lines(32, masks, hidden)?;
    }
    Ok(())
}

/// Parse a single event block (EventType 100–104). The format varies by ECM
/// version and event type. For event types we don't fully understand (102–104+),
/// we skip lines until the next known boundary key.
fn parse_event(r: &mut Lines, version: u32) -> Result<(EcmEvent, EventRest)> {
    let mut rest = EventRest::default();
    let event_type = r.read::<i32>("EventType")?;

    // Event base: StartTime/FxStartTime, TimeSpan, Once
    // v<18: only FxStartTime, no TimeSpan, no Once
    // v18-19: StartTime + Once, no TimeSpan
    // v>=20: StartTime + TimeSpan + Once
    let start_time = if version >= 18 {
        r.read::<i32>("StartTime")?
    } else {
        r.read::<i32>("FxStartTime")?
    };
    let time_span = if version >= 20 {
        r.read::<i32>("TimeSpan")?
    } else {
        -1
    };
    let once = if version >= 18 {
        r.read::<i32>("Once")? != 0
    } else {
        false
    };

    // Event types 102+ (ChildAct, Color, Attack, etc.) have completely different
    // field layouts. Skip until the next event/action/section boundary.
    if event_type != 100 && event_type != 101 {
        if r.collects_hidden() {
            skip_event_body(r, version, event_type, &mut rest.base)?;
        }
        while !r.collects_hidden() && !r.done() {
            let key = r.peek_key();
            if matches!(
                key,
                Some("EventType")
                    | Some("EventCount")
                    | Some("CombineActName")
                    | Some("AddiSkinCount")
                    | Some("ScriptCount")
                    | Some("ChildCount")
            ) {
                break;
            }
            r.next_line()?;
        }
        let event = EcmEvent {
            event_type,
            start_time,
            time_span,
            once,
            ..Default::default()
        };
        return Ok((event, rest));
    }

    // FX_BASE fields (shared by EventType 100 and 101)
    // v53+: FxFileNum + list, else single FxFilePath
    let fx_file_num = r.read_if::<i32>(version >= 53, "FxFileNum")?.unwrap_or(1);
    let mut fx_file_paths = (0..fx_file_num).map(|_| r.read::<String>("FxFilePath"));
    let fx_file_path = fx_file_paths.next().transpose()?.unwrap_or_default();
    let other_fx_file_paths = fx_file_paths.collect::<Result<_>>()?;

    let hook_name = r.read::<String>("HookName")?;
    let hook_offset = r.read::<[f32; 3]>("HookOffset")?;
    let hook_yaw = r.read::<f32>("HookYaw")?;
    let hook_pitch = r.read::<f32>("HookPitch")?;
    let hook_rot = if version >= 19 {
        r.read::<f32>("HookRot")?
    } else {
        0.0
    };
    let bind_parent = r.read::<i32>("BindParent")? != 0;
    let fade_out = if version >= 15 {
        r.read::<i32>("FadeOut")?
    } else {
        0 // v<=14: FadeOut appears in GFX_INFO section instead
    };
    let use_model_alpha = if version >= 18 {
        r.read::<i32>("UseModelAlpha")? != 0
    } else {
        false
    };
    r.skip(version, 58, "CustomPath", "0", &mut rest.base)?;
    r.skip(version, 62, "CustomData", "0", &mut rest.base)?;

    let mut gfx_scale = None;
    let mut gfx_speed = None;
    let mut gfx_alpha = None;
    let mut gfx_only_use_hook_pos = None;
    let mut volume = None;
    let mut min_dist = None;
    let mut max_dist = None;
    let mut force_2d = None;
    let mut is_loop = None;

    if event_type == 100 {
        // GFX_INFO fields
        gfx_scale = Some(r.read::<f32>("GfxScale")?);
        gfx_alpha = Some(r.read_if(version >= 22, "GfxAlpha")?.unwrap_or(1.0));
        gfx_speed = Some(r.read::<f32>("GfxSpeed")?);
        // v<=14: FadeOut appears here (in GFX_INFO section) instead of in FX_BASE
        if version <= 14 {
            r.read::<i32>("FadeOut")?; // already stored as 0 above; just consume
        }
        r.skip(version, 23, "GfxOuterPath", "0", &mut rest.middle)?;
        r.skip(version, 35, "GfxRelToECM", "0", &mut rest.middle)?;
        r.skip(version, 54, "GfxDelayTime", "0", &mut rest.middle)?;
        r.skip(version, 66, "GfxRotWithModel", "1", &mut rest.middle)?;
        r.skip(version, 71, "GfxUseFixedPoint", "0", &mut rest.middle)?;
        gfx_only_use_hook_pos = Some(
            r.read_if(version >= 72, "GfxOnlyUseHookPos")?
                .unwrap_or(false),
        );
        // Each param: ParamEleName, ParamId, ParamDataType, ParamDataIsCmd, ParamDataHook
        let gfx_param_count = r.skip_count(0, "GfxParamCount", &mut rest.end)?;
        r.skip_lines(0, 5 * gfx_param_count, &mut rest.end)?;
    } else if event_type == 101 {
        // SFX_INFO fields
        rest.sound_version = r.read::<i32>("SoundVer")?;
        force_2d = Some(r.read::<i32>("Force2D")? != 0);
        is_loop = Some(r.read::<i32>("IsLoop")? != 0);
        if version >= 54 {
            rest.volumes = Some([r.read::<i32>("VolMin")?, r.read::<i32>("VolMax")?]);
            r.skip(version, 65, "AbsoluteVolume", "0", &mut rest.middle)?;
            r.skip(version, 54, "PitchMin", "0.000000", &mut rest.middle)?;
            r.skip(version, 54, "PitchMax", "0.000000", &mut rest.middle)?;
        } else {
            volume = Some(r.read::<i32>("Volume")?);
        }
        min_dist = Some(r.read::<f32>("MinDist")?);
        max_dist = Some(r.read::<f32>("MaxDist")?);
        r.skip(version, 65, "FixSpeed", "0", &mut rest.end)?;
        r.skip(version, 65, "SilentHeader", "0", &mut rest.end)?;
        r.skip(version, 71, "PercentStart", "1.000000", &mut rest.end)?;
        r.skip(version, 71, "Group", "0", &mut rest.end)?;
    }

    let event = EcmEvent {
        event_type,
        start_time,
        time_span,
        once,
        fx_file_path,
        other_fx_file_paths,
        hook_name,
        hook_offset,
        hook_yaw,
        hook_pitch,
        hook_rot,
        bind_parent,
        fade_out,
        use_model_alpha,
        gfx_scale,
        gfx_speed,
        gfx_alpha,
        gfx_only_use_hook_pos,
        volume,
        min_dist,
        max_dist,
        force_2d,
        is_loop,
    };
    Ok((event, rest))
}

/// Skip the Lua scripts (v25+), each stored as lines of base64.
fn skip_scripts(r: &mut Lines, version: u32, hidden: &mut Vec<HiddenLine>) -> Result<()> {
    if r.peek_key() != Some("ScriptCount") {
        return Ok(());
    }
    for _ in 0..r.skip_count(25, "ScriptCount", hidden)? {
        r.skip(version, 25, "id", "", hidden)?;
        let line_count = if version >= 26 {
            r.skip_count(26, "ScriptLines", hidden)?
        } else {
            1
        };
        r.skip_lines(25, line_count, hidden)?;
    }
    Ok(())
}

impl EcmModel {
    pub fn parse(data: &[u8]) -> Result<Self> {
        let text = decode_gbk(data)?;
        Ok(Self::read(Lines::new(&text))?.0)
    }

    fn read(mut r: Lines) -> Result<(Self, EcmRest)> {
        let mut rest = EcmRest::default();

        let version;
        (rest.version_key, version) = r.read_version()?;

        // Line 2: "SkinModelPath: %s"
        let skin_model_path = r.read::<String>("SkinModelPath")?;

        let mut org_color = 0xFFFFFFFF_u32;
        let mut src_blend = 5_i32;
        let mut dest_blend = 6_i32;
        let mut outer_floats = Vec::new();
        let mut new_bone_scale = false;
        let mut bone_scales = Vec::new();
        let mut scale_base_bone: Option<String> = None;
        let mut def_play_speed = 1.0_f32;
        let mut additional_skins = Vec::new();
        let mut child_models = Vec::new();
        let mut co_gfx = Vec::new();
        let mut combine_actions = Vec::new();

        if version >= 33 && r.peek_key() == Some("AutoUpdata") {
            r.skip(version, 33, "AutoUpdata", "1", &mut rest.auto_update)?;
        }

        if version >= 16 {
            org_color = r.read_hex_u32("OrgColor")?;

            r.skip(version, 52, "EmissiveCol", "0", &mut rest.emissive)?;
            if version >= 21 {
                src_blend = r.read::<i32>("SrcBlend")?;
                dest_blend = r.read::<i32>("DestBlend")?;
            }

            let outer_num = r.read::<i32>("OuterNum")? as usize;
            for _ in 0..outer_num {
                outer_floats.push(r.read::<f32>("Float")?);
            }

            if version >= 28 {
                new_bone_scale = r.read::<i32>("NewScale")? != 0;
            }

            let bone_num = r.read::<i32>("BoneNum")? as usize;
            for _ in 0..bone_num {
                let bone_index = r.read::<i32>("BoneIndex")?;
                if new_bone_scale {
                    let scale = r.read::<[f32; 3]>("BoneScale")?;
                    bone_scales.push(BoneScaleEntry {
                        bone_index,
                        scale,
                        scale_type: None,
                    });
                } else {
                    let scale_type = r.read::<i32>("BoneSclType")?;
                    let scale = r.read::<[f32; 3]>("BoneScale")?;
                    bone_scales.push(BoneScaleEntry {
                        bone_index,
                        scale,
                        scale_type: Some(scale_type),
                    });
                }
            }

            if version >= 29 {
                // ScaleBaseBone is a RAW LINE — no key prefix
                let raw = r.next_line()?;
                if !raw.is_empty() {
                    scale_base_bone = Some(raw.to_string());
                }
            }
        }

        if version >= 27 {
            def_play_speed = r.read::<f32>("DefSpeed")?;
        }
        r.skip(version, 43, "CanCastShadow", "1", &mut rest.render)?;
        r.skip(version, 45, "RenderModel", "1", &mut rest.render)?;
        r.skip(version, 48, "RenderEdge", "1", &mut rest.render)?;
        if r.collects_hidden() {
            skip_shader_and_channels(&mut r, version, &mut rest.render)?;
        }

        // Scan forward to CoGfxNum/ComActCount/AddiSkinCount, skipping any
        // version-specific fields (pixel shader, channel mask, etc. in v>=57).
        while !r.collects_hidden() && !r.done() {
            let key = r.peek_key();
            if matches!(
                key,
                Some("CoGfxNum") | Some("ComActCount") | Some("AddiSkinCount")
            ) {
                break;
            }
            r.next_line()?;
        }

        // Read counts: CoGfxNum then ComActCount (both before the actual data)
        let co_gfx_count = if !r.done() && r.peek_key() == Some("CoGfxNum") {
            r.read::<i32>("CoGfxNum")? as usize
        } else {
            0
        };
        let com_act_count = if !r.done() && r.peek_key() == Some("ComActCount") {
            r.read::<i32>("ComActCount")? as usize
        } else {
            0
        };

        // v68+: AudioEventGroupEnable × 11
        if version >= 68 {
            for _ in 0..11 {
                r.skip(version, 68, "AudioEventGroupEnable", "1", &mut rest.groups)?;
            }
        }
        // v70+: ParticleBonesCount + bone indices
        if version >= 70 {
            let particle_bones_count = r.skip_count(70, "ParticleBonesCount", &mut rest.groups)?;
            r.skip_lines(70, particle_bones_count, &mut rest.groups)?;
        }

        // CoGfx persistent events (loaded AFTER ComActCount + AudioGroup + ParticleBones)
        for _ in 0..co_gfx_count {
            let (event, event_rest) = parse_event(&mut r, version)?;
            co_gfx.push(event);
            if r.collects_hidden() {
                rest.co_gfx.push(event_rest);
            }
        }

        // Combined actions
        {
            for _ in 0..com_act_count {
                let mut action_rest = ActionRest::default();
                let params = &mut action_rest.params;
                let name = r.read::<String>("CombineActName")?;
                let loop_count = if version >= 3 {
                    r.read::<i32>("LoopCount")?
                } else {
                    0
                };

                // v30+: RankCount + per-rank "Channel: %d, Rank: %d" lines
                if version >= 30 {
                    let rank_count = r.skip_count(30, "RankCount", params)?;
                    r.skip_lines(30, rank_count, params)?; // "Channel: %d, Rank: %d"
                }
                r.skip(version, 32, "EventChannel", "0", params)?;
                r.skip(version, 40, "PlaySpeed", "1.000000", params)?;
                r.skip(version, 49, "StopChildAct", "0", params)?;
                r.skip(version, 49, "ResetMtl", "1", params)?;

                let base_act_count = r.read::<i32>("BaseActCount")? as usize;
                let mut base_actions = Vec::with_capacity(base_act_count);
                for _ in 0..base_act_count {
                    let base_name = r.read::<String>("BaseActName")?;
                    let act_start_time = r.read::<i32>("ActStartTime")?;
                    // v36+: LoopMinNum + LoopMaxNum instead of LoopCount
                    let base_loop_count = if version >= 36 {
                        let min_loops = r.read::<i32>("LoopMinNum")?;
                        // skip max, use min
                        r.skip(version, 36, "LoopMaxNum", "", &mut action_rest.loop_max)?;
                        min_loops
                    } else {
                        r.read::<i32>("LoopCount")?
                    };
                    base_actions.push(BaseAction {
                        name: base_name,
                        start_time: act_start_time,
                        loop_count: base_loop_count,
                    });
                }
                let event_count = r.read::<i32>("EventCount")? as usize;
                let mut events = Vec::with_capacity(event_count);
                for _ in 0..event_count {
                    let (event, event_rest) = parse_event(&mut r, version)?;
                    events.push(event);
                    if r.collects_hidden() {
                        action_rest.events.push(event_rest);
                    }
                }
                if r.collects_hidden() {
                    rest.actions.push(action_rest);
                }
                combine_actions.push(CombineAction {
                    name,
                    loop_count,
                    base_actions,
                    events,
                });
            }
        }

        skip_scripts(&mut r, version, &mut rest.scripts)?;

        // Additional skins
        if !r.done() && r.peek_key() == Some("AddiSkinCount") {
            let addi_count = r.read::<i32>("AddiSkinCount")? as usize;
            for _ in 0..addi_count {
                additional_skins.push(r.read::<String>("AddiSkinPath")?);
            }
        }

        // Child models
        if !r.done() && r.peek_key() == Some("ChildCount") {
            let child_count = r.read::<i32>("ChildCount")? as usize;
            for _ in 0..child_count {
                child_models.push(ChildModel {
                    name: r.read::<String>("ChildName")?,
                    path: r.read::<String>("ChildPath")?,
                    hh_name: r.read::<String>("HHName")?,
                    cc_name: r.read::<String>("CCName")?,
                });
            }
        }

        let phys_file_name = r
            .read_if::<String>(r.peek_key() == Some("PhysFileName"), "PhysFileName")?
            .filter(|name| !name.is_empty());

        if r.collects_hidden() {
            if r.peek_key() == Some("ECMHookCount") {
                // Each hook: name, ID, scale and four rows of a matrix
                let hooks = r.skip_count(41, "ECMHookCount", &mut rest.hooks)?;
                r.skip_lines(41, 7 * hooks, &mut rest.hooks)?;
            }
            r.expect_end()?;
        }

        let model = EcmModel {
            version,
            skin_model_path,
            additional_skins,
            org_color,
            src_blend,
            dest_blend,
            outer_floats,
            new_bone_scale,
            bone_scales,
            scale_base_bone,
            def_play_speed,
            child_models,
            phys_file_name,
            co_gfx,
            combine_actions,
        };
        Ok((model, rest))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::include_test_data_bytes;

    #[test]
    fn parse_version_line() {
        let data = b"Version: 21\nSkinModelPath: test.SMD\nOrgColor: ffffffff\nSrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nBoneNum: 0\nCoGfxNum: 0\nComActCount: 0\nAddiSkinCount: 0\n";
        let ecm = EcmModel::parse(data).unwrap();
        assert_eq!(ecm.version, 21);
    }

    #[test]
    fn parse_moxt_version_line() {
        let data = b"MOXTVersion: 21\nSkinModelPath: test.SMD\nOrgColor: ffffffff\nSrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nBoneNum: 0\nCoGfxNum: 0\nComActCount: 0\nAddiSkinCount: 0\n";
        let ecm = EcmModel::parse(data).unwrap();
        assert_eq!(ecm.version, 21);
        assert_eq!(ecm.skin_model_path, "test.SMD");
        assert!(ecm.additional_skins.is_empty());
    }

    #[test]
    fn parse_with_addi_skin() {
        let data = b"MOXTVersion: 21\r\nSkinModelPath: m.SMD\r\nOrgColor: ffffffff\r\nSrcBlend: 5\r\nDestBlend: 6\r\nOuterNum: 0\r\nBoneNum: 0\r\nCoGfxNum: 0\r\nComActCount: 0\r\nAddiSkinCount: 1\r\nAddiSkinPath: m.SKI\r\n";
        let ecm = EcmModel::parse(data).unwrap();
        assert_eq!(ecm.additional_skins, vec!["m.SKI"]);
    }

    #[test]
    fn parse_skins_and_children_after_scripts() {
        let tail = "AddiSkinCount: 1\nAddiSkinPath: m.SKI\nChildCount: 1\nChildName: wq\nChildPath: w.ecm\nHHName: HH\nCCName: CC\n";
        for (version, scripts) in [
            (25, "ScriptCount: 1\nid: 0\nYWJj\n"),
            (26, "ScriptCount: 0\n"),
            (
                26,
                "ScriptCount: 2\nid: 0\nScriptLines: 2\nYWJj\nZGVm\nid: 3\nScriptLines: 1\nYWJj\n",
            ),
        ] {
            let data = format!(
                "MOXTVersion: {version}\nSkinModelPath: m.SMD\nOrgColor: ffffffff\nSrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nBoneNum: 0\nCoGfxNum: 0\nComActCount: 0\n{scripts}{tail}"
            );
            let ecm = EcmModel::parse(data.as_bytes()).unwrap();
            assert_eq!(ecm.additional_skins, vec!["m.SKI"]);
            assert_eq!(ecm.child_models.len(), 1);
            assert_eq!(ecm.child_models[0].path, "w.ecm");
        }
    }

    #[test]
    fn parse_missing_version() {
        let data = b"SkinModelPath: test.SMD\n";
        assert!(EcmModel::parse(data).is_err());
    }

    #[test]
    fn parse_missing_skin_model_path() {
        let data = b"MOXTVersion: 21\n";
        assert!(EcmModel::parse(data).is_err());
    }

    #[test]
    fn parse_carnivore_plant_ecm() {
        let bytes = include_test_data_bytes!("models/carnivore_plant/carnivore_plant.ecm");
        let ecm = EcmModel::parse(bytes).unwrap();
        assert_eq!(ecm.version, 21);
        assert_eq!(ecm.skin_model_path, "carnivore_plant.SMD");
        assert_eq!(ecm.additional_skins, vec!["carnivore_plant.SKI"]);
        assert_eq!(ecm.bone_scales.len(), 0);
        assert_eq!(ecm.child_models.len(), 0);
        assert_eq!(ecm.org_color, 0xFFFFFFFF);
        assert!(ecm.co_gfx.is_empty());
        assert_eq!(ecm.combine_actions.len(), 19);
    }

    #[test]
    fn parse_fallen_general_ecm() {
        let bytes = include_test_data_bytes!("models/fallen_general/fallen_general.ecm");
        let ecm = EcmModel::parse(bytes).unwrap();
        assert_eq!(ecm.version, 21);
        assert_eq!(ecm.skin_model_path, "fallen_general.SMD");
        assert_eq!(ecm.additional_skins, vec!["fallen_general.ski"]);
        assert_eq!(ecm.child_models.len(), 2);
        assert_eq!(ecm.child_models[0].name, "wq_l");
        assert_eq!(ecm.child_models[0].hh_name, "HH_lefthandweapon");
        assert_eq!(ecm.child_models[0].cc_name, "CC_weapon");
        assert_eq!(ecm.child_models[1].name, "wq_r");
        assert_eq!(ecm.child_models[1].hh_name, "HH_righthandweapon");
    }

    #[test]
    fn parse_bone_scale_old_format() {
        let data = b"MOXTVersion: 21\nSkinModelPath: t.SMD\nOrgColor: ffffffff\nSrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nBoneNum: 1\nBoneIndex: 3\nBoneSclType: 2\nBoneScale: 1.200000, 0.800000, 1.000000\nCoGfxNum: 0\nComActCount: 0\nAddiSkinCount: 0\n";
        let ecm = EcmModel::parse(data).unwrap();
        assert_eq!(ecm.bone_scales.len(), 1);
        assert_eq!(ecm.bone_scales[0].bone_index, 3);
        assert_eq!(ecm.bone_scales[0].scale_type, Some(2));
        assert!((ecm.bone_scales[0].scale[0] - 1.2).abs() < 0.001);
    }

    #[test]
    fn parse_bone_scale_new_format() {
        let data = b"Version: 30\nSkinModelPath: t.SMD\nOrgColor: ffffffff\nSrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nNewScale: 1\nBoneNum: 1\nBoneIndex: 5\nBoneScale: 1.100000, 0.900000, 1.050000\nBip01 R Foot\nDefSpeed: 1.000000\nCoGfxNum: 0\nComActCount: 0\nAddiSkinCount: 0\n";
        let ecm = EcmModel::parse(data).unwrap();
        assert!(ecm.new_bone_scale);
        assert_eq!(ecm.bone_scales.len(), 1);
        assert_eq!(ecm.bone_scales[0].bone_index, 5);
        assert!(ecm.bone_scales[0].scale_type.is_none());
        assert_eq!(ecm.scale_base_bone, Some("Bip01 R Foot".to_string()));
    }

    /// Synthetic v71 ECM with one persistent CoGfx on a hook and no combined
    /// actions, mirroring the layout of modern weapon ECMs.
    #[test]
    fn parse_v71_co_gfx() {
        let bytes = include_test_data_bytes!("models/co_gfx/co_gfx_v71.ecm");
        let ecm = EcmModel::parse(bytes).unwrap();
        assert_eq!(ecm.version, 71);
        assert!(ecm.combine_actions.is_empty());
        assert_eq!(ecm.co_gfx.len(), 1);
        let ev = &ecm.co_gfx[0];
        assert_eq!(ev.event_type, 100);
        assert_eq!(ev.time_span, -1);
        assert_eq!(ev.fx_file_path, "weapon\\glow.gfx");
        assert_eq!(ev.hook_name, "CC_weapon");
        assert!((ev.hook_offset[0] - 0.520358).abs() < 1e-5);
        assert!((ev.hook_yaw - 0.610865).abs() < 1e-5);
        assert!((ev.hook_rot + 1.500983).abs() < 1e-5);
        assert!(ev.bind_parent);
        assert_eq!(ev.gfx_scale, Some(1.5));
        assert_eq!(ev.gfx_alpha, Some(1.0));
        assert_eq!(ev.gfx_only_use_hook_pos, Some(false));
    }

    #[test]
    fn parse_several_files_of_event() {
        let v71 = include_test_data_bytes!("models/co_gfx/co_gfx_v71.ecm");
        let text = String::from_utf8(v71.to_vec()).unwrap().replace(
            "FxFileNum: 1\r\n",
            "FxFileNum: 3\r\nFxFilePath: a.gfx\r\nFxFilePath: b.gfx\r\n",
        );
        let ecm = EcmModel::parse(text.as_bytes()).unwrap();
        assert_eq!(ecm.co_gfx[0].fx_file_path, "a.gfx");
        assert_eq!(
            ecm.co_gfx[0].other_fx_file_paths,
            ["b.gfx", "weapon\\glow.gfx"]
        );
        assert_eq!(ecm.co_gfx[0].hook_name, "CC_weapon");
    }

    #[test]
    fn parse_v53_files_of_event() {
        let data = b"MOXTVersion: 53\nSkinModelPath: t.SMD\nOrgColor: ffffffff\nEmissiveCol: 0\nSrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nNewScale: 1\nBoneNum: 0\n\nDefSpeed: 1.0\nCanCastShadow: 1\nRenderModel: 1\nRenderEdge: 1\nCoGfxNum: 1\nComActCount: 0\nEventType: 100\nStartTime: 0\nTimeSpan: -1\nOnce: 0\nFxFileNum: 2\nFxFilePath: a.gfx\nFxFilePath: b.gfx\nHookName: \nHookOffset: 0.0, 0.0, 0.0\nHookYaw: 0.0\nHookPitch: 0.0\nHookRot: 0.0\nBindParent: 1\nFadeOut: 0\nUseModelAlpha: 1\nGfxScale: 1.0\nGfxAlpha: 1.0\nGfxSpeed: 1.0\nGfxOuterPath: 0\nGfxRelToECM: 0\nGfxParamCount: 0\n";
        let ecm = EcmModel::parse(data).unwrap();
        assert_eq!(ecm.co_gfx[0].fx_file_path, "a.gfx");
        assert_eq!(ecm.co_gfx[0].other_fx_file_paths, ["b.gfx"]);
    }

    #[test]
    fn parse_phys_file_name() {
        let parse = |tail: &str| {
            let mut data = include_test_data_bytes!("models/co_gfx/co_gfx_v71.ecm").to_vec();
            data.extend_from_slice(tail.as_bytes());
            EcmModel::parse(&data).unwrap().phys_file_name
        };
        assert_eq!(parse("PhysFileName: a.mphy\r\n").as_deref(), Some("a.mphy"));
        assert_eq!(parse("PhysFileName: \r\n"), None);
        assert_eq!(parse(""), None);
    }

    #[test]
    fn parse_v72_gfx_event() {
        let v71 = include_test_data_bytes!("models/co_gfx/co_gfx_v71.ecm");
        let v72 = String::from_utf8(v71.to_vec())
            .unwrap()
            .replace("MOXTVersion: 71", "MOXTVersion: 72")
            .replace("GfxAlpha: 1.000000", "GfxAlpha: 0.500000")
            .replace("GfxParamCount", "GfxOnlyUseHookPos: 1\r\nGfxParamCount");
        let ecm = EcmModel::parse(v72.as_bytes()).unwrap();
        assert_eq!(ecm.co_gfx[0].gfx_alpha, Some(0.5));
        assert_eq!(ecm.co_gfx[0].gfx_only_use_hook_pos, Some(true));
    }

    #[test]
    fn parse_fallen_general_events() {
        let bytes = include_test_data_bytes!("models/fallen_general/fallen_general.ecm");
        let ecm = EcmModel::parse(bytes).unwrap();
        assert_eq!(ecm.combine_actions.len(), 16);
        // First action has 1 GFX event (EventType 100)
        let act0 = &ecm.combine_actions[0];
        assert_eq!(act0.events.len(), 1);
        assert_eq!(act0.events[0].event_type, 100);
        assert!((act0.events[0].gfx_scale.unwrap() - 0.8).abs() < 0.01);
        // Fourth action (index 3) has 1 sound event (EventType 101)
        let act3 = &ecm.combine_actions[3];
        assert_eq!(act3.events.len(), 1);
        assert_eq!(act3.events[0].event_type, 101);
        assert_eq!(act3.events[0].volume, Some(100));
    }
}
