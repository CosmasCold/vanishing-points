/**
 * Phase 8.1 verification: shared crawl posture, genuine narrow-passage
 * sidling/squeezing, FP camera crawl state, and movement-capability
 * registry completeness across all 15 environments (12 cases + Archive).
 *
 * Run: node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-sidle-crawl.mjs
 */
import * as THREE from "three";
import {
  AdvancedLocomotionController,
  ADVANCED_LOCOMOTION as A,
  resolvePosture,
} from "../../components/shared/AdvancedLocomotion.ts";
import {
  resolveLocomotionTarget,
  advanceLocomotionVelocity,
  UNIFIED_LOCOMOTION as U,
} from "../../components/shared/UnifiedLocomotion.ts";
import { getTraversalStandard } from "../../lib/physics/traversalStandard.ts";
import {
  resolveTraversalState,
  TRAVERSAL_TRANSITIONS,
  canTransition,
} from "../../lib/framework/traversal/TraversalStateModel.ts";
import { FirstPersonCameraModel } from "../../lib/firstPersonCamera/FirstPersonCameraModel.ts";
import { MOVEMENT_CAPABILITIES } from "../../lib/framework/traversal/movementCapabilities.ts";
import { CASE_ROUTES } from "../../lib/caseRoutes.ts";

const results = [];
let failures = 0;
function checkRaw(label, ok, detail) {
  if (!ok) failures++;
  results.push({ label, actual: detail, expected: "assertion", tolerance: 0, unit: "", ok });
}
function check(label, actual, expected, tolerance, unit = "") {
  const ok = Math.abs(actual - expected) <= tolerance;
  if (!ok) failures++;
  results.push({ label, actual, expected, tolerance, unit, ok });
}

const S = getTraversalStandard();
const YAW = 0;

function makeWorld(ground, blocked = () => false, headroom) {
  const world = {
    ground,
    sample: (x, z) => {
      const h = ground(x, z);
      return { height: Number.isFinite(h) ? h : -Infinity, solid: Number.isFinite(h) };
    },
    blocked,
  };
  if (headroom) world.headroom = headroom;
  return world;
}

/** Mirror of TerrainLocomotion's frame order with crawl/jump inputs added. */
function simulate({ fps = 60, seconds, world, start = { x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: YAW }, input = () => ({}) }) {
  const dt = 1 / fps;
  const frames = Math.max(1, Math.round(seconds * fps));
  const adv = new AdvancedLocomotionController();
  const p = { ...start };
  adv.reset(p.x, p.z, p.y, p.yaw);
  const vel = new THREE.Vector2(p.vx, p.vz);
  const samples = [];
  for (let i = 0; i < frames; i++) {
    const t = i * dt;
    const raw = input(t) ?? {};
    const target = resolveLocomotionTarget(
      { forward: raw.forward ?? 0, strafe: raw.strafe ?? 0, sprint: raw.sprint ?? false, crouch: raw.crouch ?? false, crawl: raw.crawl ?? false },
      p.yaw,
    );
    const out = adv.update({
      dt, x: p.x, z: p.z, feetY: p.y, yaw: p.yaw,
      desiredVelocity: target.targetVelocity, velocity: vel,
      localForward: target.localForward, localStrafe: target.localStrafe,
      crouched: raw.crouch ?? false, crawling: raw.crawl ?? false,
      sprinting: raw.sprint ?? false,
      sidleRequested: raw.sidle ?? false,
      jumpRequested: raw.jump ?? false,
      probe: world, motionStrength: 1, escapeFloor: -Infinity,
    });
    const recovered = out.recovery !== null;
    if (recovered) {
      p.x = out.recovery.x; p.z = out.recovery.z; p.y = out.recovery.feetY;
      adv.reset(p.x, p.z, p.y, p.yaw); vel.set(0, 0);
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
      if (hx - p.y <= 0.22 && !world.blocked(nx, p.z)) p.x = nx;
      const hz = world.sample(p.x, nz).height;
      if (hz - p.y <= 0.22 && !world.blocked(p.x, nz)) p.z = nz;
    }
    if (out.grounded) {
      const h = world.sample(p.x, p.z).height;
      if (Math.abs(h - p.y) <= Math.min(0.45, A.FALL_DROP) + 0.0001) p.y = h;
    } else if (!recovered) {
      p.y = out.feetY;
    }
    samples.push({
      t, x: p.x, z: p.z, y: p.y, speed: vel.length(),
      state: out.state, posture: out.posture, grounded: out.grounded,
      stepLengthScale: out.stepLengthScale,
    });
  }
  return { samples, final: samples[samples.length - 1] };
}

