import fs from "node:fs/promises";
import { ChromeMcpClient } from "./chrome-mcp.mjs";

const client=new ChromeMcpClient(["--isolated","--headless","--viewport=1920x1080","--no-usage-statistics","--no-performance-crux"]);
function parse(result){const value=(result.content??[]).filter(x=>x.type==="text").map(x=>x.text).join("\n");if(result.isError)throw Error(value);const match=value.match(/```json\s*([\s\S]*?)\s*```/);return match?JSON.parse(match[1]):value;}
try{
  await client.init();parse(await client.newPage("http://localhost:3002/?voronPerf=1"));
  const result=parse(await client.evaluateScript(`async()=>{
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase("case-14","case-14-arrival");
    for(let i=0;i<600&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    window.__voronCamera.teleport(0,1.7,238,0,0.02);
    const frames=count=>new Promise(resolve=>{let left=count;const tick=()=>--left<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick)});
    await frames(60);
    const composer=window.__sharedComposer,renderer=window.__voronGl,ctx=renderer.getContext(),ext=ctx.getExtension("EXT_disjoint_timer_query_webgl2");
    if(!composer||!ext)return{composer:Boolean(composer),timer:Boolean(ext)};
    const passes=composer.passes.map((pass,index)=>({pass,index,name:pass.name||pass.constructor?.name||"pass",queries:[],cpuMs:0,calls:0,original:pass.render}));
    for(const row of passes)row.pass.render=function(...args){
      const query=ctx.createQuery(),started=performance.now();ctx.beginQuery(ext.TIME_ELAPSED_EXT,query);
      try{return row.original.apply(this,args)}finally{ctx.endQuery(ext.TIME_ELAPSED_EXT);row.cpuMs+=performance.now()-started;row.calls++;row.queries.push(query)}
    };
    await frames(10);
    for(const row of passes)row.pass.render=row.original;
    for(let i=0;i<100&&passes.some(row=>row.queries.some(q=>!ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE)));i++)await new Promise(r=>setTimeout(r,100));
    const disjoint=ctx.getParameter(ext.GPU_DISJOINT_EXT);
    return {disjoint,passes:passes.map(row=>{
      const available=row.queries.every(q=>ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));
      const gpuMs=!disjoint&&available?row.queries.reduce((sum,q)=>sum+ctx.getQueryParameter(q,ctx.QUERY_RESULT)/1e6,0):null;
      for(const q of row.queries)ctx.deleteQuery(q);
      return {index:row.index,name:row.name,calls:row.calls,cpuMsPerFrame:row.cpuMs/10,gpuMsPerFrame:gpuMs===null?null:gpuMs/10};
    })};
  }`,2));
  console.log(JSON.stringify(result));
  await fs.writeFile("docs/environments/case14/v2/final-source/pass-timing.json",JSON.stringify(result,null,2));
}finally{client.close()}
