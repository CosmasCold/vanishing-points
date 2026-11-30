/**
 * hashimaBlock3Geometry.ts
 *
 * Dedicated AAA Architectural Reconstruction of Block 3:
 * Mitsubishi Senior Management Housing (3号棟・幹部職員社宅 · 1959 RC 4F + Semi-Basement).
 *
 * HISTORICAL ARCHITECTURE:
 * - Built in 1959 atop Hashima's highest inhabited rock ridge (Datum y = 27.60m).
 * - Multi-unit reinforced concrete apartment building for senior company executives.
 * - 4 residential floors + exposed semi-basement (半地下) along the north-sloping bedrock.
 * - Exactly 20 spacious 3DK apartments (5 units per floor across 4 floors).
 * - Defining feature: Every unit features private en-suite bathing facilities (内風呂),
 *   flush toilets (水洗トイレ), mid-century dining kitchens, multiple tatami rooms,
 *   telephone wiring mounts, entrance chimes, and ocean-facing balconies.
 * - Semi-basement housing tenant storage lockers, water booster pumps, and electrical panels.
 * - Dual reinforced-concrete dog-leg stairwells (Stair A and Stair B) connecting all levels.
 */

import * as THREE from "three";

// Coordinate constants
const X_MIN = 2.00;
const X_MAX = 12.00;
const X_CORR_MIN = 6.30;
const X_CORR_MAX = 7.70;
const X_CENTER = 7.00;

const Z_MIN = -35.50;
const Z_MAX = 4.25;

const Y_BASEMENT = 24.80;
const Y_1F = 27.60;
const Y_2F = 30.75;
const Y_3F = 33.90;
const Y_4F = 37.05;
const Y_ROOF = 40.20;
const Y_PARAPET = 41.20;
const Y_PENTHOUSE = 42.60;

const FLOOR_HEIGHT = 3.15;
const SLAB_THICKNESS = 0.20;

// 5 Bay boundaries along Z (length 39.75m / 5 bays = 7.95m per bay)
const BAYS = [
  { id: 1, zMin: -3.70, zMax: 4.25, hasStair: false },
  { id: 2, zMin: -11.65, zMax: -3.70, hasStair: true, stairType: "A" },
  { id: 3, zMin: -19.60, zMax: -11.65, hasStair: false },
  { id: 4, zMin: -27.55, zMax: -19.60, hasStair: true, stairType: "B" },
  { id: 5, zMin: -35.50, zMax: -27.55, hasStair: false },
] as const;

// Helper to push axis-aligned box
function pushBox(
  pos: number[],
  norm: number[],
  uvs: number[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number
) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  const x0 = x - hw, x1 = x + hw;
  const y0 = y - hh, y1 = y + hh;
  const z0 = z - hd, z1 = z + hd;

  // Front (+Z)
  pos.push(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y0, z1, x1, y1, z1, x0, y1, z1);
  norm.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);

  // Back (-Z)
  pos.push(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y0, z0, x0, y1, z0, x1, y1, z0);
  norm.push(0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);

  // Top (+Y)
  pos.push(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z1, x1, y1, z0, x0, y1, z0);
  norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);

  // Bottom (-Y)
  pos.push(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z0, x1, y0, z1, x0, y0, z1);
  norm.push(0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);

  // Right (+X)
  pos.push(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y0, z1, x1, y1, z0, x1, y1, z1);
  norm.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);

  // Left (-X)
  pos.push(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y0, z0, x0, y1, z1, x0, y1, z0);
  norm.push(-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
}

// Helper to push a stair flight
function pushStairFlight(
  pos: number[],
  norm: number[],
  uvs: number[],
  x0: number,
  x1: number,
  zStart: number,
  zEnd: number,
  yStart: number,
  yEnd: number,
  steps: number
) {
  const dx = x1 - x0;
  const dz = (zEnd - zStart) / steps;
  const dy = (yEnd - yStart) / steps;
  const waistThick = 0.15;

  for (let s = 0; s < steps; s++) {
    const sz0 = zStart + s * dz;
    const sz1 = zStart + (s + 1) * dz;
    const sy0 = yStart + s * dy;
    const sy1 = yStart + (s + 1) * dy;

    // Tread (top horizontal face)
    pushBox(
      pos, norm, uvs,
      (x0 + x1) / 2,
      sy1 - 0.04,
      (sz0 + sz1) / 2,
      Math.abs(dx),
      0.08,
      Math.abs(dz)
    );

    // Riser (vertical face)
    pushBox(
      pos, norm, uvs,
      (x0 + x1) / 2,
      (sy0 + sy1) / 2,
      sz0,
      Math.abs(dx),
      Math.abs(dy),
      0.08
    );
  }

  // Supporting sloping waist slab beneath treads
  const midZ = (zStart + zEnd) / 2;
  const midY = (yStart + yEnd) / 2 - waistThick;
  pushBox(
    pos, norm, uvs,
    (x0 + x1) / 2,
    midY,
    midZ,
    Math.abs(dx),
    waistThick,
    Math.abs(zEnd - zStart)
  );
}

/**
 * 1. CONCRETE SUPERSTRUCTURE GEOMETRY
 * Monolithic foundation piers, retaining walls, floor slabs, columns,
 * exterior walls, balconies, entrance canopy, stairs, and roof penthouse.
 */
