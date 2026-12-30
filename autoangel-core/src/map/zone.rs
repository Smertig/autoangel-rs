use super::Cursor;
use crate::model::bindable;
use crate::util::data_source::{DataReader, DataSource};
use eyre::Result;
use macro_rules_attribute::apply;

const HAS_RAIN: u32 = 2;
const HAS_SNOW: u32 = 4;
const HAS_SUN: u32 = 8;
const HAS_MOON: u32 = 16;

/// Light, fog, sky, weather and music inside a box.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct Zone {
    /// Applies wherever there is no other zone.
    pub is_default: bool,
    /// Center of the box.
    pub pos: [f32; 3],
    /// Half of its size along each of `axes`.
    pub half_size: [f32; 3],
    pub axes: [[f32; 3]; 3],
    pub day: ZoneLook,
    pub night: ZoneLook,
    /// Where the light shines; zeros in files older than version 6. The game always takes it
    /// from the default zone.
    pub light_dir: [f32; 3],
    pub has_sun: bool,
    pub has_moon: bool,
    pub rain: Option<Precipitation>,
    pub snow: Option<Precipitation>,
    /// How fast the sky moves along U and V. The game ignores it.
    pub sky_speed: [f32; 2],
    /// How long it takes to change to this zone, in milliseconds.
    pub transition_ms: u32,
    /// May be empty.
    pub music_path: String,
}

/// What a zone looks like by day or at night. Colors are `0xAARRGGBB`.
#[apply(bindable)]
#[derive(PartialEq, Default)]
pub struct ZoneLook {
    pub fog: Fog,
    pub underwater_fog: Fog,
    pub ambient: u32,
    /// Color of the directional light.
    pub light: u32,
    pub cloud_ambient: u32,
    pub cloud_light: u32,
    /// Multiplies `light` and `cloud_light`.
    pub sun_power: f32,
    /// Textures of the sky.
    pub sky_paths: [String; 3],
}

#[apply(bindable)]
#[derive(PartialEq, Default)]
pub struct Fog {
    /// In meters. The game keeps `end` at least 1 m farther.
    pub start: f32,
    pub end: f32,
    pub density: f32,
    pub color: u32,
}

#[apply(bindable)]
#[derive(PartialEq)]
pub struct Precipitation {
    pub speed: i32,
    pub size: f32,
    pub color: u32,
}

/// Read `ECBSDFILEBOXAREA` of any version and the paths after it. What older versions lack
/// is the same as by day, or as the light of the zone for clouds.
pub(super) async fn read_zone<R: DataReader>(
    ecbsd: &DataSource<R>,
    offset: u64,
    version: u32,
) -> Result<Zone> {
    let mut data = Cursor::new(ecbsd, offset);
    let is_default = data.u32().await? != 0;
    let flags = if version < 6 { 0 } else { data.u32().await? };
    let pos = data.vec3().await?;
    let half_size = data.vec3().await?;
    let axes = [data.vec3().await?, data.vec3().await?, data.vec3().await?];

    let mut day = ZoneLook {
        fog: read_fog(&mut data).await?,
        underwater_fog: read_fog(&mut data).await?,
        sun_power: 1.0,
        ..ZoneLook::default()
    };
    let mut night = day.clone();
    let mut light_dir = [0.0; 3];
    if version >= 6 {
        night.fog = read_fog(&mut data).await?;
        light_dir = data.vec3().await?;
    }
    (day.ambient, day.light) = (data.u32().await?, data.u32().await?);
    (night.ambient, night.light) = match version {
        ..6 => (day.ambient, day.light),
        _ => (data.u32().await?, data.u32().await?),
    };
    let sky_speed = [data.f32().await?, data.f32().await?];
    data.u32().await?; // Scale of the light on terrain, which the game does not use.
    let transition_ms = data.u32().await?;

    let (mut rain, mut snow) = (None, None);
    if version >= 6 {
        rain = Some(read_precipitation(&mut data).await?).filter(|_| flags & HAS_RAIN != 0);
        snow = Some(read_precipitation(&mut data).await?).filter(|_| flags & HAS_SNOW != 0);
    }
    if version >= 8 {
        (day.sun_power, night.sun_power) = (data.f32().await?, data.f32().await?);
    }
    (day.cloud_ambient, day.cloud_light) = match version {
        ..9 => (day.ambient, day.light),
        _ => (data.u32().await?, data.u32().await?),
    };
    (night.cloud_ambient, night.cloud_light) = match version {
        ..9 => (night.ambient, night.light),
        9 => (day.cloud_ambient, day.cloud_light),
        _ => (data.u32().await?, data.u32().await?),
    };
    if version >= 11 {
        night.underwater_fog = read_fog(&mut data).await?;
    }

    day.sky_paths = read_sky_paths(&mut data).await?;
    night.sky_paths = match version {
        ..6 => day.sky_paths.clone(),
        _ => read_sky_paths(&mut data).await?,
    };
    Ok(Zone {
        is_default,
        pos,
        half_size,
        axes,
        day,
        night,
        light_dir,
        has_sun: flags & HAS_SUN != 0,
        has_moon: flags & HAS_MOON != 0,
        rain,
        snow,
        sky_speed,
        transition_ms,
        music_path: data.string().await?,
    })
}

async fn read_fog<R: DataReader>(data: &mut Cursor<'_, R>) -> Result<Fog> {
    Ok(Fog {
        start: data.f32().await?,
        end: data.f32().await?,
        density: data.f32().await?,
        color: data.u32().await?,
    })
}

