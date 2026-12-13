import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const simModule = await import("../../lib/framework/traversal/PlayerSimulation.ts");
const managerModule = await import("../../lib/framework/TraversalManager.ts");
const wittenoom = await import("../../components/case04/WittenoomTraversalAdapter.ts");

const {
  createPlayerFrame,
  getPlayerSimulation,
  resetPlayerSimulationForTests,
  getPlayerTraversalSnapshot,
} = simModule;
const { getTraversalManager } = managerModule;
const { WITTENOOM_TRAVERSAL } = wittenoom;

test("canonical snapshot contains the published traversal fields", () => {
  resetPlayerSimulationForTests();
  const frame = createPlayerFrame();
  frame.pose = { x: 1, y: 2, z: 3 };
  frame.velocity = { x: 0.5, y: -0.25, z: -0.75 };
  frame.yaw = 1.2;
  frame.pitch = -0.3;
  frame.grounded = true;
  frame.crouched = true;
  frame.state = "walk";
  frame.support = "ground";
  frame.water = { phase: "wading", depth: 0.4, surfaceY: 1.5, submerged: false };
  getPlayerSimulation().enterWorld("case-04", { x: 1, z: 3, y: 2, yaw: 1.2, pitch: -0.3 });
  getPlayerSimulation().applyFrame(frame);

  const snapshot = getPlayerSimulation().snapshot();
  assert.equal(snapshot.worldId, "case-04");
  assert.deepEqual(snapshot.pose, { x: 1, y: 2, z: 3 });
  assert.deepEqual(snapshot.velocity, { x: 0.5, y: -0.25, z: -0.75 });
  assert.equal(snapshot.yaw, 1.2);
  assert.equal(snapshot.pitch, -0.3);
  assert.equal(snapshot.grounded, true);
  assert.equal(snapshot.crouched, true);
  assert.equal(snapshot.state, "walk");
  assert.equal(snapshot.support, "ground");
  assert.deepEqual(snapshot.water, { phase: "wading", depth: 0.4, surfaceY: 1.5, submerged: false });
  assert.equal(typeof snapshot.frames, "number");
  assert.equal(typeof snapshot.epoch, "number");
});

test("unavailable fields use explicit unknown states", () => {
  resetPlayerSimulationForTests();
  const snapshot = getPlayerSimulation().snapshot();
  assert.equal(snapshot.worldId, null);
  assert.equal(snapshot.support, "unknown");
  assert.deepEqual(snapshot.water, { phase: "dry", depth: 0, surfaceY: 0, submerged: false });
  assert.equal(snapshot.state, "idle");
});

test("grounded and airborne publication are distinguishable", () => {
  resetPlayerSimulationForTests();
  getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = createPlayerFrame();
  frame.grounded = false;
  frame.state = "falling";
  frame.velocity.y = -4;
  getPlayerSimulation().applyFrame(frame);
  const airborne = getPlayerSimulation().snapshot();
  assert.equal(airborne.grounded, false);
  assert.equal(airborne.state, "falling");
  assert.equal(airborne.velocity.y, -4);

  const groundedFrame = createPlayerFrame();
  groundedFrame.grounded = true;
  groundedFrame.state = "walk";
  groundedFrame.velocity.y = 0;
  getPlayerSimulation().applyFrame(groundedFrame);
  const grounded = getPlayerSimulation().snapshot();
  assert.equal(grounded.grounded, true);
  assert.equal(grounded.state, "walk");
});

test("water and immersion state publication", () => {
  resetPlayerSimulationForTests();
  getPlayerSimulation().enterWorld("case-03", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = createPlayerFrame();
  frame.state = "swim-dive";
  frame.support = "water";
  frame.water = { phase: "dive", depth: 3, surfaceY: -6.5, submerged: true };
  getPlayerSimulation().applyFrame(frame);
  const snapshot = getPlayerSimulation().snapshot();
  assert.equal(snapshot.water.phase, "dive");
  assert.equal(snapshot.water.depth, 3);
  assert.equal(snapshot.water.surfaceY, -6.5);
  assert.equal(snapshot.water.submerged, true);
  assert.equal(snapshot.state, "swim-dive");
});

test("ladder attachment publication", () => {
  resetPlayerSimulationForTests();
  getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = createPlayerFrame();
  frame.state = "ladder";
  frame.support = "ladder";
  getPlayerSimulation().applyFrame(frame);
  const snapshot = getPlayerSimulation().snapshot();
  assert.equal(snapshot.state, "ladder");
  assert.equal(snapshot.support, "ladder");
});

test("publication updates order and frame counter", () => {
  resetPlayerSimulationForTests();
  getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const first = createPlayerFrame();
  first.pose.x = 1;
  first.state = "walk";
  getPlayerSimulation().applyFrame(first);
  const afterFirst = getPlayerSimulation().snapshot();
  assert.equal(afterFirst.pose.x, 1);
  assert.equal(afterFirst.frames, 1);

  const second = createPlayerFrame();
  second.pose.x = 2;
  second.state = "run";
  getPlayerSimulation().applyFrame(second);
  const afterSecond = getPlayerSimulation().snapshot();
  assert.equal(afterSecond.pose.x, 2);
  assert.equal(afterSecond.state, "run");
  assert.equal(afterSecond.frames, 2);
  assert.ok(afterSecond.stateHistory.length >= 1);
});

test("snapshot is read-only for consumers", () => {
  resetPlayerSimulationForTests();
  getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const snapshot = getPlayerSimulation().snapshot();
  snapshot.pose.x = 999;
  snapshot.water.depth = 999;
  const fresh = getPlayerSimulation().snapshot();
  assert.notEqual(fresh.pose.x, 999);
  assert.notEqual(fresh.water.depth, 999);
});

test("TraversalManager exposes the same snapshot", () => {
  resetPlayerSimulationForTests();
  const manager = getTraversalManager();
  manager.player.enterWorld("case-04", { x: 5, z: 6, y: 1, yaw: 0.5 });
  const frame = createPlayerFrame();
  frame.pose = { x: 5, y: 1, z: 6 };
  frame.state = "idle";
  manager.applyFrame(frame);
  const viaManager = manager.getPlayerSnapshot();
  const viaPlayer = getPlayerSimulation().snapshot();
  assert.deepEqual(viaManager, viaPlayer);
  assert.deepEqual(getPlayerTraversalSnapshot(), viaPlayer);
});

test("Wittenoom compatibility through the manager path", () => {
  resetPlayerSimulationForTests();
  const manager = getTraversalManager();
  manager.registerEnvironment(WITTENOOM_TRAVERSAL);
  manager.player.enterWorld(WITTENOOM_TRAVERSAL.caseId, {
    x: WITTENOOM_TRAVERSAL.spawn.x,
    z: WITTENOOM_TRAVERSAL.spawn.z,
    y: WITTENOOM_TRAVERSAL.ground(WITTENOOM_TRAVERSAL.spawn.x, WITTENOOM_TRAVERSAL.spawn.z),
    yaw: WITTENOOM_TRAVERSAL.spawn.yaw,
  });
  const snapshot = manager.getPlayerSnapshot();
  assert.equal(snapshot.worldId, "case-04");
  assert.equal(snapshot.state, "idle");
  assert.equal(manager.environmentProblems().length, 0);
});
