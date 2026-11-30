/**
 * hashimaMeetingHallGeometry.ts
 *
 * Dedicated AAA Historical Reconstruction of the Colliery Meeting Hall
 * (鉱山会議室 / 107号施設 · Facility 107 · OSM 507180767) in Case 09: Hashima Island.
 *
 * HISTORICAL ARCHITECTURAL PROVENANCE:
 * - Facility 107 (会議室): 2-storey reinforced-concrete assembly and conference facility
 *   constructed circa 1935–1940 directly south of the General Colliery Management Building.
 * - Function: Hosted colliery management meetings, safety briefings, shift supervisor assemblies,
 *   and joint labor-management council sessions (労使協議会).
 * - Labor Union Distinction: The official Hashima Coal Mine Labor Union (端島炭鉱労働組合)
 *   headquarters was located in Block 65 (65号棟南棟1F). Facility 107 was the mine administration's
 *   dedicated meeting building.
 * - Elevated Bridge Connection (2階渡り廊下): Second-floor covered skybridge spanning the 4m alleyway
 *   between the Meeting Hall north portal and General Colliery Management Building south 2F threshold.
 *
 * GEOMETRIC SPECIFICATION & CANONICAL MAPPING:
 * - Polygon: OSM 507180767 (8-point surveyed perimeter, Area = 231.08 m2).
 * - Origin: P5 [24.05, 149.57] (Northwest corner facing General Office alleyway).
 * - Principal Longitudinal Axis U: Azimuth -18.943 deg, vector (-0.32463, 0.94604) (southward).
 * - Principal Transverse Axis V: vector (0.94604, 0.32463) (eastward).
 * - Three.js Rotation Angle around Y: ROT_Y = -0.33062 rad (~ -18.943 deg).
 * - 1F Floor Datum: Y = 4.04m (Foundation slab 0.24m, footings to Y = 3.32m).
 * - Stair Intermediate Landing: Y = 5.61m.
 * - 2F Floor Datum: Y = 7.18m (matches General Office bridge threshold).
 * - 2F Roof / Parapet: Y = 10.32m (parapet top Y = 10.95m).
 *
 * COMPONENT BUFFERS:
 * 1. Structural Concrete: Foundation slab, bedrock footings, 2-storey RC columns, tie beams,
 *    stair flights, surviving 2F slabs, south entrance canopy, bridge corbels & deck.
 * 2. Industrial Steel & Metalwork: Bridge I-beams, corrugated canopy framing, stair/gallery pipe railings,
 *    exposed twisted 22mm rebar cages, notice board frames, and electrical fixtures.
 * 3. Meeting Hall Interior Furnishings: 1F assembly tables, benches, presentation rostrum, wooden lectern,
 *    supervisor desks, 2F executive conference table plinth, and chalkboard frames.
 * 4. Marine Deterioration & Scree: Fractured concrete slab chunks, fallen plaster scree,
 *    and anthracite coal silt / sediment drifts.
 * 5. Coastal Vegetation: Maritime brake ferns (Pteris vittata) and spleenworts in damp recesses.
 */

import * as THREE from "three";

// ---------------------------------------------------------------------------
// Surveyed Footprint & Coordinate Frame
// ---------------------------------------------------------------------------
export const MEETING_SURVEY_POINTS: [number, number][] = [
  [20.98, 164.02], // P0: West facade step corner
  [19.45, 172.20], // P1: Southwest corner
  [29.17, 174.37], // P2: Southeast corner
  [30.84, 165.65], // P3: East facade step corner
  [34.92, 153.30], // P4: Northeast corner
  [24.05, 149.57], // P5: Northwest corner (Local Origin)
  [22.30, 154.71], // P6: West wing recess corner
  [23.94, 155.13], // P7: West wing step return
];

// Origin at P5 (Northwest corner)
export const MEETING_ORIGIN = [24.05, 149.57] as const;

// Primary structural axes
export const MEETING_U_DIR = [-0.32463, 0.94604] as const; // Longitudinal south-southeast
export const MEETING_V_DIR = [0.94604, 0.32463] as const;  // Transverse east-northeast
export const MEETING_ROT_Y = -0.33062;                     // -18.943 degrees

/**
 * Transforms local (u, v, y) to world (x, y, z).
 * u = longitudinal axis [0, 23.0m] (southward)
 * v = transverse axis [0, 12.0m] (eastward)
 */
