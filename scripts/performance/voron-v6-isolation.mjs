import fs from 'node:fs/promises';
import { ChromeMcpClient } from './chrome-mcp.mjs';

const client = new ChromeMcpClient(['--isolated', '--headless', '--viewport=1920x1080', '--no-usage-statistics', '--no-performance-crux']);
function parse(result) {
  const text = result.content.filter(x => x.type === 'text').map(x => x.text).join('\n');
  if (result.isError) throw Error(text);
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  return match ? JSON.parse(match[1]) : text;
}
try {
  await client.init();
  parse(await client.newPage('http://localhost:3002/?voronPerf=1'));
  const evaluate = async fn => parse(await client.evaluateScript(fn, 2));
  const report = await evaluate(`async () => {
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase('case-14','case-14-arrival');
    for(let i=0;i<900&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    const frames = n => new Promise(resolve => { const tick=()=>--n<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick); });
    await frames(100);
    const renderer=window.__voronGl, scene=window.__voronScene, ctx=renderer.getContext();
    const ext=ctx.getExtension('EXT_disjoint_timer_query_webgl2');
    const root=scene.getObjectByName('voron-case14-master-environment');
    const inventory=[];
    root.children.forEach(group=>{
      let meshes=0,triangles=0,instances=0;
      group.traverse(o=>{if(!o.isMesh)return;meshes++;const count=o.isInstancedMesh?o.count:1;instances+=count;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*count;});
      inventory.push({name:group.name,meshes,triangles,instances});
    });
    const lights=[];scene.traverse(o=>{if(o.isLight)lights.push({type:o.type,name:o.name,visible:o.visible,castShadow:o.castShadow,distance:o.distance});});
    const original=renderer.renderBufferDirect;
    const submissions={};
    renderer.renderBufferDirect=function(camera,s,g,m,o,...args){
      let owner=o;while(owner.parent&&owner.parent!==root)owner=owner.parent;
      const key=(owner.name||'other')+(m.isMeshDepthMaterial||m.isMeshDistanceMaterial?':shadow':':color');
      const row=submissions[key]??={calls:0,triangles:0};row.calls++;
      row.triangles+=(g.index?.count??g.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1);
      return original.call(this,camera,s,g,m,o,...args);
    };
    await frames(1);renderer.renderBufferDirect=original;
    async function timed(label) {
      await frames(30);
      const original=renderer.render, queries=[];let nested=false;
      renderer.render=function(...args){if(nested)return original.apply(this,args);nested=true;const q=ctx.createQuery();ctx.beginQuery(ext.TIME_ELAPSED_EXT,q);try{return original.apply(this,args);}finally{ctx.endQuery(ext.TIME_ELAPSED_EXT);queries.push(q);nested=false;}};
      const times=[];let last=performance.now();
      try{for(let i=0;i<30;i++){await frames(1);const now=performance.now();times.push(now-last);last=now;}}finally{renderer.render=original;}
      for(let i=0;i<100&&queries.some(q=>!ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));i++)await new Promise(r=>setTimeout(r,50));
      const valid=!ctx.getParameter(ext.GPU_DISJOINT_EXT)&&queries.every(q=>ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));
      const gpuMs=valid?queries.reduce((s,q)=>s+ctx.getQueryParameter(q,ctx.QUERY_RESULT)/1e6,0)/30:null;
      queries.forEach(q=>ctx.deleteQuery(q));times.sort((a,b)=>a-b);
      return {label,gpuMs,median:times[15],p95:times[28],buffer:[ctx.drawingBufferWidth,ctx.drawingBufferHeight]};
    }
    const results=[await timed('all')];
    for(const name of ['voron-forest','voron-dry-grass','voron-engineered-receiving-arrays','voron-terrain-and-forest-floor']){
      const g=scene.getObjectByName(name);g.visible=false;
      try{results.push(await timed('diagnostic-only-hide:'+name));}finally{g.visible=true;}
    }
    results.push(await timed('restored'));
    return {inventory,lights,submissions,results};
  }`);
  await fs.mkdir('docs/environments/case14/v6', {recursive:true});
  await fs.writeFile('docs/environments/case14/v6/isolation.json', JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally {client.close();}