/* ============================ 1. POSTURE RESOLUTION ==================== */
{
  checkRaw("standing default", resolvePosture({}) === "stand", resolvePosture({}));
  checkRaw("crouch request", resolvePosture({ crouched: true }) === "crouch", "");
  checkRaw("crawl request", resolvePosture({ crawling: true }) === "crawl", "");
  checkRaw("crawl outranks crouch+run request", resolvePosture({ crouched: true, crawling: true }) === "crawl", "");
  const lowCeiling = S.clearance.crawl + S.clearance.margin + 0.05;
  checkRaw("forced crawl under crouch-height ceiling", resolvePosture({ headroom: lowCeiling }) === "crawl", `hr ${lowCeiling}`);
  const tooLow = S.clearance.crawl + S.clearance.margin - 0.2;
  checkRaw("crawl denied below crawl clearance (falls to crouch)", resolvePosture({ crawling: true, headroom: tooLow }) === "crouch", `hr ${tooLow}`);
  const midCeiling = S.clearance.standing - 0.2;
  checkRaw("forced crouch under standing-height ceiling", resolvePosture({ headroom: midCeiling }) === "crouch", `hr ${midCeiling}`);
  checkRaw("crawl allowed at crouch-height ceiling when requested", resolvePosture({ crawling: true, headroom: S.clearance.crouch + S.clearance.margin + 0.1 }) === "crawl", "");
  check("crawl eye matches standard", U.EYE_HEIGHT_CRAWLING, 0.5, 0.001, "m");
  check("standing eye matches standard", U.EYE_HEIGHT_STANDING, 1.70, 0.001, "m");
  check("crouch eye matches standard", U.EYE_HEIGHT_CROUCHING, 1.08, 0.001, "m");
  check("sidle eye matches standard", U.EYE_HEIGHT_SIDLING, 1.66, 0.001, "m");
}

/* ============================ 2. UNIFIED CRAWL MODE ==================== */
{
  const crawlTarget = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: true, crouch: false, crawl: true }, 0);
  checkRaw("crawl mode outranks sprint", crawlTarget.mode === "crawl", crawlTarget.mode);
  check("crawl forward speed", crawlTarget.targetVelocity.length(), U.CRAWL_FORWARD_SPEED, 0.02, "m/s");
  const crouchTarget = resolveLocomotionTarget({ forward: 1, strafe: 0, sprint: false, crouch: true }, 0);
  check("crouch speed unchanged", crouchTarget.targetVelocity.length(), U.CROUCH_FORWARD_SPEED, 0.02, "m/s");
}

/* ============================ 3. CONTROLLER CRAWL ====================== */
{
  const flatWorld = makeWorld(() => 0);
  const run = simulate({ seconds: 1.5, world: flatWorld, start: { x: 0, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1, crawl: true }) });
  const crawlFrames = run.samples.filter((s) => s.state === "crawl");
  checkRaw("crawl state engages on request", crawlFrames.length > 40, `${crawlFrames.length} frames`);
  checkRaw("crawl posture published", crawlFrames.every((s) => s.posture === "crawl"), "");
  checkRaw("crawl speed capped near standard", Math.max(...crawlFrames.map((s) => s.speed)) <= S.velocity.crawl + 0.25, `${Math.max(...crawlFrames.map((s) => s.speed)).toFixed(2)} m/s`);
  checkRaw("crawl shortens steps", Math.max(...crawlFrames.map((s) => s.stepLengthScale)) <= 0.6, "");
}

