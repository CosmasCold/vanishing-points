import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const grouping = process.argv[2] || "v2";
const port = Number(process.argv[3] || 3005);
const poseName = process.argv[4] || "checkpoint";
const bounds = process.argv[5] || "tight";
const phase = process.argv[6] || grouping;
const midCell = Number(process.argv[7] || 96);
const poses = {
  checkpoint: [0, 1.7, 238, 0, 0.02],
  beneath: [-32, 1.7, -160, 0, 0.02],
  compound: [-60, 1.7, -50, 0, 0.02],
};
const pose = poses[poseName];
if (!pose) throw new Error(`Unknown pose ${poseName}`);
const client = new ChromeMcpClient(["--isolated", "--headless", "--viewport=1920x1080", "--no-usage-statistics", "--no-performance-crux"]);
function parse(result) {
  const value = (result.content ?? []).filter(item => item.type === "text").map(item => item.text).join("\n");
  if (result.isError) throw new Error(value);
  const match = value.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : value;
}
try {
  await client.init();
  parse(await client.newPage(`http://localhost:${port}/?voronPerf=1&floraGrouping=${grouping}&floraBounds=${bounds}&floraMidCell=${midCell}`));
  const evaluate = async fn => parse(await client.evaluateScript(fn, 2));
  const result = await evaluate(`async () => {
    for (let i = 0; i < 200 && !window.__gameStore; i++) await new Promise(r => setTimeout(r, 100));
    window.__gameStore.getState().setCase("case-14", "case-14-arrival");
    for (let i = 0; i < 600 && !window.__voronCamera; i++) await new Promise(r => setTimeout(r, 100));
    window.__voronCamera.teleport(...${JSON.stringify(pose)});
    const frames = count => new Promise(resolve => { let left=count; const tick=()=>--left<=0?resolve():requestAnimationFrame(tick); requestAnimationFrame(tick); });
    await frames(60);
    const renderer=window.__voronGl, ctx=renderer.getContext(), ext=ctx.getExtension("EXT_disjoint_timer_query_webgl2");
    if (!ext) return { supported:false };
    const original=renderer.render, queries=[];
    let cpuMs=0, renderCalls=0, nested=false;
    renderer.render=function(...args) {
      if(nested) return original.apply(this,args);
      nested=true;
      const query=ctx.createQuery(), started=performance.now();
      ctx.beginQuery(ext.TIME_ELAPSED_EXT,query);
      try { return original.apply(this,args); }
      finally {
        ctx.endQuery(ext.TIME_ELAPSED_EXT);
        cpuMs+=performance.now()-started;
        renderCalls++;
        queries.push(query);
        nested=false;
      }
    };
    await frames(20);
    renderer.render=original;
    for(let attempt=0;attempt<100 && queries.some(q=>!ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));attempt++) await new Promise(r=>setTimeout(r,100));
    const disjoint=ctx.getParameter(ext.GPU_DISJOINT_EXT);
    const available=queries.every(q=>ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));
    let gpuMs=0;
    if(available&&!disjoint) for(const q of queries) gpuMs+=ctx.getQueryParameter(q,ctx.QUERY_RESULT)/1e6;
    for(const q of queries) ctx.deleteQuery(q);
    return {supported:true,disjoint,available,frames:20,renderCalls,cpuRenderMsPerFrame:cpuMs/20,gpuRenderMsPerFrame:available&&!disjoint?gpuMs/20:null,programs:renderer.info.programs?.length};
  }`);
  console.log(JSON.stringify(result));
  const target = `docs/environments/case14/v3-vegetation/${phase}/${poseName}-gpu-timing.json`;
  await fs.mkdir(`docs/environments/case14/v3-vegetation/${phase}`, { recursive: true });
  await fs.writeFile(target, JSON.stringify(result,null,2));
} finally { client.close(); }
