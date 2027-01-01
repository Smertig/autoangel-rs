# Demos

Browser demos built on the `autoangel` WASM package. How to run and test them is described in [`AGENTS.md`](../AGENTS.md#local-demo-testing).

## AI agents in the PCK viewer

The PCK viewer gives [WebMCP](https://webmachinelearning.github.io/webmcp/) tools to AI agents: `list_packages`, `find_files`, `open_file`, `download_file` and `screenshot`. Agents outside the browser reach them through [`webmcp-local-relay`](https://www.npmjs.com/package/@mcp-b/webmcp-local-relay), an MCP server on your computer. It sees only the tabs you connect:

1. Add the server to the agent, for example to Claude Code:

   ```bash
   claude mcp add webmcp -- npx -y @mcp-b/webmcp-local-relay@7.1.2 --widget-origin https://smertig.github.io --label "Claude Code"
   ```

2. Start the agent, then click **Agent** in the viewer. The browser may ask to allow access to the local network. The dot turns green when the agent is connected, and the tooltip shows the `--label` of its server. With several agents it is the label of the one started first.

Access ends when you click the button again, reload or close the tab. `screenshot` needs the tab to be visible. For a local dev server, pass its origin to `--widget-origin`.

## GFX support in the PCK viewer

What the viewer draws from `.gfx` files, compared with the engine. The GFX viewer and the model viewer share the same code, so the tables apply to both. The hover preview of a `.gfx` file is simpler: it skips nested GFX and effects carried by particles, and elements don't follow each other.

✅ drawn, notes list the options that are ignored · 🟡 drawn with visible gaps · ❌ not drawn, though the GFX viewer still shows the parameters of parsed elements

### Elements

| Type | Element | Status | Notes |
|---|---|---|---|
| 100, 101, 102 | Decal (3D, 2D, billboard) | ✅ | Ground projection, `ScreenSpace` |
| 110 | Trail | 🟡 | Trails fed by the game (weapon swings) are skipped; `PerturbMode`, `FaceCamera` and the one-position-per-keypoint mode are ignored |
| 120, 121, 123, 124, 125 | Particles: point, box, ellipsoid, cylinder and curve emitters | ✅ | A few options are ignored, see [Particles](#particles) |
| 122 | Particles: multi-plane emitter | 🟡 | Emitted from a point; the emitter's own fields are not parsed |
| 130 | Light | ✅ | Shines on models, so the GFX viewer shows nothing; its weak ambient part is ignored |
| 140 | Ring | ✅ | |
| 150, 152 | Lightning, extended lightning | ✅ | Ends moved by the game |
| 151 | Lightning bolt | ❌ | Parsed |
| 160 | Model | ✅ | Lighting, `FacingDir`, `Use3DCam` |
| 170 | Sound | ❌ | Parsed, not played |
| 180 | Lightning trail | ❌ | Not parsed |
| 190 | Paraboloid | ❌ | Not parsed |
| 200 | Nested GFX | ✅ | `OutColor` tint |
| 210 | 3D grid decal | ✅ | Ground placement |
| 211 | 2D grid decal | ✅ | |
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
| 110 | Move along a curve | ✅ | |

### Particles

| Feature | Status | Notes |
|---|---|---|
| Billboard, flat and movement-facing quads | ✅ | |
| Affectors | ✅ | Same as the keypoint controllers above |
| Nested GFX and trails carried by particles | 🟡 | Don't turn with the particle |
| Particles that stay behind a moving emitter (`IsBind: 0`), dragging emitters (`IsDrag`) | ✅ | |
| Start on the ground, initial direction, HSV color interpolation, `StopEmitWhenFade` | ❌ | |

### Common features

| Feature | Status | Notes |
|---|---|---|
| Keypoints, start time, repeats | ✅ | |
| Default scale, opacity and play speed of a file | ✅ | |
| Blend modes | ✅ | |
| Texture flipbook, tiling, scrolling, reversed and swapped UV | ✅ | |
| Space warp | 🟡 | Particles, trails, 3D and 2D decals, 3D grid decals; not billboard decals and 2D grid decals |
| Custom pixel shaders | 🟡 | Dissolve (`溶解`, `溶解边缘半透`, `溶解边缘颜色`), flow (`流动`) and disturbance (`粒子扰动复杂`, without the bloom it adds to the screen); elements with other shaders are drawn without them |
| `ZEnable: 0`, drawing order by `RenderLayer` | ✅ | |
| Hiding elements by the detail level (`Priority`) | ❌ | Everything is drawn, as at the highest level |
| Following another element (`BindEle`) | ✅ | |
| Standing on the ground (`MatchGrnd`) | ❌ | |
| Fading by distance (`FadeByDist`), camera shake | ❌ | |
