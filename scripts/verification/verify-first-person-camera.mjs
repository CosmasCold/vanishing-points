/**
 * Deterministic verification for the shared first-person camera model
 * (lib/firstPersonCamera/FirstPersonCameraModel.ts), Phase 8 §9.
 *
 * Drives synthetic locomotion sequences through the real model (no browser):
 * idle stability, walk/jog/run cadence from the Mixamo clip anchors,
 * crouch cadence, landing-spring decay, stumble decay, tablet-focus
 * suppression, and a bounded/no-NaN fuzz over mixed states.
 *
 * Run: node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-first-person-camera.mjs
 */
import { FirstPersonCameraModel } from "../../lib/firstPersonCamera/FirstPersonCameraModel.ts";

let pass = 0;
let fail = 0;
function check(name, ok, detail) {
  if (ok) {
    pass++;
    console.log(`PASS  ${name}${detail === undefined ? "" : "  " + JSON.stringify(detail)}`);
  } else {
    fail++;
    console.log(`FAIL  ${name}${detail === undefined ? "" : "  " + JSON.stringify(detail)}`);
  }
}

const DT = 1 / 60;
const approx = (v, target, tol) => Math.abs(v - target) <= tol;
const finite = (o) =>
  [o.offsetX, o.offsetY, o.offsetZ, o.pitch, o.yaw, o.roll, o.fovDelta].every(Number.isFinite);

function drive(model, seconds, input, collect) {
  const steps = Math.round(seconds / DT);
  let out;
  for (let i = 0; i < steps; i++) {
    out = model.update({ dt: DT, yaw: 0, speed: 0, verticalVelocity: 0, grounded: true, crouched: false, state: "idle", ...input });
    collect?.(out, i);
  }
  return out;
}

// 1. Idle stability: near-zero, bounded, no drift.
{
  const m = new FirstPersonCameraModel();
  let minY = Infinity, maxY = -Infinity, maxRoll = 0;
  drive(m, 10, {}, (o) => {
    minY = Math.min(minY, o.offsetY);
    maxY = Math.max(maxY, o.offsetY);
    maxRoll = Math.max(maxRoll, Math.abs(o.roll));
  });
  const out = m.update({ dt: DT, yaw: 0, speed: 0, verticalVelocity: 0, grounded: true, crouched: false, state: "idle" });
  check("idle bounded Y", maxY - minY < 0.02, { range: +(maxY - minY).toFixed(4) });
  check("idle bounded roll", maxRoll < 0.01, { maxRoll: +maxRoll.toFixed(4) });
  check("idle fov ~0", approx(out.fovDelta, 0, 0.05), { fovDelta: +out.fovDelta.toFixed(3) });
  check("idle finite", finite(out));
}

// 2. Walk cadence (clip anchor: 1.45 m/s -> 1.86 Hz).
{
  const m = new FirstPersonCameraModel();
  drive(m, 1, { speed: 1.45, state: "walk" });
  const phase0 = m.update({ dt: DT, yaw: 0, speed: 1.45, verticalVelocity: 0, grounded: true, crouched: false, state: "walk" }).gaitPhase;
  let minY = Infinity, maxY = -Infinity, freq = 0;
  const out = drive(m, 10, { speed: 1.45, state: "walk" }, (o) => {
    minY = Math.min(minY, o.offsetY);
    maxY = Math.max(maxY, o.offsetY);
    freq = o.stepFrequency;
  });
  const measured = (out.gaitPhase - phase0) / (2 * Math.PI * 10);
  check("walk step frequency ~1.86 Hz", approx(measured, 1.86, 0.12) && approx(freq, 1.86, 0.12), { measured: +measured.toFixed(3), freq: +freq.toFixed(3) });
  check("walk bob visible but subtle", maxY - minY > 0.03 && maxY - minY < 0.09, { peakToPeak: +(maxY - minY).toFixed(4) });
}

