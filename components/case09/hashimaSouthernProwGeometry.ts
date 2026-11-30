/**
 * HASHIMA SOUTHERN PROW SERVICE HALL & WORKSHOP RUINS (南舳先サービスホール・製缶鍛冶工場跡)
 * Facility 106 (製缶場 · Canister/Boiler Shop) & Facility 108 (鍛冶工場 · Forge Shop)
 * Integrated with UNESCO Observation Deck 3 (第3見学場 / 南舳先展望デッキ · OSM 507180774)
 *
 * HISTORICAL CONTEXT:
 * Located at the extreme southern coastal tip ("prow" / 舳先) of Hashima Island,
 * directly south of Block 30 (30号棟), west of Finishing Workshop (仕上工場 · 104号施設),
 * and adjacent to the historical Seawater Swimming Pool (110号施設 プール).
 *
 * Documented in Akui Yoshitaka et al. (『軍艦島実測調査資料集』) and Mitsubishi Mining records:
 * - Facility 108: Colliery Blacksmith & Forge Workshop (鍛冶工場)
 * - Facility 106: Canister, Sheetmetal & Boiler Plate Workshop (製缶場)
 * - Southern Seawall Pump House & Saltwater Manifold (補助ポンプ室・給排水管網)
 * In the 2009-2013 Nagasaki City conservation plan, the monolithic concrete foundation
 * and seawall-facing structural piers were adapted as the "Third Observation Deck" (第3見学場),
 * the southern terminus of the visitor walkway (見学通路 · OSM 163051375).
 *
 * SURVEYED FOOTPRINT & ORIENTATION:
 * - Surveyed polygon: OSM 507180774 (9 surveyed vertices).
 * - Origin P7: [-31.75, 192.63] (Northwest corner of forge bay).
 * - Longitudinal axis U (transverse east-northeast, azimuth +10.118 deg): vector (0.98444, 0.17571).
 * - Transverse axis V (longitudinal south-southeast, facing seawall): vector (-0.17571, 0.98444).
 * - Three.js Rotation Angle around Y: PROW_ROT_Y = -0.17658655 rad (~ -10.118 deg).
 * - 1F Ground Floor Datum: Y = 4.04m (Foundation slab 0.25m, footings to Y = 3.20m).
 * - Intermediate Stair Landing: Y = 5.61m.
 * - 2F Mezzanine / Catwalk Floor Datum: Y = 7.18m.
 * - Parapet / Gantry Crane Lintel Height: Y = 8.10m to 8.45m.
 *
 * COMPONENT BUFFERS:
 * 1. Structural Concrete: Monolithic slab, stepped grade beams, bedrock footings,
 *    2-bay RC columns, tie beams, clerestory lintels, surviving 2F mezzanine slab & corbels,
 *    dog-leg concrete stair stringers & treads, equipment plinths, and seawall abutments.
 * 2. Industrial Steel & Metalwork: 3-ton overhead gantry crane runway I-beams, crane bridge girder,
 *    hoist chain, exposed 22mm deformed rebar cages protruding from eroded pier caps,
 *    flanged 250mm seawater pipe manifold & gate valves, stair railings, and observation deck stanchions.
 * 3. Interior Furnishings & Hardware: Heavy cast-iron forge hearth base, drop-hammer anvil block,
 *    quenching water basin, sheetmetal plate roller frame, tool locker shells, motor housings,
 *    and visitor interpretive plaque stanchion.
 * 4. Marine Deterioration & Scree: Delaminated concrete slab chunks, spalled coping blocks,
 *    corroded rebar spalls, sandstone gravel scree, and coal silt sediment drifts.
 * 5. Coastal Vegetation: Halophytic brake ferns (Pteris vittata) and spleenworts in damp foundation joints.
 */

import * as THREE from "three";

// ---------------------------------------------------------------------------
// Surveyed Footprint & Coordinate Frame
// ---------------------------------------------------------------------------
export const PROW_SURVEY_POINTS: [number, number][] = [
  [-34.78, 209.52], // P0: Southwest seawall corner
  [-24.05, 211.44], // P1: Southeast seawall corner
  [-23.79, 210.02], // P2: Southeast outer step return
  [-23.61, 208.96], // P3: Southeast inner return
  [-21.46, 196.93], // P4: Northeast corner (facing tourist walkway)
  [-26.52, 196.03], // P5: North facade step return
  [-26.09, 193.64], // P6: North notch inner corner
  [-31.75, 192.63], // P7: Northwest corner (Local Origin)
  [-34.52, 208.08], // P8: Southwest approach corner
];

// Origin at P7 (Northwest corner)
export const PROW_ORIGIN = [-31.75, 192.63] as const;

// Primary structural axes
export const PROW_U_DIR = [0.98444, 0.17571] as const;  // Transverse East-Northeast
export const PROW_V_DIR = [-0.17571, 0.98444] as const; // Longitudinal South-Southeast
export const PROW_ROT_Y = -0.17658655;                  // -10.118 degrees

/**
 * Transforms local (u, v, y) to world (x, y, z).
 * u = transverse axis [0, 10.88m] (eastward)
 * v = longitudinal axis [0, 17.16m] (southward toward seawall)
 */
export function toProwWorld(u: number, v: number, y: number): [number, number, number] {
  const x = PROW_ORIGIN[0] + u * PROW_U_DIR[0] + v * PROW_V_DIR[0];
  const z = PROW_ORIGIN[1] + u * PROW_U_DIR[1] + v * PROW_V_DIR[1];
  return [x, y, z];
}

