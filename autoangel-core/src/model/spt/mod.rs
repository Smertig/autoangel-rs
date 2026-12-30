//! SpeedTree models (`.spt`): not geometry, but parameters and a random seed from which
//! the library grows a tree, the same one every time.

mod grow;
mod random;
mod spline;

pub use grow::{LeafCards, TreeGeometry, TreeMesh};

use crate::model::common::read_astring;
use crate::util::data_source::{DataReader, DataSource};
use eyre::{Result, WrapErr, bail, eyre};
use spline::Spline;

const HEADER: &str = "__IdvSpt_02_";

/// Parameters of a tree. `grow` turns them into geometry.
#[derive(Debug, Clone, Default)]
pub struct SpeedTree {
    /// Name of the bark texture as in the file; the client has it as `.dds` next to the tree.
    pub bark_texture: String,
    /// How far wind turns leaves around their centers, as a part of 180 degrees. The game
    /// multiplies it by the strength of the wind, from 0 to 1.
    pub leaf_throw: f32,
    /// How often leaves turn there and back: 8 radians per second, multiplied by this and by
    /// the strength of the wind.
    pub leaf_frequency: f32,
    seed: u32,
    flare_seed: u32,
    /// In feet.
    size: f32,
    /// The trunk, its branches, their branches and so on; the last one places leaves.
    levels: Vec<BranchLevel>,
    /// Share of the volume of all branches that the most detailed model shows.
    branch_volume: f32,
    branch_fuzziness: f32,
    large_branches: f32,
    leaves: LeafSettings,
    leaf_maps: Vec<LeafMap>,
    /// Corners of the leaf and frond pictures in the tree's common texture.
    leaf_uvs: Vec<[f32; 8]>,
    frond_uvs: Vec<[f32; 8]>,
    fronds: FrondSettings,
}

#[derive(Debug, Clone, Default)]
struct BranchLevel {
    disturbance: Spline,
    gravity: Spline,
    flexibility: Spline,
    flexibility_scale: Spline,
    length: Spline,
    radius: Spline,
    radius_scale: Spline,
    start_angle: Spline,
    angle_profile: Spline,
    /// Around the branch and along it.
    cross_segments: usize,
    segments: usize,
    /// Part of the branch where its children grow, and how many of them.
    first_child: f32,
    last_child: f32,
    frequency: f32,
    u_tile: f32,
    v_tile: f32,
    u_tile_absolute: bool,
    v_tile_absolute: bool,
    random_v_offset: bool,
    twist: f32,
    segment_packing: f32,
    flares: FlareSettings,
}

/// Bulges at the base of a branch, such as roots.
#[derive(Debug, Clone, Default)]
struct FlareSettings {
    count: usize,
    balance: f32,
    /// In degrees around the branch.
    width: f32,
    width_variance: f32,
    width_exponent: f32,
    distance: f32,
    distance_variance: f32,
    /// Share of the branch's length.
    length: f32,
    length_variance: f32,
    length_exponent: f32,
}

#[derive(Debug, Clone, Default)]
struct LeafSettings {
    blossom_distance: f32,
    blossom_level: usize,
    blossom_weight: f32,
    dimming: bool,
    dimming_scale: f32,
    spacing: f32,
    crowding: Crowding,
}

/// Which leaves keep a new one from growing too close.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
enum Crowding {
    None,
    SameBranch,
    #[default]
    WholeTree,
}

#[derive(Debug, Clone, Default)]
struct LeafMap {
    blossom: bool,
    normal_variance: f32,
    /// Point of the card that is attached to the tree, 0..1.
    origin: [f32; 2],
    /// Relative to the size of the tree.
    size: [f32; 2],
}

/// Flat or folded sheets with a picture of a whole branch.
#[derive(Debug, Clone, Default)]
struct FrondSettings {
    enabled: bool,
    /// Branches of this level and deeper are drawn as fronds.
    level: usize,
    folded: bool,
    blades: usize,
    profile: Spline,
    profile_segments: usize,
    textures: Vec<FrondTexture>,
    area: f32,
    fuzziness: f32,
    large: f32,
}

#[derive(Debug, Clone, Default)]
struct FrondTexture {
    aspect: f32,
    scale: f32,
    min_angle: f32,
    max_angle: f32,
}

