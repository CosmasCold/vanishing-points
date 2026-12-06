import { ChromeMcpClient } from './chrome-mcp.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
if (process.argv.includes('--workload')) {
 await (await import('./archive-shader-workload-replay.mjs')).runWorkload();
} else {
const sourceDir='artifacts/captures/archive-native-parameter-validation/';
const out='artifacts/captures/archive-shader-completion-validation/';mkdirSync(out,{recursive:true});
const programs=JSON.parse(readFileSync(sourceDir+'all-programs.json'));
const pairs=JSON.parse(readFileSync(sourceDir+'source-comparison.json'));
const names=[['floor','archive-repository-floor-aged-v3',':p24:s16:'],['wainscot','archive-corridor-wainscot-smoked-oak-v6',':p32:s12:'],['radiator','archive-radiator-aged-bronze-cast-iron-v1',':p24:s16:']];
const chosen=names.map(([name,key,layout])=>({name,p:programs.find(p=>p.id===pairs.find(p=>p.key.includes(key)&&p.key.includes(layout)).currentId)}));
const parse=r=>{const s=r.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n');if(r.isError)throw Error(s);const m=s.match(/```json\s*([\s\S]*?)\s*```/);return m?JSON.parse(m[1]):s};
const results=[];
for(let trial=0;trial<3;trial++)for(const item of chosen)for(const mode of(trial%2?['deferred','immediate']:['immediate','deferred'])){
 const c=new ChromeMcpClient(['--isolated','--headless','--no-usage-statistics','--no-performance-crux','--chromeArg=--disable-gpu-shader-disk-cache','--chromeArg=--disable-gpu-program-cache']);
 try{
  await c.init();parse(await c.newPage('about:blank'));
   const r=parse(await c.evaluateScript(`async()=>{
    const input=${JSON.stringify({vertex:undefined,fragment:undefined})};
    input.vertex=${JSON.stringify(item.p.vertex)};input.fragment=${JSON.stringify(item.p.fragment)};
    const mode=${JSON.stringify(mode)},canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
    const ext=gl.getExtension('KHR_parallel_shader_compile'),rExt=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=rExt?gl.getParameter(rExt.UNMASKED_RENDERER_WEBGL):null;
    const frames=[],polls=[];let running=true,last=null;
    const heartbeat=t=>{if(last!==null)frames.push({at:t,gap:t-last});last=t;if(running)requestAnimationFrame(heartbeat)};
    requestAnimationFrame(heartbeat);for(let i=0;i<3;i++)await new Promise(r=>requestAnimationFrame(r));
    const v=gl.createShader(gl.VERTEX_SHADER),f=gl.createShader(gl.FRAGMENT_SHADER),p=gl.createProgram();
    gl.shaderSource(v,input.vertex);gl.shaderSource(f,input.fragment);
    const submittedAt=performance.now();gl.compileShader(v);gl.compileShader(f);gl.attachShader(p,v);gl.attachShader(p,f);gl.bindAttribLocation(p,0,'position');gl.linkProgram(p);
    const submissionMs=performance.now()-submittedAt;let completionAt=null;
    if(mode==='deferred'&&ext){
     for(let i=0;i<3600;i++){
      const start=performance.now(),complete=gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR);polls.push({ms:performance.now()-start,complete});
      if(complete){completionAt=performance.now();break}
      await new Promise(r=>requestAnimationFrame(r));
     }
     if(completionAt===null)throw Error('Completion timeout');
    }
    const reflectAt=performance.now();
    const logs={program:gl.getProgramInfoLog(p),vertex:gl.getShaderInfoLog(v),fragment:gl.getShaderInfoLog(f)};
    const linked=gl.getProgramParameter(p,gl.LINK_STATUS),n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){const u=gl.getActiveUniform(p,i);gl.getUniformLocation(p,u.name)}
    const a=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);for(let i=0;i<a;i++){const x=gl.getActiveAttrib(p,i);gl.getAttribLocation(p,x.name)}
    const reflectionMs=performance.now()-reflectAt,completedAt=performance.now();
    gl.useProgram(p);for(let i=0;i<3;i++)await new Promise(r=>requestAnimationFrame(r));running=false;
    const relevant=frames.filter(x=>x.at>=submittedAt&&x.at<=completedAt+50).map(x=>x.gap);
    const data={renderer,extension:!!ext,mode,linked,logs,submissionMs,completionWallMs:completionAt===null?null:completionAt-submittedAt,
     totalWallMs:completedAt-submittedAt,reflectionMs,animationFrames:relevant.length,maxFrameGapMs:Math.max(...relevant),framesOver100Ms:relevant.filter(x=>x>100).length,
     pollCount:polls.length,maxPollMs:polls.length?Math.max(...polls.map(x=>x.ms)):null,blockingCpuMs:submissionMs+reflectionMs+polls.reduce((s,x)=>s+x.ms,0),frames:relevant,polls};
    gl.useProgram(null);gl.deleteProgram(p);gl.deleteShader(v);gl.deleteShader(f);gl.getExtension('WEBGL_lose_context')?.loseContext();return data;
   }`,2));
   results.push({trial,name:item.name,...r});writeFileSync(out+'replay.json',JSON.stringify(results,null,2));
   const{frames,polls,...summary}=r;console.log(trial,item.name,JSON.stringify(summary));
 }finally{c.close()}
}
}

