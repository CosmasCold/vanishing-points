import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const { installArchiveLocalShadows, installArchiveLocalShadowShader } = await import('../../components/archive/room/ArchiveLocalShadows.ts');
const { archiveMaterialSource } = await import('../../components/archive/room/ArchiveMaterialSource.ts');
const { bindArchivePendantEmission } = await import('../../components/archive/room/ArchivePendantResponse.ts');

test('fixture emission mounted after shadow preparation cannot inherit an old lighting binding', () => {
  const f = fixture(); let emission;
  try {
    f.mesh.name = 'Object_4'; f.material.name = 'CeilingLamp_BankersGreen_Shade';
    f.render(); const key = f.mesh.material.customProgramCacheKey();
    emission = bindArchivePendantEmission(f.mesh);
    f.scene.userData.__archiveLocalShadowsDirty = true; f.render();
    assert.equal(f.mesh.material.customProgramCacheKey(), key.replace('|archive-age-plaster-v2', ''));
    assert.equal((f.mesh.material.customProgramCacheKey().match(/local-shadow-v10/g) || []).length, 1);
    const authored = archiveMaterialSource(f.mesh.material);
    f.scene.userData.archiveLocalShadowsRelease(f.mesh);
    assert.equal(f.mesh.material, authored, 'release preserves the current emission binding');
    assert.notEqual(authored, f.material, 'the first-frame binding has been superseded');
  } finally { emission?.dispose(); f.dispose(); }
});

test('cached receiver clones resolve to authored materials across subscene lifetimes', () => {
  const f = fixture();
  try {
    f.render();
    const cached = f.mesh.clone();
    const key = cached.material.customProgramCacheKey();
    assert.equal(archiveMaterialSource(cached.material), f.material);
    f.scene.add(cached); f.render();
    f.scene.userData.archiveLocalShadowsRelease(cached);
    assert.equal(cached.material, f.material, 'release restores authored source even for a clone of a prepared tree');
    f.render();
    assert.equal(cached.material.customProgramCacheKey(), key);
  } finally { f.dispose(); }
});

test('animated emission does not change an authored aging shader when GPU resources are released', () => {
  const f = fixture();
  try {
    f.render(); const key = f.mesh.material.customProgramCacheKey();
    f.material.emissive.set('#ffcc88'); f.render();
    assert.equal(f.mesh.material.customProgramCacheKey(), key);
    f.scene.userData.archiveLocalShadowsRelease(f.mesh); f.render();
    assert.equal(f.mesh.material.customProgramCacheKey(), key);
    assert.ok(f.mesh.material.emissive.equals(f.material.emissive));
  } finally { f.dispose(); }
});

