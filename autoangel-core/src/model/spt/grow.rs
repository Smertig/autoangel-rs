//! Growing a tree from its parameters. Random numbers must be drawn in the same order as
//! the original library does, even those that change nothing here: this is what makes the
//! tree look like the one in the game. Inside, Z is up and the space is right-handed.

use super::random::{FlareRandom, TreeRandom};
use super::spline::lerp;
use super::{BranchLevel, Crowding, FlareSettings, SpeedTree};
use eyre::{Result, bail};
use std::cmp::Ordering;
use std::f32::consts::{PI, TAU};

type Vec3 = [f32; 3];
/// Rotation by rows. The first one is the direction in which a branch grows.
type Frame = [Vec3; 3];

/// The game takes sizes of trees for feet.
const METERS_PER_FOOT: f32 = 0.0254 * 12.0;
/// A child branch is thinner than its parent at least by this.
const MAX_CHILD_RADIUS: f32 = 0.85;
/// Angle between a leaf's stem and the branch.
const LEAF_ANGLE: f32 = 60.0;
/// Keeps the edge of a repeating texture off the end of a frond.
const FROND_V_LIMIT: f32 = 0.999;
/// Limits for broken files: vertices with attempts to grow a child, and nesting.
const MAX_WORK: usize = 1 << 18;
const MAX_LEVELS: usize = 16;

const DOWN: Vec3 = [0.0, 0.0, -1.0];
const IDENTITY: Frame = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]];

/// The most detailed model of a tree in meters, in the game's axes (Y is up). It stands on
/// the origin.
#[derive(Debug, Clone, Default)]
pub struct TreeGeometry {
    /// Trunk and branches with the bark texture.
    pub branches: TreeMesh,
    /// Two-sided sheets, with the same texture as the leaves.
    pub fronds: TreeMesh,
    pub leaves: LeafCards,
}

/// Triangles are clockwise from outside, as in other models.
#[derive(Debug, Clone, Default)]
pub struct TreeMesh {
    pub positions: Vec<Vec3>,
    pub normals: Vec<Vec3>,
    pub uvs: Vec<[f32; 2]>,
    pub indices: Vec<u16>,
}

/// Rectangles that always face the camera.
#[derive(Debug, Clone, Default)]
pub struct LeafCards {
    pub centers: Vec<Vec3>,
    /// For lighting only.
    pub normals: Vec<Vec3>,
    /// Corners go around the card: offsets from the center to the right and up on the screen.
    pub corners: Vec<[[f32; 2]; 4]>,
    pub uvs: Vec<[[f32; 2]; 4]>,
    /// Cards of a group turn in the wind together: the index of the picture multiplied by 2,
    /// plus 1 if it is mirrored.
    pub groups: Vec<u16>,
}

impl SpeedTree {
    pub fn grow(&self) -> Result<TreeGeometry> {
        if self.levels.len() > MAX_LEVELS {
            bail!("SpeedTree has {} branch levels", self.levels.len());
        }
        let mut grower = Grower {
            tree: self,
            size: self.size * METERS_PER_FOOT,
            random: TreeRandom::new(self.seed),
            flare_random: FlareRandom::new(self.flare_seed),
            limbs: vec![],
            guides: vec![],
            leaves: LeafCards::default(),
            ancestors: vec![],
            work_left: MAX_WORK,
        };
        let trunk = Shoot {
            base: [0.0; 3],
            place: 0.0,
            frame: IDENTITY,
            axis: [0.0, 0.0, 1.0],
            max_radius: f32::INFINITY,
        };
        grower.grow_branch(self.seed, 0, trunk)?;
        grower.finish()
    }
}

/// Where a branch or a leaf starts.
struct Shoot {
    base: Vec3,
    /// Place on the parent, 0..1 between its first and last child.
    place: f32,
    frame: Frame,
    axis: Vec3,
    max_radius: f32,
}

/// Point on the center line of a branch.
#[derive(Clone, Copy)]
struct Joint {
    pos: Vec3,
    frame: Frame,
    radius: f32,
    /// Distance from the base along the branch.
    distance: f32,
}

/// Skin of a branch.
struct Limb {
    mesh: TreeMesh,
    volume: f32,
}

/// Center line of a frond.
struct Guide {
    joints: Vec<Joint>,
    radius: f32,
    texture: usize,
    angle: f32,
    /// Importance for the level of detail.
    area: f32,
}