export function toMeetingWorld(u: number, v: number, y: number): [number, number, number] {
  const x = MEETING_ORIGIN[0] + u * MEETING_U_DIR[0] + v * MEETING_V_DIR[0];
  const z = MEETING_ORIGIN[1] + u * MEETING_U_DIR[1] + v * MEETING_V_DIR[1];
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
 * Creates an oriented box placed at local (u, v, yBottom) with local dimensions:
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
  geo.rotateY(MEETING_ROT_Y);
  const [wx, wy, wz] = toMeetingWorld(u, v, yBottom + dy / 2);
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
  geo.rotateY(MEETING_ROT_Y);
  const [wx, wy, wz] = toMeetingWorld(u, v, yBottom + height / 2);
  geo.translate(wx, wy, wz);
  return geo;
}

// ===========================================================================
// 1. STRUCTURAL CONCRETE GEOMETRY (createMeetingConcreteGeometry)
// ===========================================================================
export function createMeetingConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Monolithic Extruded Foundation Slab (conforming to 8-point polygon, Y in [3.80, 4.04m])
  // The shape is authored in world X/Z and turned onto the ground plane by
  // rotateX(+PI/2): (x, y, z) -> (x, -z, y), so a shape y of z_world maps to
  // z_world. Negating the coordinates here mirrors the slab across z = 0 and
  // leaves the hall standing on bare rock with its foundation out at sea.
  const shape = new THREE.Shape();
  shape.moveTo(MEETING_SURVEY_POINTS[0][0], MEETING_SURVEY_POINTS[0][1]);
  for (let i = 1; i < MEETING_SURVEY_POINTS.length; i++) {
    shape.lineTo(MEETING_SURVEY_POINTS[i][0], MEETING_SURVEY_POINTS[i][1]);
  }
  shape.closePath();

  const slabExtrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: false,
  });
  slabExtrude.rotateX(Math.PI / 2);
  slabExtrude.translate(0, 4.04, 0);
  parts.push(slabExtrude);

  // Bedrock frost footings descending into natural rock down to Y = 3.32m
  const footingExtrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.48,
    bevelEnabled: false,
  });
  footingExtrude.rotateX(Math.PI / 2);
  footingExtrude.translate(0, 3.80, 0);
  parts.push(footingExtrude);

  // B. 2-Storey Reinforced-Concrete Column Grid (0.45 x 0.45m columns)
  // Longitudinal grid: u in [0.0, 5.5, 11.0, 16.5, 22.0]
  // Transverse grid: v in [0.0 (north only), 1.75, 6.6, 11.4]
  const colU = [0.0, 5.5, 11.0, 16.5, 22.0];
  const colV = [1.75, 6.6, 11.4];

  for (const u of colU) {
    for (const v of colV) {
      // Skip southwest recess corner (u = 0.0, v = 1.75 uses v = 0.0 for north wing)
      let actualV = v;
      if (u <= 5.4 && v === 1.75) actualV = 0.0;

      // Determine column survival height:
      // North bridge bay (u <= 5.5) and south executive wing (u >= 16.5) survive to roof (Y = 10.32m)
      // Central collapsed bay (u = 11.0) spalled/sheared at 2F level Y = 7.18m or Y = 8.5m
      let colTopY = 10.32;
      if (u === 11.0) {
        colTopY = actualV === 6.6 ? 7.18 : 8.60;
      }

      // Column footing pier
      parts.push(createOrientedBox(u, actualV, 3.44, 0.75, 0.75, 0.60));
      // Main column shaft
      parts.push(createOrientedBox(u, actualV, 4.04, 0.45, 0.45, colTopY - 4.04));

      // Knee haunches / capitals at 2F tie-beam level (Y = 6.78m)
      if (colTopY >= 7.18) {
        parts.push(createOrientedBox(u, actualV, 6.78, 0.65, 0.65, 0.40));
      }
      // Roof level capital haunches (Y = 9.92m)
      if (colTopY >= 10.0) {
        parts.push(createOrientedBox(u, actualV, 9.92, 0.65, 0.65, 0.40));
      }
    }
  }

  // North entrance portal flanking columns at u = 0.0 (supporting 2F bridge threshold)
  for (const bv of [3.2, 4.8]) {
    parts.push(createOrientedBox(0.0, bv, 4.04, 0.40, 0.40, 7.18 - 4.04));
    parts.push(createOrientedBox(0.0, bv, 6.78, 0.55, 0.55, 0.40));
  }

  // C. 1F Perimeter Walls with Concrete Sills & Window Openings (Y = 4.04m to 7.18m)
  // Wall thickness: 0.25m

  // 1. North Wall (facing General Office alleyway, u = 0.0m, v in [0.0, 11.4])
  // Under-bridge ground corridor opening at v in [3.0, 5.0]
  parts.push(createOrientedBox(0.0, 1.5, 4.04, 0.25, 3.0, 3.14)); // West section
  parts.push(createOrientedBox(0.0, 4.0, 6.44, 0.25, 2.0, 0.74)); // Door header lintel
  parts.push(createOrientedBox(0.0, 8.2, 4.04, 0.25, 6.4, 3.14)); // East section
  // Windows on north wall east section (v = 7.0 and v = 9.5)
  // (Window openings represented by lower sill and upper lintel)
  parts.push(createOrientedBox(0.0, 7.0, 5.04, 0.25, 1.4, 0.20)); // Sill 1
  parts.push(createOrientedBox(0.0, 9.5, 5.04, 0.25, 1.4, 0.20)); // Sill 2

  // 2. South Wall (facing southern colliery apron, u = 22.0m, v in [1.8, 11.4])
  // Main ground entrance portal at v in [6.5, 9.0] (2.5m wide, 2.4m clear height)
  parts.push(createOrientedBox(22.0, 4.15, 4.04, 0.25, 4.7, 3.14));  // West section
  parts.push(createOrientedBox(22.0, 7.75, 6.44, 0.25, 2.5, 0.74));  // Main door header
  parts.push(createOrientedBox(22.0, 10.45, 4.04, 0.25, 2.9, 3.14)); // East section
  // Concrete entrance canopy projecting 1.4m south over the main entrance at Y = 6.44m
  parts.push(createOrientedBox(22.70, 7.75, 6.44, 1.40, 3.20, 0.20));
  // Canopy support brackets
  for (const bkv of [6.35, 9.15]) {
    parts.push(createOrientedBox(22.35, bkv, 5.84, 0.70, 0.18, 0.60));
  }

  // 3. East Wall (facing southern colliery yard, v = 11.4m, u in [0.0, 22.0])
  // Features 4 large industrial casement window bays with concrete sills
  parts.push(createOrientedBox(2.75, 11.4, 4.04, 5.5, 0.25, 3.14));
  // Windows along central assembly hall (u = 8.25, 13.75, 19.25)
  for (const wu of [8.25, 13.75, 19.25]) {
    parts.push(createOrientedBox(wu - 1.5, 11.4, 4.04, 1.2, 0.25, 3.14)); // Pier
    parts.push(createOrientedBox(wu, 11.4, 4.04, 1.8, 0.25, 1.00));       // Spandrel
    parts.push(createOrientedBox(wu, 11.4, 5.04, 0.20, 0.32, 0.16));       // Projected sill
    parts.push(createOrientedBox(wu, 11.4, 6.64, 1.8, 0.25, 0.54));       // Lintel
  }

  // 4. West Wall (facing Shaft 2 Winding House alleyway)
  // North section: u in [0.0, 5.4], v = 0.0m
  parts.push(createOrientedBox(2.7, 0.0, 4.04, 5.4, 0.25, 3.14));
  // Service doorway into supervisor office at u = 2.8 (1.2m wide, 2.2m high)
  // West step wall: u = 5.4m, v in [0.0, 1.75]
  parts.push(createOrientedBox(5.4, 0.88, 4.04, 0.25, 1.75, 3.14));
  // South section: u in [5.4, 22.0], v = 1.75m
  parts.push(createOrientedBox(13.7, 1.75, 4.04, 16.6, 0.25, 3.14));
  // Service doorway from stairwell at u = 8.0, v = 1.75 (1.4m wide, 2.2m high)
  // Windows on west wall (u = 11.0, 16.5)
  for (const wu of [11.0, 16.5]) {
    parts.push(createOrientedBox(wu, 1.75, 5.04, 0.20, 0.32, 0.16)); // Sills
  }

  // D. 1F Interior Partitions & Room Divisions
  // 1. Entrance Vestibule Partition (u = 18.5m, v in [1.8, 11.4])
  // Doorway into main assembly hall at v in [5.5, 7.5] (2.0m wide)
  parts.push(createOrientedBox(18.5, 3.65, 4.04, 0.20, 3.7, 3.14));
  parts.push(createOrientedBox(18.5, 6.50, 6.44, 0.20, 2.0, 0.74)); // Door header
  parts.push(createOrientedBox(18.5, 9.45, 4.04, 0.20, 3.9, 3.14));

  // 2. Supervisor Office Partition (u = 5.4m, v in [1.75, 6.6])
  // Separates northern briefing office from central assembly hall
  parts.push(createOrientedBox(5.4, 4.18, 4.04, 0.20, 4.85, 3.14));

  // 3. Presentation Rostrum / Speaker Stage Plinth (South end of assembly hall)
  // Raised concrete platform (u in [16.8, 18.3], v in [4.5, 8.7], height 0.32m above floor)
  parts.push(createOrientedBox(17.55, 6.60, 4.04, 1.50, 4.20, 0.32));
  // Rostrum entry steps (2 concrete steps at north edge)
  parts.push(createOrientedBox(16.70, 6.60, 4.04, 0.20, 2.40, 0.16));
  parts.push(createOrientedBox(16.90, 6.60, 4.04, 0.20, 2.40, 0.32));

  // E. Concrete Dog-Leg Staircase (Stair Core: u in [2.5, 7.5], v in [2.0, 5.0])
  // Climbs from 1F (Y = 4.04m) to 2F (Y = 7.18m)
  // Lower flight: 9 steps ascending north along v = 2.8m from u = 6.5 to u = 3.9
  const numSteps = 9;
  const stepRise = (5.61 - 4.04) / numSteps; // ~0.174m
  const stepTread = 0.28;
  for (let s = 0; s < numSteps; s++) {
    const su = 6.5 - s * stepTread;
    const sy = 4.04 + s * stepRise;
    parts.push(createOrientedBox(su, 2.8, sy, stepTread + 0.02, 1.20, stepRise + 0.02));
    parts.push(createOrientedBox(su, 2.8, 4.04, stepTread + 0.02, 1.20, sy - 4.04));
  }

  // Intermediate Landing at Y = 5.61m (u in [2.0, 3.8], v in [2.0, 4.6])
  parts.push(createOrientedBox(2.9, 3.3, 5.43, 1.8, 2.6, 0.18));
  // Landing support pillar
  parts.push(createOrientedBox(2.5, 3.3, 4.04, 0.40, 0.40, 1.39));

  // Upper flight: 9 steps ascending south along v = 4.1m from u = 3.9 to u = 6.5
  for (let s = 0; s < numSteps; s++) {
    const su = 3.9 + s * stepTread;
    const sy = 5.61 + s * stepRise;
    parts.push(createOrientedBox(su, 4.1, sy, stepTread + 0.02, 1.20, stepRise + 0.02));
    parts.push(createOrientedBox(su, 4.1, 5.43, stepTread + 0.02, 1.20, sy - 5.43));
  }

  // F. Surviving Second-Floor Concrete Slabs (Y = 7.18m to 7.40m, thickness 0.22m)
  // 1. North Bridge Lobby & Gallery Slab (u in [0.0, 7.0], v in [0.2, 11.2])
  parts.push(createOrientedBox(3.5, 5.7, 7.18, 7.0, 11.0, 0.22));

  // 2. South Executive Conference Room Slab (u in [13.0, 22.0], v in [2.0, 11.2])
  parts.push(createOrientedBox(17.5, 6.6, 7.18, 9.0, 9.2, 0.22));

  // 3. East Walkway Gallery linking North Lobby to South Conference Room (v in [8.5, 11.2])
  parts.push(createOrientedBox(10.0, 9.85, 7.18, 6.0, 2.7, 0.22));

  // Broken jagged slab break chunks along the central collapsed mid-span void
  for (let bx = 0; bx < 8; bx++) {
    const bu = 7.0 + (bx % 3) * 0.22;
    const bv = 2.0 + bx * 0.85;
    parts.push(createOrientedBox(bu, bv, 7.16, 0.40, 0.75, 0.24));
  }
  for (let bx = 0; bx < 8; bx++) {
    const bu = 13.0 - (bx % 3) * 0.22;
    const bv = 2.0 + bx * 0.85;
    parts.push(createOrientedBox(bu, bv, 7.16, 0.40, 0.75, 0.24));
  }

  // G. 2F Elevated Bridge (渡り廊下) Structure across Northern Alleyway
  // Spans from Meeting Hall north wall (u = 0.0) north to General Office south threshold (u = -4.0)
  // Bridge width: 1.80m (v in [3.1, 4.9]), top surface at Y = 7.18m
  // Bridge floor concrete slab
  parts.push(createOrientedBox(-2.0, 4.0, 7.18, 4.0, 1.80, 0.22));

  // Monolithic concrete cantilever corbels extending north from Meeting Hall north wall at u = 0.0
  for (const cv of [3.3, 4.7]) {
    // Tapered corbel bracket: 1.4m projection north, 0.38m wide, 0.65m deep
    parts.push(createOrientedBox(-0.70, cv, 6.55, 1.40, 0.38, 0.65));
  }

  // 2F North Bridge Doorway Frame (u = 0.0m, v in [3.1, 4.9], Y = 7.40m to 9.80m)
  parts.push(createOrientedBox(0.0, 2.5, 7.40, 0.25, 1.2, 2.40)); // West jamb
  parts.push(createOrientedBox(0.0, 5.5, 7.40, 0.25, 1.2, 2.40)); // East jamb
  parts.push(createOrientedBox(0.0, 4.0, 9.60, 0.25, 2.0, 0.40)); // Lintel

  // H. Surviving Concrete Roof Slabs & Parapets (Y = 10.32m to 10.54m)
  // 1. Surviving North Roof (u in [0.0, 5.5], v in [0.2, 11.2])
  parts.push(createOrientedBox(2.75, 5.7, 10.32, 5.5, 11.0, 0.22));
  // 2. Surviving South Roof (u in [16.5, 22.0], v in [2.0, 11.2])
  parts.push(createOrientedBox(19.25, 6.6, 10.32, 5.5, 9.2, 0.22));
  // Roof parapets (height 0.65m up to Y = 10.97m)
  parts.push(createOrientedBox(0.0, 5.7, 10.54, 0.25, 11.0, 0.65));   // North roof parapet
  parts.push(createOrientedBox(22.0, 6.6, 10.54, 0.25, 9.2, 0.65));   // South roof parapet
  parts.push(createOrientedBox(2.75, 11.3, 10.54, 5.5, 0.25, 0.65));  // North-east roof parapet
  parts.push(createOrientedBox(19.25, 11.3, 10.54, 5.5, 0.25, 0.65)); // South-east roof parapet

  return mergeGeometries(parts);
}