// ---------------------------------------------------------------------------
// Geometry Merging Helper
// ---------------------------------------------------------------------------
function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (list.length === 0) return new THREE.BufferGeometry();
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.getAttribute("position").count;

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let vOff = 0;

  for (const g of nonIndexed) {
    const pAttr = g.getAttribute("position");
    const nAttr = g.getAttribute("normal");
    const uAttr = g.getAttribute("uv");

    pos.set(pAttr.array as Float32Array, vOff * 3);
    if (nAttr) nrm.set(nAttr.array as Float32Array, vOff * 3);
    if (uAttr) uv.set(uAttr.array as Float32Array, vOff * 2);

    vOff += pAttr.count;
  }

  for (let i = 0; i < nonIndexed.length; i++) {
    if (nonIndexed[i] !== list[i]) nonIndexed[i].dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return merged;
}

/**
 * Creates an oriented box placed at local (u, v, yBottom) with local dimensions:
 * du = size along transverse axis U
 * dv = size along longitudinal axis V
 * dy = vertical height
 */
function createOrientedBox(
  u: number,
  v: number,
  yBottom: number,
  du: number,
  dv: number,
  dy: number,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(du, dy, dv);
  geo.rotateY(PROW_ROT_Y);
  const [wx, wy, wz] = toProwWorld(u, v, yBottom + dy / 2);
  geo.translate(wx, wy, wz);
  return geo;
}

/**
 * Creates an oriented cylinder placed at local (u, v, yBottom).
 */
function createOrientedCylinder(
  u: number,
  v: number,
  yBottom: number,
  rTop: number,
  rBottom: number,
  height: number,
  radialSegs = 10,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegs);
  geo.rotateY(PROW_ROT_Y);
  const [wx, wy, wz] = toProwWorld(u, v, yBottom + height / 2);
  geo.translate(wx, wy, wz);
  return geo;
}

/**
 * Creates an oriented horizontal cylinder (e.g. pipe or gantry axis)
 */
function createOrientedPipe(
  uStart: number,
  vStart: number,
  yStart: number,
  uEnd: number,
  vEnd: number,
  yEnd: number,
  radius: number,
): THREE.BufferGeometry {
  const [x1, y1, z1] = toProwWorld(uStart, vStart, yStart);
  const [x2, y2, z2] = toProwWorld(uEnd, vEnd, yEnd);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.01) return new THREE.BufferGeometry();

  const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const midZ = (z1 + z2) / 2;

  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
  geo.applyQuaternion(q);
  geo.translate(midX, midY, midZ);
  return geo;
}

