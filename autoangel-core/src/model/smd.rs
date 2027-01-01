use crate::model::bindable;
use crate::model::bon;
use crate::model::common::{detect_moxb_offset, read_astring, read_binary_version, read_count};
use crate::model::writer::{BinaryWriter, Downgraded, needs_downgrade};
use crate::util::data_source::{DataReader, DataSource};
use eyre::Result;
use macro_rules_attribute::apply;

const MAGIC: u32 = 0x41534D44; // "ASMD"
const HEADER_SIZE: u64 = 84;

/// The newest version where all actions have the frame rate of the skeleton.
/// Older ones do not name the directory of the animations.
const SKELETON_RATE_VERSION: u32 = 8;

#[apply(bindable)]
pub struct SmdModel {
    pub version: u32,
    pub skeleton_path: String,
    pub skin_paths: Vec<String>,
    /// Track set directory name (e.g. "tcks_fallen_general").
    /// Read from file for version >= 8; `None` for older versions.
    pub tcks_dir: Option<String>,
    /// Named animation clips slicing the BON timeline (BON v<6) or referencing
    /// per-action external `.stck` files (SMD v>=7).
    pub actions: Vec<SmdAction>,
}

/// A named animation clip referenced from the SMD action list.
#[apply(bindable)]
pub struct SmdAction {
    pub name: String,
    pub start_frame: f32,
    pub end_frame: f32,
    /// Frame rate stored per-action for SMD v>=9; `None` otherwise.
    pub frame_rate: Option<i32>,
    /// Per-action external `.stck` file name (SMD v>=7); `None` otherwise or
    /// when the file stores an empty string.
    pub tck_file: Option<String>,
}

/// Convert an SMD file to an older version, for a client that cannot read the
/// version it has. A file that is not newer than `version` stays as it is.
///
/// Actions of old versions have no frame rate of their own: the engine takes it
/// from the skeleton. With `skeleton`, the BON file of the model, frames of the
/// actions are counted at its rate, so actions take as long as before. Without
/// it, or if it has no rate, the rates are lost.
pub async fn downgrade<R: DataReader, S: DataReader>(
    data: &DataSource<R>,
    version: u32,
    skeleton: Option<&DataSource<S>>,
) -> Result<Downgraded> {
    let (moxb, source) = read_binary_version(data, MAGIC).await?;
    let bytes = data.to_bytes().await?;
    if !needs_downgrade(source, version, SKELETON_RATE_VERSION)? {
        return Ok(Downgraded::unchanged(bytes));
    }
    if source != 9 {
        eyre::bail!("Unknown SMD version: {source}");
    }
    let skeleton_rate = match skeleton {
        Some(skeleton) => Some(bon::read_anim_fps(skeleton).await?),
        None => None,
    }
    .filter(|rate| *rate > 0);
    let (model, frame_offsets) = SmdModel::read(data).await?;

    let (mut w, mut written) = BinaryWriter::with_header(&bytes, moxb, SKELETON_RATE_VERSION);
    for (i, (action, offset)) in model.actions.iter().zip(frame_offsets).enumerate() {
        let offset = offset as usize;
        w.raw(&bytes[written..offset]);
        written = offset + 12;

        // The engine takes the rate of the skeleton for an action without one.
        let rate = action.frame_rate.filter(|rate| *rate > 0);
        let scale = match (rate, skeleton_rate) {
            (Some(rate), Some(skeleton_rate)) => skeleton_rate as f32 / rate as f32,
            _ => 1.0,
        };
        let mut w = w.item("actions", i);
        w.field("start_frame", &(action.start_frame * scale));
        w.field("end_frame", &(action.end_frame * scale));
        if let (Some(rate), None) = (rate, skeleton_rate) {
            w.lose("frame_rate", rate.to_string());
        }
    }
    w.raw(&bytes[written..]);
    Ok(w.finish())
}

impl SmdModel {
    pub async fn parse<R: DataReader>(data: &DataSource<R>) -> Result<Self> {
        Ok(Self::read(data).await?.0)
    }

