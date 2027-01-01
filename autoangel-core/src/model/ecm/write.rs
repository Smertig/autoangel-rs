use super::{ActionRest, BoneScaleEntry, CombineAction, EcmEvent, EcmModel, EcmRest, EventRest};
use crate::model::text_reader::LineValue;
use crate::model::text_writer::{Downgraded, LostField, TextWriter, downgrade_text};
use eyre::Result;

/// The engine has written files in another way before this version.
const MIN_VERSION: u32 = 42;

/// Time of fading out in ms that the engine takes where a file only says that
/// the effect fades out (v<50).
const DEFAULT_FADE_OUT: i32 = 1000;

/// Convert an ECM file to an older version, for a client that cannot read the
/// version it has. A file that is not newer than `version` stays as it is.
pub fn downgrade(data: &[u8], version: u32) -> Result<Downgraded> {
    downgrade_text(data, version, MIN_VERSION, |lines| {
        let (model, rest) = EcmModel::read(lines)?;
        Ok(write(&model, &rest, version))
    })
}

fn write(model: &EcmModel, rest: &EcmRest, version: u32) -> (String, Vec<LostField>) {
    let mut w = TextWriter::new(version);
    w.field(rest.version_key, &version.to_string());
    w.field("SkinModelPath", &model.skin_model_path);
    w.hidden(&rest.auto_update);
    w.field("OrgColor", &format!("{:x}", model.org_color));
    w.hidden(&rest.emissive);
    w.field("SrcBlend", &model.src_blend);
    w.field("DestBlend", &model.dest_blend);
    w.count("OuterNum", model.outer_floats.len());
    for value in &model.outer_floats {
        w.field("Float", value);
    }
    w.field("NewScale", &model.new_bone_scale);
    w.count("BoneNum", model.bone_scales.len());
    for scale in &model.bone_scales {
        write_bone_scale(&mut w, scale);
    }
    w.raw_line(model.scale_base_bone.as_deref().unwrap_or_default());
    w.field("DefSpeed", &model.def_play_speed);
    w.hidden(&rest.render);

    write_event_count(&mut w, "CoGfxNum", &model.co_gfx);
    w.count("ComActCount", model.combine_actions.len());
    w.hidden(&rest.groups);
    for (i, (event, rest)) in model.co_gfx.iter().zip(&rest.co_gfx).enumerate() {
        write_event(&mut w.item("co_gfx", i), event, rest, model.version);
    }
    for (i, (action, rest)) in model.combine_actions.iter().zip(&rest.actions).enumerate() {
        write_action(
            &mut w.item("combine_actions", i),
            action,
            rest,
            model.version,
        );
    }
    w.hidden(&rest.scripts);

    w.count("AddiSkinCount", model.additional_skins.len());
    for path in &model.additional_skins {
        w.field("AddiSkinPath", path);
    }
    w.count("ChildCount", model.child_models.len());
    for child in &model.child_models {
        w.field("ChildName", &child.name);
        w.field("ChildPath", &child.path);
        w.field("HHName", &child.hh_name);
        w.field("CCName", &child.cc_name);
    }
    w.field(
        "PhysFileName",
        &model.phys_file_name.clone().unwrap_or_default(),
    );
    w.hidden(&rest.hooks);
    w.finish()
}

fn write_bone_scale(w: &mut TextWriter, scale: &BoneScaleEntry) {
    w.field("BoneIndex", &scale.bone_index);
    if let Some(scale_type) = &scale.scale_type {
        w.field("BoneSclType", scale_type);
    }
    w.field("BoneScale", &scale.scale);
}

fn write_action(w: &mut TextWriter, action: &CombineAction, rest: &ActionRest, source: u32) {
    w.field("CombineActName", &action.name);
    w.field("LoopCount", &action.loop_count);
    w.hidden(&rest.params);
    w.count("BaseActCount", action.base_actions.len());
    for (base, loop_max) in action.base_actions.iter().zip(rest.loop_max.chunks(1)) {
        w.field("BaseActName", &base.name);
        w.field("ActStartTime", &base.start_time);
        w.field("LoopMinNum", &base.loop_count);
        w.hidden(loop_max);
    }

    write_event_count(w, "EventCount", &action.events);
    for (i, (event, rest)) in action.events.iter().zip(&rest.events).enumerate() {
        write_event(&mut w.item("events", i), event, rest, source);
    }
}

/// Write how many of the events `write_event` does not leave out.
fn write_event_count(w: &mut TextWriter, key: &str, events: &[EcmEvent]) {
    let fits = |event: &&EcmEvent| w.version() >= event_type_since(event.event_type);
    let count = events.iter().filter(fits).count();
    w.count(key, count);
}

