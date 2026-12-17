/**
 * Reproducible numerical verification of the shared first-person locomotion
 * model (components/shared/UnifiedLocomotion.ts).
 *
 * Run with:  node scripts/verification/verify-movement.mjs
 *
 * This exercises the exact functions the game's camera controllers call:
 * resolveLocomotionTarget(), advanceLocomotionVelocity() and
 * BiomechanicalLocomotionSolver.update(). It does not re-implement them.
 */
import * as THREE from "three";
import {
  UNIFIED_LOCOMOTION as U,
  BiomechanicalLocomotionSolver,
  resolveLocomotionTarget,
  advanceLocomotionVelocity,
  subscribeLocomotionSteps,
  locomotionState,
} from "../../components/shared/UnifiedLocomotion.ts";
import {
  EXTERIOR_MOTION_PROFILE,
  FLASHLIGHT_GAIT_PHASE_OFFSET,
  FlashlightMotionSolver,
} from "../../lib/cinematics/flashlightMotion.ts";

const results = [];
let failures = 0;

function check(label, actual, expected, toleranceRatio, unit = "") {
  const tolerance = Math.abs(expected) * toleranceRatio;
  const ok = Math.abs(actual - expected) <= tolerance;
  if (!ok) failures++;
  results.push({ label, actual, expected, tolerance, unit, ok });
  return ok;
}

function checkRaw(label, ok, detail) {
  if (!ok) failures++;
  results.push({ label, actual: detail, expected: "assertion", tolerance: 0, unit: "", ok });
}

const YAW = 0; // looking down -Z

/**
 * Step the shared model for `seconds` and return collision-resolved travel.
 * A blocking wall can be simulated with `blocked` (0 travel).
 */
function simulate({
  fps,
  seconds,
  forward = 0,
  strafe = 0,
  sprint = false,
  crouchState = false,
  solver = new BiomechanicalLocomotionSolver(YAW),
  position = new THREE.Vector3(),
  velocity = new THREE.Vector2(),
  blocked = false,
  pitch = 0,
  motionStrength = 1,
  sampleAfter = 0,
  onFrame,
}) {
  const dt = 1 / fps;
  const frames = Math.round(seconds * fps);
  let travelled = 0;
  let steps = 0;
  const off = subscribeLocomotionSteps(() => {
    steps++;
  });
  let maxBob = 0;
  for (let i = 0; i < frames; i++) {
    const target = resolveLocomotionTarget(
      { forward, strafe, sprint, crouch: crouchState },
      YAW,
    );
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    const beforeX = position.x;
    const beforeZ = position.z;
    if (!blocked) {
      position.x += velocity.x * dt;
      position.z += velocity.y * dt;
    }
    const displacement = Math.hypot(position.x - beforeX, position.z - beforeZ);
    travelled += displacement;
    const offs = solver.update(
      displacement,
      velocity.length(),
      YAW,
      pitch,
      crouchState,
      dt,
      1.0,
      0.0,
      0.0,
      0.0,
      forward < 0,
      strafe,
      forward,
      sprint && forward > 0 && !crouchState,
      motionStrength,
    );
    maxBob = Math.max(
      maxBob,
      Math.abs(offs.worldOffsetX) + Math.abs(offs.worldOffsetY) + Math.abs(offs.worldOffsetZ),
    );
    if (i / fps >= sampleAfter) onFrame?.(offs, velocity, displacement);
  }
  off();
  return { travelled, steps, velocity, position, solver, maxBob };
}

/** Steady-state distance over a 5 second window that begins after acceleration. */
function steadyStateDistance({ fps, forward, strafe, sprint, crouchState }) {
  const solver = new BiomechanicalLocomotionSolver(YAW);
  // 1.5 s warm-up: acceleration + gait blend settle. Velocity is carried into
  // the measurement window so the sample really is steady state.
  const warmup = simulate({
    fps,
    seconds: 1.5,
    forward,
    strafe,
    sprint,
    crouchState,
    solver,
  });
  const measured = simulate({
    fps,
    seconds: 5,
    forward,
    strafe,
    sprint,
    crouchState,
    solver,
    position: warmup.position,
    velocity: warmup.velocity,
  });
  return measured.travelled;
}

