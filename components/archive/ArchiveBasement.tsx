"use client";

import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BASEMENT_DOORS, BASEMENT_EQUIPMENT, BASEMENT_ORIGIN, BASEMENT_ROOMS, BASEMENT_WALLS, type BasementDoor } from "@/lib/archive/archiveBasementLayout";
import { createMaterialBatches, type MaterialBatchEntry } from "./room/ArchiveMaterialBatch";
import { useRegisterInteractable } from "./room/ArchiveInteractionRegistry";
import { TraversalSurfaceLayer } from "../shared/traversal/TraversalAuthoring";
import { invalidateMovingShadowCaster, registerShadowLight } from "@/hooks/useShadowOptimization";
import { archiveAudio } from "@/lib/archive/audio/archiveAudio";
import { HALLWAY_DOOR_WIDTH, InstitutionalHallwayDoor } from "./corridor/ArchiveCorridorNetwork";
import { getSharedTexture, releaseSharedTexture } from "@/lib/sharedTextureCache";
import { applyPhysicalMaterialFinish } from "../shared/PhysicalMaterialFinish";
import { useGameStore } from "@/stores/gameStore";
import { NARRATIVE_FLAGS } from "@/data/narrativeTypes";

type V = [number,number,number];
const pendingDisposals = new WeakMap<object, ReturnType<typeof setTimeout>>();
function useOwnedResources(owner: object, dispose: () => void) {
  useEffect(() => {
    const pending = pendingDisposals.get(owner);
    if (pending) { clearTimeout(pending); pendingDisposals.delete(owner); }
    // Strict Mode replays effects with the same memoized Three objects.
    return () => { pendingDisposals.set(owner, setTimeout(() => { pendingDisposals.delete(owner); dispose(); }, 0)); };
  }, [owner]); // Resource identity, not the cleanup closure, controls ownership.
}
const BRICK = "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_";
const CONCRETE = "/textures/case03/Concrete012_2K-JPG_";
const SURFACES = BASEMENT_ROOMS.map(r=>({id:`archive:${r.id}`,minX:21.64+r.bounds[0],minZ:19.2+r.bounds[1],maxX:21.64+r.bounds[2],maxZ:19.2+r.bounds[3],minY:-12.1,maxY:-11.9,priority:6,surface:r.kind==="corridor"?"stone":"concrete",label:r.label}));

/** One reusable sign atlas; storage addresses remain legible without one shader per label. */
function makeSigns() {
  const texts=[...BASEMENT_DOORS.map(d=>d.label),"FLOW → HEATING RISER H-01","RETURN → BOILER HEADER","POTABLE WATER → W-01","DRAIN → SUMP D-01","SUPPLY AIR → A-01","MAIN DISTRIBUTION · E-01","B.20 / 001–080","B.20 / 081–160","B.20 / 161–240","B.21 / 001–016","B.21 / 017–032","B.21 / 033–048","B.22 / CAGE 01 · LOCKED","B.90 · TWO KEYS REQUIRED","MAINTENANCE / NO STORAGE","INTAKE → CLASSIFY → RETRIEVE","BOILER 01 · DUTY","BOILER 02 · STANDBY","P-01 / P-02 · DUTY / ASSIST"];
  const canvas=document.createElement("canvas"); canvas.width=1024;canvas.height=2048;
  const ctx=canvas.getContext("2d")!;
  ctx.fillStyle="#182322";ctx.fillRect(0,0,1024,2048);
  texts.forEach((t,i)=>{ const y=i*64;ctx.strokeStyle="#899589";ctx.strokeRect(5,y+5,1014,54);ctx.fillStyle="#e4d8b5";ctx.font="bold 25px monospace";ctx.textAlign="center";ctx.fillText(t.toUpperCase(),512,y+41,990); });
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:0.72,metalness:0.15});material.name="basement-enamel-signs";
  return {texts,texture,material};
}

