use super::*;
use std::path::{Path, PathBuf};
use std::process::Command;

type Content = Option<Vec<u8>>;

/// The same numbers on every run.
struct Random(u64);

impl Random {
    fn below(&mut self, limit: usize) -> usize {
        self.0 = self.0.wrapping_mul(0x5851_f42d_4c95_7f2d).wrapping_add(11);
        ((self.0 >> 33) as usize) % limit
    }

    fn bytes(&mut self, len: usize) -> Vec<u8> {
        (0..len).map(|_| self.below(256) as u8).collect()
    }
}

fn text(s: &str) -> Content {
    Some(s.as_bytes().to_vec())
}

fn numbered(lines: std::ops::Range<u32>) -> String {
    lines.map(|i| format!("line {i}\n")).collect()
}

/// Every kind of change: path, old and new content.
fn cases() -> Vec<(&'static str, Content, Content)> {
    let long = numbered(0..100);
    let gbk = |name: &[u8]| Some([b"Path: ", name, b".gfx\r\nScale: 1\r\n"].concat());
    let binary = Random(1).bytes(200_000);
    let mut edited = binary.clone();
    edited[150_000] ^= 1;
    edited.splice(70_000..70_010, *b"\0inserted text");
    edited.drain(..100);
    edited.extend_from_slice(&[0; 90_000]); // a copy is longer than one instruction holds

    vec![
        (
            "models/edited.ecm",
            text(&long),
            text(
                &long
                    .replace("line 5\n", "new\nnew 2\n")
                    .replace("line 12\n", "")
                    .replace("line 90\n", "x\n"),
            ),
        ),
        ("gfx/gbk.gfx", gbk(b"\xce\xe4\xc6\xf7"), gbk(b"\xbd\xa3")),
        ("a/no newline.txt", text("a\nb"), text("a\nb\n")),
        ("a/lost newline.txt", text("a\nb\n"), text("a\nc")),
        (
            "a/ends.txt",
            text("a\nb\nc\nd\n"),
            text("0\na\nb\nc\nd\ne\n"),
        ),
        (
            "a/like a header.txt",
            text("-- a\n-- b\n"),
            text("++ a\n@@ -1 +1 @@\n"),
        ),
        ("a/emptied.txt", text("a\nb\n"), text("")),
        ("a/filled.txt", text(""), text("a\n")),
        ("a/added.txt", None, text("a\nb\n")),
        ("a/added empty.txt", None, text("")),
        ("a/removed.txt", text("a\nb"), None),
        ("a/removed empty.txt", text(""), None),
        ("models/武器/剑 1.ski", Some(binary.clone()), Some(edited)),
        ("models/added.ski", None, Some(Random(2).bytes(1000))),
        ("models/removed.ski", Some(Random(3).bytes(1000)), None),
        ("models/short.ski", Some(vec![0]), Some(vec![0, 1])),
        ("models/emptied.ski", Some(vec![0; 100]), text("")),
        ("models/filled.ski", text(""), Some(vec![0; 100])),
        ("models/to text.ski", Some(vec![0; 100]), text("a\n")),
        #[cfg(not(windows))]
        ("a/space at end ", Some(vec![0]), text("b\n")),
        #[cfg(not(windows))]
        ("diff --git a/b", text("a\n"), text("b\n")),
        #[cfg(not(windows))]
        ("a/\"quoted\".txt", text("a\n"), text("b\n")),
    ]
}

fn build(files: &[(&str, Content, Content)], description: &str) -> Vec<u8> {
    let mut builder = PatchBuilder::new();
    let mut parts = Vec::new();
    for (path, old, new) in files {
        parts.extend(
            builder
                .add_file(path, old.as_deref(), new.as_deref())
                .unwrap(),
        );
    }
    [builder.header(description).into_bytes(), parts].concat()
}

fn build_text(old: &str, new: &str) -> Patch {
    Patch::parse(build(&[("a", text(old), text(new))], "")).unwrap()
}

#[test]
fn applies_and_reverts() {
    let patch = Patch::parse(build(&cases(), "")).unwrap();
    assert_eq!(patch.files().len(), cases().len());
    for (path, old, new) in &cases() {
        let (old, new) = (old.as_deref(), new.as_deref());
        assert_eq!(patch.state(path, old).unwrap(), FileState::Old, "{path}");
        assert_eq!(patch.state(path, new).unwrap(), FileState::New, "{path}");
        assert_eq!(patch.state(path, Some(b"?")).unwrap(), FileState::Other);
        assert_eq!(patch.apply(path, old).unwrap().as_deref(), new, "{path}");
        assert_eq!(patch.revert(path, new).unwrap().as_deref(), old, "{path}");
    }
}

