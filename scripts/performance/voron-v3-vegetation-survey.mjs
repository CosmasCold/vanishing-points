import fs from "node:fs/promises";
import path from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const out = path.join(process.cwd(),"docs","case14","v3-vegetation","final-survey");
await fs.mkdir(out, { recursive: true });
const client = new ChromeMcpClient(["--isolated","--headless","--viewport=1920x1080","--no-usage-statistics","--no-performance-crux"]);
function parse(result){const value=(result.content??[]).filter(x=>x.type==="text").map(x=>x.text).join("\n");if(result.isError)throw Error(value);const match=value.match(/```json\s*([\s\S]*?)\s*```/);return match?JSON.parse(match[1]):value;}
try{
  await client.init();parse(await client.newPage("http://localhost:3008/?voronPerf=1"));
  const evaluate=async fn=>parse(await client.evaluateScript(fn,2));
  const result=await evaluate(`async()=>{
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase("case-14","case-14-arrival");
    for(let i=0;i<600&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    window.__voronCamera.teleport(-60,1.7,-50,0,0.02);
    await new Promise(r=>setTimeout(r,600));
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"m",code:"KeyM",bubbles:true}));
    await new Promise(r=>setTimeout(r,500));
    const first=document.querySelector("#survey-player-marker")?.getAttribute("transform");
    window.__voronCamera.teleport(-32,1.7,-160,0,0.02);
    await new Promise(r=>setTimeout(r,500));
    return {surveyOpen:Boolean(document.querySelector("#survey-player-marker")),first,second:document.querySelector("#survey-player-marker")?.getAttribute("transform"),cameraPosition:window.__voronCamera.stats().position};
  }`);
  parse(await client.takeScreenshot(path.join(out,"survey.png"),2));
  await fs.writeFile(path.join(out,"survey.json"),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
}finally{client.close()}
