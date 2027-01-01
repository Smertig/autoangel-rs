use eyre::{Result, eyre};

/// Line of a file that the model does not show, kept to write it back.
#[derive(Debug, Clone)]
pub(crate) struct HiddenLine {
    pub line: String,
    /// The first version that has this line.
    pub since: u32,
    /// What the engine assumes in older versions; `None` for a line that means
    /// nothing without another one, such as an item of a counted list.
    pub default: Option<&'static str>,
}

/// Line-by-line positional reader. Consumes lines in order.
pub(crate) struct Lines<'a> {
    lines: Vec<&'a str>,
    pos: usize,
    /// Collect the lines that the model does not show instead of dropping them.
    collects_hidden: bool,
}

impl<'a> Lines<'a> {
    pub fn new(text: &'a str) -> Self {
        Lines {
            lines: text.lines().collect(),
            pos: 0,
            collects_hidden: false,
        }
    }

    /// Reader for a conversion: collects the lines that the model does not show.
    pub fn with_hidden(text: &'a str) -> Self {
        Lines {
            collects_hidden: true,
            ..Lines::new(text)
        }
    }

    pub fn collects_hidden(&self) -> bool {
        self.collects_hidden
    }

    /// Read the first line, "Version: %d" or "MOXTVersion: %d": its key and the
    /// version.
    pub fn read_version(&mut self) -> Result<(&'static str, u32)> {
        let version_line = self.next_line()?;
        let (key, v) = if let Some(v) = version_line.strip_prefix("Version: ") {
            ("Version", v)
        } else if let Some(v) = version_line.strip_prefix("MOXTVersion: ") {
            ("MOXTVersion", v)
        } else {
            eyre::bail!("Expected Version/MOXTVersion, got: '{}'", version_line);
        };
        let version = v
            .trim()
            .parse::<u32>()
            .map_err(|_| eyre!("Invalid version: '{}'", v))?;
        Ok((key, version))
    }

    /// Fail if anything but empty lines is left.
    pub fn expect_end(&mut self) -> Result<()> {
        while !self.done() {
            let line = self.next_line()?;
            if !line.is_empty() {
                eyre::bail!("Unknown line at the end: '{line}'");
            }
        }
        Ok(())
    }

    /// Step over a field that the model does not show, if `version` has it.
    pub fn skip(
        &mut self,
        version: u32,
        since: u32,
        key: &str,
        default: &'static str,
        hidden: &mut Vec<HiddenLine>,
    ) -> Result<()> {
        if version < since {
            return Ok(());
        }
        let value = self.read_value(key)?;
        if self.collects_hidden {
            hidden.push(HiddenLine {
                line: format!("{key}: {value}"),
                since,
                default: Some(default),
            });
        }
        Ok(())
    }

    /// Like `skip` for a field that not all files of the same version have.
    pub fn skip_if_present(
        &mut self,
        since: u32,
        key: &str,
        default: &'static str,
        hidden: &mut Vec<HiddenLine>,
    ) -> Result<()> {
        if self.peek_key() == Some(key) {
            let start = self.pos;
            self.next_line()?;
            self.hide_from(start, since, Some(default), hidden);
        }
        Ok(())
    }

    /// Like `skip` for the number of the items that follow. Returns it.
    pub fn skip_count(
        &mut self,
        since: u32,
        key: &str,
        hidden: &mut Vec<HiddenLine>,
    ) -> Result<usize> {
        let count = self.read::<i32>(key)?;
        if self.collects_hidden {
            hidden.push(HiddenLine {
                line: format!("{key}: {count}"),
                since,
                default: Some("0"),
            });
        }
        usize::try_from(count).map_err(|_| eyre!("Invalid {key}: {count}"))
    }

    /// Step over `count` lines of any kind, which are in files since a version.
    pub fn skip_lines(
        &mut self,
        since: u32,
        count: usize,
        hidden: &mut Vec<HiddenLine>,
    ) -> Result<()> {
        for _ in 0..count {
            let line = self.next_line()?;
            if self.collects_hidden {
                hidden.push(HiddenLine {
                    line: line.to_string(),
                    since,
                    default: None,
                });
            }
        }
        Ok(())
    }

    /// Number of the next line, for `hide_from`.
    pub fn position(&self) -> usize {
        self.pos
    }

    /// Collect the lines read since `start` besides the values that the model has
    /// taken from them: it does not have everything of these lines. `default`
    /// belongs to the first line.
    pub fn hide_from(
        &self,
        start: usize,
        since: u32,
        default: Option<&'static str>,
        hidden: &mut Vec<HiddenLine>,
    ) {
        if !self.collects_hidden {
            return;
        }
        for (i, line) in self.lines[start..self.pos].iter().enumerate() {
            hidden.push(HiddenLine {
                line: line.to_string(),
                since,
                default: if i == 0 { default } else { None },
            });
        }
    }

