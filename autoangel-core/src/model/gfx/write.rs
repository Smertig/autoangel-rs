use super::hlsl_shader::HLSL_SINCE;
use super::{
    ElementBody, ElementRest, Emitter, EmitterShape, FloatValueTrans, GfxEffect, GfxElement,
    GfxElementType, GfxPixelShader, GfxRest, GridVertex, KeyPoint, KeyPointSet, KpController,
    KpCtrlBody, LightningFields, NoiseCtrl, SoundAudioEvent, SoundParamInfo, TrailPerturbSpreading,
};
use crate::model::text_reader::LineValue;
use crate::model::text_writer::{Downgraded, LostField, TextWriter, downgrade_text};
use eyre::Result;

/// Older versions differ in more fields than `write` knows.
const MIN_VERSION: u32 = 58;

/// Convert a GFX file to an older version, for a client that cannot read the
/// version it has. A file that is not newer than `version` stays as it is.
pub fn downgrade(data: &[u8], version: u32) -> Result<Downgraded> {
    downgrade_text(data, version, MIN_VERSION, |lines| {
        let (effect, rest) = GfxEffect::read(lines)?;
        Ok(write(&effect, &rest, version))
    })
}

fn write(effect: &GfxEffect, rest: &GfxRest, version: u32) -> (String, Vec<LostField>) {
    let mut w = TextWriter::new(version);
    w.field(rest.version_key, &version.to_string());
    w.hidden(&rest.angelica);
    w.field("DedaultScale", &effect.default_scale); // engine typo — intentional
    w.field("PlaySpeed", &effect.play_speed);
    w.field("DefaultAlpha", &effect.default_alpha);
    w.hidden(&rest.raytrace);
    w.field("FaceToViewer", &effect.face_to_viewer);
    w.field("FadeByDist", &effect.fade_by_dist);
    w.field("FadeStart", &effect.fade_start);
    w.field("FadeEnd", &effect.fade_end);
    w.field("Vec", &effect.aabb_min.unwrap_or_default());
    w.field("Vec", &effect.aabb_max.unwrap_or_default());
    w.field("UseAABB", &effect.use_aabb);
    w.hidden(&rest.scene);

    let fits = |e: &&GfxElement| version >= element_since(e);
    w.count(
        "GFXELEMENTCOUNT",
        effect.elements.iter().filter(fits).count(),
    );
    for (i, (element, rest)) in effect.elements.iter().zip(&rest.elements).enumerate() {
        write_element(&mut w.item("elements", i), element, rest);
    }
    w.finish()
}

/// The first version that can have an element, as the engine sources say, or
/// else the oldest one where we have seen it.
fn element_since(element: &GfxElement) -> u32 {
    match GfxElementType::from_id(element.type_id) {
        GfxElementType::LightningEx => 67,
        GfxElementType::GridDecal3D => 59,
        GfxElementType::GridDecal2D => 73, // seen
        GfxElementType::EcModel => 83,
        GfxElementType::Ribbon => 103, // seen; not every engine of v103 has it
        _ => 0,
    }
}

fn write_element(w: &mut TextWriter, element: &GfxElement, rest: &ElementRest) {
    if w.version() < element_since(element) {
        w.lose("GFXELEMENTID", element.type_id.to_string());
        return;
    }
    w.field("GFXELEMENTID", &(element.type_id as i32));
    w.field("Name", &element.name);
    w.field("SrcBlend", &element.src_blend);
    w.field("DestBlend", &element.dest_blend);
    w.field("RepeatCount", &element.repeat_count);
    w.field("RepeatDelay", &element.repeat_delay);
    w.field("TexFile", &element.tex_file);
    w.field("BindEle", &element.bind_ele);
    write_working_since(w, 76, "ZEnable", element.z_enable, 1);
    w.hidden(&rest.ground);
    w.field("TexRow", &element.tex_row);
    w.field("TexCol", &element.tex_col);
    w.field("TexInterval", &element.tex_interval);
    w.field("Priority", &element.priority);
    w.field("IsDummy", &element.is_dummy);
    w.field("DummyEle", &element.dummy_ele);
    let is_trail = matches!(element.body, ElementBody::Trail { .. });
    write_working_since(w, if is_trail { 80 } else { 0 }, "Warp", element.warp, 0);
    w.field("TileMode", &element.tile_mode);
    w.field("TexSpeed", &element.tex_speed.0);
    w.field("TexSpeed", &element.tex_speed.1);
    // Decals laid on surfaces could not turn their texture at first.
    let on_surface = matches!(
        element.body,
        ElementBody::Decal {
            match_surface: Some(true),
            ..
        }
    );
    let uv_since = if on_surface { 90 } else { 0 };
    write_working_since(w, uv_since, "UReverse", element.u_reverse, 0);
    write_working_since(w, uv_since, "VReverse", element.v_reverse, 0);
    write_working_since(w, uv_since, "UVExchg", element.uv_exchg, 0);
    w.field("RenderLayer", &element.render_layer);
    w.hidden(&rest.texture);
    write_pixel_shader(w, element.pixel_shader.as_ref());
    w.hidden(&rest.shader);
    if let Some(shader) = &element.hlsl_shader
        && w.version() < HLSL_SINCE
    {
        w.lose("shaderFile", shader.path.clone());
    }

    write_body(w, &element.body, rest);
    if matches!(element.body, ElementBody::Particle { .. }) {
        write_controllers(w, "AffectorCount", "affectors", &element.affectors);
    }
    if let Some(key_points) = &element.key_point_set {
        write_key_point_set(w, key_points);
    }
}

