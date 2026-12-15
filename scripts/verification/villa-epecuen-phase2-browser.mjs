// Villa Epecuén (case-11) Phase 2 browser verification: architectural
// traversal of Hotel Radium, the resort frontage, the balneario, the civic
// centre, the railway and the residential streets, plus streaming and return
// to the Archive. Driven through the __villaEpecuen diagnostics bridge and the
// shared __vpInputManager.
//
// Usage: start `npm run dev` first, then
//   node scripts/verification/villa-epecuen-phase2-browser.mjs
// Screenshots + results land in
// artifacts/captures/verification/case11-phase2/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../artifacts/captures/verification/case11-phase2",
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
  await sleep(2500);

  check(
    "case-11 arrival scene mounted",
    (await evaluate(`(() => window.__vpAdapterScene)()`, "scene")) === "case-11-arrival",
  );

  const arch = await evaluate(`(() => window.__villaEpecuen.architecture)()`, "architecture");
  results.architecture = arch;
  console.log("ARCH", JSON.stringify(arch));
  check("architecture generated for every building", arch && arch.buildings >= 30, arch);
  check(
    "openings, roofs and lights present",
    arch && arch.boxes > 1500 && arch.roofs > 10 && arch.lights > 0,
    arch,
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
      const sections = () => {
        const names = [];
        g.scene.traverse((o) => { if (o.name && o.name.indexOf("villa-section-") === 0) names.push(o.name); });
        return names.sort();
      };
      const solids = () => {
        let meshes = 0, instanced = 0, tris = 0;
        g.scene.traverse((o) => {
          if (o.isInstancedMesh) instanced++;
          else if (o.isMesh) { meshes++; const p = o.geometry?.getAttribute("position"); if (p) tris += p.count / 3; }
        });
        return { meshes, instanced, tris: Math.round(tris) };
      };
      window.__j = {
        snap,
        groundErr,
        sections,
        solids,
        pose: (x, z, yaw, pitch) => { im.setContext("EXPLORATION"); g.pose(x, z, yaw, pitch || 0); },
        view: (px, pz, tx, tz, pitch) => {
          im.setContext("EXPLORATION");
          const yaw = Math.atan2(-(tx - px), -(tz - pz));
          g.pose(px, pz, yaw, pitch || 0);
        },
        yawTo: (tx, tz) => { const p = g.getPose(); return Math.atan2(-(tx - p.x), -(tz - p.z)); },
        async drive(tx, tz, maxMs, codes) {
          im.setContext("EXPLORATION");
          const use = codes || ["KeyW"];
          const samples = [];
          const t0 = Date.now();
          let reached = false;
          g.pose(g.getPose().x, g.getPose().z, this.yawTo(tx, tz), 0);
          await wait(300);
          use.forEach(kd);
          while (Date.now() - t0 < maxMs) {
            await wait(300);
            const p = g.getPose();
            const dist = Math.hypot(tx - p.x, tz - p.z);
            samples.push({ t: Date.now() - t0, ...snap(), groundErr: groundErr(), dist: +dist.toFixed(2) });
            if (dist < 1.6) { reached = true; break; }
            const yaw = this.yawTo(tx, tz);
            const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
            const toX = (tx - p.x) / Math.max(dist, 0.001), toZ = (tz - p.z) / Math.max(dist, 0.001);
            if (fx * toX + fz * toZ < 0.92) g.pose(p.x, p.z, yaw, 0);
          }
          use.forEach(ku);
          await wait(220);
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
      await sleep(700);
      return J("snap()", "snap");
    });
  const view = (px, pz, tx, tz, pitch = 0, settle = 1500) =>
    J(`view(${px}, ${pz}, ${tx}, ${tz}, ${pitch})`, "view").then(async () => {
      await sleep(settle);
      return J("snap()", "snap");
    });

  // --------------------------------------------------------- 1. arrival
  const start = await J("snap()", "spawn");
  results.spawn = start;
  check("spawns on the station forecourt", Math.abs(start.x - 288) < 3 && Math.abs(start.z) < 3, start);
  check("feet on the ground at spawn", Math.abs(await J("groundErr()", "err")) < 0.2);
  await view(283, 0, 120, 0, 0.02, 1800);
  await shot("01-arrival-station");

  // ------------------------------------------------- 2. Hotel Radium
  await view(-50, -44, -88, -55, 0.05, 2000);
  await shot("02-radium-exterior");

  await view(-61, -55, -69, -55, 0.02, 1400);
  await shot("03-radium-entrance-facade");

  results.radiumIn = await J("drive(-76, -55, 22000)", "radium-in");
  check(
    "Hotel Radium entered through its east door",
    results.radiumIn.end.x < -70 && Math.abs(results.radiumIn.end.z + 55) < 2.5,
    results.radiumIn.end,
  );
  await view(-70.5, -59.5, -80, -49.5, 0.0, 1500);
  await shot("04-radium-lobby");

  // Line up with the gallery opening before walking through the partition.
  await pose(-75, -52, Math.PI / 2);
  results.gallery = await J("drive(-92, -52, 45000)", "radium-gallery");
  check(
    "gallery reached through the lobby opening",
    results.gallery.end.x < -84,
    results.gallery.end,
  );
  await view(-92, -52, -106, -52, 0.02, 1500);
  await shot("05-radium-gallery");

  // A window bay beside the door must block: masonry only where the opening is.
  await pose(-60, -50, Math.PI / 2);
  results.windowBlock = await J("drive(-80, -50, 16000)", "window-block");
  check(
    "window bays block movement (no painted-on openings)",
    results.windowBlock.end.x > -70.5,
    results.windowBlock.end,
  );

  // North wall from inside the shell.
  await pose(-88, -58, Math.PI);
  results.wallBlock = await J("drive(-88, -80, 16000)", "wall-block");
  check(
    "Radium shell walls block movement",
    !results.wallBlock.reached && results.wallBlock.end.z > -64.6,
    results.wallBlock.end,
  );

  // ------------------------------------------------ 3. resort frontage
  await view(-58, 38, -86, 55, 0.06, 1800);
  await shot("06-plage-hotel-and-costanera");

  await view(-108, -142, -130, -174, 0.04, 1800);
  await shot("07-balneario-pool-complex");

  // Walk out onto the balneario terrace; the shells and the pool basin must
  // be present and the coping must block.
  await pose(-112, -150, Math.PI);
  results.balnearioWalk = await J("drive(-112, -180, 20000)", "balneario");
  check(
    "balneario terrace is walkable out to the pool",
    results.balnearioWalk.end.z < -156,
    results.balnearioWalk.end,
  );

  await view(-130, -14, -140, -26, 0.2, 1600);
  await shot("08-radium-fire-foundations");

  // ------------------------------------------------ 4. civic and church
  await view(32, 72, 60, 82, 0.06, 1800);
  await shot("09-church-and-plaza");

  await pose(44, 80, Math.PI * 0.5);
  results.churchIn = await J("drive(58, 80, 22000)", "church-in");
  check(
    "church nave entered through the west portal",
    results.churchIn.end.x > 53.5,
    results.churchIn.end,
  );
  await view(56, 80, 64, 72, 0.02, 1500);
  await shot("10-church-nave");

  await view(186, -214, 215, -240, 0.08, 1800);
  await shot("11-matadero");

  // ------------------------------------------------------- 5. railway
  await view(292, 0, 318, 0, 0.03, 1800);
  await shot("12-railway-station");

  results.platform = await J("drive(306, 0, 14000)", "platform");
  check(
    "station platform is stepped onto",
    Math.abs(results.platform.end.feetY - 2.55) < 1.3,
    results.platform.end,
  );

  await view(294, 58, 316, 78, 0.05, 1600);
  await shot("13-goods-shed");

  // ------------------------------------- 6. residential and commercial
  await view(132, -12, 172, 26, 0.05, 1800);
  await shot("14-avenida-commercial-street");

  await view(204, -80, 178, -56, 0.04, 1700);
  await shot("15-residential-street");

  // ------------------------------------------------- 7. ruined variants
  await view(206, 190, 180, 164, 0.05, 1700);
  await shot("16-collapsed-hospedaje");

  // --------------------------------------------- 8. material close range
  await view(-63.5, -59, -68, -54, 0.3, 1400);
  await shot("17-material-close-range");

  // ------------------------------------------------ 9. streaming check
  const near = await J("sections()", "sections-near");
  results.sectionsNear = near;
  check(
    "hotel section resident at the Radium",
    Array.isArray(near) && near.includes("villa-section-hotels"),
    near,
  );

  await view(-250, 210, -30, 120, 0.02, 3000);
  await shot("18-streaming-distance");

  // Beyond the section unload radius on the far side of the grid.
  await pose(455, -365, Math.PI / 2);
  await sleep(9000);
  const far = await J("sections()", "sections-far");
  results.sectionsFar = far;
  check(
    "hotel section unloads beyond the streaming radius",
    Array.isArray(far) && !far.includes("villa-section-hotels"),
    far,
  );

  await pose(-70, -55, Math.PI / 2);
  await sleep(7000);
  const back = await J("sections()", "sections-back");
  results.sectionsBack = back;
  check(
    "hotel section reloads without a gap on return",
    Array.isArray(back) && back.includes("villa-section-hotels"),
    back,
  );

  const solids = await J("solids()", "solids");
  results.solids = solids;
  console.log("SOLIDS", JSON.stringify(solids));
  check("streamed architecture is drawn", solids.meshes > 10 && solids.tris > 5000, solids);

  // --------------------------------------------- 10. town edge over water
  await view(-158, 40, -280, 40, 0.02, 1600);
  await shot("19-town-edge-from-dyke");

  const stats = await evaluate(`(() => window.__villaEpecuen.stats())()`, "stats");
  results.stats = stats;

  // ------------------------------------------------- 11. return to Archive
  await evaluate(
    `(() => { const b = [...document.querySelectorAll("nav button")].find((n) => /Return to Archive/.test(n.textContent || "")); if (!b) return false; b.click(); return true; })()`,
    "return-click",
  );
  const archived = await waitFor(
    `window.__gameStore.getState().session.phase === "archive"`,
    25000,
  );
  check("return to the Archive works", Boolean(archived));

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