{
  // Headroom below crawl clearance: crawl request denied, crouch instead.
  const lowWorld = makeWorld(() => 0, () => false, () => S.clearance.crawl + S.clearance.margin - 0.2);
  const run = simulate({ seconds: 1.2, world: lowWorld, start: { x: 0, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1, crawl: true }) });
  checkRaw("crawl denied by headroom", run.samples.every((s) => s.state !== "crawl"), run.samples.map((s) => s.state).filter((v, i, a) => a.indexOf(v) === i).join(","));
  checkRaw("denied crawl falls back to crouch posture", run.samples.some((s) => s.posture === "crouch"), "");
}

{
  // Ceiling between crawl and crouch clearance forces crawl unrequested.
  const forcedWorld = makeWorld(() => 0, () => false, () => S.clearance.crawl + S.clearance.margin + 0.05);
  const run = simulate({ seconds: 1.2, world: forcedWorld, start: { x: 0, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1 }) });
  const crawlFrames = run.samples.filter((s) => s.state === "crawl");
  checkRaw("low ceiling forces crawl posture", crawlFrames.length > 30, `${crawlFrames.length} frames`);
}

{
  // No jump while crawling.
  const flatWorld = makeWorld(() => 0);
  const run = simulate({ seconds: 1.2, world: flatWorld, start: { x: 0, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1, crawl: true, jump: true }) });
  checkRaw("jump denied while crawling", run.samples.every((s) => s.grounded && s.y === 0), `maxY ${Math.max(...run.samples.map((s) => s.y))}`);
}

/* ============================ 4. SIDLE / SQUEEZE ======================= */
{
  // Two-wall corridor 1.0 m wide, player hugging the right wall, moving
  // forward with NO sidle request: genuine auto-sidle must engage.
  const corridor = makeWorld(
    (x) => (Math.abs(x) <= 0.5 ? 0 : -Infinity),
    (x) => Math.abs(x) > 0.5,
  );
  const run = simulate({ seconds: 1.6, world: corridor, start: { x: 0.25, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1 }) });
  const sidleFrames = run.samples.filter((s) => s.state === "sidle");
  checkRaw("auto-sidle engages in narrow two-wall passage", sidleFrames.length > 30, `${sidleFrames.length} frames`);
  checkRaw("auto-sidle speed capped", Math.max(...sidleFrames.map((s) => s.speed)) <= 0.7, `${Math.max(...sidleFrames.map((s) => s.speed)).toFixed(2)} m/s`);
}

{
  // Open floor beside ONE wall: never auto-sidle.
  const oneWall = makeWorld(
    (x) => (Math.abs(x) <= 0.85 ? 0 : -Infinity),
    (x) => Math.abs(x) > 0.85,
  );
  const run = simulate({ seconds: 1.2, world: oneWall, start: { x: 0.55, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1 }) });
  checkRaw("no auto-sidle beside a single wall on open floor", run.samples.every((s) => s.state !== "sidle"), "no sidle frames");
}

{
  // Corridor ends: auto-sidle exits when the passage opens out.
  const finiteCorridor = makeWorld(
    () => 0,
    (x, z) => Math.abs(x) > 0.5 && z < 2 && z > -2,
  );
  const run = simulate({ seconds: 11, world: finiteCorridor, start: { x: 0.25, z: 4, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1 }) });
  const sidleFrames = run.samples.filter((s) => s.state === "sidle");
  const tail = run.samples.slice(-30);
  checkRaw("auto-sidle engaged inside finite corridor", sidleFrames.length > 40, `${sidleFrames.length} frames`);
  checkRaw("auto-sidle exits at corridor end", tail.every((s) => s.state !== "sidle"), `final z ${run.final.z.toFixed(2)}`);
  checkRaw("player traversed the corridor", run.final.z < -2.5, `final z ${run.final.z.toFixed(2)}`);
}

