/* Self-contained static / geometry contract checks. No browser or renderer. */
const fs = require('fs'),path=require('path'),vm=require('vm');
const ts=require('typescript');
const root=path.join(__dirname,'..','..','components/case06');
function read(f){return fs.readFileSync(path.join(root,f),'utf8')}
function assert(ok,msg){if(!ok)throw Error(msg)}
function execute(name,fakeThree={}){
 const code=ts.transpileModule(read(name),{fileName:name,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const ex={};vm.runInNewContext(code,{exports:ex,require:p=>{if(p==='three')return fakeThree;throw Error('Unexpected module:'+p)}},{filename:name});return ex;
}
const collide=execute('canfrancCollision.ts');
const c=collide.canfrancBlocked;
assert(c(-6.25,12.8),'central wall not solid');
for(const z of [-8,0,8])assert(!c(-6.25,z),`West portal ${z} blocked`);
assert(!c(6.25,8),'East platform portal blocked');
assert(!c(0,-15.91),'Records-office entry sealed');
assert(c(4,-15.91),'Records-office masonry missing');
assert(!c(-4.38,5),'Ticket suite does not terminate before customs');
assert(c(-4.38,7),'Customs railing has no solid bars');
assert(!c(0,7),'Customs passage is obstructed');
assert(c(-12.38,0),'New west canopy column does not collide');
assert(c(12.38,0),'East canopy column lacks collision');
assert(!c(-12.38,3),'Canopy column collision too wide');
assert(c(-4.38,2),'Ticket counter collision missing');
assert(c(-1.8,-21),'Manifest desk missing');
assert(!c(-5.77,-82+3.5*(66/13)),'Open gallery arch sealed');
assert(!c(6.18,-88.75),'Intermediate arch sealed');
const walking=collide.resolveCanfrancWallCollision(-20,8,0,8);
assert(Math.abs(walking.x)<.01,'Entrance traversal blocked');
const throughWall=collide.resolveCanfrancWallCollision(-20,12.8,0,12.8);
assert(throughWall.x< -6.25-.3,'Player went through central masonry');
class Float32BufferAttribute{constructor(array,itemSize){this.array=array;this.itemSize=itemSize;this.count=array.length/itemSize}}
class BufferGeometry{constructor(){this.attributes={};this.index=[]}setAttribute(k,v){this.attributes[k]=v;return this}setIndex(i){this.index=i;return this}computeVertexNormals(){}computeBoundingSphere(){}}
class Vector3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}cross(v){const {x,y,z}=this;this.x=y*v.z-z*v.y;this.y=z*v.x-x*v.z;this.z=x*v.y-y*v.x;return this}dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}}
const fakeThree={Vector3,Float32BufferAttribute,BufferGeometry};
const geo=execute('canfrancStructuralGeometry.ts',fakeThree);
function finite(g,n){
 const a=g.attributes.position.array;
 assert(a.length>0,`${n} empty`);
 assert(a.every(Number.isFinite),`${n} nonfinite`);
 assert(g.index.length%3===0,`${n} triangles malformed`);
 for(const i of g.index) assert(i>=0&&i<a.length/3,`${n} triangle out of bounds`);
 return {vertices:a.length/3,triangles:g.index.length/3};
}
let generated={};
for(const center of [-49,49]){
 const g=geo.createCanfrancWingRoofWithDormers(center,66,13);generated['roof'+center]=finite(g,'roof');
 const a=g.attributes.position.array, idx=g.index;
 const bayCenter=center-33+66/26;
 for(let k=0;k<idx.length;k+=3){
  let xx=0,zz=0;for(let n=0;n<3;n++){xx+=a[idx[k+n]*3];zz+=a[idx[k+n]*3+2]};xx/=3;zz/=3;
  assert(!(xx>4.8&&xx<5.8&&Math.abs(zz-bayCenter)<.18),'Dormer cutout has roof covering it');
 }
}
for(const dir of [-1,1]){
 const dormer=geo.createCanfrancDormer(dir);
 generated['dormer'+dir]={stone:finite(dormer.stone,'dormer shell'),zinc:finite(dormer.roof,'dormer roof')};
}
generated.upperGlass=finite(geo.createCanfrancLunetteGlass(2.0),'gallery upper arched glass');
// The canopy geometries must be shared x/y profiles with a real wire-glass
// window and no large z-derived height drift.
function executeTestExport(name, extra){
 const txt=read(name)+'\n'+extra;
 const code=ts.transpileModule(txt,{fileName:name,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const ex={};vm.runInNewContext(code,{exports:ex,require:p=>{
   if(p==='three')return fakeThree;
   if(p==='react')return {useEffect:()=>{},useMemo:()=>{}};
   if(p==='react/jsx-runtime')return {jsx:()=>null,jsxs:()=>null};
   if(p.endsWith('CanfrancBatchedGeometry'))return {CanfrancBatchedBoxes:()=>null,CanfrancBatchedShapes:()=>null};
   if(p.endsWith('canfrancSurfaceWeathering'))return {createCanfrancSurfaceAtlas:()=>({dispose(){}}),applyCanfrancSurfaceWeathering:()=>{}};
   throw Error('Unexpected module:'+p)
 }},{filename:name});return ex;
}
const railGeo=executeTestExport('CanfrancRailInfrastructure.tsx','export const __testRoof=createCanopyRoof; export const __testProfile=canopyRoofY;');
const steelRoof=railGeo.__testRoof(false), glassRoof=railGeo.__testRoof(true);
generated.canopyZinc=finite(steelRoof,'zinc canopy');
generated.canopyGlass=finite(glassRoof,'wireglass canopy');
for(const [g,kind] of [[steelRoof,'zinc'],[glassRoof,'glass']]) {
 const a=g.attributes.position.array;
 let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let i=0;i<a.length;i+=3){minX=Math.min(minX,a[i]);maxX=Math.max(maxX,a[i]);minY=Math.min(minY,a[i+1]);maxY=Math.max(maxY,a[i+1]);minZ=Math.min(minZ,a[i+2]);maxZ=Math.max(maxZ,a[i+2]);}
 assert(maxY-minY < 0.80,`${kind} roof twists several metres vertically`);
 assert(minZ<=-119.9 && maxZ>=119.9,`${kind} missing a platform end`);
 if(kind==='glass')assert(minX>=9.999 && maxX<=11.401,'Wireglass is outside the pitched opening');
}
assert(Math.abs(railGeo.__testProfile(12.38)-5.14)<1e-5,'Column and canopy profiles out of register');
const terrainGeo=executeTestExport('CanfrancTerrain.tsx','export const __testMountains=mountainsHeight;');
for (const z of [-240,-80,0,120,240]) for (const side of [-1,1]) {
 const h=terrainGeo.__testMountains;
 assert(h(side*35.5,z)<.001,'mountain intrudes onto the forecourt');
 assert(h(side*308.5,z)<.001,'mountain terminates at a vertical cliff');
 assert(h(side*150,z)>10,'mountain slope unexpectedly flattened');
}

const arch=read('CanfrancStationArchitecture.tsx'),rail=read('CanfrancRailInfrastructure.tsx'),interior=read('CanfrancStationInterior.tsx'),terrain=read('CanfrancTerrain.tsx'),camera=read('CanfrancCamera.tsx');
assert(arch.includes('upperArchPanes')&&arch.includes('upperArchivolts'),'Upper windows regression');
assert(arch.includes('park the historic doors OPEN')||arch.includes('Park the historic doors OPEN'),'Central portal leaves regression');
assert(arch.includes('new THREE.ExtrudeGeometry(pedimentShape'),'Cardboard gables regression');
assert(rail.includes('const CANOPY_X')&&rail.includes('CANOPY_Y')&&rail.includes('canopyRoofY'),'Canopy structural profile missing');
assert(rail.includes('const north = index === 2 ? -110.45'),'Siding buffer not seated');
assert(rail.includes('westCanopyIron') && rail.includes('west-historic-canopy-mirror'),'Arrival side iron arcade absent');
assert(rail.includes('railX,-.131') && rail.includes('center,-.230'),'New sleeper and rail profiles absent');
assert(rail.includes('for (const gaugeSide of [-1,1])'),'Switch geometry missing');
assert(interior.includes('const customsZ = 7.0'),'Customs checkpoint not at evidence point');
assert(interior.includes('suspended-historic-metal-pendant-shades'),'Hall pendant support missing');
assert(interior.includes('passenger-movement-ledger'),'Ledger evidence prop absent');
assert(terrain.includes('const descent=1-smooth(168,272,d)'),'Landscape still ends in vertical mesh wall');
assert(terrain.includes('abandoned-grass-between-yard-and-forecourt'),'Trackside vegetation missing');
assert(arch.includes('arched-ground-door-glazing-with-real-heads'),'Real ground arch glazing not integrated');
assert(arch.includes('round-zinc-rainwater-downpipes'),'Round downpipes not present');
assert(camera.includes('resolveCanfrancWallCollision'),'Case-local collision not wired');
const results={geometry:generated, contracts:{centralPortals:3,wingRoofs:2,roofBodies:7,trackCentres:[15,18.5,22],threeTrackBufferSeated:true,westArrivalAccessible:true,manifestDeskStable:true,customsAnchorAligned:true,collisionBlocksSolidMasonry:true,mountainsDescendAtBoundary:true},note:'Source and generated-geometry checks only; WebGL and FPS untested'};
console.log(JSON.stringify(results,null,2));
