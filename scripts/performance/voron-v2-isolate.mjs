import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const root = process.cwd();
const out = path.join(root, "docs", "case14", "v2", "isolation.json");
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
  const pageText = parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  const pageId = Number([...String(pageText).matchAll(/^(\d+):/gm)].at(-1)?.[1] || 2);
  const evaluate = async fn => parse(await client.evaluateScript(fn, pageId));
  await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 600 && !window.__voronPerf; i++) await new Promise(r => setTimeout(r, 100));
    return Boolean(window.__voronPerf);
  }`);
  const inventory = await evaluate(`() => {
    const names = ["voron-forest-vegetation", "voron-engineered-receiving-arrays",
      "voron-array-low", "voron-array-high", "voron-terrain-and-forest-floor",
      "voron-architecture", "voron-underground-complex", "voron-utilities-and-site-works",
      "voron-perimeter-and-checkpoint"];
    return names.map(name => {
      const root = window.__voronScene.getObjectByName(name);
      let meshes = 0, instances = 0, triangles = 0, shadowTriangles = 0;
      root?.traverse(o => {
        if (!o.isMesh) return;
        meshes++;
        const count = o.isInstancedMesh ? o.count : 1;
        instances += count;
        const tris = (o.geometry.index?.count || o.geometry.attributes.position?.count || 0) / 3 * count;
        triangles += tris;
        if (o.castShadow) shadowTriangles += tris;
      });
      return {name, exists: Boolean(root), meshes, instances,
        triangles: Math.round(triangles), shadowTriangles: Math.round(shadowTriangles)};
    });
  }`);
  console.log("INVENTORY", JSON.stringify(inventory));
  const tests = [
    { name: "baseline", kind: "none" },
    { name: "vegetation-hidden", kind: "hide", target: "voron-forest-vegetation" },
    { name: "vegetation-shadows-off", kind: "shadow", target: "voron-forest-vegetation" },
    { name: "main-radar-hidden", kind: "hide", target: "voron-array-low" },
    { name: "secondary-radar-hidden", kind: "hide", target: "voron-array-high" },
    { name: "radar-shadows-off", kind: "shadow", target: "voron-engineered-receiving-arrays" },
    { name: "terrain-hidden", kind: "hide", target: "voron-terrain-and-forest-floor" },
    { name: "buildings-hidden", kind: "hide", target: "voron-architecture" },
    { name: "all-shadows-off", kind: "light-shadow" },
  ];
  const report = { measuredAt: new Date().toISOString(), inventory, tests: [] };
  for (const test of tests) {
    console.log("ISOLATING", test.name);
    await evaluate(`() => {
      window.__v2Isolation = null;
      (async () => {
        const scene = window.__voronScene;
        const root = scene.getObjectByName(${JSON.stringify(test.target || "")});
        const changed = [];
        if (${JSON.stringify(test.kind)} === "hide" && root) {
          changed.push([root, "visible", root.visible]); root.visible = false;
        } else if (${JSON.stringify(test.kind)} === "shadow" && root) {
          root.traverse(o => { if (o.isMesh && o.castShadow) {
            changed.push([o, "castShadow", true]); o.castShadow = false;
          }});
        } else if (${JSON.stringify(test.kind)} === "light-shadow") {
          scene.traverse(o => { if (o.isLight && o.castShadow) {
            changed.push([o, "castShadow", true]); o.castShadow = false;
          }});
        }
        try {
          const frames = count => new Promise(resolve => {
            let left = count;
            const tick = () => --left <= 0 ? resolve() : requestAnimationFrame(tick);
            requestAnimationFrame(tick);
          });
          await frames(5);
          window.__voronPerf.reset();
          await frames(30);
          await new Promise(r => setTimeout(r, 250));
          window.__v2Isolation = {perf: window.__voronGetPerfSnapshot(), changed: changed.length};
        } catch (error) { window.__v2Isolation = {error: String(error)}; }
        finally { for (const [o, key, value] of changed) o[key] = value; }
      })();
      return "started";
    }`);
    let result = null;
    for (let i = 0; i < 120; i++) {
      await new Promise(resolve => setTimeout(resolve, 3000));
      result = await evaluate(`() => window.__v2Isolation || {pending:true}`);
      if (!result.pending) break;
    }
    if (!result || result.pending || result.error) throw Error(`${test.name}: ${JSON.stringify(result)}`);
    report.tests.push({name:test.name, kind:test.kind, target:test.target, ...result});
    await fs.writeFile(out, JSON.stringify(report, null, 2));
    console.log("RESULT", test.name, JSON.stringify({fps:result.perf.fps,
      calls:result.perf.drawCalls, triangles:result.perf.triangles,
      samples:result.perf.sampleCount}));
  }
} finally { client.close(); }
