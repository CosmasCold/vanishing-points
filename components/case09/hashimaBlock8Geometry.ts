/**
 * hashimaBlock8Geometry.ts
 *
 * Dedicated AAA Architectural Reconstruction of Block 8:
 * Upper Ridge Housing & Ueburo Bathhouse (8号棟・上風呂・職員社宅 · 1919 Taisho 8).
 *
 * HISTORICAL ARCHITECTURE & SPECIFICATIONS:
 * - Built in 1919 atop Hashima's central residential hillside knoll (Datum y = 25.40m).
 * - Mixed reinforced-concrete and timber construction:
 *   - Lower tier: Reinforced concrete semi-basement / ground level housing the communal
 *     bathhouse "Ueburo" (上風呂) for upper-ridge residents.
 *   - Upper tier: 2 stories of Japanese wood-frame timber housing (木造) for staff and officials.
 *   - Central reinforced-concrete fire-separation wall (防火壁) rising vertically through the center.
 *   - Elevated wooden bridge spanning west across the rocky drop to Block 12's 2F.
 * - Circa-2013 Condition:
 *   - The upper timber residential stories have collapsed, leaving fractured vertical timber stumps,
 *     decayed timber sill plates (土台) in concrete pockets, broken floor joists, and fallen roof rafters.
 *   - The central reinforced-concrete firewall (防火壁) stands proudly as an iconic silhouette (to y ≈ 34.5m).
 *   - The lower RC bathhouse is structurally intact and fully traversable:
 *     - Men's bathing hall (男湯) with deep concrete soaking pool and rinse basin (上がり湯).
 *     - Women's bathing hall (女湯) with separate tub and changing facilities.
 *     - Wash stations with faucets (カラン) and floor drainage troughs.
 *     - Boiler piping manifold pit and flue chimney plinth.
 *     - Concrete and timber bridge abutment connecting toward Block 12.
 */

import * as THREE from "three";

// Coordinate boundaries in world space
// Footprint: X in [-13.80, -4.60], Z in [25.50, 42.00]
const X_MIN = -13.80;
const X_MAX = -4.60;
const X_CENTER = (X_MIN + X_MAX) / 2; // -9.20
const WIDTH = X_MAX - X_MIN; // 9.20m

const Z_MIN = 25.50;
const Z_MAX = 42.00;
const Z_CENTER = (Z_MIN + Z_MAX) / 2; // 33.75
const LENGTH = Z_MAX - Z_MIN; // 16.50m

// Vertical elevations
const Y_BATH_FLOOR = 25.40; // Ground slab datum of Ueburo bathhouse
const Y_BATH_CEILING = 28.70; // Top of lower RC frame / timber sill level (3.30m headroom)
const Y_FIREWALL_TOP = 34.50; // Peak of surviving central RC firewall
const Y_BRIDGE_FLOOR = 25.40; // Western bridge deck level spanning to Block 12

// Structural grid subdivisions
const Z_FIREWALL = 33.50; // Central firewall divider between Men's (South) and Women's (North)
const X_CORRIDOR = -6.60; // Internal passage dividing changing rooms from bathing halls

