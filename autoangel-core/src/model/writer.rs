use std::ops::{Deref, DerefMut};

use crate::model::bindable;
use crate::model::common::{decode_gbk, encode_gbk};
use crate::model::text_reader::{HiddenLine, LineValue, Lines, split_kv};
use eyre::Result;
use macro_rules_attribute::apply;

/// Field that does not fit into the version being written.
#[apply(bindable)]
#[derive(PartialEq, Eq)]
pub struct LostField {
    /// Place of the field and its name in the file, e.g.
    /// `combine_actions[4].events[2].GfxUseFixedPoint`.
    pub field: String,
    /// Value as it is in the file, or the number of values for a whole array.
    pub value: String,
}

/// File converted to an older version.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Downgraded {
    pub data: Vec<u8>,
    /// What the older version cannot hold. Fields with the value that the
    /// engine assumes in older files anyway are not listed.
    pub lost: Vec<LostField>,
}

impl Downgraded {
    pub(crate) fn unchanged(data: Vec<u8>) -> Self {
        Downgraded {
            data,
            lost: Vec::new(),
        }
    }
}

/// Whether a file of version `source` has to be converted for a client that
/// reads files up to `version`.
pub(crate) fn needs_downgrade(source: u32, version: u32, min_version: u32) -> Result<bool> {
    if source <= version {
        return Ok(false);
    }
    if version < min_version {
        eyre::bail!("Cannot convert to version {version}, the oldest one is {min_version}");
    }
    Ok(true)
}

/// Convert a text file to an older version, not older than `min_version`, unless
/// it is that old already. `convert` gets a reader that collects hidden lines.
pub(crate) fn downgrade_text(
    data: &[u8],
    version: u32,
    min_version: u32,
    convert: impl FnOnce(Lines) -> Result<(String, Vec<LostField>)>,
) -> Result<Downgraded> {
    let text = decode_gbk(data)?;
    let source = Lines::new(&text).read_version()?.1;
    if !needs_downgrade(source, version, min_version)? {
        return Ok(Downgraded::unchanged(data.to_vec()));
    }
    let (text, lost) = convert(Lines::with_hidden(&text))?;
    Ok(Downgraded {
        data: encode_gbk(&text)?,
        lost,
    })
}

/// How values of type `T` get into a file.
pub(crate) trait Put<T: ?Sized> {
    fn put(&mut self, key: &str, value: &T);
    /// Value for the list of losses.
    fn show(value: &T) -> String;
}

/// Lines of `Key: Value`, as `Lines` reads them.
#[derive(Default)]
pub(crate) struct TextOutput(String);

impl TextOutput {
    fn line(&mut self, line: &str) {
        self.0.push_str(line);
        self.0.push_str("\r\n");
    }
}

impl<T: LineValue> Put<T> for TextOutput {
    fn put(&mut self, key: &str, value: &T) {
        self.line(&format!("{key}: {}", value.to_line_value()));
    }

    fn show(value: &T) -> String {
        value.to_line_value()
    }
}

/// Little-endian values one after another. Their names are only for the losses.
#[derive(Default)]
pub(crate) struct BinaryOutput(Vec<u8>);

macro_rules! put_number {
    ($($t:ty),*) => {$(
        impl Put<$t> for BinaryOutput {
            fn put(&mut self, _key: &str, value: &$t) {
                self.0.extend_from_slice(&value.to_le_bytes());
            }

            fn show(value: &$t) -> String {
                value.to_string()
            }
        }
    )*};
}
put_number!(i32, u32, f32);

