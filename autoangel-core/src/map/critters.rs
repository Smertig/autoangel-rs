use super::Cursor;
use crate::model::bindable;
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, bail};
use macro_rules_attribute::apply;

/// Animals that move around a point together.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct CritterGroup {
    /// 0 is a butterfly, 1 is a fish, 2 is a slow fish, 3 is a fast fish, 4 is an eagle,
    /// 5 is a firefly, 6 is a crow.
    pub kind: u32,
    /// Path of the `.smd` model of each animal from the root of the client.
    pub model_path: String,
    pub count: usize,
    /// 0 is to wander, 1 is to hover, 2 is to arrive, 3 is to flock like birds, 4 is to flee,
    /// 5 is to flee and come back.
    pub behavior: u32,
    pub pos: [f32; 3],
    /// How far they go from `pos`.
    pub radius: f32,
    /// Index in `MapScene::routes` of the one that the whole group follows instead of staying
    /// at `pos`.
    pub route: Option<usize>,
    /// Speed on the route.
    pub speed: f32,
}

/// A path of cubic Bézier curves.
#[apply(bindable)]
#[derive(PartialEq)]
pub struct Route {
    /// What `next_id` of other routes refers to. Not set in old files.
    pub id: Option<i32>,
    pub next_id: Option<i32>,
    /// Action to play on the way. May be empty.
    pub action: String,
    pub points: Vec<RoutePoint>,
    pub segments: Vec<RouteSegment>,
}

#[apply(bindable)]
#[derive(PartialEq)]
pub struct RoutePoint {
    pub pos: [f32; 3],
    /// Where one looks when passing it.
    pub dir: [f32; 3],
}

#[apply(bindable)]
#[derive(PartialEq)]
pub struct RouteSegment {
    /// Indices in `Route::points`.
    pub start: usize,
    pub end: usize,
    /// Control points of the curve next to its start and end.
    pub start_control: [f32; 3],
    pub end_control: [f32; 3],
    pub length: f32,
}

/// Read `ECBSDFILECRITTER`. Returns the group, still without its route, and the export ID of
/// the route if there is one.
pub(super) async fn read_critter_group<R: DataReader>(
    ecbsd: &DataSource<R>,
    offset: u64,
    version: u32,
) -> Result<(CritterGroup, Option<u32>)> {
    let mut data = Cursor::new(ecbsd, offset);
    let kind = data.u32().await?;
    let pos = data.vec3().await?;
    let radius = data.f32().await?;
    let count = data.count().await?;
    let behavior = data.u32().await?;
    let (route_id, speed) = match version {
        ..5 => (0, 0.0),
        _ => (data.u32().await?, data.f32().await?),
    };
    let group = CritterGroup {
        kind,
        model_path: data.string().await?,
        count,
        behavior,
        pos,
        radius,
        route: None,
        speed,
    };
    Ok((group, Some(route_id).filter(|&id| id != 0)))
}

/// Read what `CECBezier::Load` does; it has a version of its own.
pub(super) async fn read_route<R: DataReader>(ecbsd: &DataSource<R>, offset: u64) -> Result<Route> {
    let mut data = Cursor::new(ecbsd, offset);
    let version = data.u32().await?;
    if !(1..=3).contains(&version) {
        bail!("Unsupported version {version}");
    }
    data.u32().await?; // ID in the editor.
    let (mut id, mut next_id) = (None, None);
    if version >= 2 {
        id = Some(data.u32().await? as i32);
        next_id = Some(data.u32().await? as i32);
    }
    let action = match version {
        ..3 => String::new(),
        _ => data.string().await?,
    };

    let mut points = Vec::new();
    for _ in 0..data.count().await? {
        points.push(RoutePoint {
            pos: data.vec3().await?,
            dir: data.vec3().await?,
        });
    }
    let mut segments = Vec::new();
    for _ in 0..data.count().await? {
        let (start_control, end_control) = (data.vec3().await?, data.vec3().await?);
        let (start, end) = (data.count().await?, data.count().await?);
        if start.max(end) >= points.len() {
            bail!("Segment from {start} to {end} of {} points", points.len());
        }
        segments.push(RouteSegment {
            start,
            end,
            start_control,
            end_control,
            length: data.f32().await?,
        });
    }
    Ok(Route {
        id,
        next_id,
        action,
        points,
        segments,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn route_file(version: u32, end: u32) -> DataSource<Vec<u8>> {
        let mut words = vec![version, 7];
        if version >= 2 {
            words.extend([70, -1i32 as u32]);
        }
        if version >= 3 {
            words.extend([4, u32::from_le_bytes(*b"swim")]);
        }
        let floats = |first: u32| (first..first + 6).map(|v| (v as f32).to_bits());
        words.push(2);
        words.extend(floats(1).chain(floats(7)));
        words.push(1);
        words.extend(floats(13));
        words.extend([0, end, 19.0f32.to_bits()]);
        DataSource::from_bytes(words.iter().flat_map(|w| w.to_le_bytes()).collect())
    }

    #[test]
    fn tells_groups_without_a_route() {
        for (route, expected) in [(0u32, None), (14, Some(14))] {
            let mut data = vec![0; 28];
            data.extend(route.to_le_bytes());
            data.extend([0; 8]);
            let data = DataSource::from_bytes(data);
            let (_, id) = pollster::block_on(read_critter_group(&data, 0, 5)).unwrap();
            assert_eq!(id, expected);
        }
    }

    #[test]
    fn reads_routes_of_every_version() {
        for (version, id, next_id, action) in [
            (1, None, None, ""),
            (2, Some(70), Some(-1), ""),
            (3, Some(70), Some(-1), "swim"),
        ] {
            let point = |v: f32| RoutePoint {
                pos: [v, v + 1.0, v + 2.0],
                dir: [v + 3.0, v + 4.0, v + 5.0],
            };
            let segment = RouteSegment {
                start: 0,
                end: 1,
                start_control: [13.0, 14.0, 15.0],
                end_control: [16.0, 17.0, 18.0],
                length: 19.0,
            };
            let expected = Route {
                id,
                next_id,
                action: action.into(),
                points: vec![point(1.0), point(7.0)],
                segments: vec![segment],
            };
            let route = pollster::block_on(read_route(&route_file(version, 1), 0));
            assert_eq!(route.unwrap(), expected);
        }
    }

    #[test]
    fn rejects_broken_routes() {
        for data in [route_file(3, 2), route_file(4, 1)] {
            assert!(pollster::block_on(read_route(&data, 0)).is_err());
        }
    }
}
