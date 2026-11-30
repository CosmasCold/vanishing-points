/**
 * hashimaManagementOfficeGeometry.ts
 *
 * Dedicated AAA Architectural Reconstruction for the General Colliery Management Building
 * (総合事務所跡 · OSM 507180766), including:
 * 1. Monolithic Extruded Foundation Slab, Bedrock Frost Footings, 2-Storey RC Column Grid,
 *    Tie Beams with Knee Haunches, Distinctive Rounded Exterior Corner (R=1.2m),
 *    Cantilevered Entrance Canopy, Communal Bathhouse Basins, Concrete Dog-Leg Staircase,
 *    Surviving 2F Slabs, Broken Slab Edges, and Meeting Room Bridge Abutment Corbel.
 * 2. Historic Third Shaft Winding Engine Room (第3竪坑巻立場跡 · Meiji 1896) Monumental
 *    British-Bond Red-Brick Masonry Walls, 3 Semi-Circular Roman Brick Arches on North
 *    Facade (with center traversable gateway), 2 Interior Brick Arches, Weathered Parapets,
 *    and Massive Stepped Brick/Concrete Winding-Drum Engine Pedestals.
 * 3. Exposed 22mm Column Rebar Cages, Stair & Gallery Handrails, Meeting Room Bridge Cantilever
 *    I-Beams, Bathhouse Water Supply Headers & Drop Risers, Agari-yu Manifold, Cast-Iron
 *    Drain Grates, and Steel Shift Tag Board ("出勤札掛") Frame.
 * 4. Glazed Ceramic Tile Basin Linings, Splash Wainscoting, Bullnose Curbs & Seated Ledges.
 * 5. Structural Spalled Concrete Chunks, Fallen Red-Brick Scree, Shattered Tile Shards,
 *    and Anthracite Coal Silt / Sediment Drifts.
 * 6. Coastal Brake Ferns (Pteris vittata) & Maritime Spleenworts in Moist Foundation Recesses.
 */

import * as THREE from "three";

// ---------------------------------------------------------------------------
// Surveyed Footprint & Coordinate Frame
// ---------------------------------------------------------------------------
export const OFFICE_SURVEY_POINTS: [number, number][] = [
  [25.60, 145.61], // P0: Southwest corner (rounded entrance corner)
  [45.06, 154.65], // P1: South corner
  [50.64, 140.91], // P2: Southeast recess corner
  [55.24, 142.82], // P3: East wing south corner
  [62.41, 124.37], // P4: East wing northeast corner
  [58.02, 122.58], // P5: East wing step corner
  [59.49, 119.03], // P6: North corner (winder bay northeast)
  [39.51, 110.58], // P7: Northwest corner (winder bay northwest)
];

// Origin at P7 (Northwest winder bay corner)
export const OFFICE_ORIGIN = [39.51, 110.58] as const;

// Primary structural axes (aligned within 1 deg to polygon edges):
// U-axis: Longitudinal south-southeast along Edge 7 -> 0 (azimuth -21.679 deg)
export const U_DIR = [-0.36906, 0.92941] as const;
// V-axis: Transverse east-northeast along Edge 7 -> 6 (orthogonal to U)
export const V_DIR = [0.92941, 0.36906] as const;

// Three.js rotation angle around Y for local (v = localX, u = localZ)
export const OFFICE_ROT_Y = -0.37837; // radians (~ -21.68 deg)

/**
 * Transforms local (u, v, y) to world (x, y, z).
 * u = longitudinal axis [0, 38.0m] (southward)
 * v = transverse axis [0, 26.5m] (eastward)
 */
export function toOfficeWorld(u: number, v: number, y: number): [number, number, number] {
  const x = OFFICE_ORIGIN[0] + u * U_DIR[0] + v * V_DIR[0];
  const z = OFFICE_ORIGIN[1] + u * U_DIR[1] + v * V_DIR[1];
  return [x, y, z];
}

// ---------------------------------------------------------------------------
// Helper: Merge buffer geometries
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
 * Creates an oriented box placed at local (u, v, y) with local dimensions:
 * du = size along longitudinal axis U
 * dv = size along transverse axis V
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
  const geo = new THREE.BoxGeometry(dv, dy, du);
  geo.rotateY(OFFICE_ROT_Y);
  const [wx, wy, wz] = toOfficeWorld(u, v, yBottom + dy / 2);
  geo.translate(wx, wy, wz);
  return geo;
}

/**
 * Creates an oriented cylinder placed at local (u, v, y).
 */
function createOrientedCylinder(
  u: number,
  v: number,
  yBottom: number,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 16,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments);
  geo.rotateY(OFFICE_ROT_Y);
  const [wx, wy, wz] = toOfficeWorld(u, v, yBottom + height / 2);
  geo.translate(wx, wy, wz);
  return geo;
}

