"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { VoronMaterials } from "./voronMaterials";

type D={p:number[];n:number[];u:number[];i:number[]}; type P=readonly[number,number,number];
const d=():D=>({p:[],n:[],u:[],i:[]});
function box(g:D,c:P,s:P){const [x,y,z]=c,[w,h,l]=s, q:P[]=[[-w/2,-h/2,-l/2],[w/2,-h/2,-l/2],[w/2,h/2,-l/2],[-w/2,h/2,-l/2],[-w/2,-h/2,l/2],[w/2,-h/2,l/2],[w/2,h/2,l/2],[-w/2,h/2,l/2]]; const f=(a:P,b:P,c:P,e:P,n:P)=>{const k=g.p.length/3;for(const v of[a,b,c,e]){g.p.push(x+v[0],y+v[1],z+v[2]);g.n.push(...n);g.u.push(v[0],v[2]);}g.i.push(k,k+1,k+2,k,k+2,k+3);};f(q[4],q[5],q[6],q[7],[0,0,1]);f(q[1],q[0],q[3],q[2],[0,0,-1]);f(q[0],q[4],q[7],q[3],[-1,0,0]);f(q[5],q[1],q[2],q[6],[1,0,0]);f(q[3],q[7],q[6],q[2],[0,1,0]);f(q[0],q[1],q[5],q[4],[0,-1,0]);}
function geo(g:D){const x=new THREE.BufferGeometry();x.setAttribute("position",new THREE.Float32BufferAttribute(g.p,3));x.setAttribute("normal",new THREE.Float32BufferAttribute(g.n,3));x.setAttribute("uv",new THREE.Float32BufferAttribute(g.u,2));x.setIndex(g.i);x.computeBoundingSphere();return x;}
function create(){const shell=d(),roof=d(),frames=d(),interior=d(),glass=d(),sign=d();
  // Reinforced brick control building: lintels, plinth, parapet and drainage are separate authored parts.
  box(shell,[154,2.35,-76],[18,.22,24]); box(shell,[145.18,2.9,-76],[.36,5.2,24]); box(shell,[162.82,2.9,-76],[.36,5.2,24]); box(shell,[154,5.35,-87.82],[18,4.7,.36]); box(shell,[154,5.35,-64.18],[18,4.7,.36]);
  box(roof,[154,5.22,-76],[19.2,.24,25.2]); box(roof,[154,5.78,-87.7],[19.3,.9,.34]); box(roof,[154,5.78,-64.3],[19.3,.9,.34]); box(roof,[144.7,5.78,-76],[.34,.9,24.4]); box(roof,[163.3,5.78,-76],[.34,.9,24.4]);
  // South elevation: four steel-framed windows and a service door with glazing bars.
  for(const z of [-84,-78,-72,-67]){box(frames,[145.02,3.15,z],[.08,1.85,2.35]);box(frames,[145.32,3.15,z],[.10,2.05,2.55]);for(const y of [2.35,3.15,3.95])box(frames,[144.86,y,z],[.14,.06,2.2]);for(const zz of [z-.75,z,z+.75])box(frames,[144.86,3.15,zz],[.14,1.85,.06]);box(glass,[144.8,3.15,z],[.04,1.58,2.0]);}
  box(frames,[154,1.45,-63.92],[2.4,2.7,.18]); box(frames,[154,2.76,-63.72],[3.0,.16,.22]); box(frames,[152.82,1.45,-63.72],[.16,2.7,.22]);box(frames,[155.18,1.45,-63.72],[.16,2.7,.22]);
  // North-facing switchgear windows and conduit routes.
  for(const x of [147.2,151.2,156.8,160.8]){box(frames,[x,3.3,-87.98],[2.3,1.7,.1]);box(glass,[x,3.3,-88.05],[1.9,1.35,.03]);box(frames,[x,3.3,-88.14],[.07,1.5,.12]);}
  for(const x of [148,151,154,157,160]) box(frames,[x,1.1,-88.18],[.06,1.6,.12]);
  // Control room, relay room, battery room and switchgear hall furniture.
  for(const z of [-84,-80,-76,-72]){box(interior,[146.1,1.45,z],[.65,2.5,2.6]);box(interior,[146.48,2.0,z],[.06,.72,2.1]);for(const zz of [z-.65,z,z+.65])box(frames,[146.53,2.05,zz],[.08,.08,.28]);}
  for(let i=0;i<7;i++){const x=147.2+i*2.1;if(Math.abs(x-155)>1.2){box(interior,[x,1.25,-85.7],[1.25,2.3,.95]);box(frames,[x,1.72,-85.18],[.85,.5,.04]);}}
  box(interior,[159.6,1.05,-69],[4.4,.12,1.1]);for(const z of [-70.7,-67.2]){for(let i=0;i<6;i++)box(interior,[158.1+i*.55,.9,z],[.3,.85,.72]);box(frames,[161.2,1.55,z],[.08,1.6,1.0]);}
  // Cable trays and a roof vent with a proper curb and louver face.
  box(frames,[154,3.25,-81],[15,.12,.48]);for(let x=147;x<=161;x+=1.4)box(frames,[x,3.55,-81],[.08,.65,.08]);box(roof,[159.4,6.18,-69],[1.6,.28,1.35]);for(let x=158.9;x<=159.9;x+=.2)box(frames,[x,6.2,-69.7],[.05,.45,.04]);
  // Weathered identification plate; it is deliberately flat and readable at close range.
  box(sign,[154,3.35,-63.72],[2.8,1.0,.035]);
  return {shell:geo(shell),roof:geo(roof),frames:geo(frames),interior:geo(interior),glass:geo(glass),sign:geo(sign)};
}

export default function VoronSubstationBuilding({materials:m}:{materials:VoronMaterials}){const g=useMemo(create,[]);useEffect(()=>()=>Object.values(g).forEach(x=>x.dispose()),[g]);return <group name="voron-substation-control-building-refined"><mesh name="substation-reinforced-shell" geometry={g.shell} material={m.brick} receiveShadow/><mesh name="substation-roof-parapet-and-flashing" geometry={g.roof} material={m.roof} castShadow receiveShadow/><mesh name="substation-window-and-door-frames" geometry={g.frames} material={m.rustyMetal} castShadow/><mesh name="substation-glazing" geometry={g.glass} material={m.glass} receiveShadow/><mesh name="substation-control-and-relay-interiors" geometry={g.interior} material={m.machineGrey} castShadow receiveShadow/><mesh name="substation-identification-plate" geometry={g.sign} material={m.paintWhite}/></group>;}
