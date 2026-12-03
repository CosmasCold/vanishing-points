import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const { installArchiveLocalShadows, installArchiveLocalShadowShader } = await import('../../components/archive/room/ArchiveLocalShadows.ts');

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

function fixture() {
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
  const dispose = installArchiveLocalShadows(scene, renderer);
  const render = () => {
    scene.updateMatrixWorld(true);
    renderer.info.render.frame++;
    scene.onBeforeRender(renderer, scene, camera, null);
  };
  return { scene, camera, light, mesh, material, renderer, dispose, render };
}

test('hidden receivers are prepared and portal visibility reuses variants without changing casters', () => {
  const f = fixture();
  try {
    f.render();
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
    f.scene.remove(f.light);
    f.scene.add(f.light);
    f.render();
    assert.equal(f.mesh.material, variant);
    assert.equal(stats.variantsCreated, created);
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
