import bpy, os, json, math
from mathutils import Vector, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "reality_scan_3d_male_character.glb"))
bpy.context.view_layer.update()
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]

for n in ["CC_Base_Hip_02", "CC_Base_L_Clavicle_049", "CC_Base_L_Upperarm_050",
          "CC_Base_L_Forearm_051", "CC_Base_L_Hand_055", "CC_Base_L_Thigh_04"]:
    pb = arm.pose.bones[n]
    print("REST", n, "head", [round(v, 3) for v in pb.head], "tail", [round(v, 3) for v in pb.tail],
          "mloc", [round(v, 3) for v in pb.bone.matrix_local.translation])

# Rotate the left upper arm and see where the hand ends up.
hand = arm.pose.bones["CC_Base_L_Hand_055"]
before = [round(v, 3) for v in (arm.matrix_world @ hand.head)]
up = arm.pose.bones["CC_Base_L_Upperarm_050"]
up.rotation_mode = "QUATERNION"
up.rotation_quaternion = Euler((0, 0, math.radians(45))).to_quaternion()
bpy.context.view_layer.update()
after = [round(v, 3) for v in (arm.matrix_world @ hand.head)]
print("HAND_BEFORE", before, "HAND_AFTER_Z45", after)

# Quick render to see the rest pose.
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.render.resolution_x = 480
scene.render.resolution_y = 640
scene.render.film_transparent = False
cam_data = bpy.data.cameras.new("probe")
cam = bpy.data.objects.new("probe", cam_data)
scene.collection.objects.link(cam)
cam.location = (0, -5, 1.0)
cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam
scene.render.filepath = os.path.join(ROOT, "artifacts", "captures", "probe-rest.png")
bpy.ops.render.render(write_still=True)
print("RENDERED", scene.render.filepath)