export function createBlock3ConcreteGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  const buildingWidth = X_MAX - X_MIN; // 10.0m
  const buildingLength = Z_MAX - Z_MIN; // 39.75m
  const centerX = X_CENTER;
  const centerZ = (Z_MIN + Z_MAX) / 2; // -15.625m

  // -------------------------------------------------------------------------
  // A. FOUNDATIONS & SEMI-BASEMENT RETAINING WALLS
  // -------------------------------------------------------------------------
  // Northern/Central semi-basement footprint where bedrock drops from y=27.60 to y=24.80:
  // Perimeter retaining wall enclosing semi-basement: Z in [-35.5, -7.5], X in [2.0, 12.0]
  const bsZMin = -35.50;
  const bsZMax = -7.50;
  const bsLength = bsZMax - bsZMin; // 28.0m
  const bsMidZ = (bsZMin + bsZMax) / 2;

  // Semi-basement concrete floor slab (y = 24.80m)
  pushBox(pos, norm, uvs, centerX, Y_BASEMENT - 0.15, bsMidZ, buildingWidth, 0.30, bsLength);

  // Basement North Retaining Wall (Z = -35.50) with exterior access portal (portal at X in [6.1, 7.9])
  pushBox(pos, norm, uvs, (X_MIN + 6.1) / 2, (Y_BASEMENT + Y_1F) / 2, Z_MIN + 0.15, 6.1 - X_MIN, Y_1F - Y_BASEMENT, 0.30);
  pushBox(pos, norm, uvs, (7.9 + X_MAX) / 2, (Y_BASEMENT + Y_1F) / 2, Z_MIN + 0.15, X_MAX - 7.9, Y_1F - Y_BASEMENT, 0.30);
  pushBox(pos, norm, uvs, centerX, Y_1F - 0.25, Z_MIN + 0.15, 1.80, 0.50, 0.30); // lintel over north basement door

  // Basement West Retaining Wall (X = 2.00) anchoring to steep bedrock
  pushBox(pos, norm, uvs, X_MIN + 0.15, (Y_BASEMENT + Y_1F) / 2, bsMidZ, 0.30, Y_1F - Y_BASEMENT, bsLength);

  // Basement East Retaining Wall (X = 12.00)
  pushBox(pos, norm, uvs, X_MAX - 0.15, (Y_BASEMENT + Y_1F) / 2, bsMidZ, 0.30, Y_1F - Y_BASEMENT, bsLength);

  // Basement South Sub-Grade Beam / Rock Abutment (Z = -7.50)
  pushBox(pos, norm, uvs, centerX, (Y_BASEMENT + Y_1F) / 2, bsZMax, buildingWidth, Y_1F - Y_BASEMENT, 0.60);

  // Southern foundation pier pads under 1F south end (Z in [-7.5, 4.25])
  pushBox(pos, norm, uvs, centerX, Y_1F - 0.40, (-7.5 + 4.25) / 2, buildingWidth, 0.80, 4.25 - (-7.5));

  // Bedrock footing plinths along west cliff (X=2.0)
  for (let z = -34.0; z <= 3.0; z += 5.5) {
    pushBox(pos, norm, uvs, X_MIN - 0.25, 25.5, z, 0.70, 3.5, 1.20);
  }

  // -------------------------------------------------------------------------
  // B. HORIZONTAL FLOOR & ROOF SLABS
  // -------------------------------------------------------------------------
  // 1F Ground Slab (y = 27.60m)
  pushBox(pos, norm, uvs, centerX, Y_1F - SLAB_THICKNESS / 2, centerZ, buildingWidth, SLAB_THICKNESS, buildingLength);

  // Upper slabs: 2F, 3F, 4F, and Roof
  const upperFloors = [
    { y: Y_2F, floor: 2 },
    { y: Y_3F, floor: 3 },
    { y: Y_4F, floor: 4 },
    { y: Y_ROOF, floor: 5 }, // roof
  ];

  for (const f of upperFloors) {
    const slabY = f.y - SLAB_THICKNESS / 2;

    if (f.floor < 5) {
      // Residential floor slab with openings for Stair A and Stair B
      // Bay 1 slab
      pushBox(pos, norm, uvs, centerX, slabY, (BAYS[0].zMin + BAYS[0].zMax) / 2, buildingWidth, SLAB_THICKNESS, BAYS[0].zMax - BAYS[0].zMin);
      // Bay 2: West side + corridor slab, East side stair opening
      pushBox(pos, norm, uvs, (X_MIN + X_CORR_MAX) / 2, slabY, (BAYS[1].zMin + BAYS[1].zMax) / 2, X_CORR_MAX - X_MIN, SLAB_THICKNESS, BAYS[1].zMax - BAYS[1].zMin);
      pushBox(pos, norm, uvs, (X_CORR_MAX + X_MAX) / 2, slabY, -10.0, X_MAX - X_CORR_MAX, SLAB_THICKNESS, 3.3); // partial east slab in Bay 2
      // Bay 3 slab
      pushBox(pos, norm, uvs, centerX, slabY, (BAYS[2].zMin + BAYS[2].zMax) / 2, buildingWidth, SLAB_THICKNESS, BAYS[2].zMax - BAYS[2].zMin);
      // Bay 4: West side + corridor slab, East side stair opening
      pushBox(pos, norm, uvs, (X_MIN + X_CORR_MAX) / 2, slabY, (BAYS[3].zMin + BAYS[3].zMax) / 2, X_CORR_MAX - X_MIN, SLAB_THICKNESS, BAYS[3].zMax - BAYS[3].zMin);
      pushBox(pos, norm, uvs, (X_CORR_MAX + X_MAX) / 2, slabY, -21.0, X_MAX - X_CORR_MAX, SLAB_THICKNESS, 3.0); // partial east slab in Bay 4
      // Bay 5 slab
      pushBox(pos, norm, uvs, centerX, slabY, (BAYS[4].zMin + BAYS[4].zMax) / 2, buildingWidth, SLAB_THICKNESS, BAYS[4].zMax - BAYS[4].zMin);
    } else {
      // Roof slab (continuous, with Stair A penthouse opening)
      pushBox(pos, norm, uvs, centerX, slabY, centerZ, buildingWidth, SLAB_THICKNESS, buildingLength);
    }
  }

  // -------------------------------------------------------------------------
  // C. STRUCTURAL COLUMNS (400mm x 400mm RC Grid)
  // -------------------------------------------------------------------------
  // 6 transverse column lines across Z: Z = 4.25, -3.70, -11.65, -19.60, -27.55, -35.50
  // 3 longitudinal lines across X: X = 2.20 (West), X = 7.00 (Center Corridor), X = 11.80 (East)
  const zLines = [4.10, -3.70, -11.65, -19.60, -27.55, -35.35];
  const xLines = [X_MIN + 0.20, X_CORR_MIN - 0.20, X_CORR_MAX + 0.20, X_MAX - 0.20];

  for (const z of zLines) {
    for (const x of xLines) {
      // From 1F (or basement where applicable) to Roof
      const colBaseY = z < -7.50 ? Y_BASEMENT : Y_1F;
      const colHeight = Y_ROOF - colBaseY;
      pushBox(pos, norm, uvs, x, colBaseY + colHeight / 2, z, 0.40, colHeight, 0.40);
    }
  }

  // -------------------------------------------------------------------------
  // D. EXTERIOR FACADE WALLS & WINDOW APERTURES
  // -------------------------------------------------------------------------
  // Each residential story is 2.85m tall.
  const floorLevels = [Y_1F, Y_2F, Y_3F, Y_4F];

  for (let fl = 0; fl < 4; fl++) {
    const fy = floorLevels[fl];
    const wallH = FLOOR_HEIGHT - SLAB_THICKNESS;
    const midWallY = fy + wallH / 2;

    // --- SOUTH FACADE (Z = 4.25) ---
    if (fl === 0) {
      // 1F South: Grand South Entrance Portal (Doorway at X in [5.80, 8.20])
      pushBox(pos, norm, uvs, (X_MIN + 5.80) / 2, midWallY, Z_MAX - 0.15, 5.80 - X_MIN, wallH, 0.30);
      pushBox(pos, norm, uvs, (8.20 + X_MAX) / 2, midWallY, Z_MAX - 0.15, X_MAX - 8.20, wallH, 0.30);
      pushBox(pos, norm, uvs, centerX, fy + 2.50, Z_MAX - 0.15, 2.40, 0.50, 0.30); // portal lintel
    } else {
      // 2F, 3F, 4F South: Symmetrical residential windows
      pushBox(pos, norm, uvs, (X_MIN + 4.5) / 2, midWallY, Z_MAX - 0.15, 4.5 - X_MIN, wallH, 0.30);
      pushBox(pos, norm, uvs, (9.5 + X_MAX) / 2, midWallY, Z_MAX - 0.15, X_MAX - 9.5, wallH, 0.30);
      pushBox(pos, norm, uvs, centerX, midWallY, Z_MAX - 0.15, 2.60, wallH, 0.30); // central pier
      // Spandrels below/above windows
      pushBox(pos, norm, uvs, 5.75, fy + 0.45, Z_MAX - 0.15, 2.50, 0.90, 0.30);
      pushBox(pos, norm, uvs, 5.75, fy + 2.40, Z_MAX - 0.15, 2.50, 0.50, 0.30);
      pushBox(pos, norm, uvs, 8.25, fy + 0.45, Z_MAX - 0.15, 2.50, 0.90, 0.30);
      pushBox(pos, norm, uvs, 8.25, fy + 2.40, Z_MAX - 0.15, 2.50, 0.50, 0.30);
    }

    // --- NORTH FACADE (Z = -35.50) ---
    // Facing Block 2 passage: Kitchen/bathroom service windows and northern bedrooms
    pushBox(pos, norm, uvs, (X_MIN + 4.5) / 2, midWallY, Z_MIN + 0.15, 4.5 - X_MIN, wallH, 0.30);
    pushBox(pos, norm, uvs, (9.5 + X_MAX) / 2, midWallY, Z_MIN + 0.15, X_MAX - 9.5, wallH, 0.30);
    pushBox(pos, norm, uvs, centerX, midWallY, Z_MIN + 0.15, 2.60, wallH, 0.30);
    pushBox(pos, norm, uvs, 5.75, fy + 0.45, Z_MIN + 0.15, 2.50, 0.90, 0.30);
    pushBox(pos, norm, uvs, 5.75, fy + 2.40, Z_MIN + 0.15, 2.50, 0.50, 0.30);
    pushBox(pos, norm, uvs, 8.25, fy + 0.45, Z_MIN + 0.15, 2.50, 0.90, 0.30);
    pushBox(pos, norm, uvs, 8.25, fy + 2.40, Z_MIN + 0.15, 2.50, 0.50, 0.30);

    // --- WEST FACADE (X = 2.00) ---
    // Facing the western sea & cliff: Kitchen & bathroom service windows and bedroom windows
    for (const bay of BAYS) {
      const bzCenter = (bay.zMin + bay.zMax) / 2;
      const bzLen = bay.zMax - bay.zMin;
      // Pier walls and spandrels
      pushBox(pos, norm, uvs, X_MIN + 0.15, midWallY, bay.zMax - 0.8, 0.30, wallH, 1.6);
      pushBox(pos, norm, uvs, X_MIN + 0.15, midWallY, bay.zMin + 0.8, 0.30, wallH, 1.6);
      pushBox(pos, norm, uvs, X_MIN + 0.15, midWallY, bzCenter, 0.30, wallH, 1.4);
      // Window spandrels (under/over)
      const winZ1 = (bay.zMax - 0.8 + bzCenter) / 2;
      const winZ2 = (bzCenter + bay.zMin + 0.8) / 2;
      const winW = (bzLen - 4.6) / 2;
      pushBox(pos, norm, uvs, X_MIN + 0.15, fy + 0.50, winZ1, 0.30, 1.00, winW);
      pushBox(pos, norm, uvs, X_MIN + 0.15, fy + 2.35, winZ1, 0.30, 0.60, winW);
      pushBox(pos, norm, uvs, X_MIN + 0.15, fy + 0.50, winZ2, 0.30, 1.00, winW);
      pushBox(pos, norm, uvs, X_MIN + 0.15, fy + 2.35, winZ2, 0.30, 0.60, winW);
    }

    // --- EAST FACADE (X = 12.00) ---
    // Facing the east cliff / sea view: Cantilevered balconies and sliding access doors
    for (const bay of BAYS) {
      const bzCenter = (bay.zMin + bay.zMax) / 2;
      const bzLen = bay.zMax - bay.zMin;

      if (bay.hasStair) {
        // Stairwell window bay: tall industrial concrete louvers and landing windows
        pushBox(pos, norm, uvs, X_MAX - 0.15, midWallY, bay.zMax - 0.6, 0.30, wallH, 1.2);
        pushBox(pos, norm, uvs, X_MAX - 0.15, midWallY, bay.zMin + 0.6, 0.30, wallH, 1.2);
        pushBox(pos, norm, uvs, X_MAX - 0.15, fy + 0.40, bzCenter, 0.30, 0.80, bzLen - 2.4);
        pushBox(pos, norm, uvs, X_MAX - 0.15, fy + 2.45, bzCenter, 0.30, 0.40, bzLen - 2.4);
      } else {
        // Residential balcony access: pier walls + doorway openings to cantilevered balconies
        pushBox(pos, norm, uvs, X_MAX - 0.15, midWallY, bay.zMax - 0.8, 0.30, wallH, 1.6);
        pushBox(pos, norm, uvs, X_MAX - 0.15, midWallY, bay.zMin + 0.8, 0.30, wallH, 1.6);
        pushBox(pos, norm, uvs, X_MAX - 0.15, midWallY, bzCenter, 0.30, wallH, 1.5);
        // Balcony door thresholds and lintels
        const doorZ1 = (bay.zMax - 0.8 + bzCenter) / 2;
        const doorZ2 = (bzCenter + bay.zMin + 0.8) / 2;
        const doorW = (bzLen - 4.7) / 2;
        pushBox(pos, norm, uvs, X_MAX - 0.15, fy + 0.10, doorZ1, 0.30, 0.20, doorW); // threshold
        pushBox(pos, norm, uvs, X_MAX - 0.15, fy + 2.40, doorZ1, 0.30, 0.50, doorW); // lintel
        pushBox(pos, norm, uvs, X_MAX - 0.15, fy + 0.10, doorZ2, 0.30, 0.20, doorW);
        pushBox(pos, norm, uvs, X_MAX - 0.15, fy + 2.40, doorZ2, 0.30, 0.50, doorW);
      }
    }
  }

  // -------------------------------------------------------------------------
  // E. REINFORCED CONCRETE CANTILEVERED BALCONIES (East Elevation)
  // -------------------------------------------------------------------------
  // In bays without stairwells (Bays 1, 3, 5) and partial Bay 2/4
  for (let fl = 0; fl < 4; fl++) {
    const fy = floorLevels[fl];
    for (const bay of BAYS) {
      if (!bay.hasStair) {
        const balZCenter = (bay.zMin + bay.zMax) / 2;
        const balZLen = bay.zMax - bay.zMin - 0.6; // 7.35m length
        // Balcony cantilevered floor slab (1.2m depth, X in [12.0, 13.2])
        pushBox(pos, norm, uvs, 12.60, fy - 0.08, balZCenter, 1.20, 0.16, balZLen);
        // Solid concrete outer parapet wall (1.0m height)
        pushBox(pos, norm, uvs, 13.15, fy + 0.45, balZCenter, 0.12, 0.90, balZLen);
        // End parapet returns
        pushBox(pos, norm, uvs, 12.60, fy + 0.45, bay.zMax - 0.3, 1.10, 0.90, 0.12);
        pushBox(pos, norm, uvs, 12.60, fy + 0.45, bay.zMin + 0.3, 1.10, 0.90, 0.12);
        // Drainage scupper blocks
        pushBox(pos, norm, uvs, 13.25, fy + 0.05, balZCenter - 2.0, 0.15, 0.08, 0.25);
        pushBox(pos, norm, uvs, 13.25, fy + 0.05, balZCenter + 2.0, 0.15, 0.08, 0.25);
      }
    }
  }

  // -------------------------------------------------------------------------
  // F. GRAND SOUTH ENTRANCE PORTICO (Hisashi Canopy & Columns)
  // -------------------------------------------------------------------------
  const porticoX = centerX;
  const porticoY = Y_1F;
  const porticoZ = Z_MAX;

  // Projecting reinforced-concrete entrance canopy (hisashi) at y = 30.75m
  pushBox(pos, norm, uvs, porticoX, porticoY + 3.15, porticoZ + 1.05, 4.20, 0.24, 2.10);
  pushBox(pos, norm, uvs, porticoX, porticoY + 3.28, porticoZ + 1.05, 4.30, 0.06, 2.20); // coping

  // Two monumental square concrete columns flanking the grand approach
  pushBox(pos, norm, uvs, 5.35, porticoY + 1.55, porticoZ + 1.85, 0.36, 3.10, 0.36);
  pushBox(pos, norm, uvs, 8.65, porticoY + 1.55, porticoZ + 1.85, 0.36, 3.10, 0.36);
  // Column foundation plinths
  pushBox(pos, norm, uvs, 5.35, porticoY + 0.20, porticoZ + 1.85, 0.48, 0.40, 0.48);
  pushBox(pos, norm, uvs, 8.65, porticoY + 0.20, porticoZ + 1.85, 0.48, 0.40, 0.48);

  // Stepped threshold entrance stairs (3 broad concrete risers)
  pushBox(pos, norm, uvs, porticoX, porticoY + 0.04, porticoZ + 0.45, 3.40, 0.10, 1.10);
  pushBox(pos, norm, uvs, porticoX, porticoY - 0.08, porticoZ + 0.95, 3.80, 0.16, 0.90);
  pushBox(pos, norm, uvs, porticoX, porticoY - 0.22, porticoZ + 1.45, 4.20, 0.16, 0.90);

  // -------------------------------------------------------------------------
  // G. CONCRETE DOG-LEG STAIRWELLS (Stair A and Stair B)
  // -------------------------------------------------------------------------
  // STAIR A (Bay 2: X in [7.70, 11.70], Z in [-7.65, -4.00])
  // Connects 1F -> 2F -> 3F -> 4F -> Roof Penthouse
  const stAX0 = 8.00;
  const stAX1 = 9.70;
  const stAX2 = 11.40;
  const stAZ0 = -4.20;
  const stAZ1 = -7.40;

  for (let fl = 0; fl < 4; fl++) {
    const y0 = floorLevels[fl];
    const yMid = y0 + FLOOR_HEIGHT / 2;
    const y1 = y0 + FLOOR_HEIGHT;

    // Flight 1: Ascend south to north (stAX0 to stAX1)
    pushStairFlight(pos, norm, uvs, stAX0, stAX1, stAZ0, stAZ1, y0, yMid, 8);

    // Mid-landing at north end of stairwell
    pushBox(pos, norm, uvs, (stAX0 + stAX2) / 2, yMid - 0.08, stAZ1 - 0.55, stAX2 - stAX0, 0.16, 1.10);

    // Flight 2: Ascend north to south (stAX1 to stAX2)
    pushStairFlight(pos, norm, uvs, stAX1, stAX2, stAZ1, stAZ0, yMid, y1, 8);

    // Floor-landing at south end
    pushBox(pos, norm, uvs, (stAX0 + stAX2) / 2, y1 - 0.08, stAZ0 + 0.55, stAX2 - stAX0, 0.16, 1.10);
  }

  // STAIR B (Bay 4: X in [7.70, 11.70], Z in [-27.20, -23.55])
  // Connects Semi-Basement (y=24.80) -> 1F -> 2F -> 3F -> 4F
  const stBX0 = 8.00;
  const stBX1 = 9.70;
  const stBX2 = 11.40;
  const stBZ0 = -23.75;
  const stBZ1 = -27.00;

  // Semi-basement to 1F flight:
  const bsH = Y_1F - Y_BASEMENT; // 2.80m
  pushStairFlight(pos, norm, uvs, stBX0, stBX1, stBZ0, stBZ1, Y_BASEMENT, Y_BASEMENT + bsH / 2, 8);
  pushBox(pos, norm, uvs, (stBX0 + stBX2) / 2, Y_BASEMENT + bsH / 2 - 0.08, stBZ1 - 0.55, stBX2 - stBX0, 0.16, 1.10);
  pushStairFlight(pos, norm, uvs, stBX1, stBX2, stBZ1, stBZ0, Y_BASEMENT + bsH / 2, Y_1F, 8);
  pushBox(pos, norm, uvs, (stBX0 + stBX2) / 2, Y_1F - 0.08, stBZ0 + 0.55, stBX2 - stBX0, 0.16, 1.10);

  // 1F -> 4F flights for Stair B
  for (let fl = 0; fl < 3; fl++) {
    const y0 = floorLevels[fl];
    const yMid = y0 + FLOOR_HEIGHT / 2;
    const y1 = y0 + FLOOR_HEIGHT;

    pushStairFlight(pos, norm, uvs, stBX0, stBX1, stBZ0, stBZ1, y0, yMid, 8);
    pushBox(pos, norm, uvs, (stBX0 + stBX2) / 2, yMid - 0.08, stBZ1 - 0.55, stBX2 - stBX0, 0.16, 1.10);
    pushStairFlight(pos, norm, uvs, stBX1, stBX2, stBZ1, stBZ0, yMid, y1, 8);
    pushBox(pos, norm, uvs, (stBX0 + stBX2) / 2, y1 - 0.08, stBZ0 + 0.55, stBX2 - stBX0, 0.16, 1.10);
  }

  // -------------------------------------------------------------------------
  // H. ROOF PARAPET & PENTHOUSE BULKHEAD
  // -------------------------------------------------------------------------
  // Concrete perimeter roof parapet (1.0m height along roof edge)
  pushBox(pos, norm, uvs, centerX, Y_ROOF + 0.50, Z_MAX - 0.15, buildingWidth, 1.00, 0.30); // South
  pushBox(pos, norm, uvs, centerX, Y_ROOF + 0.50, Z_MIN + 0.15, buildingWidth, 1.00, 0.30); // North
  pushBox(pos, norm, uvs, X_MIN + 0.15, Y_ROOF + 0.50, centerZ, 0.30, 1.00, buildingLength); // West
  pushBox(pos, norm, uvs, X_MAX - 0.15, Y_ROOF + 0.50, centerZ, 0.30, 1.00, buildingLength); // East

  // Parapet coping course
  pushBox(pos, norm, uvs, centerX, Y_PARAPET + 0.05, Z_MAX - 0.15, buildingWidth + 0.10, 0.10, 0.38);
  pushBox(pos, norm, uvs, centerX, Y_PARAPET + 0.05, Z_MIN + 0.15, buildingWidth + 0.10, 0.10, 0.38);
  pushBox(pos, norm, uvs, X_MIN + 0.15, Y_PARAPET + 0.05, centerZ, 0.38, 0.10, buildingLength + 0.10);
  pushBox(pos, norm, uvs, X_MAX - 0.15, Y_PARAPET + 0.05, centerZ, 0.38, 0.10, buildingLength + 0.10);

  // Roof Stair Penthouse Bulkhead (階段室塔屋 over Stair A: X in [7.7, 11.7], Z in [-7.65, -3.70])
  const phMidX = (7.70 + X_MAX) / 2;
  const phMidZ = (-7.65 + -3.70) / 2;
  const phW = X_MAX - 7.70;
  const phL = 3.95;
  const phH = Y_PENTHOUSE - Y_ROOF; // 2.50m
  // Penthouse walls & roof
  pushBox(pos, norm, uvs, phMidX, Y_ROOF + phH / 2, -3.70, phW, phH, 0.25);
  pushBox(pos, norm, uvs, phMidX, Y_ROOF + phH / 2, -7.65, phW, phH, 0.25);
  pushBox(pos, norm, uvs, 7.70, Y_ROOF + phH / 2, phMidZ, 0.25, phH, phL);
  pushBox(pos, norm, uvs, X_MAX - 0.15, Y_ROOF + phH / 2, phMidZ, 0.25, phH, phL);
  pushBox(pos, norm, uvs, phMidX, Y_PENTHOUSE + 0.10, phMidZ, phW + 0.40, 0.20, phL + 0.40);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 2. STEEL & METAL DETAILS GEOMETRY
 * Balcony railings, stair handrails, exposed corroded rebar cages,
 * water/drain plumbing risers, entrance chimes, and window frames.
 */
