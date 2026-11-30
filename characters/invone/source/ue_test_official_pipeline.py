"""Test UE 5.8 MetaHumanCharacter official export & assembly pipeline on /Game/InvOne."""
import json
import os
import traceback
import unreal

OUT_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\exported"
DCC_DIR = os.path.join(OUT_DIR, "dcc")
DNA_DIR = os.path.join(OUT_DIR, "dna")
os.makedirs(DCC_DIR, exist_ok=True)
os.makedirs(DNA_DIR, exist_ok=True)

report = {"steps": {}}
char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
subsys = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)

report["char_loaded"] = bool(char)
report["has_high_res_textures"] = bool(char.get_editor_property("has_high_resolution_textures")) if char else False

added = False
try:
    added = subsys.try_add_object_to_edit(character=char)
    report["try_add_object_to_edit"] = bool(added)
    report["can_build_meta_human"] = bool(subsys.can_build_meta_human(character=char))

    # 1. Try export_dna
    try:
        dna_params = unreal.MetaHumanDNAExportParams()
        dna_params.external_path = DNA_DIR
        dna_params.dna_head = True
        dna_params.dna_body = True
        unreal.MetaHumanCharacterExportBlueprintLibrary.export_dna(char, dna_params)
        report["steps"]["export_dna"] = {"ok": True, "files": os.listdir(DNA_DIR)}
    except Exception as e:
        report["steps"]["export_dna"] = {"ok": False, "err": str(e), "tb": traceback.format_exc()}

    # 2. Try export_dcc
    try:
        dcc_params = unreal.MetaHumanDCCExportParams()
        dcc_params.external_path = DCC_DIR
        dcc_params.bake_make_up = False
        dcc_params.compress_in_zip_file = False
        unreal.MetaHumanCharacterExportBlueprintLibrary.export_dcc(char, dcc_params)
        dcc_files = []
        for r, _, fs in os.walk(DCC_DIR):
            for fn in fs:
                dcc_files.append(os.path.relpath(os.path.join(r, fn), DCC_DIR))
        report["steps"]["export_dcc"] = {"ok": True, "file_count": len(dcc_files), "files": dcc_files[:100]}
    except Exception as e:
        report["steps"]["export_dcc"] = {"ok": False, "err": str(e), "tb": traceback.format_exc()}

    # 3. Try export_materials
    try:
        mat_params = unreal.MetaHumanMaterialsExportParams()
        mat_params.project_path = "/Game/_CleanInvOneAudit/Materials"
        mat_params.apply_as_overrides = False
        unreal.MetaHumanCharacterExportBlueprintLibrary.export_materials(char, mat_params)
        assets = unreal.EditorAssetLibrary.list_assets("/Game/_CleanInvOneAudit/Materials", recursive=True)
        report["steps"]["export_materials"] = {"ok": True, "count": len(assets), "assets": [str(a) for a in assets[:60]]}
    except Exception as e:
        report["steps"]["export_materials"] = {"ok": False, "err": str(e), "tb": traceback.format_exc()}

    # 4. Try build_meta_human into /Game/_CleanInvOneAudit/Assembled
    try:
        build_params = unreal.MetaHumanCharacterEditorBuildParameters()
        build_params.pipeline_type = unreal.MetaHumanDefaultPipelineType.OPTIMIZED
        build_params.pipeline_quality = unreal.MetaHumanQualityLevel.HIGH
        build_params.absolute_build_path = "/Game/_CleanInvOneAudit/Assembled"
        build_params.common_folder_path = "/Game/_CleanInvOneAudit/Assembled/Common"
        build_params.enable_wardrobe_item_validation = False
        subsys.build_meta_human(character=char, params=build_params)
        built = unreal.EditorAssetLibrary.list_assets("/Game/_CleanInvOneAudit/Assembled", recursive=True)
        report["steps"]["build_meta_human"] = {"ok": True, "count": len(built), "assets": [str(a) for a in built[:120]]}
    except Exception as e:
        report["steps"]["build_meta_human"] = {"ok": False, "err": str(e), "tb": traceback.format_exc()}

finally:
    if added and subsys.is_object_added_for_editing(character=char):
        subsys.remove_object_to_edit(character=char)

with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\official_pipeline_report.json", "w", encoding="utf-8") as f:
    json.dump(report, f, indent=2)
print("OFFICIAL_PIPELINE_TEST_DONE")
