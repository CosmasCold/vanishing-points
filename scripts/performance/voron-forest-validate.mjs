import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient([
  "--isolated", "--headless", "--viewport=1024x640",
  "--no-usage-statistics", "--no-performance-crux",
]);

function parse(result) {
  const text = (result.content ?? []).filter(item => item.type === "text")
    .map(item => item.text).join("\n");
  if (result.isError) throw new Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : text;
}

const crownRadius = (prototype, scale) =>
  prototype === "fir" ? 1.2 * scale : prototype === "pine" ? 0.38 * scale : 0.42 * scale;

const rectDistance = (x, z, rect) => {
  const x0 = Math.min(rect[0], rect[2]), x1 = Math.max(rect[0], rect[2]);
  const z0 = Math.min(rect[1], rect[3]), z1 = Math.max(rect[1], rect[3]);
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return Math.hypot(dx, dz);
};

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return { ok: Boolean(window.__voronCamera) };
  }`, 2));

  const data = parse(await client.evaluateScript(`async () => ({
    placements: window.__voronForest.placements(),
    layout: window.__voronForest.layout,
  })`, 2));

  const trees = data.placements;
  const { roads, buildings, bounds } = data.layout;
  const outsideDepth = (x, z) => Math.hypot(
    Math.max(0, bounds.minX - x, x - bounds.maxX),
    Math.max(0, bounds.minZ - z, z - bounds.maxZ),
  );

  let onRoad = 0;
  let minRoad = Infinity;
  let inBuilding = 0;
  let minBuilding = Infinity;
  let canopyInBuilding = 0;
  const worstRoad = [];
  const worstBuilding = [];

  for (const tree of trees) {
    let roadD = Infinity;
    for (const r of roads) {
      if (r.id === "forest-approach") continue;
      roadD = Math.min(roadD, rectDistance(tree.x, tree.z, [r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2]));
    }
    if (tree.z >= 248) {
      const half = 4 - 0.8 * Math.min(1, Math.max(0, (tree.z - 250) / 240));
      roadD = Math.min(roadD, Math.max(0, Math.abs(tree.x) - half));
    }
    if (roadD < 2.6) {
      onRoad++;
      if (worstRoad.length < 5) worstRoad.push({ x: +tree.x.toFixed(1), z: +tree.z.toFixed(1), d: +roadD.toFixed(2), prototype: tree.prototype });
    }
    minRoad = Math.min(minRoad, roadD);

    let bD = Infinity;
    for (const rect of buildings) bD = Math.min(bD, rectDistance(tree.x, tree.z, rect));
    if (bD < 3.8) {
      inBuilding++;
      if (worstBuilding.length < 5) worstBuilding.push({ x: +tree.x.toFixed(1), z: +tree.z.toFixed(1), d: +bD.toFixed(2), prototype: tree.prototype });
    }
    if (bD < crownRadius(tree.prototype, tree.scale) * 0.6) canopyInBuilding++;
    minBuilding = Math.min(minBuilding, bD);
  }

  // Nearest-neighbour spacing sample.
  const sample = trees.filter((_, i) => i % 7 === 0);
  const nearest = [];
  for (const tree of sample) {
    let best = Infinity;
    for (const other of trees) {
      if (other === tree) continue;
      const d = (other.x - tree.x) ** 2 + (other.z - tree.z) ** 2;
      if (d < best) best = d;
    }
    nearest.push(Math.sqrt(best));
  }
  nearest.sort((a, b) => a - b);
  const pct = (p) => +nearest[Math.floor(nearest.length * p)].toFixed(2);

  const byZone = {};
  for (const tree of trees) byZone[tree.zone] = (byZone[tree.zone] ?? 0) + 1;

  console.log(JSON.stringify({
    trees: trees.length,
    byZone,
    minRoadDistance: +minRoad.toFixed(2),
    trunksUnder26mFromRoad: onRoad,
    worstRoad,
    minBuildingDistance: +minBuilding.toFixed(2),
    trunksCloserThan38mToBuilding: inBuilding,
    worstBuilding,
    canopiesOverlappingBuildings: canopyInBuilding,
    pineTotal: trees.filter((t) => t.prototype === "pine").length,
    pineInsideSite: trees.filter((t) => t.prototype === "pine" && outsideDepth(t.x, t.z) === 0).length,
    pineMinOutsideDepth: +Math.min(...trees.filter((t) => t.prototype === "pine")
      .map((t) => outsideDepth(t.x, t.z))).toFixed(1),
    pineOutsideDepthPercentiles: (() => {
      const depths = trees.filter((t) => t.prototype === "pine")
        .map((t) => outsideDepth(t.x, t.z)).sort((a, b) => a - b);
      const pick = (p) => +depths[Math.floor(depths.length * p)].toFixed(1);
      return { p10: pick(0.1), median: pick(0.5), p90: pick(0.9) };
    })(),
    nearestNeighbour: { p05: pct(0.05), p25: pct(0.25), median: pct(0.5), p75: pct(0.75), p95: pct(0.95) },
  }, null, 1));
} finally {
  client.close();
}
