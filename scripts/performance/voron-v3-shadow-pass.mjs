import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const bounds = process.argv[2] || "tight";
const port = Number(process.argv[3] || 3007);
const phase = process.argv[4] || `v2-${bounds}`;
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux"]);
function parse(result) {
  const value = (result.content ?? []).filter(x => x.type === "text").map(x => x.text).join("\n");
  if (result.isError) throw Error(value);
  const match = value.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : value;
}
try {
  await client.init();
  parse(await client.newPage(`http://localhost:${port}/?voronPerf=1&floraGrouping=v2&floraBounds=${bounds}&floraMidCell=96`));
  const result = parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    window.__voronCamera.teleport(0, 1.7, 238, 0, 0.02);
    const frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    await frames(60);
    const renderer = window.__voronGl, ctx = renderer.getContext();
    const ext = ctx.getExtension("EXT_disjoint_timer_query_webgl2");
    const original = renderer.shadowMap.render, queries = [];
    let calls = 0, triangles = 0, cpuMs = 0, invocations = 0;
    renderer.shadowMap.render = function (...args) {
      const beforeCalls = renderer.info.render.calls;
      const beforeTriangles = renderer.info.render.triangles;
      const start = performance.now();
      const query = ext ? ctx.createQuery() : null;
      if (query) ctx.beginQuery(ext.TIME_ELAPSED_EXT, query);
      try { return original.apply(this, args); }
      finally {
        if (query) { ctx.endQuery(ext.TIME_ELAPSED_EXT); queries.push(query); }
        cpuMs += performance.now() - start;
        calls += renderer.info.render.calls - beforeCalls;
        triangles += renderer.info.render.triangles - beforeTriangles;
        invocations++;
      }
    };
    await frames(20);
    renderer.shadowMap.render = original;
    if (ext) for (let i = 0; i < 100 && queries.some(q => !ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)); i++)
      await new Promise(r => setTimeout(r, 100));
    const available = queries.every(q => ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE));
    const disjoint = ext && ctx.getParameter(ext.GPU_DISJOINT_EXT);
    let gpuMs = 0;
    if (available && !disjoint) for (const q of queries) gpuMs += ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6;
    for (const q of queries) ctx.deleteQuery(q);
    return { bounds: "${bounds}", frames: 20, invocations, shadowCallsPerFrame: calls / 20,
      shadowTrianglesPerFrame: triangles / 20, shadowCpuMsPerFrame: cpuMs / 20,
      shadowGpuMsPerFrame: available && !disjoint ? gpuMs / 20 : null,
      timerAvailable: Boolean(ext) && available && !disjoint, programs: renderer.info.programs?.length };
  }`, 2));
  const target = `docs/environments/case14/v3-vegetation/${phase}/shadow-pass.json`;
  await fs.mkdir(`docs/environments/case14/v3-vegetation/${phase}`, { recursive: true });
  await fs.writeFile(target, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  client.close();
}
