"""Inspect the UE-exported clothing GLBs: skeleton, bind pose, size, materials."""

import json
import os

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(HERE), "..", "raw_assets", "invone", "ue", "mesh_glb")
SRC = os.path.abspath(SRC)
FILES = ["jeans_mh.glb", "shirt_mh.glb", "boots_mh.glb", "tee_mh.glb", "worker_jacket.glb"]

report = {}
for name in FILES:
    path = os.path.join(SRC, name)
    entry = {"exists": os.path.exists(path)}
    if not entry["exists"]:
        report[name] = entry
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = []
    for ob in bpy.data.objects:
        if ob.type != "MESH":
            continue
        pts = [ob.matrix_world @ v.co for v in ob.data.vertices] or None
        meshes.append({
            "name": ob.name,
            "verts": len(ob.data.vertices),
            "tris": sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons),
            "dims": [round(v, 3) for v in ob.dimensions],
            "world_bbox": {
                "min": [round(min(p[i] for p in pts), 3) for i in range(3)],
                "max": [round(max(p[i] for p in pts), 3) for i in range(3)],
            } if pts else None,
            "materials": [m.name if m else None for m in ob.data.materials],
            "vgroups": [g.name for g in ob.vertex_groups][:8],
            "vgroups_count": len(ob.vertex_groups),
            "modifiers": [(m.type, getattr(m.object, "name", None)) for m in ob.modifiers],
            "parent": ob.parent.name if ob.parent else None,
        })
    arms = []
    for ob in bpy.data.objects:
        if ob.type == "ARMATURE":
            arms.append({
                "name": ob.name,
                "bones": len(ob.data.bones),
                "roots": [b.name for b in ob.data.bones if b.parent is None],
                "matrix_world": [round(v, 4) for row in ob.matrix_world for v in row],
                "sample_bones": {b.name: [round(v, 3) for v in (ob.matrix_world @ b.head_local)]
                                 for b in ob.data.bones if b.name in ("pelvis", "head", "hand_l", "foot_l")},
            })
    entry.update({
        "meshes": meshes,
        "armatures": arms,
        "images": [{"name": i.name, "size": list(i.size)} for i in bpy.data.images],
        "materials": [m.name for m in bpy.data.materials],
    })
    report[name] = entry

with open(os.path.join(HERE, "report_glb_clothing.json"), "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2)

for name, e in report.items():
    print("GLB", name, e.get("exists"))
    for m in e.get("meshes", []):
        print("   ", m["name"], m["verts"], m["tris"], "dims", m["dims"], "bbox", m["world_bbox"])
        print("      mats", m["materials"], "vg", m["vgroups_count"], m["vgroups"], "mods", m["modifiers"], "parent", m["parent"])
    for a in e.get("armatures", []):
        print("    ARM", a["name"], a["bones"], a["roots"], a["sample_bones"])
    print("    IMGS", [i["name"] for i in e.get("images", [])])
