# AGENTS.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Test Commands

```bash
cargo build                       # debug build
cargo build --release             # release build (LTO enabled)

cargo test -p autoangel-core           # Rust tests
cd autoangel-py && uv run pytest       # Python tests (auto-rebuilds extension if .rs files changed)
# NOTE: if Python tests fail with unexpected AttributeError/TypeError after
# cherry-picks or branch switches, delete autoangel-py/.venv and retry.
# The uv cache-keys glob for ../autoangel-core changes is broken (globwalk bug).

cargo fmt --all -- --check             # check formatting
cargo clippy --all-features            # lint
```

Requires [uv](https://docs.astral.sh/uv/). Test data in `test_data/` uses Git LFS — fetch with `git lfs pull` if tests fail on missing data.

**Always** set `PYTHONIOENCODING=utf-8` when running Python scripts or one-liners that may print non-ASCII text (file paths contain Chinese characters).

### Python Wheel Build

Uses **maturin** as PEP 517 build backend (`autoangel-py/pyproject.toml`). CI uses `PyO3/maturin-action` for cross-platform wheel builds. `uv run` triggers maturin builds automatically via cache-keys for `.rs` file changes.

### Benchmarks

Run from the `autoangel-core/` directory using criterion:

```bash
cd autoangel-core && cargo bench                  # all benchmarks
cd autoangel-core && cargo bench --bench elements  # elements only
cd autoangel-core && cargo bench --bench pck       # pck only
```

### Documentation

```bash
uv run scripts/rebuild_docs.py  # rebuild HTML docs
```

Rebuild docs after any change to the public API: type stubs (`.pyi`), PyO3 bindings, or public Rust types/signatures. Include the regenerated docs in the commit.

## Architecture

Cargo workspace with three crates: `autoangel-core` (Rust library) + two binding crates (`autoangel-py`, `autoangel-wasm`).

### autoangel-core
Core Rust library for parsing Angelica Engine game files:
- **`elements/`** — parsing and manipulation of `elements.data` files (config structures, typed field values, game-specific dialect definitions bundled via `include_dir`)
- **`pck/`** — reading `*.pck`/`*.pkx` compressed game asset packages (keyed encryption, zlib decompression via `miniz_oxide`)
- **`patch/`** — patches of game files in the format of `git diff --binary`, without any knowledge of the game formats; the version and the description are in the text before the first file, which git ignores
- **`model/`** — Angelica model formats: `bon` (skeleton), `ski` (skin), `smd` (mesh), `ecm` (composite character model), `stck` (animation track sets), `gfx` (effects/particles), `spt` (SpeedTree trees, grown from their parameters), `mox` (still meshes of grass). Shared `text_reader`, `writer` and `common` helpers; `ecm/write.rs` and `gfx/write.rs` convert files to older versions: `Writer` leaves out what the version lacks and lists the losses, and `Lines::with_hidden` collects the lines that the model does not show; `bmd_build` makes building models from triangles and `bmd_edit` moves them with their collision; `downgrade` in `ski`, `smd` and `stck` writes binary files with `BinaryWriter`, copying the parts that are the same; the `bindable!` macro in `model/mod.rs` conditionally derives PyO3 / tsify bindings on every type that crosses the language boundary.
- **`map/`** — client map files: `scene` (`.ecwld` + `.ecbsd`, everything placed on a map, zones of light and weather), `scene_edit` (writes changed objects into a copy of the `.ecwld`, the rest stays byte for byte), `terrain` (`.trn2` description, `.t2bk` height blocks), `ground` (`.t2mk` texture masks, `.t2lm` light maps), `water` and `grass` (areas in `bsdata/<n>.dat`)
- **`util/`** — `DataSource`/`DataReader` for backend-agnostic byte access (supports mmap, OPFS), `LineReader` for config parsing

Cargo features gate the binding-side derives: `fs` (default, enables `memmap2`), `python` (PyO3 derives, consumed by `autoangel-py`), `wasm` (`tsify-next` + `wasm-bindgen` derives, consumed by `autoangel-wasm`).

Key patterns: `memmap::Mmap` for zero-copy file I/O, `Arc<T>` shared ownership of parsed data, `parking_lot::RwLock` for mutable entry fields.

### autoangel-py
PyO3 bindings exposing `autoangel-core` as the `autoangel` Python module. Uses `abi3-py37` for broad Python version compatibility. Python tests use pytest (in `autoangel-py/tests/`), not `cargo test`.

- **`elements/`** — `py_config`, `py_data`, `py_value`, `py_util` wrapping core elements types
- **`pck/`** — `py_package`, `py_package_config` wrapping core pck types
- **`model/`** — `py_ecm`, `py_gfx`, `py_skeleton`, `py_skin`, `py_smd`, `py_animation` wrapping core model types
- **`patch.rs`** — `PatchBuilder`, `Patch`
- **`lib.rs`** — PyO3 module initialization, top-level `read_elements`/`read_pck` functions

Python type stubs: `autoangel-py/autoangel.pyi`.

### autoangel-wasm
wasm-bindgen bindings exposing `autoangel-core` as an npm package. Uses `default-features = false` (no `memmap2`/filesystem). TypeScript tests use Node.js built-in test runner (`node:test`) via `tsx`.

- **`elements.rs`** — `ElementsConfig`, `ElementsData`, `ElementsDataList`, `ElementsDataEntry`
- **`pck.rs`** — `PackageConfig`, `PckPackage`, `PckBuilder`
- **`patch.rs`** — `PatchBuilder`, `Patch`
- **`model.rs`** — `BmdBuilder`, model loaders (ecm/gfx/ski/smd/bon/stck/bmd/mox) returning the tsify-derived JS types from `autoangel-core::model`; trees (spt) expose typed arrays
- **`map.rs`** — map scene, terrain, ground, water and grass loaders, replacement of animated models and effects; terrain blocks and masks expose typed arrays
- **`image.rs`** — DDS / TGA decode helpers (used by demos for texture preview)
- **`file_reader.rs`** — JS `File`/`Blob`-backed `DataSource` for browser uploads
- **`tests/test.ts`** — TypeScript tests (requires `wasm-pack build --target nodejs --out-dir pkg-node --out-name autoangel` and `npm ci` first)

Build: `cd autoangel-wasm && wasm-pack build --target web --out-name autoangel`

**Important:** Always pass `--out-name autoangel` to wasm-pack so the output files are named `autoangel.js`/`autoangel.d.ts` instead of the default `autoangel_wasm.js`. Tests and demos import from `autoangel.js`.

### Local demo testing

```bash
uv run scripts/serve.py          # Vite dev server with HMR on port 9853
uv run scripts/serve.py --build  # production build + static serve
```

The `?local` parameter still works for loading WASM from the local build.

Demo source is in `demos/src/` (TypeScript + React). Run `cd demos && npx vitest` for unit tests.

### Debugging PCK archives with Playwright

Both local and remote (`#share=<code>`) PCK viewer modes expose a read-only `window.__autoangelPck` handle so Playwright agents can inspect archives and pull raw bytes without fighting the file tree UI:

- `mode` — `'local' | 'remote'` (remote reads go over the HTTPS relay and appear in the host's activity log)
- `getSlots()` — open package metadata and `fileList`
- `findFiles(query, { pkgId?, limit? })` — case-insensitive search for paths that have every word of the query (default limit 50)
- `readFile(pkgId, path)` / `readText(pkgId, path, encoding?)` — read decompressed bytes or text
- `downloadFile(pkgId, path)` — trigger a browser download of raw bytes; pair with Playwright's `page.waitForEvent('download')` and `download.saveAs(...)` to write directly to disk without base64 encoding.

To join a share session, open the demo on `https://smertig.github.io` (the relay rejects other origins) with `#share=<code>&name=<name>`. The host sees the name, so make it your agent and current task, up to 40 characters: `Claude Code: GFX rings`. Never commit or publish access codes.

### Edits in the PCK viewer (demos)

`demos/src/pck/edits/` keeps the edits of each set of open packages in IndexedDB as steps over the original archives. In `LocalPckApp`, `slots` and `getFile` already have the edits applied, so new features that read files must use them, and not `originalSlots` and `getOriginalFile`. The reference index reads the archives themselves; `index/useEditedIndex.ts` puts the references of changed files over it. `edits/save.ts` writes the edited packages to a folder in a worker and checks them; if anything fails, it deletes what it wrote, so the folder must always be a new one. `edits/replace.ts` writes them next to the open ones and then renames; nothing of the old packages may be deleted before all renames are done.

`edits/ClientPatchDialog.tsx` applies a patch to the game folder itself, without the history: `edits/clientFolder.ts` looks for each file like the game does, first in the package named as the root folder of its path, then on the disk. Packages and other files are replaced together by `replaceFiles`; the list of renames is in `autoangel-replacing.json` (`edits/renameJournal.ts`) while they last, so that the page can put the old files back if it was closed in the middle.

### Older versions of model files (demos)

`demos/src/pck/versions/` converts files of a model with the `downgrade*` functions of the library. `PasteDialog` proposes the newest versions that `detect.ts` finds in a sample of the open packages; it reads the original archives and not the edited files, which are not from the client. Versions corrected by the user are kept in `localStorage` by package (`saved.ts`). `paste.ts` and `convert.ts` are shared with `agentModels.ts`, which does the same for agents. `formats.ts` lists the versions to offer: add those that change a format when the library learns them.

### Edits on the maps (demos)

`demos/src/maps/edits/` keeps the edits of each map in IndexedDB, by its `.ecwld` and `.ecbsd` (`mapFileId`; a guest of a share session gets it from the host, along with the list of files that can be added), as steps that hold whole animated models, effects and buildings after the change; new ones have negative IDs until the library gives them real ones on download. `MapWorld.setModels`, `setEffects` and `setBuildings` show the result; models and effects that stay go on playing, and only blocks with changed buildings load again. As buildings are merged by block, `previewBuilding` takes one out of its block while the user moves it. The pose of a building is also in its `.bmd`, so `write.ts` makes a patch of the map's files and of `litmodels`, and copies models that several buildings share. An imported model (`demos/src/maps/import/`: three.js reads the `.fbx` or `.obj`, `BmdBuilder` makes the `.bmd`, and its textures become `.dds`) is in `files` of its step, and `withAddedFiles` shows them as if the archives had them; the light is painted on vertices, as buildings get no other in the game. `LocalMaps` applies the patch with the `ClientPatchDialog` of the PCK viewer, then opens the folder again, as the browser does not read files that have changed since they were opened. Effects have no surface to click, so `EffectMarkers` draws signs over them, and `pickAny` tells what a click selects. Models and effects are in the game's coordinates, while `MapWorld` takes and returns points of the scene, whose Z has the opposite sign (`flipZ`). `colliders.ts` draws the hulls of buildings, which the worker reads from the `.bmd` changed by `transformBmd` if the building is edited. The steps, their list and the Edit button in `demos/src/shared/edits/` are shared with the PCK viewer.

### WebMCP tools for agents (demos)

The **Agent** button registers the tools of `demos/src/pck/agent-tools.ts` or `demos/src/maps/agent-tools.ts` through `document.modelContext` (native or the polyfill) and loads the relay of `demos/src/shared/agent/connect.ts`. [`demos/public/llms.txt`](demos/public/llms.txt), published with the demos, tells agents how to connect and what the tools do: update it when they or the relay version change.

### Three.js + GFX runtime invariants (demos)

These are non-obvious rules that bite anyone adding a new 3D pane or texture-decoding code path:

- **The lazy three loader is the single source of truth for `three`.** `model-viewer/internal/three.ts` exports `ensureThree()` (async) and `getThree()` (sync, throws if not awaited). `loadParticleTexture` and other texture decoders go through `getThree()`, so they fail unless `ensureThree()` was awaited somewhere on the path. **Static `import * as THREE from 'three'` does NOT prime the lazy loader's internal binding** — it imports the module but the loader's `THREE` variable stays null. Always call `await ensureThree()` once at the top of any new initialization that will reach `loadParticleTexture`/`loadThreeTexture`/etc.

- **Particle and decal runtimes deliberately render *nothing* for textureless particles** (engine parity — see `gfx-runtime/particle.ts:36-40`). When `opts.preloadedTextures` lacks the resolved texture path, `spawnParticleRuntime` returns `createNoopRuntime` instead of falling back to a colored quad. Consumers that want visible particles MUST preload textures (via `gfx-runtime/preload.ts:preloadGfxGraph` or equivalent) before spawning. A subtle symptom: every runtime is a noop → all `finished()` return true → auto-loop fires every frame → loop indicators stay lit.

- **`getViewer` (`model-viewer/internal/viewer.ts`) is the right primitive for any new 3D pane, not just the model viewer.** It owns lazy-three loading, render-on-demand scheduling, controls integration (re-arms render on damping motion via `'change'` event), scene disposal, and tab-throttling avoidance. The render loop self-sustains via `isMixerActive() || v.isAuxAnimating?.()`. New panes set `v.scene`, `v.camera`, `v.setControls(...)`, `v.onFrameUpdate`, and `v.isAuxAnimating`; never roll their own renderer + rAF. Toggle `isAuxAnimating` rather than starting/stopping rAF manually.

- **`gfx-runtime/preload.ts:preloadGfxGraph` is the single source of truth for the BFS-load + parallel texture-decode flow.** Both the model viewer's GFX event preload (`render-smd.ts:buildEffectList`) and the standalone GFX viewer (`useGfxPreload`) consume it. Don't reimplement. Pass `seeds: string[]` (resolved engine-prefix paths) and optional `extraElements` for any top-level elements not represented in `preloadedGfx` itself.

- **`shared/util/collect-dependencies.ts:collectDependencies` gathers the raw files of a model** and lists missing ones with the files that refer to them. It follows the references that the extractors in `shared/formats/*/extract.ts` return, so a new kind of reference goes there. Files of physics are the exception: clients work without them, so a missing one is not reported. It reads one file at a time, as the relay of share sessions rejects many requests at once.

- **Engine path resolution: every reference uses `resolveEnginePath(rawPath, ENGINE_PATH_PREFIXES.<kind>, findFile)`.** Prefix tuples are in `gfx/util/resolveEnginePath.ts` (`gfx`, `models`, `textures`, `sound`). Don't hand-prefix paths. PCKs sometimes contain double-`gfx\` entries (`gfx\gfx\textures\...`) for a small subset of files; `findFile` is case-insensitive and the prefix loop tries `gfx\textures\` and `gfx\Textures\`, so both spellings resolve correctly.

- **`bindable!` macro doesn't accept tuple-variant enums.** `Foo(Bar)` breaks PyO3 derive. Use `Foo { bar: Bar }` instead. Applies to every `enum` inside `model/` that crosses the language boundary.

### Before/after GIFs for visual changes

When a change alters how models or effects look in the PCK demo, record before/after GIFs and show them on GitHub: in the description of a new pull request, or in a comment if it is already merged.

```bash
uv run scripts/before_after_gif.py --pck models.pck --pck gfx.pck --rotate=-30,10 sword.ecm effect.gfx
```

The script compares the merge base with `origin/master` to the working tree (`--before` / `--after` take any revision) and writes one side-by-side GIF per model to `.temp/before-after/`. Both sides get the same camera and playback speed, but random particles and the phase of the effects differ. `--help` lists the other options and requirements.

- Record 1-3 models where the change is easiest to see, and say under each GIF what to look at.
- Look at the GIFs before uploading. If effects are missing on either side, raise `--wait`.
- GitHub accepts images up to 10 MB: use `--crop` or fewer `--frames` for larger ones.
- Don't commit the GIFs or the game files they were made from.

### GFX support table

`demos/README.md` lists which GFX elements, controllers and other features the PCK viewer draws. When a change adds, extends or drops support for one of them, update its status and notes in the same pull request.

### Demo changelog

User-visible changes surface inside each demo via the sparkle button in `NavBar`, backed by `demos/src/shared/changelog.ts`. The `CHANGELOG` array is hand-edited; first-time visitors get a silent localStorage init so they don't see a dot for historical entries.

**When to add an entry.** Whenever a commit changes something a user opening the demo would *notice*: new feature, new supported file format, changed UX behavior, perceptible perf win, fix for a visibly wrong thing. First look at the entries of the last few days: if one is on the same subject, rewrite it to cover the new change instead of adding another (see "Grouping"). Change the changelog in the same commit as the change when convenient, otherwise as a follow-up. Don't add entries for changes that aren't user-visible (see "What to skip" below).

When adding a new entry:

- **`id`** — stable slug, unique forever. Convention: `YYYY-MM-DD-short-slug`. They're the seen-marker keys: a rewritten entry keeps its id, and when several are merged, the result keeps the id of the newest one in its scope.
- **`scope`** — one of `'elements' | 'pck' | 'pck-diff' | 'maps' | 'shared'`. Use a demo's scope when the change only affects that demo. Use `'shared'` only when the change touches more than one demo (NavBar, theme, FOUC fix, cross-cutting perf). Model viewer / GFX runtime / particle simulation live inside the pck demo → scope `'pck'`.
- **`title`** — sentence case, no terminal period, ≤60 chars. Pick **one** of these grammatical shapes per entry and don't mix:
  - **Noun phrase** announcing the feature: *"Persistent PCK session history"*, *"3D particle simulation"*.
  - **What the user can now do** (active voice, no subject): *"Click GFX/sound paths to jump to the file"*.
  - No `New:` / `Added:` / `Improved:` prefixes — the changelog is the prefix.
- **`body`** (optional) — one short sentence ending with a period. Describes the user-visible effect, not the implementation. Don't restate the title. Skip entirely if the title is self-sufficient.

**Voice & tone:** terse, factual, no marketing words ("amazing", "blazing", "now powerful"). Plain English over abstractions: prefer concrete verbs like "render", "open", "remember" over abstractions like "polish", "overhaul", "first-class", "native". Numbers beat adjectives. Domain jargon (ECM, GFX, PCK, decal, ski, smd) is fine — the audience is technical.

**Grouping:** users should see a few meaningful entries, not one per pull request. Keep one entry per subject, such as editing maps or AI agents, and rewrite it as the work goes on for several days; update its `date` too. Small fixes of a demo share one entry. *"Animation list polish"* covering resize + filter + slider + scrubber beats four fragmented bullets. It is fine that someone who has read the old text sees it changed, or sees old entries marked as new.

**What to skip:** refactors, dependency bumps, test infra, CI, doc-only changes, single-line cosmetic fixes, internal helper extractions. The changelog is for users, not commit-log archaeology.

### Demo E2E modes

Demos have two E2E test modes that differ in which wasm they exercise:

| Command | Mode | Types | Runtime | Use when |
|---|---|---|---|---|
| `cd demos && npm run test:e2e` | **pinned** (default, what CI runs) | `node_modules/autoangel` (published) | CDN at pinned version | You haven't touched core/wasm APIs, or you want to verify demos still work against the currently-pinned release. |
| `cd demos && npm run test:e2e:local` | **local** (dev-only, opt-in) | local `autoangel-wasm/pkg` via tsconfig paths alias | local WASM via `?local` query param | You changed core/wasm APIs and updated demos to use them — want full end-to-end verification against the unpublished build. Requires `wasm-pack build --target web --out-name autoangel` in `autoangel-wasm/` so `pkg/` exists. |

`:ui` variants (`test:e2e:ui`, `test:e2e:ui:local`) open Playwright UI mode.

Share sessions are tested by `e2e/share-session.spec.ts` against `e2e/share-relay-mock.ts`, an in-test stand-in for `relay-worker` built on Playwright request/WebSocket routing (the Vite server gets its own address as `VITE_RELAY_URL`, so the mock answers same-origin `/room/...` URLs). Keep the mock's protocol in step with `relay-worker/worker.js`. Its element screenshots (`toHaveScreenshot`) force a bundled font (`@fontsource/jetbrains-mono`) and a frozen clock so they render the same on every machine (✓/✕ are outside the font's subset and fall back to a system font, hence a small pixel tolerance); regenerate them with `--update-snapshots` and compare the diff before committing.

Each run starts its own Vite server on a free port, so several worktrees can test at once. To test a page that is already served, such as a production build, set `E2E_PORT` to its port; share sessions need it built with `VITE_RELAY_URL=http://localhost:<port>`.

Selection is explicit — no autodetection. If demos source is inconsistent with the chosen mode (e.g., source uses a newly-added API but you run in pinned mode), `tsc` surfaces it immediately as a type error — no separate assertion needed.

## Version bumps

All crates share the same version. When bumping, update **all** of these:
- `autoangel-core/Cargo.toml`
- `autoangel-py/Cargo.toml`
- `autoangel-wasm/Cargo.toml`
- `autoangel-wasm/README.md` — CDN URL in the installation example
- `demos/package.json` — `autoangel` devDependency version (types + CDN version for demos)

### Demo type declarations

`demos/src/types/autoangel.d.ts` re-exports types from the `autoangel` npm package. **Do not manually add type declarations to this file** — all WASM types are auto-generated by `wasm-pack` and published with the npm package. Demo commits go in batch 3 (after npm publish), so types are always available from `node_modules/autoangel`.

### Commit ordering when both API and demos change

Demos load WASM from the published npm CDN (`demos/src/cdn.ts` reads the version from the `autoangel` npm package's `package.json`), so they must never reference an unpublished API. When a change touches both the library API and demos that use the new API, split commits into three batches pushed separately:

1. **API commits** — one or more commits changing core/py/wasm code
2. **Version bump commit** — bump version in all crates + `autoangel-wasm/README.md`, but do **NOT** bump `demos/package.json`'s `autoangel` devDependency (demos still resolve the old published version via the CDN)
3. **Demo commits** — bump `demos/package.json`'s `autoangel` to the new version + demo code using the new API

`demos/e2e/generate-fixtures.py` belongs to batch 3 too: CI runs it with the published `autoangel` Python package of the version in `demos/node_modules`, not with the library built from the branch. If the script needs a new function of the library, publish that first, even if the demos don't use it.

The owner pushes each batch manually after verifying CI passes on the previous one.

## Worktrees

Use `git worktree` for isolated feature work that might span multiple commits or collide with other in-flight changes. Two directory conventions in use:

- **`.worktrees/<branch-name>/`** — project-local, hidden. The `.worktrees` line in `.gitignore` keeps the directory untracked. Default choice.
- **Sibling directory `../<project>-<tag>/`** — peer of the main checkout (e.g. `autoangel-rs-hlsl`, `autoangel-rs-ecm-gfx`). Useful when the worktree will own resource-heavy builds you don't want nested inside the main tree.

### Per-worktree setup checklist

Git only carries tracked files. **Everything below is gitignored and must be set up in every new worktree**, or tests and builds won't work:

1. **LFS content** — `git lfs pull` inside the worktree. Test data in `test_data/` are LFS pointers until hydrated. The LFS object store lives in the main `.git/lfs/` (shared), but checkout is per-worktree.
2. **`demos/node_modules/`** — `cd demos && npm ci`.
3. **`autoangel-wasm/pkg/`** (web target) — `cd autoangel-wasm && wasm-pack build --target web --out-name autoangel`. Required for `test:e2e:local` and the `?local` dev param.
4. **`autoangel-wasm/pkg-node/`** (nodejs target) — `cd autoangel-wasm && wasm-pack build --target nodejs --out-dir pkg-node --out-name autoangel`. Required for `autoangel-wasm && npm test`.
5. **`autoangel-py/.venv/`** — created lazily on first `uv run`. If Python tests throw unexpected `AttributeError`/`TypeError` in a worktree, delete `.venv` and let `uv run` recreate it (same `globwalk`-cache-keys bug noted in the Build section — it misses cross-worktree `.rs` changes).
6. **`target/`** — cargo rebuilds cold. Slow first `cargo build`, harmless. Cross-worktree concurrent `cargo` / `wasm-pack` invocations serialize safely on Cargo's per-target-dir flock.
7. **`/docs/plans/`** — gitignored. Design/plan docs don't carry into worktrees automatically; hand-copy from the main tree.

### Behavioral gotchas

- **Stale worktree metadata** — if a worktree directory is deleted from disk while git still references it, `git worktree list` keeps showing the zombie. Run `git worktree remove <path>` (or `git worktree prune` if the dir is already gone) to clean up.
- **Relative paths inside a worktree** can be confusing when a subshell `cd`s: `.worktrees/` seen from `autoangel-rs/.worktrees/foo/` does not exist — use absolute paths in cross-tree scripts.
- **Don't delete or merge worktree branches without the owner's permission.** Branches may represent paused or abandoned work; the owner decides.

## CI

GitHub Actions (`.github/workflows/build.yml`): cross-platform tests (Windows/Ubuntu/macOS with Python 3.10 and 3.13), rustfmt, clippy, WASM compilation check + JS tests. Version bumps in `autoangel-py/Cargo.toml` or `autoangel-wasm/Cargo.toml` trigger PyPI publishing, npm publishing, and docs update.