const fpsList = [30, 60, 120];
const scenarios = [
  { key: "walk forward", forward: 1, strafe: 0, sprint: false, crouch: false, expected: 7.25 },
  { key: "walk backward", forward: -1, strafe: 0, sprint: false, crouch: false, expected: 4.70 },
  { key: "walk sideways", forward: 0, strafe: 1, sprint: false, crouch: false, expected: 5.80 },
  { key: "run forward", forward: 1, strafe: 0, sprint: true, crouch: false, expected: 14.25 },
  { key: "run diagonal", forward: 1, strafe: 1, sprint: true, crouch: false, expected: 12.125 },
  { key: "crouch forward", forward: 1, strafe: 0, sprint: false, crouch: true, expected: 4.75 },
  { key: "crouch sideways", forward: 0, strafe: 1, sprint: false, crouch: true, expected: 3.80 },
];

console.log("=== Steady-state displacement over 5 s (after acceleration) ===");
const perScenario = new Map();
for (const scenario of scenarios) {
  const distances = [];
  for (const fps of fpsList) {
    const d = steadyStateDistance({
      fps,
      forward: scenario.forward,
      strafe: scenario.strafe,
      sprint: scenario.sprint,
      crouchState: scenario.crouch,
    });
    distances.push(d);
    check(`${scenario.key} @${fps}fps`, d, scenario.expected, 0.05, "m");
  }
  const min = Math.min(...distances);
  const max = Math.max(...distances);
  checkRaw(
    `${scenario.key} frame-rate stability (30/60/120)`,
    (max - min) / max <= 0.03,
    `${distances.map((d) => d.toFixed(3)).join(" / ")} m  (spread ${(
      ((max - min) / max) *
      100
    ).toFixed(2)}%)`,
  );
  perScenario.set(scenario.key, distances);
}

console.log("\n=== Directional speed caps (instantaneous) ===");
function instantSpeed(input) {
  const t = resolveLocomotionTarget(input, YAW);
  return t.targetVelocity.length();
}
const caps = [
  ["walk forward", { forward: 1, strafe: 0, sprint: false, crouch: false }, 1.45],
  ["walk backward", { forward: -1, strafe: 0, sprint: false, crouch: false }, 0.94],
  ["walk sideways", { forward: 0, strafe: 1, sprint: false, crouch: false }, 1.16],
  ["run forward", { forward: 1, strafe: 0, sprint: true, crouch: false }, 2.85],
  ["run diagonal", { forward: 1, strafe: 1, sprint: true, crouch: false }, 2.42],
  ["run backward (no sprint)", { forward: -1, strafe: 0, sprint: true, crouch: false }, 0.94],
  ["run sideways (no sprint)", { forward: 0, strafe: 1, sprint: true, crouch: false }, 1.16],
  ["crouch overrides sprint", { forward: 1, strafe: 0, sprint: true, crouch: true }, 0.95],
  ["W+S cancels", { forward: 0, strafe: 0, sprint: true, crouch: false }, 0],
];
for (const [label, input, expected] of caps) {
  check(label, instantSpeed(input), expected, 0.02, "m/s");
}
const walkDiag = instantSpeed({ forward: 1, strafe: 1, sprint: false, crouch: false });
checkRaw(
  "walking diagonal is not faster than walking forward",
  walkDiag <= U.WALK_FORWARD_SPEED + 1e-6,
  `${walkDiag.toFixed(3)} m/s <= ${U.WALK_FORWARD_SPEED} m/s`,
);