// 3. Jog: cadence 2.50 Hz at 2.85 m/s, exertion + FOV widening.
{
  const m = new FirstPersonCameraModel();
  const out = drive(m, 8, { speed: 2.85, state: "run" });
  check("run step frequency ~2.5 Hz", approx(out.stepFrequency, 2.5, 0.15), { freq: +out.stepFrequency.toFixed(3) });
  check("run exertion saturates", out.exertion > 0.9, { exertion: +out.exertion.toFixed(3) });
  check("run fov widens", out.fovDelta > 2.2 && out.fovDelta < 4.2, { fovDelta: +out.fovDelta.toFixed(3) });
}

// 4. Crouch-walk: short stride cadence ~1.61 Hz at 0.95 m/s, reduced bob.
{
  const m = new FirstPersonCameraModel();
  let minY = Infinity, maxY = -Infinity;
  const out = drive(m, 6, { speed: 0.95, state: "crouch", crouched: true }, (o) => {
    minY = Math.min(minY, o.offsetY);
    maxY = Math.max(maxY, o.offsetY);
  });
  check("crouch-walk frequency ~1.61 Hz", approx(out.stepFrequency, 1.61, 0.25), { freq: +out.stepFrequency.toFixed(3) });
  check("crouch bob reduced", maxY - minY < 0.05, { peakToPeak: +(maxY - minY).toFixed(4) });
}

// 5. Landing spring: fall at -8 m/s, touchdown via impactVelocity.
{
  const m = new FirstPersonCameraModel();
  drive(m, 0.5, {}, null);
  drive(m, 0.5, { grounded: false, verticalVelocity: -8, state: "fall" });
  let minY = Infinity;
  for (let i = 0; i < 18; i++) {
    const o = m.update({ dt: DT, yaw: 0, speed: 0, verticalVelocity: 0, grounded: true, crouched: false, state: "land", impactVelocity: 8 });
    minY = Math.min(minY, o.offsetY);
  }
  check("landing dip is a soft 3-6 cm weight shift", minY <= -0.03 && minY >= -0.065, { minY: +minY.toFixed(3) });
  const settled = drive(m, 2.5, { state: "idle" });
  check("landing decays to rest", Math.abs(settled.offsetY) < 0.015, { offsetY: +settled.offsetY.toFixed(4) });
}

// 5b. Touchdown via verticalVelocity alone (no impactVelocity hint).
{
  const m = new FirstPersonCameraModel();
  drive(m, 0.5, { grounded: false, verticalVelocity: -7, state: "fall" });
  let minY = Infinity;
  for (let i = 0; i < 18; i++) {
    const o = m.update({ dt: DT, yaw: 0, speed: 0, verticalVelocity: -7, grounded: true, crouched: false, state: "land" });
    minY = Math.min(minY, o.offsetY);
  }
  check("landing dip from vy alone", minY <= -0.03 && minY >= -0.065, { minY: +minY.toFixed(3) });
}

// 6. Stumble: impulse on state entry, then decay.
{
  const m = new FirstPersonCameraModel();
  let peak = 0;
  for (let i = 0; i < 30; i++) {
    const o = m.update({ dt: DT, yaw: 0, speed: 1.2, verticalVelocity: 0, grounded: true, crouched: false, state: "stumble", lateralVelocity: 0.8 });
    peak = Math.max(peak, Math.abs(o.roll));
  }
  check("stumble roll impulse", peak > 0.03 && peak < 0.3, { peak: +peak.toFixed(3) });
  const settled = drive(m, 2.5, { speed: 0, state: "idle", lateralVelocity: 0 });
  check("stumble decays", Math.abs(settled.roll) < 0.008, { roll: +settled.roll.toFixed(4) });
}

// 7. Focusing (tablet/inspect): gait + FOV suppressed.
{
  const m = new FirstPersonCameraModel();
  let minY = Infinity, maxY = -Infinity;
  const out = drive(m, 6, { speed: 3.6, state: "run", focusing: true }, (o) => {
    minY = Math.min(minY, o.offsetY);
    maxY = Math.max(maxY, o.offsetY);
  });
  check("focusing suppresses fov", Math.abs(out.fovDelta) < 0.3, { fovDelta: +out.fovDelta.toFixed(3) });
  check("focusing suppresses bob", maxY - minY < 0.02, { peakToPeak: +(maxY - minY).toFixed(4) });
}

