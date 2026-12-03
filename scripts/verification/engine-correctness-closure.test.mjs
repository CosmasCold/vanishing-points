import "./resolve-ts.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

const {
  uploadSceneTextures,
  compileScenePrograms,
} = await import("../../lib/engine/sceneWarmup.ts");

const {
  beginEnvironmentGeneration,
  isEnvironmentGenerationCurrent,
  beginEnvironmentTransition,
  endEnvironmentTransition,
  isEnvironmentTransitionInFlight,
  getEnvironmentTransitionDepth,
  retainEnvironmentAsset,
  pruneEnvironmentAssets,
  isEnvironmentAssetLeased,
  getEnvironmentAssetLeaseCount,
} = await import("../../lib/engine/engineLifecycle.ts");

const {
  getSharedTexture,
  getSharedTextureRefCount,
  releaseSharedTexture,
  retainSharedGeometry,
  releaseSharedGeometry,
  retainSharedMaterial,
  releaseSharedMaterial,
  flushDeferredSharedTextureReleases,
  clearSharedTextureCache,
} = await import("../../lib/sharedTextureCache.ts");

const { deepDisposeScene } = await import("../../lib/sceneDisposer.ts");

test("uploadSceneTextures distinguishes required vs optional failures and continues subsequent uploads", async () => {
  const t1 = new THREE.Texture({ width: 4, height: 4 });
  const t2 = new THREE.Texture({ width: 4, height: 4 });
  const t3 = new THREE.Texture({ width: 4, height: 4 });
  t1.name = "ok-1";
  t2.name = "opt-bad-2";
  t2.userData.optionalTexture = true;
  t3.name = "req-bad-3";

  const uploaded = [];
  const mockRenderer = {
    initTexture(tex) {
      if (tex === t2 || tex === t3) throw new Error("simulated GPU upload failure");
      uploaded.push(tex.name);
    },
  };

  const metrics = await uploadSceneTextures(mockRenderer, [t1, t2, t3], () => false);
  assert.deepEqual(uploaded, ["ok-1"]);
  assert.equal(metrics.count, 1);
  assert.equal(metrics.failedCount, 2);
  assert.equal(metrics.optionalFailedCount, 1);
  assert.equal(metrics.requiredFailedCount, 1);
});

test("compileScenePrograms propagates essential shader compilation failure instead of publishing readiness", async () => {
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  scene.add(mesh);
  const camera = new THREE.PerspectiveCamera();

  const mockRenderer = {
    info: { programs: [] },
    shadowMap: { enabled: false },
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    getClearColor: (c) => c,
    getClearAlpha: () => 1,
    getViewport: (v) => v,
    getScissor: (v) => v,
    getScissorTest: () => false,
    getPixelRatio: () => 1,
    autoClear: true,
    setRenderTarget: () => {},
    setClearColor: () => {},
    setViewport: () => {},
    setScissor: () => {},
    setScissorTest: () => {},
    setPixelRatio: () => {},
    compileAsync: () => Promise.reject(new Error("essential shader link failure")),
  };

  const registry = new Map();
  await assert.rejects(
    () =>
      compileScenePrograms(mockRenderer, scene, camera, {
        root: scene,
        registry,
      }),
    /essential shader link failure/,
  );

  const entries = Array.from(registry.values());
  assert.equal(entries.length, 1);
  assert.equal(entries[0].state, "failed");
});

test("getSharedTexture retries after a failed image load instead of caching an unloaded texture forever", async () => {
  clearSharedTextureCache(true);

  const origLoad = THREE.TextureLoader.prototype.load;
  let attempts = 0;
  const fakeImage = { width: 16, height: 16 };

  THREE.TextureLoader.prototype.load = function (
    _url,
    onLoad,
    _onProgress,
    onError,
  ) {
    attempts++;
    if (attempts === 1) {
      queueMicrotask(() => onError?.(new Error("network 503")));
    } else {
      queueMicrotask(() => onLoad?.({ image: fakeImage }));
    }
    return new THREE.Texture();
  };

  try {
    const tex1 = getSharedTexture("/textures/retry-test.png", undefined, "owner-1");
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(tex1.source.data, null);
    assert.equal(attempts, 1);

    const tex2 = getSharedTexture("/textures/retry-test.png", undefined, "owner-2");
    assert.equal(tex2, tex1);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(attempts, 2);
    assert.equal(tex2.source.data, fakeImage);
  } finally {
    THREE.TextureLoader.prototype.load = origLoad;
    clearSharedTextureCache(true);
  }
});

test("deepDisposeScene respects owner-specific acquisitions and avoids duplicate shared texture decrements", async () => {
  clearSharedTextureCache(true);

  const origLoad = THREE.TextureLoader.prototype.load;
  THREE.TextureLoader.prototype.load = function (_url, onLoad) {
    queueMicrotask(() => onLoad?.({ image: { width: 8, height: 8 } }));
    return new THREE.Texture();
  };

  try {
    const texA = getSharedTexture("/textures/shared-owner.png", undefined, "scene-a");
    getSharedTexture("/textures/shared-owner.png", undefined, "scene-b");
    assert.equal(getSharedTextureRefCount(texA), 2);

    const sceneA = new THREE.Scene();
    for (let i = 0; i < 4; i++) {
      sceneA.add(
        new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshStandardMaterial({ map: texA }),
        ),
      );
    }

    // Disposing sceneA once must decrement by 1 (not 4), keeping sceneB's lease alive.
    deepDisposeScene(sceneA, null, undefined, "scene-a");
    assert.equal(getSharedTextureRefCount(texA), 1);

    // Duplicate disposal by sceneA must be ignored.
    assert.equal(releaseSharedTexture(texA, "scene-a"), false);
    assert.equal(getSharedTextureRefCount(texA), 1);

    // Final release by sceneB disposes the shared texture.
    assert.equal(releaseSharedTexture(texA, "scene-b"), true);
    assert.equal(getSharedTextureRefCount(texA), 0);
  } finally {
    THREE.TextureLoader.prototype.load = origLoad;
    clearSharedTextureCache(true);
  }
});

