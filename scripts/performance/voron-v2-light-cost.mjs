import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const outPath = path.join(process.cwd(), "docs", "case14", "v2", "light-cost.json");
const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux",
]);
function parse(result) {
  const text = (result.content ?? []).filter(item => item.type === "text")
    .map(item => item.text).join("\n");
  if (result.isError) throw new Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : text;
}

try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] || 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));

  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    window.__voronCamera.teleport(0, 1.7, 238, 0, 0.02);
    const frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    window.__diag = { frames };
    window.__diag.sample = async function (frameCount = 60) {
      const frames = window.__diag.frames;
      const gl = window.__voronGl, ctx = gl.getContext();
      const ext = ctx.getExtension("EXT_disjoint_timer_query_webgl2");
      await frames(10);
      const original = gl.render, queries = [];
      gl.render = function (...args) {
        const q = ctx.createQuery(); ctx.beginQuery(ext.TIME_ELAPSED_EXT, q);
        try { return original.apply(this, args); }
        finally { ctx.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
      };
      const times = []; let last = performance.now();
      for (let i = 0; i < frameCount; i++) { await frames(1); const now = performance.now(); times.push(now - last); last = now; }
      gl.render = original;
      for (let a = 0; a < 200 && queries.some(q => !ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)); a++) await new Promise(r => setTimeout(r, 50));
      const disjoint = ctx.getParameter(ext.GPU_DISJOINT_EXT);
      let gpu = 0;
      for (const q of queries) gpu += ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6;
      for (const q of queries) ctx.deleteQuery(q);
      const sorted = [...times].sort((a, b) => a - b);
      const p = window.__voronGetPerfSnapshot();
      return {
        avgMs: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1),
        medianMs: +sorted[Math.floor(frameCount / 2)].toFixed(1),
        p95Ms: +sorted[Math.floor(frameCount * 0.95)].toFixed(1),
        gpuMs: disjoint ? null : +(gpu / frameCount).toFixed(1),
        calls: p.drawCalls, tris: p.triangles, programs: p.programs,
      };
    };
    window.__diag.setLights = (on) => {
      if (!window.__plights) {
        window.__plights = [];
        window.__voronScene.traverse(o => { if (o.isPointLight) window.__plights.push(o); });
      }
      for (const l of window.__plights) l.visible = on;
      return window.__plights.length;
    };
    window.__diag.keepNearest = (n) => {
      window.__diag.setLights(true);
      const cam = window.__voronCamera.camera.position;
      const sorted = [...window.__plights].sort((a, b) =>
        a.getWorldPosition(new window.__voronThree.Vector3()).distanceTo(cam)
        - b.getWorldPosition(new window.__voronThree.Vector3()).distanceTo(cam));
      sorted.forEach((l, i) => { l.visible = i < n; });
      return n;
    };
    const gl = window.__voronGl;
    gl.setSize(1920, 1080, false);
    return { lights: window.__diag.setLights(true) };
  }`);

  const sample = async label => {
    const r = await evaluate(`() => window.__diag.sample(60)`);
    console.log(label, JSON.stringify(r));
    return { label, ...r };
  };
  const results = [];
  results.push(await sample("warm-baseline-1"));
  results.push(await sample("warm-baseline-2"));
  await evaluate(`async () => { window.__diag.setLights(false); await new Promise(r => setTimeout(r, 15000)); await window.__diag.frames(30); return true; }`);
  results.push(await sample("pointlights-off-1"));
  results.push(await sample("pointlights-off-2"));
  await evaluate(`async () => { window.__diag.keepNearest(16); await new Promise(r => setTimeout(r, 15000)); await window.__diag.frames(30); return true; }`);
  results.push(await sample("nearest-16-1"));
  results.push(await sample("nearest-16-2"));
  await evaluate(`async () => { window.__diag.setLights(true); await new Promise(r => setTimeout(r, 15000)); await window.__diag.frames(30); return true; }`);
  results.push(await sample("restored-baseline"));
  await evaluate(`async () => { window.__voronGl.setSize(480, 270, false); await window.__diag.frames(20); return true; }`);
  results.push(await sample("quarter-res-with-lights"));
  await evaluate(`async () => { window.__voronGl.setSize(1920, 1080, false); return true; }`);
  await fs.writeFile(outPath, JSON.stringify({ measuredAt: new Date().toISOString(), results }, null, 2));
} finally {
  client.close();
}