function useBasementResources() {
  const resources=useMemo(()=>{
    const sharedOpts = (srgb: boolean) => ({
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 4,
      colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    const textures=[
      getSharedTexture(`${BRICK}diffuse_1k.jpg`, sharedOpts(true)),
      getSharedTexture(`${BRICK}nor_gl_1k.jpg`, sharedOpts(false)),
      getSharedTexture(`${BRICK}rough_1k.jpg`, sharedOpts(false)),
      getSharedTexture(`${CONCRETE}Color.jpg`, sharedOpts(true)),
      getSharedTexture(`${CONCRETE}NormalGL.jpg`, sharedOpts(false)),
      getSharedTexture(`${CONCRETE}Roughness.jpg`, sharedOpts(false)),
    ];
    const material=(name:string,color:string,roughness:number,metalness=0)=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness});m.name=`basement-${name}`;return m;};
    const materials={
      brick:new THREE.MeshStandardMaterial({map:textures[0],normalMap:textures[1],roughnessMap:textures[2],color:"#937766",normalScale:new THREE.Vector2(.55,.55)}),
      concrete:new THREE.MeshStandardMaterial({map:textures[3],normalMap:textures[4],roughnessMap:textures[5],color:"#a4aaa5",normalScale:new THREE.Vector2(.45,.45)}),
      steel:material("iron","#303c3c",.52,.72),paint:material("machine-enamel","#3f625b",.38,.32),wood:material("bench-oak","#766047",.76),
      brass:material("brass","#a38b56",.4,.72),paper:material("archive-board","#9c967e",.88),red:material("heating-flow","#753d32",.48,.45),blue:material("water-main","#3e6071",.48,.45),
      light:new THREE.MeshStandardMaterial({color:"#ffe1a2",emissive:"#ffc775",emissiveIntensity:2.5,roughness:.35}),
      indicator:new THREE.MeshStandardMaterial({color:"#8dc391",emissive:"#44875e",emissiveIntensity:1.5}),
    };
    materials.brick.name="basement-foundation-brick"; materials.concrete.name="basement-concrete";
    Object.values(materials).forEach(applyPhysicalMaterialFinish);
    return {materials,textures,signs:makeSigns(),box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,16),torus:new THREE.TorusGeometry(1,.12,6,20)};
  },[]);
  useOwnedResources(resources,()=>{Object.values(resources.materials).forEach(m=>m.dispose());resources.textures.forEach(t=>releaseSharedTexture(t));resources.signs.material.dispose();resources.signs.texture.dispose();resources.box.dispose();resources.cylinder.dispose();resources.torus.dispose();});
  return resources;
}
type Resources=ReturnType<typeof useBasementResources>;

