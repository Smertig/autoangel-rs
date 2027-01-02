# -*- coding: utf-8 -*-
"""Generate test .pck fixtures for E2E tests.

Usage: cd autoangel-py && uv run python ../demos/e2e/generate-fixtures.py
"""
import autoangel
import io
import pathlib
import struct
import sys
import zlib

# Model-fixture generation injects Chinese characters into log output —
# reconfigure stdout so CI runners with ASCII-only codecs don't die on print.
sys.stdout.reconfigure(encoding="utf-8")

HERE = pathlib.Path(__file__).parent
REPO = HERE.parent.parent
FIXTURES_DIR = HERE / "fixtures"
FIXTURES_DIR.mkdir(exist_ok=True)


def make_png(width: int, height: int, r: int, g: int, b: int) -> bytes:
    """Generate a minimal single-color PNG image."""
    raw_rows = b""
    for _ in range(height):
        raw_rows += b"\x00" + bytes([r, g, b]) * width  # filter byte + RGB pixels

    def chunk(tag: bytes, data: bytes) -> bytes:
        c = tag + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    buf = io.BytesIO()
    buf.write(b"\x89PNG\r\n\x1a\n")
    buf.write(chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)))
    buf.write(chunk(b"IDAT", zlib.compress(raw_rows)))
    buf.write(chunk(b"IEND", b""))
    return buf.getvalue()


# --- Left package (old) ---
left = autoangel.PackageBuilder()
left.add_file("configs\\game.ini", b"[Settings]\nfps=60\nresolution=1920x1080")
left.add_file("configs\\server.ini", b"[Server]\nhost=localhost\nport=8080")
left.add_file("configs\\removed.ini", b"[Old]\nthis=will be removed")
left.add_file("configs\\unchanged.txt", b"This content stays the same in both packages.")
left.add_file("configs\\binary.dat", b"\x00\x01\x02\x03\x04\x05\x06\x07\x08\x09\x0a\x0b\x0c\x0d\x0e\x0f")
left.add_file("configs\\icon.png", make_png(4, 4, 255, 0, 0))  # red 4x4
left.add_file("configs\\deleted.png", make_png(2, 2, 0, 0, 255))  # blue 2x2, only in left
left.save(str(FIXTURES_DIR / "left.pck"))

# --- Right package (new) ---
right = autoangel.PackageBuilder()
right.add_file("configs\\game.ini", b"[Settings]\nfps=120\nresolution=2560x1440\nvsync=true")  # modified
right.add_file("configs\\server.ini", b"[Server]\nhost=localhost\nport=8080")  # unchanged
right.add_file("configs\\added.ini", b"[New]\nthis=was added")  # added
right.add_file("configs\\unchanged.txt", b"This content stays the same in both packages.")  # unchanged
right.add_file("configs\\binary.dat", b"\x00\x01\xFF\x03\x04\x05\x06\x07\x08\x09\x0a\x0b\x0c\x0d\x0e\x0f")  # modified (1 byte diff)
right.add_file("configs\\icon.png", make_png(4, 4, 0, 255, 0))  # green 4x4 (modified)
right.add_file("configs\\added.png", make_png(2, 2, 255, 255, 0))  # yellow 2x2, only in right
right.save(str(FIXTURES_DIR / "right.pck"))

print(f"Generated fixtures in {FIXTURES_DIR}")
print(f"  left.pck:  {(FIXTURES_DIR / 'left.pck').stat().st_size} bytes, {len(left.file_list())} files")
print(f"  right.pck: {(FIXTURES_DIR / 'right.pck').stat().st_size} bytes, {len(right.file_list())} files")
# Expected diff:
#   added:     added.ini, added.png
#   deleted:   removed.ini, deleted.png
#   modified:  game.ini, binary.dat, icon.png
#   unchanged: server.ini, unchanged.txt