impl SpeedTree {
    pub async fn parse<R: DataReader>(data: &DataSource<R>) -> Result<Self> {
        let mut reader = Reader(data.get(..)?);
        let mut tree = SpeedTree {
            leaf_throw: 0.5,
            leaf_frequency: 0.5,
            ..Default::default()
        };
        // These sections come after the branches and go through their levels again.
        let mut texture_level = 0;
        let mut flare_level = 0;

        if reader.token().await? != 1000 || reader.string().await? != HEADER {
            bail!("Not a SpeedTree file");
        }
        while !reader.0.is_empty() {
            let token = reader.token().await?;
            tree.read(token, &mut reader, &mut texture_level, &mut flare_level)
                .await
                .wrap_err_with(|| format!("SpeedTree token {token}"))?;
        }
        if tree.levels.len() < 2 {
            bail!("SpeedTree has {} branch levels", tree.levels.len());
        }
        Ok(tree)
    }

    async fn read<R: DataReader>(
        &mut self,
        token: u32,
        file: &mut Reader<R>,
        texture_level: &mut usize,
        flare_level: &mut usize,
    ) -> Result<()> {
        match token {
            2000 => self.bark_texture = file.name().await?,
            2005 => self.seed = file.u32().await?,
            2006 => self.size = file.f32().await?,
            3000 => self.leaves.blossom_distance = file.f32().await?,
            3001 => self.leaves.blossom_level = file.count().await?,
            3002 => self.leaves.blossom_weight = file.f32().await?,
            3007 => self.leaves.spacing = file.f32().await?,
            3008 => {
                self.leaves.crowding = match file.u32().await? {
                    0 => Crowding::None,
                    1 => Crowding::SameBranch,
                    _ => Crowding::WholeTree,
                }
            }
            3009 => self.leaves.dimming = file.bool().await?,
            3010 => self.leaves.dimming_scale = file.f32().await?,
            1007 => self.leaf_maps.push(LeafMap::default()),
            4000..4008 => {
                let map = last(&mut self.leaf_maps)?;
                match token {
                    4000 => map.blossom = file.bool().await?,
                    4002 => map.normal_variance = file.f32().await?,
                    4004 => map.origin = file.vec2().await?,
                    4005 => map.size = file.vec2().await?,
                    _ => file.skip(token).await?,
                }
            }
            5004 => [self.leaf_throw, self.leaf_frequency] = file.vec2().await?,
            1016 => self.levels.push(BranchLevel::default()),
            6000..6018 => last(&mut self.levels)?.read(token, file).await?,
            9012 => self.branch_volume = file.f32().await?,
            9013 => self.branch_fuzziness = file.f32().await?,
            9014 => self.large_branches = file.f32().await?,
            10002 => self.leaf_uvs = file.uvs().await?,
            10004 => self.frond_uvs = file.uvs().await?,
            13002..13015 | 14003..14007 => self.fronds.read(token, file).await?,
            14000 => self.fronds.textures.push(FrondTexture::default()),
            15002 => nth(&mut self.levels, *texture_level)?.random_v_offset = file.bool().await?,
            15003 => {
                nth(&mut self.levels, *texture_level)?.twist = file.f32().await?;
                *texture_level += 1;
            }
            16002 => nth(&mut self.levels, *flare_level)?.segment_packing = file.f32().await?,
            16003..16013 => {
                let flares = &mut nth(&mut self.levels, *flare_level)?.flares;
                match token {
                    16003 => flares.count = file.count().await?,
                    16004 => flares.balance = file.f32().await?,
                    16005 => flares.width = file.f32().await?,
                    16006 => flares.width_variance = file.f32().await?,
                    16007 => flares.width_exponent = file.f32().await?,
                    16008 => flares.distance = file.f32().await?,
                    16009 => flares.distance_variance = file.f32().await?,
                    16010 => flares.length = file.f32().await?,
                    16011 => flares.length_variance = file.f32().await?,
                    _ => {
                        flares.length_exponent = file.f32().await?;
                        *flare_level += 1;
                    }
                }
            }
            16013 => self.flare_seed = file.u32().await?,
            _ => file.skip(token).await?,
        }
        Ok(())
    }
}

