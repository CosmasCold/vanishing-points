import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=640x400", "--no-usage-statistics", "--no-performance-crux"]);

function parse(result) {
  const text = (result.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

const rectDist = (x, z, r) => {
  const x0 = Math.min(r[0], r[2]), x1 = Math.max(r[0], r[2]);
  const z0 = Math.min(r[1], r[3]), z1 = Math.max(r[1], r[3]);
  return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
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

  const core = data.placements.filter(t => t.zone === "core");
  const { buildings, roads } = data.layout;

  const candidates = [];
  for (const tree of core) {
    for (let a = 0; a < 16; a++) {
      const angle = (a / 16) * Math.PI * 2;
      const cx = tree.x + Math.sin(angle) * 11;
      const cz = tree.z + Math.cos(angle) * 11;
      let clearance = Infinity;
      for (const rect of buildings) clearance = Math.min(clearance, rectDist(cx, cz, rect));
      if (clearance < 2.5) continue;
      let roadD = Infinity;
      for (const r of roads) roadD = Math.min(roadD, rectDist(cx, cz, [r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2]));
      if (roadD < 1) continue;
      // yaw so the camera looks back at the tree: forward = (-sin y, -cos y)
      const yaw = Math.atan2(-(tree.x - cx), -(tree.z - cz));
      candidates.push({ cx: +cx.toFixed(1), cz: +cz.toFixed(1), yaw: +yaw.toFixed(2), buildingClearance: +clearance.toFixed(1), treesInView: 0, tree: [tree.x, tree.z] });
    }
  }
  // Rank by number of core trees within the 40 m cone ahead.
  for (const c of candidates) {
    let count = 0;
    for (const t of core) {
      const dx = t.x - c.cx, dz = t.z - c.cz;
      const dist = Math.hypot(dx, dz);
      if (dist > 45) continue;
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot > 0.6) count++;
    }
    c.treesInView = count;
  }
  candidates.sort((a, b) => b.treesInView - a.treesInView);
  console.log(JSON.stringify(candidates.slice(0, 5), null, 1));
} finally {
  client.close();
}
