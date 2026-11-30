import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const outPath = path.join(process.cwd(), "docs", "case14", "v2", "gpu-bound-nature.json");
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
  console.log("page", pageId, JSON.stringify(pageText).slice(0, 200));
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    window.__diag = {
      frames: count => new Promise(resolve => {
        let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      }),
      async timed(label, setup, teardown) {
        const gl = window.__voronGl;
        const ctx = gl.getContext();
        const ext = ctx.getExtension("EXT_disjoint_timer_query_webgl2");
        await setup?.();
        await new Promise(r => setTimeout(r, 300));
        const frames = window.__diag.frames;
        await frames(20);
        const renderer = gl;
        const original = renderer.render;
        const queries = [];
        renderer.render = function (...args) {
          const q = ctx.createQuery();
          ctx.beginQuery(ext.TIME_ELAPSED_EXT, q);
          try { return original.apply(this, args); }
          finally { ctx.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
        };
        const times = [];
        let last = performance.now();
        const start = performance.now();
        for (let i = 0; i < 40; i++) {
          await frames(1);
          const now = performance.now();
          times.push(now - last);
          last = now;
        }
        renderer.render = original;
        for (let a = 0; a < 100 && queries.some(q => !ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)); a++) await new Promise(r => setTimeout(r, 50));
        const disjoint = ctx.getParameter(ext.GPU_DISJOINT_EXT);
        let gpu = 0;
        for (const q of queries) gpu += ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6;
        for (const q of queries) ctx.deleteQuery(q);
        const sorted = [...times].sort((a, b) => a - b);
        const result = {
          label,
          wallMs: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1),
          medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(1),
          p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(1),
          gpuMsPerFrame: disjoint ? null : +(gpu / 40).toFixed(1),
          perf: window.__voronGetPerfSnapshot(),
          buffer: [ctx.drawingBufferWidth, ctx.drawingBufferHeight],
        };
        await teardown?.();
        return result;
      },
    };
    return true;
  }`);

  const run = async (label, setupSource, teardownSource) => {
    const result = await evaluate(`() => window.__diag.timed(${JSON.stringify(label)},
      ${setupSource || "null"}, ${teardownSource || "null"})`);
    console.log(label, JSON.stringify({
      wallMs: result.wallMs, gpuMs: result.gpuMsPerFrame,
      calls: result.perf.drawCalls, tris: result.perf.triangles, buffer: result.buffer,
    }));
    return result;
  };

  const results = [];
  const pose = `window.__voronCamera.teleport(0,1.7,238,0,0.02);`;
  await evaluate(`async () => { ${pose} await window.__diag.frames(30); return true; }`);

  results.push(await run("baseline-1080p"));
  results.push(await run("quarter-res", `async () => { window.__voronGl.setSize(480,270,false); }`,
    `async () => { window.__voronGl.setSize(1920,1080,false); }`));
  results.push(await run("baseline-restored-1080p"));
  // Hide vegetation by model tier: identify by triangles per instance.
  results.push(await run("vegetation-hidden", `async () => {
    window.__hid = [];
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (o.isInstancedMesh && o.visible) { o.visible = false; window.__hid.push(o); }
    });
  }`, `async () => { for (const o of window.__hid) o.visible = true; window.__hid = []; }`));
  results.push(await run("mid-tier-hidden", `async () => {
    window.__hid = [];
    const mid = new Set([14314, 11857, 47065, 1937, 96]);
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (!o.isInstancedMesh || !o.visible) return;
      const tris = Math.round((o.geometry.index?.count || o.geometry.attributes.position?.count || 0) / 3);
      if (mid.has(tris)) { o.visible = false; window.__hid.push(o); }
    });
  }`, `async () => { for (const o of window.__hid) o.visible = true; window.__hid = []; }`));
  results.push(await run("near-tier-hidden", `async () => {
    window.__hid = [];
    const near = new Set([143190, 79355, 202448, 4753, 264]);
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (!o.isInstancedMesh || !o.visible) return;
      const tris = Math.round((o.geometry.index?.count || o.geometry.attributes.position?.count || 0) / 3);
      if (near.has(tris)) { o.visible = false; window.__hid.push(o); }
    });
  }`, `async () => { for (const o of window.__hid) o.visible = true; window.__hid = []; }`));
  results.push(await run("vegetation-shadows-off", `async () => {
    window.__shadowRestore = [];
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (o.isInstancedMesh && o.castShadow) { o.castShadow = false; window.__shadowRestore.push(o); }
    });
  }`, `async () => { for (const o of window.__shadowRestore) o.castShadow = true; window.__shadowRestore = []; }`));
  results.push(await run("baseline-final-1080p"));
  await fs.writeFile(outPath, JSON.stringify({ measuredAt: new Date().toISOString(), results }, null, 2));
} finally {
  client.close();
}
