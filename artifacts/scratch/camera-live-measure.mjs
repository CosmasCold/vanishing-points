// Temporary Phase 10.8.2 live check: real camera vertical bob while walking
// and running in case-04. Reads window.__wittenoom.stats().position, which is
// the rendered camera position each frame.
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720", "--no-usage-statistics", "--no-performance-crux"]);
const text = (r) => (r.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function parse(r) {
  const t = text(r);
  if (r.isError) throw new Error(t.slice(0, 400));
  const f = t.match(/```json\s*([\s\S]*?)\s*```/);
  const body = (f ? f[1] : t).trim();
  try { return JSON.parse(body); } catch { const s = body.indexOf("{"); return s === -1 ? body : JSON.parse(body.slice(s)); }
}
let pageId = 1;
async function ev(fn) {
  return parse(await client.callTool("evaluate_script", { function: String(fn).trim().replace(/\)\s*\(\)$/, ")"), pageId, waitForStableDom: false }));
}
async function waitFor(expr, timeout = 180000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const v = await ev(`(() => (${expr}))()`);
    if (v?.ok) return v;
    await sleep(1000);
  }
  throw new Error(`timeout: ${expr}`);
}

try {
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const ids = [...text(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;
  await waitFor("(() => ({ ok: !!(window.__gameStore && window.__vpInputManager) }))()");
  await ev(`(() => { window.__gameStore.getState().initiateTravel("case-04", "wittenoom"); return { ok: true }; })()`);
  await waitFor("(() => ({ ok: !!window.__wittenoom && window.__vpRendering.caseId === 'case-04' }))()");
  await ev(`(() => { window.__vpInputManager.setContext("EXPLORATION"); return { ok: true }; })()`);
  await sleep(9000);

  // Flat cathedral floor, facing west along the nave (x decreasing).
  await ev(`(() => { window.__wittenoom.pose(44, 280, -1.571, 0); return { ok: true }; })()`);
  await sleep(2500);

  const sample = async (label, shift) => {
    const res = await ev(`async () => {
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
      key("keydown", "KeyW");
      ${shift ? 'key("keydown", "ShiftLeft");' : ""}
      const ys = [], xs = [];
      await new Promise((resolve) => {
        let n = 0;
        const tick = () => {
          const p = window.__wittenoom.stats().position;
          ys.push(p[1]); xs.push(p[0]);
          if (++n < 150) requestAnimationFrame(tick); else resolve();
        };
        requestAnimationFrame(tick);
      });
      key("keyup", "KeyW");
      ${shift ? 'key("keyup", "ShiftLeft");' : ""}
      const mid = ys.slice(30);
      const mean = mid.reduce((a, b) => a + b, 0) / mid.length;
      const dev = mid.map((v) => v - mean);
      return {
        frames: ys.length,
        travel: +(Math.max(...xs) - Math.min(...xs)).toFixed(2),
        bobP2P: +((Math.max(...dev) - Math.min(...dev)) * 1000).toFixed(1),
        meanEyeY: +mean.toFixed(3),
      };
    }`);
    console.log(label, JSON.stringify(res));
  };
  await sample("walk", false);
  await sleep(1500);
  await ev(`(() => { window.__wittenoom.pose(44, 280, -1.571, 0); return { ok: true }; })()`);
  await sleep(1500);
  await sample("run ", true);
  // Standing still afterwards: the view must be still.
  await sleep(1200);
  const still = await ev(`async () => {
    const ys = [];
    await new Promise((resolve) => {
      let n = 0;
      const tick = () => { ys.push(window.__wittenoom.stats().position[1]); if (++n < 120) requestAnimationFrame(tick); else resolve(); };
      requestAnimationFrame(tick);
    });
    return { bobP2P: +((Math.max(...ys) - Math.min(...ys)) * 1000).toFixed(1) };
  }`);
  console.log("stand", JSON.stringify(still));
} finally {
  client.close();
}
