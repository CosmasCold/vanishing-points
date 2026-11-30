"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { VoronMaterials } from "./voronMaterials";

type V3 = readonly [number, number, number];
type MeshData = { positions: number[]; normals: number[]; uvs: number[]; indices: number[] };
const empty = (): MeshData => ({ positions: [], normals: [], uvs: [], indices: [] });

function face(d: MeshData, a: V3, b: V3, c: V3, e: V3, n: V3) {
  const base = d.positions.length / 3;
  for (const p of [a, b, c, e]) { d.positions.push(...p); d.normals.push(...n); d.uvs.push(p[0] * .22, p[2] * .22); }
  d.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function cuboid(d: MeshData, center: V3, size: V3, rotation = 0) {
  const [cx, cy, cz] = center, [sx, sy, sz] = size;
  const p: V3[] = [[-sx/2,-sy/2,-sz/2],[sx/2,-sy/2,-sz/2],[sx/2,sy/2,-sz/2],[-sx/2,sy/2,-sz/2],[-sx/2,-sy/2,sz/2],[sx/2,-sy/2,sz/2],[sx/2,sy/2,sz/2],[-sx/2,sy/2,sz/2]];
  const co=Math.cos(rotation), si=Math.sin(rotation); const tr=(v: V3): V3 => [cx+v[0]*co-v[2]*si,cy+v[1],cz+v[0]*si+v[2]*co]; const q=p.map(tr);
  face(d,q[4],q[5],q[6],q[7],[0,0,1]); face(d,q[1],q[0],q[3],q[2],[0,0,-1]); face(d,q[0],q[4],q[7],q[3],[-1,0,0]); face(d,q[5],q[1],q[2],q[6],[1,0,0]); face(d,q[3],q[7],q[6],q[2],[0,1,0]); face(d,q[0],q[1],q[5],q[4],[0,-1,0]);
}

function beam(d: MeshData, a: V3, b: V3, width: number) {
  const av=new THREE.Vector3(...a), bv=new THREE.Vector3(...b), axis=bv.clone().sub(av).normalize();
  const reference=Math.abs(axis.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);
  const side=reference.clone().cross(axis).normalize(), up=axis.clone().cross(side).normalize(), mid=av.clone().add(bv).multiplyScalar(.5);
  const local=empty(); cuboid(local,[0,0,0],[width,av.distanceTo(bv),width]); const basis=new THREE.Matrix4().makeBasis(side,axis,up).setPosition(mid);
  const normalBasis=new THREE.Matrix3().set(side.x,axis.x,up.x,side.y,axis.y,up.y,side.z,axis.z,up.z);
  for(let i=0;i<local.positions.length;i+=3){const p=new THREE.Vector3(local.positions[i],local.positions[i+1],local.positions[i+2]).applyMatrix4(basis); const n=new THREE.Vector3(local.normals[i],local.normals[i+1],local.normals[i+2]).applyMatrix3(normalBasis).normalize(); d.positions.push(p.x,p.y,p.z); d.normals.push(n.x,n.y,n.z); d.uvs.push(local.uvs[(i/3)*2],local.uvs[(i/3)*2+1]);}
  const base=d.positions.length/3-local.positions.length/3; d.indices.push(...local.indices.map(i=>i+base));
}

function cylinder(d: MeshData, center: V3, radius: number, height: number, segments=16, axis:"x"|"y"|"z"="y") {
  const base=d.positions.length/3;
  for(let y=0;y<=1;y++) for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2, r=radius; const p:V3=axis==="y"?[center[0]+Math.cos(a)*r,center[1]+(y-.5)*height,center[2]+Math.sin(a)*r]:axis==="x"?[center[0]+(y-.5)*height,center[1]+Math.cos(a)*r,center[2]+Math.sin(a)*r]:[center[0]+Math.cos(a)*r,center[1]+Math.sin(a)*r,center[2]+(y-.5)*height]; const n:V3=axis==="y"?[Math.cos(a),0,Math.sin(a)]:axis==="x"?[0,Math.cos(a),Math.sin(a)]:[Math.cos(a),Math.sin(a),0]; d.positions.push(...p); d.normals.push(...n); d.uvs.push(i/segments,y);}
  for(let i=0;i<segments;i++){const n=segments+1; d.indices.push(base+i,base+i+1,base+n+i+1,base+i,base+n+i+1,base+n+i);}
}

