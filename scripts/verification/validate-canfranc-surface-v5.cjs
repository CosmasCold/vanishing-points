/* Checks shader assembly and deterministic surface generation without WebGL. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ts=require('typescript');
class DataTexture {
 constructor(data,width,height,format) {this.image={data,width,height};this.format=format}
 dispose() {this.disposed=true}
}
class MeshStandardMaterial {constructor(opts={}){Object.assign(this,opts)}}
const THREE={DataTexture,MeshStandardMaterial,RGBAFormat:1023,RepeatWrapping:1000,LinearFilter:1001,LinearMipmapLinearFilter:1002};
const p=path.join(__dirname,'..','..','components','case06','canfrancSurfaceWeathering.ts');
const code=ts.transpileModule(fs.readFileSync(p,'utf8'),{fileName:p,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const ex={}; vm.runInNewContext(code,{exports:ex,require:p=>{if(p==='three')return THREE;throw Error(p)}},{filename:p});
const tex=ex.createCanfrancSurfaceAtlas();
function assert(v,m){if(!v)throw Error(m)}
assert(tex.image.width===256&&tex.image.height===256,'Wrong atlas dimensions');
assert(tex.image.data.length===256*256*4,'Wrong atlas buffer size');
let mn=Infinity,mx=-Infinity, sum=0;
for(let i=0;i<tex.image.data.length;i+=4){
 mn=Math.min(mn,tex.image.data[i]);mx=Math.max(mx,tex.image.data[i]);sum+=tex.image.data[i];
 assert(tex.image.data[i+3]===255,'Invalid alpha');
}
assert(mx-mn>80,'No useful texture dynamic range');
const formats=['masonry','foundation','cutstone','slate','zinc','platform','soil','asphalt','plaster','terrazzo','timber'];
const results=[];
for(const surface of formats){
 const mat=new MeshStandardMaterial({roughness:.92});
 ex.applyCanfrancSurfaceWeathering(mat,tex,surface);
 const shader={vertexShader:'#include <begin_vertex>\n#include <worldpos_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>',uniforms:{}};
 mat.onBeforeCompile(shader);
 assert(shader.uniforms.canfrancAtlas.value===tex,'Atlas uniform not bound '+surface);
 assert(shader.vertexShader.includes('instanceMatrix * canLocalPosition'),'Instanced world position absent '+surface);
 assert(shader.fragmentShader.includes('canSurfNormal'),'Triplanar normal absent '+surface);
 assert(shader.fragmentShader.includes('canMicroRough'),'Roughness variation absent '+surface);
 assert(shader.fragmentShader.includes('texture2D(canfrancAtlas'),'No sampling '+surface);
 const braces=(s)=>[...s].reduce((n,c)=>n+(c==='{')-(c==='}'),0);
 assert(braces(shader.vertexShader)===0&&braces(shader.fragmentShader)===0,'Shader braces unbalanced '+surface);
 assert(mat.customProgramCacheKey().includes(surface),'Non-unique shader variant '+surface);
 results.push({surface,fragmentChars:shader.fragmentShader.length});
}
// Determinism in GPU data, independent of mount sequence / post-processing.
const other=ex.createCanfrancSurfaceAtlas();
assert(Buffer.from(tex.image.data).equals(Buffer.from(other.image.data)),'Atlas not deterministic');
console.log(JSON.stringify({atlas:{size:256,min:mn,max:mx,mean:+(sum/(256*256)).toFixed(2),alphaOpaque:true,deterministic:true},shaderVariants:results,note:'Shader source assembly only; GPU/WebGL compile not performed'},null,2));
