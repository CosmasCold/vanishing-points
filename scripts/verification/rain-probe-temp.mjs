import { mkdirSync } from "node:fs";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT = "C:/Users/gfrei/AppData/Local/Temp/vp2-rain-probe";
mkdirSync(OUT, { recursive: true });
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720", "--no-usage-statistics", "--no-performance-crux"]);
const payloadText = (res) => (res?.content ?? []).map((c) => c.text ?? "").join("\n") || JSON.stringify(res ?? {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pageId = null;
async function evaluate(fn, label = "eval") {
  const source = String(fn).trim().replace(/\)\s*\(\s*\)$/, ")");
  const res = await client.callTool("evaluate_script", { function: source, pageId, waitForStableDom: false });
  const raw = payloadText(res);
  if (res.isError) throw new Error(`${label}: ${raw.slice(0, 1000)}`);
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  try { return JSON.parse(body); } catch { return body.trim(); }
}
async function waitFor(expr, timeoutMs = 90000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try { const v = await evaluate(`(() => (${expr}))()`, "waitFor"); if (v) return v; } catch {}
    await sleep(500);
  }
  return null;
}
async function shot(name) {
  const p = `${OUT}/${name}.png`;
  const res = await client.takeScreenshot(p, pageId);
  console.log("SHOT", name, res?.isError ? payloadText(res).slice(0, 300) : "ok");
}
try {
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const text = payloadText(page);
  const ids = [...text.matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;
  console.log("boot", Boolean(await waitFor("!!window.__vpInputManager && !!window.__gameStore", 40000)));
  await evaluate(`(async () => { window.__vpAdapterScene = null; window.addEventListener("vp:scene-ready", (e) => { if (e.detail?.sceneKey) window.__vpAdapterScene = e.detail.sceneKey; }); window.__gameStore.getState().setCase("case-15", "case-15-arrival"); for (let i=0;i<360;i++){ if (window.__stKilda?.getPose && window.__vpAdapterScene === "case-15-arrival") return true; await new Promise(r=>setTimeout(r,250)); } return false; })()`, "case15");
  await sleep(5000);
  console.log("rain", JSON.stringify(await evaluate(`(() => window.__cameraRainDroplets ?? null)()`, "rain")));
  console.log("errs1", (await client.callTool("list_console_messages", { pageId, types: ["error"] })).content?.map((c) => c.text).join("\n").slice(0, 1500));
  await evaluate(`(() => { window.__vpInputManager?.setContext("EXPLORATION"); window.__stKilda.pose(-20, 0, -Math.PI / 2, -0.1); return true; })()`, "pose");
  await sleep(3000);
  await shot("stkilda-rain");
  await evaluate(`(() => { window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyM", key: "m", bubbles: true })); return true; })()`, "tablet-open");
  await sleep(2500);
  const dbg = await evaluate(`(() => window.__tabletPresenter ? window.__tabletPresenter() : null)()`, "tablet-debug");
  console.log("tablet", JSON.stringify(dbg));
  await shot("stkilda-tablet");
  console.log("errs2", (await client.callTool("list_console_messages", { pageId, types: ["error"] })).content?.map((c) => c.text).join("\n").slice(0, 4000));
} catch (e) {
  console.error("ERR", e.message);
} finally {
  client.close();
  process.exit(0);
}
