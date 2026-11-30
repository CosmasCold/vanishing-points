'use client';

import { useEffect, useMemo, useRef } from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {useGLTF} from '@react-three/drei';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEDLEC_CANON as C,SEDLEC_UPPER_FLOOR_PATCHES } from './sedlecCanonicalPlan';
import { sedlecSiteHeight } from './sedlecSurveyData';
import { createSedlecArchitecturalMaterials, type SedlecFinish } from './sedlecArchitecturalMaterials';
import {CHANCEL_VAULT,CHANCEL_ROOF_WEST,sedlecChancelVaultHeight,sedlecNaveVaultHeight} from './sedlecVaults';
import {buildImmaculataStatue} from './sedlecSculptures';
import {removeSedlecDegenerateTriangles} from './sedlecGeometryAudit';

type Finish = SedlecFinish;
type Batch = { finish: Finish; geometry: T.BufferGeometry;lowerVertexCount:number };
type TrimMode = 'none'|'min'|'max'|'both';

/** One physically connected lower church, upper chapel, west vestibule and roof.
 * Priority 1 & 2 structural seam + doorway proportion pass:
 * - Continuous terrain-following buried ashlar foundation socle & chamfered drip
 *   ledge anchoring every exterior wall, vestibule flank, and stair cheek solidly
 *   into the sloping hillside (zero floating edges or plaster-into-grass seams).
 * - Historically proportioned tall Gothic & Baroque doorways across all 6 portals
 *   (H:W ratios 1.66–2.09), with stone impost blocks, keystones, hood moldings,
 *   and arched paneled oak double doors with wrought-iron hardware.
 */
