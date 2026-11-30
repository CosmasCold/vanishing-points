import json, os, unreal
# Quick test whether full UnrealEditor.exe executes ExecutePythonScript and initializes TextureGraph
char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
subsys = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
dcc_dir = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\exported\dcc_gui"
os.makedirs(dcc_dir, exist_ok=True)
ok_edit = subsys.try_add_object_to_edit(char)
try:
    dcc_params = unreal.MetaHumanDCCExportParams()
    dcc_params.external_path = dcc_dir
    dcc_params.bake_make_up = False
    dcc_params.compress_in_zip_file = False
    unreal.MetaHumanCharacterExportBlueprintLibrary.export_dcc(char, dcc_params)
finally:
    if ok_edit and subsys.is_object_added_for_editing(char):
        subsys.remove_object_to_edit(char)

files = []
for r, _, fs in os.walk(dcc_dir):
    for fn in fs:
        files.append(os.path.relpath(os.path.join(r, fn), dcc_dir))
with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\gui_editor_test.json", "w") as f:
    json.dump({"ok_edit": ok_edit, "file_count": len(files), "files": files}, f, indent=2)
unreal.SystemLibrary.quit_editor()
