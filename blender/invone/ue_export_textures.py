"""Export the clothing PBR texture set from the InvOne project to PNG (read-only
on the Unreal side) and report the MetaHuman build-parameter API surface."""

import json
import os

import unreal

PROJECT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
TEX_DIR = os.path.join(PROJECT, "raw_assets", "invone", "ue", "textures")
REPORT_DIR = os.path.join(PROJECT, "blender", "invone", "ue_report")
os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(REPORT_DIR, exist_ok=True)

TEXTURES = [
    ("jeans_albedo", "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_D"),
    ("jeans_normal", "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_N"),
    ("jeans_ao", "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_AO"),
    ("jeans_rough", "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/btm_jeans_nrm_roughness_mask"),
    ("jeans_bodymask", "/Game/Fab/MetaHuman/Jeans/Materials/Textures/m_bodymask_btm_jeans"),
    ("boots_ao", "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_AO"),
    ("boots_color", "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_customstitches"),
    ("boots_mask", "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_Mask"),
    ("boots_normal", "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/m_med_nrw_shs_chelseaboots_N"),
    ("boots_bodymask", "/Game/Fab/MetaHuman/Chelseaboots/Materials/Textures/m_bodymask_shs_chelseaboots"),
    ("tee_albedo", "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_basecolor"),
    ("tee_normal", "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_normal"),
    ("tee_rough", "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_roughness"),
    ("tee_ao", "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Texture/Fabric_valvet_01_ambientocclusion"),
    ("shirt4_albedo", "/Game/Shirts_pack/Textures/Shirt_04/Main/T_Shirt_04_BaseColor_var1"),
    ("shirt4_normal", "/Game/Shirts_pack/Textures/Shirt_04/Main/T_Shirt_04_Normal"),
    ("shirt4_orm", "/Game/Shirts_pack/Textures/Shirt_04/Main/T_Shirt_04_OcclusionRoughnessMetallic"),
    ("shirt2_albedo", "/Game/Shirts_pack/Textures/Shirt_02/Main/T_Shirt_02_BaseColor_var1"),
    ("shirt2_normal", "/Game/Shirts_pack/Textures/Shirt_02/Main/T_Shirt_02_Normal"),
    ("shirt2_orm", "/Game/Shirts_pack/Textures/Shirt_02/Main/T_Shirt_02_OcclusionRoughnessMetallic"),
    ("jacket_albedo", "/Game/Fab/Worker_Jacket/worker_jacket/Textures/worker_jacket_diffuse_222-worker_jacket_opacity_1002_png"),
    ("jacket_normal", "/Game/Fab/Worker_Jacket/worker_jacket/Textures/worker_jacket_normal_1002_png"),
    ("gloves_albedo", "/Game/Fab/MetaHuman/Custom_Gloves/Textures/T_Custom_Gloves_BaseColor"),
    ("gloves_normal", "/Game/Fab/MetaHuman/Custom_Gloves/Textures/T_Custom_Gloves_Normal"),
    ("gloves_orm", "/Game/Fab/MetaHuman/Custom_Gloves/Textures/T_Custom_Gloves_ORM"),
]

report = {"exported": [], "failed": []}

for tag, path in TEXTURES:
    asset = unreal.EditorAssetLibrary.load_asset(path)
    if not asset:
        report["failed"].append({"tag": tag, "path": path, "why": "missing"})
        continue
    task = unreal.AssetExportTask()
    task.set_editor_property("automated", True)
    task.set_editor_property("replace_identical", True)
    task.set_editor_property("prompt", False)
    task.set_editor_property("object", asset)
    task.set_editor_property("filename", os.path.join(TEX_DIR, tag + ".png"))
    task.set_editor_property("exporter", unreal.TextureExporterPNG())
    try:
        ok = bool(unreal.Exporter.run_asset_export_task(task))
    except Exception as exc:  # noqa: BLE001
        ok = False
        report["failed"].append({"tag": tag, "path": path, "why": str(exc)})
    else:
        (report["exported"] if ok else report["failed"]).append({"tag": tag, "path": path})
    unreal.log("TEX %s %s" % (tag, ok))

# API surface needed to assemble the character's generated appearance
params = getattr(unreal, "MetaHumanCharacterEditorBuildParameters", None)
report["build_params_members"] = [n for n in dir(params) if not n.startswith("_")] if params else None
try:
    inst = params()
    props = {}
    for n in dir(inst):
        if n.startswith("_") or n in ("cast", "static_class"):
            continue
        try:
            v = inst.get_editor_property(n)
        except Exception:  # noqa: BLE001
            continue
        props[n] = str(v)[:120]
    report["build_params_defaults"] = props
except Exception as exc:  # noqa: BLE001
    report["build_params_error"] = str(exc)

for cls in ("MetaHumanCharacterTextureRequestParams", "MetaHumanPipelineSpecification"):
    c = getattr(unreal, cls, None)
    report[cls] = [n for n in dir(c) if not n.startswith("_")] if c else None

with open(os.path.join(REPORT_DIR, "ue_texture_export.json"), "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2, default=str)

unreal.log("TEX_EXPORT ok=%d failed=%d" % (len(report["exported"]), len(report["failed"])))
unreal.log("BUILD_PARAMS %s" % json.dumps(report.get("build_params_defaults", {}))[:2000])
unreal.log("BUILD_PARAMS_MEMBERS %s" % report.get("build_params_members"))
unreal.log("TEXPARAMS %s" % report.get("MetaHumanCharacterTextureRequestParams"))
