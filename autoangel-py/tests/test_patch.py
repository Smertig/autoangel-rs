import pytest

import autoangel


def test_build_apply_revert():
    files = [
        ("gfx\\a.gfx", b"1\n2\n", b"1\n3\n"),
        ("models\\a.ski", bytes(100), bytes(200)),
        ("models\\new.ski", None, bytes(10)),
        ("models\\old.ski", bytes(10), None),
    ]
    builder = autoangel.PatchBuilder()
    parts = [builder.add_file(*file) for file in files]
    patch = autoangel.read_patch_bytes(builder.header("New sword").encode() + b"".join(parts))

    assert patch.version == "1.0"
    assert patch.description.startswith("New sword\n")
    assert [f.path for f in patch.files] == ["gfx/a.gfx", "models/a.ski", "models/new.ski", "models/old.ski"]
    assert [f.binary for f in patch.files] == [False, True, True, True]
    assert patch.files[2].old_hash is None
    assert patch.files[3].new_hash is None

    for file, (_, old, new) in zip(patch.files, files):
        assert patch.state(file.path, old) == "old"
        assert patch.state(file.path, new) == "new"
        assert patch.apply(file.path, old) == new
        assert patch.revert(file.path, new) == old

    assert patch.state("gfx/a.gfx", b"4") == "other"
    with pytest.raises(Exception, match="different in the file"):
        patch.apply("gfx/a.gfx", b"4")
