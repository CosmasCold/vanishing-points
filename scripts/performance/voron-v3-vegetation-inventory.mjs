import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const grouping = process.argv[2] || "v2";
const port = Number(process.argv[3] || 3005);
const bounds = process.argv[4] || "tight";
const phase = process.argv[5] || grouping;
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1920x1080",
  "--no-usage-statistics", "--no-performance-crux"]);
function parse(result) {
  const value = (result.content ?? []).filter(x => x.type === "text").map(x => x.text).join("\n");
  if (result.isError) throw Error(value);
  const match = value.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : value;
}
try {
  await client.init();
  parse(await client.newPage(`http://localhost:${port}/?voronPerf=1&floraGrouping=${grouping}&floraBounds=${bounds}`));
  const result = parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    const root = window.__voronScene.getObjectByName("voron-forest-vegetation");
    const hash = async values => {
      const bytes = new TextEncoder().encode(values.sort().join("|"));
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, "0")).join("");
    };
    const groups = [];
    for (const [index, group] of root.children.entries()) {
      const matrixRows = [], tintRows = [];
      let meshCount = 0, parts = 0, totalInstances = 0, shadowMeshes = 0, maxInstanceHeight = 0;
      for (const chunk of group.children) {
        const meshes = chunk.children.filter(o => o.isInstancedMesh);
        if (!meshes.length) continue;
        parts = Math.max(parts, meshes.length);
        meshCount += meshes.length;
        shadowMeshes += meshes.filter(mesh => mesh.castShadow).length;
        const first = meshes[0];
        totalInstances += first.count;
        const matrix = first.instanceMatrix.array;
        for (const mesh of meshes) {
          const box = mesh.geometry.boundingBox;
          if (!box) continue;
          for (let i = 0; i < mesh.count; i++) {
            const scaleY = Math.hypot(matrix[i * 16 + 4], matrix[i * 16 + 5], matrix[i * 16 + 6]);
            maxInstanceHeight = Math.max(maxInstanceHeight, (box.max.y - box.min.y) * scaleY);
          }
        }
        const tintMesh = meshes.find(mesh => mesh.geometry.getAttribute("aFoliageTint"));
        const tint = tintMesh?.geometry.getAttribute("aFoliageTint")?.array;
        for (let i = 0; i < first.count; i++) {
          const matrixKey = Array.from(matrix.slice(i * 16, i * 16 + 16)).join(",");
          matrixRows.push(matrixKey);
          if (tint) tintRows.push(matrixKey + ":" + Array.from(tint.slice(i * 3, i * 3 + 3)).join(","));
        }
      }
      groups.push({index, chunks: group.children.length, parts, meshCount, totalInstances,
        shadowMeshes, maxInstanceHeight, matrixHash: await hash(matrixRows), tintHash: await hash(tintRows)});
    }
    const audit = window.__voronPerf.audit();
    return { grouping: "${grouping}", bounds: "${bounds}", groups, estimatedGpuMB: audit.estimatedTotalGpuMB,
      estimatedGeometryBytes: audit.estimatedGeometryBytes, uniqueBufferArrays: audit.uniqueBufferArrays,
      uniqueMaterials: audit.uniqueMaterials, uniqueTextures: audit.uniqueTextures,
      programs: window.__voronGl.info.programs?.length };
  }`, 2));
  const target = `docs/environments/case14/v3-vegetation/${phase}/inventory.json`;
  await fs.mkdir(`docs/environments/case14/v3-vegetation/${phase}`, { recursive: true });
  await fs.writeFile(target, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  client.close();
}
