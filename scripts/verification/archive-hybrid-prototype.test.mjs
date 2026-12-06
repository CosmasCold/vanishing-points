import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { repositoryHybridMaterial } = await import('../../components/archive/prototype/RepositoryHybridMaterials.ts');
const { expandPrototypeInstances } = await import('../../components/archive/prototype/RepositoryExportInstances.ts');
const { bindRepositoryIrradiance } = await import('../../components/archive/prototype/RepositoryIrradianceProbes.ts');
const { createMaterialBatches } = await import('../../components/archive/room/ArchiveMaterialBatch.ts');
const { normalizeRepositoryMaterialUv, repositoryUvCoordinateSignature } = await import('../../components/archive/prototype/RepositoryMaterialUv.ts');

function compile(material) {
  const shader = { ...THREE.ShaderLib.standard, uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
  material.onBeforeCompile(shader, {}); return shader;
}

test('baked channel normalization remaps authored physical maps without modifying shared textures', () => {
  const source = new THREE.MeshPhysicalMaterial({ clearcoat: 0.2 }), map = new THREE.Texture(), atlas = new THREE.Texture();
  map.channel = 1; source.map = source.clearcoatNormalMap = source.specularColorMap = map;
  const result = repositoryHybridMaterial(source, atlas, 3, true);
  assert.equal(map.channel, 1);
  for (const field of ['map','clearcoatNormalMap','specularColorMap']) assert.equal(result[field].channel, 3);
  assert.equal(result.lightMap, atlas); assert.equal(result.clearcoat, source.clearcoat);
  assert.equal(result.transmission, 0);
  const shader = compile(result);
  assert.ok(!shader.fragmentShader.includes('irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );'));
  assert.ok(!shader.fragmentShader.includes('iblIrradiance += getIBLIrradiance( geometryNormal );'));
});

test('standard family retains physical lobes only when authored response needs them', () => {
  const simple = repositoryHybridMaterial(new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.55 }), null, 1, true);
  assert.equal(simple.isMeshPhysicalMaterial, undefined); assert.equal(simple.metalness, 1); assert.equal(simple.roughness, 0.55);
  const coated = repositoryHybridMaterial(new THREE.MeshPhysicalMaterial({ clearcoat: 0.15 }), null, 1, true);
  assert.ok(coated.isMeshPhysicalMaterial); assert.equal(coated.clearcoat, 0.15);
});

test('offline expansion and production batching retain each instance and its baked UV coordinates', () => {
  const material = new THREE.MeshStandardMaterial(), geometry = new THREE.BoxGeometry();
  geometry.setAttribute('uv1', geometry.attributes.uv.clone());
  const entries = [0, 1].map(x => ({ geometry, material, matrix: new THREE.Matrix4().makeTranslation(x, 0, 0) }));
  const group = createMaterialBatches(entries, 'test');
  const batch = group.children[0]; assert.ok(batch.isBatchedMesh); assert.equal(batch.instanceCount, 2);
  expandPrototypeInstances(group);
  const meshes = []; group.traverse(node => { if (node.isMesh) meshes.push(node); });
  assert.equal(meshes.length, 2);
  meshes.forEach((mesh, index) => {
    assert.deepEqual([...mesh.geometry.attributes.uv1.array], [...geometry.attributes.uv1.array]);
    assert.equal(mesh.geometry.index.count, geometry.index.count); assert.equal(mesh.position.x, index);
  });
});

