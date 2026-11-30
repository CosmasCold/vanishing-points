/**
 * Integration verification of the advanced locomotion layer against real
 * Hashima collision geometry (the same WALKER_CONFIG and terrainPositionBlocked
 * the running TerrainLocomotion component uses).
 *
 * Run with:  node scripts/verification/verify-terrain.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  if (!fs.existsSync(file) && fs.existsSync(file + ".ts")) file += ".ts";
  if (file.endsWith(".json")) {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    cache.set(file, json);
    return json;
  }
  const m = { exports: {} };
  cache.set(file, m.exports);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  new Function("module", "exports", "require", code)(m, m.exports, (id) => {
    if (!id.startsWith(".")) return require(id);
    return load(path.resolve(path.dirname(file), id));
  });
  cache.set(file, m.exports);
  return m.exports;
}

const { WALKER_CONFIG } = load("components/case09/hashimaLayout.ts");
const { terrainPositionBlocked } = load("components/shared/terrainCollision.ts");
const { AdvancedLocomotionController } = load("components/shared/AdvancedLocomotion.ts");
const { resolveLocomotionTarget, advanceLocomotionVelocity } = load(
  "components/shared/UnifiedLocomotion.ts",
);
const THREE = require("three");

const results = [];
let failures = 0;
function checkRaw(label, ok, detail) {
  if (!ok) failures++;
  results.push({ label, ok, detail });
}

const probeData = { x: 0, z: 0, feetY: 0, floor: 0 };
const probe = {
  sample: (x, z) => {
    // Mirrors TerrainLocomotion's probe: ground geometry, not occupancy margins.
    const h = WALKER_CONFIG.height(x, z, probeData.floor);
    const b = WALKER_CONFIG.bounds;
    const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    return { height: Number.isFinite(h) ? h : -Infinity, solid: inside && Number.isFinite(h) };
  },
  blocked: (x, z) => terrainPositionBlocked(x, z, WALKER_CONFIG, 0.34, probeData.feetY + 0.6),
};

/** Walk a waypoint route through the real collision world and controller. */
function walkRoute(waypoints, startFloor, { fps = 60, maxLegSeconds = 25 } = {}) {
  const dt = 1 / fps;
  const p = { x: waypoints[0][0], z: waypoints[0][1], y: 0, yaw: 0 };
  p.y = WALKER_CONFIG.height(p.x, p.z, startFloor);
  const adv = new AdvancedLocomotionController();
  adv.reset(p.x, p.z, p.y, p.yaw);
  const vel = new THREE.Vector2();
  const states = {};
  let stumble = 0;
  let landings = 0;
  let blockedFrames = 0;
  const maxStep = WALKER_CONFIG.maxStep ?? 0.46;
  const reached = [];
  let maxDeviation = 0;

  for (let i = 1; i < waypoints.length; i++) {
    const [tx, tz] = waypoints[i];
    const maxFrames = Math.round(maxLegSeconds * fps);
    let frames = 0;
    while (Math.hypot(tx - p.x, tz - p.z) > 0.28 && frames < maxFrames) {
      frames++;
      const dx = tx - p.x;
      const dz = tz - p.z;
      const yaw = Math.atan2(-dx, -dz);
      p.yaw = yaw;
      probeData.x = p.x;
      probeData.z = p.z;
      probeData.feetY = p.y;
      probeData.floor = p.y;
      const target = resolveLocomotionTarget(
        { forward: 1, strafe: 0, sprint: false, crouch: false },
        yaw,
      );
      const out = adv.update({
        dt,
        x: p.x,
        z: p.z,
        feetY: p.y,
        yaw,
        desiredVelocity: target.targetVelocity,
        velocity: vel,
        localForward: target.localForward,
        localStrafe: target.localStrafe,
        crouched: false,
        sprinting: false,
        sidleRequested: false,
        probe,
        motionStrength: 1,
        escapeFloor: WALKER_CONFIG.bounds.minY,
      });
      if (out.events.stumble) stumble++;
      if (out.events.landing !== "none") landings++;
      if (out.events.fallStarted && process.env.VERBOSE_FALLS)
        console.log(
          `fall started at x=${p.x.toFixed(2)} z=${p.z.toFixed(2)} y=${p.y.toFixed(2)} sample=${JSON.stringify(probe.sample(p.x, p.z))} feetY=${adv.feetY} support=${JSON.stringify(out.support)}`,
        );
      states[out.state] = (states[out.state] ?? 0) + 1;
      if (out.recovery) {
        p.x = out.recovery.x;
        p.z = out.recovery.z;
        p.y = out.recovery.feetY;
        adv.reset(p.x, p.z, p.y, yaw);
        vel.set(0, 0);
      } else if (out.grounded) {
        advanceLocomotionVelocity(vel, out.targetVelocity, target.mode, dt, vel);
      } else {
        const curSpeed = vel.length();
        const dl = out.targetVelocity.length();
        const air = new THREE.Vector2();
        if (dl > 0.01) air.set((out.targetVelocity.x / dl) * curSpeed, (out.targetVelocity.y / dl) * curSpeed);
        else air.copy(vel);
        advanceLocomotionVelocity(vel, air, "walk", dt, vel, 0.15);
      }
      const mdx = vel.x * dt + out.correction.x;
      const mdz = vel.y * dt + out.correction.y;
      const n = Math.max(1, Math.ceil(Math.hypot(mdx, mdz) / 0.2));
      for (let k = 0; k < n; k++) {
        const nx = p.x + mdx / n;
        const nz = p.z + mdz / n;
        const hx = WALKER_CONFIG.height(nx, p.z, p.floor ?? p.y);
        const canX =
          hx - p.y <= maxStep && !terrainPositionBlocked(nx, p.z, WALKER_CONFIG, 0.32, hx);
        if (canX) p.x = nx;
        const hz = WALKER_CONFIG.height(p.x, nz, p.floor ?? p.y);
        const canZ =
          hz - p.y <= maxStep && !terrainPositionBlocked(p.x, nz, WALKER_CONFIG, 0.32, hz);
        if (canZ) p.z = nz;
        if (!canX && !canZ) blockedFrames++;
      }
      if (out.grounded) {
        const h = WALKER_CONFIG.height(p.x, p.z, p.floor ?? p.y);
        const limit = Math.min(WALKER_CONFIG.maxDrop ?? 0.45, 0.45);
        if (Math.abs(h - p.y) <= limit + 0.0001) p.y = h;
      } else {
        p.y = out.feetY;
      }
    }
    reached.push({ x: p.x, z: p.z, y: p.y, ok: Math.hypot(tx - p.x, tz - p.z) <= 0.28 });
    maxDeviation = Math.max(maxDeviation, Math.hypot(tx - p.x, tz - p.z));
  }
  return { p, states, stumble, landings, reached, blockedFrames, maxDeviation, adv };
}