/// Field that older versions have, too, but the engine takes `default` for it
/// there whatever the file says.
fn write_working_since(w: &mut TextWriter, since: u32, key: &str, value: i32, default: i32) {
    if w.version() >= since {
        w.field(key, &value);
        return;
    }
    w.field(key, &default);
    if value != default {
        w.lose(key, value.to_string());
    }
}

/// Colors are signed in the file, except for those of grids.
fn write_color(w: &mut TextWriter, key: &str, color: u32) {
    w.field(key, &(color as i32));
}

fn write_pixel_shader(w: &mut TextWriter, shader: Option<&GfxPixelShader>) {
    let (path, texture, consts) = match shader {
        Some(shader) => (&*shader.path, &*shader.texture, &*shader.consts),
        None => ("", "", &[][..]),
    };
    if w.version() >= 95 {
        w.field("PSFileVersion", &1);
    }
    w.since(91, "ShaderFile", &path.to_string(), String::new());
    w.since(91, "ShaderTex", &texture.to_string(), String::new());
    w.since(91, "PSConstCount", &(consts.len() as i32), 0);
    if w.version() < 91 {
        return;
    }
    for (i, value) in consts.iter().enumerate() {
        let w = &mut w.item("consts", i);
        w.field("PSConstIndex", &value.index);
        w.field("PSConstValue", &value.init_value);
        w.since(93, "PSLoopCount", &value.loop_count, 1);
        w.count("PSTargetCount", value.targets.len());
        for target in &value.targets {
            w.field("PSInterval", &target.interval);
            // Older versions take any negative one for zero.
            if w.version() < 93 && target.interval < 0 {
                w.lose("PSInterval", target.interval.to_string());
            }
            w.field("PSConstValue", &target.value);
        }
    }
}

