import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

function load(file) {
  const data = fs.readFileSync(file), length = data.readUInt32LE(12);
  return { json: JSON.parse(data.toString('utf8', 20, 20 + length)), bin: data.subarray(28 + length) };
}
function triangles(file, mesh) {
  const { json, bin } = file;
  const read = index => {
    const a = json.accessors[index], v = json.bufferViews[a.bufferView];
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const size = a.componentType === 5123 ? 2 : 4;
    return { a, width, size, start: (v.byteOffset || 0) + (a.byteOffset || 0), stride: v.byteStride || width * size };
  };
  const result = [];
  for (const primitive of mesh.primitives) {
    const attrs = Object.entries(primitive.attributes).sort(([a], [b]) => a.localeCompare(b)).map(([, id]) => read(id));
    const index = read(primitive.indices);
    for (let i = 0; i < index.a.count; i += 3) {
      const vertices = [];
      for (let n = 0; n < 3; n++) {
        const at = index.start + (i + n) * index.stride;
        const id = index.size === 2 ? bin.readUInt16LE(at) : bin.readUInt32LE(at);
        vertices.push(attrs.map(a => bin.subarray(a.start + id * a.stride, a.start + id * a.stride + a.width * a.size).toString('hex')).join(':'));
      }
      // A cyclic rotation preserves winding and is accepted by meshoptimizer.
      const variants = [0, 1, 2].map(n => [vertices[n], vertices[(n + 1) % 3], vertices[(n + 2) % 3]].join('|'));
      result.push(createHash('sha256').update(variants.sort()[0]).digest('hex'));
    }
  }
  return result.sort();
}

test('door frame derivative preserves every triangle and attribute exactly', () => {
  const original = load('public/objects/repository/classic_wooden_double_door_-_4096px2.glb');
  const optimized = load('public/objects/repository/classic_wooden_double_door_optimized.glb');
  const filter = file => file.json.meshes.filter(mesh => mesh.name === 'EntranceDoorsFrame_EntranceDoorsMain_MTL_0');
  const a = filter(original), b = filter(optimized);
  assert.equal(a.length, 3); assert.equal(b.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.ok(b[i].primitives.every(p => p.material === a[i].primitives[0].material));
    assert.deepEqual(triangles(optimized, b[i]), triangles(original, a[i]));
  }
  assert.deepEqual(optimized.json.nodes, original.json.nodes);
  assert.deepEqual(optimized.json.animations, original.json.animations);
});
