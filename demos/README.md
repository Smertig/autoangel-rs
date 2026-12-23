# Demos

Browser demos built on the `autoangel` WASM package. How to run and test them is described in [`AGENTS.md`](../AGENTS.md#local-demo-testing).

## GFX support in the PCK viewer

What the viewer draws from `.gfx` files, compared with the engine.

✅ drawn · 🟡 drawn with gaps · ❌ not drawn

### Elements

| Type | Element | Status | Notes |
|---|---|---|---|
| 100, 101, 102 | Decal (3D, 2D, billboard) | 🟡 | Ground projection and `ScreenSpace` are ignored |
| 110 | Trail | 🟡 | Trails fed by the game (weapon swings) are skipped; `PerturbMode`, `FaceCamera` and one-position-per-keypoint mode are ignored |
| 120 | Particles, point emitter | 🟡 | See [Particles](#particles) |
| 121 | Particles, box emitter | 🟡 | Emitted from a point |
| 122 | Particles, multi-plane emitter | 🟡 | Emitted from a point; the emitter's own fields are not parsed |
| 123, 124, 125 | Particles, ellipsoid, cylinder and curve emitters | 🟡 | See [Particles](#particles) |
| 130 | Light | ❌ | Parsed |
| 140 | Ring | ❌ | Parsed |
| 150, 152 | Lightning, extended lightning | ✅ | Ends moved by the game stay where the file puts them |
| 151 | Lightning bolt | ❌ | Parsed |
| 160 | Model | ❌ | Parsed |
| 170 | Sound | ❌ | Parsed, not played |
| 180 | Lightning trail | ❌ | Not parsed |
| 190 | Paraboloid | ❌ | Not parsed |
| 200 | Nested GFX | 🟡 | `OutColor` tint is ignored |
| 210 | 3D grid decal | 🟡 | Ground placement is ignored |
| 211 | 2D grid decal | ❌ | Not parsed |
| 220, 221 | Physics emitters | ❌ | Not parsed |
| 230 | ECM model | ❌ | Not parsed |
| 240 | Ribbon | ❌ | Not parsed |

### Keypoint controllers

| Type | Controller | Status | Notes |
|---|---|---|---|
| 100 | Move | ✅ | |
| 101 | Rotate in plane | ✅ | |
| 102 | Rotate around an axis | 🟡 | Particles move but don't turn |
| 103 | Revolve | ✅ | |
| 104 | Move to or from a center | ✅ | |
| 105, 108 | Color change, color transition | ✅ | |
| 106, 111 | Scale change, scale transition | ✅ | |
| 107, 109 | Color noise, scale noise | ✅ | |
| 110 | Move along a curve | 🟡 | Only as the path of lightning and curve emitters |
| 112 | Base noise | ❌ | |

### Particles

| Feature | Status | Notes |
|---|---|---|
| Billboard, flat and movement-facing quads | ✅ | |
| Affectors | ✅ | Same as the keypoint controllers above |
| Nested GFX and trails carried by particles | 🟡 | Don't turn with the particle |
| Particles that stay behind a moving emitter (`IsBind: 0`) | ❌ | Always move with the emitter |
| Start on the ground, initial direction, HSV color interpolation, `StopEmitWhenFade` | ❌ | |

### Common features

| Feature | Status | Notes |
|---|---|---|
| Keypoints, start time, repeats | ✅ | |
| Default scale, opacity and play speed of a file | ✅ | |
| Blend modes | ✅ | |
| Texture flipbook, tiling, scrolling, reversed and swapped UV | ✅ | |
| Space warp | 🟡 | Particles, trails and 3D grid decals |
| Custom pixel shaders | ❌ | Parsed |
| `ZEnable: 0`, `Priority` | ❌ | |
| Fading by distance (`FadeByDist`), camera shake | ❌ | |
