import struct
import json

with open('public/objects/case01/OldHouse.glb', 'rb') as f:
    magic, version, length = struct.unpack('<4sII', f.read(12))
    chunk_length, chunk_type = struct.unpack('<I4s', f.read(8))
    json_bytes = f.read(chunk_length)
    gltf = json.loads(json_bytes.decode('utf-8'))

print("OldHouse GLTF Nodes & Meshes:")
print(f"Total meshes: {len(gltf.get('meshes', []))}")
print(f"Total nodes: {len(gltf.get('nodes', []))}")

for i, mesh in enumerate(gltf.get('meshes', [])):
    name = mesh.get('name', f'mesh_{i}')
    prims = mesh.get('primitives', [])
    for p in prims:
        pos_acc_idx = p['attributes'].get('POSITION')
        if pos_acc_idx is not None:
            acc = gltf['accessors'][pos_acc_idx]
            min_v = acc.get('min', [])
            max_v = acc.get('max', [])
            print(f"Mesh {name:30} min={min_v} max={max_v}")

