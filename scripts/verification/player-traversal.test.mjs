/**
 * Unified traversal framework checks (Phase 3).
 *
 * Covers the framework layer that both environments now share:
 *  1. the single traversal state vocabulary and its transition rules
 *  2. state resolution priority (fall, swim, dive, wade, crouch, run…)
 *  3. the authoritative player record: continuity, stale frames, world switch
 *  4. the environment adapter contract (Wittenoom's real descriptor + a
 *     Borovsko-shaped reservoir descriptor)
 *  5. transitions across streamed section boundaries with the real
 *     WorldStreamingManager while the player keeps moving
 *
 * Run with: node --test scripts/verification/player-traversal.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const stateModel = await import("../../lib/framework/traversal/TraversalStateModel.ts");
const simulationModule = await import("../../lib/framework/traversal/PlayerSimulation.ts");
const adapterModule = await import("../../lib/framework/traversal/TraversalEnvironmentAdapter.ts");
const traversalManagerModule = await import("../../lib/framework/TraversalManager.ts");
const streamingModule = await import("../../lib/framework/WorldStreamingManager.ts");
const wittenoom = await import("../../components/case04/WittenoomTraversalAdapter.ts");
const layout = await import("../../components/case04/wittenoomLayout.ts");

const {
  TRAVERSAL_STATES,
  TRAVERSAL_TRANSITIONS,
  canTransition,
  transitionTraversalState,
  reachableTraversalStates,
  resolveTraversalState,
  waterPhaseOf,
  SUPPORTED_TRAVERSAL_STATES,
  WATER_TRAVERSAL_STATES,
} = stateModel;

const {
  PlayerSimulation,
  createPlayerFrame,
  PLAYER_TELEPORT_DISTANCE,
} = simulationModule;

const {
  createTraversalAdapter,
  validateTraversalAdapter,
  sampleAdapterGround,
  sampleAdapterWater,
  hazardsAt,
  nearbyInteractions,
} = adapterModule;

const { TraversalManager } = traversalManagerModule;
const { WorldStreamingManager } = streamingModule;

const tick = () => new Promise((resolve) => setImmediate(resolve));

/* ------------------------------------------------------ state model ---- */

test("every declared state is reachable from idle through legal transitions", () => {
  const reachable = reachableTraversalStates();
  for (const state of TRAVERSAL_STATES) {
    assert.ok(reachable.has(state), `${state} is unreachable from idle`);
  }
});

test("every state can return to a resting state (no dead ends)", () => {
  const rests = new Set([
    "idle",
    "walk",
    "crouch",
    "wade",
    "swim-surface",
    "swim-dive",
  ]);
  for (const state of TRAVERSAL_STATES) {
    const options = TRAVERSAL_TRANSITIONS[state];
    assert.ok(options.length > 0, `${state} has no allowed next state`);
    assert.ok(
      options.some((next) => rests.has(next) || next === "land"),
      `${state} cannot settle`,
    );
  }
});

test("illegal transitions are refused with a stable code", () => {
  assert.equal(canTransition("swim-dive", "run"), false);
  const refusal = transitionTraversalState("swim-dive", "run");
  assert.equal(refusal.ok, false);
  assert.equal(refusal.code, "illegal-transition");
  assert.equal(transitionTraversalState("idle", "walk").ok, true);
  assert.equal(transitionTraversalState("walk", "walk").ok, true);
  const unknown = transitionTraversalState("nonsense", "walk");
  assert.equal(unknown.ok, false);
  assert.equal(unknown.code, "unknown-state");
});

test("supported and water state sets agree with the transition table", () => {
  for (const state of SUPPORTED_TRAVERSAL_STATES) {
    assert.ok(!WATER_TRAVERSAL_STATES.has(state) || state === "wade");
  }
  assert.ok(WATER_TRAVERSAL_STATES.has("swim-dive"));
  assert.ok(!WATER_TRAVERSAL_STATES.has("fall"));
});

test("resolver priority: dive beats falling, fall beats walking", () => {
  assert.equal(
    resolveTraversalState({ grounded: false, water: "dive", speed: 0, verticalVelocity: -3 }),
    "swim-dive",
  );
  assert.equal(
    resolveTraversalState({ grounded: false, water: "dry", speed: 3, verticalVelocity: -3 }),
    "fall",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "surface-swim", speed: 2, verticalVelocity: 0 }),
    "swim-surface",
  );
});