// ---------------------------------------------------------------------------
// 1. STRUCTURAL CONCRETE GEOMETRY (RC Frame, Slabs, Walls, Footings & Stairs)
// ---------------------------------------------------------------------------
export function createProwConcreteGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // =========================================================================
  // A. MONOLITHIC FOUNDATION SLAB & SUBGRADE FOOTINGS
  // =========================================================================
  // Western Bay 1 (Forge Shop · Facility 108): u in [0, 5.75], v in [0, 17.16]
  geos.push(createOrientedBox(2.875, 8.58, 3.79, 5.75, 17.16, 0.25));
  // Deep perimeter grade beam under west wall (anchoring to seawall sandstone)
  geos.push(createOrientedBox(0.20, 8.58, 3.10, 0.40, 17.16, 0.69));
  // Deep perimeter grade beam under north wall
  geos.push(createOrientedBox(2.875, 0.20, 3.10, 5.75, 0.40, 0.69));

  // Eastern Bay 2 (Canister Shop · Facility 106): u in [5.75, 10.88], v in [2.43, 17.16]
  geos.push(createOrientedBox(8.315, 9.795, 3.79, 5.13, 14.73, 0.25));
  // Deep perimeter grade beam under east facade facing tourist walkway
  geos.push(createOrientedBox(10.68, 9.795, 3.10, 0.40, 14.73, 0.69));
  // South perimeter toe wall meeting southern seawall apron
  geos.push(createOrientedBox(5.44, 16.96, 3.10, 10.88, 0.40, 0.69));

  // Bedrock anchor piers (6 heavy concrete footings into coastal rock)
  for (const u of [0.3, 5.75, 10.6]) {
    for (const v of [0.3, 8.6, 16.8]) {
      if (u > 6.0 && v < 2.0) continue; // skip notch
      geos.push(createOrientedBox(u, v, 2.60, 0.90, 0.90, 0.50));
    }
  }

  // =========================================================================
  // B. REINFORCED CONCRETE COLUMNS (2-Storey Heavy Industrial Bents)
  // Column size: 0.46m x 0.46m
  // =========================================================================
  // West Row (along seawall buffer u = 0.23m): v = 0.25, 5.72, 11.44, 16.90
  for (const v of [0.25, 5.72, 11.44, 16.90]) {
    // Varied height reflecting marine weathering and roof collapse:
    const colH = v === 16.90 ? 7.60 : v === 11.44 ? 6.80 : 7.20;
    geos.push(createOrientedBox(0.23, v, 4.04, 0.46, 0.46, colH));
    // Base plinth
    geos.push(createOrientedBox(0.23, v, 4.04, 0.64, 0.64, 0.35));
  }

  // Central Spine Row (dividing Forge & Canister shops, u = 5.75m):
  // v = 0.25, 5.72, 11.44, 16.90
  for (const v of [0.25, 5.72, 11.44, 16.90]) {
    const colH = v === 0.25 ? 7.20 : v === 16.90 ? 7.80 : 7.40;
    geos.push(createOrientedBox(5.75, v, 4.04, 0.48, 0.48, colH));
    geos.push(createOrientedBox(5.75, v, 4.04, 0.66, 0.66, 0.35));
  }

  // East Facade Row (facing tourist walkway, u = 10.65m):
  // v = 2.65, 7.80, 12.80, 16.90
  for (const v of [2.65, 7.80, 12.80, 16.90]) {
    const colH = v === 16.90 ? 7.80 : v === 7.80 ? 6.20 : 6.80;
    geos.push(createOrientedBox(10.65, v, 4.04, 0.46, 0.46, colH));
    geos.push(createOrientedBox(10.65, v, 4.04, 0.64, 0.64, 0.35));
  }

  // =========================================================================
  // C. PERIMETER & PARTITION WALLS (With Historical Portals & Doorways)
  // =========================================================================
  // 1. West Seawall Protective RC Wall (u = 0.16m, v in [0, 17.16]):
  // Lower solid storm defense wall (0.32m thick, height 4.2m)
  geos.push(createOrientedBox(0.16, 8.58, 4.04, 0.32, 17.16, 4.20));
  // Clerestory window openings above Y = 5.8m: piers between windows
  for (const v of [2.8, 8.5, 14.2]) {
    geos.push(createOrientedBox(0.16, v, 5.80, 0.32, 1.20, 1.60));
  }
  // Heavy salt-eroded concrete coping atop west wall
  geos.push(createOrientedBox(0.16, 8.58, 7.40, 0.44, 17.16, 0.22));

  // 2. North Facade (West Bay: v = 0.16m, u in [0, 5.75]):
  // Portal at u in [1.5, 4.2]: Wall segments on left and right:
  geos.push(createOrientedBox(0.75, 0.16, 4.04, 1.50, 0.32, 5.20));
  geos.push(createOrientedBox(4.975, 0.16, 4.04, 1.55, 0.32, 5.20));
  // Lintel beam over north main entrance doorway (Y = 6.84m to 7.44m, clear height 2.80m)
  geos.push(createOrientedBox(2.85, 0.16, 6.84, 2.70, 0.32, 0.60));
  // Entrance threshold ramp (slope up to Y = 4.04)
  geos.push(createOrientedBox(2.85, -0.60, 3.90, 2.70, 1.20, 0.14));

  // 3. North Notch Wall (u = 5.75m, v in [0.25, 2.43]):
  geos.push(createOrientedBox(5.75, 1.34, 4.04, 0.32, 2.18, 5.40));

  // 4. North Wall of East Bay (v = 2.43m, u in [5.75, 10.65]):
  geos.push(createOrientedBox(8.20, 2.43, 4.04, 4.90, 0.32, 4.80));

  // 5. East Facade (facing tourist walkway, u = 10.65m, v in [2.43, 17.16]):
  // Wall segment North: v in [2.43, 6.50]
  geos.push(createOrientedBox(10.65, 4.465, 4.04, 0.32, 4.07, 4.80));
  // East Entrance Portal at v in [6.50, 9.80] (width 3.30m, height 3.20m)
  // Lintel beam over portal
  geos.push(createOrientedBox(10.65, 8.15, 7.24, 0.32, 3.30, 0.60));
  // Entrance threshold ramp leading from tourist walkway 163051375
  geos.push(createOrientedBox(11.25, 8.15, 3.92, 1.20, 3.30, 0.12));
  // Wall segment South: v in [9.80, 16.90]
  geos.push(createOrientedBox(10.65, 13.35, 4.04, 0.32, 7.10, 5.40));

  // 6. South Facade (facing southern seawall prow, v = 16.90m, u in [0, 10.88]):
  // Wall segment West: u in [0, 1.80]
  geos.push(createOrientedBox(0.90, 16.90, 4.04, 1.80, 0.36, 5.80));
  // South Coastal Access Breach / Doorway at u in [1.80, 4.50] (clearance to seawall apron)
  // Lintel beam over opening
  geos.push(createOrientedBox(3.15, 16.90, 7.24, 2.70, 0.36, 0.60));
  // Central column plinth & wall: u in [4.50, 6.80]
  geos.push(createOrientedBox(5.65, 16.90, 4.04, 2.30, 0.36, 6.20));
  // Wall segment East: u in [6.80, 10.65] (with service window reveal)
  geos.push(createOrientedBox(8.725, 16.90, 4.04, 3.85, 0.36, 5.80));

  // 7. Internal Spine Wall (u = 5.75m, v in [2.43, 16.90]):
  // Wall segment 1: v in [2.43, 5.80]
  geos.push(createOrientedBox(5.75, 4.115, 4.04, 0.28, 3.37, 5.40));
  // Archway 1 at v in [5.80, 9.80] (width 4.0m, clear height 3.4m)
  geos.push(createOrientedBox(5.75, 7.80, 7.44, 0.28, 4.00, 0.50));
  // Wall segment 2: v in [9.80, 12.50]
  geos.push(createOrientedBox(5.75, 11.15, 4.04, 0.28, 2.70, 5.40));
  // Archway 2 at v in [12.50, 15.50] (width 3.0m, clear height 3.4m)
  geos.push(createOrientedBox(5.75, 14.00, 7.44, 0.28, 3.00, 0.50));
  // Wall segment 3: v in [15.50, 16.90]
  geos.push(createOrientedBox(5.75, 16.20, 4.04, 0.28, 1.40, 5.80));

  // =========================================================================
  // D. ELEVATED MEZZANINE CATWALK & CONCRETE STAIRS (Northwest Wing)
  // Floor datum: Y = 7.18m (matches hashima standard 2F datum)
  // =========================================================================
  // Mezzanine concrete floor slab: u in [0.4, 4.8], v in [0.4, 4.2]
  geos.push(createOrientedBox(2.60, 2.30, 7.02, 4.40, 3.80, 0.16));
  // Structural corbels under mezzanine slab:
  geos.push(createOrientedBox(0.40, 2.30, 6.62, 0.35, 3.80, 0.40));
  geos.push(createOrientedBox(4.70, 2.30, 6.62, 0.35, 3.80, 0.40));
  geos.push(createOrientedBox(2.60, 4.10, 6.62, 4.40, 0.35, 0.40));

  // Dog-Leg Concrete Staircase connecting 1F (Y=4.04m) to 2F (Y=7.18m):
  // Located along eastern edge of forge bay: u in [4.5, 5.4], v in [1.0, 5.4]
  // Lower Flight: from v = 5.4 to v = 3.3 (ascends northwards from Y=4.04 to Y=5.61)
  const LOWER_STEPS = 9;
  for (let s = 0; s < LOWER_STEPS; s++) {
    const t = s / LOWER_STEPS;
    const sy = 4.04 + t * (5.61 - 4.04);
    const sv = 5.40 - t * 2.10;
    geos.push(createOrientedBox(4.95, sv, sy, 0.90, 0.24, 0.18));
  }
  // Intermediate Resting Landing at Y = 5.61m: u in [4.5, 5.4], v in [2.3, 3.3]
  geos.push(createOrientedBox(4.95, 2.80, 5.45, 0.90, 1.00, 0.16));
  // Upper Flight: from v = 2.3 to v = 0.5 (ascends northwards onto mezzanine at Y=7.18)
  const UPPER_STEPS = 9;
  for (let s = 0; s < UPPER_STEPS; s++) {
    const t = s / UPPER_STEPS;
    const sy = 5.61 + t * (7.18 - 5.61);
    const sv = 2.30 - t * 1.80;
    geos.push(createOrientedBox(4.95, sv, sy, 0.90, 0.22, 0.18));
  }

  // =========================================================================
  // E. HISTORICAL WORKSHOP EQUIPMENT FOUNDATIONS & MACHINE PLINTHS
  // =========================================================================
  // 1. Drop-Hammer Inertia Block & Anvil Foundation (Forge Bay 108):
  // Centered at u = 2.80, v = 8.50, heavy monolithic block (2.2m x 2.6m x 0.45m high)
  geos.push(createOrientedBox(2.80, 8.50, 4.04, 2.20, 2.60, 0.45));
  // Anvil anvil core pedestal (1.0m x 1.0m x 0.35m high)
  geos.push(createOrientedBox(2.80, 8.50, 4.49, 1.00, 1.00, 0.35));

  // 2. Quenching Water Sump / Tempering Trough:
  // Sunken concrete tank at u = 1.40, v = 13.50 (1.4m x 2.2m)
  // Concrete perimeter rim:
  geos.push(createOrientedBox(1.40, 12.30, 4.04, 1.40, 0.20, 0.35));
  geos.push(createOrientedBox(1.40, 14.70, 4.04, 1.40, 0.20, 0.35));
  geos.push(createOrientedBox(0.60, 13.50, 4.04, 0.20, 2.20, 0.35));
  geos.push(createOrientedBox(2.20, 13.50, 4.04, 0.20, 2.20, 0.35));
  // Sump base slab
  geos.push(createOrientedBox(1.40, 13.50, 3.85, 1.40, 2.20, 0.19));

  // 3. Coke Hearth Foundation Bed:
  // Plinth at u = 3.90, v = 13.50 (1.6m x 2.0m x 0.40m high)
  geos.push(createOrientedBox(3.90, 13.50, 4.04, 1.60, 2.00, 0.40));

  // 4. Canister Shop Hydraulic Plate Shear / Roller Bed (Bay 106):
  // Twin parallel mounting plinths at u = 8.20, v = 6.20 and 8.20
  geos.push(createOrientedBox(8.20, 6.20, 4.04, 2.80, 0.65, 0.35));
  geos.push(createOrientedBox(8.20, 8.20, 4.04, 2.80, 0.65, 0.35));

  // 5. Southern Seawall Booster Pump Skid Island:
  // Centered at u = 8.20, v = 13.50 (2.6m x 3.6m x 0.35m high)
  geos.push(createOrientedBox(8.20, 13.50, 4.04, 2.60, 3.60, 0.35));
  // Pump mounting pads:
  geos.push(createOrientedBox(7.60, 12.80, 4.39, 0.80, 1.20, 0.20));
  geos.push(createOrientedBox(8.80, 12.80, 4.39, 0.80, 1.20, 0.20));
  geos.push(createOrientedBox(8.20, 14.60, 4.39, 1.80, 0.90, 0.20));

  // =========================================================================
  // F. TOURIST OBSERVATION DECK CONCRETE ABUTMENTS (第3見学場 2009-2013)
  // =========================================================================
  // Footing blocks along eastern promenade line (u = 9.80, v = 3.5, 7.5, 11.5, 15.5)
  for (const v of [3.5, 7.5, 11.5, 15.5]) {
    geos.push(createOrientedBox(9.80, v, 4.04, 0.45, 0.45, 0.20));
  }
  // Southern viewing deck perimeter curb (v = 16.20, u in [6.5, 10.4])
  geos.push(createOrientedBox(8.45, 16.20, 4.04, 3.90, 0.25, 0.20));

  return mergeGeometries(geos);
}

