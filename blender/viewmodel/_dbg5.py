import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "03_hands.blend"))
h = bpy.data.objects["Hand_L"]
lo, hi = V.eval_bounds(h)
print("hand dims", [round(x,3) for x in h.dimensions], "world", [round(x,3) for x in lo], [round(x,3) for x in hi])
print("bone hand_l", bpy.data.objects["VP_Arms_Rig"].data.bones["hand_l"].head_local[:])
