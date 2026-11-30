import json
import unreal

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
col = char.get_editor_property("internal_collection")
inst = col.get_editor_property("default_instance")

# 1. Exact equipped item names
equipped = []
for item in inst.get_slot_selection_data():
    s = item.get_editor_property("selection")
    k = s.get_editor_property("selected_item")
    slot = str(s.get_editor_property("slot_name"))
    disp = str(col.get_item_display_name(k))
    equipped.append({"slot": slot, "display_name": disp})

# 2. Check MetaHumanCharacterEditorBuildParameters properties
params = unreal.MetaHumanCharacterEditorBuildParameters()
param_props = {}
for p in dir(params):
    if p.startswith("_"):
        continue
    try:
        param_props[p] = str(params.get_editor_property(p))
    except Exception:
        pass

# 3. Duplicate /Game/InvOne to /Game/InvOne_Temp so /Game/InvOne is untouched, then assemble
temp_path = "/Game/InvOne_Temp"
if unreal.EditorAssetLibrary.does_asset_exist(temp_path):
    unreal.EditorAssetLibrary.delete_asset(temp_path)
dup = unreal.EditorAssetLibrary.duplicate_asset("/Game/InvOne", temp_path)

sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
added = sub.try_add_object_to_edit(dup)
can_build = sub.can_build_meta_human(dup, log_error=True)

build_err = None
if can_build:
    try:
        params.set_editor_property("pipeline_type", unreal.MetaHumanDefaultPipelineType.OPTIMIZED)
    except Exception as e:
        pass
    try:
        params.set_editor_property("absolute_build_path", "")
    except Exception:
        pass
    try:
        params.set_editor_property("name_override", "InvOne_Assembled")
    except Exception:
        pass
    try:
        sub.build_meta_human(dup, params)
    except Exception as e:
        build_err = str(e)

# Check what was generated
assembled_assets = []
for folder in ["/Game/MetaHumans/InvOne_Assembled", "/Game/MetaHumans/InvOne_Temp", "/Game/InvOne_Assembled", "/Game/Unpacked/InvOne_Assembled"]:
    if unreal.EditorAssetLibrary.does_directory_exist(folder):
        assembled_assets.extend(list(unreal.EditorAssetLibrary.list_assets(folder, recursive=True)))

# Clean up temp duplicate
if added:
    sub.remove_object_to_edit(dup)
if unreal.EditorAssetLibrary.does_asset_exist(temp_path):
    unreal.EditorAssetLibrary.delete_asset(temp_path)

out = {
    "equipped": equipped,
    "param_props": param_props,
    "added": added,
    "can_build": can_build,
    "build_err": build_err,
    "assembled_assets": [str(a) for a in assembled_assets],
}
with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\_ue_assemble_out.json", "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2)
print("UE_ASSEMBLE_DONE")