function buildBasement(r:Resources) {
  const {materials:m}=r;
  const buckets=new Map<string,MaterialBatchEntry[]>();
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),scale=new THREE.Vector3(),pos=new THREE.Vector3();
  const temporary:THREE.BufferGeometry[]=[];
  const add=(geometry:THREE.BufferGeometry,mat:THREE.Material,p:V,s:V=[1,1,1],rotation:V=[0,0,0])=>{
    const key=`${Math.floor(p[0]/5)}:${Math.floor(p[2]/5)}`;
    let entries=buckets.get(key);if(!entries)buckets.set(key,entries=[]);
    q.setFromEuler(new THREE.Euler(...rotation));matrix.compose(pos.set(...p),q,scale.set(...s));
    entries.push({geometry,material:mat,matrix:matrix.clone()});
  };
  const box=(p:V,s:V,mat:THREE.Material=m.steel)=>add(r.box,mat,p,s);
  const pipe=(a:V,b:V,radius=.055,mat:THREE.Material=m.steel)=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const rotation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()));
    add(r.cylinder,mat,start.add(end).multiplyScalar(.5).toArray() as V,[radius,delta.length(),radius],[rotation.x,rotation.y,rotation.z]);
  };
  const ring=(p:V,radius=.16,rotation:V=[Math.PI/2,0,0],mat:THREE.Material=m.steel)=>add(r.torus,mat,p,[radius,radius,radius],rotation);
  const sign=(text:string,p:V,w=1.25,rotation=0)=>{
    const index=r.signs.texts.indexOf(text);if(index<0)return;
    const geo=new THREE.PlaneGeometry(w,w/16);const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,1-(index+1-uv.getY(i))/32);
    temporary.push(geo);add(geo,r.signs.material,p,[1,1,1],[0,rotation,0]);
  };
  // Concrete plate and individually partitioned ceilings retain conservative frustum bounds.
  for(const room of BASEMENT_ROOMS){const [a,b,c,d]=room.bounds;
    box([(a+c)/2,-.15,(b+d)/2],[c-a,.3,d-b],m.concrete);
    box([(a+c)/2,3.7,(b+d)/2],[c-a,.22,d-b],m.concrete);
    // Low masonry plinths and cast-iron beams align with the bearing partitions above.
    for(const z of [b+.25,d-.25])box([(a+c)/2,3.45,z],[c-a,.22,.16]);
  }
  // Real-world UVs on masonry, independent of the dimensions of each opening segment.
  for(const wall of BASEMENT_WALLS){
    const geo=new THREE.BoxGeometry(wall.w,wall.h,wall.d);const uv=geo.attributes.uv,normal=geo.attributes.normal,position=geo.attributes.position;
    for(let i=0;i<uv.count;i++){const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i));uv.setXY(i,(nx>.5?position.getZ(i)+wall.z:position.getX(i)+wall.x)/2,(ny>.5?position.getZ(i)+wall.z:position.getY(i)+wall.y)/2);}
    temporary.push(geo);add(geo,m[wall.material],[wall.x,wall.y,wall.z]);
  }
  // Segmental brick vault over the service spine: 2.8m spring line, 3.6m crown.
  for(let i=0;i<20;i++){
    const t=(i+.5)/20*Math.PI;
    const tangent=Math.atan2(.76*Math.cos(t),-1.72*Math.sin(t));
    const length=Math.hypot(1.72*Math.sin(t),.76*Math.cos(t))*Math.PI/20+.025;
    add(r.box,m.brick,[1.72*Math.cos(t),2.8+.76*Math.sin(t),-9.6],[length,.16,19.2],[0,0,tangent]);
  }
  for(const z of [-.55,-6,-12,-18.6])for(const x of [-10.7,-1.55,1.55,10.7]){
    box([x,1.55,z],[.34,3.1,.46],m.brick);box([x,.18,z],[.48,.36,.58],m.concrete);box([x,3.15,z],[.5,.16,.6]);
  }
  // Boiler shells, burner assemblies, bolted access plates, gauges and paired headers.
  for(const [i,x] of [-8.5,-4.8].entries()){
    box([x,.16,-16.6],[2.1,.32,2.7],m.concrete);
    add(r.cylinder,m.paint,[x,1.42,-16.6],[1,2.5,1],[Math.PI/2,0,0]);
    add(r.cylinder,m.steel,[x,1.42,-15.28],[.72,.14,.72],[Math.PI/2,0,0]);
    add(r.cylinder,m.red,[x,.94,-15.05],[.32,.5,.32],[Math.PI/2,0,0]);
    for(let j=0;j<10;j++){const t=j*Math.PI/5;box([x+.63*Math.cos(t),1.42+.63*Math.sin(t),-15.18],[.05,.05,.05],m.brass);}
    pipe([x,2.2,-17.4],[x,3.2,-17.4],.22);pipe([x,3.2,-17.4],[-10.65,3.2,-17.4],.22); // flue to existing external wall chimney
    for(const [k,z] of [-16.2,-16.7].entries()){pipe([x,2.15,z],[x,2.95,z],.075,k?m.blue:m.red);pipe([x,2.95,z],[-2.2,2.95,z],.075,k?m.blue:m.red);ring([x,2.65,z+.13],.17,[0,0,0],m.red);}
    box([x+.48,1.8,-15.2],[.38,.5,.14]);add(r.cylinder,m.paper,[x+.48,1.9,-15.1],[.11,.03,.11],[Math.PI/2,0,0]);
    box([x+.48,1.9,-15.075],[.014,.13,.01],m.red);sign(i?"BOILER 02 · STANDBY":"BOILER 01 · DUTY",[x,2.35,-15.18],1.5);
  }
  // Flow and return rise to the occupied floors at H-01; hangers every two metres.
  for(const [i,x] of [-1.15,-.85].entries()){
    pipe([-2.2,2.95,-16.2-i*.5],[x,2.95,-16.2-i*.5],.075,i?m.blue:m.red);
    pipe([x,2.95,-16.2-i*.5],[x,2.95,-.7],.075,i?m.blue:m.red);pipe([x,2.95,-.7],[x,3.7,-.7],.075,i?m.blue:m.red);
  }
  sign("FLOW → HEATING RISER H-01",[-1,2.68,-1],1.3);
  for(let z=-2;z>-18;z-=2){box([-.97,3.18,z],[.65,.04,.07]);pipe([-.97,3.18,z],[-.97,3.6,z],.018);}
  // Water tank, duty/assist pump skid and a contained floor drain.
  add(r.cylinder,m.steel,[-9.5,1.35,-10.4],[.85,2.7,.85]);ring([-9.5,.25,-10.4],.87);ring([-9.5,2.45,-10.4],.87);
  box([-9.2,.12,-7.1],[2.2,.24,1],m.concrete);
  for(const x of [-9.8,-8.7]){add(r.cylinder,m.paint,[x,.5,-7.1],[.24,.75,.24],[Math.PI/2,0,0]);pipe([x,.5,-7.5],[x,.5,-8.5],.075,m.blue);pipe([x,.5,-8.5],[-9.5,.5,-8.5],.075,m.blue);ring([x,.8,-7.7],.14,[0,0,0],m.red);}
  pipe([-9.5,.5,-8.5],[-9.5,.5,-10.4],.08,m.blue);pipe([-9.5,2.7,-10.4],[-9.5,3.3,-10.4],.08,m.blue);pipe([-9.5,3.3,-10.4],[-10.6,3.3,-10.4],.08,m.blue);pipe([-10.6,3.3,-10.4],[-10.6,3.7,-10.4],.08,m.blue);
  for(let i=0;i<14;i++)box([-7.1,.014,-11.4+i*.09],[.55,.028,.035]);
  sign("POTABLE WATER → W-01",[-9.5,2.1,-9.53],1.4);sign("P-01 / P-02 · DUTY / ASSIST",[-9.2,.75,-6.55],1.7);
  // AHU filter bank, fan housing, joined rectangular supply duct and branch diffusers.
  box([-4.3,1.1,-10.65],[3,2.2,1.6],m.paint);
  for(const x of [-5.2,-4.3,-3.4]){box([x,1.1,-9.82],[.82,1.9,.035]);for(let j=0;j<12;j++)box([x,.4+j*.11,-9.79],[.68,.025,.035],m.brass);}
  box([-4.3,2.65,-10.65],[.7,.9,.65]);box([-2.4,3.12,-10.65],[4.5,.48,.65]);box([-.2,3.12,-5.6],[.65,.48,10.1]);box([-.2,3.5,-.55],[.65,.76,.65]);
  for(const z of [-9,-5,-1]){box([-.2,2.83,z],[.8,.08,.8]);for(let j=0;j<8;j++)box([-.5+j*.085,2.77,z],[.025,.035,.65],m.brass);}
  sign("SUPPLY AIR → A-01",[-4.3,2,-9.78],1.6);
  // Main switchboard: segregated, dry room; cables run on trays into E-01 riser.
  for(const e of BASEMENT_EQUIPMENT.filter(e=>e.id.startsWith("switchgear"))){box([e.x,e.y,e.z],[e.w,e.h,e.d],m.paint);box([e.x,1.3,-1.22],[.76,2.15,.05]);box([e.x,1.95,-1.26],[.42,.25,.03],m.paper);box([e.x+.22,1.15,-1.27],[.035,.24,.06],m.brass);for(let j=0;j<3;j++)box([e.x-.17+j*.17,1.65,-1.27],[.055,.055,.04],m.indicator);pipe([e.x,2.4,-.75],[e.x,3.25,-.75],.035);}
  box([-4.3,3.25,-.75],[3.7,.08,.42]);box([-2.5,3.4,-.75],[.42,.65,.42]);sign("MAIN DISTRIBUTION · E-01",[-4.3,2.7,-1.22],2.5,Math.PI);
  // Workbench, vice, hanging tools, spare valves and janitorial equipment.
  box([-9.8,.9,-4.2],[1.2,.1,2.7],m.wood);for(const z of [-5.3,-3.1])for(const x of [-10.25,-9.35])box([x,.43,z],[.08,.86,.08]);
  box([-9.35,1.04,-3.35],[.32,.22,.28]);pipe([-9.65,1.1,-3.35],[-9.1,1.1,-3.35],.025,m.brass);
  box([-10.73,1.85,-4.2],[.06,1.25,2.8],m.wood);
  for(let j=0;j<9;j++){const z=-5.3+j*.27;pipe([-10.65,1.55,z],[-10.65,2.05,z],.02,m.brass);ring([-10.65,2.08,z],.05,[0,Math.PI/2,0]);}
  for(const z of [-5,-4.5,-4])ring([-9.8,1.03,z],.17,[Math.PI/2,0,0],m.red);
  box([-10.45,1.1,-1.25],[.7,2.2,1.2],m.paint);for(const z of [-1.6,-1.1]){pipe([-9.5,.1,z],[-9.5,1.9,z],.025,m.wood);box([-9.5,.08,z],[.35,.1,.2],m.paper);}
  add(r.cylinder,m.paint,[-8,.25,-.7],[.22,.5,.22]);
  // Intake and examination tables: drawers, task lights, records trays and blotters.
  for(const e of BASEMENT_EQUIPMENT.filter(e=>e.id.endsWith("desk")||e.id.endsWith("table"))){
    box([e.x,.94,e.z],[e.w,.08,e.d],m.wood);for(const x of [e.x-e.w/2+.15,e.x+e.w/2-.15])for(const z of [e.z-e.d/2+.1,e.z+e.d/2-.1])box([x,.45,z],[.07,.9,.07]);
    box([e.x,.995,e.z],[1,.025,.65],m.paint);for(let j=0;j<4;j++)box([e.x+.8,1.02+j*.035,e.z],[.42,.028,.3],m.paper);
    pipe([e.x-.8,.99,e.z],[e.x-.8,1.55,e.z],.025,m.brass);box([e.x-.65,1.55,e.z],[.45,.08,.22],m.paint);box([e.x-.65,1.5,e.z],[.35,.02,.16],m.light);
  }
  sign("INTAKE → CLASSIFY → RETRIEVE",[7.4,1.7,-3.78],2.8);
  // Deep repositories: clear aisles, shelf standards, archive boxes and locked lower cabinets.
  for(const [row,x] of [6,8.2,10.2].entries()){
    for(const z of [-11.75,-8.65])for(const side of [-.29,.29])box([x+side,1.3,z],[.045,2.6,.045]);
    for(let tier=0;tier<5;tier++){
      const y=.18+tier*.49;box([x,y,-10.2],[.65,.035,3.3]);
      for(let n=0;n<9;n++){
        const z=-11.55+n*.34;box([x,y+.21,z],[.55,.39,.29],m.paper);
        box([x-.282,y+.22,z],[.012,.11,.16],m.wood);box([x+.282,y+.22,z],[.012,.11,.16],m.wood);
      }
    }
    sign(["B.20 / 001–080","B.20 / 081–160","B.20 / 161–240"][row],[x,2.65,-8.53],.8);
  }
  for(const [i,x] of [6,8.2,10.2].entries()){
    box([x,.6,-14.2],[1.4,1.2,1.5],m.paint);
    for(let j=0;j<8;j++){box([x,.13+j*.135,-13.43],[1.32,.115,.035]);for(const dx of [-.38,.38])box([x+dx,.13+j*.135,-13.39],[.16,.025,.055],m.brass);}
    sign(["B.21 / 001–016","B.21 / 017–032","B.21 / 033–048"][i],[x,1.28,-13.43],1.2);
  }
  // Mesh cage is solid, locked and labelled; no climb-through gap above it.
  for(let x=5.25;x<7.2;x+=.12)box([x,1.35,-17.84],[.018,2.7,.018]);
  for(let y=.1;y<2.75;y+=.12)box([6.2,y,-17.84],[1.9,.018,.018]);
  for(const x of [5.25,7.15])box([x,1.35,-18.4],[.05,2.7,1.1]);box([6.2,2.72,-18.4],[1.9,.06,1.1]);
  for(const y of [.25,1.1,1.95]){box([6.2,y,-18.4],[1.8,.05,1]);box([6.2,y+.3,-18.4],[1.1,.55,.7],m.wood);for(const x of [5.85,6.55])box([x,y+.3,-18.03],[.06,.55,.03],m.brass);}
  sign("B.22 / CAGE 01 · LOCKED",[6.2,2.4,-17.8],1.6);
  box([9.3,1.4,-18.4],[2.3,2.8,.8],m.paint);
  // Door frames and engraved institutional room plates.
  for(const d of BASEMENT_DOORS){const rot=d.axis==="x"?0:Math.PI/2;
    if(d.id!=="basement-vault-door"){
      const frame=(along:number,y:number,w:number,h:number)=>box([d.x+(d.axis==="x"?along:0),y,d.z+(d.axis==="z"?along:0)],[d.axis==="x"?w:.42,h,d.axis==="x"?.42:w]);
      frame(-d.width/2-.035,1.23,.08,2.46);frame(d.width/2+.035,1.23,.08,2.46);frame(0,2.47,d.width+.16,.1);
      sign(d.label,[d.x+(d.axis==="z"?.235:0),2.7,d.z+(d.axis==="x"?.235:0)],Math.max(1.35,d.width),rot);
    }
    sign(d.label,[d.x-(d.axis==="z"?.235:0),2.7,d.z-(d.axis==="x"?.235:0)],Math.max(1.35,d.width),rot+Math.PI);
  }
  const fixtures:V[]=[];
  for(const room of BASEMENT_ROOMS){const [a,b,c,d]=room.bounds;fixtures.push([(a+c)/2,2.65,(b+d)/2]);}
  fixtures.push([0,2.65,-2],[0,2.65,-6],[0,2.65,-14],[2.9,2.65,-6],[2.9,2.65,-15]);
  for(const p of fixtures){box([p[0],p[1]+.3,p[2]],[.3,.08,.3]);add(r.cylinder,m.light,p,[.09,.28,.09]);for(let i=0;i<6;i++){const t=i*Math.PI/3;pipe([p[0]+.12*Math.cos(t),p[1]-.18,p[2]+.12*Math.sin(t)],[p[0]+.12*Math.cos(t),p[1]+.18,p[2]+.12*Math.sin(t)],.009);}ring([p[0],p[1]-.17,p[2]],.13);}
  const root=new THREE.Group();root.name="archive-basement-static";
  for(const [key,entries] of buckets)root.add(createMaterialBatches(entries,`basement-cell:${key}`));
  temporary.forEach(g=>g.dispose());
  return {root,fixtures};
}

