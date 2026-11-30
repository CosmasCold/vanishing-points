import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function makeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =============================================================================
// HASHIMA DOLPHIN-SOUTH SORTING TERRACE & PIPE YARD (ドルフィン南選炭テラス・配管ヤード)
// Historical Identity: Coal Preparation South Sorting Terrace & Utility Trestle
// (選炭工場南側テラス / 浮遊選炭・脱水設備基礎 / 水洗機送気・送水・スラリー配管架構)
// Footprint: OSM 507180772 | Centroid: (63.515, 77.37) | Ground Elevation: Y = 4.04m
// Context: Immediately south of Blower House (OSM 507180749) and Dorr Thickener (OSM 507180768),
//          north of Shaft 2 Coal Bunker / Trestle (OSM 507180764),
//          west of Dolphin Pier Eastern Seawall / Visitor Boardwalk (OSM 163051375).
// =============================================================================

// Surveyed polygon points of OSM 507180772
const SURVEY_POINTS_2D: [number, number][] = [
  [73.82, 73.04], // P0: East-northeast corner
  [63.11, 70.52], // P1: North edge midpoint
  [54.68, 68.54], // P2: Northwest corner (near Dorr thickener alley)
  [53.21, 78.26], // P3: Southwest corner
  [68.42, 86.20], // P4: South-southeast corner (near coal bunker yard)
  [69.02, 84.73], // P5: Southeast notch 1
  [69.46, 83.64], // P6: Southeast notch 2
];

// Helper: Add a solid box
function addBox(
  parts: THREE.BufferGeometry[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number
) {
  const w = Math.max(0.01, maxX - minX);
  const h = Math.max(0.01, maxY - minY);
  const d = Math.max(0.01, maxZ - minZ);
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  parts.push(geo);
}

// Helper: Add box with rotation
function addRotatedBox(
  parts: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  rotY: number = 0,
  rotX: number = 0,
  rotZ: number = 0
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rotX || rotY || rotZ) {
    const e = new THREE.Euler(rotX, rotY, rotZ, "YXZ");
    const m = new THREE.Matrix4().makeRotationFromEuler(e);
    geo.applyMatrix4(m);
  }
  geo.translate(cx, cy, cz);
  parts.push(geo);
}

// Helper: Add cylinder
function addCyl(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  radius: number,
  length: number,
  axis: "x" | "y" | "z" = "y",
  segments: number = 12
) {
  const geo = new THREE.CylinderGeometry(radius, radius, length, segments);
  if (axis === "x") geo.rotateZ(Math.PI / 2);
  if (axis === "z") geo.rotateX(Math.PI / 2);
  geo.translate(x, y, z);
  parts.push(geo);
}

// Helper: Add structural steel wide-flange H-beam
function addHBeam(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  depth: number,
  flangeW: number,
  length: number,
  flangeThick: number = 0.015,
  webThick: number = 0.012,
  axis: "x" | "y" | "z" = "y"
) {
  if (axis === "y") {
    // Vertical column: flanges parallel to X
    addBox(parts, x - flangeW / 2, x + flangeW / 2, y - length / 2, y + length / 2, z - depth / 2, z - depth / 2 + flangeThick);
    addBox(parts, x - flangeW / 2, x + flangeW / 2, y - length / 2, y + length / 2, z + depth / 2 - flangeThick, z + depth / 2);
    addBox(parts, x - webThick / 2, x + webThick / 2, y - length / 2, y + length / 2, z - depth / 2 + flangeThick, z + depth / 2 - flangeThick);
  } else if (axis === "x") {
    // Horizontal beam spanning X: flanges top and bottom
    addBox(parts, x - length / 2, x + length / 2, y + depth / 2 - flangeThick, y + depth / 2, z - flangeW / 2, z + flangeW / 2);
    addBox(parts, x - length / 2, x + length / 2, y - depth / 2, y - depth / 2 + flangeThick, z - flangeW / 2, z + flangeW / 2);
    addBox(parts, x - length / 2, x + length / 2, y - depth / 2 + flangeThick, y + depth / 2 - flangeThick, z - webThick / 2, z + webThick / 2);
  } else if (axis === "z") {
    // Horizontal beam spanning Z: flanges top and bottom
    addBox(parts, x - flangeW / 2, x + flangeW / 2, y + depth / 2 - flangeThick, y + depth / 2, z - length / 2, z + length / 2);
    addBox(parts, x - flangeW / 2, x + flangeW / 2, y - depth / 2, y - depth / 2 + flangeThick, z - length / 2, z + length / 2);
    addBox(parts, x - webThick / 2, x + webThick / 2, y - depth / 2 + flangeThick, y + depth / 2 - flangeThick, z - length / 2, z + length / 2);
  }
}

// Helper: Add bolted pipe flange spool
function addPipeFlange(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  pipeRadius: number,
  flangeRadius: number,
  thickness: number = 0.04,
  axis: "x" | "y" | "z" = "z"
) {
  addCyl(parts, x, y, z, flangeRadius, thickness, axis, 16);
  // Bolt ring representation (raised hub collar)
  addCyl(parts, x, y, z, pipeRadius + 0.03, thickness + 0.015, axis, 12);
}

