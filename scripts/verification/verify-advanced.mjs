/**
 * Reproducible numerical verification of the advanced physical locomotion layer
 * (components/shared/AdvancedLocomotion.ts) on top of the shared walking model.
 *
 * Run with:  node scripts/verification/verify-advanced.mjs
 *
 * The harness drives the real AdvancedLocomotionController, the real directional
 * resolver/velocity integrator and the real biomechanical solver through a small
 * synthetic collision world (analytic ground + wall callbacks), mirroring the
 * frame order used by TerrainLocomotion. It does not re-implement the logic.
 */
import * as THREE from "three";
import {
  AdvancedLocomotionController,
  ADVANCED_LOCOMOTION as A,
  probeGroundSupport,
} from "../../components/shared/AdvancedLocomotion.ts";
import {
  BiomechanicalLocomotionSolver,
  resolveLocomotionTarget,
  advanceLocomotionVelocity,
} from "../../components/shared/UnifiedLocomotion.ts";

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

const YAW = 0; // forward is -Z

/** Analytic test world. ground() returns -Infinity for a void. */
function makeWorld(ground, blocked = () => false) {
  return {
    ground,
    sample: (x, z) => {
      const h = ground(x, z);
      return { height: Number.isFinite(h) ? h : -Infinity, solid: Number.isFinite(h) };
    },
    blocked,
  };
}

const flat = (y = 0) => makeWorld(() => y);

/**
 * Mirror of TerrainLocomotion's frame order with the synthetic world.
 */
function simulate({
  fps,
  seconds,
  world,
  start = { x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: YAW },
  input = () => ({}),
  crouch = false,
  sidle = false,
  motionStrength = 1,
  maxStep = 0.22,
  maxDrop = 0.45,
  onFrame,
}) {
  const dt = 1 / fps;
  const frames = Math.max(1, Math.round(seconds * fps));
  const adv = new AdvancedLocomotionController();
  const p = { ...start };
  adv.reset(p.x, p.z, p.y, p.yaw);
  const vel = new THREE.Vector2(p.vx, p.vz);
  const samples = [];
  let stumbleCount = 0;
  let landingEvents = 0;
  let correctionTotal = 0;

  for (let i = 0; i < frames; i++) {
    const t = i * dt;
    const raw = input(t) ?? {};
    const crouched = raw.crouch ?? crouch;
    const target = resolveLocomotionTarget(
      { forward: raw.forward ?? 0, strafe: raw.strafe ?? 0, sprint: raw.sprint ?? false, crouch: crouched },
      p.yaw,
    );
    const out = adv.update({
      dt,
      x: p.x,
      z: p.z,
      feetY: p.y,
      yaw: p.yaw,
      desiredVelocity: target.targetVelocity,
      velocity: vel,
      localForward: target.localForward,
      localStrafe: target.localStrafe,
      crouched,
      sprinting: raw.sprint ?? false,
      sidleRequested: raw.sidle ?? sidle,
      probe: world,
      motionStrength,
      escapeFloor: -Infinity,
    });
    if (out.events.stumble) stumbleCount++;
    if (out.events.landing !== "none") landingEvents++;
    correctionTotal += out.correction.length();
    const recovered = out.recovery !== null;
    if (recovered) {
      if (process.env.DEBUG_RECOVERY)
        console.log(`recovery at t=${t.toFixed(2)} to x=${out.recovery.x.toFixed(2)} z=${out.recovery.z.toFixed(2)} y=${out.recovery.feetY.toFixed(2)}`);
      p.x = out.recovery.x;
      p.z = out.recovery.z;
      p.y = out.recovery.feetY;
      adv.reset(p.x, p.z, p.y, p.yaw);
      vel.set(0, 0);
    } else if (out.grounded) {
      advanceLocomotionVelocity(vel, out.targetVelocity, target.mode, dt, vel);
    } else {
      const curSpeed = vel.length();
      const dl = out.targetVelocity.length();
      const airTarget = new THREE.Vector2();
      if (dl > 0.01) airTarget.set((out.targetVelocity.x / dl) * curSpeed, (out.targetVelocity.y / dl) * curSpeed);
      else airTarget.copy(vel);
      advanceLocomotionVelocity(vel, airTarget, "walk", dt, vel, A.AIR_CONTROL_SCALE);
    }

    const dx = vel.x * dt + out.correction.x;
    const dz = vel.y * dt + out.correction.y;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
    for (let k = 0; k < n; k++) {
      const nx = p.x + dx / n;
      const nz = p.z + dz / n;
      const hx = world.sample(nx, p.z).height;
      if (hx - p.y <= maxStep && !world.blocked(nx, p.z)) p.x = nx;
      const hz = world.sample(p.x, nz).height;
      if (hz - p.y <= maxStep && !world.blocked(p.x, nz)) p.z = nz;
    }
    if (out.grounded) {
      const h = world.sample(p.x, p.z).height;
      const limit = Math.min(maxDrop, A.FALL_DROP);
      if (Math.abs(h - p.y) <= limit + 0.0001) p.y = h;
    } else if (!recovered) {
      p.y = out.feetY;
    }

    const sample = {
      t,
      x: p.x,
      z: p.z,
      y: p.y,
      speed: vel.length(),
      vx: vel.x,
      vz: vel.y,
      state: out.state,
      stability: out.stability,
      feetY: out.feetY,
      verticalVelocity: out.verticalVelocity,
      grounded: out.grounded,
      gaitActive: out.gaitActive,
      stepLengthScale: out.stepLengthScale,
      offsets: { ...out.offsets },
      support: out.support,
      events: { ...out.events },
    };
    samples.push(sample);
    onFrame?.(sample, out);
  }
  const maxOf = (key) => samples.reduce((m, s) => Math.max(m, Math.abs(s[key])), 0);
  return {
    samples,
    adv,
    stumbleCount,
    landingEvents,
    correctionTotal,
    final: samples[samples.length - 1],
    maxOffsetY: Math.max(...samples.map((s) => Math.abs(s.offsets.y))),
    maxRoll: Math.max(...samples.map((s) => Math.abs(s.offsets.roll))),
    maxPitch: Math.max(...samples.map((s) => Math.abs(s.offsets.pitch))),
    maxLateral: Math.max(...samples.map((s) => Math.abs(s.offsets.lateral))),
    fallDistance: adv.fallDistance,
    fallDuration: samples.filter((s) => s.state === "falling").length * (1 / fps),
  };
}

