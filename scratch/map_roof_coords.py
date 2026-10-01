import struct
import json

with open('public/objects/case01/OldHouse.glb', 'rb') as f:
    magic, version, length = struct.unpack('<4sII', f.read(12))
    chunk_length, chunk_type = struct.unpack('<I4s', f.read(8))
    json_bytes = f.read(chunk_length)
    gltf = json.loads(json_bytes.decode('utf-8'))

# Let's inspect the meshes that define the roof:
# Node 107 (Mesh 52): Y=[0.182, 0.911] X=[-0.363, 0.614] Z=[-0.417, 0.650]
# Node 404 (Mesh 203): Y=[0.523, 0.902] X=[-0.065, 0.259] Z=[-0.064, 0.303]
# Node 150 (Mesh 76): Y=[-0.101, 0.345] X=[-0.573, 0.618] Z=[-0.625, 0.660]
# Let's read the binary buffer to get actual vertex positions of Mesh 52 and Mesh 76 and Mesh 203!

f_bin_offset = 12 + 8 + chunk_length + 8
with open('public/objects/case01/OldHouse.glb', 'rb') as f:
    f.seek(f_bin_offset)
    bin_data = f.read()

def get_positions(mesh_idx):
    mesh = gltf['meshes'][mesh_idx]
    all_pos = []
    for prim in mesh.get('primitives', []):
        pos_acc_idx = prim['attributes']['POSITION']
        acc = gltf['accessors'][pos_acc_idx]
        bv = gltf['bufferViews'][acc['bufferView']]
        offset = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
        count = acc['count']
        stride = bv.get('byteStride', 12)
        for i in range(count):
            p = struct.unpack_from('<3f', bin_data, offset + i * stride)
            all_pos.append(p)
    return all_pos

print("Roof meshes analysis:")
for m_idx in [52, 76, 203, 38, 39, 44, 45, 46]:
    if m_idx < len(gltf['meshes']):
        pts = get_positions(m_idx)
        min_x = min(p[0] for p in pts)
        max_x = max(p[0] for p in pts)
        min_y = min(p[1] for p in pts)
        max_y = max(p[1] for p in pts)
        min_z = min(p[2] for p in pts)
        max_z = max(p[2] for p in pts)
        print(f"Mesh {m_idx:3d} ({len(pts)} pts): X=[{min_x:.3f}, {max_x:.3f}] Y=[{min_y:.3f}, {max_y:.3f}] Z=[{min_z:.3f}, {max_z:.3f}]")