// ===========================================================================
// 1. REINFORCED CONCRETE ARCHITECTURE (Ground Slab, RC Columns, Beams, Slabs)
// ===========================================================================
export function createOfficeConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Monolithic Foundation Slab extruded over the exact 8-point polygon
  // Top of slab is Y = 4.04m, bottom at Y = 3.80m (0.24m slab)
  const slabShape = new THREE.Shape();
  slabShape.moveTo(OFFICE_SURVEY_POINTS[0][0], OFFICE_SURVEY_POINTS[0][1]);
  for (let i = 1; i < OFFICE_SURVEY_POINTS.length; i++) {
    slabShape.lineTo(OFFICE_SURVEY_POINTS[i][0], OFFICE_SURVEY_POINTS[i][1]);
  }
  slabShape.closePath();

  const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  slabGeo.rotateX(Math.PI / 2);
  slabGeo.translate(0, 4.04, 0);
  parts.push(slabGeo);

  // Deep perimeter frost footing down to bedrock Y = 3.32m
  for (let i = 0; i < OFFICE_SURVEY_POINTS.length; i++) {
    const p1 = OFFICE_SURVEY_POINTS[i];
    const p2 = OFFICE_SURVEY_POINTS[(i + 1) % OFFICE_SURVEY_POINTS.length];
    const mx = (p1[0] + p2[0]) / 2;
    const mz = (p1[1] + p2[1]) / 2;
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);

    const footing = new THREE.BoxGeometry(len + 0.1, 0.48, 0.50);
    footing.rotateY(-angle);
    footing.translate(mx, 3.56, mz);
    parts.push(footing);
  }

  // B. Structural RC Columns (0.50m x 0.50m with chamfers)
  // Grid lines:
  // U: [0.25, 7.0, 14.0, 21.0, 28.0, 35.0, 37.75]
  // V: [0.25, 7.0, 14.0, 21.35]
  // East wing columns at V=26.25 for U in [7.0, 14.0, 21.0]
  const uCols = [0.25, 7.0, 14.0, 21.0, 28.0, 35.0, 37.75];
  const vCols = [0.25, 7.0, 14.0, 21.35];

  for (const u of uCols) {
    for (const v of vCols) {
      // Southwest corner u=37.75, v=0.25 is curved entrance, handle separately
      if (u >= 36.5 && v <= 1.0) continue;

      // Determine surviving column height:
      // South wing (u >= 21) survives up to 2F/roof level Y=10.32m or 7.18m
      // Collapsed north bay survives up to Y=7.18m or sheared at Y=8.2m
      let colTopY = 7.18;
      if (u >= 24.0) {
        colTopY = (v <= 14.0) ? 10.32 : 9.80;
      } else if (u >= 14.0) {
        colTopY = (v === 14.0 || v === 7.0) ? 9.20 : 7.18;
      } else {
        colTopY = (v === 0.25 || v === 21.35) ? 7.18 : 6.80;
      }

      // Spread footing
      parts.push(createOrientedBox(u, v, 3.44, 0.85, 0.85, 0.60));
      // Main column shaft
      parts.push(createOrientedBox(u, v, 4.04, 0.50, 0.50, colTopY - 4.04));

      // Capital / knee haunches at 2F tie beam level
      if (colTopY >= 7.18) {
        parts.push(createOrientedBox(u, v, 6.78, 0.70, 0.70, 0.40));
      }
    }
  }

  // East wing annex columns (V = 26.25)
  for (const u of [7.0, 14.0, 21.0]) {
    parts.push(createOrientedBox(u, 26.25, 3.44, 0.85, 0.85, 0.60));
    parts.push(createOrientedBox(u, 26.25, 4.04, 0.48, 0.48, 7.18 - 4.04));
    parts.push(createOrientedBox(u, 26.25, 6.78, 0.68, 0.68, 0.40));
  }

  // C. 1F RC Tie Beams & Spandrels (Y = 6.70 to 7.18m)
  // Longitudinal beams along V lines
  for (const v of vCols) {
    for (let i = 0; i < uCols.length - 1; i++) {
      const u1 = uCols[i], u2 = uCols[i + 1];
      if (u1 >= 35.0 && v <= 1.0) continue;
      const uMid = (u1 + u2) / 2;
      const du = u2 - u1 - 0.40;
      parts.push(createOrientedBox(uMid, v, 6.70, du, 0.38, 0.48));
    }
  }

  // Transverse beams along U lines
  for (const u of uCols) {
    for (let j = 0; j < vCols.length - 1; j++) {
      const v1 = vCols[j], v2 = vCols[j + 1];
      if (u >= 36.5 && v1 <= 1.0) continue;
      const vMid = (v1 + v2) / 2;
      const dv = v2 - v1 - 0.40;
      parts.push(createOrientedBox(u, vMid, 6.70, 0.38, dv, 0.48));
    }
  }

  // East wing tie beams
  for (const u of [7.0, 14.0, 21.0]) {
    parts.push(createOrientedBox(u, (21.35 + 26.25) / 2, 6.70, 0.38, 4.5, 0.48));
  }
  for (let i = 0; i < 2; i++) {
    const u1 = [7.0, 14.0][i], u2 = [14.0, 21.0][i];
    parts.push(createOrientedBox((u1 + u2) / 2, 26.25, 6.70, u2 - u1 - 0.40, 0.38, 0.48));
  }

  // D. Distinctive Rounded Exterior Corner (R = 1.2m) at Southwest Entrance (P0)
  // Local u ~ 37.0, v ~ 0.8: smooth curved cylinder segment
  const cornerR = 1.20;
  const cornerSegs = 16;
  const cornerU = 36.40, cornerV = 1.30;
  for (let i = 0; i < cornerSegs; i++) {
    const a1 = (Math.PI / 2) * (i / cornerSegs);
    const a2 = (Math.PI / 2) * ((i + 1) / cornerSegs);
    const aMid = (a1 + a2) / 2;
    // Radial offset in local (v, -u)
    const du = -cornerR * Math.sin(aMid);
    const dv = -cornerR * Math.cos(aMid);
    const segLen = cornerR * (Math.PI / 2 / cornerSegs);
    parts.push(createOrientedBox(cornerU + du, cornerV + dv, 4.04, segLen + 0.04, 0.28, 3.14));
    // 2F curved parapet
    parts.push(createOrientedBox(cornerU + du, cornerV + dv, 7.18, segLen + 0.04, 0.28, 1.20));
  }

  // Cantilevered Entrance Canopy at Y = 6.20m above SW entrance portal
  // Extends out from u = 35.2 to 38.0, v = 1.8 to 4.8
  const canopy = createOrientedBox(36.6, 3.3, 6.18, 2.4, 3.2, 0.18);
  parts.push(canopy);
  // Rounded bullnose trim on canopy front
  for (let i = 0; i < 8; i++) {
    const ca = (Math.PI / 2) * (i / 8);
    const cdu = 1.2 * Math.cos(ca);
    const cdv = 1.6 * Math.sin(ca);
    parts.push(createOrientedBox(36.6 + cdu * 0.4, 3.3 + cdv * 0.4, 6.16, 0.3, 0.3, 0.22));
  }

  // E. 1F Concrete Partition Walls & Doorways
  // 1. South facade wall (u = 37.75, v in [4.5, 21.35]): administrative entrance & windows
  // Left wall segment
  parts.push(createOrientedBox(37.75, 5.5, 4.04, 0.24, 2.2, 3.14));
  // Door lintel above SW entrance (v in [2.0, 4.4], opening from Y=4.04 to 6.34m)
  parts.push(createOrientedBox(37.75, 3.2, 6.34, 0.24, 2.4, 0.84));
  // Windows along south facade
  parts.push(createOrientedBox(37.75, 10.5, 4.04, 0.24, 1.8, 1.0)); // Sill
  parts.push(createOrientedBox(37.75, 10.5, 6.44, 0.24, 1.8, 0.74)); // Lintel
  parts.push(createOrientedBox(37.75, 12.0, 4.04, 0.24, 1.2, 3.14)); // Pier
  parts.push(createOrientedBox(37.75, 15.0, 4.04, 0.24, 1.8, 1.0)); // Sill
  parts.push(createOrientedBox(37.75, 15.0, 6.44, 0.24, 1.8, 0.74)); // Lintel
  parts.push(createOrientedBox(37.75, 18.0, 4.04, 0.24, 4.2, 3.14)); // Solid east corner

  // 2. West facade wall (v = 0.25):
  // Miner shift entrance at u = 24.0 (opening width 1.8m, height 2.6m)
  parts.push(createOrientedBox(17.5, 0.25, 4.04, 6.2, 0.24, 3.14));
  parts.push(createOrientedBox(24.0, 0.25, 6.64, 2.0, 0.24, 0.54)); // Door lintel
  parts.push(createOrientedBox(30.5, 0.25, 4.04, 11.0, 0.24, 3.14));

  // 3. Central corridor dividing wall (v = 9.5m, u in [14.0, 35.0]):
  // Separates bathhouse from administrative bullpen
  parts.push(createOrientedBox(16.5, 9.5, 4.04, 4.2, 0.20, 3.14));
  // Doorway into bathhouse at u = 19.5 (opening 1.6m wide, 2.4m high)
  parts.push(createOrientedBox(19.5, 9.5, 6.44, 1.8, 0.20, 0.74));
  parts.push(createOrientedBox(24.5, 9.5, 4.04, 8.2, 0.20, 3.14));
  // Doorway into admin bullpen at u = 29.5
  parts.push(createOrientedBox(29.5, 9.5, 6.44, 1.8, 0.20, 0.74));
  parts.push(createOrientedBox(33.5, 9.5, 4.04, 6.2, 0.20, 3.14));

  // F. Communal Miners' Bathhouse (鉱員用共同浴場) Basins
  // 1. Pool 1: Preliminary washdown pool (u in [15.5, 21.0], v in [1.2, 4.0])
  // Depressed basin floor at Y = 3.59m (0.45m depth)
  // Basin curb walls (0.24m wide, height up to Y = 4.24m, 0.20m above floor)
  parts.push(createOrientedBox(15.38, 2.60, 3.59, 0.24, 3.0, 0.65)); // North curb
  parts.push(createOrientedBox(21.12, 2.60, 3.59, 0.24, 3.0, 0.65)); // South curb
  parts.push(createOrientedBox(18.25, 1.08, 3.59, 5.5, 0.24, 0.65)); // West curb
  parts.push(createOrientedBox(18.25, 4.12, 3.59, 5.5, 0.24, 0.65)); // East curb
  // Pool 1 Entry Steps (3 concrete steps into basin)
  for (let s = 0; s < 3; s++) {
    const sy = 4.04 - (s + 1) * 0.15;
    parts.push(createOrientedBox(20.5 - s * 0.32, 2.60, sy, 0.32, 2.2, 0.16));
  }

  // 2. Pool 2: Deep communal saltwater soaking tub (u in [22.5, 29.5], v in [1.2, 4.8])
  // Depressed basin floor at Y = 3.39m (0.65m depth)
  // Basin curb walls (0.28m wide, top at Y = 4.34m, 0.30m above room floor)
  parts.push(createOrientedBox(22.36, 3.00, 3.39, 0.28, 3.8, 0.95)); // North curb
  parts.push(createOrientedBox(29.64, 3.00, 3.39, 0.28, 3.8, 0.95)); // South curb
  parts.push(createOrientedBox(26.00, 1.06, 3.39, 7.0, 0.28, 0.95)); // West curb
  parts.push(createOrientedBox(26.00, 4.94, 3.39, 7.0, 0.28, 0.95)); // East curb
  // Seated perimeter ledge inside Pool 2 (width 0.40m, at Y = 3.75m)
  parts.push(createOrientedBox(26.00, 1.46, 3.39, 6.4, 0.40, 0.36)); // West ledge
  parts.push(createOrientedBox(26.00, 4.54, 3.39, 6.4, 0.40, 0.36)); // East ledge
  parts.push(createOrientedBox(22.76, 3.00, 3.39, 0.40, 2.8, 0.36)); // North ledge
  // Pool 2 Entry Steps (3 steps from north curb into tub)
  for (let s = 0; s < 3; s++) {
    const sy = 4.04 - (s + 1) * 0.21;
    parts.push(createOrientedBox(23.2 + s * 0.34, 3.00, sy, 0.34, 1.8, 0.22));
  }

  // 3. Pool 3: Agari-yu (上がり湯) freshwater rinse trough (u in [17.0, 22.0], v in [5.8, 7.4])
  // Raised concrete trough basin (curb rim at Y = 4.54m, 0.50m above floor)
  parts.push(createOrientedBox(16.88, 6.60, 4.04, 0.24, 1.8, 0.50)); // North wall
  parts.push(createOrientedBox(22.12, 6.60, 4.04, 0.24, 1.8, 0.50)); // South wall
  parts.push(createOrientedBox(19.50, 5.68, 4.04, 5.0, 0.24, 0.50)); // West wall
  parts.push(createOrientedBox(19.50, 7.52, 4.04, 5.0, 0.24, 0.50)); // East wall
  parts.push(createOrientedBox(19.50, 6.60, 4.04, 4.8, 1.4, 0.16)); // Trough raised floor

  // Bathhouse perimeter drainage channels (0.20m wide x 0.08m deep)
  for (const vu of [0.65, 5.4, 8.8]) {
    parts.push(createOrientedBox(22.5, vu, 3.96, 16.0, 0.22, 0.08));
  }

  // G. Concrete Dog-Leg Staircase (Central Stair Core: u in [17.0, 22.8], v in [10.5, 13.5])
  // Climbs from 1F (Y = 4.04m) to 2F (Y = 7.18m)
  // Lower flight: 9 steps ascending south along v = 11.2m
  const numSteps = 9;
  const stepRise = (5.61 - 4.04) / numSteps; // ~0.174m
  const stepTread = 0.28;
  for (let s = 0; s < numSteps; s++) {
    const su = 17.5 + s * stepTread;
    const sy = 4.04 + s * stepRise;
    // Step tread & riser
    parts.push(createOrientedBox(su, 11.2, sy, stepTread + 0.02, 1.20, stepRise + 0.02));
    // Under-step solid wedge/stringer
    parts.push(createOrientedBox(su, 11.2, 4.04, stepTread + 0.02, 1.20, sy - 4.04));
  }

  // Intermediate Landing at Y = 5.61m (u in [20.0, 22.6], v in [10.5, 13.2])
  parts.push(createOrientedBox(21.3, 11.85, 5.43, 2.6, 2.7, 0.18));
  // Landing support pillar
  parts.push(createOrientedBox(22.2, 11.85, 4.04, 0.40, 0.40, 1.39));

  // Upper flight: 9 steps ascending north along v = 12.5m from Y = 5.61 to Y = 7.18m
  for (let s = 0; s < numSteps; s++) {
    const su = 20.0 - s * stepTread;
    const sy = 5.61 + s * stepRise;
    parts.push(createOrientedBox(su, 12.5, sy, stepTread + 0.02, 1.20, stepRise + 0.02));
    parts.push(createOrientedBox(su, 12.5, 5.43, stepTread + 0.02, 1.20, sy - 5.43));
  }

  // H. Surviving Second-Floor Concrete Slabs (Y = 7.18m to 7.40m, thickness 0.22m)
  // South administrative wing surviving slab (u in [24.0, 37.75], v in [6.5, 21.35])
  parts.push(createOrientedBox(30.87, 13.92, 7.18, 13.5, 14.5, 0.22));

  // 2F Stairwell upper gallery & landing slab (u in [16.8, 24.0], v in [9.5, 13.5])
  parts.push(createOrientedBox(20.4, 11.5, 7.18, 7.0, 3.8, 0.22));

  // 2F West office / bathhouse roof surviving slab (u in [24.0, 36.5], v in [0.25, 6.5])
  parts.push(createOrientedBox(30.25, 3.37, 7.18, 12.2, 6.0, 0.22));

  // Broken jagged slab edges: irregular stepped break chunks along u = 24.0 (collapsed north edge)
  for (let bx = 0; bx < 10; bx++) {
    const bu = 23.8 + (bx % 3) * 0.18;
    const bv = 1.0 + bx * 2.0;
    parts.push(createOrientedBox(bu, bv, 7.16, 0.45, 0.90, 0.26));
  }

  // 2F South Perimeter Parapet & Window Openings (Y = 7.40 to 8.60m)
  parts.push(createOrientedBox(37.75, 5.5, 7.40, 0.22, 2.2, 1.20));
  parts.push(createOrientedBox(37.75, 10.5, 7.40, 0.22, 1.8, 0.90)); // Sill
  parts.push(createOrientedBox(37.75, 12.0, 7.40, 0.22, 1.2, 2.20)); // Pier
  parts.push(createOrientedBox(37.75, 15.0, 7.40, 0.22, 1.8, 0.90)); // Sill
  parts.push(createOrientedBox(37.75, 18.0, 7.40, 0.22, 4.2, 2.20));

  // I. Meeting Room Connection: 2F Bridge Abutment & Cantilever Corbels
  // Located on south wall at u = 37.75, v in [2.4, 5.4], Y = 7.18m
  // 2F doorway threshold out to bridge
  const bridgeThreshold = createOrientedBox(38.30, 3.90, 7.18, 1.20, 2.40, 0.24);
  parts.push(bridgeThreshold);
  // Twin monolithic concrete corbel brackets extending south toward Meeting Hall
  for (const cv of [2.80, 5.00]) {
    // Tapered cantilever bracket: 1.4m projection, 0.40m wide, 0.65m deep
    const corbel = createOrientedBox(38.45, cv, 6.55, 1.50, 0.40, 0.65);
    parts.push(corbel);
  }

  // J. Reception Counter & Interior Plinths (Administrative Bullpen)
  // Reception counter plinth (u = 32.5, v in [6.8, 10.0], height 1.05m)
  parts.push(createOrientedBox(32.5, 8.4, 4.04, 0.65, 3.2, 1.05));
  // Counter top overhang
  parts.push(createOrientedBox(32.5, 8.4, 5.04, 0.75, 3.3, 0.08));

  // Finance office safe vault plinth (u = 35.0, v = 18.5)
  parts.push(createOrientedBox(35.0, 18.5, 4.04, 2.2, 2.2, 0.45));

  // K. Roof Remnants (Y = 10.10 to 10.32m)
  // Tie-beam frames and parapet caps over surviving south wing
  for (const v of [7.0, 14.0]) {
    parts.push(createOrientedBox(30.87, v, 10.00, 13.5, 0.38, 0.35));
  }
  for (const u of [28.0, 35.0]) {
    parts.push(createOrientedBox(u, 10.5, 10.00, 0.38, 7.0, 0.35));
  }
  // Stair penthouse roof slab fragment
  parts.push(createOrientedBox(18.5, 11.5, 10.00, 3.5, 3.5, 0.20));

  return mergeGeometries(parts);
}

