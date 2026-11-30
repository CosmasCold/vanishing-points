import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";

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
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] ?? 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 900 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 9000));
    return true;
  }`);
  const result = await evaluate(`() => {
    const describe = (root) => {
      const rows = [];
      let current = null;
      root.traverse(o => {
        if (!o.isInstancedMesh) {
          const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          for (const m of mats) {
            if (m && /voron-(metal-plate|rusty-metal)/.test(m.name || "") && o.isMesh) {
              rows.push({ mesh: o.name || "(leaf mesh)", material: m.name, instances: 1 });
            }
          }
          return;
        }
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m || !/voron-(metal-plate|rusty-metal)/.test(m.name || "")) continue;
          rows.push({ mesh: o.name, material: m.name, instances: o.count });
        }
      });
      return rows;
    };
    const arrays = window.__voronScene.getObjectByName("voron-engineered-receiving-arrays");
    const perimeter = window.__voronScene.getObjectByName("voron-perimeter-and-checkpoint");
    const byMaterial = {};
    for (const row of [...describe(arrays), ...describe(perimeter)]) {
      const entry = byMaterial[row.material] ||= { meshes: 0, instances: 0, names: [] };
      entry.meshes++; entry.instances += row.instances;
      if (entry.names.length < 12) entry.names.push(row.mesh);
    }
    const sample = (() => {
      let mat = null;
      window.__voronScene.traverse(o => {
        if (mat) return;
        const m = o.material && (Array.isArray(o.material) ? o.material[0] : o.material);
        if (m && /voron-metal-plate/.test(m.name || "")) mat = m;
      });
      const img = mat && mat.map && mat.map.image;
      return {
        found: Boolean(mat),
        mapLoaded: Boolean(img && (img.width || img.naturalWidth)),
        width: img ? (img.width || img.naturalWidth) : 0,
        height: img ? (img.height || img.naturalHeight) : 0,
        hasNormal: Boolean(mat && mat.normalMap),
        hasArm: Boolean(mat && mat.roughnessMap && mat.metalnessMap),
        anisotropy: mat && mat.map ? mat.map.anisotropy : null,
      };
    })();
    return { byMaterial, sample, textures: window.__voronGetPerfSnapshot().textures };
  }`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  client.close();
}
