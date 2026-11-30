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
try {
  await client.init();
  const pageText = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] || 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 8000));
    return true;
  }`);
  const result = await evaluate(`() => {
    const audit = window.__voronPerf.audit();
    let vegetationMeshes = 0, vegetationInstances = 0, shadowMeshes = 0;
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o => {
      if (!o.isInstancedMesh) return;
      vegetationMeshes++; vegetationInstances += o.count;
      if (o.castShadow) shadowMeshes++;
    });
    return {
      estimatedTotalGpuMB: audit.estimatedTotalGpuMB,
      uniqueGeometries: audit.uniqueGeometries,
      uniqueBufferArrays: audit.uniqueBufferArrays,
      estimatedGeometryMB: +(audit.estimatedGeometryBytes / 1048576).toFixed(1),
      estimatedTextureMB: +(audit.estimatedTextureBytes / 1048576).toFixed(1),
      meshCount: audit.meshCount,
      instancedMeshCount: audit.instancedMeshCount,
      uniqueTextures: audit.uniqueTextures,
      uniqueMaterials: audit.uniqueMaterials,
      vegetationMeshes, vegetationInstances, shadowMeshes,
      perf: window.__voronGetPerfSnapshot(),
      lightBudget: window.__voronLightBudget?.state?.(),
    };
  }`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  client.close();
}