function SteelDoor({door:d,open,resources:r}:{door:BasementDoor;open:boolean;resources:Resources}) {
  const root=useRef<THREE.Group>(null),leaf=useRef<THREE.Group>(null);
  useRegisterInteractable(root,d.id);
  const target=open&&!d.locked?-Math.PI*.52:0;
  useLayoutEffect(()=>{if(leaf.current)leaf.current.rotation.y=target;},[]);
  useFrame((_,dt)=>{if(!leaf.current||Math.abs(leaf.current.rotation.y-target)<.001)return;leaf.current.rotation.y=THREE.MathUtils.damp(leaf.current.rotation.y,target,9,dt);invalidateMovingShadowCaster(leaf.current);});
  const onInteract=()=>{
    const store=useGameStore.getState();
    if(d.id==="b-door-artifacts"){
      // Seeking Cage B.22 is the Act II "audit Basement B" choice.
      store.unlockNarrativeFlag(NARRATIVE_FLAGS.cageB22Opened);
      store.unlockNarrativeFlag(NARRATIVE_FLAGS.basementBAuditChosen);
    }
    if(d.id==="b-door-sealed"){
      // Dual custody: B.90 only yields to the vault key ritual.
      if(!store.narrativeTools.includes("vault-b90"))return;
      store.unlockNarrativeFlag(NARRATIVE_FLAGS.vaultB90Opened);
    }
    if(!d.locked||d.id==="b-door-sealed")window.dispatchEvent(new CustomEvent("archive:toggle-hallway-door",{detail:{label:d.key}}));
  };
  return <group ref={root} position={[d.x,0,d.z]} rotation={[0,d.axis==="x"?0:Math.PI/2,0]} userData={{interactable:d.id,onInteract,archiveSkipBatch:true}}>
    <group ref={leaf} position={[-d.width/2,0,0]}>
      <mesh geometry={r.box} material={r.materials.steel} position={[d.width/2,1.2,0]} scale={[d.width,2.4,.16]} castShadow receiveShadow />
      <mesh geometry={r.box} material={r.materials.paint} position={[d.width/2,1.2,.09]} scale={[d.width-.14,2.22,.035]} castShadow />
      {[.35,1.2,2.05].map(y=><mesh key={y} geometry={r.box} material={r.materials.brass} position={[.04,y,.12]} scale={[.12,.18,.14]} />)}
      {[.14,-.14].map(z=><group key={z} position={[d.width-.28,1.05,z]}><mesh geometry={r.torus} material={r.materials.brass} scale={.18} /><mesh geometry={r.box} material={r.materials.brass} scale={[.3,.025,.035]} /></group>)}
      {d.locked&&[.6,1.7].map(y=><mesh key={y} geometry={r.box} material={r.materials.steel} position={[d.width/2,y,-.16]} scale={[d.width+.1,.12,.12]} />)}
    </group>
  </group>;
}

