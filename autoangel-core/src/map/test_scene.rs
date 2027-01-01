//! A small scene for tests.

use super::scene::SCENE_HEADER_SIZE;

fn put(buf: &mut Vec<u8>, values: &[u32]) {
    buf.extend(values.iter().flat_map(|v| v.to_le_bytes()));
}

fn building_record(x: f32, path: &str) -> Vec<u8> {
    let mut buf = vec![];
    let floats = [x, 2.0, 3.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0f32];
    put(&mut buf, &floats.map(f32::to_bits));
    buf.extend([1, 1, 0xCC, 0xCC]); // flags + padding
    put(&mut buf, &[path.len() as u32]);
    buf.extend(path.as_bytes());
    buf
}

fn effect_record(version: u32, path: &str) -> Vec<u8> {
    let mut buf = vec![];
    put(&mut buf, &[9]);
    let floats = [1.5, 1.0, 2.0, 3.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0f32];
    put(&mut buf, &floats.map(f32::to_bits));
    // Speed, time, opacity, then a flag with padding.
    let rest = [0.5f32.to_bits(), 1, 0.25f32.to_bits(), 0xCCCCCC01];
    let own = match version {
        ..6 => 0,
        6..8 => 1,
        8..12 => 2,
        _ => 4,
    };
    put(&mut buf, &rest[..own]);
    put(&mut buf, &[path.len() as u32]);
    buf.extend(path.as_bytes());
    buf
}

fn animated_model_record(version: u32, path: &str, action: &str) -> Vec<u8> {
    let mut buf = vec![];
    put(&mut buf, &[11]);
    let floats = [4.0, 5.0, 6.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0f32];
    put(&mut buf, &floats.map(f32::to_bits));
    if version >= 17 {
        put(&mut buf, &[2.5f32.to_bits()]);
    }
    for text in [path, action] {
        put(&mut buf, &[text.len() as u32]);
        buf.extend(text.as_bytes());
    }
    buf
}

fn sound_record(version: u32) -> Vec<u8> {
    let mut buf = vec![];
    put(&mut buf, &[12]);
    put(&mut buf, &[1.0f32, 2.0, 3.0, 5.0, 50.0].map(f32::to_bits));
    put(&mut buf, &[4, 1][..if version < 10 { 1 } else { 2 }]);
    put(&mut buf, &[8]);
    buf.extend(b"wind.wav");
    buf
}

const TREE_PATHS: [&str; 4] = [
    "trees\\a.spt",
    "trees\\a.dds",
    "trees\\b.spt",
    "trees\\b.dds",
];
const GRASS_PATHS: [&str; 2] = ["grasses\\a.mox", "grasses\\b.mox"];
pub const GRASS_CELLS: [u8; 64] = [0x5A; 64];

/// Two blocks: the first has a tree, water 5 and building 7, the second water 5,
/// buildings 7 and 8, a zone, grass 6 twice, effects, animated models, critters,
/// their route and a sound.
pub fn scene_files(version: u32, shared_version: u32) -> (Vec<u8>, Vec<u8>) {
    scene_files_with_building_paths(
        version,
        shared_version,
        ["LitModels\\a01\\one.lmd", "two.lmd"],
    )
}

