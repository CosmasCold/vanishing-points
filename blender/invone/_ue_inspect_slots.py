import json
import unreal

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
col = char.get_editor_property("internal_collection")
inst = col.get_editor_property("default_instance")

res = {
    "is_assembled": inst.is_assembled(),
    "existing_assembly": str(inst.get_existing_assembly_output()),
    "slot_selections": {},
    "instance_param_paths": [str(p) for p in inst.get_instance_parameter_item_paths()],
}

for slot in col.get_slot_names():
    try:
        sel = inst.get_slot_selection_data(slot)
        res["slot_selections"][str(slot)] = [str(x) for x in sel] if isinstance(sel, (list, tuple)) else str(sel)
    except Exception as e:
        res["slot_selections"][str(slot) + "_err"] = str(e)

out_path = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\_ue_slots_out.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(res, f, indent=2)
print("UE_SLOTS_OK")
