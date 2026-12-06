import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const { ArchiveLightDataTexture, ARCHIVE_LIGHT_DATA_GLSL } = await import('../../components/archive/room/ArchiveLightDataTexture.ts');

test('packs light values in view space and only uploads changed data', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const point = new THREE.PointLight(0xff8040, 3, 12, 1.5);
  const spot = new THREE.SpotLight(0x4080ff, 2, 15, 0.8, 0.25, 1.8);
  point.position.set(4, 3, 2); spot.position.set(-2, 5, 4);
  camera.position.set(1, 0, 6);
  scene.add(point, spot, spot.target); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const data = new ArchiveLightDataTexture(3, 4096);
  const visible = light => light.visible;
  const original = data.texture.image.data;
  assert.equal(data.update([point, spot], camera, visible), true);
  assert.equal(data.texture.image.data, original);
  const v = data.texture.image.data;
  assert.deepEqual(Array.from(v.slice(0, 4)), [3, 3, -4, 12]);
  assert.ok(Math.abs(v[16 + 11] - Math.cos(spot.angle)) < 1e-6);
  assert.ok(Math.abs(v[16 + 12] - Math.cos(spot.angle * (1 - spot.penumbra))) < 1e-6);
  const version = data.texture.version;
  assert.equal(data.update([point, spot], camera, visible), false);
  assert.equal(data.texture.version, version);
  spot.visible = false;
  assert.equal(data.update([point, spot], camera, visible), true);
  assert.deepEqual(Array.from(v.slice(16, 32)), Array(16).fill(0));
  assert.throws(() => data.update([point, point, point, point], camera, visible), /capacity/);
  assert.equal(data.texture.minFilter, THREE.NearestFilter);
  assert.equal(data.texture.generateMipmaps, false);
  assert.match(ARCHIVE_LIGHT_DATA_GLSL, /texelFetch/);
  let disposed = false; data.texture.addEventListener('dispose', () => { disposed = true; });
  data.dispose(); assert.equal(disposed, true);
});

test('rejects capacities unsupported by the texture dimensions', () => {
  assert.throws(() => new ArchiveLightDataTexture(5, 4), /texture size/);
});
