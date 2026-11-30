import json, unreal
out = {
    "ppv_unbound": [x for x in dir(unreal.PostProcessVolume) if "bound" in x.lower()],
    "cc_capture": [x for x in dir(unreal.SceneCaptureComponent2D) if "capture" in x.lower() or "every" in x.lower()],
    "light_units": [x for x in dir(unreal.LightUnits) if x.isupper()] if hasattr(unreal, "LightUnits") else [],
    "groom_dir": [x for x in dir(unreal.GroomAsset) if not x.startswith("_") and not callable(getattr(unreal.GroomAsset, x))] if hasattr(unreal, "GroomAsset") else [],
    "groom_card_dir": [x for x in dir(unreal.HairCardsGeometrySettings) if not x.startswith("_")] if hasattr(unreal, "HairCardsGeometrySettings") else [],
}
with open(r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\characters\invone\source\ue_api_check.json", "w") as f:
    json.dump(out, f, indent=2)