// 8. Swim/ladder/climb/hang/sidle/wade smoke: finite + bounded.
{
  const states = ["swim-surface", "dive", "ladder", "climb", "ledge-hang", "sidle", "wade", "squeeze", "balance", "mantle", "vault", "interact"];
  let ok = true;
  let worst = "";
  for (const state of states) {
    const m = new FirstPersonCameraModel();
    drive(m, 3, { speed: 1.4, verticalVelocity: state === "ladder" ? 0.6 : 0, grounded: state !== "swim-surface" && state !== "dive", state, localStrafe: 0.7, lateralVelocity: 0.4 }, (o) => {
      if (!finite(o) || Math.abs(o.offsetY) > 0.6 || Math.abs(o.roll) > 0.3 || Math.abs(o.pitch) > 0.3 || o.fovDelta < -1.5 || o.fovDelta > 6) {
        ok = false;
        worst = `${state}: y=${o.offsetY} roll=${o.roll} pitch=${o.pitch} fov=${o.fovDelta}`;
      }
    });
  }
  check("special states bounded", ok, worst || undefined);
}

// 9. Deterministic fuzz: seeded pseudo-random inputs for 60 simulated seconds.
{
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const states = ["idle", "walk", "run", "crouch", "jump", "fall", "land", "stumble", "sidle", "ladder", "climb", "ledge-hang", "wade", "squeeze", "balance", "swim-surface", "dive", "mantle"];
  const m = new FirstPersonCameraModel();
  let ok = true;
  let worst = "";
  let yaw = 0;
  for (let i = 0; i < 3600; i++) {
    yaw += (rnd() - 0.5) * 0.06;
    const state = states[Math.floor(rnd() * states.length)];
    const o = m.update({
      dt: 1 / 240 + rnd() * (1 / 30),
      speed: rnd() * 4.5,
      verticalVelocity: (rnd() - 0.62) * 26,
      grounded: rnd() > 0.25,
      lateralVelocity: (rnd() - 0.5) * 3,
      crouched: rnd() > 0.75,
      state,
      yaw,
      localStrafe: (rnd() - 0.5) * 2,
      forwardSpeed: (rnd() - 0.5) * 7,
      impactVelocity: rnd() > 0.9 ? rnd() * 14 : 0,
      focusing: rnd() > 0.92,
    });
    if (!finite(o) || Math.abs(o.offsetY) > 0.7 || Math.abs(o.offsetX) > 0.5 || Math.abs(o.roll) > 0.35 || Math.abs(o.pitch) > 0.35 || o.fovDelta < -1.6 || o.fovDelta > 6.2) {
      ok = false;
      worst = `i=${i} state=${state} y=${o.offsetY.toFixed(3)} x=${o.offsetX.toFixed(3)} roll=${o.roll.toFixed(3)} pitch=${o.pitch.toFixed(3)} fov=${o.fovDelta.toFixed(3)}`;
      break;
    }
  }
  check("fuzz bounded + finite (3600 frames)", ok, worst || undefined);
}

// 9b. cameraMotionStrength 0 removes every additive camera offset/rotation.
{
  const m = new FirstPersonCameraModel();
  let maxMotion = 0;
  drive(m, 4, { speed: 1.45, state: "walk", localStrafe: 0.8, motionStrength: 0 }, (o) => {
    maxMotion = Math.max(maxMotion, Math.abs(o.offsetX), Math.abs(o.offsetY), Math.abs(o.offsetZ), Math.abs(o.pitch), Math.abs(o.roll));
  });
  check("motion strength 0 zeros additive camera motion", maxMotion < 1e-9, { maxMotion: +maxMotion.toExponential(2) });
}

// 10. Reset returns to neutral.
{
  const m = new FirstPersonCameraModel();
  drive(m, 4, { speed: 3.6, state: "run" });
  m.reset();
  const out = m.update({ dt: DT, yaw: 1.2, speed: 0, verticalVelocity: 0, grounded: true, crouched: false, state: "idle" });
  check("reset neutral", finite(out) && Math.abs(out.fovDelta) < 0.05 && Math.abs(out.offsetY) < 0.01, { fovDelta: +out.fovDelta.toFixed(3), offsetY: +out.offsetY.toFixed(4) });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
