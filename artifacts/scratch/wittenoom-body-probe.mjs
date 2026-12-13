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

const probe = `async () => {
  const g = window.__vpPlayerBody?.rig;
  if (!g) return { error: "no rig" };
  const cam = g.parent;
  const meshes = [];
  g.traverse((o) => {
    if (o.isMesh) {
      const m = o.matrixWorld.elements;
      meshes.push({
        name: o.name, type: o.type, visible: o.visible, culled: o.frustumCulled,
        mat: o.material?.type, color: o.material?.color?.getHexString?.(),
        skin: Boolean(o.isSkinnedMesh),
        worldPos: [m[12], m[13], m[14]].map((v) => +v.toFixed(3)),
        geoBounds: o.geometry?.boundingSphere ? [o.geometry.boundingSphere.radius.toFixed(3)] : null,
      });
    }
  });
  const camProbe = cam ? {
    type: cam.type, near: cam.near, far: cam.far, fov: cam.fov,
    parent: cam.parent?.type, pos: cam.matrixWorld.elements.slice(12, 15).map(v => +v.toFixed(2)),
    layers: cam.layers.mask,
  } : null;
  return { rigChildren: g.children.map(c => c.name), meshes, cam: camProbe, rigScale: g.scale.x, rigPos: g.position.toArray(), rigRot: g.rotation.y };
}`;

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
    const s = parse(await client.evaluateScript(`async () => Boolean(window.__vpPlayerBody)`, 2));
    if (s) break;
  }
  await new Promise((r) => setTimeout(r, 5000));
  console.log("probe", JSON.stringify(parse(await client.evaluateScript(probe, 2))));

  // Force the rig to an obvious unlit magenta to separate "not drawn" from "drawn but dark".
  parse(await client.evaluateScript(`async () => {
    const g = window.__vpPlayerBody.rig;
    g.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color?.setHex?.(0x00ff00); o.material.emissive?.setHex?.(0x00ff00); o.material.emissiveIntensity = 4; o.material.needsUpdate = true; } });
    return true;
  }`, 2));
  const shot = parse(await client.evaluateScript(shotFn, 2));
  if (shot.png) { writeFileSync(`${outDir}/debug-green.png`, Buffer.from(shot.png, "base64")); delete shot.png; }
  console.log("shot", JSON.stringify(shot));
} finally {
  client.close();
}
