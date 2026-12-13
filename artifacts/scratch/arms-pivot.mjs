import { mkdirSync, writeFileSync } from "node:fs";
import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = process.env.CASE_URL || "http://127.0.0.1:3200/?fieldDiagnostics&noStream";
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
        resolve({ png: out.toDataURL("image/png").split(",")[1], w, h });
      } catch (e) { resolve({ error: String(e).slice(0, 200) }); }
    });
  });
}`;

const candidates = [
  { s: 0.3, pivotY: -0.02, pivotZ: -0.12, rx: 0.7 },
  { s: 0.3, pivotY: -0.05, pivotZ: -0.1, rx: 1.0 },
  { s: 0.35, pivotY: -0.05, pivotZ: -0.14, rx: 0.85 },
  { s: 0.25, pivotY: 0.0, pivotZ: -0.1, rx: 1.2 },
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
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const ok = parse(await client.evaluateScript(`async () => (window.__vpPlayerBody ? window.__wittenoom?.stats?.().triangles ?? 0 : 0)`, 2));
    if (ok > 5000) break;
  }
  const setup = parse(await client.evaluateScript(`async () => {
    const rig = window.__vpPlayerBody.rig;
    const camera = rig.parent;
    const scene = camera.parent;
    const srcLight = scene.children.find(o => o.isLight) ?? null;
    let light = null;
    scene.traverse((o) => {
      if (o === camera || o === scene) return;
      let p = o, inCamera = false;
      while (p) { if (p === camera) { inCamera = true; break; } p = p.parent; }
      if (!inCamera && (o.isMesh || o.isPoints || o.isLine || o.isLight) && o.visible) o.visible = false;
    });
    const Group = Object.getPrototypeOf(rig).constructor;
    const pivot = new Group();
    pivot.name = "rig-pivot";
    camera.add(pivot);
    pivot.add(rig);
    window.__vpPivot = pivot;
    if (scene.background && scene.background.setHex) scene.background.setHex(0x343434);
    if (srcLight) { light = srcLight.clone(); light.intensity = 3; light.position.set(0, 2, 1); camera.add(light); }
    return { ok: true, light: srcLight ? srcLight.type : null, bg: String(scene.background) };
  }`, 2));
  console.log("setup", JSON.stringify(setup));

  for (const [i, c] of candidates.entries()) {
    const applied = parse(await client.evaluateScript(`async () => {
      const rig = window.__vpPlayerBody.rig;
      const pivot = window.__vpPivot;
      const shoulder = 1.62 * ${c.s};
      rig.scale.setScalar(${c.s});
      rig.position.set(0, -shoulder, 0);
      rig.rotation.set(0, Math.PI, 0);
      pivot.position.set(0, ${c.pivotY}, ${c.pivotZ});
      pivot.rotation.set(${c.rx}, 0, 0);
      await new Promise(r => setTimeout(r, 500));
      return { pivotChildren: pivot.children.length, rigParent: rig.parent.name };
    }`, 2));
    const shot = parse(await client.evaluateScript(shotFn, 2));
    if (shot.png) { writeFileSync(`${outDir}/pivot-${i}.png`, Buffer.from(shot.png, "base64")); delete shot.png; }
    console.log("pivot", i, JSON.stringify(c), JSON.stringify(applied), JSON.stringify(shot));
  }
} finally {
  client.close();
}
