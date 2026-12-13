import { ChromeMcpClient } from "../../scripts/performance/chrome-mcp.mjs";

const base = process.env.CASE_URL || "http://127.0.0.1:3200/?fieldDiagnostics";
const client = new ChromeMcpClient(["--viewport=1280x720", "--no-usage-statistics"]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const measure = `async () => {
  const g = window.__vpPlayerBody?.rig;
  if (!g) return { error: "no rig" };
  const cam = g.parent;
  const out = {};
  const v = { x: 0, y: 0, z: 0 };
  const tmp = new (cam.position.constructor)();
  g.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const pos = o.geometry.attributes.position;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const step = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += step) {
      tmp.fromBufferAttribute(pos, i);
      o.applyBoneTransform(i, tmp);
      o.localToWorld(tmp);
      cam.worldToLocal(tmp);
      minX = Math.min(minX, tmp.x); maxX = Math.max(maxX, tmp.x);
      minY = Math.min(minY, tmp.y); maxY = Math.max(maxY, tmp.y);
      minZ = Math.min(minZ, tmp.z); maxZ = Math.max(maxZ, tmp.z);
    }
    out[o.name] = {
      min: [minX, minY, minZ].map(n => +n.toFixed(3)),
      max: [maxX, maxY, maxZ].map(n => +n.toFixed(3)),
    };
  });
  return { camSpace: out, scale: g.scale.x, pos: g.position.toArray(), rotY: g.rotation.y };
}`;

try {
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
  await new Promise((r) => setTimeout(r, 5000));
  // Reset to identity calibration so the measurement is the raw rig, in camera space.
  parse(await client.evaluateScript(`async () => {
    const g = window.__vpPlayerBody.rig;
    g.scale.setScalar(1); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    await new Promise(r => setTimeout(r, 300));
    return true;
  }`, 2));
  console.log("raw", JSON.stringify(parse(await client.evaluateScript(measure, 2))));
  parse(await client.evaluateScript(`async () => {
    const g = window.__vpPlayerBody.rig;
    g.rotation.set(0, Math.PI, 0);
    await new Promise(r => setTimeout(r, 300));
    return true;
  }`, 2));
  console.log("yaw180", JSON.stringify(parse(await client.evaluateScript(measure, 2))));
} finally {
  client.close();
}
