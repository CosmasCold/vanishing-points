import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const adapterModule = await import("../../lib/framework/traversal/TraversalEnvironmentAdapter.ts");
const bridgeModule = await import("../../components/shared/traversal/createTraversalAdapterFromTerrain.ts");
const wittenoom = await import("../../components/case04/WittenoomTraversalAdapter.ts");

const { validateTraversalAdapter, insideBounds } = adapterModule;
const { createTraversalAdapterFromWalker } = bridgeModule;
const { WITTENOOM_WALKER, WITTENOOM_TRAVERSAL } = wittenoom;

function makeConfig(overrides = {}) {
  return {
    caseId: "test-case",
    height: (x, z) => x + z,
    colliders: [],
    spawn: { x: 1, z: 2, yaw: 0.5, pitch: 0.1 },
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    ...overrides,
  };
}

test("mapping copies required fields and derives ground/blocked", () => {
  const config = makeConfig();
  const adapter = createTraversalAdapterFromWalker(config);
  assert.equal(adapter.caseId, config.caseId);
  assert.deepEqual(adapter.bounds, config.bounds);
  assert.deepEqual(adapter.spawn, config.spawn);
  assert.equal(adapter.ground(config.spawn.x, config.spawn.z), config.height(config.spawn.x, config.spawn.z));
  assert.equal(adapter.blocked(100, 100), true);
  assert.equal(adapter.blocked(0, 0), false);
  assert.equal(validateTraversalAdapter(adapter).length, 0);
});

test("mapping preserves optional water fields", () => {
  const config = makeConfig({
    water: {
      surfaceY: 4.25,
      depthAt: (x, z) => (x === 0 && z === 0 ? 1.5 : 0),
      temperatureC: 12,
      speedScale: 0.8,
    },
  });
  const adapter = createTraversalAdapterFromWalker(config);
  assert.equal(adapter.water.surfaceY, 4.25);
  assert.equal(adapter.water.depthAt(0, 0), 1.5);
  assert.equal(adapter.water.temperatureC, 12);
});

test("mapping bridges framework-only water fields", () => {
  const config = makeConfig({
    water: {
      surfaceY: 1,
      depthAt: () => 2,
    },
  });
  const adapter = createTraversalAdapterFromWalker(config, {
    water: { kind: "pool", bedAt: (x, z) => -1 },
  });
  assert.equal(adapter.water.kind, "pool");
  assert.equal(adapter.water.bedAt(0, 0), -1);
});

test("mapping preserves climb configuration", () => {
  const config = makeConfig({
    climb: {
      x: 3,
      z: 4,
      baseY: 0,
      topY: 2,
      exit: { x: 3, z: 5, y: 2 },
      faceYaw: 1.2,
      surface: "metal",
    },
  });
  const adapter = createTraversalAdapterFromWalker(config);
  assert.equal(adapter.climbs.length, 1);
  const climb = adapter.climbs[0];
  assert.equal(climb.kind, "ladder");
  assert.equal(climb.x, 3);
  assert.equal(climb.z, 4);
  assert.equal(climb.baseY, 0);
  assert.equal(climb.topY, 2);
  assert.deepEqual(climb.exit, { x: 3, z: 5, y: 2 });
  assert.equal(climb.faceYaw, 1.2);
  assert.equal(typeof climb.suitability, "number");
});

test("mapping preserves bounds and spawn data", () => {
  const config = makeConfig();
  const adapter = createTraversalAdapterFromWalker(config);
  assert.equal(adapter.bounds.minX, -10);
  assert.equal(adapter.bounds.maxX, 10);
  assert.equal(adapter.spawn.x, 1);
  assert.equal(adapter.spawn.z, 2);
  assert.equal(adapter.spawn.yaw, 0.5);
  assert.equal(adapter.spawn.pitch, 0.1);
});

test("mapping preserves collision and occupancy behavior", () => {
  const config = makeConfig({
    colliders: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1, minY: 0, maxY: 2 }],
    canOccupy: (x, z) => x !== 0 || z !== 0,
  });
  const adapter = createTraversalAdapterFromWalker(config);
  assert.equal(adapter.blocked(0, 0, 0), true);
  assert.equal(adapter.blocked(5, 5, 0), false);
  const noOccupyConfig = makeConfig({ canOccupy: (x, z) => false });
  const noOccupyAdapter = createTraversalAdapterFromWalker(noOccupyConfig);
  assert.equal(noOccupyAdapter.blocked(0, 0, 0), true);
});