fn write_body(w: &mut TextWriter, body: &ElementBody, rest: &ElementRest) {
    match body {
        ElementBody::Unknown { lines } => {
            for line in lines {
                w.raw_line(line);
            }
        }
        ElementBody::Decal {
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
        } => {
            w.field("Width", width);
            w.field("Height", height);
            w.field("RotFromView", rot_from_view);
            w.some("GrndNormOnly", grnd_norm_only);
            write_scale_and_origin(w, no_scale, org_pt);
            w.some("ZOffset", z_offset);
            w.some("MatchSurface", match_surface);
            w.since_some(86, "SurfaceUseParentDir", surface_use_parent_dir, false);
            w.some("MaxExtent", max_extent);
            w.since_some(61, "YawEffect", yaw_effect, false);
            w.since_some(115, "ScreenSpace", screen_space, false);
        }
        ElementBody::Trail {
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
        } => {
            w.field("OrgPos1", org_pos1);
            w.field("OrgPos2", org_pos2);
            w.field("EnableMat", enable_mat);
            w.field("EnableOrgPos1", enable_org_pos1);
            w.field("EnableOrgPos2", enable_org_pos2);
            w.field("SegLife", seg_life);
            w.some("Bind", bind);
            w.since_some(87, "Spline", spline, 0);
            // Almost every file has 5, so we take it for what was before.
            w.since_some(111, "SampleFreq", sample_freq, 5);
            w.since_some(122, "PerturbMode", perturb_mode, 0);
            if let Some(perturb) = trail_perturb
                && w.version() >= 122
            {
                write_trail_perturb(w, perturb);
            }
            w.since_some(123, "FaceCamera", face_camera, false);
        }
        ElementBody::Light {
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
        } => {
            w.field("LightType", light_type);
            write_color(w, "Diffuse", *diffuse);
            write_color(w, "Specular", *specular);
            write_color(w, "Ambient", *ambient);
            w.field("Position", position);
            w.field("Direction", direction);
            w.field("Range", range);
            w.field("FallOff", falloff);
            for attenuation in [attenuation0, attenuation1, attenuation2] {
                w.field("Attenuation0", attenuation); // engine typo — intentional
            }
            w.field("Theta", theta);
            w.field("Phi", phi);
            w.since_some(119, "InnerUse", inner_use, false);
        }
        ElementBody::Ring {
            radius,
            height,
            pitch,
            sects,
            no_rad_scale,
            no_hei_scale,
            org_at_center,
        } => {
            w.field("Radius", radius);
            w.field("Height", height);
            w.field("Pitch", pitch);
            w.some("Sects", sects);
            w.some("NoRadScale", no_rad_scale);
            w.some("NoHeiScale", no_hei_scale);
            w.some("OrgAtCenter", org_at_center);
        }
        ElementBody::Model {
            model_path,
            model_act_name,
            loops,
            alpha_cmp,
            write_z,
            use_3d_cam,
            facing_dir,
        } => {
            w.field("ModelPath", model_path);
            w.some("ModelActName", model_act_name);
            w.some("Loops", loops);
            w.some("AlphaCmp", alpha_cmp);
            w.some("WriteZ", write_z);
            w.since_some(77, "Use3DCam", use_3d_cam, false);
            w.since_some(99, "FacingDir", facing_dir, false);
        }
        ElementBody::Container {
            gfx_path,
            out_color,
            loop_flag,
            play_speed,
            dummy_use_g_scale,
        } => {
            w.field("GfxPath", gfx_path);
            w.some("OutColor", out_color);
            w.some("LoopFlag", loop_flag);
            w.since_some(78, "PlaySpeed", play_speed, 1.0);
            w.since_some(94, "DummyUseGScale", dummy_use_g_scale, false);
        }
        ElementBody::EcModel {
            ecm_path,
            act_name,
            use_caster_skin,
            loader_type,
            user_cmd,
        } => {
            w.field("ECMPath", ecm_path);
            w.field("ECMActName", act_name);
            if w.version() < 85 {
                let caster_skin = use_caster_skin.unwrap_or(*loader_type == Some(1));
                w.field("UseCasterSki", &caster_skin);
                if let Some(loader @ 2..) = loader_type {
                    w.lose("LDType", loader.to_string());
                }
            } else {
                w.field("LDType", &loader_type.unwrap_or(0));
            }
            w.since_some(85, "UsrCmd", user_cmd, String::new());
        }
        ElementBody::Particle {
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
        } => {
            w.field("Quota", quota);
            w.field("ParticleWidth", particle_width);
            w.field("ParticleHeight", particle_height);
            w.field("3DParticle", three_d_particle);
            w.field("Facing", facing);
            w.some("ScaleNoOff", scale_no_off);
            write_scale_and_origin(w, no_scale, org_pt);
            w.since_some(72, "IsUseParUV", is_use_par_uv, false);
            w.since_some(79, "IsStartOnGrnd", is_start_on_grnd, false);
            w.since_some(92, "StopEmitWhenFade", stop_emit_when_fade, false);
            w.since_some(99, "InitRandomTexture", init_random_texture, false);
            w.since_some(108, "ZOffset", z_offset, 0.0);
            write_emitter(w, emitter);
        }
        ElementBody::GridDecal3D {
            w_number,
            h_number,
            vertices,
            grid_size,
            z_offset,
            animation_keys: _, // in `rest` as it is in the file
            aff_by_scl,
            rot_from_view,
            offset_height,
            always_on_ground,
        } => {
            w.field("wNumber", w_number);
            w.field("hNumber", h_number);
            for GridVertex { pos, color } in vertices {
                w.raw_line(&pos.map(|v| v.to_line_value()).join(" "));
                w.field("dwColor", &format!("{color:x}"));
            }
            w.field("fGridSize", grid_size);
            w.since_some(60, "fZOffset", z_offset, 0.0);
            w.hidden(&rest.grid_animation);
            w.since_some(100, "AffByScl", aff_by_scl, false);
            w.since_some(100, "RotFromView", rot_from_view, false);
            w.since_some(101, "fOffsetHeight", offset_height, 0.1);
            w.since_some(114, "bAlwaysOnGround", always_on_ground, false);
        }
        ElementBody::Lightning { fields } => write_lightning(w, fields),
        ElementBody::LtnBolt {
            deviation,
            step_min,
            step_max,
            width_start,
            width_end,
            alpha_start,
            alpha_end,
            stroke_amp,
            max_steps,
            max_branches,
            interval,
            per_bolts,
            circles,
        } => {
            w.field("Deviation", deviation);
            w.field("StepMin", step_min);
            w.field("StepMax", step_max);
            w.field("WidthStart", width_start);
            w.field("WidthEnd", width_end);
            w.field("AlphaStart", alpha_start);
            w.field("AlphaEnd", alpha_end);
            w.field("StrokeAmp", stroke_amp);
            w.field("MaxSteps", max_steps);
            w.field("MaxBranches", max_branches);
            w.field("Interval", interval);
            w.field("PerBolts", per_bolts);
            w.field("Circles", circles);
        }
        ElementBody::LightningEx {
            fields,
            is_append,
            render_side,
            is_tail_disappear,
            verts_life,
            is_tail_fadeout,
        } => {
            write_lightning(w, fields);
            w.since_some(67, "isappend", is_append, true);
            w.since_some(67, "renderside", render_side, 0);
            w.since_some(68, "istaildisappear", is_tail_disappear, true);
            w.since_some(68, "vertslife", verts_life, 1000);
            w.since_some(69, "tailfadeout", is_tail_fadeout, false);
        }
        ElementBody::Sound {
            paths,
            param_info,
            audio_event,
        } => {
            if w.version() >= 88 {
                w.count("PathNum", paths.len());
                for path in paths {
                    w.field("Path", path);
                }
            } else {
                w.field("Path", &paths.first().cloned().unwrap_or_default());
                for path in paths.iter().skip(1) {
                    w.lose("Path", path.clone());
                }
            }
            write_sound_params(w, param_info);
            if let Some(event) = audio_event {
                write_audio_event(w, event);
            }
        }
    }
}

/// Two fields that each have a line for the width and one for the height.
fn write_scale_and_origin(
    w: &mut TextWriter,
    no_scale: &Option<(bool, bool)>,
    org_pt: &Option<(f32, f32)>,
) {
    let (width, height) = no_scale.unwrap_or_default();
    w.field("NoScale", &width);
    w.field("NoScale", &height);
    let (width, height) = org_pt.unwrap_or((0.5, 0.5));
    w.field("OrgPt", &width);
    w.field("OrgPt", &height);
}

fn write_trail_perturb(w: &mut TextWriter, perturb: &TrailPerturbSpreading) {
    w.field("DisappearSpeed", &perturb.disappear_speed);
    w.field("SpreadSpeed", &perturb.spread_speed);
    w.field("SpreadSegCount", &perturb.spread_seg_count);
    w.field("SpreadAcceleration", &perturb.spread_acceleration);
    w.field("SpreadDirRangeMin", &perturb.spread_dir_min);
    w.field("SpreadDirRangeMax", &perturb.spread_dir_max);
    w.field("DisappearAcceleration", &perturb.disappear_acceleration);
    w.field("SpreadDelay", &perturb.spread_delay);
    w.field("DisappearDelay", &perturb.disappear_delay);
}

