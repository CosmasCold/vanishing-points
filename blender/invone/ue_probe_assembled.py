"""Assemble the MetaHuman preview and dump whatever real Texture2D objects the
character's body/face texture sets resolve to, then export them as PNG."""

import json
import os

import unreal

PROJECT = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points"
TEX_DIR = os.path.join(PROJECT, "raw_assets", "invone", "ue", "textures")
REPORT_DIR = os.path.join(PROJECT, "blender", "invone", "ue_report")
os.makedirs(TEX_DIR, exist_ok=True)

out = {"textures": [], "tree": {}}
seen = set()


def walk(obj, depth, path):
    if depth < 0 or len(seen) > 800:
        return
    key = (path, id(obj))
    if key in seen:
        return
    seen.add(key)
    if isinstance(obj, unreal.Object):
        cls = obj.get_class().get_name()
        out["tree"][path] = "%s %s" % (cls, obj.get_path_name())
        if cls.startswith("Texture"):
            out["textures"].append({"path": path, "class": cls, "object": obj.get_path_name()})
        return
    if isinstance(obj, (list, tuple)):
        for i, item in enumerate(obj[:24]):
            walk(item, depth - 1, "%s[%d]" % (path, i))
        return
    try:
        names = [n for n in dir(obj) if not n.startswith("_")]
    except Exception:  # noqa: BLE001
        return
    skip = {"cast", "get_class", "get_default_object", "static_class", "call_method",
            "acquire_editor_element_handle", "get_typed_outer", "set_editor_property",
            "get_editor_property", "reset_editor_property", "is_editor_property_overridden",
            "set_editor_properties", "modify", "rename", "get_outer", "get_outermost",
            "get_world", "get_package", "get_full_name", "get_name", "get_fname",
            "is_package_external", "get_path_name", "import_text", "export_text",
            "to_dict", "to_tuple", "copy", "assign", "blocking", "report_progress"}
    for n in names:
        if n in skip:
            continue
        try:
            v = getattr(obj, n)
        except Exception:  # noqa: BLE001
            continue
        sub = "%s.%s" % (path, n)
        if isinstance(v, (int, float, str, bool)) or v is None:
            out["tree"][sub] = v
        else:
            walk(v, depth - 1, sub)


sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
sub.try_add_object_to_edit(char)
sub.assemble_for_preview(char)

for prop in ("body_textures", "synthesized_face_textures", "high_res_body_textures_info",
             "synthesized_face_textures_info", "eyes_settings", "head_model_settings",
             "makeup_settings"):
    try:
        value = char.get_editor_property(prop)
    except Exception as exc:  # noqa: BLE001
        out["tree"][prop] = "ERR " + str(exc)
        continue
    walk(value, 5, prop)

# de-duplicate by object path, export each texture once
unique = {}
for t in out["textures"]:
    unique.setdefault(t["object"], t)

exported = []
for i, (obj_path, meta) in enumerate(sorted(unique.items())):
    asset = unreal.load_object(None, obj_path)
    if not asset:
        continue
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in meta["path"])[:80]
    dst = os.path.join(TEX_DIR, "mh_%02d_%s.png" % (i, safe))
    task = unreal.AssetExportTask()
    task.set_editor_property("automated", True)
    task.set_editor_property("replace_identical", True)
    task.set_editor_property("prompt", False)
    task.set_editor_property("object", asset)
    task.set_editor_property("filename", dst)
    task.set_editor_property("exporter", unreal.TextureExporterPNG())
    try:
        ok = bool(unreal.Exporter.run_asset_export_task(task))
    except Exception as exc:  # noqa: BLE001
        ok = "ERR " + str(exc)
    exported.append({"object": obj_path, "ok": ok, "file": dst})
    unreal.log("MHTEX %s -> %s" % (obj_path, ok))

out["exported"] = exported
with open(os.path.join(REPORT_DIR, "ue_assembled_probe.json"), "w", encoding="utf-8") as fh:
    json.dump(out, fh, indent=2, default=str)

unreal.log("ASSEMBLED_TEXTURES %d exported %d" % (len(unique), len(exported)))
unreal.log("ASSEMBLED_TREE %s" % json.dumps({k: v for k, v in out["tree"].items()
                                              if isinstance(v, (str, int, float))})[:4000])
