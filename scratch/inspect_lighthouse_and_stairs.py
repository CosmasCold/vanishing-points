import bpy
import os

print("="*60)
print("INSPECTING SPIRAL STAIRCASE BLEND")
print("="*60)
blend_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend"
bpy.ops.wm.open_mainfile(filepath=blend_path)

for obj in bpy.data.objects:
    print(f"\nObject: {obj.name}, type: {obj.type}, parent: {obj.parent.name if obj.parent else None}")
    print(f"  loc: {obj.location}, rot_euler: {obj.rotation_euler}, scale: {obj.scale}")
    if obj.type == 'MESH':
        dims = obj.dimensions
        bbox = [list(corner) for corner in obj.bound_box]
        min_z = min(c[2] for c in bbox)
        max_z = max(c[2] for c in bbox)
        min_x = min(c[0] for c in bbox)
        max_x = max(c[0] for c in bbox)
        min_y = min(c[1] for c in bbox)
        max_y = max(c[1] for c in bbox)
        print(f"  dims: {dims}")
        print(f"  local bbox X: [{min_x:.3f}, {max_x:.3f}], Y: [{min_y:.3f}, {max_y:.3f}], Z: [{min_z:.3f}, {max_z:.3f}]")
        print(f"  materials: {[slot.material.name if slot.material else None for slot in obj.material_slots]}")
        print(f"  verts: {len(obj.data.vertices)}, polygons: {len(obj.data.polygons)}")

print("\n" + "="*60)
print("INSPECTING LIGHTHOUSE FBX")
print("="*60)
# Start fresh scene
bpy.ops.wm.read_factory_settings(use_empty=True)
fbx_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\lighthouse_FBX.fbx"
bpy.ops.import_scene.fbx(filepath=fbx_path)

for obj in bpy.data.objects:
    print(f"\nFBX Object: {obj.name}, type: {obj.type}, parent: {obj.parent.name if obj.parent else None}")
    print(f"  loc: {obj.location}, rot_euler: {obj.rotation_euler}, scale: {obj.scale}")
    if obj.type == 'MESH':
        dims = obj.dimensions
        bbox = [list(corner) for corner in obj.bound_box]
        min_z = min(c[2] for c in bbox)
        max_z = max(c[2] for c in bbox)
        min_x = min(c[0] for c in bbox)
        max_x = max(c[0] for c in bbox)
        min_y = min(c[1] for c in bbox)
        max_y = max(c[1] for c in bbox)
        print(f"  dims: {dims}")
        print(f"  local bbox X: [{min_x:.3f}, {max_x:.3f}], Y: [{min_y:.3f}, {max_y:.3f}], Z: [{min_z:.3f}, {max_z:.3f}]")
        print(f"  materials: {[slot.material.name if slot.material else None for slot in obj.material_slots]}")
        print(f"  verts: {len(obj.data.vertices)}, polygons: {len(obj.data.polygons)}")


