"""
Assemble the captured PNG sequence into an H.264 MP4.

Godot cannot encode video. Blender on the build machine was compiled without
FFmpeg, so this looks for a static ffmpeg binary instead, in this order:

  1. the FFMPEG environment variable
  2. ffmpeg on PATH
  3. tools/_vendor/imageio_ffmpeg (installed with:
     py -3 -m pip install --target tools/_vendor imageio-ffmpeg)

Run: py -3 tools/encode_video.py [frames_dir] [out.mp4] [fps]
"""

from __future__ import annotations

import glob
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

ARGS = sys.argv[1:]
FRAMES_DIR = os.path.abspath(ARGS[0]) if ARGS else os.path.join(ROOT, "renders", "_frames")
OUT = os.path.abspath(ARGS[1]) if len(ARGS) > 1 else os.path.join(
    ROOT, "renders", "rugged_field_tablet_demo.mp4")
FPS = ARGS[2] if len(ARGS) > 2 else "60"


def find_ffmpeg() -> str | None:
    if os.environ.get("FFMPEG"):
        return os.environ["FFMPEG"]
    if shutil.which("ffmpeg"):
        return shutil.which("ffmpeg")
    vendored = sorted(glob.glob(os.path.join(HERE, "_vendor", "imageio_ffmpeg",
                                             "binaries", "ffmpeg*")))
    return vendored[0] if vendored else None


def main() -> int:
    frames = sorted(f for f in os.listdir(FRAMES_DIR) if f.endswith(".png"))
    if not frames:
        print(f"no frames in {FRAMES_DIR}")
        return 1

    exe = find_ffmpeg()
    if not exe:
        print("no ffmpeg found; set FFMPEG=/path/to/ffmpeg")
        return 1

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    print(f"encoding {len(frames)} frames at {FPS} fps -> {OUT}")
    print(f"encoder: {exe}")

    command = [
        exe, "-y",
        "-framerate", FPS,
        "-i", os.path.join(FRAMES_DIR, "frame_%04d.png"),
        "-c:v", "libx264",
        "-preset", "slow",
        "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        OUT,
    ]
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr[-2500:])
        return result.returncode

    size = os.path.getsize(OUT)
    print(f"VIDEO_WRITTEN {OUT} {size/1e6:.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
