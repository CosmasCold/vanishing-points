"""
Builds both distribution packages from clean staging directories.

    dist/FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip
    dist/FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip

Each package is assembled in build/staging/<edition> from an explicit file list,
gets its own edition README at the root, and is zipped from that directory — so the
archive can only contain what was staged, never whatever happened to be lying
around the project.

Development-only content is excluded by name and by extension: the vendored ffmpeg
binary, the original 2K CC0 scans, captured frame sequences, editor caches, the
marketplace copy in store/ and the seller-side scripts.

Run:  py -3 tools/package.py
"""

from __future__ import annotations

import os
import shutil
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.path.join(ROOT, "dist")
STAGE_ROOT = os.path.join(ROOT, "build", "staging")
VERSION = "1.0.0"

# Never shipped, wherever they appear.
EXCLUDE_DIRS = {
    ".godot", ".git", ".idea", ".vscode", "dist", "build", "_source", "_frames",
    "_preview", "__pycache__", "_vendor", "store", "packaging",
}
EXCLUDE_FILES = {
    # A window screenshot used for layout checks; not a product render.
    "_window.png",
    # Blender's rolling backup and one-off import debugging scripts.
    "rugged_field_tablet.blend1",
    "debug_import.py",
    # Seller-side scripts: packaging, archive verification, marketplace images,
    # the publication kit builder and one-off inspection helpers.
    "verify_package.py",
    "make_store_images.py",
    "package.py",
    "publish_kit.py",
    "inspect_glb.py",
    "make_screen_demo.py",
}
EXCLUDE_EXT = (".pyc",)

ASSET_DIRS = [
    "assets/models",
    "assets/models/source",
    "assets/textures/polymer",
    "blender",
    "renders",
    "tools",
]

GODOT_DIRS = [
    "addons/rugged_tablet/src",
    "addons/rugged_tablet/scene",
    "addons/rugged_tablet/demo_apps",
    "demo",
    "godot_tools",
]

LEGAL_FILES = ["LICENSE.md", "THIRD_PARTY.md", "LICENSES/CC0-1.0.txt", "RELEASE_NOTES.md"]

DOCS_MODEL = [
    "docs/TECHNICAL_SPECIFICATION.md",
    "docs/INSTALLATION.md",
    "docs/EDITIONS.md",
    "docs/AI_DISCLOSURE.md",
]

DOCS_GODOT = DOCS_MODEL[:2] + [
    "docs/INTEGRATION.md",
    "docs/CUSTOMIZATION.md",
    "docs/PERFORMANCE.md",
    "docs/EDITIONS.md",
    "docs/AI_DISCLOSURE.md",
]

EDITIONS = {
    "model": {
        "archive": "FIELD-01-Rugged-Field-Tablet-Model-1.0.0",
        "readme": "packaging/README-model-only.md",
        "dirs": ASSET_DIRS,
        "files": LEGAL_FILES + DOCS_MODEL,
        "strip_godot_meta": True,
    },
    "godot": {
        "archive": "FIELD-01-Rugged-Field-Tablet-Godot-1.0.0",
        "readme": "packaging/README-godot.md",
        "dirs": ASSET_DIRS + GODOT_DIRS,
        "files": LEGAL_FILES + DOCS_GODOT + ["project.godot"],
        "strip_godot_meta": False,
    },
}


def walk(rel_paths: list[str], strip_godot_meta: bool) -> list[str]:
    found: list[str] = []
    for rel in rel_paths:
        full = os.path.join(ROOT, rel)
        if os.path.isfile(full):
            found.append(rel)
            continue
        if not os.path.isdir(full):
            raise SystemExit(f"missing required path: {rel}")
        for base, dirs, files in os.walk(full):
            dirs[:] = sorted(d for d in dirs if d not in EXCLUDE_DIRS)
            for name in sorted(files):
                if name in EXCLUDE_FILES or name.endswith(EXCLUDE_EXT):
                    continue
                # Godot import metadata and script UIDs belong to the Godot
                # edition; the model edition ships clean source assets.
                if strip_godot_meta and name.endswith((".import", ".uid", ".gdignore")):
                    continue
                found.append(os.path.relpath(os.path.join(base, name), ROOT).replace("\\", "/"))
    return sorted(set(found))


def stage(name: str) -> tuple[str, list[str]]:
    spec = EDITIONS[name]
    stage_dir = os.path.join(STAGE_ROOT, name)
    if os.path.isdir(stage_dir):
        shutil.rmtree(stage_dir)
    os.makedirs(stage_dir, exist_ok=True)

    files = walk(spec["dirs"] + spec["files"], spec["strip_godot_meta"])
    for rel in files:
        src = os.path.join(ROOT, rel)
        dst = os.path.join(stage_dir, rel.replace("/", os.sep))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)

    # The edition README goes in as README.md so the first thing a buyer opens
    # describes the package they actually received.
    shutil.copy2(os.path.join(ROOT, spec["readme"]), os.path.join(stage_dir, "README.md"))
    files.append("README.md")
    return stage_dir, sorted(set(files))


def archive(name: str, stage_dir: str) -> str:
    prefix = EDITIONS[name]["archive"]
    target = os.path.join(DIST, f"{prefix}.zip")
    os.makedirs(DIST, exist_ok=True)
    count = 0
    raw = 0
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for base, dirs, files in os.walk(stage_dir):
            dirs.sort()
            for fname in sorted(files):
                full = os.path.join(base, fname)
                rel = os.path.relpath(full, stage_dir).replace("\\", "/")
                zf.write(full, arcname=f"{prefix}/{rel}")
                count += 1
                raw += os.path.getsize(full)
    size = os.path.getsize(target)
    print(f"\n  {os.path.basename(target)}")
    print(f"    {count} files, {raw / 1e6:.1f} MB uncompressed -> {size / 1e6:.1f} MB")
    return target


def preflight() -> None:
    video = os.path.join(ROOT, "renders", "rugged_field_tablet_demo.mp4")
    if not os.path.exists(video):
        raise SystemExit("demo video missing: run the recorder and tools/encode_video.py")
    fbx_dir = os.path.join(ROOT, "assets", "models", "source")
    if not any(f.endswith(".fbx") for f in os.listdir(fbx_dir)):
        raise SystemExit("FBX missing: run tools/build_tablet.py")
    for glb in ("lod0", "lod1", "lod2"):
        path = os.path.join(ROOT, "assets", "models", f"rugged_field_tablet_{glb}.glb")
        if not os.path.exists(path):
            raise SystemExit(f"missing {path}")
    for rel in LEGAL_FILES + DOCS_GODOT + DOCS_MODEL:
        if not os.path.exists(os.path.join(ROOT, rel)):
            raise SystemExit(f"missing required document: {rel}")


def main() -> int:
    print(f"Packaging FIELD / 01 — Rugged Field Tablet {VERSION}")
    preflight()
    for name in ("model", "godot"):
        stage_dir, files = stage(name)
        print(f"\n{name}: staged {len(files)} files in {os.path.relpath(stage_dir, ROOT)}")
        archive(name, stage_dir)
    print("\nPACKAGE_DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