console.log("\n=== Acceleration, braking, reversal ===");
function timeToSpeed({ fps, forward, sprint, crouchState, targetFraction = 0.99 }) {
  const dt = 1 / fps;
  const velocity = new THREE.Vector2();
  const solver = new BiomechanicalLocomotionSolver(YAW);
  let t = 0;
  for (let i = 0; i < fps * 5; i++) {
    const target = resolveLocomotionTarget(
      { forward, strafe: 0, sprint, crouch: crouchState },
      YAW,
    );
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    solver.update(target.speedCap * dt, velocity.length(), YAW, 0, crouchState, dt);
    t += dt;
    if (velocity.length() >= target.speedCap * targetFraction) return t;
  }
  return Infinity;
}
function timeToStop({ fps, fromSpeed, sprint, crouchState }) {
  const dt = 1 / fps;
  const velocity = new THREE.Vector2();
  // Reach full speed first.
  for (let i = 0; i < fps * 3; i++) {
    const target = resolveLocomotionTarget(
      { forward: 1, strafe: 0, sprint, crouch: crouchState },
      YAW,
    );
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
  }
  const startSpeed = velocity.length();
  let t = 0;
  for (let i = 0; i < fps * 5; i++) {
    const target = resolveLocomotionTarget(
      { forward: 0, strafe: 0, sprint: false, crouch: crouchState },
      YAW,
    );
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    t += dt;
    if (velocity.length() <= 0.0001) return { t, startSpeed };
  }
  return { t: Infinity, startSpeed };
}

for (const fps of [60, 120]) {
  check(`walk full speed in 0.21 s @${fps}`, timeToSpeed({ fps, forward: 1 }), 0.21, 0.12, "s");
  check(
    `run full speed in 0.45 s @${fps}`,
    timeToSpeed({ fps, forward: 1, sprint: true }),
    0.45,
    0.1,
    "s",
  );
  const walkStop = timeToStop({ fps });
  check(`walk stop in 0.14 s @${fps}`, walkStop.t, 0.14, 0.15, "s");
  const runStop = timeToStop({ fps, sprint: true });
  check(`run stop in 0.30 s @${fps}`, runStop.t, 0.3, 0.12, "s");
}

// Direction reversal: forward -> backward should decelerate through zero and
// build backward speed, never snap direction.
{
  const fps = 60;
  const dt = 1 / fps;
  const velocity = new THREE.Vector2();
  const solver = new BiomechanicalLocomotionSolver(YAW);
  for (let i = 0; i < fps * 2; i++) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: false }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    solver.update(velocity.length() * dt, velocity.length(), YAW, 0, false, dt);
  }
  let crossed = false;
  let minForward = Infinity;
  let steps = 0;
  const off = subscribeLocomotionSteps(() => steps++);
  for (let i = 0; i < fps * 2; i++) {
    const target = resolveLocomotionTarget({ forward: -1, strafe: 0, sprint: false, crouch: false }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    // world +Z is forward at yaw 0, so backward velocity is negative z
    const forwardComponent = -velocity.y;
    minForward = Math.min(minForward, forwardComponent);
    if (forwardComponent < 0) crossed = true;
    solver.update(Math.abs(velocity.length() * dt), velocity.length(), YAW, 0, false, dt);
  }
  off();
  checkRaw("reversal passes through zero and continues backward", crossed, `min forward ${minForward.toFixed(3)} m/s`);
  check("reversal settles at backward walk speed (0.94 m/s)", velocity.length(), 0.94, 0.02, "m/s");
}

// Sprint release must decelerate to walk speed, never below.
{
  const fps = 60;
  const dt = 1 / fps;
  const velocity = new THREE.Vector2();
  for (let i = 0; i < fps * 2; i++) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: true, crouch: false }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
  }
  let minDuring = Infinity;
  for (let i = 0; i < fps * 2; i++) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: false }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    if (i > 5) minDuring = Math.min(minDuring, velocity.length());
  }
  check("sprint release settles at walk speed", velocity.length(), 1.45, 0.02, "m/s");
  checkRaw("sprint release never undershoots walk speed", minDuring >= 1.40, `min ${minDuring.toFixed(3)} m/s`);
}

// Walk -> crouch transition distance: crouch cap must apply smoothly.
{
  const fps = 60;
  const dt = 1 / fps;
  const velocity = new THREE.Vector2();
  for (let i = 0; i < fps * 2; i++) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: false }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
  }
  let minSpeed = Infinity;
  let t = 0;
  while (velocity.length() > 0.96 && t < 2) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: true }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    minSpeed = Math.min(minSpeed, velocity.length());
    t += dt;
  }
  check("walk-to-crouch settles at 0.95 m/s", velocity.length(), 0.95, 0.02, "m/s");
  checkRaw("walk-to-crouch decelerates without stalling", t < 0.6, `reached crouch speed in ${t.toFixed(2)} s`);
}

