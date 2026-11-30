import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const root = path.join(process.cwd(), "docs", "case14", "v2", "v3-lights");
await fs.mkdir(root, { recursive: true });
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
  ["fence-line", [0, 1.7, 224, -1.5707, 0.02]],
  ["compound", [-60, 1.7, -50, 0.6, 0.02]],
  ["receiver-interior", [-6, 1.85, -80, 0, 0.02, 0.15]],
  ["underground", [-30, -2.8, -77, 0, 0.02, -4.5]],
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
    // Let the two-variant warmup finish before sampling.
    await new Promise(r => setTimeout(r, 12000));
    return true;
  }`);

  const report = { measuredAt: new Date().toISOString(), poses: [] };
  for (const [name, pose] of poses) {
    await evaluate(`async () => {
      window.__voronLightBudget.setBudget(56);
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      await window.__frames(45);
      return true;
    }`);
    parse(await client.takeScreenshot(path.join(root, `${name}-all-lights.png`), pageId));
    const allPerf = await evaluate(`() => window.__voronGetPerfSnapshot()`);
    await evaluate(`async () => {
      window.__voronLightBudget.setBudget(null);
      await window.__frames(45);
      return true;
    }`);
    parse(await client.takeScreenshot(path.join(root, `${name}-budgeted.png`), pageId));
    const budgetedPerf = await evaluate(`() => window.__voronGetPerfSnapshot()`);
    const state = await evaluate(`() => ({ ...window.__voronLightBudget.state(), fps: window.__voronGetPerfSnapshot().fps, p95: window.__voronGetPerfSnapshot().p95Ms })`);
    console.log(name, JSON.stringify({ allFps: allPerf.fps, allP95: allPerf.p95Ms, budgetedFps: budgetedPerf.fps,
      budgetedP95: budgetedPerf.p95Ms, state }));
    report.poses.push({ name, allPerf, budgetedPerf, state });
  }
  await fs.writeFile(path.join(root, "equivalence.json"), JSON.stringify(report, null, 2));
} finally {
  client.close();
}
