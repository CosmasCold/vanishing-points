"""
UE 5.8 HEADLESS EXPORT — clothing meshes + their textures, and a probe of the
MetaHuman Character's internal appearance collection (skin/eye/brow textures).

Read-only: nothing in the Unreal project is modified or re-saved.

Run:
  UnrealEditor-Cmd.exe InvOne.uproject -run=pythonscript ^
      -script="...\\blender\\invone\\ue_export.py" -unattended -nosplash -nullrhi ^
      -stdout -FullStdOutLogOutput
"""

import json
import os

import unreal

PROJECT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
OUT_ROOT = os.path.join(PROJECT, "raw_assets", "invone", "ue")
MESH_DIR = os.path.join(OUT_ROOT, "meshes")
TEX_DIR = os.path.join(OUT_ROOT, "textures")
REPORT_DIR = os.path.join(PROJECT, "blender", "invone", "ue_report")
for d in (MESH_DIR, TEX_DIR, REPORT_DIR):
    os.makedirs(d, exist_ok=True)

MESHES = [
    "/Game/Fab/MetaHuman/Jeans/meshes/m_med_nrw_CombinedSkelMesh",
    "/Game/Fab/MetaHuman/Jeans/meshes/m_med_ovw_CombinedSkelMesh",
    "/Game/Fab/MetaHuman/Chelseaboots/meshes/m_med_nrw_CombinedSkelMesh",
    "/Game/Fab/MetaHuman/Chelseaboots/meshes/m_med_ovw_CombinedSkelMesh",
    "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Mesh/MH_SKM_Crew_Neck_T-Shirt",
    "/Game/Shirts_pack/Meshes/Shirt_04/SK_Shirt_04_MH_m_tal_nrw",
    "/Game/Shirts_pack/Meshes/Shirt_02/SK_Shirt_02_MH_m_tal_nrw",
    "/Game/Fab/Worker_Jacket/worker_jacket/SkeletalMeshes/worker_jacket",
    "/Game/Fab/MetaHuman/Custom_Gloves/Bodies/SK_Custom_Gloves_Body_CombinedSkelMesh",
]

TEXTURES = [
    "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_D",
    "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_N",
    "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_AO",
    "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_roughness_mask",
    "/Game/Fab/MetaHuman/Jeans/Materials/Textures/m_bodymask_btm_jeans",
    "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_AO",
    "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_customstitches",
    "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_Mask",
    "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_N",
    "/Game/Fab/MetaHuman/Chelseaboots/Materials/Textures/m_bodymask_shs_chelseaboots",
    "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_basecolor",
    "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_normal",
    "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_roughness",
    "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_ambientocclusion",
    "/Game/Shirts_pack/Textures/Shirt_04/Main/T_Shirt_04_BaseColor_var1",
    "/Game/Shirts_pack/Textures/Shirt_04/Main/T_Shirt_04_Normal",
    "/Game/Shirts_pack/Textures/Shirt_04/Main/T_Shirt_04_OcclusionRoughnessMetallic",
    "/Game/Shirts_pack/Textures/Shirt_02/Main/T_Shirt_02_BaseColor_var1",
    "/Game/Shirts_pack/Textures/Shirt_02/Main/T_Shirt_02_Normal",
    "/Game/Shirts_pack/Textures/Shirt_02/Main/T_Shirt_02_OcclusionRoughnessMetallic",
    "/Game/Fab/Worker_Jacket/worker_jacket/Textures/worker_jacket_diffuse_222-worker_jacket_opacity_1002_png",
    "/Game/Fab/Worker_Jacket/worker_jacket/Textures/worker_jacket_normal_1002_png",
    "/Game/Fab/MetaHuman/Custom_Gloves/Textures/T_Custom_Gloves_BaseColor",
    "/Game/Fab/MetaHuman/Custom_Gloves/Textures/T_Custom_Gloves_Normal",
    "/Game/Fab/MetaHuman/Custom_Gloves/Textures/T_Custom_Gloves_ORM",
]

task = unreal.AssetExportTask()
task.set_editor_property("automated", True)
task.set_editor_property("replace_identical", True)
task.set_editor_property("prompt", False)

