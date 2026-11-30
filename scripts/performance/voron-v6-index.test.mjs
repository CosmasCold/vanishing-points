import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { indexVoronPrototype } from '../../components/case14/voronExactIndex.ts';

test('indexing preserves all triangle-corner attribute bytes including UV seams and hard normals', () => {
  const source = new THREE.BoxGeometry().toNonIndexed();
  const compact = indexVoronPrototype(source);
  assert.equal(compact.index.count, source.attributes.position.count);
  assert.ok(compact.attributes.position.count < source.attributes.position.count);
  const expanded = compact.toNonIndexed();
  for (const name of Object.keys(source.attributes)) {
    const before = source.attributes[name].array, after = expanded.attributes[name].array;
    assert.deepEqual(new Uint8Array(after.buffer, after.byteOffset, after.byteLength),
      new Uint8Array(before.buffer, before.byteOffset, before.byteLength), name);
  }
  assert.deepEqual(compact.groups, source.groups);
});

test('nearby but distinct floats and signed zero never weld', () => {
  const source = new THREE.BufferGeometry();
  source.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0,-0,0,0,1e-8,0,0],3));
  const compact = indexVoronPrototype(source);
  assert.equal(compact, source, 'unique vertices must not acquire a redundant index');
  assert.equal(compact.attributes.position.count, 3);
  assert.ok(Object.is(compact.attributes.position.array[3], -0));
  assert.equal(source.index, null);
});
