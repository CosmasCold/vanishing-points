import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const outPath = path.join(process.cwd(), "docs", "case14", "v2", "v3-light-probe.json");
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

const poses = [
  ["checkpoint", [0, 1.7, 238, 0, 0.02]],
  ["fence-east", [0, 1.7, 224, -1.5707, 0.02]],
  ["fence-west", [0, 1.7, 224, 1.5707, 0.02]],
  ["compound", [-60, 1.7, -50, 0, 0.02]],
  ["receiver-interior", [-6, 1.85, -80, 0, 0.02, 0.15]],
  ["underground", [-30, -2.8, -77, 0, 0.02, -4.5]],
  ["radar-distance", [0, 1.7, 100, 0, 0.02]],
];

try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] || 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    window.__frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    return true;
  }`);

  const results = [];
  for (const [name, pose] of poses) {
    const r = await evaluate(`async () => {
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      await window.__frames(45);
      let visible = 0;
      window.__voronScene.getObjectByName("voron-lighting").traverse(o => {
        if (o.isPointLight && o.visible) visible++;
      });
      return {
        budget: window.__voronLightBudget?.state?.(),
        visiblePointLights: visible,
        totalPointLights: window.__voronLightBudget?.count,
        perf: window.__voronGetPerfSnapshot(),
        fps: window.__voronGetPerfSnapshot().fps,
        p95: window.__voronGetPerfSnapshot().p95Ms,
      };
    }`);
    console.log(name, JSON.stringify({ visible: r.visiblePointLights, total: r.totalPointLights,
      needed: r.budget?.needed, budget: r.budget?.budget, active: r.budget?.active,
      fps: r.perf.fps, p95: r.perf.p95Ms, programs: r.perf.programs }));
    results.push({ name, ...r });
  }

  const rotation = await evaluate(`async () => {
    window.__voronCamera.teleport(0, 1.7, 238, 0, 0.02);
    await window.__frames(20);
    const out = [];
    for (let step = 0; step < 16; step++) {
      const yaw = step * Math.PI / 8;
      window.__voronCamera.teleport(0, 1.7, 238, yaw, 0.02);
      const times = [];
      let last = performance.now();
      for (let i = 0; i < 6; i++) {
        await window.__frames(1);
        const now = performance.now(); times.push(now - last); last = now;
      }
      const worst = Math.max(...times);
      let visible = 0;
      window.__voronScene.getObjectByName("voron-lighting").traverse(o => {
        if (o.isPointLight && o.visible) visible++;
      });
      out.push({ yaw: +yaw.toFixed(2), worstFrameMs: +worst.toFixed(1),
        avgMs: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1),
        visible, budget: window.__voronLightBudget?.state?.() });
    }
    return out;
  }`);
  console.log("ROTATION", JSON.stringify(rotation.map(r => ({ yaw: r.yaw, worst: r.worstFrameMs, vis: r.visible, budget: r.budget?.budget }))));
  await fs.writeFile(outPath, JSON.stringify({ measuredAt: new Date().toISOString(), poses: results, rotation }, null, 2));
} finally {
  client.close();
}