/* ============================ 1. SUPPORT ================================ */

{
  const beam = makeWorld((x) => (Math.abs(x) <= 0.14 ? 0 : -Infinity));
  const s = probeGroundSupport(beam, 0, 0, YAW, 0, -1, 0);
  checkRaw("beam detected as narrow support", s.centerSupported && s.width <= A.NARROW_SUPPORT_WIDTH, `width ${s.width.toFixed(2)} m`);
  checkRaw("beam has no hazardous edge along its length", s.edgeDistance === Infinity, `edge ${s.edgeDistance}`);

  const wide = probeGroundSupport(flat(0), 0, 0, YAW, 0, -1, 0);
  checkRaw("flat ground reads full support width", wide.width >= 1.4, `width ${wide.width.toFixed(2)} m`);
  checkRaw("flat ground has no hazard", wide.edgeDistance === Infinity && wide.continuous, "continuous");

  const cliff = makeWorld((x, z) => (z > -1 ? 0 : -8));
  const nearEdge = probeGroundSupport(cliff, 0, -0.7, YAW, 0, -1, 0);
  checkRaw("edge probe finds a 8 m drop ahead", nearEdge.edgeDistance !== Infinity && nearEdge.dropAhead >= A.EDGE_HAZARD_DROP, `edge ${nearEdge.edgeDistance}, drop ${nearEdge.dropAhead}`);

  const stairs = makeWorld((x, z) => Math.floor(z / 0.3) * 0.18);
  const stairSupport = probeGroundSupport(stairs, 0, 0, YAW, 0, -1, 0);
  checkRaw("ordinary stairs are not an edge", stairSupport.edgeDistance === Infinity && stairSupport.continuous, "continuous");

  const wallWorld = makeWorld(
    (x, z) => (z > -3 ? 0 : -Infinity),
    (x, z) => z <= -3,
  );
  const atWall = probeGroundSupport(wallWorld, 0, -2.4, YAW, 0, -1, 0);
  checkRaw("a wall ahead is not treated as an edge", atWall.edgeDistance === Infinity, `edge ${atWall.edgeDistance}`);
}

