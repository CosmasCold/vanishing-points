import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
V.clear_scene(); arm, body = V.import_source()
V.normalize_units(arm, body, 0.1)
bpy.context.view_layer.update()
lo, hi = V.eval_bounds(body)
print("updated bounds", lo[:], hi[:])
print("pose bone matrix", arm.pose.bones["hand.L"].head[:])
