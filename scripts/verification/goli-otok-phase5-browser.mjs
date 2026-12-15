// Goli Otok (case-10) Phase 5 browser journeys: interiors, walls, roads,
// and the Adriatic water volume (wade -> swim -> dive -> surface -> shore).
// Driven on the shared TerrainLocomotion via the __goliOtok diagnostics
// bridge + __vpInputManager (same pattern as verify-adapters.mjs), in a
// top-level headless Chrome where requestAnimationFrame is not throttled.
//
// Usage: start `npm run dev` first, then
//   node scripts/verification/goli-otok-phase5-browser.mjs
// Screenshots + journey-results.json land in
// artifacts/captures/verification/case10-p5/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../artifacts/captures/verification/case10-p5",
);
mkdirSync(OUT_DIR, { recursive: true });

const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const payloadText = (res) =>
  (res?.content ?? []).map((c) => c.text ?? "").join("\n") || JSON.stringify(res ?? {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pageId = null;
let failures = 0;
let passes = 0;
function check(name, ok, detail) {
  if (ok) {
    passes++;
    console.log(`PASS  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  } else {
    failures++;
    console.log(`FAIL  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  }
}

async function evaluate(fn, label = "eval") {
  const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
  const res = await client.callTool("evaluate_script", {
    function: source,
    pageId,
    waitForStableDom: false,
  });
  const raw = payloadText(res);
  if (res.isError) throw new Error(`${label}: ${raw.slice(0, 800)}`);
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf("{");
    if (start === -1) return body.trim();
    try {
      return JSON.parse(body.slice(start));
    } catch {
      return body.trim();
    }
  }
}

async function waitFor(expr, timeoutMs = 30000, interval = 300) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await evaluate(`(() => (${expr}))()`, "waitFor");
    if (v) return v;
    await sleep(interval);
  }
  return null;
}

async function shot(name) {
  const filePath = resolve(OUT_DIR, `${name}.png`);
  const res = await client.takeScreenshot(filePath, pageId);
  if (res?.isError) throw new Error(`screenshot ${name}: ${payloadText(res).slice(0, 400)}`);
  console.log(`SHOT  ${name}`);
  return filePath;
}

const results = {};

