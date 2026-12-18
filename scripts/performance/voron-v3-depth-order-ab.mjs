import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3006);
const bucketMeters = Number(process.argv[3] || 1);
const selectedPose = process.argv[4] || null;
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux"]);
function parse(result) {
  const value = (result.content ?? []).filter(x => x.type === "text").map(x => x.text).join("\n");
  if (result.isError) throw Error(value);
  const match = value.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : value;
}
const poses = {
  checkpoint: [0, 1.7, 238, 0, 0.02],
  forest: [-215, 1.7, 258, 0, 0.02],
  compound: [-60, 1.7, -50, 0, 0.02],
};
try {
  await client.init();
  parse(await client.newPage(`http://localhost:${port}/?voronPerf=1&floraGrouping=v2&floraBounds=tight`));
  const evaluate = async fn => parse(await client.evaluateScript(fn, 2));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    const meshes = [];
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (o.isInstancedMesh && o.boundingSphere) meshes.push(o);
    });
    window.__setDepthOrder = ordered => {
      const camera = window.__voronActiveCamera;
      for (const mesh of meshes) mesh.renderOrder = ordered
        ? Math.max(1, Math.floor(mesh.boundingSphere.center.distanceTo(camera.position) / ${bucketMeters})) : 0;
    };
    window.__frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    return meshes.length;
  }`);
  const report = { port, bucketMeters, measuredAt: new Date().toISOString(), poses: {} };
  for (const [name, pose] of Object.entries(poses)) {
    if (selectedPose && name !== selectedPose) continue;
    await evaluate(`async () => { window.__voronCamera.teleport(...${JSON.stringify(pose)}); await window.__frames(40); return true; }`);
    const samples = [];
    for (let round = 0; round < 3; round++) {
      for (const ordered of (round % 2 ? [true, false] : [false, true])) {
        const result = await evaluate(`async () => {
          window.__setDepthOrder(${ordered});
          await window.__frames(20);
          window.__voronPerf.reset();
          await window.__frames(45);
          await new Promise(r => setTimeout(r, 250));
          const s = window.__voronGetPerfSnapshot();
          return { mode: "${ordered ? "front-to-back" : "default"}", round: ${round},
            avgFrameMs: s.avgFrameMs, medianMs: s.medianMs, p95Ms: s.p95Ms,
            p99Ms: s.p99Ms, drawCalls: s.drawCalls, triangles: s.triangles,
            programs: s.programs, samples: s.sampleCount };
        }`);
        samples.push(result);
        console.log(name, JSON.stringify(result));
      }
    }
    report.poses[name] = samples;
    await fs.mkdir("docs/environments/case14/v3-vegetation", { recursive: true });
    await fs.writeFile(`docs/environments/case14/v3-vegetation/depth-order-${bucketMeters}m-ab.json`, JSON.stringify(report, null, 2));
  }
} finally {
  client.close();
}