test("resolver names ground states from observation, not from the caller", () => {
  assert.equal(resolveTraversalState({ grounded: true, water: "dry", speed: 0, verticalVelocity: 0 }), "idle");
  assert.equal(resolveTraversalState({ grounded: true, water: "dry", speed: 1.2, verticalVelocity: 0 }), "walk");
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 3.4, verticalVelocity: 0, wantsRun: true }),
    "run",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 0.6, verticalVelocity: 0, crouched: true }),
    "crouch",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 0.5, verticalVelocity: 0, sidling: true }),
    "sidle",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 0.4, verticalVelocity: 0, squeezing: true }),
    "squeeze",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 2, verticalVelocity: 0, stumbling: true }),
    "stumble",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 1, verticalVelocity: 0, climbing: "ladder" }),
    "ladder",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "dry", speed: 1, verticalVelocity: 0, landing: true }),
    "land",
  );
  assert.equal(
    resolveTraversalState({ grounded: true, water: "wading", speed: 0.7, verticalVelocity: 0 }),
    "wade",
  );
});

test("legacy water modes map onto the unified water phases", () => {
  assert.equal(waterPhaseOf("dry"), "dry");
  assert.equal(waterPhaseOf("wading-shallow"), "wading");
  assert.equal(waterPhaseOf("wading-deep"), "wading");
  assert.equal(waterPhaseOf("surface-swim"), "surface-swim");
  assert.equal(waterPhaseOf("underwater"), "dive");
});

/* --------------------------------------------- authoritative record ---- */

function fillFrame(frame, values) {
  frame.worldId = values.worldId;
  frame.pose.x = values.x;
  frame.pose.y = values.y ?? 0;
  frame.pose.z = values.z;
  frame.velocity.x = values.vx ?? 0;
  frame.velocity.y = values.vy ?? 0;
  frame.velocity.z = values.vz ?? 0;
  frame.yaw = values.yaw ?? 0;
  frame.pitch = 0;
  frame.grounded = values.grounded ?? true;
  frame.crouched = false;
  frame.state = values.state ?? "walk";
  frame.support = values.support ?? "ground";
  frame.water.phase = values.water ?? "dry";
  frame.water.depth = values.depth ?? 0;
  frame.water.surfaceY = values.surfaceY ?? 0;
  frame.water.submerged = values.submerged ?? false;
  return frame;
}

test("walking and running advance the record without teleports", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-04", { x: 0, z: 0, yaw: 0 });
  const frame = createPlayerFrame();
  for (let i = 0; i < 200; i++) {
    assert.equal(
      sim.applyFrame(
        fillFrame(frame, {
          worldId: "case-04",
          x: i * 0.05,
          z: 0,
          vx: 3.0,
          state: i > 50 ? "run" : "walk",
        }),
      ),
      true,
    );
  }
  const snap = sim.snapshot();
  assert.equal(snap.frames, 200);
  assert.equal(snap.teleports, 0);
  assert.equal(snap.state, "run");
  assert.ok(Math.abs(snap.pose.x - 9.95) < 1e-6);
});

test("a single frame jump is counted as a teleport, not as walking", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-03", { x: 0, z: 0, yaw: 0 });
  const frame = createPlayerFrame();
  sim.applyFrame(fillFrame(frame, { worldId: "case-03", x: 0, z: 0 }));
  sim.applyFrame(
    fillFrame(frame, { worldId: "case-03", x: PLAYER_TELEPORT_DISTANCE + 0.5, z: 0 }),
  );
  assert.equal(sim.snapshot().teleports, 1);
});

test("frames from another world are rejected and counted", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-03", { x: 1, z: 2, yaw: 0 });
  const frame = createPlayerFrame();
  const accepted = sim.applyFrame(fillFrame(frame, { worldId: "case-04", x: 50, z: 50 }));
  assert.equal(accepted, false);
  const snap = sim.snapshot();
  assert.equal(snap.staleFrameRejections, 1);
  assert.equal(snap.pose.x, 1, "rejected frame did not move the player");
  assert.equal(snap.pose.z, 2);
});