#[test]
fn random_edits_apply_and_revert() {
    let mut random = Random(4);
    for round in 0..300 {
        // Few different values give many repetitions, which are harder to tell apart
        let values = [2, 30, 240][round % 3];
        let content = |random: &mut Random| -> Vec<u8> {
            let len = random.below(600);
            (0..len)
                .map(|_| (random.below(values) + round % 2 * 9) as u8)
                .collect()
        };
        let old = content(&mut random);
        let mut new = old.clone();
        for _ in 0..random.below(5) {
            let start = random.below(new.len() + 1);
            let end = start + random.below(new.len() - start + 1).min(40);
            let insert = content(&mut random);
            new.splice(start..end, insert);
        }
        if old == new {
            continue;
        }
        let patch =
            Patch::parse(build(&[("a", Some(old.clone()), Some(new.clone()))], "")).unwrap();
        assert_eq!(patch.apply("a", Some(&old)).unwrap(), Some(new.clone()));
        assert_eq!(patch.revert("a", Some(&new)).unwrap(), Some(old));
    }
}

#[test]
fn unchanged_files_are_left_out() {
    let mut builder = PatchBuilder::new();
    assert!(
        builder
            .add_file("a", Some(b"1"), Some(b"1"))
            .unwrap()
            .is_empty()
    );
    assert!(builder.add_file("a", None, None).unwrap().is_empty());
    assert!(!builder.header("").contains(" a |"));
}

#[test]
fn small_edits_make_small_patches() {
    let old = Random(5).bytes(1_000_000);
    let mut new = old.clone();
    new.splice(500_000..500_010, [0; 20]);
    new[900_000] ^= 1;
    let patch = build(&[("a", Some(old), Some(new))], "");
    assert!(patch.len() < 1000, "{}", patch.len());
}

#[test]
fn header_describes_the_changes() {
    let files = [
        ("models\\b.ski", Some(vec![0; 10]), Some(vec![0; 20])),
        ("models\\a.ecm", text("1\n2\n"), text("1\n3\n4\n")),
        ("gfx\\new.gfx", None, text("1\n")),
        ("gfx\\old.gfx", text("1\n"), None),
    ];
    let bytes = build(
        &files,
        "New effects\n\n--- a/x\n+++ b/x\n@@ -1 +1 @@\ndiff --git a/x b/x\n",
    );
    let header = "AutoAngel-Patch: 1.0

New effects

 --- a/x
+++ b/x
 @@ -1 +1 @@
 diff --git a/x b/x

gfx: 1 added, 1 removed
models: 2 changed

 gfx/new.gfx | +1 -0
 gfx/old.gfx | +0 -1
 models/a.ecm | +2 -1
 models/b.ski | Bin 10 -> 20 bytes

diff --git a/models/b.ski b/models/b.ski
";
    let start = String::from_utf8_lossy(&bytes[..header.len()]);
    assert_eq!(start, header);

    let patch = Patch::parse(bytes).unwrap();
    assert_eq!(patch.version(), Some("1.0"));
    let description = patch.description();
    assert!(description.starts_with("New effects\n"), "{description}");
    assert!(description.ends_with("10 -> 20 bytes"), "{description}");
}

#[test]
fn versions() {
    let body = build(&[("a", text("1\n"), text("2\n"))], "");
    let body = &body[body.windows(4).position(|w| w == b"diff").unwrap()..];
    let parse = |header: &str| Patch::parse([header.as_bytes(), body].concat());

    let newer_minor = parse("AutoAngel-Patch: 1.9\nClient: 1.5.5\n\nText\n").unwrap();
    assert_eq!(newer_minor.version(), Some("1.9"));
    assert_eq!(newer_minor.description(), "Text");
    assert_eq!(newer_minor.files().len(), 1);

    let error = parse("AutoAngel-Patch: 2.0\n\n").err().unwrap().to_string();
    assert!(error.contains("newer format (2.0)"), "{error}");
    assert!(parse("AutoAngel-Patch: x\n\n").is_err());
    assert_eq!(parse("").unwrap().version(), None);
}

#[test]
fn text_with_other_changes() {
    let old = numbered(0..50);
    let patch = build_text(&old, &old.replace("line 25\n", "patched\n"));

    // Moved by other changes, and with a similar place closer to the old line number
    let other = numbered(100..110) + &old.replace("line 40\n", "");
    let expected = other.replace("line 25\n", "patched\n");
    assert_eq!(
        patch.state("a", Some(other.as_bytes())).unwrap(),
        FileState::Other
    );
    assert_eq!(
        patch.apply("a", Some(other.as_bytes())).unwrap(),
        text(&expected)
    );
    assert_eq!(
        patch.revert("a", Some(expected.as_bytes())).unwrap(),
        text(&other)
    );

    for conflict in ["line 25\n", "line 23\n"] {
        let other = old.replace(conflict, "changed\n");
        let error = patch.apply("a", Some(other.as_bytes())).unwrap_err();
        assert!(format!("{error:#}").contains("different"), "{error:#}");
    }
}

