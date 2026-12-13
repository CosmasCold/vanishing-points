"""Headless Blender inspection of the CC character and the Mixamo sources.

Writes JSON reports to artifacts/reports/ and prints a short summary.
Run:
  blender --background --factory-startup --python scripts/asset-processing/inspect_retarget_sources.py
"""

import json
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
REPORTS = os.path.join(ROOT, "artifacts", "reports")
MIXAMO = os.path.join(ROOT, "animations", "mixamo")
CHARACTER = os.path.join(ROOT, "reality_scan_3d_male_character.glb")

os.makedirs(REPORTS, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def world_bounds(objects):
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    found = False
    for obj in objects:
        if obj.type != "MESH":
            continue
        for corner in obj.bound_box:
            p = obj.matrix_world @ Vector(corner)
            found = True
            for i in range(3):
                lo[i] = min(lo[i], p[i])
                hi[i] = max(hi[i], p[i])
    return (list(lo), list(hi)) if found else (None, None)


def bone_report(arm):
    bones = []
    for b in arm.data.bones:
        bones.append({
            "name": b.name,
            "parent": b.parent.name if b.parent else None,
            "head_local": [round(v, 6) for v in b.head_local],
            "tail_local": [round(v, 6) for v in b.tail_local],
            "length": round(b.length, 6),
            "use_deform": b.use_deform,
            "matrix_local": [[round(v, 6) for v in row] for row in b.matrix_local],
        })
    return bones


def action_report(action):
    if action is None:
        return None
    try:
        start, end = action.frame_range
    except Exception:
        start, end = (0, 0)
    slots = []
    for slot in getattr(action, "slots", []):
        slots.append(slot.identifier)
    return {
        "name": action.name,
        "frame_start": round(float(start), 3),
        "frame_end": round(float(end), 3),
        "slots": slots,
        "fcurves": len(action.fcurves) if hasattr(action, "fcurves") else None,
    }


def inspect_character():
    reset()
    bpy.ops.import_scene.gltf(filepath=CHARACTER)
    bpy.context.view_layer.update()

    armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    lo, hi = world_bounds(meshes)

    payload = {
        "source": os.path.relpath(CHARACTER, ROOT),
        "objects": [
            {
                "name": o.name,
                "type": o.type,
                "parent": o.parent.name if o.parent else None,
                "matrix_world": [[round(v, 6) for v in row] for row in o.matrix_world],
                "scale": [round(v, 6) for v in o.scale],
            }
            for o in bpy.data.objects
        ],
        "armatures": [
            {"name": a.name, "bones": bone_report(a), "scale": [round(v, 6) for v in a.scale]}
            for a in armatures
        ],
        "meshes": [
            {
                "name": m.name,
                "vertices": len(m.data.vertices),
                "polygons": len(m.data.polygons),
                "materials": [s.material.name if s.material else None for s in m.material_slots],
                "vertex_groups": len(m.vertex_groups),
                "modifiers": [mod.type for mod in m.modifiers],
            }
            for m in meshes
        ],
        "materials": [
            {
                "name": mat.name,
                "blend_method": getattr(mat, "surface_render_method", getattr(mat, "blend_method", None)),
                "nodes": [n.type for n in mat.node_tree.nodes] if mat.use_nodes else [],
            }
            for mat in bpy.data.materials
        ],
        "images": [
            {
                "name": img.name,
                "size": list(img.size),
                "filepath": os.path.basename(img.filepath) if img.filepath else None,
            }
            for img in bpy.data.images
        ],
        "bounds_world": {"min": lo, "max": hi},
        "dimensions_world": [round(hi[i] - lo[i], 4) for i in range(3)] if lo else None,
        "fps": bpy.context.scene.render.fps,
        "actions": [action_report(a) for a in bpy.data.actions],
    }

    with open(os.path.join(REPORTS, "character_inspect.json"), "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
    print("CHARACTER_REPORT", json.dumps({
        "objects": len(payload["objects"]),
        "armatures": [a["name"] for a in payload["armatures"]],
        "bones": len(payload["armatures"][0]["bones"]) if payload["armatures"] else 0,
        "meshes": len(meshes),
        "materials": len(bpy.data.materials),
        "images": len(bpy.data.images),
        "dimensions_world": payload["dimensions_world"],
        "bounds_world": payload["bounds_world"],
    }))
    return payload


def inspect_mixamo():
    files = sorted(
        f for f in os.listdir(MIXAMO) if f.lower().endswith(".fbx")
    )
    out = []
    for name in files:
        reset()
        path = os.path.join(MIXAMO, name)
        try:
            bpy.ops.import_scene.fbx(filepath=path)
        except Exception as exc:  # pragma: no cover - defensive
            out.append({"file": name, "error": str(exc)})
            continue
        armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
        arm = armatures[0] if armatures else None
        action = None
        if arm and arm.animation_data:
            action = arm.animation_data.action
        if action is None:
            for a in bpy.data.actions:
                action = a
                break
        entry = {
            "file": name,
            "armature": arm.name if arm else None,
            "action": action_report(action),
            "fps": bpy.context.scene.render.fps,
            "bones": [b.name for b in arm.data.bones] if arm else [],
            "mesh_objects": [o.name for o in bpy.data.objects if o.type == "MESH"],
            "object_names": [o.name for o in bpy.data.objects],
        }
        out.append(entry)
        print("MIXAMO", name, entry["armature"], entry["action"]["frame_start"] if entry["action"] else None,
              entry["action"]["frame_end"] if entry["action"] else None, len(entry["bones"]))

    with open(os.path.join(REPORTS, "mixamo_inspect.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2)
    print("MIXAMO_FILES", len(out))


inspect_character()
inspect_mixamo()
