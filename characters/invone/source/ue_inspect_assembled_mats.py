"""Inspect assembled groom materials, outfit material instances, eyelash geometry/textures, and export any missing textures."""
import json
import os
import unreal

OUT_JSON = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\assembled_materials_audit.json"
TEX_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\textures"
os.makedirs(TEX_DIR, exist_ok=True)

data = {"materials": {}, "groom_binding_props": {}, "eyelashes_mesh": None, "saved_textures": {}}

mat_paths = [
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Clothing/MI_WI_Custom_Gloves_Custom_Gloves",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Clothing/MI_WI_OA_Chelseaboots_M_shs_chelseaboots",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Clothing/MI_WI_OA_Jeans_M_btm_jeans_nrm",
    "/Game/Fab/MetaHuman/Crew_Neck_T-Shirt/Material/MI_Fabric_valvet_01",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Hair_S_Messy_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Hair_S_Messy_Hair_Cards",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Hair_S_Messy_Hair_Helmet",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Eyebrows_M_Dense_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Eyebrows_M_Dense_Facial_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Beard_S_Curly_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Beard_S_Curly_Hair_Cards",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Beard_S_Curly_Hair_Helmet",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Mustache_S_Horseshoe_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Mustache_S_Horseshoe_Facial_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/MI_WI_Eyelashes_S_Fine_Hair",
]

for mp in mat_paths:
    m = unreal.EditorAssetLibrary.load_asset(mp)
    if not m or not isinstance(m, unreal.MaterialInstance):
        data["materials"][mp] = None
        continue
    info = {"parent": m.parent.get_path_name() if m.parent else None, "scalars": {}, "vectors": {}, "textures": {}}
    for p in m.scalar_parameter_values:
        info["scalars"][str(p.parameter_info.name)] = float(p.parameter_value)
    for p in m.vector_parameter_values:
        v = p.parameter_value
        info["vectors"][str(p.parameter_info.name)] = [float(v.r), float(v.g), float(v.b), float(v.a)]
    for p in m.texture_parameter_values:
        info["textures"][str(p.parameter_info.name)] = p.parameter_value.get_path_name() if p.parameter_value else None
    data["materials"][mp] = info

# Also export Helmet meshes for Hair/Beard/Mustache & Eyelashes texture if useful
opts = unreal.GLTFExportOptions()
asm_dir = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\exported\assembled"
for hname, hpath in [
    ("Groom_Hair_HelmetLOD5.glb", "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/Hair_S_Messy_HelmetLOD5"),
    ("Groom_Beard_HelmetLOD5.glb", "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/Beard_S_Curly_Helmet_LOD5"),
    ("Groom_Mustache_HelmetLOD5.glb", "/Game/_CleanInvOneAudit/Cinematic/InvOne/Grooms/Mustache_S_Horseshoe_Helmet_LOD5"),
]:
    a = unreal.EditorAssetLibrary.load_asset(hpath)
    if a:
        out_p = os.path.join(asm_dir, hname)
        ok = unreal.GLTFExporter.export_to_gltf(a, out_p, opts, set())
        data[hname] = {"ok": bool(ok), "size": os.path.getsize(out_p) if os.path.exists(out_p) else 0}

with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
print("ASSEMBLED_MATS_DONE")
