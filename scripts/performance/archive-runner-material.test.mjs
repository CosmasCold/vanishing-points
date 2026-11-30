import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';

const loaded = new Map();
const context = vm.createContext({
  exports: {},
  require: name => name === 'three' ? THREE : {
    getSharedTexture(url, options) {
      const texture = new THREE.Texture();
      Object.assign(texture, options);
      texture.name = url;
      loaded.set(url, texture);
      return texture;
    },
  },
});
const source = fs.readFileSync('components/archive/corridor/ArchiveCorridorMaterials.ts', 'utf8');
vm.runInContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, context);
const { createDirtyCarpetMaterial, applyCorridorWalnut } = context.exports;
function shaderFor(material) {
  const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, {});
  return shader;
}

test('carpet uses supplied scan maps, shared ARM channels and correct colour spaces', () => {
  const carpet = createDirtyCarpetMaterial();
  assert.equal(loaded.size, 3);
  assert.equal(carpet.aoMap, carpet.roughnessMap);
  assert.equal(carpet.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(carpet.normalMap.colorSpace, THREE.NoColorSpace);
  assert.equal(carpet.aoMap.colorSpace, THREE.NoColorSpace);
  assert.equal(carpet.metalness, 0);
  assert.equal(carpet.userData.archiveScannedWear, true);
  for (const texture of loaded.values()) {
    assert.ok(fs.existsSync('public' + texture.name));
    assert.equal(texture.minFilter, THREE.LinearMipmapLinearFilter);
    assert.equal(texture.wrapS, THREE.RepeatWrapping);
  }
  const shader = shaderFor(carpet);
  assert.doesNotMatch(shader.fragmentShader, /runnerNoise|runnerHash|oldMark/);
  assert.match(shader.vertexShader, /attribute float endDist/);
});

test('GLB scalar metalness 1 no longer prevents walnut correction, and maps survive', () => {
  const material = new THREE.MeshStandardMaterial({
    metalness: 1, map: new THREE.Texture(), normalMap: new THREE.Texture(), metalnessMap: new THREE.Texture(),
  });
  const originalMap = material.map, originalNormal = material.normalMap;
  applyCorridorWalnut(material);
  const hook = material.onBeforeCompile;
  applyCorridorWalnut(material);
  assert.equal(material.onBeforeCompile, hook);
  assert.equal(material.map, originalMap);
  assert.equal(material.normalMap, originalNormal);
  const shader = shaderFor(material);
  assert.match(shader.fragmentShader, /woodMask = 1.0 - smoothstep\(0.25, 0.7, metalnessFactor\)/);
  assert.match(shader.fragmentShader, /walnutSample/);
  assert.doesNotMatch(shader.fragmentShader, /texture2D\(metalnessMap/);
  assert.equal(material.userData.preventSanitization, true);
});

test('shader hooks survive the same clone and wrapper path used by local shadow variants', () => {
  const original = createDirtyCarpetMaterial();
  const variant = original.clone();
  variant.onBeforeCompile = original.onBeforeCompile;
  variant.customProgramCacheKey = original.customProgramCacheKey.bind(original);
  const previous = variant.onBeforeCompile;
  variant.onBeforeCompile = (shader, renderer) => previous.call(variant, shader, renderer);
  const shader = shaderFor(variant);
  assert.match(shader.fragmentShader, /yarnRelief/);
  assert.equal(variant.aoMap, original.aoMap);
  assert.equal(variant.normalMap, original.normalMap);
  assert.equal(variant.userData.archiveTextile, true);
});

test('runner deformation stays grounded with the original triangle budget in both orientations', () => {
  const source = fs.readFileSync('components/archive/corridor/ArchiveCorridorNetwork.tsx', 'utf8');
  const ast = ts.createSourceFile('corridor.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names = new Set(['addRunnerSurfaceIrregularity', 'RUNNER_TILE_SCALE', 'RUNNER_WIDTH', 'RUNNER_THICKNESS',
    'MAIN_RUNNER_START_X', 'MAIN_RUNNER_END_X', 'MAIN_RUNNER_LEN', 'MAIN_RUNNER_CENTER_X',
    'TJUNCTION_RUNNER_START_Z', 'TJUNCTION_RUNNER_END_Z', 'TJUNCTION_RUNNER_LEN', 'TJUNCTION_RUNNER_CENTER_Z',
    'mainRunnerGeometry', 'tJunctionRunnerGeometry']);
  const declarations = [];
  function visit(node) {
    if ((ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) && names.has(node.name?.getText(ast))) {
      declarations.push(ts.isFunctionDeclaration(node) ? node.getText(ast) : 'const ' + node.getText(ast) + ';');
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  const ctx = vm.createContext({ THREE, useMemo: fn => fn(), TJUNCTION_CENTER_X: 17.2 });
  vm.runInContext(ts.transpileModule(declarations.join('\n') + '\nglobalThis.rugs = [mainRunnerGeometry, tJunctionRunnerGeometry];', {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, ctx);
  const expectedTriangles = new THREE.BoxGeometry(16, 0.005, 1.36, 48, 1, 8).index.count / 3;
  for (const geometry of ctx.rugs) {
    geometry.computeBoundingBox();
    assert.equal(geometry.index.count / 3, expectedTriangles);
    assert.ok(Math.abs(geometry.boundingBox.min.y + 0.004) < 1e-6);
    assert.ok(geometry.boundingBox.max.y < 0.008);
    assert.equal(geometry.attributes.endDist.count, geometry.attributes.position.count);
    for (const value of geometry.attributes.uv.array) assert.ok(Number.isFinite(value));
  }
  assert.ok(Math.abs(ctx.rugs[0].boundingBox.max.z - 0.68) < 1e-6);
  assert.ok(Math.abs(ctx.rugs[1].boundingBox.max.x - 0.68) < 1e-6);
});
