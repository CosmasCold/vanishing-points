"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, CanfrancBatchedShapes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { CanfrancAtmosphere } from "./CanfrancAtmosphere";

/**
 * Survey-inspired valley staging for Los Arañones. Terrain stays outside the
 * player/camera floor envelope; mountains are continuous heightfields instead
 * of tilted boxes and six-sided cones. No new runtime allocations per frame.
 */
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,t:number)=>{const s=clamp((t-a)/(b-a));return s*s*(3-2*s);};
function hash(x:number,z:number){
  let n=Math.imul(x,374761393)^Math.imul(z,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
  const a=u*u*(3-2*u),b=v*v*(3-2*v);
  return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;
}
function fbm(x:number,z:number){return noise(x,z)*.53+noise(x*2.13+9.1,z*2.13-3.4)*.29+noise(x*4.3-5,z*4.3+7.3)*.18;}
function mountainsHeight(x:number,z:number){
  const d=Math.max(0,Math.abs(x)-35.5);
  // Two geological flanks rise from the actual valley apron, develop a series
  // of staggered ridges, then descend to a real zero-height back boundary.
  // V3 stopped at ~40m above grade and left a vertical cliff at mesh edge.
  const foothill=smooth(0,85,d);
  const descent=1-smooth(168,272,d);
  // Broad, asymmetric spurs follow the valley rather than repeating an
  // identical sine-wave hill every 150 metres. Drainage cuts run downslope
  // from upper shoulders and widen into the talus apron. No grid displacement
  // reaches the station, player floor, or train bed.
  const crossValley = 1.0 + .045 * Math.sin(z*.010+(x<0?.7:2.1));
  const spur = 21*(fbm(x*.013,z*.020)-.48)
    + 7.5*(fbm(x*.038+3.2,z*.033-4.9)-.5);
  const crestOffset = 5.8*Math.sin(z*.014+(x<0?1.2:2.6));
  const runnel = Math.abs(Math.sin(z*.044 + 4.1*fbm(x*.020,z*.019)));
  const erosionCut = (1-smooth(.07,.43,runnel))
    * (3.7 + 3.1*fbm(x*.042+11,z*.052-3))
    * smooth(18,88,d);
  const relief = (79+crestOffset+spur)*crossValley - erosionCut;
  const y=Math.max(0,relief*foothill*descent);
  return y;
}

function mountainMesh(side: -1 | 1): THREE.BufferGeometry {
  const nx=130,nz=192;
  const verts:number[]=[],cols:number[]=[],uv:number[]=[],indices:number[]=[];
  const slate=new THREE.Color("#62645f"),grass=new THREE.Color("#39483d"),stone=new THREE.Color("#8a847a"),temp=new THREE.Color();
  for(let i=0;i<=nx;i++){
    const d=35.5+ i*2.10;
    const x=side*d;
    for(let j=0;j<=nz;j++){
      const z=-460+j*4.7916666667;
      const y=mountainsHeight(x,z);
      verts.push(x,y,z);uv.push(d/12,z/12);
      // Continuous geomorphological stone bands, interrupted by debris fans.
      // The same slope's exposed rock responds to height and moisture rather
      // than uniformly painted chevrons or axis-aligned triangle faces.
      const cliffBand = Math.abs(Math.sin(z * .013 + x * .045 + fbm(x*.035,z*.035)*3.7));
      const rockFace = smooth(.62,.94,cliffBand) * smooth(24,65,y);
      const bare=smooth(.32,.73,fbm(x*.030+10,z*.028))*.61
        + smooth(32,75,y)*.23 + rockFace*.42;
      temp.copy(grass).lerp(slate,clamp(bare));
      temp.lerp(stone,clamp((fbm(x*.084,z*.071)-.55)*.5));
      const tonal=.86 + .25*fbm(x*.25,z*.23);
      cols.push(temp.r*tonal,temp.g*tonal,temp.b*tonal);
    }
  }
  for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) {
    const a=i*(nz+1)+j, b=(i+1)*(nz+1)+j, c=a+1, d=b+1;
    if(side===1) indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(cols,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}

function alpineCrown(species: 0 | 1): THREE.BufferGeometry {
  // Branch-whorl reconstruction: uneven drooping sprays, not repeated stacked
  // cone skirts. The two shared silhouettes let forest stands break repetition
  // while retaining one instanced draw call per type.
  const positions:number[]=[], colors:number[]=[],indices:number[]=[];
  const tones = species===0
    ? [new THREE.Color("#233b31"),new THREE.Color("#344f3d"),new THREE.Color("#405847")]
    : [new THREE.Color("#364734"),new THREE.Color("#475842"),new THREE.Color("#52654c")];
  const push=(x:number,y:number,z:number, shade:number)=>{
    const c=tones[shade%tones.length]; const index=positions.length/3;
    positions.push(x,y,z);colors.push(c.r,c.g,c.b);return index;
  };
  const ringCount= species===0 ? 10 : 8;
  for(let ring=0;ring<ringCount;ring++) {
    const y=.80+ring*(species===0?.69:.82);
    const t=ring/(ringCount-1);
    const radius=(species===0?2.55:2.17)*Math.pow(1-t,.77)+.16;
    const arms=species===0?12:9;
    for(let k=0;k<arms;k++) {
      const jitter=hash(ring*31+k,17+species*29);
      const a=(k+jitter*.2)*Math.PI*2/arms+ring*.39;
      const r=radius*(.81+.24*jitter);
      const dY=(species===0?-.31:-.17)+.15*hash(k+19,ring*71);
      const tipX=Math.cos(a)*r,tipZ=Math.sin(a)*r;
      const spread=.28+.24*(1-t);
      const base=push(Math.cos(a)*.18,y+.37,Math.sin(a)*.18,ring+k);
      const base2=push(Math.cos(a)*r*.66,y+dY*.16+.20,Math.sin(a)*r*.66,ring+k+1);
      const left=push(tipX-Math.sin(a)*spread,y+dY,tipZ+Math.cos(a)*spread,ring+k+2);
      const tip=push(tipX*1.04,y+dY-.12,tipZ*1.04,ring+k+1);
      const right=push(tipX+Math.sin(a)*spread,y+dY,tipZ-Math.cos(a)*spread,ring+k);
      indices.push(base,base2,left,base2,tip,left,base,right,base2,base2,right,tip);
      // Visible underside; no paper-thin face vanishing with camera angle.
      indices.push(base,left,base2,base2,left,tip,base,base2,right,base2,tip,right);
    }
  }
  const top=push(0,species===0?8.2:7.4,0,1);
  for(let k=0;k<10;k++) {
    const a=k*Math.PI/5;
    const left=push(Math.cos(a)*.28,6.95,Math.sin(a)*.28,k);
    const right=push(Math.cos(a+.58)*.24,7.05,Math.sin(a+.58)*.24,k+1);
    indices.push(left,top,right);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

function fracturedStone():THREE.BufferGeometry{
  // Irregular 3D talus stones with shared geometry, scaling and yaw per instance.
  const g=new THREE.DodecahedronGeometry(1,1);
  const pos=g.getAttribute("position");
  const p=new THREE.Vector3();
  for(let i=0;i<pos.count;i++) {
    p.fromBufferAttribute(pos,i);
    const n=noise(p.x*1.8+4.2,p.z*2.7-p.y*.9);
    p.multiplyScalar(.81+n*.42);
    p.y*=.63;
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeVertexNormals();return g;
}


/** Small separate blades in three dimensions, not a crossed billboard / cone. */
function canfrancWeedGeometry(): THREE.BufferGeometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const palette = [new THREE.Color("#40513b"), new THREE.Color("#4a573e"), new THREE.Color("#626348")];
  for (let blade = 0; blade < 9; blade++) {
    const a = blade * (Math.PI * 2 / 9) + .22 * (blade % 3);
    const s = .065 + (blade % 3) * .021;
    const height = .35 + (blade % 4) * .11;
    const tipR = .15 + (blade % 4) * .049;
    const cx = Math.cos(a), cz = Math.sin(a), tx = -cz, tz = cx;
    const base = positions.length / 3;
    const leaf: [number, number, number][] = [
      [cx*.025+tx*s, .013, cz*.025+tz*s],
      [cx*tipR, height, cz*tipR],
      [cx*.025-tx*s, .013, cz*.025-tz*s],
    ];
    for(const v of leaf) {
      positions.push(...v);
      const c = palette[(blade + (blade >> 2)) % palette.length];
      colors.push(c.r, c.g, c.b);
    }
    indices.push(base,base+1,base+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Valley apron with genuine voids over the sunken stair wells.
 *  Without these, the soil plane at y=-0.086 closed the vestibule well a
 *  hand's breadth below the hall floor and capped both underpass stairs.
 */
function createApronWithOpenings(
  x0:number,x1:number,z0:number,z1:number,
  holes:readonly {x0:number;x1:number;z0:number;z1:number}[],
):THREE.BufferGeometry {
  const shape=new THREE.Shape();
  shape.moveTo(x0,-z0);shape.lineTo(x1,-z0);shape.lineTo(x1,-z1);shape.lineTo(x0,-z1);shape.closePath();
  for(const h of holes){
    const p=new THREE.Path();
    p.moveTo(h.x0,-h.z0);p.lineTo(h.x0,-h.z1);p.lineTo(h.x1,-h.z1);p.lineTo(h.x1,-h.z0);p.closePath();
    shape.holes.push(p);
  }
  const g=new THREE.ShapeGeometry(shape,1);
  g.computeVertexNormals();
  return g;
}

export function CanfrancTerrain() {
  const scene=useMemo(()=>{
    const rock=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.FrontSide,name:"canfranc-pyrenees-terrain-rock-strata"});
    const foliage=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,side:THREE.DoubleSide,name:"canfranc-irregular-conifer-foliage"});
    const trunk=new THREE.MeshStandardMaterial({color:"#57463b",roughness:0.99,name:"canfranc-pine-trunk"});
    const talus=new THREE.MeshStandardMaterial({color:"#77786e",roughness:0.98,name:"canfranc-limestone-boulder"});
    const ground=new THREE.MeshStandardMaterial({color:"#4d5648",roughness:0.97,name:"canfranc-gravel-forecourt"});
    const road=new THREE.MeshStandardMaterial({color:"#404441",roughness:0.94,name:"canfranc-aged-forecourt-asphalt"});
    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(ground, surfaceAtlas, "soil");
    applyCanfrancSurfaceWeathering(road, surfaceAtlas, "asphalt");
    applyCanfrancSurfaceWeathering(talus, surfaceAtlas, "cutstone");
    const mountains=[mountainMesh(-1),mountainMesh(1)];
    const foliageGeo=alpineCrown(0),foliageGeoAlternate=alpineCrown(1);
    const trunkGeo=new THREE.CylinderGeometry(.12,.23,4.8,7);trunkGeo.translate(0,2.4,0);
    const stoneGeo=fracturedStone();
    const weedGeo=canfrancWeedGeometry();
    const weedMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95,name:"canfranc-abandoned-trackside-weed-tufts"});
    const weeds:CanfrancBox[]=[], edgePebbles:CanfrancBox[]=[];
    // Abandoned ballast shoulders and old forecourt walls have modest weeds,
    // not evenly spaced grass clumps in the player approach or running rails.
    for(let z=-118;z<=118;z+=.95) for(const side of [-1,1]) {
      const r=hash(Math.round(z*13.7),side*197);
      if(r<.46) continue;
      const x=side>0 ? 27.8+2.7*r : -29.6-.85*r;
      const zz=z+(hash(Math.round(z*3),side*15)-.5)*.71;
      const sc=.45+r*.72;
      weeds.push([x,.01,zz,sc,sc,sc,0,r*6.283]);
    }
    // Loose local stone at the mountain/ground contact, where the heightfield
    // meets the flat glacial valley. Remains well outside traversable routes.
    for(let z=-280;z<=280;z+=2.1) for(const side of [-1,1]) {
      const r=hash(Math.round(z*5.8),side*311);
      if(r<.39) continue;
      const x=side*(34.8 + r*12.5);
      const zz=z+(hash(Math.round(z*11),side*74)-.5)*1.7;
      const y=mountainsHeight(x,zz);
      const sc=.18+r*.41;
      edgePebbles.push([x,y-.11,zz,sc,sc*.65,sc,0,r*6.283]);
    }
    const trees:CanfrancBox[]=[],treesAlternate:CanfrancBox[]=[],treeTrunks:CanfrancBox[]=[],stones:CanfrancBox[]=[];
    // Deterministic, dense irregular alpine stands. No visible 12 m grid.
    for(let side=-1;side<=1;side+=2){
      for(let z=-275;z<=275;z+=5.5){
        for(let distance=43;distance<169;distance+=7.8){
          const r=hash(Math.round(z*1.23+distance*4),side*777);
          if(r<.34)continue;
          const x=side*(distance+(r-.5)*4.8);
          const zz=z+(hash(Math.round(distance*71),Math.round(z*3.4))-.5)*5.3;
          const y=mountainsHeight(x,zz);
          if(y<1.4)continue;
          const scale=.72+hash(Math.round(zz*8.2),Math.round(distance*4.5))*.85;
          const rot=hash(Math.round(zz*3.2),Math.round(distance*11))*6.28;
          if(hash(Math.round(x*7.7),Math.round(zz*4.2))>.35) trees.push([x,y,zz,scale,scale,scale,0,rot]);
          else treesAlternate.push([x,y,zz,scale*.91,scale*.91,scale*.91,0,rot]);
          treeTrunks.push([x,y,zz,scale,scale,scale,0,rot]);
        }
      }
      for(let z=-240;z<=240;z+=6){
        for(let distance=42;distance<=78;distance+=5.7){
          const n=hash(Math.floor(z*3.6),Math.floor(distance*14+side*17));
          if(n<.56)continue;
          const x=side*(distance+(n-.5)*2.5);
          const zz=z+(hash(Math.floor(distance*5),Math.floor(z*2))-.5)*4;
          const y=mountainsHeight(x,zz);
          const size=.35+n*.72;
          stones.push([x,y+.12,zz,size,size,size,0,n*6.28]);
        }
      }
    }
    const border:CanfrancBox[]=[];
    const civicDetail:CanfrancBox[]=[];
    // Survey-inspired west access: granite kerbs and broken drains enclose
    // a real forecourt lane without creating opaque walls across the lamp.
    for (const sideX of [-27.30,-13.05]) {
      for(let z=-345;z<345;z+=4.8) {
        const endZ=Math.min(345,z+4.75);
        civicDetail.push([sideX,.077,(z+endZ)/2,.28,.155,endZ-z]);
      }
    }
    for(let z=-118;z<=118;z+=19.5){
      // Thin metal surface drains rest at ground level, not hovering props.
      civicDetail.push([-13.0,.022,z,.48,.044,.19]);
    }
    // A continuous low forecourt retaining edge, not 240 separate repetitive
    // cubic posts. Sections end on actual construction joints.
    for(const zc of [-100,0,100]) {
      border.push([-28.05,.55,zc,.86,1.11,99.86]);
      border.push([-28.05,1.15,zc,.99,.17,99.9]);
    }
    // The apron runs under the building, so it is cut at the two sunken
    // stair wells and nowhere else: no soil plane inside either shaft.
    const westGround=createApronWithOpenings(-60,11.3,-450,450,[
      { x0:-3.85, x1:3.85, z0:-14.45, z1:-10.55 },
      { x0:3.55, x1:5.55, z0:-68.2, z1:-62.3 },
    ]);
    return { westGround,rock,foliage,trunk,talus,ground,road,weedMat,weedGeo,weeds,edgePebbles,surfaceAtlas,mountains,foliageGeo,foliageGeoAlternate,trunkGeo,stoneGeo,trees,treesAlternate,treeTrunks,stones,border,civicDetail };
  },[]);
  useEffect(()=>()=>{
    for(const key of ["rock","foliage","trunk","talus","ground","road","weedMat"] as const)scene[key].dispose();
    scene.surfaceAtlas.dispose();
    scene.mountains.forEach(g=>g.dispose());scene.westGround.dispose();scene.foliageGeo.dispose();scene.foliageGeoAlternate.dispose();scene.trunkGeo.dispose();scene.stoneGeo.dispose();scene.weedGeo.dispose();
  },[scene]);
  return <group name="canfranc-valley-terrain-aaa">
    <CanfrancAtmosphere />
    {/* A single 120m valley plane USED TO COVER the tracks: ground y=-.086,
        sleepers top y=-.155 and ballast top y=-.19. Cut a proper yard trench
        at x=11.3..27.0 so track is genuine exposed 3D, not painted stripes. */}
    <mesh position={[0,-.086,0]} rotation={[-Math.PI/2,0,0]} geometry={scene.westGround} material={scene.ground} receiveShadow name="valley-floor-west-of-track-cut" />
    <mesh position={[43.5,-.086,0]} rotation={[-Math.PI/2,0,0]} material={scene.ground} receiveShadow name="valley-floor-east-of-track-cut">
      <planeGeometry args={[33,900]} />
    </mesh>
    <mesh position={[-20,-.025,0]} rotation={[-Math.PI/2,0,0]} material={scene.road} receiveShadow name="weathered-west-forecourt-road">
      <planeGeometry args={[14,780]} />
    </mesh>
    {scene.mountains.map((g,i)=><mesh key={i} name={`continuous-alpine-ridge-${i}`} geometry={g} material={scene.rock} receiveShadow />)}
    <CanfrancBatchedShapes name="forest-fir-boughs" geometry={scene.foliageGeo} material={scene.foliage} transforms={scene.trees} />
    <CanfrancBatchedShapes name="forest-pine-boughs" geometry={scene.foliageGeoAlternate} material={scene.foliage} transforms={scene.treesAlternate} />
    <CanfrancBatchedShapes name="forest-bark-trunks" geometry={scene.trunkGeo} material={scene.trunk} transforms={scene.treeTrunks} />
    <CanfrancBatchedShapes name="slope-limestone-talus" geometry={scene.stoneGeo} material={scene.talus} transforms={scene.stones} />
    <CanfrancBatchedShapes name="weathered-foothill-stone-transition" geometry={scene.stoneGeo} material={scene.talus} transforms={scene.edgePebbles} />
    <CanfrancBatchedShapes name="abandoned-grass-between-yard-and-forecourt" geometry={scene.weedGeo} material={scene.weedMat} transforms={scene.weeds} />
    <CanfrancBatchedBoxes name="graded-forecourt-kerbs-drainage" boxes={scene.civicDetail} material={scene.talus} receiveShadow />
    <CanfrancBatchedBoxes name="low-forecourt-stone-retaining-wall" boxes={scene.border} material={scene.talus} castShadow />
  </group>;
}