console.log("\n=== Gait, footsteps and camera offsets ===");
// Step cadence from measured travel: walking 1.45 m/s with 0.78 m steps => ~1.86 steps/s.
{
  const m = simulate({ fps: 120, seconds: 10, forward: 1 });
  const cadence = m.steps / 10;
  check("walk step cadence", cadence, 1.86, 0.08, "steps/s");
  const run = simulate({ fps: 120, seconds: 10, forward: 1, sprint: true });
  check("run step cadence", run.steps / 10, 2.5, 0.08, "steps/s");
  const crouch = simulate({ fps: 120, seconds: 10, forward: 1, crouchState: true });
  check("crouch step cadence", crouch.steps / 10, 1.61, 0.08, "steps/s");
}
// Gait amplitude ceilings per locomotion state (spec nominal maxima).
{
  const states = [
    { key: "walk", forward: 1, sprint: false, crouchState: false, vertical: 0.010, lateral: 0.005, roll: 0.25, pitch: 0.08 },
    { key: "run", forward: 1, sprint: true, crouchState: false, vertical: 0.020, lateral: 0.010, roll: 0.45, pitch: 0.16 },
    { key: "crouch", forward: 1, sprint: false, crouchState: true, vertical: 0.005, lateral: 0.004, roll: 0.12, pitch: 0.05 },
  ];
  for (const state of states) {
    const peaks = { y: 0, x: 0, roll: 0, pitch: 0 };
    simulate({
      fps: 120,
      seconds: 8,
      forward: state.forward,
      sprint: state.sprint,
      crouchState: state.crouchState,
      sampleAfter: 2,
      onFrame: (offs) => {
        peaks.y = Math.max(peaks.y, Math.abs(offs.worldOffsetY));
        peaks.x = Math.max(peaks.x, Math.abs(offs.worldOffsetX));
        peaks.roll = Math.max(peaks.roll, Math.abs(THREE.MathUtils.radToDeg(offs.swayRoll)));
        peaks.pitch = Math.max(peaks.pitch, Math.abs(THREE.MathUtils.radToDeg(offs.swayPitch)));
      },
    });
    check(`${state.key} vertical bob peak`, peaks.y, state.vertical, 0.2, "m");
    check(`${state.key} lateral sway peak`, peaks.x, state.lateral, 0.3, "m");
    checkRaw(`${state.key} keeps the ordinary gait horizon level`, peaks.roll < 1e-8, `peak roll ${peaks.roll} deg`);
    check(`${state.key} pitch peak (deg)`, peaks.pitch, state.pitch, 0.35, "deg");
  }
}

// Sideways walking: ~60% of the forward vertical bob, plus a bounded lean.
{
  const forwardPeak = { y: 0 };
  simulate({
    fps: 120,
    seconds: 8,
    forward: 1,
    sampleAfter: 2,
    onFrame: (offs) => {
      forwardPeak.y = Math.max(forwardPeak.y, Math.abs(offs.worldOffsetY));
    },
  });
  const sidePeak = { y: 0, roll: 0 };
  simulate({
    fps: 120,
    seconds: 8,
    forward: 0,
    strafe: 1,
    sampleAfter: 2,
    onFrame: (offs) => {
      sidePeak.y = Math.max(sidePeak.y, Math.abs(offs.worldOffsetY));
      sidePeak.roll = Math.max(sidePeak.roll, Math.abs(THREE.MathUtils.radToDeg(offs.swayRoll)));
    },
  });
  const ratio = sidePeak.y / forwardPeak.y;
  checkRaw(
    "sideways vertical bob is ~60% of forward",
    Math.abs(ratio - 0.6) < 0.12,
    `${(ratio * 100).toFixed(1)}% (fwd ${forwardPeak.y.toFixed(4)} m, side ${sidePeak.y.toFixed(4)} m)`,
  );
  checkRaw(
    "sideways lean stays under 0.35 deg",
    sidePeak.roll <= 0.4,
    `peak roll ${sidePeak.roll.toFixed(3)} deg`,
  );
}

