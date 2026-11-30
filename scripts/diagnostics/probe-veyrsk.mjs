import { ChromeMcpClient } from "../performance/chrome-mcp.mjs";
const client = new ChromeMcpClient(["--isolated","--headless","--viewport=1280x720","--no-usage-statistics"]);
const text=(r)=>(r?.content??[]).map(c=>c.text??"").join("\n");
let pageId=null;
async function ev(fn){
  const src=String(fn).trim().replace(/\)\s*\(\)$/,")");
  const res=await client.callTool("evaluate_script",{function:src,pageId,waitForStableDom:false});
  const raw=text(res); const f=raw.match(/```json\s*([\s\S]*?)```/); const b=f?f[1]:raw;
  try{ return JSON.parse(b.slice(b.indexOf("{"))); }catch{ return b.trim(); }
}
await client.init();
const p=await client.newPage("http://127.0.0.1:3000/");
const ids=[...text(p).matchAll(/(\d+):/g)].map(m=>Number(m[1])); pageId=Math.max(...ids);
for(let i=0;i<80;i++){ const ok=await ev("(()=>(!!window.__gameStore&&!!window.__vpInputManager))()"); if(ok) break; await new Promise(r=>setTimeout(r,300)); }
await ev(`(async()=>{window.__gameStore.getState().setCase("case-13","case-13-arrival");for(let i=0;i<120;i++){if(window.__veyrskCamera)return true;await new Promise(r=>setTimeout(r,250));}return false;})()`);
const out = await ev(`(async()=>{
  const api=window.__veyrskCamera; const im=window.__vpInputManager;
  im.setContext("EXPLORATION");
  const p0=api.getPose();
  const samples=[];
  for(let i=0;i<6;i++){
    window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW",key:"w",bubbles:true}));
    await new Promise(r=>setTimeout(r,250));
    samples.push(api.getPose());
  }
  window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW",key:"w",bubbles:true}));
  return {p0,samples,crouched:api.getPose().crouched,bindings:im.settings.bindings,ctx:im.getContext()};
})()`);
console.log(JSON.stringify(out,null,1));
client.close();