/// The first version that can have events of a type.
fn event_type_since(event_type: i32) -> u32 {
    match event_type {
        106 => 47,
        // The engine reads it in any version, but does not say when it came:
        // this is the oldest file with it in the clients that we have seen.
        107 => 56,
        108 => 51,
        _ => 0,
    }
}

fn write_event(w: &mut TextWriter, event: &EcmEvent, rest: &EventRest, source: u32) {
    if w.version() < event_type_since(event.event_type) {
        w.lose("EventType", event.event_type.to_string());
        return;
    }
    w.field("EventType", &event.event_type);
    w.field("StartTime", &event.start_time);
    w.field("TimeSpan", &event.time_span);
    w.field("Once", &event.once);
    if event.event_type != 100 && event.event_type != 101 {
        w.hidden(&rest.base);
        return;
    }

    // An event without files has an empty path in the model.
    let has_file = !event.fx_file_path.is_empty();
    if w.version() >= 53 {
        let count = usize::from(has_file) + event.other_fx_file_paths.len();
        w.count("FxFileNum", count);
    }
    if has_file || w.version() < 53 {
        w.field("FxFilePath", &event.fx_file_path);
    }
    for path in &event.other_fx_file_paths {
        if w.version() >= 53 {
            w.field("FxFilePath", path);
        } else {
            w.lose("FxFilePath", path.clone());
        }
    }
    w.field("HookName", &event.hook_name);
    w.field("HookOffset", &event.hook_offset);
    w.field("HookYaw", &event.hook_yaw);
    w.field("HookPitch", &event.hook_pitch);
    w.field("HookRot", &event.hook_rot);
    w.field("BindParent", &event.bind_parent);
    write_fade_out(w, event.fade_out, source);
    w.field("UseModelAlpha", &event.use_model_alpha);
    w.hidden(&rest.base);

    if event.event_type == 100 {
        w.field("GfxScale", &event.gfx_scale.unwrap_or(1.0));
        w.field("GfxAlpha", &event.gfx_alpha.unwrap_or(1.0));
        w.field("GfxSpeed", &event.gfx_speed.unwrap_or(1.0));
        w.hidden(&rest.middle);
        let only_hook_pos = event.gfx_only_use_hook_pos.unwrap_or(false);
        w.since(72, "GfxOnlyUseHookPos", &only_hook_pos, false);
    } else {
        write_sound(w, event, rest, source);
    }
    w.hidden(&rest.end);
}

fn write_fade_out(w: &mut TextWriter, time: i32, source: u32) {
    if w.version() >= 50 || source < 50 {
        w.field("FadeOut", &time);
        return;
    }
    // Negative time means no fading out.
    let fades = time > 0;
    w.field("FadeOut", &fades);
    if fades && time != DEFAULT_FADE_OUT {
        w.lose("FadeOut", time.to_line_value());
    }
}

