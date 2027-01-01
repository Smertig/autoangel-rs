# Autoangel

A library for parsing and manipulating Angelica Engine game files, with Python and WebAssembly bindings.

> Rust rewrite of my old [autoangel](https://github.com/Smertig/autoangel) C++ library, now with Python and WASM bindings. Started in 2020, worked on it on and off until 2023. Finally done right. Don't really do PW stuff anymore, but why not publish it.

## Live Demo

- [PCK Viewer](https://smertig.github.io/autoangel-rs/master/demo/pck/) — browse and extract files from one or more `.pck`/`.pkx` packages in the browser with a merged, color-coded file tree, replace, add and delete files in them, download the changes as a `.diff`, apply one to other packages, copy a model with the files it uses to another client and save the edited packages ([supported GFX features](demos/README.md#gfx-support-in-the-pck-viewer))
- [PCK Diff](https://smertig.github.io/autoangel-rs/master/demo/pck-diff/) — compare two `.pck` archives side-by-side and see what was added, removed, or modified, and download the differences as a `.diff`
- [Elements Viewer](https://smertig.github.io/autoangel-rs/master/demo/elements/) — inspect `elements.data` structures in the browser

All demos use the autoangel WASM package.

## Features

- Parse and manipulate `elements.data` files (list structures, typed fields, roundtrip serialization)
- Read, create, and modify `*.pck`/`*.pkx` compressed packages (keyed encryption, zlib decompression)
- Parse Angelica model formats: `.bon` (skeletons), `.ski` (skins), `.smd` (meshes), `.ecm` (composite character models), `.stck` (animation track sets), `.gfx` (effects/particles)
- Create, apply and revert patches of game files in the format of `git diff --binary`
- Bundled configs for known game versions (auto-detected from data version header)

## Packages

| Package | Target | Install | |
|---------|--------|---------|---|
| [`autoangel`](autoangel-py/) | Python 3.10+ | `pip install autoangel` | [README](autoangel-py/README.md) |
| [`autoangel`](autoangel-wasm/) | Browser / Node.js | `npm i autoangel` | [README](autoangel-wasm/README.md) |

The core parsing logic lives in [`autoangel-core/`](autoangel-core/) (Rust, not published separately).

## Quick Examples

**Python**

```python
import autoangel

data = autoangel.read_elements('elements.data')
weapon = data[3][0]
print(f'{weapon.ID}: {weapon.Name}')
```

**JavaScript**

```js
import init, { ElementsData } from 'autoangel';
await init();

const data = ElementsData.parse(new Uint8Array(buffer));
const entry = data.getList(3).getEntry(0);
console.log(entry.getField('Name'));
```

See subcrate READMEs for full examples.

## Development

### Prerequisites

- [rustup](https://rustup.rs/), which installs the Rust version from `rust-toolchain.toml`
- [uv](https://docs.astral.sh/uv/) (for Python)
- [wasm-pack](https://rustwasm.github.io/wasm-pack/) (for WASM)

### Build

```bash
cargo build                                              # all crates
cd autoangel-py && uv run maturin build --release        # Python wheel
cd autoangel-wasm && wasm-pack build --target web --out-name autoangel  # WASM package
```

### Test

```bash
cargo test -p autoangel-core                             # Rust
cd autoangel-py && uv run pytest                         # Python
cd autoangel-wasm && npm ci && npx tsx --test tests/test.ts  # WASM (build for Node.js first)
```

### Lint

```bash
cargo fmt --all -- --check
cargo clippy --all-features
```

### Benchmarks

Benchmark results are published to [GitHub Pages](https://smertig.github.io/autoangel-rs/dev/bench/) on each push to master.

```bash
cd autoangel-core && cargo bench
```

## Documentation

- [Python API docs](https://smertig.github.io/autoangel-rs/master/autoangel.html)

## License

[MIT License](LICENSE)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
