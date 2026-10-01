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

def get_prim_data(prim):
    pos_acc_idx = prim['attributes']['POSITION']
    acc = gltf['accessors'][pos_acc_idx]
    bv = gltf['bufferViews'][acc['bufferView']]
    offset = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    count = acc['count']
    stride = bv.get('byteStride', 12)
    positions = []
    for i in range(count):
        p = struct.unpack_from('<3f', bin_data, offset + i * stride)
        positions.append(p)
    
    indices = []
    if 'indices' in prim:
        ind_acc = gltf['accessors'][prim['indices']]
        ind_bv = gltf['bufferViews'][ind_acc['bufferView']]
        ind_offset = ind_bv.get('byteOffset', 0) + ind_acc.get('byteOffset', 0)
        ind_count = ind_acc['count']
        c_type = ind_acc['componentType'] # 5123 = unsigned short, 5125 = unsigned int
        fmt = '<H' if c_type == 5123 else '<I'
        size = 2 if c_type == 5123 else 4
        for i in range(ind_count):
            idx = struct.unpack_from(fmt, bin_data, ind_offset + i * size)[0]
            indices.append(idx)
    return positions, indices

# Inspect Mesh 76 (roofingbasis)
pos, ind = get_prim_data(gltf['meshes'][76]['primitives'][0])
print(f"Mesh 76 has {len(pos)} vertices and {len(ind)//3} triangles.")
print("Distinct vertices of Mesh 76:")
for i, p in enumerate(pos):
    print(f"  v{i:2d}: X={p[0]:.4f}, Y={p[1]:.4f}, Z={p[2]:.4f}")

