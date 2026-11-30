"""Probe the project's MetaHuman FBX: arm bone names, mesh split, weights."""
import bpy, os, sys, json
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

V.clear_scene()
src = os.path.join(V.ROOT, "public", "models", "invone_fbx", "InvOne_FullBody.fbx")
bpy.ops.import_scene.fbx(filepath=src)

report = {"meshes": [], "armature": None}
arm = None
for ob in bpy.data.objects:
    if ob.type == "ARMATURE":
        arm = ob
    if ob.type == "MESH":
        report["meshes"].append({
            "name": ob.name, "verts": len(ob.data.vertices),
            "polys": len(ob.data.polygons),
            "groups": [g.name for g in ob.vertex_groups],
            "materials": [m.name if m else None for m in ob.data.materials],
            "parent": ob.parent.name if ob.parent else None,
        })

bones = []
for b in arm.data.bones:
    bones.append({"name": b.name, "parent": b.parent.name if b.parent else None,
                  "head": [round(x, 3) for x in b.head_local],
                  "tail": [round(x, 3) for x in b.tail_local]})
report["armature"] = {"name": arm.name, "bones": len(bones), "list": bones}

with open(os.path.join(V.VM_DIR, "02_metahuman.json"), "w") as f:
    json.dump(report, f, indent=2)

print("MESHES:")
for m in report["meshes"]:
    print(" ", m["name"], m["verts"], "verts", m["polys"], "polys", "groups", len(m["groups"]), "mats", m["materials"])
print("ARM", arm.name, len(bones), "bones")
for b in bones:
    print("  BONE", b["name"], "|", b["parent"], "|", b["head"], "->", b["tail"])
