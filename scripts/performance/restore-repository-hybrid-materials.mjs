import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

// Blender owns only the added irradiance UVs. Retain the exported authored PBR
// descriptions and encoded images byte-for-byte instead of round-tripping them
// through another material system / image encoder.
const directory = resolve(process.argv[2] ?? 'artifacts/captures/archive-repository-hybrid');
function read(name) {
  const bytes = readFileSync(join(directory, name)), length = bytes.readUInt32LE(12);
  return { json: JSON.parse(bytes.toString('utf8', 20, 20 + length)), bin: bytes.subarray(28 + length) };
}
const source = read('source.glb'), baked = read('baked.glb'), output = baked.json;
const chunks = [], views = []; let offset = 0;
function append(bytes, metadata = {}) {
  const view = views.length;
  views.push({ ...metadata, buffer: 0, byteOffset: offset, byteLength: bytes.length });
  chunks.push(bytes); offset += bytes.length;
  const padding = (4 - offset % 4) % 4;
  if (padding) { chunks.push(Buffer.alloc(padding)); offset += padding; }
  return view;
}
const remap = new Map();
function geometryView(index) {
  if (!remap.has(index)) {
    const view = output.bufferViews[index], { byteOffset = 0, byteLength, ...metadata } = view;
    remap.set(index, append(baked.bin.subarray(byteOffset, byteOffset + byteLength), metadata));
  }
  return remap.get(index);
}
for (const accessor of output.accessors) {
  if (accessor.bufferView !== undefined) accessor.bufferView = geometryView(accessor.bufferView);
  if (accessor.sparse) for (const field of ['indices', 'values']) accessor.sparse[field].bufferView = geometryView(accessor.sparse[field].bufferView);
}
const receivers = new Map(source.json.nodes.filter(node => node.mesh !== undefined).map(node => [node.name, source.json.meshes[node.mesh]]));
for (const node of output.nodes.filter(node => node.mesh !== undefined)) {
  const original = receivers.get(node.extras?.prototypeId ?? node.name), mesh = output.meshes[node.mesh];
  if (!original || mesh.primitives.length !== original.primitives.length) throw new Error(`Authored material slots changed: ${node.name}`);
  mesh.primitives.forEach((primitive, index) => { primitive.material = original.primitives[index].material; });
}
output.materials = source.json.materials;
output.textures = source.json.textures;
output.samplers = source.json.samplers;
output.images = source.json.images.map(image => {
  if (image.bufferView === undefined) throw new Error('Expected embedded authored texture');
  const view = source.json.bufferViews[image.bufferView], start = view.byteOffset ?? 0;
  return { ...image, bufferView: append(source.bin.subarray(start, start + view.byteLength)) };
});
output.extensionsUsed = [...new Set([...(output.extensionsUsed ?? []), ...(source.json.extensionsUsed ?? [])])];
output.extensionsRequired = [...new Set([...(output.extensionsRequired ?? []), ...(source.json.extensionsRequired ?? [])])];
output.bufferViews = views;
output.buffers = [{ byteLength: offset }];
const json = Buffer.from(JSON.stringify(output)), jsonPadding = Buffer.alloc((4 - json.length % 4) % 4, 32);
const jsonHeader = Buffer.alloc(8); jsonHeader.writeUInt32LE(json.length + jsonPadding.length); jsonHeader.writeUInt32LE(0x4e4f534a, 4);
const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(offset); binHeader.writeUInt32LE(0x004e4942, 4);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + jsonPadding.length + 8 + offset, 8);
writeFileSync(join(directory, 'baked.glb'), Buffer.concat([header, jsonHeader, json, jsonPadding, binHeader, ...chunks]));
console.log(JSON.stringify({ authoredMaterials: output.materials.length, authoredImages: output.images.length, bytes: header.readUInt32LE(8) }));