// ---------------------------------------------------------------------------
// 2. INDUSTRIAL STEEL & METALWORK GEOMETRY
// (Crane Gantry, Rebar Cages, Piping Manifold, Railings & Stanchions)
// ---------------------------------------------------------------------------
export function createProwSteelGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // =========================================================================
  // A. 3-TON OVERHEAD BRIDGE CRANE RUNWAY GANTRY (Forge Bay 108)
  // Spanning along u = 0.50m (West) and u = 5.25m (East) at Y = 8.10m
  // =========================================================================
  // Heavy Steel I-Beam Runway Girders:
  geos.push(createOrientedBox(0.50, 10.50, 8.00, 0.18, 12.50, 0.32)); // West runway
  geos.push(createOrientedBox(5.25, 10.50, 8.00, 0.18, 12.50, 0.32)); // East runway
  // Crane rails atop I-beams (square crane rail bar)
  geos.push(createOrientedBox(0.50, 10.50, 8.32, 0.08, 12.50, 0.08));
  geos.push(createOrientedBox(5.25, 10.50, 8.32, 0.08, 12.50, 0.08));

  // Surviving Cross-Bridge Crane Girder (stranded at v = 9.20m across the bay)
  geos.push(createOrientedBox(2.875, 9.20, 8.42, 4.75, 0.28, 0.40));
  // Crane end trucks / wheel assemblies
  geos.push(createOrientedBox(0.50, 9.20, 8.40, 0.30, 0.80, 0.22));
  geos.push(createOrientedBox(5.25, 9.20, 8.40, 0.30, 0.80, 0.22));
  // Hoist trolley frame on cross girder
  geos.push(createOrientedBox(2.60, 9.20, 8.82, 0.80, 0.65, 0.35));
  // Hoist chain hanging down to Y = 5.80m
  geos.push(createOrientedPipe(2.60, 9.20, 8.82, 2.60, 9.20, 5.80, 0.035));
  // Heavy forged lifting hook
  geos.push(createOrientedBox(2.60, 9.20, 5.55, 0.20, 0.15, 0.25));

  // Structural cantilever brackets from RC columns supporting the gantry:
  for (const v of [5.72, 11.44, 16.90]) {
    geos.push(createOrientedBox(0.38, v, 7.70, 0.28, 0.22, 0.30));
    geos.push(createOrientedBox(5.37, v, 7.70, 0.28, 0.22, 0.30));
  }

  // =========================================================================
  // B. FRACTURED REINFORCING STEEL CAGES (22mm Corroded Rebar Stubs)
  // Protruding from weathered RC column tops and fractured beam ends
  // =========================================================================
  const rebarPositions: [number, number, number, number][] = [
    // [u, v, yBase, height]
    [0.23, 0.25, 11.24, 0.85],
    [0.23, 5.72, 11.24, 0.70],
    [0.23, 11.44, 10.84, 0.95],
    [0.23, 16.90, 11.64, 0.80],
    [5.75, 0.25, 11.24, 0.75],
    [5.75, 5.72, 11.44, 0.90],
    [5.75, 11.44, 11.44, 0.80],
    [5.75, 16.90, 11.84, 0.95],
    [10.65, 2.65, 10.84, 0.70],
    [10.65, 7.80, 10.24, 0.85],
    [10.65, 12.80, 10.84, 0.75],
    [10.65, 16.90, 11.84, 0.90],
  ];

  for (const [ru, rv, ry, rh] of rebarPositions) {
    // 4 vertical rebar rods per column corner:
    for (const du of [-0.14, 0.14]) {
      for (const dv of [-0.14, 0.14]) {
        geos.push(createOrientedPipe(ru + du, rv + dv, ry, ru + du * 1.3, rv + dv * 1.3, ry + rh, 0.016));
      }
    }
    // Horizontal tie wire stirrup
    geos.push(createOrientedBox(ru, rv, ry + rh * 0.4, 0.34, 0.34, 0.02));
  }

  // =========================================================================
  // C. SEAWALL PUMP INTAKE & DISCHARGE PIPE MANIFOLD (250mm Ductile Iron)
  // =========================================================================
  // Saltwater suction intake header running from southern seawall breach (v=17.0) to pump skid
  geos.push(createOrientedPipe(8.20, 17.16, 4.80, 8.20, 14.50, 4.80, 0.14));
  // Flanged gate valves and elbows:
  geos.push(createOrientedCylinder(8.20, 16.20, 4.70, 0.24, 0.24, 0.20)); // Flange collar
  geos.push(createOrientedBox(8.20, 16.20, 5.00, 0.35, 0.35, 0.10));     // Valve body
  geos.push(createOrientedPipe(8.20, 16.20, 5.05, 8.20, 16.20, 5.45, 0.025)); // Valve stem
  geos.push(createOrientedCylinder(8.20, 16.20, 5.45, 0.20, 0.20, 0.04)); // Handwheel

  // Manifold splitting into twin pumps:
  geos.push(createOrientedPipe(8.20, 14.50, 4.80, 7.60, 13.80, 4.80, 0.11));
  geos.push(createOrientedPipe(8.20, 14.50, 4.80, 8.80, 13.80, 4.80, 0.11));
  // Risers entering pump volutes:
  geos.push(createOrientedPipe(7.60, 13.80, 4.80, 7.60, 13.80, 4.45, 0.11));
  geos.push(createOrientedPipe(8.80, 13.80, 4.80, 8.80, 13.80, 4.45, 0.11));

  // High-pressure discharge line spanning west across dividing wall into forge basin:
  geos.push(createOrientedPipe(7.60, 12.50, 5.20, 3.50, 12.50, 5.20, 0.10));
  geos.push(createOrientedPipe(3.50, 12.50, 5.20, 1.40, 12.50, 5.20, 0.08));
  geos.push(createOrientedPipe(1.40, 12.50, 5.20, 1.40, 12.50, 4.25, 0.08)); // downspout into quench tank

  // =========================================================================
  // D. INDUSTRIAL STAIR STRINGERS & PIPE HANDRAILS (Dog-Leg Stairs to 2F)
  // =========================================================================
  // Steel channel stringers along outer side of lower flight (u = 4.45m)
  geos.push(createOrientedPipe(4.45, 5.40, 4.04, 4.45, 3.30, 5.61, 0.05));
  // Handrail along lower flight (Y + 0.90m)
  geos.push(createOrientedPipe(4.45, 5.40, 4.94, 4.45, 3.30, 6.51, 0.024));
  // Intermediate posts on lower flight
  geos.push(createOrientedPipe(4.45, 5.40, 4.04, 4.45, 5.40, 4.94, 0.024));
  geos.push(createOrientedPipe(4.45, 4.35, 4.82, 4.45, 4.35, 5.72, 0.024));
  geos.push(createOrientedPipe(4.45, 3.30, 5.61, 4.45, 3.30, 6.51, 0.024));

  // Steel handrails on intermediate landing (v = 2.80m)
  geos.push(createOrientedPipe(4.45, 3.30, 6.51, 4.45, 2.30, 6.51, 0.024));

  // Steel channel stringer along upper flight (u = 4.45m, v from 2.3 to 0.5)
  geos.push(createOrientedPipe(4.45, 2.30, 5.61, 4.45, 0.50, 7.18, 0.05));
  geos.push(createOrientedPipe(4.45, 2.30, 6.51, 4.45, 0.50, 8.08, 0.024));
  geos.push(createOrientedPipe(4.45, 0.50, 7.18, 4.45, 0.50, 8.08, 0.024));

  // Mezzanine safety railing around open rim (u in [0.4, 4.8], v = 4.2, Y = 7.18m):
  geos.push(createOrientedBox(2.60, 4.18, 8.08, 4.30, 0.04, 0.04)); // Top rail (Y = 8.08m)
  geos.push(createOrientedBox(2.60, 4.18, 7.65, 4.30, 0.04, 0.03)); // Mid rail (Y = 7.65m)
  geos.push(createOrientedBox(2.60, 4.18, 7.23, 4.30, 0.04, 0.10)); // Kickplate (Y = 7.23m)
  for (const ru of [0.5, 1.8, 3.1, 4.4]) {
    geos.push(createOrientedPipe(ru, 4.18, 7.18, ru, 4.18, 8.08, 0.022));
  }

  // =========================================================================
  // E. TOURIST OBSERVATION DECK STEELWORK (第3見学場 2009-2013)
  // Galvanized steel stanchions, handrails, kickplates and sign podium
  // =========================================================================
  // Eastern promenade railing (u = 9.40m, v in [2.5, 16.0]):
  geos.push(createOrientedBox(9.40, 9.25, 5.04, 0.04, 13.50, 0.05)); // Top rail at Y = 5.04
  geos.push(createOrientedBox(9.40, 9.25, 4.60, 0.04, 13.50, 0.04)); // Mid rail at Y = 4.60
  geos.push(createOrientedBox(9.40, 9.25, 4.15, 0.04, 13.50, 0.12)); // Kickplate
  // Stanchion posts every 2.0m:
  for (let v = 2.5; v <= 16.0; v += 1.8) {
    geos.push(createOrientedPipe(9.40, v, 4.04, 9.40, v, 5.04, 0.026));
  }

  // Southern observation rail (v = 16.0m, u in [6.0, 9.40]):
  geos.push(createOrientedBox(7.70, 16.00, 5.04, 3.40, 0.04, 0.05));
  geos.push(createOrientedBox(7.70, 16.00, 4.60, 3.40, 0.04, 0.04));
  geos.push(createOrientedBox(7.70, 16.00, 4.15, 3.40, 0.04, 0.12));
  for (let u = 6.0; u <= 9.40; u += 1.7) {
    geos.push(createOrientedPipe(u, 16.00, 4.04, u, 16.00, 5.04, 0.026));
  }

  // Interpretive Visitor Display Sign Stanchion & angled plaque plate (at u = 8.50, v = 15.85):
  geos.push(createOrientedPipe(8.20, 15.85, 4.04, 8.20, 15.85, 4.90, 0.03));
  geos.push(createOrientedPipe(8.80, 15.85, 4.04, 8.80, 15.85, 4.90, 0.03));
  // Cross frame & metal plaque backing plate (0.90m x 0.60m angled at 30 deg)
  geos.push(createOrientedBox(8.50, 15.85, 4.95, 0.90, 0.45, 0.03));

  return mergeGeometries(geos);
}

