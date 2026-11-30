import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=800x600", "--no-usage-statistics", "--no-performance-crux"]);

function parse(result) {
  const text = (result.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const probe = `async () => {
  const light = window.__investigatorFlashlight;
  const target = light?.target ?? null;
  if (!light || !target) return { error: "no flashlight" };
  const V = light.position.constructor;
  const a = new V(), b = new V(), d = new V();
  let camera = null;
  (window.__investigatorCamera ? null : null);
  for (let i = 0; i < 1; i++) {}
  const dirs = [];
  const start = performance.now();
  let camTurn = 0;
  let camera0 = null;
  for (let i = 0; i < 900; i++) {
    await new Promise(r => requestAnimationFrame(r));
    light.getWorldPosition(a);
    target.getWorldPosition(b);
    d.copy(b).sub(a).normalize();
    dirs.push([d.x, d.y, d.z]);
    if (!camera && light.parent) {
      let node = light.parent;
      while (node && !node.isPerspectiveCamera) node = node.parent;
      if (node) { camera = node; camera0 = node.quaternion.clone(); }
    }
    if (camera && camera0) camTurn = Math.max(camTurn, camera.quaternion.angleTo(camera0));
    if (performance.now() - start > 9000) break;
  }
  let mx = 0, my = 0, mz = 0;
  for (const v of dirs) { mx += v[0]; my += v[1]; mz += v[2]; }
  const len = Math.hypot(mx, my, mz) || 1; mx /= len; my /= len; mz /= len;
  let peak = 0, step = 0, prev = null;
  for (const v of dirs) {
    const dot = Math.max(-1, Math.min(1, v[0] * mx + v[1] * my + v[2] * mz));
    peak = Math.max(peak, Math.acos(dot));
    if (prev) step = Math.max(step, Math.acos(Math.max(-1, Math.min(1, v[0]*prev[0] + v[1]*prev[1] + v[2]*prev[2]))));
    prev = v;
  }
  return { name: light.name, intensity: +light.intensity.toFixed(1), camTurnDeg: +(camTurn*180/Math.PI).toFixed(2), peakDeg: +(peak * 180 / Math.PI).toFixed(3), maxStepDeg: +(step * 180 / Math.PI).toFixed(3) };
}`;

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/"));
  await new Promise(r => setTimeout(r, 3000));

  const cases = (process.argv[2] || "case-01,case-03,case-06,case-12,case-14").split(",");
  for (const id of cases) {
    const entered = parse(await client.evaluateScript(`async () => {
      for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
      if (!window.__gameStore) return { error: "no store" };
      const state = window.__gameStore.getState();
      state.setCase("${id}", "${id}-arrival");
      return true;
    }`, 2));
    if (entered.error) { console.log(id, JSON.stringify(entered)); continue; }
    await new Promise(r => setTimeout(r, 16000));
    parse(await client.evaluateScript(`async () => { window.__setFlashlightEnabled?.(true); return true; }`, 2));
    await new Promise(r => setTimeout(r, 1200));
    const out = parse(await client.evaluateScript(probe, 2));
    console.log(id, JSON.stringify(out));
  }
} finally {
  client.close();
}
