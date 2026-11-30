'use client';
import {useEffect,useMemo} from 'react';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SEDLEC_GRAVES} from './sedlecGraveLayout';
import {sedlecSiteHeight} from './sedlecSurveyData';

/** Traced primary plots plus explicitly estimated secondary rows. No invented epitaphs.
 * Refined with beveled stone kerbs, chamfered crosses & Baroque/Gothic tablets,
 * roofed memorial lanterns, weathered dark Czech granite, and asymmetric tended flora. */
export default function SedlecCemetery(){
  const data=useMemo(()=>{
    type Finish='grey'|'black'|'soil'|'metal'|'clay'|'leaf'|'flower'|'bronze';
    const parts:Record<Finish,T.BufferGeometry[]>={grey:[],black:[],soil:[],metal:[],clay:[],leaf:[],flower:[],bronze:[]};
    let seed=191305;
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};

    let crossVariantIdx=0;
    for(const grave of SEDLEC_GRAVES){
      const {x,z,width:w,length:l,yaw,stone}=grave;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const world=(u:number,v:number):[number,number]=>[x+c*u+s*v,z-s*u+c*v];
      const y=Math.max(...[[-w/2,-l/2],[w/2,-l/2],[-w/2,l/2],[w/2,l/2]].map(([u,v])=>sedlecSiteHeight(...world(u,v))));
      const add=(g:T.BufferGeometry,f:Finish,u:number,h:number,v:number)=>{
        const[xx,zz]=world(u,v);g.rotateY(yaw);g.translate(xx,y+h,zz);
        if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
        const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();parts[f].push(flat);
      };
      const box=(f:Finish,u:number,h:number,v:number,a:number,b:number,d:number)=>add(new T.BoxGeometry(a,b,d),f,u,h,v);

      // Buried masonry foundation + cleanly abutted non-overlapping stone kerb walls
      box('grey',0,-.10,0,w+.14,.32,l+.14);
      for(const u of [-1,1]){
        box('grey',u*(w/2-.065),.14,0,.13,.22,l);
        box('grey',u*(w/2-.065),.26,0,.15,.03,l+.02); // beveled kerb coping lip
      }
      for(const v of [-1,1]){
        box('grey',0,.14,v*(l/2-.065),w-.26,.22,.13);
        box('grey',0,.26,v*(l/2-.065),w-.28,.03,.15);
      }
      // Ledger cover or mounded cemetery soil
      box(grave.covered?'grey':'soil',0,.10,.03,w-.28,.06,l-.30);
      if(grave.covered)box('grey',0,.145,.03,w-.36,.03,l-.38); // stepped bevel on covered ledger

      // Stepped monument plinth & molded cornice
      const back=-l/2+.24;
      box(stone,0,.31,back,w*.82,.18,.44);
      box(stone,0,.44,back,w*.68,.10,.33);
      box(stone,0,.51,back,w*.58,.05,.26);

      if(grave.form==='cross'){
        const variant=crossVariantIdx++%3;
        // Molded Baroque/Gothic pedestal die with base plinth & overhanging cornice cap
        box(stone,0,.74,back,.48,.42,.32);
        box(stone,0,.975,back,.54,.055,.37);
        box(stone,0,1.02,back,.42,.04,.27);
        // Inset front memorial plaque on pedestal die
        box('bronze',0,.74,back+.164,.30,.24,.008);
        box('black',0,.74,back+.170,.26,.20,.008);

        if(variant===0){
          // Style 1: Chamfered Gothic-Revival Trefoil Stone Cross with sculpted bronze Corpus & INRI scroll
          const col=new T.CylinderGeometry(.078,.092,1.22,8);col.rotateY(Math.PI/8);add(col,stone,0,1.65,back);
          const arm=new T.CylinderGeometry(.072,.072,.78,8);arm.rotateZ(Math.PI/2);arm.rotateX(Math.PI/8);add(arm,stone,0,1.90,back);
          // Stepped chamfered collar & Gothic trefoil-budded arm terminals
          const collar=new T.CylinderGeometry(.11,.14,.10,8);collar.rotateY(Math.PI/8);add(collar,stone,0,1.09,back);
          for(const [du,dh,dirU,dirH] of [[0,2.27,0,1],[-.40,1.90,-1,0],[.40,1.90,1,0]] as const){
            add(new T.SphereGeometry(.058,10,8),stone,du,dh,back);
            add(new T.SphereGeometry(.040,8,6),stone,du+dirU*.052,dh+dirH*.052,back);
            if(dirH!==0)for(const sgn of [-1,1])add(new T.SphereGeometry(.038,8,6),stone,du+sgn*.050,dh,back);
            else for(const sgn of [-1,1])add(new T.SphereGeometry(.038,8,6),stone,du,dh+sgn*.050,back);
          }
          // Subtle bronze sculpted Corpus & INRI scroll on the front face of the stone cross
          add(new T.CylinderGeometry(.024,.018,.24,8),'bronze',0,1.82,back+.088);
          add(new T.SphereGeometry(.024,8,6),'bronze',0,1.97,back+.088);
          for(const sgn of [-1,1]){
            const bArm=new T.CylinderGeometry(.012,.014,.16,6);bArm.rotateZ(sgn*1.32);
            add(bArm,'bronze',sgn*.08,1.91,back+.088);
          }
          box('bronze',0,2.10,back+.088,.11,.045,.014);
        }else if(variant===1){
          // Style 2: Beveled Latin Granite Cross with recessed channel & cast-bronze crossing wreath
          // One connected cross outline: the former separately extruded arm
          // and shaft had coincident front/back planes over their intersection.
          const outline=[[-.088,0],[.088,0],[.080,.782],[.41,.782],[.45,.85],[.41,.918],[.078,.918],[.068,1.18],[0,1.25],[-.068,1.18],[-.078,.918],[-.41,.918],[-.45,.85],[-.41,.782],[-.080,.782]];
          const crossShape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
          crossShape.closePath();
          add(new T.ExtrudeGeometry(crossShape,{depth:.12,bevelEnabled:true,bevelSize:.016,bevelThickness:.016,bevelSegments:2}),stone,0,1.04,back-.06);
          // Cast-bronze commemorative wreath ring framing the crossing
          add(new T.TorusGeometry(.16,.018,8,20),'bronze',0,1.89,back+.078);
          add(new T.SphereGeometry(.032,8,6),'bronze',0,1.89,back+.082);
        }else{
          // Style 3: Traditional Forged Wrought-Iron Bohemian Cemetery Cross with scrollwork volutes
          box('metal',0,1.62,back,.042,1.18,.042);
          box('metal',0,1.92,back,.72,.042,.042);
          // Forged iron scroll-volute braces in all four crossing quadrants
          for(const sx of [-1,1])for(const sy of [-1,1]){
            const arc=new T.TorusGeometry(.11,.012,6,12,Math.PI*0.75);
            arc.rotateZ((sx>0?0:Math.PI/2)+(sy>0?0:Math.PI));
            add(arc,'metal',sx*.11,1.92+sy*.11,back);
            add(new T.SphereGeometry(.018,6,5),'bronze',sx*.18,1.92+sy*.06,back);
          }
          // Gilded fleur-de-lis / trefoil spearhead finials at top, left, and right
          for(const [du,dh] of [[0,2.24],[-.38,1.92],[.38,1.92]] as const){
            const fin=new T.OctahedronGeometry(.044,0);fin.scale(1,1.35,.55);
            add(fin,'bronze',du,dh,back);
          }
          // Central gilded IHS medallion boss
          const med=new T.CylinderGeometry(.065,.065,.022,14);med.rotateX(Math.PI/2);
          add(med,'bronze',0,1.92,back+.026);
        }
      }else{
        const bw=w*.64,bh=1.10,shape=new T.Shape();
        shape.moveTo(-bw/2,0);shape.lineTo(bw/2,0);
        if(grave.form==='shouldered'){
          shape.lineTo(bw/2,bh-.24);shape.lineTo(bw*.32,bh-.24);
          shape.quadraticCurveTo(bw*.28,bh,bw*.08,bh);shape.lineTo(-bw*.08,bh);
          shape.quadraticCurveTo(-bw*.28,bh,-bw*.32,bh-.24);shape.lineTo(-bw/2,bh-.24);
        }else{
          // Subtle arched Baroque crown instead of raw flat box top
          shape.lineTo(bw/2,bh-.14);
          shape.quadraticCurveTo(bw*.30,bh,0,bh+.04);
          shape.quadraticCurveTo(-bw*.30,bh,-bw/2,bh-.14);
        }
        shape.closePath();
        add(new T.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,steps:1,curveSegments:8}),stone,0,.53,back-.06);
        // Framed inset dark granite plaque with thin bronze border & tiny upper cross relief (no fabricated names)
        const plaqueZ=back+.096;
        box('bronze',0,1.02,plaqueZ-.004,bw*.74,.64,.010);
        box('black',0,1.02,plaqueZ+.004,bw*.69,.59,.010);
        box('bronze',0,1.43,plaqueZ+.002,.024,.12,.014);
        box('bronze',0,1.46,plaqueZ+.002,.08,.024,.014);
      }

      // Roofed iron memorial lantern with pyramidal cap & finial at foot of plot
      const lanternSide=rand()>.45?1:-1;
      const u=lanternSide*w*.28,v=l*.31;
      box('metal',u,.21,v,.16,.035,.16);
      for(const du of [-.060,.060])for(const dv of [-.060,.060])box('metal',u+du,.32,v+dv,.012,.19,.012);
      box('metal',u,.425,v,.18,.025,.18);
      const roof=new T.CylinderGeometry(.015,.12,.09,4);
      roof.rotateY(Math.PI/4);add(roof,'metal',u,.48,v);
      add(new T.SphereGeometry(.016,6,5),'bronze',u,.535,v);

      // Asymmetric tended cemetery flora (1 or 2 pots or low evergreen arrangement per plot)
      const potCount=rand()>.45?1:2;
      const startSide=-lanternSide;
      for(let pIdx=0;pIdx<potCount;pIdx++){
        const side=pIdx===0?startSide:-startSide;
        const jitterU=(rand()-.5)*.06,jitterV=(rand()-.5)*.08;
        const pu=side*w*.24+jitterU,pv=l*(pIdx===0?.20:.12)+jitterV;
        add(new T.CylinderGeometry(.092,.064,.15,10),'clay',pu,.235,pv);
        add(new T.CylinderGeometry(.100,.095,.025,10),'clay',pu,.31,pv); // terracotta pot rim
        for(let stem=0;stem<7;stem++){
          const a=stem*2.399+pIdx,rr=.065,hh=.38+(stem%3)*.024;
          const leaf=new T.SphereGeometry(.044,6,4);leaf.scale(.45,1.45,.32);
          add(leaf,'leaf',pu+Math.cos(a)*rr,hh-.04,pv+Math.sin(a)*rr);
          if(stem%2===0){
            for(let petal=0;petal<5;petal++){
              const pa=petal*Math.PI*.4;
              const g=new T.SphereGeometry(.018,5,4);g.scale(1,.48,1);
              add(g,'flower',pu+Math.cos(a)*rr+Math.cos(pa)*.020,hh,pv+Math.sin(a)*rr+Math.sin(pa)*.020);
            }
          }
        }
      }
    }

    const materials={
      grey:new T.MeshStandardMaterial({color:'#7d7e74',roughness:.74}),
      // Weathered charcoal Czech granite (legible mineral body rather than pitch-black void)
      black:new T.MeshStandardMaterial({color:'#313635',roughness:.36,metalness:.06}),
      soil:new T.MeshStandardMaterial({color:'#39362c',roughness:1}),
      metal:new T.MeshStandardMaterial({color:'#3b423a',metalness:.65,roughness:.56}),
      bronze:new T.MeshStandardMaterial({color:'#8b7748',metalness:.62,roughness:.46}),
      clay:new T.MeshStandardMaterial({color:'#8c5b43',roughness:.94}),
      leaf:new T.MeshStandardMaterial({color:'#43543a',roughness:.95}),
      flower:new T.MeshStandardMaterial({color:'#c2b29d',roughness:.90}),
    };
    for(const key of ['grey','black'] as const){
      const m=materials[key];
      m.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGravePosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGravePosition=position;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vGravePosition;').replace('#include <color_fragment>',`#include <color_fragment>
          vec3 cell=floor(vGravePosition*650.0);
          float grain=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
          float grainFade=1.0-smoothstep(.12,.6,length(fwidth(vGravePosition*650.0)));
          diffuseColor.rgb*=1.0+(grain-.5)*.26*grainFade;`);
      };m.customProgramCacheKey=()=> 'sedlec-granite-v2';
    }
    const batches=(Object.keys(parts) as Finish[]).map(f=>({finish:f,geometry:mergeGeometries(parts[f])}));
    Object.values(parts).flat().forEach(g=>g.dispose());
    return{materials,batches};
  },[]);
  useEffect(()=>()=>{data.batches.forEach(b=>b.geometry.dispose());Object.values(data.materials).forEach(m=>m.dispose());},[data]);
  return <group name="sedlec-photograph-matched-cemetery" dispose={null}>{data.batches.map(b=><mesh key={b.finish} name={`sedlec-graves-${b.finish}`} geometry={b.geometry} material={data.materials[b.finish]} castShadow receiveShadow/>)}</group>;
}