report = {"meshes": [], "textures": [], "errors": []}

# ------------------------------------------------------------------ meshes
unreal.log("INVONE_EXPORT meshes -> %s" % MESH_DIR)
for path in MESHES:
    asset = unreal.EditorAssetLibrary.load_asset(path)
    if not asset:
        report["errors"].append("missing mesh " + path)
        continue
    task.set_editor_property("object", asset)
    task.set_editor_property("filename", os.path.join(MESH_DIR, path.rsplit("/", 1)[-1] + ".fbx"))
    task.set_editor_property("exporter", unreal.SkeletalMeshExporterFBX())
    ok = unreal.Exporter.run_asset_export_task(task)
    report["meshes"].append({"path": path, "ok": bool(ok)})
    unreal.log("  %s -> %s" % (path, ok))

# ------------------------------------------------------------------ textures
unreal.log("INVONE_EXPORT textures -> %s" % TEX_DIR)
for path in TEXTURES:
    asset = unreal.EditorAssetLibrary.load_asset(path)
    if not asset:
        report["errors"].append("missing texture " + path)
        continue
    name = path.rsplit("/", 1)[-1]
    task.set_editor_property("object", asset)
    task.set_editor_property("filename", os.path.join(TEX_DIR, name + ".png"))
    task.set_editor_property("exporter", unreal.TextureExporterPNG())
    ok = unreal.Exporter.run_asset_export_task(task)
    report["textures"].append({"path": path, "ok": bool(ok)})
    unreal.log("  %s -> %s" % (path, ok))

# ------------------------------------------------------------------ probe
probe = {}
char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
if char:
    probe["class"] = char.get_class().get_name()
    probe["dir"] = [n for n in dir(char) if not n.startswith("__")]
    coll = None
    for attr in ("internal_collection", "get_internal_collection"):
        try:
            value = getattr(char, attr)
            coll = value() if callable(value) else value
            probe["collection_via"] = attr
            break
        except Exception as exc:  # noqa: BLE001
            probe.setdefault("collection_errors", []).append("%s: %s" % (attr, exc))
    if coll:
        probe["collection_path"] = coll.get_path_name() if hasattr(coll, "get_path_name") else str(coll)
        try:
            probe["collection_dir"] = [n for n in dir(coll) if not n.startswith("__")]
        except Exception as exc:  # noqa: BLE001
            probe["collection_errors"] = probe.get("collection_errors", []) + [str(exc)]
    try:
        subsystem_cls = getattr(unreal, "MetaHumanCharacterEditorSubsystem")
        probe["subsystem"] = [n for n in dir(subsystem_cls) if not n.startswith("__")]
        sub = unreal.get_editor_subsystem(subsystem_cls)
        if sub:
            probe["subsystem_instance"] = [n for n in dir(sub) if not n.startswith("__")]
    except Exception as exc:  # noqa: BLE001
        probe["subsystem_error"] = str(exc)
    try:
        probe["metahuman_character_dir"] = [n for n in dir(unreal.MetaHumanCharacter) if not n.startswith("__")]
    except Exception as exc:  # noqa: BLE001
        probe["metahuman_character_error"] = str(exc)

with open(os.path.join(REPORT_DIR, "ue_export_report.json"), "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2, default=str)
with open(os.path.join(REPORT_DIR, "ue_metahuman_probe.json"), "w", encoding="utf-8") as fh:
    json.dump(probe, fh, indent=2, default=str)

unreal.log("INVONE_EXPORT_DONE meshes=%d textures=%d errors=%d"
           % (len(report["meshes"]), len(report["textures"]), len(report["errors"])))
for n in probe.get("dir", []):
    unreal.log("  CHAR_MEMBER %s" % n)
for n in probe.get("collection_dir", []):
    unreal.log("  COLL_MEMBER %s" % n)
for n in probe.get("subsystem_instance", []) or probe.get("subsystem", []):
    unreal.log("  SUBSYS_MEMBER %s" % n)
unreal.log("PROBE %s" % json.dumps({k: v for k, v in probe.items() if not k.endswith("_dir") and k not in ("dir",)})[:2000])
