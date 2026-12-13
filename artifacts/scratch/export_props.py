import bpy
props = bpy.ops.export_scene.gltf.get_rna_type().properties
keys = sorted(p.identifier for p in props)
print("ANIM_PROPS", [k for k in keys if "anim" in k or "nla" in k or "sampl" in k or "force" in k or "rest" in k or "def_bone" in k])
