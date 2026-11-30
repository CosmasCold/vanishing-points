"""Render one representative frame per animation clip from the eye."""
import bpy, os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "30_animated.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
scene = V.setup_render(res=1024, samples=32)
scene.render.resolution_y = 576
cam = V.make_camera(scene, 30)
cam.location = (0, 0, 0)
cam.rotation_euler = (math.radians(-9.0), 0, 0)
scene.camera = cam
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.02, 0.024, 0.03, 1)
V.add_area(scene, "practical", (0.16, -0.02, -0.55), 7, 0.3, (1.0, 0.85, 0.64), (0.05, -0.2, -0.45))
V.add_area(scene, "rim", (0.55, 0.28, 0.12), 6, 0.5, (0.55, 0.7, 0.95), (0.0, -0.2, -0.4))
V.add_area(scene, "fill", (-0.5, -0.3, -0.2), 2.0, 0.7, (0.6, 0.72, 0.9), (0.0, -0.2, -0.4))

shots = {
    "VP_Idle_Relaxed": 30,
    "VP_Walk_Arms": 11,
    "VP_Flashlight_Hold": 45,
    "VP_Flashlight_Raise": 20,
    "VP_Lantern_Hold": 40,
    "VP_Reach_Interact": 24,
    "VP_Grasp_Release": 18,
}
for name, frame in shots.items():
    action = bpy.data.actions[name]
    ad = arm.animation_data
    ad.action = action
    if action.slots:
        ad.action_slot = action.slots[0]
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    scene.render.filepath = os.path.join(V.RENDERS, f"clip_{name}.png")
    bpy.ops.render.render(write_still=True)
    V.log("rendered", name)