impl BranchLevel {
    async fn read<R: DataReader>(&mut self, token: u32, file: &mut Reader<R>) -> Result<()> {
        match token {
            6000 => self.disturbance = file.spline().await?,
            6001 => self.gravity = file.spline().await?,
            6002 => self.flexibility = file.spline().await?,
            6003 => self.flexibility_scale = file.spline().await?,
            6004 => self.length = file.spline().await?,
            6005 => self.radius = file.spline().await?,
            6006 => self.radius_scale = file.spline().await?,
            6007 => self.start_angle = file.spline().await?,
            6008 => self.cross_segments = file.count().await?,
            6009 => self.segments = file.count().await?,
            6010 => self.first_child = file.f32().await?,
            6011 => self.last_child = file.f32().await?,
            6012 => self.frequency = file.f32().await?,
            6013 => self.u_tile = file.f32().await?,
            6014 => self.v_tile = file.f32().await?,
            6015 => self.u_tile_absolute = file.bool().await?,
            6016 => self.v_tile_absolute = file.bool().await?,
            _ => self.angle_profile = file.spline().await?,
        }
        Ok(())
    }
}

impl FrondSettings {
    async fn read<R: DataReader>(&mut self, token: u32, file: &mut Reader<R>) -> Result<()> {
        match token {
            13002 => self.level = file.count().await?,
            13003 => self.folded = file.u32().await? == 1,
            13004 => self.blades = file.count().await?,
            13005 => self.profile = file.spline().await?,
            13006 => self.profile_segments = file.count().await?,
            13007 => self.enabled = file.bool().await?,
            13010 => self.area = file.f32().await?,
            13012 => self.fuzziness = file.f32().await?,
            13013 => self.large = file.f32().await?,
            14003 => last(&mut self.textures)?.aspect = file.f32().await?,
            14004 => last(&mut self.textures)?.scale = file.f32().await?,
            14005 => last(&mut self.textures)?.min_angle = file.f32().await?,
            14006 => last(&mut self.textures)?.max_angle = file.f32().await?,
            _ => file.skip(token).await?,
        }
        Ok(())
    }
}

fn last<T>(items: &mut [T]) -> Result<&mut T> {
    items.last_mut().ok_or_else(|| eyre!("Outside its section"))
}

fn nth<T>(items: &mut [T], index: usize) -> Result<&mut T> {
    items
        .get_mut(index)
        .ok_or_else(|| eyre!("More levels than branches"))
}

/// The rest of a file: a sequence of tokens, each followed by a value that depends on it.
struct Reader<R: DataReader>(DataSource<R>);

impl<R: DataReader> Reader<R> {
    fn take(&mut self, size: u64) -> Result<DataSource<R>> {
        let taken = self.0.get(..size)?;
        self.0.remove_prefix(size);
        Ok(taken)
    }

    async fn u32(&mut self) -> Result<u32> {
        self.take(4)?.as_le().await
    }

    async fn token(&mut self) -> Result<u32> {
        self.u32().await
    }

    async fn f32(&mut self) -> Result<f32> {
        self.take(4)?.as_le().await
    }

    async fn bool(&mut self) -> Result<bool> {
        Ok(self.take(1)?.as_le::<u8>().await? != 0)
    }

    /// A small number of parts. Geometry has 16-bit indices, so more makes no sense.
    async fn count(&mut self) -> Result<usize> {
        let count = self.u32().await? as usize;
        if count > u16::MAX as usize {
            bail!("Invalid count: {}", count as i32);
        }
        Ok(count)
    }

    /// The first two components of a 3D vector.
    async fn vec2(&mut self) -> Result<[f32; 2]> {
        let vec = [self.f32().await?, self.f32().await?];
        self.f32().await?;
        Ok(vec)
    }

    async fn string(&mut self) -> Result<String> {
        let (text, size) = read_astring(&self.0).await?;
        self.0.remove_prefix(size);
        Ok(text)
    }

    /// File name without the folder.
    async fn name(&mut self) -> Result<String> {
        let path = self.string().await?;
        Ok(path.rsplit(['\\', '/']).next().unwrap_or_default().into())
    }

    async fn spline(&mut self) -> Result<Spline> {
        Spline::parse(&self.string().await?)
    }

    async fn uvs(&mut self) -> Result<Vec<[f32; 8]>> {
        let mut uvs = vec![];
        for _ in 0..self.count().await? {
            let mut corners = [0.0; 8];
            for value in &mut corners {
                *value = self.f32().await?;
            }
            uvs.push(corners);
        }
        Ok(uvs)
    }

