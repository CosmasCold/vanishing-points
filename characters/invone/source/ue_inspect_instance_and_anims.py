"""Inspect exact MetaHuman instance parameters (melanin/white/dye/roughness for every groom & outfit) and search all Animation/IKRetargeter assets."""
import json
import unreal

ar = unreal.AssetRegistryHelpers.get_asset_registry()
ar.scan_paths_synchronous(["/MetaHumanCharacter", "/Game", "/Engine"], True)

out = {"instance_params": {}, "animations": [], "retargeters": [], "groom_comp_props": []}

for p in dir(unreal.GroomComponent):
    if any(k in p.lower() for k in ["lod", "card", "mesh", "hair", "bind", "force"]):
        out["groom_comp_props"].append(p)

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
if char:
    ic = char.get_editor_property("internal_collection")
    if ic:
        inst = ic.get_editor_property("default_instance")
        try:
            paths = inst.get_instance_parameter_item_paths()
            for p in paths:
                params = inst.get_instance_parameters(p)
                p_list = []
                for prm in params:
                    entry = {"name": str(prm.name) if hasattr(prm, "name") else str(prm), "str": str(prm)}
                    for attr in ["value", "float_value", "color_value", "bool_value", "type"]:
                        if hasattr(prm, attr):
                            try:
                                entry[attr] = str(getattr(prm, attr))
                            except Exception:
                                pass
                    p_list.append(entry)
                out["instance_params"][str(p)] = p_list
        except Exception as e:
            out["instance_params_err"] = str(e)

# List AnimSequence and IKRetargeter assets in /Game
for cls_name, bucket in [("AnimSequence", "animations"), ("IKRetargeter", "retargeters")]:
    flt = unreal.ARFilter(package_paths=["/Game", "/MetaHumanCharacter"], recursive_paths=True, class_names=[cls_name])
    for ad in ar.get_assets(flt):
        out[bucket].append(str(ad.package_name))

with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\instance_and_anims_audit.json", "w") as f:
    json.dump(out, f, indent=2)
print("AUDIT_DONE")
