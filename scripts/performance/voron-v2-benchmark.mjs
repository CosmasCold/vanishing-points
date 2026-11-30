import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const phase = process.argv[2] || "before";
const port = Number(process.argv[3] || 3002);
const root = process.cwd();
const outDir = path.join(root, "docs", "case14", "v2", phase);
await fs.mkdir(outDir, { recursive: true });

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

const scenarios = [
  { name: "checkpoint", pose: [0, 1.7, 238, 0, 0.02] },
  { name: "roadside-reachable-z258", pose: [0, 1.7, 258, 0, 0.02] },
  { name: "forest-edge-reachable-x-215-z258", pose: [-215, 1.7, 258, 0, 0.02] },
  { name: "radar-distance", pose: [0, 1.7, 100, 0, 0.02] },
  { name: "beneath-radar", pose: [-32, 1.7, -160, 0, 0.02] },
  { name: "technical-compound", pose: [-60, 1.7, -50, 0, 0.02] },
  { name: "receiver-interior", pose: [-6, 1.85, -80, 0, 0.02, 0.15] },
  { name: "underground", pose: [-30, -2.8, -77, 0, 0.02, -4.5] },
];

try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] || 2);
  console.log("PAGE", pageId, JSON.stringify(pageText));
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  const boot = await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 600 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return Boolean(window.__voronCamera);
  }`);
  console.log("BOOT", JSON.stringify(boot));
  if (!boot) throw new Error("Voron camera did not mount");
  const device = await evaluate(`() => {
    const gl = window.__voronGl, ctx = gl.getContext();
    const ext = ctx.getExtension("WEBGL_debug_renderer_info");
    const root = window.__voronScene.getObjectByName("voron-case14-master-environment");
    return {
      version: ctx.getParameter(ctx.VERSION),
      vendor: ext ? ctx.getParameter(ext.UNMASKED_VENDOR_WEBGL) : ctx.getParameter(ctx.VENDOR),
      renderer: ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER),
      timerQuerySupported: Boolean(ctx.getExtension("EXT_disjoint_timer_query_webgl2")),
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
      buffer: [ctx.drawingBufferWidth, ctx.drawingBufferHeight],
      groups: root?.children.map(c => ({ name: c.name, children: c.children.length }))
    };
  }`);
  const report = { phase, port, measuredAt: new Date().toISOString(), device, scenarios: [] };
  await fs.writeFile(path.join(outDir, "metrics.json"), JSON.stringify(report, null, 2));
  console.log("DEVICE", JSON.stringify(device));

  for (const scenario of scenarios) {
    console.log("MEASURING", scenario.name);
    await evaluate(`() => {
      window.__v2Result = null;
      (async () => {
      try {
      const pose = ${JSON.stringify(scenario.pose)};
      window.__voronCamera.teleport(...pose);
      const frames = count => new Promise(resolve => {
        let left = count;
        const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      });
      await frames(60);
      const settled = window.__voronCamera.stats().position;
      if (Math.abs(settled[0] - pose[0]) > 0.1 || Math.abs(settled[2] - pose[2]) > 0.1) {
        throw new Error("Benchmark position constrained: requested " + JSON.stringify(pose) + " actual " + JSON.stringify(settled));
      }
      window.__voronPerf.reset();
      const started = performance.now();
      await frames(60);
      await new Promise(r => setTimeout(r, 250));
      window.__v2Result = {
        requestedPose: pose,
        actualPose: window.__voronCamera.stats().position,
        actualOrientation: { yaw: window.__voronCamera.yaw.current, pitch: window.__voronCamera.pitch.current },
        actualCameraPosition: window.__voronCamera.camera.position.toArray(),
        elapsedMs: +(performance.now() - started).toFixed(1),
        perf: window.__voronGetPerfSnapshot()
      };
      } catch (error) { window.__v2Result = { error: String(error) }; }
      })();
      return "started";
    }`);
    let result = null;
    for (let attempt = 0; attempt < 120; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      result = await evaluate(`() => window.__v2Result || { pending: true }`);
      if (!result.pending) break;
    }
    if (!result || result.pending || result.error) throw new Error(`${scenario.name}: ${JSON.stringify(result)}`);
    report.scenarios.push({ name: scenario.name, ...result });
    await fs.writeFile(path.join(outDir, "metrics.json"), JSON.stringify(report, null, 2));
    console.log("RESULT", scenario.name, JSON.stringify({
      fps: result.perf?.fps, p95: result.perf?.p95Ms,
      calls: result.perf?.drawCalls, triangles: result.perf?.triangles,
      samples: result.perf?.sampleCount, actualPose: result.actualPose,
    }));
    if (["checkpoint", "forest-edge-reachable-x-215-z258", "radar-distance", "beneath-radar", "receiver-interior", "underground"].includes(scenario.name)) {
      parse(await client.takeScreenshot(path.join(outDir, `${scenario.name}.png`), pageId));
    }
  }
} finally {
  client.close();
}