fn write_emitter(w: &mut TextWriter, emitter: &Emitter) {
    w.field("EmissionRate", &emitter.emission_rate);
    w.field("Angle", &emitter.angle);
    w.field("Speed", &emitter.speed);
    w.some("ParAcc", &emitter.par_acc);
    w.field("AccDir", &emitter.acc_dir);
    w.field("Acc", &emitter.acc);
    w.field("TTL", &emitter.ttl);
    write_color(w, "ColorMin", emitter.color_min);
    write_color(w, "ColorMax", emitter.color_max);
    w.field("ScaleMin", &emitter.scale_min);
    w.field("ScaleMax", &emitter.scale_max);
    w.some("RotMin", &emitter.rot_min);
    w.some("RotMax", &emitter.rot_max);
    w.field("IsSurface", &emitter.is_surface);
    w.field("IsBind", &emitter.is_bind);
    w.some("IsDrag", &emitter.is_drag);
    w.some("DragPow", &emitter.drag_pow);
    w.since_some(62, "ParIniDir", &emitter.par_ini_dir, [0.0; 3]);
    w.since_some(70, "IsUseHSVInterp", &emitter.is_use_hsv_interp, false);

    match &emitter.shape {
        EmitterShape::Point {} => {}
        EmitterShape::Box { area_size } => w.field("AreaSize", area_size),
        EmitterShape::Ellipsoid {
            area_size,
            is_avg_gen,
            alpha_seg,
            beta_seg,
        } => {
            w.field("AreaSize", area_size);
            write_even_generation(w, 71, is_avg_gen, alpha_seg, beta_seg);
        }
        EmitterShape::Cylinder {
            area_size,
            is_avg_gen,
            alpha_seg,
            beta_seg,
        } => {
            w.field("AreaSize", area_size);
            write_even_generation(w, 99, is_avg_gen, alpha_seg, beta_seg);
        }
        EmitterShape::MultiPlane { raw_lines } => {
            for line in raw_lines {
                w.raw_line(line);
            }
        }
        EmitterShape::Curve {
            radius,
            is_avg_gen,
            avg_gen_seg,
            is_avg_gen_seq,
            key_point,
        } => {
            w.field("Radius", radius);
            w.since_some(66, "IsAvgGen", is_avg_gen, false);
            if w.version() >= 66 || *is_avg_gen == Some(true) {
                w.since_some(66, "AvgGenSeg", avg_gen_seg, 0);
                w.since_some(66, "IsAvgGenSeq", is_avg_gen_seq, true);
            }
            write_key_point(w, key_point);
        }
    }
}

fn write_even_generation(
    w: &mut TextWriter,
    since: u32,
    is_avg_gen: &Option<bool>,
    alpha_seg: &Option<i32>,
    beta_seg: &Option<i32>,
) {
    w.since_some(since, "IsAvgGen", is_avg_gen, false);
    if w.version() < since && *is_avg_gen != Some(true) {
        return; // the numbers of segments do nothing
    }
    w.since_some(since, "AlphaSeg", alpha_seg, 10);
    w.since_some(since, "BetaSeg", beta_seg, 10);
}

fn write_noise(w: &mut TextWriter, noise: &NoiseCtrl) {
    w.field("BufLen", &noise.buf_len);
    w.field("Amplitude", &noise.amplitude);
    w.field("WaveLen", &noise.wave_len);
    w.field("Persistence", &noise.persistence);
    w.field("OctaveNum", &noise.octave_num);
}

fn write_lightning(w: &mut TextWriter, fields: &LightningFields) {
    write_noise(w, &fields.noise_ctrl);
    w.field("StartPos", &fields.start_pos);
    w.field("EndPos", &fields.end_pos);
    w.field("Segs", &fields.segs);
    w.field("LightNum", &fields.light_num);
    w.field("WaveLen", &fields.wave_len);
    w.field("Interval", &fields.interval);
    w.field("Width", &fields.width_start);
    w.field("Width", &fields.width_end);
    w.some("Alpha", &fields.alpha_start);
    w.some("Alpha", &fields.alpha_end);
    w.some("Width", &fields.width_mid);
    w.some("Alpha", &fields.alpha_mid);
    write_amplitude(w, fields);
    w.field("Pos1Enable", &fields.pos1_enable);
    w.field("Pos2Enable", &fields.pos2_enable);
    w.some("UseNormal", &fields.use_normal);
    w.some("Normal", &fields.normal);
    w.since_some(73, "Filter", &fields.filter_type, 1);
    w.since_some(102, "WaveMoving", &fields.wave_moving, false);
    w.since_some(102, "WaveMovingSpeed", &fields.wave_moving_speed, 1.0);
    w.since_some(102, "FixWaveLength", &fields.fix_wave_length, false);
    w.since_some(102, "NumWaves", &fields.num_waves, 5.0);
}

/// Since v102 it changes over time; before, it is one number.
fn write_amplitude(w: &mut TextWriter, fields: &LightningFields) {
    let Some(track) = &fields.amplitude_trans else {
        w.field("Amplitude", &fields.amplitude.unwrap_or(0.0));
        return;
    };
    let FloatValueTrans {
        dest_num,
        start_time,
        dest_values,
        trans_times,
    } = track;
    if w.version() < 102 {
        w.field("Amplitude", &dest_values[0]);
        if dest_values.iter().any(|v| *v != dest_values[0]) {
            w.lose("DestNum", dest_num.to_string());
        }
        return;
    }
    w.field("DestNum", dest_num);
    w.field("StartTime", start_time);
    for value in dest_values {
        w.field("DestVal", value);
    }
    for time in trans_times {
        w.field("TransTime", time);
    }
}

