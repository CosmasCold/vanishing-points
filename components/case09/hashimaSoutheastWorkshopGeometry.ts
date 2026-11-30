import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function makeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =============================================================================
// HASHIMA SOUTH-EAST SEAWALL WORKSHOP RUINS (南東岸壁作業場跡 · 沿岸機器整備詰所)
// Historical Identity: Coastal Equipment, Mine Tub & Winch Maintenance Workshop
// (南東沿岸機器・炭車整備詰所 / 工作機械基礎 / 点検ピット / 走行ホイスト梁)
// Footprint: OSM 507180773 | Surveyed Bounding Box: X in [69.44, 81.96], Z in [129.31, 151.57]
// Ground Elevation: Y = 4.04m | Inspection Pit Base: Y = 3.44m | Monorail Girder: Y = 6.80m
// =============================================================================

// Surveyed polygon points of OSM 507180773 (6 vertices)
export const WORKSHOP_POINTS_2D: [number, number][] = [
  [81.96, 130.06], // P0: Northeast seawall corner / rail throat entrance
  [80.35, 129.31], // P1: Northwest origin corner / throat threshold
  [69.44, 151.38], // P2: Southwest corner along General Office alley
  [79.68, 151.57], // P3: Southeast seawall corner / south threshold
  [79.10, 146.99], // P4: East seawall revetment step 1
  [79.47, 138.10], // P5: East seawall revetment step 2
];

// Local coordinate transform relative to P1:
// Origin P1 = [80.35, 129.31]
// Longitudinal axis U runs along Edge P1 -> P2 (length 24.62m, heading -26.3168 deg from South)
// Transverse axis V runs perpendicular to U (heading east into the building toward seawall)
const ORIGIN_X = 80.35;
const ORIGIN_Z = 129.31;
const ANGLE_RAD = -26.316812 * (Math.PI / 180);
const COS_A = Math.cos(ANGLE_RAD);
const SIN_A = Math.sin(ANGLE_RAD);
const ROT_Y = ANGLE_RAD; // Three.js rotation around Y

/** Convert local (u, v) to world (x, z) */
export function toWorkshopWorld(u: number, v: number): [number, number] {
  const x = ORIGIN_X + v * COS_A + u * SIN_A;
  const z = ORIGIN_Z - v * SIN_A + u * COS_A;
  return [x, z];
}

/** Add a solid box oriented in the rotated local frame of the Workshop */
function addLocalBox(
  parts: THREE.BufferGeometry[],
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  yMin: number,
  yMax: number,
) {
  const du = Math.abs(uMax - uMin);
  const dv = Math.abs(vMax - vMin);
  const dy = Math.abs(yMax - yMin);
  const uCenter = (uMin + uMax) / 2;
  const vCenter = (vMin + vMax) / 2;
  const yCenter = (yMin + yMax) / 2;
  const [worldX, worldZ] = toWorkshopWorld(uCenter, vCenter);

  const geo = new THREE.BoxGeometry(dv, dy, du);
  geo.rotateY(ROT_Y);
  geo.translate(worldX, yCenter, worldZ);
  parts.push(geo);
}

/** Add an angled rebar bar with rotation in local frame */
function addLocalRebar(
  parts: THREE.BufferGeometry[],
  u: number,
  v: number,
  y0: number,
  len: number,
  pitch = 0.12,
  roll = -0.15,
) {
  const [worldX, worldZ] = toWorkshopWorld(u, v);
  const geo = new THREE.CylinderGeometry(0.012, 0.012, len, 5);
  geo.rotateZ(roll);
  geo.rotateX(pitch);
  geo.rotateY(ROT_Y);
  geo.translate(worldX, y0 + len / 2, worldZ);
  parts.push(geo);
}

