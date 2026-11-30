import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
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

const poses = {
  compound: [-60, 1.7, -50, 0, 0.02],
  checkpoint: [0, 1.7, 238, 0, 0.02],
  receiver: [-6, 1.85, -80, 0, 0.02, 0.15],
};

try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] ?? 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    const frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    window.__frames = frames;
    window.__sample = async function (count) {
      const gl = window.__voronGl, ctx = gl.getContext();
      const ext = ctx.getExtension("EXT_disjoint_timer_query_webgl2");
      const original = gl.render, queries = [];
      gl.render = function (...args) {
        const q = ctx.createQuery(); ctx.beginQuery(ext.TIME_ELAPSED_EXT, q);
        try { return original.apply(this, args); }
        finally { ctx.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
      };
      const times = []; let last = performance.now();
      for (let i = 0; i < count; i++) { await frames(1); const now = performance.now(); times.push(now - last); last = now; }
      gl.render = original;
      for (let a = 0; a < 200 && queries.some(q => !ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)); a++) await new Promise(r => setTimeout(r, 40));
      const disjoint = ctx.getParameter(ext.GPU_DISJOINT_EXT);
      let gpu = 0;
      for (const q of queries) gpu += ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6;
      for (const q of queries) ctx.deleteQuery(q);
      const sorted = [...times].sort((a, b) => a - b);
      return {
        medianMs: +sorted[Math.floor(count / 2)].toFixed(1),
        p95Ms: +sorted[Math.floor(count * 0.95)].toFixed(1),
        gpuMs: disjoint ? null : +(gpu / count).toFixed(1),
      };
    };
    await new Promise(r => setTimeout(r, 15000));
    return true;
  }`);

  const report = [];
  for (const [name, pose] of Object.entries(poses)) {
    await evaluate(`async () => {
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      await window.__frames(30);
      for (const budget of [56, 12]) {
        window.__voronLightBudget.setBudget(budget);
        await window.__frames(20);
        await new Promise(r => setTimeout(r, 8000));
      }
      return true;
    }`);
    const samples = [];
    for (let round = 0; round < 3; round++) {
      for (const budget of [12, 56]) {
        const result = await evaluate(`async () => {
          window.__voronLightBudget.setBudget(${budget});
          await window.__frames(25);
          const value = await window.__sample(45);
          return { ...value, budget: ${budget} };
        }`);
        samples.push(result);
      }
    }
    const group = (b) => {
      const rows = samples.filter((s) => s.budget === b);
      const avg = (key) => +(rows.reduce((a, r) => a + r[key], 0) / rows.length).toFixed(1);
      return { budget: b, medianMs: avg("medianMs"), p95Ms: avg("p95Ms"), gpuMs: avg("gpuMs") };
    };
    const small = group(12), all = group(56);
    console.log(name, JSON.stringify({ budget12: small, budget56: all,
      gpuDeltaMs: +(all.gpuMs - small.gpuMs).toFixed(1) }));
    report.push({ name, budget12: small, budget56: all });
  }
} finally {
  client.close();
}
