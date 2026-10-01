import bpy, sys, os, json, math
from mathutils import Vector

# Usage:
# blender --background "SOURCE.blend" --python convert-st-elmo-assets.py -- --output OUTPUT.glb --manifest MANIFEST.json --kind house

argv = sys.argv
if '--' not in argv:
    raise SystemExit('Missing -- arguments')
args = argv[argv.index('--') + 1:]
def arg(name, default=None):
    try: return args[args.index(name) + 1]
    except ValueError: return default

output = os.path.abspath(arg('--output'))
manifest_path = os.path.abspath(arg('--manifest'))
kind = arg('--kind', 'asset')

# Preserve the source scene, but make external textures portable where possible.
try:
    bpy.ops.file.pack_all()
except Exception:
    pass

# Delete non-mesh objects. The web scene supplies its own lighting/camera.
for obj in list(bpy.data.objects):
    if obj.type != 'MESH':
        bpy.data.objects.remove(obj, do_unlink=True)

meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not meshes:
    raise SystemExit('No mesh objects found in source blend')

# Apply object transforms so the GLB has predictable world-space geometry.
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    try:
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    except Exception:
        pass

# Compute world-space bounds and place the architectural asset on y=0,
# centered on x/z. This gives the React scene a stable insertion point.
mins = Vector((float('inf'), float('inf'), float('inf')))
maxs = Vector((float('-inf'), float('-inf'), float('-inf')))
for o in meshes:
    for corner in o.bound_box:
        p = o.matrix_world @ Vector(corner)
        mins.x = min(mins.x, p.x); mins.y = min(mins.y, p.y); mins.z = min(mins.z, p.z)
        maxs.x = max(maxs.x, p.x); maxs.y = max(maxs.y, p.y); maxs.z = max(maxs.z, p.z)
center_x = (mins.x + maxs.x) * 0.5
center_z = (mins.z + maxs.z) * 0.5
for o in meshes:
    o.location.x -= center_x
    o.location.z -= center_z
    o.location.y -= mins.y

# Mark likely architectural collision objects. This survives GLTF export as extras.
# We intentionally do not collide furniture, fixtures, glass, windows, doors, handles, etc.
COLLISION_WORDS = ('wall', 'stair', 'stairs', 'stairwell', 'floor', 'ceiling', 'outer', 'inner', 'foundation', 'roof')
IGNORE_WORDS = ('door', 'window', 'glass', 'handle', 'cupboard', 'cabinet', 'light', 'mirror', 'furniture', 'chair', 'table', 'bed', 'sofa', 'toilet', 'shower', 'sink', 'bathtub', 'lamp')
for o in meshes:
    n = o.name.lower()
    architectural = any(w in n for w in COLLISION_WORDS) and not any(w in n for w in IGNORE_WORDS)
    o['stElmoCollision'] = bool(architectural)
    o['stElmoAssetKind'] = kind

# Select everything and export GLB.
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
os.makedirs(os.path.dirname(output), exist_ok=True)
try:
    bpy.ops.export_scene.gltf(filepath=output, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_texcoords=True,
                              export_normals=True, export_materials='EXPORT',
                              export_cameras=False, export_lights=False)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=output, export_format='GLB', use_selection=True)

manifest = {
    'kind': kind,
    'source': bpy.data.filepath,
    'bounds': {
        'min': [0, 0, 0],
        'max': [maxs.x - center_x, maxs.y - mins.y, maxs.z - center_z],
        'size': [maxs.x - mins.x, maxs.y - mins.y, maxs.z - mins.z],
    },
    'meshCount': len(meshes),
    'collisionObjects': [o.name for o in meshes if o.get('stElmoCollision')],
}
with open(manifest_path, 'w', encoding='utf-8') as f:
    json.dump(manifest, f, indent=2)
print(json.dumps(manifest, indent=2))