// ---------------------------------------------------------------------------
// 3. INTERIOR FURNISHINGS & INDUSTRIAL HARDWARE
// (Forge Hearth, Anvil, Quenching Tank, Machines, Piping Skids)
// ---------------------------------------------------------------------------
export function createProwInteriorGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // =========================================================================
  // A. BLACKSMITH FORGE HEARTH & SMOKE HOOD (Forge Bay 108)
  // =========================================================================
  // Cast iron forge hearth pan at u = 3.90, v = 13.50 (Y = 4.44m)
  geos.push(createOrientedBox(3.90, 13.50, 4.44, 1.40, 1.80, 0.18));
  // Coke firepot recess
  geos.push(createOrientedCylinder(3.90, 13.50, 4.46, 0.38, 0.28, 0.16));
  // Heavy pyramid smoke hood over hearth (from Y = 6.20 to Y = 7.40)
  geos.push(createOrientedCylinder(3.90, 13.50, 6.20, 0.28, 0.75, 1.20, 4));
  // Chimney flue pipe rising through roof opening to Y = 8.40m
  geos.push(createOrientedPipe(3.90, 13.50, 7.40, 3.90, 13.50, 8.40, 0.25));

  // =========================================================================
  // B. STEAM / PNEUMATIC DROP-HAMMER ANVIL (Facility 108)
  // =========================================================================
  // Massive cast iron anvil block mounted on pedestal at u = 2.80, v = 8.50
  geos.push(createOrientedBox(2.80, 8.50, 4.84, 0.85, 0.85, 0.65));
  // Upper hammer die guide frame (vertical steel columns)
  geos.push(createOrientedBox(2.45, 8.50, 5.49, 0.18, 0.35, 1.60));
  geos.push(createOrientedBox(3.15, 8.50, 5.49, 0.18, 0.35, 1.60));
  // Top cylinder crosshead at Y = 7.09m
  geos.push(createOrientedBox(2.80, 8.50, 7.09, 0.90, 0.45, 0.35));
  // Pneumatic ram cylinder
  geos.push(createOrientedCylinder(2.80, 8.50, 6.25, 0.22, 0.22, 0.84));

  // =========================================================================
  // C. WORKBENCHES & TOOL LOCKERS (Against North & West Walls)
  // =========================================================================
  // Heavy timber & channel steel workbench along north wall: u in [0.8, 2.2], v = 0.65
  geos.push(createOrientedBox(1.50, 0.65, 4.04, 1.40, 0.60, 0.85)); // Bench frame
  geos.push(createOrientedBox(1.50, 0.65, 4.89, 1.50, 0.68, 0.08)); // Wooden top
  // Bench-mounted swiveling machinist vise at u = 1.10, v = 0.65
  geos.push(createOrientedBox(1.10, 0.65, 4.97, 0.22, 0.22, 0.24));

  // Rusted sheetmetal tool locker shells against dividing wall at u = 5.50, v in [3.0, 4.5]
  geos.push(createOrientedBox(5.45, 3.20, 4.04, 0.45, 0.70, 1.85));
  geos.push(createOrientedBox(5.45, 4.00, 4.04, 0.45, 0.70, 1.85));

  // =========================================================================
  // D. CANISTER & SHEETMETAL MACHINERY (Facility 106)
  // =========================================================================
  // Plate Bending Roller Machine (3 horizontal steel rollers):
  // Mounted on plinth at u = 8.20, v = 7.20
  geos.push(createOrientedBox(8.20, 7.20, 4.39, 2.60, 1.80, 0.25)); // Machine bed
  // Side housings (drive gears & bearings):
  geos.push(createOrientedBox(7.05, 7.20, 4.64, 0.35, 1.60, 0.95));
  geos.push(createOrientedBox(9.35, 7.20, 4.64, 0.35, 1.60, 0.95));
  // 3 Rolling cylinders (2 lower, 1 upper):
  geos.push(createOrientedPipe(7.20, 6.70, 5.00, 9.20, 6.70, 5.00, 0.16));
  geos.push(createOrientedPipe(7.20, 7.70, 5.00, 9.20, 7.70, 5.00, 0.16));
  geos.push(createOrientedPipe(7.20, 7.20, 5.35, 9.20, 7.20, 5.35, 0.18));
  // Electric drive motor & reduction gearbox casing
  geos.push(createOrientedBox(6.50, 7.20, 4.04, 0.75, 0.95, 0.65));

  // =========================================================================
  // E. SEAWALL PUMP PUMP CASINGS & MOTORS
  // =========================================================================
  // Pump 1: horizontal split-case pump volute at u = 7.60, v = 12.80
  geos.push(createOrientedCylinder(7.60, 12.80, 4.59, 0.38, 0.38, 0.45));
  // Electric drive motor (cylindrical stator with finned casing)
  geos.push(createOrientedCylinder(7.60, 12.00, 4.59, 0.32, 0.32, 0.65));

  // Pump 2: horizontal split-case pump volute at u = 8.80, v = 12.80
  geos.push(createOrientedCylinder(8.80, 12.80, 4.59, 0.38, 0.38, 0.45));
  geos.push(createOrientedCylinder(8.80, 12.00, 4.59, 0.32, 0.32, 0.65));

  // Electrical control panel cabinet shell mounted on south wall at u = 10.30, v = 16.60
  geos.push(createOrientedBox(10.30, 16.60, 4.60, 0.30, 0.75, 1.20));

  // =========================================================================
  // F. TOURIST OBSERVATION DECK TIMBER DECKING OVERLAYS (第3見学場 2009-2013)
  // =========================================================================
  // Non-slip timber boardwalk planks laid over concrete along east viewing corridor:
  // u in [9.45, 10.55], v in [2.6, 15.8] at Y = 4.06m
  for (let v = 2.70; v <= 15.60; v += 0.28) {
    geos.push(createOrientedBox(10.00, v, 4.04, 1.10, 0.24, 0.04));
  }
  // Southern viewing terrace timber decking: u in [6.2, 9.40], v in [15.8, 16.7]
  for (let u = 6.30; u <= 9.30; u += 0.28) {
    geos.push(createOrientedBox(u, 16.25, 4.04, 0.24, 0.90, 0.04));
  }

  return mergeGeometries(geos);
}