function geometry(d: MeshData){const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(d.positions,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(d.normals,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(d.uvs,2)); g.setIndex(d.indices); g.computeBoundingSphere(); return g;}

function createYardGeometry(){
  const concrete=empty(), steel=empty(), machine=empty(), porcelain=empty(), copper=empty(), rubber=empty();
  for(const tz of [-102,-92]){
    cuboid(concrete,[178.5,.22,tz],[6.8,.44,5.8]); cuboid(concrete,[178.5,.47,tz],[5.4,.18,4.5]); cuboid(concrete,[178.5,.25,tz-2.55],[7.4,.5,.34]); cuboid(concrete,[178.5,.25,tz+2.55],[7.4,.5,.34]);
    cuboid(machine,[178.5,1.65,tz],[3.6,2.45,2.45]);
    for(const x of [176.78,180.22]) cuboid(steel,[x,1.65,tz],[.1,2.15,2.55]); for(const z of [tz-1.27,tz+1.27]) cuboid(steel,[178.5,1.65,z],[3.65,2.15,.1]);
    for(const z of [tz-.72,tz,tz+.72]) for(const side of [-1,1]){cuboid(steel,[177.25,1.62,z+side*1.45],[.16,1.82,.48]); cuboid(steel,[177.8,1.62,z+side*1.45],[.16,1.82,.48]);}
    for(const side of [-1,1]){beam(steel,[176.9,.82,tz+side*1.36],[180.1,.82,tz+side*1.36],.12); beam(steel,[176.9,2.35,tz+side*1.36],[180.1,2.35,tz+side*1.36],.12);}
    cylinder(steel,[178.5,3.32,tz-.48],.42,2.4,20,"z"); beam(steel,[177.4,2.7,tz-.48],[177.4,3.25,tz-.48],.1); cylinder(machine,[177.4,2.25,tz-.48],.22,.34,14);
    for(const p of [-.72,0,.72]) for(const side of [-1,1]){const x=178.5+side*1.1; cylinder(porcelain,[x,3.18,tz+p],.16,1.25,14); for(let r=0;r<4;r++) cylinder(porcelain,[x,2.7+r*.27,tz+p],.22-.015*r,.07,14); cylinder(copper,[x,3.88,tz+p],.045,.22,10);}
    for(const z of [tz-1.5,tz+1.5]) cylinder(steel,[177.2,.65,z],.22,.32,16,"x"); cuboid(rubber,[176.35,.09,tz+.55],[.9,.04,1.25]); cuboid(steel,[176.7,1.9,tz+1.28],[.48,.34,.04]);
  }
  for(const tz of [-102,-92]){cuboid(concrete,[185,.22,tz],[2.5,.44,4.1]); for(const p of [-.75,0,.75]){cylinder(porcelain,[185,1.28,tz+p],.18,1.55,14); cylinder(porcelain,[185,2.05,tz+p],.27,.08,14); cuboid(machine,[185,.96,tz+p],[.72,.8,.62]); beam(steel,[184.6,1.38,tz+p],[185.4,1.38,tz+p],.09); beam(copper,[185.25,2.52,tz+p],[179.6,3.85,tz+p],.045);} cuboid(steel,[186,1.05,tz+1.15],[.58,1.2,.72]); beam(steel,[186,1.65,tz+1.15],[185,2.2,tz+1.15],.08);}
  const gx=190,gz=-97; for(const z of [gz-4.2,gz+4.2]){cuboid(concrete,[gx,.25,z],[.95,.5,.95]); for(const x of [-.24,.24]){beam(steel,[gx+x,.5,z-.24],[gx+x,9.2,z-.24],.18); beam(steel,[gx+x,.5,z+.24],[gx+x,9.2,z+.24],.18);} for(let y=1.4;y<8.8;y+=1.5){beam(steel,[gx-.24,y,z-.24],[gx+.24,y+1,z+.24],.09); beam(steel,[gx+.24,y,z+.24],[gx-.24,y+1,z-.24],.09);}}
  beam(steel,[gx,9.2,gz-4.2],[gx,9.2,gz+4.2],.28); for(const p of [-2.4,0,2.4]){cylinder(porcelain,[gx-.55,8.82,gz+p],.14,1.1,16,"x"); beam(copper,[gx-.7,9.25,gz+p],[185,2.52,gz+p*.31],.024);}
  const spanXs=[gx+1.2,202,220,238]; for(let i=0;i<spanXs.length-1;i++) for(const p of [-2.4,0,2.4]){const x0=spanXs[i],x1=spanXs[i+1]; let prev:V3=[x0,8.2,gz+p]; for(let s=1;s<=8;s++){const t=s/8,next:V3=[x0+(x1-x0)*t,8.2-1.25*Math.sin(Math.PI*t),gz+p]; beam(copper,prev,next,.026); prev=next;}}
  for(const x of [164,170]){cuboid(concrete,[x,.22,-85],[.7,.44,.7]); beam(steel,[x,.5,-85],[x,4.7,-85],.18);} beam(steel,[164,4.65,-85],[178,4.65,-85],.2); for(const z of [-.3,0,.3]) beam(copper,[164,4.82,-85+z],[178,4.82,-85+z],.035);
  for(const x of [158,165,172,179]) cuboid(concrete,[x,.08,-108],[4.6,.16,.7]);
  for(const x of [169,173]) for(const z of [-106,-99,-89]){cuboid(concrete,[x,.2,z],[1.05,.4,1.05]); cuboid(steel,[x,1.1,z],[.35,1.7,.35]); for(let r=0;r<5;r++) cylinder(porcelain,[x,1.9+r*.16,z],.18,.07,14);}
  return {concrete:geometry(concrete),steel:geometry(steel),machine:geometry(machine),porcelain:geometry(porcelain),copper:geometry(copper),rubber:geometry(rubber)};
}

export default function VoronSubstationYard({materials:m}:{materials:VoronMaterials}){
  const g=useMemo(createYardGeometry,[]); useEffect(()=>()=>Object.values(g).forEach(x=>x.dispose()),[g]);
  return <group name="voron-substation-engineered-yard"><mesh name="substation-foundations-and-oil-bunds" geometry={g.concrete} material={m.crackedConcrete} receiveShadow/><mesh name="substation-rusted-gantries-radiators" geometry={g.steel} material={m.rustyMetal} castShadow receiveShadow/><mesh name="substation-transformer-tanks-breakers" geometry={g.machine} material={m.machineGreen} castShadow receiveShadow/><mesh name="substation-porcelain-bushings" geometry={g.porcelain} material={m.paintWhite} castShadow receiveShadow/><mesh name="substation-copper-conductors" geometry={g.copper} material={m.copper} castShadow/><mesh name="substation-dielectric-mats" geometry={g.rubber} material={m.rubber} receiveShadow/></group>;
}
