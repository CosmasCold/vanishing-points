"""Probe the CC0 rigged FPS arms asset: geometry, rig, materials, animation.

Run: blender -b --factory-startup -P blender/viewmodel/00_probe.py
"""
import bpy, json, os, math
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "public", "models", "fps_arms_rigged_para_cc0.glb")
OUT = os.path.join(ROOT, "blender", "viewmodel")
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

report = {"source": SRC, "objects": [], "armatures": [], "materials": [], "actions": []}

for ob in bpy.data.objects:
    entry = {
        "name": ob.name, "type": ob.type,
        "parent": ob.parent.name if ob.parent else None,
        "location": list(ob.location), "scale": list(ob.scale),
        "rotation_euler_deg": [math.degrees(a) for a in ob.rotation_euler],
        "modifiers": [(m.type, m.name) for m in ob.modifiers],
    }
    if ob.type == "MESH":
        me = ob.data
        entry.update({
            "verts": len(me.vertices), "polys": len(me.polygons),
            "tris": sum(len(p.vertices) - 2 for p in me.polygons),
            "uv_layers": [uv.name for uv in me.uv_layers],
            "vertex_groups": len(ob.vertex_groups),
            "materials": [m.name if m else None for m in me.materials],
            "dimensions": list(ob.dimensions),
        })
        coords = [ob.matrix_world @ v.co for v in me.vertices]
        if coords:
            entry["world_min"] = [min(c[i] for c in coords) for i in range(3)]
            entry["world_max"] = [max(c[i] for c in coords) for i in range(3)]
    report["objects"].append(entry)

for arm in bpy.data.armatures:
    bones = []
    for b in arm.bones:
        bones.append({
            "name": b.name, "parent": b.parent.name if b.parent else None,
            "head": [round(x, 4) for x in b.head_local],
            "tail": [round(x, 4) for x in b.tail_local],
            "len": round(b.length, 4),
            "use_deform": b.use_deform,
        })
    report["armatures"].append({"name": arm.name, "bone_count": len(bones), "bones": bones})

for m in bpy.data.materials:
    nodes = [n.type for n in m.node_tree.nodes] if m.use_nodes else []
    report["materials"].append({"name": m.name, "nodes": nodes, "blend_method": m.blend_method})

def action_fcurves(action):
    curves = []
    if hasattr(action, "fcurves"):
        curves.extend(action.fcurves)
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                curves.extend(bag.fcurves)
    return curves


for a in bpy.data.actions:
    fcs = action_fcurves(a)
    report["actions"].append({"name": a.name, "frame_range": list(a.frame_range),
                              "fcurves": len(fcs),
                              "bones": sorted({fc.data_path.split('"')[1] for fc in fcs if '"' in fc.data_path})[:12]})

with open(os.path.join(OUT, "00_probe.json"), "w") as f:
    json.dump(report, f, indent=2)

print(json.dumps({k: v for k, v in report.items() if k != "armatures"}, indent=2)[:6000])
for a in report["armatures"]:
    print("ARMATURE", a["name"], "bones", a["bone_count"])
    for b in a["bones"]:
        print("  ", b["name"], "parent=", b["parent"], "head", b["head"], "len", b["len"], "deform", b["use_deform"])