test('spatial probe changes only coefficient uniforms as a prop moves; shader source and identity remain reusable', () => {
  const samples = [{ position: [0, 1, 0], sh: Array.from({ length: 9 }, () => [1,2,3]) },
    { position: [4, 1, 0], sh: Array.from({ length: 9 }, () => [3,4,5]) }];
  const a = new THREE.Mesh(new THREE.BoxGeometry(), repositoryHybridMaterial(new THREE.MeshStandardMaterial(), null, 1, true));
  const b = new THREE.Mesh(new THREE.BoxGeometry(), repositoryHybridMaterial(new THREE.MeshStandardMaterial(), null, 1, true));
  b.position.x = 4; a.updateMatrixWorld(true); b.updateMatrixWorld(true);
  bindRepositoryIrradiance(a.material, a, samples); bindRepositoryIrradiance(b.material, b, samples);
  const sa = compile(a.material), sb = compile(b.material);
  assert.equal(sa.fragmentShader, sb.fragmentShader); assert.equal(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
  assert.ok(sa.uniforms.hybridIrradiance.value[0].x < sb.uniforms.hybridIrradiance.value[0].x);
  a.position.x = 4; a.updateMatrixWorld(true); a.material.onBeforeRender();
  assert.deepEqual(sa.uniforms.hybridIrradiance.value, sb.uniforms.hybridIrradiance.value);
});

test('shared baked/probe family has identical source and samplers with zero baked SH and identity missing maps', () => {
  const source = new THREE.MeshStandardMaterial({ color: '#967b54', roughness: 0.6, metalness: 0.8 });
  const baked = repositoryHybridMaterial(source, new THREE.Texture(), 1, true, true);
  const dynamic = repositoryHybridMaterial(source, null, 1, true, true);
  const samples = [{ position: [0,1,0], sh: Array.from({length:9}, () => [1,2,3]) }];
  const a = new THREE.Mesh(new THREE.BoxGeometry(), baked), b = new THREE.Mesh(new THREE.BoxGeometry(), dynamic);
  bindRepositoryIrradiance(baked, a, samples, true); bindRepositoryIrradiance(dynamic, b, samples, true);
  const sa = compile(baked), sb = compile(dynamic);
  assert.equal(sa.fragmentShader, sb.fragmentShader); assert.equal(sa.vertexShader, sb.vertexShader);
  assert.equal(baked.customProgramCacheKey(), dynamic.customProgramCacheKey());
  for (const name of ['map','normalMap','roughnessMap','metalnessMap','aoMap','lightMap']) assert.ok(baked[name] && dynamic[name]);
  assert.equal(dynamic.lightMapIntensity, 0); assert.equal(baked.lightMapIntensity, Math.PI * 1.5);
  assert.deepEqual(sa.uniforms.hybridIrradiance.value[0].toArray(), [0,0,0]);
  assert.deepEqual(sb.uniforms.hybridIrradiance.value[0].toArray(), [1,2,3]);
  assert.deepEqual([...dynamic.normalMap.image.data], [0x3800,0x3800,0x3c00,0x3c00]);
  assert.ok(dynamic.color.equals(source.color)); assert.equal(dynamic.roughness, source.roughness); assert.equal(dynamic.metalness, source.metalness);
});

test('semantic UV normalization retains distinct color, packed material and normal coordinates plus the atlas', () => {
  const source = new THREE.MeshStandardMaterial();
  source.map = new THREE.Texture(); source.roughnessMap = source.metalnessMap = new THREE.Texture(); source.roughnessMap.channel = 1;
  source.normalMap = new THREE.Texture(); source.normalMap.channel = 2;
  const geometry = new THREE.BoxGeometry(), uv0 = geometry.attributes.uv;
  const old1 = uv0.clone(), old2 = uv0.clone(), atlas = uv0.clone();
  old1.array.fill(0.2); old2.array.fill(0.4); atlas.array.fill(0.8);
  geometry.setAttribute('uv1', atlas); geometry.setAttribute('uv2', old2); geometry.setAttribute('uv3', old1);
  const material = repositoryHybridMaterial(source, new THREE.Texture(), 3, true, true);
  const mesh = new THREE.Mesh(geometry, material);
  assert.ok(normalizeRepositoryMaterialUv(mesh, source, material, 3));
  assert.equal(mesh.geometry.attributes.uv, uv0); assert.equal(mesh.geometry.attributes.uv1, atlas);
  assert.equal(mesh.geometry.attributes.uv2, old1); assert.equal(mesh.geometry.attributes.uv3, old2);
  assert.equal(material.map.channel, 0); assert.equal(material.roughnessMap.channel, 2); assert.equal(material.normalMap.channel, 3);
  assert.equal(source.roughnessMap.channel, 1); assert.equal(source.normalMap.channel, 2);
  assert.equal(mesh.geometry.index, geometry.index);
});

test('duplicate authored UV indices reuse a physical layout only after coordinate equality, with separate incompatible material buckets', () => {
  const source = new THREE.MeshStandardMaterial();
  source.map = new THREE.Texture(); source.roughnessMap = new THREE.Texture(); source.roughnessMap.channel = 1;
  source.normalMap = new THREE.Texture(); source.normalMap.channel = 2;
  const geometry = new THREE.BoxGeometry(), primary = geometry.attributes.uv;
  const atlas = primary.clone(); atlas.array.fill(.8);
  geometry.setAttribute('uv1', atlas); geometry.setAttribute('uv2', primary.clone()); geometry.setAttribute('uv3', primary.clone());
  const makeMaterial = () => repositoryHybridMaterial(source, new THREE.Texture(), 3, true, true, { physicalFamily: true });
  const mesh = new THREE.Mesh(geometry, makeMaterial());
  const different = new THREE.Mesh(geometry.clone(), makeMaterial()); different.geometry.attributes.uv2.array.fill(.4);
  assert.notEqual(repositoryUvCoordinateSignature(mesh,source,3), repositoryUvCoordinateSignature(different,source,3));
  assert.ok(normalizeRepositoryMaterialUv(mesh,source,mesh.material,3));
  assert.equal(mesh.geometry.attributes.uv,primary); assert.equal(mesh.geometry.attributes.uv1,atlas);
  assert.equal(mesh.material.normalMap.channel,0); assert.equal(mesh.material.roughnessMap.channel,2);
  const before = different.geometry;
  assert.equal(normalizeRepositoryMaterialUv(different,source,different.material,3),false);
  assert.equal(different.geometry,before); assert.equal(source.normalMap.channel,2);
});

test('exported plaster restores authored tint and world mapping with reusable palette uniforms and batch-aware positions', () => {
  const carrel = new THREE.MeshStandardMaterial(); carrel.name = 'archive-carrel-antique-olive-plaster';
  const corridor = carrel.clone(); corridor.name = 'archive-corridor-smoky-mushroom-plaster';
  const a = repositoryHybridMaterial(carrel,new THREE.Texture(),1,true,true);
  const b = repositoryHybridMaterial(corridor,new THREE.Texture(),1,true,true);
  const sa=compile(a),sb=compile(b);
  assert.ok(a.color.equals(new THREE.Color('#535840'))); assert.ok(b.color.equals(new THREE.Color('#70695F')));
  assert.equal(sa.vertexShader,sb.vertexShader); assert.equal(sa.fragmentShader,sb.fragmentShader);
  assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());
  assert.ok(sa.fragmentShader.includes('diffuseColor.rgb = diffuse * plasterRelief'));
  assert.ok(sa.fragmentShader.includes('computePlasterWorldUv'));
  assert.ok(sa.vertexShader.indexOf('vec4 finishPosition') < sa.vertexShader.indexOf('vPlasterWorldPosition ='));
  assert.ok(sa.vertexShader.includes('inverseTransformDirection(transformedNormal, viewMatrix)'));
});

