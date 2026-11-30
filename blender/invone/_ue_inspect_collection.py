import json
import unreal

char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
col = char.get_editor_property("internal_collection")
data = {
    "collection_class": col.get_class().get_name() if col else None,
    "collection_props": {},
    "pipeline_props": {},
    "fab_folders": [],
}

if col:
    for prop in dir(col):
        if prop.startswith("_"):
            continue
        try:
            val = col.get_editor_property(prop)
            if isinstance(val, (list, tuple)):
                data["collection_props"][prop] = [str(x) for x in val]
            else:
                data["collection_props"][prop] = str(val)
        except Exception:
            pass

    # Try getting palette / wardrobe items from MetaHumanCollection
    for fn in ("get_wardrobe_items", "get_items", "get_character_instances", "get_default_assembly_pipeline"):
        if hasattr(col, fn):
            try:
                res = getattr(col, fn)()
                data["collection_props"]["fn_" + fn] = str(res)
            except Exception as e:
                data["collection_props"]["fn_" + fn + "_err"] = str(e)

    try:
        pipe = col.get_editor_property("default_pipeline") if hasattr(col, "get_editor_property") else None
        if pipe:
            for p in dir(pipe):
                if p.startswith("_"):
                    continue
                try:
                    data["pipeline_props"][p] = str(pipe.get_editor_property(p))
                except Exception:
                    pass
    except Exception:
        pass

# Also inspect MetaHumanCharacterPipeline / MetaHumanDefaultPipeline classes & CDOs
for cname in ("MetaHumanCharacterEditorSubsystem", "MetaHumanCollection", "MetaHumanDefaultEditorPipeline"):
    cls = getattr(unreal, cname, None)
    if cls:
        data["methods_" + cname] = [m for m in dir(cls) if not m.startswith("_")]

# List all sub-folders under /Game/Fab/MetaHuman
try:
    all_fab = unreal.EditorAssetLibrary.list_assets("/Game/Fab", recursive=True)
    folders = sorted({"/".join(a.split("/")[:5]) for a in all_fab})
    data["fab_folders"] = folders
except Exception as e:
    data["fab_err"] = str(e)

out_path = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\_ue_collection_out.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
print("UE_COLLECTION_OK:" + out_path)