    pub fn done(&self) -> bool {
        self.pos >= self.lines.len()
    }

    /// Read next line, trimming whitespace.
    pub fn next_line(&mut self) -> Result<&'a str> {
        if self.pos >= self.lines.len() {
            eyre::bail!("Unexpected end of file at line {}", self.pos);
        }
        let line = self.lines[self.pos].trim();
        self.pos += 1;
        Ok(line)
    }

    /// Read next line, parse as "Key: Value", return value. Key match is
    /// case-sensitive.
    pub fn read_value(&mut self, expected_key: &str) -> Result<&'a str> {
        self.read_value_alt(&[expected_key])
    }

    /// Like `read_value` but accepts any of the given exact key spellings.
    /// Used when the engine renamed a key across versions and old+new data
    /// files coexist (e.g. v103 fixed the `DedaultScale` typo to
    /// `DefaultScale`). Matching is case-sensitive — same as the Angelica
    /// engine's own `sscanf`-based parser.
    pub fn read_value_alt(&mut self, keys: &[&str]) -> Result<&'a str> {
        let line = self.next_line()?;
        let got = match split_kv(line) {
            Some((k, v)) if keys.contains(&k) => return Ok(v),
            Some((k, _)) => format!("'{}:'", k),
            None => format!("'{}'", line),
        };
        eyre::bail!(
            "Expected {}, got {} at line {}",
            format_alt_keys(keys),
            got,
            self.pos - 1
        );
    }

    /// Read a `Key: Value` line and parse the value as `T`.
    pub fn read<T: LineValue>(&mut self, key: &str) -> Result<T> {
        let v = self.read_value(key)?;
        T::parse_line_value(v)
            .ok_or_else(|| eyre!("Invalid {} for '{}': '{}'", T::TYPE_NAME, key, v))
    }

    /// Like `read` but accepts any of the given exact key spellings.
    pub fn read_alt<T: LineValue>(&mut self, keys: &[&str]) -> Result<T> {
        let v = self.read_value_alt(keys)?;
        T::parse_line_value(v).ok_or_else(|| {
            eyre!(
                "Invalid {} for {}: '{}'",
                T::TYPE_NAME,
                format_alt_keys(keys),
                v
            )
        })
    }

    /// Conditionally read: returns `Some(v)` iff `cond` is true, consuming
    /// a line; `None` otherwise. Collapses the
    /// `(cond).then(|| r.read(k)).transpose()?` pattern used for
    /// version-gated optional fields.
    pub fn read_if<T: LineValue>(&mut self, cond: bool, key: &str) -> Result<Option<T>> {
        if !cond {
            return Ok(None);
        }
        self.read(key).map(Some)
    }

    /// Hex-encoded `u32` (e.g. `OrgColor: ffffffff`) — distinct parser so
    /// kept as a specialized method instead of a `LineValue` impl.
    pub fn read_hex_u32(&mut self, key: &str) -> Result<u32> {
        let v = self.read_value(key)?;
        u32::from_str_radix(v, 16).map_err(|_| eyre!("Invalid hex for '{}': '{}'", key, v))
    }

    /// Peek at the key of the current line without consuming it.
    pub fn peek_key(&self) -> Option<&str> {
        self.lines
            .get(self.pos)
            .and_then(|l| split_kv(l.trim()).map(|(k, _)| k))
    }
}

/// Types that can be parsed from the value portion of a `Key: Value` line.
pub(crate) trait LineValue: Sized {
    /// Human-readable type name used in parse-error messages.
    const TYPE_NAME: &'static str;
    /// Parse the trimmed value portion. Returns `None` on format error;
    /// the caller supplies key + value context for the outer `Result`.
    fn parse_line_value(s: &str) -> Option<Self>;
    /// The value as the engine writes it.
    fn to_line_value(&self) -> String;
}

impl LineValue for i32 {
    const TYPE_NAME: &'static str = "int";
    fn parse_line_value(s: &str) -> Option<Self> {
        s.parse().ok()
    }
    fn to_line_value(&self) -> String {
        self.to_string()
    }
}