async fn read_precipitation<R: DataReader>(data: &mut Cursor<'_, R>) -> Result<Precipitation> {
    Ok(Precipitation {
        speed: data.u32().await? as i32,
        size: data.f32().await?,
        color: data.u32().await?,
    })
}

async fn read_sky_paths<R: DataReader>(data: &mut Cursor<'_, R>) -> Result<[String; 3]> {
    Ok([
        data.string().await?,
        data.string().await?,
        data.string().await?,
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every number of a zone is different, in the order of the newest version.
    fn zone_file(version: u32, flags: u32) -> Vec<u8> {
        let mut buf = vec![];
        let mut next = 0;
        let mut put = |count: u32, is_float: bool, since: u32| {
            for _ in 0..count {
                next += 1;
                if version >= since {
                    let bits = if is_float {
                        (next as f32).to_bits()
                    } else {
                        next
                    };
                    buf.extend(bits.to_le_bytes());
                }
            }
        };
        put(1, false, 0); // 1: default
        put(1, false, 6); // 2: flags
        put(15, true, 0); // 3: the box
        for since in [0, 0, 6] {
            put(3, true, since); // 18, 22, 26: fog, under water, at night
            put(1, false, since);
        }
        put(3, true, 6); // 30: direction of light
        put(2, false, 0); // 33: light by day
        put(2, false, 6); // 35: light at night
        put(2, true, 0); // 37: speed of the sky
        put(2, false, 0); // 39
        for _ in 0..2 {
            put(1, false, 6); // 41, 44: rain, snow
            put(1, true, 6);
            put(1, false, 6);
        }
        put(2, true, 8); // 47: power of the sun
        put(2, false, 9); // 49: clouds by day
        put(2, false, 10); // 51: clouds at night
        put(3, true, 11); // 53: under water at night
        put(1, false, 11);
        if version >= 6 {
            buf[4..8].copy_from_slice(&flags.to_le_bytes());
        }
        let night: &[&str] = if version < 6 {
            &[]
        } else {
            &["n0", "n1", "n2"]
        };
        for path in ["d0", "d1", "d2"].iter().chain(night).chain(&["music.mp3"]) {
            buf.extend((path.len() as u32).to_le_bytes());
            buf.extend(path.as_bytes());
        }
        buf
    }

    fn parse(version: u32, flags: u32) -> Zone {
        let data = DataSource::from_bytes(zone_file(version, flags));
        pollster::block_on(read_zone(&data, 0, version)).unwrap()
    }

    fn fog(first: u32) -> Fog {
        let first_float = first as f32;
        Fog {
            start: first_float,
            end: first_float + 1.0,
            density: first_float + 2.0,
            color: first + 3,
        }
    }

    #[test]
    fn reads_the_newest_version() {
        let rain = Precipitation {
            speed: 41,
            size: 42.0,
            color: 43,
        };
        let snow = Precipitation {
            speed: 44,
            size: 45.0,
            color: 46,
        };
        let expected = Zone {
            is_default: true,
            pos: [3.0, 4.0, 5.0],
            half_size: [6.0, 7.0, 8.0],
            axes: [[9.0, 10.0, 11.0], [12.0, 13.0, 14.0], [15.0, 16.0, 17.0]],
            day: ZoneLook {
                fog: fog(18),
                underwater_fog: fog(22),
                ambient: 33,
                light: 34,
                cloud_ambient: 49,
                cloud_light: 50,
                sun_power: 47.0,
                sky_paths: ["d0", "d1", "d2"].map(String::from),
            },
            night: ZoneLook {
                fog: fog(26),
                underwater_fog: fog(53),
                ambient: 35,
                light: 36,
                cloud_ambient: 51,
                cloud_light: 52,
                sun_power: 48.0,
                sky_paths: ["n0", "n1", "n2"].map(String::from),
            },
            light_dir: [30.0, 31.0, 32.0],
            has_sun: true,
            has_moon: true,
            rain: Some(rain),
            snow: Some(snow),
            sky_speed: [37.0, 38.0],
            transition_ms: 40,
            music_path: "music.mp3".into(),
        };
        assert_eq!(parse(12, 0x1E), expected);

        let plain = Zone {
            has_sun: false,
            has_moon: false,
            rain: None,
            snow: None,
            ..expected
        };
        assert_eq!(parse(11, 0), plain);
    }

    #[test]
    fn fills_what_older_versions_lack() {
        for (version, night_ambient, sun_power, clouds) in [
            (5, 33, 1.0, [33, 33]),
            (6, 35, 1.0, [33, 35]),
            (8, 35, 47.0, [33, 35]),
            (9, 35, 47.0, [49, 49]),
            (10, 35, 47.0, [49, 51]),
        ] {
            let Zone {
                day,
                night,
                light_dir,
                music_path,
                ..
            } = parse(version, 0);
            assert_eq!(music_path, "music.mp3");
            assert_eq!(night.underwater_fog, day.underwater_fog);
            assert_eq!(night.fog, fog(if version < 6 { 18 } else { 26 }));
            let first = if version < 6 { 0.0 } else { 30.0 };
            assert_eq!(light_dir[0], first);
            assert_eq!(night.sky_paths[0], if version < 6 { "d0" } else { "n0" });
            assert_eq!([day.ambient, night.ambient], [33, night_ambient]);
            assert_eq!(day.sun_power, sun_power);
            assert_eq!([day.cloud_ambient, night.cloud_ambient], clouds);
        }
    }
}
