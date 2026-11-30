"""Export MetaHuman eye textures shipped with the engine plugin, and list any
eye / hair mesh assets that could be exported as geometry."""

import json
import os

import unreal

PROJECT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
TEX_DIR = os.path.join(PROJECT, "raw_assets", "invone", "ue", "textures")
REPORT_DIR = os.path.join(PROJECT, "blender", "invone", "ue_report")
os.makedirs(TEX_DIR, exist_ok=True)

EYE_TEX = [
    ("eye_sclera_d", "/MetaHumanCharacter/Lookdev_UHM/Eye/Textures/T_EyeSclera_D"),
    ("eye_sclera_n", "/MetaHumanCharacter/Lookdev_UHM/Eye/Textures/T_EyeSclera_N"),
    ("eye_detail_n", "/MetaHumanCharacter/Lookdev_UHM/Eye/Textures/T_Eye_N"),
    ("eye_ao", "/MetaHumanCharacter/Lookdev_UHM/Eye/Textures/T_Shared_Eye_AO"),
    ("eye_edge_masks", "/MetaHumanCharacter/Lookdev_UHM/Eye/Textures/T_EyeEdge_Masks"),
]

out = {"textures": [], "meshes": []}
for tag, path in EYE_TEX:
    asset = unreal.EditorAssetLibrary.load_asset(path)
    if not asset:
        out["textures"].append({"tag": tag, "path": path, "ok": "missing"})
        unreal.log("EYETEX %s missing" % tag)
        continue
    dst = os.path.join(TEX_DIR, tag + ".png")
    task = unreal.AssetExportTask()
    task.set_editor_property("automated", True)
    task.set_editor_property("replace_identical", True)
    task.set_editor_property("prompt", False)
    task.set_editor_property("object", asset)
    task.set_editor_property("filename", dst)
    task.set_editor_property("exporter", unreal.TextureExporterPNG())
    try:
        ok = bool(unreal.Exporter.run_asset_export_task(task))
    except Exception as exc:  # noqa: BLE001
        ok = "ERR " + str(exc)
    out["textures"].append({"tag": tag, "path": path, "ok": ok})
    unreal.log("EYETEX %s %s" % (tag, ok))

# any mesh assets shipped with the eye / face lookdev?
reg = unreal.AssetRegistryHelpers.get_asset_registry()
for root in ("/MetaHumanCharacter/Face", "/MetaHumanCharacter/Lookdev_UHM/Eye",
             "/MetaHumanCharacter/Lookdev_UHM/Hair", "/MetaHumanCharacter/Optional"):
    try:
        for a in reg.get_assets_by_path(root, recursive=True):
            cls = str(a.asset_class_path.asset_name)
            if cls in ("SkeletalMesh", "StaticMesh", "GroomAsset", "Groom"):
                out["meshes"].append({"path": str(a.package_name) + "." + str(a.asset_name), "class": cls})
    except Exception as exc:  # noqa: BLE001
        out["meshes"].append({"root": root, "error": str(exc)})

with open(os.path.join(REPORT_DIR, "ue_eye_export.json"), "w", encoding="utf-8") as fh:
    json.dump(out, fh, indent=2, default=str)
unreal.log("EYE_MESHES %s" % json.dumps(out["meshes"])[:3000])