    /// Returns also where the frames of every action are in the file.
    async fn read<R: DataReader>(data: &DataSource<R>) -> Result<(Self, Vec<u64>)> {
        let moxb = detect_moxb_offset(data).await?;

        if data.size() < moxb + HEADER_SIZE {
            eyre::bail!(
                "SMD file too small: {} bytes (need at least {})",
                data.size(),
                moxb + HEADER_SIZE
            );
        }

        let magic = data.get(moxb..moxb + 4)?.as_le::<u32>().await?;
        if magic != MAGIC {
            eyre::bail!("Invalid SMD magic: {magic:08X}, expected {MAGIC:08X}");
        }

        let version = data.get(moxb + 4..moxb + 8)?.as_le::<u32>().await?;
        let num_skins = read_count(data, moxb + 8).await?;
        let num_actions = read_count(data, moxb + 12).await?;

        let mut offset = moxb + HEADER_SIZE;

        // Skeleton path
        let view = data.get(offset..)?;
        let (skeleton_path, len) = read_astring(&view).await?;
        offset += len;

        // Skin paths
        let mut skin_paths = Vec::with_capacity(num_skins);
        for _ in 0..num_skins {
            let view = data.get(offset..)?;
            let (path, len) = read_astring(&view).await?;
            skin_paths.push(path);
            offset += len;
        }

        // Physique path (always present after skin paths, skip)
        let view = data.get(offset..)?;
        let (_, len) = read_astring(&view).await?;
        offset += len;

        // Track set directory (version >= 8 stores it explicitly)
        let tcks_dir = if version >= 8 {
            let view = data.get(offset..)?;
            let (dir, len) = read_astring(&view).await?;
            offset += len;
            if dir.is_empty() { None } else { Some(dir) }
        } else {
            None
        };

        // Action list — names + frame ranges. Per-joint payloads in the
        // pre-v6 layout are read for accounting but discarded; the engine
        // itself only consumes the first joint's (start, end) range.
        let mut actions = Vec::with_capacity(num_actions);
        let mut frame_offsets = Vec::with_capacity(num_actions);
        for _ in 0..num_actions {
            let view = data.get(offset..)?;
            let (name, len) = read_astring(&view).await?;
            offset += len;
            frame_offsets.push(offset);

            let (start_frame, end_frame, frame_rate) = match version {
                v if v < 6 => {
                    // FILEACTIONDATA: iActGroup(4), iNumJoint(4), dwFlags(4) = 12 bytes (discarded)
                    let num_joint_act = read_count(data, offset + 4).await?;
                    offset += 12;

                    // FILEJOINTACTION × num_joint_act, 20 bytes each:
                    //   iJoint(4), fStartFrame(4), fEndFrame(4), iNumLoop(4), fSpeedFactor(4)
                    // Engine only consumes the FIRST entry's (start, end) — mirror that.
                    let (s, e) = if num_joint_act >= 1 {
                        let s = data.get(offset + 4..offset + 8)?.as_le::<f32>().await?;
                        let e = data.get(offset + 8..offset + 12)?.as_le::<f32>().await?;
                        offset += 20;
                        offset += (num_joint_act as u64 - 1) * 20;
                        (s, e)
                    } else {
                        (0.0, 0.0)
                    };
                    (s, e, None)
                }
                v if v < 9 => {
                    // FILEACTIONDATA6 (8 bytes)
                    let s = data.get(offset..offset + 4)?.as_le::<f32>().await?;
                    let e = data.get(offset + 4..offset + 8)?.as_le::<f32>().await?;
                    offset += 8;
                    (s, e, None)
                }
                _ => {
                    // FILEACTIONDATA9 (12 bytes): adds per-action frame rate
                    let s = data.get(offset..offset + 4)?.as_le::<f32>().await?;
                    let e = data.get(offset + 4..offset + 8)?.as_le::<f32>().await?;
                    let fps = data.get(offset + 8..offset + 12)?.as_le::<i32>().await?;
                    offset += 12;
                    (s, e, Some(fps))
                }
            };

            let tck_file = if version >= 7 {
                let view = data.get(offset..)?;
                let (s, len) = read_astring(&view).await?;
                offset += len;
                if s.is_empty() { None } else { Some(s) }
            } else {
                None
            };

            actions.push(SmdAction {
                name,
                start_frame,
                end_frame,
                frame_rate,
                tck_file,
            });
        }

        let model = SmdModel {
            version,
            skeleton_path,
            skin_paths,
            tcks_dir,
            actions,
        };
        Ok((model, frame_offsets))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::include_test_data_bytes;

    #[test]
    fn parse_carnivore_plant_smd() {
        let bytes = include_test_data_bytes!("models/carnivore_plant/carnivore_plant.smd");
        let ds = DataSource::from_bytes(bytes.to_vec());
        let smd = pollster::block_on(SmdModel::parse(&ds)).unwrap();
        assert_eq!(smd.version, 5);
        assert_eq!(smd.skin_paths.len(), 1);
        assert!(smd.skeleton_path.ends_with(".bon"));
    }

    #[test]
    fn carnivore_plant_bon_smd_consistency() {
        use crate::model::bon::Skeleton;
        let smd_bytes = include_test_data_bytes!("models/carnivore_plant/carnivore_plant.smd");
        let bon_bytes = include_test_data_bytes!("models/carnivore_plant/花苞食人花_b.bon");
        let smd = pollster::block_on(SmdModel::parse(&DataSource::from_bytes(smd_bytes.to_vec())))
            .unwrap();
        let bon = pollster::block_on(Skeleton::parse(&DataSource::from_bytes(bon_bytes.to_vec())))
            .unwrap();
        let last = smd.actions.last().expect("at least one action");
        let anim_end = bon
            .embedded_animation
            .as_ref()
            .and_then(|a| a.anim_end)
            .expect("anim_end present");
        assert_eq!(anim_end as f32, last.end_frame);
    }

    #[test]
    fn parse_carnivore_plant_smd_actions() {
        let bytes = include_test_data_bytes!("models/carnivore_plant/carnivore_plant.smd");
        let ds = DataSource::from_bytes(bytes.to_vec());
        let smd = pollster::block_on(SmdModel::parse(&ds)).unwrap();
        assert_eq!(smd.version, 5);
        assert_eq!(smd.actions.len(), 16);
        assert_eq!(smd.actions[0].name, "挂点");
        assert_eq!(smd.actions[0].start_frame, 0.0);
        assert_eq!(smd.actions[0].end_frame, 1.0);
        assert_eq!(smd.actions[15].name, "受伤叠加");
        assert_eq!(smd.actions[15].end_frame, 407.0);
        assert!(smd.actions.iter().all(|a| a.tck_file.is_none()));
        assert!(smd.actions.iter().all(|a| a.frame_rate.is_none()));
    }

    #[test]
    fn parse_fallen_general_smd() {
        let bytes = include_test_data_bytes!("models/fallen_general/fallen_general.smd");
        let ds = DataSource::from_bytes(bytes.to_vec());
        let smd = pollster::block_on(SmdModel::parse(&ds)).unwrap();
        assert_eq!(smd.version, 5);
        assert_eq!(smd.skin_paths.len(), 0);
        assert!(smd.skeleton_path.ends_with(".bon"));
    }

    const SKELETON: &[u8] = include_test_data_bytes!("models/fallen_general/兵殇将军.bon");

    /// File with actions `(start, end, rate)`, with a property after them.
    fn smd(version: u32, actions: &[(f32, f32, i32)]) -> Vec<u8> {
        let mut data = b"MOXBDMSA".to_vec();
        for value in [version, 1, actions.len() as u32, 0, 1] {
            data.extend(value.to_le_bytes());
        }
        data.extend([0; 60]);
        let string = |data: &mut Vec<u8>, text: &str| {
            data.extend((text.len() as u32).to_le_bytes());
            data.extend(text.as_bytes());
        };
        for text in ["a.bon", "a.ski", "a.phy", "tcks_b"] {
            string(&mut data, text);
        }
        for (start, end, rate) in actions {
            string(&mut data, "run");
            data.extend(start.to_le_bytes());
            data.extend(end.to_le_bytes());
            if version >= 9 {
                data.extend(rate.to_le_bytes());
            }
            string(&mut data, "a.stck");
        }
        string(&mut data, "name");
        string(&mut data, "value");
        data
    }

    fn convert(data: &[u8], version: u32, skeleton: Option<&[u8]>) -> Result<Downgraded> {
        let source = |data: &[u8]| DataSource::from_bytes(data.to_vec());
        let skeleton = skeleton.map(source);
        pollster::block_on(downgrade(&source(data), version, skeleton.as_ref()))
    }

    #[test]
    fn downgrade_counts_frames_at_rate_of_skeleton() {
        let fps = pollster::block_on(bon::read_anim_fps(&DataSource::from_bytes(
            SKELETON.to_vec(),
        )));
        assert_eq!(fps.unwrap(), 15);
        let data = smd(9, &[(2.0, 30.0, 30), (0.0, 7.0, 15), (1.0, 8.0, 0)]);
        let file = convert(&data, 8, Some(SKELETON)).unwrap();
        let expected = smd(8, &[(1.0, 15.0, 0), (0.0, 7.0, 0), (1.0, 8.0, 0)]);
        assert_eq!(file.data, expected);
        assert!(file.lost.is_empty());
    }

    #[test]
    fn downgrade_without_skeleton_loses_rates() {
        let data = smd(9, &[(1.0, 8.0, 0), (2.0, 30.0, 30)]);
        let mut without_rate = SKELETON.to_vec();
        without_rate[4 + 28..4 + 32].fill(0);
        for skeleton in [None, Some(&*without_rate)] {
            let file = convert(&data, 8, skeleton).unwrap();
            assert_eq!(file.data, smd(8, &[(1.0, 8.0, 0), (2.0, 30.0, 0)]));
            let lost: Vec<_> = file.lost.iter().map(|l| (&*l.field, &*l.value)).collect();
            assert_eq!(lost, [("actions[1].frame_rate", "30")]);
        }
    }

    #[test]
    fn downgrade_converts_only_from_9_to_8() {
        let data = smd(9, &[]);
        assert_eq!(convert(&data, 9, None).unwrap().data, data);
        assert!(convert(&data, 7, None).is_err());
        assert!(convert(&smd(10, &[]), 8, None).is_err());
    }

    #[test]
    fn reject_bad_magic() {
        let mut buf = vec![0xDE, 0xAD, 0xBE, 0xEF];
        buf.extend_from_slice(&5u32.to_le_bytes());
        buf.extend_from_slice(&[0u8; 76]); // rest of header
        let ds = DataSource::from_bytes(buf);
        assert!(pollster::block_on(SmdModel::parse(&ds)).is_err());
    }

    #[test]
    fn reject_truncated() {
        let ds = DataSource::from_bytes(vec![0u8; 10]);
        assert!(pollster::block_on(SmdModel::parse(&ds)).is_err());
    }
}
