"""
Verifies the two distribution archives as a buyer receives them.

    py -3 tools/verify_package.py [--godot PATH/TO/godot]

For each archive it:
  * checks the file list for development-only content (vendored ffmpeg, frame
    sequences, editor caches, Blender backups, seller-side scripts, marketplace
    copy) and for content that belongs only to the other edition;
  * checks that every required document, model, texture and (for the Godot
    edition) scene and script is present;
  * extracts it to a fresh directory under build/verify/ and re-imports the
    project there (Godot edition) or re-reads the exports (model edition).

Prints ZIP_VERIFY PASS / FAIL and exits non-zero on failure.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.path.join(ROOT, "dist")
VERIFY = os.path.join(ROOT, "build", "verify")
VERSION = "1.0.0"

ARCHIVES = {
    "model": f"FIELD-01-Rugged-Field-Tablet-Model-{VERSION}.zip",
    "godot": f"FIELD-01-Rugged-Field-Tablet-Godot-{VERSION}.zip",
}

# Nothing shipped may still carry a release placeholder, and nothing shipped may
# carry content from the unrelated game the device's design language came from.
PLACEHOLDER_TOKENS = (
    "[LEGAL ENTITY NAME]", "[SUPPORT EMAIL]", "[PUBLISHER NAME]",
    "[COUNTRY / STATE]", "[YOUR COMPANY", "[COMPANY NAME]", "TODO:", "TBD",
)
BRAND_TOKENS = ("VANISHING POINT", "CARREL", "FSI_", "VP_", "ARCHIVE_TERMINAL")
# Documentation only: the exporter source legitimately names the strings it bans.
TEXT_EXT = (".md", ".txt", ".godot", ".cfg")

DEFAULT_GODOT = os.environ.get("GODOT", "")
DEFAULT_BLENDER = os.environ.get("BLENDER", "")

FORBIDDEN_PARTS = (
    "/_vendor/", "/_frames/", "/_preview/", "/_source/", "/.godot/", "/__pycache__/",
    "/store/", "/packaging/", "/dist/", "/build/",
)
FORBIDDEN_NAMES = (
    "ffmpeg.exe", "ffmpeg", "debug_import.py", "verify_package.py",
    "make_store_images.py", "rugged_field_tablet.blend1", "_window.png",
)
FORBIDDEN_EXT = (".pyc", ".exe", ".dll", ".dylib", ".so", ".pdb")

REQUIRED_COMMON = [
    "README.md", "LICENSE.md", "THIRD_PARTY.md", "RELEASE_NOTES.md",
    "LICENSES/CC0-1.0.txt",
    "docs/TECHNICAL_SPECIFICATION.md", "docs/INSTALLATION.md",
    "docs/EDITIONS.md", "docs/AI_DISCLOSURE.md",
    "assets/models/rugged_field_tablet_lod0.glb",
    "assets/models/rugged_field_tablet_lod1.glb",
    "assets/models/rugged_field_tablet_lod2.glb",
    "assets/models/source/rugged_field_tablet_lod0.fbx",
    "assets/textures/polymer/T_Housing_BaseColor_Graphite.png",
    "assets/textures/polymer/T_Housing_BaseColor_Olive.png",
    "assets/textures/polymer/T_Housing_BaseColor_DesertTan.png",
    "assets/textures/polymer/T_Housing_BaseColor_IndustrialOrange.png",
    "assets/textures/polymer/T_Housing_Normal.png",
    "assets/textures/polymer/T_Housing_ORM.png",
    "assets/textures/polymer/T_Rubber_Normal.png",
    "blender/rugged_field_tablet.blend",
    "renders/rugged_field_tablet_demo.mp4",
    "renders/product_hero.png",
    "tools/build_tablet.py",
]

REQUIRED_GODOT = [
    "project.godot",
    "addons/rugged_tablet/src/tablet_device.gd",
    "addons/rugged_tablet/src/tablet_display.gd",
    "addons/rugged_tablet/src/tablet_presenter.gd",
    "addons/rugged_tablet/src/tablet_branding.gd",
    "addons/rugged_tablet/src/tablet_world_touch.gd",
    "addons/rugged_tablet/scene/tablet_presenter.tscn",
    "addons/rugged_tablet/scene/rugged_field_tablet.tscn",
    "addons/rugged_tablet/demo_apps/demo_shell.tscn",
    "demo/main.tscn",
    "godot_tools/verify.tscn",
    "godot_tools/verify_lifecycle.tscn",
    "docs/INTEGRATION.md", "docs/CUSTOMIZATION.md", "docs/PERFORMANCE.md",
]

# The model edition must not contain engine code or engine metadata.
MODEL_FORBIDDEN_EXT = (".gd", ".tscn", ".uid", ".import", ".godot")

failures: list[str] = []


def check(ok: bool, label: str, detail: str = "") -> None:
    print(f"  {'PASS' if ok else 'FAIL'}  {label}{('  (' + detail + ')') if detail else ''}")
    if not ok:
        failures.append(label)


# THIRD_PARTY.md is the licence audit and must name the strings it rules out.
AUDIT_DOCS = ("THIRD_PARTY.md", "LICENSE.md")


def scan_text(zf: zipfile.ZipFile, names: list[str]) -> None:
    """Read every shipped text file and fail on placeholders or foreign branding."""
    found: list[str] = []
    for n in names:
        if not n.lower().endswith(TEXT_EXT):
            continue
        try:
            text = zf.read(n).decode("utf-8", errors="replace")
        except Exception:                                    # noqa: BLE001
            continue
        tokens = PLACEHOLDER_TOKENS
        if os.path.basename(n) not in AUDIT_DOCS:
            tokens = PLACEHOLDER_TOKENS + BRAND_TOKENS
        for token in tokens:
            if token in text:
                found.append(f"{os.path.basename(n)}: {token}")
                break
    check(not found, "no release placeholders or foreign branding",
          ", ".join(found[:6]) or "clean")


def inspect(name: str, names: list[str], zf: zipfile.ZipFile) -> None:
    edition = name
    print(f"\n=== {name} ===")
    print(f"  ·      {len(names)} entries")

    bad = [n for n in names
           if any(part in "/" + n for part in FORBIDDEN_PARTS)
           or os.path.basename(n) in FORBIDDEN_NAMES
           or n.lower().endswith(FORBIDDEN_EXT)]
    check(not bad, "no development-only content", ", ".join(bad[:6]) or "clean")

    missing = [r for r in REQUIRED_COMMON if not any(n.endswith("/" + r) for n in names)]
    check(not missing, "required files present", ", ".join(missing[:6]) or "all present")

    if edition == "godot":
        missing = [r for r in REQUIRED_GODOT if not any(n.endswith("/" + r) for n in names)]
        check(not missing, "Godot edition content present", ", ".join(missing[:6]) or "all present")
    else:
        leaked = [n for n in names if n.lower().endswith(MODEL_FORBIDDEN_EXT)]
        check(not leaked, "model edition holds no engine code",
              ", ".join(leaked[:4]) or "none")

    roots = {n.split("/")[1] for n in names if n.count("/") >= 1}
    print("  ·      top level:", ", ".join(sorted(roots)))
    scan_text(zf, names)


def extract(name: str) -> str:
    target = os.path.join(VERIFY, name)
    if os.path.isdir(target):
        shutil.rmtree(target)
    os.makedirs(target, exist_ok=True)
    with zipfile.ZipFile(os.path.join(DIST, ARCHIVES[name])) as zf:
        zf.extractall(target)
    entries = [e for e in os.listdir(target) if os.path.isdir(os.path.join(target, e))]
    if len(entries) != 1:
        raise SystemExit(f"archive should hold one top-level folder, found {entries}")
    return os.path.join(target, entries[0])


def run(cmd: list[str], cwd: str, label: str, marker: str | None = None,
        forbid: tuple[str, ...] = ()) -> str:
    """Run a check and decide pass/fail from its own success token.

    Each tool prints a different final marker (`EXPORT_VERIFY PASS`,
    `VERIFY_RESULT PASS`, `LIFECYCLE_RESULT PASS`, or just a clean import), so the
    expected marker is passed in rather than guessed.
    """
    print(f"  ·      {label}")
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True,
                            encoding="utf-8", errors="replace")
    output = (result.stdout or "") + (result.stderr or "")
    ok = result.returncode == 0
    if marker:
        ok = ok and marker in output
    hits = [token for token in forbid if token in output]
    ok = ok and not hits
    check(ok, label, "" if ok else f"exit {result.returncode}" + (f", found {hits}" if hits else ""))
    if not ok:
        print("\n".join(output.splitlines()[-25:]))
    return output


def verify_godot(path: str, godot: str) -> None:
    print("\n=== Godot edition: fresh import and checks ===")
    if not godot:
        print("  SKIP  no Godot binary given (set GODOT or pass --godot)")
        return
    run([godot, "--headless", "--import", "--path", "."], path,
        "import from clean extraction", forbid=("ERROR:",))
    run([godot, "--headless", "--path", ".", "res://godot_tools/verify.tscn"], path,
        "asset verification", marker="VERIFY_RESULT PASS", forbid=("leaked",))
    run([godot, "--headless", "--path", ".", "res://godot_tools/verify_world_touch.tscn"], path,
        "world touch verification", marker="WORLD_TOUCH_RESULT PASS")
    run([godot, "--headless", "--path", ".", "res://godot_tools/verify_lifecycle.tscn"], path,
        "lifecycle verification", marker="LIFECYCLE_RESULT PASS", forbid=("leaked",))


def verify_model(path: str, blender: str) -> None:
    print("\n=== Model edition: export re-verification ===")
    blender = blender or shutil.which("blender")
    if not blender:
        print("  SKIP  no Blender given (set BLENDER or pass --blender)")
        return
    run([blender, "--background", "--factory-startup", "--python",
         os.path.join("tools", "verify_exports.py")], path, "GLB/FBX round-trip",
        marker="EXPORT_VERIFY PASS", forbid=("  FAIL  ",))


def main() -> int:
    godot = DEFAULT_GODOT
    blender = DEFAULT_BLENDER
    args = sys.argv[1:]
    if "--godot" in args:
        godot = args[args.index("--godot") + 1]
    if "--blender" in args:
        blender = args[args.index("--blender") + 1]

    print(f"Verifying FIELD / 01 — Rugged Field Tablet {VERSION} packages")
    for name in ("model", "godot"):
        archive = os.path.join(DIST, ARCHIVES[name])
        if not os.path.exists(archive):
            raise SystemExit(f"missing {archive}; run tools/package.py")
        with zipfile.ZipFile(archive) as zf:
            names = zf.namelist()
            inspect(name, names, zf)
        path = extract(name)
        if name == "godot":
            verify_godot(path, godot)
        else:
            verify_model(path, blender)

    print("\n=== SUMMARY ===")
    print(f"  {len(failures)} checks failed")
    for f in failures:
        print("    -", f)
    print("ZIP_VERIFY", "PASS" if not failures else "FAIL")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