// Helper: Add industrial flanged gate valve with handwheel
function addGateValve(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  pipeRadius: number,
  handwheelRadius: number = 0.22,
  axis: "z" | "x" = "z"
) {
  // Valve body (cast-iron bulbous globe)
  addBox(parts, x - pipeRadius * 1.3, x + pipeRadius * 1.3, y - pipeRadius * 1.2, y + pipeRadius * 1.2, z - 0.18, z + 0.18);
  // Companion end flanges
  if (axis === "z") {
    addCyl(parts, x, y, z - 0.16, pipeRadius * 1.45, 0.04, "z", 16);
    addCyl(parts, x, y, z + 0.16, pipeRadius * 1.45, 0.04, "z", 16);
  } else {
    addCyl(parts, x - 0.16, y, z, pipeRadius * 1.45, 0.04, "x", 16);
    addCyl(parts, x + 0.16, y, z, pipeRadius * 1.45, 0.04, "x", 16);
  }
  // Bonnet neck and rising stem
  addCyl(parts, x, y + pipeRadius + 0.18, z, 0.07, 0.36, "y", 10);
  addCyl(parts, x, y + pipeRadius + 0.38, z, 0.022, 0.16, "y", 8);
  // Cast-iron handwheel
  addCyl(parts, x, y + pipeRadius + 0.44, z, handwheelRadius, 0.025, "y", 16);
  addCyl(parts, x, y + pipeRadius + 0.44, z, handwheelRadius * 0.4, 0.03, "y", 8);
}

// Helper: Add pipe support saddle with U-bolt on beam
function addPipeSaddle(
  parts: THREE.BufferGeometry[],
  x: number,
  beamY: number,
  z: number,
  pipeRadius: number,
  axis: "z" | "x" = "z"
) {
  // Base shoe stool on cross-beam
  addBox(parts, x - 0.16, x + 0.16, beamY, beamY + 0.08, z - 0.12, z + 0.12);
  // Curved saddle cradling pipe bottom
  addBox(parts, x - pipeRadius - 0.04, x + pipeRadius + 0.04, beamY + 0.08, beamY + 0.13, z - 0.10, z + 0.10);
  // Steel U-bolt clamping over pipe top
  const boltY = beamY + 0.13 + pipeRadius;
  if (axis === "z") {
    addCyl(parts, x - pipeRadius - 0.02, boltY, z, 0.012, pipeRadius * 2, "y", 8);
    addCyl(parts, x + pipeRadius + 0.02, boltY, z, 0.012, pipeRadius * 2, "y", 8);
    addCyl(parts, x, boltY + pipeRadius, z, pipeRadius + 0.02, 0.03, "z", 12);
  }
}

// Helper: Add baseplate with 4 anchor bolts and double hex nuts
function addBaseplate(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  sizeX: number = 0.40,
  sizeZ: number = 0.40,
  thickness: number = 0.03
) {
  // Steel plate
  addBox(parts, x - sizeX / 2, x + sizeX / 2, y, y + thickness, z - sizeZ / 2, z + sizeZ / 2);
  // 4 corner anchor studs with double hex nuts
  const offX = sizeX / 2 - 0.06;
  const offZ = sizeZ / 2 - 0.06;
  for (const dx of [-offX, offX]) {
    for (const dz of [-offZ, offZ]) {
      addCyl(parts, x + dx, y + thickness + 0.04, z + dz, 0.014, 0.08, "y", 8);
      // Double hex nuts
      addCyl(parts, x + dx, y + thickness + 0.02, z + dz, 0.024, 0.04, "y", 6);
    }
  }
}

// Pipe rack bent positions along Z
const PIPE_RACK_BENTS_Z = [67.5, 74.0, 80.5, 87.0, 94.5];
const PIPE_RACK_COL_X1 = 64.3;
const PIPE_RACK_COL_X2 = 66.7;
const PIPE_RACK_BEAM_Y = 7.60;
const PIPE_RACK_TOP_Y = 8.10;

