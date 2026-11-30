"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, CanfrancBatchedShapes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { createCanfrancRolledRail, createCanfrancCastIronStanchion, createCanfrancBallastFormation } from "./canfrancRealismGeometry";

/**
 * Canfranc's canopy is a long, lightly bowed cantilever carried by riveted
 * cross-frames. The metal and glass surfaces share ONE cross-section, so
 * neither can twist away from the purlins or become an overlapping plane.
 * The rail-facing lip has a downturned drain edge.
 */
const CANOPY_X = [6.16, 7.15, 8.15, 9.1, 10.0, 10.70, 11.40, 12.38, 13.45] as const;
const CANOPY_Y = [5.62, 5.55, 5.44, 5.36, 5.30, 5.265, 5.245, 5.14, 4.94] as const;
function canopyRoofY(x: number): number {
  for (let i = 0; i < CANOPY_X.length - 1; i++) {
    if (x <= CANOPY_X[i + 1]) {
      const t = Math.max(0, Math.min(1, (x - CANOPY_X[i]) / (CANOPY_X[i + 1] - CANOPY_X[i])));
      return CANOPY_Y[i] * (1 - t) + CANOPY_Y[i + 1] * t;
    }
  }
  return CANOPY_Y[CANOPY_Y.length - 1];
}
function createCanopyRoof(skylight: boolean): THREE.BufferGeometry {
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  // Actual skylight slot is between X=10.0 and X=11.4. Each pane and zinc
  // section is its own geometry element with exposed expansion gaps.
  const panelCount = 150;
  const panelLength = 240 / panelCount;
  for (let i = 0; i < panelCount; i++) {
    const z0 = -120 + i * panelLength + .018;
    const z1 = -120 + (i + 1) * panelLength - .018;
    for(let k = 0; k < CANOPY_X.length - 1; k++) {
      const inGlassSlot = k === 4 || k === 5;
      if (inGlassSlot !== skylight) continue;
      const x0=CANOPY_X[k], x1=CANOPY_X[k+1];
      const y0=CANOPY_Y[k]+(skylight ? .008 : 0);
      const y1=CANOPY_Y[k+1]+(skylight ? .008 : 0);
      const n=vertices.length/3;
      vertices.push(x0,y0,z0, x0,y0,z1, x1,y1,z0, x1,y1,z1);
      uv.push(x0*.6,z0*.6, x0*.6,z1*.6, x1*.6,z0*.6, x1*.6,z1*.6);
      indices.push(n,n+1,n+2, n+2,n+1,n+3);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

/** Cross-section gauge-correct switches use the same top-of-rail as the sidings. */
function railToXZ(add:(key:string,box:CanfrancBox)=>void,
  x0:number,z0:number,x1:number,z1:number,offset:number) {
  const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);
  if(len<.01)return;
  // Box is long in local Z. Positive Y rotation steers +Z toward +X.
  add("steel",[(x0+x1)/2+offset,-.031,(z0+z1)/2,.105,.041,len,0,Math.atan2(dx,dz)]);
}

function paintSign(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas"); c.width=1024;c.height=256;
  const ctx=c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle="#17343b";ctx.fillRect(0,0,1024,256);
  ctx.strokeStyle="#d9d4b8";ctx.lineWidth=12;ctx.strokeRect(11,11,1002,234);
  ctx.font="bold 108px Georgia";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillStyle="#e4dec6";ctx.fillText("CANFRANC",512,99);
  ctx.font="42px Georgia";ctx.fillText("ADUANA INTERNACIONAL",512,188);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}

export function CanfrancRailInfrastructure() {
  const data=useMemo(()=>{
    const mats={
      platform:new THREE.MeshStandardMaterial({color:"#82796a",roughness:0.95,name:"canfranc-old-platform-flagstones"}),
      edging:new THREE.MeshStandardMaterial({color:"#b5a998",roughness:0.91,name:"canfranc-limestone-platform-edge"}),
      iron:new THREE.MeshStandardMaterial({color:"#344641",roughness:0.68,metalness:0.55,name:"canfranc-rusted-green-ironwork"}),
      roof:new THREE.MeshStandardMaterial({color:"#505d5c",roughness:0.85,metalness:0.19,side:THREE.DoubleSide,name:"canfranc-corroded-zinc-canopy"}),
      glass:new THREE.MeshStandardMaterial({color:"#4c666a",roughness:0.45,metalness:0.1,transparent:true,opacity:0.63,depthWrite:false,side:THREE.DoubleSide,name:"canfranc-wire-glass-panels"}),
      steel:new THREE.MeshStandardMaterial({color:"#756b62",roughness:0.62,metalness:0.68,name:"canfranc-rail-steel"}),
      sleeper:new THREE.MeshStandardMaterial({color:"#3e3128",roughness:0.98,name:"canfranc-creosoted-rail-ties"}),
      ballast:new THREE.MeshStandardMaterial({color:"#57534c",roughness:1,name:"canfranc-coarse-ballast"}),
      sign:new THREE.MeshStandardMaterial({color:"#1b3941",roughness:0.55,metalness:0.2,name:"canfranc-station-nameplate-iron"}),
    };
    // Real-scale mineral, oil and water-breakup. The same atlas used by
    // masonry is sampled in world space so a 240m roof never receives a
    // gigantic stretched noise pattern or the same little 1m UV per box.
    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(mats.roof, surfaceAtlas, "zinc");
    applyCanfrancSurfaceWeathering(mats.platform, surfaceAtlas, "platform");
    applyCanfrancSurfaceWeathering(mats.edging, surfaceAtlas, "cutstone");
    const boxes: Record<string,CanfrancBox[]>={ edging:[],iron:[],steel:[],sleeper:[],platform:[],sign:[],roof:[] };
    const rails: CanfrancBox[] = [];
    const canopyPostsEast: CanfrancBox[] = [];
    const canopyPostsWest: CanfrancBox[] = [];
    const railProfile = createCanfrancRolledRail();
    const castIronPost = createCanfrancCastIronStanchion();
    const ballastFormation = createCanfrancBallastFormation();
    const add=(key:string,b:CanfrancBox)=>boxes[key].push(b);
    // Side-by-side rails retain their existing centre positions for evidence anchors.
    // Keep the established eastern track centres/gauge from the existing scene.
    // French standard-gauge sidings belong to the west yard and are not
    // invented in the currently traversable forecourt.
    const gauges:[number,number][]= [[15.0,1.668],[18.5,1.668],[22.0,1.668]];
    for(const [index, [center,gauge]] of gauges.entries()) {
      // Track three is a dead-end siding. The rails physically end at the
      // buffer, rather than slicing through a stop in the middle of the line.
      const north = index === 2 ? -110.45 : -121;
      const south = 121;
      const zCenter = (north + south) / 2;
      const length = south - north;
      for(const side of [-1,1]) {
        const railX = center+side*gauge*0.5;
        // A single closed, shaped rolled rail section replaces THREE floating
        // rectangular strips. Foot, web, head and crown are connected steel.
        rails.push([railX,-.155,zCenter,1,1,length]);
      }
      let sleeperIndex = 0;
      for(let z=north+1.2;z<=south-1.2;z+=0.74) {
        // The previous tie was buried almost flush inside the ballast slab.
        // This raises the upper face 3.5cm above the stone bed and seats the
        // rail's foot on the bearer instead of floating through it.
        add("sleeper",[center,-.230,z,2.62,.15,.24]);
        if (sleeperIndex++ % 4 === 0) for(const side of [-1,1]) {
          const railX=center+side*gauge*.5;
          // Forged baseplates and paired fastening clips are restrained,
          // sparse close-range relief rather than thousands of loose draw calls.
          add("steel",[railX,-.150,z,.31,.022,.28]);
          for(const flank of [-1,1]) {
            add("steel",[railX+flank*.145,-.119,z,.065,.046,.11]);
          }
        }
      }
      // Bolted fishplates at nominal rail-joint intervals; these also give
      // the very long rails a physical maintenance rhythm at walking distance.
      for(let z=north+12;z<south-9;z+=12) for(const side of [-1,1]) {
        const railX=center+side*gauge*.5;
        for(const flank of [-1,1]) {
          add("steel",[railX+flank*.048,-.085,z,.025,.072,.48]);
          for(const dz of [-.13,.13]) {
            add("steel",[railX+flank*.066,-.085,z+dz,.026,.038,.04]);
          }
        }
      }
    }
    // The 1943 movement anchor is X=19.5,Z=-15 between sidings 2 and 3.
    // Give that coordinate an actual set of switch points, rods, frog and
    // pull-stand rather than an unexplained empty patch of ballast.
    // This is an interpretable yard turnout, not an invented change of gauge.
    for (const gaugeSide of [-1,1]) {
      const offset = gaugeSide * (1.668 * .5);
      const points: [number,number][] = [
        [18.5+offset,-27],[18.63+offset,-23],
        [19.15+offset,-19],[20.15+offset,-13],
        [21.10+offset,-9],[22.0+offset,-5]
      ];
      for(let i=0;i<points.length-1;i++) {
        railToXZ(add,points[i][0],points[i][1],points[i+1][0],points[i+1][1],0);
      }
    }
    for(const z of [-23,-19,-15,-11,-7]) {
      add("steel",[19.54,-.18,z,2.8,.046,.075]);
    }
    for(const x of [19.0,20.0]) add("steel",[x,-.113,-14,.055,.048,2.4]);
    // Cast lever housing at the anchor position. Lever is kept under 1.2m
    // and offset so it does not obstruct the player's inspection point.
    add("iron",[19.72,-.035,-15.4,.44,.28,.40]);
    add("iron",[19.74,.43,-15.4,.07,.92,.07,0,0,-.16]);
    add("iron",[19.74,.88,-15.4,.28,.11,.11]);
    // The original semaphore investigation point is on the near platform
    // switch shoulder (15,85); a human-scale throw lever and points housing
    // sit here. The eight-metre semaphore mast remains beyond active rails.
    add("iron",[14.32,.02,85,.46,.36,.50]);
    add("iron",[14.24,.63,85,.085,1.04,.085,0,0,.18]);
    add("steel",[14.20,1.12,85,.33,.11,.14]);
    for(const z of [83.8,84.6,85.4,86.2]){
      add("steel",[15.0,-.14,z,2.04,.047,.07]);
    }
    // Historic platform edging, coping joints & intermittent surface drains.
    // A recessed shadow line and drip channel now separate cap from plinth.
    add("edging",[13.32,0.18,0,0.32,0.37,240]);
    add("iron",[13.51,-.028,0,.042,.065,239.6]);
    add("edging",[13.19,-.056,0,.11,.052,239.6]);
    add("edging",[6.26,0.19,0,0.18,0.28,240]);
    for(let z=-118;z<=118;z+=2.5) {
      add("edging",[12.95,0.316,z,0.53,0.025,0.10]);
    }
    const canopyIronStart = boxes.iron.length;
    // Canopy column baseplates and riveted gussets seat the truss in the
    // platform foundation. Plates are instanced, not individual draw calls.
    // Rigid trusses run between an anchored wall ledger and actual column heads.
    // Every diagonal terminates at a structural node, unlike the previous
    // unrelated diagonal boxes floating through one another.
    const bar=(z:number,x0:number,y0:number,x1:number,y1:number,thickness=.085)=>{
      const dx=x1-x0,dy=y1-y0;
      add("iron",[(x0+x1)/2,(y0+y1)/2,z,Math.hypot(dx,dy),thickness,.105,0,0,Math.atan2(dy,dx)]);
    };
    const topY=canopyRoofY;
    for(let z=-114;z<=114;z+=6) {
      add("iron",[12.38,.51,z,.48,.42,.48]);
      add("steel",[12.38,.325,z,.68,.045,.72]);
      for(const x of [12.14,12.62]) for(const dz of [-.25,.25]) {
        add("steel",[x,.358,z+dz,.055,.032,.055]);
      }
      // Solid lathed cast-iron stanchion, round shaft with base and capital.
      // It stands on the existing platform and reaches the real truss node.
      canopyPostsEast.push([12.38,.33,z,1,1,1]);
      canopyPostsWest.push([-12.38,.03,z,1,1,1]);
      add("iron",[12.38,5.08,z,.65,.17,.60]);
      // The top chord follows the bowed zinc cross-section, while bottom
      // chord and diagonals triangulate the cantilever beneath it.
      for(let k=0;k<CANOPY_X.length-1;k++) {
        bar(z,CANOPY_X[k],topY(CANOPY_X[k]),CANOPY_X[k+1],topY(CANOPY_X[k+1]),.14);
      }
      bar(z,6.17,4.83,12.38,4.83,.125);
      const nodes=[6.17,7.20,8.24,9.28,10.32,11.35,12.38];
      for(let k=0;k<nodes.length;k++) {
        const x=nodes[k];
        bar(z,x,4.83,x,topY(x),.075);
        if(k<nodes.length-1) {
          const nx=nodes[k+1];
          if(k%2===0)bar(z,x,4.83,nx,topY(nx),.073);
          else bar(z,x,topY(x),nx,4.83,.073);
        }
      }
      bar(z,12.38,3.70,11.23,4.83,.135);
      // Knee brace transfers roof moment into the cast-iron column.
      bar(z,12.38,3.83,10.98,4.83,.12);
      add("iron",[6.22,5.50,z,.19,.13,.22]);
    }
    // Inter-pane steel glazing bars are pitched ACROSS the roof and sit on
    // the same slope as each sheet. No floating glass or full-length strips.
    for (let i = 0; i <= 150; i++) {
      const z = -120 + i * 1.6;
      for (const [x0,x1] of [[10,10.70],[10.70,11.40]]) {
        add("iron", [(x0+x1)/2,(topY(x0)+topY(x1))/2+.016,z,
          Math.hypot(x1-x0,topY(x1)-topY(x0)), .058,.069,0,0,
          Math.atan2(topY(x1)-topY(x0),x1-x0)]);
      }
    }
    // Folded outer fascia, rolled lip, and supported sill below the glass.
    // The actual roof remains a 3D profile, not a paper-thin free edge.
    for(const x of [6.16,10.0,11.40,13.45]) {
      add("iron",[x,topY(x)-.13,0,.085,.22,239.65]);
    }
    for(let z=-117.6;z<=117.6;z+=1.6) {
      add("iron",[13.45,4.78,z,.12,.32,1.54]);
    }
    // Longitudinal canopy stringers and drip edge.
    for(const x of CANOPY_X) {
      add("iron",[x,topY(x)-.095,0,.09,.12,240]);
    }
    // A continuous outer gutter at the canopy lip with intermittent outlets;
    // downpipes are placed beside columns, never through their axes.
    add("iron",[13.48,4.88,0,.18,.12,239.4]);
    for(let z=-114;z<=114;z+=24){
      add("iron",[12.74,2.60,z+.20,.09,4.45,.09]);
    }
    // Canfranc's documented platform-canopy construction wraps both long
    // elevations. The original scene omitted the arrival-side (west) arcade,
    // leaving its most recognizable structure invisible from spawn. Reuse the
    // real cross-frame layout, mirror only the canopy (NOT the freight tracks),
    // and lower it by 0.30m so cast-iron bases rest on the level forecourt.
    const westCanopyIron: CanfrancBox[] = boxes.iron.slice(canopyIronStart).map(b => [
      -b[0], b[1] - .30, b[2], b[3], b[4], b[5],
      b[6] ?? 0, -(b[7] ?? 0), -(b[8] ?? 0),
    ] as const);
    for(const z of [-60,0,60]) {
      add("iron",[6.48,2.85,z,0.11,0.98,4.43]);
      add("sign",[6.55,2.85,z,0.09,0.83,4.19]);
    }
    // Period timber waiting benches and collapsed luggage trolleys, sparse
    // enough to leave the canonical platform evidence anchors unobstructed.
    for(const z of [-102,-76,-30,24,52,104]) {
      add("sleeper",[9.38,.74,z,1.48,.13,2.35]);
      add("sleeper",[9.03,1.22,z,.18,.99,2.35]);
      for(const dz of [-.91,.91]) {
        add("iron",[8.95,.41,z+dz,.13,.78,.15]);
        add("iron",[9.84,.41,z+dz,.13,.78,.15]);
      }
    }
    for(const z of [-96,38]) {
      // Disused baggage carts in the freight apron beyond the passenger edge.
      add("sleeper",[26.25,.28,z,1.42,.16,2.35]);
      add("iron",[25.68,.24,z-0.8,.08,.38,.13]);
      add("iron",[26.82,.24,z+0.8,.08,.38,.13]);
      add("iron",[26.25,.71,z+.98,1.35,.10,.12]);
    }

    // =========================================================================
    // HISTORIC FREIGHT TRANSSHIPMENT BUILDING (Hangar de Transbordo de Mercancías)
    // Located east of the railway tracks at X = 34.5, Z in [-65, 35].
    // Raised ashlar loading docks for cargo transfer between French standard gauge
    // and Spanish broad gauge freight wagons. Length = 100m, Width = 7.5m.
    // =========================================================================
    const shedX = 34.5;
    const shedZCenter = -15.0;
    const shedLen = 100.0;
    const shedW = 7.5;
    // Elevated stone ashlar loading dock platform (Y = -0.15 to 0.85)
    add("platform", [shedX, 0.35, shedZCenter, shedW, 1.0, shedLen]);
    add("edging", [shedX - shedW / 2 + 0.15, 0.82, shedZCenter, 0.35, 0.12, shedLen]);
    add("edging", [shedX + shedW / 2 - 0.15, 0.82, shedZCenter, 0.35, 0.12, shedLen]);

    // Industrial brick/masonry structural piers and sliding freight door bays (spaced every 6.25m)
    for (let z = -64.0; z <= 34.0; z += 6.25) {
      for (const side of [-1, 1]) {
        const px = shedX + side * (shedW / 2 - 0.22);
        add("platform", [px, 2.65, z, 0.44, 3.8, 0.55]); // Brick piers
      }
      // Roof truss tie beam
      add("sleeper", [shedX, 4.65, z, shedW - 0.2, 0.28, 0.28]);
      // King post
      add("sleeper", [shedX, 5.65, z, 0.24, 1.85, 0.24]);
    }
    // Pitched corrugated zinc roof over the transshipment shed
    add("roof", [shedX, 5.85, shedZCenter, shedW + 1.2, 0.22, shedLen + 1.5]);

    // Historic freight transshipment cargo: crates, sacks, barrels, scales
    for (let z = -60.0; z <= 30.0; z += 4.8) {
      // Stenciled wooden shipping crates ("CANFRANC / NORTE / TRANSIT")
      add("sleeper", [shedX - 1.8, 1.25, z, 1.45, 0.85, 1.65]);
      add("sleeper", [shedX - 1.8, 1.95, z + 0.2, 1.15, 0.65, 1.25]);
      // Burlap cargo sacks and barrels
      add("sign", [shedX + 1.8, 1.25, z - 0.4, 0.85, 0.95, 0.85]);
      add("sleeper", [shedX + 1.8, 1.15, z + 1.2, 0.75, 0.65, 1.25]);
      // Heavy cargo hand sack trucks
      add("iron", [shedX, 1.05, z + 1.8, 0.65, 0.35, 1.25]);
    }

    // =========================================================================
    // STEAM LOCOMOTIVE SERVICING INFRASTRUCTURE
    // 1. Cast-iron steam locomotive water crane (Aguada) beside siding at X = 25.5, Z = -45.0
    // 2. Locomotive coal stage / bunker at X = 26.0, Z = +45.0
    // =========================================================================
    // 1. Water Crane Column & Boom
    const craneX = 25.5, craneZ = -45.0;
    add("iron", [craneX, 2.15, craneZ, 0.52, 4.3, 0.52]); // Main vertical column
    add("iron", [craneX - 1.45, 4.15, craneZ, 2.9, 0.24, 0.24]); // Pivoting boom
    add("iron", [craneX - 2.85, 3.25, craneZ, 0.22, 1.8, 0.22]); // Flexible water delivery hose
    add("iron", [craneX + 0.65, 4.15, craneZ, 1.1, 0.35, 0.35]); // Counterweight box
    add("steel", [craneX, -0.15, craneZ, 1.4, 0.08, 1.4]); // Drain pit grate beneath crane

    // 2. Locomotive Coal Stage / Bunker
    const coalX = 26.0, coalZ = 45.0;
    // Heavy timber retaining walls
    add("sleeper", [coalX, 0.75, coalZ - 3.1, 3.2, 1.5, 0.28]);
    add("sleeper", [coalX, 0.75, coalZ + 3.1, 3.2, 1.5, 0.28]);
    add("sleeper", [coalX + 1.5, 0.75, coalZ, 0.28, 1.5, 6.2]);
    // Coal lumps filling the bunker
    add("iron", [coalX, 0.65, coalZ, 2.8, 1.1, 5.8]);

    // Track buffer stop at south siding (Z = 120.0)
    add("iron", [18.5, 0.22, 120.5, 2.4, 1.1, 1.2]);
    add("sleeper", [18.5, 0.45, 120.0, 2.8, 0.33, 0.23]);

    // =========================================================================
    // FRENCH STANDARD-GAUGE TRANSFER SIDING AND BREAK-OF-GAUGE DOCK
    // The Spanish broad-gauge yard ends here; French 1,435 mm wagons stand on
    // the far side of a raised transfer dock, which is the physical reason the
    // station existed as an interchange. The siding is real track, not paint.
    // =========================================================================
    const frenchX = 25.0;
    const frenchGauge = 1.435;
    for (const side of [-1, 1]) {
      const railX = frenchX + side * frenchGauge * 0.5;
      rails.push([railX, -0.155, 0, 1, 1, 242]);
    }
    for (let z = -120.5; z <= 120.5; z += 0.74) {
      add("sleeper", [frenchX, -0.230, z, 2.35, 0.15, 0.24]);
    }
    // Raised stone transfer dock between the broad gauge and the French siding.
    add("platform", [23.55, 0.12, 0, 1.3, 0.5, 236]);
    add("edging", [22.95, 0.36, 0, 0.22, 0.1, 236]);
    add("edging", [24.15, 0.36, 0, 0.22, 0.1, 236]);
    for (let z = -116; z <= 116; z += 4.6) {
      add("steel", [23.55, 0.39, z, 1.1, 0.025, 0.2]);
    }
    // Buffer stop at the north end of the French siding.
    add("iron", [frenchX, 0.22, -119.6, 2.2, 1.0, 1.0]);
    add("sleeper", [frenchX, 0.44, -119.1, 2.5, 0.3, 0.22]);

    // =========================================================================
    // LOCOMOTIVE DEPOT: engine shed, inspection pits, headshunt and workshop
    // Two-road dead-end shed at the north end of the yard, fed by a transverse
    // headshunt from the broad-gauge sidings. Engineering, not decoration.
    // =========================================================================
    const shedX0 = 30.2;
    const shedX1 = 38.2;
    const shedZ0 = 44.0;
    const shedZ1 = 70.0;
    const shedCx = (shedX0 + shedX1) / 2;
    const shedCz = (shedZ0 + shedZ1) / 2;
    // Masonry flank walls with pilaster buttresses.
    for (const x of [shedX0, shedX1]) {
      add("platform", [x, 2.6, shedCz, 0.52, 5.2, shedZ1 - shedZ0]);
      for (let z = shedZ0 + 2; z <= shedZ1 - 2; z += 4.4) {
        add("edging", [x + (x === shedX0 ? -0.12 : 0.12), 2.5, z, 0.34, 4.9, 0.75]);
      }
    }
    // Gable end wall with two locomotive door openings and a steel lintel.
    for (const doorX of [32.4, 36.0]) {
      add("platform", [(shedX0 + doorX - 2.0) / 2, 3.4, shedZ0, Math.abs(doorX - 2.0 - shedX0), 6.8, 0.6]);
      add("platform", [(doorX + 2.0 + shedX1) / 2, 3.4, shedZ0, Math.abs(shedX1 - (doorX + 2.0)), 6.8, 0.6]);
      add("steel", [doorX, 5.5, shedZ0 - 0.32, 4.5, 0.34, 0.24]);
      add("iron", [doorX, 3.4, shedZ0 - 0.36, 4.1, 0.14, 0.12]);
      add("iron", [doorX - 2.05, 3.4, shedZ0 - 0.36, 0.14, 6.8, 0.12]);
      add("iron", [doorX + 2.05, 3.4, shedZ0 - 0.36, 0.14, 6.8, 0.12]);
    }
    // Rear wall and gable.
    add("platform", [shedCx, 3.4, shedZ1, shedX1 - shedX0, 6.8, 0.55]);
    add("edging", [shedCx, 6.95, shedZ0, shedX1 - shedX0, 0.4, 0.62]);
    // Pitched roof: two real sloped slabs meeting at the ridge.
    for (const side of [-1, 1]) {
      add("roof", [shedCx + side * 2.25, 7.05, shedCz, 4.9, 0.24, shedZ1 - shedZ0 + 0.8, 0, 0, side * 0.5]);
    }
    add("iron", [shedCx, 7.68, shedCz, 0.28, 0.18, shedZ1 - shedZ0 + 1.0]);
    // Two shed roads, inspection pits and buffer stops.
    for (const roadX of [32.4, 36.0]) {
      for (const side of [-1, 1]) rails.push([roadX + side * 0.8335, -0.155, shedCz, 1, 1, shedZ1 - shedZ0 - 1]);
      for (let z = shedZ0 + 1; z <= shedZ1 - 2; z += 0.74) {
        add("sleeper", [roadX, -0.23, z, 2.2, 0.15, 0.24]);
      }
      add("iron", [roadX, -0.86, shedCz, 1.0, 1.1, 20]);
      add("iron", [roadX - 0.55, -0.2, shedCz, 0.16, 0.08, 20]);
      add("iron", [roadX + 0.55, -0.2, shedCz, 0.16, 0.08, 20]);
      add("iron", [roadX, 0.3, shedZ1 - 2.0, 2.3, 0.95, 1.0]);
    }
    // Transverse headshunt connecting the yard to the shed roads.
    for (const z of [73.28, 74.72]) {
      railToXZ(add, 22.2, z, 36.0, z, 0);
    }
    for (let x = 22.6; x <= 35.6; x += 0.74) {
      add("sleeper", [x, -0.23, 74.0, 0.24, 0.15, 2.4]);
    }
    // Shed approach roads from the headshunt into the doors.
    for (const roadX of [32.4, 36.0]) {
      for (const side of [-1, 1]) rails.push([roadX + side * 0.8335, -0.155, 72.0, 1, 1, 5.0]);
      for (let z = 70.2; z <= 74.0; z += 0.74) add("sleeper", [roadX, -0.23, z, 2.2, 0.15, 0.24]);
    }
    // Depot workshop annex with a boiler chimney.
    add("platform", [shedCx, 2.1, 80.5, shedX1 - shedX0, 4.2, 9.0]);
    add("roof", [shedCx, 4.35, 80.5, shedX1 - shedX0 + 0.7, 0.26, 9.6]);
    for (const x of [32.0, 36.4]) {
      add("roof", [x, 5.0, 80.5, 1.4, 0.3, 9.6]);
    }
    add("edging", [shedX0 - 0.05, 1.1, 80.5, 0.3, 2.2, 1.1]);
    add("edging", [shedX1 + 0.05, 1.1, 80.5, 0.3, 2.2, 1.1]);
    add("platform", [36.8, 7.6, 84.0, 1.15, 6.8, 1.15]);
    add("edging", [36.8, 11.1, 84.0, 1.45, 0.35, 1.45]);
    // North yard water column serving the shed roads.
    add("iron", [29.3, 1.6, 68.0, 0.4, 3.2, 0.4]);
    add("iron", [30.4, 3.05, 68.0, 2.4, 0.2, 0.2]);
    add("iron", [31.55, 2.55, 68.0, 0.16, 1.0, 0.16]);

    // Exposed stone/ballast grains occupy the REAL cut below the sleeper/rail
    // elevation. Small deterministic clusters give the long yard readable
    // three-dimensional texture at eye height without individual React meshes.
    const gravelGeometry = new THREE.IcosahedronGeometry(1, 0);
    const gravelMatrices: CanfrancBox[] = [];
    for(let z=-120;z<=120;z+=.82) for(let x=11.75;x<=26.45;x+=.95) {
      const n=Math.sin(x*127.1+z*311.7)*43758.5453;
      const f=n-Math.floor(n);
      if(f<.23) continue;
      const xx=x+(f-.5)*.40;
      const zz=z+(Math.sin(x*43.27+z*17.5)*.30);
      const size=.095+f*.105;
      gravelMatrices.push([xx,-.201,zz,size, .038+f*.045, size*.87, 0, f*6.283]);
    }
    const gravelMaterial = new THREE.MeshStandardMaterial({
      color: "#625f55", roughness: 0.98, name: "canfranc-batched-coarse-ballast-chippings",
    });
    applyCanfrancSurfaceWeathering(gravelMaterial, surfaceAtlas, "foundation");
    const canopyRoof=createCanopyRoof(false);
    const skylightRoof=createCanopyRoof(true);
    const signTexture=paintSign();
    const signText=new THREE.MeshBasicMaterial({map:signTexture,color:"white",side:THREE.DoubleSide,transparent:false});
    return { mats,surfaceAtlas,boxes,rails,railProfile,castIronPost,canopyPostsEast,canopyPostsWest,ballastFormation,westCanopyIron,canopyRoof,skylightRoof,signTexture,signText,gravelGeometry,gravelMatrices,gravelMaterial };
  },[]);
  useEffect(()=>()=>{
    Object.values(data.mats).forEach(m=>m.dispose());
    data.surfaceAtlas.dispose();
    data.canopyRoof.dispose();data.skylightRoof.dispose();data.signTexture?.dispose();data.signText.dispose();
    data.gravelGeometry.dispose();data.gravelMaterial.dispose();
    data.railProfile.dispose();data.castIronPost.dispose();data.ballastFormation.dispose();
  },[data]);
  return <group name="canfranc-rail-infrastructure-aaa">
    <mesh position={[9.75,0.14,0]} castShadow receiveShadow material={data.mats.platform} name="historic-passenger-platform">
      <boxGeometry args={[7.0,0.30,240]} />
    </mesh>
    {/* Arrival-side pedestrian portico: same documented iron arcade, seated
        directly on the west forecourt and ending before the lamp and road. */}
    <mesh position={[-9.75,-.04,0]} material={data.mats.platform} receiveShadow name="west-covered-arrival-promenade">
      <boxGeometry args={[7.0,.08,240]} />
    </mesh>
    <CanfrancBatchedBoxes name="west-canopy-riveted-bracing-and-frames" boxes={data.westCanopyIron} material={data.mats.iron} castShadow />
    <CanfrancBatchedShapes name="west-turned-cast-iron-columns" geometry={data.castIronPost} transforms={data.canopyPostsWest} material={data.mats.iron} castShadow />
    <group name="west-historic-canopy-mirror" position={[0,-.30,0]} scale={[-1,1,1]}>
      <mesh geometry={data.canopyRoof} material={data.mats.roof} castShadow receiveShadow name="west-pitched-zinc-canopy" />
      <mesh geometry={data.skylightRoof} material={data.mats.glass} name="west-pitched-wireglass-canopy" receiveShadow />
    </group>
    <CanfrancBatchedBoxes name="platform-limestone-coping" boxes={data.boxes.edging} material={data.mats.edging} receiveShadow />
    <CanfrancBatchedBoxes name="canfranc-canopy-iron-bracing-and-trusses" boxes={data.boxes.iron} material={data.mats.iron} castShadow />
    <CanfrancBatchedShapes name="east-turned-cast-iron-columns" geometry={data.castIronPost} transforms={data.canopyPostsEast} material={data.mats.iron} castShadow />
    <CanfrancBatchedShapes name="six-continuous-rolled-I-profile-rails" geometry={data.railProfile} transforms={data.rails} material={data.mats.steel} />
    <CanfrancBatchedBoxes name="rail-joints-fasteners-switch-hardware" boxes={data.boxes.steel} material={data.mats.steel} receiveShadow />
    <CanfrancBatchedBoxes name="rail-ties-instanced" boxes={data.boxes.sleeper} material={data.mats.sleeper} receiveShadow />
    <CanfrancBatchedShapes name="exposed-trackballast-stones" geometry={data.gravelGeometry} transforms={data.gravelMatrices} material={data.gravelMaterial} receiveShadow />
    <CanfrancBatchedBoxes name="rail-enamelled-sign-plates" boxes={data.boxes.sign} material={data.mats.sign} />
    <CanfrancBatchedBoxes name="freight-shed-corrugated-roof" boxes={data.boxes.roof} material={data.mats.roof} castShadow receiveShadow />
    <mesh geometry={data.ballastFormation} material={data.mats.ballast} receiveShadow name="graded-crushed-stone-track-formation" />
    <mesh geometry={data.canopyRoof} material={data.mats.roof} castShadow receiveShadow name="cantilevered-zinc-roof" />
    {/* The glass replaces a roof strip instead of intersecting the roof slab. */}
    <mesh geometry={data.skylightRoof} material={data.mats.glass} name="pitched-wireglass-canopy-aperture" receiveShadow />
    {[-60,0,60].map(z=><mesh key={z} position={[6.66,2.85,z]} rotation={[0,Math.PI/2,0]} material={data.signText} name="historic-CANFRANC-nameplate-lettering">
      <planeGeometry args={[4.08,0.74]} />
    </mesh>)}
    {/* Archival scale, signal and buffers: existing investigation coordinates. */}
    <group position={[10.5,0.3,-42]} name="platform-luggage-scale">
      <mesh position={[0,.08,0]} material={data.mats.iron} castShadow><boxGeometry args={[1.4,.15,1.8]} /></mesh>
      <mesh position={[-.55,.82,0]} material={data.mats.iron} castShadow><cylinderGeometry args={[.07,.085,1.4,12]} /></mesh>
      <mesh position={[-.55,1.55,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.35,.35,.12,24]} /><meshStandardMaterial color="#d4c7a7" roughness={0.5} /></mesh>
    </group>
    {/* Semaphore is on the safe outer shoulder beyond Track 3, not on Track 1. */}
    <group position={[24.75,.3,85]} name="semaphore-signal-mast">
      <mesh position={[0,4,0]} material={data.mats.iron} castShadow><boxGeometry args={[.25,8,.25]} /></mesh>
      <mesh position={[.8,7.2,.15]} rotation={[0,0,Math.PI/6]} castShadow><boxGeometry args={[1.6,.22,.07]} /><meshStandardMaterial color="#ac382f" roughness={.83} /></mesh>
    </group>
    <group position={[22,.22,-111.1]} name="buffer-stop-north">
      <mesh castShadow material={data.mats.iron}><boxGeometry args={[2.4,1.1,1.2]} /></mesh>
      <mesh position={[0,.25,.65]} castShadow material={data.mats.sleeper}><boxGeometry args={[2.8,.33,.23]} /></mesh>
    </group>
  </group>;
}
