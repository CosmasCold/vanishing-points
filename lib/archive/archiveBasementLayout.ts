import type { TerrainCollider } from "../../components/shared/terrainCollision";
import { INVESTIGATOR_BODY } from "../physics/traversalStandard";

/** Basement geometry, physical bounds and catalogue addresses share this authority. */
export const BASEMENT_ORIGIN = { x: 21.64, z: 19.2, elevation: -12 } as const;
export const BASEMENT_HEIGHT = 3.65;
export type BasementBounds = readonly [number, number, number, number];
export const BASEMENT_BOUNDS: BasementBounds = [-11, -19.2, 11, 0];
export interface BasementRoom { id: string; label: string; bounds: BasementBounds; kind: string; restricted?: boolean }
export const BASEMENT_ROOMS: readonly BasementRoom[] = [
  { id: "basement-b-portal", label: "B.00 · Service concourse", bounds: [-1.8,-19.2,1.8,0], kind: "corridor" },
  { id: "b-boiler", label: "B.01 · Heating plant", bounds: [-11,-19.2,-1.8,-12], kind: "boiler" },
  { id: "b-water", label: "B.02 · Water & drainage", bounds: [-11,-12,-6.4,-6], kind: "water" },
  { id: "b-air", label: "B.03 · Ventilation plant", bounds: [-6.4,-12,-1.8,-6], kind: "air" },
  { id: "b-electric", label: "B.04 · Electrical distribution", bounds: [-6.4,-6,-1.8,0], kind: "electric" },
  { id: "b-workshop", label: "B.05 · Maintenance workshop", bounds: [-11,-6,-6.4,-2.4], kind: "workshop" },
  { id: "b-janitor", label: "B.06 · Janitorial store", bounds: [-11,-2.4,-6.4,0], kind: "janitor" },
  { id: "b-intake", label: "B.10 · Secure intake & retrieval", bounds: [1.8,-4,11,0], kind: "intake" },
  { id: "b-vault-aisle", label: "B.11 · Vault access gallery", bounds: [1.8,-19.2,4,-4], kind: "corridor" },
  { id: "b-examination", label: "B.12 · Restricted examination", bounds: [4,-8,11,-4], kind: "examination" },
  { id: "b-documents", label: "B.20 · Document repository", bounds: [4,-12.4,11,-8], kind: "documents" },
  { id: "b-maps", label: "B.21 · Oversize & cartographic store", bounds: [4,-15.8,11,-12.4], kind: "maps" },
  { id: "b-artifacts", label: "B.22 · Historical collections", bounds: [4,-19.2,7.5,-15.8], kind: "artifacts" },
  { id: "b-sealed", label: "B.90 · Sealed repository", bounds: [7.5,-19.2,11,-15.8], kind: "sealed", restricted: true },
];
export interface BasementDoor { id: string; key: string; label: string; x: number; z: number; axis: "x" | "z"; width: number; from: string; to: string; locked?: boolean }
function door(id: string, label: string, x: number, z: number, axis: "x"|"z", from: string, to: string, width = 1.3, locked = false): BasementDoor {
  return { id, key: id, label, x,z,axis,from,to,width,locked };
}
export const BASEMENT_DOORS: readonly BasementDoor[] = [
  door("basement-vault-door", "Basement B · Service entrance",0,0,"x","stair-landing-basement-b","basement-b-portal",1.3),
  door("b-door-boiler","B.01 · Heating plant",-1.8,-14,"z","basement-b-portal","b-boiler",1.6),
  door("b-door-air","B.03 · Ventilation",-1.8,-9,"z","basement-b-portal","b-air",1.4),
  door("b-door-water","B.02 · Water supply",-6.4,-9,"z","b-air","b-water",1.4),
  door("b-door-electric","B.04 · Electrical",-1.8,-3,"z","basement-b-portal","b-electric"),
  door("b-door-workshop","B.05 · Workshop",-6.4,-4.4,"z","b-electric","b-workshop"),
  door("b-door-janitor","B.06 · Maintenance store",-8.5,-2.4,"x","b-workshop","b-janitor"),
  door("b-door-intake","B.10 · Secure vestibule",1.8,-2,"z","basement-b-portal","b-intake",1.4),
  door("b-door-vault","B.11 · Archival vault",2.9,-4,"x","b-intake","b-vault-aisle",1.4),
  door("b-door-examination","B.12 · Examination",4,-6,"z","b-vault-aisle","b-examination"),
  door("b-door-documents","B.20 · Repository 001–240",4,-10,"z","b-vault-aisle","b-documents",1.4),
  door("b-door-maps","B.21 · Map cases 001–048",4,-14,"z","b-vault-aisle","b-maps",1.4),
  door("b-door-artifacts","B.22 · Historical collections",4,-17.5,"z","b-vault-aisle","b-artifacts"),
  door("b-door-sealed","B.90 · Sealed · dual custody",7.5,-17.5,"z","b-artifacts","b-sealed",1.4,true),
];
export interface BasementSolid { id: string; x: number; y: number; z: number; w: number; h: number; d: number; material: "brick"|"concrete"|"steel"|"paint"|"wood"; room: string }
const walls: BasementSolid[] = [];
// Split all coincident room edges into unique intervals, then subtract door openings.
const edges = new Map<string,{ axis: "x"|"z"; line: number; intervals: [number,number][] }>();
for (const r of BASEMENT_ROOMS) {
  const [x0,z0,x1,z1] = r.bounds;
  for (const [axis,line,a,b] of [["x",z0,x0,x1],["x",z1,x0,x1],["z",x0,z0,z1],["z",x1,z0,z1]] as const) {
    const key = `${axis}:${line}`;
    const edge = edges.get(key) ?? { axis,line,intervals: [] };
    edge.intervals.push([a,b]); edges.set(key,edge);
  }
}
for (const [key,e] of edges) {
  const cuts = [...new Set(e.intervals.flat())].sort((a,b)=>a-b);
  for (let i=0;i<cuts.length-1;i++) {
    const a=cuts[i], b=cuts[i+1];
    if (!e.intervals.some(([l,h])=>l<=a && h>=b)) continue;
    const openings=BASEMENT_DOORS.filter(d=>d.axis===e.axis && (e.axis==="x"?d.z:d.x)===e.line && (e.axis==="x"?d.x:d.z)>a && (e.axis==="x"?d.x:d.z)<b);
    let start=a;
    const add=(lo:number,hi:number,y=BASEMENT_HEIGHT/2,h=BASEMENT_HEIGHT)=>{
      if(hi-lo<0.001)return;
      walls.push({id:`wall:${key}:${lo}:${y}`,x:e.axis==="x"?(lo+hi)/2:e.line,z:e.axis==="x"?e.line:(lo+hi)/2,y,w:e.axis==="x"?hi-lo:0.36,d:e.axis==="x"?0.36:hi-lo,h,material:e.line===-11||e.line===11||e.line===-19.2?"brick":"concrete",room:"shell"});
    };
    for(const d of openings.sort((p,q)=>(e.axis==="x"?p.x-q.x:p.z-q.z))){
      const c=e.axis==="x"?d.x:d.z;
      add(start,c-d.width/2); add(c-d.width/2,c+d.width/2,(2.45+BASEMENT_HEIGHT)/2,BASEMENT_HEIGHT-2.45); start=c+d.width/2;
    }
    add(start,b);
  }
}
// The north edge (local z = 0) faces the stairwell shaft. Seat those partitions
// fully inside the storey so they meet the landing threshold flush instead of
// protruding 0.18 m across it.
for (const wall of walls) {
  if (wall.z === 0) wall.z = -wall.d / 2;
}
export const BASEMENT_WALLS: readonly BasementSolid[] = walls;
export const BASEMENT_EQUIPMENT: readonly BasementSolid[] = [
  ...[-8.5,-4.8].map((x,i)=>({id:`boiler-${i}`,x,y:1.25,z:-16.6,w:2.1,h:2.5,d:2.7,material:"paint" as const,room:"b-boiler"})),
  {id:"water-tank",x:-9.5,y:1.35,z:-10.4,w:1.7,h:2.7,d:1.7,material:"steel",room:"b-water"},
  {id:"pump-skid",x:-9.2,y:0.38,z:-7.1,w:2.2,h:0.76,d:1,material:"paint",room:"b-water"},
  {id:"air-handler",x:-4.3,y:1.1,z:-10.65,w:3,h:2.2,d:1.6,material:"paint",room:"b-air"},
  ...[-5.5,-4.5,-3.5].map((x,i)=>({id:`switchgear-${i}`,x,y:1.2,z:-0.75,w:0.9,h:2.4,d:0.9,material:"paint" as const,room:"b-electric"})),
  {id:"workbench",x:-9.8,y:0.47,z:-4.2,w:1.2,h:0.94,d:2.7,material:"wood",room:"b-workshop"},
  {id:"janitor-locker",x:-10.45,y:1.1,z:-1.25,w:0.7,h:2.2,d:1.2,material:"paint",room:"b-janitor"},
  {id:"intake-desk",x:7.4,y:0.48,z:-2.7,w:3.4,h:0.96,d:1.1,material:"wood",room:"b-intake"},
  {id:"examination-table",x:7.7,y:0.48,z:-6,w:2.5,h:0.96,d:1.4,material:"wood",room:"b-examination"},
  ...[6,8.2,10.2].map((x,i)=>({id:`repository-row-${i}`,x,y:1.3,z:-10.2,w:0.65,h:2.6,d:3.3,material:"steel" as const,room:"b-documents"})),
  ...[6,8.2,10.2].map((x,i)=>({id:`map-case-${i}`,x,y:0.6,z:-14.2,w:1.4,h:1.2,d:1.5,material:"paint" as const,room:"b-maps"})),
  {id:"artifact-cage",x:6.2,y:1.35,z:-18.4,w:1.9,h:2.7,d:1.1,material:"steel",room:"b-artifacts"},
  {id:"sealed-cabinets",x:9.3,y:1.4,z:-18.4,w:2.3,h:2.8,d:0.8,material:"steel",room:"b-sealed"},
];
export function basementCollider(s: BasementSolid): TerrainCollider {
  return {minX:BASEMENT_ORIGIN.x+s.x-s.w/2,maxX:BASEMENT_ORIGIN.x+s.x+s.w/2,minZ:BASEMENT_ORIGIN.z+s.z-s.d/2,maxZ:BASEMENT_ORIGIN.z+s.z+s.d/2,minY:-12+s.y-s.h/2,maxY:-12+s.y+s.h/2,surface:s.material==="wood"?"timber":s.material==="brick"?"stone":s.material==="concrete"?"concrete":"metal"};
}
export const BASEMENT_STATIC_COLLIDERS = [...BASEMENT_WALLS,...BASEMENT_EQUIPMENT].map(basementCollider);
export function basementDoorCollider(d: BasementDoor): TerrainCollider {
  return basementCollider({id:d.id,x:d.x,z:d.z,y:1.225,w:d.axis==="x"?d.width:0.22,d:d.axis==="x"?0.22:d.width,h:2.45,room:"door",material:"steel"});
}
export function isArchiveBasementPosition(x:number,z:number,margin=0):boolean {
  return x>=10.64-margin && x<=32.64+margin && z>=-margin && z<=19.2+margin;
}
export function basementBlocked(x:number,z:number,openDoors:ReadonlySet<string>,radius=0.28,feetY=-12,sealedUnlocked=false):boolean {
  const hits=(c:TerrainCollider)=> feetY<(c.maxY??Infinity) && feetY+INVESTIGATOR_BODY.height>(c.minY??-Infinity) && x>c.minX-radius && x<c.maxX+radius && z>c.minZ-radius && z<c.maxZ+radius;
  // Locked doors stay solid even with a forged open-door state; B.90 yields
  // only when the caller proves the vault-b90 tool is held (sealedUnlocked).
  return BASEMENT_STATIC_COLLIDERS.some(hits) || BASEMENT_DOORS.some(d=>hits(basementDoorCollider(d)) && (d.locked ? !(d.id==="b-door-sealed" && sealedUnlocked && openDoors.has(d.key)) : !openDoors.has(d.key)));
}
/** Geometry resolution only: gait, stepping and traversal remain shared. */
export function resolveArchiveBasementMovement({current,next,openDoors,radius=0.28,sealedUnlocked=false}:{current:{x:number;z:number};next:{x:number;z:number};openDoors:ReadonlySet<string>;radius?:number;sealedUnlocked?:boolean}) {
  if(!isArchiveBasementPosition(current.x,current.z,radius+0.2)&&!isArchiveBasementPosition(next.x,next.z,radius+0.2))return undefined;
  if(current.z>=19.2 && next.z>current.z)return undefined;
  let x=current.x,z=current.z;
  const count=Math.max(1,Math.ceil(Math.hypot(next.x-x,next.z-z)/0.1));
  const dx=(next.x-x)/count,dz=(next.z-z)/count;
  for(let i=0;i<count;i++) {
    if(!basementBlocked(x+dx,z,openDoors,radius,-12,sealedUnlocked))x+=dx;
    if(!basementBlocked(x,z+dz,openDoors,radius,-12,sealedUnlocked))z+=dz;
  }
  return {x,z};
}