struct Flare {
    angle: f32,
    width: f32,
    length: f32,
    distance: f32,
}

struct Grower<'a> {
    tree: &'a SpeedTree,
    size: f32,
    random: TreeRandom,
    flare_random: FlareRandom,
    limbs: Vec<Limb>,
    guides: Vec<Guide>,
    leaves: LeafCards,
    /// Base and place of the branch being grown and those it grows from.
    ancestors: Vec<(Vec3, f32)>,
    work_left: usize,
}

impl Grower<'_> {
    fn grow_branch(&mut self, mut seed: u32, level: usize, shoot: Shoot) -> Result<()> {
        let info = &self.tree.levels[level];
        let is_frond = self.is_frond(level);
        let flares = if is_frond {
            vec![]
        } else {
            self.draw_flares(&info.flares)
        };

        let at = shoot.place;
        let random = &mut self.random;
        let length = info.length.evaluate(at, random) * self.size;
        let azimuth = random.uniform(-180.0, 180.0);
        let start_angle = info.start_angle.evaluate(at, random);
        let gravity = info.gravity.evaluate(at, random);
        let mut radius = info.radius.evaluate(at, random) * self.size;
        info.flexibility.evaluate(at, random);

        let tile = Tile {
            u: info.u_tile
                * if info.u_tile_absolute {
                    1.0
                } else {
                    radius * TAU
                },
            v: info.v_tile
                * if info.v_tile_absolute {
                    1.0
                } else {
                    length / self.size
                },
            twist: if seed.is_multiple_of(2) {
                info.twist
            } else {
                -info.twist
            },
            offset: if info.random_v_offset {
                azimuth + 0.5 + at
            } else {
                0.0
            },
        };

        let mut first_radius = radius * info.radius_scale.evaluate(0.0, random);
        if first_radius > shoot.max_radius {
            first_radius = shoot.max_radius;
            radius = first_radius;
        }
        if info.segments == 0 {
            return Ok(());
        }
        self.spend(&[info.segments + 1, info.cross_segments + 1, flares.len() + 1])?;

        let joints = self.grow_joints(info, &shoot, azimuth, start_angle, gravity, length, radius);
        self.ancestors.push((shoot.base, at));

        let is_last = level + 2 >= self.tree.levels.len();
        let children = (info.frequency / self.size * length) as usize;
        self.spend(&[children])?;
        if is_frond {
            self.add_guide(&joints, first_radius);
        } else {
            self.limbs
                .push(build_limb(&joints, length, info, &tile, &flares)?);
        }

        let branch_leaves = self.leaves.centers.len();
        for i in 0..children {
            let mut place = [info.first_child, info.last_child];
            if !is_last {
                seed = seed.wrapping_add(3);
                self.random.reseed(seed);
                if i == 0 {
                    // One child always grows near the end.
                    place = [0.85, 0.95].map(|p| lerp(info.first_child, info.last_child, p));
                }
            }
            let place = self.random.uniform(place[0], place[1]);
            let distance = place * length;
            let next = (1..joints.len())
                .find(|&j| distance < joints[j].distance)
                .unwrap_or(1);
            let [from, to] = [&joints[next - 1], &joints[next]];
            let between = (distance - from.distance) / (to.distance - from.distance);
            let parent_radius = lerp(from.radius, to.radius, between);
            let child = Shoot {
                base: [0, 1, 2].map(|k| lerp(from.pos[k], to.pos[k], between)),
                place: (place - info.first_child) / (info.last_child - info.first_child),
                frame: from.frame,
                axis: from.frame[0],
                max_radius: if parent_radius > 0.0 {
                    parent_radius * MAX_CHILD_RADIUS
                } else {
                    f32::INFINITY
                },
            };
            if is_last {
                self.grow_leaf(level + 1, child, branch_leaves);
            } else {
                self.random.reseed(seed);
                self.random.uniform(0.0, 1.0);
                self.grow_branch(seed, level + 1, child)?;
            }
        }

        self.ancestors.pop();
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    fn grow_joints(
        &mut self,
        info: &BranchLevel,
        shoot: &Shoot,
        azimuth: f32,
        start_angle: f32,
        gravity: f32,
        length: f32,
        radius: f32,
    ) -> Vec<Joint> {
        let random = &mut self.random;
        let mut joints: Vec<Joint> = Vec::with_capacity(info.segments + 1);

        let turn = info.disturbance.deviation(0.0, random);
        let pitch = info.disturbance.deviation(0.0, random);
        let axis = shoot.frame.map(|row| dot(row, shoot.axis));
        let frame = compose(&rotation(azimuth, axis), &shoot.frame);
        let frame = compose(&bend(start_angle + pitch, turn), &frame);
        let first_radius = radius * info.radius_scale.evaluate(0.0, random);
        info.flexibility_scale.evaluate(0.0, random);
        let lift = gravity * angle_profile(info, 0.0, random);
        joints.push(Joint {
            pos: shoot.base,
            frame: pull(&frame, lift),
            radius: first_radius,
            distance: 0.0,
        });

        for i in 1..=info.segments {
            let at = (i as f32 / info.segments as f32).powf(info.segment_packing);
            let last = &joints[i - 1];
            let radius = radius * info.radius_scale.evaluate(at, random);
            info.flexibility_scale.evaluate(at, random);
            let frame = pull(&last.frame, gravity * angle_profile(info, at, random));
            let turn = info.disturbance.deviation(at, random);
            let pitch = info.disturbance.deviation(at, random);
            let distance = at * length;
            joints.push(Joint {
                pos: add(last.pos, scale(last.frame[0], distance - last.distance)),
                frame: compose(&bend(pitch, turn), &frame),
                radius,
                distance,
            });
        }
        joints
    }

    fn draw_flares(&mut self, info: &FlareSettings) -> Vec<Flare> {
        if info.count == 0 {
            return vec![];
        }
        let random = &mut self.flare_random;
        let first = random.uniform(0.0, TAU);
        let step = TAU / info.count as f32;
        let around =
            |random: &mut FlareRandom, mean: f32, by: f32| random.uniform(mean - by, mean + by);
        (0..info.count)
            .map(|i| Flare {
                angle: (first + i as f32 * random.uniform(info.balance * step, step)) % TAU,
                width: around(random, info.width, info.width_variance).to_radians(),
                length: around(random, info.length, info.length_variance),
                distance: around(random, info.distance, info.distance_variance),
            })
            .collect()
    }

    fn add_guide(&mut self, joints: &[Joint], first_radius: f32) {
        let length: f32 = joints
            .windows(2)
            .map(|pair| norm(sub(pair[1].pos, pair[0].pos)))
            .sum();
        let mut guide = Guide {
            joints: joints.to_vec(),
            radius: length * 0.5,
            texture: 0,
            angle: 0.0,
            area: length * first_radius,
        };
        let textures = &self.tree.fronds.textures;
        if !textures.is_empty() {
            guide.texture = self.random.index(textures.len(), 100_000.0);
            let texture = &textures[guide.texture];
            guide.radius *= texture.aspect * texture.scale;
            let side = if self.guides.len().is_multiple_of(2) {
                -1.0
            } else {
                1.0
            };
            guide.angle = side * self.random.uniform(texture.min_angle, texture.max_angle);
        }
        self.guides.push(guide);
    }

    /// Grow a leaf, unless it would be too close to others: to all of them or to those
    /// since `branch_leaves`.
    fn grow_leaf(&mut self, level: usize, shoot: Shoot, branch_leaves: usize) {
        let tree = self.tree;
        let info = &tree.levels[level];
        let settings = &tree.leaves;
        let random = &mut self.random;

        let length = info.length.evaluate(shoot.place, random) * self.size;
        let axis = shoot.frame.map(|row| dot(row, shoot.axis));
        let azimuth = random.uniform(-180.0, 180.0);
        let frame = compose(&rotation(azimuth, axis), &shoot.frame);
        let outwards = compose(&bend(LEAF_ANGLE, 0.0), &frame)[0];
        let center = add(
            shoot.base,
            scale(outwards, length / info.segments.max(1) as f32),
        );

        let maps = &tree.leaf_maps;
        let has_blossoms = maps.iter().any(|map| map.blossom);
        let (branch_base, branch_place) = self.ancestors[self.ancestors.len() - 1];
        let blossom_place = match settings.blossom_level {
            0 => branch_place,
            _ => shoot.place,
        };
        let blossom = has_blossoms
            && blossom_place > settings.blossom_distance
            && random.uniform(0.0, 1.0) <= settings.blossom_weight;
        let candidates: Vec<usize> = (0..maps.len())
            .filter(|&i| maps[i].blossom == blossom)
            .collect();
        if candidates.is_empty() {
            return;
        }
        // Each picture is used as is and mirrored.
        let range = if blossom { 100_000.0 } else { 1_000_000.0 };
        let choice = random.index(candidates.len() * 2, range);
        let (index, mirrored) = (candidates[choice / 2], choice % 2 == 1);
        let map = &maps[index];
        let size = map.size.map(|s| s * self.size);

        let others = match settings.crowding {
            Crowding::None => &[],
            Crowding::SameBranch => &self.leaves.centers[branch_leaves..],
            Crowding::WholeTree => &self.leaves.centers[..],
        };
        let room = size[0].max(size[1]) * settings.spacing;
        if others
            .iter()
            .any(|other| (0..3).all(|k| (center[k] - other[k]).abs() < room))
        {
            return;
        }
        // A further group of leaves that turn together, and the color; the game uses neither.
        random.uniform(0.0, 1.0);
        random.uniform(0.0, 1.0);

        // Leaves are lit as a crown: away from the base of a branch that is
        // `blossom_level` levels up, and darker inside.
        let up = |levels: usize| {
            let index = self.ancestors.len().checked_sub(levels + 1);
            index.map(|i| self.ancestors[i])
        };
        let crown_base = up(settings.blossom_level).map_or(branch_base, |(base, _)| base);
        let crown = normalize_or(sub(center, crown_base), outwards);
        let normal = [0, 1, 2].map(|k| lerp(crown[k], outwards[k], map.normal_variance));
        let mut normal = normalize_or(normal, crown);
        if settings.dimming {
            let depth: f32 = (0..settings.blossom_level)
                .map_while(up)
                .map(|(_, place)| place)
                .product();
            let shade = (1.0 - shoot.place * depth) * settings.dimming_scale * 2.0;
            normal = normalize_or(add(normal, scale(DOWN, shade)), normal);
        }

        // Mirrored are, oddly, the attachment points of pictures used as is.
        let origin_x = if mirrored {
            map.origin[0]
        } else {
            1.0 - map.origin[0]
        };
        let (left, right) = ((origin_x - 1.0) * size[0], origin_x * size[0]);
        let (top, bottom) = ((1.0 - map.origin[1]) * size[1], -map.origin[1] * size[1]);
        let mut uvs = match tree.leaf_uvs.get(index) {
            Some(&[u0, v0, u1, v1, u2, v2, u3, v3]) => [[u0, -v0], [u1, -v1], [u2, -v2], [u3, -v3]],
            None => [[0.0, 1.0], [1.0, 1.0], [1.0, 0.0], [0.0, 0.0]],
        };
        if mirrored {
            let [u0, u1, u2, u3] = uvs.map(|uv| uv[0]);
            uvs = [
                [u1, uvs[0][1]],
                [u0, uvs[1][1]],
                [u3, uvs[2][1]],
                [u2, uvs[3][1]],
            ];
        }
        self.leaves.centers.push(center);
        self.leaves.normals.push(normal);
        self.leaves
            .corners
            .push([[left, top], [right, top], [right, bottom], [left, bottom]]);
        self.leaves.uvs.push(uvs);
        self.leaves
            .groups
            .push((index * 2 + usize::from(mirrored)) as u16);
    }

    /// Leave out what the game doesn't show even close up, and join the rest.
    fn finish(mut self) -> Result<TreeGeometry> {
        let tree = self.tree;
        let limbs = std::mem::take(&mut self.limbs);
        let volumes: Vec<f32> = limbs.iter().map(|limb| limb.volume).collect();
        let largest = volumes.iter().copied().fold(0.0, f32::max);
        let kept = self.most_important(
            &volumes,
            tree.large_branches,
            tree.branch_fuzziness,
            largest,
            tree.branch_volume,
        );
        let mut branches = TreeMesh::default();
        for index in kept {
            branches.append(&limbs[index].mesh)?;
        }

        // In between the library builds simplified crowns, drawing more numbers. They only
        // affect which of the less important fronds are left out.
        let guides = std::mem::take(&mut self.guides);
        let areas: Vec<f32> = guides.iter().map(|guide| guide.area).collect();
        let largest = areas.iter().copied().fold(0.0, f32::max);
        let settings = &tree.fronds;
        let kept = self.most_important(
            &areas,
            settings.large,
            settings.fuzziness,
            largest * largest,
            settings.area,
        );
        let mut fronds = TreeMesh::default();
        for index in kept {
            self.build_frond(&guides[index], &mut fronds)?;
        }

        for mesh in [&mut branches, &mut fronds] {
            mesh.positions.iter_mut().for_each(swap_yz);
            mesh.normals.iter_mut().for_each(swap_yz);
        }
        self.leaves.centers.iter_mut().for_each(swap_yz);
        self.leaves.normals.iter_mut().for_each(swap_yz);
        Ok(TreeGeometry {
            branches,
            fronds,
            leaves: self.leaves,
        })
    }

    /// Indices of parts that give `share` of the total weight: first the largest ones,
    /// then others by weight mixed at random with `blend_to`.
    fn most_important(
        &mut self,
        weights: &[f32],
        large: f32,
        fuzziness: f32,
        blend_to: f32,
        share: f32,
    ) -> Vec<usize> {
        let largest = weights.iter().copied().fold(0.0, f32::max);
        let mut order: Vec<(f32, usize)> = Vec::with_capacity(weights.len());
        for (index, &weight) in weights.iter().enumerate() {
            let importance = if weight > largest * (1.0 - large) {
                f32::INFINITY
            } else {
                let fuzz = self.random.uniform(0.0, fuzziness);
                lerp(weight, blend_to, fuzz).max(0.0)
            };
            order.push((importance, index));
        }
        order.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(Ordering::Equal));

        let target = share * weights.iter().sum::<f32>();
        let mut reached = 0.0;
        order
            .into_iter()
            .map(|(_, index)| index)
            .take_while(|&index| {
                let wanted = reached < target;
                reached += weights[index];
                wanted
            })
            .collect()
    }

    fn build_frond(&mut self, guide: &Guide, mesh: &mut TreeMesh) -> Result<()> {
        let settings = &self.tree.fronds;
        let joints = &guide.joints;
        let uvs = self.tree.frond_uvs.get(guide.texture);
        // Points across the frond, relative to its center line, with their normals.
        let mut sheets: Vec<Vec<(Vec3, Vec3)>> = vec![];
        if settings.folded {
            let count = settings.profile_segments.max(2);
            self.spend(&[joints.len(), 2 * count - 1])?;
            let sag = settings.profile.evaluate(0.0, &mut self.random) * guide.radius;
            let half: Vec<Vec3> = (0..count)
                .map(|i| {
                    let at = 1.0 - i as f32 / (count - 1) as f32;
                    let height = settings.profile.evaluate(at, &mut self.random) * guide.radius;
                    [0.0, -at * guide.radius, height - sag]
                })
                .collect();
            let other_half = half.iter().rev().skip(1).map(|&[x, y, z]| [x, -y, z]);
            let points: Vec<Vec3> = half.iter().copied().chain(other_half).collect();
            let slope = |i: usize| {
                let [_, y, z] = sub(points[i + 1], points[i]);
                z.atan2(y)
            };
            let sheet = (0..points.len()).map(|i| {
                let angle = match i {
                    0 => slope(0),
                    _ if i == points.len() - 1 => slope(i - 1),
                    _ if i == count - 1 => 0.0,
                    _ => (slope(i - 1) + slope(i)) * 0.5,
                };
                (points[i], [0.0, -angle.sin(), angle.cos()])
            });
            sheets.push(sheet.collect());
        } else {
            self.spend(&[joints.len(), settings.blades, 2])?;
            for blade in 0..settings.blades {
                let turn = rotation(180.0 / settings.blades as f32 * blade as f32, IDENTITY[0]);
                let side = scale(turn[1], guide.radius);
                sheets.push([scale(side, -1.0), side].map(|p| (p, [0.0; 3])).to_vec());
            }
        }

        let tilt = rotation(guide.angle, IDENTITY[0]);
        for sheet in sheets {
            let columns = sheet.len();
            let start = mesh.positions.len();
            for (row, joint) in joints.iter().enumerate() {
                let frame = compose(&tilt, &joint.frame);
                let previous = match row {
                    0 => frame,
                    _ => compose(&tilt, &joints[row - 1].frame),
                };
                let place = |v: Vec3| {
                    let here = match row + 1 == joints.len() && !settings.folded {
                        true => previous,
                        false => frame,
                    };
                    scale(add(turn(v, &here), turn(v, &previous)), 0.5)
                };
                // Blades have no thickness; they are lit from the base outwards.
                let along = sub(joints[row.max(1)].pos, joints[0].pos);
                for &(point, normal) in &sheet {
                    let normal = match settings.folded {
                        true => place(normal),
                        false => along,
                    };
                    mesh.positions.push(add(joint.pos, place(point)));
                    mesh.normals.push(normalize_or(normal, frame[2]));
                    mesh.uvs.push([0.0; 2]);
                }
            }
            for column in 0..columns {
                let mut lengths = vec![0.0];
                for row in 1..joints.len() {
                    let index = start + row * columns + column;
                    let step = sub(mesh.positions[index], mesh.positions[index - columns]);
                    lengths.push(lengths[row - 1] + norm(step));
                }
                let total = lengths[joints.len() - 1].max(f32::MIN_POSITIVE);
                let u = column as f32 / (columns - 1) as f32;
                for (row, length) in lengths.iter().enumerate() {
                    let v = FROND_V_LIMIT * length / total;
                    mesh.uvs[start + row * columns + column] = match uvs {
                        Some(&[u0, v0, u1, _, _, v2, ..]) => [lerp(u1, u0, u), -lerp(v2, v0, v)],
                        None => [u, -v],
                    };
                }
            }
            mesh.add_grid(start, joints.len(), columns)?;
        }
        Ok(())
    }

    fn is_frond(&self, level: usize) -> bool {
        self.tree.fronds.enabled && level >= self.tree.fronds.level
    }

    /// Take the product of `counts` from the limit of work. It may not fit in 32 bits.
    fn spend(&mut self, counts: &[usize]) -> Result<()> {
        let work = counts.iter().copied().fold(1, usize::saturating_mul);
        match self.work_left.checked_sub(work) {
            Some(left) => self.work_left = left,
            None => bail!("SpeedTree is too large"),
        }
        Ok(())
    }
}