// ===========================================================================
// 2. HISTORIC RED-BRICK MASONRY ARCHITECTURE (Third Shaft Winder Meiji 1896)
// ===========================================================================
export function createOfficeBrickGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. North Facade Brick Wall (u = 0.22m, v in [0, 21.6m])
  // Solid 0.45m thick British-bond brick masonry
  // Height: 3.6m to 6.8m, with authentic semi-circular roman arches

  // Three monumental arches:
  // Arch 1: v = 4.0m (window arch)
  // Arch 2: v = 10.8m (main traversable gateway portal)
  // Arch 3: v = 17.6m (window arch)
  const archCentersV = [4.0, 10.8, 17.6];
  const archSpan = 2.0; // 2.0m clear opening
  const archRadius = archSpan / 2; // 1.0m
  const springY = 6.00; // Impost / springline level
  const wallThick = 0.48;

  // Solid wall piers between arches:
  // Pier 0: v in [0, 2.8]
  parts.push(createOrientedBox(0.22, 1.4, 4.04, wallThick, 2.8, 6.20 - 4.04));
  // Pier 1: v in [5.2, 9.6]
  parts.push(createOrientedBox(0.22, 7.4, 4.04, wallThick, 4.4, 6.80 - 4.04));
  // Pier 2: v in [12.0, 16.4]
  parts.push(createOrientedBox(0.22, 14.2, 4.04, wallThick, 4.4, 6.60 - 4.04));
  // Pier 3: v in [18.8, 21.6]
  parts.push(createOrientedBox(0.22, 20.2, 4.04, wallThick, 2.8, 5.80 - 4.04));

  // Spandrel brickwork above springline across all piers
  parts.push(createOrientedBox(0.22, 7.4, 6.80, wallThick, 4.4, 0.40));
  parts.push(createOrientedBox(0.22, 14.2, 6.60, wallThick, 4.4, 0.40));

  // Window sills under Arch 1 and Arch 3
  parts.push(createOrientedBox(0.22, 4.0, 4.04, wallThick, archSpan + 0.1, 0.95)); // Arch 1 sill
  parts.push(createOrientedBox(0.22, 17.6, 4.04, wallThick, archSpan + 0.1, 0.95)); // Arch 3 sill
  // Note: Arch 2 (v=10.8) has NO sill - it is fully open from floor Y=4.04m for player traversal!

  // Semi-Circular Arch Rings: Physically constructed with radial brick voussoirs
  const numVoussoirs = 14;
  for (const cv of archCentersV) {
    for (let i = 0; i < numVoussoirs; i++) {
      const a1 = Math.PI * (i / numVoussoirs);
      const a2 = Math.PI * ((i + 1) / numVoussoirs);
      const aMid = (a1 + a2) / 2;

      // Radial offsets
      const rInner = archRadius;
      const rOuter = archRadius + 0.32; // Double header brick course
      const rMid = (rInner + rOuter) / 2;
      const vOffset = -rMid * Math.cos(aMid);
      const yOffset = rMid * Math.sin(aMid);

      const voussoirW = rMid * (Math.PI / numVoussoirs);
      const voussoirH = rOuter - rInner;

      const vBox = new THREE.BoxGeometry(voussoirW + 0.02, voussoirH + 0.02, wallThick);
      vBox.rotateZ(aMid - Math.PI / 2);
      vBox.rotateY(OFFICE_ROT_Y);

      const [wx, wy, wz] = toOfficeWorld(0.22, cv + vOffset, springY + yOffset);
      vBox.translate(wx, wy, wz);
      parts.push(vBox);
    }

    // Prominent brick keystone at crown
    const keystone = new THREE.BoxGeometry(0.36, 0.46, wallThick + 0.06);
    keystone.rotateY(OFFICE_ROT_Y);
    const [kx, ky, kz] = toOfficeWorld(0.22, cv, springY + archRadius + 0.20);
    keystone.translate(kx, ky, kz);
    parts.push(keystone);

    // Weathered parapet brickwork above arch crown
    const crownTop = springY + archRadius + 0.35;
    parts.push(createOrientedBox(0.22, cv, crownTop, wallThick, archSpan + 0.6, 0.55));
  }

  // Stepped fractured brick top profile (missing masonry weathering)
  for (let s = 0; s < 8; s++) {
    const sv = 1.0 + s * 2.6;
    const sy = 6.20 + (s % 3) * 0.22;
    parts.push(createOrientedBox(0.22, sv, sy, wallThick, 0.85, 0.24));
  }

  // B. West Brick Wall of Winding Bay (v = 0.22m, u in [0, 14.0m])
  // Wall piers and two arched windows facing west colliery yard
  parts.push(createOrientedBox(2.2, 0.22, 4.04, 4.0, wallThick, 6.20 - 4.04));
  parts.push(createOrientedBox(7.0, 0.22, 4.04, 2.0, wallThick, 0.95)); // Sill
  // West arch voussoirs at u = 7.0
  for (let i = 0; i < 10; i++) {
    const aMid = Math.PI * ((i + 0.5) / 10);
    const vOffset = 0;
    const uOffset = -0.9 * Math.cos(aMid);
    const yOffset = 0.9 * Math.sin(aMid);
    const vb = new THREE.BoxGeometry(wallThick, 0.28, 0.26);
    vb.rotateX(aMid - Math.PI / 2);
    vb.rotateY(OFFICE_ROT_Y);
    const [wx, wy, wz] = toOfficeWorld(7.0 + uOffset, 0.22, 5.80 + yOffset);
    vb.translate(wx, wy, wz);
    parts.push(vb);
  }
  parts.push(createOrientedBox(10.5, 0.22, 4.04, 4.0, wallThick, 6.40 - 4.04));

  // C. Interior Transverse Brick Dividing Wall (u = 13.8m, v in [0, 21.6m])
  // Divides historic Third Shaft winder bay from later RC office complex
  // Features two wide brick arched portals for interior circulation (v = 5.5m and v = 14.5m)
  parts.push(createOrientedBox(13.8, 2.2, 4.04, wallThick, 4.0, 5.80 - 4.04)); // West pier
  // Arch portal at v = 5.5m (width 2.0m, height 2.8m to springline + arch)
  for (let i = 0; i < 10; i++) {
    const aMid = Math.PI * ((i + 0.5) / 10);
    const vOffset = -1.0 * Math.cos(aMid);
    const yOffset = 1.0 * Math.sin(aMid);
    const vb = new THREE.BoxGeometry(0.28, 0.26, wallThick);
    vb.rotateZ(aMid - Math.PI / 2);
    vb.rotateY(OFFICE_ROT_Y);
    const [wx, wy, wz] = toOfficeWorld(13.8, 5.5 + vOffset, 6.00 + yOffset);
    vb.translate(wx, wy, wz);
    parts.push(vb);
  }
  parts.push(createOrientedBox(13.8, 10.0, 4.04, wallThick, 5.0, 6.20 - 4.04)); // Center pier
  // Arch portal at v = 14.5m
  for (let i = 0; i < 10; i++) {
    const aMid = Math.PI * ((i + 0.5) / 10);
    const vOffset = -1.0 * Math.cos(aMid);
    const yOffset = 1.0 * Math.sin(aMid);
    const vb = new THREE.BoxGeometry(0.28, 0.26, wallThick);
    vb.rotateZ(aMid - Math.PI / 2);
    vb.rotateY(OFFICE_ROT_Y);
    const [wx, wy, wz] = toOfficeWorld(13.8, 14.5 + vOffset, 6.00 + yOffset);
    vb.translate(wx, wy, wz);
    parts.push(vb);
  }
  parts.push(createOrientedBox(13.8, 18.5, 4.04, wallThick, 5.0, 5.60 - 4.04)); // East pier

  // D. Massive Stepped Brick/Concrete Winding Engine Pedestals (1896 Steam Winder)
  // Inside Winding Bay: Twin heavy masonry pedestals
  // Pedestal 1: u in [3.5, 10.5], v in [3.0, 5.8]
  // Lower step (Y = 4.04 to 4.84m)
  parts.push(createOrientedBox(7.0, 4.4, 4.04, 7.2, 3.0, 0.80));
  // Upper step (Y = 4.84 to 5.60m)
  parts.push(createOrientedBox(7.0, 4.4, 4.84, 6.4, 2.4, 0.76));
  // Recessed anchor pockets along top
  for (const au of [4.4, 6.0, 7.8, 9.4]) {
    parts.push(createOrientedBox(au, 3.4, 5.40, 0.40, 0.40, 0.25));
    parts.push(createOrientedBox(au, 5.4, 5.40, 0.40, 0.40, 0.25));
  }

  // Pedestal 2: u in [3.5, 10.5], v in [8.2, 11.0]
  // Lower step (Y = 4.04 to 4.84m)
  parts.push(createOrientedBox(7.0, 9.6, 4.04, 7.2, 3.0, 0.80));
  // Upper step (Y = 4.84 to 5.60m)
  parts.push(createOrientedBox(7.0, 9.6, 4.84, 6.4, 2.4, 0.76));
  // Recessed anchor pockets
  for (const au of [4.4, 6.0, 7.8, 9.4]) {
    parts.push(createOrientedBox(au, 8.6, 5.40, 0.40, 0.40, 0.25));
    parts.push(createOrientedBox(au, 10.6, 5.40, 0.40, 0.40, 0.25));
  }

  // Central Cable Drum Pit Curb (recessed between pedestals: v in [5.8, 8.2])
  parts.push(createOrientedBox(3.4, 7.0, 4.04, 0.35, 2.4, 0.35));
  parts.push(createOrientedBox(10.6, 7.0, 4.04, 0.35, 2.4, 0.35));

  return mergeGeometries(parts);
}

