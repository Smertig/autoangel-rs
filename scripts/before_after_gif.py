# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow"]
# ///
"""Record before/after GIFs of models or effects in the PCK demo.

Opens every model in two versions of demos/ with the same camera and playback
speed, and writes <out>/<model>.gif with both side by side.

Usage:
    uv run scripts/before_after_gif.py --pck models.pck --pck gfx.pck sword.ecm
    uv run scripts/before_after_gif.py --pck a.pck --before v1 --after v2 a.ecm b.gfx

--before defaults to the merge base with origin/master, --after to the working
tree. Needs demos/node_modules (used for both versions), network access to
cdn.jsdelivr.net and a Playwright Chromium, or any Chromium given by --browser.
"""

import argparse
import io
import pathlib
import subprocess
import tarfile
import tempfile

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEMOS = ROOT / "demos"
STEP_MS = 70  # GIF delays are multiples of 10 ms
GITHUB_LIMIT = 10 * 1024 * 1024


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=ROOT, check=True, stdout=subprocess.PIPE).stdout


def snapshot(ref: str, target: pathlib.Path) -> pathlib.Path:
    """Unpack demos/ of a git revision, sharing the installed node_modules."""
    with tarfile.open(fileobj=io.BytesIO(git("archive", ref, "demos"))) as tar:
        tar.extractall(target, filter="data")
    demos = target / "demos"
    (demos / "node_modules").symlink_to(DEMOS / "node_modules", target_is_directory=True)
    return demos


def join(before: pathlib.Path, after: pathlib.Path, crop: tuple[int, ...] | None) -> Image.Image:
    sides = [Image.open(path).convert("RGB") for path in (before, after)]
    if crop:
        sides = [side.crop(crop) for side in sides]
    width, height = sides[0].size
    frame = Image.new("RGB", (2 * width + 4, height), (90, 90, 90))
    draw = ImageDraw.Draw(frame)
    for x, side, label in zip((0, width + 4), sides, ("before", "after")):
        frame.paste(side, (x, 0))
        draw.text((x + 8, 6), label, fill=(255, 220, 90), font_size=18)
    return frame


def save_gif(frames: list[Image.Image], out: pathlib.Path) -> None:
    # One palette for all frames keeps the colors from flickering.
    sample = frames[:: max(1, len(frames) // 10)]
    width, height = frames[0].size
    sheet = Image.new("RGB", (width, height * len(sample)))
    for i, frame in enumerate(sample):
        sheet.paste(frame, (0, i * height))
    palette = sheet.quantize(255)
    first, *rest = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
    first.save(out, save_all=True, append_images=rest, duration=STEP_MS, loop=0)
    size = out.stat().st_size
    note = "  over GitHub's 10 MB limit, use --crop or fewer --frames" if size > GITHUB_LIMIT else ""
    print(f"{out}  {size / 1024 / 1024:.1f} MB{note}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("models", nargs="+", help="file names to open, e.g. sword.ecm")
    parser.add_argument("--pck", action="append", required=True, type=pathlib.Path, help="package to load (and its .pkx, if any); repeatable")
    parser.add_argument("--before", help="git revision")
    parser.add_argument("--after", help="git revision")
    parser.add_argument("--out", type=pathlib.Path, default=ROOT / ".temp" / "before-after")
    parser.add_argument("--frames", type=int, default=60)
    parser.add_argument("--wait", type=float, default=8, help="seconds for a model to load its effects")
    parser.add_argument("--rotate", default="0,0", help="turn the camera by yaw,pitch degrees")
    parser.add_argument("--crop", help="left,top,right,bottom of each side in pixels")
    parser.add_argument("--browser", default="", help="Chromium executable")
    args = parser.parse_args()
    crop = tuple(map(int, args.crop.split(","))) if args.crop else None
    before = args.before or git("merge-base", "HEAD", "origin/master").decode().strip()
    args.out.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp_name:
        tmp = pathlib.Path(tmp_name)
        versions = {
            "before": snapshot(before, tmp / "src-before"),
            "after": snapshot(args.after, tmp / "src-after") if args.after else DEMOS,
        }
        captures = [
            subprocess.Popen(
                [
                    "node", str(ROOT / "scripts" / "capture_frames.mjs"),
                    str(demos), str(tmp / name), str(args.frames), str(STEP_MS), str(args.wait), args.rotate, args.browser,
                    ",".join(str(p.resolve()) for p in args.pck), *args.models,
                ],
                cwd=DEMOS,
            )
            for name, demos in versions.items()
        ]
        if any([capture.wait() for capture in captures]):
            raise SystemExit("capture failed")
        for i, model in enumerate(args.models):
            pairs = zip(*(sorted((tmp / name / str(i)).glob("*.png")) for name in versions))
            save_gif([join(b, a, crop) for b, a in pairs], args.out / f"{pathlib.Path(model).stem}.gif")


if __name__ == "__main__":
    main()