// ---------------------------------------------------------------------------
// 4. MARINE DETERIORATION & SCREE GEOMETRY
// (Collapsed Slab Chunks, Weathered Scree, Coal Silt Drifts)
// ---------------------------------------------------------------------------
export function createProwDebrisGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Collapsed roof slab chunks lying across bay floors (reflecting circa-2013 reality)
  const slabChunks: [number, number, number, number, number, number][] = [
    // [u, v, y, du, dv, dy]
    [1.80, 3.50, 4.04, 1.60, 1.20, 0.22],
    [3.20, 5.80, 4.04, 1.40, 1.50, 0.25],
    [1.20, 7.80, 4.04, 1.10, 0.90, 0.18],
    [3.80, 10.50, 4.04, 1.50, 1.10, 0.24],
    [2.10, 15.20, 4.04, 1.80, 1.40, 0.26],
    [7.40, 4.20, 4.04, 1.30, 1.10, 0.20],
    [6.80, 10.80, 4.04, 1.50, 1.30, 0.22],
    [8.90, 11.20, 4.04, 1.20, 0.95, 0.18],
    [7.20, 15.60, 4.04, 1.40, 1.20, 0.24],
    // Outside south seawall breach:
    [2.50, 17.80, 3.80, 1.80, 1.60, 0.35],
    [4.20, 18.20, 3.75, 1.50, 1.40, 0.30],
  ];

  for (const [su, sv, sy, sdu, sdv, sdy] of slabChunks) {
    const geo = new THREE.BoxGeometry(sdu, sdy, sdv);
    // Slight random tilt to look like fractured collapsed concrete
    geo.rotateX(((su * 13 + sv * 7) % 5 - 2) * 0.04);
    geo.rotateZ(((su * 7 + sv * 11) % 5 - 2) * 0.04);
    geo.rotateY(PROW_ROT_Y);
    const [wx, wy, wz] = toProwWorld(su, sv, sy + sdy / 2);
    geo.translate(wx, wy, wz);
    geos.push(geo);
  }

  // Sandstone gravel & marine scree mounds accumulated against seawall base (u in [0.2, 0.9]):
  for (let v = 1.0; v <= 16.5; v += 2.2) {
    geos.push(createOrientedCylinder(0.55, v, 4.04, 0.40, 0.70, 0.16, 6));
  }

  // Bituminous coal fines & sludge drifts accumulated around machine plinths:
  geos.push(createOrientedBox(2.80, 7.10, 4.04, 2.40, 0.80, 0.08));
  geos.push(createOrientedBox(3.90, 12.30, 4.04, 1.80, 0.60, 0.06));
  geos.push(createOrientedBox(8.20, 5.20, 4.04, 2.60, 0.70, 0.07));

  return mergeGeometries(geos);
}