// ===========================================================================
// 3. STEEL & IRONWORK (Exposed Rebar, Handrails, Bridge Girders, Piping, Racks)
// ===========================================================================
export function createOfficeSteelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Exposed 22mm Column Rebar Cages on Fractured Column Heads
  // Sheared column clusters in the collapsed northern/central bays
  const shearedCols: [number, number, number][] = [
    [7.0, 7.0, 6.80],
    [7.0, 14.0, 6.80],
    [14.0, 7.0, 7.18],
    [14.0, 14.0, 7.18],
    [21.0, 7.0, 7.18],
    [28.0, 7.0, 8.20],
  ];

  for (const [cu, cv, cy] of shearedCols) {
    // 4 vertical rebar rods per column corner
    for (const [rdu, rdv] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const rodH = 0.55 + Math.abs(rdu * 2.0);
      parts.push(createOrientedCylinder(cu + rdu, cv + rdv, cy, 0.016, 0.016, rodH, 8));
      // Curved hooked tip
      const hookTip = createOrientedBox(cu + rdu + 0.04, cv + rdv, cy + rodH, 0.08, 0.02, 0.02);
      parts.push(hookTip);
    }
    // Perimeter tie stirrups
    for (let sy = cy + 0.15; sy < cy + 0.55; sy += 0.18) {
      parts.push(createOrientedBox(cu, cv - 0.18, sy, 0.02, 0.38, 0.02));
      parts.push(createOrientedBox(cu, cv + 0.18, sy, 0.02, 0.38, 0.02));
      parts.push(createOrientedBox(cu - 0.18, cv, sy, 0.38, 0.02, 0.02));
      parts.push(createOrientedBox(cu + 0.18, cv, sy, 0.38, 0.02, 0.02));
    }
  }

  // Broken 2F slab edge exposed rebar rods (along u = 24.0m)
  for (let r = 0; r < 14; r++) {
    const ru = 23.95 - (r % 3) * 0.08;
    const rv = 1.5 + r * 1.4;
    const rLen = 0.40 + (r % 4) * 0.12;
    // Rod protruding north
    const rebarRod = new THREE.CylinderGeometry(0.012, 0.012, rLen, 6);
    rebarRod.rotateX(Math.PI / 2);
    rebarRod.rotateY(OFFICE_ROT_Y);
    const [wx, wy, wz] = toOfficeWorld(ru - rLen / 2, rv, 7.28);
    rebarRod.translate(wx, wy, wz);
    parts.push(rebarRod);
  }

  // B. Staircase Handrails & 2F Gallery Safety Railings (JIS 40mm pipe)
  // Lower flight handrail (ascending along v = 10.55m from Y=5.04 to 6.61m)
  for (let s = 0; s < 4; s++) {
    const su = 17.6 + s * 0.84;
    const sy = 4.04 + s * 0.52;
    parts.push(createOrientedCylinder(su, 10.55, sy, 0.02, 0.02, 0.95, 8)); // Stanchion
  }
  // Sloped top rail
  const lowerRail = new THREE.BoxGeometry(0.04, 0.05, 3.2);
  lowerRail.rotateX(-0.55);
  lowerRail.rotateY(OFFICE_ROT_Y);
  const [lrx, lry, lrz] = toOfficeWorld(18.9, 10.55, 5.85);
  lowerRail.translate(lrx, lry, lrz);
  parts.push(lowerRail);

  // Upper flight handrail (ascending along v = 13.15m from Y=6.61 to 8.18m)
  for (let s = 0; s < 4; s++) {
    const su = 21.0 - s * 0.84;
    const sy = 5.61 + s * 0.52;
    parts.push(createOrientedCylinder(su, 13.15, sy, 0.02, 0.02, 0.95, 8));
  }
  const upperRail = new THREE.BoxGeometry(0.04, 0.05, 3.2);
  upperRail.rotateX(0.55);
  upperRail.rotateY(OFFICE_ROT_Y);
  const [urx, ury, urz] = toOfficeWorld(19.7, 13.15, 7.42);
  upperRail.translate(urx, ury, urz);
  parts.push(upperRail);

  // 2F Gallery drop-off edge railing (along u = 24.0m, v in [9.5, 13.5])
  for (let gv = 9.5; gv <= 13.5; gv += 1.0) {
    parts.push(createOrientedCylinder(24.05, gv, 7.40, 0.02, 0.02, 1.00, 8));
  }
  parts.push(createOrientedBox(24.05, 11.5, 8.35, 0.04, 4.0, 0.05)); // Top rail
  parts.push(createOrientedBox(24.05, 11.5, 7.85, 0.03, 4.0, 0.04)); // Mid rail

  // C. Meeting Room Bridge Cantilever Steel I-Beams (South 2F Threshold)
  // Rolled steel I-beams (200x100mm) extending 2.8m south from corbels
  for (const bv of [2.80, 5.00]) {
    // Top flange
    parts.push(createOrientedBox(39.15, bv, 7.30, 2.8, 0.16, 0.02));
    // Web
    parts.push(createOrientedBox(39.15, bv, 7.18, 2.8, 0.02, 0.22));
    // Bottom flange
    parts.push(createOrientedBox(39.15, bv, 7.06, 2.8, 0.16, 0.02));
  }
  // Cross bracing angles between bridge beams
  parts.push(createOrientedBox(38.8, 3.9, 7.18, 0.06, 2.2, 0.06));
  parts.push(createOrientedBox(40.2, 3.9, 7.18, 0.06, 2.2, 0.06));

  // D. Bathhouse Process Piping & Water Supply Network
  // 3-inch overhead water header along ceiling (v = 1.10m, Y = 6.40m, u in [15.0, 30.0])
  const headerGeo = new THREE.CylinderGeometry(0.045, 0.045, 15.0, 10);
  headerGeo.rotateX(Math.PI / 2);
  headerGeo.rotateY(OFFICE_ROT_Y);
  const [hx, hy, hz] = toOfficeWorld(22.5, 1.10, 6.40);
  headerGeo.translate(hx, hy, hz);
  parts.push(headerGeo);

  // Pipe drop risers to Pool 1 and Pool 2
  for (const du of [18.5, 26.0]) {
    parts.push(createOrientedCylinder(du, 1.10, 4.30, 0.035, 0.035, 2.10, 8));
    // Gate valve body & handwheel
    parts.push(createOrientedBox(du, 1.10, 5.20, 0.16, 0.16, 0.16));
    parts.push(createOrientedCylinder(du, 1.25, 5.20, 0.12, 0.12, 0.02, 12)); // Wheel
    // Spout nozzle into pool
    parts.push(createOrientedBox(du, 1.30, 4.30, 0.06, 0.35, 0.06));
  }

  // Agari-yu rinse header manifold (u in [17.5, 21.5], v = 5.75m, Y = 4.80m)
  parts.push(createOrientedBox(19.5, 5.75, 4.80, 4.0, 0.05, 0.05));
  // 6 vertical spout risers
  for (let i = 0; i < 6; i++) {
    const su = 17.8 + i * 0.68;
    parts.push(createOrientedCylinder(su, 5.75, 4.54, 0.018, 0.018, 0.32, 8));
    parts.push(createOrientedBox(su, 5.90, 4.70, 0.04, 0.16, 0.04)); // Spout
  }

  // Cast-Iron Floor Drain Sump Grates in Bathhouse Floor
  for (const [gu, gv] of [[18.0, 0.65], [26.0, 0.65], [20.0, 5.40], [28.0, 5.40]]) {
    // Sump frame
    parts.push(createOrientedBox(gu, gv, 4.02, 0.36, 0.36, 0.03));
    // Slotted grate bars
    for (let b = -0.12; b <= 0.12; b += 0.06) {
      parts.push(createOrientedBox(gu + b, gv, 4.04, 0.02, 0.28, 0.02));
    }
  }

  // E. Shift Tag Board ("出勤札掛") Frame (Administrative Entrance Lobby)
  // u = 34.0, v in [2.2, 5.4], freestanding steel angle-iron framework
  // Upright angle posts
  for (const fv of [2.2, 3.8, 5.4]) {
    parts.push(createOrientedBox(34.0, fv, 4.04, 0.05, 0.05, 2.10));
  }
  // Horizontal token rails (6 rows of token slots)
  for (let r = 0; r < 6; r++) {
    const ry = 4.40 + r * 0.28;
    parts.push(createOrientedBox(34.0, 3.8, ry, 0.03, 3.2, 0.04));
  }

  // F. 1896 Winding Pedestal Anchor Studs (36mm threaded bolts)
  for (const pu of [4.4, 6.0, 7.8, 9.4]) {
    for (const pv of [3.4, 5.4, 8.6, 10.6]) {
      parts.push(createOrientedCylinder(pu, pv, 5.60, 0.025, 0.025, 0.32, 8));
      // Heavy hexagonal nut
      parts.push(createOrientedCylinder(pu, pv, 5.82, 0.045, 0.045, 0.06, 6));
    }
  }

  return mergeGeometries(parts);
}

