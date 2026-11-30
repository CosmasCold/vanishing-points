import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=800x600", "--no-usage-statistics", "--no-performance-crux"]);
const parse = (r) => { const t = (r.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n"); if (r.isError) throw new Error(t); const m = t.match(/```json\s*([\s\S]*?)\s*```/); return m ? JSON.parse(m[1]) : t; };

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/"));
  await new Promise(r => setTimeout(r, 3000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-05", "case-05-arrival");
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 16000));
  const out = parse(await client.evaluateScript(`async () => {
    const light = window.__investigatorFlashlight;
    if (!light) return { error: "none" };
    const target = light.target;
    const V = light.position.constructor;
    const a = new V(), b = new V(), d = new V();
    const rows = [];
    const t0 = performance.now();
    for (let i = 0; i < 900; i++) {
      await new Promise(r => requestAnimationFrame(r));
      light.getWorldPosition(a); target.getWorldPosition(b);
      d.copy(b).sub(a).normalize();
      rows.push({ t: performance.now() - t0, x: d.x, y: d.y, z: d.z, pos: [a.x, a.y, a.z] });
      if (performance.now() - t0 > 10000) break;
    }
    const ang = (p, q) => Math.acos(Math.min(1, Math.max(-1, p.x*q[0] + p.y*q[1] + p.z*q[2]))) * 180/Math.PI;
    let early = 0, late = 0, lateStep = 0, prev = null;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (prev) {
        const s = ang(prev, [r.x, r.y, r.z]);
        if (r.t < 2000) early = Math.max(early, s);
        else { late = Math.max(late, s); lateStep = Math.max(lateStep, s); }
      }
      prev = r;
    }
    const span = Math.hypot(rows[rows.length-1].pos[0]-rows[0].pos[0], rows[rows.length-1].pos[1]-rows[0].pos[1], rows[rows.length-1].pos[2]-rows[0].pos[2]);
    return { frames: rows.length, durationMs: Math.round(rows[rows.length-1].t), worstStepFirst2s: +early.toFixed(2), worstStepAfter2s: +lateStep.toFixed(2), lightTravelM: +span.toFixed(2) };
  }`, 2));
  console.log("sedlec", JSON.stringify(out));
} finally { client.close(); }
