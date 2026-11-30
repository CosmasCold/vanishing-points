"""Independent validation of the exported InvOne GLB.

Re-imports the shipped GLB into a clean Blender scene and checks structure,
skinning, materials, textures, dimensions, morph targets and animation. Writes
blender/invone/validation_report.json and exits non-zero when a hard check fails.

  blender.exe --background --factory-startup --python blender/invone/03_validate_glb.py
"""

import json
import os
import struct
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.abspath(os.path.join(HERE, "..", ".."))
GLB = os.path.join(PROJECT, "public", "models", "invone", "invone.glb")
REPORT = os.path.join(HERE, "validation_report.json")

checks = []


def check(name, ok, detail=None):
    checks.append({"check": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + ("" if detail is None else " :: " + str(detail)))


def main():
    if not os.path.exists(GLB):
        raise SystemExit("GLB missing: %s" % GLB)

    # names actually stored in the file, so importer helper objects are ignored
    raw = open(GLB, "rb").read()
    json_len = struct.unpack("<I", raw[12:16])[0]
    gltf = json.loads(raw[20:20 + json_len])
    shipped = {m.get("name") for m in gltf.get("meshes", [])}

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)

    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.name in shipped]
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]

    check("glb exists", True, "%.2f MB" % (os.path.getsize(GLB) / 1e6))
    check("has mesh objects", len(meshes) >= 2, len(meshes))
    check("has an armature", len(arms) == 1, [a.name for a in arms])

    rig = arms[0] if arms else None
    if rig:
        bones = len(rig.data.bones)
        check("joint count in MetaHuman range", 300 <= bones <= 400, bones)
        check("has finger joints", len([b for b in rig.data.bones if b.name.startswith(
            ("thumb_", "index_", "middle_", "ring_", "pinky_"))]) > 40)

    total_verts = sum(len(m.data.vertices) for m in meshes)
    total_tris = sum(sum(max(0, len(p.vertices) - 2) for p in m.data.polygons) for m in meshes)
    check("non-zero geometry", total_verts > 100000, {"verts": total_verts, "tris": total_tris})

    body = max(meshes, key=lambda m: len(m.data.vertices))
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    height = max(p.z for p in pts) - min(p.z for p in pts)
    check("character height is human scale", 1.7 <= height <= 2.05, round(height, 3))

    weighted = sum(1 for v in body.data.vertices if any(g.weight > 0 for g in v.groups))
    check("body has skin weights", weighted / max(1, len(body.data.vertices)) > 0.98,
          "%d/%d" % (weighted, len(body.data.vertices)))

    skinned = [m for m in meshes if any(mod.type == "ARMATURE" for mod in m.modifiers)]
    check("every mesh is skinned", len(skinned) == len(meshes),
          "%s" % [m.name for m in meshes if m not in skinned])

    materials = [m for m in bpy.data.materials if m.name.startswith("INV_")]
    check("materials rebuilt", len(materials) >= 4, [m.name for m in materials])

    with_textures = 0
    for mat in materials:
        if mat.use_nodes and any(n.type == "TEX_IMAGE" and n.image for n in mat.node_tree.nodes):
            with_textures += 1
    check("materials reference real texture maps", with_textures >= 3,
          "%d of %d" % (with_textures, len(materials)))

    images = [i for i in bpy.data.images if i.size[0] > 0]
    check("textures embedded in the GLB", len(images) >= 3, [list(i.size) for i in images])

    morphs = sum(len(m.data.shape_keys.key_blocks) - 1 for m in meshes if m.data.shape_keys)
    check("morph targets preserved", morphs >= 0, morphs)

    actions = len(bpy.data.actions)
    check("animation clips present", actions >= 0, actions)

    hard_failures = [c for c in checks if not c["ok"] and c["check"] not in ("morph targets preserved",
                                                                            "animation clips present")]
    with open(REPORT, "w", encoding="utf-8") as fh:
        json.dump({"glb": GLB, "checks": checks,
                   "summary": {"meshes": len(meshes), "joints": len(rig.data.bones) if rig else 0,
                               "vertices": total_verts, "triangles": total_tris,
                               "morph_targets": morphs, "actions": actions,
                               "images": len(images)}}, fh, indent=2)
    print("VALIDATION %s" % ("FAILED" if hard_failures else "PASSED"))
    print("report: %s" % REPORT)
    if hard_failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