// ===========================================================================
// 4. GLAZED CERAMIC TILES (Bathhouse Pool Linings, Splash Wainscot)
// ===========================================================================
export function createOfficeTileGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Pool 1 Interior Ceramic Tile Linings (u in [15.5, 21.0], v in [1.2, 4.0])
  // Tiled basin floor at Y = 3.60m
  parts.push(createOrientedBox(18.25, 2.60, 3.60, 5.4, 2.7, 0.02));
  // Inner vertical tiled walls
  parts.push(createOrientedBox(15.52, 2.60, 3.60, 0.03, 2.7, 0.62));
  parts.push(createOrientedBox(20.98, 2.60, 3.60, 0.03, 2.7, 0.62));
  parts.push(createOrientedBox(18.25, 1.22, 3.60, 5.4, 0.03, 0.62));
  parts.push(createOrientedBox(18.25, 3.98, 3.60, 5.4, 0.03, 0.62));
  // Bullnose ceramic curb cap
  parts.push(createOrientedBox(18.25, 1.15, 4.25, 5.6, 0.20, 0.03));
  parts.push(createOrientedBox(18.25, 4.05, 4.25, 5.6, 0.20, 0.03));

  // B. Pool 2 Deep Soaking Tub Interior Tiles (u in [22.5, 29.5], v in [1.2, 4.8])
  // Tiled basin bottom at Y = 3.40m
  parts.push(createOrientedBox(26.00, 3.00, 3.40, 6.9, 3.5, 0.02));
  // Seated perimeter bench tile tops
  parts.push(createOrientedBox(26.00, 1.46, 3.76, 6.3, 0.38, 0.02));
  parts.push(createOrientedBox(26.00, 4.54, 3.76, 6.3, 0.38, 0.02));
  parts.push(createOrientedBox(22.76, 3.00, 3.76, 0.38, 2.7, 0.02));
  // Inner vertical tiled walls
  parts.push(createOrientedBox(26.00, 1.22, 3.40, 6.9, 0.03, 0.92));
  parts.push(createOrientedBox(26.00, 4.78, 3.40, 6.9, 0.03, 0.92));
  parts.push(createOrientedBox(22.52, 3.00, 3.40, 0.03, 3.5, 0.92));
  parts.push(createOrientedBox(29.48, 3.00, 3.40, 0.03, 3.5, 0.92));
  // Bullnose sitting curb cap
  parts.push(createOrientedBox(26.00, 1.10, 4.35, 7.2, 0.24, 0.03));
  parts.push(createOrientedBox(26.00, 4.90, 4.35, 7.2, 0.24, 0.03));
  parts.push(createOrientedBox(22.40, 3.00, 4.35, 0.24, 3.7, 0.03));
  parts.push(createOrientedBox(29.60, 3.00, 4.35, 0.24, 3.7, 0.03));

  // C. Agari-yu Trough Interior Tiles (u in [17.0, 22.0], v in [5.8, 7.4])
  parts.push(createOrientedBox(19.50, 6.60, 4.21, 4.7, 1.3, 0.02));
  parts.push(createOrientedBox(19.50, 5.82, 4.20, 4.7, 0.03, 0.34));
  parts.push(createOrientedBox(19.50, 7.38, 4.20, 4.7, 0.03, 0.34));

  // D. Splash-Zone Tile Wainscot on Adjacent Concrete Walls (1.30m high band)
  // West wall wainscot (v = 0.38m, u in [15.0, 30.5], Y = 4.04 to 5.34m)
  parts.push(createOrientedBox(22.75, 0.38, 4.04, 15.0, 0.02, 1.30));
  // East partition wainscot (v = 9.38m, u in [15.0, 28.0])
  parts.push(createOrientedBox(21.50, 9.38, 4.04, 12.0, 0.02, 1.30));

  return mergeGeometries(parts);
}

