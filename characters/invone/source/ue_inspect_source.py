"""Clean-room inspection of /Game/InvOne and all UE 5.8 MetaHuman export capabilities.
Strictly read-only on /Game/InvOne (never calls save_asset on /Game/InvOne).
"""
import json
import os
import unreal

OUT_JSON = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\source_audit.json"
ar = unreal.AssetRegistryHelpers.get_asset_registry()
ar.scan_paths_synchronous(["/MetaHumanCharacter", "/Game"], True)

def safe_props(obj, names):
    out = {}
    for n in names:
        try:
            v = obj.get_editor_property(n)
            out[n] = str(v)
        except Exception as e:
            out[n] = f"<err: {e}>"
    return out

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
audit = {
    "asset_class": type(char).__name__ if char else None,
    "char_flags": {},
    "wardrobe_slots_equipped": [],
    "wardrobe_items_in_collection": [],
    "wardrobe_assets_detail": {},
    "metahumans_meshes": {},
    "export_library_methods": [m for m in dir(unreal.MetaHumanCharacterExportBlueprintLibrary) if not m.startswith("_")],
    "subsystem_methods": [m for m in dir(unreal.MetaHumanCharacterEditorSubsystem) if not m.startswith("_")],
}

if char:
    for prop in ["has_high_resolution_textures", "rig_state", "is_rigged", "preview_material_type", "skin_settings", "eyes_settings", "head_model_settings", "body_model_settings", "makeup_settings"]:
        try:
            audit["char_flags"][prop] = str(char.get_editor_property(prop))
        except Exception as e:
            audit["char_flags"][prop] = f"<err: {e}>"
    # Also check python attributes/methods on char related to rig/textures
    for attr in dir(char):
        if any(k in attr.lower() for k in ["rig", "tex", "bake", "synth", "dna", "build", "body", "face", "eye", "groom", "outfit", "pipeline"]):
            if not attr.startswith("_"):
                audit["char_flags"][f"attr:{attr}"] = type(getattr(char, attr)).__name__

    ic = char.get_editor_property("internal_collection")
    if ic:
        try:
            items = ic.get_items()
            for it in items:
                audit["wardrobe_items_in_collection"].append(str(it))
        except Exception as e:
            audit["wardrobe_items_in_collection"].append(f"<err: {e}>")

        inst = ic.get_editor_property("default_instance")
        if inst:
            for s in inst.get_slot_selection_data():
                sel = s.selection
                slot_name = str(sel.slot_name)
                key = sel.selected_item
                entry = {
                    "slot": slot_name,
                    "item_key": key.to_asset_name_string() if hasattr(key, "to_asset_name_string") else str(key),
                }
                # Try resolving the underlying palette item asset
                try:
                    pi = ic.try_resolve_item(key) if hasattr(ic, "try_resolve_item") else None
                    entry["resolved"] = str(pi)
                except Exception:
                    pass
                audit["wardrobe_slots_equipped"].append(entry)

# Inspect wardrobe items and outfit assets in /Game/Fab/MetaHuman
for wi_path in [
    "/Game/Fab/MetaHuman/WI_Crew_Neck_T-Shirt",
    "/Game/Fab/MetaHuman/WI_OA_Jeans",
    "/Game/Fab/MetaHuman/WI_OA_Chelseaboots",
    "/Game/Fab/MetaHuman/WI_Custom_Gloves",
    "/Game/Fab/MetaHuman/OA_Crew_Neck_T-Shirt",
    "/Game/Fab/MetaHuman/OA_Jeans",
    "/Game/Fab/MetaHuman/OA_Chelseaboots",
    "/Game/Fab/MetaHuman/OA_Custom_Gloves",
]:
    a = unreal.EditorAssetLibrary.load_asset(wi_path)
    if not a:
        audit["wardrobe_assets_detail"][wi_path] = None
        continue
    info = {"class": type(a).__name__, "props": {}}
    for p in dir(a):
        if p.startswith("_") or callable(getattr(a, p)):
            continue
        info["props"][p] = p
    # Check common properties via get_editor_property
    for ep in ["principal_asset", "outfit", "clothes", "skeletal_mesh", "sized_outfit_source", "outfit_size_data", "garments", "items", "body_type", "compatible_body_types", "asset_type"]:
        try:
            val = a.get_editor_property(ep)
            info["props"][f"ep:{ep}"] = repr(val)
        except Exception:
            pass
    audit["wardrobe_assets_detail"][wi_path] = info

# Inspect /Game/MetaHumans/*
for mp in ["/Game/MetaHumans/InvOne_Head", "/Game/MetaHumans/InvOne_Body", "/Game/MetaHumans/InvOne_FullBody"]:
    sk = unreal.EditorAssetLibrary.load_asset(mp)
    if sk and isinstance(sk, unreal.SkeletalMesh):
        mats = []
        for idx, sm in enumerate(sk.materials):
            m = sm.material_interface
            mats.append({"idx": idx, "slot": str(sm.material_slot_name), "mat": m.get_path_name() if m else None})
        morphs = sk.get_all_morph_target_names() if hasattr(sk, "get_all_morph_target_names") else []
        skel = sk.skeleton
        bounds = sk.get_bounds()
        audit["metahumans_meshes"][mp] = {
            "skeleton": skel.get_path_name() if skel else None,
            "num_lods": sk.get_lod_count() if hasattr(sk, "get_lod_count") else None,
            "materials": mats,
            "morph_count": len(morphs),
            "bounds_origin": [float(bounds.origin.x), float(bounds.origin.y), float(bounds.origin.z)],
            "bounds_extent": [float(bounds.box_extent.x), float(bounds.box_extent.y), float(bounds.box_extent.z)],
        }

with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(audit, f, indent=2)
print("SOURCE_AUDIT_WRITTEN")
