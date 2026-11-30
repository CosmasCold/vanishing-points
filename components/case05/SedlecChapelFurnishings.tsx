'use client';

import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PYRAMIDS} from './sedlecLayout';
import {buildBaroqueCrucifix,buildBaroqueSaint,buildTrumpetingCherub,type SculptureFinish} from './sedlecSculptures';
import {buildSedlecPeriodFurnishings} from './sedlecPeriodFurnishings';

type Finish='oak'|'gilt'|'marble'|'stone'|'plinth'|'sculpture'|'cloth'|'iron'|'polychrome'|'upholstery'|'cord';

/** Authored from the 2008 upper-chapel photograph (Ivan Grisa, Hrady.cz),
 * parish interior photographs 6/7, and Commons' lower altar photographs.
 * Refined architectural pass: proper Baroque marble altar entablature/pediment,
 * seated Gothic retable pinnacles, carved saint sculptures on stone pedestals,
 * solid tapered marbled obelisk shafts with gilded urn finials, pyramid stone
 * base curbs, wall consoles for all six wall bone installations, and clean
 * zero-overlap memorial ledger borders.
 */
export default function SedlecChapelFurnishings(){
  const upperRef=useRef<T.Group>(null),lowerRef=useRef<T.Group>(null);
  useFrame(({camera})=>{
    const {x,y,z}=camera.position;
    const inLower=y<4.8&&x>-10.45&&x<10.45&&Math.abs(z)<10.45;
    const inUpper=y>5.6&&x>-7&&x<11.4&&Math.abs(z)<(x>4.35?3.9:4.5);
    if(upperRef.current)upperRef.current.visible=!inLower;
    if(lowerRef.current)lowerRef.current.visible=!inUpper;
  });
  const built=useMemo(()=>{
    const pieces=new Map<string,{finish:Finish;level:'upper'|'lower';geometries:T.BufferGeometry[]}>();
    const add=(g:T.BufferGeometry,f:Finish,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
      g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
      if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
      const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();
      flat.computeBoundingBox();
      const level=flat.boundingBox!.min.y>=5.5?'upper':'lower',key=`${level}:${f}`;
      if(!pieces.has(key))pieces.set(key,{finish:f,level,geometries:[]});pieces.get(key)!.geometries.push(flat);
    };
    const box=(f:Finish,x:number,y:number,z:number,w:number,h:number,d:number)=>add(new T.BoxGeometry(w,h,d),f,x,y,z);
    const tube=(f:Finish,pts:T.Vector3[],r:number)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,r,8,false),f);
    const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
    const turned=(f:Finish,x:number,y:number,z:number,profile:number[][],segs=16)=>add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segs),f,x,y,z);

    const addSculpt=(g:T.BufferGeometry,f:SculptureFinish,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>add(g,f as Finish,x,y,z,rx,ry,rz);
    const crucifix=(x:number,base:number,scale:number,wood:SculptureFinish)=>buildBaroqueCrucifix(addSculpt,x,base,scale,wood);

    // =========================================================================
    // 1. UPPER SANCTUARY: STEPS, OAK MENSA, RETABLE WITH SEATED PINNACLES & CRUCIFIX
    // =========================================================================
    box('stone',9.65,5.70,0,3.0,.10,3.7);
    box('stone',10.05,5.81,0,2.2,.12,3.3);
    // Molded oak altar table (mensa + recessed front antependium frame + gradine)
    box('oak',10.25,6.36,0,.82,.98,2.72);
    box('gilt',9.835,6.36,0,.025,.66,2.10); // recessed gilt-bordered antependium frame
    box('oak',9.830,6.36,0,.025,.58,2.00);
    box('oak',10.22,6.91,0,1.04,.12,2.96);  // projecting mensa slab
    // Draped linen altar cloth with front overhang & gilt hem trim (cleanly offset, zero Z-fight)
    box('cloth',10.22,6.988,0,1.06,.032,2.98);
    box('cloth',9.695,6.88,0,.028,.22,2.96);
    box('gilt',9.680,6.79,0,.014,.025,2.96);
    // Gradine shelf behind the mensa supporting candlesticks & retable
    box('oak',10.58,7.09,0,.32,.18,2.90);
    // Tall Gothic oak retable backing with cornice & flanking buttress piers
    box('oak',10.90,7.78,0,.16,2.14,3.44);
    box('oak',10.82,8.88,0,.34,.14,3.58); // top molded retable cornice
    for(const y of [6.98,7.18,8.08,8.80])box('gilt',10.79,y,0,.05,.04,3.46);
    for(let i=0;i<11;i++){
      const z=-1.48+i*.296;
      box('gilt',10.79,7.96,z,.042,1.62,.026);
      const pts=[V(10.76,7.22,z-.11),V(10.76,7.86,z-.11),V(10.76,8.06,z),V(10.76,7.86,z+.11),V(10.76,7.22,z+.11)];
      tube('gilt',pts,.013);
    }
    // Flanking Gothic retable pinnacles SEATED SOLIDLY on carved oak buttress piers (zero floating triangles!)
    for(const side of [-1,1]){
      const z=side*1.52;
      box('oak',10.82,7.88,z,.28,2.04,.28);   // solid oak buttress pier
      box('gilt',10.82,8.96,z,.32,.10,.32);   // pier capital
      const spire=new T.CylinderGeometry(.02,.15,.98,4);
      spire.rotateY(Math.PI/4);add(spire,'oak',10.82,9.50,z);
      // Gilded Gothic spire ribs & finial cross
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2+Math.PI/4;
        tube('gilt',[V(10.82+Math.cos(a)*.14,9.02,z+Math.sin(a)*.14),V(10.82,10.0,z)],.014);
      }
      // Beveled gilded trefoil finial cross crowning each retable pinnacle
      add(new T.CylinderGeometry(.013,.016,.30,8),'gilt',10.82,10.15,z);
      add(new T.CylinderGeometry(.012,.012,.18,8),'gilt',10.82,10.20,z,Math.PI/2,0,0);
      for(const [dy,dz] of [[.16,0],[.05,-.095],[.05,.095]] as const)add(new T.SphereGeometry(.020,7,6),'gilt',10.82,10.15+dy,z+dz);
      // Turned brass altar candlesticks with wax candles standing ON the gradine shelf
      for(const cz of [side*.55,side*1.05]){
        turned('gilt',10.52,7.18,cz,[[.085,0],[.09,.035],[.035,.09],[.025,.28],[.055,.33],[.075,.36]],14);
        turned('cloth',10.52,7.54,cz,[[.022,0],[.022,.20]],10);
      }
    }
    crucifix(10.85,8.65,1.05,'oak');

    // =========================================================================
    // 2. UPPER CHAPEL SIDE SAINT SCULPTURES (ARTICULATED BAROQUE STATUES)
    // =========================================================================
    for(const side of [-1,1] as const){
      buildBaroqueSaint(addSculpt,5.0,5.65,side*1.52,side);
    }
    buildSedlecPeriodFurnishings(add);

    // =========================================================================
    // 3. LOWER OSSUARY BAROQUE MARBLE ALTAR (COMPLETE ENTABLATURE & PEDIMENT!)
    // =========================================================================
    box('stone',9.53,.07,0,1.72,.14,3.16);   // stone altar predella step
    box('marble',9.95,.62,0,.88,1.04,2.04);  // red marble altar block
    // Framed carved gilt/marble antependium relief panel on altar front
    box('gilt',9.505,.62,0,.025,.66,1.54);
    box('marble',9.498,.62,0,.02,.56,1.44);
    box('gilt',9.488,.62,0,.018,.30,.045);   // subtle central altar cross relief
    box('gilt',9.488,.68,0,.018,.045,.20);
    // Projecting stone mensa slab + draped white altar cloth
    box('stone',9.80,1.19,0,1.26,.12,2.68);
    box('cloth',9.80,1.26,0,1.28,.025,2.70);
    // Baroque marble gradine & articulated tabernacle with arched gilded door & cupola
    box('marble',10.16,1.34,0,.48,.16,2.10);
    box('marble',10.14,1.66,0,.44,.50,.72);
    box('gilt',9.915,1.64,0,.025,.36,.26);   // arched gilt tabernacle door
    box('stone',10.14,1.94,0,.52,.07,.82);   // tabernacle cornice
    turned('marble',10.14,1.98,0,[[.24,0],[.22,.08],[.14,.16],[.03,.21]],14); // tabernacle dome
    // Flanking turned red-marble Corinthian columns supporting a COMPLETE Baroque entablature & broken pediment!
    for(const side of [-1,1]){
      const z=side*1.08;
      box('stone',10.12,.38,z,.46,.42,.50); // column pedestal plinth
      box('stone',10.12,.61,z,.40,.06,.44); // pedestal cap
      turned('marble',10.12,.64,z,[[.19,0],[.15,.08],[.135,.16],[.125,1.90],[.16,1.98],[.20,2.06]],18);
      // Molded stone capital + entablature block + cornice projection
      box('gilt',10.12,2.72,z,.38,.08,.40);
      box('stone',10.12,2.84,z,.52,.16,.58);
      box('marble',10.12,3.00,z,.48,.16,.54);
      box('stone',10.12,3.14,z,.58,.12,.66);
      // Curved Baroque broken-pediment volute sweeping inward with sculpted scroll end-cap
      tube('stone',[
        V(10.12,3.22,side*1.32),
        V(10.12,3.44,side*1.04),
        V(10.12,3.62,side*.78),
        V(10.12,3.50,side*.66),
      ],.075);
      add(new T.CylinderGeometry(.088,.088,.16,14),'stone',10.12,3.48,side*.66,0,0,Math.PI/2);
      add(new T.CylinderGeometry(.052,.052,.18,12),'gilt',10.12,3.48,side*.66,0,0,Math.PI/2);
      // Gilded flame-urn finial crowning each flanking column entablature
      turned('gilt',10.12,3.20,z,[[.09,0],[.11,.06],[.05,.12],[.10,.22],[.09,.30],[.04,.37],[.01,.44]],12);
      // Turned brass altar candlesticks with wax candles standing cleanly ON the mensa gradine
      turned('gilt',10.04,1.42,side*.62,[[.09,0],[.095,.035],[.035,.09],[.025,.30],[.055,.35],[.08,.38]],14);
      turned('cloth',10.04,1.80,side*.62,[[.024,0],[.024,.20]],10);
      // Tall flanking floor candelabra on stepped tripod bases at the predella corners
      turned('gilt',9.22,.14,side*1.12,[[.14,0],[.15,.05],[.05,.12],[.035,.58],[.08,.66],[.11,.70]],14);
      turned('cloth',9.22,.84,side*1.12,[[.026,0],[.026,.22]],10);
    }
    crucifix(10.10,1.98,.86,'oak');

    // =========================================================================
    // 4. LOWER CENTRAL MEMORIAL SLAB (ZERO CORNER OVERLAP), GUARDS & SOLID OBELISKS
    // =========================================================================
    for(const side of [-1,1]){
      tube('iron',[V(-1.85,.78,side*1.85),V(0,.78,side*1.85),V(1.85,.78,side*1.85)],.018);
      tube('iron',[V(-1.85,.18,side*1.85),V(0,.18,side*1.85),V(1.85,.18,side*1.85)],.013);
      for(const x of [-1.85,0,1.85]){
        box('iron',x,.02,side*1.85,.08,.04,.08); // bolted floor shoe
        box('iron',x,.40,side*1.85,.026,.79,.026);
        add(new T.SphereGeometry(.026,8,6),'gilt',x,.81,side*1.85);
      }
      // Wrought-iron wall sconce brackets mounted on the central octagonal piers facing the nave aisle
      for(const px of [-3.48,3.48]){
        const sz=side*2.96;
        box('iron',px,1.82,sz,.055,.26,.024);
        tube('iron',[V(px,1.80,sz),V(px,1.76,sz-side*.16),V(px,1.88,sz-side*.24)],.012);
        turned('gilt',px,1.88,sz-side*.24,[[.02,0],[.055,.025],[.045,.04]],10);
        turned('cloth',px,1.92,sz-side*.24,[[.018,0],[.018,.16]],8);
      }
    }
    // Four solid tapered blue-grey marbled obelisks on stepped octagonal plinths
    // topped with seated putti, as photographed by Smokoň in July 2010.
    for(const x of [-1.25,1.25])for(const z of [-1.25,1.25]){
      // Stepped octagonal base plinth (top at Y = 0.35)
      add(new T.CylinderGeometry(.44,.46,.08,8),'stone',x,.04,z,0,Math.PI/8);
      add(new T.CylinderGeometry(.37,.37,.23,8),'plinth',x,.195,z,0,Math.PI/8);
      add(new T.CylinderGeometry(.41,.41,.04,8),'stone',x,.33,z,0,Math.PI/8);
      // Solid watertight 4-sided tapered marbled obelisk shaft (Y = 0.35..2.75)
      add(new T.CylinderGeometry(.175,.31,2.40,4),'plinth',x,1.55,z,0,Math.PI/4);
      // Molded capstone supports the actual sculptural group, not a generic urn.
      add(new T.CylinderGeometry(.21,.18,.07,4),'stone',x,2.785,z,0,Math.PI/4);
      add(new T.CylinderGeometry(.13,.19,.08,4),'stone',x,2.86,z,0,Math.PI/4);
      buildTrumpetingCherub(addSculpt,x,2.94,z,z<0?-.22:.22,.64,x>0?'trumpet':'candle');
      // Small gilt scroll shelves actually carry the skull tiers; descending
      // leaf-chain ornaments terminate below the next shelf (2010 photo 117659).
      for(let tier=0;tier<6;tier++){
        const yy=.54+tier*.37,ap=T.MathUtils.lerp(.219,.124,(yy-.35)/2.4);
        for(let face=0;face<4;face++){
          const a=face*Math.PI/2,nx=Math.sin(a),nz=Math.cos(a),tx=Math.cos(a),tz=-Math.sin(a);
          const sx=x+nx*(ap+.055),sz=z+nz*(ap+.055);
          box('gilt',sx,yy-.07,sz,face%2?.09:.25,.018,face%2?.25:.09);
          add(new T.TubeGeometry(new T.CatmullRomCurve3([V(sx+tx*.08,yy-.08,sz+tz*.08),V(sx+tx*.045-nx*.025,yy-.16,sz+tz*.045-nz*.025),V(x+nx*ap,yy-.19,z+nz*ap)]),10,.012,6,false),'gilt');
          if(tier>0)for(let link=0;link<8;link++){
            const loop=new T.TorusGeometry(.014,.003,4,8);
            add(loop,'gilt',sx+tx*.12,yy-.09-link*.025,sz+tz*.12,0,face%2?Math.PI/2:0,link%2?Math.PI/2:0);
          }
        }
      }
    }
    // Central memorial ledger slab (cleanly raised 2mm above floor, non-overlapping borders!)
    box('stone',0,.011,0,1.14,.018,1.98);
    for(const side of [-1,1]){
      // East/West border strips run full length; North/South border strips fit strictly BETWEEN them!
      box('plinth',side*.59,.013,0,.04,.022,2.06);
      box('plinth',0,.013,side*1.01,1.14,.022,.04);
    }

    // =========================================================================
    // 5. OCTAGONAL STONE BASE CURBS FOR ALL FOUR BONE PYRAMIDS
    // =========================================================================
    for(const p of PYRAMIDS){
      add(new T.CylinderGeometry(1.86,1.90,0.08,8),'stone',p.x,0.04,p.z,0,Math.PI/8);
    }

    // =========================================================================
    // 6. CARVED STONE WALL CONSOLES FOR ALL SIX LOWER WALL BONE INSTALLATIONS
    // =========================================================================
    for(const side of [-1,1]){
      for(const x of [-6.95,0,6.95]){
        const wallZ=side*10.22,shelfZ=side*10.04;
        // Molded stone corbel bracket + shelf supporting the chalice / wall bone bouquets
        box('stone',x,1.24,wallZ,.52,.36,.26);
        box('stone',x,1.02,wallZ,.34,.14,.18);
        box('plinth',x,1.455,shelfZ,.92,.09,.54);
      }
    }

    const materials={
      oak:new T.MeshStandardMaterial({color:'#624329',roughness:.78}),
      gilt:new T.MeshStandardMaterial({color:'#c2a560',metalness:.68,roughness:.40}),
      marble:new T.MeshStandardMaterial({color:'#8b6254',roughness:.66}),
      stone:new T.MeshStandardMaterial({color:'#969180',roughness:.89}),
      plinth:new T.MeshStandardMaterial({color:'#667370',roughness:.70}),
      sculpture:new T.MeshStandardMaterial({color:'#c7b28a',roughness:.72}),
      cloth:new T.MeshStandardMaterial({color:'#dad3bc',roughness:.94}),
      iron:new T.MeshStandardMaterial({color:'#343834',metalness:.50,roughness:.68}),
      polychrome:new T.MeshStandardMaterial({color:'#46563f',roughness:.80}),
      upholstery:new T.MeshStandardMaterial({color:'#592535',roughness:.98}),
      cord:new T.MeshStandardMaterial({color:'#833136',roughness:.95}),
    };
    // Subtle aged hand-carved patina & mineral veining on statues, pedestals and Baroque marble
    for(const key of ['sculpture','polychrome','marble','stone','oak'] as const){
      const m=materials[key];
      const isMarble=key==='marble';
      m.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader
          .replace('#include <common>','#include <common>\nvarying vec3 vFurnPos;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvFurnPos=position;');
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <common>','#include <common>\nvarying vec3 vFurnPos;')
          .replace('#include <color_fragment>',`#include <color_fragment>
            float fGrain=sin(vFurnPos.x*58.+sin(vFurnPos.y*34.))*sin(vFurnPos.z*52.+vFurnPos.y*41.);
            float fAge=fract(sin(dot(floor(vFurnPos*14.),vec3(12.9898,78.233,37.719)))*43758.5453);
            ${isMarble?'float vein=smoothstep(.76,.98,abs(sin(vFurnPos.y*9.+vFurnPos.z*13.+fGrain*1.8)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.28,vein*.35);':''}
            ${key==='oak'?'float oakGrain=sin(vFurnPos.x*67.+vFurnPos.z*71.+sin(vFurnPos.y*5.)*.45);diffuseColor.rgb*=.96+.04*oakGrain;':''}
            diffuseColor.rgb*=.94+.07*fAge+.035*fGrain;`);
      };
      m.customProgramCacheKey=()=>`sedlec-furn-patina-${key}-v1`;
    }
    const batches=[...pieces].map(([key,{finish,level,geometries}])=>({key,finish,level,geometry:mergeGeometries(geometries)}));
    pieces.forEach(p=>p.geometries.forEach(g=>g.dispose()));
    return{materials,batches};
  },[]);
  useEffect(()=>()=>{built.batches.forEach(b=>b.geometry.dispose());Object.values(built.materials).forEach(m=>m.dispose());},[built]);
  return <group name='sedlec-documented-liturgical-furnishings' dispose={null}>{(['upper','lower'] as const).map(level=><group key={level} ref={level==='upper'?upperRef:lowerRef} userData={{sedlecFurnishingLevel:level}}>{built.batches.filter(b=>b.level===level).map(b=><mesh key={b.key} name={`sedlec-furnishings-${b.key}`} geometry={b.geometry} material={built.materials[b.finish]} castShadow receiveShadow/>)}</group>)}</group>;
}
