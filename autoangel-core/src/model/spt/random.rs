/// Uniform random numbers that the tree library draws: a Park-Miller generator with
/// a Bays-Durham shuffle. A tree only grows into its shape with the same sequence.
pub struct TreeRandom {
    state: i64,
    shuffled: [f32; 128],
}

impl TreeRandom {
    pub fn new(seed: u32) -> Self {
        let mut random = TreeRandom {
            state: 0,
            shuffled: [0.0; 128],
        };
        random.reseed(seed);
        random
    }

    pub fn reseed(&mut self, seed: u32) {
        self.state = (seed as i32).max(1) as i64;
        for i in 0..self.shuffled.len() {
            self.shuffled[i] = self.raw();
        }
    }

    pub fn uniform(&mut self, min: f32, max: f32) -> f32 {
        let index = ((self.raw() * 128.0) as usize).min(127);
        let next = self.raw();
        min + (max - min) * std::mem::replace(&mut self.shuffled[index], next)
    }

    /// A random index below `len`, taken from a number below `range`.
    pub fn index(&mut self, len: usize, range: f32) -> usize {
        self.uniform(0.0, range) as usize % len
    }

    fn raw(&mut self) -> f32 {
        const MODULUS: i64 = 0x7FFF_FFFF;
        self.state = self.state * 16807 % MODULUS;
        self.state as f32 * 4.656_613e-10
    }
}

/// `rand()` of the C runtime on Windows, which places root flares.
pub struct FlareRandom(u32);

impl FlareRandom {
    pub fn new(seed: u32) -> Self {
        FlareRandom(seed)
    }

    pub fn uniform(&mut self, min: f32, max: f32) -> f32 {
        self.0 = self.0.wrapping_mul(214_013).wrapping_add(2_531_011);
        let unit = (self.0 >> 16 & 0x7FFF) as f32 / 32767.0;
        min + unit * (max - min)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn follows_known_sequences() {
        // The published check value of the "minimal standard" generator.
        let mut random = TreeRandom::new(1);
        random.state = 1;
        for _ in 0..10_000 {
            random.raw();
        }
        assert_eq!(random.state, 1_043_618_065);

        // srand(1) in Visual C++ gives 41, 18467, 6334.
        let mut flares = FlareRandom::new(1);
        let drawn = [0; 3].map(|_: i32| flares.uniform(0.0, 32767.0).round());
        assert_eq!(drawn, [41.0, 18467.0, 6334.0]);
    }

    #[test]
    fn reseeding_repeats_the_sequence() {
        let mut random = TreeRandom::new(7);
        let first = [0; 5].map(|_: i32| random.uniform(-1.0, 1.0));
        random.reseed(7);
        assert_eq!(first, [0; 5].map(|_: i32| random.uniform(-1.0, 1.0)));
    }
}
