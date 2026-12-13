"""Renders frames of the exported animated GLB for a quick visual check."""
import bpy, os, math, sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
src = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.join(ROOT, "public", "models", "male_character_animated.glb")
tag = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else "anim"
frames = [int(v) for v in (sys.argv[sys.argv.index("--") + 3].split(",") if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 3 else ["1", "30", "60", "90"])]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src, guess_original_bind_pose=False)
bpy.context.view_layer.update()
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
clip_name = sys.argv[sys.argv.index("--") + 4] if len(sys.argv) > sys.argv.index("--") + 4 else None
action = bpy.data.actions.get(clip_name) if clip_name else None
if action is None:
    for track in arm.animation_data.nla_tracks:
        for strip in track.strips:
            if strip.action:
                action = strip.action
                break
        if action:
            break
if action is None and bpy.data.actions:
    action = bpy.data.actions[0]
arm.animation_data.action = action
if getattr(action, "slots", None):
    arm.animation_data.action_slot = action.slots[0]
print("USING_ACTION", action.name, list(action.frame_range))

scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "TEXTURE"
scene.render.resolution_x = 540
scene.render.resolution_y = 720
scene.render.film_transparent = False

cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0, 0, 0.95))
for i, f in enumerate(frames):
    scene.frame_set(f)
    angle = math.radians(-35 + i * 20)
    dist = 3.4
    cam.location = (math.sin(angle) * dist, -math.cos(angle) * dist, 1.15)
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(ROOT, "artifacts", "captures", f"{tag}-f{f}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath)