// ---------------------------------------------------------------------------
// 5. COASTAL VEGETATION GEOMETRY (Halophytic Maritime Ferns)
// ---------------------------------------------------------------------------
export function createProwVegetationGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Pteris vittata (ladder brake ferns) growing in damp foundation joints,
  // wall recesses, and along the sheltered western seawall base:
  const plantSpots: [number, number, number][] = [
    [0.35, 2.50, 4.04],
    [0.35, 6.20, 4.04],
    [0.35, 12.80, 4.04],
    [0.35, 15.90, 4.04],
    [5.45, 1.80, 4.04],
    [5.45, 9.20, 4.04],
    [5.45, 15.80, 4.04],
    [10.40, 3.80, 4.04],
    [10.40, 14.20, 4.04],
    [1.40, 14.80, 4.39], // At quench tank rim
    [2.80, 0.35, 4.04],  // North wall base
    [3.10, 16.70, 4.04], // South breach threshold
  ];

  for (const [pu, pv, py] of plantSpots) {
    // 5 fan fronds radiating outward
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2 + (pu * 3 + pv * 5);
      const frondLen = 0.45 + ((f * 7) % 3) * 0.12;
      const fGeo = new THREE.PlaneGeometry(0.12, frondLen);
      fGeo.rotateX(Math.PI / 4); // tilted outward
      fGeo.rotateY(ang);
      fGeo.rotateY(PROW_ROT_Y);
      const [wx, wy, wz] = toProwWorld(pu, pv, py + frondLen * 0.3);
      fGeo.translate(wx, wy, wz);
      geos.push(fGeo);
    }
  }

  return mergeGeometries(geos);
}
