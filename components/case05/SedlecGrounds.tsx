'use client';

import {useEffect,useMemo} from 'react';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SEDLEC_SITE,sedlecSiteHeight} from './sedlecSurveyData';

/** The OSM enclosure is registered to the same coordinates as the 2013 aerial.
 * Continuous terrain-conforming masonry walls, pitched stone coping, wrought-iron
 * gate leaves with spearhead finials, and zero-overlap terrain-hugging paving.
 */
export default function SedlecGrounds(){
  const built=useMemo(()=>{
    const pieces:T.BufferGeometry[]=[],coping:T.BufferGeometry[]=[],iron:T.BufferGeometry[]=[],paved:T.BufferGeometry[]=[];
    const pushGeom=(target:T.BufferGeometry[],g:T.BufferGeometry)=>{
      if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
      const flat=g.index?g.toNonIndexed():g;
      if(flat!==g)g.dispose();
      target.push(flat);
    };
    const addBox=(target:T.BufferGeometry[],x:number,y:number,z:number,w:number,h:number,d:number,yaw=0)=>{
      const g=new T.BoxGeometry(w,h,d);
      if(yaw)g.rotateY(yaw);
      g.translate(x,y,z);
      pushGeom(target,g);
    };

    // Continuous terrain-following cemetery boundary wall (no overlapping box seams)
    const addWallStrip=(pts:[number,number][])=>{
      if(pts.length<2)return;
      const wallPos:number[]=[],capPos:number[]=[];
      const emitQuad=(arr:number[],a:[number,number,number],b:[number,number,number],c:[number,number,number],d:[number,number,number])=>{
        arr.push(...a,...b,...c,...a,...c,...d);
      };
      const halfW=0.225,socHalfW=0.29,capHalfW=0.31,wallH=1.78,capH=0.12,ridgeH=0.19;
      // Compute smooth outward normals at each point
      const normals:[number,number][]=pts.map((_,i)=>{
        const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)];
        const dx=next[0]-prev[0],dz=next[1]-prev[1],len=Math.hypot(dx,dz)||1;
        return [-dz/len,dx/len];
      });
      let accDist=0;
      for(let i=0;i<pts.length-1;i++){
        const [ax,az]=pts[i],[bx,bz]=pts[i+1];
        const [nax,naz]=normals[i],[nbx,nbz]=normals[i+1];
        const segLen=Math.hypot(bx-ax,bz-az);
        const ga=sedlecSiteHeight(ax,az),gb=sedlecSiteHeight(bx,bz);
        const y0a=ga-0.65,y1a=ga+wallH-0.06,y0b=gb-0.65,y1b=gb+wallH-0.06;
        const saTop=ga+0.34,sbTop=gb+0.34;
        // Left & right main masonry wall faces
        const al0:[number,number,number]=[ax+nax*halfW,y0a,az+naz*halfW];
        const al1:[number,number,number]=[ax+nax*halfW,y1a,az+naz*halfW];
        const bl0:[number,number,number]=[bx+nbx*halfW,y0b,bz+nbz*halfW];
        const bl1:[number,number,number]=[bx+nbx*halfW,y1b,bz+nbz*halfW];
        const ar0:[number,number,number]=[ax-nax*halfW,y0a,az-naz*halfW];
        const ar1:[number,number,number]=[ax-nax*halfW,y1a,az-naz*halfW];
        const br0:[number,number,number]=[bx-nbx*halfW,y0b,bz-nbz*halfW];
        const br1:[number,number,number]=[bx-nbx*halfW,y1b,bz-nbz*halfW];
        emitQuad(wallPos,al0,bl0,bl1,al1);
        emitQuad(wallPos,br0,ar0,ar1,br1);
        if(i===0)emitQuad(wallPos,ar0,al0,al1,ar1);
        if(i===pts.length-2)emitQuad(wallPos,bl0,br0,br1,bl1);

        // Protruding buried stone foundation socle + chamfered drip bevel on BOTH wall faces!
        const sal0:[number,number,number]=[ax+nax*socHalfW,y0a,az+naz*socHalfW];
        const sal1:[number,number,number]=[ax+nax*socHalfW,saTop,az+naz*socHalfW];
        const sbl0:[number,number,number]=[bx+nbx*socHalfW,y0b,bz+nbz*socHalfW];
        const sbl1:[number,number,number]=[bx+nbx*socHalfW,sbTop,bz+nbz*socHalfW];
        const sar0:[number,number,number]=[ax-nax*socHalfW,y0a,az-naz*socHalfW];
        const sar1:[number,number,number]=[ax-nax*socHalfW,saTop,az-naz*socHalfW];
        const sbr0:[number,number,number]=[bx-nbx*socHalfW,y0b,bz-nbz*socHalfW];
        const sbr1:[number,number,number]=[bx-nbx*socHalfW,sbTop,bz-nbz*socHalfW];
        const walB:[number,number,number]=[ax+nax*halfW,saTop+0.055,az+naz*halfW];
        const wblB:[number,number,number]=[bx+nbx*halfW,sbTop+0.055,bz+nbz*halfW];
        const warB:[number,number,number]=[ax-nax*halfW,saTop+0.055,az-naz*halfW];
        const wbrB:[number,number,number]=[bx-nbx*halfW,sbTop+0.055,bz-nbz*halfW];
        emitQuad(wallPos,sal0,sbl0,sbl1,sal1);
        emitQuad(wallPos,sal1,sbl1,wblB,walB);
        emitQuad(wallPos,sbr0,sar0,sar1,sbr1);
        emitQuad(wallPos,sbr1,sar1,warB,wbrB);

        // Periodic engaged masonry wall buttress pilasters every ~12m for authentic churchyard structure
        accDist+=segLen;
        if(accDist>12.0&&i>1&&i<pts.length-3){
          accDist=0;
          const yaw=Math.atan2(bx-ax,bz-az);
          addBox(pieces,ax,ga+0.68,az,0.58,2.16,0.52,yaw);
          addBox(coping,ax,ga+1.82,az,0.70,0.14,0.62,yaw);
        }

        // Pitched weathered stone coping cap (saddleback profile)
        const cal0:[number,number,number]=[ax+nax*capHalfW,y1a,az+naz*capHalfW];
        const cal1:[number,number,number]=[ax+nax*capHalfW,y1a+capH,az+naz*capHalfW];
        const cbl0:[number,number,number]=[bx+nbx*capHalfW,y1b,bz+nbz*capHalfW];
        const cbl1:[number,number,number]=[bx+nbx*capHalfW,y1b+capH,bz+nbz*capHalfW];
        const car0:[number,number,number]=[ax-nax*capHalfW,y1a,az-naz*capHalfW];
        const car1:[number,number,number]=[ax-nax*capHalfW,y1a+capH,az-naz*capHalfW];
        const cbr0:[number,number,number]=[bx-nbx*capHalfW,y1b,bz-nbz*capHalfW];
        const cbr1:[number,number,number]=[bx-nbx*capHalfW,y1b+capH,bz-nbz*capHalfW];
        const caR:[number,number,number]=[ax,y1a+ridgeH,az];
        const cbR:[number,number,number]=[bx,y1b+ridgeH,bz];
        // Coping vertical edges + pitched slopes + underside drip ledges
        emitQuad(capPos,cal0,cbl0,cbl1,cal1);
        emitQuad(capPos,cbr0,car0,car1,cbr1);
        emitQuad(capPos,cal1,cbl1,cbR,caR);
        emitQuad(capPos,caR,cbR,cbr1,car1);
        emitQuad(capPos,al1,bl1,cbl0,cal0);
        emitQuad(capPos,car0,cbr0,br1,ar1);
        if(i===0){
          emitQuad(capPos,car0,cal0,cal1,car1);
          capPos.push(...car1,...cal1,...caR);
        }
        if(i===pts.length-2){
          emitQuad(capPos,cbl0,cbr0,cbr1,cbl1);
          capPos.push(...cbl1,...cbr1,...cbR);
        }
      }
      for(const [arr,target] of [[wallPos,pieces],[capPos,coping]] as const){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(arr,3));
        g.computeVertexNormals();
        pushGeom(target,g);
      }
    };

    const boundary=SEDLEC_SITE.walls[0].points;
    let currentRun:[number,number][]=[];
    for(let i=0;i<boundary.length-1;i++){
      const [ax,az]=boundary[i],[bx,bz]=boundary[i+1];
      const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz),count=Math.max(1,Math.ceil(length/2.0));
      for(let j=0;j<=count;j++){
        if(i>0&&j===0)continue;
        const t=j/count,x=ax+dx*t,z=az+dz*t;
        const inGate=x<-30.7&&x>-33.4&&Math.abs(z)<1.75;
        if(inGate){
          if(currentRun.length>=2)addWallStrip(currentRun);
          currentRun=[];
        }else{
          currentRun.push([x,z]);
        }
      }
    }
    if(currentRun.length>=2)addWallStrip(currentRun);

    // High-craft Bohemian Baroque stone cemetery gate piers:
    // Deep buried footing, chamfered drip plinth, paneled masonry shaft with stone quoins,
    // multi-stepped stone cornice, and sculpted turned Baroque ball-and-urn finials!
    for(const [x,z,side] of [[-31.9,-1.8,-1],[-32.15,1.8,1]] as const){
      const y=sedlecSiteHeight(x,z);
      // Deeply buried stone footing + beveled base plinth
      addBox(pieces,x,y-0.08,z,.90,.84,.90);
      addBox(pieces,x,y+0.39,z,.82,.10,.82);
      // Recessed-panel pier shaft (outer masonry core + 4 vertical corner quoin strips)
      addBox(pieces,x,y+1.26,z,.68,1.66,.68);
      for(const dx of [-.31,.31])for(const dz of [-.31,.31]){
        addBox(pieces,x+dx,y+1.26,z+dz,.12,1.62,.12);
      }
      // Subtle sculpted raised panel frame on west & east pier faces
      for(const fx of [-.345,.345]){
        addBox(pieces,x+fx,y+1.26,z,.025,1.18,.42);
      }
      // Wall-to-pillar masonry transition wing sealing the outer side into the perimeter wall
      addBox(pieces,x,y+0.78,z+side*0.58,.52,2.10,.56);
      addBox(coping,x,y+1.84,z+side*0.58,.64,0.14,.64);
      // Multi-stepped Baroque stone cornice (architrave + frieze + overhanging drip cap)
      addBox(pieces,x,y+2.13,z,.78,.09,.78);
      addBox(coping,x,y+2.24,z,.92,.13,.92);
      addBox(coping,x,y+2.34,z,.74,.08,.74);
      // Turned Baroque stone ball-on-pedestal finial (authentic Czech churchyard gate crown)
      const finial=new T.LatheGeometry([
        [0.24,0],[0.24,0.06],[0.15,0.12],[0.11,0.18],[0.19,0.28],
        [0.21,0.38],[0.17,0.48],[0.08,0.54],[0.04,0.60],[0.01,0.64],
      ].map(([r,h])=>new T.Vector2(r,h)),16);
      finial.translate(x,y+2.38,z);
      pushGeom(pieces,finial);
    }

    // Crafted wrought-iron cemetery gate leaves with forged pintle hinges bolted into stone blocks,
    // arched Baroque top scrollwork cresting, diagonal tie-bar, lock box & drop-bolt cane rod!
    for(const side of [-1,1]){
      const x=side<0?-31.9:-32.15,z=side*1.8,ground=sedlecSiteHeight(x,z);
      const leafLen=1.66;
      const metal=(xx:number,yy:number,w:number,h:number,d=.026)=>addBox(iron,xx,ground+yy,z,w,h,d);
      // Horizontal rails (bottom, lower-mid, upper frieze, top)
      for(const yy of [.20,.46,1.24,1.46])metal(x-leafLen/2,yy,leafLen,.036,.030);
      // Heavy hinge stile + lock stile
      metal(x-.04,.88,.046,1.56,.040);
      metal(x-leafLen,.88,.042,1.56,.038);
      // Forged iron pintle-and-strap hinges anchored solidly into the stone pier masonry
      for(const hy of [.34,1.36]){
        addBox(pieces,x-.35,ground+hy,z,.14,.14,.16); // dressed stone hinge block
        metal(x-.14,hy,.48,.048,.044);                 // forged hinge strap
        const pintle=new T.CylinderGeometry(.024,.024,.09,8);
        pintle.translate(x-.04,ground+hy,z);pushGeom(iron,pintle);
      }
      // Diagonal structural tie-bar bracing the gate leaf against sag
      const diag=new T.BoxGeometry(Math.hypot(leafLen-.08,0.78),.022,.020);
      diag.rotateZ(Math.atan2(0.78,leafLen-.08));
      diag.translate(x-leafLen/2,ground+0.85,z);
      pushGeom(iron,diag);
      // Forged central lock box, latch ring & vertical drop-bolt cane rod at the meeting stile
      metal(x-leafLen+.07,0.92,.14,.18,.048);
      const latchRing=new T.TorusGeometry(.045,.009,6,12);
      latchRing.translate(x-leafLen+.07,ground+0.84,z+0.032);pushGeom(iron,latchRing);
      metal(x-leafLen+.03,0.42,.016,.84,.016); // cane drop-bolt rod
      // Carved granite gate-stop block embedded in the cobbles beneath the open gate tip
      addBox(pieces,x-leafLen,ground+.03,z,.20,.14,.18);
      // Vertical pickets with gracefully rising Baroque arched profile, spearhead collars & scroll frieze
      const picketCount=10;
      for(let i=0;i<=picketCount;i++){
        const u=i/picketCount;
        const px=x-u*leafLen;
        const archRise=Math.sin(u*Math.PI)*0.22+(u>0.6?(u-0.6)*0.28:0);
        const h=(i===0||i===picketCount?1.56:1.42)+archRise;
        metal(px,.20+h/2,.020,h,.020);
        // Forged collar ring + diamond spearhead finial
        const collar=new T.CylinderGeometry(.022,.022,.025,6);
        collar.translate(px,ground+.20+h,z);pushGeom(iron,collar);
        const spear=new T.ConeGeometry(.024,.12,4);
        spear.rotateY(Math.PI/4);spear.translate(px,ground+.20+h+.065,z);
        pushGeom(iron,spear);
        // Ornamental wrought-iron rings & C-scrolls in the upper frieze band (y=1.24..1.46)
        if(i<picketCount){
          const ring=new T.TorusGeometry(.064,.012,6,14);
          ring.translate(px-leafLen/(picketCount*2),ground+1.35,z);
          pushGeom(iron,ring);
          if(i%2===0){
            const scroll=new T.TorusGeometry(.055,.010,6,12,Math.PI*1.35);
            scroll.translate(px-leafLen/(picketCount*2),ground+0.33,z);
            pushGeom(iron,scroll);
          }
        }
      }
    }

    // Continuous terrain-conforming cobblestone ribbon builder:
    // Samples sedlecSiteHeight at EVERY cross-section vertex so sloping terrain
    // never causes jagged sawtooth Z-fighting or floating slab edges.
    const addTerrainRibbon=(spine:[number,number][],halfWidth:number,acrossSegs=6,lift=0.042)=>{
      const pos:number[]=[],uvs:number[]=[],idx:number[]=[];
      const cols=acrossSegs+3; // left skirt, left kerb..right kerb (acrossSegs+1), right skirt
      const normals:[number,number][]=spine.map((_,i)=>{
        const prev=spine[Math.max(0,i-1)],next=spine[Math.min(spine.length-1,i+1)];
        const dx=next[0]-prev[0],dz=next[1]-prev[1],len=Math.hypot(dx,dz)||1;
        return [-dz/len,dx/len];
      });
      let dist=0;
      for(let i=0;i<spine.length;i++){
        if(i>0)dist+=Math.hypot(spine[i][0]-spine[i-1][0],spine[i][1]-spine[i-1][1]);
        const [cx,cz]=spine[i],[nx,nz]=normals[i];
        // Miter scaling at sharp corners
        let miter=1;
        if(i>0&&i<spine.length-1){
          const d1x=spine[i][0]-spine[i-1][0],d1z=spine[i][1]-spine[i-1][1];
          const l1=Math.hypot(d1x,d1z)||1;
          const n1x=-d1z/l1,n1z=d1x/l1;
          miter=Math.min(1.45,1/Math.max(0.55,n1x*nx+n1z*nz));
        }
        const hw=halfWidth*miter;
        // Left buried kerb skirt
        const lx=cx-nx*(hw+0.06),lz=cz-nz*(hw+0.06);
        pos.push(lx,sedlecSiteHeight(lx,lz)-0.08,lz);uvs.push(dist,-0.08);
        // Across top surface
        for(let j=0;j<=acrossSegs;j++){
          const t=j/acrossSegs*2-1;
          const px=cx+nx*hw*t,pz=cz+nz*hw*t;
          const crown=(1-t*t)*0.012; // subtle cobblestone camber
          pos.push(px,sedlecSiteHeight(px,pz)+lift+crown,pz);
          uvs.push(dist,(t*0.5+0.5)*halfWidth*2);
        }
        // Right buried kerb skirt
        const rx=cx+nx*(hw+0.06),rz=cz+nz*(hw+0.06);
        pos.push(rx,sedlecSiteHeight(rx,rz)-0.08,rz);uvs.push(dist,halfWidth*2+0.08);
      }
      for(let i=0;i<spine.length-1;i++){
        for(let j=0;j<cols-1;j++){
          const a=i*cols+j,b=(i+1)*cols+j,c=(i+1)*cols+j+1,d=i*cols+j+1;
          idx.push(a,c,b,a,d,c);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      g.setIndex(idx);
      g.computeVertexNormals();
      pushGeom(paved,g);
    };

    // West entrance cobblestone approach path meeting Zámecká street pedestrian sidewalk cleanly at x=-33.9!
    const westApproach:[number,number][]=[];
    // Abut the sidewalk's inner kerb at x=-33.65. The former -33.9 start
    // overlaid 25 cm of a second near-coplanar cambered paving ribbon.
    for(let x=-33.65;x<=-19.70;x+=0.6)westApproach.push([x,0]);
    if(westApproach[westApproach.length-1][0]<-19.72)westApproach.push([-19.70,0]);
    addTerrainRibbon(westApproach,1.52,8,0.044);

    // Dressed granite kerbstone edging (obrubníky) flanking the west approach path & gate threshold beam
    const gateY=sedlecSiteHeight(-32.02,0);
    addBox(pieces,-32.02,gateY+0.02,0,0.42,0.14,3.16); // carved granite cemetery gate threshold sill
    for(const side of [-1,1]){
      for(let x=-33.6;x<=-21.2;x+=1.15){
        const ky=sedlecSiteHeight(x,side*1.58);
        addBox(pieces,x,ky+0.02,side*1.58,1.12,0.14,0.13);
      }
    }

    // Zámecká street pedestrian cobblestone sidewalk (N-S outside the cemetery wall) + granite street kerb
    const sidewalk:[number,number][]=[];
    for(let z=-28;z<=28;z+=1.0)sidewalk.push([-35.0,z]);
    addTerrainRibbon(sidewalk,1.35,4,0.042);
    for(let z=-27.5;z<=27.5;z+=1.35){
      const ky=sedlecSiteHeight(-36.42,z);
      addBox(pieces,-36.42,ky+0.015,z,0.16,0.16,1.30);
    }

    // Lateral cobblestone stair approach pads connecting the west forecourt cleanly to BOTH exterior stairs
    for(const side of [-1,1]){
      const wing:[number,number][]=[];
      for(let d=1.52;d<=5.52;d+=0.55)wing.push([-20.42,side*d]);
      wing.push([-20.42,side*5.54]);
      addTerrainRibbon(wing,0.88,4,0.036);
      // Granite forecourt kerb edging the outer west face of each stair pad
      for(let d=1.85;d<=5.35;d+=1.15){
        const ky=sedlecSiteHeight(-21.34,side*d);
        addBox(pieces,-21.34,ky+0.015,side*d,0.12,0.13,1.10);
      }
    }

    // Continuous U-shaped church perimeter footpath (North -> NE -> East -> SE -> South)
    // Inner edge sits cleanly at z = ±12.23, x = +12.48
    const circuit:[number,number][]=[];
    for(let x=-13.0;x<13.0;x+=0.8)circuit.push([x,-12.90]);
    circuit.push([13.0,-12.90]);
    for(let z=-12.2;z<12.2;z+=0.8)circuit.push([13.0,z]);
    circuit.push([13.0,12.90]);
    for(let x=12.2;x>=-13.0;x-=0.8)circuit.push([x,12.90]);
    addTerrainRibbon(circuit,0.72,4,0.042);

    // Continuous terrain-conforming crushed-gravel perimeter drainage apron sealing
    // every foundation-to-ground transition around the church, stairs, and vestibule
    // (sits cleanly at lift=0.018m beneath footpath kerbs so zero Z-fighting ever occurs).
    const gravel:T.BufferGeometry[]=[];
    const addGravelStrip=(ax:number,az:number,bx:number,bz:number,nx:number,nz:number,width=0.68)=>{
      const len=Math.hypot(bx-ax,bz-az),segs=Math.max(2,Math.ceil(len/0.55));
      const pos:number[]=[],uvs:number[]=[],idx:number[]=[];
      const dx=(bx-ax)/len,dz=(bz-az)/len;
      const flip=(dx*nz-dz*nx)>0;
      for(let i=0;i<=segs;i++){
        const t=i/segs,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
        const xIn=x-nx*0.04,zIn=z-nz*0.04;
        const xMid=x+nx*(width*0.72),zMid=z+nz*(width*0.72);
        const xOut=x+nx*width,zOut=z+nz*width;
        pos.push(
          xIn,sedlecSiteHeight(xIn,zIn)+0.020,zIn,
          xMid,sedlecSiteHeight(xMid,zMid)+0.018,zMid,
          xOut,sedlecSiteHeight(xOut,zOut)-0.04,zOut,
        );
        uvs.push(t*len,0,t*len,width*0.72,t*len,width);
      }
      for(let i=0;i<segs;i++){
        for(let j=0;j<2;j++){
          const a=i*3+j,b=(i+1)*3+j,c=(i+1)*3+j+1,d=i*3+j+1;
          if(flip)idx.push(a,c,b,a,d,c);else idx.push(a,b,c,a,c,d);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      g.setIndex(idx);
      g.computeVertexNormals();
      pushGeom(gravel,g);
    };
    addGravelStrip(-12.35,-11.98,12.25,-11.98,0,-1,0.65);  // North foundation apron
    addGravelStrip(11.98,-12.25,11.98,12.25,1,0,0.82);     // East foundation apron
    addGravelStrip(12.25,11.98,-12.35,11.98,0,1,0.65);     // South foundation apron
    addGravelStrip(-12.18,12.25,-12.18,5.38,-1,0,0.74);    // West south flank apron
    addGravelStrip(-12.18,-5.38,-12.18,-12.25,-1,0,0.74);  // West north flank apron
    addGravelStrip(-19.85,5.50,-12.05,5.50,0,1,0.68);      // South stair cheek apron
    addGravelStrip(-12.05,-5.50,-19.85,-5.50,0,-1,0.68);   // North stair cheek apron

    // Zámecká street weathered asphalt/granite-sett carriageway outside the pedestrian sidewalk
    const roadRibbon=(spine:[number,number][],halfWidth:number)=>{
      const pos:number[]=[],uvs:number[]=[],idx:number[]=[];
      const across=6,cols=across+3;
      let dist=0;
      for(let i=0;i<spine.length;i++){
        if(i>0)dist+=Math.hypot(spine[i][0]-spine[i-1][0],spine[i][1]-spine[i-1][1]);
        const [cx,cz]=spine[i];
        pos.push(cx-halfWidth-0.12,sedlecSiteHeight(cx-halfWidth-0.12,cz)-0.12,cz);uvs.push(dist,-0.1);
        for(let j=0;j<=across;j++){
          const t=j/across*2-1,px=cx+t*halfWidth;
          const crown=(1-t*t)*0.035;
          pos.push(px,sedlecSiteHeight(px,cz)+0.022+crown,cz);uvs.push(dist,(t*0.5+0.5)*halfWidth*2);
        }
        pos.push(cx+halfWidth+0.12,sedlecSiteHeight(cx+halfWidth+0.12,cz)-0.12,cz);uvs.push(dist,halfWidth*2+0.1);
      }
      for(let i=0;i<spine.length-1;i++){
        for(let j=0;j<cols-1;j++){
          const a=i*cols+j,b=(i+1)*cols+j,c=(i+1)*cols+j+1,d=i*cols+j+1;
          idx.push(a,c,b,a,d,c);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      g.setIndex(idx);g.computeVertexNormals();
      return g;
    };
    const streetSpine:[number,number][]=[];
    for(let z=-38;z<=38;z+=1.5)streetSpine.push([-39.6,z]);
    const streetGeo=roadRibbon(streetSpine,3.25);

    const wall=mergeGeometries(pieces),path=mergeGeometries(paved),caps=mergeGeometries(coping),gate=mergeGeometries(iron),apron=mergeGeometries(gravel);
    [...pieces,...paved,...coping,...iron,...gravel].forEach(g=>g.dispose());
    const stone=new T.MeshStandardMaterial({color:'#b2aa98',roughness:.95});
    const paving=new T.MeshStandardMaterial({color:'#8b8374',roughness:.93});
    const streetMat=new T.MeshStandardMaterial({color:'#565855',roughness:.92});
    streetMat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStPos=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vStPos;').replace('#include <color_fragment>',`#include <color_fragment>
        float agg=fract(sin(dot(floor(vStPos.xz*22.),vec2(12.9898,78.233)))*43758.5453);
        float patchVar=fract(sin(dot(floor(vStPos.xz*0.45),vec2(39.3,11.1)))*43758.5453);
        diffuseColor.rgb*=(0.88+agg*0.14+patchVar*0.08);`);
    };
    streetMat.customProgramCacheKey=()=>'sedlec-zamecka-street-v1';
    const gravelMat=new T.MeshStandardMaterial({color:'#7c7669',roughness:.97});
    gravelMat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGrvPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGrvPos=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vGrvPos;').replace('#include <color_fragment>',`#include <color_fragment>
        float pebble=fract(sin(dot(floor(vGrvPos.xz*26.0),vec2(12.9898,78.233)))*43758.5453);
        float fine=fract(sin(dot(floor(vGrvPos.xz*68.0),vec2(39.346,11.135)))*43758.5453);
        float damp=fract(sin(dot(floor(vGrvPos.xz*1.8),vec2(91.7,27.3)))*43758.5453);
        diffuseColor.rgb*=(0.86+pebble*0.16+(fine-0.5)*0.10-damp*0.08);
      `);
    };
    gravelMat.customProgramCacheKey=()=>'sedlec-foundation-gravel-v1';
    const capMaterial=new T.MeshStandardMaterial({color:'#8b6e58',roughness:.90});
    capMaterial.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCapPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCapPos=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCapPos;').replace('#include <color_fragment>',`#include <color_fragment>
        float tileJoint=1.-smoothstep(.02,.07,min(fract((vCapPos.x+vCapPos.z)*2.8),1.-fract((vCapPos.x+vCapPos.z)*2.8)));
        float lichen=smoothstep(0.68,0.95,fract(sin(dot(floor(vCapPos.xz*1.6),vec2(91.7,27.3)))*43758.5453));
        float grain=fract(sin(dot(floor(vCapPos*18.),vec3(12.9898,78.233,37.719)))*43758.5453);
        diffuseColor.rgb*=(0.90+grain*0.14-tileJoint*0.22);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.46,0.48,0.38),lichen*0.24);`);
    };
    capMaterial.customProgramCacheKey=()=>'sedlec-wall-coping-v1';
    const gateMaterial=new T.MeshStandardMaterial({color:'#2c322e',metalness:.55,roughness:.66});
    for(const material of [stone,paving]){
      const isPaving=material===paving;
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSedlecGround;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSedlecGround=position;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSedlecGround;').replace('#include <color_fragment>',`#include <color_fragment>
          vec3 p=vSedlecGround;
          ${isPaving?`
          vec2 fanCell=floor(p.xz/2.4),local=mod(p.xz,2.4)-vec2(1.2,0.);
          float radius=length(local),course=radius*9.;
          float segment=atan(local.x,local.y)*max(1.,floor(course))*1.65;
          float jointX=1.-smoothstep(.045,.095,min(fract(segment),1.-fract(segment)));
          float jointY=1.-smoothstep(.04,.09,min(fract(course),1.-fract(course)));
          `:`
          float course=p.y*3.1,shift=mod(floor(course),2.)*.5;
          float jointX=step(fract((p.x+p.z)*1.9+shift),.045);
          float jointY=step(fract(course),.07);
          `}
          float stain=fract(sin(dot(floor(p*5.0),vec3(12.9898,78.233,37.719)))*43758.5453);
          diffuseColor.rgb*=1.0-0.25*max(jointX,jointY)+(stain-.5)*.09;`);
      };
      material.customProgramCacheKey=()=>isPaving?'sedlec-fan-setts-v2':'sedlec-boundary-mortar-v1';
    }
    return{wall,path,caps,gate,apron,streetGeo,stone,paving,gravelMat,streetMat,capMaterial,gateMaterial};
  },[]);
  useEffect(()=>()=>{built.wall.dispose();built.path.dispose();built.caps.dispose();built.gate.dispose();built.apron.dispose();built.streetGeo.dispose();built.stone.dispose();built.paving.dispose();built.gravelMat.dispose();built.streetMat.dispose();built.capMaterial.dispose();built.gateMaterial.dispose();},[built]);
  return <group name='sedlec-registered-cemetery-enclosure' dispose={null}>
    <mesh geometry={built.wall} material={built.stone} castShadow receiveShadow name='sedlec-boundary-wall'/>
    <mesh geometry={built.path} material={built.paving} receiveShadow name='sedlec-west-entrance-path'/>
    <mesh geometry={built.apron} material={built.gravelMat} receiveShadow name='sedlec-foundation-gravel-apron'/>
    <mesh geometry={built.streetGeo} material={built.streetMat} receiveShadow name='sedlec-zamecka-street'/>
    <mesh geometry={built.caps} material={built.capMaterial} castShadow receiveShadow name='sedlec-boundary-coping'/>
    <mesh geometry={built.gate} material={built.gateMaterial} castShadow receiveShadow name='sedlec-open-cemetery-gate'/>
  </group>;
}