impl LineValue for f32 {
    const TYPE_NAME: &'static str = "float";
    /// Tolerant to Windows MSVCRT special-value prints that leak into
    /// engine-saved files via `sprintf("%f", ...)` on non-finite values:
    /// `1.#INF` / `-1.#INF` map to signed infinity; `1.#QNAN0` / `-1.#IND`
    /// map to NaN.
    fn parse_line_value(s: &str) -> Option<Self> {
        if let Ok(v) = s.parse() {
            return Some(v);
        }
        let (negative, rest) = match s.strip_prefix('-') {
            Some(r) => (true, r),
            None => (false, s),
        };
        let tag = rest.strip_prefix("1.#")?;
        if tag.starts_with("INF") {
            Some(if negative {
                f32::NEG_INFINITY
            } else {
                f32::INFINITY
            })
        } else if tag.starts_with("QNAN") || tag.starts_with("SNAN") || tag.starts_with("IND") {
            Some(if negative { -f32::NAN } else { f32::NAN })
        } else {
            None
        }
    }
    fn to_line_value(&self) -> String {
        if self.is_finite() {
            return format!("{self:.6}");
        }
        let sign = if self.is_sign_negative() { "-" } else { "" };
        let tag = if self.is_nan() { "QNAN0" } else { "INF00" };
        format!("{sign}1.#{tag}")
    }
}

impl LineValue for bool {
    const TYPE_NAME: &'static str = "bool";
    /// Engine convention: 0 = false, nonzero = true (stored as `%d`).
    fn parse_line_value(s: &str) -> Option<Self> {
        s.parse::<i32>().ok().map(|n| n != 0)
    }
    fn to_line_value(&self) -> String {
        i32::from(*self).to_string()
    }
}

impl LineValue for [f32; 3] {
    const TYPE_NAME: &'static str = "vec3";
    fn parse_line_value(s: &str) -> Option<Self> {
        let (a, rest) = s.split_once(',')?;
        let (b, c) = rest.split_once(',')?;
        Some([
            f32::parse_line_value(a.trim())?,
            f32::parse_line_value(b.trim())?,
            f32::parse_line_value(c.trim())?,
        ])
    }
    fn to_line_value(&self) -> String {
        self.map(|v| v.to_line_value()).join(", ")
    }
}

impl LineValue for [f32; 4] {
    const TYPE_NAME: &'static str = "vec4";
    fn parse_line_value(s: &str) -> Option<Self> {
        let (a, rest) = s.split_once(',')?;
        let (b, rest) = rest.split_once(',')?;
        let (c, d) = rest.split_once(',')?;
        Some([
            f32::parse_line_value(a.trim())?,
            f32::parse_line_value(b.trim())?,
            f32::parse_line_value(c.trim())?,
            f32::parse_line_value(d.trim())?,
        ])
    }
    fn to_line_value(&self) -> String {
        self.map(|v| v.to_line_value()).join(", ")
    }
}

impl LineValue for String {
    const TYPE_NAME: &'static str = "string";
    fn parse_line_value(s: &str) -> Option<Self> {
        Some(s.to_string())
    }
    fn to_line_value(&self) -> String {
        self.clone()
    }
}

/// Format an alternatives list for error messages: `'A:' or 'B:'` / `'A:'`.
fn format_alt_keys(keys: &[&str]) -> String {
    match keys {
        [] => "<no keys>".to_string(),
        [k] => format!("'{}:'", k),
        _ => keys
            .iter()
            .map(|k| format!("'{}:'", k))
            .collect::<Vec<_>>()
            .join(" or "),
    }
}

/// Split "Key: Value" into (key, value). Also tolerates `Key:Value`
/// with no space after the colon — at least one real archive file
/// emits that form (`gfx\场景\空1.gfx` has `Path:Effect\...`). Empty
/// values (`Key:` / `Key: `) return `""`.
pub(crate) fn split_kv(line: &str) -> Option<(&str, &str)> {
    let (k, v) = line.split_once(':')?;
    Some((k.trim(), v.trim()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vec4_parses_four_floats() {
        let v = <[f32; 4]>::parse_line_value("1.0, 2.0, 3.0, 4.0").unwrap();
        assert_eq!(v, [1.0, 2.0, 3.0, 4.0]);
    }

    #[test]
    fn vec4_tolerates_no_space_after_comma() {
        let v = <[f32; 4]>::parse_line_value("0.0,0.0,0.0,1.0").unwrap();
        assert_eq!(v, [0.0, 0.0, 0.0, 1.0]);
    }

    #[test]
    fn vec4_rejects_three_components() {
        assert!(<[f32; 4]>::parse_line_value("1.0, 2.0, 3.0").is_none());
    }

    #[test]
    fn vec4_rejects_non_numeric() {
        assert!(<[f32; 4]>::parse_line_value("1.0, abc, 3.0, 4.0").is_none());
    }
}