test('static practical bodies retain replaced diffuse illumination independently of emission while reflected glass excludes the opaque atlas', () => {
  const source = new THREE.MeshStandardMaterial({ emissive: '#ffe5c7', emissiveIntensity: .55 });
  source.userData.archivePendantEmission = true;
  const atlas = new THREE.Texture(), fixture = repositoryHybridMaterial(source,atlas,1,true,true);
  assert.equal(fixture.lightMap,atlas); assert.ok(fixture.emissive.equals(source.emissive));
  assert.equal(fixture.emissiveIntensity,source.emissiveIntensity);
  assert.equal(fixture.userData.repositoryBakedIrradiance,true);
  const glassSource = new THREE.MeshPhysicalMaterial({ transmission: .9 });
  const glass = repositoryHybridMaterial(glassSource,atlas,1,true,true);
  assert.notEqual(glass.lightMap,atlas); assert.equal(glass.lightMapIntensity,0);
  assert.equal(glass.transmission ?? 0,0);
});

test('aged wood family retains authored texture detail and roughness while sharing the existing dry-shellac lobe', () => {
  const source = new THREE.MeshStandardMaterial({ roughness: .72, metalness: .04 }); source.name='archive-repository-wood';
  source.map=new THREE.Texture(); source.roughnessMap=new THREE.Texture(); source.normalMap=new THREE.Texture();
  const result=repositoryHybridMaterial(source,new THREE.Texture(),1,true,true,{physicalFamily:true,agedWoodFamily:true});
  assert.equal(result.map,source.map); assert.equal(result.roughnessMap,source.roughnessMap); assert.equal(result.normalMap,source.normalMap);
  assert.equal(result.roughness,source.roughness); assert.equal(result.metalness,source.metalness);
  assert.ok(result.clearcoat>=.05&&result.clearcoat<=.24); assert.ok(result.clearcoatRoughness>=.24);
  assert.equal(source.isMeshPhysicalMaterial,undefined);
  const coated=new THREE.MeshPhysicalMaterial({ clearcoat:.3,clearcoatRoughness:.27 }); coated.name=source.name;
  const retained=repositoryHybridMaterial(coated,null,1,true,true,{physicalFamily:true,agedWoodFamily:true});
  assert.equal(retained.clearcoat,.3); assert.equal(retained.clearcoatRoughness,.27);
});

test('exported wainscot retains the authored smoked-oak scan treatment and world mapping without aliasing ordinary PBR source', () => {
  const source=new THREE.MeshPhysicalMaterial({clearcoat:.08}); source.name='archive-corridor-wainscot';
  const result=repositoryHybridMaterial(source,new THREE.Texture(),1,true,true),shader=compile(result);
  assert.ok(shader.fragmentShader.includes('woodChroma'));
  assert.ok(shader.fragmentShader.includes('computeWainscotWorldUv'));
  assert.ok(shader.fragmentShader.includes('clamp( roughnessFactor, 0.36, 0.52 )'));
  assert.ok(shader.vertexShader.includes('(modelMatrix * finishPosition).xyz'));
  assert.ok(shader.vertexShader.includes('inverseTransformDirection(transformedNormal, viewMatrix)'));
  const plain=repositoryHybridMaterial(new THREE.MeshPhysicalMaterial(),null,1,true,true);
  assert.notEqual(result.customProgramCacheKey(),plain.customProgramCacheKey());
});
