import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const { createTraversalAdapterFromWalker } = await import("../../components/shared/traversal/createTraversalAdapterFromTerrain.ts");
const simModule = await import("../../lib/framework/traversal/PlayerSimulation.ts");

test("crouch state is published in snapshot", () => {
  simModule.resetPlayerSimulationForTests();
  simModule.getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = simModule.createPlayerFrame();
  frame.state = "crouch";
  frame.grounded = true;
  frame.crouched = true;
  simModule.getPlayerSimulation().applyFrame(frame);
  const snap = simModule.getPlayerSimulation().snapshot();
  assert.equal(snap.state, "crouch");
  assert.equal(snap.crouched, true);
});

test("standing clearance can be modeled by canStand callback", () => {
  const config = {
    caseId: "test-case",
    height: () => 0,
    colliders: [],
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    spawn: { x: 0, z: 0, yaw: 0 },
    canStand: (x, z, feetY) => !(x === 1 && z === 1 && feetY === 0),
  };
  const adapter = createTraversalAdapterFromWalker(config);
  assert.equal(adapter.caseId, "test-case");
  assert.equal(config.canStand(0, 0, 0), true);
  assert.equal(config.canStand(1, 1, 0), false);
});

test("crouch and jump states remain compatible", () => {
  simModule.resetPlayerSimulationForTests();
  simModule.getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = simModule.createPlayerFrame();
  frame.state = "jump";
  frame.grounded = false;
  frame.crouched = true;
  frame.velocity.y = 2;
  simModule.getPlayerSimulation().applyFrame(frame);
  const snap = simModule.getPlayerSimulation().snapshot();
  assert.equal(snap.state, "jump");
  assert.equal(snap.crouched, true);
});