// =============================================================================
// 1. REINFORCED CONCRETE TERRACE, PLINTHS & STRUCTURAL RUIN BENTS
// =============================================================================
export function createDolphinSouthConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1A. Exact Polygonal Foundation Slab conforming to surveyed OSM 507180772
  // Extruded from 2D polygon: Top at Y = 4.04, Bottom at Y = 3.65 (0.39m thick solid slab)
  const pts2D = SURVEY_POINTS_2D.map(([x, z]) => new THREE.Vector2(x, z));
  const terraceShape = new THREE.Shape(pts2D);
  const slabExtrude = new THREE.ExtrudeGeometry(terraceShape, {
    depth: 0.39,
    bevelEnabled: false,
  });
  slabExtrude.rotateX(Math.PI / 2);
  slabExtrude.translate(0, 4.04, 0);
  parts.push(slabExtrude);

  // 1B. Western Elevated Machinery Terrace Deck (Y = 4.35m, height +0.31m)
  // Houses froth flotation batteries and vibrating screen dewatering plinths
  addBox(parts, 53.6, 60.8, 4.04, 4.35, 68.8, 84.8);
  // Chamfered retaining curb along eastern edge of raised deck (with step breaches at Z=74 and Z=81)
  addBox(parts, 60.5, 60.8, 4.35, 4.50, 68.8, 73.2);
  addBox(parts, 60.5, 60.8, 4.35, 4.50, 74.8, 80.2);
  addBox(parts, 60.5, 60.8, 4.35, 4.50, 81.8, 84.8);
  // 2-Riser Concrete Access Steps from central yard (Y=4.04) up to raised deck (Y=4.35)
  // Step Set North (Z = 74.0)
  addBox(parts, 60.5, 61.3, 4.04, 4.19, 73.2, 74.8);
  addBox(parts, 60.5, 60.9, 4.19, 4.35, 73.2, 74.8);
  // Step Set South (Z = 81.0)
  addBox(parts, 60.5, 61.3, 4.04, 4.19, 80.2, 81.8);
  addBox(parts, 60.5, 60.9, 4.19, 4.35, 80.2, 81.8);

  // 1C. Monolithic Equipment Plinths:
  // (1) 4-Cell Froth Flotation Battery Foundation (浮選機基礎)
  // 4 rectangular connected concrete cells with slurry overflow weirs and motor pads
  const cellZStart = 71.2;
  const cellWidth = 1.35;
  for (let c = 0; c < 4; c++) {
    const cz = cellZStart + c * cellWidth;
    // Outer cell tub walls
    addBox(parts, 55.0, 58.4, 4.35, 4.95, cz, cz + cellWidth - 0.1);
    // Interior recessed slurry cavity (creating authentic hollow cell)
    // Motor pedestal base at rear (west side of each cell)
    addBox(parts, 54.8, 55.4, 4.35, 5.15, cz + 0.2, cz + cellWidth - 0.3);
    // Slurry overflow launder lip on east side
    addBox(parts, 58.2, 58.55, 4.80, 4.92, cz + 0.15, cz + cellWidth - 0.25);
  }

  // (2) Heavy Vibrating Dewatering Screen Foundation (脱水振動篩基礎)
  // Monolithic stepped block with spring mounting seats and slurry chute discharge
  addBox(parts, 55.0, 58.4, 4.35, 4.85, 78.6, 83.4);
  // Elevated spring pedestal blocks (4 corners)
  addBox(parts, 55.3, 56.1, 4.85, 5.05, 78.8, 79.6);
  addBox(parts, 57.9, 58.7, 4.85, 5.05, 78.8, 79.6);
  addBox(parts, 55.3, 56.1, 4.85, 5.05, 82.4, 83.2);
  addBox(parts, 57.9, 58.7, 4.85, 5.05, 82.4, 83.2);
  // Slurry discharge trough sloping toward central yard
  addBox(parts, 58.8, 60.5, 4.25, 4.55, 80.4, 81.6);

  // (3) Sump Pit & Drainage Collection Basin (スラリーサンプピット)
  // Located at X = 62.4, Z = 77.5 in the central utility yard
  // Concrete curb surround protecting the pit
  addBox(parts, 61.6, 63.2, 4.04, 4.24, 76.8, 77.05);
  addBox(parts, 61.6, 63.2, 4.04, 4.24, 78.15, 78.4);
  addBox(parts, 61.6, 61.85, 4.04, 4.24, 77.05, 78.15);
  addBox(parts, 62.95, 63.2, 4.04, 4.24, 77.05, 78.15);
  // Sump pump foundation pedestal inside pit
  addBox(parts, 62.2, 62.6, 3.75, 4.10, 77.3, 77.7);

  // 1D. 10 Dedicated Concrete Pier Foundations under Steel Pipe Rack Bents
  // Raising steel column baseplates 0.25m above ground runoff (top Y = 4.29m)
  for (const bz of PIPE_RACK_BENTS_Z) {
    for (const bx of [PIPE_RACK_COL_X1, PIPE_RACK_COL_X2]) {
      addBox(parts, bx - 0.28, bx + 0.28, 4.04, 4.29, bz - 0.28, bz + 0.28);
      // Chamfered sub-collar
      addBox(parts, bx - 0.32, bx + 0.32, 3.98, 4.08, bz - 0.32, bz + 0.32);
    }
  }

  // 1E. Engineered Drainage Gutter / Slurry Channel (スラリー側溝)
  // Longitudinal channel recessed 0.20m below slab top (Y = 3.84m)
  addBox(parts, 62.15, 62.65, 3.84, 4.04, 69.5, 76.8);
  addBox(parts, 62.15, 62.65, 3.84, 4.04, 78.4, 85.5);

  // 1F. Perimeter Concrete Retaining Walls, Curbs & Access Portals
  // (1) Eastern Retaining Wall (separating terrace from coastal apron / seawall)
  // Along X ≈ 70.0..73.5, Z in [73.0, 84.0], height 0.60m above slab (top Y = 4.64m)
  // Section North of Portal (Z = 73.0 to 74.8)
  addBox(parts, 71.0, 71.45, 4.04, 4.64, 73.0, 74.8);
  // East Portal Breach (Z = 74.8 to 77.2, 2.4m wide clear walking passage to Dolphin Pier)
  // Section South of Portal (Z = 77.2 to 83.8)
  addBox(parts, 70.8, 71.25, 4.04, 4.64, 77.2, 83.8);
  // Chamfered coping along wall top
  addBox(parts, 70.95, 71.50, 4.60, 4.68, 73.0, 74.8);
  addBox(parts, 70.75, 71.30, 4.60, 4.68, 77.2, 83.8);

  // (2) Northern Retaining Curb along Blower House Alley (Z ≈ 69.5)
  // West section: X = 54.5 to 62.0 (curb height 0.28m, top Y = 4.32m)
  addBox(parts, 54.5, 62.0, 4.04, 4.32, 69.2, 69.6);
  // North Portal Gateway (X = 62.0 to 65.2, 3.2m wide walk-in opening to Blower House)
  // East section: X = 65.2 to 73.0
  addBox(parts, 65.2, 73.0, 4.04, 4.32, 70.8, 71.2);

  // (3) Southern Boundary Transition Curb (Z ≈ 84.5..86.0)
  // Low 0.20m curb with wide central transit opening (X = 61.0 to 66.0) to Coal Bunker yard
  addBox(parts, 54.0, 61.0, 4.04, 4.24, 84.2, 84.6);
  addBox(parts, 66.0, 68.8, 4.04, 4.24, 85.0, 85.4);

  // 1G. Structural Reinforced Concrete Ruin Columns (6 Columns in True Orthogonal Grid)
  // All standing vertically (Pitch=0, Roll=0) with authentic stepped footings and fractured tops
  const columns = [
    // Western Column Line (on raised machinery deck, Y base = 4.35m)
    { id: "W1", x: 54.8, z: 70.5, yBase: 4.35, height: 2.65, size: 0.48 },
    { id: "W2", x: 54.2, z: 76.5, yBase: 4.35, height: 2.25, size: 0.48 },
    { id: "W3", x: 53.6, z: 82.0, yBase: 4.35, height: 2.75, size: 0.48 },
    // Eastern Column Line (along retaining wall, Y base = 4.04m)
    { id: "E1", x: 71.0, z: 72.8, yBase: 4.04, height: 2.60, size: 0.48 },
    { id: "E2", x: 71.2, z: 78.5, yBase: 4.04, height: 2.40, size: 0.48 },
    { id: "E3", x: 69.5, z: 84.5, yBase: 4.04, height: 2.50, size: 0.48 },
  ];

  for (const col of columns) {
    // Stepped foundation footing block
    addBox(parts, col.x - 0.35, col.x + 0.35, col.yBase, col.yBase + 0.22, col.z - 0.35, col.z + 0.35);
    // Main monolithic RC column shaft
    addBox(parts, col.x - col.size / 2, col.x + col.size / 2, col.yBase + 0.22, col.yBase + col.height, col.z - col.size / 2, col.z + col.size / 2);
    // Weathered jagged fracture cap on column top (spalled corners)
    const capY = col.yBase + col.height;
    addBox(parts, col.x - col.size / 2 + 0.05, col.x + col.size / 2 - 0.06, capY, capY + 0.12, col.z - col.size / 2 + 0.04, col.z + col.size / 2 - 0.05);
  }

  // 1H. Transverse Surviving RC Portal Tie-Beam between Col W2 and Col E2
  // Spanning across terrace at Y = 6.25m with mid-span structural breach
  // West stub attached to Col W2: spans from X = 54.2 to X = 60.5
  addBox(parts, 54.2, 60.5, 6.20, 6.60, 76.3, 76.7);
  // East stub attached to Col E2: spans from X = 65.5 to X = 71.2
  addBox(parts, 65.5, 71.2, 6.20, 6.60, 78.3, 78.7);
  // (Mid-span gap X in [60.5, 65.5] reveals exposed fractured rebar)

  return mergeGeometries(makeNonIndexed(parts))!;
}