    /// Skip the value of a token that growing doesn't need.
    async fn skip(&mut self, token: u32) -> Result<()> {
        let size = match token {
            // Starts and ends of sections.
            1001..1006
            | 1008..=1013
            | 1015
            | 1017
            | 8000
            | 8001
            | 9000
            | 9001
            | 9005
            | 9006
            | 10000
            | 10001
            | 11000
            | 11001
            | 12000
            | 12001
            | 13000
            | 13001
            | 14001
            | 15000
            | 15001
            | 16000
            | 16001
            | 18000
            | 18001
            | 19000
            | 19001
            | 20000
            | 20001 => 0,
            2002 | 3003 | 3006 | 5006 | 10006 | 10007 | 20003 | 20004 | 22000 => 1,
            1006
            | 1014
            | 2001
            | 2003
            | 2004
            | 2007
            | 3004
            | 3005
            | 4007
            | 5005
            | 8002
            | 8004
            | 8006..8009
            | 9002..9005
            | 9007..9012
            | 11002
            | 13009
            | 13011
            | 13008
            | 14007
            | 14008
            | 16014
            | 21000
            | 21001 => 4,
            4001 | 4006 | 5000..=5003 | 18002..18005 => 12,
            12002 => 16,
            12003 => 20,
            12004 => 24,
            20005 => 32,
            8003 | 8005 | 8009 => 52,
            4003 | 10005 | 14002 | 18005 | 19002 | 20002 => self.count().await?,
            10003 => self.count().await? * 32,
            // Among them are ready leaves of all levels of detail, which the client's trees lack.
            _ => bail!("Not supported"),
        };
        self.take(size as u64)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Writes tokens with their values.
    struct Writer(Vec<u8>);

    impl Writer {
        fn u32(&mut self, token: u32, value: u32) {
            self.token(token);
            self.0.extend(value.to_le_bytes());
        }

        fn f32(&mut self, token: u32, values: &[f32]) {
            self.token(token);
            self.0.extend(values.iter().flat_map(|v| v.to_le_bytes()));
        }

        fn bool(&mut self, token: u32, value: bool) {
            self.token(token);
            self.0.push(value.into());
        }

        fn string(&mut self, token: u32, value: &str) {
            self.u32(token, value.len() as u32);
            self.0.extend(value.as_bytes());
        }

        /// The same value along the whole branch.
        fn constant(&mut self, token: u32, value: f32) {
            let spline = format!("BezierSpline {value} {value} 0 {{ 2 0 1 1 0 0.1 1 1 1 0 0.1 }}");
            self.string(token, &spline);
        }

        fn token(&mut self, token: u32) {
            self.0.extend(token.to_le_bytes());
        }
    }

    struct Sample {
        seed: u32,
        branch_volume: f32,
        /// Draw branches of this level as fronds.
        fronds: Option<u32>,
        /// Branches on a foot of the trunk.
        frequency: f32,
    }

    const SAMPLE: Sample = Sample {
        seed: 7,
        branch_volume: 1.0,
        fronds: None,
        frequency: 0.5,
    };

    /// A straight trunk 10 feet high with level branches, on which leaves grow.
    fn tree_file(sample: Sample) -> Vec<u8> {
        let mut file = Writer(vec![]);
        file.string(1000, HEADER);
        file.string(2000, "C:\\trees\\Bark.tga");
        file.u32(2005, sample.seed);
        file.f32(2006, &[10.0]);
        // Skipped values of different sizes.
        file.f32(2001, &[1.0]);
        file.bool(2002, true);
        file.f32(3007, &[0.0]);
        for width in LEAF_WIDTHS {
            file.token(1007);
            file.bool(4000, false);
            file.f32(4004, &[0.5, 0.25, 0.0]);
            file.f32(4005, &[width, 0.2, 0.0]);
        }
        file.f32(5004, &[0.02, 0.4, 0.0]);
        for (length, angle, segments, frequency) in [
            (1.0, -90.0, 4, sample.frequency),
            (0.4, 90.0, 2, 1.1),
            (0.05, 0.0, 1, 0.0),
        ] {
            file.token(1016);
            file.constant(6001, 0.0);
            file.constant(6004, length);
            file.constant(6005, 0.05);
            file.constant(6006, 1.0);
            file.constant(6007, angle);
            file.u32(6008, 6);
            file.u32(6009, segments);
            file.f32(6010, &[0.2]);
            file.f32(6011, &[0.8]);
            file.f32(6012, &[frequency * 10.0]);
            file.f32(6013, &[1.0]);
            file.f32(6014, &[2.0]);
            file.bool(6015, true);
            file.bool(6016, true);
            file.constant(6017, 0.5);
        }
        file.f32(9012, &[sample.branch_volume]);
        for _ in 0..3 {
            file.f32(16002, &[1.0]);
            file.f32(16012, &[1.0]);
        }
        if let Some(level) = sample.fronds {
            file.u32(13002, level);
            file.u32(13004, 2);
            file.bool(13007, true);
            file.f32(13010, &[1.0]);
            file.token(14000);
            file.f32(14003, &[0.5]);
            file.f32(14004, &[1.0]);
        }
        file.0
    }

    fn parse(bytes: Vec<u8>) -> Result<SpeedTree> {
        pollster::block_on(SpeedTree::parse(&DataSource::from_bytes(bytes)))
    }

    fn grow(sample: Sample) -> TreeGeometry {
        parse(tree_file(sample)).unwrap().grow().unwrap()
    }

    fn sub(a: [f32; 3], b: [f32; 3]) -> [f32; 3] {
        [0, 1, 2].map(|k| a[k] - b[k])
    }

    fn dot(a: [f32; 3], b: [f32; 3]) -> f32 {
        (0..3).map(|k| a[k] * b[k]).sum()
    }

    /// Of two pictures, relative to the size of the tree.
    const LEAF_WIDTHS: [f32; 2] = [0.1, 0.15];
    /// Vertices of the trunk: 5 rings of 7.
    const TRUNK: usize = 5 * 7;
    /// Vertices of a branch: 3 rings of 7.
    const BRANCH: usize = 3 * 7;

    #[test]
    fn trunk_stands_on_the_origin_and_is_measured_in_feet() {
        let tree = parse(tree_file(SAMPLE)).unwrap();
        assert_eq!(tree.bark_texture, "Bark.tga");
        let trunk = &tree.grow().unwrap().branches.positions[..TRUNK];
        for (i, [x, y, z]) in trunk.iter().enumerate() {
            let ring = (i / 7) as f32;
            assert!((y - 3.048 * ring / 4.0).abs() < 1e-3, "{y}");
            assert!((x.hypot(*z) - 0.1524).abs() < 1e-3);
        }
    }

    #[test]
    fn branches_grow_from_the_trunk() {
        let branches = grow(SAMPLE).branches;
        let count = (branches.positions.len() - TRUNK) / BRANCH;
        assert_eq!(count, 5);
        for branch in branches.positions[TRUNK..].chunks(BRANCH) {
            // Opposite points of the first ring.
            let base = [0, 1, 2].map(|k| (branch[0][k] + branch[3][k]) / 2.0);
            assert!(base[0].hypot(base[2]) < 1e-3);
            assert!((0.2 * 3.048..0.8 * 3.048).contains(&base[1]));
            // They leave at a right angle.
            let tip = [0, 1, 2].map(|k| (branch[14][k] + branch[17][k]) / 2.0);
            assert!((tip[1] - base[1]).abs() < 1e-3);
            assert!((tip[0].hypot(tip[2]) - 0.4 * 3.048).abs() < 1e-3);
        }
    }

    #[test]
    fn skin_faces_outwards() {
        let trunk = grow(SAMPLE).branches;
        for triangle in trunk.indices.chunks(3) {
            let [a, b, c] = [0, 1, 2].map(|i| trunk.positions[triangle[i] as usize]);
            let normal = trunk.normals[triangle[0] as usize];
            let [u, v] = [sub(b, a), sub(c, a)];
            // Clockwise from outside in a left-handed space.
            let face = [
                u[1] * v[2] - u[2] * v[1],
                u[2] * v[0] - u[0] * v[2],
                u[0] * v[1] - u[1] * v[0],
            ];
            assert!(dot(face, normal) > 0.0);
        }
        for (position, normal) in trunk.positions.iter().zip(&trunk.normals).take(TRUNK) {
            assert!(position[0] * normal[0] + position[2] * normal[2] > 0.0);
        }
    }

    #[test]
    fn leaves_grow_near_branches_and_hang_on_their_attachment_point() {
        let leaves = grow(SAMPLE).leaves;
        assert_eq!(leaves.centers.len(), 5 * 4);
        for (i, [x, _, z]) in leaves.centers.iter().enumerate() {
            assert!(x.hypot(*z) < 0.5 * 3.048);
            assert!((dot(leaves.normals[i], leaves.normals[i]) - 1.0).abs() < 1e-3);
            let [[left, top], _, [right, bottom], _] = leaves.corners[i];
            let width = LEAF_WIDTHS[leaves.groups[i] as usize / 2] * 3.048;
            assert!((right - left - width).abs() < 1e-3);
            assert!((top - 0.75 * 0.6096).abs() < 1e-3 && (bottom + 0.25 * 0.6096).abs() < 1e-3);
        }
    }

    #[test]
    fn leaves_of_a_picture_and_its_mirror_image_are_different_groups() {
        let leaves = grow(SAMPLE).leaves;
        for (group, uvs) in leaves.groups.iter().zip(&leaves.uvs) {
            let mirrored = uvs[0][0] > uvs[1][0];
            assert_eq!(group % 2 == 1, mirrored);
        }
        let mut groups = leaves.groups;
        groups.sort();
        groups.dedup();
        assert_eq!(groups, [0, 1, 2, 3]);
    }

    #[test]
    fn keeps_how_leaves_rock_in_the_wind() {
        let tree = parse(tree_file(SAMPLE)).unwrap();
        assert_eq!((tree.leaf_throw, tree.leaf_frequency), (0.02, 0.4));

        let mut file = tree_file(SAMPLE);
        let start = file
            .windows(4)
            .position(|bytes| bytes == 5004_u32.to_le_bytes());
        file.drain(start.unwrap()..start.unwrap() + 16);
        let tree = parse(file).unwrap();
        assert_eq!((tree.leaf_throw, tree.leaf_frequency), (0.5, 0.5));
    }

    #[test]
    fn seed_decides_the_shape() {
        let positions = |seed| grow(Sample { seed, ..SAMPLE }).branches.positions;
        assert_eq!(positions(7), positions(7));
        assert_ne!(positions(7), positions(8));
    }

    #[test]
    fn small_branches_are_left_out() {
        let sample = Sample {
            branch_volume: 0.3,
            ..SAMPLE
        };
        assert_eq!(grow(sample).branches.positions.len(), TRUNK);
    }

    #[test]
    fn fronds_replace_branches() {
        let tree = grow(Sample {
            fronds: Some(1),
            ..SAMPLE
        });
        assert_eq!(tree.branches.positions.len(), TRUNK);
        // 5 branches with 2 crossed blades of 3 rows by 2 points.
        assert_eq!(tree.fronds.positions.len(), 5 * 2 * 3 * 2);
        for side in tree.fronds.positions.chunks(2) {
            let width = sub(side[1], side[0]);
            assert!((dot(width, width).sqrt() - 0.4 * 3.048 * 0.5).abs() < 1e-3);
        }
    }

    #[test]
    fn rejects_broken_files() {
        let file = tree_file(SAMPLE);
        assert!(parse(vec![]).is_err());
        assert!(parse(file[4..].to_vec()).is_err());
        assert!(parse(file[..file.len() - 1].to_vec()).is_err());
        assert!(parse([&file[..], &[1, 2, 3, 4]].concat()).is_err());
        let endless = tree_file(Sample {
            frequency: 1e9,
            ..SAMPLE
        });
        assert!(parse(endless).unwrap().grow().is_err());
    }

    #[test]
    fn rejects_huge_grids_before_building_them() {
        const HUGE: usize = u16::MAX as usize;
        let error = |change: fn(&mut SpeedTree)| {
            let mut tree = parse(tree_file(Sample {
                fronds: Some(1),
                ..SAMPLE
            }))
            .unwrap();
            change(&mut tree);
            tree.grow().unwrap_err().to_string()
        };
        let errors = [
            error(|tree| {
                tree.levels[0].segments = HUGE;
                tree.levels[0].cross_segments = HUGE;
            }),
            error(|tree| {
                tree.levels[1].segments = 1000;
                tree.fronds.folded = true;
                tree.fronds.profile_segments = HUGE;
            }),
            error(|tree| {
                tree.levels[1].segments = 1000;
                tree.fronds.blades = HUGE;
            }),
        ];
        assert_eq!(errors, ["SpeedTree is too large"; 3]);
    }
}