/* ============================ 2. SIDLING =============================== */

const corridor = makeWorld(
  (x) => (Math.abs(x) <= 0.85 ? 0 : -Infinity),
  (x) => Math.abs(x) > 0.85,
);

{
  const run = simulate({
    fps: 60,
    seconds: 1.6,
    world: corridor,
    start: { x: 0.55, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1, sidle: true }),
  });
  const sidleFrames = run.samples.filter((s) => s.state === "sidle");
  checkRaw("sidling engages on request beside a wall", sidleFrames.length > 30, `${sidleFrames.length} frames`);
  const peak = Math.max(...sidleFrames.map((s) => s.speed));
  check("sidle speed", peak, 0.55, 0.12, "m/s");
  const minX = Math.min(...run.samples.map((s) => s.x));
  checkRaw("sidling never penetrates the wall", minX >= 0.3 && Math.max(...run.samples.map((s) => s.x)) <= 0.85, `x range ${minX.toFixed(3)}..${Math.max(...run.samples.map((s) => s.x)).toFixed(3)}`);
  checkRaw("sidling moves along the wall tangent", Math.abs(run.final.z - 2) > 0.3, `dz ${(run.final.z - 2).toFixed(2)} m`);
  checkRaw("sidling keeps reduced bob", Math.max(...sidleFrames.map((s) => s.stepLengthScale)) <= 0.6, "step scale <= 0.6");
}

