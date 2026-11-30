"""Resolve the MetaHuman Character's real texture / mesh references (read-only)."""

import json
import os

import unreal

REPORT_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\ue_report"
os.makedirs(REPORT_DIR, exist_ok=True)

out = {"found": [], "tree": {}}
seen = set()


def describe(obj, depth, path, bag):
    if depth < 0 or len(seen) > 400:
        return
    key = "%s@%s" % (path, id(obj))
    if key in seen:
        return
    seen.add(key)
    if isinstance(obj, unreal.Object):
        cls = obj.get_class().get_name()
        entry = {"path": path, "class": cls, "object": obj.get_path_name()}
        bag["tree"].setdefault(path, entry)
        if cls in ("Texture2D", "SkeletalMesh", "StaticMesh", "GroomAsset", "Groom",
                   "Skeleton", "MaterialInstanceConstant", "Material"):
            out["found"].append(entry)
        return
    names = [n for n in dir(obj) if not n.startswith("_") and n not in (
        "cast", "get_class", "get_default_object", "static_class", "call_method",
        "get_editor_property", "set_editor_property", "acquire_editor_element_handle",
        "get_typed_outer", "is_editor_property_overridden", "reset_editor_property",
        "set_editor_properties", "modify", "rename", "get_outer", "get_outermost",
        "get_world", "get_package", "get_full_name", "get_name", "get_fname",
        "is_package_external", "get_path_name", "to_dict", "keys", "values", "items")]
    for name in names[:60]:
        try:
            value = getattr(obj, name)
        except Exception:  # noqa: BLE001
            continue
        sub = "%s.%s" % (path, name)
        if isinstance(value, (int, float, str, bool)):
            bag["tree"].setdefault(sub, value)
        elif isinstance(value, (list, tuple)):
            for i, item in enumerate(value[:16]):
                describe(item, depth - 1, "%s[%d]" % (sub, i), bag)
        else:
            describe(value, depth - 1, sub, bag)


char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
if char:
    for prop in ("body_textures", "synthesized_face_textures", "high_res_body_textures_info",
                 "synthesized_face_textures_info", "skin_settings", "eyes_settings",
                 "head_model_settings", "makeup_settings", "preview_material_type",
                 "face_evaluation_settings", "viewport_settings"):
        try:
            value = char.get_editor_property(prop)
        except Exception as exc:  # noqa: BLE001
            out["tree"][prop] = "ERR " + str(exc)
            continue
        bag = {"tree": out["tree"]}
        describe(value, 4, prop, bag)

sub = None
try:
    sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
except Exception as exc:  # noqa: BLE001
    out["subsystem_error"] = str(exc)

for fn in ("build_meta_human", "get_preview_collection", "assemble_for_preview",
           "can_build_meta_human", "request_texture_sources"):
    if sub is None:
        break
    try:
        f = getattr(sub, fn)
        out.setdefault("api_docs", {})[fn] = {
            "doc": (f.__doc__ or "")[:2500],
        }
    except Exception as exc:  # noqa: BLE001
        out.setdefault("api_docs", {})[fn] = "ERR " + str(exc)

if sub is not None:
    try:
        pc = sub.get_preview_collection(char)
        out["preview_collection"] = pc.get_path_name() if pc else None
        if pc:
            out["preview_keys"] = [str(k) for k in pc.get_all_item_keys()][:80]
    except Exception as exc:  # noqa: BLE001
        out["preview_error"] = str(exc)

with open(os.path.join(REPORT_DIR, "ue_texture_probe.json"), "w", encoding="utf-8") as fh:
    json.dump(out, fh, indent=2, default=str)

unreal.log("FOUND %d" % len(out["found"]))
for e in out["found"][:60]:
    unreal.log("  FOUND %s %s" % (e["class"], e["object"]))
unreal.log("API %s" % json.dumps(out.get("api_docs", {}))[:3000])
unreal.log("PREVIEW %s %s" % (out.get("preview_collection"), out.get("preview_error")))
unreal.log("TREE %s" % json.dumps({k: v for k, v in out["tree"].items() if isinstance(v, (str, int, float))})[:2500])
unreal.log("PROBE_TEX_PATH %s" % os.path.join(REPORT_DIR, "ue_texture_probe.json"))