test('probe uniforms retain fixture identity when hidden storeys compact native light arrays', () => {
  const scene = new THREE.Scene(), hiddenFloor = new THREE.Group();
  const hidden = new THREE.PointLight(), point = new THREE.PointLight(0xff8040, 3);
  const spot = new THREE.SpotLight(0x4080ff, 2);
  hiddenFloor.add(hidden); scene.add(hiddenFloor, point, spot, spot.target);
  hiddenFloor.visible = false;
  point.position.set(4, 3, 2); spot.position.set(-2, 5, 4);
  point.castShadow = spot.castShadow = true;
  scene.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(1, 0, 6); camera.updateMatrixWorld(true);
  const material = new THREE.MeshStandardMaterial();
  const points = [hidden, point], spots = [spot];
  installArchiveLocalShadowShader(material, points, spots, [1], [0], [1], [0]);
  const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
  material.onBeforeCompile(shader, {});
  // Native uploads no longer have index 1; the original implementation read undefined.
  shader.uniforms.pointLights.value = [{ position: new THREE.Vector3(99, 99, 99) }];
  points.length = spots.length = 0;
  material.onBeforeRender({}, scene, camera, null, null, null);
  const uploaded = shader.uniforms.archivePointLights.value;
  assert.deepEqual(uploaded[0].position.toArray(), [3, 3, -4]);
  assert.ok(uploaded[0].color.equals(point.color.clone().multiplyScalar(3)));
  assert.equal(uploaded[1].color.getHex(), 0, 'padded slots remain neutral');
  assert.equal(shader.uniforms.archivePointShadowMatrix.value[0], point.shadow.matrix);
  assert.equal(shader.uniforms.archiveSpotLightMatrix.value[0], spot.shadow.matrix);
  assert.equal(shader.uniforms.archivePointLightShadows.value[0].shadowCameraFar, point.shadow.camera.far);
  assert.ok(shader.uniforms.archiveSpotLights.value[0].direction.length() > 0.99);
  point.visible = false;
  assert.equal(shader.uniforms.archivePointLights.value[0].color.getHex(), 0);
  assert.equal(shader.uniforms.archivePointLightShadows.value[0].shadowIntensity, 0);
  point.visible = true; point.intensity = 0;
  assert.equal(shader.uniforms.archivePointLights.value[0].color.getHex(), 0, 'probe muting is preserved');
  point.intensity = 3; camera.position.x = 2; camera.updateMatrixWorld(true);
  assert.deepEqual(shader.uniforms.archivePointLights.value[0].position.toArray(), [2, 3, -4]);
  material.dispose();
});

test('compiled shadow bindings retain their light identity when scan buffers are reused', () => {
  const light = new THREE.PointLight();
  light.castShadow = true;
  light.shadow.map = new THREE.WebGLRenderTarget(1, 1);
  const points = [light];
  const material = new THREE.MeshStandardMaterial();
  installArchiveLocalShadowShader(material, points, [], [0], []);
  const shader = {
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms),
  };
  material.onBeforeCompile(shader, {});
  points.length = 0;
  assert.equal(shader.uniforms.archivePointMap0.value, light.shadow.map.texture);
  light.shadow.map.dispose();
  material.dispose();
});

