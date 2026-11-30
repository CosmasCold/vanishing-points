import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1920x1080", "--no-usage-statistics", "--no-performance-crux"]);
function parse(result) {
  const value = (result.content ?? []).filter(item => item.type === "text").map(item => item.text).join("\n");
  if (result.isError) throw new Error(value);
  const match = value.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : value;
}
try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  const evaluate = async fn => parse(await client.evaluateScript(fn, 2));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 600 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`);
  for (const pose of [[0, 1.7, 238, 0, 0.02], [-32, 1.7, -160, 0, 0.02], [0, 1.7, 100, 0, 0.02]]) {
    const result = await evaluate(`async () => {
      window.__voronCamera.teleport(...${JSON.stringify(pose)});
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const root = window.__voronScene.getObjectByName("voron-forest-vegetation");
      const camera = window.__voronGl ? window.__voronScene.getObjectByName("voron-moonlight-key") : null;
      const player = window.__voronCamera.stats().position;
      const bins = {};
      root.traverse(o => {
        if (!o.isInstancedMesh || !o.boundingSphere) return;
        const center = o.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
        const distance = Math.hypot(center.x-player[0],center.z-player[2]);
        const bin = Math.floor(distance/50)*50;
        const entry = bins[bin] ||= { meshes:0, shadowMeshes:0, triangles:0, shadowTriangles:0, minRadius:Infinity,maxRadius:0 };
        const triangles = (o.geometry.index?.count || o.geometry.attributes.position?.count || 0)/3*o.count;
        entry.meshes++; entry.triangles+=triangles; entry.shadowMeshes+=Number(o.castShadow);
        if(o.castShadow) entry.shadowTriangles+=triangles;
        entry.minRadius=Math.min(entry.minRadius,o.boundingSphere.radius);
        entry.maxRadius=Math.max(entry.maxRadius,o.boundingSphere.radius);
      });
      return {player,bins,moonShadow:camera?.shadow?.camera?.type,perf:window.__voronGetPerfSnapshot?.()};
    }`);
    console.log(JSON.stringify({pose,result}));
  }
} finally { client.close(); }