// ===========================================================================
// 2. INDUSTRIAL STEEL & METALWORK GEOMETRY (createMeetingSteelGeometry)
// ===========================================================================
export function createMeetingSteelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Elevated 2F Bridge Girders & Canopy Structure
  // Twin rolled steel I-beams (200x100mm) extending 4.0m across alleyway
  for (const bv of [3.3, 4.7]) {
    // Top flange
    parts.push(createOrientedBox(-2.0, bv, 7.30, 4.0, 0.16, 0.02));
    // Web
    parts.push(createOrientedBox(-2.0, bv, 7.18, 4.0, 0.02, 0.22));
    // Bottom flange
    parts.push(createOrientedBox(-2.0, bv, 7.06, 4.0, 0.16, 0.02));
  }

  // Cross-bracing angles between bridge beams
  for (const bu of [-0.8, -1.8, -2.8, -3.8]) {
    parts.push(createOrientedBox(bu, 4.0, 7.10, 0.05, 1.40, 0.05));
  }

  // Bridge safety pipe railings (along v = 3.1 and v = 4.9, from u = -4.0 to u = 0.0)
  for (const rv of [3.1, 4.9]) {
    // Vertical stanchions
    for (let ru = -3.8; ru <= 0.0; ru += 0.95) {
      parts.push(createOrientedCylinder(ru, rv, 7.40, 0.022, 0.022, 0.95, 8));
    }
    // Top handrail pipe (diameter 42mm, height 0.95m at Y = 8.35m)
    parts.push(createOrientedBox(-2.0, rv, 8.35, 4.0, 0.04, 0.04));
    // Intermediate knee rail pipe (height 0.45m at Y = 7.85m)
    parts.push(createOrientedBox(-2.0, rv, 7.85, 4.0, 0.03, 0.03));
  }

  // Bridge canopy steel arch framing and corrugated metal canopy roof at Y = 9.40m
  for (const au of [-0.5, -2.0, -3.5]) {
    // Transverse arch frame
    parts.push(createOrientedBox(au, 3.1, 8.35, 0.05, 0.05, 1.05)); // West post
    parts.push(createOrientedBox(au, 4.9, 8.35, 0.05, 0.05, 1.05)); // East post
    parts.push(createOrientedBox(au, 4.0, 9.40, 0.05, 1.85, 0.05)); // Rafter
  }
  // Corrugated roof sheets (weathered with missing panels)
  parts.push(createOrientedBox(-1.25, 4.0, 9.42, 1.6, 1.95, 0.02));
  parts.push(createOrientedBox(-3.25, 4.0, 9.42, 1.4, 1.95, 0.02));

  // B. Dog-Leg Staircase Pipe Railings
  // Lower flight handrail (along v = 2.2m from u = 6.5 to u = 3.9)
  for (let s = 0; s < 4; s++) {
    const su = 6.5 - s * 0.80;
    const sy = 4.04 + s * (1.57 / 4);
    parts.push(createOrientedCylinder(su, 2.2, sy, 0.02, 0.02, 0.90, 8));
  }
  const lowerRail = new THREE.BoxGeometry(0.04, 0.04, 2.8);
  lowerRail.rotateX(-0.48);
  lowerRail.rotateY(MEETING_ROT_Y);
  const [lwx, lwy, lwz] = toMeetingWorld(5.2, 2.2, 5.75);
  lowerRail.translate(lwx, lwy, lwz);
  parts.push(lowerRail);

  // Upper flight handrail (along v = 4.7m from u = 3.9 to u = 6.5)
  for (let s = 0; s < 4; s++) {
    const su = 3.9 + s * 0.80;
    const sy = 5.61 + s * (1.57 / 4);
    parts.push(createOrientedCylinder(su, 4.7, sy, 0.02, 0.02, 0.90, 8));
  }
  const upperRail = new THREE.BoxGeometry(0.04, 0.04, 2.8);
  upperRail.rotateX(0.48);
  upperRail.rotateY(MEETING_ROT_Y);
  const [uwx, uwy, uwz] = toMeetingWorld(5.2, 4.7, 7.30);
  upperRail.translate(uwx, uwy, uwz);
  parts.push(upperRail);

  // 2F Gallery drop-off edge railing (along u = 7.0m, v in [2.0, 8.5])
  for (let gv = 2.2; gv <= 8.5; gv += 1.1) {
    parts.push(createOrientedCylinder(7.05, gv, 7.40, 0.02, 0.02, 0.95, 8));
  }
  parts.push(createOrientedBox(7.05, 5.35, 8.35, 0.04, 6.5, 0.04)); // Top rail
  parts.push(createOrientedBox(7.05, 5.35, 7.85, 0.03, 6.5, 0.03)); // Mid rail

  // C. Exposed Twisted 22mm Column Rebar Cages at Ruined Column Tops
  // Scattered along central bay (u = 11.0, v in [1.75, 6.6, 11.4])
  for (const ru of [11.0]) {
    for (const rv of [1.75, 6.6, 11.4]) {
      // 4 vertical 22mm rebar rods per column top projecting 0.8m above spalled concrete
      const baseY = (rv === 6.6) ? 7.18 : 8.60;
      for (const [du, dv] of [[-0.14, -0.14], [-0.14, 0.14], [0.14, -0.14], [0.14, 0.14]]) {
        const bar = createOrientedCylinder(ru + du, rv + dv, baseY, 0.011, 0.011, 0.85, 6);
        // Slightly tilt rebar to simulate explosion/wave distortion
        bar.rotateZ((du + dv) * 0.4);
        parts.push(bar);
      }
      // Corroded horizontal tie stirrups
      for (let ty = 0.2; ty <= 0.7; ty += 0.25) {
        parts.push(createOrientedBox(ru, rv, baseY + ty, 0.32, 0.32, 0.015));
      }
    }
  }

  // D. Shift Briefing Notice Board & Electrical Hardware
  // Angle-iron frame for mine notice boards in 1F entrance vestibule (u = 21.8, v in [2.5, 5.5])
  parts.push(createOrientedBox(21.8, 4.0, 4.80, 0.05, 3.0, 1.40));
  // Suspended electrical conduit pipes running along the ceiling beam lines (Y = 6.60m)
  parts.push(createOrientedBox(11.0, 6.6, 6.60, 20.0, 0.03, 0.03));
  parts.push(createOrientedBox(11.0, 1.75, 6.60, 18.0, 0.03, 0.03));
  // Industrial pendant light fittings hanging from ceiling at intervals
  for (const pu of [4.0, 10.0, 16.0, 20.0]) {
    parts.push(createOrientedCylinder(pu, 6.6, 6.00, 0.005, 0.005, 0.60, 6)); // Drop wire
    parts.push(createOrientedCylinder(pu, 6.6, 5.92, 0.18, 0.06, 0.08, 10));  // Rusted metal shade
  }

  return mergeGeometries(parts);
}

