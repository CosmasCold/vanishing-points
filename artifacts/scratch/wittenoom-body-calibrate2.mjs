import { mkdirSync, writeFileSync } from "node:fs";
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = process.env.CASE_URL || "http://127.0.0.1:3200/?fieldDiagnostics";
const outDir = "artifacts/captures/phase7.11.1";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const shotFn = `async () => {
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("webgl2") || canvas.getContext("webgl");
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
        let luma = 0;
        for (let i = 0; i < buf.length; i += 4) luma += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
        resolve({ png: out.toDataURL("image/png").split(",")[1], w, h, meanLuma: +(luma / (w * h)).toFixed(2) });
      } catch (e) { resolve({ error: String(e).slice(0, 200) }); }
    });
  });
}`;

const candidates = [
  { s: 0.4, y: 0.03, z: -0.35, rx: 0 },
  { s: 0.35, y: 0.02, z: -0.3, rx: 0 },
  { s: 0.45, y: 0.04, z: -0.42, rx: 0 },
  { s: 0.4, y: 0.03, z: -0.35, rx: -0.2 },
];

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
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const ok = parse(await client.evaluateScript(`async () => Boolean(window.__vpPlayerBody)`, 2));
    if (ok) break;
  }
  await new Promise((r) => setTimeout(r, 6000));

  // Wait for the first real Wittenoom frame before measuring placement.
  for (let i = 0; i < 150; i++) {
    const info = parse(await client.evaluateScript(`async () => {
      let stats = null;
      try { stats = window.__wittenoom?.stats?.() ?? null; } catch (e) { stats = String(e).slice(0, 80); }
      return { stats, text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 90), body: Boolean(window.__vpPlayerBody) };
    }`, 2));
    if (i % 5 === 0) console.log("tick", i, JSON.stringify(info));
    if (info.stats && info.stats.calls > 0) { console.log("stats", JSON.stringify(info.stats)); break; }
    await new Promise((r) => setTimeout(r, 2000));
  }
  await new Promise((r) => setTimeout(r, 4000));

  for (const [i, c] of candidates.entries()) {
    parse(await client.evaluateScript(`async () => {
      const g = window.__vpPlayerBody.rig;
      g.scale.setScalar(${c.s});
      g.position.set(0, ${c.y}, ${c.z});
      g.rotation.set(${c.rx}, Math.PI, 0);
      await new Promise(r => setTimeout(r, 400));
      return true;
    }`, 2));
    const shot = parse(await client.evaluateScript(shotFn, 2));
    if (shot.png) {
      writeFileSync(`${outDir}/cal2-${i}.png`, Buffer.from(shot.png, "base64"));
      delete shot.png;
    }
    console.log("cand", i, JSON.stringify(c), JSON.stringify(shot));
  }
} finally {
  client.close();
}
