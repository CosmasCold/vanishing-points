// Quick St Kilda haze/contrast probe: street pose + tablet raised.
// Usage: node scripts/verification/st-kilda-haze-probe.mjs
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../artifacts/captures/verification/case15-p2_2b");
mkdirSync(OUT_DIR, { recursive: true });
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720", "--no-usage-statistics", "--no-performance-crux"]);
const payloadText = (res) => (res?.content ?? []).map((c) => c.text ?? "").join("\n") || JSON.stringify(res ?? {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pageId = null;
async function evaluate(fn, label = "eval") {
  const source = String(fn).trim().replace(/\)\s*\(\)$/, ")");
  const res = await client.callTool("evaluate_script", { function: source, pageId, waitForStableDom: false });
  const raw = payloadText(res);
  if (res.isError) throw new Error(`${label}: ${raw.slice(0, 800)}`);
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  try { return JSON.parse(body); } catch { return body.trim(); }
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
  console.log(`SHOT ${name}`);
}
try {
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const ids = [...payloadText(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;
  await waitFor("!!window.__vpInputManager && !!window.__gameStore", 40000);
  await evaluate(`(async () => {
    window.__vpAdapterScene = null;
    window.addEventListener("vp:scene-ready", (e) => { if (e.detail?.sceneKey) window.__vpAdapterScene = e.detail.sceneKey; });
    window.__gameStore.getState().setCase("case-15", "case-15-arrival");
    for (let i = 0; i < 300; i++) {
      if (window.__stKilda?.getPose && window.__vpAdapterScene === "case-15-arrival") return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  })()`, "load");
  await sleep(2500);
  await evaluate(`(() => { window.__vpInputManager?.setContext("EXPLORATION"); window.__stKilda.pose(-20, 0, -Math.PI/2, -0.3); return true; })()`, "pose");
  await sleep(7000);
  await shot("probe-haze-street");
  // Raise tablet (same dispatch as deck shot 11b) for scene-vs-tablet contrast.
  await evaluate(`(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyM", key: "m", bubbles: true }));
    return true;
  })()`, "tablet");
  await sleep(2500);
  await shot("probe-haze-tablet");
  const d = await evaluate(`(() => window.__cameraRainDroplets ? { exposure: +window.__cameraRainDroplets.exposure.toFixed(3) } : null)()`, "droplets");
  console.log("droplets", JSON.stringify(d));
} finally {
  try { await client.close(); } catch {}
}