function pushBox(
  pos: number[],
  norm: number[],
  uvs: number[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const faces = [
    { n: [0, 0, 1], c: [cx, cy, cz + hz], u: [1, 0, 0], v: [0, 1, 0], s: [hx, hy] },
    { n: [0, 0, -1], c: [cx, cy, cz - hz], u: [-1, 0, 0], v: [0, 1, 0], s: [hx, hy] },
    { n: [1, 0, 0], c: [cx + hx, cy, cz], u: [0, 0, -1], v: [0, 1, 0], s: [hz, hy] },
    { n: [-1, 0, 0], c: [cx - hx, cy, cz], u: [0, 0, 1], v: [0, 1, 0], s: [hz, hy] },
    { n: [0, 1, 0], c: [cx, cy + hy, cz], u: [1, 0, 0], v: [0, 0, -1], s: [hx, hz] },
    { n: [0, -1, 0], c: [cx, cy - hy, cz], u: [1, 0, 0], v: [0, 0, 1], s: [hx, hz] },
  ];

  for (const f of faces) {
    const [nx, ny, nz] = f.n;
    const [ux, uy, uz] = f.u;
    const [vx, vy, vz] = f.v;
    const [sx, sy] = f.s;
    const [px, py, pz] = f.c;

    const p0 = [px - ux * sx - vx * sy, py - uy * sx - vy * sy, pz - uz * sx - vz * sy];
    const p1 = [px + ux * sx - vx * sy, py + uy * sx - vy * sy, pz + uz * sx - vz * sy];
    const p2 = [px + ux * sx + vx * sy, py + uy * sx + vy * sy, pz + uz * sx + vz * sy];
    const p3 = [px - ux * sx + vx * sy, py - uy * sx + vy * sy, pz - uz * sx + vz * sy];

    pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    for (let i = 0; i < 6; i++) norm.push(nx, ny, nz);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
}

/**
 * 1. REINFORCED CONCRETE STRUCTURAL FRAME & BATHHOUSE ARCHITECTURE
 * Monolithic retaining footings, columns, perimeter RC walls,
 * bathhouse soaking tubs, rinse basins, central firewall, and bridge pier.
 */
export function createBlock8ConcreteGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  // A. HEAVY STEPPED FOUNDATION & RETAINING WALLS (Hillside Integration)
  // Stepping down along western hillside cliff (dropping from y = 25.40 down to y = 21.00m)
  pushBox(pos, norm, uvs, X_MIN - 0.20, (21.00 + Y_BATH_FLOOR) / 2, Z_CENTER, 0.45, Y_BATH_FLOOR - 21.00, LENGTH + 0.60);
  // South hillside retaining wall
  pushBox(pos, norm, uvs, X_CENTER, (23.00 + Y_BATH_FLOOR) / 2, Z_MIN - 0.20, WIDTH + 0.60, Y_BATH_FLOOR - 23.00, 0.45);
  // East rock-bearing retaining foundation wall (abutting central spine knoll)
  pushBox(pos, norm, uvs, X_MAX + 0.20, (24.00 + Y_BATH_FLOOR + 1.50) / 2, Z_CENTER, 0.45, (Y_BATH_FLOOR + 1.50) - 24.00, LENGTH + 0.60);
  // North retaining footing
  pushBox(pos, norm, uvs, X_CENTER, (23.00 + Y_BATH_FLOOR) / 2, Z_MAX + 0.20, WIDTH + 0.60, Y_BATH_FLOOR - 23.00, 0.45);

  // B. MAIN BATHHOUSE SLAB & DRAINAGE GUTTERS (Y = 25.40m)
  // Thick reinforced-concrete base slab
  pushBox(pos, norm, uvs, X_CENTER, Y_BATH_FLOOR - 0.15, Z_CENTER, WIDTH, 0.30, LENGTH);

  // Perimeter concrete floor curbs and drainage trenches
  // West drainage gutter (15cm drop, 25cm width along west bathing halls)
  pushBox(pos, norm, uvs, X_MIN + 0.45, Y_BATH_FLOOR + 0.04, Z_CENTER, 0.10, 0.10, LENGTH - 0.60);
  // North-South drainage collector trough between changing rooms and baths
  pushBox(pos, norm, uvs, X_CORRIDOR + 0.15, Y_BATH_FLOOR + 0.04, Z_CENTER, 0.10, 0.10, LENGTH - 1.00);

  // C. LOWER PERIMETER REINFORCED-CONCRETE WALLS (Y = 25.40m to 28.70m)
  const wallH = Y_BATH_CEILING - Y_BATH_FLOOR; // 3.30m
  const wallMidY = Y_BATH_FLOOR + wallH / 2;

  // West Wall (with high steam-ventilation window apertures)
  // Window piers along X = X_MIN: 4 large window bays
  for (let z = Z_MIN + 1.5; z <= Z_MAX - 1.5; z += 3.8) {
    // Window sill below y = 26.80
    pushBox(pos, norm, uvs, X_MIN + 0.15, Y_BATH_FLOOR + 0.70, z, 0.30, 1.40, 2.20);
    // Window lintel above y = 28.10
    pushBox(pos, norm, uvs, X_MIN + 0.15, Y_BATH_FLOOR + 2.95, z, 0.30, 0.60, 2.20);
  }
  // Solid wall piers between windows
  for (let z = Z_MIN + 3.0; z <= Z_MAX - 2.0; z += 3.8) {
    pushBox(pos, norm, uvs, X_MIN + 0.15, wallMidY, z, 0.30, wallH, 1.60);
  }

  // East Wall (along spine promenade):
  // Main bathhouse entrance at Z in [29.5, 31.5] (open portal, no wall)
  // South of entrance (Z in [25.5, 29.5])
  pushBox(pos, norm, uvs, X_MAX - 0.15, wallMidY, (25.5 + 29.5) / 2, 0.30, wallH, 4.0);
  // North of entrance (Z in [31.5, 42.0])
  pushBox(pos, norm, uvs, X_MAX - 0.15, wallMidY, (31.5 + 42.0) / 2, 0.30, wallH, 10.5);
  // Entrance doorway lintel (above y = 27.80)
  pushBox(pos, norm, uvs, X_MAX - 0.15, Y_BATH_FLOOR + 2.80, 30.5, 0.30, 0.90, 2.0);

  // South Wall (Z = Z_MIN): solid retaining / exterior wall
  pushBox(pos, norm, uvs, X_CENTER, wallMidY, Z_MIN + 0.15, WIDTH, wallH, 0.30);

  // North Wall (Z = Z_MAX): solid wall with boiler flue opening
  pushBox(pos, norm, uvs, X_CENTER, wallMidY, Z_MAX - 0.15, WIDTH, wallH, 0.30);

  // D. PRIMARY STRUCTURAL REINFORCED-CONCRETE COLUMNS (400mm x 400mm)
  // Grid: 3 rows along X (West, Corridor, East), 5 bents along Z
  const colXs = [X_MIN + 0.20, X_CORRIDOR, X_MAX - 0.20];
  const colZs = [Z_MIN + 0.20, 29.50, Z_FIREWALL, 37.80, Z_MAX - 0.20];

  for (const cx of colXs) {
    for (const cz of colZs) {
      // Concrete column rising through bathhouse to upper timber sill level
      pushBox(pos, norm, uvs, cx, wallMidY, cz, 0.40, wallH, 0.40);
      // Heavy pedestal footings
      pushBox(pos, norm, uvs, cx, Y_BATH_FLOOR + 0.15, cz, 0.55, 0.30, 0.55);
    }
  }

  // Primary concrete tie-beams (girder ring) at Y_BATH_CEILING
  // Supporting former upper timber housing and retaining soil
  for (const cx of colXs) {
    pushBox(pos, norm, uvs, cx, Y_BATH_CEILING - 0.20, Z_CENTER, 0.40, 0.40, LENGTH);
  }
  for (const cz of colZs) {
    pushBox(pos, norm, uvs, X_CENTER, Y_BATH_CEILING - 0.20, cz, WIDTH, 0.40, 0.40);
  }

  // E. TOWERING REINFORCED-CONCRETE FIRE-SEPARATION WALL (防火壁)
  // Central dividing wall (Z = Z_FIREWALL = 33.50m)
  // Rose completely through the upper wooden structure to stop catastrophic conflagrations!
  // In 2013, stands proudly to y ≈ 34.50m with jagged fractured upper edges and beam pocket mortises.
  const fwH = Y_FIREWALL_TOP - Y_BATH_FLOOR; // 9.10m total height
  const fwMidY = Y_BATH_FLOOR + fwH / 2;
  const fwThick = 0.30;

  // Solid concrete core of firewall
  // West section (behind baths): X in [X_MIN, X_CORRIDOR - 0.8]
  pushBox(pos, norm, uvs, (X_MIN + X_CORRIDOR - 0.8) / 2, fwMidY, Z_FIREWALL, (X_CORRIDOR - 0.8) - X_MIN, fwH, fwThick);
  // East section (behind changing rooms): X in [X_CORRIDOR + 0.8, X_MAX]
  pushBox(pos, norm, uvs, (X_CORRIDOR + 0.8 + X_MAX) / 2, fwMidY, Z_FIREWALL, X_MAX - (X_CORRIDOR + 0.8), fwH, fwThick);
  // Connecting arch / upper bulkhead over corridor (clear doorway underneath at y = 25.40..27.80)
  pushBox(pos, norm, uvs, X_CORRIDOR, Y_BATH_FLOOR + 2.40 + (Y_FIREWALL_TOP - (Y_BATH_FLOOR + 2.40)) / 2, Z_FIREWALL, 1.60, Y_FIREWALL_TOP - (Y_BATH_FLOOR + 2.40), fwThick);

  // Jagged weathered parapet crest stones along top of firewall (y = 33.80..34.60)
  for (let x = X_MIN + 0.6; x <= X_MAX - 0.6; x += 1.4) {
    const jaggedH = 0.35 + ((Math.sin(x * 4.2) + 1) / 2) * 0.45;
    pushBox(pos, norm, uvs, x, Y_FIREWALL_TOP + jaggedH / 2, Z_FIREWALL, 1.10, jaggedH, fwThick + 0.06);
  }

  // Beam pocket mortises (ほぞ穴) cast into the firewall face at 2F (y=28.70) and 3F (y=31.85)
  // where the timber floor joists originally rested before collapsing
  for (let x = X_MIN + 1.2; x <= X_MAX - 1.2; x += 1.2) {
    if (Math.abs(x - X_CORRIDOR) < 0.7) continue;
    // 2F beam pocket trim
    pushBox(pos, norm, uvs, x, 28.70 + 0.12, Z_FIREWALL + 0.18, 0.22, 0.24, 0.08);
    pushBox(pos, norm, uvs, x, 28.70 + 0.12, Z_FIREWALL - 0.18, 0.22, 0.24, 0.08);
    // 3F beam pocket trim
    pushBox(pos, norm, uvs, x, 31.85 + 0.12, Z_FIREWALL + 0.18, 0.22, 0.24, 0.08);
    pushBox(pos, norm, uvs, x, 31.85 + 0.12, Z_FIREWALL - 0.18, 0.22, 0.24, 0.08);
  }

  // F. UEBURO COMMUNAL BATHHOUSE TUBS & BASINS (Centerpiece Architecture)
  // 1. MEN'S BATH (男湯 - South Half: X in [-13.2, -8.2], Z in [26.5, 32.5])
  // Deep communal soaking pool (主浴槽)
  const mTubX = -10.60;
  const mTubZ = 28.80;
  const mTubW = 3.60;
  const mTubL = 2.80;
  const mTubDepth = 0.75;
  const mWallT = 0.26;

  // Pool perimeter curbs (raised 35cm above finished wash floor)
  pushBox(pos, norm, uvs, mTubX, Y_BATH_FLOOR + 0.18, mTubZ + mTubL / 2, mTubW + mWallT * 2, 0.36, mWallT); // North curb
  pushBox(pos, norm, uvs, mTubX, Y_BATH_FLOOR + 0.18, mTubZ - mTubL / 2, mTubW + mWallT * 2, 0.36, mWallT); // South curb
  pushBox(pos, norm, uvs, mTubX - mTubW / 2, Y_BATH_FLOOR + 0.18, mTubZ, mWallT, 0.36, mTubL); // West curb
  pushBox(pos, norm, uvs, mTubX + mTubW / 2, Y_BATH_FLOOR + 0.18, mTubZ, mWallT, 0.36, mTubL); // East curb

  // Submerged stepped entry bench along south wall of pool
  pushBox(pos, norm, uvs, mTubX, Y_BATH_FLOOR - mTubDepth + 0.38, mTubZ - mTubL / 2 + 0.45, mTubW - 0.40, 0.30, 0.60);
  // Recessed pool floor slab
  pushBox(pos, norm, uvs, mTubX, Y_BATH_FLOOR - mTubDepth - 0.08, mTubZ, mTubW, 0.16, mTubL);

  // Men's Rinse Water Basin (上がり湯槽)
  const mRinseX = -8.10;
  const mRinseZ = 31.80;
  pushBox(pos, norm, uvs, mRinseX, Y_BATH_FLOOR + 0.22, mRinseZ, 1.40, 0.44, 1.20);
  pushBox(pos, norm, uvs, mRinseX, Y_BATH_FLOOR + 0.46, mRinseZ, 1.48, 0.06, 1.28); // coping rim

  // Low concrete washing stations (洗い場台) with bucket rests
  pushBox(pos, norm, uvs, -12.80, Y_BATH_FLOOR + 0.10, 29.50, 0.50, 0.20, 4.20); // along west wall
  pushBox(pos, norm, uvs, -9.50, Y_BATH_FLOOR + 0.10, 26.20, 2.60, 0.20, 0.50); // along south wall

  // 2. WOMEN'S BATH (女湯 - North Half: X in [-13.2, -8.2], Z in [34.5, 40.5])
  // Deep communal soaking pool (主浴槽)
  const wTubX = -10.60;
  const wTubZ = 37.50;
  const wTubW = 3.40;
  const wTubL = 2.60;

  pushBox(pos, norm, uvs, wTubX, Y_BATH_FLOOR + 0.18, wTubZ + wTubL / 2, wTubW + mWallT * 2, 0.36, mWallT); // North curb
  pushBox(pos, norm, uvs, wTubX, Y_BATH_FLOOR + 0.18, wTubZ - wTubL / 2, wTubW + mWallT * 2, 0.36, mWallT); // South curb
  pushBox(pos, norm, uvs, wTubX - wTubW / 2, Y_BATH_FLOOR + 0.18, wTubZ, mWallT, 0.36, wTubL); // West curb
  pushBox(pos, norm, uvs, wTubX + wTubW / 2, Y_BATH_FLOOR + 0.18, wTubZ, mWallT, 0.36, wTubL); // East curb

  pushBox(pos, norm, uvs, wTubX, Y_BATH_FLOOR - mTubDepth + 0.38, wTubZ - wTubL / 2 + 0.45, wTubW - 0.40, 0.30, 0.60);
  pushBox(pos, norm, uvs, wTubX, Y_BATH_FLOOR - mTubDepth - 0.08, wTubZ, wTubW, 0.16, wTubL);

  // Women's Rinse Basin (上がり湯槽)
  const wRinseX = -8.10;
  const wRinseZ = 35.20;
  pushBox(pos, norm, uvs, wRinseX, Y_BATH_FLOOR + 0.22, wRinseZ, 1.30, 0.44, 1.10);
  pushBox(pos, norm, uvs, wRinseX, Y_BATH_FLOOR + 0.46, wRinseZ, 1.38, 0.06, 1.18);

  // Women's Washing stations
  pushBox(pos, norm, uvs, -12.80, Y_BATH_FLOOR + 0.10, 38.00, 0.50, 0.20, 3.80);
  pushBox(pos, norm, uvs, -10.50, Y_BATH_FLOOR + 0.10, 41.20, 2.80, 0.20, 0.50);

  // 3. BOILER & FLUE PLINTH (釜場・配管ピット Northwest Corner)
  pushBox(pos, norm, uvs, -12.00, Y_BATH_FLOOR + 0.25, 41.20, 2.20, 0.50, 1.20);
  // Chimney base pedestal
  pushBox(pos, norm, uvs, -13.10, Y_BATH_FLOOR + 0.60, 41.40, 0.90, 1.20, 0.90);

  // G. WESTERN BRIDGE CONNECTION TO BLOCK 12 (Historic Elevated Link)
  // Concrete bridge support pier rooted into the hillside rock
  const pierX = -15.50;
  const pierZ = 28.50;
  pushBox(pos, norm, uvs, pierX, (17.50 + Y_BRIDGE_FLOOR) / 2, pierZ, 0.60, Y_BRIDGE_FLOOR - 17.50, 2.20);
  // Concrete abutment corbel on Block 8 west wall
  pushBox(pos, norm, uvs, X_MIN - 0.30, Y_BRIDGE_FLOOR - 0.20, pierZ, 0.60, 0.40, 2.40);

  // H. EAST APPROACH STAIRS (Connecting Upper Ridge Promenade to Bathhouse Entrance)
  // Stepping down from Upper Ridge Spine Promenade (y = 27.97m, X = -1.6m) to Entrance (y = 25.40m, X = -4.6m)
  const stStartX = -1.60;
  const stEndX = -4.60;
  const stZ = 30.50;
  const stSteps = 8;
  const stRise = (27.97 - Y_BATH_FLOOR) / stSteps; // ~0.32m per riser
  const stRun = (stStartX - stEndX) / stSteps; // ~0.375m per tread

  for (let s = 0; s < stSteps; s++) {
    const stepX = stStartX - (s + 0.5) * stRun;
    const stepY = 27.97 - (s + 1) * stRise;
    pushBox(pos, norm, uvs, stepX, stepY - 0.10, stZ, stRun + 0.04, 0.20, 2.40);
  }
  // Stair side masonry retaining cheek walls
  pushBox(pos, norm, uvs, (stStartX + stEndX) / 2, 26.80, stZ + 1.30, stStartX - stEndX + 0.20, 2.20, 0.30);
  pushBox(pos, norm, uvs, (stStartX + stEndX) / 2, 26.80, stZ - 1.30, stStartX - stEndX + 0.20, 2.20, 0.30);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 2. TIMBER STRUCTURAL REMNANTS & COLLAPSE GEOMETRY
 * Weathered post stumps (柱), sill plates (土台), collapsed roof trusses,
 * fractured joists, changing room platforms (すのこ), and wooden bridge decking.
 */
export function createBlock8TimberGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  // A. SURVIVING TIMBER POST STUMPS (120mm x 120mm Japanese Cedar / Hinoki)
  // Standing in concrete sockets along upper perimeter tie-beams (y = 28.70m)
  const postSpacingZ = 2.40;
  for (let z = Z_MIN + 0.4; z <= Z_MAX - 0.4; z += postSpacingZ) {
    // Fractured stump heights varying from 0.4m to 1.8m
    const hWest = 0.6 + ((Math.sin(z * 3.1) + 1) / 2) * 1.1;
    pushBox(pos, norm, uvs, X_MIN + 0.20, Y_BATH_CEILING + hWest / 2, z, 0.14, hWest, 0.14);

    const hEast = 0.5 + ((Math.cos(z * 2.7) + 1) / 2) * 0.9;
    pushBox(pos, norm, uvs, X_MAX - 0.20, Y_BATH_CEILING + hEast / 2, z, 0.14, hEast, 0.14);
  }

  // Timber Sill Plates (土台 - 120mm x 120mm) bolted along concrete beam tops
  pushBox(pos, norm, uvs, X_MIN + 0.20, Y_BATH_CEILING + 0.06, Z_CENTER, 0.14, 0.12, LENGTH - 0.40);
  pushBox(pos, norm, uvs, X_MAX - 0.20, Y_BATH_CEILING + 0.06, Z_CENTER, 0.14, 0.12, LENGTH - 0.40);
  pushBox(pos, norm, uvs, X_CENTER, Y_BATH_CEILING + 0.06, Z_MIN + 0.20, WIDTH - 0.40, 0.12, 0.14);
  pushBox(pos, norm, uvs, X_CENTER, Y_BATH_CEILING + 0.06, Z_MAX - 0.20, WIDTH - 0.40, 0.12, 0.14);

  // B. COLLAPSED ROOF TRUSS & FLOOR BEAM WRECKAGE
  // Fractured timber beams leaning at angles across the concrete frame and firewall
  // 1. South bay fallen diagonal purlins
  pushBox(pos, norm, uvs, -8.50, 27.20, 29.00, 0.18, 0.16, 4.20);
  pushBox(pos, norm, uvs, -10.20, 26.80, 31.00, 3.20, 0.16, 0.18);
  pushBox(pos, norm, uvs, -7.20, 26.40, 27.50, 0.16, 0.14, 2.80);

  // 2. North bay collapsed floor joists and rafters
  pushBox(pos, norm, uvs, -8.20, 27.10, 37.50, 0.18, 0.16, 4.40);
  pushBox(pos, norm, uvs, -10.50, 26.60, 39.00, 3.00, 0.14, 0.18);
  pushBox(pos, norm, uvs, -7.50, 26.50, 35.80, 0.16, 0.14, 3.20);

  // 3. Beams wedged against the central firewall
  pushBox(pos, norm, uvs, -11.00, 29.40, Z_FIREWALL - 0.40, 0.16, 0.22, 2.20);
  pushBox(pos, norm, uvs, -6.50, 30.10, Z_FIREWALL + 0.40, 0.16, 0.22, 2.40);

  // C. CHANGING ROOM WOODEN FIT-OUTS (脱衣所木造造作)
  // Raised wooden slatted duckboard platforms (すのこ) in Men's changing room
  pushBox(pos, norm, uvs, -6.50, Y_BATH_FLOOR + 0.08, 29.50, 2.40, 0.12, 3.80);
  // Slatted wooden bench seating
  pushBox(pos, norm, uvs, -5.40, Y_BATH_FLOOR + 0.42, 29.50, 0.45, 0.08, 3.20);
  pushBox(pos, norm, uvs, -5.40, Y_BATH_FLOOR + 0.21, 28.20, 0.40, 0.38, 0.08); // bench legs
  pushBox(pos, norm, uvs, -5.40, Y_BATH_FLOOR + 0.21, 30.80, 0.40, 0.38, 0.08);

  // Wooden clothing basket shelving framework (脱衣棚)
  for (let h = 0.5; h <= 1.5; h += 0.5) {
    pushBox(pos, norm, uvs, -7.60, Y_BATH_FLOOR + h, 29.50, 0.38, 0.04, 3.40);
  }
  // Shelving upright posts
  for (let z = 28.0; z <= 31.0; z += 1.0) {
    pushBox(pos, norm, uvs, -7.60, Y_BATH_FLOOR + 0.80, z, 0.06, 1.50, 0.06);
  }

  // Raised platform & benches in Women's changing room
  pushBox(pos, norm, uvs, -6.50, Y_BATH_FLOOR + 0.08, 37.50, 2.40, 0.12, 3.80);
  pushBox(pos, norm, uvs, -5.40, Y_BATH_FLOOR + 0.42, 37.50, 0.45, 0.08, 3.20);
  for (let h = 0.5; h <= 1.5; h += 0.5) {
    pushBox(pos, norm, uvs, -7.60, Y_BATH_FLOOR + h, 37.50, 0.38, 0.04, 3.40);
  }

  // Traditional wooden cedar bath buckets (桶) and washing stools (風呂椅子) scattered in bath areas
  // Men's bath stools
  pushBox(pos, norm, uvs, -11.50, Y_BATH_FLOOR + 0.18, 26.80, 0.30, 0.24, 0.22);
  pushBox(pos, norm, uvs, -12.20, Y_BATH_FLOOR + 0.18, 28.20, 0.30, 0.24, 0.22);
  pushBox(pos, norm, uvs, -12.20, Y_BATH_FLOOR + 0.18, 30.50, 0.30, 0.24, 0.22);
  // Women's bath stools
  pushBox(pos, norm, uvs, -11.50, Y_BATH_FLOOR + 0.18, 36.20, 0.30, 0.24, 0.22);
  pushBox(pos, norm, uvs, -12.20, Y_BATH_FLOOR + 0.18, 38.50, 0.30, 0.24, 0.22);

  // D. WESTERN ELEVATED BRIDGE DECKING & STRINGERS (To Block 12)
  // Spans from X = X_MIN (-13.80) to X = -19.70 (Block 12 east facade) at Z = 28.50m
  const brStartX = X_MIN;
  const brEndX = -19.70;
  const brMidX = (brStartX + brEndX) / 2; // -16.75
  const brSpan = brStartX - brEndX; // 5.90m
  const brZ = 28.50;
  const brW = 1.60;

  // Longitudinal heavy timber bridge stringers (250mm x 150mm)
  pushBox(pos, norm, uvs, brMidX, Y_BRIDGE_FLOOR - 0.10, brZ - brW / 2 + 0.10, brSpan, 0.22, 0.16);
  pushBox(pos, norm, uvs, brMidX, Y_BRIDGE_FLOOR - 0.10, brZ + brW / 2 - 0.10, brSpan, 0.22, 0.16);
  // Central stiffener beam
  pushBox(pos, norm, uvs, brMidX, Y_BRIDGE_FLOOR - 0.10, brZ, brSpan, 0.22, 0.16);

  // Transverse wooden deck planks (50mm thick, individual planks with gaps)
  for (let x = brEndX + 0.20; x <= brStartX - 0.20; x += 0.22) {
    pushBox(pos, norm, uvs, x, Y_BRIDGE_FLOOR + 0.03, brZ, 0.18, 0.05, brW);
  }

  // Wooden bridge handrails and guard posts
  for (let x = brEndX + 0.40; x <= brStartX - 0.20; x += 1.40) {
    pushBox(pos, norm, uvs, x, Y_BRIDGE_FLOOR + 0.55, brZ - brW / 2 + 0.05, 0.10, 1.05, 0.10);
    pushBox(pos, norm, uvs, x, Y_BRIDGE_FLOOR + 0.55, brZ + brW / 2 - 0.05, 0.10, 1.05, 0.10);
  }
  // Top handrail caps
  pushBox(pos, norm, uvs, brMidX, Y_BRIDGE_FLOOR + 1.05, brZ - brW / 2 + 0.05, brSpan, 0.06, 0.12);
  pushBox(pos, norm, uvs, brMidX, Y_BRIDGE_FLOOR + 1.05, brZ + brW / 2 - 0.05, brSpan, 0.06, 0.12);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 3. STEEL & METAL PIPING DETAILS
 * Cast-iron boiler manifolds, steam supply headers, bathhouse water mixing taps,
 * floor drain scupper grates, corroded rebar cages, and bridge tie-rods.
 */
export function createBlock8SteelGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  // A. BATHHOUSE WATER PIPING MANIFOLDS & FAUCETS (カラン配管)
  // Cast-iron seawater supply header running along west wash stations
  pushBox(pos, norm, uvs, -13.15, Y_BATH_FLOOR + 0.65, Z_CENTER, 0.08, 0.08, LENGTH - 2.0);
  // Vertical branch risers and brass tap fixtures (*karan*)
  // Men's bath taps
  for (let z = 27.2; z <= 32.0; z += 1.1) {
    pushBox(pos, norm, uvs, -13.05, Y_BATH_FLOOR + 0.50, z, 0.04, 0.35, 0.04); // riser
    pushBox(pos, norm, uvs, -12.90, Y_BATH_FLOOR + 0.65, z, 0.22, 0.06, 0.06); // faucet spout
    pushBox(pos, norm, uvs, -12.90, Y_BATH_FLOOR + 0.72, z, 0.08, 0.08, 0.08); // brass handle valve
  }
  // Women's bath taps
  for (let z = 35.5; z <= 40.5; z += 1.1) {
    pushBox(pos, norm, uvs, -13.05, Y_BATH_FLOOR + 0.50, z, 0.04, 0.35, 0.04);
    pushBox(pos, norm, uvs, -12.90, Y_BATH_FLOOR + 0.65, z, 0.22, 0.06, 0.06);
    pushBox(pos, norm, uvs, -12.90, Y_BATH_FLOOR + 0.72, z, 0.08, 0.08, 0.08);
  }

  // Tub inlet pipes (heated seawater filling spouts)
  // Men's pool inlet
  pushBox(pos, norm, uvs, -10.60, Y_BATH_FLOOR + 0.45, 27.30, 0.10, 0.10, 0.40);
  // Women's pool inlet
  pushBox(pos, norm, uvs, -10.60, Y_BATH_FLOOR + 0.45, 36.10, 0.10, 0.10, 0.40);

  // B. BOILER HEADER & STEAM EXPANSION LOOPS (Northwest Corner)
  // Heavy cast-iron steam manifold header (200mm diameter)
  pushBox(pos, norm, uvs, -11.50, Y_BATH_FLOOR + 1.20, 41.20, 1.80, 0.20, 0.20);
  pushBox(pos, norm, uvs, -12.40, Y_BATH_FLOOR + 0.80, 41.20, 0.20, 1.00, 0.20); // vertical drop
  // Steam valve handwheels
  pushBox(pos, norm, uvs, -11.00, Y_BATH_FLOOR + 1.45, 41.20, 0.28, 0.06, 0.28);
  pushBox(pos, norm, uvs, -11.80, Y_BATH_FLOOR + 1.45, 41.20, 0.28, 0.06, 0.28);

  // C. DRAIN SCUPPER GRATES & OVERFLOW WEIRS
  // Cast-iron slotted drain covers in floor gutters
  for (let z = Z_MIN + 2.0; z <= Z_MAX - 2.0; z += 2.5) {
    pushBox(pos, norm, uvs, X_MIN + 0.45, Y_BATH_FLOOR + 0.01, z, 0.22, 0.02, 0.35);
  }

  // D. EXPOSED RUSTED REBAR CAGES (Corroded Mild Steel Reinforcement)
  // Protruding from the fractured top of the central firewall (y = 34.50m)
  for (let x = X_MIN + 0.8; x <= X_MAX - 0.8; x += 0.9) {
    const barH = 0.45 + ((Math.cos(x * 5.3) + 1) / 2) * 0.60;
    pushBox(pos, norm, uvs, x, Y_FIREWALL_TOP + barH / 2, Z_FIREWALL, 0.025, barH, 0.025);
    // Twisted hooked end loops
    pushBox(pos, norm, uvs, x + 0.06, Y_FIREWALL_TOP + barH - 0.04, Z_FIREWALL, 0.12, 0.025, 0.025);
  }

  // Exposed rebar loops at spalled column corners
  for (let z = 27.0; z <= 40.0; z += 4.5) {
    pushBox(pos, norm, uvs, X_MIN + 0.05, Y_BATH_FLOOR + 2.10, z, 0.03, 0.80, 0.03);
    pushBox(pos, norm, uvs, X_MIN + 0.08, Y_BATH_FLOOR + 2.30, z, 0.08, 0.03, 0.03);
  }

  // E. BRIDGE STRUCTURAL TIE-RODS & ANCHOR PLATES
  // Under-deck steel cross-bracing ties
  const brMidX = (X_MIN + -19.70) / 2;
  pushBox(pos, norm, uvs, brMidX, Y_BRIDGE_FLOOR - 0.25, 28.50, X_MIN - -19.70, 0.03, 0.03);
  // Anchor wall plates on Block 8 and Block 12
  pushBox(pos, norm, uvs, X_MIN - 0.02, Y_BRIDGE_FLOOR, 28.50, 0.04, 0.40, 1.80);
  pushBox(pos, norm, uvs, -19.68, Y_BRIDGE_FLOOR, 28.50, 0.04, 0.40, 1.80);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 4. COLLAPSED DEBRIS & MATERIAL RUBBLE GEOMETRY
 * Fractured concrete rubble chunks, clay roof tile scree (瓦),
 * spalled aggregate scree, and sediment deposits in bath tub basins.
 */
export function createBlock8DebrisGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  // A. JAPANESE CLAY ROOF TILE SCREE (瓦礫 / 廃瓦)
  // Scattered drifts of dark weathered roof tiles from the collapsed upper residences
  // Accumulated on the bathhouse floor and around the central firewall base
  const tileClusters = [
    { x: -9.00, z: 27.50, n: 8 },
    { x: -7.50, z: 32.00, n: 10 },
    { x: -8.80, z: Z_FIREWALL - 0.60, n: 12 },
    { x: -8.80, z: Z_FIREWALL + 0.60, n: 12 },
    { x: -9.50, z: 36.50, n: 9 },
    { x: -11.50, z: 40.00, n: 8 },
  ];

  for (const c of tileClusters) {
    for (let i = 0; i < c.n; i++) {
      const angle = (i / c.n) * Math.PI * 2;
      const r = 0.4 + (i % 3) * 0.35;
      const tx = c.x + Math.cos(angle) * r;
      const tz = c.z + Math.sin(angle) * r;
      // Individual curved tile segment: 280mm x 220mm x 40mm
      pushBox(pos, norm, uvs, tx, Y_BATH_FLOOR + 0.04 + (i % 3) * 0.03, tz, 0.28, 0.04, 0.22);
    }
  }

  // B. FRACTURED CONCRETE SPALLING & MASONRY CHUNKS
  // Fallen masonry blocks near the western cliff drop and damaged pool curbs
  const rubbleChunks = [
    { x: -13.20, z: 26.80, s: 0.45 },
    { x: -13.40, z: 31.50, s: 0.55 },
    { x: -13.30, z: 37.20, s: 0.50 },
    { x: -10.20, z: 33.20, s: 0.60 }, // near firewall base
    { x: -7.20, z: 33.80, s: 0.40 },
    { x: -12.50, z: 41.50, s: 0.65 }, // boiler bay
    { x: -4.80, z: 28.50, s: 0.45 }, // east wall
  ];

  for (const rb of rubbleChunks) {
    pushBox(pos, norm, uvs, rb.x, Y_BATH_FLOOR + rb.s / 2, rb.z, rb.s, rb.s * 0.8, rb.s * 0.9);
  }

  // C. SEDIMENT & FINE ACCUMULATION IN BATH TUB BASINS
  // Silt and mineral sediment lining the bottom of both soaking pools
  pushBox(pos, norm, uvs, -10.60, Y_BATH_FLOOR - 0.70, 28.80, 3.40, 0.06, 2.60); // Men's pool sediment
  pushBox(pos, norm, uvs, -10.60, Y_BATH_FLOOR - 0.70, 37.50, 3.20, 0.06, 2.40); // Women's pool sediment

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 5. HALOPHYTIC CLIFFSIDE VEGETATION
 * Chinese brake ferns (Pteris vittata) and maritime moss clinging to
 * wet bathhouse gutters, concrete fractures, and weathered timber sockets.
 */
export function createBlock8VegetationGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];

  const fernLocations = [
    // Wet drainage gutters along west wall
    { x: -13.35, y: Y_BATH_FLOOR + 0.12, z: 27.50 },
    { x: -13.35, y: Y_BATH_FLOOR + 0.12, z: 31.00 },
    { x: -13.35, y: Y_BATH_FLOOR + 0.12, z: 35.80 },
    { x: -13.35, y: Y_BATH_FLOOR + 0.12, z: 39.50 },
    // Base of central firewall
    { x: -11.50, y: Y_BATH_FLOOR + 0.15, z: Z_FIREWALL - 0.20 },
    { x: -7.50, y: Y_BATH_FLOOR + 0.15, z: Z_FIREWALL + 0.20 },
    // Men's pool overflow curb
    { x: -8.80, y: Y_BATH_FLOOR + 0.38, z: 30.20 },
    // Women's pool overflow curb
    { x: -8.80, y: Y_BATH_FLOOR + 0.38, z: 36.20 },
    // East approach stair cheek walls
    { x: -3.80, y: 26.20, z: 31.80 },
    { x: -2.80, y: 27.10, z: 29.20 },
    // Timber socket pockets on firewall face
    { x: -10.00, y: 28.70 + 0.20, z: Z_FIREWALL + 0.20 },
    { x: -7.80, y: 28.70 + 0.20, z: Z_FIREWALL - 0.20 },
  ];

  for (const fn of fernLocations) {
    const fSize = 0.32;
    // Cross-quad foliage fronds
    pushBox(pos, norm, uvs, fn.x, fn.y + fSize / 2, fn.z, fSize, fSize, 0.04);
    pushBox(pos, norm, uvs, fn.x, fn.y + fSize / 2, fn.z, 0.04, fSize, fSize);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}