// =============================================================================
// 2. ENGINEERED STEEL UTILITY PIPE RACK, BASEPLATES, REBAR CAGES & FITTINGS
// =============================================================================
export function createDolphinSouthSteelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 2A. 5 Structural Steel Pipe Rack Bents (Wide Flange H-Columns, Beams & Bracing)
  for (let i = 0; i < PIPE_RACK_BENTS_Z.length; i++) {
    const bz = PIPE_RACK_BENTS_Z[i];

    // Baseplates with 4 anchor bolts and double hex nuts at each column base
    for (const bx of [PIPE_RACK_COL_X1, PIPE_RACK_COL_X2]) {
      addBaseplate(parts, bx, 4.29, bz, 0.40, 0.40, 0.028);

      // Vertical H-columns (250mm x 250mm wide flange)
      const colLength = PIPE_RACK_TOP_Y - 4.318;
      addHBeam(parts, bx, (4.318 + PIPE_RACK_TOP_Y) / 2, bz, 0.25, 0.25, colLength, 0.016, 0.012, "y");
    }

    // Main transverse H-beam spanning across columns at Y = 7.60m
    const beamCenterX = (PIPE_RACK_COL_X1 + PIPE_RACK_COL_X2) / 2;
    const beamLength = PIPE_RACK_COL_X2 - PIPE_RACK_COL_X1 + 0.60; // 3.0m length
    addHBeam(parts, beamCenterX, PIPE_RACK_BEAM_Y, bz, 0.25, 0.20, beamLength, 0.016, 0.012, "x");

    // Intermediate outrigger bracket beam for electrical cable tray at Y = 6.20m (east side)
    addBox(parts, PIPE_RACK_COL_X2 - 0.10, PIPE_RACK_COL_X2 + 0.55, 6.18, 6.26, bz - 0.05, bz + 0.05);

    // Corner structural knee braces / gussets (90mm angle iron)
    // Left knee brace
    addRotatedBox(parts, PIPE_RACK_COL_X1 + 0.28, PIPE_RACK_BEAM_Y - 0.35, bz, 0.09, 0.09, 0.70, 0, 0, -Math.PI / 4);
    // Right knee brace
    addRotatedBox(parts, PIPE_RACK_COL_X2 - 0.28, PIPE_RACK_BEAM_Y - 0.35, bz, 0.09, 0.09, 0.70, 0, 0, Math.PI / 4);

    // Cast-iron pipe support saddles on top flange of cross-beam:
    // (1) Saddle for 450mm Compressed Air Main at X = 65.0
    addPipeSaddle(parts, 65.0, PIPE_RACK_BEAM_Y + 0.125, bz, 0.225, "z");
    // (2) Saddle for 350mm Wash-Water Supply Line at X = 66.0
    addPipeSaddle(parts, 66.0, PIPE_RACK_BEAM_Y + 0.125, bz, 0.175, "z");
    // (3) Saddle for 280mm Slurry Pipe at X = 64.2 on lower bracket at Y = 6.40m
    addPipeSaddle(parts, 64.2, 6.30, bz, 0.140, "z");
  }

  // 2B. Longitudinal Diagonal Sway Bracing Rods with Turnbuckles
  // Bay 2 (between Bent 2 at Z=74.0 and Bent 3 at Z=80.5)
  for (const bx of [PIPE_RACK_COL_X1, PIPE_RACK_COL_X2]) {
    // Cross sway rod 1
    addRotatedBox(parts, bx, (5.2 + 7.4) / 2, (74.0 + 80.5) / 2, 0.022, 2.8, 0.022, 0, Math.PI / 5, 0);
    // Turnbuckle body at center
    addCyl(parts, bx, (5.2 + 7.4) / 2, (74.0 + 80.5) / 2, 0.045, 0.22, "y", 8);
  }
  // Bay 4 (between Bent 4 at Z=87.0 and Bent 5 at Z=94.5)
  for (const bx of [PIPE_RACK_COL_X1, PIPE_RACK_COL_X2]) {
    addRotatedBox(parts, bx, (5.2 + 7.4) / 2, (87.0 + 94.5) / 2, 0.022, 2.9, 0.022, 0, Math.PI / 5, 0);
    addCyl(parts, bx, (5.2 + 7.4) / 2, (87.0 + 94.5) / 2, 0.045, 0.22, "y", 8);
  }

  // 2C. Exposed Reinforcement Cages (22mm Rebar & Stirrups) on Fractured Column Tops
  const columnPositions = [
    { x: 54.8, z: 70.5, topY: 7.00 },
    { x: 54.2, z: 76.5, topY: 6.60 },
    { x: 53.6, z: 82.0, topY: 7.10 },
    { x: 71.0, z: 72.8, topY: 6.64 },
    { x: 71.2, z: 78.5, topY: 6.44 },
    { x: 69.5, z: 84.5, topY: 6.54 },
  ];

  for (const col of columnPositions) {
    const barOff = 0.16;
    // 4 Corner vertical longitudinal deformed bars
    const barCoords = [
      [-barOff, -barOff],
      [barOff, -barOff],
      [-barOff, barOff],
      [barOff, barOff],
    ];

    for (let b = 0; b < 4; b++) {
      const [dx, dz] = barCoords[b];
      const barHeight = 0.65 + ((b * 7) % 5) * 0.07;
      // Authentic typhoon bend: slight natural deflection
      const bendX = (b % 2 === 0 ? 0.04 : -0.03);
      const bendZ = (b < 2 ? -0.04 : 0.03);
      addCyl(parts, col.x + dx + bendX, col.topY + barHeight / 2, col.z + dz + bendZ, 0.016, barHeight, "y", 8);
      // Rusted hook end on one bar
      if (b === 1) {
        addCyl(parts, col.x + dx + bendX + 0.04, col.topY + barHeight, col.z + dz + bendZ, 0.014, 0.10, "x", 8);
      }
    }

    // 2 Square tie stirrups (帯筋 / フープ筋, 10mm) holding rebar cage
    for (const sy of [col.topY + 0.18, col.topY + 0.38]) {
      addBox(parts, col.x - barOff - 0.01, col.x + barOff + 0.01, sy - 0.008, sy + 0.008, col.z - barOff - 0.01, col.z - barOff + 0.01);
      addBox(parts, col.x - barOff - 0.01, col.x + barOff + 0.01, sy - 0.008, sy + 0.008, col.z + barOff - 0.01, col.z + barOff + 0.01);
      addBox(parts, col.x - barOff - 0.01, col.x - barOff + 0.01, sy - 0.008, sy + 0.008, col.z - barOff, col.z + barOff);
      addBox(parts, col.x + barOff - 0.01, col.x + barOff + 0.01, sy - 0.008, sy + 0.008, col.z - barOff, col.z + barOff);
    }
  }

  // Exposed rebar spanning the mid-span breach of the transverse tie-beam (X in [60.5, 65.5])
  for (const rz of [76.4, 76.6]) {
    for (const ry of [6.32, 6.50]) {
      addCyl(parts, 63.0, ry, rz, 0.016, 5.0, "x", 8);
    }
  }

  // 2D. Slotted Cast-Iron Trench Grating over Drainage Channel
  // Authentic perforated metal drainage grates
  for (const gz of [70.5, 72.0, 79.5, 81.0, 83.5]) {
    // Grate frame
    addBox(parts, 62.18, 62.62, 4.02, 4.05, gz - 0.45, gz + 0.45);
    // 5 Slotted transverse bars
    for (let s = -3; s <= 3; s++) {
      addBox(parts, 62.20, 62.60, 4.04, 4.06, gz + s * 0.10 - 0.018, gz + s * 0.10 + 0.018);
    }
  }

  // 2E. Froth Flotation Agitator Shafts & Impeller Hubs
  // 4 vertical shafts projecting upward from flotation cells
  const cellZStart = 71.2;
  const cellWidth = 1.35;
  for (let c = 0; c < 4; c++) {
    const cz = cellZStart + c * cellWidth + cellWidth / 2 - 0.05;
    // Central impeller vertical drive shaft
    addCyl(parts, 57.4, 5.25, cz, 0.035, 0.70, "y", 10);
    // Bearing housing flange block on top of shaft
    addBox(parts, 57.25, 57.55, 5.55, 5.72, cz - 0.15, cz + 0.15);
    // V-belt pulley on top
    addCyl(parts, 57.4, 5.76, cz, 0.16, 0.06, "y", 12);
  }

  // 2F. Heavy Vibrating Screen Coil Springs & Frame Supports
  // 4 heavy steel coil springs mounted on concrete pedestal blocks
  const springPoints = [
    [55.7, 79.2],
    [58.3, 79.2],
    [55.7, 82.8],
    [58.3, 82.8],
  ];
  for (const [sx, sz] of springPoints) {
    // Spring seat baseplate
    addBox(parts, sx - 0.15, sx + 0.15, 5.05, 5.08, sz - 0.15, sz + 0.15);
    // Heavy cylindrical coil spring body
    addCyl(parts, sx, 5.25, sz, 0.10, 0.34, "y", 12);
    // Top spring cap
    addBox(parts, sx - 0.15, sx + 0.15, 5.42, 5.45, sz - 0.15, sz + 0.15);
  }

  // 2G. Sump Pump Steel Mounting Base & Discharge Stool
  addBox(parts, 62.15, 62.65, 4.10, 4.14, 77.25, 77.75);
  addCyl(parts, 62.4, 4.35, 77.5, 0.12, 0.42, "y", 12);

  return mergeGeometries(makeNonIndexed(parts))!;
}