test('equivalent shadow and cookie layouts share shader source independently of fixture order', () => {
  function compile(reverse) {
    const spots = Array.from({ length: 4 }, () => new THREE.SpotLight());
    const [shared, shadow, cookie, plain] = reverse ? [spots[3], spots[1], spots[0], spots[2]] : spots;
    shared.map = new THREE.Texture(); cookie.map = new THREE.Texture();
    shared.castShadow = shadow.castShadow = true;
    const index = light => spots.indexOf(light);
    const material = new THREE.MeshStandardMaterial();
    installArchiveLocalShadowShader(material, [], spots, [], [index(shadow), index(shared)], [], [index(plain), index(cookie), index(shadow), index(shared)]);
    const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
    material.onBeforeCompile(shader, {});
    return { material, shader, shared, shadow, cookie };
  }
  const a = compile(false), b = compile(true);
  assert.equal(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
  assert.equal(a.shader.vertexShader, b.shader.vertexShader);
  assert.equal(a.shader.fragmentShader, b.shader.fragmentShader);
  assert.equal(a.shader.uniforms.archiveSpotLightMatrix.value[0], a.shared.shadow.matrix);
  assert.equal(b.shader.uniforms.archiveSpotLightMatrix.value[0], b.shared.shadow.matrix);
  assert.equal(b.shader.uniforms.archiveSpotCookieMap1.value, b.cookie.map);
  a.material.dispose(); b.material.dispose();
});

test('ordinary lights share GLSL within the same capacity and bind only selected fixtures', () => {
  function compile(ordinaryCount) {
    const points = Array.from({ length: ordinaryCount + 1 }, (_, i) => new THREE.PointLight(0xffffff, i + 1));
    const spots = Array.from({ length: ordinaryCount + 1 }, (_, i) => new THREE.SpotLight(0xffffff, i + 1));
    points[0].castShadow = spots[0].castShadow = true;
    spots[0].map = new THREE.Texture();
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    for (const light of [...points, ...spots]) scene.add(light);
    for (const light of spots) scene.add(light.target);
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const material = new THREE.MeshStandardMaterial();
    installArchiveLocalShadowShader(material, points, spots, [0], [0]);
    const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
    material.onBeforeCompile(shader, {});
    material.onBeforeRender({}, scene, camera, null, null, null);
    return { material, shader };
  }
  const small = compile(1), large = compile(3);
  assert.equal(small.material.customProgramCacheKey(), large.material.customProgramCacheKey());
  assert.equal(small.shader.vertexShader, large.shader.vertexShader);
  assert.equal(small.shader.fragmentShader, large.shader.fragmentShader);
  assert.equal(small.shader.uniforms.archivePointLightCount.value, 2);
  assert.equal(large.shader.uniforms.archivePointLightCount.value, 4);
  assert.equal(small.shader.uniforms.archiveSpotLightCount.value, 2);
  assert.equal(large.shader.uniforms.archiveSpotLightCount.value, 4);
  assert.equal(small.shader.uniforms.archivePointLights.value[2].color.getHex(), 0);
  assert.equal(large.shader.uniforms.archivePointLights.value[3].color.r, 4);
  assert.match(small.shader.fragmentShader, /archiveIndex >= archivePointLightCount/);
  assert.match(small.shader.fragmentShader, /archiveIndex >= archiveSpotLightCount/);
  small.material.dispose(); large.material.dispose();
});

test('texture reference keeps source stable across light counts and disposes bindings', () => {
  function compile(count) {
    const points = Array.from({ length: count }, () => new THREE.PointLight(0xffffff, 2));
    const spots = Array.from({ length: count }, () => new THREE.SpotLight(0xffffff, 3));
    points[0].castShadow = spots[0].castShadow = true;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    for (const light of [...points, ...spots]) scene.add(light);
    for (const light of spots) scene.add(light.target);
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const material = new THREE.MeshStandardMaterial();
    installArchiveLocalShadowShader(material, points, spots, [0], [0], undefined, undefined, 4096);
    const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
    material.onBeforeCompile(shader, {});
    material.onBeforeRender({}, scene, camera, null, null, null);
    return { material, shader };
  }
  const a = compile(4), b = compile(12);
  assert.equal(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
  assert.equal(a.shader.vertexShader, b.shader.vertexShader);
  assert.equal(a.shader.fragmentShader, b.shader.fragmentShader);
  assert.equal(a.shader.uniforms.archivePointLightCount.value, 3);
  assert.equal(b.shader.uniforms.archivePointLightCount.value, 11);
  assert.notEqual(a.shader.uniforms.archiveOrdinaryLights.value, b.shader.uniforms.archiveOrdinaryLights.value);
  assert.equal(a.shader.uniforms.archiveOrdinaryLights.value.image.data[4], 2);
  let disposed = false;
  a.shader.uniforms.archiveOrdinaryLights.value.addEventListener('dispose', () => { disposed = true; });
  a.material.dispose(); b.material.dispose();
  assert.equal(disposed, true);
});

test('diagnostic expanded and bounded modes have distinct source and cache keys', () => {
  const points = [new THREE.PointLight(), new THREE.PointLight()];
  function build(mode) {
    const material = new THREE.MeshStandardMaterial();
    installArchiveLocalShadowShader(material, points, [], [], [], undefined, undefined, undefined, mode);
    const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
    material.onBeforeCompile(shader, {});
    return { material, shader };
  }
  const a = build('A'), b = build('B');
  assert.notEqual(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
  assert.doesNotMatch(a.shader.fragmentShader, /archiveIndex >= archivePointLightCount/);
  assert.match(b.shader.fragmentShader, /archiveIndex >= archivePointLightCount/);
  a.material.dispose(); b.material.dispose();
});

function fixture(search = '') {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const light = new THREE.PointLight(0xffffff, 3, 4);
  light.position.set(0, 2, 0);
  light.castShadow = true;
  const material = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(light, mesh);
  const renderer = {
    capabilities: { maxTextures: 32 }, shadowMap: { needsUpdate: false },
    info: { render: { frame: 0 } }, compile() {}, async compileAsync() {},
  };
  const previousWindow = globalThis.window;
  if (search) globalThis.window = { location: { search }, addEventListener() {}, removeEventListener() {} };
  let dispose;
  try { dispose = installArchiveLocalShadows(scene, renderer); }
  finally { if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow; }
  const render = () => {
    scene.updateMatrixWorld(true);
    renderer.info.render.frame++;
    scene.onBeforeRender(renderer, scene, camera, null);
  };
  return { scene, camera, light, mesh, material, renderer, dispose, render };
}

test('subscene release restores source materials and does not retain detached receiver variants', () => {
  const f = fixture();
  try {
    f.render(); const variant = f.mesh.material; let disposed = 0;
    variant.addEventListener('dispose', () => disposed++);
    f.scene.userData.archiveLocalShadowsRelease(f.mesh);
    assert.equal(f.mesh.material, f.material); assert.equal(disposed, 1);
    f.mesh.removeFromParent(); f.render();
    assert.equal(disposed, 1, 'later preparation does not dispose the same variant again');
  } finally { f.dispose(); f.mesh.geometry.dispose(); f.material.dispose(); }
});

test('hidden receivers are prepared and portal visibility reuses variants without changing casters', () => {
  const f = fixture();
  try {
    f.render();
    assert.equal(f.scene.userData.archiveLightingMode, 'A');
    const variant = f.mesh.material;
    assert.notEqual(variant, f.material);
    const stats = f.scene.userData.archiveLocalShadowStats;
    const revision = stats.layoutRevision;
    const created = stats.variantsCreated;
    for (const visible of [true, false, true]) {
      f.mesh.visible = visible;
      f.render();
      assert.equal(f.mesh.material, variant);
      assert.equal(stats.layoutRevision, revision);
      assert.equal(stats.variantsCreated, created);
      assert.equal(f.mesh.castShadow, true);
      assert.equal(f.light.castShadow, true);
      assert.equal(f.light.intensity, 3);
    }
    const prepares = stats.prepares;
    f.scene.onBeforeRender(f.renderer, f.scene, f.camera, null);
    assert.equal(stats.prepares, prepares, 'same frame prepares only once');
  } finally { f.dispose(); }
  assert.equal(f.mesh.material, f.material);
});

test('wainscot preparation selects and retains the data-texture path when samplers fit', () => {
  const f = fixture('?archiveDiagnostics=1&archiveLighting=C');
  f.material.name = 'archive-corridor-wainscot';
  f.renderer.capabilities.maxTextureSize = 4096;
  try {
    f.render();
    const variant = f.mesh.material;
    assert.match(variant.customProgramCacheKey(), /data-texture/);
    const selection = f.scene.userData.archiveWainscotTextureSelections[0];
    assert.equal(selection.sourceMaterial, 'archive-corridor-wainscot');
    assert.equal(selection.selected, true);
    assert.equal(selection.numericalSamplers, 1);
    assert.equal(selection.shadowSamplers, 1);
    assert.equal(selection.reason, null);
    f.mesh.visible = true; f.render();
    assert.equal(f.mesh.material, variant);
    assert.match(variant.customProgramCacheKey(), /data-texture/);
  } finally { f.dispose(); }
});

test('wainscot selection reports an insufficient sampler budget', () => {
  const f = fixture('?archiveDiagnostics=1&archiveLighting=C');
  f.material.name = 'archive-corridor-wainscot';
  f.renderer.capabilities.maxTextureSize = 4096;
  f.renderer.capabilities.maxTextures = 2;
  try {
    f.render();
    const selection = f.scene.userData.archiveWainscotTextureSelections[0];
    assert.equal(selection.selected, false);
    assert.equal(selection.reason, 'insufficient-fragment-samplers');
    assert.ok(selection.remainingSamplers < 0);
    assert.doesNotMatch(f.mesh.material.customProgramCacheKey(), /data-texture/);
  } finally { f.dispose(); }
});

test('late mounts and transform changes are observed without culler invalidation', () => {
  const f = fixture();
  try {
    f.render();
    const late = new THREE.Mesh(new THREE.BoxGeometry(), f.material);
    late.castShadow = true;
    f.scene.add(late);
    f.render();
    assert.notEqual(late.material, f.material);
    const stats = f.scene.userData.archiveLocalShadowStats;
    const recomputes = stats.meshRecomputes;
    late.position.x += 0.5;
    f.render();
    assert.ok(stats.meshRecomputes > recomputes);
    assert.equal(late.castShadow, true);
  } finally { f.dispose(); }
});

test('reordering the same fixture set reuses receiver materials', () => {
  const f = fixture();
  const second = new THREE.PointLight(0xffffff, 2, 4);
  second.position.set(1, 2, 0);
  f.scene.add(second);
  try {
    f.render();
    const variant = f.mesh.material;
    const stats = f.scene.userData.archiveLocalShadowStats;
    const created = stats.variantsCreated;
    const revision = stats.layoutRevision;
    f.scene.remove(f.light);
    f.scene.add(f.light);
    f.render();
    assert.equal(f.mesh.material, variant);
    assert.equal(stats.variantsCreated, created);
    assert.equal(stats.layoutRevision, revision);
  } finally { f.dispose(); }
});

test('mounting an unrelated earlier registry entry does not invalidate existing receiver zones', () => {
  const unrelated = new THREE.PointLight(0xffffff, 3, 2);
  unrelated.castShadow = true; unrelated.position.set(50, -8, 50);
  const f = fixture();
  try {
    f.render();
    const variant = f.mesh.material;
    const before = f.scene.userData.archiveLocalShadowStats.zoneRevisions.carrel;
    f.scene.add(unrelated); f.render();
    assert.equal(f.scene.userData.archiveLocalShadowStats.zoneRevisions.carrel, before);
    assert.equal(f.mesh.material, variant);
    f.scene.remove(unrelated); f.render();
    assert.equal(f.mesh.material, variant);
    assert.equal(f.scene.userData.archiveLocalShadowStats.zoneRevisions.carrel, before);
  } finally { f.dispose(); }
});

test('fixture visibility is runtime state even for a registered dynamic light', () => {
  const f = fixture(); f.light.userData.archiveDynamicShadow = true;
  try {
    f.render(); const variant = f.mesh.material;
    const revision = f.scene.userData.archiveLocalShadowStats.layoutRevision;
    for (const visible of [false, true, false, true]) {
      f.light.visible = visible;
      f.scene.userData.__archiveLocalShadowsDirty = true;
      f.render();
      assert.equal(f.mesh.material, variant);
      assert.equal(f.scene.userData.archiveLocalShadowStats.layoutRevision, revision);
    }
  } finally { f.dispose(); }
});

test('nested child mounts inside existing groups are detected without changing top-level scene child count', () => {
  const f = fixture();
  try {
    const container = new THREE.Group();
    const nestedGroup = new THREE.Group();
    container.add(nestedGroup);
    f.scene.add(container);
    f.render();

    const nestedMesh = new THREE.Mesh(new THREE.BoxGeometry(), f.material);
    nestedGroup.add(nestedMesh);
    f.render();
    assert.notEqual(nestedMesh.material, f.material, 'nested mount receives local shadow shader variant');

    const stats = f.scene.userData.archiveLocalShadowStats;
    const preparesBefore = stats.prepares;
    nestedGroup.remove(nestedMesh);
    f.render();
    assert.ok(stats.prepares > preparesBefore, 'nested removal invalidates and re-prepares');
  } finally { f.dispose(); }
});
