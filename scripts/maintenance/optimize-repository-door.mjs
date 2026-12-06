import fs from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';

// Preserve the source GLB and append lossless replacement streams to its BIN.
// Only static frame primitives are changed; leaf nodes and animation stay intact.
const source = 'public/objects/repository/classic_wooden_double_door_-_4096px2.glb';
const target = 'public/objects/repository/classic_wooden_double_door_optimized.glb';
const input = fs.readFileSync(source);
if (input.toString('ascii', 0, 4) !== 'glTF' || input.readUInt32LE(4) !== 2) throw Error('Expected GLB 2');
const jsonLength = input.readUInt32LE(12);
const json = JSON.parse(input.toString('utf8', 20, 20 + jsonLength));
const binHeader = 20 + jsonLength;
if (input.toString('ascii', binHeader + 4, binHeader + 8) !== 'BIN\0') throw Error('Expected binary GLB');
const binary = input.subarray(binHeader + 8, binHeader + 8 + input.readUInt32LE(binHeader));
await MeshoptEncoder.ready;
let offset = binary.length;
const parts = [binary];
const append = (data, targetType) => {
  const pad = (4 - offset % 4) % 4;
  if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
  const view = json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target: targetType }) - 1;
  parts.push(data); offset += data.length;
  return view;
};
const readAccessor = index => {
  const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView];
  if (accessor.sparse || view.buffer !== 0) throw Error('Unsupported accessor');
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
  const bytes = { 5126: 4, 5125: 4, 5123: 2 }[accessor.componentType];
  if (!width || !bytes) throw Error('Unsupported accessor format');
  if (view.byteStride && view.byteStride !== width * bytes) throw Error('Interleaved accessor');
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  return { accessor, width, bytes, data: binary.subarray(start, start + accessor.count * width * bytes) };
};
const stats = [];
for (const mesh of json.meshes) {
  if (mesh.name !== 'EntranceDoorsFrame_EntranceDoorsMain_MTL_0') continue;
  const primitive = mesh.primitives[0];
  if (mesh.primitives.length !== 1 || primitive.mode !== 4 || primitive.targets) throw Error('Unexpected frame primitive');
  const attributes = Object.entries(primitive.attributes).map(([name, index]) => [name, readAccessor(index)]);
  const position = attributes.find(([name]) => name === 'POSITION')[1];
  const indices = readAccessor(primitive.indices);
  if (indices.accessor.componentType !== 5125 || position.accessor.componentType !== 5126) throw Error('Unexpected frame format');
  const split = (position.accessor.min[0] + position.accessor.max[0]) / 2;
  const buckets = [[], []];
  for (let i = 0; i < indices.accessor.count; i += 3) {
    const ids = [0, 1, 2].map(n => indices.data.readUInt32LE((i + n) * 4));
    const x = ids.reduce((sum, id) => sum + position.data.readFloatLE(id * position.width * 4), 0) / 3;
    buckets[x < split ? 0 : 1].push(...ids);
  }
  let newVertices = 0;
  const replacement = [];
  for (const bucket of buckets) {
    if (!bucket.length) continue;
    const unique = new Map(), oldVertices = [], remapped = new Uint32Array(bucket.length);
    for (let i = 0; i < bucket.length; i++) {
      const old = bucket[i];
      const key = attributes.map(([, a]) => a.data.subarray(old * a.width * a.bytes, (old + 1) * a.width * a.bytes).toString('base64')).join('/');
      let id = unique.get(key);
      if (id === undefined) { id = oldVertices.length; unique.set(key, id); oldVertices.push(old); }
      remapped[i] = id;
    }
    const [remap, count] = MeshoptEncoder.reorderMesh(remapped, true, false);
    if (count !== oldVertices.length) throw Error('Vertex remap mismatch');
    newVertices += count;
    const newAttributes = {};
    for (const [name, a] of attributes) {
      const stride = a.width * a.bytes, data = Buffer.alloc(count * stride);
      oldVertices.forEach((old, id) => a.data.copy(data, remap[id] * stride, old * stride, (old + 1) * stride));
      const accessor = { ...a.accessor, bufferView: append(data, 34962), byteOffset: 0, count };
      if (name === 'POSITION') {
        accessor.min = [Infinity, Infinity, Infinity]; accessor.max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < count; i++) for (let axis = 0; axis < 3; axis++) {
          const v = data.readFloatLE(i * stride + axis * 4);
          accessor.min[axis] = Math.min(accessor.min[axis], v); accessor.max[axis] = Math.max(accessor.max[axis], v);
        }
      }
      newAttributes[name] = json.accessors.push(accessor) - 1;
    }
    const data = Buffer.alloc(remapped.length * 4);
    remapped.forEach((v, i) => data.writeUInt32LE(v, i * 4));
    const accessor = json.accessors.push({ bufferView: append(data, 34963), componentType: 5125, count: remapped.length, type: 'SCALAR' }) - 1;
    replacement.push({ ...primitive, attributes: newAttributes, indices: accessor });
  }
  mesh.primitives = replacement;
  stats.push({ originalVertices: position.accessor.count, optimizedVertices: newVertices, triangles: indices.accessor.count / 3, draws: replacement.length });
}
if (stats.length !== 3) throw Error(`Expected three frame meshes, found ${stats.length}`);
const bin = Buffer.concat(parts);
json.buffers[0].byteLength = bin.length;
let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 0x20)]);
const h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + j.length + 8 + bin.length, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16);
const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length); bh.write('BIN\0', 4);
const output = Buffer.concat([h, j, bh, bin]);
fs.writeFileSync(target, output);
console.log(JSON.stringify({ sourceBytes: input.length, outputBytes: output.length, meshes: stats }, null, 2));
