import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1280x720", "--no-usage-statistics", "--no-performance-crux"]);

function parse(result) {
  const text = (result.content ?? []).filter(i => i.type === "text").map(i => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  await client.init();
  parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  await new Promise(r => setTimeout(r, 2500));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 120 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore?.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 500 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    return true;
  }`, 2));
  await new Promise(r => setTimeout(r, 14000));

  const report = parse(await client.evaluateScript(`async () => {
    const grass = window.__voronDryGrass;
    const blades = grass.blades();
    const layout = window.__voronForest.layout;
    const rectX0 = r => Math.min(r[0], r[2]), rectX1 = r => Math.max(r[0], r[2]);
    const rectZ0 = r => Math.min(r[1], r[3]), rectZ1 = r => Math.max(r[1], r[3]);
    const inRect = (x, z, x0, z0, x1, z1, pad = 0) =>
      x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad;

    let onAsphalt = 0, inBuilding = 0, inFoundation = 0, floating = 0;
    for (const b of blades) {
      for (const r of layout.roads) {
        if (r.id === "forest-approach") continue;
        if (inRect(b.x, b.z, r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2, 0.4)) onAsphalt++;
      }
      for (const rect of layout.buildings) {
        if (inRect(b.x, b.z, rectX0(rect), rectZ0(rect), rectX1(rect), rectZ1(rect), -0.6)) inBuilding++;
      }
      if (Math.abs(b.y + 0.02 - window.__voronForest.terrainHeight(b.x, b.z)) > 0.35) floating++;
    }

    const heights = blades.map(b => b.scale);
    let min = Infinity, max = 0, sum = 0;
    for (const s of heights) { min = Math.min(min, s); max = Math.max(max, s); sum += s; }

    return {
      count: blades.length,
      interior: grass.interior,
      exterior: grass.exterior,
      chunks: grass.chunks,
      triangles: grass.triangles,
      scale: { min: +min.toFixed(2), max: +max.toFixed(2), mean: +(sum / heights.length).toFixed(2) },
      onAsphalt, inBuilding, inFoundation, floating,
      programs: window.__voronGl.info.programs.length,
      perf: (() => { const p = window.__voronGetPerfSnapshot?.(); return p ? { draws: p.drawCalls, tris: p.triangles } : null; })(),
    };
  }`, 2));

  console.log(JSON.stringify(report, null, 2));

  const problems = [];
  if (report.count < 120000) problems.push("population below 120k");
  if (report.interior < 90000) problems.push("interior density too low");
  if (report.exterior < 18000) problems.push("exterior grass missing or too sparse");
  if (report.onAsphalt > 0) problems.push(`${report.onAsphalt} tufts on pavement`);
  if (report.inBuilding > 0) problems.push(`${report.inBuilding} tufts inside buildings`);
  if (report.floating > 0) problems.push(`${report.floating} ungrounded tufts`);
  if (report.scale.min < 0.5 || report.scale.max > 2) problems.push("scale range out of bounds");
  if (report.programs > 90) problems.push("shader program budget exceeded");
  if (report.chunks > 320) problems.push("too many grass cells");

  console.log(problems.length ? `FAIL: ${problems.join("; ")}` : "PASS: dry grass population valid");
  process.exitCode = problems.length ? 1 : 0;
} finally {
  client.close();
}
