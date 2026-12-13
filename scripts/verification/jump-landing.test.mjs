import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const THREE = await import("three");
const {
  AdvancedLocomotionController,
  ADVANCED_LOCOMOTION,
} = await import("../../components/shared/AdvancedLocomotion.ts");
const { resolveTraversalState } = await import("../../lib/framework/traversal/TraversalStateModel.ts");

function makeProbe({ sample = () => ({ height: 0, solid: true }), blocked = () => false } = {}) {
  return { sample, blocked };
}

function step(controller, overrides = {}) {
  const input = {
    dt: 1 / 60,
    x: 0,
    z: 0,
    feetY: 0,
    yaw: 0,
    desiredVelocity: new THREE.Vector2(0, 0),
    velocity: new THREE.Vector2(0, 0),
    localForward: 0,
    localStrafe: 0,
    crouched: false,
    sprinting: false,
    sidleRequested: false,
    traversalRequested: false,
    jumpRequested: false,
    probe: makeProbe(),
    motionStrength: 1,
    ...overrides,
  };
  return controller.update(input);
}

test("jump initiates only while grounded", () => {
  const controller = new AdvancedLocomotionController();
  const result = step(controller, { jumpRequested: true });
  assert.equal(result.state, "jump");
  assert.equal(result.grounded, false);
  assert.ok(result.verticalVelocity > 0);
});

test("jump is rejected while airborne", () => {
  const controller = new AdvancedLocomotionController();
  step(controller, { jumpRequested: true });
  const airborne = step(controller, { feetY: controller.feetY, jumpRequested: true });
  assert.ok(!airborne.grounded);
  // A second request does not reset the upward velocity to a fresh impulse.
  assert.ok(airborne.verticalVelocity <= ADVANCED_LOCOMOTION.JUMP_VELOCITY);
});

test("upward velocity decreases to an apex then falls", () => {
  const controller = new AdvancedLocomotionController();
  let result = step(controller, { jumpRequested: true });
  const velocities = [result.verticalVelocity];
  for (let i = 0; i < 40; i++) {
    result = step(controller, { feetY: result.feetY, x: i * 0.01 });
    velocities.push(result.verticalVelocity);
  }
  assert.ok(velocities.some((v) => v <= 0), "velocity should reach or pass zero");
  assert.ok(result.state === "jump" || result.state === "falling");
});

test("landing on level ground restores grounded state", () => {
  const controller = new AdvancedLocomotionController();
  let result = step(controller, { jumpRequested: true });
  let landed = false;
  for (let i = 0; i < 120 && !landed; i++) {
    result = step(controller, { feetY: Math.max(0, result.feetY), x: result.feetY * 0 });
    if (result.grounded) landed = true;
  }
  assert.equal(landed, true);
  assert.equal(result.grounded, true);
  assert.equal(result.feetY, 0);
});

test("landing on uneven terrain uses sampled height", () => {
  const controller = new AdvancedLocomotionController();
  const probe = makeProbe({ sample: () => ({ height: 1.25, solid: true }) });
  let result = step(controller, { jumpRequested: true, probe });
  let landed = false;
  for (let i = 0; i < 120 && !landed; i++) {
    result = step(controller, { feetY: Math.max(1.25, result.feetY), probe });
    if (result.grounded) landed = true;
  }
  assert.equal(landed, true);
  assert.ok(Math.abs(result.feetY - 1.25) < 0.05);
});

test("ceiling obstruction prevents jump", () => {
  const controller = new AdvancedLocomotionController();
  const probe = makeProbe({ blocked: () => true });
  const result = step(controller, { jumpRequested: true, probe });
  assert.equal(result.grounded, true);
  assert.equal(result.state, "idle");
});

test("falling from an edge without jumping starts a fall", () => {
  const controller = new AdvancedLocomotionController();
  const probe = makeProbe({ sample: () => ({ height: -10, solid: false }) });
  const result = step(controller, { probe, feetY: 0 });
  assert.equal(result.grounded, false);
  assert.equal(result.state, "falling");
});

test("landing on elevated geometry does not snap early", () => {
  const controller = new AdvancedLocomotionController();
  const probe = makeProbe({ sample: () => ({ height: 2, solid: true }) });
  // Start above the platform.
  controller.reset(0, 0, 4, 0);
  let result = step(controller, { feetY: 4, probe });
  let landed = false;
  for (let i = 0; i < 180 && !landed; i++) {
    result = step(controller, { feetY: Math.max(2, result.feetY), probe });
    if (result.grounded) landed = true;
  }
  assert.equal(landed, true);
  assert.ok(Math.abs(result.feetY - 2) < 0.05);
});

test("input release allows another jump", () => {
  const controller = new AdvancedLocomotionController();
  let result = step(controller, { jumpRequested: true });
  for (let i = 0; i < 120; i++) {
    result = step(controller, { feetY: Math.max(0, result.feetY), jumpRequested: false });
  }
  assert.equal(result.grounded, true);
  const second = step(controller, { feetY: result.feetY, jumpRequested: true });
  assert.equal(second.state, "jump");
  assert.equal(second.grounded, false);
});

test("snapshot state transition for jump", async () => {
  const simModule = await import("../../lib/framework/traversal/PlayerSimulation.ts");
  const { createPlayerFrame, getPlayerSimulation, resetPlayerSimulationForTests } = simModule;
  resetPlayerSimulationForTests();
  getPlayerSimulation().enterWorld("case-04", { x: 0, z: 0, y: 0, yaw: 0 });
  const frame = createPlayerFrame();
  frame.state = "jump";
  frame.grounded = false;
  frame.velocity.y = 3;
  getPlayerSimulation().applyFrame(frame);
  const snapshot = getPlayerSimulation().snapshot();
  assert.equal(snapshot.state, "jump");
  assert.equal(snapshot.grounded, false);
  assert.equal(resolveTraversalState({ grounded: false, water: "dry", speed: 0, verticalVelocity: 3, jumping: true }), "jump");
});
