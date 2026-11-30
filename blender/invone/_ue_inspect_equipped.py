import json
import unreal

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
col = char.get_editor_property("internal_collection")
inst = col.get_editor_property("default_instance")

out = {
    "slots": [str(s) for s in col.get_slot_names()],
    "all_items": [],
    "instance_props": {},
    "instance_methods": [m for m in dir(inst) if not m.startswith("_")],
}

for key in col.get_all_item_keys():
    slot = col.get_item_slot_name(key)
    disp = col.get_item_display_name(key)
    out["all_items"].append({
        "slot": str(slot),
        "display_name": str(disp),
        "key": str(key),
    })

for prop in dir(inst):
    if prop.startswith("_"):
        continue
    try:
        val = inst.get_editor_property(prop)
        out["instance_props"][prop] = str(val)
    except Exception:
        pass

for fn in ("get_wardrobe_item", "get_selected_items", "get_current_slot_items", "to_pinned_slot_selections", "get_slot_selection"):
    if hasattr(inst, fn):
        try:
            out["instance_props"]["fn_" + fn] = str(getattr(inst, fn)())
        except Exception as e:
            out["instance_props"]["fn_" + fn + "_err"] = str(e)

# Also check each slot on inst if get_slot_selection or get_item_key_for_slot exists
for s in col.get_slot_names():
    for fn in ("get_item_key_for_slot", "get_selected_item_for_slot", "get_slot_item"):
        if hasattr(inst, fn):
            try:
                out.setdefault("selected_by_slot", {})[str(s)] = str(getattr(inst, fn)(s))
            except Exception as e:
                out.setdefault("selected_by_slot", {})[str(s) + "_err"] = str(e)

out_path = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\_ue_equipped_out.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2)
print("UE_EQUIPPED_OK")
