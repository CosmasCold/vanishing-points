import fs from 'node:fs/promises';
import { ChromeMcpClient } from './chrome-mcp.mjs';
const client=new ChromeMcpClient(['--isolated','--headless','--viewport=1920x1080','--no-usage-statistics','--no-performance-crux']);
function parse(r){const t=r.content.filter(x=>x.type==='text').map(x=>x.text).join('\n');if(r.isError)throw Error(t);const m=t.match(/```json\s*([\s\S]*?)\s*```/);return m?JSON.parse(m[1]):t;}
try{
  await client.init();parse(await client.newPage('http://localhost:3002/?voronPerf=1'));
  const ev=async f=>parse(await client.evaluateScript(f,2));
  const setup=await ev(`async()=>{
    for(let i=0;i<200&&!window.__gameStore;i++)await new Promise(r=>setTimeout(r,100));window.__gameStore.getState().setCase('case-14','case-14-arrival');
    for(let i=0;i<900&&!window.__voronCamera;i++)await new Promise(r=>setTimeout(r,100));
    const frames=n=>new Promise(resolve=>{const tick=()=>--n<=0?resolve():requestAnimationFrame(tick);requestAnimationFrame(tick);});await frames(80);
    const THREE=window.__voronThree,source=window.__voronScene.getObjectByName('voron-forest');
    const meshes=[];source.traverse(o=>{if(o.isInstancedMesh)meshes.push(o);});
    const groups=new Map([['original',source]]),stats=[];
    for(const cell of [120,96,64]){
      const buckets=new Map(),ids=new Map();let next=0;
      for(const mesh of meshes){
        const position=mesh.geometry.attributes.position;if(!ids.has(position))ids.set(position,next++);
        for(let i=0;i<mesh.count;i++){
          const x=mesh.instanceMatrix.array[i*16+12],z=mesh.instanceMatrix.array[i*16+14];
          const key=ids.get(position)+'|'+mesh.castShadow+'|'+Math.floor(x/cell)+'|'+Math.floor(z/cell);
          let b=buckets.get(key);if(!b){b={template:mesh,entries:[]};buckets.set(key,b);}b.entries.push({mesh,index:i});
        }
      }
      const group=new THREE.Group();group.name='voron-diagnostic-forest-'+cell;group.visible=false;
      let instances=0;
      for(const {template,entries}of buckets.values()){
        const g=new THREE.BufferGeometry();
        for(const [name,a]of Object.entries(template.geometry.attributes)){
          if(!a.isInstancedBufferAttribute){g.setAttribute(name,a);continue;}
          const values=new a.array.constructor(entries.length*a.itemSize);
          entries.forEach(({mesh,index},i)=>{const source=mesh.geometry.attributes[name];values.set(source.array.subarray(index*a.itemSize,(index+1)*a.itemSize),i*a.itemSize);});
          g.setAttribute(name,new THREE.InstancedBufferAttribute(values,a.itemSize,a.normalized));
        }
        g.setIndex(template.geometry.index);g.boundingSphere=template.geometry.boundingSphere.clone();g.boundingBox=template.geometry.boundingBox.clone();
        const mesh=new THREE.InstancedMesh(g,template.material,entries.length);
        entries.forEach(({mesh:src,index},i)=>mesh.instanceMatrix.array.set(src.instanceMatrix.array.subarray(index*16,(index+1)*16),i*16));
        mesh.instanceMatrix.needsUpdate=true;mesh.customDepthMaterial=template.customDepthMaterial;mesh.castShadow=template.castShadow;mesh.receiveShadow=template.receiveShadow;
        mesh.computeBoundingSphere();mesh.boundingSphere.radius+=3;mesh.matrixAutoUpdate=false;mesh.updateMatrix();group.add(mesh);instances+=mesh.count;
      }
      source.parent.add(group);groups.set(String(cell),group);stats.push({cell,chunks:group.children.length,instances});
    }
    const mode=key=>{for(const [name,group]of groups)group.visible=name===key;};
    window.__v6Batch={frames,mode};return {stats,originalChunks:meshes.length,originalInstances:meshes.reduce((s,m)=>s+m.count,0)};
  }`);
  const report={setup,results:[]};
  for(const pose of [[0,1.7,238,0,0.02],[0,1.7,258,0,0.02],[-215,1.7,258,0,0.02],[0,1.7,100,0,0.02]])for(const mode of ['original','120','96','64','original']){
    const result=await ev(`async()=>{
      const {frames,mode}=window.__v6Batch;mode('${mode}');window.__voronCamera.teleport(...${JSON.stringify(pose)});await frames(50);window.__voronPerf.reset();
      const gl=window.__voronGl,ctx=gl.getContext(),ext=ctx.getExtension('EXT_disjoint_timer_query_webgl2'),original=gl.render,queries=[];
      let nested=false;gl.render=function(...args){if(nested)return original.apply(this,args);nested=true;const q=ctx.createQuery();ctx.beginQuery(ext.TIME_ELAPSED_EXT,q);try{return original.apply(this,args);}finally{ctx.endQuery(ext.TIME_ELAPSED_EXT);queries.push(q);nested=false;}};
      const times=[];let last=performance.now();try{for(let i=0;i<30;i++){await frames(1);const now=performance.now();times.push(now-last);last=now;}}finally{gl.render=original;}
      for(let i=0;i<100&&queries.some(q=>!ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));i++)await new Promise(r=>setTimeout(r,50));
      const valid=!ctx.getParameter(ext.GPU_DISJOINT_EXT)&&queries.every(q=>ctx.getQueryParameter(q,ctx.QUERY_RESULT_AVAILABLE));
      const gpuMs=valid?queries.reduce((s,q)=>s+ctx.getQueryParameter(q,ctx.QUERY_RESULT)/1e6,0)/30:null;queries.forEach(q=>ctx.deleteQuery(q));times.sort((a,b)=>a-b);
      const p=window.__voronGetPerfSnapshot();return {pose:${JSON.stringify(pose)},mode:'${mode}',actual:window.__voronCamera.stats().position,median:times[15],p95:times[28],gpuMs,calls:p.drawCalls,triangles:p.triangles};
    }`);
    report.results.push(result);console.log(JSON.stringify(result));await fs.mkdir('docs/environments/case14/v6',{recursive:true});await fs.writeFile('docs/environments/case14/v6/batching.json',JSON.stringify(report,null,2));
  }
}catch(error){console.log(JSON.stringify(await client.callTool('list_console_messages',{pageSize:20})));throw error;}finally{client.close();}