fn write_sound_params(w: &mut TextWriter, sound: &SoundParamInfo) {
    // The newest version of the sound in the files of each version that we have
    // seen, or an older one: the engine reads any that is not newer than its own.
    let newest = match w.version() {
        ..89 => 1,
        89..100 => 2,
        100 => 4,
        101..124 => 5,
        124.. => 7,
    };
    let version = sound.sound_ver.min(newest);
    w.field("SoundVer", &version);
    if version != 0 {
        w.field("Force2D", &sound.force_2d);
    }
    w.field("IsLoop", &sound.is_loop);
    let (min, max) = (sound.volume_min as i32, sound.volume_max as i32);
    if version >= 2 {
        w.field("VolMin", &min);
        w.field("VolMax", &max);
    } else {
        w.field("Volume", &max);
        if min != max {
            w.lose("VolMin", min.to_string());
        }
    }

    write_sound_field(
        w,
        version >= 4,
        "AbsoluteVolume",
        &sound.absolute_volume,
        false,
    );
    write_sound_field(w, version >= 2, "PitchMin", &sound.pitch_min, 0.0);
    write_sound_field(w, version >= 2, "PitchMax", &sound.pitch_max, 0.0);
    w.field("MinDist", &sound.min_dist);
    w.field("MaxDist", &sound.max_dist);
    write_sound_field(w, version >= 3, "FixSpeed", &sound.fix_speed, false);
    write_sound_field(w, version >= 5, "SilentHeader", &sound.silent_header, 0);
    write_sound_field(w, version >= 6, "PercentStart", &sound.percent_start, 1.0);
    write_sound_field(w, version >= 7, "Group", &sound.group, 0);
}

/// `TextWriter::since_some` for a field that depends on the version of the
/// sound and not of the file.
fn write_sound_field<T: LineValue + PartialEq>(
    w: &mut TextWriter,
    fits: bool,
    key: &str,
    value: &Option<T>,
    default: T,
) {
    if fits {
        w.some(key, value);
    } else if let Some(value) = value
        && *value != default
    {
        w.lose(key, value.to_line_value());
    }
}

fn write_audio_event(w: &mut TextWriter, event: &SoundAudioEvent) {
    w.since(96, "Path", &event.event_path, String::new());
    if w.version() >= 96 {
        w.field("UseCustom", &event.use_custom);
        w.field("MinDist", &event.min_dist);
        w.field("MaxDist", &event.max_dist);
    }
}

fn write_key_point_set(w: &mut TextWriter, set: &KeyPointSet) {
    w.field("StartTime", &set.start_time);
    w.count("KEYPOINTCOUNT", set.keypoints.len());
    for (i, key_point) in set.keypoints.iter().enumerate() {
        write_key_point(&mut w.item("keypoints", i), key_point);
    }
}

fn write_key_point(w: &mut TextWriter, key_point: &KeyPoint) {
    w.field("InterpolateMode", &key_point.interpolate_mode);
    w.field("TimeSpan", &key_point.time_span);
    w.field("Position", &key_point.position);
    write_color(w, "Color", key_point.color);
    w.field("Scale", &key_point.scale);
    w.field("Direction", &key_point.direction);
    w.field("Rad_2D", &key_point.rad_2d);
    write_controllers(w, "CtrlMethodCount", "controllers", &key_point.controllers);
}

/// The first version that can have a controller.
fn controller_since(controller: &KpController) -> u32 {
    match controller.body {
        // Type 113, which only files of this version have.
        KpCtrlBody::Unknown { .. } => 124,
        _ => 0,
    }
}

fn write_controllers(
    w: &mut TextWriter,
    count_key: &str,
    list: &'static str,
    controllers: &[KpController],
) {
    let fits = |c: &&KpController| w.version() >= controller_since(c);
    let count = controllers.iter().filter(fits).count();
    w.count(count_key, count);
    for (i, controller) in controllers.iter().enumerate() {
        write_controller(&mut w.item(list, i), controller);
    }
}

