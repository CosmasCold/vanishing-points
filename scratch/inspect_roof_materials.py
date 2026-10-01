import struct
import json

with open('public/objects/case01/OldHouse.glb', 'rb') as f:
    magic, version, length = struct.unpack('<4sII', f.read(12))
    chunk_length, chunk_type = struct.unpack('<I4s', f.read(8))
    json_bytes = f.read(chunk_length)
    gltf = json.loads(json_bytes.decode('utf-8'))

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

# Print materials
materials = gltf.get('materials', [])
for i, m in enumerate(materials):
    print(f"Mat {i}: {m.get('name', 'no-name')}")

# For each node with a mesh, print material name and bounds
for i, node in enumerate(gltf.get('nodes', [])):
    m_idx = node.get('mesh')
    if m_idx is not None:
        mesh = gltf['meshes'][m_idx]
        for p in mesh.get('primitives', []):
            mat_idx = p.get('material', -1)
            mat_name = materials[mat_idx].get('name', '') if mat_idx >= 0 else 'none'
            pts = get_positions(m_idx)
            max_y = max(pt[1] for pt in pts)
            if max_y > 0.3 and ('roof' in mat_name.lower() or 'wall' in mat_name.lower() or 'house' in mat_name.lower() or len(pts) > 100):
                min_x = min(pt[0] for pt in pts)
                max_x = max(pt[0] for pt in pts)
                min_y = min(pt[1] for pt in pts)
                min_z = min(pt[2] for pt in pts)
                max_z = max(pt[2] for pt in pts)
                print(f"Node {i:3d} ({node.get('name','')}): Mesh {m_idx} ({mesh.get('name','')}) Mat: {mat_name:20} pts: {len(pts):4d} X=[{min_x:.3f}, {max_x:.3f}] Y=[{min_y:.3f}, {max_y:.3f}] Z=[{min_z:.3f}, {max_z:.3f}]")

