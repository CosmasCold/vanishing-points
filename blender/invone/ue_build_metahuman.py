"""Assemble the InvOne MetaHuman Character so its generated appearance assets
(skin/eye/makeup textures, rigged meshes, groom) exist on disk, then list them.

The master asset /Game/InvOne is never re-saved; the pipeline writes derived
assets into a fresh /Game/InvOneBuild folder.
"""

import json
import os

import unreal

PROJECT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
REPORT_DIR = os.path.join(PROJECT, "blender", "invone", "ue_report")
CONTENT = r"C:\Users\gfrei\OneDrive\Documents\Unreal Projects\InvOne\Content"
BUILD_FOLDER = "InvOneBuild"
BUILD_PATH = os.path.join(CONTENT, BUILD_FOLDER)
os.makedirs(REPORT_DIR, exist_ok=True)

out = {}
sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
out["char"] = char.get_path_name() if char else None

try:
    out["added_for_edit"] = bool(sub.try_add_object_to_edit(char))
except Exception as exc:  # noqa: BLE001
    out["added_for_edit"] = "ERR " + str(exc)

try:
    out["can_build"] = bool(sub.can_build_meta_human(char, True))
except Exception as exc:  # noqa: BLE001
    out["can_build"] = "ERR " + str(exc)

try:
    sub.assemble_for_preview(char)
    out["assembled_preview"] = True
except Exception as exc:  # noqa: BLE001
    out["assembled_preview"] = "ERR " + str(exc)

try:
    sub.request_texture_sources(char)
    out["textures_requested"] = True
except Exception as exc:  # noqa: BLE001
    out["textures_requested"] = "ERR " + str(exc)

params = unreal.MetaHumanCharacterEditorBuildParameters()
params.set_editor_property("absolute_build_path", BUILD_PATH)
params.set_editor_property("common_folder_path", BUILD_FOLDER)
params.set_editor_property("name_override", "InvOne")
params.set_editor_property("pipeline_quality", unreal.MetaHumanQualityLevel.CINEMATIC)
params.set_editor_property("enable_wardrobe_item_validation", False)

try:
    sub.build_meta_human(char, params)
    out["built"] = True
except Exception as exc:  # noqa: BLE001
    out["built"] = "ERR " + str(exc)

# what landed on disk?
assets = []
try:
    reg = unreal.AssetRegistryHelpers.get_asset_registry()
    reg.scan_paths_synchronous(["/Game/" + BUILD_FOLDER], True, True)
    for a in reg.get_assets_by_path("/Game/" + BUILD_FOLDER, recursive=True):
        assets.append({
            "path": str(a.package_name) + "." + str(a.asset_name),
            "class": str(a.asset_class_path.asset_name),
        })
except Exception as exc:  # noqa: BLE001
    out["scan_error"] = str(exc)

out["assets"] = assets
out["asset_count"] = len(assets)
by_class = {}
for a in assets:
    by_class[a["class"]] = by_class.get(a["class"], 0) + 1
out["by_class"] = by_class

with open(os.path.join(REPORT_DIR, "ue_build.json"), "w", encoding="utf-8") as fh:
    json.dump(out, fh, indent=2, default=str)

unreal.log("BUILD_SUMMARY %s" % json.dumps({k: v for k, v in out.items() if k != "assets"})[:2000])
unreal.log("BUILD_CLASSES %s" % json.dumps(by_class))
for a in assets[:80]:
    unreal.log("BUILD_ASSET %s %s" % (a["class"], a["path"]))
