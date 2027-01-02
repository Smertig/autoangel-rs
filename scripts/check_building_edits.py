"""Check `edit_buildings` on the maps of a local Perfect World 1.5.5 client.

Usage, from `autoangel-py/` (so that the bindings are built from this checkout):

    PYTHONIOENCODING=utf-8 uv run python ../scripts/check_building_edits.py ELEMENT [MAP ...]

ELEMENT is the client's `element` directory with `maps/`, `litmodels.pck` and, if the
archive is split, `litmodels.pkx`. Without MAP names all maps are checked. Client files
are only read, results stay in memory. The exit code is 1 if any map fails.

On every map:
- no edits give back the input bytes;
- a sample building is moved, moved with a turn, scaled with its collision, and deleted;
- a copy of it is added and deleted again, which gives back the input bytes;
- after each edit all other objects keep their data and blocks.

The other objects are compared with a minimal reader here, independent of the library's.
"""

import argparse
import math
import sys
from collections import Counter, defaultdict
from itertools import pairwise
from pathlib import Path
from struct import unpack_from

import autoangel

# Block reference lists, in file order. Animated models come between the two groups.
REFS_BEFORE_INLINE = "water", "building", "zone", "grass"
REFS_AFTER_INLINE = "critter", "route"
ADDED_PATH = "autoangel_check\\building.bmd"


def check(condition, what):
    if not condition:
        raise AssertionError(what)


def uint(data, offset):
    return unpack_from("<I", data, offset)[0]


def vec(data, offset):
    return unpack_from("<3f", data, offset)


def close(a, b):
    return all(abs(x - y) < 0.002 for x, y in zip(a, b, strict=True))


def normalize(path):
    return path.lower().replace("/", "\\")


def snapshot(world, shared):
    """Everything in a version 12 scene, split by object and with file offsets left out."""
    shared_version = 8 if shared.startswith(b"MOXB") else 4
    check(uint(world, 4) == uint(shared, shared_version) == 12, "not a version 12 scene")
    blocks = []
    offsets = {}
    membership = defaultdict(list)
    blocks_end = 0
    for i in range(uint(world, 24)):
        start = uint(world, 116 + 4 * i)
        row, col = unpack_from("<2H", world, start)
        check(i == row * uint(world, 32) + col, f"block {i} is out of order")
        trees, water, grass, building, zone, effects, models, critters, routes, sounds = unpack_from(
            "<10I", world, start + 4
        )
        at = start + 44 + 16 * trees
        tree_data = world[start + 44 : at]

        def read_refs(kinds, counts, at):
            for kind, count in zip(kinds, counts, strict=True):
                for _ in range(count):
                    export_id, offset = unpack_from("<2I", world, at)
                    ref = kind, export_id
                    check(offsets.setdefault(ref, offset) == offset, f"{ref} has two offsets")
                    membership[ref].append(i)
                    at += 8
            return at

        def skip_strings(count, fixed, strings, at):
            for _ in range(count):
                at += fixed
                for _ in range(strings):
                    at += 4 + uint(world, at)
            return at

        at = read_refs(REFS_BEFORE_INLINE, (water, building, zone, grass), at)
        inline_start = at
        at = skip_strings(effects, 60, 1, at)
        at = skip_strings(models, 40, 2, at)
        inline = world[inline_start:at]
        at = read_refs(REFS_AFTER_INLINE, (critters, routes), at)
        end = skip_strings(sounds, 32, 1, at)
        blocks.append((tree_data, inline, world[at:end]))
        blocks_end = max(blocks_end, end)

    # A record of the shared file lasts until the next one.
    starts = sorted(set(offsets.values()))
    ends = dict(pairwise(starts + [len(shared)]))
    records = {ref: shared[at : ends[at]] for ref, at in offsets.items()}
    for (kind, export_id), record in records.items():
        if kind == "building":
            check(len(record) == 44 + uint(record, 40), f"building {export_id}: record length")
    # Headers without the offsets of the tree and grass kinds, and the data after the blocks.
    shared_header_end = starts[0] if starts else len(shared)
    rest = world[:36], world[44:116], world[blocks_end:], shared[:shared_header_end]
    return blocks, rest, records, dict(membership)


