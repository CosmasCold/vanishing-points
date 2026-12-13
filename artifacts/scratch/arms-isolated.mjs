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
        let luma = 0, nonBlack = 0;
        for (let i = 0; i < buf.length; i += 4) { const l = (buf[i] + buf[i+1] + buf[i+2]) / 3; luma += l; if (l > 40) nonBlack++; }
        resolve({ png: out.toDataURL("image/png").split(",")[1], w, h, mean: +(luma / (w * h)).toFixed(2), bright: +(nonBlack / (w * h)).toFixed(3) });
      } catch (e) { resolve({ error: String(e).slice(0, 200) }); }
    });
  });
}`;

const candidates = [
  { s: 0.35, y: -0.10, z: -0.18, rx: 1.0, ry: 3.141592653589793 },
  { s: 0.35, y: -0.12, z: -0.15, rx: 1.1, ry: 3.141592653589793 },
  { s: 0.3, y: -0.08, z: -0.2, rx: 0.95, ry: 3.141592653589793 },
  { s: 0.4, y: -0.12, z: -0.18, rx: 1.05, ry: 3.141592653589793 },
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
  // Isolate: hide the world, light the arms, neutral background.
  const setup = parse(await client.evaluateScript(`async () => {
    const rig = window.__vpPlayerBody.rig;
    const camera = rig.parent;
    const scene = camera.parent;
    window.__iso = { hidden: [], background: scene.background, fog: scene.fog };
    scene.traverse((o) => {
      if (o === camera || o === scene) return;
      let p = o; let inCamera = false;
      while (p) { if (p === camera) { inCamera = true; break; } p = p.parent; }
      if (!inCamera && (o.isMesh || o.isPoints || o.isLine)) { if (o.visible) { o.visible = false; window.__iso.hidden.push(o); } }
      if (!inCamera && o.isLight && o.visible) { o.visible = false; window.__iso.hidden.push(o); }
    });
    return { hidden: window.__iso.hidden.length, sceneChildren: scene.children.length };
  }`, 2));
  console.log("setup", JSON.stringify(setup));
  parse(await client.evaluateScript(`async () => {
    const rig = window.__vpPlayerBody.rig;
    const camera = rig.parent;
    const scene = camera.parent;
    if (scene.background && scene.background.clone) scene.background = scene.background.clone().setHex(0x303030);
    const amb = scene.children.find(o => o.isAmbientLight || o.isHemisphereLight)?.clone();
    if (amb) { amb.intensity = 6; camera.add(amb); window.__iso.light = amb; }
    return { amb: Boolean(amb), bg: Boolean(scene.background) };
  }`, 2));
  for (const [i, c] of candidates.entries()) {
    parse(await client.evaluateScript(`async () => {
      const g = window.__vpPlayerBody.rig;
      g.scale.setScalar(${c.s});
      g.position.set(0, ${c.y}, ${c.z});
      g.rotation.set(${c.rx}, ${c.ry}, 0);
      await new Promise(r => setTimeout(r, 400));
      return true;
    }`, 2));
    const shot = parse(await client.evaluateScript(shotFn, 2));
    if (shot.png) { writeFileSync(`${outDir}/isos-${i}.png`, Buffer.from(shot.png, "base64")); delete shot.png; }
    console.log("iso", i, JSON.stringify(c), JSON.stringify(shot));
  }
} finally {
  client.close();
}