// ===========================================================================
// 3. INTERIOR FURNISHINGS & JOINERY (createMeetingInteriorGeometry)
// ===========================================================================
export function createMeetingInteriorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. 1F Main Assembly Hall Tables & Benches (Timber construction)
  // Two rows of long rectangular conference tables (4.80m length x 0.85m width x 0.74m height)
  // Row 1 (East side): u = 12.0, v = 8.8
  // Row 2 (West side): u = 12.0, v = 4.8
  for (const tv of [4.8, 8.8]) {
    // Tabletop wooden slab (0.05m thick)
    parts.push(createOrientedBox(12.0, tv, 4.73, 4.80, 0.85, 0.05));
    // Table sturdy timber leg pairs (4 leg sets per long table)
    for (const lu of [10.0, 11.3, 12.7, 14.0]) {
      parts.push(createOrientedBox(lu, tv - 0.35, 4.04, 0.08, 0.08, 0.69));
      parts.push(createOrientedBox(lu, tv + 0.35, 4.04, 0.08, 0.08, 0.69));
      parts.push(createOrientedBox(lu, tv, 4.25, 0.08, 0.70, 0.06)); // Cross rail
    }

    // Flanking wooden benches (4.60m length x 0.30m width x 0.44m height)
    for (const bv of [tv - 0.65, tv + 0.65]) {
      parts.push(createOrientedBox(12.0, bv, 4.44, 4.60, 0.30, 0.04));
      for (const lu of [10.2, 13.8]) {
        parts.push(createOrientedBox(lu, bv, 4.04, 0.06, 0.24, 0.40));
      }
    }
  }

  // B. Presentation Rostrum Podium / Lectern (South end of assembly hall)
  // Wooden speaker lectern standing on the rostrum platform at u = 17.2, v = 6.6
  // Base pedestal (Y = 4.36m on top of rostrum plinth)
  parts.push(createOrientedBox(17.2, 6.6, 4.36, 0.65, 0.85, 0.08));
  // Slanted lectern body
  parts.push(createOrientedBox(17.2, 6.6, 4.44, 0.45, 0.65, 1.05));
  // Slanted top reading shelf
  parts.push(createOrientedBox(17.15, 6.6, 5.48, 0.55, 0.75, 0.05));

  // Wall-mounted announcement / safety briefing chalkboard frame on south rostrum wall
  // (u = 18.4m, v in [4.8, 8.4], Y = 4.80m to 6.20m)
  parts.push(createOrientedBox(18.4, 6.6, 4.80, 0.04, 3.60, 1.40)); // Slate surface
  parts.push(createOrientedBox(18.38, 6.6, 4.75, 0.08, 3.70, 0.06)); // Chalk ledge

  // C. 1F Shift Supervisor Briefing Office Desks & Cubbies (u in [0.5, 4.5], v in [0.5, 5.0])
  // Supervisor double-pedestal timber desk at u = 2.5, v = 3.5
  parts.push(createOrientedBox(2.5, 3.5, 4.74, 1.40, 0.80, 0.05)); // Desk top
  parts.push(createOrientedBox(2.5, 3.15, 4.04, 1.20, 0.35, 0.70)); // Left drawer stack
  parts.push(createOrientedBox(2.5, 3.85, 4.04, 1.20, 0.35, 0.70)); // Right drawer stack
  // Wooden filing cubby / pigeonhole cabinet against west wall (u = 1.2, v = 0.5)
  parts.push(createOrientedBox(1.2, 0.5, 4.04, 0.40, 1.80, 1.90));

  // D. 2F Executive Conference Table (South Room: u = 17.5, v = 6.6, Y = 7.18m)
  // Large mahogany executive boardroom table (4.40m length x 1.40m width x 0.74m height)
  parts.push(createOrientedBox(17.5, 6.6, 7.88, 4.40, 1.40, 0.06)); // Table top
  // Massive twin pedestal table supports
  for (const pu of [16.2, 18.8]) {
    parts.push(createOrientedBox(pu, 6.6, 7.40, 0.45, 0.85, 0.48));
    parts.push(createOrientedBox(pu, 6.6, 7.18, 0.65, 1.05, 0.22)); // Base footing
  }

  // Wooden perimeter wainscot chair rails in executive conference room (Y = 8.18m)
  parts.push(createOrientedBox(13.2, 6.6, 8.18, 0.03, 8.5, 0.12));  // North wall
  parts.push(createOrientedBox(21.8, 6.6, 8.18, 0.03, 8.5, 0.12));  // South wall
  parts.push(createOrientedBox(17.5, 11.2, 8.18, 8.5, 0.03, 0.12)); // East wall

  return mergeGeometries(parts);
}

