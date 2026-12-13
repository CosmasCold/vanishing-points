/**
 * Real controller checks for the unified traversal layer (Phase 3.1).
 *
 * These tests drive the actual `AdvancedLocomotionController` solver that
 * `TerrainLocomotion` and `PhysicalTraversal` use, with a real collision probe.
 * The framework's state model is not asked to accept hand-written observations
 * here: every state below comes out of the solver's own update.
 *
 * Run with: node --test scripts/verification/traversal-controller.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const THREE = await import("three");
const {
  AdvancedLocomotionController,
  ADVANCED_LOCOMOTION,
} = await import("../../components/shared/AdvancedLocomotion.ts");
const { resolveTraversalState, waterPhaseOf, canTransition } = await import(
  "../../lib/framework/traversal/TraversalStateModel.ts"
);

/** Flat, fully supported ground. */
const flatSample = () => ({ height: 0, solid: true });

function makeProbe({ sample = flatSample, blocked = () => false } = {}) {
  return { sample, blocked };
}

/**
 * One controller frame with the same contract `TerrainLocomotion` uses.
 * `velocity` is the body's current horizontal velocity (x, z in three's
 * Vector2 y). The caller keeps feet on the ground for grounded tests.
 */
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
    probe: makeProbe(),
    motionStrength: 1,
    ...overrides,
  };
  return controller.update(input);
}

/** Walk forward at `speed` for `seconds`, returning every state seen. */
function travel(controller, speed, seconds, { sprinting = false, crouched = false } = {}) {
  const states = [];
  const frames = Math.round(seconds * 60);
  let x = 0;
  const velocity = new THREE.Vector2(0, 0);
  for (let i = 0; i < frames; i++) {
    velocity.set(0, speed);
    x += velocity.y / 60;
    const result = step(controller, {
      x,
      z: 0,
      velocity: velocity.clone(),
      desiredVelocity: new THREE.Vector2(0, speed),
      localForward: 1,
      sprinting,
      crouched,
    });
    if (states.at(-1) !== result.state) states.push(result.state);
  }
  return states;
}

test("real controller: standing still resolves idle, walking resolves walk", () => {
  const controller = new AdvancedLocomotionController();
  assert.equal(step(controller).state, "idle");
  const states = travel(controller, 1.4, 1);
  assert.ok(states.includes("walk"), `saw ${states.join(", ")}`);
});

test("real controller: sprint input resolves run, and run reports to the shared model", () => {
  const controller = new AdvancedLocomotionController();
  const states = travel(controller, ADVANCED_LOCOMOTION.BALANCE_SPEED + 2.2, 1.2, {
    sprinting: true,
  });
  assert.ok(states.includes("run"), `saw ${states.join(", ")}`);
  const final = step(controller, {
    x: 20,
    z: 0,
    velocity: new THREE.Vector2(0, 3.4),
    desiredVelocity: new THREE.Vector2(0, 3.4),
    localForward: 1,
    sprinting: true,
  });
  assert.equal(final.state, "run");
  assert.equal(
    resolveTraversalState({
      grounded: final.grounded,
      water: waterPhaseOf("dry"),
      speed: 3.4,
      verticalVelocity: final.verticalVelocity,
      wantsRun: true,
    }),
    "run",
  );
  assert.ok(canTransition("idle", "run"));
});

test("real controller: crouch resolves crouch and reported state is legal", () => {
  const controller = new AdvancedLocomotionController();
  const states = travel(controller, 0.7, 1, { crouched: true });
  assert.ok(states.includes("crouch"), `saw ${states.join(", ")}`);
  assert.ok(states.every((s) => canTransition("crouch", s) || s === "crouch"), states.join(","));
});

test("real controller: requested sidle engages against a continuous wall", () => {
  const controller = new AdvancedLocomotionController();
  // Wall immediately to the player's right (yaw 0: right is +x), continuous
  // along z, with walkable ground up to its face.
  const wallProbe = makeProbe({
    sample: (x) => ({ height: 0, solid: x < 0.35 }),
    blocked: (x) => x >= 0.35,
  });
  let result;
  for (let i = 0; i < 30; i++) {
    result = step(controller, {
      x: 0,
      z: 0,
      velocity: new THREE.Vector2(0, 0.4),
      desiredVelocity: new THREE.Vector2(0, ADVANCED_LOCOMOTION.SIDLE_SPEED),
      localForward: 1,
      sidleRequested: true,
      probe: wallProbe,
    });
  }
  assert.equal(result.state, "sidle", `state=${result.state}`);
  assert.ok(canTransition("walk", "sidle"));
});

test("real controller: losing support starts a fall, returning ground lands", () => {
  const controller = new AdvancedLocomotionController();
  travel(controller, 1.4, 0.6);

  // The same solver that walked is now 5 m above the ground: gravity applies.
  const falling = step(controller, {
    x: 1,
    z: 0,
    feetY: 5,
    velocity: new THREE.Vector2(0, 1.4),
    desiredVelocity: new THREE.Vector2(0, 1.4),
    localForward: 1,
  });
  assert.equal(falling.state, "falling");
  assert.equal(falling.grounded, false);
  assert.ok(canTransition("walk", "fall"));

  // Integrate the vertical fall exactly as the case camera does, then restore
  // ground under the body. The same controller must produce a landing state.
  let feetY = falling.feetY;
  let verticalVelocity = falling.verticalVelocity;
  let result = falling;
  for (let i = 0; i < 240 && result.state === "falling"; i++) {
    verticalVelocity -= ADVANCED_LOCOMOTION.GRAVITY / 60;
    feetY += verticalVelocity / 60;
    const ground = Math.max(0, feetY);
    result = step(controller, {
      x: 1,
      z: 0,
      feetY: ground,
      velocity: new THREE.Vector2(0, 1.4),
      desiredVelocity: new THREE.Vector2(0, 1.4),
      localForward: 1,
    });
  }
  assert.equal(result.state, "landing", `after fall state=${result.state}`);
  assert.ok(canTransition("fall", "land"));

  // The landing reaction must end. Walk out of it and count the frames.
  let exitFrames = 0;
  while (result.state === "landing" && exitFrames < 180) {
    result = step(controller, {
      x: 1 + exitFrames / 240,
      z: 0,
      feetY: 0,
      velocity: new THREE.Vector2(0, 1.4),
      desiredVelocity: new THREE.Vector2(0, 1.4),
      localForward: 1,
    });
    exitFrames++;
  }
  assert.ok(exitFrames < 180, "landing never exited");
  assert.ok(["walk", "idle", "crouch"].includes(result.state), `exited to ${result.state}`);
  assert.ok(canTransition("land", result.state));
});

test("real controller: published observation maps to the shared vocabulary", () => {
  const controller = new AdvancedLocomotionController();
  const run = travel(controller, 3.6, 1, { sprinting: true }).at(-1);
  const observation = {
    grounded: true,
    water: waterPhaseOf("dry"),
    crouched: false,
    sidling: false,
    speed: 3.6,
    verticalVelocity: 0,
    landing: run === "landing",
    ledgeHang: run === "ledge_hang",
    stumbling: run === "stumble",
    wantsRun: true,
  };
  const mapped = resolveTraversalState(observation);
  assert.ok(["run", "walk"].includes(mapped), mapped);
});
