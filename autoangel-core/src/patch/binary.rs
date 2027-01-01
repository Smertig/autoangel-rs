//! Writing of binary changes, which `diffy` can only read.

use miniz_oxide::deflate::compress_to_vec_zlib;

const ALPHABET: &[u8; 85] =
    b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~";
/// Bytes encoded in one line.
const LINE: usize = 52;
const COMPRESSION: u8 = 6;

pub(super) fn write(old: &[u8], new: &[u8], out: &mut Vec<u8>) {
    out.extend_from_slice(b"GIT binary patch\n");
    write_change(old, new, out);
    write_change(new, old, out);
}

fn write_change(from: &[u8], to: &[u8], out: &mut Vec<u8>) {
    // Git itself has no delta against an empty file, and offsets in a delta are 32-bit
    if !from.is_empty() && !to.is_empty() && u32::try_from(from.len()).is_ok() {
        let delta = create_delta(from, to);
        if delta.len() < to.len() {
            return write_block("delta", &delta, out);
        }
    }
    write_block("literal", to, out);
}

fn write_block(kind: &str, data: &[u8], out: &mut Vec<u8>) {
    out.extend_from_slice(format!("{kind} {}\n", data.len()).as_bytes());
    for line in compress_to_vec_zlib(data, COMPRESSION).chunks(LINE) {
        out.push(match line.len() as u8 {
            len @ 1..=26 => b'A' + len - 1,
            len => b'a' + len - 27,
        });
        for group in line.chunks(4) {
            let mut bytes = [0; 4];
            bytes[..group.len()].copy_from_slice(group);
            let mut value = u32::from_be_bytes(bytes);
            let mut digits = [0; 5];
            for digit in digits.iter_mut().rev() {
                *digit = ALPHABET[(value % 85) as usize];
                value /= 85;
            }
            out.extend_from_slice(&digits);
        }
        out.push(b'\n');
    }
    out.push(b'\n');
}

// --- Delta of git packs: sizes of both versions, then instructions to copy a part of the base
// (0x80 and flags of the following bytes of offset and size) or to insert the next 1-127 bytes ---

const MATCH: usize = 16;
const MAX_COPY: usize = 0x10000;
const MAX_INSERT: usize = 0x7f;

fn create_delta(base: &[u8], target: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    write_size(base.len(), &mut out);
    write_size(target.len(), &mut out);

    // Every block of the base by its hash; the first of equal ones is kept
    let bits = (base.len() / MATCH).max(1).next_power_of_two().ilog2() + 1;
    let mut blocks = vec![u32::MAX; 1 << bits];
    for (i, block) in base.chunks_exact(MATCH).enumerate() {
        let slot = &mut blocks[block_hash(block, bits)];
        if *slot == u32::MAX {
            *slot = (i * MATCH) as u32;
        }
    }

    let mut inserted = 0; // start of the bytes of `target` not written yet
    let mut at = 0;
    let mut shift = 0isize; // where the last copy came from, relative to its place
    while at + MATCH <= target.len() {
        let block = &target[at..at + MATCH];
        let matches = |from: &usize| base.get(*from..*from + MATCH) == Some(block);
        // After a changed byte the same place usually goes on
        let found = at.checked_add_signed(shift).filter(matches).or_else(|| {
            let from = blocks[block_hash(block, bits)];
            Some(from as usize)
                .filter(|_| from != u32::MAX)
                .filter(matches)
        });
        let Some(mut from) = found else {
            at += 1;
            continue;
        };

        let back = common(base[..from].iter().rev(), target[inserted..at].iter().rev());
        from -= back;
        at -= back;
        let len = common(base[from..].iter(), target[at..].iter());

        write_insert(&target[inserted..at], &mut out);
        write_copy(from, len, &mut out);
        shift = from as isize - at as isize;
        at += len;
        inserted = at;
    }
    write_insert(&target[inserted..], &mut out);
    out
}

fn block_hash(block: &[u8], bits: u32) -> usize {
    let value = u128::from_le_bytes(block.try_into().unwrap());
    let mixed = (value as u64).wrapping_mul(0x9e37_79b9_7f4a_7c15)
        ^ ((value >> 64) as u64).wrapping_mul(0xc2b2_ae3d_27d4_eb4f);
    (mixed.wrapping_mul(0x9e37_79b9_7f4a_7c15) >> (64 - bits)) as usize
}

fn common<'a>(a: impl Iterator<Item = &'a u8>, b: impl Iterator<Item = &'a u8>) -> usize {
    a.zip(b).take_while(|(a, b)| a == b).count()
}

fn write_size(mut size: usize, out: &mut Vec<u8>) {
    while size >= 0x80 {
        out.push(size as u8 | 0x80);
        size >>= 7;
    }
    out.push(size as u8);
}

fn write_insert(data: &[u8], out: &mut Vec<u8>) {
    for part in data.chunks(MAX_INSERT) {
        out.push(part.len() as u8);
        out.extend_from_slice(part);
    }
}

fn write_copy(mut from: usize, mut len: usize, out: &mut Vec<u8>) {
    while len > 0 {
        let size = len.min(MAX_COPY);
        // A size of 0 stands for the maximum
        let size_bytes = (size % MAX_COPY) as u32;
        let bytes = (from as u32).to_le_bytes();
        let bytes = bytes.into_iter().chain(size_bytes.to_le_bytes());
        let flags = out.len();
        out.push(0x80);
        for (i, byte) in bytes.enumerate() {
            if byte != 0 {
                out[flags] |= 1 << i;
                out.push(byte);
            }
        }
        from += size;
        len -= size;
    }
}
