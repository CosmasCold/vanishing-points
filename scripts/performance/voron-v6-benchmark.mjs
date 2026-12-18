import fs from 'node:fs/promises';
import path from 'node:path';
import { ChromeMcpClient } from './chrome-mcp.mjs';

// One production build, one browser, same shaders and instances: expand only
// prototype indices for the before control. No density/resolution switches.
const out = 'docs/environments/case14/v6/paired';
await fs.mkdir(out, {recursive:true});
const client = new ChromeMcpClient(['--isolated','--headless','--viewport=1920x1080','--no-usage-statistics','--no-performance-crux']);
function parse(result) {
  const text=result.content.filter(x=>x.type==='text').map(x=>x.text).join('\n');
  if(result.isError)throw Error(text);
  const match=text.match(/```json\s*([\s\S]*?)\s*```/);return match?JSON.parse(match[1]):text;
}
const scenarios = [
  {name:'checkpoint',pose:[0,1.7,238,0,0.02]},
  {name:'roadside-reachable-z258',pose:[0,1.7,258,0,0.02]},
  {name:'forest-edge-reachable-x-215-z258',pose:[-215,1.7,258,0,0.02]},
  {name:'radar-distance',pose:[0,1.7,100,0,0.02]},
  {name:'beneath-radar',pose:[-32,1.7,-160,0,0.02]},
  {name:'technical-compound',pose:[-60,1.7,-50,0,0.02]},
  {name:'receiver-interior',pose:[-6,1.85,-80,0,0.02,0.15]},
  {name:'underground',pose:[-30,-2.8,-77,0,0.02,-4.5]},
];
try {
  await client.init();parse(await client.newPage('http://localhost:3002/?voronPerf=1'));
  const evaluate=async fn=>parse(await client.evaluateScript(fn,2));
  const setup=await evaluate(`async()=>{
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase('case-14','case-14-arrival');
    for(let i=0;i<900&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    const frames=n=>new Promise(resolve=>{const tick=()=>--n<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick);});
    await frames(100);
    const scene=window.__voronScene, gl=window.__voronGl, THREE=window.__voronThree;
    const root=scene.getObjectByName('voron-case14-master-environment');
    const swaps=[],expanded=new Map(),inventory=[];
    for(const name of ['voron-forest','voron-dry-grass']){
      const group=scene.getObjectByName(name);let instances=0,triangles=0;
      group.traverse(o=>{
        if(!o.isInstancedMesh)return;
        const geo=o.geometry;instances+=o.count;triangles+=(geo.index?.count??geo.attributes.position.count)/3*o.count;
        if(!geo.index)return;
        const attributes={};
        for(const [name,attr] of Object.entries(geo.attributes)){
          if(attr.isInstancedBufferAttribute)continue;
          let target=expanded.get(attr);
          if(!target){const arr=new attr.array.constructor(geo.index.count*attr.itemSize);for(let i=0;i<geo.index.count;i++){const v=geo.index.getX(i);for(let c=0;c<attr.itemSize;c++)arr[i*attr.itemSize+c]=attr.array[v*attr.itemSize+c];}target=new THREE.BufferAttribute(arr,attr.itemSize,attr.normalized);expanded.set(attr,target);}
          attributes[name]=target;
        }
        swaps.push({geo,index:geo.index,original:Object.fromEntries(Object.keys(attributes).map(name=>[name,geo.attributes[name]])),expanded:attributes});
      });
      inventory.push({name,instances,triangles});
    }
    const inventoryHash=()=>{
      let hash=2166136261;
      for(const name of ['voron-forest','voron-dry-grass','voron-forest-vegetation'])scene.getObjectByName(name).traverse(o=>{if(!o.isInstancedMesh)return;for(const attr of [o.instanceMatrix,...Object.values(o.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)]){const bytes=new Uint8Array(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength);for(const b of bytes)hash=Math.imul(hash^b,16777619);}});
      return hash>>>0;
    };
    const fingerprint=inventoryHash();
    function mode(indexed){for(const s of swaps){s.geo.setIndex(indexed?s.index:null);for(const [n,a]of Object.entries(indexed?s.original:s.expanded))s.geo.setAttribute(n,a);}}
    // Visit every reachable pose before the measurements to warm shader variants.
    for(const s of ${JSON.stringify(scenarios)}){window.__voronCamera.teleport(...s.pose);await frames(35);}
    window.__v6={frames,mode,swaps,inventoryHash,fingerprint};
    const ctx=gl.getContext(),ext=ctx.getExtension('WEBGL_debug_renderer_info');
    return {inventory,fingerprint,programs:gl.info.programs.length,renderer:ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,viewport:[innerWidth,innerHeight],buffer:[ctx.drawingBufferWidth,ctx.drawingBufferHeight],dpr:devicePixelRatio};
  }`);
  if(setup.buffer[0]!==1920||setup.buffer[1]!==1080||setup.dpr!==1)throw Error('Full-resolution gate failed: '+JSON.stringify(setup));
  const report={measuredAt:new Date().toISOString(),method:'same-build paired exact prototype index expansion; three alternating repeats per pose; 90 warmup and 90 sampled frames',setup,scenarios:[]};
  for(const scenario of scenarios){
    const row={...scenario,runs:[]};
    for(let repeat=0;repeat<3;repeat++)for(const indexed of repeat%2?[true,false]:[false,true]){
      const result=await evaluate(`async()=>{
        const api=window.__voronCamera, gl=window.__voronGl, scene=window.__voronScene;
        const {frames,mode}=window.__v6;
        mode(${indexed});api.teleport(...${JSON.stringify(scenario.pose)});await frames(90);
        const before=api.stats();const camBefore=api.camera.position.toArray();
        const pose=${JSON.stringify(scenario.pose)};
        if(Math.abs(before.position[0]-pose[0])>0.1||Math.abs(before.position[2]-pose[2])>0.1||Math.abs(api.yaw.current-pose[3])>1e-5||Math.abs(api.pitch.current-pose[4])>1e-5)throw Error('Camera pose mismatch '+JSON.stringify(before));
        const flashlight=scene.getObjectByName('investigator-flashlight-spot');
        if(!flashlight.visible||flashlight.intensity<=0)throw Error('Flashlight must be enabled');
        const samples=[];let last=performance.now();
        for(let i=0;i<90;i++){await frames(1);const now=performance.now();samples.push(now-last);last=now;}
        samples.sort((a,b)=>a-b);
        const p=window.__voronGetPerfSnapshot();
        // Count actual GPU submissions, not potential triangles outside drawRange.
        const original=gl.renderBufferDirect,buckets={};
        gl.renderBufferDirect=function(camera,s,g,m,o,...args){
          const key=m.isMeshDepthMaterial||m.isMeshDistanceMaterial?'shadow':'colorAndDepth';
          const beforeCalls=this.info.render.calls,beforeTris=this.info.render.triangles;
          try{return original.call(this,camera,s,g,m,o,...args);}finally{const r=buckets[key]??={calls:0,triangles:0};r.calls+=this.info.render.calls-beforeCalls;r.triangles+=this.info.render.triangles-beforeTris;}
        };
        try{await frames(1);}finally{gl.renderBufferDirect=original;}
        return {indexed:${indexed},repeat:${repeat},actualPose:api.stats().position,cameraPosition:camBefore,yaw:api.yaw.current,pitch:api.pitch.current,feetY:api.feetY.current,fps:1000/(samples.reduce((a,b)=>a+b,0)/samples.length),medianMs:samples[45],p95Ms:samples[85],p99Ms:samples[89],drawCalls:p.drawCalls,triangles:p.triangles,programs:gl.info.programs.length,estimatedGpuMB:p.estimatedGpuMB,heap:p.heap,buckets,samples};
      }`);
      row.runs.push(result);
      console.log(scenario.name,indexed?'indexed':'expanded',repeat,JSON.stringify({fps:result.fps,median:result.medianMs,p95:result.p95Ms,calls:result.drawCalls,triangles:result.triangles}));
    }
    report.scenarios.push(row);
    await fs.writeFile(path.join(out,'metrics.json'),JSON.stringify(report,null,2));
    await evaluate(`async()=>{window.__v6.mode(true);await window.__v6.frames(10);return true;}`);
    parse(await client.takeScreenshot(path.join(process.cwd(),out,scenario.name+'.png'),2));
  }
  report.final=await evaluate(`()=>({fingerprint:window.__v6.inventoryHash(),programs:window.__voronGl.info.programs.length})`);
  if(report.final.fingerprint!==setup.fingerprint)throw Error('Instance attributes changed during benchmark');
  await fs.writeFile(path.join(out,'metrics.json'),JSON.stringify(report,null,2));
}finally{client.close();}
