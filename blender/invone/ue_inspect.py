"""
UE 5.8 HEADLESS INSPECTION — what actually exists inside the InvOne project.

Runs inside UnrealEditor-Cmd. Writes a JSON + flat text inventory into
blender/invone/ue_report/ so the Blender stage can plan around real assets
instead of assumptions.

Run:
  "C:\\Program Files\\Epic Games\\UE_5.8\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe" ^
      "C:\\Users\\gfrei\\OneDrive\\Documents\\Unreal Projects\\InvOne\\InvOne.uproject" ^
      -run=pythonscript -script="...\\blender\\invone\\ue_inspect.py" ^
      -unattended -nosplash -nullrhi -stdout -FullStdOutLogOutput
"""

import json
import os

import unreal

OUT_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\ue_report"
os.makedirs(OUT_DIR, exist_ok=True)

SKIP_ROOTS = ("/Game/DemoTemplate", "/Game/LevelPrototyping", "/Game/Localization",
              "/Game/__ExternalActors__", "/Game/__ExternalObjects__")

reg = unreal.AssetRegistryHelpers.get_asset_registry()


def walk(path="/Game"):
    try:
        assets = reg.get_assets_by_path(path, recursive=True)
    except Exception as exc:  # noqa: BLE001
        unreal.log_warning("registry walk failed for %s: %s" % (path, exc))
        return []
    return assets


def cls_name(asset_data):
    try:
        return str(asset_data.asset_class_path.asset_name)
    except Exception:  # noqa: BLE001
        return str(getattr(asset_data, "asset_class", "?"))


report = {"assets": [], "by_class": {}, "packages": {}}

assets = walk("/Game")
for a in assets:
    pkg = str(a.package_name)
    if any(pkg.startswith(r) for r in SKIP_ROOTS):
        continue
    entry = {
        "path": pkg + "." + str(a.asset_name),
        "package": pkg,
        "name": str(a.asset_name),
        "class": cls_name(a),
    }
    report["assets"].append(entry)
    report["by_class"][entry["class"]] = report["by_class"].get(entry["class"], 0) + 1

unreal.log("INVONE_ASSETS %d" % len(report["assets"]))
for k, v in sorted(report["by_class"].items(), key=lambda kv: -kv[1]):
    unreal.log("  %-40s %d" % (k, v))

# ---------------------------------------------------------------- character root
char_path = "/Game/InvOne"
if unreal.EditorAssetLibrary.does_asset_exist(char_path):
    asset = unreal.EditorAssetLibrary.load_asset(char_path)
    report["character_class"] = asset.get_class().get_name() if asset else None
    props = {}
    if asset:
        for name in dir(asset):
            if name.startswith("_"):
                continue
            try:
                value = asset.get_editor_property(name)
            except Exception:  # noqa: BLE001
                continue
            if isinstance(value, (int, float, bool, str)):
                props[name] = value
            elif isinstance(value, unreal.Object):
                props[name] = value.get_path_name()
            elif isinstance(value, (list, tuple)) and value and isinstance(value[0], unreal.Object):
                props[name] = [o.get_path_name() for o in value][:24]
        report["character_props"] = props
        unreal.log("INVONE_CLASS %s" % report["character_class"])
        unreal.log("INVONE_PROPS %s" % json.dumps(props, indent=2)[:8000])
    # referenced assets from the package
    try:
        deps = unreal.EditorAssetLibrary.find_package_referencers_for_asset(char_path, False)
        report["character_referencers"] = [str(d) for d in deps]
    except Exception as exc:  # noqa: BLE001
        unreal.log_warning("referencers failed: %s" % exc)
else:
    report["character_class"] = None
    unreal.log_warning("No /Game/InvOne asset")

# ---------------------------------------------------------------- asset detail
textures, skel_meshes, skeletons, grooms = [], [], [], []
for e in report["assets"]:
    c = e["class"]
    if c in ("Texture2D", "Texture2DArray", "TextureCube"):
        textures.append(e["path"])
    elif c in ("SkeletalMesh",):
        skel_meshes.append(e["path"])
    elif c in ("Skeleton",):
        skeletons.append(e["path"])
    elif c in ("Groom", "GroomAsset", "HairStrands"):
        grooms.append(e["path"])

report["textures"] = textures
report["skeletal_meshes"] = skel_meshes
report["skeletons"] = skeletons
report["grooms"] = grooms

# texture dimensions + compression, plus skeletal mesh bone/vert counts
tex_detail = []
for path in textures:
    try:
        t = unreal.EditorAssetLibrary.load_asset(path)
        if not t:
            continue
        tex_detail.append({
            "path": path,
            "x": t.blueprint_get_size_x() if hasattr(t, "blueprint_get_size_x") else None,
            "y": t.blueprint_get_size_y() if hasattr(t, "blueprint_get_size_y") else None,
            "srgb": t.get_editor_property("srgb") if hasattr(t, "get_editor_property") else None,
            "compression": str(t.get_editor_property("compression_settings")),
        })
    except Exception as exc:  # noqa: BLE001
        tex_detail.append({"path": path, "error": str(exc)})
report["texture_detail"] = tex_detail

mesh_detail = []
for path in skel_meshes:
    try:
        m = unreal.EditorAssetLibrary.load_asset(path)
        if not m:
            continue
        info = {"path": path}
        try:
            info["num_vertices"] = m.get_num_vertices(0)
        except Exception:  # noqa: BLE001
            pass
        try:
            info["num_lods"] = m.get_num_lods()
        except Exception:  # noqa: BLE001
            pass
        try:
            ref = m.get_editor_property("skeleton")
            info["skeleton"] = ref.get_path_name() if ref else None
        except Exception:  # noqa: BLE001
            pass
        try:
            info["morph_targets"] = [str(n) for n in m.get_all_morph_target_names()]
        except Exception:  # noqa: BLE001
            pass
        try:
            info["materials"] = [str(x) for x in m.get_editor_property("materials")][:12]
        except Exception:  # noqa: BLE001
            pass
        mesh_detail.append(info)
    except Exception as exc:  # noqa: BLE001
        mesh_detail.append({"path": path, "error": str(exc)})
report["mesh_detail"] = mesh_detail

with open(os.path.join(OUT_DIR, "ue_inventory.json"), "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2, default=str)

unreal.log("INVONE_TEXTURES %d  MESHES %d  SKELETONS %d  GROOMS %d"
           % (len(textures), len(skel_meshes), len(skeletons), len(grooms)))
unreal.log("INVONE_REPORT %s" % os.path.join(OUT_DIR, "ue_inventory.json"))