/**
 * Standing at the MAIN DISTRIBUTION · E-01 switchboard in B.04 engages the
 * old feed (Prologue beat behind PR-01). The switchboard geometry is part
 * of the batched static mesh, so the trigger is proximity, not raycast.
 */
const SWITCHBOARD_WORLD = { x: BASEMENT_ORIGIN.x - 4.3, z: BASEMENT_ORIGIN.z - 1.22 } as const;
function SwitchboardEngagementTrigger() {
  const triggered=useRef(false);
  useFrame(({camera})=>{
    if(triggered.current)return;
    const dx=camera.position.x-SWITCHBOARD_WORLD.x;
    const dz=camera.position.z-SWITCHBOARD_WORLD.z;
    const dy=camera.position.y-BASEMENT_ORIGIN.elevation;
    if(Math.hypot(dx,dz)<2.6&&dy>-0.5&&dy<3.5){
      triggered.current=true;
      useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.switchboardE01Engaged);
    }
  });
  return null;
}

function BasementContent({openDoors}:{openDoors:ReadonlySet<string>}) {
  const resources=useBasementResources();
  const built=useMemo(()=>buildBasement(resources),[resources]);
  // Static buffers are owned by this floor; shared source textures stay cached.
  useOwnedResources(built,()=>{built.root.traverse(o=>{if(o instanceof THREE.BatchedMesh)o.dispose();});});
  return <group position={[BASEMENT_ORIGIN.x,-12,BASEMENT_ORIGIN.z]} name="archive-basement-content">
    <TraversalSurfaceLayer regions={SURFACES}/>
    <SwitchboardEngagementTrigger/>
    <primitive object={built.root}/>
    {BASEMENT_DOORS.map(d=> d.id==="basement-vault-door" ? (
      <group key={d.id} position={[d.x,0,d.z]} scale={[d.width/HALLWAY_DOOR_WIDTH,1,1]}>
        <InstitutionalHallwayDoor position={[0,0,0]} doorKey={d.key}/>
      </group>
    ) : (
      <SteelDoor key={d.id} door={d} open={openDoors.has(d.key)} resources={resources}/>
    ))}
    <BasementLights fixtures={built.fixtures}/>
  </group>;
}

