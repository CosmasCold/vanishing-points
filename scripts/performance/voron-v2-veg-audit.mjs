import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const port = Number(process.argv[2] || 3002);
const outPath = path.join(process.cwd(), "docs", "case14", "v2", "veg-audit.json");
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
  { name: "checkpoint", pose: [0, 1.7, 238, 0, 0.02] },
  { name: "dense-forest", pose: [-330, 1.7, 270, 0, 0.02] },
  { name: "radar-distance", pose: [0, 1.7, 100, 0, 0.02] },
  { name: "beneath-radar", pose: [-32, 1.7, -160, 0, 0.02] },
];

try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] || 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  const boot = await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return Boolean(window.__voronCamera);
  }`);
  if (!boot) throw new Error("camera did not mount");

  const report = { measuredAt: new Date().toISOString(), port, poses: [] };
  for (const { name, pose } of poses) {
    const result = await evaluate(`async () => {
      const THREE = window.__voronThree;
      const camera = window.__voronCamera.camera;
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      const frames = count => new Promise(resolve => {
        let left = count; const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      });
      await frames(30);
      const gl = window.__voronGl;
      const scene = window.__voronScene;
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      const viewProjection = new THREE.Matrix4().multiplyMatrices(
        camera.projectionMatrix, camera.matrixWorldInverse);
      const frustum = new THREE.Frustum().setFromProjectionMatrix(viewProjection);
      // Shadow light frustum: use its own camera.
      let shadowFrustum = null;
      scene.traverse(o => {
        if (!shadowFrustum && o.isDirectionalLight && o.castShadow) {
          o.shadow.camera.updateMatrixWorld();
          o.shadow.camera.updateProjectionMatrix();
          shadowFrustum = new THREE.Frustum().setFromProjectionMatrix(
            new THREE.Matrix4().multiplyMatrices(
              o.shadow.camera.projectionMatrix, o.shadow.camera.matrixWorldInverse));
        }
      });
      const group = scene.getObjectByName("voron-forest-vegetation");
      const tierKey = mesh => {
        const tris = Math.round(
          (mesh.geometry.index?.count || mesh.geometry.attributes.position?.count || 0) / 3);
        return tris;
      };
      const buckets = new Map();
      let meshes = 0, inView = 0, shadowInView = 0, viewTris = 0, shadowTris = 0, allTris = 0;
      let culled = 0, frustumCulledNull = 0;
      const chunkRows = [];
      group.traverse(o => {
        if (!o.isInstancedMesh) return;
        meshes++;
        const tris = tierKey(o) * o.count;
        allTris += tris;
        if (!o.boundingSphere) { frustumCulledNull++; return; }
        const visible = frustum.intersectsObject(o);
        const inShadow = shadowFrustum ? shadowFrustum.intersectsObject(o) : false;
        const key = tierKey(o);
        const entry = buckets.get(key) || {
          trisPerInstance: key, meshes: 0, instances: 0,
          viewedMeshes: 0, viewedInstances: 0, viewedTris: 0,
          shadowMeshes: 0, shadowInstances: 0, shadowTris: 0, allTris: 0,
          maxRadius: 0,
        };
        entry.meshes++; entry.instances += o.count; entry.allTris += tris;
        entry.maxRadius = Math.max(entry.maxRadius, o.boundingSphere.radius);
        if (visible) {
          inView++; viewTris += tris;
          entry.viewedMeshes++; entry.viewedInstances += o.count; entry.viewedTris += tris;
        } else culled++;
        if (inShadow) {
          shadowInView++;
          if (o.castShadow) { shadowTris += tris; entry.shadowMeshes++; entry.shadowInstances += o.count; entry.shadowTris += tris; }
        }
        buckets.set(key, entry);
      });
      const radius = camera.position.clone();
      return {
        pose: [camera.position.x, camera.position.y, camera.position.z],
        meshes, inView, culled, frustumCulledNull, viewTris, shadowTris, allTris,
        shadowFrustumFound: Boolean(shadowFrustum),
        buckets: [...buckets.values()].sort((a, b) => b.allTris - a.allTris),
        perf: window.__voronGetPerfSnapshot(),
      };
    }`);
    console.log(name, JSON.stringify({
      meshes: result.meshes, inView: result.inView, culled: result.culled,
      viewTris: result.viewTris, shadowTris: result.shadowTris, allTris: result.allTris,
      drawn: result.perf.drawCalls, submitted: result.perf.triangles,
    }));
    report.poses.push({ name, ...result });
    await fs.writeFile(outPath, JSON.stringify(report, null, 2));
  }
  console.log("buckets", JSON.stringify(report.poses[0].buckets, null, 1));
} finally {
  client.close();
}
