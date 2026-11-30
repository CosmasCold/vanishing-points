"""Test exporting a MetaHuman AnimSequence directly via GLTFExporter using SKM_InvOne_BodyMesh."""
import json
import os
import unreal

ar = unreal.AssetRegistryHelpers.get_asset_registry()
ar.scan_paths_synchronous(["/MetaHumanCharacter", "/Game"], True)

body_skm = unreal.EditorAssetLibrary.load_asset("/Game/_CleanInvOneAudit/Cinematic/InvOne/Body/SKM_InvOne_BodyMesh")
face_skm = unreal.EditorAssetLibrary.load_asset("/Game/_CleanInvOneAudit/Cinematic/InvOne/Face/SKM_InvOne_FaceMesh")
out_dir = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\exported\anims"
os.makedirs(out_dir, exist_ok=True)

res = {}
# Duplicate AS_MH_Neutral_Stand_Idle_Loop into transient/audit folder? Or check GLTFExporter methods on AnimSequence!
opts = unreal.GLTFExportOptions()
for name, apath, skm in [
    ("InvOne_Idle", "/MetaHumanCharacter/Optional/Animation/UEFNAnimPreset/Locomotion/AS_MH_Neutral_Stand_Idle_Loop", body_skm),
    ("InvOne_Face_Idle", "/MetaHumanCharacter/Optional/Animation/TemplateAnimations/Technical_Loops/Idle/mhc_mh001_fmn_f_idle", face_skm),
]:
    anim = unreal.EditorAssetLibrary.load_asset(apath)
    # Check GLTFExporter methods and AnimSequence preview_pose_asset / set_preview_skeletal_mesh
    anim_methods = [x for x in dir(anim) if "preview" in x.lower() or "mesh" in x.lower() or "skel" in x.lower()]
    dup_path = f"/Game/_CleanInvOneAudit/Anims/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(dup_path):
        unreal.EditorAssetLibrary.delete_asset(dup_path)
    dup = unreal.EditorAssetLibrary.duplicate_asset(apath, dup_path)
    if dup and skm:
        try:
            dup.set_editor_property("preview_skeletal_mesh", skm)
        except Exception as e:
            res[name + "_set_skm_err"] = str(e)
    out_glb = os.path.join(out_dir, name + ".glb")
    ok = unreal.GLTFExporter.export_to_gltf(dup if dup else anim, out_glb, opts, set())
    res[name] = {
        "ok": bool(ok),
        "size": os.path.getsize(out_glb) if os.path.exists(out_glb) else 0,
        "anim_methods": anim_methods[:20],
    }

# Check SkeletalMesh FBX export option on SKM_InvOne_BodyMesh? No, test IKRetargetBatchOperation on Manny -> Body_SKM
rtg = unreal.EditorAssetLibrary.load_asset("/MetaHumanCharacter/Animation/Retargeting/RTG_MH_IKRig")
res["rtg_loaded"] = bool(rtg)
if rtg:
    res["rtg_methods"] = [x for x in dir(rtg) if not x.startswith("_")]

with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\gltf_anim_test.json", "w") as f:
    json.dump(res, f, indent=2)
print("GLTF_ANIM_TEST_DONE")
