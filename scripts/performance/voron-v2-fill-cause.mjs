import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const outPath = path.join(process.cwd(), "docs", "case14", "v2", "fill-cause.json");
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
    window.__diag.timed = async function (label, setup, teardown) {
      const gl = window.__voronGl, ctx = gl.getContext();
      const ext = ctx.getExtension("EXT_disjoint_timer_query_webgl2");
      await setup?.();
      await new Promise(r => setTimeout(r, 300));
      await frames(20);
      const original = gl.render, queries = [];
      gl.render = function (...args) {
        const q = ctx.createQuery(); ctx.beginQuery(ext.TIME_ELAPSED_EXT, q);
        try { return original.apply(this, args); }
        finally { ctx.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
      };
      const times = []; let last = performance.now();
      for (let i = 0; i < 40; i++) { await frames(1); const now = performance.now(); times.push(now - last); last = now; }
      gl.render = original;
      for (let a = 0; a < 100 && queries.some(q => !ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)); a++) await new Promise(r => setTimeout(r, 50));
      const disjoint = ctx.getParameter(ext.GPU_DISJOINT_EXT);
      let gpu = 0;
      for (const q of queries) gpu += ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6;
      for (const q of queries) ctx.deleteQuery(q);
      const sorted = [...times].sort((a, b) => a - b);
      const result = {
        label, wallMs: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1),
        medianMs: +sorted[20].toFixed(1), gpuMs: disjoint ? null : +(gpu / 40).toFixed(1),
        calls: window.__voronGetPerfSnapshot().drawCalls,
        tris: window.__voronGetPerfSnapshot().triangles,
      };
      await teardown?.();
      return result;
    };
    return true;
  }`);

  const lights = await evaluate(`() => {
    const counts = {};
    const kinds = [];
    window.__voronScene.traverse(o => {
      if (!o.isLight) return;
      counts[o.type] = (counts[o.type] || 0) + 1;
      if (o.isPointLight || o.isSpotLight) kinds.push({ type: o.type, intensity: +o.intensity.toFixed(2), dist: o.distance, castShadow: o.castShadow });
    });
    return { counts, sample: kinds.slice(0, 8), total: kinds.length };
  }`);
  console.log("LIGHTS", JSON.stringify(lights));

  const run = async (label, setup, teardown) => {
    const result = await evaluate(`() => window.__diag.timed(${JSON.stringify(label)}, ${setup || "null"}, ${teardown || "null"})`);
    console.log(label, JSON.stringify({ wall: result.wallMs, gpu: result.gpuMs, calls: result.calls, tris: result.tris }));
    return result;
  };

  const results = [];
  results.push(await run("baseline"));

  results.push(await run("foliage-basic-material", `async () => {
    window.__saved = [];
    const THREE = window.__voronThree;
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (!o.isInstancedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const basic = mats.map(m => new THREE.MeshBasicMaterial({
        map: m.map, alphaTest: m.alphaTest, side: m.side, transparent: false,
        color: m.color ? m.color.getHex() : 0x556644,
      }));
      window.__saved.push([o, o.material]);
      o.material = Array.isArray(o.material) ? basic : basic[0];
    });
  }`, `async () => {
    for (const [o, m] of window.__saved) {
      const now = Array.isArray(o.material) ? o.material : [o.material];
      now.forEach(x => x.dispose());
      o.material = m;
    }
    window.__saved = [];
  }`));

  results.push(await run("non-shadow-lights-off", `async () => {
    window.__offLights = [];
    window.__voronScene.traverse(o => {
      if ((o.isPointLight || o.isSpotLight || o.isRectAreaLight) && o.visible) {
        o.visible = false; window.__offLights.push(o);
      }
    });
  }`, `async () => { for (const l of window.__offLights) l.visible = true; window.__offLights = []; }`));

  results.push(await run("foliage-frontside", `async () => {
    window.__savedSides = [];
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (!o.isInstancedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { window.__savedSides.push([m, m.side]); m.side = 0; m.needsUpdate = true; }
    });
  }`, `async () => {
    for (const [m, s] of window.__savedSides) { m.side = s; m.needsUpdate = true; }
    window.__savedSides = [];
  }`));

  results.push(await run("foliage-no-alphaTest", `async () => {
    window.__savedAlpha = [];
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (!o.isInstancedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { window.__savedAlpha.push([m, m.alphaTest, m.alphaToCoverage]); m.alphaTest = 0; m.alphaToCoverage = false; m.needsUpdate = true; }
    });
  }`, `async () => {
    for (const [m, a, c] of window.__savedAlpha) { m.alphaTest = a; m.alphaToCoverage = c; m.needsUpdate = true; }
    window.__savedAlpha = [];
  }`));

  results.push(await run("baseline-restored"));
  await fs.writeFile(outPath, JSON.stringify({ measuredAt: new Date().toISOString(), lights, results }, null, 2));
} finally {
  client.close();
}