export default function SedlecRebuiltArchitecture() {
  const root=useRef<T.Group>(null),wasLower=useRef<boolean|null>(null);
  useFrame(({camera})=>{
    const {x,y,z}=camera.position,inLower=y<4.8&&x>-10.45&&x<10.45&&Math.abs(z)<10.45;
    if(wasLower.current===inLower)return;wasLower.current=inLower;
    root.current?.children.forEach(o=>{
      if(o instanceof T.Mesh)o.geometry.setDrawRange(0,inLower?o.userData.sedlecLowerVertexCount:Infinity);
    });
  });
  const finialSkull=useGLTF('/objects/sedlec/derived/skull-1-lod2.glb');
  const built = useMemo(() => {
    const parts = new Map<Finish, T.BufferGeometry[]>();
    const add = (geometry:T.BufferGeometry, finish:Finish, x=0,y=0,z=0,rx=0,ry=0,rz=0) => {
      geometry.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)));
      if (!geometry.attributes.uv) geometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2));
      geometry.computeVertexNormals();
      const flat=geometry.index?geometry.toNonIndexed():geometry;
      if(flat!==geometry)geometry.dispose();
      parts.set(finish,[...(parts.get(finish)??[]),flat]);
    };
    const box=(finish:Finish,x:number,y:number,z:number,w:number,h:number,d:number)=>add(new T.BoxGeometry(w,h,d),finish,x,y,z);
    const line=(finish:Finish,points:T.Vector3[],radius:number)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(8,points.length*3),radius,8,false),finish);
    const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
    const archPath=(cx:number,bottom:number,width:number,height:number,round=false,shoulderRatio=0.68)=>{
      const p=new T.Path();const half=width/2,shoulder=round?bottom+height-half:bottom+height*shoulderRatio;
      p.moveTo(cx-half,bottom);p.lineTo(cx-half,shoulder);
      if(round){p.absellipse(cx,shoulder,half,half,Math.PI,0,true);p.lineTo(cx+half,bottom);p.closePath();return p;}
      p.quadraticCurveTo(cx-half*0.82,bottom+height*0.92,cx,bottom+height);
      p.quadraticCurveTo(cx+half*0.82,bottom+height*0.92,cx+half,shoulder);
      p.lineTo(cx+half,bottom);p.closePath();return p;
    };

    // Terrain-conforming buried ashlar foundation socle & chamfered water-table drip
    // molding running along any exterior wall polyline. Samples sedlecSiteHeight every
    // 0.5 m so the masonry foundation physically anchors into the sloping terrain.
    const addFoundationSocle=(ax:number,az:number,bx:number,bz:number,nx:number,nz:number,proj=0.09,above=0.46,bury=0.75,maxTopY=99)=>{
      const len=Math.hypot(bx-ax,bz-az),segs=Math.max(2,Math.ceil(len/0.5));
      const pos:number[]=[];
      const quad=(p0:[number,number,number],p1:[number,number,number],p2:[number,number,number],p3:[number,number,number])=>{
        pos.push(...p0,...p1,...p2,...p0,...p2,...p3);
      };
      // Determine winding so outward face normal aligns with (nx, nz)
      const dx=(bx-ax)/len,dz=(bz-az)/len;
      const flip=(dx*nz-dz*nx)<0;
      const emitQ=(a:[number,number,number],b:[number,number,number],c:[number,number,number],d:[number,number,number])=>{
        if(flip)quad(b,a,d,c);else quad(a,b,c,d);
      };
      for(let i=0;i<segs;i++){
        const t0=i/segs,t1=(i+1)/segs;
        const x0=ax+(bx-ax)*t0,z0=az+(bz-az)*t0;
        const x1=ax+(bx-ax)*t1,z1=az+(bz-az)*t1;
        const g0=sedlecSiteHeight(x0+nx*proj,z0+nz*proj);
        const g1=sedlecSiteHeight(x1+nx*proj,z1+nz*proj);
        const yBot0=g0-bury,yBot1=g1-bury;
        const yTop0=Math.min(g0+above,maxTopY),yTop1=Math.min(g1+above,maxTopY);
        const yBev0=yTop0+0.075,yBev1=yTop1+0.075;
        // Front vertical foundation face (protruding proj outward from wall)
        const f00:[number,number,number]=[x0+nx*proj,yBot0,z0+nz*proj];
        const f10:[number,number,number]=[x1+nx*proj,yBot1,z1+nz*proj];
        const f11:[number,number,number]=[x1+nx*proj,yTop1,z1+nz*proj];
        const f01:[number,number,number]=[x0+nx*proj,yTop0,z0+nz*proj];
        emitQ(f00,f10,f11,f01);
        // Chamfered sloped stone water-table drip bevel tucking cleanly into wall face
        const w0:[number,number,number]=[x0-nx*0.02,yBev0,z0-nz*0.02];
        const w1:[number,number,number]=[x1-nx*0.02,yBev1,z1-nz*0.02];
        emitQ(f01,f11,w1,w0);
        // End caps closing open ends cleanly at doorway jambs
        if(i===0){
          const wb0:[number,number,number]=[x0-nx*0.02,yBot0,z0-nz*0.02];
          emitQ(wb0,f00,f01,w0);
        }
        if(i===segs-1){
          const wb1:[number,number,number]=[x1-nx*0.02,yBot1,z1-nz*0.02];
          emitQ(f10,wb1,w1,f11);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      add(g,'ashlar');
    };

    const wall=(
      finish:Finish,
      alongX:boolean,
      centre:number,
      offset:number,
      y:number,
      length:number,
      height:number,
      depth:number,
      openings:{u:number;bottom:number;width:number;height:number;round?:boolean;segmental?:boolean;sill?:boolean;imposts?:boolean;hood?:boolean}[]=[],
      trim:TrimMode='both',
    )=>{
      const s=new T.Shape();s.moveTo(-length/2,0);s.lineTo(length/2,0);s.lineTo(length/2,height);s.lineTo(-length/2,height);s.closePath();
      for(const opening of openings){
        if(opening.round){const hole=new T.Path();hole.absellipse(opening.u,opening.bottom+opening.height/2,opening.width/2,opening.height/2,0,Math.PI*2,true);s.holes.push(hole);}
        else s.holes.push(archPath(opening.u,opening.bottom,opening.width,opening.height,opening.segmental));
      }
      const hasRound=openings.some(o=>o.round);
      add(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:hasRound?48:18}),finish,alongX?centre:offset,y,alongX?offset:centre,0,alongX?0:Math.PI/2);
      if(trim==='none')return;
      const faces:{off:number;dir:number}[]=[];
      if(trim==='min'||trim==='both')faces.push({off:offset-0.025,dir:-1});
      if(trim==='max'||trim==='both')faces.push({off:offset+depth+0.025,dir:1});
      for(const opening of openings){
        if(opening.round)continue;
        const rawPts=archPath(opening.u,opening.bottom,opening.width,opening.height,opening.segmental).getPoints(24).slice(0,-1);
        const shoulderY=y+(opening.segmental?opening.bottom+opening.height-opening.width/2:opening.bottom+opening.height*0.68);
        for(const {off:fOff,dir} of faces){
          const pts=rawPts.map(p=>alongX?v(centre+p.x,y+p.y,fOff):v(fOff,y+p.y,centre-p.x));
          line('ashlar',pts,0.068);
          // Carved stone impost blocks at arch springing height for doorways
          if(opening.imposts){
            for(const sgn of [-1,1]){
              const iu=opening.u+sgn*(opening.width/2+0.065);
              if(alongX)box('ashlar',centre+iu,shoulderY,fOff+dir*0.02,0.18,0.11,0.18);
              else box('ashlar',fOff+dir*0.02,shoulderY,centre-iu,0.18,0.11,0.18);
            }
            // Carved stone keystone crowning the arch apex (seated cleanly above intrados)
            const ky=y+opening.bottom+opening.height+0.10;
            if(alongX)box('ashlar',centre+opening.u,ky,fOff+dir*0.025,0.14,0.18,0.14);
            else box('ashlar',fOff+dir*0.025,ky,centre-opening.u,0.14,0.18,0.14);
          }
          // Projecting Gothic stone hood-molding (dripstone) over tall exterior lancet arches
          if(opening.hood){
            const hw=opening.width/2+0.13,hy0=shoulderY-0.06,hTop=y+opening.bottom+opening.height+0.13;
            const hoodPts=Array.from({length:17},(_,i)=>{
              const t=i/16*2-1;
              const u=opening.u+t*hw;
              const py=hy0+(hTop-hy0)*Math.pow(1-Math.abs(t),0.72);
              return alongX?v(centre+u,py,fOff+dir*0.045):v(fOff+dir*0.045,py,centre-u);
            });
            line('ashlar',hoodPts,0.042);
            for(const sgn of [-1,1]){
              const lu=opening.u+sgn*(hw+0.03);
              if(alongX)box('ashlar',centre+lu,hy0,fOff+dir*0.045,0.11,0.09,0.10);
              else box('ashlar',fOff+dir*0.045,hy0,centre-lu,0.10,0.09,0.11);
            }
          }
          if(opening.sill!==false&&opening.bottom>0.35){
            const sillW=opening.width+0.26,sillY=y+opening.bottom-0.055;
            if(alongX)box('ashlar',centre+opening.u,sillY,fOff+dir*0.02,sillW,0.12,0.18);
            else box('ashlar',fOff+dir*0.02,sillY,centre-opening.u,0.18,0.12,sillW);
          }
        }
      }
    };
    const pane=(alongX:boolean,centre:number,offset:number,y:number,width:number,height:number,arch=true)=>{
      const w=width+.06,h=height+.06;
      const lead=offset+(offset<0?-.032:.032);
      const s=new T.Shape();
      if(arch){
        s.moveTo(-w/2,-.01);s.lineTo(w/2,-.01);s.lineTo(w/2,h*0.68);
        s.quadraticCurveTo(w*0.38,h*0.92,0,h);s.quadraticCurveTo(-w*0.38,h*0.92,-w/2,h*0.68);
      }else{
        s.moveTo(-w/2,-.01);s.lineTo(w/2,-.01);s.lineTo(w/2,h);s.lineTo(-w/2,h);
      }
      s.closePath();
      add(new T.ShapeGeometry(s,20),'glass',alongX?centre:offset,y,alongX?offset:centre,0,alongX?0:Math.PI/2);
      // Inset wrought-iron / timber perimeter casement sash frame hugging the masonry glazing rebate
      const framePts=s.getPoints(24).map(p=>alongX?v(centre+p.x,y+p.y,lead):v(lead,y+p.y,centre-p.x));
      line('iron',framePts,0.022);
      // Primary wrought-iron vertical stanchions & horizontal saddle bars supporting the leaded quarries
      for(const u of [-0.26,0,0.26]){
        const barH=height*(Math.abs(u)<0.05?0.94:0.78);
        if(alongX)box('iron',centre+u*width,y+barH*0.5,lead,0.020,barH,0.022);
        else box('iron',lead,y+barH*0.5,centre+u*width,0.022,barH,0.020);
      }
      const saddleRows=height>3.0?[0.16,0.32,0.48,0.64,0.78]:[0.24,0.48,0.72];
      for(const fh of saddleRows){
        const spanW=fh>0.68?width*(1-(fh-0.68)*1.85):width*0.92;
        if(alongX)box('iron',centre,y+fh*height,lead,Math.max(0.28,spanW),0.018,0.022);
        else box('iron',lead,y+fh*height,centre,0.022,0.018,Math.max(0.28,spanW));
      }
      if(arch&&height>2.0){
        const pt=(u:number,vv:number)=>alongX?v(centre+u,y+vv,lead):v(lead,y+vv,centre-u);
        // Sculpted Gothic limestone mullions & crisp pointed lancet sub-arches (no spline overshoot!)
        for(const sign of [-1,1]){
          line('ashlar',[pt(sign*width*.22,0),pt(sign*width*.22,height*.66)],.032);
          const subArc:T.Vector3[]=[];
          for(let k=0;k<=8;k++){
            const t=k/8;
            const uu=sign*(width*.46*(1-t));
            const vv=height*(.66+.125*Math.sin(t*Math.PI));
            subArc.push(pt(uu,vv));
          }
          line('ashlar',subArc,.028);
        }
        const circle=new T.TorusGeometry(width*.14,.028,8,24);
        add(circle,'ashlar',alongX?centre:lead,y+height*.845,alongX?lead:centre,0,alongX?0:Math.PI/2);
        // Subtle inner quatrefoil cusps inside the Gothic rose oculus
        for(let k=0;k<4;k++){
          const a=(k/4)*Math.PI*2+Math.PI/4;
          const cu=Math.cos(a)*width*.10,cv=height*.845+Math.sin(a)*width*.10;
          add(new T.SphereGeometry(0.022,6,5),'ashlar',alongX?centre+cu:lead,y+cv,alongX?lead:centre-cu);
        }
      }
    };
    const blindWindow=(centre:number,offset:number,y:number,width:number,height:number,alongX=true)=>{
      const s=new T.Shape();s.moveTo(-width/2,0);s.lineTo(width/2,0);s.lineTo(width/2,height*0.68);
      s.quadraticCurveTo(width*0.4,height*0.92,0,height);
      s.quadraticCurveTo(-width*0.4,height*0.92,-width/2,height*0.68);s.closePath();
      add(new T.ExtrudeGeometry(s,{depth:.24,bevelEnabled:false}),'render',alongX?centre:offset,y,alongX?offset:centre,0,alongX?0:Math.PI/2);
    };
    const vaultWeb=(west:number,east:number,halfZ:number)=>{
      const position:number[]=[],uv:number[]=[],indices:number[]=[],across=32,along=16;
      for(let i=0;i<=along;i++)for(let j=0;j<=across;j++){
        const t=j/across*2-1;
        const x=west+(east-west)*i/along;
        position.push(x,sedlecNaveVaultHeight(x,halfZ*t),halfZ*t);
        uv.push(i/along,j/across);
      }
      for(let i=0;i<along;i++)for(let j=0;j<across;j++){
        const k=i*(across+1)+j;indices.push(k,k+across+1,k+1,k+1,k+across+1,k+across+2);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);add(g,'render');
    };
    const roofPlane=(finish:Finish,points:[number,number,number][])=>{
      const p:number[]=[],uv:number[]=[];for(const [x,y,z] of points){p.push(x,y,z);uv.push(x*0.18,z*0.18);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const normal=new T.Vector3().subVectors(new T.Vector3(...points[1]),new T.Vector3(...points[0])).cross(new T.Vector3().subVectors(new T.Vector3(...points[2]),new T.Vector3(...points[0])));
      const index=points.length===4?[0,1,2,0,2,3]:[0,1,2];
      // Both roof slopes face the weather side. Previously one slope was inward,
      // concealed by DoubleSide; vertical end-wall winding is left unchanged.
      if(normal.y<-.00001)for(let i=0;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]];
      g.setIndex(index);add(g,finish);
    };
    // Two-sided Baroque paneled oak door leaf with raised fielded panels, stiles/rails,
    // forged fleur-de-lis iron strap hinges, lock escutcheon & drop pull rings on BOTH faces.
    const addPaneledDoorLeaf=(cx:number,cy:number,cz:number,ry:number,w:number,h:number)=>{
      const partsLocal:[Finish,number,number,number,number,number,number][]=[
        ['wood',0,h/2,0,0.068,h,w],
        // Molded stiles, rails & raised fielded panels on BOTH front (-X) and back (+X) faces
        ...([-1,1] as const).flatMap((f):[Finish,number,number,number,number,number,number][]=>[
          ['wood',f*0.030,h/2,-w/2+0.06,0.024,h,0.11],
          ['wood',f*0.030,h/2,w/2-0.06,0.024,h,0.11],
          ['wood',f*0.030,0.11,0,0.024,0.20,w],
          ['wood',f*0.030,h*0.48,0,0.024,0.13,w],
          ['wood',f*0.030,h-0.08,0,0.024,0.15,w],
          // Raised inner Baroque fielded panels (upper & lower)
          ['wood',f*0.034,h*0.295,0,0.016,h*0.24,w-0.28],
          ['wood',f*0.034,h*0.715,0,0.016,h*0.30,w-0.28],
          // Forged wrought-iron strap hinges with diamond tips & lock escutcheon
          ['iron',f*0.046,h*0.18,-w*0.14,0.014,0.054,w*0.70],
          ['iron',f*0.046,h*0.81,-w*0.14,0.014,0.054,w*0.70],
          ['iron',f*0.052,h*0.48,w*0.33,0.020,0.15,0.052],
        ]),
      ];
      for(const [fin,lx,ly,lz,bw,bh,bd] of partsLocal){
        const bg=new T.BoxGeometry(bw,bh,bd);
        bg.translate(lx,ly,lz);bg.rotateY(ry);
        add(bg,fin,cx,cy,cz);
      }
      for(const f of [-1,1]){
        const ring=new T.TorusGeometry(0.052,0.011,6,14);
        ring.rotateY(Math.PI/2);ring.translate(f*0.066,h*0.45,w*0.33);ring.rotateY(ry);
        add(ring,'iron',cx,cy,cz);
      }
    };

    const bays=[-6.95,0,6.95];
    // =========================================================================
    // 1. LOWER OSSUARY (20.9 m clear square, 9 groin-vaulted bays, 4 piers)
    // =========================================================================
    const L=C.inner;
    box('floor',0,-0.12,0,21.1,0.24,21.0);
    const bottomWindows=bays.map(u=>({u,bottom:3.98,width:1.72,height:1.08,round:true}));
    for(const [z,depth] of [[C.outer.north,1.55],[L.south,1.55]]){
      wall('render',true,0,z,-0.35,23.9,5.90,depth,bottomWindows,'none');
    }
    wall('render',false,0,L.east,-0.35,23.8,5.90,1.45,[{u:0,bottom:3.33,width:1.45,height:1.85}],'both');
    pane(false,0,11.18,2.98,1.45,1.85);
    // Lower west ossuary portal: tall proportioned Gothic arch (2.30m wide x 3.88m tall, H:W = 1.69:1)
    wall('render',false,0,C.outer.west,-0.35,23.8,5.90,1.65,[{u:0,bottom:0.35,width:2.30,height:3.88,sill:false,imposts:true}],'both');

    // Continuous terrain-following stone foundation socle around ENTIRE lower church perimeter
    // (North/South top capped cleanly at Y=3.44m so the Baroque oval stucco frames & bottom keystones stay 100% clear!).
    addFoundationSocle(-12.10,-11.90,11.90,-11.90,0,-1,0.09,0.44,0.75,3.44); // North
    addFoundationSocle(11.90,-11.90,11.90,11.90,1,0);                        // East
    addFoundationSocle(11.90,11.90,-12.10,11.90,0,1,0.09,0.44,0.75,3.44);    // South
    addFoundationSocle(-12.10,11.90,-12.10,5.38,-1,0);   // West south flank
    addFoundationSocle(-12.10,-5.38,-12.10,-11.90,-1,0); // West north flank
    for(const [cx,cz] of [[-12.10,-11.90],[11.90,-11.90],[11.90,11.90],[-12.10,11.90]] as const){
      const cg=sedlecSiteHeight(cx,cz),ch=0.46+0.75;
      box('ashlar',cx+Math.sign(cx)*0.045,cg+(0.46-0.75)/2,cz+Math.sign(cz)*0.045,0.18,ch,0.18);
    }

    // Continuous interior stone skirting plinth around the lower ossuary perimeter
    for(const side of [-1,1]){
      box('ashlar',0,0.07,side*(L.south-0.02),20.86,0.14,0.06);
      box('ashlar',side*(L.east-0.02),0.07,0,0.06,0.14,20.66);
    }

    // Four central octagonal chamfered piers with layered bases, astragal neckings & imposts
    for(const x of C.pierCenters)for(const z of C.pierCenters){
      for(const [y,r,h] of [[.08,.70,.16],[.21,.62,.10],[.30,.55,.08],[2.62,.52,.04],[2.70,.55,.08],[2.80,.63,.10]])
        add(new T.CylinderGeometry(r,r,h,8),'ashlar',x,y,z,0,Math.PI/8);
      add(new T.CylinderGeometry(.49,.52,2.28,8),'render',x,1.48,z,0,Math.PI/8);
    }

    // Lower quadripartite groin vaults + transverse arches + wall corbels
    const half=3.475,apex=C.lowerApex;
    const lowerHeight=(u:number,w:number)=>C.lowerSpring+(apex-C.lowerSpring)*Math.sqrt(Math.max(0,1-Math.min(u*u,w*w)));
    for(const bx of bays)for(const bz of bays){
      const pos:number[]=[],uv:number[]=[],indices:number[]=[],n=16;
      for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
        const u=(i/n*2-1),w=(j/n*2-1);pos.push(bx+u*half,lowerHeight(u,w),bz+w*half);uv.push(i/n,j/n);
      }
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){const k=i*(n+1)+j;indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);add(g,'render');
      for(const sign of [-1,1])line('ashlar',Array.from({length:17},(_,i)=>{const u=i/8-1;return v(bx+u*half,lowerHeight(u,u*sign)-0.04,bz+u*sign*half);}),0.055);
      add(new T.CylinderGeometry(0.18,0.16,0.09,12),'ashlar',bx,apex-0.06,bz);
    }
    for(const tx of C.pierCenters){
      for(const bz of bays){
        line('ashlar',Array.from({length:15},(_,i)=>{const w=i/7-1;return v(tx,lowerHeight(1,w)-0.035,bz+w*half);}),0.062);
      }
    }
    for(const tz of C.pierCenters){
      for(const bx of bays){
        line('ashlar',Array.from({length:15},(_,i)=>{const u=i/7-1;return v(bx+u*half,lowerHeight(u,1)-0.035,tz);}),0.062);
      }
    }
    for(const p of C.pierCenters){
      for(const side of [-1,1]){
        box('ashlar',p,2.88,side*(L.south-0.08),.34,.18,.20);
        box('ashlar',side*(L.east-0.08),2.88,p,.20,.18,.34);
      }
    }

    // =========================================================================
    // 2. INTER-STOREY DECK & NON-OVERLAPPING UPPER CHAPEL FLOORS
    // =========================================================================
    box('ashlar',-0.1,5.49,0,23.2,0.28,23.0);
    for(const p of SEDLEC_UPPER_FLOOR_PATCHES){
      const thickness=p.finish==='ashlar'?.18:.05;
      box(p.finish,(p.minX+p.maxX)/2,C.upperFloor-thickness/2,(p.minZ+p.maxZ)/2,p.maxX-p.minX,thickness,p.maxZ-p.minZ);
    }
    // Carved stone threshold sills at west upper portal & chancel arch
    box('ashlar',-7.42,5.656,0,0.58,0.016,1.68);
    box('ashlar',4.42,5.656,0,0.38,0.016,4.16);

    // =========================================================================
    // 3. UPPER NAVE WALLS, BUTTRESSES, TALL SIDE PORTALS, WINDOWS & ROOF
    // =========================================================================
    const upper={west:-7.15,east:4.35,halfZ:5.05,bottom:5.7,eave:13.98,ridge:18.15};
    for(const side of [-1,1]){
      const z=side*upper.halfZ;
      const centre=(upper.west+upper.east)/2;
      const wallOffset=z-(side>0?0.55:0);
      // Tall Gothic side terrace portal (1.16m x 2.42m, H:W = 2.09:1) cleanly beneath raised center lancet!
      const sideOpenings=[
        {u:-5.05-centre,bottom:1.9,width:1.65,height:4.45,hood:true},
        {u:-1.35-centre,bottom:2.72,width:1.60,height:3.68,hood:true},
        {u:2.35-centre,bottom:1.9,width:1.65,height:4.45,hood:true},
        {u:-1.35-centre,bottom:0,width:1.16,height:2.42,sill:false,imposts:true},
      ];
      wall('limestone',true,centre,wallOffset,upper.bottom,upper.east-upper.west,8.28,0.55,sideOpenings,side<0?'min':'max');
      const innerOffset=side<0?-4.49:4.47;
      const innerOpenings=sideOpenings.map(o=>({...o,hood:false}));
      wall('render',true,centre,innerOffset,upper.bottom,upper.east-upper.west,8.28,.02,innerOpenings,side<0?'max':'min');
      box('ashlar',centre,5.715,side*4.44,11.46,0.13,0.06);
      box('ashlar',centre,12.40,side*4.41,11.46,0.12,0.14);
      // Folded-open paneled oak terrace door leaf tucked inside the side portal jamb (unobstructed traversal!)
      addPaneledDoorLeaf(-1.90,5.66,side*4.10,side<0?0:Math.PI,0.96,1.76);

      // Stepped Gothic buttresses with sloped stone weathering caps & molded base plinths
      for(const x of [-6.65,-3.2,0.5,4.1]){
        box('ashlar',x,6.95,side*5.60,.74,2.50,1.35);
        box('ashlar',x,6.05,side*5.64,.88,0.24,1.46);
        roofPlane('ashlar',[[x-.38,8.35,side*5.02],[x+.38,8.35,side*5.02],[x+.38,8.18,side*6.28],[x-.38,8.18,side*6.28]]);
        box('ashlar',x,9.50,side*5.44,.62,2.60,1.04);
        roofPlane('ashlar',[[x-.32,10.94,side*5.02],[x+.32,10.94,side*5.02],[x+.32,10.78,side*5.96],[x-.32,10.78,side*5.96]]);
        box('ashlar',x,11.82,side*5.28,.52,2.04,.74);
        roofPlane('ashlar',[[x-.28,12.92,side*5.02],[x+.28,12.92,side*5.02],[x+.28,12.70,side*5.68],[x-.28,12.70,side*5.68]]);
      }

      pane(true,-1.35,z+(side<0?0.26:-0.26),upper.bottom+2.72,1.60,3.68);
      box('render',-5.05,8.76,z+(side<0?0.27:-0.27),1.64,2.32,.26);
      box('ashlar',-5.05,9.96,z+(side<0?0.18:-0.18),1.74,0.12,.58);
      pane(true,-5.05,z+(side<0?0.26:-0.26),10.02,1.62,2.03,true);
      blindWindow(2.35,z+(side<0?0.16:-0.40),upper.bottom+1.9,1.65,4.45);

      // Lower side-bay terrace roof slab + complete 4-sided stone coping & wall flashing
      box('darkStone',0,5.60,side*8.47,23.6,0.10,6.68);
      box('ashlar',0,5.68,side*11.66,23.96,0.18,0.58);
      box('ashlar',-11.84,5.68,side*8.47,0.52,0.18,6.20);
      box('ashlar',11.66,5.68,side*8.18,0.52,0.18,6.78);
      box('darkStone',centre,5.74,side*5.09,11.6,0.14,0.10);
      box('darkStone',8.1,5.74,side*4.46,7.55,0.14,0.10);

      // High-craft Santini Baroque lower chapel oval windows (6 total, x = -6.95, 0, +6.95):
      // - 48-segment elliptical outer stucco ovolo frame + inner bead collar + 4 Baroque cardinal keystones
      // - 48-segment interior plaster molding collar cleanly finishing the 1.55m deep splayed masonry reveal
      // - Inset wrought-iron elliptical casement sash, forged security grille with collar ties, and crown-glass pane!
      for(const x of bays){
        const cy=4.17,rx=0.86,ry=0.54;
        const gzOut=side*11.915,gzIn=side*10.355,gzSash=side*11.62,gzGrille=side*11.74;
        // 1. Exterior Baroque molded stucco surround (stepped outer ovolo + inner cove bead, 48 segments)
        const outerRim=new T.TorusGeometry(0.555,0.072,10,48);outerRim.scale(1.62,1.02,0.72);
        add(outerRim,'ashlar',x,cy,gzOut);
        const innerBead=new T.TorusGeometry(0.515,0.036,8,48);innerBead.scale(1.63,1.00,0.85);
        add(innerBead,'limestone',x,cy,gzOut-side*0.035);
        // 4 sculpted Baroque stucco cardinal keystones / cartouche lugs (top, bottom, left, right)
        box('ashlar',x,cy+ry+0.055,gzOut+side*0.018,0.22,0.16,0.12);
        box('limestone',x,cy+ry+0.095,gzOut+side*0.030,0.26,0.05,0.13);
        box('ashlar',x,cy-ry-0.055,gzOut+side*0.018,0.22,0.14,0.12);
        for(const sgn of [-1,1]){
          box('ashlar',x+sgn*(rx+0.055),cy,gzOut+side*0.016,0.15,0.20,0.11);
        }
        // 2. Interior molded plaster reveal ring framing the deep elliptical embrasure inside the ossuary
        const intRing=new T.TorusGeometry(0.535,0.032,8,48);intRing.scale(1.61,1.00,0.75);
        add(intRing,'render',x,cy,gzIn);
        // 3. Inset wrought-iron elliptical casement sash frame + leaded glazing mullions + Bohemian crown-glass pane
        const sashRing=new T.TorusGeometry(0.525,0.024,8,48);sashRing.scale(1.62,1.00,0.85);
        add(sashRing,'iron',x,cy,gzSash);
        // Unique convex ring avoids a zero-area 2π closing sliver per pane.
        const ovalGlass=new T.Shape(Array.from({length:96},(_,i)=>{
          const a=i*Math.PI*2/96;return new T.Vector2(Math.cos(a)*(rx-.01),Math.sin(a)*(ry-.01));
        }));ovalGlass.closePath();
        add(new T.ShapeGeometry(ovalGlass,48),'glass',x,cy,gzSash);
        // 4. Forged exterior wrought-iron security grille with vertical/horizontal bars & central forged rosette boss
        for(const u of [-.60,-.30,0,.30,.60]){
          const h=2*ry*Math.sqrt(Math.max(0.05,1-(u/rx)**2))-0.03;
          box('iron',x+u,cy,gzGrille,.020,h,.022);
          box('iron',x+u,cy,gzGrille,.036,.036,.032); // forged intersection collar tie
        }
        for(const vOff of [-.20,.20]){
          const w=2*rx*Math.sqrt(Math.max(0.05,1-(vOff/ry)**2))-0.04;
          box('iron',x,cy+vOff,gzGrille,w,.018,.020);
        }
        box('iron',x,cy,gzGrille,2*rx-0.04,.022,.022);
        add(new T.TorusGeometry(0.065,0.012,6,14),'iron',x,cy,gzGrille+side*0.010);
      }

      for(const [y,w,h] of [[13.84,.22,.13],[13.99,.38,.14]])box('ashlar',centre,y,side*5.10,11.72,h,w);
      line('iron',[v(upper.west,14.01,side*5.52),v(upper.east,14.01,side*5.52)],.055);
      line('iron',[v(upper.east-.35,14.01,side*5.52),v(upper.east-.35,13.68,side*5.14),v(upper.east-.35,5.82,side*5.14),v(upper.east-.35,5.68,side*5.32)],.042);
      roofPlane('slate',[[upper.west,upper.ridge,0],[upper.east-1.5,upper.ridge,0],[upper.east,upper.eave,side*5.55],[upper.west,upper.eave,side*5.55]]);
      line('iron',[v(upper.east-1.5,upper.ridge+0.02,0),v(upper.east,upper.eave+0.02,side*5.55)],.048);
    }
    line('iron',[v(upper.west-0.1,upper.ridge+0.03,0),v(upper.east-1.5,upper.ridge+0.03,0)],.058);
    roofPlane('limestone',[[upper.west-0.02,upper.ridge-0.05,0],[upper.west-0.02,upper.eave,-5.15],[upper.west-0.02,upper.eave,5.15]]);
    roofPlane('slate',[[upper.east-1.5,upper.ridge,0],[upper.east,upper.eave,5.55],[upper.east,upper.eave,-5.55]]);

    // =========================================================================
    // 4. WEST FACADE, TALL GOTHIC UPPER PORTAL, BAROQUE GABLE & SPIRES
    // =========================================================================
    // Upper chapel west portal upgraded from squat 2.00x2.05m (1.02:1) -> tall Gothic 1.58m x 3.12m (1.97:1)!
    // Center west window cleanly above upper T-vestibule ridge (bottom 3.95 => Y=9.65..13.15).
    const westOpenings=[
      {u:-2.4,bottom:2.1,width:1.50,height:4.45,hood:true},
      {u:0,bottom:3.95,width:1.55,height:3.50,hood:true},
      {u:2.4,bottom:2.1,width:1.50,height:4.45,hood:true},
      {u:0,bottom:0,width:1.58,height:3.12,sill:false,imposts:true},
    ];
    wall('limestone',false,0,upper.west-0.55,upper.bottom,10.1,8.28,0.55,westOpenings,'min');
    wall('render',false,0,upper.west+.01,upper.bottom,10.1,8.28,.02,westOpenings.map(o=>({...o,hood:false})),'max');
    box('ashlar',upper.west+0.05,5.715,0,0.06,0.13,8.94);
    // Open paneled oak double door leaves folded back inside the tall upper west portal reveal
    addPaneledDoorLeaf(upper.west+0.42,5.66,-0.78,Math.PI/2,0.72,2.10);
    addPaneledDoorLeaf(upper.west+0.42,5.66,0.78,-Math.PI/2,0.72,2.10);
    pane(false,0,upper.west-.28,upper.bottom+3.95,1.55,3.50);
    for(const z of [-2.4,2.4])blindWindow(z,upper.west-.40,upper.bottom+2.1,1.50,4.45,false);

    // Paired octagonal western tower shafts with octagonal string-course collars (cleanly outside interior!)
    for(const z of [-4.94,4.94]){
      const tx=upper.west-0.62;
      add(new T.CylinderGeometry(.66,.68,12.15,8),'ashlar',tx,11.75,z,0,Math.PI/8);
      for(const y of [6.15,10.05,14.18,17.70])add(new T.CylinderGeometry(.75,.75,0.20,8),'ashlar',tx,y,z,0,Math.PI/8);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        add(new T.CylinderGeometry(.044,.052,1.45,6),'iron',tx+Math.cos(a)*.50,18.5,z+Math.sin(a)*.50);
      }
      add(new T.CylinderGeometry(.82,.82,.15,8),'iron',tx,17.83,z);
      add(new T.CylinderGeometry(.76,.76,.13,8),'iron',tx,19.13,z);
      add(new T.LatheGeometry([[.72,0],[.76,.1],[.50,.28],[.46,.43],[.63,.63],[.64,.83],[.51,1.03],[.28,1.25],[.14,1.45],[.02,1.74]].map(([r,h])=>new T.Vector2(r,h)),10),'slate',tx,19.22,z);
      box('iron',tx,21.26,z,0.045,0.62,0.045);
      finialSkull.scene.traverse(node=>{
        if(node instanceof T.Mesh){
          const g=node.geometry.clone(),p=g.attributes.position,oldIndex=g.index;
          const seen=new Set<string>(),indices:number[]=[];
          // One repeated source-LOD triangle: clean this owned finial copy,
          // never the original skull GLBs or the shared skeletal instances.
          for(let i=0;i<(oldIndex?.count??p.count);i+=3){
            const tri=[0,1,2].map(j=>oldIndex?oldIndex.getX(i+j):i+j);
            const key=tri.map(n=>[p.getX(n),p.getY(n),p.getZ(n)].map(v=>Math.round(v*1e7)).join(',')).sort().join('|');
            if(!seen.has(key)){seen.add(key);indices.push(...tri);}
          }
          g.setIndex(indices);g.applyMatrix4(node.matrixWorld);g.scale(.7,.7,.7);add(g,'gilt',tx,21.65,z,0,-Math.PI/2);
        }
      });
    }

    // Unified Santini Baroque-Gothic west gable with projecting cornice & sculpted ashlar volute coping
    box('ashlar',upper.west-0.62,14.08,0,0.46,0.24,9.2);
    const gable=new T.Shape();
    gable.moveTo(-4.15,0);
    gable.bezierCurveTo(-3.45,0.4,-3.10,1.25,-2.95,2.10);
    gable.bezierCurveTo(-2.65,1.55,-1.95,1.65,-1.25,2.15);
    gable.lineTo(-0.72,3.10);
    gable.lineTo(0,3.88);
    gable.lineTo(0.72,3.10);
    gable.lineTo(1.25,2.15);
    gable.bezierCurveTo(1.95,1.65,2.65,1.55,2.95,2.10);
    gable.bezierCurveTo(3.10,1.25,3.45,0.4,4.15,0);
    gable.closePath();
    add(new T.ExtrudeGeometry(gable,{depth:0.54,bevelEnabled:false,curveSegments:16}),'limestone',upper.west-0.58,14.18,0,0,Math.PI/2);
    const gableCopingPts=gable.getPoints(32).slice(0,-1).map(p=>v(upper.west-0.60,14.18+p.y,-p.x));
    line('ashlar',gableCopingPts,0.085);

    // Sculpted Immaculata / Virgin Mary statue on crescent-moon orb with 12-star gilded halo
    buildImmaculataStatue((g,f,px=0,py=0,pz=0,rx=0,ry=0,rz=0)=>add(g,f as Finish,px,py,pz,rx,ry,rz),upper.west-0.56,18.06,0);

    // Central roof ridge lantern (flèche) with gilded orb & ornate Baroque trefoil-tipped cross
    add(new T.CylinderGeometry(0.48,0.48,0.14,8),'iron',1.0,18.2,0);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;box('iron',1+Math.cos(a)*0.37,18.9,Math.sin(a)*0.37,0.07,1.25,0.07);
    }
    add(new T.CylinderGeometry(0.48,0.48,0.12,8),'iron',1.0,19.55,0);
    add(new T.LatheGeometry([new T.Vector2(0.55,0),new T.Vector2(0.55,0.24),new T.Vector2(0.38,0.5),new T.Vector2(0.18,0.85),new T.Vector2(0.02,1.2)],12),'slate',1.0,19.65,0);
    add(new T.SphereGeometry(0.095,12,10),'gilt',1.0,20.89,0);
    // Beveled Baroque trefoil flèche cross with radiating corner rays
    add(new T.CylinderGeometry(0.020,0.026,0.68,8),'gilt',1.0,21.26,0);
    add(new T.CylinderGeometry(0.018,0.018,0.34,8),'gilt',1.0,21.38,0,0,0,Math.PI/2);
    for(const [dx,dy] of [[0,0.34],[-0.18,0.12],[0.18,0.12]] as const){
      add(new T.SphereGeometry(0.032,8,6),'gilt',1.0+dx,21.26+dy,0);
    }
    for(const a of [Math.PI/4,3*Math.PI/4,-Math.PI/4,-3*Math.PI/4]){
      line('gilt',[v(1.0,21.38,0),v(1.0+Math.cos(a)*0.12,21.38+Math.sin(a)*0.12,0)],0.010);
    }

    // =========================================================================
    // 5. EASTERN PRESBYTERY / CHANCEL & VAULTS
    // =========================================================================
    for(const side of [-1,1]){
      const wallOff=side*4.42-(side>0?.52:0);
      const chOpenings=[-1.75,1.75].map(u=>({u,bottom:1.3,width:1.25,height:4.9,hood:true}));
      wall('limestone',true,8.1,wallOff,upper.bottom,7.55,7.65,.52,chOpenings,side<0?'min':'max');
      wall('render',true,8.1,side<0?-3.89:3.87,upper.bottom,7.55,7.25,.02,chOpenings.map(o=>({...o,hood:false})),side<0?'max':'min');
      box('ashlar',7.85,5.715,side*3.84,6.96,0.13,0.06);
      pane(true,6.35,side*4.42-(side>0?.53:-.02),upper.bottom+1.3,1.16,4.8);
      blindWindow(9.85,side*4.42-(side>0?.62:-.12),upper.bottom+1.3,1.16,4.8);
      for(const bx of [4.55,8.1,11.55]){
        box('ashlar',bx,7.5,side*4.76,.58,3.6,.80);
        box('ashlar',bx,11.05,side*4.68,.50,3.5,.64);
        roofPlane('ashlar',[[bx-.26,12.92,side*4.40],[bx+.26,12.92,side*4.40],[bx+.26,12.74,side*5.02],[bx-.26,12.74,side*5.02]]);
      }
      roofPlane('slate',[[CHANCEL_ROOF_WEST,15.7,0],[10.9,15.7,0],[11.9,13.3,side*4.85],[CHANCEL_ROOF_WEST,13.3,side*4.85]]);
      line('iron',[v(10.9,15.72,0),v(11.9,13.32,side*4.85)],.044);
      box('ashlar',8.05,13.26,side*4.48,7.68,.18,.48);
    }
    line('iron',[v(CHANCEL_ROOF_WEST,15.73,0),v(10.9,15.73,0)],.052);
    // Triumphal chancel arch wall with carved impost capitals & jamb plinths
    wall('render',false,0,4.25,upper.bottom,9.7,8.25,0.35,[{u:0,bottom:0,width:4.1,height:7.75,sill:false,imposts:true}],'both');
    for(const side of [-1,1])box('ashlar',4.42,5.78,side*2.10,.44,.26,.22);
    // East chancel gable wall
    wall('limestone',false,0,11.35,upper.bottom,8.9,7.65,.55,[{u:0,bottom:1.3,width:1.4,height:4.9,hood:true}],'max');
    wall('render',false,0,11.32,upper.bottom,7.8,7.8,.02,[{u:0,bottom:1.3,width:1.4,height:4.9}],'min');
    box('ashlar',11.29,5.715,0,0.06,0.13,7.74);
    pane(false,0,11.37,upper.bottom+1.3,1.3,4.8);
    roofPlane('slate',[[10.9,15.7,0],[11.9,13.3,-4.85],[11.9,13.3,4.85]]);

    // Upper nave barrel vault & transverse ribs on stepped stone corbels
    vaultWeb(-7.15,4.25,4.50);
    for(const x of [-6.95,4.20]){
      line('ashlar',Array.from({length:33},(_,i)=>{
        const t=i/16-1;return v(x,sedlecNaveVaultHeight(x,4.50*t)-0.04,4.50*t);
      }),0.068);
      for(const side of [-1,1]){
        box('ashlar',x,12.34,side*4.36,.32,.18,.26);
        box('ashlar',x,12.16,side*4.40,.24,.18,.18);
      }
    }
    for(const [cx,hx] of [[6.05,1.7],[9.55,1.8]]){
      const hz=CHANCEL_VAULT.halfZ,n=16,position:number[]=[],uv:number[]=[],indices:number[]=[];
      const height=sedlecChancelVaultHeight;
      for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
        const u=i/n*2-1,w=j/n*2-1;position.push(cx+u*hx,height(u,w),w*hz);uv.push(i/n,j/n);
      }
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const k=i*(n+1)+j;indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);add(g,'render');
      for(const sign of [-1,1])line('ashlar',Array.from({length:17},(_,i)=>{
        const u=i/8-1;return v(cx+u*hx,height(u,u*sign)-0.04,u*sign*hz);
      }),0.055);
      add(new T.CylinderGeometry(0.15,0.14,0.08,12),'ashlar',cx,height(0,0)-0.05,0);
    }
    for(const x of [4.66,7.75,11.15])for(const side of [-1,1]){
      const cz=side*3.84;
      add(new T.CylinderGeometry(.15,.18,.24,8),'ashlar',x,5.77,cz);
      add(new T.CylinderGeometry(.11,.12,4.28,10),'ashlar',x,8.02,cz);
      add(new T.CylinderGeometry(.18,.12,.16,8),'ashlar',x,10.22,cz);
      box('ashlar',x,10.33,cz,.40,.10,.36);
    }

    // =========================================================================
    // 6. WEST VESTIBULE, TALL ARCHED PORTAL (1.86m x 3.12m), ARCHED OAK DOORS
    // =========================================================================
    const ent=C.vestibule;
    // Main exterior west portal upgraded from squat 2.25x2.80m (1.24:1) -> tall 1.86m x 3.12m (1.68:1)!
    // Eave raised cleanly to 8.68m (ridge 9.38m) so the upper arched window sits harmoniously above it.
    wall('render',false,0,ent.west,2.0,6.2,6.68,0.44,[
      {u:0,bottom:0.89,width:1.86,height:3.12,segmental:true,sill:false,imposts:true},
      {u:0,bottom:4.44,width:1.72,height:1.98},
    ],'both');
    pane(false,0,ent.west-0.05,6.44,1.66,1.90,true);
    // Terrain-conforming stone foundation socle flanking the west vestibule entrance!
    addFoundationSocle(ent.west,3.16,ent.west,0.95,-1,0,0.08,0.44,0.75);
    addFoundationSocle(ent.west,-0.95,ent.west,-3.16,-1,0,0.08,0.44,0.75);

    // Molded oak outer door frame jambs seated cleanly inside the 0.44m stone doorway reveal
    for(const sgn of [-1,1]){
      box('wood',-19.34,4.02,sgn*0.91,0.14,2.24,0.075);
      // Forged iron pintle hinge blocks linking jamb to door leaves
      for(const hy of [3.31,4.71])add(new T.CylinderGeometry(0.022,0.022,0.08,8),'iron',-19.30,hy,sgn*0.88);
    }
    // Tall paneled oak double entrance doors matching the 1.86m x 3.12m arched portal:
    // Left leaf shut (0.88m wide x 2.22m tall up to transom) + curved arched timber fanlight filling the head
    addPaneledDoorLeaf(-19.32,2.91,-0.45,0,0.88,2.22);
    // Right leaf hinged DIRECTLY at the right door jamb (-19.30, +0.88) and swung smoothly 94° inward
    // (zero detached wall panel, zero wall clipping, central descent walkway 100% open!)
    addPaneledDoorLeaf(-18.86,2.91,0.92,-Math.PI/2+0.07,0.88,2.22);
    // Molded timber transom beam & curved semicircular oak fanlight filling the arch head above the doors
    box('wood',-19.34,5.14,0,0.16,0.11,1.90);
    const fanShape=new T.Shape();
    fanShape.moveTo(-0.92,0);fanShape.absellipse(0,0,0.92,0.88,Math.PI,0,true);fanShape.closePath();
    add(new T.ExtrudeGeometry(fanShape,{depth:0.06,bevelEnabled:false,curveSegments:20}),'wood',-19.36,5.16,0,0,Math.PI/2);
    for(let a=1;a<6;a++){
      const ang=(a/6)*Math.PI;
      line('iron',[v(-19.38,5.18,0),v(-19.38,5.18+Math.sin(ang)*0.84,Math.cos(ang)*0.88)],0.015);
    }

    // Lower vestibule side walls (tall eaves 8.68m, side windows cleanly clear of stairs) + rainwater downspouts
    for(const side of [-1,1]){
      wall('render',true,-15.9,side*3.1-(side>0?0.42:0),2.0,7.6,6.68,0.42,[{u:0,bottom:3.38,width:1.25,height:2.28}],'both');
      pane(true,-15.9,side*3.1-(side>0?0.43:-0.02),5.38,1.17,2.20);
      box('ashlar',-15.9,8.74,side*3.12,8.08,0.18,0.38);
      // Vestibule eaves gutter & straight vertical cylindrical rainwater downspout with collar brackets
      line('iron',[v(-19.82,8.82,side*3.34),v(-13.30,8.82,side*3.34)],0.044);
      line('iron',[v(-19.62,8.80,side*3.32),v(-19.62,8.52,side*3.17)],0.032);
      add(new T.CylinderGeometry(0.032,0.032,5.50,8),'iron',-19.62,5.77,side*3.17);
      for(const cy of [4.2,5.8,7.4])box('iron',-19.62,cy,side*3.14,0.08,0.04,0.09);
    }
    box('ashlar',-19.72,8.74,0,0.36,0.18,6.56);
    roofPlane('slate',[[-20.0,8.86,-3.45],[-12.0,8.86,-3.45],[-13.3,9.40,0],[-18.7,9.40,0]]);
    roofPlane('slate',[[-18.7,9.40,0],[-13.3,9.40,0],[-12.0,8.86,3.45],[-20.0,8.86,3.45]]);
    roofPlane('slate',[[-20.0,8.86,-3.45],[-18.7,9.40,0],[-20.0,8.86,3.45]]);
    roofPlane('slate',[[-12.0,8.86,3.45],[-13.3,9.40,0],[-12.0,8.86,-3.45]]);
    line('iron',[v(-18.7,9.42,0),v(-13.3,9.42,0)],.045);

    // Carved granite entrance threshold stone flush with the cobblestone approach (top = 2.92m, buried 0.25m)
    box('ashlar',-19.58,2.80,0,0.92,0.24,2.20);
    // Seventeen stone descent treads from entrance down to lower ossuary floor Y=0 + wall handrails
    for(let i=0;i<C.descent.steps;i++){
      const y=C.cemeteryGround-(i+1)*C.descent.rise,x=C.descent.west+(i+0.5)*C.descent.tread;
      box('ashlar',x,y-0.07,0,C.descent.tread,0.14,C.descent.width);
      box('darkStone',x,y-0.22,0,C.descent.tread,0.3,C.descent.width+0.12);
    }
    for(const side of [-1,1]){
      line('iron',[v(-18.75,3.58,side*1.26),v(-10.85,0.96,side*1.26)],0.022);
      for(let k=0;k<4;k++){
        const u=k/3,hx=T.MathUtils.lerp(-18.4,-11.2,u),hy=T.MathUtils.lerp(3.46,1.08,u);
        box('iron',hx,hy,side*1.30,0.03,0.03,0.10);
      }
    }
    for(const z of [-1.48,1.48])box('render',-15.1,2.78,z,8.9,5.56,0.3);
    // Clean plastered entrance passage ceiling enclosing the descent tunnel cleanly behind the x=-19.36 fanlight
    box('render',-16.24,5.50,0,5.96,0.12,3.26);

    // =========================================================================
    // 7. EXTERIOR TWIN STAIRCASES & TALL-ARCHED UPPER T-SHAPED VESTIBULE
    // =========================================================================
    const stairRun=C.upperStair.east-C.upperStair.west;
    const stairRiseTotal=C.upperFloor-C.upperStair.base;
    const stairSlopeAngle=Math.atan2(stairRiseTotal,stairRun);
    const stairDiagLen=Math.hypot(stairRun,stairRiseTotal);
    for(const side of [-1,1]){
      // Stepped masonry bed meets the underside of each tread. The previous
      // sloping bed overlapped coplanar tread side faces across triangular areas.
      // A 1 cm stone overhang exposes a real return instead of competing faces.
      const carriage=new T.Shape();
      carriage.moveTo(C.upperStair.west,2.0);
      carriage.lineTo(-12.05,2.0);
      carriage.lineTo(-12.05,C.upperFloor-.14);
      carriage.lineTo(C.upperStair.east,C.upperFloor-.14);
      for(let i=C.upperStair.steps-1;i>=0;i--){
        const x=C.upperStair.west+i*C.upperStair.tread;
        carriage.lineTo(x,C.upperStair.base+(i+1)*C.upperStair.rise-.14);
        if(i>0)carriage.lineTo(x,C.upperStair.base+i*C.upperStair.rise-.14);
      }
      carriage.closePath();
      const carriageGeometry=new T.ExtrudeGeometry(carriage,{depth:2.10,bevelEnabled:false});
      removeSedlecDegenerateTriangles(carriageGeometry);
      add(carriageGeometry,'render',0,0,side<0?-5.19:3.09);

      // Granite landing sill step at the foot of each stair joining paved approach & vestibule corner cleanly
      box('ashlar',C.upperStair.west-0.24,C.upperStair.base-0.07,side*4.14,0.52,0.16,2.14);
      for(let i=0;i<C.upperStair.steps;i++){
        const x=C.upperStair.west+(i+0.5)*C.upperStair.tread,y=C.upperStair.base+(i+1)*C.upperStair.rise;
        box('ashlar',x,y-0.07,side*4.14,C.upperStair.tread,0.14,2.12);
      }
      // Landing surface is part of the disjoint upper floor schedule above.
      // Carved granite threshold sill spanning the upper T-vestibule landing archway cleanly
      box('ashlar',-13.28,5.658,side*4.40,0.42,0.018,1.56);

      // Outer sloping cheek wall grounded solidly + terrain-conforming stone foundation socle!
      const cheek=new T.Shape();
      cheek.moveTo(C.upperStair.west,2.0);
      cheek.lineTo(-12.05,2.0);
      cheek.lineTo(-12.05,C.upperFloor+0.48);
      cheek.lineTo(C.upperStair.east,C.upperFloor+0.48);
      cheek.lineTo(C.upperStair.west,C.upperStair.base+0.54);
      cheek.closePath();
      add(new T.ExtrudeGeometry(cheek,{depth:0.24,bevelEnabled:false}),'render',0,0,side<0?-5.42:5.18);
      addFoundationSocle(C.upperStair.west-0.14,side*5.42,-12.02,side*5.42,0,side,0.08,0.44,0.75);

      // Dressed chamfered stone saddleback parapet coping slab (replaces raw round tube!)
      // Anchored cleanly between lower newel pier (x=-19.82) and engaged upper corner newel pier (x=-13.30)
      const copingMidX=(C.upperStair.west+C.upperStair.east)*0.5;
      const copingMidY=(C.upperStair.base+0.54+C.upperFloor+0.48)*0.5+0.04;
      const copingSlab=new T.BoxGeometry(stairDiagLen+0.20,0.11,0.32);
      copingSlab.rotateZ(stairSlopeAngle);
      add(copingSlab,'ashlar',copingMidX,copingMidY,side*5.30);
      const copingRidge=new T.BoxGeometry(stairDiagLen+0.18,0.055,0.18);
      copingRidge.rotateZ(stairSlopeAngle);
      add(copingRidge,'limestone',copingMidX,copingMidY+0.06,side*5.30);
      // Molded stone stringer trim along outer stair cheek wall beneath steps
      const stringer=new T.BoxGeometry(stairDiagLen+0.12,0.09,0.06);
      stringer.rotateZ(stairSlopeAngle);
      add(stringer,'ashlar',copingMidX,copingMidY-0.56,side*5.43);

      // Engaged upper corner stone newel pier running cleanly down into the stair cheek wall (no overhanging bottom!)
      box('ashlar',-13.28,C.upperFloor+0.12,side*5.30,0.38,0.96,0.38);
      box('ashlar',-13.28,C.upperFloor+0.63,side*5.30,0.44,0.08,0.44);

      // Carved stone newel pier at the foot of each exterior staircase (buried deeply below grade)
      box('ashlar',C.upperStair.west-0.12,2.78,side*5.30,0.46,1.72,0.46);
      box('ashlar',C.upperStair.west-0.12,3.69,side*5.30,0.54,0.10,0.54);
      const capPyr=new T.CylinderGeometry(0.04,0.29,0.16,4);
      capPyr.rotateY(Math.PI/4);add(capPyr,'ashlar',C.upperStair.west-0.12,3.82,side*5.30);

      // Wrought-iron wall-mounted handrail passing cleanly below the vestibule side window sill
      line('iron',[v(C.upperStair.west+0.12,C.upperStair.base+0.78,side*3.20),v(C.upperStair.east-0.08,C.upperFloor+0.72,side*3.20)],0.022);
      for(let k=0;k<4;k++){
        const u=k/3,hx=T.MathUtils.lerp(C.upperStair.west+0.35,C.upperStair.east-0.30,u);
        const hy=T.MathUtils.lerp(C.upperStair.base+0.86,C.upperFloor+0.64,u);
        box('iron',hx,hy,side*3.15,0.03,0.03,0.12);
      }
    }

    // Tall-arched T-shaped upper vestibule (wall height 3.22m => eaves 8.87m, ridge 9.44m)
    // All 4 Gothic arches upgraded from squat 1.50x2.15m -> noble 1.40m x 2.76m (H:W = 1.97:1)!
    wall('render',false,0,-13.3,5.65,10.3,3.22,.30,[-4.4,4.4].map(u=>({u,bottom:0,width:1.40,height:2.76,sill:false,imposts:true})),'both');
    for(const side of [-1,1]){
      wall('render',true,-10.5,side*5.3-(side>0?.3:0),5.65,5.6,3.22,.30,[{u:0,bottom:0,width:1.40,height:2.76,sill:false,imposts:true}],'both');
      box('ashlar',-10.45,8.88,side*5.34,5.96,0.16,0.34);
      roofPlane('slate',[[-13.45,8.94,side*5.45],[-7.55,8.94,side*5.45],[-7.55,9.44,0],[-13.45,9.44,0]]);
    }
    box('render',-10.25,8.86,0,6.20,0.12,10.10);
    box('ashlar',-13.34,8.88,0,0.34,0.16,10.88);
    line('iron',[v(-13.45,9.46,0),v(-7.55,9.46,0)],.042);

    // Base vertices precede upper-only fabric in the SAME material batch. An
    // investigator inside the lower room cannot see roofs through the solid
    // deck. Changing drawRange removes that occluded submission without extra
    // exterior draw calls, copies, LOD reduction or lost visible detail.
    const batches:Batch[]=[...parts].map(([finish,geometries])=>{
      const base:T.BufferGeometry[]=[],upper:T.BufferGeometry[]=[];
      for(const g of geometries){g.computeBoundingBox();(g.boundingBox!.min.y>=C.upperFloor?upper:base).push(g);}
      return {finish,geometry:mergeGeometries([...base,...upper]),lowerVertexCount:base.reduce((n,g)=>n+g.attributes.position.count,0)};
    });
    for(const geometries of parts.values())for(const g of geometries)g.dispose();
    const materials=createSedlecArchitecturalMaterials();
    return {batches,materials};
  },[finialSkull]);
  useEffect(()=>()=>{built.batches.forEach(b=>b.geometry.dispose());Object.values(built.materials).forEach(m=>m.dispose());},[built]);
  return <group ref={root} name='sedlec-rebuilt-architecture' dispose={null}>{built.batches.map(b=><mesh key={b.finish} name={`sedlec-rebuilt-${b.finish}`} userData={{sedlecLowerVertexCount:b.lowerVertexCount}} geometry={b.geometry} material={built.materials[b.finish]} castShadow={b.finish!=='glass'} receiveShadow/>)}</group>;
}