test("mapping rejects invalid or incomplete configuration", () => {
  assert.throws(() => createTraversalAdapterFromWalker({}), /required/i);
  assert.throws(() => createTraversalAdapterFromWalker(makeConfig({ caseId: undefined })), /caseId/i);
  assert.throws(() => createTraversalAdapterFromWalker(makeConfig({ bounds: { minX: 1, maxX: 1, minZ: -1, maxZ: 1 } })), /empty or inverted/i);
  assert.throws(() => createTraversalAdapterFromWalker(makeConfig({ spawn: { x: 100, z: 100, yaw: 0 } })), /outside bounds/i);
  assert.throws(() => createTraversalAdapterFromWalker(makeConfig({ height: () => NaN })), /not finite/i);
  const badWater = makeConfig({ water: { surfaceY: 1, depthAt: () => -1 } });
  assert.throws(() => createTraversalAdapterFromWalker(badWater), /non-negative/i);
});

test("mapping is deterministic", () => {
  const config = makeConfig({
    water: { surfaceY: 2, depthAt: (x, z) => x + z + 1, temperatureC: 7 },
  });
  const a = createTraversalAdapterFromWalker(config, { notes: "n" });
  const b = createTraversalAdapterFromWalker(config, { notes: "n" });
  assert.equal(a.caseId, b.caseId);
  assert.deepEqual(a.bounds, b.bounds);
  assert.deepEqual(a.spawn, b.spawn);
  assert.equal(a.ground(1.25, -0.5), b.ground(1.25, -0.5));
  assert.equal(a.blocked(0.2, 0.3, 0), b.blocked(0.2, 0.3, 0));
  assert.equal(a.water.depthAt(0.2, 0.3), b.water.depthAt(0.2, 0.3));
  assert.equal(a.notes, b.notes);
});

test("Wittenoom adapter is derived from its walker config", () => {
  assert.equal(WITTENOOM_TRAVERSAL.caseId, WITTENOOM_WALKER.caseId);
  assert.deepEqual(WITTENOOM_TRAVERSAL.bounds, WITTENOOM_WALKER.bounds);
  assert.deepEqual(WITTENOOM_TRAVERSAL.spawn, WITTENOOM_WALKER.spawn);
  assert.equal(WITTENOOM_TRAVERSAL.ground(WITTENOOM_WALKER.spawn.x, WITTENOOM_WALKER.spawn.z), WITTENOOM_WALKER.height(WITTENOOM_WALKER.spawn.x, WITTENOOM_WALKER.spawn.z));
  assert.equal(validateTraversalAdapter(WITTENOOM_TRAVERSAL).length, 0);
  assert.equal(typeof WITTENOOM_TRAVERSAL.blocked, "function");
});

test("Borovsko-shaped adapter preserves water and omits blocked", () => {
  const config = makeConfig({
    caseId: "case-03",
    height: (x, z) => x * 0.1 + z * 0.05,
    bounds: { minX: -50, maxX: 50, minZ: -280, maxZ: 200 },
    spawn: { x: -4, z: 55, yaw: Math.PI / 5, pitch: 0 },
    water: { surfaceY: -6.5, depthAt: (x, z) => (x === 0 && z === 0 ? 2 : 1), temperatureC: 9 },
  });
  const adapter = createTraversalAdapterFromWalker(config, {
    blocked: null,
    water: { kind: "reservoir", bedAt: (x, z) => -10 },
    notes: "analytic valley collision; continuous reservoir",
  });
  assert.equal(adapter.caseId, "case-03");
  assert.equal(adapter.water.surfaceY, -6.5);
  assert.equal(adapter.water.temperatureC, 9);
  assert.equal(adapter.water.kind, "reservoir");
  assert.equal(typeof adapter.water.bedAt, "function");
  assert.equal(adapter.blocked, undefined);
  assert.equal(validateTraversalAdapter(adapter).length, 0);
});
