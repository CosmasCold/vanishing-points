import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='public/objects/case01/lighthouse_FBX.fbx')

for obj in [bpy.data.objects['lighthouse_base'], bpy.data.objects['lighthouse _top']]:
    print(f"\n================= {obj.name} =================")
    mesh = obj.data
    print(f"Total polygons: {len(mesh.polygons)}")

bpy.ops.object.select_all(action='DESELECT')
base = bpy.data.objects['lighthouse_base']
base.select_set(True)
bpy.context.view_layer.objects.active = base
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.separate(type='LOOSE')
bpy.ops.object.mode_set(mode='OBJECT')

print(f"\nSeparated base into {len(bpy.context.selected_objects)} loose parts:")
for part in bpy.context.selected_objects:
    z_coords = [v.co.z for v in part.data.vertices]
    c = part.matrix_world.translation
    print(f"  Part: {part.name}, dims: {part.dimensions}, Z: [{min(z_coords):.2f}, {max(z_coords):.2f}], verts: {len(part.data.vertices)}")

bpy.ops.object.select_all(action='DESELECT')
top = bpy.data.objects['lighthouse _top']
top.select_set(True)
bpy.context.view_layer.objects.active = top
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.separate(type='LOOSE')
bpy.ops.object.mode_set(mode='OBJECT')

print(f"\nSeparated top into {len(bpy.context.selected_objects)} loose parts:")
for part in bpy.context.selected_objects:
    z_coords = [v.co.z for v in part.data.vertices]
    print(f"  Part: {part.name}, dims: {part.dimensions}, Z: [{min(z_coords):.2f}, {max(z_coords):.2f}], verts: {len(part.data.vertices)}")