// ===========================================================================
// 4. MARINE DETERIORATION & SCREE (createMeetingDebrisGeometry)
// ===========================================================================
export function createMeetingDebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // A. Fractured Concrete Slab Chunks from Collapsed 2F/Roof Central Bay
  // Scattered along central ground floor (u in [7.0, 14.0], v in [3.0, 9.0])
  const slabChunks: [number, number, number, number, number][] = [
    [8.5, 4.2, 0.75, 0.90, 0.22],
    [9.8, 7.0, 1.10, 0.85, 0.24],
    [11.2, 5.5, 0.95, 1.20, 0.26],
    [13.0, 8.0, 0.80, 0.75, 0.20],
    [7.5, 8.2, 0.70, 0.95, 0.22],
    [12.5, 3.8, 1.20, 0.80, 0.24],
    [10.2, 9.2, 0.65, 0.65, 0.18],
    [14.2, 6.0, 0.85, 0.70, 0.22],
  ];

  for (const [cu, cv, cdu, cdv, cdy] of slabChunks) {
    const chunk = createOrientedBox(cu, cv, 4.04, cdu, cdv, cdy);
    // Slight random rotation for jagged rubble appearance
    chunk.rotateZ((cu - 10) * 0.08);
    parts.push(chunk);
  }

  // B. Fallen Ceiling Plaster Scree & Weathered Concrete Fragments
  for (let i = 0; i < 18; i++) {
    const pu = 4.0 + (i * 1.05) % 17.0;
    const pv = 2.0 + (i * 0.65) % 8.5;
    const pSize = 0.18 + (i % 4) * 0.08;
    parts.push(createOrientedBox(pu, pv, 4.04, pSize, pSize, 0.08 + (i % 3) * 0.04));
  }

  // C. Anthracite Coal Dust & Marine Sediment Drifts in Room Corners
  // Low mounds along perimeter wall recesses (height 0.06m to 0.14m)
  const driftSites: [number, number, number, number][] = [
    [0.5, 1.0, 1.4, 1.8],   // Northwest corner
    [0.5, 10.5, 1.5, 1.6],  // Northeast corner
    [21.5, 2.5, 1.2, 1.4],  // Southwest corner
    [21.5, 10.5, 1.4, 1.5], // Southeast corner
    [18.5, 2.2, 2.2, 1.0],  // Vestibule wall seam
    [6.8, 2.2, 1.8, 0.8],   // Stair base recess
  ];

  for (const [du, dv, ddu, ddv] of driftSites) {
    parts.push(createOrientedBox(du, dv, 4.04, ddu, ddv, 0.12));
  }

  return mergeGeometries(parts);
}