impl TreeMesh {
    /// Triangles between points laid out in rows, clockwise when columns go
    /// counterclockwise around the direction of rows.
    fn add_grid(&mut self, start: usize, rows: usize, columns: usize) -> Result<()> {
        if start + rows * columns > u16::MAX as usize {
            bail!("SpeedTree has too many vertices");
        }
        for row in 1..rows {
            for column in 1..columns {
                let next = start + row * columns + column;
                let [a, b, c, d] =
                    [next - columns - 1, next - columns, next - 1, next].map(|i| i as u16);
                self.indices.extend([a, c, b, b, c, d]);
            }
        }
        Ok(())
    }

    fn append(&mut self, other: &TreeMesh) -> Result<()> {
        let start = self.positions.len();
        if start + other.positions.len() > u16::MAX as usize {
            bail!("SpeedTree has too many vertices");
        }
        self.positions.extend(&other.positions);
        self.normals.extend(&other.normals);
        self.uvs.extend(&other.uvs);
        self.indices
            .extend(other.indices.iter().map(|i| i + start as u16));
        Ok(())
    }
}

/// How the bark texture lies on a branch.
struct Tile {
    u: f32,
    v: f32,
    twist: f32,
    offset: f32,
}

fn build_limb(
    joints: &[Joint],
    length: f32,
    info: &BranchLevel,
    tile: &Tile,
    flares: &[Flare],
) -> Result<Limb> {
    let columns = info.cross_segments + 1;
    let mut mesh = TreeMesh::default();
    for joint in joints {
        let at = joint.distance / length;
        for column in 0..columns {
            let around = column as f32 / info.cross_segments as f32;
            let angle = around * TAU;
            let bulge: f32 = flares
                .iter()
                .map(|flare| flare.reach(angle, at, &info.flares))
                .sum();
            let outwards = add(
                scale(joint.frame[1], angle.cos()),
                scale(joint.frame[2], angle.sin()),
            );
            let radius = joint.radius * (1.0 + bulge);
            mesh.positions.push(add(joint.pos, scale(outwards, radius)));
            mesh.uvs.push([
                around * tile.u + at * tile.twist,
                -(at + tile.offset) * tile.v,
            ]);
        }
    }
    // Less than two sides make no skin, but such a branch still counts by its volume.
    if columns > 2 {
        for (row, joint) in joints.iter().enumerate() {
            for column in 0..columns {
                let point = |row: usize, column: usize| mesh.positions[row * columns + column];
                let previous = column.checked_sub(1).unwrap_or(columns - 2);
                let next = if column + 1 == columns { 1 } else { column + 1 };
                let around = normalize_or(sub(point(row, next), point(row, previous)), [0.0; 3]);
                let along = sub(
                    point((row + 1).min(joints.len() - 1), column),
                    point(row.saturating_sub(1), column),
                );
                let normal = normalize_or(cross(around, along), joint.frame[0]);
                mesh.normals.push(normal);
            }
        }
        mesh.add_grid(0, joints.len(), columns)?;
    } else {
        mesh = TreeMesh::default();
    }
    let volume = joints
        .windows(2)
        .map(|pair| norm(sub(pair[1].pos, pair[0].pos)) * (pair[0].radius + pair[1].radius))
        .sum();
    Ok(Limb { mesh, volume })
}

