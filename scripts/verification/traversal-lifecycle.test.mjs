/**
 * Lifecycle and transition-audit checks for the unified traversal layer
 * (Phase 3.1).
 *
 * Covers the process-wide record and manager under StrictMode-style remounts,
 * HMR-style module re-evaluation, repeated world switches, section unload and
 * reload, stale frames and illegal state changes.
 *
 * Run with: node --test scripts/verification/traversal-lifecycle.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const simulationModule = await import("../../lib/framework/traversal/PlayerSimulation.ts");
const managerModule = await import("../../lib/framework/TraversalManager.ts");
// A second evaluation of the same modules, as a second bundle chunk does at
// runtime. Both must resolve the same globalThis record and manager.
const simulationModuleAgain = await import(
  "../../lib/framework/traversal/PlayerSimulation.ts?second-bundle"
);
const managerModuleAgain = await import(
  "../../lib/framework/TraversalManager.ts?second-bundle"
);
const stateModel = await import("../../lib/framework/traversal/TraversalStateModel.ts");
const adapterModule = await import("../../lib/framework/traversal/TraversalEnvironmentAdapter.ts");

const {
  PlayerSimulation,
  createPlayerFrame,
  getPlayerSimulation,
  resetPlayerSimulationForTests,
} = simulationModule;
const { TraversalManager, getTraversalManager, resetTraversalManagerForTests } = managerModule;
const { createTraversalAdapter } = adapterModule;
const { canTransition, transitionTraversalState } = stateModel;

function frame(worldId, state = "idle", x = 0, y = 0, z = 0) {
  const f = createPlayerFrame();
  f.worldId = worldId;
  f.pose.x = x;
  f.pose.y = y;
  f.pose.z = z;
  f.state = state;
  return f;
}

function adapter(caseId, spawn = { x: 4, z: 6, yaw: 1 }) {
  return createTraversalAdapter({
    caseId,
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
    spawn,
    ground: () => 3,
  });
}

test("one realm, one record and one manager across module evaluations", () => {
  resetPlayerSimulationForTests();
  resetTraversalManagerForTests();
  assert.equal(
    getPlayerSimulation(),
    simulationModuleAgain.getPlayerSimulation(),
    "second bundle got a different player record",
  );
  assert.equal(
    getTraversalManager(),
    managerModuleAgain.getTraversalManager(),
    "second bundle got a different traversal manager",
  );
});

test("StrictMode remount of the same world keeps pose, state and frames", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-04", { x: 1, z: 2, y: 3, yaw: 0.4 });
  sim.applyFrame(frame("case-04", "walk", 12, 3, -4));
  sim.applyFrame(frame("case-04", "run", 13, 3, -4));
  const before = sim.snapshot();

  // Mount effect runs twice: cleanup must not unregister/rewrite the record.
  sim.enterWorld("case-04", { x: 1, z: 2, y: 3, yaw: 0.4 });
  sim.enterWorld("case-04", { x: 1, z: 2, y: 3, yaw: 0.4 });
  const after = sim.snapshot();

  assert.equal(after.epoch, before.epoch);
  assert.equal(after.worldEntries, before.worldEntries);
  assert.deepEqual(after.pose, before.pose);
  assert.equal(after.state, before.state);
  assert.equal(after.frames, before.frames);
  assert.equal(after.worldId, "case-04");
});

test("world switch replaces the record; late frames from the old world are rejected", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-03", { x: -4, z: 55, y: 0, yaw: 0 });
  sim.applyFrame(frame("case-03", "swim-dive", -4, -6, 55));

  sim.enterWorld("case-04", { x: 225, z: -220, y: 0.2, yaw: 0 });
  const entered = sim.snapshot();
  assert.equal(entered.worldId, "case-04");
  assert.equal(entered.epoch, 2);
  assert.equal(entered.state, "idle");
  assert.equal(entered.water.phase, "dry");
  assert.deepEqual(entered.pose, { x: 225, y: 0.2, z: -220 });

  assert.equal(sim.applyFrame(frame("case-03", "walk", -4, 0, 60)), false);
  assert.equal(sim.snapshot().staleFrameRejections, 1);
  assert.deepEqual(sim.snapshot().pose, entered.pose);
});

test("Borovsko → Wittenoom → Borovsko keeps one entry per world and no stale water", () => {
  const sim = new PlayerSimulation();
  const order = [
    ["case-03", { x: -4, z: 55, y: 0, yaw: 0 }],
    ["case-04", { x: 225, z: -220, y: 0.5, yaw: 1 }],
    ["case-03", { x: -4, z: 55, y: 0, yaw: 0 }],
    ["case-04", { x: 225, z: -220, y: 0.5, yaw: 1 }],
  ];
  for (const [id, spawn] of order) {
    sim.enterWorld(id, spawn);
    sim.applyFrame(frame(id, "walk", spawn.x + 1, spawn.y, spawn.z));
  }
  const snapshot = sim.snapshot();
  assert.equal(snapshot.epoch, 4);
  assert.equal(snapshot.worldEntries, 4);
  assert.equal(snapshot.worldId, "case-04");
  assert.equal(snapshot.water.phase, "dry");
  assert.equal(snapshot.state, "walk");
  assert.equal(snapshot.staleFrameRejections, 0);
  assert.equal(snapshot.resetsDuringTransition, 0);
});

test("section load, unload and reload never reset the record", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-03", { x: 0, z: 0, y: 0, yaw: 0 });
  sim.applyFrame(frame("case-03", "wade", 1, -0.2, 2));
  const before = sim.snapshot();

  sim.beginSectionTransition("borovsko:reservoir");
  sim.applyFrame(frame("case-03", "swim-surface", 2, -0.4, 3));
  sim.endSectionTransition("borovsko:reservoir");
  sim.beginSectionTransition("borovsko:bridge");
  sim.endSectionTransition("borovsko:bridge"); // atomic unload
  sim.beginSectionTransition("borovsko:bridge");
  sim.applyFrame(frame("case-03", "swim-surface", 3, -0.4, 4));
  sim.endSectionTransition("borovsko:bridge");

  const after = sim.snapshot();
  assert.equal(after.sectionTransitions.opened, 3);
  assert.equal(after.sectionTransitions.closed, 3);
  assert.deepEqual(after.sectionTransitions.inFlight, []);
  assert.equal(after.resetsDuringTransition, 0);
  assert.equal(after.frames, before.frames + 2);
  assert.deepEqual(after.velocity, before.velocity);

  // Re-entering the same world while a section is in flight is counted, not
  // applied: a remount must not move the body.
  sim.beginSectionTransition("borovsko:terrain:4:4");
  const frozen = sim.snapshot();
  sim.enterWorld("case-03", { x: 99, z: 99, y: 99, yaw: 0 });
  const counted = sim.snapshot();
  assert.equal(counted.resetsDuringTransition, 1);
  assert.deepEqual(counted.pose, frozen.pose);
});

test("illegal state changes are reported, accepted and never silent", () => {
  const sim = new PlayerSimulation();
  sim.enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  sim.applyFrame(frame("case-04", "walk", 1, 0, 0));
  sim.applyFrame(frame("case-04", "run", 2, 0, 0));
  // fall → run is not in the shared table; the solver's frame still wins.
  sim.applyFrame(frame("case-04", "fall", 3, 0, 0));
  sim.applyFrame(frame("case-04", "run", 4, 0, 0));

  const snapshot = sim.snapshot();
  assert.equal(snapshot.state, "run");
  assert.equal(snapshot.pose.x, 4);
  assert.equal(snapshot.stateTransitions, 3);
  assert.equal(snapshot.illegalStateTransitions, 1);
  assert.deepEqual(snapshot.stateHistory.at(-1), {
    frame: 3,
    from: "fall",
    to: "run",
    legal: false,
  });
  assert.equal(canTransition("fall", "run"), false);
});

test("real controller sequences are legal in the shared table", () => {
  const sequences = [
    ["idle", "walk", "run", "stumble", "land", "interact", "idle"],
    ["idle", "crouch", "ladder", "walk"],
    ["walk", "fall", "swim-surface", "swim-dive", "wade", "land", "idle"],
    ["run", "sidle", "crouch", "squeeze", "walk"],
    ["fall", "ledge-hang", "swim-dive", "swim-surface", "land", "wade"],
    ["climb", "land", "interact", "walk"],
  ];
  for (const sequence of sequences) {
    for (let i = 1; i < sequence.length; i++) {
      const verdict = transitionTraversalState(sequence[i - 1], sequence[i]);
      assert.equal(
        verdict.ok,
        true,
        `${sequence[i - 1]} → ${sequence[i]} is refused (${sequence.join(" > ")})`,
      );
    }
  }
});

test("ledge hang persists until an exit observation", () => {
  const { resolveTraversalState } = stateModel;
  const hanging = {
    grounded: false,
    water: "dry",
    ledgeHang: true,
    speed: 0,
    verticalVelocity: 0,
  };
  for (let i = 0; i < 240; i++) {
    assert.equal(resolveTraversalState(hanging), "ledge-hang");
  }
  // Releasing the ledge is a fall; mantling it is a climb once grounded.
  assert.equal(
    resolveTraversalState({ ...hanging, ledgeHang: false, verticalVelocity: -2 }),
    "fall",
  );
  assert.ok(canTransition("ledge-hang", "fall"));
  assert.ok(canTransition("ledge-hang", "climb"));
});

test("manager registration is idempotent and removable", () => {
  const manager = new TraversalManager();
  const first = manager.registerEnvironment(adapter("case-03"));
  assert.deepEqual(first.problems, []);
  manager.registerEnvironment(adapter("case-03", { x: 1, z: 1, yaw: 0 }));
  assert.equal(manager.snapshot().environments.length, 1, "duplicate adapter registered");
  manager.registerEnvironment(adapter("case-04"));
  assert.equal(manager.snapshot().environments.length, 2);

  assert.equal(manager.unregisterEnvironment("case-04"), true);
  assert.equal(manager.getEnvironment("case-04"), null);
  assert.equal(manager.snapshot().environments.length, 1);
  assert.equal(manager.unregisterEnvironment("case-04"), false);

  manager.clearEnvironments();
  assert.equal(manager.snapshot().environments.length, 0);
});

test("manager enterEnvironment uses the adapter spawn and ground once per world", () => {
  const manager = new TraversalManager();
  manager.registerEnvironment(adapter("case-04", { x: 7, z: 9, yaw: 0.25 }));
  manager.enterEnvironment("case-04");
  const first = manager.player.snapshot();
  assert.deepEqual(first.pose, { x: 7, y: 3, z: 9 });
  assert.equal(first.worldId, "case-04");

  manager.applyFrame(frame("case-04", "walk", 8, 3, 9));
  manager.enterEnvironment("case-04");
  const again = manager.player.snapshot();
  assert.deepEqual(again.pose, { x: 8, y: 3, z: 9 });
  assert.equal(again.epoch, first.epoch);
});

test("streaming observations never reset the record and dedupe repeated sections", () => {
  const manager = new TraversalManager();
  manager.registerEnvironment(adapter("case-04"));
  manager.enterEnvironment("case-04");
  manager.applyFrame(frame("case-04", "walk", 1, 3, 6));
  const before = manager.player.snapshot();

  manager.noteStreamingEvent("load-start", "wittenoom:cell:1");
  manager.noteStreamingEvent("load-start", "wittenoom:cell:1");
  manager.noteStreamingEvent("load-complete", "wittenoom:cell:1");
  manager.noteStreamingEvent("unload", "wittenoom:cell:0");

  const after = manager.player.snapshot();
  assert.deepEqual(after.pose, before.pose);
  assert.equal(after.sectionTransitions.opened, 2, "duplicate load-start double-counted");
  assert.equal(after.sectionTransitions.closed, 2);
  assert.deepEqual(after.sectionTransitions.inFlight, []);
  assert.equal(after.resetsDuringTransition, 0);
});
