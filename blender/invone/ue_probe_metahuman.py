"""Probe the UE 5.8 MetaHumanCharacter asset (read-only). Dumps its python API
surface and, if reachable, the internal collection's members so the Blender
stage can find skin / eye / brow textures instead of inventing them."""

import json
import os

import unreal

REPORT_DIR = r"C:\Users\gfrei\OneDrive\Desktop\vanishing-points\blender\invone\ue_report"
os.makedirs(REPORT_DIR, exist_ok=True)
out = {}


def members(obj, limit=400):
    try:
        return [n for n in dir(obj) if not n.startswith("__")][:limit]
    except Exception as exc:  # noqa: BLE001
        return ["ERR " + str(exc)]


char = unreal.EditorAssetLibrary.load_asset("/Game/InvOne")
out["char_class"] = char.get_class().get_name() if char else None
out["char_members"] = members(char)

props = {}
if char:
    for name in members(char):
        try:
            v = char.get_editor_property(name)
        except Exception:  # noqa: BLE001
            continue
        if isinstance(v, unreal.Object):
            props[name] = v.get_path_name()
    out["object_props"] = props

coll = None
for key in ("internal_collection", "get_internal_collection", "collection"):
    try:
        v = getattr(char, key)
        coll = v() if callable(v) else v
    except Exception:  # noqa: BLE001
        coll = None
    if coll:
        out["collection_key"] = key
        break

if coll:
    out["collection_path"] = coll.get_path_name()
    out["collection_members"] = members(coll)
    inner = {}
    for name in members(coll):
        if name.startswith("get_") or name.startswith("k2_"):
            continue
        try:
            v = coll.get_editor_property(name)
        except Exception:  # noqa: BLE001
            continue
        if isinstance(v, unreal.Object):
            inner[name] = v.get_path_name()
        elif isinstance(v, (list, tuple)) and v:
            inner[name] = [x.get_path_name() if isinstance(x, unreal.Object) else str(x) for x in v][:40]
    out["collection_object_props"] = inner

for cls in ("MetaHumanCharacterEditorSubsystem", "MetaHumanCollection",
            "MetaHumanCharacter", "MetaHumanCharacterPipelineSpecification"):
    obj = getattr(unreal, cls, None)
    out["class_" + cls] = members(obj) if obj is not None else None

sub = None
try:
    sub = unreal.get_editor_subsystem(unreal.MetaHumanCharacterEditorSubsystem)
except Exception as exc:  # noqa: BLE001
    out["subsystem_error"] = str(exc)
if sub:
    out["subsystem_members"] = members(sub)

with open(os.path.join(REPORT_DIR, "ue_metahuman_probe.json"), "w", encoding="utf-8") as fh:
    json.dump(out, fh, indent=2, default=str)

for k in ("char_members", "collection_members", "subsystem_members",
          "class_MetaHumanCharacterEditorSubsystem"):
    unreal.log("PROBE.%s %s" % (k, out.get(k)))
unreal.log("PROBE.collection_object_props %s" % json.dumps(out.get("collection_object_props", {}))[:1500])
unreal.log("PROBE.object_props %s" % json.dumps(out.get("object_props", {}))[:1500])
unreal.log("PROBE_PATH %s" % os.path.join(REPORT_DIR, "ue_metahuman_probe.json"))
