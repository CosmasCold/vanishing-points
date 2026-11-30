import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";
const port = Number(process.argv[2] || 3002);
const outDir = path.join(process.cwd(), "docs", "case14", "v4");
await fs.mkdir(outDir, { recursive: true });
const client = new ChromeMcpClient(["--isolated","--headless","--viewport=1280x720","--no-usage-statistics","--no-performance-crux"]);
const parse = r => { const t=(r.content??[]).filter(x=>x.type==="text").map(x=>x.text).join("\n"); const m=t.match(/```json\s*([\s\S]*?)\s*```/); return m?JSON.parse(m[1]):t; };
try {
  await client.init();
  const pt = parse(await client.newPage(`http://localhost:${port}/?voronPerf=1`));
  const id = Number([...String(pt).matchAll(/^(\d+):/gm)].at(-1)?.[1]||2);
  const ev = async f => parse(await client.evaluateScript(f, id));
  await ev(`async ()=>{ for(let i=0;i<200&&!window.__gameStore;i++) await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase("case-14","case-14-arrival");
    for(let i=0;i<900&&!window.__voronCamera;i++) await new Promise(r=>setTimeout(r,100)); return Boolean(window.__voronCamera); }`);
  const report = { inventory: null, poses: [] };
  report.inventory = await ev(`()=>{
    const root = window.__voronScene.getObjectByName("voron-forest-vegetation");
    let meshes=0, instances=0, tris=0;
    root?.traverse(o=>{ if(!o.isInstancedMesh) return; meshes++; instances+=o.count;
      tris += (o.geometry.index?.count||o.geometry.attributes.position?.count||0)/3*o.count; });
    return { meshes, instances, triangles: Math.round(tris), perf: window.__voronGetPerfSnapshot() };
  }`);
  console.log("INVENTORY", JSON.stringify(report.inventory));
  for (const pose of [[0,1.7,238,0,0.02],[-330,1.7,270,0,0.02],[0,1.7,100,0,0.02]]) {
    await ev(`()=>{ window.__voronCamera.teleport(${pose.join(",")}); return true; }`);
    await new Promise(r=>setTimeout(r,3500));
    const dataUrl = await ev(`()=>{ const s=document.querySelector("canvas");
      const c=document.createElement("canvas"); c.width=960; c.height=Math.round(960*s.height/s.width);
      c.getContext("2d").drawImage(s,0,0,c.width,c.height); return c.toDataURL("image/png"); }`);
    const file = path.join(outDir, `notrees-${pose[0]}-${pose[2]}.png`);
    await fs.writeFile(file, Buffer.from(dataUrl.split(",")[1], "base64"));
    report.poses.push({ pose, file, perf: await ev(`()=>window.__voronGetPerfSnapshot()`) });
    console.log("SHOT", file);
  }
  console.log(JSON.stringify(await ev(`()=>({ programs: window.__voronGl.info.programs.length,
    failed: window.__voronGl.info.programs.filter(p=>p.diagnostics).map(p=>String(p.diagnostics.programLog).slice(0,120)) })`)));
  await fs.writeFile(path.join(outDir,"notrees-verify.json"), JSON.stringify({inventory: report.inventory}, null, 2));
} finally { client.close(); }
