import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { renderableProgramSignature } = await import('../../lib/engine/sceneWarmup.ts');
const { getShadowDepthMaterial, disposeShadowWarmupResources } = await import('../../lib/engine/sceneWarmup.ts');
const { applyPhysicalMaterialFinish } = await import('../../components/shared/PhysicalMaterialFinish.ts');

test('physical finish survives recipe clones and authored hook replacement on re-entry', () => {
  const material = new THREE.MeshStandardMaterial(); applyPhysicalMaterialFinish(material);
  const clone = material.clone(); clone.onBeforeCompile = material.onBeforeCompile; clone.customProgramCacheKey = material.customProgramCacheKey;
  applyPhysicalMaterialFinish(clone);
  assert.equal((clone.customProgramCacheKey().match(/physical-finish-v1/g) || []).length, 1);
  material.onBeforeCompile = () => {}; material.customProgramCacheKey = () => 'restored-recipe';
  applyPhysicalMaterialFinish(material);
  assert.equal(material.customProgramCacheKey(), 'restored-recipe|physical-finish-v1');
  material.dispose(); clone.dispose();
});
test('shadow preparation materials and their maps are owned by the renderer generation', () => {
  const source = new THREE.MeshStandardMaterial(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), source), a = {}, b = {};
  const first = getShadowDepthMaterial(mesh, source, a), second = getShadowDepthMaterial(mesh, source, b);
  assert.notEqual(first, second);
  assert.equal(getShadowDepthMaterial(mesh, source, a), first);
  let disposed = 0; first.addEventListener('dispose', () => disposed++);
  disposeShadowWarmupResources(a); assert.equal(disposed, 1);
  assert.equal(getShadowDepthMaterial(mesh, source, b), second);
  disposeShadowWarmupResources(b); source.dispose(); mesh.geometry.dispose();
});
test('native readiness distinguishes physical map features and UV channels without specializing on resource identity', () => {
  const geometry = new THREE.BoxGeometry(), plain = new THREE.MeshPhysicalMaterial(), mapped = new THREE.MeshPhysicalMaterial();
  mapped.specularIntensityMap = new THREE.Texture();
  const signature = material => renderableProgramSignature(new THREE.Mesh(geometry, material), true, true);
  assert.notEqual(signature(plain), signature(mapped));
  const compatible = mapped.clone(); compatible.specularIntensityMap = new THREE.Texture();
  assert.equal(signature(mapped), signature(compatible));
  compatible.specularIntensityMap.channel = 1;
  assert.notEqual(signature(mapped), signature(compatible));
  const coat = plain.clone(); coat.clearcoat = 1; coat.clearcoatNormalMap = new THREE.Texture();
  assert.notEqual(signature(plain), signature(coat));
  for (const material of [plain,mapped,compatible,coat]) material.dispose(); geometry.dispose();
});
