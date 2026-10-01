import bpy
import mathutils

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='public/objects/case01/lighthouse_FBX.fbx')

print("=== CHECKING VERTICES & EXTENTS ===")
for obj_name in ['lighthouse_base', 'lighthouse _top']:
    obj = bpy.data.objects[obj_name]
    print(f"\nObject: {obj.name}")
    # find any planar faces, or clusters of vertices, or openings
    # Let's inspect Z heights and X,Y distribution
    verts = [v.co for v in obj.data.vertices]
    min_z = min(v.z for v in verts)
    max_z = max(v.z for v in verts)
    print(f"  Z range: {min_z:.3f} to {max_z:.3f}")
    
    # Check if there are door-like rectangular vertex arrangements or openings
    # Let's check polygons with 4 vertices that are vertical
    vertical_quads = []
    for poly in obj.data.polygons:
        if len(poly.vertices) == 4:
            normal = poly.normal
            if abs(normal.z) < 0.2: # vertical face
                center = poly.center
                vertical_quads.append((center, normal, poly))
    print(f"  Vertical quads count: {len(vertical_quads)}")

# Let's print out distinct features/materials or UV layouts
for img_path in ['public/objects/case01/lighthouse_textures/base_basecolor.png', 
                'public/objects/case01/lighthouse_textures/top_basecolor.png']:
    print(f"Texture path exists: {img_path}")