# --- ECM + GFX particle event fixture (ecm-gfx-particle.spec.ts) ---
# Takes models_npc_animated.pck (which has the NPC with 站立 as the preferred-
# anim-hint default clip) and rewrites its ECM so that clip carries an
# EventType=100 GFX event at StartTime=50 ms. Bundles a real particle GFX
# file under the engine-expected gfx\\ prefix so resolveEnginePath finds it.
#
# With `co_gfx=True` the same block becomes a persistent CoGfx bound to the
# Bip01 Head bone instead of a clip event; `drop_clips=True` leaves the
# tcks_ track set out so the model renders static. `texture_stub` bundles the
# NPC's own DDS under that gfx texture path, so runtimes that need their
# texture (particle, decal, grid decal) spawn for real instead of as noops.
def build_ecm_gfx_fixture(
    out_name: str = "ecm_with_gfx_event.pck",
    src_gfx_rel: str = "particle_point.gfx",
    bundled_gfx_name: str = "particle_point.gfx",
    co_gfx: bool = False,
    drop_clips: bool = False,
    texture_stub: str | None = None,
) -> None:
    src_pck = REPO / "test_data" / "packages" / "models_npc_animated.pck"
    src_gfx = REPO / "test_data" / "gfx" / src_gfx_rel
    out = FIXTURES_DIR / "models" / out_name
    out.parent.mkdir(parents=True, exist_ok=True)

    # GFX event fields in ECM v66 order — see autoangel-core/src/model/ecm.rs
    # parse_event. Missing any line here breaks the subsequent-action parse.
    gfx_event_block = "\n".join([
        "EventType: 100",
        "StartTime: 0" if co_gfx else "StartTime: 50",  # 50 ms into the clip
        "TimeSpan: -1",        # no auto-dispose
        "Once: 0",
        "FxFileNum: 1",
        f"FxFilePath: {bundled_gfx_name}",
        "HookName: Bip01 Head" if co_gfx else "HookName: ",
        "HookOffset: 0.000000, 0.000000, 0.000000",
        "HookYaw: 0.000000",
        "HookPitch: 0.000000",
        "HookRot: 0.000000",
        "BindParent: 1",
        "FadeOut: 1",
        "UseModelAlpha: 0",
        "CustomPath: ",
        "CustomData: ",
        "GfxScale: 0.800000",
        "GfxAlpha: 1.000000",
        "GfxSpeed: 1.000000",
        "GfxOuterPath: ",
        "GfxRelToECM: 0",
        "GfxDelayTime: 0",
        "GfxRotWithModel: 0",
        "GfxParamCount: 0",
    ])

    pkg = autoangel.read_pck(str(src_pck))
    files = pkg.file_list()
    ecm_path = next(f for f in files if f.endswith(".ecm"))
    ecm_bytes = pkg.get_file(ecm_path)
    assert ecm_bytes is not None

    text = ecm_bytes.decode("gbk")
    if co_gfx:
        # CoGfx events follow the ComActCount line (ECM v66: no audio groups
        # or particle bones in between).
        assert text.count("CoGfxNum: 0\r\nComActCount: 1\r\n") == 1, \
            "Source ECM shape changed — update build_ecm_gfx_fixture"
        modified = text.replace(
            "CoGfxNum: 0\r\nComActCount: 1\r\n",
            "CoGfxNum: 1\r\nComActCount: 1\r\n" + gfx_event_block + "\r\n",
        )
    else:
        assert text.count("EventCount: 0") == 1, \
            "Source ECM shape changed — update build_ecm_gfx_fixture"
        modified = text.replace("EventCount: 0", "EventCount: 1\n" + gfx_event_block)
    modified_bytes = modified.encode("gbk")

    # Smoke-test the rewrite before packaging.
    parsed = autoangel.read_ecm(modified_bytes)
    if co_gfx:
        assert parsed.co_gfx_count == 1
        assert parsed.co_gfx_fx_file_path(0) == bundled_gfx_name
        assert parsed.combine_action_count == 1
    else:
        ev = parsed.get_event(0, 0)
        assert ev.event_type == 100
        assert ev.fx_file_path == bundled_gfx_name

    builder = autoangel.PackageBuilder()
    for f in files:
        if drop_clips and "\\tcks_" in f:
            continue
        data = modified_bytes if f == ecm_path else pkg.get_file(f)
        if data is not None:
            builder.add_file(f, data)
    builder.add_file(f"gfx\\{bundled_gfx_name}", src_gfx.read_bytes())
    if texture_stub:
        dds_path = next(f for f in files if f.endswith(".dds"))
        builder.add_file(f"gfx\\textures\\{texture_stub}", pkg.get_file(dds_path))
    builder.save(str(out))
    print(f"  {out.name}: {out.stat().st_size} bytes")


build_ecm_gfx_fixture()