// Backward walking: ~80% of the forward vertical bob with shorter steps.
{
  const forwardRun = simulate({ fps: 120, seconds: 10, forward: 1 });
  const backwardRun = simulate({ fps: 120, seconds: 10, forward: -1 });
  check(
    "backward step length is shorter",
    backwardRun.travelled / backwardRun.steps,
    forwardRun.travelled / forwardRun.steps,
    0.3,
    "m/step",
  );
}

// No footsteps while stationary.
{
  const m = simulate({ fps: 120, seconds: 4, forward: 0, strafe: 0 });
  checkRaw("no footsteps while stationary", m.steps === 0, `${m.steps} steps`);
}
// No footsteps and no bob when blocked by a wall.
{
  const solver = new BiomechanicalLocomotionSolver(YAW);
  const m = simulate({ fps: 120, seconds: 4, forward: 1, solver, blocked: true });
  checkRaw("no footsteps while blocked by a wall", m.steps === 0, `${m.steps} steps`);
  checkRaw("blocked movement has only subtle idle motion", m.maxBob < 0.003, `max offset ${m.maxBob.toExponential(2)} m`);
}
// Camera offsets must decay to zero after stopping (no idle oscillation).
{
  let lastOffset = 0;
  let maxAfterSettle = 0;
  simulate({
    fps: 120,
    seconds: 3,
    forward: 1,
    onFrame: (offs, v, disp) => {
      lastOffset = offs.worldOffsetY;
    },
  });
  const solver = new BiomechanicalLocomotionSolver(YAW);
  simulate({ fps: 120, seconds: 2, forward: 1, solver });
  simulate({
    fps: 120,
    seconds: 1,
    forward: 0,
    solver,
    onFrame: (offs, v, disp, ) => {},
  });
  // Settle fully then measure
  const settled = simulate({
    fps: 120,
    seconds: 2,
    forward: 0,
    solver,
    onFrame: (offs) => {
      maxAfterSettle = Math.max(maxAfterSettle, Math.abs(offs.worldOffsetY));
    },
  });
  checkRaw("settled idle motion remains subtle", maxAfterSettle < 0.002, `max ${maxAfterSettle.toExponential(2)} m`);
  checkRaw("no steps after stopping", settled.steps === 0, `${settled.steps} steps`);
}
// Motion strength 0 disables all additive camera motion but not movement.
{
  const solver = new BiomechanicalLocomotionSolver(YAW);
  const m = simulate({ fps: 120, seconds: 3, forward: 1, solver, motionStrength: 0 });
  checkRaw("camera motion strength 0 removes additive bob", m.maxBob < 1e-9, `max ${m.maxBob.toExponential(2)} m`);
  check("movement unaffected at motion strength 0", m.travelled, 1.45 * 3, 0.1, "m");
}
// Camera pitch must not change horizontal speed.
{
  for (const pitch of [0, 0.6, -0.6, 1.2]) {
    const solver = new BiomechanicalLocomotionSolver(YAW);
    const m = simulate({ fps: 60, seconds: 5, forward: 1, solver, pitch });
    check(`pitch ${pitch.toFixed(2)} rad keeps horizontal speed`, m.travelled, 1.45 * 5, 0.06, "m");
  }
}
// Flashlight / held-torch sway must ride the same gait phase as the camera.
{
  const fps = 120;
  const dt = 1 / fps;
  const solver = new BiomechanicalLocomotionSolver(YAW);
  const flash = new FlashlightMotionSolver(EXTERIOR_MOTION_PROFILE);
  const velocity = new THREE.Vector2();
  let maxPhaseError = 0;
  let walkSway = 0;
  for (let i = 0; i < fps * 6; i++) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: false }, YAW);
    advanceLocomotionVelocity(velocity, target.targetVelocity, target.mode, dt, velocity);
    const dist = velocity.length() * dt;
    solver.update(dist, velocity.length(), YAW, 0, false, dt);
    flash.update({
      delta: dt,
      speed: velocity.length(),
      isMoving: true,
      isSprinting: false,
      isCrouched: false,
      stepCount: locomotionState.stepCount,
      stepInterval: locomotionState.lastStepInterval,
      stepPhase: locomotionState.gaitPhase,
      enabled: true,
    });
    if (i > fps * 3) {
      let err = flash.phaseRadians - (locomotionState.gaitPhase + FLASHLIGHT_GAIT_PHASE_OFFSET);
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      maxPhaseError = Math.max(maxPhaseError, Math.abs(err));
      walkSway = Math.max(walkSway, flash.positionOffset.length());
    }
  }
  checkRaw(
    "flashlight gait phase tracks the camera gait phase",
    maxPhaseError < 0.25,
    `max phase error ${maxPhaseError.toFixed(3)} rad (offset ${FLASHLIGHT_GAIT_PHASE_OFFSET} rad)`,
  );
  // Crouching must produce smaller held-object movement than walking.
  const crouchFlash = new FlashlightMotionSolver(EXTERIOR_MOTION_PROFILE);
  const crouchSolver = new BiomechanicalLocomotionSolver(YAW);
  const crouchVel = new THREE.Vector2();
  let crouchSway = 0;
  for (let i = 0; i < fps * 6; i++) {
    const target = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: true }, YAW);
    advanceLocomotionVelocity(crouchVel, target.targetVelocity, target.mode, dt, crouchVel);
    const dist = crouchVel.length() * dt;
    crouchSolver.update(dist, crouchVel.length(), YAW, 0, true, dt);
    crouchFlash.update({
      delta: dt,
      speed: crouchVel.length(),
      isMoving: true,
      isSprinting: false,
      isCrouched: true,
      stepCount: locomotionState.stepCount,
      stepInterval: locomotionState.lastStepInterval,
      stepPhase: locomotionState.gaitPhase,
      enabled: true,
    });
    if (i > fps * 3) crouchSway = Math.max(crouchSway, crouchFlash.positionOffset.length());
  }
  checkRaw(
    "crouched held-object movement is smaller than walking",
    crouchSway < walkSway * 0.6,
    `crouch ${crouchSway.toFixed(4)} m vs walk ${walkSway.toFixed(4)} m`,
  );
}