export function createBlock3SteelGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  const floorLevels = [Y_1F, Y_2F, Y_3F, Y_4F];

  // -------------------------------------------------------------------------
  // A. BALCONY METAL HANDRAILS & STANCHIONS (East Facade)
  // -------------------------------------------------------------------------
  for (let fl = 0; fl < 4; fl++) {
    const fy = floorLevels[fl];
    for (const bay of BAYS) {
      if (!bay.hasStair) {
        const balZLen = bay.zMax - bay.zMin - 0.6;
        const balZCenter = (bay.zMin + bay.zMax) / 2;
        // Top tubular brass/steel rail above concrete parapet
        pushBox(pos, norm, uvs, 13.15, fy + 0.95, balZCenter, 0.05, 0.05, balZLen);
        // Vertical stanchions
        for (let sz = bay.zMin + 0.6; sz <= bay.zMax - 0.6; sz += 1.4) {
          pushBox(pos, norm, uvs, 13.15, fy + 0.65, sz, 0.04, 0.60, 0.04);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // B. STAIRWELL HANDRAILS & PIPE BALUSTRADES
  // -------------------------------------------------------------------------
  // Pipe handrails along Stair A and Stair B
  for (let fl = 0; fl < 4; fl++) {
    const y0 = floorLevels[fl];
    const yMid = y0 + FLOOR_HEIGHT / 2;
    const y1 = y0 + FLOOR_HEIGHT;

    // Stair A central handrail pipe
    pushBox(pos, norm, uvs, 9.70, y0 + 1.25, -5.80, 0.04, 0.85, 2.80);
    pushBox(pos, norm, uvs, 9.70, yMid + 1.25, -5.80, 0.04, 0.85, 2.80);

    // Stair B central handrail pipe
    if (fl < 3) {
      pushBox(pos, norm, uvs, 9.70, y0 + 1.25, -25.35, 0.04, 0.85, 2.80);
      pushBox(pos, norm, uvs, 9.70, yMid + 1.25, -25.35, 0.04, 0.85, 2.80);
    }
  }

  // -------------------------------------------------------------------------
  // C. PLUMBING RISERS: SEAWATER & FRESHWATER SUPPLY PIPES & DRAIN STACKS
  // -------------------------------------------------------------------------
  // Heavy cast-iron drainage and water pipes running up the West exterior wall
  // (servicing all 20 private bathrooms and kitchens!)
  for (const bay of BAYS) {
    const pipeZ = bay.zMin + 2.2;
    // 150mm vertical drain stack from basement (or 1F) to roof
    pushBox(pos, norm, uvs, X_MIN - 0.12, (Y_BASEMENT + Y_ROOF) / 2, pipeZ, 0.15, Y_ROOF - Y_BASEMENT, 0.15);
    // Twin 50mm freshwater supply pipes
    pushBox(pos, norm, uvs, X_MIN - 0.12, (Y_BASEMENT + Y_ROOF) / 2, pipeZ + 0.35, 0.06, Y_ROOF - Y_BASEMENT, 0.06);
    pushBox(pos, norm, uvs, X_MIN - 0.12, (Y_BASEMENT + Y_ROOF) / 2, pipeZ - 0.35, 0.06, Y_ROOF - Y_BASEMENT, 0.06);

    // Pipe wall brackets at each floor level
    for (let fl = 0; fl < 4; fl++) {
      pushBox(pos, norm, uvs, X_MIN - 0.06, floorLevels[fl] + 0.8, pipeZ, 0.14, 0.04, 0.90);
    }
  }

  // -------------------------------------------------------------------------
  // D. EXPOSED CORRODED 1950s ROUND REBAR CAGES (Circa-2013 Deterioration)
  // -------------------------------------------------------------------------
  // Spalled corners of roof slab (Z = -35.5, Z = 4.25, X = 12.0)
  for (let r = 0; r < 8; r++) {
    const rx = 12.00 - (r % 3) * 0.08;
    const rz = 4.10 - Math.floor(r / 3) * 0.25;
    pushBox(pos, norm, uvs, rx, Y_ROOF + 0.05, rz, 0.018, 0.018, 0.40);
  }
  for (let r = 0; r < 10; r++) {
    const rz = -35.40 + (r % 4) * 0.20;
    pushBox(pos, norm, uvs, 2.10, Y_ROOF + 0.05, rz, 0.40, 0.018, 0.018);
  }

  // -------------------------------------------------------------------------
  // E. ENTRANCE HARDWARE, TELEPHONE WIRING JUNCTION & DOOR CHIMES
  // -------------------------------------------------------------------------
  // South Portico brass/iron exterior bulkhead lamp fixture
  pushBox(pos, norm, uvs, X_CENTER, Y_1F + 2.95, Z_MAX + 1.95, 0.18, 0.20, 0.18);

  // 20 door chimes (one mounted beside each apartment door along central corridor)
  for (let fl = 0; fl < 4; fl++) {
    const fy = floorLevels[fl];
    for (const bay of BAYS) {
      const bz = (bay.zMin + bay.zMax) / 2;
      // Chime housing fixture on corridor wall
      pushBox(pos, norm, uvs, X_CORR_MIN + 0.05, fy + 1.65, bz + 0.45, 0.08, 0.14, 0.10);
      // Telephone wiring junction conduit box
      pushBox(pos, norm, uvs, X_CORR_MIN + 0.05, fy + 2.10, bz + 0.45, 0.06, 0.10, 0.08);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 3. INTERIOR DOMESTIC ARCHITECTURE & APARTMENT FITTINGS
 * All 20 apartments modeled with:
 * - Genkan entry with raised wooden kamachi and shoe closets (getabako).
 * - Private en-suite bathrooms (内風呂): deep soaking tubs, tiled wash floors, drains, faucets.
 * - Flush toilets (水洗トイレ): squat fixtures, wash basins.
 * - Mid-century dining-kitchens (DK): stainless/cast sink counters, cabinetry, hearth platforms.
 * - Japanese Tatami Rooms: Tatami mats with borders, tokonoma alcoves, built-in oshiire closets.
 * - Interior sliding fusuma/shoji partition tracks and doorframes.
 * - Semi-basement: 10 tenant storage locker compartments, pump manifolds, electrical panels.
 */
export function createBlock3InteriorGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  const floorLevels = [Y_1F, Y_2F, Y_3F, Y_4F];

  // Iterate across all 4 residential floors and all 5 bays = EXACTLY 20 APARTMENTS!
  for (let fl = 0; fl < 4; fl++) {
    const fy = floorLevels[fl];
    const unitFloorNum = fl + 1;

    for (let bi = 0; bi < BAYS.length; bi++) {
      const bay = BAYS[bi];
      const unitNum = unitFloorNum * 100 + (bi + 1); // e.g. 101, 102, 103, 104, 105; 201..; 301..; 401..
      const bzMin = bay.zMin;
      const bzMax = bay.zMax;
      const bzCenter = (bzMin + bzMax) / 2;

      // -----------------------------------------------------------------------
      // A. GENKAN ENTRANCE VESTIBULE & SHOE CABINET (GETABAKO)
      // -----------------------------------------------------------------------
      const genkanZ = bzCenter + 0.60;
      // Raised wooden entrance step (kamachi): 15cm rise from concrete threshold to finished tatami floor
      pushBox(pos, norm, uvs, X_CORR_MIN - 0.40, fy + 0.08, genkanZ, 0.80, 0.16, 1.20);
      // Traditional cedar getabako (shoe storage cupboard)
      pushBox(pos, norm, uvs, X_CORR_MIN - 0.75, fy + 0.55, genkanZ + 0.55, 0.40, 0.90, 0.65);
      pushBox(pos, norm, uvs, X_CORR_MIN - 0.75, fy + 1.05, genkanZ + 0.55, 0.42, 0.04, 0.67); // top shelf

      // Corridor partition wall with apartment entrance doorframe
      pushBox(pos, norm, uvs, X_CORR_MIN, fy + 1.25, bzMax - 0.8, 0.15, FLOOR_HEIGHT - SLAB_THICKNESS, 1.6);
      pushBox(pos, norm, uvs, X_CORR_MIN, fy + 1.25, bzMin + 0.8, 0.15, FLOOR_HEIGHT - SLAB_THICKNESS, 1.6);
      pushBox(pos, norm, uvs, X_CORR_MIN, fy + 2.30, genkanZ, 0.15, 0.50, 1.20); // door lintel

      // -----------------------------------------------------------------------
      // B. PRIVATE EN-SUITE BATHROOM (OFURO / 内風呂)
      // Defining historical feature of Block 3 executive housing!
      // Dedicated wet room on West side: X in [2.30, 4.10], Z in [bzMax-2.2, bzMax-0.3]
      // -----------------------------------------------------------------------
      const bathX = 3.20;
      const bathZ = bzMax - 1.25;
      const bathW = 1.80;
      const bathL = 1.90;

      // Bathroom perimeter partition walls
      pushBox(pos, norm, uvs, bathX, fy + 1.25, bzMax - 0.15, bathW, 2.50, 0.12); // north wall
      pushBox(pos, norm, uvs, bathX, fy + 1.25, bzMax - 2.20, bathW, 2.50, 0.12); // south wall
      pushBox(pos, norm, uvs, 4.10, fy + 1.25, bathZ, 0.12, 2.50, bathL); // east partition

      // Water-resistant tiled wash floor plinth (10cm raised waterproof tray)
      pushBox(pos, norm, uvs, bathX, fy + 0.05, bathZ, bathW - 0.10, 0.10, bathL - 0.10);

      // Deep Japanese Soaking Bathtub (木製またはホーロー・人研ぎ風呂桶):
      // Dimensions: 1.05m length, 0.75m width, 0.65m depth
      const tubX = 2.80;
      const tubZ = bzMax - 0.75;
      // Tub outer shell
      pushBox(pos, norm, uvs, tubX, fy + 0.35, tubZ, 0.75, 0.65, 1.05);
      // Tub interior rim
      pushBox(pos, norm, uvs, tubX, fy + 0.68, tubZ, 0.79, 0.04, 1.09);

      // Cast-brass water mixing faucet & overflow drain fixture
      pushBox(pos, norm, uvs, tubX - 0.35, fy + 0.72, tubZ, 0.12, 0.08, 0.18);
      // Floor drain scupper plate in wash area
      pushBox(pos, norm, uvs, 3.65, fy + 0.11, bzMax - 1.70, 0.16, 0.02, 0.16);
      // Traditional wooden washing stool (furo-oke / yuoke)
      pushBox(pos, norm, uvs, 3.65, fy + 0.22, bzMax - 1.40, 0.30, 0.24, 0.22);

      // -----------------------------------------------------------------------
      // C. PRIVATE FLUSH TOILET (BENJO / 水洗トイレ)
      // Dedicated water closet adjacent to bathroom
      // -----------------------------------------------------------------------
      const toiletX = 4.80;
      const toiletZ = bzMax - 0.85;
      // Partition walls
      pushBox(pos, norm, uvs, toiletX, fy + 1.25, bzMax - 0.15, 1.20, 2.50, 0.12);
      pushBox(pos, norm, uvs, toiletX, fy + 1.25, bzMax - 1.55, 1.20, 2.50, 0.12);
      pushBox(pos, norm, uvs, 5.40, fy + 1.25, toiletZ, 0.12, 2.50, 1.40);
      // Porcelain Japanese squat flush toilet fixture
      pushBox(pos, norm, uvs, toiletX, fy + 0.12, toiletZ, 0.35, 0.22, 0.65);
      // Flush pipe riser & wall-mounted porcelain hand-wash basin
      pushBox(pos, norm, uvs, toiletX, fy + 0.85, toiletZ - 0.60, 0.32, 0.20, 0.25);

      // -----------------------------------------------------------------------
      // D. MID-CENTURY DINING-KITCHEN (DK)
      // Generous kitchen space on West side: X in [2.30, 6.30], Z in [bzCenter-1.5, bzCenter+1.2]
      // -----------------------------------------------------------------------
      const kitchZ = bzCenter - 0.20;
      // Sink counter unit against West exterior wall
      pushBox(pos, norm, uvs, X_MIN + 0.60, fy + 0.42, kitchZ, 0.65, 0.84, 1.80);
      // Stainless/ceramic sink basin cutout rim
      pushBox(pos, norm, uvs, X_MIN + 0.60, fy + 0.86, kitchZ + 0.35, 0.67, 0.04, 0.70);
      // Goose-neck chrome water tap
      pushBox(pos, norm, uvs, X_MIN + 0.35, fy + 0.98, kitchZ + 0.35, 0.06, 0.22, 0.06);
      // Stove hearth cooking platform with firebrick trim
      pushBox(pos, norm, uvs, X_MIN + 0.60, fy + 0.32, kitchZ - 1.15, 0.65, 0.64, 0.85);
      // Upper hanging wooden cupboard cabinets
      pushBox(pos, norm, uvs, X_MIN + 0.45, fy + 1.85, kitchZ, 0.40, 0.60, 1.80);

      // -----------------------------------------------------------------------
      // E. JAPANESE TATAMI ROOMS (WASHITSU) & BUILT-IN OSHIIRE CLOSETS
      // -----------------------------------------------------------------------
      // Master Tatami Living Room (East side: X in [7.70, 11.70], Z in [bzMin+0.3, bzCenter+0.5])
      // In bays without stairwells, or on the available east space
      if (!bay.hasStair) {
        const washEastZCenter = (bzMin + bzCenter) / 2;
        const washEastZLen = bzCenter - bzMin;

        // Tatami floor plinth (raised 5cm wooden subfloor framing)
        pushBox(pos, norm, uvs, 9.70, fy + 0.03, washEastZCenter, 3.80, 0.06, washEastZLen - 0.3);

        // Dark cloth border tatami mats (individual mat segments: 1.8m x 0.9m standard)
        for (let mz = bzMin + 0.7; mz <= bzCenter - 0.7; mz += 1.8) {
          pushBox(pos, norm, uvs, 8.70, fy + 0.06, mz, 1.70, 0.02, 0.85);
          pushBox(pos, norm, uvs, 10.60, fy + 0.06, mz, 1.70, 0.02, 0.85);
        }

        // Tokonoma decorative alcove (床の間) against North partition
        pushBox(pos, norm, uvs, 10.80, fy + 0.12, bzCenter + 0.20, 1.60, 0.18, 0.65); // raised dais
        pushBox(pos, norm, uvs, 10.00, fy + 1.25, bzCenter + 0.20, 0.12, 2.40, 0.12); // wooden tokobashira post

        // Built-in Oshiire closet (押入れ) for futon bedding storage
        pushBox(pos, norm, uvs, 8.60, fy + 1.25, bzMin + 0.35, 1.60, 2.50, 0.70);
        pushBox(pos, norm, uvs, 8.60, fy + 1.05, bzMin + 0.35, 1.60, 0.04, 0.68); // central futon shelf
      }

      // Secondary Tatami Bedroom (West side: X in [2.30, 6.30], Z in [bzMin+0.3, bzCenter-1.0])
      const washWestZCenter = (bzMin + bzCenter - 1.0) / 2;
      const washWestZLen = (bzCenter - 1.0) - bzMin;
      pushBox(pos, norm, uvs, 4.30, fy + 0.03, washWestZCenter, 3.80, 0.06, washWestZLen - 0.2);
      // Secondary bedroom oshiire closet
      pushBox(pos, norm, uvs, 5.75, fy + 1.25, bzMin + 0.35, 0.90, 2.50, 0.65);

      // Sliding fusuma door tracks and wooden lintels (kamoi/shikii)
      pushBox(pos, norm, uvs, 4.30, fy + 2.05, bzCenter - 1.0, 3.60, 0.10, 0.08); // overhead track
      pushBox(pos, norm, uvs, 4.30, fy + 0.04, bzCenter - 1.0, 3.60, 0.04, 0.08); // floor track
    }
  }

  // -------------------------------------------------------------------------
  // F. SEMI-BASEMENT INTERIORS (y = 24.80m)
  // Utility tier: Tenant storage lockers, pump manifolds, and electrical panels
  // -------------------------------------------------------------------------
  const bsFloorY = Y_BASEMENT;
  const bsZMin = -35.50;
  const bsZMax = -7.50;

  // Central corridor dividing semi-basement
  pushBox(pos, norm, uvs, X_CENTER, bsFloorY + 1.30, (bsZMin + bsZMax) / 2, 0.15, 2.60, bsZMax - bsZMin);

  // 10 Tenant Storage Locker Cubicles (West side: X in [2.30, 6.20])
  for (let lz = bsZMin + 2.5; lz <= bsZMax - 2.5; lz += 2.6) {
    // Slatted timber locker walls
    pushBox(pos, norm, uvs, 4.25, bsFloorY + 1.20, lz, 3.70, 2.20, 0.06);
    // Storage shelving inside locker
    pushBox(pos, norm, uvs, 2.80, bsFloorY + 0.90, lz + 1.0, 0.80, 0.04, 1.80);
    pushBox(pos, norm, uvs, 2.80, bsFloorY + 1.50, lz + 1.0, 0.80, 0.04, 1.80);
  }

  // East side: Main Water Booster Pump Skid & Electrical Distribution Panels
  const pumpZ = -16.0;
  // Concrete pump foundation plinth
  pushBox(pos, norm, uvs, 9.50, bsFloorY + 0.25, pumpZ, 2.80, 0.50, 3.60);
  // Twin centrifugal motor bodies
  pushBox(pos, norm, uvs, 9.00, bsFloorY + 0.80, pumpZ - 0.8, 0.70, 0.60, 1.10);
  pushBox(pos, norm, uvs, 9.00, bsFloorY + 0.80, pumpZ + 0.8, 0.70, 0.60, 1.10);
  // Heavy cast-iron pump casings & suction headers
  pushBox(pos, norm, uvs, 10.20, bsFloorY + 0.80, pumpZ, 0.80, 0.80, 3.20);

  // Electrical distribution switchboard cabinets against East retaining wall
  const elecZ = -22.0;
  pushBox(pos, norm, uvs, 11.50, bsFloorY + 1.10, elecZ, 0.45, 1.80, 2.40);
  // Copper busbar and circuit breaker boxes
  pushBox(pos, norm, uvs, 11.40, bsFloorY + 1.40, elecZ, 0.10, 0.50, 2.10);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 4. DEBRIS & COLLAPSE ARTIFACTS (Circa-2013 Deterioration)
 * Concrete spalls, shattered balcony plaster lathe chunks,
 * broken roof gravel scree, and silt drifts.
 */
export function createBlock3DebrisGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  // Rubble scree heaps along the western cliff toe (X in [1.2, 2.2])
  for (let z = -34.0; z <= 2.0; z += 3.8) {
    const rx = 1.70 + Math.sin(z * 4.1) * 0.35;
    pushBox(pos, norm, uvs, rx, 27.20, z, 0.85, 0.35, 1.20);
    pushBox(pos, norm, uvs, rx + 0.2, 27.35, z + 0.4, 0.45, 0.25, 0.60);
  }

  // Spalled concrete chunks along balcony floors (East side)
  const floorLevels = [Y_1F, Y_2F, Y_3F, Y_4F];
  for (const fy of floorLevels) {
    pushBox(pos, norm, uvs, 12.65, fy + 0.08, -1.50, 0.35, 0.12, 0.45);
    pushBox(pos, norm, uvs, 12.55, fy + 0.06, -17.80, 0.40, 0.10, 0.35);
    pushBox(pos, norm, uvs, 12.75, fy + 0.08, -32.50, 0.30, 0.14, 0.50);
  }

  // Rooftop weathered scree and spalled parapet blocks
  for (let z = -32.0; z <= 2.0; z += 6.5) {
    pushBox(pos, norm, uvs, X_CENTER + Math.sin(z) * 2.5, Y_ROOF + 0.08, z, 0.60, 0.15, 0.80);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 5. VEGETATION GEOMETRY
 * Halophytic maritime brake ferns (Pteris vittata) and coastal moss
 * rooted in damp concrete foundation crevices, balconies, and rock joints.
 */
export function createBlock3VegetationGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  // Fern clusters in western foundation bedrock joints
  for (let z = -33.0; z <= 2.0; z += 5.2) {
    const fx = X_MIN - 0.15;
    const fy = 27.40 + Math.sin(z) * 0.2;
    // 3 crossed fern fronds
    pushBox(pos, norm, uvs, fx, fy + 0.25, z, 0.45, 0.50, 0.04);
    pushBox(pos, norm, uvs, fx, fy + 0.25, z, 0.04, 0.50, 0.45);
    pushBox(pos, norm, uvs, fx, fy + 0.25, z, 0.32, 0.50, 0.32);
  }

  // Fern clusters along weathered balcony corners
  const floorLevels = [Y_1F, Y_2F, Y_3F, Y_4F];
  for (const fy of floorLevels) {
    pushBox(pos, norm, uvs, 13.10, fy + 0.20, -3.50, 0.35, 0.38, 0.35);
    pushBox(pos, norm, uvs, 13.10, fy + 0.20, -19.40, 0.35, 0.38, 0.35);
    pushBox(pos, norm, uvs, 13.10, fy + 0.20, -35.20, 0.35, 0.38, 0.35);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}