# --- ECM + GFX container event fixture (ecm-gfx-container.spec.ts) ---
# Same shape as the particle fixture, but the event's target .gfx is a real
# container_v58.gfx that holds a GfxContainer element (type_id 200) whose
# gfx_path references an asset we intentionally do NOT bundle. The container
# runtime still spawns (sync part of spawnContainerRuntime), proving the
# registry routes type 200 through our new dispatch — the async nested load
# harmlessly no-ops when findFile returns null.
build_ecm_gfx_fixture(
    out_name="ecm_with_gfx_container_event.pck",
    src_gfx_rel="container_v58.gfx",
    bundled_gfx_name="container_v58.gfx",
)

# --- ECM + GFX decal event fixture (ecm-gfx-decal.spec.ts) ---
# Real decal_v58.gfx referenced as the event's target. Decal runtime spawns
# synchronously and animates via the cross/quad mesh. Texture load may or
# may not succeed depending on whether the bundled .gfx references a texture
# we've packaged — either way the spawn proves the registry routes 'decal'
# through spawnDecalRuntime.
build_ecm_gfx_fixture(
    out_name="ecm_with_gfx_decal_event.pck",
    src_gfx_rel="decal_v58.gfx",
    bundled_gfx_name="decal_v58.gfx",
)

# --- ECM + GFX grid_decal_3d event fixture (ecm-gfx-grid-decal.spec.ts) ---
# Real grid_decal_3d.gfx referenced as the event's target. Grid decal runtime
# spawns synchronously and renders the w*h vertex grid via createGridDecalMesh.
# Texture (grid.dds or whatever the .gfx references) may not be bundled —
# either way the spawn proves the registry routes 'grid_decal_3d' through
# spawnGridDecalRuntime.
build_ecm_gfx_fixture(
    out_name="ecm_with_gfx_grid_decal_event.pck",
    src_gfx_rel="grid_decal_3d.gfx",
    bundled_gfx_name="grid_decal_3d.gfx",
)

# --- ECM CoGfx fixtures (ecm-co-gfx.spec.ts) ---
# Persistent CoGfx on the NPC's head bone: once with the NPC's clips (CoGfx
# must not depend on the playing clip) and once without any track set (static
# model, like weapons whose only GFX is a CoGfx glow). One of the grid decal's
# textures is stubbed so at least one runtime is live.
for out_name, drop_clips in (
    ("ecm_with_co_gfx.pck", False),
    ("ecm_with_co_gfx_static.pck", True),
):
    build_ecm_gfx_fixture(
        out_name=out_name,
        src_gfx_rel="grid_decal_3d.gfx",
        bundled_gfx_name="grid_decal_3d.gfx",
        co_gfx=True,
        drop_clips=drop_clips,
        texture_stub="纹理\\67黑白新连续纹理.dds",
    )

# --- Effect of a map (maps.spec.ts) ---
# A red square of 20 meters that always faces the screen.
glow = autoangel.PackageBuilder()
glow.add_file("gfx\\glow.gfx", "\r\n".join([
    "Version: 1", "GFXELEMENTCOUNT: 1", "GFXELEMENTID: 101", "Name: glow",
    "SrcBlend: 5", "DestBlend: 6", "RepeatCount: -1", "RepeatDelay: 0", "TexFile: red.png",
    "Width: 10", "Height: 10", "RotFromView: 0", "",
]).encode())
glow.add_file("gfx\\textures\\red.png", make_png(4, 4, 255, 0, 0))
glow.save(str(FIXTURES_DIR / "glow.pck"))

# --- Animated model of a map (maps.spec.ts) ---
# The NPC under an ASCII path and with an ASCII name of the action.
npc = autoangel.read_pck(str(REPO / "test_data" / "packages" / "models_npc_animated.pck"))
placed = autoangel.PackageBuilder()
for name in npc.file_list():
    data = npc.get_file(name)
    if name.endswith(".ecm"):
        name = "models\\npc.ecm"
        text = data.decode("gbk")
        assert text.count("CombineActName: 站立") == 1, "Source ECM shape changed"
        data = text.replace("CombineActName: 站立", "CombineActName: stand").encode("gbk")
    placed.add_file(name, data)
placed.save(str(FIXTURES_DIR / "placed_npc.pck"))

