import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const root = path.join(process.cwd(), "docs", "case14", "v2", "final-steady");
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
  const results = { measuredAt:new Date().toISOString() };
  results.boot = await evaluate(`async () => {
    for (let i=0;i<200&&!window.__gameStore;i++) await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase("case-14","case-14-arrival");
    for (let i=0;i<600&&!window.__voronCamera;i++) await new Promise(r=>setTimeout(r,100));
    return { camera:Boolean(window.__voronCamera), phase:window.__gameStore.getState().session.phase };
  }`);
  results.vegetation = await evaluate(`() => {
    let meshes=0, instances=0, shadowMeshes=0, shadowInstances=0;
    window.__voronScene.getObjectByName("voron-forest-vegetation").traverse(o=>{
      if(!o.isInstancedMesh)return;
      meshes++;instances+=o.count;
      if(o.castShadow){shadowMeshes++;shadowInstances+=o.count;}
    });
    return {meshes,instances,shadowMeshes,shadowInstances};
  }`);
  results.flashlight = await evaluate(`async () => {
    const frames=count=>new Promise(resolve=>{let left=count;const tick=()=>--left<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick)});
    window.__voronCamera.teleport(0,1.7,238,0,0.02);
    await frames(60);
    const on=window.__voronGetPerfSnapshot();
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"f",code:"KeyF",bubbles:true}));
    window.dispatchEvent(new KeyboardEvent("keyup",{key:"f",code:"KeyF",bubbles:true}));
    await frames(30);window.__voronPerf.reset();await frames(60);
    const off=window.__voronGetPerfSnapshot();
    return {on:{flag:on.flashlightOn,calls:on.drawCalls,triangles:on.triangles},off:{flag:off.flashlightOn,fps:off.fps,p95Ms:off.p95Ms,calls:off.drawCalls,triangles:off.triangles}};
  }`);
  parse(await client.takeScreenshot(path.join(root,"flashlight-off.png"),2));
  results.flashlightRestored = await evaluate(`async () => {
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"f",code:"KeyF",bubbles:true}));
    window.dispatchEvent(new KeyboardEvent("keyup",{key:"f",code:"KeyF",bubbles:true}));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    return window.__voronGetPerfSnapshot().flashlightOn;
  }`);
  results.rotation = await evaluate(`async () => {
    const out=[];const frames=count=>new Promise(resolve=>{let left=count;const tick=()=>--left<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick)});
    for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2,2*Math.PI]){
      window.__voronCamera.teleport(-32,1.7,-160,yaw,0.02);
      await frames(12);
      const p=window.__voronGetPerfSnapshot();
      out.push({yaw,calls:p.drawCalls,triangles:p.triangles,programs:p.programs,position:window.__voronCamera.stats().position});
    }
    return out;
  }`);
  parse(await client.takeScreenshot(path.join(root,"rotation-return.png"),2));
  results.survey = await evaluate(`async () => {
    window.__voronCamera.teleport(-60,1.7,-50,0,0.02);
    await new Promise(r=>setTimeout(r,400));
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"m",code:"KeyM",bubbles:true}));
    await new Promise(r=>setTimeout(r,400));
    const text=document.body.innerText;
    const open=text.includes("Facility Survey");
    const coordinates=text.match(/.{0,25}(?:X:|Z:|Coordinates|Current Position).{0,80}/gi)?.slice(0,8)||[];
    return {open,coordinates,textSample:text.slice(0,700)};
  }`);
  results.archive = await evaluate(`async () => {
    document.querySelector('button[aria-label="Return to the Archive"]')?.click();
    await new Promise(r=>setTimeout(r,1000));
    const returned=!window.__voronCamera && window.__gameStore.getState().session.phase==="archive";
    window.__gameStore.getState().setCase("case-14","case-14-arrival");
    for(let i=0;i<600&&!window.__voronCamera;i++) await new Promise(r=>setTimeout(r,100));
    return {returned,reentered:Boolean(window.__voronCamera),phase:window.__gameStore.getState().session.phase};
  }`);
  await fs.writeFile(path.join(root,"runtime.json"),JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));
} finally { client.close(); }