const ASCENT = [
  [25.65, 48.06],
  [23.8, 42.5],
  [21.975, 38.03],
  [20.0, 32.5],
  [18.3, 28.0],
  [18.3, 26.5],
  [17.15, 26.0],
  [16.0, 26.5],
  [16.0, 28.0],
  [16.0, 31.0],
  [16.0, 34.0],
  [15.4, 34.4],
  [14.8, 34.0],
  [12.0, 32.5],
  [8.0, 31.2],
  [5.57, 30.63],
  [4.8, 30.63],
];

{
  const run = walkRoute(ASCENT, 4.0);
  checkRaw(
    "Hashima central ascent reaches the upper ridge",
    run.reached.every((r) => r.ok) && Math.abs(run.p.y - 27.97) < 0.3,
    `y ${run.p.y.toFixed(2)} m, deviations ${run.maxDeviation.toFixed(2)} m`,
  );
  checkRaw(
    "Hashima stair ascent never falls",
    (run.states.falling ?? 0) === 0,
    JSON.stringify(run.states),
  );
  checkRaw(
    "Hashima stair ascent does not stumble",
    run.stumble === 0,
    `${run.stumble} stumbles, ${run.landings} landings`,
  );
  checkRaw(
    "Hashima ascent never sidles or balances on broad stairs",
    (run.states.sidle ?? 0) === 0 && (run.states.balance ?? 0) === 0,
    `sidle ${run.states.sidle ?? 0}, balance ${run.states.balance ?? 0}`,
  );
}

{
  const descent = [...ASCENT].reverse();
  const run = walkRoute(descent, 27.97);
  checkRaw(
    "Hashima stair descent uses no falling state",
    (run.states.falling ?? 0) === 0,
    JSON.stringify(run.states),
  );
  checkRaw(
    "Hashima stair descent returns to the apron",
    Math.abs(run.p.y - 4.0) < 0.4,
    `y ${run.p.y.toFixed(2)} m`,
  );
}

{
  // Interior corridor beside walls: no automatic sidling, no stumbling.
  const route = [
    [6.95, 2.0],
    [6.95, -0.5],
    [6.95, -4.2],
    [6.95, -12.0],
    [6.95, -4.2],
    [6.95, 2.0],
  ];
  const run = walkRoute(route, 27.6);
  checkRaw(
    "Hashima corridor traversal stays grounded and upright",
    (run.states.falling ?? 0) === 0 && run.stumble === 0,
    JSON.stringify(run.states),
  );
  checkRaw(
    "walking beside ordinary walls never auto-sidles",
    (run.states.sidle ?? 0) === 0,
    `sidle ${run.states.sidle ?? 0}`,
  );
  checkRaw(
    "Hashima corridor keeps to the walkable line",
    Math.abs(run.p.x - 6.95) < 0.45,
    `x ${run.p.x.toFixed(2)}`,
  );
}

{
  const run = walkRoute(ASCENT.slice(0, 10), 4.0, { fps: 30 });
  checkRaw(
    "Hashima ascent at 30 fps makes progress without falling",
    (run.states.falling ?? 0) === 0 && run.p.y > 15,
    `y ${run.p.y.toFixed(2)} m at 30 fps`,
  );
}

/* ------------------------------- report -------------------------------- */
console.log("\n=== Terrain integration verification (Hashima) ===");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.label.padEnd(60)} ${r.detail}`);
console.log(`\n${results.length - failures}/${results.length} checks passed, ${failures} failed.`);
process.exit(failures === 0 ? 0 : 1);
