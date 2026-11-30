"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, CanfrancBatchedShapes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { createCanfrancEngagedPilaster, createCanfrancTurnedDeskLeg, createCanfrancTicketPanel } from "./canfrancRealismGeometry";

/** Terrazzo slab with genuine rectangular floor openings (stair wells). */
function createFloorWithHoles(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  holes: readonly { x0: number; x1: number; z0: number; z1: number }[],
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(x0, -z0);
  shape.lineTo(x1, -z0);
  shape.lineTo(x1, -z1);
  shape.lineTo(x0, -z1);
  shape.closePath();
  for (const h of holes) {
    const hole = new THREE.Path();
    hole.moveTo(h.x0, -h.z0);
    hole.lineTo(h.x0, -h.z1);
    hole.lineTo(h.x1, -h.z1);
    hole.lineTo(h.x1, -h.z0);
    hole.closePath();
    shape.holes.push(hole);
  }
  const g = new THREE.ShapeGeometry(shape, 1);
  g.computeVertexNormals();
  return g;
}

/** Lengthwise barrel vault spanning the central hall, in local world metres. */
function makeVault(): THREE.BufferGeometry {
  const pos:number[]=[],uv:number[]=[],indices:number[]=[];
  const steps=32;
  for(const z of [-15.70,15.70]) for(let i=0;i<=steps;i++) {
    const x=-5.45+10.9*i/steps;
    const a=x/5.45;
    const y=5.55+3.65*Math.sqrt(Math.max(0,1-a*a));
    pos.push(x,y,z);uv.push(i/steps,z/6);
  }
  for(let i=0;i<steps;i++) {
    indices.push(i,i+1,i+steps+1,i+1,i+steps+2,i+steps+1);
  }
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function createVaultRib(): THREE.BufferGeometry {
  const pts:THREE.Vector3[]=[];
  for(let i=0;i<=28;i++) {
    const x=-5.4+10.8*i/28;
    pts.push(new THREE.Vector3(x,5.55+3.65*Math.sqrt(Math.max(0,1-(x/5.45)**2))-.04,0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),56,.105,7,false);
}

export function CanfrancStationInterior() {
  const scene=useMemo(()=>{
    const materials={
      plaster:new THREE.MeshStandardMaterial({color:"#bbb3a4",roughness:.96,side:THREE.DoubleSide,name:"canfranc-flaking-hall-vault-plaster"}),
      trim:new THREE.MeshStandardMaterial({color:"#d1c2a6",roughness:.93,name:"canfranc-interior-moulding"}),
      terrazzo:new THREE.MeshStandardMaterial({color:"#70695c",roughness:.92,name:"canfranc-mottled-hall-terrazzo"}),
      black:new THREE.MeshStandardMaterial({color:"#343a38",roughness:.92,name:"canfranc-vestibule-dark-marble"}),
      oak:new THREE.MeshStandardMaterial({color:"#483625",roughness:.86,name:"canfranc-oak-ticket-counters"}),
      brass:new THREE.MeshStandardMaterial({color:"#9b8047",roughness:.53,metalness:.58,name:"canfranc-patinated-brass"}),
      paper:new THREE.MeshStandardMaterial({color:"#82745b",roughness:.98,name:"canfranc-1943-archive-paper"}),
      leather:new THREE.MeshStandardMaterial({color:"#423429",roughness:.96,name:"canfranc-aged-leather-bindings"}),
      linen:new THREE.MeshStandardMaterial({color:"#66604e",roughness:.98,name:"canfranc-dusty-linen-ledgers"}),
      iron:new THREE.MeshStandardMaterial({color:"#343a36",roughness:.83,metalness:.39,name:"canfranc-forged-customs-iron"}),
      dark:new THREE.MeshStandardMaterial({color:"#24221e",roughness:.95,name:"canfranc-records-shelf-occlusion"}),
      green:new THREE.MeshStandardMaterial({color:"#244836",roughness:.4,metalness:.12,side:THREE.DoubleSide,name:"canfranc-bankers-lamp"}),
      enamel:new THREE.MeshStandardMaterial({color:"#e7ddc4",roughness:.42,name:"canfranc-interior-clock"}),
    };
    const surfaceAtlas=createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(materials.plaster, surfaceAtlas, "plaster");
    applyCanfrancSurfaceWeathering(materials.terrazzo, surfaceAtlas, "terrazzo");
    applyCanfrancSurfaceWeathering(materials.oak, surfaceAtlas, "timber");
    applyCanfrancSurfaceWeathering(materials.trim, surfaceAtlas, "cutstone");
    const vault=makeVault(),rib=createVaultRib();
    const pilasterGeo = createCanfrancEngagedPilaster();
    const deskLegGeo = createCanfrancTurnedDeskLeg();
    const sconceGeo = new THREE.SphereGeometry(1,14,10);
    const ticketPanelGeo = createCanfrancTicketPanel();
    const ticketPanels: CanfrancBox[] = [];
    const hallPilasters: CanfrancBox[] = [];
    const deskLegs: CanfrancBox[] = [];
    const wallSconces: CanfrancBox[] = [];
    const pendantGeo=new THREE.CylinderGeometry(.26,.48,.29,16,1,true);
    const pendants:CanfrancBox[]=[];
    const box:Record<string,CanfrancBox[]>={ plaster:[],trim:[],oak:[],brass:[],paper:[],leather:[],linen:[],iron:[],dark:[],black:[],enamel:[] };
    const add=(name:string,b:CanfrancBox)=>box[name].push(b);
    // V5 left all gallery and records-room ceilings OPEN TO THE SKY. A real
    // two-storey station has a first-floor slab, with beams carrying it across
    // the ground-floor corridor. These shallow plates are INSIDE the outer
    // masonry envelope; the high mansard remains outside as the upper roof.
    // All extents stay clear of the central double-height barrel vault.
    // First-floor slab, cut around both stair towers so the switchback flights
    // pass through a real opening rather than a sealed ceiling.
    add("plaster", [0,6.02,-114.86,10.82,.22,11.42]); // -120.57 .. -109.15
    add("plaster", [0,6.02,-64.19,10.82,.22,73.75]); // -101.06 .. -27.31
    add("plaster", [-4.06,6.02,-105.02,2.70,.22,8.42]); // west strip around north tower
    add("plaster", [4.06,6.02,-105.02,2.70,.22,8.42]);  // east strip around north tower
    add("plaster", [0,6.02,114.79,10.82,.22,11.42]); // +109.08 .. +120.50
    add("plaster", [0,6.02,58.49,10.82,.22,84.98]); // +15.99 .. +100.98
    add("plaster", [-4.06,6.02,105.02,2.70,.22,8.42]);
    add("plaster", [4.06,6.02,105.02,2.70,.22,8.42]);
    add("plaster", [0,5.60,-21.72,10.82,.24,11.48]); // records office
    // Continuous bearing ledgers and transverse joists anchor every soffit
    // instead of V5's unexplained bars floating across black sky.
    for (const [start,end,y] of [[-120.2,-27.6,5.83],[16.2,120.2,5.83],[-27.2,-16.35,5.42]]) {
      for (const side of [-1,1])
        add("trim", [side*5.28,y,(start+end)/2,.28,.20,end-start]);
      const step = start === -27.2 ? 2.55 : 5.08;
      for(let z=start+step/2; z<end; z+=step) {
        if (Math.abs(Math.abs(z) - 105) < 4.6) continue; // stair tower void
        add("trim",[0,y-.065,z,10.45,.18,.17]);
        // Pier capitals coincide with each transverse support and stop at
        // the soffit. They don't stand in the central player passage.
        for(const side of [-1,1]) {
          add("trim", [side*5.18,y-.28,z,.42,.35,.43]);
        }
      }
    }
    // Records office: secondary timber beam grid under the plaster, not a
    // roofless gap. Its 1943 evidence table remains clear underneath.
    for(const x of [-3.7,0,3.7])
      add("oak",[x,5.41,-21.7,.12,.14,10.8]);
    // Doorway lining and a real lintel where the office meets the gallery.
    // Retains a 4.45m-wide clear central access at z=-27.43.
    add("plaster",[-4.18,2.70,-27.44,2.42,5.40,.36]);
    add("plaster",[4.18,2.70,-27.44,2.42,5.40,.36]);
    add("trim",[0,4.94,-27.44,4.45,.32,.40]);

    // The real vault has practical suspended luminaires, each hung from the
    // continuous overhead structure. Do not add expensive individual lights.
    for (const z of [-9.4,-3.3,3.3,9.4]) {
      const x=0;
      add("iron",[x,7.76,z,.075,2.88,.075]);
      add("brass",[x,6.31,z,.52,.10,.52]);
      pendants.push([x,6.12,z,1,1,1]);
    }
    // Hall perimeter cornices, panelled pilasters and stone floor inlays.
    for(const side of [-1,1]){
      for(let z=-13;z<=13;z+=3.25){
        // Engaged, subtly fluted stone shafts now carry the vault spring.
        hallPilasters.push([side*5.18,2.18,z,1,1,1]);
        // Solid molded plinth pedestal extending from floor (Y = 0.31) up to Y = 2.18.
        // Fully grounds the pilaster and eliminates all floating/hanging midair terminations.
        add("black", [side * 5.16, 1.245, z, 0.44, 1.87, 0.52]);
        add("trim", [side * 5.14, 2.14, z, 0.48, 0.08, 0.56]); // Pedestal cap moulding
        add("trim", [side * 5.14, 0.35, z, 0.48, 0.08, 0.56]); // Pedestal base moulding
        // Classical entablature / corbel console connecting capital to ceiling beam
        add("trim", [side * 5.05, 5.58, z, 0.56, 0.38, 0.56]);
      }
      add("trim",[side*5.23,5.55,0,.46,.34,27.8]);
      add("black",[side*5.15,.31,0,.32,.54,27.7]);
    }

    // Authentic Beaux-Arts Great Vestibule Coffered Ceiling:
    // Deep transverse and longitudinal beams forming 18 recessed coffers with decorative cove mouldings.
    for (let z = -13; z <= 13; z += 3.25) {
      add("trim", [0, 5.72, z, 10.45, 0.36, 0.42]); // Transverse ceiling beams
    }
    for (const x of [-3.4, 0, 3.4]) {
      add("trim", [x, 5.72, 0, 0.38, 0.34, 26.5]); // Longitudinal ceiling beams
    }
    // Perimeter cove moulding along upper cornice
    for (const side of [-1, 1]) {
      add("trim", [side * 5.12, 5.68, 0, 0.32, 0.22, 27.2]);
    }

    // Great Vestibule passenger waiting benches (oak with slatted backrests)
    for (const z of [-14.2, 11.0]) {
      for (const side of [-1, 1]) {
        add("oak", [side * 3.6, 0.76, z, 0.65, 0.88, 2.6]);
        add("brass", [side * 3.6, 0.82, z, 0.62, 0.04, 2.5]);
      }
    }
    // Heavy brass passenger luggage scale in the hall
    add("brass", [-3.2, 0.42, 6.2, 0.95, 0.24, 0.95]);
    add("iron", [-3.2, 1.15, 6.6, 0.12, 1.25, 0.12]);
    add("enamel", [-3.2, 1.75, 6.6, 0.45, 0.45, 0.08]);

    // =========================================================================
    // COMPLETE GROUND FLOOR FUNCTIONAL ZONES (North & South Wings)
    // =========================================================================

    // NORTH WING (French Administration, Customs & Baggage, Z in [-120, -16]):
    // 1. French Customs Hall (Z in [-32, -50]):
    for (const z of [-36.0, -44.0]) {
      // Paired oak examination counters flank a 2.4 m central aisle.
      for (const side of [-1, 1]) {
        add("oak", [side * 2.6, 0.88, z, 2.4, 0.92, 1.15]);
        add("brass", [side * 2.6, 0.94, z, 2.36, 0.04, 1.10]);
        add("oak", [side * 4.65, 0.78, z + 2.2, 1.1, 0.82, 1.8]);
        add("paper", [side * 4.65, 0.82, z + 2.2, 0.5, 0.04, 0.8]);
      }
    }
    // 2. French Baggage Clearance & Handling (Z in [-50, -70]):
    add("oak", [3.2, 0.82, -58.0, 1.4, 0.84, 8.5]); // Parcel counter
    add("iron", [-3.2, 0.35, -58.0, 1.8, 0.42, 3.2]); // Freight scale platform
    // 3. French 1st & 2nd Class Waiting Rooms (Z in [-70, -95]):
    for (const side of [-1, 1]) {
      add("oak", [side * 4.9, 0.95, -82.0, 0.22, 1.35, 18.0]); // Paneled wainscoting
      add("oak", [side * 4.4, 0.68, -82.0, 0.65, 0.78, 16.0]); // Perimeter benches
    }
    // Cast-iron coal heating stove, clear of the corridor and door swing.
    add("iron", [3.9, 1.2, -78.0, 0.75, 2.1, 0.75]);
    add("iron", [3.9, 3.2, -78.0, 0.18, 2.0, 0.18]); // Flue pipe to ceiling
    // 4. French Police & Midi Railway Offices (Z in [-95, -120]):
    for (const z of [-102.0, -112.0]) {
      add("oak", [-2.8, 0.78, z, 1.2, 0.82, 2.1]); // Clerk desk
      add("oak", [2.8, 1.45, z, 0.55, 1.85, 1.4]); // Filing cabinet
    }
    // SOUTH WING (Spanish Administration, Hotel Internacional & Restaurant, Z in [16, 120]):
    // 1. Hotel Internacional Reception & Vestibule (Z in [22, 36]):
    add("oak", [-3.2, 0.95, 28.0, 1.25, 1.05, 3.8]); // Reception counter
    add("brass", [-3.2, 1.02, 28.0, 1.20, 0.05, 3.7]);
    // Wall-mounted room key pigeonhole board behind counter
    add("oak", [-5.15, 2.15, 28.0, 0.18, 1.45, 3.2]);
    for (let k = 0; k < 6; k++) {
      add("brass", [-5.05, 1.8 + (k % 3) * 0.35, 26.8 + Math.floor(k / 3) * 1.2, 0.04, 0.08, 0.08]);
    }
    // 2. Hotel Internacional Grand Dining Room / Restaurant (Z in [40, 75]):
    // Perimeter wainscot
    for (const side of [-1, 1]) {
      add("oak", [side * 5.15, 0.95, 57.5, 0.18, 1.35, 28.0]);
    }
    // Linen-covered dining tables and chairs
    for (let tz = 44.0; tz <= 70.0; tz += 6.5) {
      for (const tx of [-2.8, 2.8]) {
        add("oak", [tx, 0.72, tz, 1.45, 0.76, 1.45]); // Table
        add("linen", [tx, 0.75, tz, 1.55, 0.04, 1.55]); // Tablecloth
        // 4 chairs around table
        add("oak", [tx - 0.95, 0.65, tz, 0.45, 0.85, 0.45]);
        add("oak", [tx + 0.95, 0.65, tz, 0.45, 0.85, 0.45]);
        add("oak", [tx, 0.65, tz - 0.95, 0.45, 0.85, 0.45]);
        add("oak", [tx, 0.65, tz + 0.95, 0.45, 0.85, 0.45]);
      }
    }
    // Sideboard credenzas
    add("oak", [-4.9, 1.15, 57.5, 0.65, 1.35, 3.4]);
    add("oak", [4.9, 1.15, 57.5, 0.65, 1.35, 3.4]);

    // 3. Hotel Kitchen & Service Pantry (Z in [75, 95]):
    add("black", [3.0, 0.92, 85.0, 1.8, 0.88, 5.5]); // Iron cooking range beside the aisle
    add("iron", [3.0, 1.85, 85.0, 1.2, 0.85, 4.2]); // Overhead exhaust hood
    add("iron", [3.0, 3.85, 85.0, 0.35, 3.2, 0.35]); // Vent stack to roof
    add("oak", [-4.8, 1.15, 85.0, 0.65, 1.85, 8.5]); // Kitchen prep shelving

    // 4. South Terminal Pavilion (Z in [95, 120]):
    // Station master office and administrative quarters
    add("oak", [0, 0.78, 116.0, 1.45, 0.82, 2.4]); // Partner desk
    add("oak", [-4.8, 1.35, 116.0, 0.65, 2.2, 3.8]); // Bookcases
    add("iron", [1.6, 0.85, 118.0, 0.85, 1.45, 0.85]); // Heavy safe

    // Ticket-counter suites occupy the west-wall bays BETWEEN the three
    // monumental portals, so no entrance axis (Z = -8, 0, +8) is blocked by
    // furniture. Two suites, five working wickets.
    // V10: the north-west bay is now occupied by the monumental stair well and
    // its entry aisle, so both documented ticket suites sit in the two bays
    // south of the central portal, clear of every entrance axis and of the well.
    const ticketSuites = [
      { centre: 3.4, length: 4.0, wickets: [2.3, 3.4, 4.5] },
      { centre: 12.2, length: 3.6, wickets: [11.1, 12.2, 13.3] },
    ];
    for (const suite of ticketSuites) {
      add("oak", [-4.38, 0.68, suite.centre, 1.20, 1.28, suite.length]);
      add("oak", [-4.22, 1.40, suite.centre, 1.55, 0.17, suite.length + 0.1]);
      // Booth rear wainscot sits close to the west exterior wall.
      add("oak", [-5.07, 2.7, suite.centre, 0.16, 2.45, suite.length + 0.35]);
      for (const z of suite.wickets) {
        ticketPanels.push([-3.76, 0.78, z, 1, 1, 1]);
        add("oak", [-4.38, 2.07, z - 0.56, 0.23, 2.12, 0.24]);
        add("oak", [-4.38, 2.07, z + 0.56, 0.23, 2.12, 0.24]);
        add("oak", [-4.36, 3.14, z, 0.24, 0.22, 1.12]);
        add("oak", [-4.37, 1.66, z, 0.14, 0.30, 1.02]);
        for (const side of [-1, 1]) add("brass", [-3.57, 2.44, z + side * 0.45, 0.065, 1.1, 0.064]);
        add("brass", [-3.55, 2.97, z, 0.09, 0.065, 1.0]);
        for (let dz = -0.35; dz <= 0.35; dz += 0.2) add("brass", [-3.55, 2.47, z + dz, 0.065, 0.97, 0.065]);
        add("oak", [-3.60, 1.59, z, 0.45, 0.08, 0.95, 0, 0, -0.14]);
        add("brass", [-3.38, 1.64, z, 0.03, 0.04, 0.9]);
      }
    }
    // V10: with the well centred on the hall axis, the Z=-8 east arch is once
    // again a real platform doorway. The V9 blind-arch railing is removed.

    // Customs line matches the existing investigation point (Z=7). Two
    // independently anchored iron sections flank a generous 4.8m passage;
    // this no longer intersects the shortened ticket counter suite.
    const customsZ = 7.0;
    for(const sx of [-3.95,3.95]) {
      add("iron",[sx,1.12,customsZ,2.42,.11,.14]);
      add("iron",[sx,.23,customsZ,2.42,.10,.14]);
      for(let x=sx-1.03;x<=sx+1.04;x+=.345)
        add("iron",[x,.72,customsZ,.062,.98,.075]);
      for(const x of [sx-1.2,sx+1.2]) {
        add("iron",[x,.89,customsZ,.16,1.78,.20]);
        add("brass",[x,1.82,customsZ,.22,.075,.23]);
      }
    }
    // Customs booth's four wall lamps have visible backplates, arms, and
    // frosted shades rather than anonymous point-light orbs in the hall.
    for(const z of [-9.3,-3.1,3.1,9.3]) for(const side of [-1,1]) {
      add("brass",[side*5.10,3.05,z,.12,.32,.26]);
      add("brass",[side*4.81,3.06,z,.52,.065,.075]);
      wallSconces.push([side*4.54,3.08,z,.19,.16,.21]);
    }
    // Two racks of open metal/wood shelves, not impenetrable monolithic boxes.
    for(const side of [-1,1]){
      const x=side*4.7;
      for(let z=-26.25;z<=-16.2;z+=2.42) {
        add("oak",[x,2.05,z,.78,4.04,.13]);
        for(let y=.35;y<=3.88;y+=.76) add("oak",[x,y,z+1.12,.88,.10,2.3]);
      }
      // Records were bound volumes, folders and ageing bundles, NOT the
      // enormous identical cream-colored cubes visible in screenshot 289.
      // Each spine varies in width, height, depth and material, but is seated
      // ON a plank and grouped into pockets of missing/tilted volumes.
      for(let shelf=0; shelf<5; shelf++) {
        const supportY = .37 + shelf*.76;
        for(let z=-25.89; z<-16.53; z+=.145) {
          const r = Math.abs(Math.sin(z*29.71 + shelf*4.37 + side*11.08));
          if (r<.165 || (z>-21.2 && z<-20.72 && shelf===3)) continue;
          const h = .39 + r*.21;
          const thickness = .072 + r*.072;
          const material = r<.39 ? "paper" : r<.76 ? "leather" : "linen";
          const lean = (r>.84 ? (r-.84)*.55 : 0) * (shelf%2===0 ? 1 : -1);
          add(material,[x-side*.11,supportY+h*.5,z,.36,h,thickness,lean,0,0]);
          if(r>.78 && shelf===2) {
            add("brass",[x-side*.305,supportY+.13,z,.014,.022,thickness*.8]);
          }
        }
      }
    }
    // Records office: period wooden door surround at the NORTH end, with
    // full-height side panels and an actual central passage. No sealed room
    // or floating partitions around the 1943 manifest path.
    add("oak",[-3.82,2.16,-27.43,3.22,4.32,.22]);
    add("oak",[ 3.82,2.16,-27.43,3.22,4.32,.22]);
    add("oak",[0,3.65,-27.43,4.46,1.35,.22]);
    for(const x of [-2.25,2.25]) {
      add("trim",[x,1.51,-27.59,.17,3.02,.16]);
    }
    add("trim",[0,3.03,-27.58,4.6,.16,.17]);
    // Sparse archive ties and folder labels sit within the existing shelf
    // recesses; V6's extra second row of floating ledger boxes is gone.
    for(const sx of [-1,1]) for(let z=-25.85;z<-16.4;z+=1.62) {
      add("linen",[sx*4.58,2.55,z,.29,.39,.18]);
      add("paper",[sx*4.38,2.56,z,.025,.055,.11]);
    }
    // Embedded metal customs threshold and worn marble repair edges tie the
    // checkpoint to its circulation floor rather than a floating fence.
    for (const x of [-2.54,2.54]) {
      add("brass",[x,.016,7,.065,.032,1.25]);
      add("black",[x,.010,7.12,.33,.021,.50]);
    }
    // Archive desk coordinates: [-1.8, .88, -21] are investigation canon.
    add("oak",[-1.8,.82,-21,1.55,.11,3.25]);
    // Four turned table legs and an underframe replace two solid cuboid feet.
    for(const x of [-2.43,-1.17]) for(const z of [-22.28,-19.72])
      deskLegs.push([x,.035,z,1,1,1]);
    add("oak",[-1.8,.66,-21,1.35,.16,2.78]);
    for (const z of [-21.72,-21,-20.28]) {
      add("oak",[-1.13,.59,z,.045,.24,.61]);
      add("brass",[-1.098,.60,z,.036,.047,.15]);
    }
    for(const dz of [-.99,.99]) for(const y of [.17,.42,.65]) add("brass",[-1.15,y,-21+dz,.045,.055,.17]);
    // Authentically proportioned timber doors, wainscot and records-room threshold.
    for(const side of [-1,1])add("oak",[side*5.1,1.35,-21,.20,2.7,11.4]);
    // The structural ceiling joists above replace the former free-floating
    // midair white bars. No additional low crossbeams across the view.
    // The paper-lined racks occupy the records room, not the central ticket
    // hall. No full-height opaque partition is placed across the evidence route.
    // Hall slab cut over the compact north-south monumental stair well.
    const hallFloor = createFloorWithHoles(-5.65, 5.65, -15.7, 15.7, [{ x0: 2.51, x1: 5.19, z0: -12.22, z1: -6.76 }]);
    const northWingFloor = createFloorWithHoles(-5.65, 5.65, -120.0, -25.0, [{ x0: 3.7, x1: 5.45, z0: -68.0, z1: -62.5 }]);
    const southWingFloor = createFloorWithHoles(-5.65, 5.65, 15.98, 120.0, []);
    return {materials,surfaceAtlas,vault,rib,pendantGeo,pendants,box,pilasterGeo,deskLegGeo,sconceGeo,ticketPanelGeo,hallPilasters,deskLegs,wallSconces,ticketPanels,hallFloor,northWingFloor,southWingFloor};
  },[]);
  useEffect(()=>()=>{
    Object.values(scene.materials).forEach(m=>m.dispose());scene.surfaceAtlas.dispose();scene.vault.dispose();scene.rib.dispose();scene.pendantGeo.dispose();
    scene.pilasterGeo.dispose();scene.deskLegGeo.dispose();scene.sconceGeo.dispose();scene.ticketPanelGeo.dispose();
    scene.hallFloor.dispose();scene.northWingFloor.dispose();scene.southWingFloor.dispose();
  },[scene]);
  const m=scene.materials;
  return <group name="canfranc-station-interiors-aaa">
    {/* The original vault cylinder was rotated down the X axis, clipping through both walls. */}
    <mesh name="true-lengthwise-central-barrel-vault" geometry={scene.vault} material={m.plaster} receiveShadow />
    {[-10.5,-3.5,3.5,10.5].map(z=><mesh key={z} name="monumental-vault-arch-rib" position={[0,0,z]} geometry={scene.rib} material={m.trim} castShadow />)}
    {/* Monumental central hall floor, cut over the compact vestibule stair well */}
    <mesh name="grand-vestibule-worn-terrazzo" geometry={scene.hallFloor} position={[0,.015,0]} rotation={[-Math.PI/2,0,0]} material={m.terrazzo} receiveShadow />
    {/* Full ground floor terrazzo slabs, cut at the underpass stair well */}
    <mesh name="north-wing-ground-floor-terrazzo" geometry={scene.northWingFloor} position={[0,.015,0]} rotation={[-Math.PI/2,0,0]} material={m.terrazzo} receiveShadow />
    <mesh name="south-wing-ground-floor-terrazzo" geometry={scene.southWingFloor} position={[0,.015,0]} rotation={[-Math.PI/2,0,0]} material={m.terrazzo} receiveShadow />
    <mesh name="records-room-original-stone-floor" position={[0,.017,-21]} rotation={[-Math.PI/2,0,0]} material={m.terrazzo} receiveShadow><planeGeometry args={[11.1,11.9]} /></mesh>
    <CanfrancBatchedShapes name="suspended-historic-metal-pendant-shades" geometry={scene.pendantGeo} transforms={scene.pendants} material={m.brass} />
    <CanfrancBatchedShapes name="engaged-vault-bearing-fluted-pilasters" geometry={scene.pilasterGeo} transforms={scene.hallPilasters} material={m.trim} castShadow />
    <CanfrancBatchedShapes name="historically-turned-oak-archive-desk-legs" geometry={scene.deskLegGeo} transforms={scene.deskLegs} material={m.oak} />
    <CanfrancBatchedShapes name="raised-moulded-ticket-counter-panelling" geometry={scene.ticketPanelGeo} transforms={scene.ticketPanels} material={m.oak} />
    <CanfrancBatchedShapes name="porcelain-wall-sconce-shades" geometry={scene.sconceGeo} transforms={scene.wallSconces} material={m.enamel} />
    <CanfrancBatchedBoxes name="period-plaster-wall-panels" boxes={scene.box.plaster} material={m.plaster} />
    <CanfrancBatchedBoxes name="period-interior-stone-mouldings" boxes={scene.box.trim} material={m.trim} />
    <CanfrancBatchedBoxes name="ticket-counters-archive-desks-wood" boxes={scene.box.oak} material={m.oak} castShadow />
    <CanfrancBatchedBoxes name="ticket-grille-aged-brass-and-desk-handles" boxes={scene.box.brass} material={m.brass} />
    <CanfrancBatchedBoxes name="archival-ledgers-and-1943-books" boxes={scene.box.paper} material={m.paper} />
    <CanfrancBatchedBoxes name="aged-leather-registers" boxes={scene.box.leather} material={m.leather} />
    <CanfrancBatchedBoxes name="linen-bound-period-files" boxes={scene.box.linen} material={m.linen} />
    <CanfrancBatchedBoxes name="customs-barrier-spindles" boxes={scene.box.iron} material={m.iron} />
    <CanfrancBatchedBoxes name="records-room-dark-panels" boxes={scene.box.dark} material={m.dark} />
    <CanfrancBatchedBoxes name="dark-marble-vestibule-wainscot" boxes={scene.box.black} material={m.black} />
    <CanfrancBatchedBoxes name="enamelled-scales" boxes={scene.box.enamel} material={m.enamel} />
    {/* Hung 11:42 clock; four-sided detail does not affect click anchor. */}
    <group position={[0,5.80,0]} name="central-hall-suspended-clock">
      <mesh position={[0,2.145,0]} material={m.iron}><cylinderGeometry args={[.06,.06,2.51,10]} /></mesh>
      <mesh rotation={[Math.PI/2,0,0]} material={m.iron}><cylinderGeometry args={[.89,.89,.43,32]} /></mesh>
      {[-1,1].map(side=><group key={side} position={[0,0,side*.24]}>
        <mesh material={m.enamel} rotation={[0,side===-1?Math.PI:0,0]}><circleGeometry args={[.82,48]} /></mesh>
        <mesh position={[0,.22,side*.02]} rotation={[0,0,.18]} material={m.iron}><boxGeometry args={[.055,.59,.045]} /></mesh>
        <mesh position={[.18,-.03,side*.025]} rotation={[0,0,-.42]} material={m.iron}><boxGeometry args={[.54,.047,.05]} /></mesh>
      </group>)}
    </group>
    {/* The second documented ledger sits on the same extended desk as the
        manifest, rather than hovering beyond its V3 tabletop edge. */}
    <group name="passenger-movement-ledger" position={[-1.78,.895,-22.37]}>
      <mesh rotation={[-Math.PI/2,0,.05]} material={m.paper}>
        <boxGeometry args={[.48,.72,.026]} />
      </mesh>
      <mesh position={[.0,.018,0]} rotation={[-Math.PI/2,0,.05]} material={m.oak}>
        <boxGeometry args={[.035,.69,.028]} />
      </mesh>
    </group>
    <group name="manifest-examination-desk-lamp" position={[-2.18,.91,-21.75]}>
      <mesh position={[0,.22,0]} material={m.brass}><cylinderGeometry args={[.035,.045,.44,12]} /></mesh>
      <mesh position={[0,.52,0]} material={m.green} rotation={[0,0,-.22]}><cylinderGeometry args={[.25,.42,.28,18,1,true]} /></mesh>
      <pointLight color="#eed1a2" intensity={9} distance={4.8} decay={2} position={[0,.43,0]} />
    </group>
    <group name="evidence-1943-manifest" position={[-1.70,.895,-21]}>
      <mesh rotation={[-Math.PI/2,0,.08]} material={m.paper}><planeGeometry args={[.48,.66]} /></mesh>
      {/* The actual interpretation remains the anchor text, not an invented new document. */}
      <mesh position={[.09,.002,-.07]} rotation={[-Math.PI/2,0,.08]} material={m.dark}><planeGeometry args={[.14,.06]} /></mesh>
    </group>
  </group>;
}
