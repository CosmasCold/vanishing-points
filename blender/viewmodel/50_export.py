"""Export the validated viewmodel to a self-contained GLB."""
import bpy, os, sys, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "30_animated.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]

# NLA export mode emits one animation per track; muted tracks are skipped.
arm.animation_data.action = None
for track in arm.animation_data.nla_tracks:
    track.mute = False

# Pack textures so the GLB is self-contained.
for img in bpy.data.images:
    if img.source == "FILE" and not img.packed_file:
        try:
            img.pack()
        except RuntimeError:
            pass

# Vertex colours were only a baking input; the redness now lives in the texture.
for ob in bpy.data.objects:
    if ob.type == "MESH":
        for attr in list(ob.data.color_attributes):
            ob.data.color_attributes.remove(attr)

for ob in bpy.data.objects:
    ob.select_set(ob.type in {"ARMATURE", "MESH"})
bpy.context.view_layer.objects.active = arm

out = os.path.join(V.ROOT, "public", "models", "viewmodel", "vp_arms_rigged.glb")
os.makedirs(os.path.dirname(out), exist_ok=True)

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_image_quality=88,
    export_vertex_color="NONE",
    export_skins=True,
    export_influence_nb=4,
    export_all_influences=False,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_nla_strips_merged_animation_name="VP_All",
    export_frame_range=False,
    export_force_sampling=True,
    export_optimize_animation_size=True,
    export_bake_animation=False,
    export_cameras=False,
    export_lights=False,
)
V.log("exported", out, os.path.getsize(out), "bytes")
print("SIZE", os.path.getsize(out))