// =============================================================================
// 1. CONCRETE GEOMETRY (Superstructure, Foundation Slab, Bents, Plinths, Pits)
// =============================================================================
export function createWorkshopConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // --- 1A. MONOLITHIC FOUNDATION SLAB & TOE FROST FOOTINGS ---
  // Extrude the surveyed 6-point polygon directly from Y = 3.66m to Y = 4.04m (thickness 0.38m)
  const shapePts = WORKSHOP_POINTS_2D.map(([x, z]) => new THREE.Vector2(x, -z));
  const slabShape = new THREE.Shape(shapePts);
  const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: 0.38,
    bevelEnabled: false,
  });
  slabGeo.rotateX(-Math.PI / 2);
  slabGeo.translate(0, 3.66, 0);
  parts.push(slabGeo);

  // Deep perimeter toe frost footings into bedrock (Y = 3.32m to 3.66m)
  const footingGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.14,
    bevelSegments: 1,
  });
  footingGeo.rotateX(-Math.PI / 2);
  footingGeo.translate(0, 3.32, 0);
  parts.push(footingGeo);

  // --- 1B. TRANSVERSE STRUCTURAL PORTAL BENTS (6 Bents) ---
  // Portal bents spaced along U axis:
  // Bent 0: u = 0.6m (North entrance bent)
  // Bent 1: u = 5.2m (Throttle bay bent)
  // Bent 2: u = 10.0m (Transition bay bent)
  // Bent 3: u = 14.8m (Main machinery bay bent)
  // Bent 4: u = 19.6m (Inspection pit bay bent)
  // Bent 5: u = 24.2m (South gable portal bent)
  const bents = [
    { u: 0.6, vEast: 1.6, wH: 3.4, eH: 4.2, hasBeam: false },
    { u: 5.2, vEast: 2.5, wH: 4.8, eH: 3.8, hasBeam: false },
    { u: 10.0, vEast: 3.8, wH: 5.4, eH: 4.8, hasBeam: true },
    { u: 14.8, vEast: 5.8, wH: 5.8, eH: 5.5, hasBeam: true },
    { u: 19.6, vEast: 8.6, wH: 5.2, eH: 4.4, hasBeam: true },
    { u: 24.2, vEast: 9.8, wH: 4.6, eH: 3.6, hasBeam: false },
  ];

  for (const b of bents) {
    const colW = 0.48;
    const colD = 0.48;

    // West column spread footing & pier
    addLocalBox(parts, b.u - 0.42, b.u + 0.42, 0.05, 0.85, 3.75, 4.18); // spread footing
    addLocalBox(parts, b.u - colD / 2, b.u + colD / 2, 0.15, 0.15 + colW, 4.04, 4.04 + b.wH); // west pier

    // East column spread footing & pier
    addLocalBox(parts, b.u - 0.42, b.u + 0.42, b.vEast - 0.75, b.vEast + 0.05, 3.75, 4.18); // spread footing
    addLocalBox(parts, b.u - colD / 2, b.u + colD / 2, b.vEast - colW - 0.15, b.vEast - 0.15, 4.04, 4.04 + b.eH); // east pier

    // Transverse tie beam / RC lintel with knee haunches where upper frame survived
    if (b.hasBeam) {
      const beamY = 4.04 + 3.15; // lower tie beam at Y = 7.19m
      addLocalBox(parts, b.u - 0.22, b.u + 0.22, 0.15, b.vEast - 0.15, beamY, beamY + 0.42);
      // Knee haunches under beam
      addLocalBox(parts, b.u - 0.20, b.u + 0.20, 0.55, 1.15, beamY - 0.35, beamY);
      addLocalBox(parts, b.u - 0.20, b.u + 0.20, b.vEast - 1.15, b.vEast - 0.55, beamY - 0.35, beamY);
    }
  }

  // --- 1C. PERIMETER SPANDREL & CURTAIN WALL REMNANTS ---
  // West facade low spandrel walls between columns (looking towards General Office yard)
  // Window openings and pass-through threshold in Bay 2
  addLocalBox(parts, 0.9, 4.9, 0.18, 0.48, 4.04, 5.10); // Bay 0-1 west wall
  // Bay 1-2 has open threshold for traversable entry from General Office alley
  addLocalBox(parts, 5.5, 7.8, 0.18, 0.48, 4.04, 5.10); // Bay 1 window wall
  // u in [7.8, 9.7]: OPEN WALKWAY ENTRANCE FROM WEST ALLEY
  addLocalBox(parts, 10.3, 14.5, 0.18, 0.48, 4.04, 4.95); // Bay 2-3 window sill
  addLocalBox(parts, 15.1, 19.3, 0.18, 0.48, 4.04, 4.85); // Bay 3-4 window sill
  addLocalBox(parts, 19.9, 23.9, 0.18, 0.48, 4.04, 4.60); // Bay 4-5 spandrel wall

  // South gable wall base & pilasters
  addLocalBox(parts, 24.1, 24.55, 0.2, 3.8, 4.04, 4.75); // South wall section A
  // u = 24.2, v in [3.8, 6.8]: WIDE SOUTH EXIT THRESHOLD
  addLocalBox(parts, 24.1, 24.55, 6.8, 9.7, 4.04, 4.55); // South wall section B

  // East seawall revetment retaining curb & storm gutter wall
  addLocalBox(parts, 0.8, 8.0, 1.45, 1.75, 4.04, 4.65); // Bay 0-1 east revetment
  addLocalBox(parts, 8.2, 16.0, 2.95, 3.25, 4.04, 4.55); // Bay 2-3 east revetment
  addLocalBox(parts, 16.4, 20.0, 6.45, 6.75, 4.04, 4.45); // Bay 4 east revetment
  addLocalBox(parts, 20.4, 24.0, 8.95, 9.25, 4.04, 4.40); // Bay 5 east revetment

  // --- 1D. RECESSED REPAIR & INSPECTION PIT (Bay 4-5) ---
  // Pit location: u in [15.2, 23.2], v in [2.2, 3.1] (width 0.90m, depth 0.60m)
  // Pit base floor at Y = 3.44m, slab at Y = 4.04m
  const pitUMin = 15.2;
  const pitUMax = 23.2;
  const pitVMin = 2.15;
  const pitVMax = 3.05;

  // Solid concrete pit sidewalls and endwalls
  addLocalBox(parts, pitUMin - 0.25, pitUMax + 0.25, pitVMin - 0.22, pitVMin, 3.40, 4.12); // west pit curb
  addLocalBox(parts, pitUMin - 0.25, pitUMax + 0.25, pitVMax, pitVMax + 0.22, 3.40, 4.12); // east pit curb
  addLocalBox(parts, pitUMin - 0.25, pitUMin, pitVMin, pitVMax, 3.40, 4.12); // north pit curb
  addLocalBox(parts, pitUMax, pitUMax + 0.25, pitVMin, pitVMax, 3.40, 4.12); // south pit curb
  addLocalBox(parts, pitUMin, pitUMax, pitVMin, pitVMax, 3.40, 3.46); // pit base concrete slab

  // Concrete access steps at north pit end (u in [15.2, 16.1])
  addLocalBox(parts, 15.2, 15.5, pitVMin, pitVMax, 3.44, 3.84); // step 1
  addLocalBox(parts, 15.5, 15.8, pitVMin, pitVMax, 3.44, 3.64); // step 2

  // --- 1E. HEAVY EQUIPMENT FOUNDATION PLINTHS ---
  // 1. Heavy-duty Gap-Bed Lathe Plinth (Bay 3: u in [11.2, 14.2], v in [3.8, 4.9], Y in [4.04, 4.42])
  addLocalBox(parts, 11.2, 14.2, 3.8, 4.9, 4.04, 4.42);
  // Lathe headstock elevated pedestal
  addLocalBox(parts, 11.2, 12.0, 3.8, 4.9, 4.42, 4.58);
  // Recessed chip pan trough in lathe bed
  addLocalBox(parts, 12.1, 13.8, 4.0, 4.7, 4.34, 4.44);

  // 2. Hydraulic Wheel & Axle Press Plinth (Bay 4: u in [16.4, 18.8], v in [5.4, 6.8], Y in [4.04, 4.48])
  addLocalBox(parts, 16.4, 18.8, 5.4, 6.8, 4.04, 4.48);
  // Cylinder bearing bolster
  addLocalBox(parts, 16.4, 17.2, 5.5, 6.7, 4.48, 4.68);
  // Reaction beam abutment
  addLocalBox(parts, 18.2, 18.8, 5.5, 6.7, 4.48, 4.65);

  // 3. Vertical Pedestal Drill Press Pad (Bay 2: u in [8.2, 9.4], v in [2.2, 3.2], Y in [4.04, 4.26])
  addLocalBox(parts, 8.2, 9.4, 2.2, 3.2, 4.04, 4.26);

  // 4. Blacksmith Forge Hearth Foundation & Quenching Tank (Bay 5: u in [20.8, 23.2], v in [6.2, 8.2])
  addLocalBox(parts, 20.8, 23.2, 6.2, 8.2, 4.04, 4.58); // hearth base
  // Firepot raised brick collar
  addLocalBox(parts, 21.0, 22.2, 6.4, 7.4, 4.58, 4.78);
  // Monolithic quenching tank tub
  addLocalBox(parts, 22.3, 23.1, 6.4, 8.0, 4.54, 4.88);

  // --- 1F. SEAWALL DRAINAGE SCUPPERS & APRON TRANSITION ---
  // Coastal drainage trough along the east margin (v = vEast)
  for (let u = 2.0; u <= 22.0; u += 3.8) {
    // Scupper outlet channel through seawall revetment
    addLocalBox(parts, u, u + 0.45, 1.6, 2.4, 4.00, 4.14);
  }

  // Beveled transition ramp connecting workshop slab to east seawall boardwalk paving (163051375)
  // at Bay 2 (u in [9.5, 11.5]) and Bay 4 (u in [19.0, 21.0])
  addLocalBox(parts, 9.5, 11.5, 3.6, 4.4, 3.96, 4.05); // east portal ramp 1
  addLocalBox(parts, 19.0, 21.0, 8.5, 9.4, 3.96, 4.05); // east portal ramp 2

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 2. STEEL GEOMETRY (Rebar Cages, Rails, Overhead Hoist Monorail, Fasteners)
// =============================================================================
export function createWorkshopSteelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // --- 2A. BENT & CORRODED REBAR CAGES PROTRUDING FROM FRACTURED COLUMNS ---
  // 6 bents x 2 columns = 12 column stumps
  const colHeads = [
    { u: 0.6, v: 0.39, h: 3.4 },
    { u: 0.6, v: 1.36, h: 4.2 },
    { u: 5.2, v: 0.39, h: 4.8 },
    { u: 5.2, v: 2.11, h: 3.8 },
    { u: 10.0, v: 0.39, h: 5.4 },
    { u: 10.0, v: 3.41, h: 4.8 },
    { u: 14.8, v: 0.39, h: 5.8 },
    { u: 14.8, v: 5.41, h: 5.5 },
    { u: 19.6, v: 0.39, h: 5.2 },
    { u: 19.6, v: 8.21, h: 4.4 },
    { u: 24.2, v: 0.39, h: 4.6 },
    { u: 24.2, v: 9.41, h: 3.6 },
  ];

  for (const c of colHeads) {
    const topY = 4.04 + c.h;
    // 4 vertical corner rebars
    addLocalRebar(parts, c.u - 0.16, c.v - 0.16, topY, 0.68, 0.14, -0.18);
    addLocalRebar(parts, c.u + 0.16, c.v - 0.16, topY, 0.54, -0.12, -0.10);
    addLocalRebar(parts, c.u - 0.16, c.v + 0.16, topY, 0.72, 0.18, 0.15);
    addLocalRebar(parts, c.u + 0.16, c.v + 0.16, topY, 0.60, -0.16, 0.12);
    // Tie stirrup ring near fractured top
    addLocalBox(parts, c.u - 0.17, c.u + 0.17, c.v - 0.17, c.v - 0.15, topY + 0.15, topY + 0.17);
    addLocalBox(parts, c.u - 0.17, c.u + 0.17, c.v + 0.15, c.v + 0.17, topY + 0.15, topY + 0.17);
    addLocalBox(parts, c.u - 0.17, c.u - 0.15, c.v - 0.17, c.v + 0.17, topY + 0.15, topY + 0.17);
    addLocalBox(parts, c.u + 0.15, c.u + 0.17, c.v - 0.17, c.v + 0.17, topY + 0.15, topY + 0.17);
  }

  // --- 2B. 610mm NARROW-GAUGE WORKSHOP RAIL SYSTEM ---
  // Inbound service track entering through North throat, leading onto the inspection pit
  // JIS 15kg/m rail profile: flange 70mm, web 10mm, head 43mm, height 79mm
  const railH = 0.08;
  const railBaseY = 4.04;
  const trackCenterV = 2.60;
  const halfGauge = 0.305; // 610mm / 2

  // Rail segments:
  // North curved entry track (u in [0.0, 12.0]): curves from v=1.1 to v=2.6
  for (let u = 0.0; u < 12.0; u += 0.8) {
    const t0 = u / 12.0;
    const t1 = (u + 0.8) / 12.0;
    const vC0 = 1.1 + t0 * (trackCenterV - 1.1);
    const vC1 = 1.1 + t1 * (trackCenterV - 1.1);

    // Left and right rails
    addLocalBox(parts, u, u + 0.82, vC0 - halfGauge - 0.03, vC1 - halfGauge + 0.03, railBaseY, railBaseY + railH);
    addLocalBox(parts, u, u + 0.82, vC0 + halfGauge - 0.03, vC1 + halfGauge + 0.03, railBaseY, railBaseY + railH);

    // Timber sleepers spaced every 0.62m
    if (u % 0.8 < 0.62) {
      addLocalBox(parts, u + 0.1, u + 0.32, vC0 - 0.50, vC0 + 0.50, railBaseY - 0.04, railBaseY + 0.02);
    }
  }

  // Straight track over the inspection pit (u in [12.0, 23.4])
  const uStraightStart = 12.0;
  const uStraightEnd = 23.4;
  const vLeftRail = trackCenterV - halfGauge;
  const vRightRail = trackCenterV + halfGauge;

  // Rail heads and base flanges
  addLocalBox(parts, uStraightStart, uStraightEnd, vLeftRail - 0.03, vLeftRail + 0.03, railBaseY, railBaseY + railH);
  addLocalBox(parts, uStraightStart, uStraightEnd, vRightRail - 0.03, vRightRail + 0.03, railBaseY, railBaseY + railH);

  // Timber sleepers along solid floor portions (u in [12.0, 15.2])
  for (let u = 12.0; u < 15.0; u += 0.62) {
    addLocalBox(parts, u, u + 0.22, trackCenterV - 0.50, trackCenterV + 0.50, railBaseY - 0.04, railBaseY + 0.02);
    // Steel spike tie plates
    addLocalBox(parts, u + 0.04, u + 0.18, vLeftRail - 0.06, vLeftRail + 0.06, railBaseY + 0.01, railBaseY + 0.03);
    addLocalBox(parts, u + 0.04, u + 0.18, vRightRail - 0.06, vRightRail + 0.06, railBaseY + 0.01, railBaseY + 0.03);
  }

  // Steel angle-iron pit curbing along pit margins (u in [15.2, 23.2])
  addLocalBox(parts, 15.2, 23.2, 2.13, 2.18, railBaseY + 0.06, railBaseY + 0.10);
  addLocalBox(parts, 15.2, 23.2, 3.02, 3.07, railBaseY + 0.06, railBaseY + 0.10);

  // Forged steel wheel stop buffers at pit terminus (u = 23.3)
  addLocalBox(parts, 23.25, 23.55, vLeftRail - 0.06, vLeftRail + 0.06, railBaseY, railBaseY + 0.32);
  addLocalBox(parts, 23.25, 23.55, vRightRail - 0.06, vRightRail + 0.06, railBaseY, railBaseY + 0.32);
  addLocalBox(parts, 23.28, 23.52, vLeftRail - 0.08, vRightRail + 0.08, railBaseY + 0.20, railBaseY + 0.30); // cross bumper

  // --- 2C. OVERHEAD CRANE / MONORAIL HOIST I-BEAM GIRDER ---
  // Rolled steel I-beam 250mm x 125mm profile along u in [10.0, 24.0] at v = trackCenterV (2.60m)
  // Suspended at Y = 6.80m from portal tie beams
  const monorailY = 6.80;
  const beamDepth = 0.25;
  const flangeW = 0.125;
  const flangeT = 0.014;

  // Bottom flange, web, and top flange
  addLocalBox(parts, 9.8, 24.2, trackCenterV - flangeW / 2, trackCenterV + flangeW / 2, monorailY, monorailY + flangeT);
  addLocalBox(parts, 9.8, 24.2, trackCenterV - 0.008, trackCenterV + 0.008, monorailY + flangeT, monorailY + beamDepth - flangeT);
  addLocalBox(parts, 9.8, 24.2, trackCenterV - flangeW / 2, trackCenterV + flangeW / 2, monorailY + beamDepth - flangeT, monorailY + beamDepth);

  // Steel suspension hanger brackets connecting to portal tie beams at Bents 2, 3, 4
  for (const bU of [10.0, 14.8, 19.6]) {
    addLocalBox(parts, bU - 0.08, bU + 0.08, trackCenterV - 0.12, trackCenterV + 0.12, monorailY + beamDepth, 7.19);
    // Gusset clamp plates
    addLocalBox(parts, bU - 0.12, bU + 0.12, trackCenterV - 0.16, trackCenterV + 0.16, 7.14, 7.22);
  }

  // 4-Wheel Geared Monorail Trolley Carriage parked at u = 17.5m (over lathe bed)
  const trolleyU = 17.5;
  addLocalBox(parts, trolleyU - 0.22, trolleyU + 0.22, trackCenterV - 0.18, trackCenterV + 0.18, monorailY + 0.04, monorailY + 0.22); // side plates
  addLocalBox(parts, trolleyU - 0.16, trolleyU + 0.16, trackCenterV - 0.08, trackCenterV + 0.08, monorailY - 0.14, monorailY + 0.02); // drop clevis
  // Geared chain block casing & drop hook
  addLocalBox(parts, trolleyU - 0.14, trolleyU + 0.14, trackCenterV - 0.14, trackCenterV + 0.14, monorailY - 0.58, monorailY - 0.14);
  // Forged drop hook
  addLocalBox(parts, trolleyU - 0.06, trolleyU + 0.06, trackCenterV - 0.06, trackCenterV + 0.06, monorailY - 0.85, monorailY - 0.58);
  // Hanging welded hand chain loops hanging down towards floor
  addLocalBox(parts, trolleyU - 0.02, trolleyU + 0.02, trackCenterV + 0.10, trackCenterV + 0.13, 4.80, monorailY - 0.50);
  addLocalBox(parts, trolleyU - 0.02, trolleyU + 0.02, trackCenterV - 0.13, trackCenterV - 0.10, 4.80, monorailY - 0.50);

  // --- 2D. MACHINE FOUNDATION ANCHOR BOLTS & BED PLATES ---
  // Lathe bed anchor bolts (6 bolts around plinth u in [11.2, 14.2], v in [3.8, 4.9])
  for (const bU of [11.5, 12.7, 13.9]) {
    for (const bV of [3.95, 4.75]) {
      addLocalBox(parts, bU - 0.05, bU + 0.05, bV - 0.05, bV + 0.05, 4.42, 4.45); // baseplate washer
      addLocalBox(parts, bU - 0.018, bU + 0.018, bV - 0.018, bV + 0.018, 4.45, 4.56); // anchor stud
    }
  }

  // Hydraulic press anchor studs (4 massive studs at plinth u in [16.4, 18.8], v in [5.4, 6.8])
  for (const bU of [16.6, 18.6]) {
    for (const bV of [5.6, 6.6]) {
      addLocalBox(parts, bU - 0.08, bU + 0.08, bV - 0.08, bV + 0.08, 4.48, 4.52);
      addLocalBox(parts, bU - 0.03, bU + 0.03, bV - 0.03, bV + 0.03, 4.52, 4.72);
    }
  }

  // Forged steel step rungs in inspection pit (u = 15.3, v = 2.6)
  for (let rY = 3.55; rY <= 3.95; rY += 0.18) {
    addLocalBox(parts, 15.22, 15.28, 2.45, 2.75, rY, rY + 0.03);
  }

  // Sliding workshop door overhead track rail remnants along north entrance (u = 0.6)
  addLocalBox(parts, 0.55, 0.65, 0.4, 2.2, 5.25, 5.35); // track rail
  addLocalBox(parts, 0.58, 0.62, 0.9, 1.1, 5.05, 5.25); // door hanger bracket

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 3. MACHINERY GEOMETRY (Lathe, Hydraulic Wheel Press, Drill Press, Anvil, Pipes)
// =============================================================================
export function createWorkshopMachineryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // --- 3A. HEAVY-DUTY GAP-BED ENGINE LATHE (Plinth at u in [11.2, 14.2], v in [3.8, 4.9]) ---
  // Cast-iron bed casting
  const latheU0 = 11.4;
  const latheU1 = 14.0;
  const latheV = 4.35;

  // Twin inverted V-ways bed
  addLocalBox(parts, latheU0, latheU1, latheV - 0.28, latheV + 0.28, 4.42, 4.72);
  addLocalBox(parts, latheU0, latheU1, latheV - 0.22, latheV - 0.16, 4.72, 4.78); // front V-way
  addLocalBox(parts, latheU0, latheU1, latheV + 0.16, latheV + 0.22, 4.72, 4.78); // rear flat way

  // Headstock casting & 4-step cone drive pulley
  addLocalBox(parts, latheU0, latheU0 + 0.72, latheV - 0.32, latheV + 0.32, 4.72, 5.25);
  addLocalBox(parts, latheU0 + 0.12, latheU0 + 0.52, latheV - 0.24, latheV + 0.24, 5.25, 5.52); // cone pulley
  // 3-jaw chuck body (diameter 0.38m)
  addLocalBox(parts, latheU0 + 0.72, latheU0 + 0.88, latheV - 0.19, latheV + 0.19, 4.88, 5.26);

  // Carriage apron, cross-slide & tool post (at u = 12.7)
  const carrU = 12.7;
  addLocalBox(parts, carrU - 0.26, carrU + 0.26, latheV - 0.34, latheV + 0.34, 4.70, 4.92); // saddle
  addLocalBox(parts, carrU - 0.22, carrU + 0.22, latheV - 0.36, latheV - 0.28, 4.38, 4.72); // apron front
  addLocalBox(parts, carrU - 0.12, carrU + 0.12, latheV - 0.18, latheV + 0.18, 4.92, 5.08); // cross-slide
  addLocalBox(parts, carrU - 0.06, carrU + 0.06, latheV - 0.08, latheV + 0.08, 5.08, 5.24); // tool post
  // Lead screw & feed rod along front of bed
  addLocalBox(parts, latheU0 + 0.88, latheU1, latheV - 0.34, latheV - 0.30, 4.54, 4.58);

  // Tailstock casting (at u = 13.6)
  const tailU = 13.6;
  addLocalBox(parts, tailU - 0.25, tailU + 0.25, latheV - 0.22, latheV + 0.22, 4.72, 5.12);
  addLocalBox(parts, tailU - 0.15, tailU + 0.15, latheV - 0.06, latheV + 0.06, 4.98, 5.10); // barrel
  addLocalBox(parts, tailU + 0.25, tailU + 0.32, latheV - 0.12, latheV + 0.12, 4.94, 5.18); // handwheel

  // --- 3B. HORIZONTAL HYDRAULIC WHEEL & AXLE PRESS (Plinth at u in [16.4, 18.8], v in [5.4, 6.8]) ---
  const pressU0 = 16.5;
  const pressU1 = 18.7;
  const pressV = 6.10;

  // Hydraulic cylinder body (0.42m diameter, 0.85m long)
  addLocalBox(parts, pressU0, pressU0 + 0.85, pressV - 0.21, pressV + 0.21, 4.68, 5.10);
  // Cylinder front gland & pressing ram head
  addLocalBox(parts, pressU0 + 0.85, pressU0 + 1.25, pressV - 0.12, pressV + 0.12, 4.78, 5.02);

  // Twin high-tensile steel tie rods spanning between cylinder and reaction beam
  addLocalBox(parts, pressU0 + 0.2, pressU1 - 0.2, pressV - 0.32, pressV - 0.24, 4.84, 4.92); // tie rod 1
  addLocalBox(parts, pressU0 + 0.2, pressU1 - 0.2, pressV + 0.24, pressV + 0.32, 4.84, 4.92); // tie rod 2

  // Cast reaction abutment beam at opposite end
  addLocalBox(parts, pressU1 - 0.45, pressU1, pressV - 0.38, pressV + 0.38, 4.65, 5.25);
  // Floor-mounted hand lever pump stand & pressure gauge dial
  addLocalBox(parts, pressU0 + 0.1, pressU0 + 0.4, pressV - 0.58, pressV - 0.38, 4.48, 4.95);
  addLocalBox(parts, pressU0 + 0.15, pressU0 + 0.35, pressV - 0.52, pressV - 0.44, 4.95, 5.32); // gauge column

  // --- 3C. VERTICAL PEDESTAL DRILL PRESS (Pad at u in [8.2, 9.4], v in [2.2, 3.2]) ---
  const drillU = 8.8;
  const drillV = 2.7;
  // Cast-iron base
  addLocalBox(parts, drillU - 0.35, drillU + 0.35, drillV - 0.28, drillV + 0.28, 4.26, 4.38);
  // Vertical column
  addLocalBox(parts, drillU - 0.10, drillU + 0.10, drillV - 0.10, drillV + 0.10, 4.38, 6.05);
  // Slotted work table
  addLocalBox(parts, drillU - 0.28, drillU + 0.28, drillV - 0.28, drillV + 0.28, 5.05, 5.16);
  // Table bracket arm
  addLocalBox(parts, drillU - 0.14, drillU + 0.14, drillV - 0.18, drillV + 0.05, 4.85, 5.05);
  // Drill head, spindle quill, feed levers, and drive pulleys
  addLocalBox(parts, drillU - 0.18, drillU + 0.18, drillV - 0.18, drillV + 0.24, 5.85, 6.25);
  addLocalBox(parts, drillU - 0.05, drillU + 0.05, drillV - 0.22, drillV - 0.12, 5.35, 5.85); // spindle quill

  // --- 3D. BLACKSMITH ANVIL, QUENCHING TANK & FORGE TOOLS (Hearth at u in [20.8, 23.2], v in [6.2, 8.2]) ---
  const anvilU = 21.8;
  const anvilV = 7.6;
  // Charred hardwood anvil mounting block
  addLocalBox(parts, anvilU - 0.28, anvilU + 0.28, anvilV - 0.28, anvilV + 0.28, 4.58, 5.18);
  // 150kg forged steel anvil: base, waist, flat face, horn/bick, and heel
  addLocalBox(parts, anvilU - 0.24, anvilU + 0.24, anvilV - 0.20, anvilV + 0.20, 5.18, 5.32); // base
  addLocalBox(parts, anvilU - 0.16, anvilU + 0.16, anvilV - 0.12, anvilV + 0.12, 5.32, 5.48); // waist
  addLocalBox(parts, anvilU - 0.26, anvilU + 0.16, anvilV - 0.14, anvilV + 0.14, 5.48, 5.62); // table/face
  addLocalBox(parts, anvilU + 0.16, anvilU + 0.38, anvilV - 0.08, anvilV + 0.08, 5.48, 5.58); // round bick/horn

  // Steel quenching tank filled with dark mineral oil sludge
  addLocalBox(parts, 22.3, 23.1, 6.4, 8.0, 4.58, 4.64); // tank bottom
  addLocalBox(parts, 22.3, 22.36, 6.4, 8.0, 4.64, 5.25); // tank wall 1
  addLocalBox(parts, 23.04, 23.1, 6.4, 8.0, 4.64, 5.25); // tank wall 2
  addLocalBox(parts, 22.36, 23.04, 6.4, 6.46, 4.64, 5.25); // tank wall 3
  addLocalBox(parts, 22.36, 23.04, 7.94, 8.0, 4.64, 5.25); // tank wall 4

  // --- 3E. HIGH-PRESSURE COMPRESSED AIR MANIFOLD PIPING ---
  // 3-inch steel air header running along west column line at Y = 5.25m (u in [0.6, 24.2])
  addLocalBox(parts, 0.6, 24.2, 0.45, 0.53, 5.22, 5.30); // main header
  // Vertical branch drop pipes with gate valves down to workstations
  for (const dropU of [5.2, 11.5, 17.0, 22.0]) {
    addLocalBox(parts, dropU - 0.03, dropU + 0.03, 0.46, 0.52, 4.35, 5.22); // drop riser
    addLocalBox(parts, dropU - 0.08, dropU + 0.08, 0.44, 0.54, 4.55, 4.68); // valve body & handwheel
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 4. DEBRIS GEOMETRY (Spalled Concrete Rubble, Twisted Sheet Metal, Wheel Sets)
// =============================================================================
export function createWorkshopDebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // --- 4A. SPALLED CONCRETE RUBBLE CHUNKS ALONG COLUMN BASES & PIT EDGES ---
  const rubblePiles = [
    { u: 2.5, v: 0.8, count: 6, spread: 0.6, yBase: 4.04 },
    { u: 7.2, v: 0.6, count: 5, spread: 0.5, yBase: 4.04 },
    { u: 14.5, v: 1.2, count: 7, spread: 0.8, yBase: 4.04 },
    { u: 19.8, v: 1.8, count: 8, spread: 0.9, yBase: 4.04 },
    { u: 23.6, v: 4.5, count: 6, spread: 0.7, yBase: 4.04 },
    { u: 17.5, v: 2.6, count: 5, spread: 0.4, yBase: 3.44 }, // inside pit
  ];

  for (const pile of rubblePiles) {
    for (let i = 0; i < pile.count; i++) {
      const du = (Math.sin(i * 1.7 + pile.u) * pile.spread) * 0.5;
      const dv = (Math.cos(i * 2.3 + pile.v) * pile.spread) * 0.5;
      const sizeX = 0.16 + ((i * 7) % 5) * 0.05;
      const sizeY = 0.10 + ((i * 11) % 4) * 0.04;
      const sizeZ = 0.18 + ((i * 13) % 5) * 0.06;

      const [wX, wZ] = toWorkshopWorld(pile.u + du, pile.v + dv);
      const geo = new THREE.DodecahedronGeometry(sizeX * 0.85);
      geo.scale(1.0, sizeY / sizeX, sizeZ / sizeX);
      geo.rotateY(i * 0.8);
      geo.translate(wX, pile.yBase + sizeY / 2, wZ);
      parts.push(geo);
    }
  }

  // Fallen collapsed RC tie beam fragment on floor in Bay 1 (u = 3.6, v = 1.4)
  addLocalBox(parts, 3.2, 4.4, 1.2, 1.6, 4.04, 4.38);

  // --- 4B. DISCARDED 1-TON MINE TUB WHEEL SETS ---
  // Chilled cast-iron wheels (300mm dia) on solid steel axle propped against wall
  const wheelSets = [
    { u: 6.2, v: 2.1, rotZ: 0.2 },
    { u: 22.8, v: 8.8, rotZ: -0.15 },
  ];

  for (const ws of wheelSets) {
    const [wX, wZ] = toWorkshopWorld(ws.u, ws.v);
    // Steel axle (dia 65mm, len 0.95m)
    const axle = new THREE.CylinderGeometry(0.032, 0.032, 0.95, 8);
    axle.rotateZ(Math.PI / 2 + ws.rotZ);
    axle.rotateY(ROT_Y);
    axle.translate(wX, 4.04 + 0.15, wZ);
    parts.push(axle);

    // Left and right wheels (300mm diameter x 85mm tread width)
    for (const side of [-0.305, 0.305]) {
      const [whX, whZ] = toWorkshopWorld(ws.u, ws.v + side);
      const wheel = new THREE.CylinderGeometry(0.15, 0.15, 0.085, 12);
      wheel.rotateZ(Math.PI / 2 + ws.rotZ);
      wheel.rotateY(ROT_Y);
      wheel.translate(whX, 4.04 + 0.15, whZ);
      parts.push(wheel);
    }
  }

  // --- 4C. CRUMPLED CORRUGATED GALVANIZED IRON ROOFING SHEETS ---
  const sheetConfigs = [
    { u: 4.8, v: 0.6, lenU: 1.4, lenV: 0.9, tilt: 0.18 },
    { u: 15.2, v: 7.2, lenU: 1.6, lenV: 1.1, tilt: -0.22 },
    { u: 21.5, v: 1.5, lenU: 1.2, lenV: 0.8, tilt: 0.14 },
  ];

  for (const sc of sheetConfigs) {
    addLocalBox(parts, sc.u, sc.u + sc.lenU, sc.v, sc.v + sc.lenV, 4.04, 4.09);
    // Folded crumpled lip
    addLocalBox(parts, sc.u + sc.lenU * 0.7, sc.u + sc.lenU, sc.v, sc.v + sc.lenV * 0.4, 4.09, 4.28);
  }

  // Anthracite coal slack mounds & storm sediment drifts along gutters and corners
  const drifts = [
    { u: 1.2, v: 1.2, rad: 0.65, h: 0.18 },
    { u: 13.5, v: 4.8, rad: 0.55, h: 0.14 },
    { u: 23.5, v: 2.6, rad: 0.70, h: 0.22 }, // at pit buffer
    { u: 21.0, v: 6.0, rad: 0.85, h: 0.26 }, // forge slack pile
  ];

  for (const d of drifts) {
    const [wX, wZ] = toWorkshopWorld(d.u, d.v);
    const mound = new THREE.ConeGeometry(d.rad, d.h, 7);
    mound.translate(wX, 4.04 + d.h / 2, wZ);
    parts.push(mound);
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 5. VEGETATION GEOMETRY (Coastal Brake Ferns Pteris vittata & Crevice Flora)
// =============================================================================
export function createWorkshopVegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Coastal brake ferns rooted in concrete joints, pit corners, and column bases
  const fernClusters = [
    { u: 1.1, v: 0.4, count: 5, y: 4.04 },
    { u: 5.4, v: 0.4, count: 4, y: 4.04 },
    { u: 10.2, v: 0.4, count: 6, y: 4.04 },
    { u: 15.0, v: 0.4, count: 5, y: 4.04 },
    { u: 15.4, v: 2.2, count: 7, y: 3.44 }, // inside inspection pit corner
    { u: 23.0, v: 3.0, count: 6, y: 3.44 }, // pit terminus
    { u: 14.3, v: 4.8, count: 4, y: 4.04 }, // behind lathe plinth
    { u: 19.0, v: 6.7, count: 5, y: 4.04 }, // behind hydraulic press
    { u: 23.8, v: 9.2, count: 6, y: 4.04 }, // south seawall corner
  ];

  for (const cl of fernClusters) {
    const [cX, cZ] = toWorkshopWorld(cl.u, cl.v);
    for (let f = 0; f < cl.count; f++) {
      const frondLen = 0.32 + ((f * 5) % 4) * 0.08;
      const frondW = 0.08 + ((f * 3) % 3) * 0.02;
      const rot = (f / cl.count) * Math.PI * 2 + ((cl.u * 3) % 1.5);
      const droop = 0.35 + ((f * 7) % 3) * 0.12;

      const frond = new THREE.PlaneGeometry(frondW, frondLen, 2, 3);
      frond.rotateX(droop);
      frond.rotateY(rot);
      frond.translate(cX + Math.sin(rot) * 0.08, cl.y + frondLen * 0.35, cZ + Math.cos(rot) * 0.08);
      parts.push(frond);
    }
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}