// =============================================================================
// 3. INDUSTRIAL UTILITY PIPING RUNS, VALVES, FLANGES & CABLE TRAYS
// =============================================================================
export function createDolphinSouthPipesGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // ===========================================================================
  // LINE 1: PRIMARY 450mm COMPRESSED AIR MAIN (水洗機用送気本管)
  // Continuous run along X = 65.0, Y = 7.75m from Z = 66.2 to Z = 96.5
  // ===========================================================================
  const AIR_X = 65.0;
  const AIR_Y = 7.75;
  const AIR_R = 0.225; // 450mm diameter

  // (1) Connection spool to Blower House header:
  // Connects north to the header stub exiting Blower House south wall at (65.5, 7.75, 66.2)
  addPipeFlange(parts, 65.5, AIR_Y, 66.2, AIR_R, 0.28, 0.04, "z");
  // 90-degree flanged elbow turning from (65.5, 7.75, 66.2) to (65.0, 7.75, 66.7)
  addBox(parts, 64.9, 65.6, AIR_Y - AIR_R, AIR_Y + AIR_R, 66.1, 66.8);
  addCyl(parts, (65.0 + 65.5) / 2, AIR_Y, 66.45, AIR_R, 0.50, "x", 12);

  // (2) Main continuous 450mm pipe run from Z = 66.7 to Z = 96.5 (total length 29.8m)
  addCyl(parts, AIR_X, AIR_Y, (66.7 + 96.5) / 2, AIR_R, 96.5 - 66.7, "z", 16);

  // (3) Companion pipe flanges at each structural bent
  for (const bz of PIPE_RACK_BENTS_Z) {
    addPipeFlange(parts, AIR_X, AIR_Y, bz - 0.25, AIR_R, 0.28, 0.035, "z");
    addPipeFlange(parts, AIR_X, AIR_Y, bz + 0.25, AIR_R, 0.28, 0.035, "z");
  }

  // (4) In-line 400mm Flanged Wedge Gate Valve with Handwheel at Z = 77.5
  addGateValve(parts, AIR_X, AIR_Y, 77.5, AIR_R, 0.26, "z");

  // (5) Vertical 200mm Air Branch Drop Line at Z = 73.0 leading west to flotation cells
  addCyl(parts, AIR_X, AIR_Y - 0.50, 73.0, 0.10, 1.0, "y", 12);
  addGateValve(parts, AIR_X, AIR_Y - 0.85, 73.0, 0.10, 0.16, "z");
  // Horizontal branch heading west toward raised deck
  addCyl(parts, (AIR_X + 59.4) / 2, AIR_Y - 1.0, 73.0, 0.10, AIR_X - 59.4, "x", 12);

  // ===========================================================================
  // LINE 2: 350mm HIGH-PRESSURE WASH-WATER SUPPLY LINE (高圧洗炭水送水管)
  // Continuous run along X = 66.0, Y = 7.75m from Z = 66.5 to Z = 96.5
  // ===========================================================================
  const WATER_X = 66.0;
  const WATER_Y = 7.75;
  const WATER_R = 0.175; // 350mm diameter

  // (1) Main continuous 350mm pipe run from Z = 66.5 to Z = 96.5
  addCyl(parts, WATER_X, WATER_Y, (66.5 + 96.5) / 2, WATER_R, 96.5 - 66.5, "z", 16);

  // (2) Flanged couplings at structural bents
  for (const bz of PIPE_RACK_BENTS_Z) {
    addPipeFlange(parts, WATER_X, WATER_Y, bz, WATER_R, 0.23, 0.035, "z");
  }

  // (3) Flanged Branch Tee at Z = 81.5 with vertical downcomer line to dewatering screen
  addCyl(parts, WATER_X, WATER_Y - 0.60, 81.5, 0.09, 1.2, "y", 12);
  addGateValve(parts, WATER_X, WATER_Y - 1.05, 81.5, 0.09, 0.15, "z");
  // Downcomer pipe extending down to screen deck
  addCyl(parts, (WATER_X + 58.8) / 2, WATER_Y - 1.20, 81.5, 0.08, WATER_X - 58.8, "x", 12);

  // (4) In-line 350mm Gate Valve with Handwheel at Z = 83.5
  addGateValve(parts, WATER_X, WATER_Y, 83.5, WATER_R, 0.22, "z");

  // ===========================================================================
  // LINE 3: 280mm SLURRY RECIRCULATION & TRANSFER LINE (微粉炭スラリー還流管)
  // Lower run along X = 64.2, Y = 6.40m from Z = 67.5 to Z = 87.0
  // ===========================================================================
  const SLURRY_X = 64.2;
  const SLURRY_Y = 6.40;
  const SLURRY_R = 0.140; // 280mm diameter

  addCyl(parts, SLURRY_X, SLURRY_Y, (67.5 + 87.0) / 2, SLURRY_R, 87.0 - 67.5, "z", 14);

  // Cleanout Tee with Blind Flange Cover at Z = 75.0
  addPipeFlange(parts, SLURRY_X - 0.18, SLURRY_Y, 75.0, SLURRY_R, 0.20, 0.035, "x");
  addBox(parts, SLURRY_X - 0.22, SLURRY_X - 0.18, SLURRY_Y - 0.18, SLURRY_Y + 0.18, 74.85, 75.15);

  // 90-degree Elbow at Z = 80.0 turning toward vibrating screen
  addCyl(parts, (SLURRY_X + 58.8) / 2, SLURRY_Y, 80.0, SLURRY_R, SLURRY_X - 58.8, "x", 12);

  // ===========================================================================
  // LINE 4: 400mm PERFORATED STEEL CABLE TRAY (高圧ケーブルラック)
  // Continuous tray at X = 66.8, Y = 6.30m from Z = 67.5 to Z = 94.5
  // ===========================================================================
  const TRAY_X = 66.8;
  const TRAY_Y = 6.30;
  const TRAY_W = 0.40;
  const TRAY_H = 0.10;
  const TRAY_LEN = 94.5 - 67.5;

  // Tray bottom sheet
  addBox(parts, TRAY_X - TRAY_W / 2, TRAY_X + TRAY_W / 2, TRAY_Y - 0.01, TRAY_Y, 67.5, 94.5);
  // Side rails (left & right)
  addBox(parts, TRAY_X - TRAY_W / 2, TRAY_X - TRAY_W / 2 + 0.015, TRAY_Y, TRAY_Y + TRAY_H, 67.5, 94.5);
  addBox(parts, TRAY_X + TRAY_W / 2 - 0.015, TRAY_X + TRAY_W / 2, TRAY_Y, TRAY_Y + TRAY_H, 67.5, 94.5);

  // 3 Heavy 3.3kV armored industrial power cables resting inside tray
  for (const cx of [-0.10, 0, 0.10]) {
    addCyl(parts, TRAY_X + cx, TRAY_Y + 0.04, (67.5 + 94.5) / 2, 0.028, TRAY_LEN, "z", 10);
  }

  // Cable tie brackets at bents
  for (const bz of PIPE_RACK_BENTS_Z) {
    addBox(parts, TRAY_X - TRAY_W / 2 - 0.02, TRAY_X + TRAY_W / 2 + 0.02, TRAY_Y + TRAY_H + 0.01, TRAY_Y + TRAY_H + 0.025, bz - 0.02, bz + 0.02);
  }

  return mergeGeometries(makeNonIndexed(parts))!;
}

