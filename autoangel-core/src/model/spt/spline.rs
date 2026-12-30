use super::random::TreeRandom;
use eyre::{Result, bail, eyre};

const SAMPLES: usize = 500;

/// A tree parameter that changes along a branch: a Bezier curve over 0..1
/// scaled to `min..max`, with a random deviation.
#[derive(Debug, Clone, Default)]
pub struct Spline {
    min: f32,
    max: f32,
    variance: f32,
    /// Values at even steps; empty when the file has no such parameter.
    samples: Vec<f32>,
}

struct ControlPoint {
    at: [f32; 2],
    /// Unit direction times length.
    handle: [f32; 2],
}

impl Spline {
    /// Parse `BezierSpline min max variance { count (x y tangent_x tangent_y length)* }`.
    pub fn parse(text: &str) -> Result<Self> {
        let mut tokens = text.split_ascii_whitespace();
        if tokens.next() != Some("BezierSpline") {
            bail!("Not a spline: {text:?}");
        }
        let mut numbers = tokens
            .filter(|token| !matches!(*token, "{" | "}"))
            .map(|token| {
                token
                    .parse::<f32>()
                    .map_err(|e| eyre!("Spline value {token:?}: {e}"))
            });
        let mut next = || numbers.next().ok_or_else(|| eyre!("Spline is cut short"))?;

        let (min, max, variance) = (next()?, next()?, next()?);
        let count = next()? as usize;
        if count < 2 {
            bail!("Spline has {count} control points");
        }
        let mut points = Vec::new();
        for _ in 0..count {
            let at = [next()?, next()?];
            let tangent = [next()?, next()?];
            let scale = next()? / tangent[0].hypot(tangent[1]).max(f32::MIN_POSITIVE);
            points.push(ControlPoint {
                at,
                handle: tangent.map(|t| t * scale),
            });
        }
        Ok(Spline {
            min,
            max,
            variance,
            samples: sample(&points),
        })
    }

    /// Value at `at` (0..1) with its random deviation.
    pub fn evaluate(&self, at: f32, random: &mut TreeRandom) -> f32 {
        if self.samples.is_empty() {
            return 0.0;
        }
        let position = at.clamp(0.0, 1.0) * (SAMPLES - 1) as f32;
        let index = position as usize;
        let value = match self.samples.get(index + 1) {
            Some(next) => lerp(self.samples[index], *next, position - index as f32),
            None => self.samples[index],
        };
        value * (self.max - self.min) + self.min + random.uniform(-self.variance, self.variance)
    }

    /// Only the random deviation, scaled by the curve.
    pub fn deviation(&self, at: f32, random: &mut TreeRandom) -> f32 {
        if self.samples.is_empty() {
            return 0.0;
        }
        let index = (at.clamp(0.0, 1.0) * (SAMPLES - 1) as f32 + 0.5) as usize;
        let range = self.variance * self.samples[index];
        random.uniform(-range, range)
    }
}

/// Y of the curve at even steps of X. The curve itself is only known by its parameter.
fn sample(points: &[ControlPoint]) -> Vec<f32> {
    let curve: Vec<[f32; 2]> = (0..SAMPLES)
        .map(|i| point_on_curve(points, i as f32 / SAMPLES as f32))
        .collect();
    let mut samples = vec![points[0].at[1]];
    let mut segment = 0;
    for i in 1..SAMPLES - 1 {
        let x = i as f32 / SAMPLES as f32;
        if let Some(found) =
            (segment..SAMPLES - 1).find(|&j| (curve[j][0]..curve[j + 1][0]).contains(&x))
        {
            segment = found;
        }
        let [from, to] = [curve[segment], curve[segment + 1]];
        samples.push(lerp(from[1], to[1], (x - from[0]) / (to[0] - from[0])));
    }
    samples.push(points[points.len() - 1].at[1]);
    samples
}

fn point_on_curve(points: &[ControlPoint], at: f32) -> [f32; 2] {
    let position = at * (points.len() - 1) as f32;
    let index = (position as usize).min(points.len() - 2);
    let t = position - index as f32;
    let [from, to] = [&points[index], &points[index + 1]];
    [0, 1].map(|k| {
        let mut hull = [
            from.at[k],
            from.at[k] + from.handle[k],
            to.at[k] - to.handle[k],
            to.at[k],
        ];
        for last in (0..3).rev() {
            for i in 0..=last {
                hull[i] = lerp(hull[i], hull[i + 1], t);
            }
        }
        hull[0]
    })
}

pub fn lerp(from: f32, to: f32, at: f32) -> f32 {
    from + (to - from) * at
}

#[cfg(test)]
mod tests {
    use super::*;

    const RISE: &str = "BezierSpline 2 6 0\n{\n\t2\n\t0 0 1 1 0.1\n\t1 1 1 1 0.1\n\n}\n";

    #[test]
    fn scales_the_curve_to_its_range() {
        let mut random = TreeRandom::new(1);
        let spline = Spline::parse(RISE).unwrap();
        for (at, expected) in [(0.0, 2.0), (0.5, 4.0), (1.0, 6.0), (2.0, 6.0)] {
            assert!((spline.evaluate(at, &mut random) - expected).abs() < 0.02);
        }
    }

    #[test]
    fn deviation_follows_the_curve() {
        let mut random = TreeRandom::new(1);
        let spline = Spline::parse(&RISE.replace("2 6 0", "0 0 10")).unwrap();
        assert_eq!(spline.deviation(0.0, &mut random), 0.0);
        let drawn: Vec<f32> = (0..50)
            .map(|_| spline.deviation(1.0, &mut random))
            .collect();
        assert!(drawn.iter().all(|d| d.abs() <= 10.0));
        assert!(drawn.iter().any(|d| d.abs() > 5.0));
    }

    #[test]
    fn rejects_broken_text() {
        assert!(Spline::parse("Line 0 1 0").is_err());
        assert!(Spline::parse("BezierSpline 0 1 0 { 2 0 0 1 1").is_err());
        assert!(Spline::parse("BezierSpline 0 1 0 { 1 0 0 1 1 0.1 }").is_err());
    }
}
