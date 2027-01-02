import struct

import pytest

import autoangel


def words(*values):
    """Integers and floats as 32-bit little-endian words."""
    return b"".join(struct.pack("<f" if isinstance(v, float) else "<I", v) for v in values)


def map_files(with_building):
    """A map of one block, with one building or without any."""
    refs = words(7, 72) if with_building else b""
    end = 164 + len(refs)
    header = words(0x45435744, 12, 64.0, 64.0, 64.0, 1, 1, 1, 1, end, end)
    ecwld = header.ljust(116, b"\0") + words(120, 0, 0, 0, 0, int(with_building), 0, 0, 0, 0, 0, 0) + refs
    path = b"house.lmd"
    ecbsd = words(0x42534446, 12).ljust(72, b"\0")
    ecbsd += words(1.0, 2.0, 3.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0) + bytes([1, 0, 0, 0]) + words(len(path)) + path
    return ecwld, ecbsd


def test_read_buildings():
    [building] = autoangel.read_buildings(*map_files(True))
    assert (building.export_id, building.model_path) == (7, "house.bmd")
    assert list(building.pos) == [1.0, 2.0, 3.0]
    assert (building.reflect, building.refract) == (True, False)


def test_edit_without_edits_returns_the_files():
    ecwld, ecbsd = map_files(True)
    result = autoangel.edit_buildings(ecwld, ecbsd, [])
    assert (result.ecwld, result.ecbsd, result.bmds) == (ecwld, ecbsd, [])


def test_delete_building():
    result = autoangel.edit_buildings(*map_files(True), [autoangel.DeleteBuilding(7)])
    assert result.ecwld == map_files(False)[0]
    assert autoangel.read_buildings(result.ecwld, result.ecbsd) == []
    assert result.bmds == []


def box_bmd():
    """A collision-only cube: one convex hull and no meshes."""
    data = b"MOXB" + words(0x80000001) + b"\1" + words(0x10000002)
    data += words(1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0)  # scale, dir, up, pos
    data += words(0, 1, 0)  # meshes, hulls, meshes of the hull
    data += words(0.0, 0.0, 0.0, 1.0, 1.0, 1.0, -1.0, -1.0, -1.0, 1.0, 1.0, 1.0)  # center, half size, min, max
    data += words(0, 6)  # flags, planes
    for axis in range(3):
        for sign in -1.0, 1.0:
            data += words(*(sign if i == axis else 0.0 for i in range(3)), 1.0) + b"\0"
    return data


def test_hulls_follow_the_building():
    [hull] = autoangel.read_bmd_hulls(box_bmd())
    assert [len(face) for face in hull.faces] == [4] * 6

    moved = autoangel.transform_bmd(box_bmd(), pos=(10, 0, 0), scale=3)
    [hull] = autoangel.read_bmd_hulls(moved)
    xs = [x for face in hull.faces for x, _, _ in face]
    assert (min(xs), max(xs)) == (7, 13)
    assert autoangel.transform_bmd(box_bmd()) == box_bmd()

    edit = autoangel.MoveBuilding(7, box_bmd(), pos=(10, 0, 0), scale=3)
    [model] = autoangel.edit_buildings(*map_files(True), [edit]).bmds
    assert model.data == moved


def test_build_bmd():
    builder = autoangel.BmdBuilder()
    with pytest.raises(Exception, match="empty"):
        builder.build()
    corners = [(0, 0, 0), (0, 2, 0), (4, 0, 0)]
    light = [0xFF808080] * 3
    builder.add_mesh("building\\textures\\wall.dds", corners, [(0, 0, -1)] * 3, [(0, 1), (0, 0), (1, 1)],
                     light, light, [0, 1, 2], two_sided=True)
    with pytest.raises(Exception, match="index 3"):
        builder.add_mesh("wall.dds", corners, corners, [(0, 0)] * 3, light, light, [0, 1, 3])
    bmd = builder.build()
    assert autoangel.read_bmd_hulls(bmd) == []

    add = autoangel.AddBuilding("wall.bmd", bmd, (1, 2, 3), reflect=False, refract=False)
    result = autoangel.edit_buildings(*map_files(False), [add])
    assert autoangel.transform_bmd(bmd, pos=(1, 2, 3)) == result.bmds[0].data


def test_edit_errors():
    ecwld, ecbsd = map_files(True)
    orientation = autoangel.BuildingOrientation((0, 0, 1), (0, 1, 0))
    for edit in [
        autoangel.DeleteBuilding(8),
        autoangel.MoveBuilding(8, b"", pos=(0, 0, 0)),
        autoangel.MoveBuilding(7, b"", orientation=orientation, new_path="new.bmd"),
        autoangel.AddBuilding("new.bmd", b"", (0, 0, 0), reflect=False, refract=False),
    ]:
        with pytest.raises(Exception):
            autoangel.edit_buildings(ecwld, ecbsd, [edit])

    with pytest.raises(TypeError):
        autoangel.edit_buildings(ecwld, ecbsd, [7])
    with pytest.raises(Exception, match="ecwld"):
        autoangel.edit_buildings(b"\0" * 200, ecbsd, [])
    with pytest.raises(Exception):
        autoangel.read_buildings(ecwld, ecbsd[:80])