// =============================================================================
// 4. SPALLED CONCRETE RUBBLE, DISCARDED PARTS & CORROSION DEBRIS
// =============================================================================
export function createDolphinSouthDebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 4A. Spalled Concrete Rubble Mounds
  // Mound 1: At foot of Col E2 along eastern wall (X = 70.8, Z = 79.2)
  addBox(parts, 70.2, 71.3, 4.04, 4.38, 78.8, 79.8);
  addBox(parts, 70.4, 71.1, 4.38, 4.52, 79.0, 79.5);
  addBox(parts, 70.1, 70.6, 4.04, 4.22, 79.6, 80.2);

  // Mound 2: Below the transverse tie-beam breach (X = 62.8, Z = 76.5)
  addBox(parts, 62.0, 63.6, 4.04, 4.32, 76.0, 77.0);
  addBox(parts, 62.3, 63.2, 4.32, 4.46, 76.2, 76.8);

  // Mound 3: Along northwest retaining curb (X = 55.4, Z = 69.8)
  addBox(parts, 54.8, 56.2, 4.35, 4.62, 69.4, 70.4);

  // Mound 4: Corner of southern transition yard (X = 67.2, Z = 84.8)
  addBox(parts, 66.5, 67.8, 4.04, 4.28, 84.2, 85.3);

  // 4B. Fractured Masonry & Concrete Chunks scattered on slab
  const chunks = [
    { x: 58.2, y: 4.35, z: 77.2, sx: 0.35, sy: 0.22, sz: 0.28, ry: 0.4 },
    { x: 61.5, y: 4.04, z: 71.5, sx: 0.42, sy: 0.26, sz: 0.32, ry: -0.6 },
    { x: 67.8, y: 4.04, z: 74.2, sx: 0.38, sy: 0.18, sz: 0.45, ry: 0.8 },
    { x: 63.8, y: 4.04, z: 82.4, sx: 0.45, sy: 0.24, sz: 0.30, ry: 0.2 },
    { x: 54.4, y: 4.35, z: 74.8, sx: 0.30, sy: 0.15, sz: 0.25, ry: -0.3 },
    { x: 69.8, y: 4.04, z: 76.0, sx: 0.40, sy: 0.20, sz: 0.35, ry: 0.5 },
  ];

  for (const ch of chunks) {
    addRotatedBox(parts, ch.x, ch.y + ch.sy / 2, ch.z, ch.sx, ch.sy, ch.sz, ch.ry);
  }

  // 4C. Discarded Industrial Equipment Parts:
  // (1) Corroded 300mm pipe spool abandoned on slab
  addCyl(parts, 63.8, 4.22, 72.8, 0.15, 1.4, "z", 12);
  addPipeFlange(parts, 63.8, 4.22, 72.1, 0.15, 0.20, 0.035, "z");
  addPipeFlange(parts, 63.8, 4.22, 73.5, 0.15, 0.20, 0.035, "z");

  // (2) Corroded valve handwheel discarded in drainage trench
  addCyl(parts, 62.4, 3.86, 73.5, 0.18, 0.025, "y", 12);

  // (3) Heavy blind flange plate leaning against Col E2
  addRotatedBox(parts, 70.85, 4.25, 78.2, 0.04, 0.45, 0.45, 0, 0, 0.25);

  return mergeGeometries(makeNonIndexed(parts))!;
}

