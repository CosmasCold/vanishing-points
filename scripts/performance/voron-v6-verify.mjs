import fs from 'node:fs/promises';
import { ChromeMcpClient } from './chrome-mcp.mjs';
const adjacentOnly=process.argv.includes('--adjacent-only');
const client=new ChromeMcpClient(['--isolated','--headless','--viewport=1920x1080','--no-usage-statistics','--no-performance-crux']);
function parse(r){const t=r.content.filter(x=>x.type==='text').map(x=>x.text).join('\n');if(r.isError)throw Error(t);const m=t.match(/```json\s*([\s\S]*?)\s*```/);return m?JSON.parse(m[1]):t;}
try{
  await client.init();parse(await client.newPage('http://localhost:3002/?voronPerf=1'));
  const ev=async f=>parse(await client.evaluateScript(f,2));
  await ev(`()=>{window.__v6Verification=(async function*(){
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));
    window.__gameStore.getState().setCase('case-14','case-14-arrival');
    for(let i=0;i<900&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    const frames=n=>new Promise(resolve=>{const tick=()=>--n<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick);});
    await frames(80);
    const scene=window.__voronScene,gl=window.__voronGl,THREE=window.__voronThree,ctx=gl.getContext();
    const originals=[],expandedCache=new Map(),prototypes=new Map();
    const fingerprint=()=>{let hash=2166136261;for(const name of ['voron-forest','voron-dry-grass','voron-forest-vegetation'])scene.getObjectByName(name).traverse(o=>{if(!o.isInstancedMesh)return;for(const attr of [o.instanceMatrix,...Object.values(o.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)]){const bytes=new Uint8Array(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength);for(const b of bytes)hash=Math.imul(hash^b,16777619);}});return hash>>>0;};
    const initialFingerprint=fingerprint();
    for(const name of ['voron-forest','voron-dry-grass'])scene.getObjectByName(name).traverse(o=>{
      if(!o.isInstancedMesh||!o.geometry.index)return;
      const g=o.geometry,key=g.attributes.position;
      if(!prototypes.has(key))prototypes.set(key,{group:name,vertexCount:key.count,triangleCorners:g.index.count,material:o.material.name});
      const attrs={};
      for(const [n,a] of Object.entries(g.attributes)){
        if(a.isInstancedBufferAttribute)continue;
        let expanded=expandedCache.get(a);
        if(!expanded){const values=new a.array.constructor(g.index.count*a.itemSize);for(let i=0;i<g.index.count;i++)for(let c=0;c<a.itemSize;c++)values[i*a.itemSize+c]=a.array[g.index.getX(i)*a.itemSize+c];expanded=new THREE.BufferAttribute(values,a.itemSize,a.normalized);expandedCache.set(a,expanded);}
        attrs[n]=expanded;
      }
      originals.push({g,index:g.index,attrs:Object.fromEntries(Object.keys(attrs).map(n=>[n,g.attributes[n]])),expanded:attrs});
    });
    const mode=indexed=>{for(const s of originals){s.g.setIndex(indexed?s.index:null);for(const [n,a]of Object.entries(indexed?s.attrs:s.expanded))s.g.setAttribute(n,a);}};
    const target=new THREE.WebGLRenderTarget(1920,1080,{samples:4});
    const pixels=[new Uint8Array(1920*1080*4),new Uint8Array(1920*1080*4)];
    const images=[];
    const gpu=[];
    async function timePasses(indexed){
      mode(indexed);await frames(30);
      const ext=ctx.getExtension('EXT_disjoint_timer_query_webgl2');
      if(!ext)return {indexed,supported:false};
      async function measure(targets,count){
        const rows=targets.map(({object,key,name})=>({object,key,name,original:object[key],queries:[]}));
        let frame=0;
        for(const row of rows)row.object[row.key]=function(...args){const q=ctx.createQuery();ctx.beginQuery(ext.TIME_ELAPSED_EXT,q);try{return row.original.apply(this,args);}finally{ctx.endQuery(ext.TIME_ELAPSED_EXT);row.queries.push({q,frame});}};
        try{for(frame=0;frame<count;frame++)await frames(1);}finally{for(const row of rows)row.object[row.key]=row.original;}
        for(let i=0;i<100&&rows.some(row=>row.queries.some(({q})=>!ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE)));i++)await new Promise(r=>setTimeout(r,50));
        const valid=!ctx.getParameter(ext.GPU_DISJOINT_EXT)&&rows.every(row=>row.queries.every(({q})=>ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE)));
        return rows.map(row=>{const times=new Array(count).fill(0);if(valid)for(const {q,frame}of row.queries)times[Math.min(frame,count-1)]+=ctx.getQueryParameter(q,ctx.QUERY_RESULT)/1e6;const sorted=times.toSorted((a,b)=>a-b);row.queries.forEach(({q})=>ctx.deleteQuery(q));return {name:row.name,gpuMs:valid?times.reduce((s,n)=>s+n,0)/count:null,gpuMedianMs:valid?sorted[Math.floor(count/2)]:null,gpuP95Ms:valid?sorted[Math.floor(count*.95)]:null};});
      }
      const passes=await measure(window.__sharedComposer.passes.filter(p=>p.enabled).map(p=>({object:p,key:'render',name:p.name||p.constructor.name})),15);
      const shadows=await measure([{object:gl.shadowMap,key:'render',name:'shadowMaps'}],15);
      const audit=window.__voronPerf.audit();
      return {indexed,supported:true,passes,shadows,programs:gl.info.programs.length,estimatedGpuMB:audit?.estimatedTotalGpuMB};
    }
    function aggregateTrials(trials){
      const median=values=>values.toSorted((a,b)=>a-b)[Math.floor(values.length/2)];
      const combine=key=>trials[0][key].map((row,i)=>({name:row.name,gpuMs:median(trials.map(t=>t[key][i].gpuMs)),gpuMedianMs:median(trials.map(t=>t[key][i].gpuMedianMs)),gpuP95Ms:median(trials.map(t=>t[key][i].gpuP95Ms))}));
      return {...trials[0],passes:combine('passes'),shadows:combine('shadows'),trials};
    }
    for(const pose of [[0,1.7,238,0,0.02],[0,1.7,258,0,0.02],[-215,1.7,258,0,0.02],[0,1.7,100,0,0.02],[-32,1.7,-160,0,0.02],[-60,1.7,-50,0,0.02],[-6,1.85,-80,0,0.02,0.15],[-30,-2.8,-77,0,0.02,-4.5]]){
      window.__voronCamera.teleport(...pose);await frames(40);
      const previous=gl.getRenderTarget();
      try{
        // Synchronous A/B: same nonzero wind time, camera, lights and shadows.
        // This tests the scene render before temporally varying film grain.
        for(let i=0;i<2;i++){mode(i===1);gl.setRenderTarget(target);gl.clear();gl.render(scene,window.__voronCamera.camera);gl.readRenderTargetPixels(target,0,0,1920,1080,pixels[i]);}
      }finally{mode(true);gl.setRenderTarget(previous);}
      let changed=0,maxDelta=0,nonzero=0;
      for(let i=0;i<pixels[0].length;i++){const d=Math.abs(pixels[0][i]-pixels[1][i]);if(d){changed++;maxDelta=Math.max(d,maxDelta);}if(i%4!==3&&pixels[0][i]>0)nonzero++;}
      if(nonzero<1000)throw Error('Blank scene cannot prove fidelity');
      images.push({pose,changedChannels:changed,maxDelta,nonzeroChannels:nonzero,totalChannels:pixels[0].length});
      const before=[],after=[];
      for(let repeat=0;repeat<(${adjacentOnly}?0:3);repeat++){
        if(repeat%2){after.push(await timePasses(true));before.push(await timePasses(false));}
        else{before.push(await timePasses(false));after.push(await timePasses(true));}
      }
      let adjacent=null;
      if(${adjacentOnly}){
        // Adjacent pairs share camera, wind time and GPU scheduling window.
        // Use the production composer's render-target format and MSAA level.
        const rt=window.__sharedComposer.inputBuffer.clone();rt.setSize(1920,1080);
        const ext=ctx.getExtension('EXT_disjoint_timer_query_webgl2'),queries=[];
        const previous=gl.getRenderTarget();
        try{
          for(let pair=0;pair<14;pair++){
            await frames(1);
            for(const indexed of pair%2?[true,false]:[false,true]){
              mode(indexed);gl.setRenderTarget(rt);gl.clear();
              const q=ctx.createQuery();ctx.beginQuery(ext.TIME_ELAPSED_EXT,q);
              try{gl.render(scene,window.__voronCamera.camera);}finally{ctx.endQuery(ext.TIME_ELAPSED_EXT);queries.push({q,indexed,pair});}
            }
            mode(true);gl.setRenderTarget(previous);
          }
        }finally{mode(true);gl.setRenderTarget(previous);rt.dispose();}
        for(let i=0;i<100&&queries.some(({q})=>!ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));i++)await new Promise(r=>setTimeout(r,50));
        const valid=!ctx.getParameter(ext.GPU_DISJOINT_EXT)&&queries.every(({q})=>ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));
        const samples=queries.filter(q=>q.pair>=2).map(({q,indexed,pair})=>({indexed,pair,ms:valid?ctx.getQueryParameter(q,ctx.QUERY_RESULT)/1e6:null}));
        queries.forEach(({q})=>ctx.deleteQuery(q));
        const median=a=>a.toSorted((a,b)=>a-b)[Math.floor(a.length/2)];
        adjacent={valid,samples,beforeMedianMs:valid?median(samples.filter(s=>!s.indexed).map(s=>s.ms)):null,afterMedianMs:valid?median(samples.filter(s=>s.indexed).map(s=>s.ms)):null};
      }
      mode(true);gpu.push({pose,before:before.length?aggregateTrials(before):null,after:after.length?aggregateTrials(after):null,adjacent});
      yield {pose,image:images.at(-1),gpu:gpu.at(-1)};
    }
    target.dispose();
    const flashlight=scene.getObjectByName('investigator-flashlight-spot');
    const key=code=>{window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));};
    const initial=flashlight.visible&&flashlight.intensity>0;
    key('KeyF');await frames(3);const off=!flashlight.visible||flashlight.intensity===0;
    key('KeyF');await frames(3);const restored=flashlight.visible&&flashlight.intensity>0;
    key('KeyM');await new Promise(r=>setTimeout(r,400));const survey=document.body.innerText.includes('MILITARY FACILITY SURVEY');key('Escape');
    window.__voronCamera.teleport(0,1.7,238,0,0.02);await frames(30);
    const start=window.__voronCamera.stats().position;
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));await frames(15);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));await frames(20);
    const end=window.__voronCamera.stats().position;
    const motion=[];for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5,0]){window.__voronCamera.teleport(0,1.7,238,yaw,0.02);await frames(12);motion.push({yaw,actualYaw:window.__voronCamera.yaw.current,programs:gl.info.programs.length});}
    const population={trees:window.__voronForest.placements().length,grass:window.__voronDryGrass.blades().length};
    return {prototypes:[...prototypes.values()],images,gpu,initialFingerprint,finalFingerprint:fingerprint(),flashlight:{initial,off,restored},survey,movement:{start,end,moved:Math.hypot(start[0]-end[0],start[2]-end[2])>0.1},rotation:motion,population,buffer:[ctx.drawingBufferWidth,ctx.drawingBufferHeight]};
  })();return true;}`);
  const progress=[];
  let verification;
  for(;;){
    const step=await ev(`async()=>window.__v6Verification.next()`);
    if(step.done){verification=step.value;break;}
    progress.push(step.value);
    await fs.mkdir('docs/environments/case14/v6',{recursive:true});
    await fs.writeFile('docs/environments/case14/v6/'+(adjacentOnly?'adjacent-progress.json':'verification-progress.json'),JSON.stringify(progress,null,2));
    console.log(JSON.stringify({pose:step.value.pose,image:step.value.image,beforeMainMs:step.value.gpu.before?.passes[0].gpuMs,afterMainMs:step.value.gpu.after?.passes[0].gpuMs,adjacent:step.value.gpu.adjacent}));
  }
  verification.archive=await ev(`async()=>{
    document.querySelector('button[aria-label="Return to the Archive"]').click();await new Promise(r=>setTimeout(r,1000));const returned=!window.__voronCamera&&window.__gameStore.getState().session.phase==='archive';
    window.__gameStore.getState().setCase('case-14','case-14-arrival');for(let i=0;i<900&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));return{returned,reentered:!!window.__voronCamera};
  }`);
  await fs.mkdir('docs/environments/case14/v6',{recursive:true});await fs.writeFile('docs/environments/case14/v6/'+(adjacentOnly?'adjacent-gpu-verification.json':'verification.json'),JSON.stringify(verification,null,2));console.log(JSON.stringify({population:verification.population,initialFingerprint:verification.initialFingerprint,finalFingerprint:verification.finalFingerprint,flashlight:verification.flashlight,survey:verification.survey,movement:verification.movement,archive:verification.archive}));
  // Exact attributes are required by unit tests. At raster output, allow at
  // most one LSB in at most one channel per million for GPU rounding, recording
  // every difference rather than hiding it behind a perceptual score.
  if(verification.images.some(x=>x.maxDelta>1||x.changedChannels>Math.floor(x.totalChannels/1e6))||verification.initialFingerprint!==verification.finalFingerprint||!verification.flashlight.off||!verification.flashlight.restored||!verification.survey||!verification.movement.moved||!verification.archive.returned||!verification.archive.reentered)process.exitCode=1;
}finally{client.close();}
