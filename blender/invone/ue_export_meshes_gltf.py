"""Export the MetaHuman-compatible clothing meshes as GLB (geometry + PBR
materials + textures) through UE's glTF exporter, which works headless where
the FBX skeletal exporter crashes."""

import json
import os

import unreal

PROJECT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
MESH_DIR = os.path.join(PROJECT, "raw_assets", "invone", "ue", "mesh_glb")
REPORT_DIR = os.path.join(PROJECT, "blender", "invone", "ue_report")
os.makedirs(MESH_DIR, exist_ok=True)
os.makedirs(REPORT_DIR, exist_ok=True)

MESHES = [
    ("shirt_mh", "/Game/Shirts_pack/Meshes/Shirt_04/SK_Shirt_04_MH_m_tal_nrw"),
    ("shirt_mh_open", "/Game/Shirts_pack/Meshes/Shirt_03/SK_Shirt_03_MH_m_tal_nrw"),
    ("tee_mh", "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Mesh/MH_SKM_Crew_Neck_T-Shirt"),
    ("jeans_mh", "/Game/Fab/MetaHuman/Jeans/meshes/m_med_nrw_CombinedSkelMesh"),
    ("boots_mh", "/Game/Fab/MetaHuman/Chelseaboots/meshes/m_med_nrw_CombinedSkelMesh"),
    ("gloves_mh", "/Game/Fab/MetaHuman/Custom_Gloves/Bodies/SK_Custom_Gloves_Body_CombinedSkelMesh"),
    ("worker_jacket", "/Game/Fab/Worker_Jacket/worker_jacket/SkeletalMeshes/worker_jacket"),
]

options = unreal.GLTFExportOptions()
for prop, value in (("export_morph_targets", True),
                    ("export_animations", False),
                    ("export_unused_images", False),
                    ("use_mesh_quantization", False),
                    ("export_vertex_color", "NONE"),
                    ("bake_material_inputs", "NONE"),
                    ("export_materials", True),
                    ("export_textures", True),
                    ("texture_image_format", unreal.GLTFTextureImageFormat.PNG)):
    try:
        options.set_editor_property(prop, value)
    except Exception:  # noqa: BLE001
        pass

report = {"exported": [], "failed": []}
for tag, path in MESHES:
    asset = unreal.EditorAssetLibrary.load_asset(path)
    if not asset:
        report["failed"].append({"tag": tag, "why": "missing", "path": path})
        unreal.log("MESH %s MISSING" % tag)
        continue
    dst = os.path.join(MESH_DIR, tag + ".glb")
    task = unreal.AssetExportTask()
    task.set_editor_property("automated", True)
    task.set_editor_property("replace_identical", True)
    task.set_editor_property("prompt", False)
    task.set_editor_property("object", asset)
    task.set_editor_property("filename", dst)
    task.set_editor_property("exporter", unreal.GLTFSkeletalMeshExporter())
    try:
        task.set_editor_property("options", options)
    except Exception:  # noqa: BLE001
        pass
    try:
        ok = bool(unreal.Exporter.run_asset_export_task(task))
    except Exception as exc:  # noqa: BLE001
        ok = False
        report["failed"].append({"tag": tag, "why": str(exc), "path": path})
    if ok:
        report["exported"].append({"tag": tag, "path": path, "file": dst,
                                   "bytes": os.path.getsize(dst) if os.path.exists(dst) else 0})
    elif not any(f["tag"] == tag for f in report["failed"]):
        report["failed"].append({"tag": tag, "why": "exporter returned False", "path": path})
    unreal.log("MESH %s %s" % (tag, ok))

with open(os.path.join(REPORT_DIR, "ue_mesh_export.json"), "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2, default=str)
unreal.log("MESH_EXPORT ok=%d failed=%d" % (len(report["exported"]), len(report["failed"])))
