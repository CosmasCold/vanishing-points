'use client';
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useGLTF} from '@react-three/drei';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SEDLEC_TREES} from './sedlecVegetationData';
import {SEDLEC_GRAVES} from './sedlecGraveLayout';
import {sedlecSiteHeight} from './sedlecSurveyData';

/** Reuse the project's detailed broadleaf canopy, plus one instanced draw call of
 * grounded foundation-edge & cemetery grass tufts rooted strictly beneath terrain grade. */
export default function SedlecVegetation(){
  const source=useGLTF('/objects/case03/lod/tree_small_02_medium.glb');
  const refs=useRef<(T.InstancedMesh|null)[]>([]);
  const tuftRef=useRef<T.InstancedMesh|null>(null);

  const built=useMemo(()=>{
    source.scene.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(source.scene),size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
    const diameter=Math.max(size.x,size.z),normalise=new T.Matrix4().makeScale(1/diameter,1/size.y,1/diameter)
      .multiply(new T.Matrix4().makeTranslation(-centre.x,-bounds.min.y,-centre.z));
    const materials=new Map<T.Material,T.MeshStandardMaterial>(),textures=new Map<T.Texture,T.Texture>();
    const batches:{geometry:T.BufferGeometry;material:T.MeshStandardMaterial|T.MeshStandardMaterial[]}[]=[];
    const ownMaterial=(original:T.Material)=>{
      let m=materials.get(original);if(m)return m;
      m=original.clone() as T.MeshStandardMaterial;
      for(const slot of ['map','normalMap','roughnessMap','aoMap','alphaMap','metalnessMap'] as const){
        const t=m[slot];if(!t)continue;
        if(!textures.has(t)){const clone=t.clone();clone.needsUpdate=true;textures.set(t,clone);}
        m[slot]=textures.get(t)!;
      }
      m.roughness=Math.max(.82,m.roughness);m.metalness=0;
      if(m.alphaMap||m.alphaTest>0||m.transparent){m.alphaTest=Math.max(.15,m.alphaTest);m.transparent=false;m.depthWrite=true;m.side=T.DoubleSide;}
      materials.set(original,m);return m;
    };
    source.scene.traverse(node=>{
      if(!(node instanceof T.Mesh))return;
      const geometry=node.geometry.clone();geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(normalise,node.matrixWorld));
      const material=Array.isArray(node.material)?node.material.map(ownMaterial):ownMaterial(node.material);
      batches.push({geometry,material});
    });

    // Multi-blade organic grass clump geometry (7 curved tapered blades rooted at Y=-0.03)
    const blades:T.BufferGeometry[]=[];
    for(let b=0;b<7;b++){
      const ang=(b/7)*Math.PI*2+(b%2)*0.25;
      const h=0.14+(b%3)*0.045,w=0.022,tilt=0.18+(b%3)*0.10;
      const bg=new T.ConeGeometry(w,h,3,1);
      bg.scale(1,1,0.35);
      bg.translate(0,h/2-0.025,0);
      bg.rotateZ(tilt);
      bg.rotateY(ang);
      bg.translate(Math.cos(ang)*0.035,0,Math.sin(ang)*0.035);
      const flat=bg.index?bg.toNonIndexed():bg;
      if(flat!==bg)bg.dispose();
      blades.push(flat);
    }
    const tuftGeom=mergeGeometries(blades);
    blades.forEach(g=>g.dispose());
    const tuftMat=new T.MeshStandardMaterial({color:'#4c593e',roughness:.96});

    // Deterministic tuft placements along foundation apron edges & grave perimeter corners
    let seed=201305;
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    const tufts:{x:number;y:number;z:number;s:number;ry:number;tint:number}[]=[];
    const addTuft=(x:number,z:number,scale=1)=>{
      tufts.push({
        x,y:sedlecSiteHeight(x,z),z,
        s:scale*(0.75+rand()*0.55),
        ry:rand()*Math.PI*2,
        tint:0.82+rand()*0.30,
      });
    };
    // Subtle foundation-joint & gravel-edge grass tufts around church & stair flanks
    for(let x=-12.2;x<=11.8;x+=1.85){
      if(rand()>0.35)addTuft(x+(rand()-0.5)*0.4,-12.52-(rand()*0.15),0.9);
      if(rand()>0.35)addTuft(x+(rand()-0.5)*0.4,12.52+(rand()*0.15),0.9);
    }
    for(let z=-11.6;z<=11.6;z+=1.9){
      if(rand()>0.35)addTuft(12.68+(rand()*0.18),z+(rand()-0.5)*0.4,0.9);
    }
    for(const side of [-1,1]){
      for(let x=-19.2;x<=-12.4;x+=1.4){
        if(rand()>0.30)addTuft(x+(rand()-0.5)*0.3,side*(6.05+rand()*0.25),0.85);
      }
      for(let z=5.8;z<=11.8;z+=1.5){
        if(rand()>0.35)addTuft(-12.78-rand()*0.2,side*z,0.85);
      }
    }
    // Natural grass tufts tucked against grave foundation kerbs
    for(const g of SEDLEC_GRAVES){
      const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
      for(const [u,v] of [[-g.width/2-0.12,-g.length/2-0.08],[g.width/2+0.12,g.length/2+0.08]]){
        if(rand()>0.35)addTuft(g.x+c*u+s*v,g.z-s*u+c*v,1.0);
      }
    }

    // Natural grass tufts tucked along the cemetery perimeter walls & gate flanking borders
    for(const z of [-6.5,-4.5,-2.9,2.9,4.5,6.5]){
      addTuft(-31.2,z,1.35);
      addTuft(-32.8,z,1.25);
    }

    return{batches,materials:[...materials.values()],textures:[...textures.values()],tuftGeom,tuftMat,tufts};
  },[source]);

  useLayoutEffect(()=>{
    refs.current.forEach(mesh=>{
      if(!mesh)return;
      SEDLEC_TREES.forEach((tree,i)=>mesh.setMatrixAt(i,new T.Matrix4().compose(
        new T.Vector3(tree.x,sedlecSiteHeight(tree.x,tree.z)-0.08,tree.z),
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),i*1.7),
        new T.Vector3(tree.radius*2,tree.height,tree.radius*2))));
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
    });
    const tm=tuftRef.current;
    if(tm){
      const col=new T.Color();
      built.tufts.forEach((t,i)=>{
        tm.setMatrixAt(i,new T.Matrix4().compose(
          new T.Vector3(t.x,t.y,t.z),
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),t.ry),
          new T.Vector3(t.s,t.s,t.s),
        ));
        col.setRGB(t.tint*0.95,t.tint,t.tint*0.86);
        tm.setColorAt(i,col);
      });
      tm.instanceMatrix.needsUpdate=true;
      if(tm.instanceColor)tm.instanceColor.needsUpdate=true;
      tm.computeBoundingSphere();
    }
    const mounted=refs.current.filter((mesh):mesh is T.InstancedMesh=>Boolean(mesh));
    return()=>{mounted.forEach(mesh=>mesh.dispose());tm?.dispose();};
  },[built]);

  useEffect(()=>()=>{
    built.batches.forEach(b=>b.geometry.dispose());
    built.materials.forEach(m=>m.dispose());
    built.textures.forEach(t=>t.dispose());
    built.tuftGeom.dispose();
    built.tuftMat.dispose();
  },[built]);

  return <group name='sedlec-2013-orthophoto-broadleaf-trees' dispose={null}>
    {built.batches.map((b,i)=><instancedMesh
      key={i} ref={m=>{refs.current[i]=m;}} args={[b.geometry,b.material,SEDLEC_TREES.length]} castShadow receiveShadow dispose={null}/>)}
    <instancedMesh ref={tuftRef} args={[built.tuftGeom,built.tuftMat,built.tufts.length]} receiveShadow dispose={null} name='sedlec-foundation-grass-tufts'/>
  </group>;
}
