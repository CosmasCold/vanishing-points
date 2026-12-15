import { register } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

register("./resolve-ts.mjs", import.meta.url);

const {
  AssetLifecycle,
} = await import("../../lib/assets/AssetLifecycle.ts");
const {
  beginEnvironmentTransition,
  endEnvironmentTransition,
  retainEnvironmentAsset,
  pruneEnvironmentAssets,
} = await import("../../lib/engine/engineLifecycle.ts");
const {
  deepDisposeScene,
  flushDeferredGltfClears,
  SHARED_GLTF_PATHS,
} = await import("../../lib/sceneDisposer.ts");

test("AssetLifecycle.deactivateWorld evicts unleased world assets while preserving global assets", () => {
  const lifecycle = new AssetLifecycle();
  let worldDisposed = 0;
  let globalDisposed = 0;

  lifecycle.register(
    {
      id: "case11:lagoon-tex",
      worldId: "case-11",
      kind: "texture",
      scope: "world",
      criticality: "essential",
    },
    async () => ({ value: { tag: "lagoon" }, bytes: 1024 }),
    () => {
      worldDisposed += 1;
    },
  );
  lifecycle.register(
    {
      id: "global:ui-font",
      worldId: "shared",
      kind: "texture",
      scope: "global",
      criticality: "essential",
    },
    async () => ({ value: { tag: "font" }, bytes: 512 }),
    () => {
      globalDisposed += 1;
    },
  );

  lifecycle.activateWorld("case-11");
  return lifecycle.load("case11:lagoon-tex").then(async () => {
    await lifecycle.load("global:ui-font");
    const evicted = lifecycle.deactivateWorld("case-11");
    assert.equal(evicted, 1);
    assert.equal(worldDisposed, 1);
    assert.equal(globalDisposed, 0);
    assert.equal(lifecycle.get("case11:lagoon-tex")?.state, "evicted");
    assert.equal(lifecycle.get("global:ui-font")?.state, "ready");
  });
});

test("deepDisposeScene defers GLTF clears during transition and flushes them after", () => {
  const scene = new THREE.Scene();
  const geom = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();
  scene.add(new THREE.Mesh(geom, mat));

  const sharedPath = [...SHARED_GLTF_PATHS][0];
  const leasedPath = "/objects/test/leased-by-next.glb";
  const caseOnlyPath = "/objects/test/case11-only.glb";

  retainEnvironmentAsset("next-env", leasedPath);
  beginEnvironmentTransition();
  deepDisposeScene(scene, null, [sharedPath, leasedPath, caseOnlyPath], "case-11");

  // While transition is still in flight, flushDeferredGltfClears must be a no-op
  assert.equal(flushDeferredGltfClears(), 0);

  endEnvironmentTransition();
  // caseOnlyPath is cleared once transition ends; shared & leased are skipped
  const cleared = flushDeferredGltfClears();
  assert.equal(cleared, 1);
  // Idempotent second flush clears nothing
  assert.equal(flushDeferredGltfClears(), 0);

  pruneEnvironmentAssets("next-env");
});
