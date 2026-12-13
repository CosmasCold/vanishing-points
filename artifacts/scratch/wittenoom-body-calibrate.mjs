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

const encode = (obj) => JSON.stringify(obj);

const shotFn = `async () => {
  const gl = window.__archiveGl;
  const canvas = document.querySelector("canvas");
  if (!canvas) return { error: "no canvas" };
  const ctx = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!ctx) return { error: "no gl context" };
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

const rigInfo = `async () => {
  const body = window.__vpPlayerBody;
  const THREE = window.__wittenoomThree;
  const desc = window.__wittenoomDesc;
  if (!body) return { error: "no __vpPlayerBody" };
  const g = body.rig;
  const info = {
    scale: g.scale.x, pos: g.position.toArray(), rotY: g.rotation.y,
    parent: g.parent?.type, cameraParent: g.parent?.parent?.type ?? null,
    visible: g.visible,
  };
  if (desc?.THREE && desc?.camera) {
    const THREE = desc.THREE;
    const box = new THREE.Box3().setFromObject(g);
    const corners = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const v = new THREE.Vector3(x, y, z).project(desc.camera);
      corners.push([+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(3)]);
    }
    info.ndc = {
      minX: Math.min(...corners.map(c => c[0])), maxX: Math.max(...corners.map(c => c[0])),
      minY: Math.min(...corners.map(c => c[1])), maxY: Math.max(...corners.map(c => c[1])),
    };
  }
  return info;
}`;

try {
  mkdirSync(outDir, { recursive: true });
  await client.init();
  parse(await client.newPage(base));
  await new Promise((r) => setTimeout(r, 4000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState?.().setCase?.("case-04", "case-04-arrival");
    return { ok: Boolean(window.__gameStore) };
  }`, 2));

  let ready = null;
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    ready = parse(await client.evaluateScript(`async () => ({
      wittenoom: Boolean(window.__wittenoom),
      body: Boolean(window.__vpPlayerBody),
      loading: (document.body.innerText || "").includes("CATALOGUING") || (document.body.innerText || "").includes("Preparing"),
      text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 120),
    })`, 2));
    if (i % 5 === 0) console.log("wait", JSON.stringify(ready));
    if (ready.wittenoom && ready.body) break;
  }
  console.log("ready", JSON.stringify(ready));
  await new Promise((r) => setTimeout(r, 6000));

  // Expose THREE and the live camera for measurement without touching game code.
  parse(await client.evaluateScript(`async () => {
    const body = window.__vpPlayerBody;
    window.__wittenoomDesc = { camera: body?.rig?.parent ?? null };
    return true;
  }`, 2));

  const candidates = [
    { scale: 0.3, y: -0.36, z: -0.14 },
    { scale: 0.3, y: -0.45, z: -0.2 },
    { scale: 0.45, y: -0.6, z: -0.25 },
    { scale: 0.6, y: -0.85, z: -0.3 },
    { scale: 0.8, y: -1.1, z: -0.35 },
  ];
  for (const [i, c] of candidates.entries()) {
    parse(await client.evaluateScript(`async () => {
      const g = window.__vpPlayerBody.rig;
      g.scale.setScalar(${c.scale});
      g.position.set(0, ${c.y}, ${c.z});
      await new Promise(r => setTimeout(r, 500));
      return true;
    }`, 2));
    const shot = parse(await client.evaluateScript(shotFn, 2));
    const info = parse(await client.evaluateScript(rigInfo, 2));
    if (shot.png) {
      writeFileSync(`${outDir}/calibrate-${i}.png`, Buffer.from(shot.png, "base64"));
      delete shot.png;
    }
    console.log("cand", i, encode(c), JSON.stringify(shot), JSON.stringify(info));
  }
} finally {
  client.close();
}
