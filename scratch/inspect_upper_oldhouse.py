import struct
import json

with open('public/objects/case01/OldHouse.glb', 'rb') as f:
    magic, version, length = struct.unpack('<4sII', f.read(12))
    chunk_length, chunk_type = struct.unpack('<I4s', f.read(8))
    json_bytes = f.read(chunk_length)
    gltf = json.loads(json_bytes.decode('utf-8'))

# Let's inspect nodes and mesh names
nodes = gltf.get('nodes', [])
for i, n in enumerate(nodes):
    name = n.get('name', f'node_{i}')
    mesh_idx = n.get('mesh')
    trans = n.get('translation', [0, 0, 0])
    rot = n.get('rotation', [0, 0, 0, 1])
    scale = n.get('scale', [1, 1, 1])
    if mesh_idx is not None:
        mesh = gltf['meshes'][mesh_idx]
        mesh_name = mesh.get('name', '')
        # Check accessor bounds
        prims = mesh.get('primitives', [])
        for p in prims:
            pos_acc = gltf['accessors'][p['attributes']['POSITION']]
            min_y = pos_acc['min'][1]
            max_y = pos_acc['max'][1]
            if max_y > 0.1: # upper portion (roof, attic, dormers)
                print(f"Node {i:2d} ({name:30}): Mesh {mesh_idx} ({mesh_name:20}) Y=[{min_y:.3f}, {max_y:.3f}] X=[{pos_acc['min'][0]:.3f}, {pos_acc['max'][0]:.3f}] Z=[{pos_acc['min'][2]:.3f}, {pos_acc['max'][2]:.3f}]")

