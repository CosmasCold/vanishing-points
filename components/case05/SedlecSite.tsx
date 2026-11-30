'use client';
import {useEffect,useMemo} from 'react';
import {useLoader} from '@react-three/fiber';
import * as T from 'three';
import {SEDLEC_SITE,sedlecSiteHeight} from './sedlecSurveyData';
import {buildSedlecNeighborhood} from './sedlecNeighborhood';
import ortho from '../../public/data/sedlec/orthophoto-2013.json';

type P=[number,number];
type Rect=[number,number,number,number];
/** Subtract a rectangular building footprint without leaving grid-sized ground gaps. */
function subtract(poly:P[],r:Rect):P[][] {
  let remaining=poly;const outside:P[][]=[];
  for(const[axis,value,sign]of [[0,r[0],1],[0,r[1],-1],[1,r[2],1],[1,r[3],-1]]){
    if(remaining.length<3)break;
    const a:P[]=[],b:P[]=[];
    for(let i=0;i<remaining.length;i++){
      const p=remaining[i],q=remaining[(i+1)%remaining.length],dp=(p[axis]-value)*sign,dq=(q[axis]-value)*sign;
      (dp>=0?a:b).push(p);
      if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq),v:P=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];a.push(v);b.push(v);}
    }
    if(b.length>=3)outside.push(b);remaining=a;
  }
  return outside;
}
function uv(x:number,z:number):P {
  const f=SEDLEC_SITE.frame,e=x*f.east[0]+z*f.south[0],n=x*f.east[1]+z*f.south[1];
  const lon=f.lon+e/(111320*Math.cos(f.lat*Math.PI/180)),lat=f.lat+n/111320;
  return[(lon-ortho.bbox[0])/(ortho.bbox[2]-ortho.bbox[0]),(lat-ortho.bbox[1])/(ortho.bbox[3]-ortho.bbox[1])];
}

export default function SedlecSite(){
  const source=useLoader(T.TextureLoader,'/objects/sedlec/site/orthophoto-2013.png');
  const data=useMemo(()=>{
    const map=source.clone();map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const material=new T.MeshStandardMaterial({map,color:'#ada99f',roughness:.98,side:T.DoubleSide});
    // Reduce baked aerial illumination while retaining the documented land cover.
    material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float siteLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(vec3(siteLuma),diffuseColor.rgb,.48);
      diffuseColor.rgb*=mix(1.25,.75,smoothstep(.03,.65,siteLuma));`);};
    material.customProgramCacheKey=()=> 'sedlec-survey-albedo-v1';
    const geometries:T.BufferGeometry[]=[];
    // Terrain holes sit strictly INSIDE the 1.55m masonry church walls and 0.44m
    // vestibule walls, plus the open main doorway threshold (covered cleanly by the
    // carved granite entrance sill), preventing both exterior corner sky-gaps and
    // interior dirt bleed at the west doorway.
    const holes:Rect[]=[
      [-11.70,11.50,-11.50,11.50],
      [-19.52,-11.60,-2.80,2.80],
      [-19.74,-19.20,-1.00,1.00],
    ];
    const terrain=(size:number,span:number,far:boolean)=>{
      const positions:number[]=[],uvs:number[]=[];
      const emit=(poly:P[])=>{for(let i=1;i<poly.length-1;i++)for(const p of [poly[0],poly[i+1],poly[i]]){positions.push(p[0],sedlecSiteHeight(...p),p[1]);uvs.push(...uv(...p));}};
      for(let j=0;j<size-1;j++)for(let i=0;i<size-1;i++){
        const x=i/(size-1)*span-span/2,z=j/(size-1)*span-span/2,d=span/(size-1),triangles:P[][]=[[[x,z],[x+d,z],[x,z+d]],[[x+d,z],[x+d,z+d],[x,z+d]]];
        for(const triangle of triangles){let pieces=[triangle];for(const h of far?[[-150,150,-150,150] as Rect]:holes)pieces=pieces.flatMap(p=>subtract(p,h));pieces.forEach(emit);}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();geometries.push(g);return g;
    };
    // 257x257 near terrain (1.17m cells) eliminates coarse-facet gaps along sloping
    // foundations, stairs, and paths while staying 100% manifold (zero T-junctions).
    const near=terrain(257,300,false),far=terrain(257,3600,true);
    const neighborhood=buildSedlecNeighborhood();
    const farMaterial=new T.MeshStandardMaterial({color:'#363b31',roughness:1});
    return{near,far,neighborhood,material,farMaterial,map,geometries};
  },[source]);
  useEffect(()=>()=>{data.geometries.forEach(g=>g.dispose());data.neighborhood.dispose();data.material.dispose();data.farMaterial.dispose();data.map.dispose();},[data]);
  return <group name='sedlec-surveyed-surroundings' dispose={null}>
    <mesh geometry={data.near} material={data.material} receiveShadow name='sedlec-surveyed-cemetery-ground'/>
    <mesh geometry={data.far} material={data.farMaterial} name='sedlec-surveyed-distant-terrain'/>
    {data.neighborhood.batches.map(b=><mesh key={b.finish} geometry={b.geometry} material={b.material} castShadow={b.castShadow} receiveShadow name={`sedlec-neighbour-${b.finish}`}/>)}
  </group>;
}
