import { writeFileSync, mkdirSync } from "node:fs";
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const suffix = process.argv[2] ?? "?fieldDiagnostics&noStream";
const label = process.argv[3] ?? "shot";
const waitMs = Number(process.argv[4] ?? 25000);
const base = `http://127.0.0.1:3200/${suffix}`;
const outDir = "artifacts/captures/phase7.11.1";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  mkdirSync(outDir, { recursive: true });
  await client.init();
  parse(await client.newPage(base));
  await new Promise((r) => setTimeout(r, 4000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState?.().setCase?.("case-04", "case-04-arrival");
    return true;
  }`, 2));
  await new Promise((r) => setTimeout(r, waitMs));
  const res = parse(await client.evaluateScript(`async () => {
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
          const out = document.createElement("canvas"); out.width = w; out.height = h;
          const octx = out.getContext("2d");
          const img = octx.createImageData(w, h);
          for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
          octx.putImageData(img, 0, 0);
          let luma = 0, nonBlack = 0;
          for (let i = 0; i < buf.length; i += 4) {
            const l = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
            luma += l; if (l > 4) nonBlack++;
          }
          resolve({ png: out.toDataURL("image/png").split(",")[1], w, h, meanLuma: +(luma / (w * h)).toFixed(2), nonBlack: +(nonBlack / (w * h)).toFixed(3), stats: window.__wittenoom?.stats?.() ?? null, body: Boolean(window.__vpPlayerBody) });
        } catch (e) { resolve({ error: String(e).slice(0, 200) }); }
      });
    });
  }`, 2));
  if (res.png) { writeFileSync(`${outDir}/${label}.png`, Buffer.from(res.png, "base64")); delete res.png; }
  console.log(label, JSON.stringify(res));
  try { parse(await client.takeScreenshot(`${outDir}/${label}-dom.png`, 2)); } catch (e) { console.log("dom screenshot failed", String(e).slice(0, 200)); }
} finally {
  client.close();
}