impl Flare {
    /// By which part of the radius the branch is thicker at an angle and a place along it.
    fn reach(&self, angle: f32, at: f32, info: &FlareSettings) -> f32 {
        let apart = (angle - self.angle).abs();
        let apart = if apart > PI { TAU - apart } else { apart };
        if apart >= self.width || at >= self.length {
            return 0.0;
        }
        self.distance
            * (1.0 - apart / self.width).powf(info.width_exponent)
            * ((self.length - at) / self.length).powf(info.length_exponent)
    }
}

/// How strongly gravity bends a branch at a place, from -1 to 1. Positive is down.
fn angle_profile(info: &BranchLevel, at: f32, random: &mut TreeRandom) -> f32 {
    1.0 - 2.0 * info.angle_profile.evaluate(at, random)
}

/// Turn a branch towards the ground by a share of the angle left; less if it is almost
/// vertical already.
fn pull(frame: &Frame, share: f32) -> Frame {
    let angle = dot(frame[0], DOWN).clamp(-1.0, 1.0).acos().to_degrees();
    let slant = 1.0 - (90.0 - angle).abs() / 90.0;
    let axis = normalize_or(cross(frame[0], DOWN), [0.0; 3]);
    if axis == [0.0; 3] {
        return *frame;
    }
    compose(frame, &rotation(share * angle * slant, axis))
}

