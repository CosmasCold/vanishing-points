"""Inspect exact Groom color/melanin/salt-and-pepper overrides, MI_Hair defaults, and GroomComponent LOD methods."""
import json
import unreal

out = {"groom_comp_methods": [], "parent_mats": {}, "instance_overrides": {}, "char_overrides": {}}

for x in dir(unreal.GroomComponent):
    if any(k in x.lower() for k in ["lod", "card", "mesh", "strands", "force", "sync", "init", "tick"]):
        out["groom_comp_methods"].append(x)

for mp in [
    "/Game/_CleanInvOneAudit/Cinematic/Common/Materials/MI_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/Common/Materials/MI_Hair_Cards",
    "/Game/_CleanInvOneAudit/Cinematic/Common/Materials/MI_Facial_Hair",
    "/Game/_CleanInvOneAudit/Cinematic/Common/Materials/MI_Eyelashes_LowerLODs",
    "/Game/_CleanInvOneAudit/Cinematic/Common/Materials/MI_PeachFuzz",
    "/Game/_CleanInvOneAudit/Cinematic/InvOne/Clothing/MI_WI_OA_Jeans_M_btm_jeans_nrm",
    "/Game/Fab/MetaHuman/Jeans/Materials/Jeans/M_btm_jeans_nrm",
    "/Game/Fab/MetaHuman/Chelseaboots/Materials/Chelseaboots/M_shs_chelseaboots",
]:
    m = unreal.EditorAssetLibrary.load_asset(mp)
    if m and isinstance(m, unreal.MaterialInstance):
        out["parent_mats"][mp] = {
            "scalars": {str(p.parameter_info.name): float(p.parameter_value) for p in m.scalar_parameter_values},
            "vectors": {str(p.parameter_info.name): [p.parameter_value.r, p.parameter_value.g, p.parameter_value.b, p.parameter_value.a] for p in m.vector_parameter_values},
            "textures": {str(p.parameter_info.name): (p.parameter_value.get_path_name() if p.parameter_value else None) for p in m.texture_parameter_values},
        }

# Check /Game/InvOne internal_collection default_instance methods & properties
char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
if char:
    ic = char.get_editor_property("internal_collection")
    if ic:
        inst = ic.get_editor_property("default_instance")
        out["inst_methods"] = [x for x in dir(inst) if not x.startswith("_")]
        for slot in ["Hair", "Eyebrows", "Beard", "Mustache", "Eyelashes", "Peachfuzz"]:
            try:
                # Try get_instance_parameters or get_slot_selection_data
                if hasattr(inst, "get_instance_parameters"):
                    out["instance_overrides"][slot] = str(inst.get_instance_parameters(slot))
            except Exception as e:
                out["instance_overrides"][slot] = str(e)
        # Also inspect slot_selection_data structs thoroughly
        slots_detail = []
        for s in inst.get_slot_selection_data():
            d = {"str": str(s), "dir": [x for x in dir(s) if not x.startswith("_")]}
            try:
                sel = s.selection
                d["sel_slot"] = str(sel.slot_name)
                d["sel_dir"] = [x for x in dir(sel) if not x.startswith("_")]
            except Exception:
                pass
            slots_detail.append(d)
        out["slots_detail"] = slots_detail

        # Also check ic.get_editor_property("items") or palette items for parameter overrides
        try:
            items = ic.get_editor_property("items")
            out["ic_items_count"] = len(items)
            ic_list = []
            for it in items:
                item_dict = {"str": str(it)}
                for prop in ["slot_name", "wardrobe_item", "override_parameters", "instance_parameters"]:
                    try:
                        item_dict[prop] = str(it.get_editor_property(prop))
                    except Exception:
                        pass
                ic_list.append(item_dict)
            out["ic_items"] = ic_list
        except Exception as e:
            out["ic_items_err"] = str(e)

with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\groom_params_audit.json", "w") as f:
    json.dump(out, f, indent=2)
print("GROOM_PARAMS_DONE")