/// Item of a list that is being written: the name of the list and the index.
type Segment = (&'static str, usize);

#[derive(Default)]
struct LossLog {
    path: Vec<Segment>,
    lost: Vec<LostField>,
}

/// Writes a file of the given version, noting what does not fit into it.
pub(crate) struct Writer<O> {
    version: u32,
    out: O,
    losses: LossLog,
}

impl<O: Default> Writer<O> {
    pub fn new(version: u32) -> Self {
        Writer {
            version,
            out: O::default(),
            losses: LossLog::default(),
        }
    }
}

impl<O> Writer<O> {
    pub fn version(&self) -> u32 {
        self.version
    }

    pub fn field<T>(&mut self, key: &str, value: &T)
    where
        O: Put<T>,
    {
        self.out.put(key, value);
    }

    /// Field that versions before `since` do not have. The engine takes
    /// `default` for it there.
    pub fn since<T: PartialEq>(&mut self, since: u32, key: &str, value: &T, default: T)
    where
        O: Put<T>,
    {
        if self.version >= since {
            self.field(key, value);
        } else if *value != default {
            self.lose(key, O::show(value));
        }
    }

    /// Field that the source file may be too old to have.
    pub fn some<T>(&mut self, key: &str, value: &Option<T>)
    where
        O: Put<T>,
    {
        if let Some(value) = value {
            self.field(key, value);
        }
    }

    /// `since` for a field that the source file may be too old to have.
    pub fn since_some<T: PartialEq>(&mut self, since: u32, key: &str, value: &Option<T>, default: T)
    where
        O: Put<T>,
    {
        if let Some(value) = value {
            self.since(since, key, value, default);
        }
    }

    /// Note that a value does not get into the file.
    pub fn lose(&mut self, key: &str, value: String) {
        // The path is put together only here, as most files lose nothing.
        let mut field = String::new();
        for (list, index) in &self.losses.path {
            field.push_str(&format!("{list}[{index}]."));
        }
        field.push_str(key);
        self.losses.lost.push(LostField { field, value });
    }

    /// Everything written through the returned guard belongs to this item.
    pub fn item(&mut self, list: &'static str, index: usize) -> ItemScope<'_, O> {
        self.losses.path.push((list, index));
        ItemScope(self)
    }
}

pub(crate) type TextWriter = Writer<TextOutput>;

impl TextWriter {
    pub fn count(&mut self, key: &str, count: usize) {
        self.field(key, &count.to_string());
    }

    /// Line that is not a `Key: Value`.
    pub fn raw_line(&mut self, line: &str) {
        self.out.line(line);
    }

    /// Hidden lines that `Lines` has collected.
    pub fn hidden(&mut self, lines: &[HiddenLine]) {
        for HiddenLine {
            line,
            since,
            default,
        } in lines
        {
            if self.version >= *since {
                self.raw_line(line);
            } else if let (Some(default), Some((key, value))) = (default, split_kv(line))
                && !same_value(value, default)
            {
                self.lose(key, value.to_string());
            }
        }
    }

    pub fn finish(self) -> (String, Vec<LostField>) {
        (self.out.0, self.losses.lost)
    }
}

pub(crate) type BinaryWriter = Writer<BinaryOutput>;

impl BinaryWriter {
    /// Start a file like `source`, whose magic is at `magic_offset`, up to the
    /// version, which comes after the magic. Returns the offset of the rest.
    pub fn with_header(source: &[u8], magic_offset: u64, version: u32) -> (Self, usize) {
        let mut w = Self::new(version);
        let version_offset = magic_offset as usize + 4;
        w.raw(&source[..version_offset]);
        w.field("version", &version);
        (w, version_offset + 4)
    }

    /// Part of the source file that is the same in the older version.
    pub fn raw(&mut self, bytes: &[u8]) {
        self.out.0.extend_from_slice(bytes);
    }

    pub fn finish(self) -> Downgraded {
        Downgraded {
            data: self.out.0,
            lost: self.losses.lost,
        }
    }
}

/// Whether two values are equal, no matter how many digits a number has.
fn same_value(a: &str, b: &str) -> bool {
    a == b || matches!((a.parse::<f64>(), b.parse::<f64>()), (Ok(a), Ok(b)) if a == b)
}

/// See `Writer::item`.
pub(crate) struct ItemScope<'a, O>(&'a mut Writer<O>);

impl<O> Drop for ItemScope<'_, O> {
    fn drop(&mut self) {
        self.0.losses.path.pop();
    }
}

impl<O> Deref for ItemScope<'_, O> {
    type Target = Writer<O>;

    fn deref(&self) -> &Writer<O> {
        self.0
    }
}

impl<O> DerefMut for ItemScope<'_, O> {
    fn deref_mut(&mut self) -> &mut Writer<O> {
        self.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_only_fields_of_version() {
        let mut w = Writer::<TextOutput>::new(10);
        w.field("Speed", &1.5f32);
        w.since(10, "Loop", &true, false);
        w.since(11, "Same", &7, 7);
        w.since(11, "Other", &8, 7);
        let (text, lost) = w.finish();
        assert_eq!(text, "Speed: 1.500000\r\nLoop: 1\r\n");
        assert_eq!(
            lost,
            [LostField {
                field: "Other".into(),
                value: "8".into()
            }]
        );
    }

    #[test]
    fn hidden_numbers_are_compared_by_value() {
        let line = |line: &str| HiddenLine {
            line: line.into(),
            since: 2,
            default: Some("0.000000"),
        };
        let mut w = Writer::<TextOutput>::new(1);
        w.hidden(&[line("A: 0.0"), line("B: 0.5")]);
        let fields: Vec<_> = w.finish().1.into_iter().map(|l| l.field).collect();
        assert_eq!(fields, ["B"]);
    }

    #[test]
    fn losses_have_path_of_items() {
        let mut w = Writer::<TextOutput>::new(1);
        {
            let mut action = w.item("actions", 4);
            action.item("events", 2).since(2, "A", &1, 0);
            action.since(2, "B", &1, 0);
        }
        w.since(2, "C", &1, 0);
        let fields: Vec<_> = w.finish().1.into_iter().map(|l| l.field).collect();
        assert_eq!(fields, ["actions[4].events[2].A", "actions[4].B", "C"]);
    }
}
