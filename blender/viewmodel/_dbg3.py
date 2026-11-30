import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "03_hands.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
print("ARM scale", arm.scale[:], "matrix", [round(x,3) for x in arm.matrix_world.to_translation()])
print("hand_l head_local", arm.data.bones["hand_l"].head_local[:])
h = bpy.data.objects["Hand_L"]
print("mesh bbox", [round(x,3) for x in h.dimensions])
lo, hi = V.eval_bounds(h)
print("eval bbox", [round(x,3) for x in lo], [round(x,3) for x in hi])
