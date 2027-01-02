# Demos

Browser demos built on the `autoangel` WASM package. How to run and test them is described in [`AGENTS.md`](../AGENTS.md#local-demo-testing).

## AI agents in the PCK viewer and the maps

The PCK viewer and the maps give [WebMCP](https://webmachinelearning.github.io/webmcp/) tools to AI agents. Agents outside the browser reach them through [`webmcp-local-relay`](https://www.npmjs.com/package/@mcp-b/webmcp-local-relay), an MCP server on your computer.

To connect an agent, click **Agent** in one of them, allow access and give the agent the link shown there. It leads to [`llms.txt`](public/llms.txt), which tells how to connect and what the tools do. Access ends when you stop it, reload or close the tab.

In the PCK viewer, agents can also change files if you tick **Let agents change files** there. Their changes are steps of the edit history, which you can undo; agents cannot save packages. On the maps, the same permission lets them add, move and delete animated models and buildings.

With several agents, the button shows the name of the one started first.

## Colliders on the maps

Click **Colliders** on an open map to see what characters collide with: the convex hulls in the `.bmd` files of buildings, also of invisible ones. Clients newer than 1.5.5 may have hulls in a format that is not supported yet; such buildings are shown without them. The selected building has brighter ones. While you edit, they follow the building, and after each step they are those that the patch will have.

## Editing maps

Click **Edit** on an open map to add animated models from `models.pck`, and to move, turn, raise and delete those that are already there or choose their animation. Buildings can be moved, turned, raised, resized and deleted too, together with their collision, but only an agent can add those of the game yet. To add your own building, drop an `.fbx` or `.obj` model on the map together with its textures (and the `.mtl` of an `.obj`), or click **Import .fbx or .obj…**: the patch has the model and its textures too. Characters walk through it, as it has no collision yet. Effects, such as fire and smoke, can be moved, turned, raised and deleted: click the round marker that each effect near the camera has while you edit. An effect is not tied to the building it belongs to, so a campfire and its flame move separately. Trees cannot be changed. Maps opened by an invite link can be edited too, while the host keeps them open: nothing changes for the host until they apply the patch. The steps stay in the browser; **Apply to the game folder**, in Chrome or Edge, writes them to the files of the map and, for buildings, to their models in `litmodels.pck` and new textures in `building.pck`, and gives a patch that undoes it. **Download** gives a patch to apply later or on another computer, with **Apply a patch…** in the list of maps or **Have a patch?** on the start page and in the editor of a map without edits, or by dropping the file on any of these pages. In other browsers, run `git apply --include='maps/*' <map>.patch` in the `element` folder, then apply the same patch to `litmodels.pck` (and `building.pck`, if you imported a model) opened in the PCK viewer, which skips the files of the map.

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
| 230 | ECM model | ❌ | Not drawn |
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
