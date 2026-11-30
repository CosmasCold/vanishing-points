import json, unreal

info = {
    "pipeline_types": [x for x in dir(unreal.MetaHumanDefaultPipelineType) if x.isupper()],
    "quality_levels": [x for x in dir(unreal.MetaHumanQualityLevel) if x.isupper()],
    "build_params_props": [],
    "rendering_lib": [x for x in dir(unreal.RenderingLibrary) if "export" in x.lower() or "render" in x.lower() or "create" in x.lower()],
}
bp = unreal.MetaHumanCharacterEditorBuildParameters()
for p in dir(bp):
    if not p.startswith("_") and not callable(getattr(bp, p)):
        info["build_params_props"].append(p)

# Also inspect ChaosOutfitAsset properties on OA_Jeans
oa = unreal.EditorAssetLibrary.load_asset("/Game/Fab/MetaHuman/OA_Jeans")
if oa:
    info["oa_jeans_dir"] = [x for x in dir(oa) if not x.startswith("_") and not callable(getattr(oa, x))]

with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\ue_build_options.json", "w") as f:
    json.dump(info, f, indent=2)
print("OPTIONS_DONE")