/** Mount with the Archive so shaders and static batches warm up during boot;
 * ArchiveZoneCulling controls visibility without unmounting resources. */
export default function ArchiveBasement({openDoors}:{openDoors:ReadonlySet<string>}) {
  return <Suspense fallback={null}><BasementContent openDoors={openDoors}/></Suspense>;
}

/** Stationary basement practicals: 4 fixed shadow-casting spots on the main concourse/plant/vault
 * and fixed shadowless room fills. Eliminates nearest-light slot reassignment, color flipping,
 * and mid-walk shader/shadow invalidation. */
const BASEMENT_SHADOW_FIXTURE_INDICES = new Set([0, 1, 7, 10]);

function BasementLights({fixtures}:{fixtures:V[]}) {
  const shadowRefs=useRef<(THREE.SpotLight|null)[]>([]);
  const elapsed=useRef(0);
  const targets=useMemo(()=>fixtures.map(p=>{const t=new THREE.Object3D();t.position.set(p[0],0,p[2]);return t;}),[fixtures]);
  useEffect(()=>{
    const cleanups=shadowRefs.current.flatMap(light=>light?[registerShadowLight(light,"basement")]:[]);
    return ()=>cleanups.forEach(dispose=>dispose());
  },[]);
  useEffect(()=>()=>archiveAudio.stopBasement(),[]);
  useFrame(({camera},dt)=>{
    elapsed.current+=dt;if(elapsed.current<.2)return;elapsed.current=0;
    archiveAudio.updateBasementListener(camera.position.x,camera.position.y,camera.position.z);
  });
  let shadowSlot=0;
  return <group name="basement-local-lights">{fixtures.map((p,i)=>{
    const isShadow=BASEMENT_SHADOW_FIXTURE_INDICES.has(i);
    const color=i===7||i===9?"#bed0cd":"#edcf9d";
    if(isShadow){
      const slot=shadowSlot++;
      return <group key={i}>
        <primitive object={targets[i]}/>
        <spotLight
          ref={o=>{shadowRefs.current[slot]=o;}}
          position={p}
          target={targets[i]}
          color={color}
          intensity={18}
          distance={7.5}
          decay={2}
          angle={1.15}
          penumbra={.65}
          castShadow
          shadow-mapSize={[512,512]}
          shadow-normalBias={.025}
          shadow-bias={-.00015}
          shadow-camera-near={.16}
        />
      </group>;
    }
    return <pointLight key={i} position={p} color={color} intensity={11} distance={6.8} decay={2} castShadow={false}/>;
  })}</group>;
}
