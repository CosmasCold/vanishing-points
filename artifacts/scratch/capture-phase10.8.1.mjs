// Phase 10.8 evidence captures for case-04 (Ani). Writes PNGs to
// artifacts/captures/phase10.8/. Frames are read from the WebGL canvas at a
// fixed pose, so each image is the exact player view at that position.
import { writeFileSync, mkdirSync } from "node:fs";
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3000";
const OUT = "artifacts/captures/phase10.8.1";
const client = new ChromeMcpClient([
  "--isolated",
  "--headless",
  "--viewport=1280x720",
  "--no-usage-statistics",
  "--no-performance-crux",
]);

const text = (r) => (r.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function parse(r) {
  const t = text(r);
  if (r.isError) throw new Error(t.slice(0, 400));
  const f = t.match(/```json\s*([\s\S]*?)\s*```/);
  const body = (f ? f[1] : t).trim();
  try {
    return JSON.parse(body);
  } catch {
    const s = body.indexOf("{");
    return s === -1 ? body : JSON.parse(body.slice(s));
  }
}

let pageId = 1;
async function ev(fn) {
  return parse(await client.callTool("evaluate_script", {
    function: String(fn).trim().replace(/\)\s*\(\)$/, ")"),
    pageId,
    waitForStableDom: false,
  }));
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
// pose(x, z, yaw); forward = (-sin yaw, -cos yaw): yaw PI looks +Z, -PI/2 +X.
async function shot(name, x, z, yaw, pitch = 0) {
  await ev(`(() => { window.__wittenoom.pose(${x}, ${z}, ${yaw}, ${pitch}); return { ok: true }; })()`);
  await sleep(2600);
  const res = await ev(`async () => {
    const canvas = document.querySelector("canvas");
    const ctx = canvas?.getContext("webgl2") || canvas?.getContext("webgl");
    if (!canvas || !ctx) return { error: "no canvas" };
    return await new Promise((resolve) => {
      setTimeout(() => resolve({ error: "frame timeout" }), 15000);
      requestAnimationFrame(() => {
        try {
          const w = canvas.width, h = canvas.height;
          const buf = new Uint8Array(w * h * 4);
          ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
          const out = document.createElement("canvas");
          out.width = w; out.height = h;
          const octx = out.getContext("2d");
          const img = octx.createImageData(w, h);
          for (let y = 0; y < h; y++)
            img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
          octx.putImageData(img, 0, 0);
          let luma = 0, nonBlack = 0;
          for (let i = 0; i < buf.length; i += 4) {
            const l = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
            luma += l;
            if (l > 4) nonBlack++;
          }
          resolve({
            png: out.toDataURL("image/png").split(",")[1],
            w, h,
            meanLuma: +(luma / (w * h)).toFixed(2),
            nonBlack: +(nonBlack / (w * h)).toFixed(3),
            floor: +window.__wittenoom.ground(${x}, ${z}).toFixed(2),
            stats: window.__wittenoom.stats?.() ?? null,
          });
        } catch (e) {
          resolve({ error: String(e).slice(0, 200) });
        }
      });
    });
  }`);
  if (res.png) writeFileSync(`${OUT}/${name}.png`, Buffer.from(res.png, "base64"));
  delete res.png;
  console.log(name, JSON.stringify(res).slice(0, 360));
}

try {
  mkdirSync(OUT, { recursive: true });
  await client.init();
  const page = await client.newPage(`${BASE}/?fieldDiagnostics=1`);
  const ids = [...text(page).matchAll(/(\d+):/g)].map((m) => Number(m[1]));
  pageId = ids.length ? Math.max(...ids) : 1;

  await waitFor("(() => ({ ok: !!(window.__gameStore && window.__vpInputManager) }))()");
  await ev(`(() => { window.__gameStore.getState().initiateTravel("case-04", "wittenoom"); return { ok: true }; })()`);
  await waitFor("(() => ({ ok: !!window.__wittenoom && window.__vpRendering.caseId === 'case-04' }))()");
  await ev(`(() => { window.__vpInputManager.setContext("EXPLORATION"); return { ok: true }; })()`);
  await sleep(9000);

  await shot("01-cathedral-exterior-transition", 14, 300, -0.91, 0.0);
  await shot("02-cathedral-west-portal", 21.6, 280, -1.571, 0.02);
  await shot("03-cathedral-nave-east", 27.5, 280, -1.571, 0.03);
  await shot("04-cathedral-nave-west", 46.5, 280, 1.571, 0.03);
  await shot("05-cathedral-apse", 46, 280, -1.571, 0.05);
  await shot("06-cathedral-north-aisle", 33, 271.9, -1.571, 0.02);
  await shot("07-citadel-gate", 30, 396, Math.PI, 0.02);
  await shot("08-citadel-palace-porch", 2, 470, 0, 0.02);
  await shot("09-secret-gate-gallery", -438, 257, -1.571, 0.0);
  // Phase 10.8.1 floor evidence: paving courses, apse fan, portal threshold.
  await shot("10-cathedral-floor-paving", 34, 284, -1.571, -0.55);
  await shot("11-cathedral-apse-floor", 50, 280, -1.571, -0.5);
  await shot("12-cathedral-west-threshold", 24.4, 280, 1.571, -0.25);
  console.log("wrote", OUT);
} finally {
  client.close();
}