{
  // 0.64 m passage: squeeze state, capped pace, no sidle lock-in.
  const squeezeCorridor = makeWorld(
    (x) => (Math.abs(x) <= 0.32 ? 0 : -Infinity),
    (x) => Math.abs(x) > 0.32,
  );
  const run = simulate({ seconds: 1.6, world: squeezeCorridor, start: { x: 0, z: 2, y: 0, vx: 0, vz: 0, yaw: YAW }, input: () => ({ forward: 1 }) });
  const squeezeFrames = run.samples.filter((s) => s.state === "squeeze");
  checkRaw("squeeze state engages in sub-walk-width passage", squeezeFrames.length > 30, `${squeezeFrames.length} frames`);
  checkRaw("squeeze is not reported as sidle", run.samples.every((s) => s.state !== "sidle"), "");
  checkRaw("squeeze speed capped", Math.max(...squeezeFrames.map((s) => s.speed)) <= 0.75, `${Math.max(...squeezeFrames.map((s) => s.speed)).toFixed(2)} m/s`);
}

/* ============================ 5. STATE MODEL =========================== */
{
  checkRaw("resolver yields crawl", resolveTraversalState({ grounded: true, water: "dry", crawling: true }) === "crawl", "");
  checkRaw("resolver yields squeeze over crawl", resolveTraversalState({ grounded: true, water: "dry", crawling: true, squeezing: true }) === "squeeze", "");
  checkRaw("walk->crawl legal", canTransition("walk", "crawl"), "");
  checkRaw("crawl->walk legal", canTransition("crawl", "walk"), "");
  checkRaw("crawl in transition table", TRAVERSAL_TRANSITIONS.crawl.includes("idle"), "");
  checkRaw("squeeze reachable from walk", TRAVERSAL_TRANSITIONS.walk.includes("squeeze"), "");
}

/* ============================ 6. FP CAMERA CRAWL ======================= */
{
  const fp = new FirstPersonCameraModel();
  let finite = true;
  let maxAbs = 0;
  for (let i = 0; i < 180; i++) {
    const out = fp.update({ dt: 1 / 60, speed: 0.45, verticalVelocity: 0, grounded: true, crouched: true, state: "crawl", yaw: 0.4, localStrafe: 0.2, forwardSpeed: 0.4 });
    for (const v of [out.offsetX, out.offsetY, out.offsetZ, out.roll, out.pitch, out.yaw]) {
      if (!Number.isFinite(v)) finite = false;
      maxAbs = Math.max(maxAbs, Math.abs(v));
    }
  }
  checkRaw("FP crawl update finite + bounded", finite && maxAbs < 0.5, `maxAbs ${maxAbs.toFixed(4)}`);
}

/* ============================ 7. CAPABILITY REGISTRY =================== */
{
  const envIds = Object.keys(MOVEMENT_CAPABILITIES);
  checkRaw("19 environments registered (15 cases + Archive)", envIds.length === 19, `${envIds.length} entries`);
  for (const caseId of Object.keys(CASE_ROUTES)) {
    const entries = Object.values(MOVEMENT_CAPABILITIES).filter((e) => e.caseId === caseId);
    checkRaw(`capabilities cover ${caseId}`, entries.length >= 1, `${entries.length} entries`);
  }
  checkRaw("archive registered", !!MOVEMENT_CAPABILITIES.archive, "");
  checkRaw(
    "every environment asserts shared crawl/sidle/squeeze/publication",
    Object.values(MOVEMENT_CAPABILITIES).every((e) => e.crawl === true && e.squeeze === true && e.publishesPlayerState === true && e.sidle === "explicit+auto"),
    "",
  );
  const controllers = new Set(Object.values(MOVEMENT_CAPABILITIES).map((e) => e.controller));
  checkRaw("all three controller hosts represented", controllers.has("terrain") && controllers.has("physical") && controllers.has("archive"), [...controllers].join(","));
  checkRaw("borovsko declares swim+wade", MOVEMENT_CAPABILITIES["case-03-borovsko"].water === "swim+wade", "");
  checkRaw("ani/wittenoom declares swim+wade (Akhuryan River via shared terrain controller)", MOVEMENT_CAPABILITIES["case-04-wittenoom"].water === "swim+wade", "");
}

/* ============================ SUMMARY ================================== */
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.label}${r.expected === "assertion" ? `  (${r.actual})` : `  actual=${r.actual} expected=${r.expected}±${r.tolerance}`}`);
}
console.log(`\n${results.length - failures}/${results.length} checks passed`);
process.exit(failures ? 1 : 0);
