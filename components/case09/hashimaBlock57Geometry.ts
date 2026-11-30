import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function ensureNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =========================================================================
// BLOCK 57: MIYANOSHITA RESIDENTIAL RUINS (57号棟 · 1939年築)
// 4-Storey Reinforced-Concrete Housing & Ground-Floor Pilotis Shops
// Footprint: X: -42.20 to -32.80 (width 9.40m), Z: -117.80 to -98.80 (length 19.00m)
// Centroid: [-37.50, -108.30], Base elevation: Y = 4.00m
// =========================================================================

// 1. REINFORCED CONCRETE STANDING SUPERSTRUCTURE & FOUNDATION
export function createBlock57ConcreteRuinGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const x0 = -42.20;
  const x1 = -32.80;
  const z0 = -117.80; // North facade
  const z1 = -98.80;  // South facade (facing Bidamaba terrace)
  const width = x1 - x0; // 9.40m
  const length = z1 - z0; // 19.00m
  const midX = (x0 + x1) / 2; // -37.50m
  const midZ = (z0 + z1) / 2; // -108.30m
  const BASE_Y = 4.00;
  const FLOOR_H = 3.15;

  // -----------------------------------------------------------------------
  // Ground Floor Concrete Slab & Foundation Skirt (Y = 3.85 to 4.10)
  // -----------------------------------------------------------------------
  const baseSlab = new THREE.BoxGeometry(width, 0.25, length);
  baseSlab.translate(midX, BASE_Y + 0.125, midZ);
  parts.push(baseSlab);

  // Perimeter foundation curb / retaining footings
  const curbW = new THREE.BoxGeometry(0.35, 0.45, length);
  curbW.translate(x0 + 0.175, BASE_Y + 0.225, midZ);
  parts.push(curbW);
  const curbE = new THREE.BoxGeometry(0.45, 0.65, length);
  curbE.translate(x1 - 0.225, BASE_Y + 0.325, midZ);
  parts.push(curbE);
  const curbN = new THREE.BoxGeometry(width, 0.45, 0.35);
  curbN.translate(midX, BASE_Y + 0.225, z0 + 0.175);
  parts.push(curbN);
  const curbS = new THREE.BoxGeometry(width, 0.45, 0.35);
  curbS.translate(midX, BASE_Y + 0.225, z1 - 0.175);
  parts.push(curbS);

  // -----------------------------------------------------------------------
  // 1F Pilotis Columns & Commercial Shop Storefront Openings
  // Bay spacing ~3.8m (6 bays along Z: z0 to z1)
  // -----------------------------------------------------------------------
  const numBaysZ = 5;
  const colSpacingZ = length / numBaysZ; // 3.80m

  for (let ci = 0; ci <= numBaysZ; ci++) {
    const cz = z0 + ci * colSpacingZ;

    // West row columns (facing street canyon toward Block 59)
    const colW = new THREE.BoxGeometry(0.48, FLOOR_H, 0.48);
    colW.translate(x0 + 0.24, BASE_Y + FLOOR_H / 2, cz);
    parts.push(colW);

    // East row columns (anchored near bedrock cliff)
    const colE = new THREE.BoxGeometry(0.55, FLOOR_H, 0.55);
    colE.translate(x1 - 0.275, BASE_Y + FLOOR_H / 2, cz);
    parts.push(colE);

    // Center corridor spine column
    if (ci > 0 && ci < numBaysZ) {
      const colC = new THREE.BoxGeometry(0.45, FLOOR_H, 0.45);
      colC.translate(midX, BASE_Y + FLOOR_H / 2, cz);
      parts.push(colC);
    }

    // 1F ceiling drop beams (transverse beams E-W)
    const beamEW = new THREE.BoxGeometry(width - 0.6, 0.45, 0.35);
    beamEW.translate(midX, BASE_Y + FLOOR_H - 0.225, cz);
    parts.push(beamEW);
  }

  // Longitudinal tie beams along West and East facades
  const tieBeamW = new THREE.BoxGeometry(0.35, 0.45, length);
  tieBeamW.translate(x0 + 0.24, BASE_Y + FLOOR_H - 0.225, midZ);
  parts.push(tieBeamW);
  const tieBeamE = new THREE.BoxGeometry(0.35, 0.45, length);
  tieBeamE.translate(x1 - 0.275, BASE_Y + FLOOR_H - 0.225, midZ);
  parts.push(tieBeamE);

  // Ground-floor commercial pilotis shop partitions (2 historic retail units)
  // Shop 1: Z: -117.8 to -110.2 (North bay)
  const shop1Wall = new THREE.BoxGeometry(width / 2 - 0.5, FLOOR_H - 0.45, 0.22);
  shop1Wall.translate(x0 + width / 4, BASE_Y + (FLOOR_H - 0.45) / 2, -110.2);
  parts.push(shop1Wall);
  // Concrete storefront counter
  const counter1 = new THREE.BoxGeometry(0.65, 0.85, 2.6);
  counter1.translate(x0 + 1.2, BASE_Y + 0.425, -114.0);
  parts.push(counter1);

  // Shop 2: Z: -110.2 to -102.6 (Mid-south bay)
  const shop2Wall = new THREE.BoxGeometry(width / 2 - 0.5, FLOOR_H - 0.45, 0.22);
  shop2Wall.translate(x0 + width / 4, BASE_Y + (FLOOR_H - 0.45) / 2, -102.6);
  parts.push(shop2Wall);
  const counter2 = new THREE.BoxGeometry(0.65, 0.85, 2.6);
  counter2.translate(x0 + 1.2, BASE_Y + 0.425, -106.4);
  parts.push(counter2);

  // -----------------------------------------------------------------------
  // 2F Surviving Floor Slab & Residential Room Divisions (Y = 7.15 to 10.30)
  // Survives on North & East bays: X: -38.5 to -32.8, Z: -117.8 to -106.0
  // -----------------------------------------------------------------------
  const y2 = BASE_Y + FLOOR_H; // 7.15m

  // 2F Main surviving floor slab
  const slab2F = new THREE.BoxGeometry(width - 1.2, 0.25, 12.0);
  slab2F.translate(midX + 0.6, y2 - 0.125, z0 + 6.0);
  parts.push(slab2F);

  // West cantilevered balcony slab remnants (張り出しベランダ, 1.2m projection)
  const balcSlab2F = new THREE.BoxGeometry(1.2, 0.20, 11.5);
  balcSlab2F.translate(x0 - 0.6, y2 - 0.10, z0 + 6.0);
  parts.push(balcSlab2F);

  // Balcony broken parapet remnant
  const balcParapet2F = new THREE.BoxGeometry(0.16, 0.85, 7.2);
  balcParapet2F.translate(x0 - 1.12, y2 + 0.425, z0 + 4.0);
  parts.push(balcParapet2F);

  // 2F Standing Columns on surviving North & East skeleton
  for (let ci = 0; ci <= 3; ci++) {
    const cz = z0 + ci * colSpacingZ;
    const colE = new THREE.BoxGeometry(0.50, FLOOR_H, 0.50);
    colE.translate(x1 - 0.25, y2 + FLOOR_H / 2, cz);
    parts.push(colE);

    if (ci <= 2) {
      const colW = new THREE.BoxGeometry(0.45, FLOOR_H, 0.45);
      colW.translate(x0 + 0.24, y2 + FLOOR_H / 2, cz);
      parts.push(colW);
    }
  }

  // 2F Partial interior residential partition walls (RC core around corridor)
  const partWall2F = new THREE.BoxGeometry(0.20, FLOOR_H - 0.4, 7.6);
  partWall2F.translate(midX, y2 + (FLOOR_H - 0.4) / 2, z0 + 4.2);
  parts.push(partWall2F);

  const crossWall2F = new THREE.BoxGeometry(3.5, FLOOR_H - 0.4, 0.20);
  crossWall2F.translate(x1 - 2.0, y2 + (FLOOR_H - 0.4) / 2, z0 + colSpacingZ);
  parts.push(crossWall2F);

  // -----------------------------------------------------------------------
  // 3F Skeletal Frame Remnants (Y = 10.30 to 13.45)
  // Anchored in NE corner where bedrock is closest
  // -----------------------------------------------------------------------
  const y3 = BASE_Y + 2 * FLOOR_H; // 10.30m

  // 3F Floor slab remnant (Northeast corner: 4.8m x 7.6m)
  const slab3F = new THREE.BoxGeometry(5.0, 0.22, 7.6);
  slab3F.translate(x1 - 2.5, y3 - 0.11, z0 + 3.8);
  parts.push(slab3F);

  // 3F Standing Columns (Northeast skeletal frame)
  for (let ci = 0; ci <= 2; ci++) {
    const cz = z0 + ci * colSpacingZ;
    // Fractured columns with broken spall crowns
    const col3F = new THREE.BoxGeometry(0.45, 2.8, 0.45);
    col3F.translate(x1 - 0.25, y3 + 1.4, cz);
    parts.push(col3F);

    if (ci === 0) {
      const col3FW = new THREE.BoxGeometry(0.42, 2.4, 0.42);
      col3FW.translate(x0 + 0.24, y3 + 1.2, cz);
      parts.push(col3FW);

      // Top lintel beam connecting NW to NE corner
      const beam3F = new THREE.BoxGeometry(width - 0.6, 0.40, 0.35);
      beam3F.translate(midX, y3 + 2.2, cz);
      parts.push(beam3F);
    }
  }

  // 3F Longitudinal beam remnant on East facade
  const beam3FE = new THREE.BoxGeometry(0.35, 0.42, 7.6);
  beam3FE.translate(x1 - 0.25, y3 + 2.6, z0 + 3.8);
  parts.push(beam3FE);

  // -----------------------------------------------------------------------
  // Internal Concrete Staircase Remnants (1F to 2F along East Wall)
  // -----------------------------------------------------------------------
  const stairX = x1 - 1.2;
  const numSteps = 8;
  const stepH = FLOOR_H / numSteps;
  const stepL = 0.32;
  for (let s = 0; s < numSteps; s++) {
    const step = new THREE.BoxGeometry(1.0, stepH * (s + 1), stepL);
    step.translate(stairX, BASE_Y + (stepH * (s + 1)) / 2, -112.0 + s * stepL);
    parts.push(step);
  }

  // -----------------------------------------------------------------------
  // Retaining Wall Linking East Foundation to Bedrock (East of B57)
  // -----------------------------------------------------------------------
  const retWall = new THREE.BoxGeometry(0.45, 2.2, length - 2.0);
  retWall.translate(x1 + 0.3, BASE_Y + 1.1, midZ);
  parts.push(retWall);

  const merged = mergeGeometries(ensureNonIndexed(parts), false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 2. COLLAPSED REINFORCED CONCRETE FLOOR SLABS & BROKEN BEAMS
export function createBlock57CollapseSlabsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const BASE_Y = 4.00;

  // Major Tilted Fallen Slab 1: Collapsed from 3F/2F southwest quadrant
  // Pitched at ~22 degrees, resting against 1F pilotis column base
  const slab1 = new THREE.BoxGeometry(4.4, 0.24, 4.0);
  slab1.rotateZ(0.38);
  slab1.rotateY(0.12);
  slab1.translate(-38.5, BASE_Y + 1.6, -103.5);
  parts.push(slab1);

  // Fallen Slab 2: Fractured slab segment resting on 1F ground floor
  const slab2 = new THREE.BoxGeometry(3.6, 0.22, 3.2);
  slab2.rotateX(-0.32);
  slab2.rotateZ(-0.15);
  slab2.translate(-36.0, BASE_Y + 1.1, -100.8);
  parts.push(slab2);

  // Sheared beam segment 1: Broken structural beam on ground
  const beam1 = new THREE.BoxGeometry(0.40, 0.42, 3.8);
  beam1.rotateY(0.25);
  beam1.rotateZ(0.08);
  beam1.translate(-40.2, BASE_Y + 0.35, -103.0);
  parts.push(beam1);

  // Sheared beam segment 2: Fallen diagonally across floor
  const beam2 = new THREE.BoxGeometry(3.4, 0.40, 0.42);
  beam2.rotateY(-0.35);
  beam2.rotateX(0.18);
  beam2.translate(-37.0, BASE_Y + 0.45, -106.0);
  parts.push(beam2);

  // Broken column stump lying in the rubble
  const colStump = new THREE.BoxGeometry(0.45, 1.8, 0.45);
  colStump.rotateZ(Math.PI / 2 - 0.2);
  colStump.translate(-39.0, BASE_Y + 0.25, -101.5);
  parts.push(colStump);

  // Large angular fracture blocks
  const blockPositions: [number, number, number, number, number][] = [
    [-41.0, BASE_Y + 0.4, -105.0, 0.9, 0.7],
    [-38.0, BASE_Y + 0.5, -101.0, 1.1, 0.8],
    [-35.5, BASE_Y + 0.35, -104.5, 0.85, 0.65],
    [-40.5, BASE_Y + 0.3, -99.8, 1.0, 0.75],
    [-34.0, BASE_Y + 0.45, -102.5, 0.75, 0.9],
  ];

  for (const [bx, by, bz, sx, sz] of blockPositions) {
    const chunk = new THREE.BoxGeometry(sx, 0.45, sz);
    chunk.rotateY((bx + bz) * 1.5);
    chunk.translate(bx, by, bz);
    parts.push(chunk);
  }

  const merged = mergeGeometries(ensureNonIndexed(parts), false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 3. HISTORIC BALCONY STEEL PIPE SHORING & EXPOSED CORRODED REBAR
export function createBlock57MetalShoringGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const BASE_Y = 4.00;
  const FLOOR_H = 3.15;

  // -----------------------------------------------------------------------
  // Historic Tubular Steel Pipe Shoring Columns (鉄パイプ支柱補強)
  // Documented historical modification added to prop up cracked cantilever balconies
  // Along West facade (x ≈ -43.20, y = 4.00 to 7.15m)
  // -----------------------------------------------------------------------
  const shoreZ = [-116.5, -112.5, -108.5, -105.0];
  for (const sz of shoreZ) {
    // Vertical steel pipe (0.08m dia)
    const pipe = new THREE.CylinderGeometry(0.04, 0.04, FLOOR_H, 8);
    pipe.translate(-43.25, BASE_Y + FLOOR_H / 2, sz);
    parts.push(pipe);

    // Concrete base shoe footing
    const shoe = new THREE.BoxGeometry(0.28, 0.16, 0.28);
    shoe.translate(-43.25, BASE_Y + 0.08, sz);
    parts.push(shoe);

    // Top load-distribution steel flange bracket
    const topFlange = new THREE.BoxGeometry(0.35, 0.05, 0.35);
    topFlange.translate(-43.25, BASE_Y + FLOOR_H - 0.025, sz);
    parts.push(topFlange);

    // Diagonal angle-brace pipe strut
    const brace = new THREE.CylinderGeometry(0.025, 0.025, 1.8, 6);
    brace.rotateZ(-0.45);
    brace.translate(-42.6, BASE_Y + 1.8, sz);
    parts.push(brace);
  }

  // -----------------------------------------------------------------------
  // Exposed Corroded Steel Rebar Projecting from Fractured Columns & Beams
  // (鉄筋露出・爆裂現象)
  // -----------------------------------------------------------------------
  // Rebar loops and rods protruding from 3F fractured column tops
  const rebarCols: [number, number, number][] = [
    [-32.8, 10.30 + 2.8, -117.8],
    [-32.8, 10.30 + 2.8, -114.0],
    [-32.8, 10.30 + 2.8, -110.2],
    [-42.2, 10.30 + 2.4, -117.8],
    [-42.2, 7.15 + FLOOR_H, -106.4],
    [-37.5, 7.15 + FLOOR_H, -104.0],
  ];

  for (const [rx, ry, rz] of rebarCols) {
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2;
      const offX = Math.cos(ang) * 0.15;
      const offZ = Math.sin(ang) * 0.15;
      const rodLen = 0.6 + (r % 3) * 0.25;

      const rod = new THREE.CylinderGeometry(0.012, 0.012, rodLen, 6);
      rod.rotateX(0.2 * (r - 1.5));
      rod.rotateZ(0.25 * (r - 1.5));
      rod.translate(rx + offX, ry + rodLen / 2, rz + offZ);
      parts.push(rod);
    }
  }

  // Exposed rebar grid along fractured slab edges
  for (let z = -106.0; z <= -99.0; z += 0.8) {
    const rod = new THREE.CylinderGeometry(0.01, 0.01, 0.7, 6);
    rod.rotateZ(Math.PI / 2 + (z % 0.3));
    rod.translate(-38.8, 7.15 + (z % 0.2), z);
    parts.push(rod);
  }

  // Rusted storefront shutter guide tracks along 1F commercial shops
  for (const sz of [-117.2, -110.8, -109.6, -103.2]) {
    const track = new THREE.BoxGeometry(0.05, FLOOR_H - 0.45, 0.08);
    track.translate(-42.15, BASE_Y + (FLOOR_H - 0.45) / 2, sz);
    parts.push(track);
  }

  const merged = mergeGeometries(ensureNonIndexed(parts), false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 4. CRUSHED CONCRETE RUBBLE DRIFTS & SPALL DEBRIS
export function createBlock57DebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const BASE_Y = 4.00;

  // Debris drifts accumulated around pilotis columns and along foundations
  const debrisDrifts: [number, number, number, number, number][] = [
    [-41.5, -104.0, 3.2, 1.8, 0.35],
    [-38.0, -100.5, 3.8, 2.2, 0.42],
    [-35.0, -103.0, 2.6, 2.0, 0.28],
    [-40.0, -112.0, 2.4, 1.4, 0.22],
    [-34.5, -110.0, 2.2, 1.6, 0.24],
    [-36.5, -99.2, 3.0, 1.2, 0.30], // South foundation base
  ];

  for (const [dx, dz, sx, sz, sy] of debrisDrifts) {
    // Ellipsoidal rubble mound
    const mound = new THREE.CylinderGeometry(sx / 2, sx / 2 + 0.2, sy, 8);
    mound.scale(1, 1, sz / sx);
    mound.translate(dx, BASE_Y + sy / 2, dz);
    parts.push(mound);

    // Scattered sharp chunks on mound surface
    for (let i = 0; i < 4; i++) {
      const chunk = new THREE.BoxGeometry(0.25 + (i * 0.05), 0.14, 0.22);
      chunk.rotateY(i * 1.3);
      chunk.translate(dx + (i - 1.5) * 0.45, BASE_Y + sy + 0.07, dz + ((i % 2) - 0.5) * 0.4);
      parts.push(chunk);
    }
  }

  const merged = mergeGeometries(ensureNonIndexed(parts), false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 5. PIONEER COASTAL WEEDS & SPALL CREVICE OVERGROWTH
export function createBlock57VegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const BASE_Y = 4.00;

  // Weeds thriving in slab fractures, foundation seams, and rubble mounds
  const weedSpangles: [number, number, number, number][] = [
    [-42.5, -115.0, 0.6, 0.45],
    [-42.5, -108.0, 0.7, 0.5],
    [-42.0, -101.0, 0.85, 0.6],
    [-38.5, -100.0, 0.75, 0.55],
    [-34.0, -99.5, 0.9, 0.65],
    [-33.0, -106.0, 0.65, 0.45],
    [-33.0, -114.0, 0.7, 0.5],
    [-37.5, -105.0, 0.8, 0.6],
    [-39.5, -102.5, 0.75, 0.55],
    [-36.0, -102.0, 0.6, 0.4],
  ];

  for (const [wx, wz, rad, ht] of weedSpangles) {
    for (let c = 0; c < 3; c++) {
      const blade = new THREE.BoxGeometry(rad * 1.6, ht, 0.035);
      blade.rotateY((c * Math.PI) / 3 + 0.15);
      blade.translate(wx, BASE_Y + ht / 2, wz);
      parts.push(blade);
    }
  }

  // Weeds growing on 2F surviving slab crevice (y = 7.15m)
  for (const [wx, wz] of [[-36.5, -108.0], [-34.5, -112.0]]) {
    for (let c = 0; c < 2; c++) {
      const plant = new THREE.BoxGeometry(0.8, 0.35, 0.03);
      plant.rotateY((c * Math.PI) / 2 + 0.4);
      plant.translate(wx, 7.15 + 0.175, wz);
      parts.push(plant);
    }
  }

  const merged = mergeGeometries(ensureNonIndexed(parts), false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}