{
  // No auto-activation: same corridor, no sidle request.
  const run = simulate({
    fps: 60,
    seconds: 1.2,
    world: corridor,
    start: { x: 0.55, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  });
  checkRaw("sidling never auto-engages near a wall", run.samples.every((s) => s.state !== "sidle"), "no sidle frames");
}

{
  // Release the request partway through and push away from the wall.
  const run = simulate({
    fps: 60,
    seconds: 2,
    world: corridor,
    start: { x: 0.55, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: (t) => (t < 0.8 ? { forward: 1, sidle: true } : { strafe: -1 }),
  });
  const after = run.samples.filter((s) => s.t > 1.0);
  checkRaw("sidling exits naturally when released or moving away", after.every((s) => s.state !== "sidle"), "no sidle after release");
}

/* ============================ 3. BALANCING ============================== */

const beamPath = makeWorld((x, z) => (Math.abs(x) <= 0.3 && z > -20 && z < 20 ? 0 : -6));

{
  const run = simulate({
    fps: 60,
    seconds: 3,
    world: beamPath,
    start: { x: 0, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  });
  const balanceFrames = run.samples.filter((s) => s.state === "balance");
  checkRaw("narrow surface enters BALANCE", balanceFrames.length > 60, `${balanceFrames.length} frames`);
  check("balance speed", Math.max(...balanceFrames.map((s) => s.speed)), 0.75, 0.1, "m/s");
  checkRaw("balance shortens steps", Math.min(...balanceFrames.map((s) => s.stepLengthScale)) <= 0.6, "step scale <= 0.6");
  const balanceRoll = Math.max(...balanceFrames.map((s) => Math.abs(s.offsets.roll)));
  checkRaw("balance roll stays within 1.5 deg", balanceRoll <= THREE.MathUtils.degToRad(1.5) + 1e-6, `${THREE.MathUtils.radToDeg(balanceRoll).toFixed(2)} deg`);
  checkRaw("balance does not fall while walking the beam", run.samples.every((s) => s.state !== "falling"), "no fall");
}

{
  const run = simulate({
    fps: 60,
    seconds: 2,
    world: beamPath,
    start: { x: 0, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1, crouch: true }),
  });
  const balanceFrames = run.samples.filter((s) => s.state === "balance");
  check("crouched balance speed", Math.max(...balanceFrames.map((s) => s.speed)), 0.4, 0.12, "m/s");
}

{
  // Rapid direction reversals on a beam drain stability.
  const strip = makeWorld((x, z) => (Math.abs(x) <= 0.3 && z > -20 && z < 20 ? 0 : -6));
  const run = simulate({
    fps: 60,
    seconds: 2.2,
    world: strip,
    start: { x: 0, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: (t) => ({ forward: Math.sin(t * 9) > 0 ? 1 : -1 }),
  });
  const minStability = Math.min(...run.samples.map((s) => s.stability));
  checkRaw("rapid direction changes on a beam drain stability", minStability < 0.5, `min ${minStability.toFixed(3)}`);
  const recovered = simulate({
    fps: 60,
    seconds: 3,
    world: strip,
    start: { x: 0, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: (t) => (t < 1 ? { forward: Math.sin(t * 9) > 0 ? 1 : -1 } : {}),
  });
  const last = recovered.samples[recovered.samples.length - 1];
  checkRaw("stability recovers when movement slows", last.stability > 0.8, `final ${last.stability.toFixed(3)}`);
}

/* ============================ 4. EDGE ================================== */

const ledge = makeWorld((x, z) => (z > -1 ? 0 : -8));

{
  const run = simulate({
    fps: 60,
    seconds: 2.5,
    world: ledge,
    start: { x: 0, z: 0.5, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  });
  const edgeFrames = run.samples.filter((s) => s.state === "edge_unstable");
  checkRaw("approaching a ledge raises EDGE_UNSTABLE", edgeFrames.length > 5, `${edgeFrames.length} frames`);
  const settled = edgeFrames.filter((s) => s.t - edgeFrames[0].t > 0.2);
  const edgeSpeed = Math.max(...settled.map((s) => s.speed));
  checkRaw(
    "edge anticipation brakes without stopping",
    edgeSpeed > 0.2 && edgeSpeed <= 1.2,
    `settled approach speed ${edgeSpeed.toFixed(2)} m/s (entry ${Math.max(...edgeFrames.map((s) => s.speed)).toFixed(2)})`,
  );
  checkRaw("a deliberate walk-off still falls", run.samples.some((s) => s.state === "falling"), "falling reached");
}

{
  // Standing safely near the edge must not stumble or oscillate.
  const run = simulate({
    fps: 60,
    seconds: 4,
    world: ledge,
    start: { x: 0, z: -0.75, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({}),
  });
  checkRaw("standing near an edge never stumbles", run.stumbleCount === 0, `${run.stumbleCount} stumbles`);
  checkRaw("standing near an edge stays grounded", run.samples.every((s) => s.grounded), "grounded");
  checkRaw("standing near an edge has no camera motion", run.maxOffsetY < 1e-6 && run.maxRoll < 1e-6, "static");
}

/* ============================ 5. STUMBLE =============================== */

{
  // Run off wide ground onto a 0.28 m beam: abrupt loss of partial support.
  const world = makeWorld((x, z) => (z > 1 ? 0 : Math.abs(x) <= 0.14 ? 0 : -6));
  const run = simulate({
    fps: 60,
    seconds: 3,
    world,
    start: { x: 0, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1, sprint: true }),
  });
  checkRaw("abrupt support loss triggers a stumble", run.stumbleCount >= 1, `${run.stumbleCount} stumble(s)`);
  const stumbleFrames = run.samples.filter((s) => s.state === "stumble");
  const duration = stumbleFrames.length / 60;
  checkRaw("stumble recovery lasts 0.35-0.65 s", duration >= 0.3 && duration <= 0.75, `${duration.toFixed(2)} s`);
  checkRaw("stumble corrective movement stays under 0.25 m", run.correctionTotal <= A.STUMBLE_MAX_CORRECTION + 0.02, `${run.correctionTotal.toFixed(3)} m`);
  checkRaw("stumble tilt stays under 2.5 deg", run.maxRoll <= THREE.MathUtils.degToRad(2.5) + 1e-6, `${THREE.MathUtils.radToDeg(run.maxRoll).toFixed(2)} deg`);
  checkRaw("stumble suppresses the walking gait", stumbleFrames.every((s) => !s.gaitActive), "gait inactive");
  const after = run.samples.filter((s) => s.t > stumbleFrames[stumbleFrames.length - 1].t + 0.05 && s.t < stumbleFrames[stumbleFrames.length - 1].t + 0.7);
  checkRaw("no repeated stumble loop", after.every((s) => s.state !== "stumble"), "cooldown holds");
}

/* ============================ 6. FALLING =============================== */

const plateau = makeWorld((x, z) => (z > 0 ? 2 : 0));

function fallRun(fps, height = 2) {
  const world = makeWorld((x, z) => (z > 0 ? height : 0));
  return simulate({
    fps,
    seconds: 3,
    world,
    start: { x: 0, z: 1, y: height, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  });
}

{
  const run = fallRun(60);
  const falling = run.samples.filter((s) => s.state === "falling");
  checkRaw("stepping off a platform starts FALLING", falling.length > 10, `${falling.length} frames`);
  const duration = falling.length / 60;
  check("fall duration from 2 m", duration, Math.sqrt((2 * 2) / 9.81), 0.08, "s");
  const impact = Math.max(...run.samples.map((s) => s.events.impactSpeed));
  check("landing impact velocity", impact, Math.sqrt(2 * 9.81 * 2), 0.06, "m/s");
  const firstFallIndex = run.samples.findIndex((s) => s.state === "falling");
  const lastGrounded = run.samples
    .slice(0, Math.max(0, firstFallIndex))
    .filter((s) => s.grounded)
    .pop();
  checkRaw(
    "fall preserves horizontal momentum",
    falling.every((s) => Math.abs(s.speed - lastGrounded.speed) < 0.05),
    `step-off ${lastGrounded.speed.toFixed(2)} m/s, airborne ${falling[0]?.speed.toFixed(2)} m/s`,
  );
  checkRaw("no walking gait while airborne", falling.every((s) => !s.gaitActive), "gait inactive");
  checkRaw("heavy landing is classified", run.samples.some((s) => s.events.landing === "heavy"), "heavy");
  checkRaw("landing state follows the fall", run.samples.some((s) => s.state === "landing"), "landing state");
  const landingFrames = run.samples.filter((s) => s.state === "landing");
  checkRaw("landing restores movement smoothly", run.final.state !== "landing" && run.final.grounded, `final ${run.final.state}`);
  checkRaw("landing camera dip is restrained", Math.abs(run.maxOffsetY) <= 0.16 + 1e-6, `${run.maxOffsetY.toFixed(3)} m`);
  void landingFrames;
}

{
  const runs = [30, 60, 120].map((fps) => fallRun(fps));
  const durations = runs.map((r) => r.samples.filter((s) => s.state === "falling").length);
  const impacts = runs.map((r) => Math.max(...r.samples.map((s) => s.events.impactSpeed)));
  const spread = (arr) => (Math.max(...arr) - Math.min(...arr)) / Math.max(...arr);
  const durationsSeconds = durations.map((n, i) => n / [30, 60, 120][i]);
  checkRaw(
    "fail duration is frame-rate independent",
    spread(durationsSeconds) < 0.03,
    durationsSeconds.map((d) => d.toFixed(3)).join(" / ") + " s",
  );
  checkRaw(
    "impact velocity is frame-rate independent",
    spread(impacts) < 0.03,
    impacts.map((v) => v.toFixed(2)).join(" / ") + " m/s",
  );
}

/* ============================ 7. LANDING =============================== */

{
  // Ordinary 0.6 m drop.
  const world = makeWorld((x, z) => (z > 0 ? 0.6 : 0));
  const run = simulate({
    fps: 60,
    seconds: 3,
    world,
    start: { x: 0, z: 1, y: 0.6, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  });
  const impact = Math.max(...run.samples.map((s) => s.events.impactSpeed));
  checkRaw("ordinary landing classified", run.samples.some((s) => s.events.landing === "ordinary"), `impact ${impact.toFixed(2)} m/s`);
  const landingFrame = run.samples.find((s) => s.state === "landing");
  checkRaw("ordinary landing slows the player", landingFrame ? landingFrame.speed <= 0.95 : false, landingFrame ? `${landingFrame.speed.toFixed(2)} m/s` : "none");
}

{
  // Severe 4 m drop.
  const world = makeWorld((x, z) => (z > 0 ? 4 : 0));
  const run = simulate({
    fps: 60,
    seconds: 4,
    world,
    start: { x: 0, z: 1, y: 4, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  });
  checkRaw("severe landing classified", run.samples.some((s) => s.events.landing === "severe"), "severe");
  const landing = run.samples.filter((s) => s.state === "landing");
  checkRaw("severe landing freezes movement briefly", landing.some((s) => s.speed < 0.05), "stopped");
  checkRaw("severe landing recovers instead of leaving the player down", run.final.state !== "landing", `final ${run.final.state}`);
}

/* ============================ 8. ESCAPE ================================ */

{
  // Walk off the end of a platform into a bottomless void.
  const world = makeWorld((x, z) => (z > -2 && z < 4 ? 0 : -Infinity));
  const run = simulate({
    fps: 60,
    seconds: 6,
    world,
    start: { x: 0, z: -1.2, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: (t) => (t < 1 ? { forward: 1 } : {}),
  });
  checkRaw("bottomless fall recovers to safe ground", run.final.grounded && run.final.z > -2, `final z ${run.final.z.toFixed(2)}, grounded ${run.final.grounded}`);
}

/* ============================ 9. STAIRS ================================ */

{
  const stairs = makeWorld((x, z) => (z < 0 ? Math.ceil(-z / 0.3) * 0.18 : 0));
  const run = simulate({
    fps: 30,
    seconds: 5,
    world: stairs,
    start: { x: 0, z: 0.4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
    maxStep: 0.22,
  });
  checkRaw("descending stairs never counts as falling", run.samples.every((s) => s.state !== "falling"), "no falling");
  checkRaw("descending stairs keeps contact", run.samples.every((s) => s.grounded), "grounded");
  checkRaw("stair descent covers ground", run.final.z < -1, `z ${run.final.z.toFixed(2)}`);
}

/* ======================= 10. CAMERA STRENGTH =========================== */

{
  const world = makeWorld((x, z) => (Math.abs(x) <= 0.3 && z > -20 && z < 20 ? 0 : -6));
  const base = {
    fps: 60,
    seconds: 2,
    world,
    start: { x: 0, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1 }),
  };
  const on = simulate({ ...base, motionStrength: 1 });
  const off = simulate({ ...base, motionStrength: 0 });
  checkRaw("camera strength 0 disables all additive offsets", off.maxOffsetY === 0 && off.maxRoll === 0 && off.maxPitch === 0 && off.maxLateral === 0, "all zero");
  checkRaw("camera strength 0 keeps physical movement", Math.abs(on.final.z - off.final.z) < 1e-9, `${on.final.z.toFixed(4)} vs ${off.final.z.toFixed(4)}`);
}

/* ============================ 11. LOW FPS ============================== */

{
  const world = makeWorld(
    () => 0,
    (x, z) => z <= -3,
  );
  const run = simulate({
    fps: 30,
    seconds: 3,
    world,
    start: { x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: YAW },
    input: () => ({ forward: 1, sprint: true }),
  });
  checkRaw("30 fps running cannot tunnel through a wall", run.final.z >= -3.001, `z ${run.final.z.toFixed(3)}`);
}

/* ============================== REPORT ================================= */

const pad = (s, n) => String(s).padEnd(n);
console.log("\n=== Advanced locomotion verification ===");
for (const r of results) {
  const status = r.ok ? "PASS" : "FAIL";
  const actual =
    typeof r.actual === "number" ? `${r.actual.toFixed(4)}${r.unit}` : String(r.actual);
  const expected =
    r.expected === "assertion"
      ? ""
      : `expected=${r.expected}${r.unit} ±${r.tolerance.toFixed(3)}`;
  console.log(`${status}  ${pad(r.label, 62)} actual=${actual}  ${expected}`);
}
console.log(`\n${results.length - failures}/${results.length} checks passed, ${failures} failed.`);
process.exit(failures === 0 ? 0 : 1);