# --- Buildings of a map (maps.spec.ts) ---
# Plates of 18 m instead of 0.6 m, where the map of map-fixture.ts has them.
building = (REPO / "test_data" / "models" / "bmd" / "v4_litmodel_268.bmd").read_bytes()
SCALE_AT, POS_AT = 8, 44
assert struct.unpack_from("<3f", building, SCALE_AT) == (1, 1, 1), "Source BMD shape changed"
assert building.endswith(b"\0" * 4) and not autoangel.read_bmd_hulls(building), "Source BMD has hulls"
# A box 30 m high: its center, half size, minimum and maximum, flags, and planes with their distances.
tower_hull = struct.pack("<3I", 1, 1, 0)  # hulls, and meshes of the hull
tower_hull += struct.pack("<12f", 20, 75, 0, 10, 15, 10, 10, 60, -10, 30, 90, 10) + struct.pack("<2I", 0, 6)
for plane in (-1, 0, 0, -10), (1, 0, 0, 30), (0, -1, 0, -60), (0, 1, 0, 90), (0, 0, -1, 10), (0, 0, 1, 10):
    tower_hull += struct.pack("<4f?", *plane, False)
litmodels = autoangel.PackageBuilder()
for name, pos in {"hill\\gate": (0, 60, 0), "hill\\tower": (20, 60, 0), "valley\\hut": (0, 0, 0)}.items():
    placed_building = bytearray(building)
    struct.pack_into("<3f", placed_building, SCALE_AT, 30, 30, 30)
    struct.pack_into("<3f", placed_building, POS_AT, *pos)
    if name == "hill\\tower":
        placed_building[-4:] = tower_hull
    litmodels.add_file(f"litmodels\\{name}.bmd", bytes(placed_building))
litmodels.save(str(FIXTURES_DIR / "litmodels.pck"))

# --- Model with broken links (pck-model-download.spec.ts) ---
# Two models refer to the same sound of an archive that isn't there; a skin is
# missing from `models\\` and the effect can't be parsed. Paths are ASCII, as
# the font of screenshots has no other characters.
def event(event_type: int, file: str, fields: list[str]) -> list[str]:
    return [
        f"EventType: {event_type}", "StartTime: 0", "TimeSpan: -1", "Once: 0",
        f"FxFilePath: {file}", "HookName: ", "HookOffset: 0.0, 0.0, 0.0",
        "HookYaw: 0.0", "HookPitch: 0.0", "HookRot: 0.0", "BindParent: 0",
        "FadeOut: 0", "UseModelAlpha: 0", *fields,
    ]


def broken_ecm(skins: list[str], children: list[str]) -> bytes:
    lines = [
        "MOXTVersion: 21", "SkinModelPath: doll.smd", "OrgColor: ffffffff",
        "SrcBlend: 5", "DestBlend: 6", "OuterNum: 0", "BoneNum: 0",
        "CoGfxNum: 2", "ComActCount: 0",
        *event(100, "broken.gfx", ["GfxScale: 1.0", "GfxSpeed: 1.0", "GfxParamCount: 0"]),
        *event(101, "lost.wav", [
            "SoundVer: 1", "Force2D: 0", "IsLoop: 0", "Volume: 100", "MinDist: 1.0", "MaxDist: 9.0",
        ]),
        f"AddiSkinCount: {len(skins)}", *(f"AddiSkinPath: {s}" for s in skins),
        f"ChildCount: {len(children)}",
    ]
    for child in children:
        lines += ["ChildName: c", f"ChildPath: {child}", "HHName: ", "CCName: "]
    return "\r\n".join([*lines, ""]).encode()


broken = autoangel.PackageBuilder()
broken.add_file("models\\doll.ecm", broken_ecm(["lost.ski"], ["hat.ecm"]))
broken.add_file("models\\hat.ecm", broken_ecm([], []))
broken.add_file("gfx\\broken.gfx", b"not an effect")
broken.save(str(FIXTURES_DIR / "broken_links.pck"))

# --- Conversion to older versions (pck-versions.spec.ts) ---
# Two models that share all their files, and packages of a client whose files are older: only
# their headers are read.
effect_model = autoangel.read_pck(str(FIXTURES_DIR / "models" / "ecm_with_gfx_event.pck"))
newer = autoangel.PackageBuilder()
for name in effect_model.file_list():
    data = effect_model.get_file(name)
    if name.endswith(".ecm"):
        newer.add_file("models\\npc.ecm", data)
        name = "models\\twin.ecm"
    newer.add_file(name, data)
newer.save(str(FIXTURES_DIR / "newer_model.pck"))

for root, name, version in [("models", "old.ecm", 65), ("gfx", "old.gfx", 95)]:
    older = autoangel.PackageBuilder()
    older.add_file(f"{root}\\{name}", f"MOXTVersion: {version}\r\n".encode())
    older.save(str(FIXTURES_DIR / f"older_{root}.pck"))