/// Rotation around an axis by degrees; a vector is multiplied from the left.
fn rotation(degrees: f32, [x, y, z]: Vec3) -> Frame {
    let (s, c) = degrees.to_radians().sin_cos();
    let t = 1.0 - c;
    [
        [t * x * x + c, t * x * y + s * z, t * x * z - s * y],
        [t * x * y - s * z, t * y * y + c, t * y * z + s * x],
        [t * x * z + s * y, t * y * z - s * x, t * z * z + c],
    ]
}

/// Rotation around Y and then around Z.
fn bend(y: f32, z: f32) -> Frame {
    compose(&rotation(y, [0.0, 1.0, 0.0]), &rotation(z, [0.0, 0.0, 1.0]))
}

fn compose(a: &Frame, b: &Frame) -> Frame {
    a.map(|row| turn(row, b))
}

fn turn([x, y, z]: Vec3, frame: &Frame) -> Vec3 {
    [0, 1, 2].map(|k| x * frame[0][k] + y * frame[1][k] + z * frame[2][k])
}

fn add(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

fn sub(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

fn scale(v: Vec3, by: f32) -> Vec3 {
    v.map(|x| x * by)
}

fn dot(a: Vec3, b: Vec3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn cross(a: Vec3, b: Vec3) -> Vec3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}

fn norm(v: Vec3) -> f32 {
    dot(v, v).sqrt()
}

fn normalize_or(v: Vec3, fallback: Vec3) -> Vec3 {
    let length = norm(v);
    if length > f32::MIN_POSITIVE {
        scale(v, 1.0 / length)
    } else {
        fallback
    }
}

/// From the tree's axes to the game's.
fn swap_yz(v: &mut Vec3) {
    v.swap(1, 2);
}