#[test]
fn refuses_other_files() {
    let patch = Patch::parse(build(&cases(), "")).unwrap();
    let error =
        |path, content: Option<&[u8]>| format!("{:#}", patch.apply(path, content).unwrap_err());
    assert!(error("a/added.txt", Some(b"")).contains("already exists"));
    assert!(error("a/removed.txt", None).contains("missing"));
    assert!(error("a/removed.txt", Some(b"a\nb\nc")).contains("different"));
    assert!(error("a/removed empty.txt", Some(b"a")).contains("not empty"));
    assert!(error("models/short.ski", Some(&[0, 0])).contains("not the one"));
    assert!(error("a/unknown.txt", None).contains("doesn't change"));
}

#[test]
fn refuses_damaged_patches() {
    for (path, old, new) in cases() {
        let whole = build(&[(path, old.clone(), new.clone())], "");
        // A patch cut off anywhere either fails or has no change at all
        let start = whole.windows(5).position(|w| w == b"index").unwrap();
        let step = (whole.len() - start).div_ceil(300);
        for len in (start..whole.len() - 1).step_by(step) {
            let Ok(patch) = Patch::parse(whole[..len].to_vec()) else {
                continue;
            };
            if patch.files().is_empty() {
                continue;
            }
            if let Ok(result) = patch.apply(path, old.as_deref()) {
                assert_eq!(result, new, "{path} cut to {len}");
            }
        }
    }

    for path in ["../a", "a/../../b", "/a", "C:/a", "a//b"] {
        let header =
            format!("diff --git a/{path} b/{path}\nnew file mode 100644\nindex 0000000..e69de29\n");
        assert!(Patch::parse(header.into_bytes()).is_err(), "{path}");
        assert!(
            PatchBuilder::new().add_file(path, None, Some(b"")).is_err(),
            "{path}"
        );
    }
}

#[test]
fn refuses_short_hashes_of_binary_files() {
    let old = vec![0; 10];
    let patch = build(&[("a", Some(old.clone()), Some(vec![0; 20]))], "");
    let short = String::from_utf8(patch)
        .unwrap()
        .replace(&git_hash(&old), &git_hash(&old)[..7]);
    let error = Patch::parse(short.into_bytes()).err().unwrap();
    assert!(format!("{error:#}").contains("too short"), "{error:#}");
}

struct Repository(PathBuf);

impl Repository {
    fn new(name: &str) -> Self {
        let dir = std::env::temp_dir().join(format!("autoangel-{}-{name}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let repository = Repository(dir);
        repository.git(&["init", "-q"]);
        repository.git(&["config", "core.autocrlf", "false"]);
        repository
    }

    fn git(&self, args: &[&str]) -> Vec<u8> {
        let output = Command::new("git")
            .current_dir(&self.0)
            .args(args)
            .output()
            .unwrap();
        let error = String::from_utf8_lossy(&output.stderr);
        assert!(output.status.success(), "git {args:?}: {error}");
        output.stdout
    }

    fn write(&self, path: &str, content: &Content) {
        let path = self.0.join(path);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        match content {
            Some(content) => std::fs::write(path, content).unwrap(),
            None => drop(std::fs::remove_file(path)),
        }
    }

    fn read(&self, path: impl AsRef<Path>) -> Content {
        std::fs::read(self.0.join(path)).ok()
    }
}

impl Drop for Repository {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

#[test]
fn git_applies_our_patches() {
    let repository = Repository::new("apply");
    for (path, old, _) in &cases() {
        repository.write(path, old);
    }
    repository.write(
        "our.diff",
        &Some(build(&cases(), "New effects\n\n--- a\n+++ b\n")),
    );

    repository.git(&["apply", "--whitespace=nowarn", "our.diff"]);
    for (path, _, new) in &cases() {
        assert!(repository.read(path) == *new, "{path}");
    }
    repository.git(&["apply", "--whitespace=nowarn", "-R", "our.diff"]);
    for (path, old, _) in &cases() {
        assert!(repository.read(path) == *old, "{path}");
    }
}

#[test]
fn reads_patches_of_git() {
    let repository = Repository::new("read");
    for (path, old, _) in &cases() {
        repository.write(path, old);
    }
    repository.git(&["add", "."]);
    let old_tree = String::from_utf8(repository.git(&["write-tree"])).unwrap();
    for (path, _, new) in &cases() {
        repository.write(path, new);
    }
    repository.git(&["add", "."]);

    for options in [&[][..], &["-U1", "--full-index"], &["--src-prefix=i/"]] {
        let mut args = vec!["diff", "--cached", "--binary", "--no-renames"];
        args.extend(options);
        args.push(old_tree.trim());
        let patch = Patch::parse(repository.git(&args)).unwrap();
        assert_eq!(patch.files().len(), cases().len());
        for (path, old, new) in &cases() {
            assert!(patch.apply(path, old.as_deref()).unwrap() == *new, "{path}");
            assert!(
                patch.revert(path, new.as_deref()).unwrap() == *old,
                "{path}"
            );
        }
    }
}
