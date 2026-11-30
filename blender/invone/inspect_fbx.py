"""
INVONE — STAGE 0: INSPECT THE EXPORTED METAHUMAN FBX
====================================================

Read-only probe. Imports the FBX into a scratch scene and dumps a JSON report:
objects, armature hierarchy, bone names, mesh stats, vertex groups, shape keys,
materials and animation actions. Never writes to the source file.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" ^
      --background --factory-startup --python blender/invone/inspect_fbx.py
"""

import bpy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_FBX = (
    r"C:\Users\gfrei\OneDrive\Documents\Unreal Projects\InvOne\Content\InvOne_FullBody.FBX"
)
OUT_JSON = os.path.join(HERE, "report_source_fbx.json")


def world_bbox(ob, me):
    if not len(me.vertices):
        return None
    pts = [ob.matrix_world @ v.co for v in me.vertices]
    return {
        "min": [round(min(p[i] for p in pts), 4) for i in range(3)],
        "max": [round(max(p[i] for p in pts), 4) for i in range(3)],
    }


def bind_bbox(ob, me):
    """Bounding box of the raw (undeformed, object-local) vertex data."""
    if not len(me.vertices):
        return None
    pts = [v.co for v in me.vertices]
    return {
        "min": [round(min(p[i] for p in pts), 4) for i in range(3)],
        "max": [round(max(p[i] for p in pts), 4) for i in range(3)],
    }


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def main():
    if not os.path.exists(SRC_FBX):
        raise SystemExit("FBX not found: %s" % SRC_FBX)

    reset_scene()
    before = set(bpy.data.objects.keys())
    bpy.ops.import_scene.fbx(filepath=SRC_FBX)
    imported = [bpy.data.objects[n] for n in bpy.data.objects.keys() if n not in before]

    report = {
        "source": SRC_FBX,
        "source_bytes": os.path.getsize(SRC_FBX),
        "blender": bpy.app.version_string,
        "units": {
            "scale_length": bpy.context.scene.unit_settings.scale_length,
            "system": bpy.context.scene.unit_settings.system,
        },
        "objects": [],
        "armatures": [],
        "meshes": [],
        "materials": [],
        "actions": [],
        "shape_key_blocks": sorted({kb.name for kb in bpy.data.shape_keys}),
        "images": [{"name": i.name, "filepath": i.filepath, "size": list(i.size)}
                   for i in bpy.data.images],
    }

    for ob in imported:
        entry = {
            "name": ob.name,
            "type": ob.type,
            "parent": ob.parent.name if ob.parent else None,
            "parent_type": ob.parent_type if ob.parent else None,
            "location": [round(v, 4) for v in ob.location],
            "rotation_euler": [round(v, 4) for v in ob.rotation_euler],
            "scale": [round(v, 4) for v in ob.scale],
            "dims": [round(v, 4) for v in ob.dimensions],
            "modifiers": [{"name": m.name, "type": m.type,
                           "object": getattr(m, "object", None).name if getattr(m, "object", None) else None}
                          for m in ob.modifiers],
        }
        report["objects"].append(entry)

        if ob.type == "ARMATURE":
            arm = {
                "object": ob.name,
                "bone_count": len(ob.data.bones),
                "bones": [],
                "has_pose_constraints": False,
            }
            for bone in ob.data.bones:
                arm["bones"].append({
                    "name": bone.name,
                    "parent": bone.parent.name if bone.parent else None,
                    "head": [round(v, 4) for v in bone.head_local],
                    "tail": [round(v, 4) for v in bone.tail_local],
                    "deform": bone.use_deform,
                })
            report["armatures"].append(arm)

        if ob.type == "MESH":
            me = ob.data
            groups = [g.name for g in ob.vertex_groups]
            weighted = 0
            for v in me.vertices:
                if any(g.weight > 0.0 for g in v.groups):
                    weighted += 1
            sk = me.shape_keys
            report["meshes"].append({
                "object": ob.name,
                "mesh": me.name,
                "vertices": len(me.vertices),
                "polygons": len(me.polygons),
                "triangles": sum(max(0, len(p.vertices) - 2) for p in me.polygons),
                "uv_layers": [u.name for u in me.uv_layers],
                "materials": [m.name if m else None for m in me.materials],
                "vertex_groups": len(groups),
                "weighted_vertices": weighted,
                "vertex_group_names": groups[:80],
                "shape_keys": [kb.name for kb in sk.key_blocks] if sk else [],
                "shape_key_count": len(sk.key_blocks) if sk else 0,
                "armature_modifier": next((m.object.name for m in ob.modifiers
                                           if m.type == "ARMATURE" and m.object), None),
                "world_bbox": world_bbox(ob, me),
                "bind_local_bbox": bind_bbox(ob, me),
                "matrix_world": [round(v, 5) for row in ob.matrix_world for v in row],
            })

    for m in bpy.data.materials:
        report["materials"].append({
            "name": m.name,
            "use_nodes": m.use_nodes,
            "nodes": [n.type for n in m.node_tree.nodes] if m.use_nodes else [],
        })

    for a in bpy.data.actions:
        report["actions"].append({
            "name": a.name,
            "frame_range": [round(v, 3) for v in a.frame_range],
            "fcurves": len(a.fcurves),
        })

    with open(OUT_JSON, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)

    print("REPORT_WRITTEN %s" % OUT_JSON)
    print("OBJECTS %d  ARMATURES %d  MESHES %d  MATERIALS %d  ACTIONS %d"
          % (len(report["objects"]), len(report["armatures"]),
             len(report["meshes"]), len(report["materials"]), len(report["actions"])))


if __name__ == "__main__":
    main()
