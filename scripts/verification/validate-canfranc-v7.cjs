/* V7 isolated source / geometry contracts. Does NOT execute a WebGL renderer. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ts=require('typescript');
const root=path.join(__dirname,'..','..','components','case06');
const read=(name)=>fs.readFileSync(path.join(root,name),'utf8');
const assert=(v,msg)=>{if(!v)throw new Error(msg)};
class Vector3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  cross(a){const {x,y,z}=this;this.x=y*a.z-z*a.y;this.y=z*a.x-x*a.z;this.z=x*a.y-y*a.x;return this}
  dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}
}
class Vector2{constructor(x,y){this.x=x;this.y=y}}
class BufferAttribute{
  constructor(array,itemSize){this.array=Array.from(array);this.itemSize=itemSize;this.count=array.length/itemSize;}
  getX(i){return this.array[i*this.itemSize]};getY(i){return this.array[i*this.itemSize+1]};getZ(i){return this.array[i*this.itemSize+2]};
  setXYZ(i,x,y,z){this.array[i*this.itemSize]=x;this.array[i*this.itemSize+1]=y;this.array[i*this.itemSize+2]=z}
}
class BufferGeometry{
  constructor(){this.attributes={};this.index=[]};setAttribute(k,a){this.attributes[k]=a;return this};getAttribute(k){return this.attributes[k]};setIndex(i){this.index=i;return this};computeVertexNormals(){};computeBoundingSphere(){};
}
class Shape{
  constructor(){this.points=[]}
  moveTo(x,y){this.points.push([x,y])};lineTo(x,y){this.points.push([x,y])};quadraticCurveTo(x1,y1,x2,y2){this.points.push([x2,y2])};closePath(){}
}
class ExtrudeGeometry{constructor(shape,options){this.shape=shape;this.options=options;this.translation=[0,0,0];this.points=shape.points};translate(...xyz){this.translation=xyz};computeVertexNormals(){};computeBoundingSphere(){} }
class LatheGeometry{
  constructor(points,segments){this.points=points;this.segments=segments;const arr=[];for(const p of points){for(let i=0;i<=segments;i++){const a=i*Math.PI*2/segments;arr.push(p.x*Math.cos(a),p.y,p.x*Math.sin(a))}}this.attrib=new BufferAttribute(arr,3)}
  getAttribute(){return this.attrib};computeVertexNormals(){};computeBoundingSphere(){}
}
const THREE={Vector3,Vector2,BufferGeometry,Float32BufferAttribute:BufferAttribute,Shape,ExtrudeGeometry,LatheGeometry};
let planModule=null;
function execute(name,extra=''){
 const code=ts.transpileModule(read(name)+'\n'+extra,{fileName:name,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={};vm.runInNewContext(code,{exports,require:p=>{
   if(p==='three')return THREE;
   if(p==='react')return {useEffect:()=>{},useMemo:()=>{}};
   if(p==='react/jsx-runtime')return {jsx:()=>null,jsxs:()=>null};
   if(p.endsWith('canfrancSpatialPlan'))return planModule;
   if(p.endsWith('CanfrancBatchedGeometry'))return {CanfrancBatchedBoxes:()=>null,CanfrancBatchedShapes:()=>null};
   if(p.endsWith('CanfrancAtmosphere'))return {CanfrancAtmosphere:()=>null};
   if(p.endsWith('canfrancSurfaceWeathering'))return {createCanfrancSurfaceAtlas:()=>({dispose(){}}),applyCanfrancSurfaceWeathering:()=>{}};
   if(p.endsWith('canfrancRealismGeometry'))return {};
   throw Error('Unresolved test module '+p);
 }},{filename:name});return exports;
}
function geometry(g,label){
 const arr=g.attributes.position.array,idx=g.index;assert(arr.length%3===0,label+' position size');
 assert(arr.every(Number.isFinite),label+' position finite');
 assert(idx.length%3===0,label+' triangle size');
 assert(idx.every(x=>x>=0&&x<arr.length/3),label+' index bounds');
 return {vertices:arr.length/3,triangles:idx.length/3};
}
const detail=execute('canfrancRealismGeometry.ts');
const tests={};
const a=detail.createCanfrancAshlarArchivolt(.14,.32,17);
tests.archRing=geometry(a,'moulded voussoir arch');
assert(tests.archRing.triangles===17*12,'Not all voussoirs are closed six-sided solids');
let front=0, back=0, soffit=0,triDegenerate=0;
const arr=a.attributes.position.array;
for(let i=0;i<a.index.length;i+=3){
 const [i0,i1,i2]=[a.index[i],a.index[i+1],a.index[i+2]];
 const v=(n)=>[arr[n*3],arr[n*3+1],arr[n*3+2]];
 const p=v(i0),q=v(i1),r=v(i2);
 const U=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],V=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];
 const normal=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]];
 const area=Math.hypot(...normal);
 if(area<1e-9)triDegenerate++;
 if(normal[0]>.000001)front++;
 if(normal[0]<-.000001)back++;
 if(Math.abs(normal[0])<.000001)soffit++;
}
assert(triDegenerate===0,'Degenerate wedge triangles');
assert(front>0&&back>0&&soffit>0,'Missing front/back or curved reveal geometry');
tests.archRing.groups={front,back,soffit,degenerate:triDegenerate};
const rail=detail.createCanfrancRolledRail();
assert(rail.options.depth===1,'Rail missing longitudinal extrusion');
assert(Math.min(...rail.points.map(p=>p[1]))===0,'Rail base wrong');
assert(Math.max(...rail.points.map(p=>p[1]))===.157,'Rail crown elevation wrong');
assert(rail.points.some(p=>p[0]===-.027)&&rail.points.some(p=>p[0]===.027),'Rail web missing');
tests.rail={sectionPoints:rail.points.length,height:0.157,gauges:[1.668,1.668,1.668]};
const column=detail.createCanfrancCastIronStanchion();
assert(column.points[0].y===0&&column.points[column.points.length-1].y===4.75,'Column foundation or cap misplaced');
assert(Math.max(...column.points.map(p=>p.x))>.26,'Missing circular foot/base profile');
tests.column={profileStations:column.points.length,height:4.75};
const pilaster=detail.createCanfrancEngagedPilaster();
assert(pilaster.points[pilaster.points.length-1].y===3.24,'Pilaster cap not at vault spring');
tests.pilaster={profileStations:pilaster.points.length,height:3.24};
const ballast=detail.createCanfrancBallastFormation();
assert(ballast.options.depth===244&&ballast.translation[2]===-122,'Ballast length not aligned with tracks');
const profile=ballast.points;
assert(profile.some(p=>Math.abs(p[0]-11.62)<1e-6&&Math.abs(p[1]+.19)<1e-6),'Ballast inner shoulder missing');
assert(profile.some(p=>Math.abs(p[0]-27.55)<1e-6&&Math.abs(p[1]+.086)<1e-6),'Ballast outer grade missing');
tests.ballast={crossSection:profile,depth:ballast.options.depth};
const desk=detail.createCanfrancTurnedDeskLeg();
assert(desk.points[desk.points.length-1].y===.75,'Desk leg not seated beneath desk top');
tests.desk={profileStations:desk.points.length};
planModule=execute('canfrancSpatialPlan.ts');
const collide=execute('canfrancCollision.ts');
for(const z of [-8,0,8])assert(!collide.canfrancBlocked(-6.25,z),'Main entrance blocked '+z);
assert(!collide.canfrancBlocked(0,-15.91),'Records doorway sealed');
assert(collide.canfrancBlocked(4,-15.91),'Solid masonry removed');
assert(!collide.canfrancBlocked(0,7),'Customs central passage blocked');
assert(collide.canfrancBlocked(-1.8,-21),'Manifest desk clearance lost');
assert(collide.canfrancBlocked(12.38,0),'New cast canopy columns have no collision');
const walk=collide.resolveCanfrancWallCollision(-20,8,0,8);
assert(Math.abs(walk.x)<.01,'Cannot enter central hall');
const through=collide.resolveCanfrancWallCollision(-20,12.8,0,12.8);
assert(through.x<-6.5,'Can walk through solid masonry');
tests.collision={doors:3,recordDoor:true,customsRoute:true,solidWall:true,canopyColumns:true};
const stm=execute('canfrancStructuralGeometry.ts');
for(const side of [-49,49]){
 const g=stm.createCanfrancWingRoofWithDormers(side,66,13);
 tests['wingRoof'+side]=geometry(g,'roof'+side);
}
const railGeo=execute('CanfrancRailInfrastructure.tsx','export const __roof=createCanopyRoof; export const __profile=canopyRoofY;');
for(const isGlass of [false,true]) {
 const g=railGeo.__roof(isGlass),name=isGlass?'canopyGlass':'canopyMetal';
 tests[name]=geometry(g,name);
 const xyz=g.attributes.position.array;
 let maxY=-Infinity,minY=Infinity;
 for(let i=1;i<xyz.length;i+=3){maxY=Math.max(maxY,xyz[i]);minY=Math.min(minY,xyz[i])}
 assert(maxY-minY<.8,'Canopy twists several metres between ends');
}
assert(Math.abs(railGeo.__profile(12.38)-5.14)<1e-6,'Canopy-support connection moved');
const terrain=execute('CanfrancTerrain.tsx','export const __mountains=mountainsHeight;');
for(const z of [-220,-100,0,100,220])for(const side of [-1,1]) {
 const h=terrain.__mountains;
 assert(h(side*35.5,z)<.0001,'Mountain intrudes into station');
 assert(h(side*308.5,z)<.0001,'Mountain end cliff persists');
 assert(h(side*150,z)>10,'Mountain crest missing');
}
tests.terrain={boundary:'zero at +-35.5 and +-308.5',midSlopeAbove10m:true};
const arch=read('CanfrancStationArchitecture.tsx'),interior=read('CanfrancStationInterior.tsx'),railSource=read('CanfrancRailInfrastructure.tsx'),shading=read('canfrancSurfaceWeathering.ts');
for(const [s,v] of [[arch,'createCanfrancAshlarArchivolt'],[arch,'profiled-zinc-eaves-gutter-channels'],[arch,'arched-ground-door-glazing-with-real-heads'],[interior,'aged-leather-registers'],[interior,'engaged-vault-bearing-fluted-pilasters'],[interior,'historically-turned-oak-archive-desk-legs'],[railSource,'six-continuous-rolled-I-profile-rails'],[railSource,'east-turned-cast-iron-columns'],[railSource,'graded-crushed-stone-track-formation'],[shading,'canfranc-world-pbr-${surface}-v7']])
  assert(s.includes(v),'Integration contract missing: '+v);
assert(!railSource.includes('railX,-.131'),'Fake rectangular stacked running rails still installed');
assert(!interior.includes('for(let z=-25.9;z<=-16.6;z+=.41)'), 'Uniform white book cubes still installed');
assert(read('CanfrancCamera.tsx').includes('resolveCanfrancWallCollision'),'Case collision no longer mounted');
tests.integration={architecturalPieces:true,materials:true,rails:true,interior:true,collision:true};
console.log(JSON.stringify({status:'pass',tests},null,2));