/// Everything from the version of the sound to `MaxDist`.
fn write_sound(w: &mut TextWriter, event: &EcmEvent, rest: &EventRest, source: u32) {
    // In every file that we have seen, it depends only on the version of the file.
    let sound_version = match w.version() {
        v if v == source => rest.sound_version,
        ..54 => 1,
        54..65 => 2,
        65..71 => 5,
        71.. => 7,
    };
    w.field("SoundVer", &sound_version);
    w.field("Force2D", &event.force_2d.unwrap_or(false));
    w.field("IsLoop", &event.is_loop.unwrap_or(false));
    if let Some([min, max]) = rest.volumes {
        if w.version() >= 54 {
            w.field("VolMin", &min);
            w.field("VolMax", &max);
        } else {
            w.field("Volume", &max);
            if min != max {
                w.lose("VolMin", min.to_line_value());
            }
        }
    } else {
        w.field("Volume", &event.volume.unwrap_or(100));
    }
    w.hidden(&rest.middle);
    w.field("MinDist", &event.min_dist.unwrap_or(0.0));
    w.field("MaxDist", &event.max_dist.unwrap_or(0.0));
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::common::{decode_gbk, encode_gbk};
    use crate::model::text_reader::Lines;

    /// Model of v71 with one action that has the given events.
    fn model(events: &[&str]) -> Vec<u8> {
        let mut text = String::from(
            "MOXTVersion: 71\nSkinModelPath: 模型\\m.SMD\nAutoUpdata: 1\nOrgColor: ffffffff\nEmissiveCol: 0\n\
             SrcBlend: 5\nDestBlend: 6\nOuterNum: 0\nNewScale: 1\nBoneNum: 0\n\nDefSpeed: 1.000000\n\
             CanCastShadow: 1\nRenderModel: 1\nRenderEdge: 1\nPSFileVersion: 1\nShaderFile: \nShaderTex: \n\
             PSConstCount: 0\nChannelCount: 1\nChannel: 0\nBoneNum: 1\nBip01\nChannelCount: 0\nCoGfxNum: 0\n\
             ComActCount: 1\n",
        );
        text += &"AudioEventGroupEnable: 1\n".repeat(11);
        text += "ParticleBonesCount: 1\nBip01\nCombineActName: 站立\nLoopCount: -1\nRankCount: 1\n\
                 Channel: 0, Rank: 2\nEventChannel: 0\nPlaySpeed: 1.000000\nStopChildAct: 0\nResetMtl: 1\n\
                 BaseActCount: 1\nBaseActName: stand\nActStartTime: 0\nLoopMinNum: 1\nLoopMaxNum: 3\n";
        text += &format!("EventCount: {}\n", events.len());
        text.extend(events.iter().copied());
        text += "ScriptCount: 1\nid: 2\nScriptLines: 1\nYWJj\nAddiSkinCount: 0\nChildCount: 0\n\
                 PhysFileName: \nECMHookCount: 0\n";
        encode_gbk(&text.replace('\n', "\r\n")).unwrap()
    }

    const GFX: &str = "EventType: 100\nStartTime: 0\nTimeSpan: -1\nOnce: 0\nFxFileNum: 1\nFxFilePath: a.gfx\n\
        HookName: HH\nHookOffset: 0.000000, 1.500000, 0.000000\nHookYaw: 0.000000\nHookPitch: 0.000000\n\
        HookRot: 0.000000\nBindParent: 1\nFadeOut: 1000\nUseModelAlpha: 0\nCustomPath: 0\nCustomData: 0\n\
        GfxScale: 1.000000\nGfxAlpha: 1.000000\nGfxSpeed: 1.000000\nGfxOuterPath: 0\nGfxRelToECM: 0\n\
        GfxDelayTime: 0\nGfxRotWithModel: 1\nGfxUseFixedPoint: 1\nGfxParamCount: 1\nParamEleName: e\n\
        ParamId: 0\nParamDataType: 1\nParamDataIsCmd: 0\nParamDataHook: h\n";
    const SOUND: &str = "EventType: 101\nStartTime: 0\nTimeSpan: -1\nOnce: 0\nFxFileNum: 2\nFxFilePath: a.wav\n\
        FxFilePath: b.wav\nHookName: \nHookOffset: 0.000000, 0.000000, 0.000000\nHookYaw: 0.000000\n\
        HookPitch: 0.000000\nHookRot: 0.000000\nBindParent: 0\nFadeOut: 300\nUseModelAlpha: 0\nCustomPath: 0\n\
        CustomData: 0\nSoundVer: 7\nForce2D: 0\nIsLoop: 1\nVolMin: 80\nVolMax: 90\nAbsoluteVolume: 0\n\
        PitchMin: 0.000000\nPitchMax: 2.000000\nMinDist: 8.000000\nMaxDist: 40.000000\nFixSpeed: 0\n\
        SilentHeader: 0\nPercentStart: 0.500000\nGroup: 0\n";
    const BONE_SCALE: &str = "EventType: 107\nStartTime: 0\nTimeSpan: -1\nOnce: 0\nNum: 1\nName: Bip01\n\
        SclParam: 1 1.000000 1\nSclDest: 0.300000 1.000000 2000\nUse File Scale: 0\n";

    fn lines(data: &[u8]) -> Vec<String> {
        decode_gbk(data).unwrap().lines().map(Into::into).collect()
    }

    fn lost(file: &Downgraded) -> Vec<(&str, &str)> {
        file.lost
            .iter()
            .map(|l| (l.field.as_str(), l.value.as_str()))
            .collect()
    }

    #[test]
    fn writes_the_same_file_in_its_own_version() {
        let text = decode_gbk(&model(&[GFX, SOUND, BONE_SCALE])).unwrap();
        let (model, rest) = EcmModel::read(Lines::with_hidden(&text)).unwrap();
        let (written, lost) = write(&model, &rest, model.version);
        assert_eq!(written, text);
        assert!(lost.is_empty());
    }

    #[test]
    fn leaves_out_only_lines_that_the_older_version_lacks() {
        let source = model(&[GFX, SOUND, BONE_SCALE]);
        let file = downgrade(&source, 67).unwrap();

        let gone = [
            "AudioEventGroupEnable",
            "GfxUseFixedPoint",
            "PercentStart",
            "Group",
        ];
        let mut expected: Vec<String> = lines(&source)
            .into_iter()
            .filter(|l| !gone.contains(&l.split(':').next().unwrap()))
            .map(|l| match l.as_str() {
                "MOXTVersion: 71" => "MOXTVersion: 67".into(),
                "SoundVer: 7" => "SoundVer: 5".into(),
                _ => l,
            })
            .collect();
        let bones = expected
            .iter()
            .position(|l| l.starts_with("ParticleBonesCount"))
            .unwrap();
        expected.drain(bones..bones + 2);
        assert_eq!(lines(&file.data), expected);
        assert_eq!(
            lost(&file),
            [
                ("ParticleBonesCount", "1"),
                ("combine_actions[0].events[0].GfxUseFixedPoint", "1"),
                ("combine_actions[0].events[1].PercentStart", "0.500000"),
            ]
        );
    }

    #[test]
    fn converts_fields_that_were_different_in_old_versions() {
        let file = downgrade(&model(&[GFX, SOUND, BONE_SCALE]), 49).unwrap();
        let model = EcmModel::parse(&file.data).unwrap();
        assert_eq!(model.version, 49);
        let events = &model.combine_actions[0].events;
        let types: Vec<_> = events.iter().map(|e| e.event_type).collect();
        assert_eq!(types, [100, 101]);
        assert_eq!(events[1].fx_file_path, "a.wav");
        assert_eq!(events[1].volume, Some(90));
        assert_eq!(events[1].max_dist, Some(40.0));
        let text = lines(&file.data);
        assert_eq!(text.iter().filter(|l| *l == "FadeOut: 1").count(), 2);
        assert!(text.contains(&"SoundVer: 1".into()));
        assert_eq!(
            lost(&file)[2..],
            [
                ("combine_actions[0].events[1].FxFilePath", "b.wav"),
                ("combine_actions[0].events[1].FadeOut", "300"),
                ("combine_actions[0].events[1].VolMin", "80"),
                ("combine_actions[0].events[1].PitchMax", "2.000000"),
                ("combine_actions[0].events[1].PercentStart", "0.500000"),
                ("combine_actions[0].events[2].EventType", "107"),
            ]
        );
    }

    #[test]
    fn leaves_out_persistent_events_of_unknown_types() {
        let text = decode_gbk(&model(&[])).unwrap();
        let (before, after) = text.split_once("CombineActName").unwrap();
        let before = before.replace("CoGfxNum: 0", "CoGfxNum: 1");
        let event = BONE_SCALE.replace('\n', "\r\n");
        let source = encode_gbk(&format!("{before}{event}CombineActName{after}")).unwrap();

        let file = downgrade(&source, 55).unwrap();
        assert!(lines(&file.data).contains(&"CoGfxNum: 0".into()));
        assert!(lost(&file).contains(&("co_gfx[0].EventType", "107")));
        let model = EcmModel::parse(&file.data).unwrap();
        assert_eq!(model.combine_actions.len(), 1);
    }

    #[test]
    fn custom_path_is_in_files_since_v58() {
        for (version, count) in [(57, 0), (58, 1)] {
            let file = downgrade(&model(&[GFX]), version).unwrap();
            let text = lines(&file.data);
            let found = text.iter().filter(|l| l.starts_with("CustomPath"));
            assert_eq!(found.count(), count);
            let model = EcmModel::parse(&file.data).unwrap();
            assert_eq!(model.combine_actions[0].events[0].gfx_scale, Some(1.0));
        }
    }

    #[test]
    fn leaves_files_that_are_not_newer() {
        let old = b"Version: 21\nanything";
        for version in [21, 67] {
            let file = downgrade(old, version).unwrap();
            assert_eq!(file.data, old);
            assert!(file.lost.is_empty());
        }
    }

    #[test]
    fn refuses_what_it_cannot_convert() {
        let error = |data: &[u8], version| downgrade(data, version).unwrap_err().to_string();
        assert!(error(&model(&[]), 41).contains("the oldest one is 42"));
        let unknown = "EventType: 109\nStartTime: 0\nTimeSpan: -1\nOnce: 0\n";
        assert!(error(&model(&[unknown]), 67).contains("Unknown event type 109"));
        let mut tail = model(&[]);
        tail.extend(b"NewField: 1\r\n");
        assert!(error(&tail, 67).contains("NewField: 1"));
    }
}
