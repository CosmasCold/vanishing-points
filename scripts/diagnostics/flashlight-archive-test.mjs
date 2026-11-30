import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=800x600", "--no-usage-statistics", "--no-performance-crux"]);

function parse(result) {
  const text = (result.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/"));
  await new Promise(r => setTimeout(r, 3000));

  const enter = parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__errors = [];
    const orig = console.error.bind(console);
    console.error = (...a) => { window.__errors.push(a.map(String).join(" ").slice(0, 200)); orig(...a); };
    window.__gameStore.getState().returnToArchive?.();
    for (let i = 0; i < 900; i++) { if (window.__archiveReady) break; await new Promise(r => setTimeout(r, 100)); }
    return { ready: Boolean(window.__archiveReady) };
  }`, 2));
  console.log("archive-enter", JSON.stringify(enter));
  await new Promise(r => setTimeout(r, 4000));

  const out = parse(await client.evaluateScript(`async () => {
    const light = window.__archiveFlashlight;
    if (!light) return { error: "no pocket flashlight" };
    window.dispatchEvent(new CustomEvent("archive:toggle-flashlight", { detail: { on: true } }));
    await new Promise(r => setTimeout(r, 800));
    const target = light.target;
    const V = light.position.constructor;
    const a = new V(), b = new V(), d = new V();
    const dirs = [];
    let intensity = light.intensity;
    for (let i = 0; i < 150; i++) {
      await new Promise(r => requestAnimationFrame(r));
      light.getWorldPosition(a); target.getWorldPosition(b);
      d.copy(b).sub(a).normalize(); dirs.push([d.x, d.y, d.z]);
    }
    let mx = 0, my = 0, mz = 0;
    for (const v of dirs) { mx += v[0]; my += v[1]; mz += v[2]; }
    const len = Math.hypot(mx, my, mz) || 1; mx /= len; my /= len; mz /= len;
    let peak = 0, step = 0, prev = null;
    for (const v of dirs) {
      peak = Math.max(peak, Math.acos(Math.max(-1, Math.min(1, v[0]*mx + v[1]*my + v[2]*mz))));
      if (prev) step = Math.max(step, Math.acos(Math.max(-1, Math.min(1, v[0]*prev[0] + v[1]*prev[1] + v[2]*prev[2]))));
      prev = v;
    }
    const programs = window.__archiveDiagnostics?.programs ?? null;
    return { intensity: +intensity.toFixed(2), peakDeg: +(peak*180/Math.PI).toFixed(3), maxStepDeg: +(step*180/Math.PI).toFixed(3), errors: window.__errors.slice(0, 5) };
  }`, 2));
  console.log("archive-motion", JSON.stringify(out));
} finally {
  client.close();
}