try {
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const pageText = payloadText(page);
  const ids = [...pageText.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;

  const booted = await waitFor("!!window.__vpInputManager && !!window.__gameStore", 40000);
  check("app boots", Boolean(booted));

  await evaluate(
    `(async () => {
      window.__vpAdapterScene = null;
      window.addEventListener("vp:scene-ready", (event) => {
        if (event.detail?.sceneKey) window.__vpAdapterScene = event.detail.sceneKey;
      });
      window.__gameStore.getState().setCase("case-10", "case-10-arrival");
      for (let i = 0; i < 160; i++) {
        if (window.__goliOtok?.getPose && window.__vpAdapterScene === "case-10-arrival") return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    })()`,
    "load case-10",
  );
  await sleep(1500);

  // In-page journey helpers (installed once).
  await evaluate(
    `(() => {
      const g = window.__goliOtok;
      const im = window.__vpInputManager;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const kd = (c) => window.dispatchEvent(new KeyboardEvent("keydown", { code: c, key: c, bubbles: true }));
      const ku = (c) => window.dispatchEvent(new KeyboardEvent("keyup", { code: c, key: c, bubbles: true }));
      const snap = () => {
        const p = g.getPose();
        return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), feetY: +p.feetY.toFixed(2), water: p.water, depth: +p.depth.toFixed(2), grounded: p.grounded, state: p.state, speed: +p.speed.toFixed(2) };
      };
      const groundErr = () => {
        const p = g.getPose();
        return +(p.feetY - g.ground(p.x, p.z)).toFixed(3);
      };
      window.__j = {
        snap,
        groundErr,
        pose: (x, z, yaw, pitch) => { im.setContext("EXPLORATION"); g.pose(x, z, yaw, pitch || 0); },
        yawTo: (tx, tz) => { const p = g.getPose(); return Math.atan2(-(tx - p.x), -(tz - p.z)); },
        async hold(ms, codes, sampleMs) {
          im.setContext("EXPLORATION");
          (codes || ["KeyW"]).forEach(kd);
          const samples = [];
          const t0 = Date.now();
          while (Date.now() - t0 < ms) {
            await wait(sampleMs || 400);
            samples.push({ t: Date.now() - t0, ...snap(), groundErr: groundErr() });
          }
          (codes || ["KeyW"]).forEach(ku);
          await wait(250);
          return { end: snap(), samples };
        },
        async drive(tx, tz, maxMs, codes) {
          im.setContext("EXPLORATION");
          const use = codes || ["KeyW", "ShiftLeft"];
          const samples = [];
          const t0 = Date.now();
          let reached = false;
          g.pose(g.getPose().x, g.getPose().z, this.yawTo(tx, tz), 0);
          await wait(300);
          use.forEach(kd);
          while (Date.now() - t0 < maxMs) {
            await wait(400);
            const p = g.getPose();
            const dist = Math.hypot(tx - p.x, tz - p.z);
            samples.push({ t: Date.now() - t0, ...snap(), groundErr: groundErr(), dist: +dist.toFixed(2) });
            if (dist < 2.2) { reached = true; break; }
            // Re-aim if drifted off the straight line.
            const yaw = this.yawTo(tx, tz);
            const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
            const toX = (tx - p.x) / Math.max(dist, 0.001), toZ = (tz - p.z) / Math.max(dist, 0.001);
            if (fx * toX + fz * toZ < 0.92) g.pose(p.x, p.z, yaw, 0);
          }
          use.forEach(ku);
          await wait(250);
          const endP = g.getPose();
          return { reached, dist: +Math.hypot(tx - endP.x, tz - endP.z).toFixed(2), end: snap(), samples };
        },
      };
      return true;
    })()`,
    "install helpers",
  );

  const J = (fn, label) => evaluate(`(() => window.__j.${fn})()`, label);
  const pose = (x, z, yaw, pitch = 0) => J(`pose(${x}, ${z}, ${yaw}, ${pitch})`, "pose").then(async () => { await sleep(500); return J("snap()", "snap"); });

  // ---------------------------------------------------------------- J1 shed
  await pose(12, 22, -Math.PI / 2);
  results.j1ShedIn = await J(`drive(24, 22, 20000)`, "j1");
  check("J1 harbour shed entered through west door", results.j1ShedIn.end.x > 17.5 && Math.abs(results.j1ShedIn.end.z - 22) < 3, results.j1ShedIn.end);
  results.j1ShedOut = await J(`drive(8, 22, 20000)`, "j1-out");
  check("J1 harbour shed exited westward", results.j1ShedOut.end.x < 15, results.j1ShedOut.end);
  // The quay retaining wall (x=14.5, solid between its z=0 and z=21
  // openings) blocks first at z=18.5 — a valid wall-block proof.
  await pose(12, 18.5, -Math.PI / 2);
  results.j1Wall = await J(`drive(24, 18.5, 40000)`, "j1-wall");
  check("J1 quay retaining wall blocks (no penetration)", !results.j1Wall.reached && results.j1Wall.end.x < 14.2 && results.j1Wall.end.x > 12.5, results.j1Wall.end);

  // ---------------------------------------------------------- J2 barrack A1
  await pose(124, -48, Math.PI / 2);
  results.j2In = await J(`drive(110, -48, 20000)`, "j2");
  check("J2 barrack A1 entered through east door", results.j2In.end.x < 115.5, results.j2In.end);
  results.j2Partition = await J(`drive(112, -38, 15000, ["KeyW"])`, "j2-partition");
  check("J2 barrack partition door traversed", results.j2Partition.end.z > -42, results.j2Partition.end);
  // Aim at the wall segment south of the door/window line (door centre
  // z=-48, windows at z=-52.5/-43.5): z=-50.7 is solid wall.
  await pose(112, -50.7, -Math.PI / 2);
  results.j2Wall = await J(`drive(124, -50.7, 30000, ["KeyW"])`, "j2-wall");
  check("J2 barrack east wall blocks from inside", !results.j2Wall.reached && results.j2Wall.end.x < 116.4 && results.j2Wall.end.x > 114, results.j2Wall.end);

  // ------------------------------------------------------------- J3 penal
  await pose(268, -47, 0);
  results.j3Penal = await J(`drive(268, -63, 20000, ["KeyW"])`, "j3");
  check("J3 north penal block entered via south door", results.j3Penal.end.z < -56.5, results.j3Penal.end);

  // ---------------------------------------------------------- J4 workshop
  // Approach: north of the workshops-yard wall (z=47, gate at x=248),
  // through the gate, then the workshop north door (244, 57).
  await pose(248, 40, Math.PI);
  results.j4Workshop = await J(`drive(244, 63, 30000, ["KeyW"])`, "j4");
  check("J4 workshop hall entered via north door", results.j4Workshop.end.z > 58.5, results.j4Workshop.end);

  // ------------------------------------------------------------- J5 admin
  await pose(250, 72, -Math.PI / 2);
  results.j5Admin = await J(`drive(266, 72, 20000, ["KeyW"])`, "j5");
  check("J5 administrative building entered via west door", results.j5Admin.end.x > 256.5, results.j5Admin.end);
  await pose(264, -50, Math.PI / 2);
  results.j5WestPenal = await J(`drive(250, -50, 20000, ["KeyW"])`, "j5w");
  check("J5 west penal block entered via east door", results.j5WestPenal.end.x < 258, results.j5WestPenal.end);

  // -------------------------------------------------------------- J6 roads
  const roadDry = (r) => {
    const dry = r.samples.filter((s) => s.water === "dry");
    if (!dry.length) return { maxErr: 99, groundedRatio: 0 };
    return {
      maxErr: Math.max(...dry.map((s) => Math.abs(s.groundErr))),
      groundedRatio: dry.filter((s) => s.grounded).length / dry.length,
    };
  };
  await pose(28, -4, 0);
  results.j6a = await J(`drive(115, -20, 160000)`, "j6a");
  const r6a = roadDry(results.j6a);
  check("J6 road harbour->old-wire junction (grounded on grade)", results.j6a.reached && r6a.maxErr < 0.35, { ...r6a, end: results.j6a.end });
  results.j6b = await J(`drive(125, -55, 70000)`, "j6-spur");
  check("J6 old-wire spur to camp gate", results.j6b.reached, results.j6b.end);
  await pose(195, 22, 0);
  results.j6c = await J(`drive(235, 6, 70000)`, "j6c");
  check("J6 road through compound gate area", results.j6c.reached, results.j6c.end);
  // Split into two drives: each evaluate must stay under the CDP
  // protocol timeout (~180 s) at headless frame rates.
  results.j6d1 = await J(`drive(270, -18, 150000)`, "j6d1");
  check("J6 road compound->prison approach", results.j6d1.reached, results.j6d1.end);
  results.j6d = await J(`drive(345, -45, 150000)`, "j6d");
  check("J6 road compound->quarry approach", results.j6d.reached, results.j6d.end);
  results.j6e = await J(`drive(415, -60, 90000, ["KeyW"])`, "j6e");
  const r6e = roadDry(results.j6e);
  check("J6 road arrives lower quarry bench", results.j6e.reached && r6e.maxErr < 0.35, { ...r6e, end: results.j6e.end });

  // --------------------------------------------------------------- J7 water
  // Walk north off the quay deck: wading on the underwater slope, then
  // surface swim once depth exceeds the wading limit. Drive-to-target
  // keeps the end pose in open water (bed ~3 m below the surface).
  await pose(0, -9, 0);
  results.j7Out = await J(`drive(0, -24, 40000, ["KeyW"])`, "j7-out");
  const modesOut = [...new Set(results.j7Out.samples.map((s) => s.water))];
  check("J7 quay: wading then surface swim", (modesOut.includes("wading-shallow") || modesOut.includes("wading-deep")) && (modesOut.includes("surface-swim") || modesOut.includes("underwater")), { modes: modesOut, end: results.j7Out.end, minFeetY: Math.min(...results.j7Out.samples.map((s) => s.feetY)) });
  await shot("02-quay-swim-surface");
  results.j7Dive = await J(`hold(9000, ["ControlLeft"], 400)`, "j7-dive");
  const diveModes = results.j7Dive.samples.map((s) => s.water);
  check("J7 dive: underwater mode reached, feetY drops", diveModes.includes("underwater") && Math.min(...results.j7Dive.samples.map((s) => s.feetY)) <= -1.6, { end: results.j7Dive.end, minFeetY: Math.min(...results.j7Dive.samples.map((s) => s.feetY)) });
  await shot("03-underwater-dive");
  results.j7Ascend = await J(`hold(12000, ["Space"], 400)`, "j7-ascend");
  check("J7 ascend: back to surface swim", results.j7Ascend.samples.some((s) => s.water === "surface-swim"), results.j7Ascend.end);
  // Return south onto the quay deck.
  results.j7Return = await J(`drive(0, -8, 50000, ["KeyW"])`, "j7-return");
  const retModes = [...new Set(results.j7Return.samples.map((s) => s.water))];
  check("J7 return: ashore dry on quay deck", results.j7Return.end.water === "dry" && Math.abs(results.j7Return.end.feetY - 0.85) < 0.25 && results.j7Return.end.z > -13, { modes: retModes, end: results.j7Return.end });

  // ------------------------------------------------- J8 south-coast swim
  await pose(-92, -150, -Math.PI / 2);
  await sleep(600);
  const j8Start = await J("snap()", "j8-start");
  results.j8 = await J(`drive(-55, -150, 45000, ["KeyW"])`, "j8-swim");
  const modes8 = [...new Set(results.j8.samples.map((s) => s.water))];
  check("J8 south coast: swim ashore to dry land", results.j8.end.water === "dry" && results.j8.end.feetY > 0.5, { modes: modes8, start: j8Start, end: results.j8.end });
  await shot("14-south-coast-swim-ashore");

  // ---------------------------------------------------------- screenshots
  const staticShots = [
    ["01-quay-underwater-face", -6, -22, Math.PI, 0.05],
    ["04-harbour-shed-interior", 21, 22, -Math.PI / 2, -0.08],
    ["05-barrack-a1-interior", 114, -50, Math.PI / 2, -0.08],
    ["06-penal-corridor", 268, -59, 0, -0.06],
    ["07-workshop-interior", 244, 58, Math.PI, -0.06],
    ["08-admin-interior", 261, 72, -Math.PI / 2, -0.06],
    ["09-lower-quarry-bench", 406, -50, -0.25, 0.04],
    ["10-compound-yard", 246, 28, 0, 0.0],
    ["11-road-spine", 158, 4, -2.0, 0.0],
    ["12-sveti-grgur-from-mole", -34, 16, 1.35, 0.02],
    ["13-quay-wall-underwater", -20, -18, 2.45, 0.1],
  ];
  for (const [name, x, z, yaw, pitch] of staticShots) {
    await pose(x, z, yaw, pitch);
    await sleep(1400);
    await shot(name);
  }

  const stats = await evaluate(`(() => window.__goliOtok.stats())()`, "stats");
  console.log("STATS", JSON.stringify(stats));
  results.stats = stats;

  const logs = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  const logText = payloadText(logs);
  check("no console errors during journeys", !/\[error\]/.test(logText), logText.slice(0, 300));
} catch (err) {
  failures++;
  console.error("ERROR", err?.message ?? err);
} finally {
  writeFileSync(resolve(OUT_DIR, "journey-results.json"), JSON.stringify(results, null, 2));
  console.log(`\n${passes} passed, ${failures} failed`);
  client.close();
  process.exit(failures ? 1 : 0);
}
