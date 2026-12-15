// St Kilda (case-15) Phase 2.2 atmospheric-refinement browser captures:
// wet ground, heavy rain, camera droplets, dark sky, volumetric fog over
// land+sea, storm water, sea spray, sheltered suppression, St Elmo check.
// Usage: start `npm run dev` first, then
//   node scripts/verification/st-kilda-phase2-2-browser.mjs
// Screenshots + results land in artifacts/captures/verification/case15-p2_2b/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../artifacts/captures/verification/case15-p2_2b",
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
const results = { shots: {}, droplets: {}, memory: {} };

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

async function waitFor(expr, timeoutMs = 60000, interval = 400) {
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
  results.shots[name] = filePath;
  console.log(`SHOT  ${name}`);
}

async function mem(label) {
  const m = await evaluate(
    `(() => {
      const e = performance.memory ?? null;
      const s = window.__stKilda?.stats?.() ?? null;
      return {
        usedJSHeapMB: e ? +(e.usedJSHeapSize / 1048576).toFixed(1) : null,
        totalJSHeapMB: e ? +(e.totalJSHeapSize / 1048576).toFixed(1) : null,
        stats: s ? { calls: s.calls, triangles: s.triangles, geometries: s.geometries, textures: s.textures } : null,
      };
    })()`,
    `mem-${label}`,
  );
  results.memory[label] = m;
  console.log(`MEM ${label}`, JSON.stringify(m));
}