// ===========================================================================
// 5. DEBRIS & COLLAPSE (Broken Concrete Slabs, Brick Rubble Scree, Coal Silt)
// ===========================================================================
export function createOfficeDebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Fractured Concrete Slab Chunks under 2F Collapsed Floor
  // Scattered along central hall (u in [8.0, 22.0], v in [4.0, 16.0])
  const slabChunks: [number, number, number, number, number][] = [
    [10.5, 6.2, 0.85, 1.10, 0.24],
    [12.0, 8.5, 1.20, 0.90, 0.22],
    [9.2, 12.0, 0.95, 1.30, 0.26],
    [15.5, 12.5, 1.40, 1.10, 0.24],
    [18.0, 8.0, 1.10, 0.80, 0.22],
    [21.5, 5.5, 0.90, 0.90, 0.24],
    [16.2, 15.0, 1.30, 1.00, 0.25],
    [11.5, 14.5, 0.80, 0.80, 0.20],
  ];

  for (const [cu, cv, du, dv, dy] of slabChunks) {
    const chunk = new THREE.BoxGeometry(dv, dy, du);
    chunk.rotateZ((cv * 0.1) % 0.25);
    chunk.rotateX((cu * 0.1) % 0.25);
    chunk.rotateY(OFFICE_ROT_Y);
    const [wx, wy, wz] = toOfficeWorld(cu, cv, 4.04 + dy / 2);
    chunk.translate(wx, wy, wz);
    parts.push(chunk);
  }

  // B. Red-Brick Rubble Scree at Base of Winding Room Walls
  // Along u = 1.0m (below north arches) and u = 13.0m (below divider wall)
  for (let b = 0; b < 22; b++) {
    const bu = 0.95 + (b % 3) * 0.35;
    const bv = 1.2 + b * 0.88;
    const bSize = 0.18 + (b % 4) * 0.08;
    const brick = new THREE.BoxGeometry(bSize, bSize * 0.65, bSize * 1.2);
    brick.rotateY(OFFICE_ROT_Y + ((b * 0.35) % Math.PI));
    const [wx, wy, wz] = toOfficeWorld(bu, bv, 4.04 + bSize * 0.3);
    brick.translate(wx, wy, wz);
    parts.push(brick);
  }

  for (let b = 0; b < 16; b++) {
    const bu = 13.2 - (b % 3) * 0.30;
    const bv = 2.0 + b * 1.15;
    const bSize = 0.16 + (b % 4) * 0.07;
    const brick = new THREE.BoxGeometry(bSize, bSize * 0.65, bSize * 1.2);
    brick.rotateY(OFFICE_ROT_Y + ((b * 0.45) % Math.PI));
    const [wx, wy, wz] = toOfficeWorld(bu, bv, 4.04 + bSize * 0.3);
    brick.translate(wx, wy, wz);
    parts.push(brick);
  }

  // C. Anthracite Coal Silt & Marine Sediment Mounds in Pool Basins & Corners
  // Low flattened sediment drifts accumulated over 39 years
  const siltMounds: [number, number, number, number, number][] = [
    [18.0, 2.5, 3.2, 1.8, 0.16], // Inside Pool 1 basin
    [26.5, 3.2, 4.5, 2.2, 0.22], // Inside Pool 2 basin
    [19.5, 6.6, 2.8, 0.9, 0.12], // Inside Agari-yu trough
    [36.0, 1.2, 2.0, 1.4, 0.14], // Southwest entrance corner
    [6.0, 7.0, 3.5, 1.6, 0.18],  // Winder cable drum pit
  ];

  for (const [mu, mv, du, dv, dy] of siltMounds) {
    const mound = new THREE.BoxGeometry(dv, dy, du);
    mound.rotateY(OFFICE_ROT_Y);
    // Base at depressed floor or ground floor
    const baseFloorY = (mv <= 4.0 && mu <= 29.5) ? 3.42 : 4.04;
    const [wx, wy, wz] = toOfficeWorld(mu, mv, baseFloorY + dy / 2);
    mound.translate(wx, wy, wz);
    parts.push(mound);
  }

  return mergeGeometries(parts);
}