test("non-finite frames are rejected (no NaN can enter physics state)", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-04", { x: 0, z: 0, yaw: 0 });
  const frame = createPlayerFrame();
  frame.worldId = "case-04";
  frame.pose.x = Number.NaN;
  assert.equal(sim.applyFrame(frame), false);
  assert.ok(Number.isFinite(sim.snapshot().pose.x));
});

test("section transitions never reset pose, velocity, grounded state or state", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-03", { x: -4, z: 55, yaw: Math.PI / 5 });
  const frame = createPlayerFrame();
  sim.applyFrame(
    fillFrame(frame, { worldId: "case-03", x: -4, z: 55, vy: -1.2, grounded: false, state: "fall" }),
  );
  const before = sim.snapshot();
  sim.beginSectionTransition("case-03:terrain-c1r3");
  sim.beginSectionTransition("case-03:veg-sect-c1r3");
  sim.endSectionTransition("case-03:veg-sect-c1r3");
  // Re-entering the same world during a transition (a remount) must not reset.
  sim.enterWorld("case-03", { x: 0, z: 0, yaw: 0 });
  const during = sim.snapshot();
  assert.deepEqual(during.pose, before.pose);
  assert.deepEqual(during.velocity, before.velocity);
  assert.equal(during.state, "fall");
  assert.equal(during.grounded, false);
  assert.equal(during.sectionTransitions.opened, 2);
  assert.equal(during.sectionTransitions.closed, 1);
  assert.equal(during.resetsDuringTransition, 1, "same-world re-entry during a transition is flagged");
  sim.endSectionTransition("case-03:terrain-c1r3");
  assert.equal(sim.snapshot().sectionTransitions.inFlight.length, 0);
});

test("switching world replaces the record instead of inheriting it", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-03", { x: -4, z: 55, y: 1.4, yaw: 1 });
  const frame = createPlayerFrame();
  sim.applyFrame(
    fillFrame(frame, { worldId: "case-03", x: -4, z: -90, vy: 0.8, state: "swim-dive", water: "dive", depth: 4, submerged: true }),
  );
  assert.equal(sim.snapshot().water.phase, "dive");

  sim.enterWorld("case-04", { x: 225, z: -220, y: 12, yaw: Math.PI / 2 });
  const snap = sim.snapshot();
  assert.equal(snap.worldId, "case-04");
  assert.deepEqual(snap.pose, { x: 225, y: 12, z: -220 });
  assert.deepEqual(snap.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(snap.state, "idle");
  assert.equal(snap.water.phase, "dry");
  assert.equal(snap.water.submerged, false);
  assert.equal(snap.epoch, 2);
  assert.equal(snap.frames, 0);

  // A late frame from the previous case cannot move the new case's player.
  assert.equal(sim.applyFrame(fillFrame(frame, { worldId: "case-03", x: -4, z: -90 })), false);
  assert.equal(sim.snapshot().pose.x, 225);
});

/* ------------------------------------------------------- adapters ---- */

test("Wittenoom descriptor is valid and matches its controller geometry", () => {
  const adapter = wittenoom.WITTENOOM_TRAVERSAL;
  assert.deepEqual(validateTraversalAdapter(adapter), []);
  assert.equal(adapter.caseId, "case-04");
  assert.equal(adapter.ground(adapter.spawn.x, adapter.spawn.z), layout.groundHeight(adapter.spawn.x, adapter.spawn.z));
  // Phase 10.5: the Akhuryan River volume in the east gorge channel.
  assert.equal(adapter.water?.surfaceY, layout.RIVER_SURFACE_Y, "Akhuryan surface level matches the layout");
  assert.equal(adapter.water?.depthAt(adapter.spawn.x, adapter.spawn.z), 0, "plateau spawn stays dry");
  assert.equal(adapter.water?.depthAt(451, 322), layout.riverDepth(451, 322), "channel depth matches the layout volume");
  assert.ok(adapter.water.depthAt(451, 322) >= 0, "channel depth is finite");
  const inside = sampleAdapterGround(adapter, adapter.spawn.x, adapter.spawn.z);
  assert.equal(inside.solid, true);
  assert.ok(Number.isFinite(inside.height));
  const outside = sampleAdapterGround(adapter, 5000, 5000);
  assert.equal(outside.solid, false);
});

