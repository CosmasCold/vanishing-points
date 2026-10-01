import struct
import json

with open('public/objects/case01/OldHouse.glb', 'rb') as f:
    magic, version, length = struct.unpack('<4sII', f.read(12))
    chunk_length, chunk_type = struct.unpack('<I4s', f.read(8))
    json_bytes = f.read(chunk_length)
    gltf = json.loads(json_bytes.decode('utf-8'))

# Compute overall sourceBounds:
min_all = [float('inf'), float('inf'), float('inf')]
max_all = [float('-inf'), float('-inf'), float('-inf')]

mesh_boxes = []

for i, mesh in enumerate(gltf.get('meshes', [])):
    name = mesh.get('name', f'mesh_{i}')
    prims = mesh.get('primitives', [])
    for p in prims:
        pos_acc_idx = p['attributes'].get('POSITION')
        if pos_acc_idx is not None:
            acc = gltf['accessors'][pos_acc_idx]
            min_v = acc.get('min', [])
            max_v = acc.get('max', [])
            for c in range(3):
                min_all[c] = min(min_all[c], min_v[c])
                max_all[c] = max(max_all[c], max_v[c])
            mesh_boxes.append((name, min_v, max_v))

sourceSize = [max_all[c] - min_all[c] for c in range(3)]
sourceCenter = [(max_all[c] + min_all[c]) / 2.0 for c in range(3)]
scale = 13.2 / sourceSize[0]

print(f"OldHouse raw bounds: min={min_all}, max={max_all}")
print(f"sourceSize={sourceSize}, sourceCenter={sourceCenter}")
print(f"scale={scale}")

# Transformation to world coords:
# In KeeperHouse.tsx:
# clone.position.set(-sourceCenter.x, -sourceBounds.min.y, -sourceCenter.z)
# clone.scale.setScalar(scale)
# Then primitive has: position = [0, HOUSE_Y_OFFSET, -1] = [0, 9.936, -1]
# Wait, let's verify if KeeperHouse is at [0, 9.936, -1] in the exterior scene!
# BUT wait! Where is the interior?
# In KeeperHouseInterior.tsx:
# Ground floor: Y = 0.60 to 3.65
# Second floor: Y = 3.80 to 6.90
# X in [-5.50, 4.60] (span 10.1m)
# Z in [-7.20, 5.60] (span 12.8m)

# Let's see how the interior aligns with the exterior!
print(f"\nInterior coordinates in KeeperHouseInterior.tsx:")
print(f"Ground floor: Y=0.60 to 3.65")
print(f"Second floor: Y=3.80 to 6.90")
print(f"Ceiling: Y=6.90m")
print(f"X span: -5.50 to 4.60 (West Wing: -5.50 to -0.75, East Wing: 0.70 to 4.60)")
print(f"Z span: -7.20 to 5.60 (South Facade: 5.60, North Facade: -7.20)")

