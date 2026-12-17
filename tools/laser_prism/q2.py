import bpy
bpy.ops.wm.open_mainfile(filepath="laser_prism_master.blend")
for n in ["Grip_L","Display_Recess","Horizontal_Knob_Body","Horizontal_Knob_Cap","Reflector_Facet_0" if False else "Corner_Cube_Reflector"]:
    o=bpy.data.objects[n]
    print(n, "loc", tuple(round(v,3) for v in o.location), "world", tuple(round(v,3) for v in o.matrix_world.translation))