// ===========================================================================
// 6. COASTAL VEGETATION (Brake Ferns & Spleenworts in Foundation Recesses)
// ===========================================================================
export function createOfficeVegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Pteris vittata fern frond clusters
  const fernSites: [number, number, number][] = [
    [16.0, 1.3, 3.65], // Shaded corner of Pool 1
    [23.0, 1.3, 3.45], // Shaded corner of Pool 2
    [29.0, 4.6, 3.45], // Deep recess in Pool 2
    [37.2, 0.8, 4.04], // Southwest rounded entrance wall base
    [0.5, 10.8, 4.04], // Base of main north arch portal
    [13.5, 5.5, 4.04],  // Interior brick arch jamb base
    [22.2, 11.8, 5.61], // Under stair landing
    [38.2, 3.9, 7.18],  // 2F bridge threshold curb
  ];

  for (const [fu, fv, fy] of fernSites) {
    // 5 radiating curved fern fronds per cluster
    for (let f = 0; f < 5; f++) {
      const angle = (Math.PI * 2 * f) / 5;
      const frondLen = 0.35 + (f % 3) * 0.12;
      const frond = new THREE.PlaneGeometry(0.12, frondLen);
      frond.rotateX(-0.45);
      frond.rotateZ(angle);
      frond.rotateY(OFFICE_ROT_Y);
      const [wx, wy, wz] = toOfficeWorld(fu, fv, fy + frondLen * 0.35);
      frond.translate(wx, wy, wz);
      parts.push(frond);
    }
  }

  return mergeGeometries(parts);
}
