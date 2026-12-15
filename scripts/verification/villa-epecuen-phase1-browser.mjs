// Villa Epecuén (case-11) Phase 1 browser verification: registration, spawn,
// terrain and collision, street traversal, shell entry, lake margin and
// return to the Archive. Driven through the __villaEpecuen diagnostics
// bridge and the shared __vpInputManager, like the case-10 Phase 5 script.
//
// Usage: start `npm run dev` first, then
//   node scripts/verification/villa-epecuen-phase1-browser.mjs
// Screenshots + results land in
// artifacts/captures/verification/case11-phase1/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../artifacts/captures/verification/case11-phase1",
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
      window.__gameStore.getState().setCase("case-11", "case-11-arrival");
      for (let i = 0; i < 200; i++) {
        if (window.__villaEpecuen?.getPose && window.__vpAdapterScene === "case-11-arrival") return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    })()`,
    "load case-11",
  );
  await sleep(2000);

  check(
    "case-11 arrival scene mounted",
    (await evaluate(`(() => window.__vpAdapterScene)()`, "scene")) === "case-11-arrival",
  );

  await evaluate(
    `(() => {
      const g = window.__villaEpecuen;
      const im = window.__vpInputManager;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const kd = (c) => window.dispatchEvent(new KeyboardEvent("keydown", { code: c, key: c, bubbles: true }));
      const ku = (c) => window.dispatchEvent(new KeyboardEvent("keyup", { code: c, key: c, bubbles: true }));
      const snap = () => {
        const p = g.getPose();
        return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), feetY: +p.feetY.toFixed(2), water: p.water, depth: +p.depth.toFixed(2), grounded: p.grounded, state: p.state, speed: +p.speed.toFixed(2), yaw: +p.yaw.toFixed(2) };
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
            await wait(350);
            const p = g.getPose();
            const dist = Math.hypot(tx - p.x, tz - p.z);
            samples.push({ t: Date.now() - t0, ...snap(), groundErr: groundErr(), dist: +dist.toFixed(2) });
            if (dist < 2.2) { reached = true; break; }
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
  const pose = (x, z, yaw, pitch = 0) =>
    J(`pose(${x}, ${z}, ${yaw}, ${pitch})`, "pose").then(async () => {
      await sleep(600);
      return J("snap()", "snap");
    });

  // ------------------------------------------------------------- arrival
  const start = await J("snap()", "spawn");
  results.spawn = start;
  check("spawns on the station forecourt", Math.abs(start.x - 288) < 3 && Math.abs(start.z) < 3, start);
  check("feet on the ground at spawn", Math.abs((await J("groundErr()", "err"))) < 0.2, await J("groundErr()", "err"));
  check("spawns dry", start.water === "dry", start.water);
  await pose(283, 0, Math.PI / 2);
  await sleep(1600);
  await shot("01-arrival-station");

  // ---------------------------------------------------- street traversal
  results.avenue1 = await J("drive(200, 0, 45000)", "avenue1");
  check(
    "Avenida Principal is traversable west from the station",
    results.avenue1.end.x < 205,
    results.avenue1.end,
  );
  const dryErr = Math.max(
    ...results.avenue1.samples.filter((s) => s.water === "dry").map((s) => Math.abs(s.groundErr)),
  );
  check("walkable ground is continuous on the avenue", dryErr < 0.35, dryErr);

  results.avenue2 = await J("drive(20, 0, 60000)", "avenue2");
  check("Avenida Principal reaches the plaza", results.avenue2.end.x < 30, results.avenue2.end);
  await shot("02-town-core-plaza");

  // ---------------------------------------------------- hotel shell entry
  await pose(-58, -55, Math.PI / 2);
  results.radiumIn = await J("drive(-80, -55, 20000, [\"KeyW\"])", "radium-in");
  check(
    "Hotel Radium entered through its east door",
    results.radiumIn.end.x < -69 && Math.abs(results.radiumIn.end.z + 55) < 4,
    results.radiumIn.end,
  );
  await shot("03-hotel-radium-interior");

  // Wall block: inside the shell, drive north into the north wall line.
  await pose(-88, -55, Math.PI);
  results.radiumWall = await J("drive(-88, -100, 20000, [\"KeyW\"])", "radium-wall");
  check(
    "Radium shell walls block movement (no penetration)",
    !results.radiumWall.reached && results.radiumWall.end.z > -73.5,
    results.radiumWall.end,
  );

  // ---------------------------------------------------------- railway
  await pose(300, 0, Math.PI / 2);
  await shot("04-railway-station");
  results.platform = await J("drive(306, 0, 12000, [\"KeyW\"])", "platform");
  check("station platform is stepped onto", Math.abs(results.platform.end.feetY - 2.55) < 1.2, results.platform.end);

  // ------------------------------------------------------- salt margin
  await pose(-140, 40, Math.PI / 2);
  await shot("05-dyke-breach");
  results.salt = await J("drive(-200, 40, 45000)", "salt");
  check("crosses the dyke onto the exposed lakebed", results.salt.end.x < -195, results.salt.end);
  check("salt flat stays dry", results.salt.end.water === "dry", results.salt.end);
  await shot("06-salt-flat");

  // -------------------------------------------------------- lake margin
  await pose(-250, 20, Math.PI / 2);
  await shot("07-shoreline");
  results.lake = await J("drive(-310, 20, 40000, [\"KeyW\"])", "lake");
  const modes = [...new Set(results.lake.samples.map((s) => s.water))];
  check(
    "shoreline transitions from dry ground to wading",
    results.lake.samples.some((s) => s.water === "dry") && modes.some((m) => m && m.startsWith("wading")),
    { modes, end: results.lake.end },
  );
  check(
    "water bed matches the rendered lakebed (no floating ground)",
    results.lake.samples.every((s) => Math.abs(s.groundErr) < 0.4),
    Math.max(...results.lake.samples.map((s) => Math.abs(s.groundErr))),
  );
  await shot("08-shallow-water");

  // ------------------------------------------------- hotel district view
  await pose(-30, -40, Math.PI * 0.62, 0.02);
  await sleep(1200);
  await shot("09-hotel-district");
  await pose(30, 230, -0.6, 0.0);
  await sleep(1200);
  await shot("10-distant-composition");

  const stats = await evaluate(`(() => window.__villaEpecuen.stats())()`, "stats");
  results.stats = stats;
  const sceneStats = await evaluate(
    `(() => { let meshes = 0, instanced = 0; window.__villaEpecuen.scene.traverse((o) => { if (o.isInstancedMesh) instanced++; else if (o.isMesh) meshes++; }); return { meshes, instanced, children: window.__villaEpecuen.scene.children.length }; })()`,
    "scene-stats",
  );
  results.sceneStats = sceneStats;
  console.log("STATS", JSON.stringify(stats), JSON.stringify(sceneStats));
  check(
    "streamed terrain, structures and vegetation are resident",
    sceneStats.meshes > 10 && sceneStats.instanced > 0,
    sceneStats,
  );

  // --------------------------------------------------- return to Archive
  await evaluate(
    `(() => { const b = [...document.querySelectorAll("nav button")].find((n) => /Return to Archive/.test(n.textContent || "")); if (!b) return false; b.click(); return true; })()`,
    "return-click",
  );
  const back = await waitFor(`window.__gameStore.getState().session.phase === "archive"`, 25000);
  check("return to the Archive works", Boolean(back), await evaluate(`(() => window.__gameStore.getState().session.phase)()`, "phase"));

  const logs = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  const logText = payloadText(logs);
  results.console = logText.slice(0, 2000);
  check("no console errors during the run", !/\[error\]/.test(logText), logText.slice(0, 400));
} catch (err) {
  failures++;
  console.error("ERROR", err?.message ?? err);
} finally {
  writeFileSync(resolve(OUT_DIR, "journey-results.json"), JSON.stringify(results, null, 2));
  console.log(`\n${passes} passed, ${failures} failed`);
  client.close();
  process.exit(failures ? 1 : 0);
}