// ===========================================================================
// 5. COASTAL VEGETATION (createMeetingVegetationGeometry)
// ===========================================================================
export function createMeetingVegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Brake ferns (Pteris vittata) and spleenworts growing in moist shaded corners
  const fernSites: [number, number, number][] = [
    [6.8, 2.1, 4.04],   // Base of stairwell lower flight
    [2.8, 3.2, 5.61],   // Shaded stair intermediate landing
    [18.6, 2.2, 4.04],  // Entrance vestibule shadow corner
    [0.2, 0.8, 4.04],   // Under northern bridge alleyway opening
    [-0.5, 3.2, 7.18],  // Alleyway bridge abutment joint
    [21.8, 11.0, 4.04], // Southeast damp perimeter corner
    [8.8, 1.8, 4.04],   // Western service door foundation seam
  ];

  for (const [fu, fv, fy] of fernSites) {
    // 5 radiating curved fern fronds per cluster
    for (let f = 0; f < 5; f++) {
      const angle = (Math.PI * 2 * f) / 5;
      const frondLen = 0.32 + (f % 3) * 0.10;
      const frond = new THREE.PlaneGeometry(0.12, frondLen);
      frond.rotateX(-0.45);
      frond.rotateZ(angle);
      frond.rotateY(MEETING_ROT_Y);
      const [wx, wy, wz] = toMeetingWorld(fu, fv, fy + 0.15);
      frond.translate(wx, wy, wz);
      parts.push(frond);
    }
  }

  return mergeGeometries(parts);
}