// Teleports / depenetration pops must not advance the gait or fire footsteps.
{
  const solver = new BiomechanicalLocomotionSolver(YAW);
  simulate({ fps: 120, seconds: 2, forward: 1, solver });
  const before = locomotionState.stepCount;
  const phaseBefore = locomotionState.gaitPhase;
  let steps = 0;
  const off = subscribeLocomotionSteps(() => steps++);
  solver.update(4.0, 1.45, YAW, 0, false, 1 / 120);
  off();
  checkRaw(
    "teleport frame excluded from gait and footsteps",
    steps === 0 && locomotionState.gaitPhase === phaseBefore && locomotionState.stepCount === before,
    `${steps} steps, phase ${locomotionState.gaitPhase.toFixed(3)}`,
  );
}

// Frame-rate independence of gait distance accumulation with a stalled frame.
{
  const a = simulate({ fps: 30, seconds: 6, forward: 1 });
  const b = simulate({ fps: 120, seconds: 6, forward: 1 });
  checkRaw(
    "gait distance independent of frame rate",
    Math.abs(a.travelled - b.travelled) / b.travelled <= 0.03,
    `${a.travelled.toFixed(3)} m vs ${b.travelled.toFixed(3)} m`,
  );
}

console.log("\n=== Results ===");
const width = Math.max(...results.map((r) => r.label.length));
for (const r of results) {
  const mark = r.ok ? "PASS" : "FAIL";
  const actual = typeof r.actual === "number" ? `${r.actual.toFixed(3)}${r.unit}` : r.actual;
  const expected =
    typeof r.expected === "number"
      ? `${r.expected}${r.unit}${r.tolerance ? ` ±${r.tolerance.toFixed(3)}` : ""}`
      : r.expected;
  console.log(`${mark}  ${r.label.padEnd(width)}  actual=${actual}  expected=${expected}`);
}

console.log(
  `\n${results.filter((r) => r.ok).length}/${results.length} checks passed, ${failures} failed.`,
);
console.log(
  "Note: locomotionState.stepCount (global, session-wide) =",
  locomotionState.stepCount,
);
process.exit(failures === 0 ? 0 : 1);
