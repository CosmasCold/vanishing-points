// St Kilda (case-15) Phase 1 browser journeys: Village Bay landing, the
// street, roofless house + church entry, cleit fields, Gleann Mor path,
// Conachair ascent, Village Bay swim/dive, Caolas an Duin swim to Dun,
// landmark panel, Archive return + re-entry. Driven on the shared
// TerrainLocomotion via the __stKilda diagnostics bridge + __vpInputManager
// (same pattern as goli-otok-phase5-browser.mjs), in a top-level headless
// Chrome where requestAnimationFrame is not throttled.
//
// Usage: start `npm run dev` first, then
//   node scripts/verification/st-kilda-phase1-browser.mjs
// Screenshots + journey-results.json land in
// artifacts/captures/verification/case15-p1/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../artifacts/captures/verification/case15-p1",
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
      window.__gameStore.getState().setCase("case-15", "case-15-arrival");
      for (let i = 0; i < 200; i++) {
        if (window.__stKilda?.getPose && window.__vpAdapterScene === "case-15-arrival") return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    })()`,
    "load case-15",
  );
  await sleep(2000);

  // In-page journey helpers (installed once).
  await evaluate(
    `(() => {
      const g = window.__stKilda;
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

  const roadDry = (r) => {
    const dry = r.samples.filter((s) => s.water === "dry");
    if (!dry.length) return { maxErr: 99, groundedRatio: 0 };
    return {
      maxErr: Math.max(...dry.map((s) => Math.abs(s.groundErr))),
      groundedRatio: dry.filter((s) => s.grounded).length / dry.length,
    };
  };

  // ------------------------------------------------------------ J1 spawn
  const spawnSnap = await J("snap()", "j1-spawn");
  check("J1 spawn on jetty deck, clear of bollards", Math.abs(spawnSnap.x - 16) < 6 && Math.abs(spawnSnap.z - 60) < 8 && spawnSnap.feetY > 0.4 && spawnSnap.feetY < 1.8, spawnSnap);
  // Movement sanity: walk forward 2 s — must actually translate.
  results.j1Move = await J(`hold(2000, ["KeyW"], 400)`, "j1-move");
  check("J1 spawn can move (walked off spawn)", Math.abs(results.j1Move.end.z - spawnSnap.z) > 1.2 || Math.abs(results.j1Move.end.x - spawnSnap.x) > 1.2, { from: spawnSnap, end: results.j1Move.end });
  await pose(16, 60, 0);
  await shot("01-jetty-spawn");

  // ------------------------------------------------- J2 landing -> street
  await pose(16, 52, 0);
  results.j2a = await J(`drive(10, 26, 90000)`, "j2a");
  const r2a = roadDry(results.j2a);
  check("J2 landing slope climbed to village shelf", results.j2a.reached && r2a.maxErr < 0.35, { ...r2a, end: results.j2a.end });
  results.j2b = await J(`drive(-4, 2, 60000)`, "j2b");
  check("J2 reaches village street", results.j2b.end.z > -3 && results.j2b.end.z < 5, results.j2b.end);
  await shot("02-landing-slope");

  // ------------------------------------------------------- J3 street walk
  await pose(0, 0, -Math.PI / 2);
  results.j3 = await J(`drive(140, 0, 150000)`, "j3");
  const r3 = roadDry(results.j3);
  check("J3 street walked east to church end", results.j3.reached && r3.maxErr < 0.35 && results.j3.end.feetY > 14, { ...r3, end: results.j3.end });
  await shot("03-street-east");

  // ------------------------------------------------- J4 house-10 entry/exit
  await pose(8.7, -1.2, 0);
  results.j4In = await J(`drive(8.7, -5.5, 60000, ["KeyW"])`, "j4-in");
  check("J4 house-10 entered through street door", results.j4In.end.z < -3.6 && Math.abs(results.j4In.end.x - 8.7) < 3, results.j4In.end);
  results.j4Wall = await J(`drive(30, -5.5, 40000, ["KeyW"])`, "j4-wall");
  check("J4 house east wall blocks (no penetration)", !results.j4Wall.reached && results.j4Wall.end.x < 13.3 && results.j4Wall.end.x > 10, results.j4Wall.end);
  await pose(8.7, -5.5, Math.PI, -0.05);
  await sleep(1200);
  await shot("04-house-roofless-interior");
  results.j4Out = await J(`drive(8.7, 1, 60000, ["KeyW"])`, "j4-out");
  check("J4 house-10 exited through door", results.j4Out.end.z > -2, results.j4Out.end);

  // ------------------------------------------------------- J5 church entry
  await pose(172, 3.5, 0);
  results.j5 = await J(`drive(172, -7, 60000, ["KeyW"])`, "j5");
  check("J5 church entered through south door", results.j5.end.z < -1 && Math.abs(results.j5.end.x - 172) < 3.5, results.j5.end);
  await pose(172, -3, Math.PI, -0.05);
  await sleep(1200);
  await shot("05-church-aisle");

  // -------------------------------------------------------- J6 cleit field
  await pose(-40, -30, Math.PI * 0.75);
  results.j6 = await J(`drive(-138, -68, 120000)`, "j6");
  const r6 = roadDry(results.j6);
  check("J6 cleit field reached on foot, grounded", results.j6.reached && r6.groundedRatio > 0.8, { ...r6, end: results.j6.end });
  await pose(-120, -55, -2.2, -0.03);
  await sleep(1400);
  await shot("06-cleit-field");

  // ------------------------------------------------------- J7 Gleann Mor
  await pose(150, 0, Math.PI);
  results.j7a = await J(`drive(190, -180, 150000)`, "j7a");
  check("J7 gleann path leg 1 (village to valley mouth)", results.j7a.reached, results.j7a.end);
  results.j7b = await J(`drive(198, -360, 150000)`, "j7b");
  check("J7 gleann path leg 2 (valley floor)", results.j7b.reached && results.j7b.end.feetY < 30, results.j7b.end);
  results.j7c = await J(`drive(200, -560, 150000)`, "j7c");
  check("J7 gleann path leg 3", results.j7c.reached, results.j7c.end);
  results.j7d = await J(`drive(192, -700, 120000)`, "j7d");
  check("J7 gleann path leg 4 (settlement approach)", results.j7d.reached, results.j7d.end);
  results.j7e = await J(`drive(186, -812, 90000, ["KeyW"])`, "j7e");
  check("J7 Gleann Mor settlement reached", results.j7e.reached && results.j7e.end.feetY < 16, results.j7e.end);
  await pose(178, -792, Math.PI + 0.5, -0.03);
  await sleep(1400);
  await shot("07-gleann-mor-settlement");

  // ------------------------------------------------------ J8 Conachair
  await pose(330, -718, -Math.PI / 2);
  results.j8a = await J(`drive(460, -720, 150000)`, "j8a");
  check("J8 conachair path leg 1 climbs shoulder", results.j8a.reached && results.j8a.end.feetY > 110, results.j8a.end);
  results.j8b = await J(`drive(560, -680, 120000)`, "j8b");
  check("J8 conachair path leg 2", results.j8b.reached && results.j8b.end.feetY > 170, results.j8b.end);
  results.j8c = await J(`drive(616, -643, 90000, ["KeyW"])`, "j8c");
  check("J8 conachair summit reached on path", results.j8c.reached && results.j8c.end.feetY > 220, results.j8c.end);
  await pose(620, -640, -1.0, 0.02);
  await sleep(1600);
  await shot("08-conachair-summit-boreray");

  // ------------------------------------------------- J9 Village Bay swim
  await pose(16, 84, 0);
  results.j9Out = await J(`drive(16, 140, 90000, ["KeyW"])`, "j9-out");
  const modes9 = [...new Set(results.j9Out.samples.map((s) => s.water))];
  check("J9 Village Bay: wading then surface swim", (modes9.includes("wading-shallow") || modes9.includes("wading-deep")) && modes9.includes("surface-swim"), { modes: modes9, end: results.j9Out.end });
  await shot("09-village-bay-swim");
  results.j9Dive = await J(`hold(9000, ["ControlLeft"], 400)`, "j9-dive");
  check("J9 dive: underwater mode reached, feetY drops", results.j9Dive.samples.some((s) => s.water === "underwater") && Math.min(...results.j9Dive.samples.map((s) => s.feetY)) <= -1.4, { end: results.j9Dive.end, minFeetY: Math.min(...results.j9Dive.samples.map((s) => s.feetY)) });
  await shot("10-underwater-dive");
  results.j9Ascend = await J(`hold(12000, ["Space"], 400)`, "j9-ascend");
  check("J9 ascend: back to surface swim", results.j9Ascend.samples.some((s) => s.water === "surface-swim"), results.j9Ascend.end);
  results.j9Return = await J(`drive(16, 92, 90000, ["KeyW"])`, "j9-return");
  check("J9 return: ashore dry at jetty", results.j9Return.end.water === "dry" && results.j9Return.end.feetY > 0.3, results.j9Return.end);

  // ------------------------------------------------------ J10 Dun swim
  await pose(226, 218, 0);
  results.j10 = await J(`drive(230, 274, 120000, ["KeyW"])`, "j10");
  const modes10 = [...new Set(results.j10.samples.map((s) => s.water))];
  check("J10 Caolas swim: Hirta shore to Dun", results.j10.end.water === "dry" && results.j10.end.z > 262 && results.j10.end.feetY > 1, { modes: modes10, end: results.j10.end });
  await pose(230, 268, Math.PI, 0.02);
  await sleep(1400);
  await shot("11-dun-from-caolas");
  results.j10in = await J(`drive(230, 330, 90000, ["KeyW"])`, "j10-in");
  check("J10 Dun climbed toward summit", results.j10in.reached && results.j10in.end.feetY > 26, results.j10in.end);
  await pose(232, 338, 2.6, 0.03);
  await sleep(1400);
  await shot("12-dun-summit-view");

  // ------------------------------------------------- J11 west cliff view
  await pose(-980, -320, Math.PI / 2, 0.02);
  await sleep(1800);
  const cliffSnap = await J("snap()", "j11-snap");
  check("J11 west cliff viewpoint high and dry", cliffSnap.feetY > 120 && cliffSnap.water === "dry", cliffSnap);
  await shot("13-west-cliff-soay");

  // ---------------------------------------------------- J12 landmark panel
  await pose(188, -820, 0);
  await sleep(1500);
  const panelInfo = await evaluate(
    `(() => {
      const btns = [...document.querySelectorAll("button")].map((b) => b.textContent.trim());
      const prompt = btns.find((t) => t.includes("E ·"));
      if (prompt) {
        const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === prompt);
        b?.click();
      }
      return { prompt: prompt || null, buttons: btns.slice(0, 12) };
    })()`,
    "j12-prompt",
  );
  await sleep(1500);
  const panelText = await evaluate(
    `(() => document.body.innerText.includes("Gleann Mor Settlement"))()`,
    "j12-panel",
  );
  check("J12 landmark interaction opens Gleann Mor panel", !!panelInfo?.prompt && panelText === true, { prompt: panelInfo?.prompt, panelText });
  if (panelText) {
    await shot("14-gleann-landmark-panel");
    await evaluate(
      `(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true })))()`,
      "j12-escape",
    );
    await sleep(800);
  }

  // --------------------------------------------- J13 archive return/re-entry
  const returned = await evaluate(
    `(() => {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Return to Archive"));
      if (b) { b.click(); return true; }
      return false;
    })()`,
    "j13-return-click",
  );
  const unmounted = returned ? await waitFor("!window.__stKilda", 60000) : null;
  check("J13 return to Archive unmounts St Kilda", Boolean(unmounted), { returned });
  if (unmounted) {
    await evaluate(
      `(async () => {
        window.__gameStore.getState().setCase("case-15", "case-15-arrival");
        for (let i = 0; i < 240; i++) {
          if (window.__stKilda?.getPose) return true;
          await new Promise((r) => setTimeout(r, 250));
        }
        return false;
      })()`,
      "j13-reenter",
    );
    await sleep(1500);
    const reentry = await evaluate(`(() => { const p = window.__stKilda?.getPose?.(); return p ? { x: +p.x.toFixed(1), z: +p.z.toFixed(1), feetY: +p.feetY.toFixed(2) } : null; })()`, "j13-snap");
    check("J13 archive re-entry restores St Kilda spawn", !!reentry && Math.abs(reentry.x - 16) < 8 && Math.abs(reentry.z - 60) < 10, reentry);
  }

  const stats = await evaluate(`(() => window.__stKilda?.stats?.() ?? null)()`, "stats");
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
