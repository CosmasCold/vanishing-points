"""Scan /MetaHumanCharacter, inspect animation skeletons, export MetaHuman locomotion/facial anims to FBX & glTF, and export Groom textures."""
import json
import os
import unreal

ar = unreal.AssetRegistryHelpers.get_asset_registry()
ar.scan_paths_synchronous(["/MetaHumanCharacter", "/Game"], True)

OUT_JSON = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\anim_export_test.json"
ANIM_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\exported\anims"
GROOM_TEX_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\textures\grooms"
os.makedirs(ANIM_DIR, exist_ok=True)
os.makedirs(GROOM_TEX_DIR, exist_ok=True)

body_skm = unreal.EditorAssetLibrary.load_asset("/Game/_CleanInvOneAudit/Cinematic/InvOne/Body/SKM_InvOne_BodyMesh")
face_skm = unreal.EditorAssetLibrary.load_asset("/Game/_CleanInvOneAudit/Cinematic/InvOne/Face/SKM_InvOne_FaceMesh")

anims_to_check = [
    ("InvOne_Idle", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Stand_Idle_Loop"),
    ("InvOne_Walk_Fwd", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Walk_Loop_F"),
    ("InvOne_Walk_Bwd", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Walk_Loop_B"),
    ("InvOne_Walk_Left", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Walk_Loop_LR"),
    ("InvOne_Run_Fwd", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Run_Loop_F"),
    ("InvOne_Run_Bwd", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Run_Loop_B"),
    ("InvOne_Walk_Start", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Walk_Start_F_Rfoot"),
    ("InvOne_Walk_Stop", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Walk_Stop_F_Lfoot"),
    ("InvOne_MH_Idle", "/MetaHumanCharacter/Optional/Animation/TemplateAnimations/Technical_Loops/Idle/mhc_mh001_fmn_f_idle"),
    ("InvOne_ARKit_Mapping", "/Game/_CleanInvOneAudit/Cinematic/Common/Face/ARKit/AS_MetaHuman_ARKit_Mapping"),
    ("InvOne_Face_ROM", "/MetaHumanCharacter/Optional/Animation/TemplateAnimations/Technical_Loops/FaceROM/mhc_mh001_fmn_rom_face"),
    ("Manny_Idle", "/Game/Characters/Mannequins/Anims/Unarmed/MM_Idle"),
    ("Manny_Walk_Fwd", "/Game/Characters/Mannequins/Anims/Unarmed/Walk/MF_Unarmed_Walk_Fwd"),
    ("Manny_Run_Fwd", "/Game/Characters/Mannequins/Anims/Unarmed/Jog/MF_Unarmed_Jog_Fwd"),
    ("Manny_Flashlight_Idle", "/Game/Characters/Mannequins/Anims/Pistol/MF_Pistol_Idle_ADS"),
]

res = {
    "body_skel": body_skm.skeleton.get_path_name() if body_skm else None,
    "face_skel": face_skm.skeleton.get_path_name() if face_skm else None,
    "anims": {},
    "groom_textures": {},
}

for clip_name, apath in anims_to_check:
    a = unreal.EditorAssetLibrary.load_asset(apath)
    if not a:
        res["anims"][clip_name] = {"loaded": False, "path": apath}
        continue
    skel = a.get_skeleton() if hasattr(a, "get_skeleton") else None
    num_frames = a.get_number_of_sampled_keys() if hasattr(a, "get_number_of_sampled_keys") else None
    play_len = a.get_play_length() if hasattr(a, "get_play_length") else None
    # Check curves (blendshapes) on animation
    curves = []
    try:
        for cn in unreal.AnimationLibrary.get_animation_curve_names(a, unreal.RawCurveTrackTypes.RCT_FLOAT):
            curves.append(str(cn))
    except Exception:
        pass

    # Export AnimSequence as FBX using preview_skeletal_mesh set temporarily in memory (never saved)
    fbx_path = os.path.join(ANIM_DIR, clip_name + ".fbx")
    task = unreal.AssetExportTask()
    task.object = a
    task.filename = fbx_path
    task.automated = True
    task.prompt = False
    task.replace_identical = True
    fopts = unreal.FbxExportOption()
    fopts.ascii = False
    fopts.fbx_export_compatibility = unreal.FbxExportCompatibility.FBX_2020
    task.options = fopts
    ok_fbx = unreal.Exporter.run_asset_export_task(task)
    res["anims"][clip_name] = {
        "loaded": True,
        "path": apath,
        "skeleton": skel.get_path_name() if skel else None,
        "num_frames": num_frames,
        "length_sec": float(play_len) if play_len is not None else None,
        "curve_count": len(curves),
        "sample_curves": curves[:12],
        "fbx_ok": bool(ok_fbx),
        "fbx_size": os.path.getsize(fbx_path) if os.path.exists(fbx_path) else 0,
    }

# Export Groom CardAtlas & Eyelashes textures
tex_map = {
    "hair_attr.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Hair/Hair_S_Messy/Hair_S_Messy_CardsAtlas_Attribute",
    "hair_color_id.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Hair/Hair_S_Messy/Hair_S_Messy_ColorXYDepthGroupID",
    "hair_root_uv.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Hair/Hair_S_Messy/Hair_S_Messy_RootUVSeedCoverage",
    "eyebrows_attr.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Eyebrows/Eyebrows_M_Dense/Eyebrows_M_Dense_CardsAtlas_Attribute",
    "beard_attr.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Beards/Beard_S_Curly/Beard_S_Curly_CardsAtlas_Attribute",
    "beard_color_id.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Beards/Beard_S_Curly/Beard_S_Curly_ColorXYDepthGroupID",
    "mustache_attr.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Mustaches/Mustache_S_Horseshoe/Mustache_S_Horseshoe_CardsAtlas_Attribute",
    "mustache_color_id.png": "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Mustaches/Mustache_S_Horseshoe/Mustache_S_Horseshoe_ColorXYDepthGroupID",
    "eyelashes_cov.png": "/Game/_CleanInvOneAudit/Cinematic/Common/Textures/Eyelashes/T_Eyelashes_S_Fine_Coverage",
}
for fname, apath in tex_map.items():
    t = unreal.EditorAssetLibrary.load_asset(apath)
    if t:
        out_p = os.path.join(GROOM_TEX_DIR, fname)
        tk = unreal.AssetExportTask()
        tk.object = t
        tk.filename = out_p
        tk.automated = True
        tk.prompt = False
        tk.replace_identical = True
        ok = unreal.Exporter.run_asset_export_task(tk)
        res["groom_textures"][fname] = {"ok": bool(ok), "size": os.path.getsize(out_p) if os.path.exists(out_p) else 0}

with open(OUT_JSON, "w") as f:
    json.dump(res, f, indent=2)
print("ANIM_TEST_DONE")
