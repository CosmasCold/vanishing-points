"""Which mesh exporters are actually usable headless in this UE build?"""

import os

import unreal

unreal.log("EXPORTERS %s" % [n for n in dir(unreal) if "Exporter" in n])
unreal.log("GLTF %s" % [n for n in dir(unreal) if "GLTF" in n or "Gltf" in n])

OUT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\raw_assets\invone\ue\meshes"
os.makedirs(OUT, exist_ok=True)

target = "/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple"
asset = unreal.EditorAssetLibrary.load_asset(target)
unreal.log("ASSET %s" % (asset.get_path_name() if asset else None))

# Path 1: Exporter.export_to_file (skips AssetExportTask)
try:
    ok = unreal.Exporter.export_to_file(unreal.SkeletalMeshExporterFBX(), asset,
                                       os.path.join(OUT, "manny_test.fbx"))
    unreal.log("EXPORT_TO_FILE %s" % ok)
except Exception as exc:  # noqa: BLE001
    unreal.log("EXPORT_TO_FILE_ERR %s" % exc)

# Path 2: glTF exporter if the plugin is present
for cls in ("GLTFExporter", "GLTFExportOptions"):
    unreal.log("HAS_%s %s" % (cls, hasattr(unreal, cls)))
if hasattr(unreal, "GLTFExporter"):
    try:
        opts = unreal.GLTFExportOptions()
        ok = unreal.Exporter.export_to_file(unreal.GLTFExporter(), asset,
                                           os.path.join(OUT, "manny_test.glb"))
        unreal.log("GLTF_EXPORT %s" % ok)
    except Exception as exc:  # noqa: BLE001
        unreal.log("GLTF_EXPORT_ERR %s" % exc)