test("Wittenoom ground stays finite and continuous along a walked line", () => {
  const adapter = wittenoom.WITTENOOM_TRAVERSAL;
  let previous = adapter.ground(200, -220);
  for (let x = 200; x <= 260; x += 0.5) {
    const height = adapter.ground(x, -220);
    assert.ok(Number.isFinite(height), `ground at ${x} is not finite`);
    assert.ok(Math.abs(height - previous) < 0.5, `ground jumped at ${x}`);
    previous = height;
  }
});

/** A Borovsko-shaped environment: analytic valley, constant reservoir surface. */
function makeReservoirAdapter() {
  const surfaceY = -6.5;
  const bed = (x, z) => -4 - 0.02 * Math.abs(x) - 0.03 * Math.max(0, -z);
  return createTraversalAdapter({
    caseId: "case-03-test",
    bounds: { minX: -50, maxX: 50, minZ: -280, maxZ: 200 },
    spawn: { x: -4, z: 55, yaw: Math.PI / 5 },
    ground: bed,
    water: {
      kind: "reservoir",
      surfaceY,
      depthAt: (x, z) => Math.max(0, surfaceY - bed(x, z)),
      bedAt: bed,
    },
    hazards: [{ id: "test:silt", kind: "unstable", minX: -10, maxX: 10, minZ: -200, maxZ: -100 }],
    interactions: [{ id: "test:lamp", x: -8, z: 58, radius: 2 }],
  });
}

test("reservoir descriptor validates and reports depth independent of visuals", () => {
  const adapter = makeReservoirAdapter();
  assert.deepEqual(validateTraversalAdapter(adapter), []);
  const water = sampleAdapterWater(adapter, 0, -100);
  assert.ok(water.depth > 0.3);
  assert.equal(water.surfaceY, -6.5);
  assert.ok(Math.abs(water.bedY - adapter.ground(0, -100)) < 1e-9);
});

test("water surface is constant across a streamed-section boundary", () => {
  // Simulate a section unload/reload: the descriptor is analytic, so every
  // sample must be identical before and after.
  const adapter = makeReservoirAdapter();
  const points = [
    [0, -60],
    [0, -110],
    [0, -163],
    [12, -140],
  ].map(([x, z]) => [x, z, sampleAdapterWater(adapter, x, z)]);
  // A "reload" re-reads the same functions; nothing is cached from sections.
  for (const [x, z, before] of points) {
    const after = sampleAdapterWater(adapter, x, z);
    assert.equal(after.surfaceY, before.surfaceY);
    assert.equal(after.depth, before.depth);
    assert.equal(after.inWater, before.inWater);
  }
});

test("hazard regions and interaction targets are queried by position only", () => {
  const adapter = makeReservoirAdapter();
  assert.equal(hazardsAt(adapter, 0, -150, -6).length, 1);
  assert.equal(hazardsAt(adapter, 0, -20, -6).length, 0);
  const nearby = nearbyInteractions(adapter, -7, 57);
  assert.equal(nearby[0]?.id, "test:lamp");
  assert.equal(nearbyInteractions(adapter, 40, 0).length, 0);
});

test("invalid descriptors report problems instead of failing the game", () => {
  const bad = createTraversalAdapter({
    caseId: "",
    bounds: { minX: 10, maxX: 0, minZ: 0, maxZ: 10 },
    spawn: { x: 999, z: 0, yaw: 0 },
    ground: () => Number.NaN,
  });
  const problems = validateTraversalAdapter(bad);
  assert.ok(problems.length >= 4);
  assert.ok(problems.some((p) => p.includes("caseId")));
  assert.ok(problems.some((p) => p.includes("bounds")));
  assert.ok(problems.some((p) => p.includes("spawn")));
  assert.ok(problems.some((p) => p.includes("ground")));
});

/* -------------------------------- streaming × physics integration ---- */

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function streamedWorld(gate) {
  let loads = 0;
  let disposes = 0;
  const manager = new WorldStreamingManager(
    {
      loadRadius: 60,
      unloadRadius: 120,
      activationRadius: 60,
      maxConcurrentLoads: 1,
    },
    { onLoaded: () => {}, onUnloaded: () => {}, onEvent: () => {} },
  );
  manager.register({
    id: "case-03:terrain-a",
    worldId: "case-03",
    bounds: { minX: 0, maxX: 40, minZ: -40, maxZ: 40 },
    load: async () => {
      loads += 1;
      await gate.promise;
      return { data: {}, dispose: () => { disposes += 1; } };
    },
  });
  manager.register({
    id: "case-03:terrain-b",
    worldId: "case-03",
    bounds: { minX: 80, maxX: 120, minZ: -40, maxZ: 40 },
    load: async () => ({ data: {}, dispose: () => { disposes += 1; } }),
  });
  manager.setWorld("case-03");
  return { manager, stats: () => ({ loads, disposes }) };
}

