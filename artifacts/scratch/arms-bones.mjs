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

const variants = [
  { ua: 0.55, la: 0.28, uz: 0 },
  { ua: 0.55, la: 0.28, uz: 0.22 },
  { ua: 0.55, la: 0.28, uz: -0.22 },
  { ua: 0.75, la: 0.35, uz: -0.35 },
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
    scene.traverse((o) => {
      if (o === camera || o === scene) return;
      let p = o, inCamera = false;
      while (p) { if (p === camera) { inCamera = true; break; } p = p.parent; }
      if (!inCamera && (o.isMesh || o.isPoints || o.isLine || o.isLight) && o.visible) o.visible = false;
    });
    if (scene.background && scene.background.setHex) scene.background.setHex(0x303030);
    if (srcLight) { const l = srcLight.clone(); l.intensity = 3; l.position.set(0, 3, 2); camera.add(l); }
    const a = rig.getObjectByName("upperarm_l"), b = rig.getObjectByName("lowerarm_l");
    const names = ["upperarm_l", "lowerarm_l", "upperarm_r", "lowerarm_r"];
    window.__vpBones = names.map(n => rig.getObjectByName(n)).filter(Boolean);
    window.__vpBoneBase = window.__vpBones.map(b => b.rotation.clone());
    window.__vpMixer = window.__vpPlayerBody.mixer;
    rig.scale.setScalar(0.35);
    rig.position.set(0, -0.45, -0.25);
    rig.rotation.set(0, Math.PI, 0);
    return { found: window.__vpBones.map(b => b.name), ua: Boolean(a), la: Boolean(b) };
  }`, 2));
  console.log("setup", JSON.stringify(setup));

  for (const [i, v] of variants.entries()) {
    const info = parse(await client.evaluateScript(`async () => {
      const mixer = window.__vpMixer;
      mixer.stopAllAction();
      const bones = window.__vpBones, base = window.__vpBoneBase;
      bones.forEach((b, idx) => {
        b.rotation.copy(base[idx]);
        const isRight = b.name.endsWith("_r");
        const isUpper = b.name.startsWith("upperarm");
        b.rotation.x += isUpper ? ${v.ua} : ${v.la};
        if (isUpper) b.rotation.z += (isRight ? -1 : 1) * ${v.uz};
      });
      bones[0].updateMatrixWorld(true);
      await new Promise(r => setTimeout(r, 400));
      return { names: bones.map(b => b.name) };
    }`, 2));
    const shot = parse(await client.evaluateScript(shotFn, 2));
    if (shot.png) { writeFileSync(`${outDir}/bones-${i}.png`, Buffer.from(shot.png, "base64")); delete shot.png; }
    console.log("variant", i, JSON.stringify(v), JSON.stringify(info), JSON.stringify(shot));
  }
} finally {
  client.close();
}
