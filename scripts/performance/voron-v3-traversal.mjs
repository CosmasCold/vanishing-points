import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3008);
const outDir = path.join("docs", "case14", "v3-vegetation", "final-traversal");
await fs.mkdir(outDir, { recursive: true });
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux"]);
function parse(result) {
  const value = (result.content ?? []).filter(x => x.type === "text").map(x => x.text).join("\n");
  if (result.isError) throw Error(value);
  const match = value.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : value;
}
const poses = {
  checkpoint: [0, 1.7, 238],
  forest: [-215, 1.7, 258],
  radar: [0, 1.7, 100],
  compound: [-60, 1.7, -50],
};
try {
  await client.init();
  parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const evaluate = async fn => parse(await client.evaluateScript(fn, 2));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    window.__frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    await window.__frames(60);
    return true;
  }`);
  const report = { port, measuredAt: new Date().toISOString(), rotations: [], traversal: null };
  for (const [name, position] of Object.entries(poses)) {
    for (const [direction, yaw] of [["north", 0], ["west", Math.PI / 2],
      ["south", Math.PI], ["east", Math.PI * 1.5]]) {
      const result = await evaluate(`async () => {
        window.__voronCamera.teleport(...${JSON.stringify(position)}, ${yaw}, 0.02);
        await window.__frames(15);
        window.__voronPerf.reset();
        await window.__frames(20);
        await new Promise(r => setTimeout(r, 250));
        const s = window.__voronGetPerfSnapshot();
        return { name: "${name}", direction: "${direction}", position: window.__voronCamera.stats().position,
          fps: s.avgFps, p95Ms: s.p95Ms, p99Ms: s.p99Ms, worstStallMs: s.worstStallMs,
          drawCalls: s.drawCalls, triangles: s.triangles, programs: s.programs };
      }`);
      report.rotations.push(result);
      console.log(name, direction, JSON.stringify(result));
      parse(await client.takeScreenshot(path.join(outDir, `${name}-${direction}.png`), 2));
      await fs.writeFile(path.join(outDir, "results.json"), JSON.stringify(report, null, 2));
    }
  }
  report.traversal = await evaluate(`async () => {
    window.__voronCamera.teleport(0, 1.7, 238, 0, 0.02);
    await window.__frames(20);
    const before = window.__voronCamera.stats().position;
    window.__voronPerf.reset();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "w", code: "KeyW", bubbles: true }));
    await window.__frames(60);
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "w", code: "KeyW", bubbles: true }));
    await new Promise(r => setTimeout(r, 250));
    const s = window.__voronGetPerfSnapshot();
    return { before, after: window.__voronCamera.stats().position,
      fps: s.avgFps, p95Ms: s.p95Ms, p99Ms: s.p99Ms, worstStallMs: s.worstStallMs,
      programs: s.programs, sampleCount: s.sampleCount };
  }`);
  await fs.writeFile(path.join(outDir, "results.json"), JSON.stringify(report, null, 2));
  console.log("traversal", JSON.stringify(report.traversal));
} finally {
  client.close();
}
