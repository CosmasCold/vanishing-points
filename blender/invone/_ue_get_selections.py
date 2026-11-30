import json
import unreal

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
col = char.get_editor_property("internal_collection")
inst = col.get_editor_property("default_instance")
sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)

sel = inst.get_slot_selection_data()
sel_list = []
for item in sel:
    d = {"raw": str(item)}
    for prop in dir(item):
        if prop.startswith("_"):
            continue
        try:
            v = item.get_editor_property(prop)
            d[prop] = str(v)
        except Exception:
            pass
    # Also try matching display name if selection has item_key
    try:
        s = item.get_editor_property("selection")
        if hasattr(s, "item_key"):
            k = s.item_key
            d["slot"] = str(col.get_item_slot_name(k))
            d["display_name"] = str(col.get_item_display_name(k))
    except Exception:
        pass
    sel_list.append(d)

out = {
    "selections": sel_list,
    "can_build_doc": sub.can_build_meta_human.__doc__ if sub else None,
    "build_doc": sub.build_meta_human.__doc__ if sub else None,
    "assemble_doc": inst.assemble.__doc__,
}

out_path = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\_ue_selections_out.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2)
print("UE_SELECTIONS_OK")
