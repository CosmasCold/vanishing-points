import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3006);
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
  beneath: [-32, 1.7, -160, 0, 0.02],
  compound: [-60, 1.7, -50, 0, 0.02],
};
try {
  await client.init();
  parse(await client.newPage(`http://localhost:${port}/?voronPerf=1&floraGrouping=v2&floraBounds=legacy`));
  const evaluate = async fn => parse(await client.evaluateScript(fn, 2));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    const root = window.__voronScene.getObjectByName("voron-forest-vegetation");
    const meshes = [];
    root.traverse(o => { if (o.isInstancedMesh && o.boundingSphere) meshes.push(o); });
    for (const mesh of meshes) {
      mesh.userData.legacyRadius = mesh.boundingSphere.radius;
      mesh.userData.tightRadius = (mesh.boundingSphere.radius - 1) / 1.3 + 1;
    }
    window.__setFloraBounds = tight => {
      for (const mesh of meshes) mesh.boundingSphere.radius = tight
        ? mesh.userData.tightRadius : mesh.userData.legacyRadius;
    };
    window.__frames = count => new Promise(resolve => {
      let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    return { meshes: meshes.length };
  }`);
  const report = { port, measuredAt: new Date().toISOString(), poses: {} };
  for (const [name, pose] of Object.entries(poses)) {
    await evaluate(`async () => { window.__voronCamera.teleport(...${JSON.stringify(pose)}); await window.__frames(40); return true; }`);
    const samples = [];
    for (let round = 0; round < 3; round++) {
      for (const tight of (round % 2 ? [true, false] : [false, true])) {
        const result = await evaluate(`async () => {
          window.__setFloraBounds(${tight});
          await window.__frames(20);
          window.__voronPerf.reset();
          await window.__frames(45);
          await new Promise(r => setTimeout(r, 250));
          const s = window.__voronGetPerfSnapshot();
          return { mode: "${tight ? "tight" : "legacy"}", round: ${round},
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
    await fs.writeFile("docs/environments/case14/v3-vegetation/bounds-ab.json", JSON.stringify(report, null, 2));
  }
} finally {
  client.close();
}
