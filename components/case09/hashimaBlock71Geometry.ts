import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function makeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =============================================================================
// 1. BLOCK 71: REINFORCED CONCRETE SUPERSTRUCTURE & ARCHITECTURE
//    (Footprint: 25.8m x 16.4m, 2-Story RC Frame with Doorways, Windows, Stairs)
// =============================================================================
export function createBlock71ConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const halfL = 12.9; // East-West half length (25.8m total)
  const halfW = 8.2;  // North-South half width (16.4m total)

  // 1. Foundation Slab & Ground Apron (Y = -0.2 to 0.2m)
  const foundation = new THREE.BoxGeometry(halfL * 2 + 0.6, 0.4, halfW * 2 + 0.6);
  foundation.translate(0, 0.0, 0);
  parts.push(foundation);

  // 2. 1F Outer Walls (Y = 0.2 to 3.5m, Height = 3.3m, Thickness = 0.3m)
  // South Wall (facing Block 70, Z = -halfW):
  // Main Entrance portal: X in [-11.8, -9.4] (2.4m wide, 2.4m high)
  // Kitchen service door: X in [5.0, 6.4] (1.4m wide, 2.2m high)
  // Windows: X in [-7.0, -5.0], [-3.5, -1.5], [0.0, 2.0]
  const southWallSegments = [
    // West of entrance: [-halfL, -11.8]
    { x0: -halfL, x1: -11.8, y0: 0.2, y1: 3.5 },
    // Lintel above main entrance: [-11.8, -9.4], y in [2.6, 3.5]
    { x0: -11.8, x1: -9.4, y0: 2.6, y1: 3.5 },
    // Between entrance and win1: [-9.4, -7.0]
    { x0: -9.4, x1: -7.0, y0: 0.2, y1: 3.5 },
    // Below win1: [-7.0, -5.0], y in [0.2, 1.2]
    { x0: -7.0, x1: -5.0, y0: 0.2, y1: 1.2 },
    // Above win1: [-7.0, -5.0], y in [2.4, 3.5]
    { x0: -7.0, x1: -5.0, y0: 2.4, y1: 3.5 },
    // Between win1 and win2: [-5.0, -3.5]
    { x0: -5.0, x1: -3.5, y0: 0.2, y1: 3.5 },
    // Below win2: [-3.5, -1.5], y in [0.2, 1.2]
    { x0: -3.5, x1: -1.5, y0: 0.2, y1: 1.2 },
    // Above win2: [-3.5, -1.5], y in [2.4, 3.5]
    { x0: -3.5, x1: -1.5, y0: 2.4, y1: 3.5 },
    // Between win2 and win3: [-1.5, 0.0]
    { x0: -1.5, x1: 0.0, y0: 0.2, y1: 3.5 },
    // Below win3: [0.0, 2.0], y in [0.2, 1.2]
    { x0: 0.0, x1: 2.0, y0: 0.2, y1: 1.2 },
    // Above win3: [0.0, 2.0], y in [2.4, 3.5]
    { x0: 0.0, x1: 2.0, y0: 2.4, y1: 3.5 },
    // Between win3 and service door: [2.0, 5.0]
    { x0: 2.0, x1: 5.0, y0: 0.2, y1: 3.5 },
    // Lintel above service door: [5.0, 6.4], y in [2.4, 3.5]
    { x0: 5.0, x1: 6.4, y0: 2.4, y1: 3.5 },
    // East of service door: [6.4, halfL]
    { x0: 6.4, x1: halfL, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of southWallSegments) {
    const w = seg.x1 - seg.x0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(w, h, 0.3);
    box.translate((seg.x0 + seg.x1) / 2, (seg.y0 + seg.y1) / 2, -halfW);
    parts.push(box);
  }

  // North Wall (Z = +halfW):
  // North access doorway: X in [-0.8, 0.8] (1.6m wide, 2.2m high)
  // Dojo windows: X in [-9.0, -6.5], [-5.0, -2.5], [2.5, 5.0], [6.5, 9.0], [9.8, 11.8]
  const northWallSegments = [
    { x0: -halfL, x1: -9.0, y0: 0.2, y1: 3.5 },
    { x0: -9.0, x1: -6.5, y0: 0.2, y1: 1.5 }, { x0: -9.0, x1: -6.5, y0: 2.8, y1: 3.5 },
    { x0: -6.5, x1: -5.0, y0: 0.2, y1: 3.5 },
    { x0: -5.0, x1: -2.5, y0: 0.2, y1: 1.5 }, { x0: -5.0, x1: -2.5, y0: 2.8, y1: 3.5 },
    { x0: -2.5, x1: -0.8, y0: 0.2, y1: 3.5 },
    // Lintel over north doorway
    { x0: -0.8, x1: 0.8, y0: 2.4, y1: 3.5 },
    { x0: 0.8, x1: 2.5, y0: 0.2, y1: 3.5 },
    { x0: 2.5, x1: 5.0, y0: 0.2, y1: 1.5 }, { x0: 2.5, x1: 5.0, y0: 2.8, y1: 3.5 },
    { x0: 5.0, x1: 6.5, y0: 0.2, y1: 3.5 },
    { x0: 6.5, x1: 9.0, y0: 0.2, y1: 1.5 }, { x0: 6.5, x1: 9.0, y0: 2.8, y1: 3.5 },
    { x0: 9.0, x1: 9.8, y0: 0.2, y1: 3.5 },
    { x0: 9.8, x1: 11.8, y0: 0.2, y1: 1.5 }, { x0: 9.8, x1: 11.8, y0: 2.8, y1: 3.5 },
    { x0: 11.8, x1: halfL, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of northWallSegments) {
    const w = seg.x1 - seg.x0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(w, h, 0.3);
    box.translate((seg.x0 + seg.x1) / 2, (seg.y0 + seg.y1) / 2, halfW);
    parts.push(box);
  }

  // West Wall (X = -halfL, Z in [-halfW, halfW]):
  // Stairwell windows at Z = -4.0 and +2.0
  const westWallSegments = [
    { z0: -halfW, z1: -5.0, y0: 0.2, y1: 3.5 },
    { z0: -5.0, z1: -3.0, y0: 0.2, y1: 1.2 }, { z0: -5.0, z1: -3.0, y0: 2.6, y1: 3.5 },
    { z0: -3.0, z1: 1.0, y0: 0.2, y1: 3.5 },
    { z0: 1.0, z1: 3.0, y0: 0.2, y1: 1.2 }, { z0: 1.0, z1: 3.0, y0: 2.6, y1: 3.5 },
    { z0: 3.0, z1: halfW, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of westWallSegments) {
    const d = seg.z1 - seg.z0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(0.3, h, d);
    box.translate(-halfL, (seg.y0 + seg.y1) / 2, (seg.z0 + seg.z1) / 2);
    parts.push(box);
  }

  // East Wall (X = +halfL, Z in [-halfW, halfW]):
  // Emergency exit door at Z in [-2.5, -1.0] (2.2m high)
  // High ventilation openings at Z in [-6.0, -4.5] and [3.5, 5.0]
  const eastWallSegments = [
    { z0: -halfW, z1: -6.0, y0: 0.2, y1: 3.5 },
    { z0: -6.0, z1: -4.5, y0: 0.2, y1: 2.2 },
    { z0: -4.5, z1: -2.5, y0: 0.2, y1: 3.5 },
    // Lintel over exit door: [-2.5, -1.0], y in [2.4, 3.5]
    { z0: -2.5, z1: -1.0, y0: 2.4, y1: 3.5 },
    { z0: -1.0, z1: 3.5, y0: 0.2, y1: 3.5 },
    { z0: 3.5, z1: 5.0, y0: 0.2, y1: 2.2 },
    { z0: 5.0, z1: halfW, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of eastWallSegments) {
    const d = seg.z1 - seg.z0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(0.3, h, d);
    box.translate(halfL, (seg.y0 + seg.y1) / 2, (seg.z0 + seg.z1) / 2);
    parts.push(box);
  }

  // 3. 1F Interior RC Partition Walls (Height = 3.3m, Thickness = 0.2m)
  // Central longitudinal corridor wall at Z = -0.3:
  // Runs from X = -9.2 to +12.7 (stair hall to east wall)
  // Doorways:
  // - Judo Dojo double-door: X in [-5.5, -3.5]
  // - Kendo Dojo double-door: X in [5.0, 7.0]
  // - Kitchen pass-through hatch: X in [-1.5, 1.5] (sill y=1.0, lintel y=2.2)
  const corridorWallSegments = [
    { x0: -9.2, x1: -5.5, y0: 0.2, y1: 3.5 },
    { x0: -5.5, x1: -3.5, y0: 2.4, y1: 3.5 }, // Lintel
    { x0: -3.5, x1: -1.5, y0: 0.2, y1: 3.5 },
    // Pass-through hatch
    { x0: -1.5, x1: 1.5, y0: 0.2, y1: 1.0 },
    { x0: -1.5, x1: 1.5, y0: 2.3, y1: 3.5 },
    { x0: 1.5, x1: 5.0, y0: 0.2, y1: 3.5 },
    { x0: 5.0, x1: 7.0, y0: 2.4, y1: 3.5 }, // Lintel
    { x0: 7.0, x1: halfL - 0.2, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of corridorWallSegments) {
    const w = seg.x1 - seg.x0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(w, h, 0.2);
    box.translate((seg.x0 + seg.x1) / 2, (seg.y0 + seg.y1) / 2, -0.3);
    parts.push(box);
  }

  // Dojo dividing wall at X = 1.8: separates Judo (west) and Kendo (east)
  // Doorway between dojos at Z in [3.0, 4.5]
  const dojoWallSegments = [
    { z0: -0.2, z1: 3.0, y0: 0.2, y1: 3.5 },
    { z0: 3.0, z1: 4.5, y0: 2.4, y1: 3.5 }, // Lintel
    { z0: 4.5, z1: halfW - 0.2, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of dojoWallSegments) {
    const d = seg.z1 - seg.z0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(0.2, h, d);
    box.translate(1.8, (seg.y0 + seg.y1) / 2, (seg.z0 + seg.z1) / 2);
    parts.push(box);
  }

  // Stairwell enclosure partition at X = -9.2 (separates stair from vestibule & dojo)
  // Access opening at Z in [-1.5, 0.2] (corridor entry)
  const stairWallSegments = [
    { z0: -halfW + 0.2, z1: -1.5, y0: 0.2, y1: 3.5 },
    { z0: -1.5, z1: 0.2, y0: 2.4, y1: 3.5 }, // Lintel
    { z0: 0.2, z1: halfW - 0.2, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of stairWallSegments) {
    const d = seg.z1 - seg.z0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(0.2, h, d);
    box.translate(-9.2, (seg.y0 + seg.y1) / 2, (seg.z0 + seg.z1) / 2);
    parts.push(box);
  }

  // Kitchen pantry partition at X = 4.6 (Z in [-halfW + 0.2, -0.4])
  // Doorway at Z in [-3.5, -2.0]
  const pantryWallSegments = [
    { z0: -halfW + 0.2, z1: -3.5, y0: 0.2, y1: 3.5 },
    { z0: -3.5, z1: -2.0, y0: 2.4, y1: 3.5 },
    { z0: -2.0, z1: -0.4, y0: 0.2, y1: 3.5 },
  ];
  for (const seg of pantryWallSegments) {
    const d = seg.z1 - seg.z0;
    const h = seg.y1 - seg.y0;
    const box = new THREE.BoxGeometry(0.2, h, d);
    box.translate(4.6, (seg.y0 + seg.y1) / 2, (seg.z0 + seg.z1) / 2);
    parts.push(box);
  }

  // 4. 1F Concrete Staircase to 2F Gymnasium
  // Stepped flights in stair enclosure X in [-12.6, -9.4]
  // Lower flight: rising from Y = 0.2 to 1.85m, Z from -2.0 to 1.6m (10 steps)
  const numStepsLower = 10;
  const stepRunLower = 3.6 / numStepsLower;
  const stepRiseLower = 1.65 / numStepsLower;
  for (let s = 0; s < numStepsLower; s++) {
    const step = new THREE.BoxGeometry(1.5, stepRiseLower, (numStepsLower - s) * stepRunLower);
    step.translate(
      -11.0,
      0.2 + (s + 0.5) * stepRiseLower,
      -2.0 + s * stepRunLower + ((numStepsLower - s) * stepRunLower) / 2
    );
    parts.push(step);
  }

  // Intermediate Landing: X in [-12.6, -9.4], Z in [1.6, 3.8], Y = 1.85m
  const stairLanding = new THREE.BoxGeometry(3.0, 0.2, 2.2);
  stairLanding.translate(-11.0, 1.75, 2.7);
  parts.push(stairLanding);

  // Upper flight: rising from Y = 1.85 to 3.50m, Z from 3.8 to 6.2m (10 steps)
  const numStepsUpper = 10;
  const stepRunUpper = 2.4 / numStepsUpper;
  const stepRiseUpper = 1.65 / numStepsUpper;
  for (let s = 0; s < numStepsUpper; s++) {
    const step = new THREE.BoxGeometry(1.5, stepRiseUpper, (numStepsUpper - s) * stepRunUpper);
    step.translate(
      -11.0,
      1.85 + (s + 0.5) * stepRiseUpper,
      3.8 + s * stepRunUpper + ((numStepsUpper - s) * stepRunUpper) / 2
    );
    parts.push(step);
  }

  // 5. 2F Intermediate Reinforced Concrete Floor Slab (Y = 3.25 to 3.50m)
  // Cutout for stairwell: X in [-12.7, -9.2], Z in [-2.5, 6.5]
  // East main slab: X in [-9.2, halfL - 0.2], Z in [-halfW + 0.2, halfW - 0.2]
  const mainFloor2F = new THREE.BoxGeometry(halfL - 0.2 - (-9.2), 0.25, halfW * 2 - 0.4);
  mainFloor2F.translate((-9.2 + halfL - 0.2) / 2, 3.375, 0);
  parts.push(mainFloor2F);

  // West corridor slab behind stair: X in [-halfL + 0.2, -9.2], Z in [-halfW + 0.2, -2.5]
  const westFloorSouth = new THREE.BoxGeometry(-9.2 - (-halfL + 0.2), 0.25, -2.5 - (-halfW + 0.2));
  westFloorSouth.translate((-halfL + 0.2 + -9.2) / 2, 3.375, (-halfW + 0.2 + -2.5) / 2);
  parts.push(westFloorSouth);

  // West slab north of stair landing: X in [-halfL + 0.2, -9.2], Z in [6.5, halfW - 0.2]
  const westFloorNorth = new THREE.BoxGeometry(-9.2 - (-halfL + 0.2), 0.25, halfW - 0.2 - 6.5);
  westFloorNorth.translate((-halfL + 0.2 + -9.2) / 2, 3.375, (6.5 + halfW - 0.2) / 2);
  parts.push(westFloorNorth);

  // 6. 2F Upper Gymnasium Perimeter Walls & Pilasters (Y = 3.50 to 8.00m)
  // Pilasters spaced along X: -11.1, -7.4, -3.7, 0.0, 3.7, 7.4, 11.1
  const pilasterX = [-11.1, -7.4, -3.7, 0.0, 3.7, 7.4, 11.1];
  for (const px of pilasterX) {
    // South pilaster
    const pilS = new THREE.BoxGeometry(0.6, 4.5, 0.6);
    pilS.translate(px, 3.5 + 2.25, -halfW + 0.15);
    parts.push(pilS);
    // North pilaster
    const pilN = new THREE.BoxGeometry(0.6, 4.5, 0.6);
    pilN.translate(px, 3.5 + 2.25, halfW - 0.15);
    parts.push(pilN);

    // Pilaster beveled bearing cap at Y = 8.0m
    const capS = new THREE.BoxGeometry(0.75, 0.25, 0.75);
    capS.translate(px, 8.0 - 0.125, -halfW + 0.15);
    parts.push(capS);
    const capN = new THREE.BoxGeometry(0.75, 0.25, 0.75);
    capN.translate(px, 8.0 - 0.125, halfW - 0.15);
    parts.push(capN);
  }

  // 2F Continuous lower spandrel wall (Y = 3.50 to 4.80m)
  const spandrelS = new THREE.BoxGeometry(halfL * 2, 1.3, 0.3);
  spandrelS.translate(0, 3.5 + 0.65, -halfW);
  parts.push(spandrelS);
  const spandrelN = new THREE.BoxGeometry(halfL * 2, 1.3, 0.3);
  spandrelN.translate(0, 3.5 + 0.65, halfW);
  parts.push(spandrelN);

  // 2F Upper bond beam along eaves (Y = 7.40 to 8.00m)
  const bondBeamS = new THREE.BoxGeometry(halfL * 2, 0.6, 0.4);
  bondBeamS.translate(0, 7.7, -halfW);
  parts.push(bondBeamS);
  const bondBeamN = new THREE.BoxGeometry(halfL * 2, 0.6, 0.4);
  bondBeamN.translate(0, 7.7, halfW);
  parts.push(bondBeamN);

  // Vertical window mullions between pilasters (ribbon windows Y = 4.8 to 7.4m)
  for (let b = 0; b < pilasterX.length - 1; b++) {
    const xMid = (pilasterX[b] + pilasterX[b + 1]) / 2;
    const mulS = new THREE.BoxGeometry(0.25, 2.6, 0.25);
    mulS.translate(xMid, 4.8 + 1.3, -halfW);
    parts.push(mulS);
    const mulN = new THREE.BoxGeometry(0.25, 2.6, 0.25);
    mulN.translate(xMid, 4.8 + 1.3, halfW);
    parts.push(mulN);
  }

  // 7. End Gable Walls (East and West walls rising to arched roof profile)
  // East wall: X = halfL
  // Lower portion Y = 3.5 to 8.0m
  const eastWall2F = new THREE.BoxGeometry(0.3, 4.5, halfW * 2);
  eastWall2F.translate(halfL, 3.5 + 2.25, 0);
  parts.push(eastWall2F);
  // West wall: X = -halfL
  const westWall2F = new THREE.BoxGeometry(0.3, 4.5, halfW * 2);
  westWall2F.translate(-halfL, 3.5 + 2.25, 0);
  parts.push(westWall2F);

  // Segmented arched parapet pediments atop East and West end walls (Y = 8.0 to 10.8m)
  const numGableSegs = 8;
  const dZ = (halfW * 2) / numGableSegs;
  for (let i = 0; i < numGableSegs; i++) {
    const z0 = -halfW + i * dZ;
    const z1 = z0 + dZ;
    const zMid = (z0 + z1) / 2;
    // Parabolic arch apex at Z=0, height 2.8m above eave (Y = 8.0 + 2.8 * (1 - (z/halfW)^2))
    const archH0 = 2.8 * (1 - Math.pow(z0 / halfW, 2));
    const archH1 = 2.8 * (1 - Math.pow(z1 / halfW, 2));
    const archHMid = Math.max(0.2, (archH0 + archH1) / 2);
    // East pediment segment
    const gableE = new THREE.BoxGeometry(0.32, archHMid, dZ + 0.02);
    gableE.translate(halfL, 8.0 + archHMid / 2, zMid);
    parts.push(gableE);
    // West pediment segment
    const gableW = new THREE.BoxGeometry(0.32, archHMid, dZ + 0.02);
    gableW.translate(-halfL, 8.0 + archHMid / 2, zMid);
    parts.push(gableW);
  }

  // Parapet edge curb along eaves (Y = 8.0 to 8.4m)
  const parapetS = new THREE.BoxGeometry(halfL * 2 + 0.6, 0.4, 0.35);
  parapetS.translate(0, 8.2, -halfW - 0.05);
  parts.push(parapetS);
  const parapetN = new THREE.BoxGeometry(halfL * 2 + 0.6, 0.4, 0.35);
  parapetN.translate(0, 8.2, halfW + 0.05);
  parts.push(parapetN);

  const nonIndexed = makeNonIndexed(parts);
  const merged = mergeGeometries(nonIndexed, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// =============================================================================
// 2. BLOCK 71: STEEL-TRUSS ROOF FRAMEWORK & COLLAPSED BREACH
//    (7 Arched Steel Trusses, Purlins, Sagging Lattice, Gussets, Breached Center)
// =============================================================================
export function createBlock71SteelTrussGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const halfW = 8.0; // Eave to eave span = 16.0m
  const pilasterX = [-11.1, -7.4, -3.7, 0.0, 3.7, 7.4, 11.1];

  function archY(z: number): number {
    return 8.0 + 2.8 * (1 - Math.pow(z / halfW, 2));
  }

  for (let ti = 0; ti < pilasterX.length; ti++) {
    const tx = pilasterX[ti];
    // Authentic 2013 damage pattern:
    // Trusses 0, 1 (west end) and 6 (east end) mostly intact.
    // Truss 2: buckled down 0.4m.
    // Truss 3 (center, X = 0.0): catastrophic collapse! Center web hanging, large gap.
    // Truss 4: broken diagonal hanging down.
    // Truss 5: sagging.
    const isCenterBreach = ti === 3;
    const isBuckled = ti === 2;
    const isSagging = ti === 4;

    // 1. Bearing Shoe Baseplates & Anchor Studs on pilasters (Z = +/- halfW, Y = 8.0)
    for (const sz of [-halfW, halfW]) {
      const shoe = new THREE.BoxGeometry(0.48, 0.04, 0.48);
      shoe.translate(tx, 8.02, sz);
      parts.push(shoe);
      for (const [bx, bz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) {
        const bolt = new THREE.CylinderGeometry(0.016, 0.016, 0.12, 6);
        bolt.translate(tx + bx, 8.08, sz + bz);
        parts.push(bolt);
      }
    }

    // 2. Bottom Tie Chord (Horizontal steel channel, Y = 8.0m, Z in [-halfW, halfW])
    if (isCenterBreach) {
      // Tie chord severed with jagged hanging ends
      const tieSouth = new THREE.BoxGeometry(0.12, 0.14, halfW - 1.5);
      tieSouth.translate(tx, 8.07, -halfW / 2 - 0.75);
      parts.push(tieSouth);
      const tieNorth = new THREE.BoxGeometry(0.12, 0.14, halfW - 2.0);
      tieNorth.translate(tx, 8.07, halfW / 2 + 1.0);
      parts.push(tieNorth);
      // Dangling bent steel stub
      const danglingTie = new THREE.BoxGeometry(0.12, 0.14, 1.4);
      danglingTie.rotateX(0.45);
      danglingTie.translate(tx, 7.6, -1.8);
      parts.push(danglingTie);
    } else {
      const sag = isBuckled ? -0.25 : isSagging ? -0.18 : 0.0;
      const tie = new THREE.BoxGeometry(0.12, 0.14, halfW * 2);
      tie.translate(tx, 8.07 + sag, 0);
      parts.push(tie);
    }

    // 3. Arched Upper Chord & Web Members
    const numPanels = 8;
    const dZ = (halfW * 2) / numPanels;
    for (let p = 0; p < numPanels; p++) {
      const zA = -halfW + p * dZ;
      const zB = zA + dZ;
      const yA = archY(zA) + (isBuckled && Math.abs(zA) < 3.0 ? -0.5 : 0);
      const yB = archY(zB) + (isBuckled && Math.abs(zB) < 3.0 ? -0.5 : 0);

      // In center breach (Truss 3), omit panels 3 and 4 to create the dramatic sky opening!
      if (isCenterBreach && (p === 3 || p === 4)) {
        // Fractured purlin stubs and twisted rebar hanging down
        const brokenRafter = new THREE.BoxGeometry(0.12, 0.14, 1.1);
        brokenRafter.rotateX(p === 3 ? 0.7 : -0.7);
        brokenRafter.translate(tx, (p === 3 ? yA : yB) - 0.4, (p === 3 ? zA + 0.5 : zB - 0.5));
        parts.push(brokenRafter);
        continue;
      }

      // Upper chord segment
      const segLen = Math.hypot(zB - zA, yB - yA);
      const pitchAng = Math.atan2(yB - yA, zB - zA);
      const chordSeg = new THREE.BoxGeometry(0.14, 0.14, segLen);
      chordSeg.rotateX(-pitchAng);
      chordSeg.translate(tx, (yA + yB) / 2, (zA + zB) / 2);
      parts.push(chordSeg);

      // Gusset plate at node B
      if (p < numPanels - 1) {
        const gusset = new THREE.BoxGeometry(0.03, 0.35, 0.35);
        gusset.translate(tx, yB - 0.15, zB);
        parts.push(gusset);
      }

      // Vertical web strut at node B (connects upper chord to bottom chord)
      if (p < numPanels - 1) {
        const strutH = yB - 8.07;
        const strut = new THREE.BoxGeometry(0.08, strutH, 0.08);
        strut.translate(tx, 8.07 + strutH / 2, zB);
        parts.push(strut);
      }

      // Diagonal web lattice member
      const diagLen = Math.hypot(dZ, yB - 8.07);
      const diagAng = Math.atan2(yB - 8.07, dZ);
      const diag = new THREE.BoxGeometry(0.07, 0.07, diagLen);
      diag.rotateX(-diagAng);
      diag.translate(tx, (8.07 + yB) / 2, (zA + zB) / 2);
      parts.push(diag);
    }
  }

  // 4. Longitudinal Purlins & Ridge Beam
  // Ridge beam at Z = 0.0, Y = 10.8m
  // Intermediate purlin lines at Z = +/- 2.0, 4.0, 6.0m
  const purlinZLines = [-6.0, -4.0, -2.0, 0.0, 2.0, 4.0, 6.0];
  for (const pz of purlinZLines) {
    const py = archY(pz);
    // Span through bays: omit central bay (between X = -3.7 and +3.7) at center purlins (pz = -2.0, 0, 2.0)
    const isCentralPurlin = Math.abs(pz) <= 2.0;

    // West run: X in [-11.1, isCentralPurlin ? -3.7 : 11.1]
    const xEndWest = isCentralPurlin ? -3.7 : 11.1;
    const purlinWest = new THREE.BoxGeometry(xEndWest - (-11.1), 0.1, 0.1);
    purlinWest.translate((-11.1 + xEndWest) / 2, py + 0.08, pz);
    parts.push(purlinWest);

    if (isCentralPurlin) {
      // East run: X in [3.7, 11.1]
      const purlinEast = new THREE.BoxGeometry(11.1 - 3.7, 0.1, 0.1);
      purlinEast.translate((3.7 + 11.1) / 2, py + 0.08, pz);
      parts.push(purlinEast);
      // Snapped, twisted purlin ends hanging into the breach!
      const snapWest = new THREE.BoxGeometry(0.08, 0.08, 0.8);
      snapWest.rotateZ(0.35);
      snapWest.translate(-3.3, py - 0.25, pz);
      parts.push(snapWest);
      const snapEast = new THREE.BoxGeometry(0.08, 0.08, 0.8);
      snapEast.rotateZ(-0.4);
      snapEast.translate(3.3, py - 0.28, pz);
      parts.push(snapEast);
    }
  }

  // 5. Corrugated Roof Sheeting Remnants Clinging to Eaves & Ends
  // West end roof skin fragment (X in [-11.5, -7.0], Z in [-8.0, -4.5])
  const sheetWestS = new THREE.BoxGeometry(4.5, 0.03, 3.5);
  sheetWestS.rotateX(0.22);
  sheetWestS.translate(-9.25, 8.8, -6.2);
  parts.push(sheetWestS);

  // West end north slope skin fragment (X in [-11.5, -7.0], Z in [4.5, 8.0])
  const sheetWestN = new THREE.BoxGeometry(4.5, 0.03, 3.5);
  sheetWestN.rotateX(-0.22);
  sheetWestN.translate(-9.25, 8.8, 6.2);
  parts.push(sheetWestN);

  // East end roof skin fragment (X in [7.0, 11.5], Z in [-8.0, -4.5])
  const sheetEastS = new THREE.BoxGeometry(4.5, 0.03, 3.5);
  sheetEastS.rotateX(0.22);
  sheetEastS.translate(9.25, 8.8, -6.2);
  parts.push(sheetEastS);

  const nonIndexed = makeNonIndexed(parts);
  const merged = mergeGeometries(nonIndexed, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// =============================================================================
// 3. BLOCK 71: UPPER GYMNASIUM INTERIOR & ATHLETIC HALL FIXTURES
//    (Wooden Athletic Floor, Court Markings, Stage, Basketball Backboards, Debris)
// =============================================================================
export function createBlock71GymInteriorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const halfL = 12.8;
  const halfW = 8.0;

  // 1. Hardwood Athletic Court Flooring (Y = 3.50m)
  // Dimensions: 24.6m x 15.4m, thickness 0.04m
  const courtFloor = new THREE.BoxGeometry(halfL * 2 - 0.8, 0.04, halfW * 2 - 0.6);
  courtFloor.translate(0, 3.52, 0);
  parts.push(courtFloor);

  // Painted Court Line Markings (subtle raised stripes Y = 3.541m)
  // Perimeter boundary rectangle: 20m x 12m
  const bW = 20.0;
  const bH = 11.0;
  // Boundary lines (width 0.08m)
  const lineNorth = new THREE.BoxGeometry(bW, 0.005, 0.08);
  lineNorth.translate(0, 3.543, bH / 2);
  parts.push(lineNorth);
  const lineSouth = new THREE.BoxGeometry(bW, 0.005, 0.08);
  lineSouth.translate(0, 3.543, -bH / 2);
  parts.push(lineSouth);
  const lineEast = new THREE.BoxGeometry(0.08, 0.005, bH);
  lineEast.translate(bW / 2, 3.543, 0);
  parts.push(lineEast);
  const lineWest = new THREE.BoxGeometry(0.08, 0.005, bH);
  lineWest.translate(-bW / 2, 3.543, 0);
  parts.push(lineWest);
  // Half-court line
  const lineCenter = new THREE.BoxGeometry(0.08, 0.005, bH);
  lineCenter.translate(0, 3.543, 0);
  parts.push(lineCenter);

  // Center jump circle (octagonal ring approximation)
  const circleRadius = 1.8;
  for (let a = 0; a < 8; a++) {
    const ang0 = (a * Math.PI) / 4;
    const ang1 = ((a + 1) * Math.PI) / 4;
    const x0 = Math.cos(ang0) * circleRadius;
    const z0 = Math.sin(ang0) * circleRadius;
    const x1 = Math.cos(ang1) * circleRadius;
    const z1 = Math.sin(ang1) * circleRadius;
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const segAng = Math.atan2(z1 - z0, x1 - x0);
    const cSeg = new THREE.BoxGeometry(segLen, 0.005, 0.08);
    cSeg.rotateY(-segAng);
    cSeg.translate((x0 + x1) / 2, 3.543, (z0 + z1) / 2);
    parts.push(cSeg);
  }

  // Basketball Key / Free Throw Lanes at East and West
  for (const sign of [-1, 1]) {
    const kX = sign * (bW / 2 - 2.9);
    // Key side lines
    const keySide1 = new THREE.BoxGeometry(5.8, 0.005, 0.08);
    keySide1.translate(kX, 3.543, 1.8);
    parts.push(keySide1);
    const keySide2 = new THREE.BoxGeometry(5.8, 0.005, 0.08);
    keySide2.translate(kX, 3.543, -1.8);
    parts.push(keySide2);
    // Free throw line
    const ftLine = new THREE.BoxGeometry(0.08, 0.005, 3.6);
    ftLine.translate(sign * (bW / 2 - 5.8), 3.543, 0);
    parts.push(ftLine);
  }

  // 2. East Assembly Stage / Dais Platform (X in [9.6, 12.6], Z in [-5.5, 5.5], Height = +0.7m)
  const stagePlatform = new THREE.BoxGeometry(3.0, 0.7, 11.0);
  stagePlatform.translate(11.1, 3.5 + 0.35, 0);
  parts.push(stagePlatform);
  // Stage wooden front fascia trim
  const stageFascia = new THREE.BoxGeometry(0.08, 0.72, 11.2);
  stageFascia.translate(9.56, 3.5 + 0.36, 0);
  parts.push(stageFascia);
  // Stage access steps at North and South
  for (const sZ of [-4.5, 4.5]) {
    const step1 = new THREE.BoxGeometry(0.8, 0.24, 1.4);
    step1.translate(9.2, 3.5 + 0.12, sZ);
    parts.push(step1);
    const step2 = new THREE.BoxGeometry(0.4, 0.24, 1.4);
    step2.translate(9.4, 3.5 + 0.36, sZ);
    parts.push(step2);
  }

  // 3. Basketball Backboard & Goal Fixtures (East & West ends)
  for (const sign of [-1, 1]) {
    const bbX = sign * 9.2;
    // Backboard: 1.8m wide x 1.05m high, mounted at Y = 6.55m (rim height = 3.05m / 10ft above floor!)
    const backboard = new THREE.BoxGeometry(0.06, 1.05, 1.8);
    backboard.translate(bbX, 6.55, 0);
    parts.push(backboard);

    // Target rectangle painted on backboard (0.59m x 0.45m)
    const targetBorder = new THREE.BoxGeometry(0.01, 0.45, 0.59);
    targetBorder.translate(bbX - sign * 0.035, 6.45, 0);
    parts.push(targetBorder);

    // Circular steel hoop / rim (diameter 450mm) and mounting bracket
    const rimBracket = new THREE.BoxGeometry(0.35, 0.08, 0.18);
    rimBracket.translate(bbX - sign * 0.2, 6.25, 0);
    parts.push(rimBracket);
    const rim = new THREE.TorusGeometry(0.225, 0.015, 8, 16);
    rim.rotateX(Math.PI / 2);
    rim.translate(bbX - sign * 0.45, 6.25, 0);
    parts.push(rim);

    // Supporting structural cantilever truss frame connecting backboard to wall/end pilasters
    for (const [dz, dy] of [[-0.6, 0.3], [0.6, 0.3], [-0.6, -0.3], [0.6, -0.3]]) {
      const armLen = 2.4;
      const arm = new THREE.BoxGeometry(armLen, 0.06, 0.06);
      arm.translate(bbX + sign * (armLen / 2), 6.55 + dy, dz);
      parts.push(arm);
    }
  }

  // 4. Stairwell Guard Railing on 2F (West end, surrounding opening X in [-12.5, -9.3], Z in [-2.5, 6.4])
  // East side of stair opening: X = -9.3, Z in [-2.5, 6.4]
  const railEastLen = 8.9;
  const topRailE = new THREE.BoxGeometry(0.05, 0.05, railEastLen);
  topRailE.translate(-9.3, 3.5 + 1.05, 1.95);
  parts.push(topRailE);
  const midRailE = new THREE.BoxGeometry(0.04, 0.04, railEastLen);
  midRailE.translate(-9.3, 3.5 + 0.55, 1.95);
  parts.push(midRailE);
  for (let rz = -2.5; rz <= 6.4; rz += 1.8) {
    const post = new THREE.BoxGeometry(0.06, 1.05, 0.06);
    post.translate(-9.3, 3.5 + 0.525, rz);
    parts.push(post);
  }

  // South side of stair opening: Z = -2.5, X in [-12.5, -9.3]
  const railSouthLen = 3.2;
  const topRailS = new THREE.BoxGeometry(railSouthLen, 0.05, 0.05);
  topRailS.translate(-10.9, 3.5 + 1.05, -2.5);
  parts.push(topRailS);
  const midRailS = new THREE.BoxGeometry(railSouthLen, 0.04, 0.04);
  midRailS.translate(-10.9, 3.5 + 0.55, -2.5);
  parts.push(midRailS);

  // 5. Equipment Storage Closets (器具庫) along West Wall
  // Wire mesh and angle-iron storage partitions at X in [-12.4, -9.8], Z in [-7.5, -3.5]
  const closetFrame = new THREE.BoxGeometry(2.6, 2.4, 0.08);
  closetFrame.translate(-11.1, 3.5 + 1.2, -3.5);
  parts.push(closetFrame);
  // Stacked vaulting box (Tobi-bako 跳び箱) sections in the corner
  for (let lvl = 0; lvl < 5; lvl++) {
    const boxW = 1.2 - lvl * 0.12;
    const boxD = 0.8 - lvl * 0.08;
    const tobi = new THREE.BoxGeometry(boxW, 0.18, boxD);
    tobi.translate(-11.6, 3.5 + 0.09 + lvl * 0.18, -5.5);
    parts.push(tobi);
  }

  // 6. Suspended Industrial High-Bay Lighting Fixtures (8 lamps)
  for (const lx of [-7.4, 0.0, 7.4]) {
    for (const lz of [-4.0, 4.0]) {
      // Don't place lamp right in the center collapse breach (lx=0, lz=0)
      const lampShade = new THREE.CylinderGeometry(0.35, 0.15, 0.3, 12);
      lampShade.translate(lx, 7.2, lz);
      parts.push(lampShade);
      // Conduit hanger wire
      const conduit = new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6);
      conduit.translate(lx, 7.9, lz);
      parts.push(conduit);
    }
  }

  // 7. Collapsed Roof Debris Mounds on Court Floor (concentrated at X in [-2.5, 2.5], Z in [-3.0, 3.0])
  const debrisPositions = [
    { x: -1.2, z: -0.8, sx: 2.2, sy: 0.25, sz: 1.4, ry: 0.3 },
    { x: 0.8, z: 1.1, sx: 2.8, sy: 0.35, sz: 1.8, ry: -0.4 },
    { x: -0.5, z: 1.8, sx: 1.6, sy: 0.2, sz: 1.2, ry: 0.7 },
    { x: 1.4, z: -1.5, sx: 2.0, sy: 0.28, sz: 1.6, ry: -0.2 },
    { x: 0.0, z: 0.2, sx: 3.2, sy: 0.4, sz: 2.2, ry: 0.1 },
  ];
  for (const d of debrisPositions) {
    const deb = new THREE.BoxGeometry(d.sx, d.sy, d.sz);
    deb.rotateY(d.ry);
    deb.translate(d.x, 3.5 + d.sy / 2, d.z);
    parts.push(deb);
    // Twisted steel angle-iron purlin fragment sticking out
    const ironStick = new THREE.BoxGeometry(0.08, 0.08, 2.2);
    ironStick.rotateX(0.4);
    ironStick.rotateY(d.ry + 0.6);
    ironStick.translate(d.x + 0.3, 3.5 + 0.4, d.z);
    parts.push(ironStick);
  }

  const nonIndexed = makeNonIndexed(parts);
  const merged = mergeGeometries(nonIndexed, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// =============================================================================
// 4. BLOCK 71: GROUND FLOOR INTERIORS (JUDO, KENDO, SCHOOL-MEAL KITCHEN)
//    (Tatami Arena, Sprung Kendo Boards, Steam Cauldrons, Prep Sinks, Locker Hall)
// =============================================================================
export function createBlock71GroundFloorInteriorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // ---------------------------------------------------------------------------
  // A. JUDO PRACTICE AREA (柔道場, X in [-8.8, 1.5], Z in [0.2, 7.8])
  // ---------------------------------------------------------------------------
  // Recessed Tatami Arena: 9.0m x 6.0m, bordered by dark lacquered cedar frame
  const tatamiPlatform = new THREE.BoxGeometry(9.2, 0.08, 6.2);
  tatamiPlatform.translate(-3.6, 0.24, 4.0);
  parts.push(tatamiPlatform);
  // Cedar frame curb border (width 0.12m, height 0.09m)
  const curbN = new THREE.BoxGeometry(9.4, 0.09, 0.12);
  curbN.translate(-3.6, 0.245, 7.1);
  parts.push(curbN);
  const curbS = new THREE.BoxGeometry(9.4, 0.09, 0.12);
  curbS.translate(-3.6, 0.245, 0.9);
  parts.push(curbS);
  const curbW = new THREE.BoxGeometry(0.12, 0.09, 6.2);
  curbW.translate(-8.2, 0.245, 4.0);
  parts.push(curbW);
  const curbE = new THREE.BoxGeometry(0.12, 0.09, 6.2);
  curbE.translate(1.0, 0.245, 4.0);
  parts.push(curbE);

  // Individual Tatami Mats Grid: 5 x 6 = 30 mats (1.8m x 0.9m each)
  for (let mx = 0; mx < 5; mx++) {
    for (let mz = 0; mz < 6; mz++) {
      const mat = new THREE.BoxGeometry(1.76, 0.05, 0.86);
      mat.translate(-7.2 + mx * 1.8, 0.28, 1.45 + mz * 0.9);
      parts.push(mat);
    }
  }

  // Shomen / Kamidana Honor Niche on North Wall (X = -3.6, Z = 8.0, Y = 1.8m)
  const shomenNiche = new THREE.BoxGeometry(1.8, 0.9, 0.35);
  shomenNiche.translate(-3.6, 2.0, 7.95);
  parts.push(shomenNiche);
  const shomenShelf = new THREE.BoxGeometry(2.0, 0.06, 0.45);
  shomenShelf.translate(-3.6, 1.55, 7.9);
  parts.push(shomenShelf);

  // Protective Wood Wainscot Rails along walls (height 0.9m)
  const wainscotW = new THREE.BoxGeometry(0.04, 0.9, 7.4);
  wainscotW.translate(-8.9, 0.65, 4.0);
  parts.push(wainscotW);

  // ---------------------------------------------------------------------------
  // B. KENDO PRACTICE AREA (剣道場, X in [2.3, 12.4], Z in [0.2, 7.8])
  // ---------------------------------------------------------------------------
  // Sprung Japanese Cypress Tongue-and-Groove Flooring (9.8m x 7.4m)
  const kendoFloor = new THREE.BoxGeometry(9.8, 0.06, 7.4);
  kendoFloor.translate(7.3, 0.23, 4.0);
  parts.push(kendoFloor);

  // Wall-mounted Bogu (Kendo Armor) Shelving Unit along North Wall (X in [4.0, 8.5])
  const boguShelfBack = new THREE.BoxGeometry(4.5, 1.6, 0.06);
  boguShelfBack.translate(6.25, 1.6, 7.95);
  parts.push(boguShelfBack);
  for (let sl = 0; sl < 3; sl++) {
    const shelf = new THREE.BoxGeometry(4.5, 0.05, 0.55);
    shelf.translate(6.25, 0.9 + sl * 0.55, 7.7);
    parts.push(shelf);
  }
  // Vertical shelf dividers
  for (let div = 0; div < 5; div++) {
    const divider = new THREE.BoxGeometry(0.04, 1.6, 0.55);
    divider.translate(4.0 + div * 1.125, 1.6, 7.7);
    parts.push(divider);
  }

  // Shinai (Bamboo Sword) Storage Rack against East Wall (X = 12.4, Z in [2.5, 5.5])
  const shinaiRack = new THREE.BoxGeometry(0.35, 1.4, 3.0);
  shinaiRack.translate(12.35, 0.9, 4.0);
  parts.push(shinaiRack);

  // ---------------------------------------------------------------------------
  // C. SCHOOL-MEAL KITCHEN (給食室・調理場, X in [-8.8, 4.4], Z in [-7.8, -0.6])
  // ---------------------------------------------------------------------------
  // Floor Drainage Gutters with metal grating running along Z = -4.2
  const gutter = new THREE.BoxGeometry(11.0, 0.1, 0.35);
  gutter.translate(-2.2, 0.15, -4.2);
  parts.push(gutter);

  // Two Industrial Steam Cooking Cauldrons (給食用大釜, diameter 1.2m, height 0.85m)
  for (const cx of [-4.5, -2.5]) {
    // Concrete pedestal base
    const base = new THREE.CylinderGeometry(0.75, 0.8, 0.45, 16);
    base.translate(cx, 0.425, -6.0);
    parts.push(base);
    // Hemispherical / cylindrical cauldron vessel
    const pot = new THREE.CylinderGeometry(0.65, 0.55, 0.65, 16);
    pot.translate(cx, 0.85, -6.0);
    parts.push(pot);
    // Cauldron lip rim & hinged lid
    const lid = new THREE.CylinderGeometry(0.7, 0.7, 0.06, 16);
    lid.translate(cx, 1.18, -6.0);
    parts.push(lid);
    // Steam discharge valve pipe
    const pipe = new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8);
    pipe.translate(cx + 0.6, 0.7, -6.0);
    parts.push(pipe);
  }

  // Overhead Sheet-Metal Exhaust Hood (suspended above cauldrons at Y = 2.4 to 3.1m)
  const hood = new THREE.BoxGeometry(3.6, 0.7, 1.8);
  hood.translate(-3.5, 2.75, -6.0);
  parts.push(hood);
  const ventDuct = new THREE.BoxGeometry(0.65, 0.8, 0.65);
  ventDuct.translate(-3.5, 3.3, -6.0);
  parts.push(ventDuct);

  // Triple-basin concrete food preparation sink with faucets (X in [0.0, 2.8], Z = -6.5)
  const sinkCounter = new THREE.BoxGeometry(2.8, 0.85, 0.95);
  sinkCounter.translate(1.4, 0.625, -6.5);
  parts.push(sinkCounter);
  for (const bx of [0.5, 1.4, 2.3]) {
    const basinHole = new THREE.BoxGeometry(0.7, 0.4, 0.65);
    basinHole.translate(bx, 0.8, -6.5);
    parts.push(basinHole);
    // Gooseneck faucet
    const faucet = new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8);
    faucet.translate(bx, 1.15, -6.8);
    parts.push(faucet);
  }

  // Stainless steel / concrete food prep island counters (X in [-4.0, 0.0], Z = -2.2)
  const prepIsland = new THREE.BoxGeometry(4.0, 0.85, 1.1);
  prepIsland.translate(-2.0, 0.625, -2.2);
  parts.push(prepIsland);

  // Food Service Pass-Through Hatch Counter Shelf (配膳台, X in [-1.5, 1.5], Z = -0.3, Y = 1.0)
  const passCounter = new THREE.BoxGeometry(3.4, 0.12, 0.55);
  passCounter.translate(0, 1.0, -0.3);
  parts.push(passCounter);

  // Food Dumbwaiter Lift Shaft Doors & Frame (配膳リフト, X = 4.1, Z = -2.0)
  const liftFrame = new THREE.BoxGeometry(1.2, 2.3, 0.14);
  liftFrame.translate(4.1, 1.35, -2.0);
  parts.push(liftFrame);
  const liftDoors = new THREE.BoxGeometry(1.0, 2.1, 0.04);
  liftDoors.translate(4.1, 1.35, -1.95);
  parts.push(liftDoors);

  // Food Storage Room Shelving (X in [5.5, 11.5], Z = -6.8)
  const pantryShelves = new THREE.BoxGeometry(6.0, 2.2, 0.65);
  pantryShelves.translate(8.5, 1.3, -6.8);
  parts.push(pantryShelves);

  // ---------------------------------------------------------------------------
  // D. ENTRANCE VESTIBULE & SHOE LOCKER HALL (昇降口・下駄箱, X in [-12.2, -9.6])
  // ---------------------------------------------------------------------------
  // Raised wooden hallway threshold (Shikidai, height 0.20m)
  const shikidai = new THREE.BoxGeometry(2.4, 0.2, 1.2);
  shikidai.translate(-10.9, 0.3, -4.5);
  parts.push(shikidai);

  // Tiered Wooden Shoe Locker Frames (下駄箱, 4 tiers of cubbies for Uwabaki shoes)
  const lockerBack = new THREE.BoxGeometry(0.1, 1.6, 3.2);
  lockerBack.translate(-9.7, 1.0, -6.0);
  parts.push(lockerBack);
  for (let tier = 0; tier < 4; tier++) {
    const tierShelf = new THREE.BoxGeometry(0.45, 0.04, 3.2);
    tierShelf.translate(-9.9, 0.35 + tier * 0.4, -6.0);
    parts.push(tierShelf);
  }
  // Locker pigeonhole vertical dividers (8 cubby columns)
  for (let c = 0; c <= 8; c++) {
    const cubDivider = new THREE.BoxGeometry(0.45, 1.6, 0.03);
    cubDivider.translate(-9.9, 1.0, -7.6 + c * 0.4);
    parts.push(cubDivider);
  }

  const nonIndexed = makeNonIndexed(parts);
  const merged = mergeGeometries(nonIndexed, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}