pub fn scene_files_with_building_paths(
    version: u32,
    shared_version: u32,
    paths: [&str; 2],
) -> (Vec<u8>, Vec<u8>) {
    // Newer files have the prefix.
    let mut ecbsd = if shared_version < 12 {
        vec![]
    } else {
        b"MOXB".to_vec()
    };
    put(&mut ecbsd, &[0x42534446, shared_version]);
    if shared_version >= 7 {
        put(&mut ecbsd, &[2]);
        put(&mut ecbsd, &[0; 15]);
        for name in ["BSData\\1.dat", "BSData\\2.dat"] {
            put(&mut ecbsd, &[name.len() as u32]);
            ecbsd.extend(name.as_bytes());
        }
    }
    let water = ecbsd.len() as u32;
    put(&mut ecbsd, &[1, 34]);
    let first = ecbsd.len() as u32;
    ecbsd.extend(building_record(10.0, paths[0]));
    let second = ecbsd.len() as u32;
    ecbsd.extend(building_record(20.0, paths[1]));
    let grass = ecbsd.len() as u32;
    put(&mut ecbsd, &[1]);
    put(&mut ecbsd, &[100.0f32, 0.0, -50.0, 0.5].map(f32::to_bits));
    put(&mut ecbsd, &[16, 32]);
    if shared_version < 7 {
        ecbsd.extend(GRASS_CELLS);
    } else {
        put(&mut ecbsd, &[0, 3]);
    }
    let zone = ecbsd.len() as u32;
    let zone_words = match shared_version {
        ..6 => 34,
        6..8 => 46,
        8 => 48,
        9 => 50,
        10 => 52,
        11..14 => 56,
        14..17 => 68,
        17 => 91,
        _ => 92,
    };
    put(&mut ecbsd, &[1]);
    put(&mut ecbsd, &vec![0; zone_words - 1]);
    put(&mut ecbsd, &vec![0; if shared_version < 6 { 4 } else { 7 }]);
    let critters = ecbsd.len() as u32;
    put(&mut ecbsd, &[4]);
    put(&mut ecbsd, &[1.0f32, 2.0, 3.0, 25.0].map(f32::to_bits));
    put(&mut ecbsd, &[6, 1]);
    if shared_version >= 5 {
        put(&mut ecbsd, &[14, 0.5f32.to_bits()]);
    }
    put(&mut ecbsd, &[9]);
    ecbsd.extend(b"eagle.smd");
    let route = ecbsd.len() as u32;
    put(&mut ecbsd, &[1, 0, 0, 0]);

    let tree_words = if version < 5 { 3 } else { 4 };
    let block = |col: u32, trees: u32, waters: u32, refs: &[[u32; 2]], effects: &[&str]| {
        let (grasses, others) = if effects.is_empty() { (0, 0) } else { (2, 1) };
        let num_effects = effects.len() as u32;
        let mut buf = vec![];
        put(&mut buf, &[col << 16, trees, waters, grasses]);
        put(&mut buf, &[refs.len() as u32, others, num_effects]);
        // Animated models come with effects here.
        put(&mut buf, &[num_effects, others]);
        let (routes, sounds) = match version {
            ..7 => (0, 0),
            7..9 => (others, 0),
            _ => (others, others),
        };
        if version >= 7 {
            put(&mut buf, &[routes]);
        }
        if version >= 9 {
            put(&mut buf, &[sounds]);
        }
        for _ in 0..trees {
            let words = [1, 5.0f32.to_bits(), 6.0f32.to_bits(), 7.0f32.to_bits()];
            put(&mut buf, &words[..tree_words]);
        }
        put(&mut buf, &[5, water].repeat(waters as usize));
        put(&mut buf, refs.as_flattened());
        put(&mut buf, &[77, zone].repeat(others as usize));
        put(&mut buf, &[6, grass].repeat(grasses as usize));
        for path in effects {
            buf.extend(effect_record(version, path));
        }
        for action in ["spin", ""].iter().take(effects.len()) {
            buf.extend(animated_model_record(version, "models\\mill.ecm", action));
        }
        put(&mut buf, &[13, critters].repeat(others as usize));
        put(&mut buf, &[14, route].repeat(routes as usize));
        buf.extend(sound_record(version).repeat(sounds as usize));
        buf
    };
    let blocks = [
        block(0, 1, 1, &[[7, first]], &[]),
        block(
            1,
            0,
            1,
            &[[7, first], [8, second]],
            &["fire.gfx", "town\\smoke.gfx"],
        ),
    ];

    let mut ecwld = vec![];
    put(&mut ecwld, &[0x45435744, version]);
    put(&mut ecwld, &[128.0f32, 64.0, 64.0].map(f32::to_bits));
    let start = SCENE_HEADER_SIZE as u32 + 8;
    let kinds = start + blocks.concat().len() as u32;
    let tree_kinds: usize = TREE_PATHS.iter().map(|path| 4 + path.len()).sum();
    let grass_kinds = kinds + tree_kinds as u32;
    put(
        &mut ecwld,
        &[
            32,
            2,
            1,
            2,
            kinds,
            grass_kinds,
            2,
            GRASS_PATHS.len() as u32,
            0,
        ],
    );
    ecwld.resize(SCENE_HEADER_SIZE as usize, 0);
    put(&mut ecwld, &[start, start + blocks[0].len() as u32]);
    ecwld.extend(blocks.concat());
    for path in TREE_PATHS {
        put(&mut ecwld, &[path.len() as u32]);
        ecwld.extend(path.as_bytes());
    }
    for path in GRASS_PATHS {
        // Flags of transparency come first.
        put(&mut ecwld, &[0xCCCCCC00, 84]);
        put(&mut ecwld, &[1.5f32, 0.25, 0.75, 50.0].map(f32::to_bits));
        put(&mut ecwld, &[path.len() as u32]);
        ecwld.extend(path.as_bytes());
    }
    (ecwld, ecbsd)
}