fn write_controller(w: &mut TextWriter, controller: &KpController) {
    let ctrl_type = match &controller.body {
        KpCtrlBody::Move { .. } => 100,
        KpCtrlBody::Rot { .. } => 101,
        KpCtrlBody::RotAxis { .. } => 102,
        KpCtrlBody::Revol { .. } => 103,
        KpCtrlBody::CentriMove { .. } => 104,
        KpCtrlBody::Color { .. } => 105,
        KpCtrlBody::Scale { .. } => 106,
        KpCtrlBody::ClNoise { .. } => 107,
        KpCtrlBody::ClTrans { .. } => 108,
        KpCtrlBody::ScaNoise { .. } => 109,
        KpCtrlBody::CurveMove { .. } => 110,
        KpCtrlBody::ScaleTrans { .. } => 111,
        KpCtrlBody::NoiseBase { .. } => 112,
        KpCtrlBody::Unknown { ctrl_type, .. } => *ctrl_type,
    };
    if w.version() < controller_since(controller) {
        w.lose("CtrlType", ctrl_type.to_string());
        return;
    }
    w.field("CtrlType", &ctrl_type);
    w.some("StartTime", &controller.start_time);
    w.some("EndTime", &controller.end_time);
    match &controller.body {
        KpCtrlBody::Move { dir, vel, acc } => {
            w.field("Dir", dir);
            w.field("Vel", vel);
            w.field("Acc", acc);
        }
        KpCtrlBody::Rot { vel, acc } => {
            w.field("Vel", vel);
            w.field("Acc", acc);
        }
        KpCtrlBody::RotAxis {
            pos,
            axis,
            vel,
            acc,
        }
        | KpCtrlBody::Revol {
            pos,
            axis,
            vel,
            acc,
        } => {
            w.field("Pos", pos);
            w.field("Axis", axis);
            w.field("Vel", vel);
            w.field("Acc", acc);
        }
        KpCtrlBody::CentriMove { center, vel, acc } => {
            w.field("Pos", center);
            w.field("Vel", vel);
            w.field("Acc", acc);
        }
        KpCtrlBody::Color { color_delta } => {
            w.field("ColorDelta", &color_delta.map(|v| v.to_string()).join(", "));
        }
        KpCtrlBody::Scale {
            scale_delta,
            min_scale,
            max_scale,
        } => w.field("ScaleChage", &[*scale_delta, *min_scale, *max_scale]), // engine typo
        KpCtrlBody::ClNoise { noise, base_color } => {
            write_noise(w, noise);
            write_color(w, "BaseColor", *base_color);
        }
        KpCtrlBody::ClTrans {
            color_origin,
            dest_colors,
            trans_times_ms,
            alpha_only,
        } => {
            write_color(w, "Color", *color_origin);
            w.count("Count", dest_colors.len());
            for (color, time) in dest_colors.iter().zip(trans_times_ms) {
                write_color(w, "Color", *color);
                w.field("TimeSpan", time);
            }
            w.since_some(81, "AlphaOnly", alpha_only, false);
        }
        KpCtrlBody::ScaNoise { noise } | KpCtrlBody::NoiseBase { noise } => write_noise(w, noise),
        KpCtrlBody::CurveMove { calc_dir, vertices } => {
            w.some("CalcDir", calc_dir);
            w.count("Count", vertices.len());
            for pos in vertices {
                w.field("Pos", pos);
            }
        }
        KpCtrlBody::ScaleTrans {
            scale_origin,
            dest_scales,
            trans_times_ms,
        } => {
            w.field("Scale", scale_origin);
            w.count("Count", dest_scales.len());
            for (scale, time) in dest_scales.iter().zip(trans_times_ms) {
                w.field("Scale", scale);
                w.field("TimeSpan", time);
            }
        }
        KpCtrlBody::Unknown { raw_lines, .. } => {
            for line in raw_lines {
                w.raw_line(line);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::include_test_data_bytes;
    use crate::model::common::decode_gbk;
    use crate::model::text_reader::Lines;

    const KEY_POINTS: &str = "StartTime: 0\nKEYPOINTCOUNT: 1\nInterpolateMode: 0\nTimeSpan: -1\n\
        Position: 0.000000, 0.000000, 0.000000\nColor: -1\nScale: 1.000000\n\
        Direction: 0.000000, 0.000000, 0.000000, 1.000000\nRad_2D: 0.000000\nCtrlMethodCount: 0\n";

    /// Effect of v124 whose camera shakes, with the given elements: type, lines
    /// of the HLSL block after its versions, and everything after them.
    fn effect(elements: &[(u32, &str, &str)]) -> Vec<u8> {
        let mut text = String::from(
            "MOXTVersion: 124\nIsAngelica3: 0\nDedaultScale: 1.000000\nPlaySpeed: 1.000000\n\
             DefaultAlpha: 1.000000\nRaytrace: 0\nFaceToViewer: 0\nFadeByDist: 0\n\
             FadeStart: 10.000000\nFadeEnd: 50.000000\nVec: 0.000000, 0.000000, 0.000000\n\
             Vec: 1.000000, 1.000000, 1.000000\nUseAABB: 1\nAccurateAABB: 0\nShakeCam: 1\n\
             CtrlType: 112\nStartTime: 0.000000\nEndTime: 0.500000\nBufLen: 256\n\
             Amplitude: 0.300000\nWaveLen: 1\nPersistence: 0.250000\nOctaveNum: 5\n\
             ShakePeriod: 0\nShakeByDistance: 1\nShakeCamBlur: 0.000000, 0\n\
             ShakeCamPixOff: 0.000000\nShakeCamAttenu: 50.000000\nShakeDamp: 0\n\
             NoChangeDir: 0\n2DRender: 0\n2DBackLayer: 0\nSkipTime: 0\nPhysExist: 0\n",
        );
        text += &format!("GFXELEMENTCOUNT: {}\n", elements.len());
        for (type_id, shader, body) in elements {
            text += &format!(
                "GFXELEMENTID: {type_id}\nName: e\nSrcBlend: 5\nDestBlend: 2\nRepeatCount: 1\n\
                 RepeatDelay: 0\nTexFile: a.dds\nBindEle: \nZEnable: 0\nMatchGrnd: 0\n\
                 GroundHeight: 0\nTexRow: 1\nTexCol: 1\nTexInterval: 50\nPriority: 4\n\
                 IsDummy: 0\nDummyEle: \nWarp: 0\nTileMode: 0\nTexSpeed: 0.000000\n\
                 TexSpeed: 0.000000\nUReverse: 0\nVReverse: 0\nUVExchg: 0\nRenderLayer: 0\n\
                 NoDownSample: 0\nResetLoopEnd: 0\nTexAnimMaxTime: 0\nPSFileVersion: 1\n\
                 ShaderFile: \nShaderTex: \nPSConstCount: 0\nCanDoFadeOut: 1\nSoftEdge: 1\n\
                 UseInnerLight: 0\ngfxEleHLSLInfo version: 1\nHLPixelShader version: 2\n\
                 {shader}AnimationTrack version: 1\nanimatableCount: 0\n\
                 AnimationTrack version: 1\nanimatableCount: 0\n{body}{KEY_POINTS}"
            );
        }
        text.replace('\n', "\r\n").into_bytes()
    }

    const NO_SHADER: &str = "shaderFile: \nsamplerCount: 0\n";
    const SHADER: &str = "shaderFile: fire.hlsl\nsamplerCount: 1\n\
        Sampler name: sBase texFile: gfx\\a.dds\nSampler state: 1, 1, 1, 2, 2, 2\n";
    const TRAIL: &str = "OrgPos1: 0.000000, 0.000000, 0.400000\nOrgPos2: 0.000000, 0.000000, 0.000000\n\
        EnableMat: 0\nEnableOrgPos1: 0\nEnableOrgPos2: 0\nSegLife: 1000\nBind: 0\nSpline: 1\n\
        SampleFreq: 5\nPerturbMode: 1\nDisappearSpeed: 1.000000\nSpreadSpeed: 1.000000\n\
        SpreadSegCount: 2\nSpreadAcceleration: 0.000000\nSpreadDirRangeMin: 0.000000, 0.000000, 0.000000\n\
        SpreadDirRangeMax: 1.000000, 1.000000, 1.000000\nDisappearAcceleration: 0.000000\n\
        SpreadDelay: 0.000000\nDisappearDelay: 0.000000\nFaceCamera: 0\n";
    const SOUND: &str = "PathNum: 2\nPath: a.wav\nPath: b.wav\nSoundVer: 7\nForce2D: 0\nIsLoop: 1\n\
        VolMin: 80\nVolMax: 90\nAbsoluteVolume: 0\nPitchMin: 0.000000\nPitchMax: 0.000000\n\
        MinDist: 5.000000\nMaxDist: 50.000000\nFixSpeed: 0\nSilentHeader: 0\n\
        PercentStart: 1.000000\nGroup: 3\nPath: event:/fire\nUseCustom: 0\nMinDist: 1.000000\n\
        MaxDist: 2.000000\n";
    const LIGHTNING: &str = "BufLen: 256\nAmplitude: 0.500000\nWaveLen: 1\nPersistence: 0.250000\n\
        OctaveNum: 5\nStartPos: 0.000000, 0.000000, 0.000000\nEndPos: 0.000000, 1.000000, 0.000000\n\
        Segs: 20\nLightNum: 1\nWaveLen: 1.000000\nInterval: 50\nWidth: 0.100000\nWidth: 0.100000\n\
        Alpha: 1.000000\nAlpha: 1.000000\nWidth: 0.100000\nAlpha: 1.000000\nDestNum: 1\n\
        StartTime: 0\nDestVal: 0.200000\nDestVal: 0.700000\nTransTime: 100\nPos1Enable: 0\n\
        Pos2Enable: 0\nUseNormal: 0\nNormal: 0.000000, 0.000000, 0.000000\nFilter: 1\n\
        WaveMoving: 0\nWaveMovingSpeed: 1.000000\nFixWaveLength: 0\nNumWaves: 5.000000\n\
        isappend: 1\nrenderside: 0\nistaildisappear: 1\nvertslife: 1000\ntailfadeout: 0\n";
    const MODEL: &str = "ECMPath: a.ecm\nECMActName: stand\nLDType: 1\nUsrCmd: \n";

    fn lines(data: &[u8]) -> Vec<String> {
        decode_gbk(data).unwrap().lines().map(Into::into).collect()
    }

    fn lost(file: &Downgraded) -> Vec<(&str, &str)> {
        file.lost
            .iter()
            .map(|l| (l.field.as_str(), l.value.as_str()))
            .collect()
    }

    fn check_same(data: &[u8]) {
        let text = decode_gbk(data).unwrap();
        let (effect, rest) = GfxEffect::read(Lines::with_hidden(&text)).unwrap();
        let (written, lost) = write(&effect, &rest, effect.version);
        // Some of the fixtures have lines without `\r`.
        for (written, line) in written.lines().zip(text.lines()) {
            assert_eq!(written, line);
        }
        assert_eq!(written.lines().count(), text.lines().count());
        assert!(lost.is_empty());
    }

    #[test]
    fn writes_the_same_file_in_its_own_version() {
        check_same(include_test_data_bytes!("gfx/container_v58.gfx"));
        check_same(include_test_data_bytes!("gfx/decal_v58.gfx"));
        check_same(include_test_data_bytes!("gfx/grid_decal_3d.gfx"));
        check_same(include_test_data_bytes!("gfx/lightning_ex.gfx"));
        check_same(include_test_data_bytes!("gfx/lightning_v58.gfx"));
        check_same(include_test_data_bytes!("gfx/particle_curve_v103.gfx"));
        check_same(include_test_data_bytes!("gfx/particle_cylinder.gfx"));
        check_same(include_test_data_bytes!("gfx/particle_point.gfx"));
        check_same(include_test_data_bytes!("gfx/sound_v58.gfx"));
        check_same(&effect(&[
            (110, SHADER, TRAIL),
            (170, NO_SHADER, SOUND),
            (152, NO_SHADER, LIGHTNING),
            (230, NO_SHADER, MODEL),
        ]));
    }

    #[test]
    fn leaves_out_only_lines_that_the_older_version_lacks() {
        let source = effect(&[(110, SHADER, TRAIL)]);
        let file = downgrade(&source, 103).unwrap();
        let mut expected = lines(&source);
        expected[0] = "MOXTVersion: 103".into();
        let mut cut = |first: &str, last: &str| {
            let start = expected.iter().position(|l| l.starts_with(first)).unwrap();
            let end = expected.iter().rposition(|l| l.starts_with(last)).unwrap();
            expected.drain(start..=end);
        };
        cut("ShakeCamAttenu", "ShakeCamAttenu");
        cut("SkipTime", "SkipTime");
        cut("SoftEdge", "animatableCount");
        cut("SampleFreq", "FaceCamera");
        assert_eq!(lines(&file.data), expected);
        assert_eq!(
            lost(&file),
            [
                ("ShakeCamAttenu", "50.000000"),
                ("elements[0].SoftEdge", "1"),
                ("elements[0].shaderFile", "fire.hlsl"),
                ("elements[0].PerturbMode", "1"),
            ]
        );
    }

    #[test]
    fn converts_fields_that_were_different_in_old_versions() {
        let source = effect(&[
            (170, NO_SHADER, SOUND),
            (152, NO_SHADER, LIGHTNING),
            (230, NO_SHADER, MODEL),
        ]);
        let file = downgrade(&source, 84).unwrap();
        let effect = GfxEffect::parse(&file.data).unwrap();
        let [sound, lightning, model] = &effect.elements[..] else {
            panic!("{} elements", effect.elements.len());
        };
        let ElementBody::Sound {
            paths, param_info, ..
        } = &sound.body
        else {
            panic!("not a sound");
        };
        assert_eq!(paths, &["a.wav"]);
        assert_eq!((param_info.sound_ver, param_info.volume_max), (1, 90));
        let ElementBody::LightningEx { fields, .. } = &lightning.body else {
            panic!("not a lightning");
        };
        assert_eq!(fields.amplitude, Some(0.2));
        let ElementBody::EcModel {
            use_caster_skin, ..
        } = &model.body
        else {
            panic!("not a model");
        };
        assert_eq!(*use_caster_skin, Some(true));
        let lost: Vec<_> = lost(&file)
            .into_iter()
            .filter(|(field, _)| field.starts_with("elements") && !field.ends_with("SoftEdge"))
            .collect();
        assert_eq!(
            lost,
            [
                ("elements[0].Path", "b.wav"),
                ("elements[0].VolMin", "80"),
                ("elements[0].Group", "3"),
                ("elements[0].Path", "event:/fire"),
                ("elements[1].DestNum", "1"),
            ]
        );
    }

    #[test]
    fn leaves_out_elements_and_controllers_of_unknown_types() {
        let jitter = "CtrlType: 113\r\nStartTime: 0.000000\r\nEndTime: -1.000000\r\n\
            JitterPos: 0\r\nJitterVelocity: 0\r\nJitterFactor: 4.000000\r\n";
        let source = String::from_utf8(effect(&[
            (152, NO_SHADER, LIGHTNING),
            (110, NO_SHADER, TRAIL),
        ]))
        .unwrap()
        .replace(
            "CtrlMethodCount: 0\r\n",
            &format!("CtrlMethodCount: 1\r\n{jitter}"),
        );
        check_same(source.as_bytes());

        let file = downgrade(source.as_bytes(), 66).unwrap();
        let effect = GfxEffect::parse(&file.data).unwrap();
        assert_eq!(effect.elements.len(), 1);
        let key_points = effect.elements[0].key_point_set.as_ref().unwrap();
        assert!(key_points.keypoints[0].controllers.is_empty());
        let lost = lost(&file);
        assert!(lost.contains(&("elements[0].GFXELEMENTID", "152")));
        assert!(lost.contains(&("elements[1].keypoints[0].controllers[0].CtrlType", "113")));
        // The engine draws everything of old versions with the test of depth.
        assert!(lost.contains(&("elements[1].ZEnable", "0")));
    }

    #[test]
    fn flags_that_the_engine_ignored_in_old_versions_are_lost() {
        let decal = "Width: 1.000000\nHeight: 1.000000\nRotFromView: 0\nGrndNormOnly: 0\n\
            NoScale: 0\nNoScale: 0\nOrgPt: 0.500000\nOrgPt: 0.500000\nZOffset: 0.000000\n\
            MatchSurface: 1\nSurfaceUseParentDir: 0\nMaxExtent: 1.000000\nYawEffect: 0\n\
            ScreenSpace: 0\n";
        let source = String::from_utf8(effect(&[(100, NO_SHADER, decal)])).unwrap();
        let source = source.replace("UVExchg: 0", "UVExchg: 1");
        for (version, is_lost) in [(90, false), (89, true)] {
            let file = downgrade(source.as_bytes(), version).unwrap();
            let loss = ("elements[0].UVExchg", "1");
            assert_eq!(lost(&file).contains(&loss), is_lost);
        }
    }

    #[test]
    fn grids_are_in_files_since_v59() {
        let grid = "wNumber: 1\nhNumber: 1\n0.000000 0.000000 0.000000\ndwColor: ff00ff\n\
            fGridSize: 1.000000\nfZOffset: 0.000000\nkeyNumber: 0\nAffByScl: 0\nRotFromView: 0\n\
            fOffsetHeight: 0.100000\nbAlwaysOnGround: 0\n";
        let source = effect(&[(210, NO_SHADER, grid)]);
        for (version, count) in [(59, 1), (58, 0)] {
            let file = downgrade(&source, version).unwrap();
            let effect = GfxEffect::parse(&file.data).unwrap();
            assert_eq!(effect.elements.len(), count);
        }
    }

    #[test]
    fn refuses_what_it_cannot_convert() {
        let error = |data: &[u8], version| downgrade(data, version).unwrap_err().to_string();
        let trail = effect(&[(110, NO_SHADER, TRAIL)]);
        assert!(error(&trail, 57).contains("the oldest one is 58"));
        let unknown = effect(&[(999, NO_SHADER, TRAIL)]);
        assert!(error(&unknown, 103).contains("Unknown element type 999"));
        let text = String::from_utf8(trail).unwrap();
        let field = text.replace("OrgPos1", "NewField: 1\r\nOrgPos1");
        assert!(error(field.as_bytes(), 103).contains("Unknown field 'NewField'"));
    }
}