test("player walks across a streamed section boundary while sections load and unload", async () => {
  const gate = deferred();
  const { manager } = streamedWorld(gate);
  const traversal = new TraversalManager();
  const sim = traversal.player;
  sim.resetForTests();
  sim.enterWorld("case-03", { x: 10, z: 0, yaw: 0 });

  const frame = createPlayerFrame();
  let x = 10;
  const journey = [];
  for (let i = 0; i < 160; i++) {
    x += 0.5; // 0.5 m per frame = 3 m/s at 6 fps; stays under teleport limit
    manager.update({ x, z: 0 });
    assert.equal(
      sim.applyFrame(fillFrame(frame, { worldId: "case-03", x, z: 0, vx: 3, state: "walk" })),
      true,
    );
    journey.push(sim.snapshot());
    if (i === 20) gate.resolve();
    if (i % 20 === 0) await tick();
  }
  const last = sim.snapshot();
  assert.equal(last.teleports, 0, "section transitions never teleport the player");
  assert.equal(last.frames, 160);
  assert.equal(last.worldId, "case-03");
  assert.ok(last.pose.x > 80, "the player crossed the boundary");
  // State was continuous: no frame fell back to idle between steps.
  assert.ok(journey.every((snap) => snap.state === "walk"));
  manager.disposeAll();
});

test("unloading every visual section does not change the physics record", async () => {
  const gate = deferred();
  const { manager } = streamedWorld(gate);
  const traversal = new TraversalManager();
  const sim = traversal.player;
  sim.resetForTests();
  sim.enterWorld("case-03", { x: 10, z: 0, yaw: 0 });

  const frame = createPlayerFrame();
  sim.applyFrame(
    fillFrame(frame, { worldId: "case-03", x: 10, z: -90, vy: 0.6, state: "swim-surface", water: "surface-swim", depth: 5 }),
  );
  const before = sim.snapshot();

  manager.update({ x: 10, z: -90 });
  await tick();
  manager.update({ x: 900, z: 900 }); // leave: everything unloads
  await tick();
  manager.disposeAll();

  const after = sim.snapshot();
  assert.deepEqual(after.pose, before.pose);
  assert.deepEqual(after.velocity, before.velocity);
  assert.equal(after.state, "swim-surface");
  assert.equal(after.water.depth, 5);
  assert.equal(manager.getSnapshot().counts.loaded, 0);
});

test("streaming events open and close transition windows without resets", async () => {
  const gate = deferred();
  const { manager } = streamedWorld(gate);
  const traversal = new TraversalManager();
  traversal.player.resetForTests();
  traversal.player.enterWorld("case-03", { x: 10, z: 0, yaw: 0 });

  manager.subscribe((event) => {
    traversal.noteStreamingEvent(event.type, event.sectionId);
  });
  manager.update({ x: 10, z: 0 });
  await tick();
  gate.resolve();
  await tick();
  await tick();
  manager.update({ x: 900, z: 900 });
  await tick();

  const stats = traversal.player.snapshot().sectionTransitions;
  assert.ok(stats.opened >= 2, "load-start and unload were observed");
  assert.equal(stats.closed, stats.opened, "every opened window was closed");
  assert.equal(traversal.player.snapshot().resetsDuringTransition, 0);
});

test("fresh manager per world has no stale adapter or player state", () => {
  const traversal = new TraversalManager();
  traversal.registerEnvironment(makeReservoirAdapter());
  traversal.enterEnvironment("case-03-test");
  assert.equal(traversal.player.getWorldId(), "case-03-test");
  assert.equal(traversal.environmentProblems().length, 0);

  const other = new TraversalManager();
  other.player.resetForTests();
  assert.equal(other.getEnvironment("case-03-test"), null);
  other.enterEnvironment("case-04");
  assert.equal(other.player.getWorldId(), "case-04");
  assert.equal(other.player.snapshot().pose.x, 0);
});