// =============================================================================
// 5. WEATHER-BEATEN MARITIME VEGETATION (Ferns, Mosses & Silt Sediments)
// =============================================================================
export function createDolphinSouthVegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Salt-tolerant Japanese coastal brake ferns (イノモトソウ / Pteris dispar)
  // and maritime moss growing in damp drainage channel and retaining wall seams
  const plantLocations = [
    // Drainage channel damp pockets
    { x: 62.4, y: 3.84, z: 71.0, scale: 0.32 },
    { x: 62.4, y: 3.84, z: 75.2, scale: 0.28 },
    { x: 62.4, y: 3.84, z: 82.8, scale: 0.35 },
    // Retaining wall base damp seams
    { x: 70.8, y: 4.04, z: 73.8, scale: 0.40 },
    { x: 70.6, y: 4.04, z: 78.0, scale: 0.36 },
    { x: 70.5, y: 4.04, z: 82.2, scale: 0.38 },
    // Step crevices on western machinery deck
    { x: 60.6, y: 4.04, z: 73.4, scale: 0.25 },
    { x: 60.6, y: 4.04, z: 81.6, scale: 0.30 },
    // Near sump pit
    { x: 61.8, y: 4.04, z: 77.2, scale: 0.32 },
  ];

  for (const pl of plantLocations) {
    const s = pl.scale;
    // Multi-frond fern tufts
    for (let f = 0; f < 4; f++) {
      const ang = (f * Math.PI) / 2 + 0.3;
      const geo = new THREE.PlaneGeometry(s * 0.45, s * 0.95);
      geo.rotateX(-Math.PI / 4);
      geo.rotateY(ang);
      geo.translate(pl.x, pl.y + s * 0.35, pl.z);
      parts.push(geo);
    }
    // Moss patch base cushion
    addBox(parts, pl.x - s * 0.22, pl.x + s * 0.22, pl.y, pl.y + 0.04, pl.z - s * 0.22, pl.z + s * 0.22);
  }

  return mergeGeometries(makeNonIndexed(parts))!;
}