def check_others(result, before, edited_id):
    """Compare all but one building and return its record and blocks, `None` if it is gone."""
    after = snapshot(result.ecwld, result.ecbsd)
    ref = "building", edited_id
    check(after[:2] == before[:2], "data outside shared records has changed")
    for name, old, new in zip(("record", "blocks"), before[2:], after[2:], strict=True):
        changed = [k for k in old.keys() | new.keys() if k != ref and old.get(k) != new.get(k)]
        check(not changed, f"{name} of other objects changed: {sorted(changed)[:5]}")
    return after[2].get(ref), after[3].get(ref)


def record_path(record):
    return record[44:].decode("gbk")


def model_path(record):
    return record_path(record).rsplit(".", 1)[0] + ".bmd"


def bmd_transform(bmd):
    """Offset of the scale, direction, up and position of a model."""
    at = 4 if bmd.startswith(b"MOXB") else 0
    # Models with only collision have a marker and a flag before the version.
    return at + (9 if uint(bmd, at) == 0x80000001 else 4)


def audit(ecwld_path, pack, files):
    world = ecwld_path.read_bytes()
    shared = ecwld_path.with_suffix(".ecbsd").read_bytes()
    unchanged = autoangel.edit_buildings(world, shared, [])
    check((unchanged.ecwld, unchanged.ecbsd, unchanged.bmds) == (world, shared, []), "no-op changed the map")

    before = snapshot(world, shared)
    buildings = {i: record for (kind, i), record in before[2].items() if kind == "building"}
    prefix = f"litmodels\\{ecwld_path.stem}\\"
    for export_id, record in buildings.items():
        name = files.get(normalize(prefix + model_path(record)))
        if name is None:
            continue
        bmd = bytes(pack.get_file(name))
        transform = bmd_transform(bmd)
        old_dir, old_up, old_pos = (vec(bmd, transform + at) for at in (12, 24, 36))
        if all(map(math.isfinite, old_pos)):
            break
    else:
        raise AssertionError("no building with a usable .bmd to test with")

    angle = math.radians(33)
    cos, sin = math.cos(angle), math.sin(angle)
    new_dir, new_up = ((x * cos + z * sin, y, z * cos - x * sin) for x, y, z in (old_dir, old_up))
    # Towards the middle of the map, to stay inside it.
    new_pos = old_pos[0] * 0.8, old_pos[1] + 3.0, old_pos[2] * 0.8
    path_users = Counter(normalize(model_path(r)) for r in buildings.values())
    model_is_shared = path_users[normalize(model_path(record))] > 1

    for turn in False, True:
        orientation = autoangel.BuildingOrientation(new_dir, new_up) if turn else None
        moved = autoangel.edit_buildings(
            world, shared, [autoangel.MoveBuilding(export_id, bmd, new_pos, orientation)]
        )
        moved_record, moved_blocks = check_others(moved, before, export_id)
        check(moved_blocks, "moved building is in no block")
        check(len(moved.bmds) == 1, "move did not make one .bmd")
        [model] = moved.bmds
        check(model.export_id == export_id, "moved .bmd has another ID")
        # A model used by several buildings is copied, otherwise it is replaced.
        check(model.is_new == model_is_shared, f"is_new is {model.is_new}")
        check(not model.is_new or normalize(prefix + model.path) not in files, "new path is taken")
        if model.is_new:
            check(normalize(record_path(moved_record)) == normalize(model.path), "record path")
        else:
            check(moved_record[40:] == record[40:], "record path changed")
        expected = (new_dir, new_up, new_pos) if turn else (old_dir, old_up, new_pos)
        model_transform = bmd_transform(model.data)
        for at, value in zip((12, 24, 36), expected, strict=True):
            check(close(vec(model.data, model_transform + at), value), "transform of the .bmd")
        check(close(vec(moved_record, 0), new_pos), "position in the record")
        if turn:
            check(close(vec(moved_record, 12) + vec(moved_record, 24), new_dir + new_up), "orientation")
        else:
            check(moved_record[12:40] == record[12:40], "move changed orientation or flags")

    for scale in 0.5, 1.5:
        scaled = autoangel.edit_buildings(
            world, shared, [autoangel.MoveBuilding(export_id, bmd, new_pos, scale=scale)]
        )
        check(check_others(scaled, before, export_id)[1], "scaled building is in no block")
        [model] = scaled.bmds
        sizes = vec(bmd, transform), vec(model.data, bmd_transform(model.data))
        check(close([size * scale for size in sizes[0]], sizes[1]), "scale of the .bmd")
        old_hulls, new_hulls = autoangel.read_bmd_hulls(bmd), autoangel.read_bmd_hulls(model.data)
        wrong = 0
        for old, new in zip(old_hulls, new_hulls, strict=True):
            is_scaled = True
            for pick in min, max:
                old_corner, new_corner = ([pick(axis) for axis in zip(*sum(h.faces, []))] for h in (old, new))
                expected = [p + (x - o) * scale for x, o, p in zip(old_corner, old_pos, new_pos)]
                # As far as the library lets hulls stick out of their bevels.
                is_scaled &= all(abs(a - b) < 0.1 for a, b in zip(expected, new_corner))
            wrong += not is_scaled
        # Corners where planes meet at small angles are found imprecisely.
        check(wrong <= len(old_hulls) / 100, f"{wrong} of {len(old_hulls)} scaled hulls")

    deleted = autoangel.edit_buildings(world, shared, [autoangel.DeleteBuilding(export_id)])
    check(check_others(deleted, before, export_id) == (None, None), "deleted building is still there")

    added = autoangel.edit_buildings(
        world, shared, [autoangel.AddBuilding(ADDED_PATH, bmd, new_pos, reflect=True, refract=False)]
    )
    check(len(added.bmds) == 1, "add did not make one .bmd")
    [created] = added.bmds
    check(created.is_new and created.path == ADDED_PATH, "added .bmd")
    check(all(i != created.export_id for _, i in before[2]), "added ID is already used")
    added_record, added_blocks = check_others(added, before, created.export_id)
    check(added_blocks, "added building is in no block")
    check(close(vec(added_record, 0), new_pos), "position of the added building")
    check(added_record[36:38] == b"\x01\x00", "flags of the added building")
    check(record_path(added_record) == ADDED_PATH, "path of the added building")
    undone = autoangel.edit_buildings(added.ecwld, added.ecbsd, [autoangel.DeleteBuilding(created.export_id)])
    check((undone.ecwld, undone.ecbsd) == (world, shared), "add and delete did not restore the map")


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("element", type=Path, help="client's element directory")
    parser.add_argument("maps", nargs="*", metavar="map", help="map names, all by default")
    args = parser.parse_args()

    paths = {p.stem: p for p in sorted(args.element.glob("maps/*/*.ecwld"))}
    if not paths:
        parser.error(f"no maps in {args.element / 'maps'}")
    if unknown := [name for name in args.maps if name not in paths]:
        parser.error(f"no such maps: {', '.join(unknown)}")
    pkx = args.element / "litmodels.pkx"
    pack = autoangel.read_pck(str(args.element / "litmodels.pck"), str(pkx) if pkx.exists() else None)
    files = {normalize(name): name for name in pack.file_list()}

    names = args.maps or list(paths)
    failures = []
    for name in names:
        try:
            audit(paths[name], pack, files)
        except KeyboardInterrupt:
            raise
        except BaseException as error:  # A panic in the library is not an `Exception`.
            failures.append(name)
            print(f"{name}: {type(error).__name__}: " + " ".join(str(error).split("\n")[:4]), flush=True)
    print(f"{len(names) - len(failures)}/{len(names)} maps passed")
    if failures:
        print("failed:", ", ".join(failures))
        sys.exit(1)


if __name__ == "__main__":
    main()
