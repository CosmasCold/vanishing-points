import json
import unreal

asset_path = "/Game/InvOne"
char = unreal.EditorAssetLibrary.load_asset(asset_path)
if not char:
    print("UE_INSPECT_ERROR: Could not load " + asset_path)
else:
    info = {
        "class": char.get_class().get_name(),
        "path": char.get_path_name(),
        "properties": {},
    }
    # Inspect all readable editor properties on MetaHumanCharacter
    for prop in dir(char):
        if prop.startswith("_"):
            continue
        try:
            val = char.get_editor_property(prop)
            info["properties"][prop] = str(val)
        except Exception:
            pass

    # Also inspect wardrobe / palette / assembly via MetaHumanCharacterEditorSubsystem if available
    try:
        sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
        info["subsystem"] = str(sub)
        if sub:
            for fn in dir(sub):
                if any(k in fn.lower() for k in ("wardrobe", "outfit", "groom", "hair", "face", "skin", "eye", "rig", "assemble", "get_")):
                    info.setdefault("subsystem_methods", []).append(fn)
    except Exception as e:
        info["subsystem_err"] = str(e)

    # Also list all assets in /Game/Jacket, /Game/Shirts_pack, /Game/CrewTee, /Game/Fab, /Game/MetaHumans
    info["game_assets"] = {}
    for folder in ["/Game/MetaHumans", "/Game/Jacket", "/Game/Shirts_pack", "/Game/CrewTee", "/Game/Fab"]:
        try:
            assets = unreal.EditorAssetLibrary.list_assets(folder, recursive=True)
            info["game_assets"][folder] = list(assets)[:100]
        except Exception:
            pass

    out_path = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\_ue_inspect_out.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(info, f, indent=2)
    print("UE_INSPECT_OK:" + out_path)
