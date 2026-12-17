import bpy
bpy.ops.wm.open_mainfile(filepath="laser_prism_master.blend")
o=bpy.data.objects["Grip_L"]
print("loc", o.location)
print("matrix", o.matrix_world.translation)
print("parent", o.parent)
print("users", o.users_collection)
