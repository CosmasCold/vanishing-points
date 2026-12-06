import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptDecoder } from 'three-stdlib';

// Lossless delivery experiment: preserve the reference package, exact floating
// point bytes and triangle order. Test with drei's installed runtime decoder.
const directory = resolve(process.argv[2] ?? 'artifacts/captures/archive-repository-hybrid/connected-v2');
const input = readFileSync(join(directory, 'baked-shipping.glb'));
const length = input.readUInt32LE(12);
const json = JSON.parse(input.toString('utf8', 20, 20 + length));
const binary = input.subarray(28 + length);
const decoder = typeof MeshoptDecoder === 'function' ? MeshoptDecoder() : MeshoptDecoder;
await Promise.all([MeshoptEncoder.ready, decoder.ready]);
if (!MeshoptEncoder.supported || !decoder.supported) throw new Error('Meshopt unavailable');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const sizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const chunks = [], results = [], encodedViews = [], reused = new Map();
let offset = 0, fallbackOffset = 0;
function append(bytes) {
  const key = sha(bytes);
  if (reused.has(key)) return reused.get(key);
  const result = { byteOffset: offset, byteLength: bytes.length };
  chunks.push(bytes); offset += bytes.length;
  const pad = (4 - offset % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  reused.set(key, result);
  return result;
}
for (const [id, view] of json.bufferViews.entries()) {
  const original = binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  const accessors = json.accessors.filter(accessor => accessor.bufferView === id);
  let stride = view.byteStride;
  if (!stride && accessors.length === 1) stride = components[accessors[0].type] * sizes[accessors[0].componentType];
  const mode = view.target === 34963 ? 'INDICES' : 'ATTRIBUTES';
  // INDICES preserves exact index order; TRIANGLES can rotate corner indices.
  const eligible = view.target && stride && original.length % stride === 0 &&
    (mode === 'INDICES' ? [2,4].includes(stride) : stride % 4 === 0 && stride <= 256);
  if (!eligible) { Object.assign(view, append(original), { buffer: 0 }); continue; }
  const count = original.length / stride;
  const encoded = MeshoptEncoder.encodeGltfBuffer(original, count, stride, mode, 0);
  const decoded = new Uint8Array(original.length);
  decoder.decodeGltfBuffer(decoded, count, stride, encoded, mode, 'NONE');
  if (!Buffer.from(decoded).equals(original)) throw new Error(`Decoded buffer differs: ${id}`);
  const retained = encoded.length < original.length;
  results.push({ id, mode, originalBytes: original.length, encodedBytes: encoded.length, retained, decodedByteIdentical: true });
  if (!retained) { Object.assign(view, append(original), { buffer: 0 }); continue; }
  const stored = append(encoded);
  view.buffer = 1; view.byteOffset = fallbackOffset;
  fallbackOffset += original.length;
  fallbackOffset += (4 - fallbackOffset % 4) % 4;
  view.extensions = { ...view.extensions, EXT_meshopt_compression: { buffer: 0, ...stored, byteStride: stride, count, mode, filter: 'NONE' } };
  encodedViews.push({ original, encoded, count, stride, mode });
}
// Required extension means an extension-aware loader never reads the unbacked
// fallback buffer; it returns the decoded buffer view instead.
json.buffers = [{ byteLength: offset }, { byteLength: fallbackOffset, extensions: { EXT_meshopt_compression: { fallback: true } } }];
for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = [...new Set([...(json[key] ?? []), 'EXT_meshopt_compression'])];
const text = Buffer.from(JSON.stringify(json)), padding = Buffer.alloc((4 - text.length % 4) % 4, 32);
const header = Buffer.alloc(20); header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + text.length + padding.length + offset, 8);
header.writeUInt32LE(text.length + padding.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(offset); binHeader.writeUInt32LE(0x004e4942, 4);
const output = Buffer.concat([header, text, padding, binHeader, ...chunks]);
// Synchronous CPU decoding only: not a browser startup measurement.
const decodeTrialsMs = [];
for (let trial = 0; trial < 5; trial++) {
  const start = performance.now();
  for (const item of encodedViews) decoder.decodeGltfBuffer(new Uint8Array(item.original.length), item.count, item.stride, item.encoded, item.mode, 'NONE');
  decodeTrialsMs.push(performance.now() - start);
}
const report = { inputSha256: sha(input), outputSha256: sha(output), inputBytes: input.length, outputBytes: output.length,
  savedBytes: input.length - output.length, decoder: 'installed three-stdlib MeshoptDecoder (drei useGLTF)',
  geometryByteIdentical: results.every(item => item.decodedByteIdentical), quantization: false, triangleReordering: false,
  decodeTrialsMs, compressedViews: encodedViews.length, reportOnly: process.argv.includes('--report-only'), results };
writeFileSync(join(directory, 'meshopt-report.json'), JSON.stringify(report, null, 2));
if (!report.reportOnly) writeFileSync(join(directory, 'baked-meshopt.glb'), output);
console.log(JSON.stringify({ ...report, results: undefined }, null, 2));
