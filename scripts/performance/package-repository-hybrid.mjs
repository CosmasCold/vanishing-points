import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

// Package the derived export, not authored assets. Keep the unmodified bake as
// a reference. Every decoded RGBA texel must match before shipping a lossless
// WebP image; if encoding cannot preserve it, retain the original image.
const directory = resolve(process.argv[2] ?? 'artifacts/captures/archive-repository-hybrid/connected-v2');
const input = readFileSync(join(directory, 'baked.glb')), jsonLength = input.readUInt32LE(12);
const json = JSON.parse(input.toString('utf8', 20, 20 + jsonLength)), binary = input.subarray(28 + jsonLength);
// Standardize the derived vertex layout for production batching. Keep every UV
// set referenced by an authored material, plus the bake atlas. Unused export
// UV sets cannot affect any material and need not be uploaded or shipped.
const overlays = new Set(JSON.parse(readFileSync(join(directory, 'manifest.json'))).liveOverlays.map(item => item.id));
let removedUvAttributes = 0;
for (const node of json.nodes) {
  if (node.mesh === undefined || overlays.has(node.extras?.prototypeId ?? node.name)) continue;
  for (const primitive of json.meshes[node.mesh].primitives) {
    const used = new Set([0]);
    if (node.extras?.prototypeLightmap) used.add(node.extras.prototypeLightmapChannel);
    const visit = value => {
      if (!value || typeof value !== 'object') return;
      if ('index' in value) used.add(value.texCoord ?? 0);
      if ('texCoord' in value) used.add(value.texCoord);
      Object.values(value).forEach(visit);
    };
    visit(json.materials[primitive.material]);
    for (const semantic of Object.keys(primitive.attributes)) {
      if (semantic.startsWith('TEXCOORD_') && !used.has(Number(semantic.slice(9)))) {
        delete primitive.attributes[semantic]; removedUvAttributes++;
      }
    }
  }
}
const usedAccessors = new Set();
for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
  Object.values(primitive.attributes).forEach(id => usedAccessors.add(id));
  if (primitive.indices !== undefined) usedAccessors.add(primitive.indices);
  for (const target of primitive.targets ?? []) Object.values(target).forEach(id => usedAccessors.add(id));
}
for (const skin of json.skins ?? []) if (skin.inverseBindMatrices !== undefined) usedAccessors.add(skin.inverseBindMatrices);
for (const animation of json.animations ?? []) for (const sampler of animation.samplers) { usedAccessors.add(sampler.input); usedAccessors.add(sampler.output); }
const accessorIds = [...usedAccessors].sort((a,b) => a-b), accessorRemap = new Map(accessorIds.map((id,i) => [id,i]));
json.accessors = accessorIds.map(id => json.accessors[id]);
for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
  for (const key of Object.keys(primitive.attributes)) primitive.attributes[key] = accessorRemap.get(primitive.attributes[key]);
  if (primitive.indices !== undefined) primitive.indices = accessorRemap.get(primitive.indices);
  for (const target of primitive.targets ?? []) for (const key of Object.keys(target)) target[key] = accessorRemap.get(target[key]);
}
for (const skin of json.skins ?? []) if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = accessorRemap.get(skin.inverseBindMatrices);
for (const animation of json.animations ?? []) for (const sampler of animation.samplers) { sampler.input = accessorRemap.get(sampler.input); sampler.output = accessorRemap.get(sampler.output); }
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const chunks = [], views = [], reused = new Map(), imageResults = [];
let offset = 0;
function append(bytes, metadata = {}) {
  const key = hash(bytes) + JSON.stringify(metadata);
  if (reused.has(key)) return reused.get(key);
  const id = views.length;
  views.push({ ...metadata, buffer: 0, byteOffset: offset, byteLength: bytes.length });
  chunks.push(bytes); offset += bytes.length;
  const padding = (4 - offset % 4) % 4;
  if (padding) { chunks.push(Buffer.alloc(padding)); offset += padding; }
  reused.set(key, id);
  return id;
}
const remap = new Map();
function geometryView(id) {
  if (!remap.has(id)) {
    const { byteOffset = 0, byteLength, ...metadata } = json.bufferViews[id];
    remap.set(id, append(binary.subarray(byteOffset, byteOffset + byteLength), metadata));
  }
  return remap.get(id);
}
for (const accessor of json.accessors) {
  if (accessor.bufferView !== undefined) accessor.bufferView = geometryView(accessor.bufferView);
  if (accessor.sparse) for (const name of ['indices', 'values']) accessor.sparse[name].bufferView = geometryView(accessor.sparse[name].bufferView);
}
const imageCache = new Map(), webpImages = new Set();
for (const [index, image] of json.images.entries()) {
  const view = json.bufferViews[image.bufferView], start = view.byteOffset ?? 0;
  const original = binary.subarray(start, start + view.byteLength), key = hash(original);
  let result = imageCache.get(key);
  if (!result) {
    const encoded = await sharp(original).webp({ lossless: true, exact: true, effort: 4 }).toBuffer();
    const before = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const after = await sharp(encoded).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const equal = before.info.width === after.info.width && before.info.height === after.info.height && before.data.equals(after.data);
    const useWebp = equal && encoded.length < original.length;
    result = { bytes: useWebp ? encoded : original, webp: useWebp, equal, originalBytes: original.length, rgbaHash: hash(before.data) };
    imageCache.set(key, result);
  }
  image.bufferView = append(result.bytes);
  if (result.webp) { image.mimeType = 'image/webp'; webpImages.add(index); }
  imageResults.push({ index, originalBytes: result.originalBytes, packagedBytes: result.bytes.length, losslessWebp: result.webp, decodedRgbaEqual: result.equal, rgbaHash: result.rgbaHash });
  if (index % 25 === 0) console.log('PACKAGE_IMAGE', index, 'of', json.images.length);
}
for (const texture of json.textures) {
  if (!webpImages.has(texture.source)) continue;
  texture.extensions = { ...texture.extensions, EXT_texture_webp: { source: texture.source } };
  delete texture.source;
}
if (webpImages.size) {
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), 'EXT_texture_webp'])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), 'EXT_texture_webp'])];
}
json.bufferViews = views; json.buffers = [{ byteLength: offset }];
const text = Buffer.from(JSON.stringify(json)), padding = Buffer.alloc((4 - text.length % 4) % 4, 32);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + text.length + padding.length + offset, 8);
const jsonHeader = Buffer.alloc(8); jsonHeader.writeUInt32LE(text.length + padding.length); jsonHeader.writeUInt32LE(0x4e4f534a, 4);
const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(offset); binHeader.writeUInt32LE(0x004e4942, 4);
const output = Buffer.concat([header, jsonHeader, text, padding, binHeader, ...chunks]);
writeFileSync(join(directory, 'baked-shipping.glb'), output);
const report = { inputBytes: input.length, outputBytes: output.length, webpImages: webpImages.size, authoredAssetsModified: false,
  removedUnusedUvAttributes: removedUvAttributes,
  allPackagedImagesPixelIdentical: imageResults.every(image => !image.losslessWebp || image.decodedRgbaEqual), images: imageResults };
writeFileSync(join(directory, 'package-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, images: undefined }));
