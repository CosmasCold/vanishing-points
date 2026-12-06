import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { WebGLPrograms } from 'three/src/renderers/webgl/WebGLPrograms.js';
import { patchArchivePrograms } from '../maintenance/patch-three-archive-programs.mjs';
const { installArchiveLocalShadowShader } = await import('../../components/archive/room/ArchiveLocalShadows.ts');

function nativePrograms() {
  const renderer = { getRenderTarget: () => null, state: { buffers: { depth: { getReversed: () => false } } },
    shadowMap: { enabled: true, type: THREE.PCFShadowMap }, outputColorSpace: THREE.SRGBColorSpace,
    toneMapping: THREE.NoToneMapping };
  return WebGLPrograms(renderer, { get: () => null }, { has: () => false },
    { precision: 'highp', getMaxPrecision: x => x }, {}, { numPlanes: 0, numIntersection: 0 });
}
function lights(n) {
  return Object.fromEntries(['sun', 'directional', 'point', 'spot', 'spotLightMap', 'rectArea', 'hemi',
    'sunShadowMap', 'directionalShadowMap', 'pointShadowMap', 'spotShadowMap'].map(k => [k, new Array(n)]));
}
function parameters(cache, material, n) {
  return cache.getParameters(material, { ...lights(n), numSpotLightShadowsWithMaps: n, numLightProbes: 0 },
    [{}], new THREE.Scene(), new THREE.Mesh(new THREE.BoxGeometry(), material), []);
}
function compile(material) {
  const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
  material.onBeforeCompile(shader, {});
  return shader;
}
function receiver(structural, pointCount = 1) {
  const points = Array.from({ length: pointCount }, () => new THREE.PointLight());
  const spot = new THREE.SpotLight(); spot.map = new THREE.Texture();
  points[0].castShadow = spot.castShadow = true;
  points[0].shadow.normalBias = 0.03; spot.shadow.normalBias = 0.02;
  const material = new THREE.MeshStandardMaterial();
  if (structural) material.shadowSide = THREE.DoubleSide;
  installArchiveLocalShadowShader(material, points, [spot], [0], [0], undefined, undefined, undefined, 'A');
  return { material, shader: compile(material) };
}

test('structural and ordinary receivers share exact source and native keys but retain authored bias', () => {
  const a = receiver(false), b = receiver(true), cache = nativePrograms();
  assert.equal(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
  assert.equal(a.shader.vertexShader, b.shader.vertexShader);
  assert.equal(a.shader.fragmentShader, b.shader.fragmentShader);
  assert.deepEqual(Object.keys(a.shader.uniforms), Object.keys(b.shader.uniforms));
  assert.equal(cache.getProgramCacheKey(parameters(cache, a.material, 30)), cache.getProgramCacheKey(parameters(cache, b.material, 30)));
  assert.equal(a.shader.uniforms.archivePointLightShadows.value[0].shadowNormalBias, 0.03);
  assert.equal(b.shader.uniforms.archivePointLightShadows.value[0].shadowNormalBias, 0.004);
  assert.equal(a.shader.uniforms.archiveSpotLightShadows.value[0].shadowNormalBias, 0.02);
  assert.equal(b.shader.uniforms.archiveSpotLightShadows.value[0].shadowNormalBias, 0.004);
});

test('native local point/spot counts stay fixed while untouched light families keep native specialization', () => {
  const { material } = receiver(false), cache = nativePrograms();
  const a = parameters(cache, material, 30), b = parameters(cache, material, 50);
  for (const [key, count] of Object.entries(material[Symbol.for('vp.archive.localLightLayout')])) {
    assert.equal(a[key], count); assert.equal(b[key], count);
  }
  assert.equal(a.numDirLights, 30); assert.equal(b.numDirLights, 50);
  assert.equal(a.numHemiLights, 30); assert.equal(b.numHemiLights, 50);
  // Compare only changes to the six overridden native dimensions.
  const c = { ...a, numPointLights: b.numPointLights, numSpotLights: b.numSpotLights,
    numPointLightShadows: b.numPointLightShadows, numSpotLightShadows: b.numSpotLightShadows,
    numSpotLightMaps: b.numSpotLightMaps, numSpotLightShadowsWithMaps: b.numSpotLightShadowsWithMaps };
  assert.equal(cache.getProgramCacheKey(a), cache.getProgramCacheKey(c));
  const ordinary = new THREE.MeshStandardMaterial();
  assert.equal(parameters(cache, ordinary, 50).numPointLights, 50);
  assert.equal(ordinary.clone()[Symbol.for('vp.archive.localLightLayout')], undefined);
});

test('different capacities and active material features remain separate native programs', () => {
  const a = receiver(false), b = receiver(false, 5), cache = nativePrograms();
  const key = m => cache.getProgramCacheKey(parameters(cache, m, 30));
  assert.notEqual(key(a.material), key(b.material));
  for (const change of [m => { m.normalMap = new THREE.Texture(); }, m => { m.side = THREE.DoubleSide; },
    m => { m.alphaTest = 0.2; }]) {
    const c = receiver(false).material; change(c); assert.notEqual(key(a.material), key(c));
  }
  const glass = new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 0.05 });
  installArchiveLocalShadowShader(glass, [], [], [], [], [], [], undefined, 'A');
  const p = parameters(cache, glass, 30);
  assert.equal(p.transmission, true);
  assert.notEqual(key(a.material), cache.getProgramCacheKey(p));
});

test('pinned native integration is idempotent, present in the browser bundle and rejects drift', () => {
  for (const path of ['src/renderers/webgl/WebGLPrograms.js', 'build/three.module.js']) {
    const source = readFileSync(new URL(`../../node_modules/three/${path}`, import.meta.url), 'utf8');
    assert.equal(patchArchivePrograms(source), source);
  }
  assert.throws(() => patchArchivePrograms('unknown dependency'), /Unsupported/);
  assert.throws(() => patchArchivePrograms('vp.archive.localLightLayout'), /Incomplete/);
});
