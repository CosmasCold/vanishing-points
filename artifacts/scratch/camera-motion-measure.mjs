// Temporary Phase 10.8.2 measurement: first-person camera motion before/after.
import { FirstPersonCameraModel } from "../../lib/firstPersonCamera/FirstPersonCameraModel.ts";

const DT = 1 / 60;
const deg = (r) => (r * 180) / Math.PI;

function collect(fn) {
  const m = new FirstPersonCameraModel();
  const s = { y: [Infinity, -Infinity], x: [Infinity, -Infinity], z: [Infinity, -Infinity], roll: [Infinity, -Infinity], pitch: [Infinity, -Infinity], maxRollStep: 0, maxYStep: 0 };
  fn(m, (o) => {
    s.y[0] = Math.min(s.y[0], o.offsetY); s.y[1] = Math.max(s.y[1], o.offsetY);
    s.x[0] = Math.min(s.x[0], o.offsetX); s.x[1] = Math.max(s.x[1], o.offsetX);
    s.z[0] = Math.min(s.z[0], o.offsetZ); s.z[1] = Math.max(s.z[1], o.offsetZ);
    s.roll[0] = Math.min(s.roll[0], o.roll); s.roll[1] = Math.max(s.roll[1], o.roll);
    s.pitch[0] = Math.min(s.pitch[0], o.pitch); s.pitch[1] = Math.max(s.pitch[1], o.pitch);
  });
  const pp = (a) => a[1] - a[0];
  return { bob: pp(s.y) * 1000, lat: pp(s.x) * 1000, surge: pp(s.z) * 1000, roll: deg(pp(s.roll)), pitch: deg(pp(s.pitch)) };
}

function gait(speed, state, seconds = 8) {
  let yaw = 0;
  return collect((m, read) => {
    for (let i = 0; i < seconds / DT; i++) read(m.update({ dt: DT, speed, verticalVelocity: 0, grounded: true, crouched: false, state, yaw }));
  });
}

function turn(speed, state) {
  let yaw = 0;
  const rolls = [];
  collect((m, read) => {
    for (let i = 0; i < 3 / DT; i++) {
      yaw += 1.5 * DT;
      const o = m.update({ dt: DT, speed, verticalVelocity: 0, grounded: true, crouched: false, state, yaw });
      rolls.push(o.roll);
      read(o);
    }
  });
  return { maxRoll: deg(Math.max(...rolls.map(Math.abs))), maxRollStep: deg(Math.max(...rolls.slice(1).map((v, i) => Math.abs(v - rolls[i])))) };
}

function reverseTurn(speed, state) {
  let yaw = 0;
  const rolls = [];
  const m = new FirstPersonCameraModel();
  for (let i = 0; i < 2 / DT; i++) {
    yaw += (i < 1 / DT ? 1 : -1) * 1.5 * DT;
    const o = m.update({ dt: DT, speed, verticalVelocity: 0, grounded: true, crouched: false, state, yaw });
    rolls.push(o.roll);
  }
  return { maxRoll: deg(Math.max(...rolls.map(Math.abs))), maxStep: deg(Math.max(...rolls.slice(1).map((v, i) => Math.abs(v - rolls[i])))) };
}

function stopAfterRun() {
  const m = new FirstPersonCameraModel();
  let yaw = 0;
  let last = 0, maxStep = 0, settle = 0, minY = 0;
  for (let i = 0; i < 5 / DT; i++) {
    const speed = i < 4 / DT ? 3.6 : 0;
    const o = m.update({ dt: DT, speed, verticalVelocity: 0, grounded: true, crouched: false, state: speed ? "run" : "idle", yaw });
    if (i > 0) maxStep = Math.max(maxStep, Math.abs(o.offsetY - last));
    last = o.offsetY;
    if (i >= 4 / DT) {
      minY = Math.min(minY, Math.abs(o.offsetY));
      if (Math.abs(o.offsetY) > 0.005) settle = (i - 4 / DT) * DT;
    }
  }
  return { stopJump: maxStep * 1000, settleSeconds: settle, residual: Math.abs(last) * 1000 };
}

// Look response: the shared terrain host damps player yaw/pitch toward the
// mouse target with THREE.MathUtils.damp(value, target, lambda, dt).
function lookResponse(lambda) {
  let v = 0;
  const target = 0.5;
  let t90 = 0, t99 = 0;
  for (let i = 0; i < 60 / DT; i++) {
    v = v + (target - v) * (1 - Math.exp(-lambda * DT));
    const t = i * DT;
    if (!t90 && Math.abs(v - target) <= target * 0.1) t90 = t;
    if (!t99 && Math.abs(v - target) <= target * 0.01) t99 = t;
  }
  return { t90: t90 * 1000, t99: t99 * 1000 };
}

const fmt = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(3)]));
const idle = gait(0, "idle", 10);
console.log("idle        ", fmt(idle));
console.log("walk        ", fmt(gait(1.65, "walk")));
console.log("jog         ", fmt(gait(2.4, "jog")));
console.log("run         ", fmt(gait(3.6, "run")));
console.log("crouch-walk ", fmt(gait(0.85, "crouch")));
console.log("walk turn   ", fmt(turn(1.65, "walk")));
console.log("run turn    ", fmt(turn(3.6, "run")));
console.log("walk reverse", fmt(reverseTurn(1.65, "walk")));
console.log("run reverse ", fmt(reverseTurn(3.6, "run")));
console.log("stop@run    ", fmt(stopAfterRun()));
console.log("look λ=22   ", fmt(lookResponse(22)), " λ=24", fmt(lookResponse(24)));
// Stop trace: the frame the run ends and the eight frames after it.
{
  const m = new FirstPersonCameraModel();
  let yaw = 0;
  const trace = [];
  for (let i = 0; i < 4.2 / DT; i++) {
    const moving = i < 4 / DT;
    const o = m.update({ dt: DT, speed: moving ? 3.6 : 0, verticalVelocity: 0, grounded: true, crouched: false, state: moving ? "run" : "idle", yaw });
    if (i >= 4 / DT - 1) trace.push(+(o.offsetY * 1000).toFixed(2));
  }
  console.log("stop trace mm", trace.slice(0, 9).join(" "), "| max frame delta", +Math.max(...trace.slice(1).map((v, i) => Math.abs(v - trace[i]))).toFixed(2));
}
// Start trace: from rest into a run.
{
  const m = new FirstPersonCameraModel();
  let yaw = 0;
  const trace = [];
  for (let i = 0; i < 0.5 / DT; i++) {
    const o = m.update({ dt: DT, speed: i < 2 / DT ? 0 : 3.6, verticalVelocity: 0, grounded: true, crouched: false, state: i < 2 / DT ? "idle" : "run", yaw });
    trace.push(+(o.offsetY * 1000).toFixed(2));
  }
  console.log("start trace mm", trace.slice(0, 9).join(" "), "| max frame delta", +Math.max(...trace.slice(1).map((v, i) => Math.abs(v - trace[i]))).toFixed(2));
}