try {
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const pageText = payloadText(page);
  const ids = [...pageText.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;

  const booted = await waitFor("!!window.__vpInputManager && !!window.__gameStore", 40000);
  console.log("booted", Boolean(booted));
  await mem("boot");

  await evaluate(
    `(async () => {
      window.__vpAdapterScene = null;
      window.addEventListener("vp:scene-ready", (event) => {
        if (event.detail?.sceneKey) window.__vpAdapterScene = event.detail.sceneKey;
      });
      window.__gameStore.getState().setCase("case-15", "case-15-arrival");
      for (let i = 0; i < 300; i++) {
        if (window.__stKilda?.getPose && window.__cameraRainDroplets && window.__vpAdapterScene === "case-15-arrival") return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    })()`,
    "load case-15",
  );
  await sleep(2500);
  await mem("stkilda_first");

  const pose = async (x, z, yaw, pitch = 0) => {
    await evaluate(
      `(() => { window.__vpInputManager?.setContext("EXPLORATION"); window.__stKilda.pose(${x}, ${z}, ${yaw}, ${pitch}); return true; })()`,
      "pose",
    );
    await sleep(900);
  };
  const droplets = () =>
    evaluate(
      `(() => { const d = window.__cameraRainDroplets; return d ? { exposure: +d.exposure.toFixed(3), active: d.active ?? null } : null; })()`,
      "droplets",
    );

  // 1 Village overview (hillside west, looking east over the street).
  await pose(-95, -45, -Math.PI / 2 - 0.25, -0.04);
  await sleep(1500);
  await shot("01-village-overview");

  // 2 Wet village street, ground level.
  await pose(-20, 0, -Math.PI / 2, -0.18);
  await sleep(1500);
  await shot("02-village-street-wet");

  // 3 Flashlight illuminating rain + wet ground + fog scatter.
  // (The St Kilda rig starts with the torch on; F8 opens a DOM tuning panel,
  // so do not dispatch it in captures.)
  await evaluate(
    `(() => { const l = window.__investigatorFlashlight; if (l) { l.visible = true; } return !!l; })()`,
    "flashlight-on",
  );
  await pose(-20, 0, -Math.PI / 2 + 0.5, -0.35);
  await sleep(1800);
  await shot("03-flashlight-rain-wet");

  // 4-5 Camera droplets accumulate while exposed, then react to a turn.
  await sleep(9000);
  results.droplets.exposed = await droplets();
  console.log("DROPLETS exposed", JSON.stringify(results.droplets.exposed));
  await shot("04-camera-droplets");
  await pose(-20, 0, -Math.PI / 2 + 0.9, -0.25);
  await sleep(2500);
  results.droplets.afterTurn = await droplets();
  await shot("05-camera-droplets-turn");

  // 6 Close wet stone / puddles looking down at the street.
  await pose(2, 1, -Math.PI / 2, -0.62);
  await sleep(1200);
  await shot("06-wet-stone-puddles");

  // 7 Cleits + hillside in fog.
  await pose(-120, -55, -2.2, -0.03);
  await sleep(1800);
  await shot("07-cleits-hillside-fog");

  // 8 Village Bay shoreline: fog crossing the water, spray at breakers.
  await pose(16, 66, Math.PI, -0.08);
  await sleep(2000);
  await shot("08-shoreline-spray-fog");

  // 9 Offshore water disappearing into fog.
  await pose(16, 110, Math.PI, -0.04);
  await sleep(2000);
  await shot("09-offshore-fog-water");

  // 10 Elevated island view.
  await pose(-210, -130, -Math.PI / 2 - 0.35, 0.02);
  await sleep(1800);
  await shot("10-elevated-island");

  // 11 Sheltered: inside house-10 pad — droplets must clear.
  await pose(8.7, -5.2, Math.PI, -0.05);
  await sleep(1500);
  const shelteredEarly = await droplets();
  await sleep(5000);
  results.droplets.sheltered = await droplets();
  results.droplets.shelteredEarlyExposure = shelteredEarly?.exposure;
  console.log("DROPLETS sheltered", JSON.stringify(results.droplets.sheltered));
  await shot("11-sheltered-droplets-cleared");

  // 12 Panel suppression flag (shell sets it when a landmark panel opens).
  await evaluate(`(() => { window.__stkildaPanelOpen = true; return true; })()`, "panel-flag");
  await pose(-20, 0, -Math.PI / 2, -0.18);
  await sleep(4500);
  results.droplets.panelSuppressed = await droplets();
  console.log("DROPLETS panel", JSON.stringify(results.droplets.panelSuppressed));
  await evaluate(`(() => { window.__stkildaPanelOpen = false; return true; })()`, "panel-flag-off");
  await sleep(2500);

  // 12b Tablet raised (KeyM): droplets are a lens post pass, so they must
  // remain visible over the raised survey tablet.
  await pose(-20, 0, -Math.PI / 2, -0.1);
  await sleep(3500);
  results.droplets.beforeTablet = await droplets();
  await evaluate(
    `(() => { window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyM", key: "m", bubbles: true })); return true; })()`,
    "tablet-open",
  );
  await sleep(2200);
  await shot("11b-tablet-droplets");
  await evaluate(
    `(() => { window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyM", key: "m", bubbles: true })); return true; })()`,
    "tablet-close",
  );
  await sleep(1200);

  await mem("stkilda_after_journey");

  // 13 St Elmo regression comparison.
  await evaluate(
    `(async () => {
      window.__gameStore.getState().setCase("case-01", "case-01-arrival");
      for (let i = 0; i < 240; i++) {
        if (window.__vpAdapterScene === "case-01-arrival") return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    })()`,
    "load case-01",
  );
  await sleep(4000);
  const elmoDroplets = await evaluate(
    `(() => window.__cameraRainDroplets ? { exposure: window.__cameraRainDroplets.exposure } : null)()`,
    "elmo-droplets-absent",
  );
  results.droplets.stElmo = elmoDroplets;
  await shot("12-st-elmo-comparison");
  await mem("st_elmo");

  const logs = await client.callTool("list_console_messages", { pageId, types: ["error"] });
  const logText = payloadText(logs);
  results.consoleErrors = logText.slice(0, 2000);
  console.log("CONSOLE ERRORS:", logText.slice(0, 1200) || "(none)");
} catch (err) {
  results.error = err?.message ?? String(err);
  console.error("ERROR", results.error);
} finally {
  writeFileSync(resolve(OUT_DIR, "results.json"), JSON.stringify(results, null, 2));
  client.close();
  process.exit(results.error ? 1 : 0);
}
