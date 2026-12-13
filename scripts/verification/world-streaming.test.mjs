/**
 * World streaming manager checks.
 *
 * Covers: proximity load/unload with hysteresis, no duplicate loads on
 * re-entry, shared-resource safety (dispose exactly once, late loads
 * disposed), rapid movement / race safety, failure + backoff retry, world
 * switching, critical sections, concurrency cap and priority ordering.
 *
 * Run with: node --test scripts/verification/world-streaming.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const streaming = await import("../../lib/framework/WorldStreamingManager.ts");
const { WorldStreamingManager, distanceToBounds } = streaming;

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise((r) => setImmediate(r));

function makeManager(overrides = {}) {
  const events = [];
  const loaded = new Map();
  const unloaded = [];
  const manager = new WorldStreamingManager(
    {
      loadRadius: 100,
      unloadRadius: 160,
      activationRadius: 100,
      maxConcurrentLoads: 2,
      retryBaseDelayMs: 10,
      retryMaxDelayMs: 40,
      ...overrides,
    },
    {
      onLoaded: (id, content) => loaded.set(id, content),
      onUnloaded: (id) => unloaded.push(id),
      onEvent: (e) => events.push(e),
    },
  );
  return { manager, events, loaded, unloaded };
}

function section(id, bounds, extra = {}) {
  const counters = { loads: 0, disposes: 0 };
  return {
    counters,
    def: {
      id,
      worldId: "w1",
      bounds,
      load: async () => {
        counters.loads += 1;
        return {
          data: { id },
          dispose: () => {
            counters.disposes += 1;
          },
        };
      },
      ...extra,
    },
  };
}

test("distanceToBounds: inside is 0, outside measures to the edge", () => {
  const b = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };
  assert.equal(distanceToBounds(b, 5, 5), 0);
  assert.equal(distanceToBounds(b, -3, 5), 3);
  assert.equal(distanceToBounds(b, 13, 14), 5);
});

test("load on approach, unload past unloadRadius, hysteresis holds in between", async () => {
  const { manager, loaded } = makeManager();
  const s = section("w1:a", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
  manager.register(s.def);
  manager.setWorld("w1");

  manager.update({ x: 500, z: 5 }); // far: nothing loads
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 0);

  manager.update({ x: 60, z: 5 }); // distance 50 <= loadRadius
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);
  assert.ok(loaded.has("w1:a"));

  manager.update({ x: 150, z: 5 }); // distance 140: between load and unload -> stays
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);

  manager.update({ x: 200, z: 5 }); // distance 190 > unloadRadius 160 -> unloaded
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 0);
  assert.equal(s.counters.disposes, 1);
});

test("re-entry does not duplicate loads or content", async () => {
  const { manager } = makeManager();
  const s = section("w1:a", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
  manager.register(s.def);
  manager.setWorld("w1");

  for (let i = 0; i < 5; i++) manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(s.counters.loads, 1, "one load despite repeated updates inside");

  manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(s.counters.loads, 1);

  manager.update({ x: 500, z: 5 }); // unload
  await tick();
  manager.update({ x: 5, z: 5 }); // re-enter: exactly one new load
  await tick();
  assert.equal(s.counters.loads, 2);
  assert.equal(manager.getSnapshot().sections[0].loadCount, 2);
});

test("rapid movement across the boundary never races or double-disposes", async () => {
  const { manager } = makeManager();
  const gate = deferred();
  let disposes = 0;
  let loads = 0;
  manager.register({
    id: "w1:race",
    worldId: "w1",
    bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
    load: async () => {
      loads += 1;
      await gate.promise;
      return {
        data: {},
        dispose: () => {
          disposes += 1;
        },
      };
    },
  });
  manager.setWorld("w1");

  manager.update({ x: 5, z: 5 }); // starts loading
  manager.update({ x: 500, z: 5 }); // teleport away mid-load -> cancel
  manager.update({ x: 5, z: 5 }); // teleport back -> must not start a second load
  assert.equal(loads, 1);

  gate.resolve();
  await tick();
  await tick();
  // The abandoned load's content is disposed exactly once, never published.
  // The queued re-entry load starts as soon as the abandoned builder settles
  // (the two never run builders for the same section concurrently).
  assert.equal(disposes, 1);
  for (let i = 0; i < 4; i++) await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);
  assert.equal(loads, 2);
});

test("failed loads record an error and retry with backoff, then succeed", async () => {
  let now = 1000;
  const { manager } = makeManager({ now: () => now });
  let attempts = 0;
  manager.register({
    id: "w1:flaky",
    worldId: "w1",
    bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
    load: async () => {
      attempts += 1;
      if (attempts < 3) throw new Error(`boom-${attempts}`);
      return { data: {} };
    },
  });
  manager.setWorld("w1");

  manager.update({ x: 5, z: 5 });
  await tick();
  let snap = manager.getSnapshot();
  assert.equal(snap.counts.failed, 1);
  assert.equal(snap.sections[0].error, "boom-1");
  assert.ok(snap.sections[0].nextRetryInMs > 0);

  // Immediate updates do not retry before the backoff elapses.
  manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(attempts, 1);

  now += 1000; // past first backoff (10 ms)
  manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(attempts, 2);

  now += 1000; // past second backoff (20 ms)
  manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);
  assert.equal(manager.getSnapshot().sections[0].error, null);
});

test("critical sections load anywhere and never unload", async () => {
  const { manager } = makeManager();
  const s = section("w1:core", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, { critical: true });
  manager.register(s.def);
  manager.setWorld("w1");

  manager.update({ x: 5000, z: 5000 });
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);

  manager.update({ x: 9000, z: 9000 });
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);
  assert.equal(s.counters.disposes, 0);
});

test("switching worlds unloads the previous world and only streams the new one", async () => {
  const { manager, unloaded } = makeManager();
  const a = section("w1:a", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
  const b = section("w2:b", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, { worldId: "w2" });
  manager.register(a.def);
  manager.register(b.def);
  manager.setWorld("w1");
  manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);

  manager.setWorld("w2");
  assert.ok(unloaded.includes("w1:a"), "previous world section unloaded on switch");
  assert.equal(a.counters.disposes, 1);
  assert.equal(manager.getSnapshot().counts.loaded, 0);

  manager.update({ x: 5, z: 5 });
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);
  assert.equal(b.counters.loads, 1);
  assert.equal(a.counters.loads, 1, "w1 section does not reload under w2");
});

test("concurrency cap is respected and nearest sections load first", async () => {
  const { manager } = makeManager({ maxConcurrentLoads: 1 });
  const gate = deferred();
  const started = [];
  const mk = (id, x) => ({
    id,
    worldId: "w1",
    bounds: { minX: x, maxX: x + 10, minZ: 0, maxZ: 10 },
    load: async () => {
      started.push(id);
      await gate.promise;
      return { data: {} };
    },
  });
  manager.register(mk("w1:far", 300));
  manager.register(mk("w1:near", 20));
  manager.setWorld("w1");

  // Player at x=0: near is 10 m away, far is 290 m away but within loadRadius? No: 290 > 100.
  // Use a wide loadRadius manager instead to exercise priority with both desired.
  manager.disposeAll();

  const wide = makeManager({ maxConcurrentLoads: 1, loadRadius: 1000, unloadRadius: 1600 });
  wide.manager.register(mk("w1:far", 300));
  wide.manager.register(mk("w1:near", 20));
  wide.manager.setWorld("w1");
  wide.manager.update({ x: 0, z: 5 });
  await tick();
  assert.deepEqual(started.slice(-1), ["w1:near"], "nearest section starts first");
  assert.equal(wide.manager.getSnapshot().inFlight, 1, "cap of 1 respected");
  gate.resolve();
  for (let i = 0; i < 6; i++) await tick();
  assert.equal(wide.manager.getSnapshot().counts.loaded, 2);
});

test("forceAllLoaded loads every active-world section regardless of distance", async () => {
  const { manager } = makeManager({ forceAllLoaded: true });
  const s = section("w1:a", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
  manager.register(s.def);
  manager.setWorld("w1");
  manager.update({ x: 9999, z: 9999 });
  await tick();
  assert.equal(manager.getSnapshot().counts.loaded, 1);
});

test("disposeAll cancels in-flight loads and disposes content exactly once", async () => {
  const { manager } = makeManager();
  const gate = deferred();
  let disposes = 0;
  manager.register({
    id: "w1:a",
    worldId: "w1",
    bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
    load: async () => {
      await gate.promise;
      return {
        data: {},
        dispose: () => {
          disposes += 1;
        },
      };
    },
  });
  manager.setWorld("w1");
  manager.update({ x: 5, z: 5 });
  manager.disposeAll();
  manager.disposeAll(); // idempotent
  gate.resolve();
  await tick();
  await tick();
  assert.equal(disposes, 1, "late content disposed once");
  assert.equal(manager.getSnapshot().counts.loaded, 0);
});

test("snapshot reports totals, queue and recent events for diagnostics", async () => {
  const { manager, events } = makeManager();
  const s = section("w1:a", { minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
  manager.register(s.def);
  manager.setWorld("w1");
  manager.update({ x: 5, z: 5 });
  await tick();
  const snap = manager.getSnapshot();
  assert.equal(snap.worldId, "w1");
  assert.equal(snap.totals.loadsCompleted, 1);
  assert.ok(snap.totals.totalLoadMs >= 0);
  assert.ok(snap.recentEvents.length > 0);
  assert.ok(events.some((e) => e.type === "load-complete" && e.sectionId === "w1:a"));
  assert.equal(snap.sections[0].loadCount, 1);
});