test("transition depth and deferred texture releases flush cleanly when transition completes", async () => {
  clearSharedTextureCache(true);
  while (isEnvironmentTransitionInFlight()) endEnvironmentTransition();

  const origLoad = THREE.TextureLoader.prototype.load;
  THREE.TextureLoader.prototype.load = function (_url, onLoad) {
    queueMicrotask(() => onLoad?.({ image: { width: 8, height: 8 } }));
    return new THREE.Texture();
  };

  try {
    const tex = getSharedTexture("/textures/transition-deferred.png", undefined, "case-01");
    beginEnvironmentTransition();
    assert.equal(isEnvironmentTransitionInFlight(), true);
    assert.equal(getEnvironmentTransitionDepth(), 1);

    // Releasing last owner mid-transition defers disposal.
    assert.equal(releaseSharedTexture(tex, "case-01"), false);
    assert.equal(isEnvironmentTransitionInFlight(), true);

    endEnvironmentTransition();
    assert.equal(isEnvironmentTransitionInFlight(), false);
    assert.equal(getEnvironmentTransitionDepth(), 0);
    flushDeferredSharedTextureReleases();
    assert.equal(getSharedTextureRefCount(tex), 0);
  } finally {
    THREE.TextureLoader.prototype.load = origLoad;
    clearSharedTextureCache(true);
  }
});

test("environment asset leases protect shared GLTF paths until every mounted owner prunes", () => {
  const sharedPath = "/objects/shared/test_prop.glb";
  retainEnvironmentAsset("archive", sharedPath);
  retainEnvironmentAsset("case-01", sharedPath);
  assert.equal(isEnvironmentAssetLeased(sharedPath), true);
  assert.equal(getEnvironmentAssetLeaseCount(sharedPath), 2);

  pruneEnvironmentAssets("archive");
  assert.equal(isEnvironmentAssetLeased(sharedPath), true);
  assert.equal(getEnvironmentAssetLeaseCount(sharedPath), 1);

  pruneEnvironmentAssets("case-01");
  assert.equal(isEnvironmentAssetLeased(sharedPath), false);
  assert.equal(getEnvironmentAssetLeaseCount(sharedPath), 0);
});

test("balanced owner-specific acquisitions/releases for same-owner repeat, double unmount, and superseded generation", async () => {
  clearSharedTextureCache(true);

  const origLoad = THREE.TextureLoader.prototype.load;
  THREE.TextureLoader.prototype.load = function (_url, onLoad) {
    queueMicrotask(() => onLoad?.({ image: { width: 8, height: 8 } }));
    return new THREE.Texture();
  };

  try {
    // 1. One owner acquires the same texture, geometry, and material multiple times
    const tA1 = getSharedTexture("/textures/repeat-owner.png", undefined, "case-08:1");
    const tA2 = getSharedTexture("/textures/repeat-owner.png", undefined, "case-08:1");
    assert.equal(tA1, tA2);
    assert.equal(getSharedTextureRefCount(tA1), 1);

    const gA = retainSharedGeometry("geo:shared-box", new THREE.BoxGeometry(1, 1, 1), "case-08:1");
    retainSharedGeometry("geo:shared-box", gA, "case-08:1");
    const mA = retainSharedMaterial("mat:shared-std", new THREE.MeshStandardMaterial(), "case-08:1");
    retainSharedMaterial("mat:shared-std", mA, "case-08:1");

    // 2. Second owner shares the same resources
    getSharedTexture("/textures/repeat-owner.png", undefined, "case-08:2");
    retainSharedGeometry("geo:shared-box", gA, "case-08:2");
    retainSharedMaterial("mat:shared-std", mA, "case-08:2");
    assert.equal(getSharedTextureRefCount(tA1), 2);

    // 3. First owner unmounts twice -> must only release once, leaving second owner intact
    const s1 = new THREE.Scene();
    s1.add(new THREE.Mesh(gA, mA));
    s1.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: tA1 })));
    deepDisposeScene(s1, null, undefined, "case-08:1");
    deepDisposeScene(s1, null, undefined, "case-08:1");
    assert.equal(getSharedTextureRefCount(tA1), 1);
    assert.equal(releaseSharedGeometry(gA, "case-08:1"), false);
    assert.equal(releaseSharedMaterial(mA, "case-08:1"), false);

    // 4. Second owner releases cleanly
    assert.equal(releaseSharedTexture(tA1, "case-08:2"), true);
    assert.equal(releaseSharedGeometry(gA, "case-08:2"), true);
    assert.equal(releaseSharedMaterial(mA, "case-08:2"), true);

    // 5. Superseded generation retires prior generation
    const gen1 = beginEnvironmentGeneration("case-08");
    assert.equal(isEnvironmentGenerationCurrent(gen1), true);
    const gen2 = beginEnvironmentGeneration("case-08");
    assert.equal(isEnvironmentGenerationCurrent(gen1), false);
    assert.equal(isEnvironmentGenerationCurrent(gen2), true);
  } finally {
    THREE.TextureLoader.prototype.load = origLoad;
    clearSharedTextureCache(true);
  }
});
