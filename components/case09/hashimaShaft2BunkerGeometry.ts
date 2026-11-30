import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function makeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =============================================================================
// HASHIMA SHAFT 2 COAL BUNKER & SCREENING HALL (二坑口桟橋・石炭積込設備)
// Historical Identity: No. 2 Pit-Mouth Trestle, Rotary Wagon Tippler & Raw-Coal Pocket
// (第二竪坑桟橋 / 炭車チップラー / 原炭ポケット貯炭ホッパー / 選炭連絡搬送設備)
// Footprint: OSM 507180764 | Survey Bounding Box: X in [52.03, 78.16], Z in [96.66, 114.56]
// Ground Elevation: Y = 4.04m | Trestle Deck Elevation: Y = 8.52m | Top of Rails: Y = 8.82m
// =============================================================================

// Surveyed polygon points of OSM 507180764 (8 vertices)
const SURVEY_POINTS_2D: [number, number][] = [
  [52.03, 103.69], // P0: West trestle corner
  [59.37, 107.15], // P1: North trestle transition to hopper
  [57.12, 111.93], // P2: West hopper wing corner
  [61.72, 114.11], // P3: Northwest hopper corner
  [63.87, 109.32], // P4: East hopper transition back to trestle
  [74.89, 114.56], // P5: North trestle terminal corner (towards Dolphin-South)
  [78.16, 107.43], // P6: East seawall terminal corner
  [55.35, 96.66],  // P7: South origin corner (towards Winder / General Office)
];

// Local coordinate transform relative to P7:
// Heading angle = 25.3403 degrees (0.442272 radians)
// Axis U (longitudinal, length 25.25m): [cos, sin] = [0.90379, 0.42798]
// Axis V (transverse, width 7.78m, hopper up to 13.04m): [-sin, cos] = [-0.42798, 0.90379]
const ORIGIN_X = 55.35;
const ORIGIN_Z = 96.66;
const ANGLE_RAD = 25.3403 * (Math.PI / 180);
const COS_A = Math.cos(ANGLE_RAD);
const SIN_A = Math.sin(ANGLE_RAD);
const ROT_Y = -ANGLE_RAD; // Three.js rotation around Y

/** Convert local (u, v) to world (x, z) */
function toWorld(u: number, v: number): [number, number] {
  const x = ORIGIN_X + u * COS_A - v * SIN_A;
  const z = ORIGIN_Z + u * SIN_A + v * COS_A;
  return [x, z];
}

/** Add a solid box oriented in the rotated local frame of Shaft 2 */
function addLocalBox(
  parts: THREE.BufferGeometry[],
  uMin: number,
  uMax: number,
  yMin: number,
  yMax: number,
  vMin: number,
  vMax: number,
  extraRotY: number = 0,
  extraRotX: number = 0,
  extraRotZ: number = 0
) {
  const du = Math.max(0.01, uMax - uMin);
  const h = Math.max(0.01, yMax - yMin);
  const dv = Math.max(0.01, vMax - vMin);
  const uMid = (uMin + uMax) / 2;
  const vMid = (vMin + vMax) / 2;
  const yMid = (yMin + yMax) / 2;
  const [wx, wz] = toWorld(uMid, vMid);

  const geo = new THREE.BoxGeometry(du, h, dv);
  const totalRotY = ROT_Y + extraRotY;
  if (extraRotX || totalRotY || extraRotZ) {
    const e = new THREE.Euler(extraRotX, totalRotY, extraRotZ, "YXZ");
    const m = new THREE.Matrix4().makeRotationFromEuler(e);
    geo.applyMatrix4(m);
  }
  geo.translate(wx, yMid, wz);
  parts.push(geo);
}

/** Add a cylinder oriented in the rotated local frame of Shaft 2 */
function addLocalCyl(
  parts: THREE.BufferGeometry[],
  u: number,
  y: number,
  v: number,
  radius: number,
  length: number,
  axis: "u" | "y" | "v" = "y",
  segments: number = 12
) {
  const [wx, wz] = toWorld(u, v);
  const geo = new THREE.CylinderGeometry(radius, radius, length, segments);

  if (axis === "u") {
    // Cylinder along U axis (local X)
    geo.rotateZ(Math.PI / 2);
    geo.rotateY(ROT_Y);
  } else if (axis === "v") {
    // Cylinder along V axis (local Z)
    geo.rotateX(Math.PI / 2);
    geo.rotateY(ROT_Y);
  } else {
    // Vertical cylinder
    geo.rotateY(ROT_Y);
  }

  geo.translate(wx, y, wz);
  parts.push(geo);
}

/** Add structural steel H-beam in local frame */
function addLocalHBeam(
  parts: THREE.BufferGeometry[],
  u: number,
  y: number,
  v: number,
  depth: number,
  flangeW: number,
  length: number,
  flangeThick: number = 0.016,
  webThick: number = 0.012,
  axis: "u" | "y" | "v" = "y"
) {
  if (axis === "y") {
    // Vertical column
    addLocalBox(parts, u - flangeW / 2, u + flangeW / 2, y - length / 2, y + length / 2, v - depth / 2, v - depth / 2 + flangeThick);
    addLocalBox(parts, u - flangeW / 2, u + flangeW / 2, y - length / 2, y + length / 2, v + depth / 2 - flangeThick, v + depth / 2);
    addLocalBox(parts, u - webThick / 2, u + webThick / 2, y - length / 2, y + length / 2, v - depth / 2 + flangeThick, v + depth / 2 - flangeThick);
  } else if (axis === "u") {
    // Horizontal beam spanning along U
    addLocalBox(parts, u - length / 2, u + length / 2, y + depth / 2 - flangeThick, y + depth / 2, v - flangeW / 2, v + flangeW / 2);
    addLocalBox(parts, u - length / 2, u + length / 2, y - depth / 2, y - depth / 2 + flangeThick, v - flangeW / 2, v + flangeW / 2);
    addLocalBox(parts, u - length / 2, u + length / 2, y - depth / 2 + flangeThick, y + depth / 2 - flangeThick, v - webThick / 2, v + webThick / 2);
  } else if (axis === "v") {
    // Horizontal beam spanning along V
    addLocalBox(parts, u - flangeW / 2, u + flangeW / 2, y + depth / 2 - flangeThick, y + depth / 2, v - length / 2, v + length / 2);
    addLocalBox(parts, u - flangeW / 2, u + flangeW / 2, y - depth / 2, y - depth / 2 + flangeThick, v - length / 2, v + length / 2);
    addLocalBox(parts, u - webThick / 2, u + webThick / 2, y - depth / 2 + flangeThick, y + depth / 2 - flangeThick, v - length / 2, v + length / 2);
  }
}

/** Add baseplate with anchor bolts in local frame */
function addLocalBaseplate(
  parts: THREE.BufferGeometry[],
  u: number,
  y: number,
  v: number,
  sizeU: number = 0.42,
  sizeV: number = 0.42,
  thickness: number = 0.032
) {
  addLocalBox(parts, u - sizeU / 2, u + sizeU / 2, y, y + thickness, v - sizeV / 2, v + sizeV / 2);
  const offU = sizeU / 2 - 0.06;
  const offV = sizeV / 2 - 0.06;
  for (const du of [-offU, offU]) {
    for (const dv of [-offV, offV]) {
      addLocalCyl(parts, u + du, y + thickness + 0.04, v + dv, 0.014, 0.08, "y", 8);
      addLocalCyl(parts, u + du, y + thickness + 0.02, v + dv, 0.024, 0.04, "y", 6);
    }
  }
}

// Bent longitudinal coordinates along U
const BENT_U = [0.5, 4.3, 8.1, 12.0, 16.0, 20.0, 24.7];

// Transverse column coordinates along V
const COL_V_EAST = 0.65; // East seawall column line
const COL_V_WEST = 7.15; // West apron column line
const COL_V_CENTER = 3.90; // Center column line

// =============================================================================
// 1. REINFORCED CONCRETE FOUNDATION SLAB, BENTS & RAW-COAL BUNKER
// =============================================================================
export function createShaft2ConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1A. Exact Polygonal Foundation Slab conforming to surveyed OSM 507180764
  // Extruded from surveyed 2D polygon: Top at Y = 4.04, Bottom at Y = 3.65 (0.39m thick)
  const pts2D = SURVEY_POINTS_2D.map(([x, z]) => new THREE.Vector2(x, z));
  const slabShape = new THREE.Shape(pts2D);
  const slabExtrude = new THREE.ExtrudeGeometry(slabShape, {
    depth: 0.39,
    bevelEnabled: false,
  });
  slabExtrude.rotateX(Math.PI / 2);
  slabExtrude.translate(0, 4.04, 0);
  parts.push(slabExtrude);

  // Perimeter toe frost footing stepping down to Y = 3.35 to guarantee zero terrain gap
  for (let i = 0; i < SURVEY_POINTS_2D.length; i++) {
    const p1 = SURVEY_POINTS_2D[i];
    const p2 = SURVEY_POINTS_2D[(i + 1) % SURVEY_POINTS_2D.length];
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const len = Math.hypot(dx, dz);
    const ang = -Math.atan2(dz, dx);
    const mx = (p1[0] + p2[0]) / 2;
    const mz = (p1[1] + p2[1]) / 2;

    const toeGeo = new THREE.BoxGeometry(len + 0.1, 0.50, 0.35);
    toeGeo.rotateY(ang);
    toeGeo.translate(mx, 3.50, mz);
    parts.push(toeGeo);
  }

  // 1B. 7 Reinforced-Concrete Transverse Portal Bents (Trestle Support Bents)
  for (let i = 0; i < BENT_U.length; i++) {
    const u = BENT_U[i];
    const isHopperBent = i === 2 || i === 3; // Bents 2 & 3 straddle the raw-coal hopper

    // Stepped concrete spread footings (1.25m x 1.25m x 0.40m, Y in [4.04, 4.44])
    addLocalBox(parts, u - 0.62, u + 0.62, 4.04, 4.44, COL_V_EAST - 0.62, COL_V_EAST + 0.62);
    addLocalBox(parts, u - 0.62, u + 0.62, 4.04, 4.44, COL_V_WEST - 0.62, COL_V_WEST + 0.62);
    if (!isHopperBent) {
      addLocalBox(parts, u - 0.55, u + 0.55, 4.04, 4.38, COL_V_CENTER - 0.55, COL_V_CENTER + 0.55);
    }

    // Heavy reinforced-concrete columns (0.56m x 0.56m, rising to Y = 8.50m)
    // East Column (v = COL_V_EAST)
    addLocalBox(parts, u - 0.28, u + 0.28, 4.44, 8.50, COL_V_EAST - 0.28, COL_V_EAST + 0.28);
    // West Column (v = COL_V_WEST)
    addLocalBox(parts, u - 0.28, u + 0.28, 4.44, 8.50, COL_V_WEST - 0.28, COL_V_WEST + 0.28);
    // Center Column (only on non-hopper bents to preserve hopper passage underneath)
    if (!isHopperBent) {
      addLocalBox(parts, u - 0.25, u + 0.25, 4.38, 8.50, COL_V_CENTER - 0.25, COL_V_CENTER + 0.25);
    }

    // Transverse Bent Cap Beam (0.56m wide x 0.68m deep at Y in [7.82, 8.50], spanning v in [COL_V_EAST, COL_V_WEST])
    addLocalBox(parts, u - 0.28, u + 0.28, 7.82, 8.50, COL_V_EAST - 0.28, COL_V_WEST + 0.28);

    // Stiffener knee haunches at beam-to-column junctions
    addLocalBox(parts, u - 0.26, u + 0.26, 7.42, 7.82, COL_V_EAST + 0.28, COL_V_EAST + 0.70);
    addLocalBox(parts, u - 0.26, u + 0.26, 7.42, 7.82, COL_V_WEST - 0.70, COL_V_WEST - 0.28);

    // Mid-height seismic tie-beam between columns (Y in [5.80, 6.25], 0.38m x 0.45m)
    if (!isHopperBent) {
      addLocalBox(parts, u - 0.19, u + 0.19, 5.80, 6.25, COL_V_EAST + 0.28, COL_V_CENTER - 0.25);
      addLocalBox(parts, u - 0.19, u + 0.19, 5.80, 6.25, COL_V_CENTER + 0.25, COL_V_WEST - 0.28);
    }
  }

  // 1C. Longitudinal Deck Stringers & Surviving RC Slabs
  // Longitudinal edge beams running continuously along u in [0.5, 24.7]
  addLocalBox(parts, 0.5, 24.7, 7.85, 8.50, COL_V_EAST - 0.26, COL_V_EAST + 0.26);
  addLocalBox(parts, 0.5, 24.7, 7.85, 8.50, COL_V_WEST - 0.26, COL_V_WEST + 0.26);
  // Intermediate stringer under loaded track (v = 2.45m) and return track (v = 5.33m)
  addLocalBox(parts, 0.5, 24.7, 7.95, 8.50, 2.25, 2.65);
  addLocalBox(parts, 0.5, 24.7, 7.95, 8.50, 5.13, 5.53);

  // Surviving Reinforced-Concrete Deck Slabs (0.22m thick, Y in [8.50, 8.72])
  // Bay 1: South approach span (u in [0.5, 4.3])
  addLocalBox(parts, 0.5, 4.3, 8.50, 8.72, COL_V_EAST - 0.28, COL_V_WEST + 0.28);
  // Bay 4: North-central span (u in [12.0, 16.0])
  addLocalBox(parts, 12.0, 16.0, 8.50, 8.72, COL_V_EAST - 0.28, COL_V_WEST + 0.28);
  // Bay 6: North terminal span (u in [20.0, 24.7])
  addLocalBox(parts, 20.0, 24.7, 8.50, 8.72, COL_V_EAST - 0.28, COL_V_WEST + 0.28);
  // Broken/spalled deck remnants on Bays 2 and 5 (showing exposed rebar core)
  addLocalBox(parts, 4.3, 6.2, 8.50, 8.72, COL_V_EAST - 0.28, 3.8);
  addLocalBox(parts, 16.0, 17.8, 8.50, 8.72, 4.2, COL_V_WEST + 0.28);

  // 1D. Raw-Coal Storage Pocket (原炭ポケット / Bunker Walls & Sloping Hopper)
  // Located at u in [8.12, 13.15], extending west from v = 7.15 to v = 12.90
  const uBunkerMin = 8.12;
  const uBunkerMax = 13.15;
  const vBunkerMin = 7.15;
  const vBunkerMax = 12.90;

  // Massive exterior concrete retaining walls (rising from foundation Y=4.04 to Y=8.60m)
  // West Wall (v = vBunkerMax, length 5.03m along u)
  addLocalBox(parts, uBunkerMin, uBunkerMax, 4.04, 8.60, vBunkerMax - 0.55, vBunkerMax);
  // South Wing Wall (u = uBunkerMin, spanning v in [7.15, 12.90])
  addLocalBox(parts, uBunkerMin, uBunkerMin + 0.55, 4.04, 8.60, vBunkerMin, vBunkerMax);
  // North Wing Wall (u = uBunkerMax, spanning v in [7.15, 12.90])
  addLocalBox(parts, uBunkerMax - 0.55, uBunkerMax, 4.04, 8.60, vBunkerMin, vBunkerMax);

  // 3 Exterior Tapered Counterfort Buttresses on West Wall
  for (const uButtress of [8.8, 10.64, 12.4]) {
    // Buttress base
    addLocalBox(parts, uButtress - 0.28, uButtress + 0.28, 4.04, 5.80, vBunkerMax, vBunkerMax + 1.10);
    // Buttress taper upper tier
    addLocalBox(parts, uButtress - 0.25, uButtress + 0.25, 5.80, 7.60, vBunkerMax, vBunkerMax + 0.65);
    // Buttress top cap
    addLocalBox(parts, uButtress - 0.22, uButtress + 0.22, 7.60, 8.55, vBunkerMax, vBunkerMax + 0.32);
  }

  // Internal Inverted-V / Pyramidal Hopper Valley Slopes (funneling to discharge throat)
  // Throat center: u = 10.64, v = 5.60, Y = 5.20m
  // Incline steps simulating the 45-degree sloping reinforced concrete hopper baffles:
  // West sloping face (sloping down from v = 12.35 at Y = 8.2 down to v = 6.6 at Y = 5.2)
  const steps = 7;
  for (let s = 0; s < steps; s++) {
    const frac = s / (steps - 1);
    const syMin = 5.20 + frac * 2.80;
    const syMax = syMin + 0.42;
    const svMin = 6.60 + frac * 5.30;
    const svMax = svMin + 0.85;
    addLocalBox(parts, uBunkerMin + 0.55, uBunkerMax - 0.55, syMin, syMax, svMin, svMax);
  }
  // East sloping face (funneling from v = 1.6 down to throat at v = 4.6)
  for (let s = 0; s < 5; s++) {
    const frac = s / 4;
    const syMin = 5.20 + frac * 2.60;
    const syMax = syMin + 0.42;
    const svMax = 4.60 - frac * 2.80;
    const svMin = svMax - 0.70;
    addLocalBox(parts, 8.7, 12.6, syMin, syMax, svMin, svMax);
  }
  // North & South hopper gable end baffles
  for (let s = 0; s < 4; s++) {
    const frac = s / 3;
    const syMin = 5.20 + frac * 2.80;
    const syMax = syMin + 0.45;
    // South slope
    addLocalBox(parts, uBunkerMin + 0.55 + frac * 0.4, uBunkerMin + 0.55 + frac * 0.4 + 0.55, syMin, syMax, 4.4, 7.2);
    // North slope
    addLocalBox(parts, uBunkerMax - 0.55 - frac * 0.4 - 0.55, uBunkerMax - 0.55 - frac * 0.4, syMin, syMax, 4.4, 7.2);
  }

  // 1E. Equipment Foundations & Drainage Trenches
  // Under-bunker conveyor drive motor plinth (2.4m x 1.4m x 0.55m at ground Y=4.04)
  addLocalBox(parts, 14.5, 16.9, 4.04, 4.59, 2.8, 4.2);
  // Reciprocating feeder actuator pedestal
  addLocalBox(parts, 9.8, 11.4, 4.04, 4.55, 6.8, 7.8);
  // Vibrating scalper support piers
  addLocalBox(parts, 7.4, 8.0, 4.04, 4.75, 2.2, 2.8);
  addLocalBox(parts, 7.4, 8.0, 4.04, 4.75, 4.9, 5.5);

  // Surface drainage gutters (0.35m wide x 0.15m deep) running along the hopper base
  addLocalBox(parts, 7.8, 13.5, 4.00, 4.04, 7.0, 7.35);
  addLocalBox(parts, 7.8, 13.5, 4.00, 4.04, 12.35, 12.70);

  // Concrete stair starter block (u in [0.7, 1.8], v in [7.2, 8.4], Y in [4.04, 4.35])
  addLocalBox(parts, 0.7, 1.8, 4.04, 4.35, 7.25, 8.35);

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 2. STRUCTURAL STEEL FRAMING, RAILS, TIPPLER SKELETON & REBAR CAGES
// =============================================================================
export function createShaft2SteelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 2A. Dual 610mm Narrow-Gauge Rail Tracks (Top of rail at Y = 8.82m)
  // JIS 15kg/m rail profile running along the elevated trestle deck (u in [0.6, 24.5])
  const trackLoadedV = 2.45;
  const trackReturnV = 5.33;
  const halfGauge = 0.305; // 610mm / 2

  const railLinesV = [
    trackLoadedV - halfGauge,
    trackLoadedV + halfGauge,
    trackReturnV - halfGauge,
    trackReturnV + halfGauge,
  ];

  for (const rv of railLinesV) {
    // Rail Base Flange (65mm wide x 10mm thick at Y = 8.72)
    addLocalBox(parts, 0.6, 24.5, 8.72, 8.73, rv - 0.033, rv + 0.033);
    // Rail Web (14mm thick x 70mm high at Y in [8.73, 8.80])
    addLocalBox(parts, 0.6, 24.5, 8.73, 8.80, rv - 0.007, rv + 0.007);
    // Rail Head (44mm wide x 22mm high at Y in [8.80, 8.822])
    addLocalBox(parts, 0.6, 24.5, 8.80, 8.822, rv - 0.022, rv + 0.022);

    // Rail Splice Plates (fishplates) with hex bolt pairs every 6.0m
    for (const uJoint of [6.2, 12.2, 18.2]) {
      addLocalBox(parts, uJoint - 0.22, uJoint + 0.22, 8.735, 8.795, rv - 0.018, rv - 0.008);
      addLocalBox(parts, uJoint - 0.22, uJoint + 0.22, 8.735, 8.795, rv + 0.008, rv + 0.018);
      for (const du of [-0.14, -0.05, 0.05, 0.14]) {
        addLocalCyl(parts, uJoint + du, 8.765, rv - 0.018, 0.008, 0.04, "v", 6);
      }
    }
  }

  // Timber Cross-Ties (sleepers) spaced every 0.62m along the tracks (0.15m x 0.12m x 1.35m)
  for (let u = 0.8; u <= 24.3; u += 0.62) {
    // Loaded track tie
    addLocalBox(parts, u - 0.075, u + 0.075, 8.60, 8.72, trackLoadedV - 0.68, trackLoadedV + 0.68);
    // Return track tie
    addLocalBox(parts, u - 0.075, u + 0.075, 8.60, 8.72, trackReturnV - 0.68, trackReturnV + 0.68);
    // Steel tie plates and spike studs
    for (const rv of railLinesV) {
      addLocalBox(parts, u - 0.09, u + 0.09, 8.718, 8.728, rv - 0.055, rv + 0.055);
      addLocalCyl(parts, u - 0.05, 8.735, rv - 0.04, 0.007, 0.025, "y", 6);
      addLocalCyl(parts, u + 0.05, 8.735, rv + 0.04, 0.007, 0.025, "y", 6);
    }
  }

  // Track Buffer Wheel Stops at South Terminal (u = 0.8)
  for (const trackV of [trackLoadedV, trackReturnV]) {
    for (const side of [-halfGauge, halfGauge]) {
      const rv = trackV + side;
      // Curved rail wheel bumper
      addLocalBox(parts, 0.72, 0.90, 8.82, 9.35, rv - 0.025, rv + 0.025);
      addLocalBox(parts, 0.62, 0.76, 9.25, 9.42, rv - 0.035, rv + 0.035);
      // Diagonal brace back to sleeper
      addLocalBox(parts, 0.45, 0.75, 8.72, 9.25, rv - 0.02, rv + 0.02);
    }
    // Timber buffer stop cross-block
    addLocalBox(parts, 0.75, 0.92, 9.15, 9.45, trackV - 0.42, trackV + 0.42);
  }

  // 2B. Rotary Wagon Tippler Skeleton (炭車チップラー架構)
  // Centered at u = 10.64m, directly straddling the loaded track (v = trackLoadedV) over the hopper
  const uTippler = 10.64;
  const vTippler = trackLoadedV;
  const tipplerRadius = 1.35;
  const tipplerLength = 2.40;

  // Twin Circular Structural Steel Cage Rings (Ring South at u = uTippler - 1.10, Ring North at u = uTippler + 1.10)
  for (const uRing of [uTippler - 1.10, uTippler + 1.10]) {
    // Polygonal 24-segment channel ring
    const segs = 24;
    for (let s = 0; s < segs; s++) {
      const a1 = (s / segs) * Math.PI * 2;
      const a2 = ((s + 1) / segs) * Math.PI * 2;
      const rMid = tipplerRadius;
      const y1 = 9.80 + Math.sin(a1) * rMid;
      const v1 = vTippler + Math.cos(a1) * rMid;
      const y2 = 9.80 + Math.sin(a2) * rMid;
      const v2 = vTippler + Math.cos(a2) * rMid;

      const my = (y1 + y2) / 2;
      const mv = (v1 + v2) / 2;
      const chordLen = Math.hypot(y2 - y1, v2 - v1);
      const chordAng = Math.atan2(v2 - v1, y2 - y1);

      // Rolled channel rim segment
      addLocalBox(parts, uRing - 0.06, uRing + 0.06, my - 0.05, my + 0.05, mv - chordLen / 2, mv + chordLen / 2, 0, chordAng, 0);
    }

    // Heavy gear ring teeth segments on the south ring (for motor pinion drive)
    if (uRing < uTippler) {
      for (let s = 0; s < 18; s++) {
        const ga = (s / 18) * Math.PI * 1.5 - Math.PI * 0.75;
        const gy = 9.80 + Math.sin(ga) * (tipplerRadius + 0.06);
        const gv = vTippler + Math.cos(ga) * (tipplerRadius + 0.06);
        addLocalBox(parts, uRing - 0.08, uRing + 0.08, gy - 0.02, gy + 0.02, gv - 0.02, gv + 0.02);
      }
    }

    // 4 Support Trunnion Roller Wheels (seated at bottom 45-degree points, Y ≈ 8.65m)
    for (const side of [-1, 1]) {
      const ty = 8.65;
      const tv = vTippler + side * (tipplerRadius * 0.72);
      // Trunnion wheel
      addLocalCyl(parts, uRing, ty, tv, 0.18, 0.14, "u", 14);
      // Pillow block bearing base
      addLocalBox(parts, uRing - 0.16, uRing + 0.16, ty - 0.16, ty - 0.02, tv - 0.18, tv + 0.18);
    }
  }

  // Longitudinal Structural Angle-Iron Stringers connecting the twin tippler rings
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    const sy = 9.80 + Math.sin(a) * tipplerRadius;
    const sv = vTippler + Math.cos(a) * tipplerRadius;
    addLocalBox(parts, uTippler - 1.15, uTippler + 1.15, sy - 0.04, sy + 0.04, sv - 0.04, sv + 0.04);
  }

  // Internal Tub Hold-Down Clamping Cradle (cradle beams and top clamp bar)
  addLocalBox(parts, uTippler - 1.05, uTippler + 1.05, 9.95, 10.05, vTippler - 0.55, vTippler + 0.55);
  addLocalBox(parts, uTippler - 1.05, uTippler + 1.05, 8.85, 9.95, vTippler - 0.55, vTippler - 0.48);
  addLocalBox(parts, uTippler - 1.05, uTippler + 1.05, 8.85, 9.95, vTippler + 0.48, vTippler + 0.55);
  // Counterweighted clamp arms
  addLocalBox(parts, uTippler - 0.12, uTippler + 0.12, 10.05, 10.45, vTippler - 0.52, vTippler - 0.42);
  addLocalBox(parts, uTippler - 0.12, uTippler + 0.12, 10.05, 10.45, vTippler + 0.42, vTippler + 0.52);

  // 2C. Grizzly Scalping Screen Deck & Bunker Chute Liners
  // Heavy rail-section grizzly bars spanning across the top of the bunker hopper (u in [8.8, 12.4], v in [1.8, 5.8])
  for (let gu = 8.9; gu <= 12.3; gu += 0.22) {
    // Tapered grizzly bar
    addLocalBox(parts, gu - 0.035, gu + 0.035, 8.35, 8.48, 1.8, 6.2);
    // Lower support transverse beam
    addLocalBox(parts, gu - 0.04, gu + 0.04, 8.28, 8.35, 1.8, 6.2);
  }
  // Grizzly frame boundary curbs
  addLocalBox(parts, 8.7, 12.5, 8.32, 8.60, 1.7, 1.85);
  addLocalBox(parts, 8.7, 12.5, 8.32, 8.60, 6.15, 6.30);

  // Bottom Chute Funnel Assembly at throat (u in [9.8, 11.5], v in [4.8, 6.4], Y in [4.85, 5.25])
  addLocalBox(parts, 9.8, 11.5, 4.85, 5.25, 4.75, 4.90);
  addLocalBox(parts, 9.8, 11.5, 4.85, 5.25, 6.30, 6.45);
  addLocalBox(parts, 9.75, 9.90, 4.85, 5.25, 4.85, 6.35);
  addLocalBox(parts, 11.40, 11.55, 4.85, 5.25, 4.85, 6.35);

  // Sector / Quadrant Cutoff Gate with rack-and-pinion control
  addLocalBox(parts, 10.1, 11.2, 4.80, 4.88, 5.1, 6.1);
  addLocalCyl(parts, 10.65, 4.84, 4.5, 0.035, 0.8, "v", 8);
  // Manual operating handwheel
  addLocalCyl(parts, 10.65, 4.84, 4.1, 0.22, 0.025, "v", 14);

  // 2D. Elevated Catwalk & Structural Steel Access Staircase
  // Outer maintenance catwalk along v in [COL_V_WEST, COL_V_WEST + 0.95] (v in [7.15, 8.10], Y = 8.52m)
  addLocalBox(parts, 0.6, 24.6, 8.50, 8.53, COL_V_WEST, COL_V_WEST + 0.95); // Grating deck
  // Catwalk outrigger steel bracket arms projecting from columns
  for (const u of BENT_U) {
    addLocalBox(parts, u - 0.06, u + 0.06, 8.30, 8.50, COL_V_WEST, COL_V_WEST + 0.95);
    // Diagonal brace
    addLocalBox(parts, u - 0.04, u + 0.04, 7.85, 8.35, COL_V_WEST + 0.1, COL_V_WEST + 0.85);
  }

  // Catwalk 2-Tier Pipe Handrails (top rail Y = 9.60m, mid rail Y = 9.06m, kickplate 0.15m)
  const catwalkV = COL_V_WEST + 0.92;
  // Top rail
  addLocalBox(parts, 0.6, 24.6, 9.58, 9.62, catwalkV - 0.02, catwalkV + 0.02);
  // Mid rail
  addLocalBox(parts, 0.6, 24.6, 9.04, 9.08, catwalkV - 0.02, catwalkV + 0.02);
  // Kickplate
  addLocalBox(parts, 0.6, 24.6, 8.53, 8.68, catwalkV - 0.015, catwalkV + 0.015);
  // Handrail vertical stanchions every 1.8m
  for (let u = 0.6; u <= 24.6; u += 1.8) {
    addLocalCyl(parts, u, 9.07, catwalkV, 0.022, 1.10, "y", 8);
  }

  // East edge handrail along the seawall side (v = COL_V_EAST - 0.28, for player safety)
  const eastRailV = COL_V_EAST - 0.28;
  addLocalBox(parts, 0.6, 24.6, 9.58, 9.62, eastRailV - 0.02, eastRailV + 0.02);
  addLocalBox(parts, 0.6, 24.6, 9.04, 9.08, eastRailV - 0.02, eastRailV + 0.02);
  addLocalBox(parts, 0.6, 24.6, 8.53, 8.68, eastRailV - 0.015, eastRailV + 0.015);
  for (let u = 0.6; u <= 24.6; u += 1.8) {
    addLocalCyl(parts, u, 9.07, eastRailV, 0.022, 1.10, "y", 8);
  }

  // Structural Steel Access Staircase:
  // Rises along Bent 1 from ground Y = 4.04m (at u = 0.8) to catwalk Y = 8.52m (at u = 4.3)
  // Run = 3.50m along u, Rise = 4.48m (16 steps, step rise = 0.28m, step run = 0.218m)
  const stairV = COL_V_WEST + 0.48;
  const stairWidth = 0.85;
  const numSteps = 16;
  for (let s = 0; s < numSteps; s++) {
    const su = 0.85 + s * 0.215;
    const sy = 4.04 + s * 0.28;
    // Step tread
    addLocalBox(parts, su, su + 0.24, sy, sy + 0.035, stairV - stairWidth / 2, stairV + stairWidth / 2);
    // Step riser plate
    addLocalBox(parts, su, su + 0.025, sy - 0.28, sy, stairV - stairWidth / 2, stairV + stairWidth / 2);
  }
  // Twin C-channel stringers flanking the steps
  for (const side of [-stairWidth / 2 - 0.04, stairWidth / 2 + 0.04]) {
    addLocalBox(parts, 0.75, 4.35, 4.04, 8.55, stairV + side - 0.03, stairV + side + 0.03);
    // Stair inclined handrail
    addLocalBox(parts, 0.75, 4.35, 5.04, 9.55, stairV + side - 0.02, stairV + side + 0.02);
  }

  // 2E. Corroded Rebar Cages Bursting from Spalled Bents
  for (let i = 0; i < BENT_U.length; i++) {
    const u = BENT_U[i];
    // Exposed vertical 22mm rebar rods poking through column tops at Y = 8.50m
    for (const v of [COL_V_EAST, COL_V_WEST]) {
      addLocalCyl(parts, u + 0.18, 8.85, v + 0.18, 0.012, 0.72, "y", 6);
      addLocalCyl(parts, u - 0.18, 8.78, v + 0.18, 0.012, 0.58, "y", 6);
      addLocalCyl(parts, u + 0.18, 8.82, v - 0.18, 0.012, 0.65, "y", 6);
      addLocalCyl(parts, u - 0.18, 8.90, v - 0.18, 0.012, 0.80, "y", 6);
      // Tie stirrups
      addLocalBox(parts, u - 0.20, u + 0.20, 8.65, 8.665, v - 0.20, v + 0.20);
      addLocalBox(parts, u - 0.20, u + 0.20, 8.80, 8.815, v - 0.20, v + 0.20);
    }
  }

  // Equipment baseplates and anchor studs on plinths
  addLocalBaseplate(parts, 15.2, 4.59, 3.3, 0.65, 0.65);
  addLocalBaseplate(parts, 16.2, 4.59, 3.7, 0.65, 0.65);
  addLocalBaseplate(parts, 10.6, 4.55, 7.3, 0.55, 0.55);

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 3. MECHANICAL CONVEYOR, IDLERS, FEEDER & CRUSHED MINE TUB (炭車)
// =============================================================================
export function createShaft2MachineryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 3A. Under-Bunker Incline Transfer Conveyor Frame (feeds coal northwest towards coal washer)
  // Extends from u = 9.8, v = 5.6 beneath the chute, angling up to u = 24.2, v = 7.1 at Y in [4.30, 5.80]
  const convUStart = 9.8;
  const convUEnd = 24.2;
  const convVStart = 5.5;
  const convVEnd = 7.0;
  const convYStart = 4.35;
  const convYEnd = 5.85;

  const convLen = Math.hypot(convUEnd - convUStart, convVEnd - convVStart);
  const convSteps = 12;

  // Twin longitudinal channel stringers (800mm conveyor frame width)
  for (let s = 0; s < convSteps; s++) {
    const f1 = s / convSteps;
    const f2 = (s + 1) / convSteps;
    const u1 = convUStart + f1 * (convUEnd - convUStart);
    const u2 = convUStart + f2 * (convUEnd - convUStart);
    const v1 = convVStart + f1 * (convVEnd - convVStart);
    const v2 = convVStart + f2 * (convVEnd - convVStart);
    const y1 = convYStart + f1 * (convYEnd - convYStart);
    const y2 = convYStart + f2 * (convYEnd - convYStart);

    // Channel stringer left
    addLocalBox(parts, u1, u2, (y1 + y2) / 2 - 0.07, (y1 + y2) / 2 + 0.07, v1 - 0.45, v2 - 0.35);
    // Channel stringer right
    addLocalBox(parts, u1, u2, (y1 + y2) / 2 - 0.07, (y1 + y2) / 2 + 0.07, v1 + 0.35, v2 + 0.45);

    // Conveyor Troughing Idler Sets (3-roll 20-degree troughing idlers spaced every 1.2m)
    const midU = (u1 + u2) / 2;
    const midV = (v1 + v2) / 2;
    const midY = (y1 + y2) / 2;

    // Center horizontal roller (120mm dia x 320mm long)
    addLocalCyl(parts, midU, midY + 0.08, midV, 0.055, 0.32, "v", 10);
    // Troughing wing rollers (tilted 20 degrees)
    addLocalCyl(parts, midU, midY + 0.13, midV - 0.26, 0.05, 0.26, "v", 8);
    addLocalCyl(parts, midU, midY + 0.13, midV + 0.26, 0.05, 0.26, "v", 8);

    // Return flat idler underneath
    addLocalCyl(parts, midU, midY - 0.14, midV, 0.05, 0.72, "v", 8);

    // Frame cross-angle tie
    addLocalBox(parts, midU - 0.03, midU + 0.03, midY - 0.08, midY - 0.04, midV - 0.42, midV + 0.42);
  }

  // Conveyor Head Pulley Drum at high end (u = 24.2, v = 7.0, Y = 5.85)
  addLocalCyl(parts, convUEnd, convYEnd, convVEnd, 0.24, 0.85, "v", 16);
  // Head pulley drive motor and reduction gearbox
  addLocalBox(parts, convUEnd - 0.35, convUEnd + 0.35, convYEnd - 0.30, convYEnd + 0.30, convVEnd + 0.50, convVEnd + 1.10);
  addLocalCyl(parts, convUEnd, convYEnd, convVEnd + 0.48, 0.16, 0.12, "v", 10); // Roller chain drive casing

  // 3B. Crushed Authentic Mining Tub / Coal Car (炭車) Remnants
  // Derailed, overturned 1-ton pit tub lying on its side at u = 8.8, v = 3.6, Y = 4.35m
  const tubU = 8.8;
  const tubV = 3.6;
  const tubY = 4.45;

  // Tub body (welded steel box: 1.50m long x 0.95m wide x 0.82m deep)
  addLocalBox(parts, tubU - 0.75, tubU + 0.75, tubY - 0.40, tubY + 0.40, tubV - 0.45, tubV + 0.45, 0.25, 0.15, -0.4);
  // Rolled top rim bead
  addLocalBox(parts, tubU - 0.78, tubU + 0.78, tubY + 0.38, tubY + 0.44, tubV - 0.48, tubV + 0.48, 0.25, 0.15, -0.4);
  // End endgate latch & hinge plate
  addLocalBox(parts, tubU + 0.72, tubU + 0.76, tubY - 0.15, tubY + 0.25, tubV - 0.12, tubV + 0.12);
  // Center drawbar coupling hook
  addLocalBox(parts, tubU - 0.88, tubU - 0.75, tubY - 0.25, tubY - 0.15, tubV - 0.05, tubV + 0.05);

  // Cast-Iron Tub Wheels (300mm diameter flanged wheels on 50mm solid axle)
  // Axle 1
  addLocalCyl(parts, tubU - 0.45, tubY - 0.45, tubV, 0.025, 0.75, "v", 8);
  addLocalCyl(parts, tubU - 0.45, tubY - 0.45, tubV - 0.32, 0.15, 0.06, "v", 14);
  addLocalCyl(parts, tubU - 0.45, tubY - 0.45, tubV + 0.32, 0.15, 0.06, "v", 14);
  // Axle 2 (partially bent/separated)
  addLocalCyl(parts, tubU + 0.45, tubY - 0.42, tubV + 0.08, 0.025, 0.75, "v", 8);
  addLocalCyl(parts, tubU + 0.45, tubY - 0.42, tubV - 0.24, 0.15, 0.06, "v", 14);
  addLocalCyl(parts, tubU + 0.45, tubY - 0.42, tubV + 0.40, 0.15, 0.06, "v", 14);

  // 3C. Reciprocating Plate Feeder Mechanism beneath Hopper Throat
  addLocalBox(parts, 10.0, 11.4, 4.60, 4.75, 4.9, 6.3); // Feeder plate tray
  addLocalBox(parts, 10.6, 10.8, 4.45, 4.65, 6.2, 6.8); // Eccentric drive arm connecting rod
  addLocalCyl(parts, 10.7, 4.45, 6.9, 0.14, 0.15, "u", 10); // Drive eccentric wheel

  // 3D. Industrial Hydraulic / Lubrication Piping Runs
  // High-pressure pipe running along Bent 2 & 3 cap beams (Y = 8.10m)
  addLocalCyl(parts, 8.1, 8.10, 3.8, 0.045, 6.2, "v", 10);
  addLocalCyl(parts, 12.0, 8.10, 3.8, 0.045, 6.2, "v", 10);
  // Pipe flanges and support clamps
  addLocalCyl(parts, 8.1, 8.10, 1.8, 0.085, 0.04, "v", 12);
  addLocalCyl(parts, 8.1, 8.10, 5.8, 0.085, 0.04, "v", 12);
  addLocalCyl(parts, 12.0, 8.10, 1.8, 0.085, 0.04, "v", 12);
  addLocalCyl(parts, 12.0, 8.10, 5.8, 0.085, 0.04, "v", 12);

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 4. ANTHRACITE COAL SLACK MOUNDS & COLLAPSED RUIN DEBRIS
// =============================================================================
export function createShaft2DebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 4A. Anthracite Coal Slack Mounds (Weathered mounds of dense black coal fines)
  // Deep accumulation mound beneath the hopper discharge throat (u in [9.2, 12.2], v in [4.2, 6.8])
  const moundPoints = [
    [10.6, 5.5, 0.42, 2.6, 2.2], // Center apex under throat
    [9.5, 4.8, 0.32, 1.8, 1.6],  // South spread
    [11.8, 5.9, 0.35, 2.0, 1.7], // North spread
    [8.4, 3.4, 0.28, 1.6, 1.4],  // Around overturned coal tub
    [13.4, 6.2, 0.24, 1.8, 1.4], // Near conveyor loading point
    [18.5, 3.8, 0.18, 1.5, 1.5], // Center yard drift
  ];

  for (const [mu, mv, mh, mwU, mwV] of moundPoints) {
    // Multi-tiered stepped mound simulating granular angle of repose
    addLocalBox(parts, mu - mwU * 0.5, mu + mwU * 0.5, 4.04, 4.04 + mh * 0.35, mv - mwV * 0.5, mv + mwV * 0.5);
    addLocalBox(parts, mu - mwU * 0.35, mu + mwU * 0.35, 4.04 + mh * 0.35, 4.04 + mh * 0.70, mv - mwV * 0.35, mv + mwV * 0.35);
    addLocalBox(parts, mu - mwU * 0.2, mu + mwU * 0.2, 4.04 + mh * 0.70, 4.04 + mh, mv - mwV * 0.2, mv + mwV * 0.2);
  }

  // 4B. Shattered Reinforced-Concrete Rubble Spall Chunks
  const rubbleChunks = [
    [5.4, 4.2, 0.22, 0.55, 0.38],
    [6.1, 2.8, 0.18, 0.42, 0.32],
    [16.8, 3.5, 0.25, 0.62, 0.44],
    [17.5, 5.8, 0.20, 0.48, 0.36],
    [2.8, 5.2, 0.16, 0.35, 0.30],
    [22.4, 4.6, 0.24, 0.52, 0.40],
  ];

  for (const [ru, rv, rh, rwU, rwV] of rubbleChunks) {
    addLocalBox(parts, ru - rwU / 2, ru + rwU / 2, 4.04, 4.04 + rh, rv - rwV / 2, rv + rwV / 2, 0.3, 0.2, 0.15);
  }

  // 4C. Corroded Corrugated Metal Roofing Sheets (fallen from vanished tippler shed)
  const fallenSheets = [
    [7.2, 5.6, 0.04, 1.8, 0.85, 0.18],
    [14.2, 4.6, 0.05, 2.1, 0.90, -0.25],
    [11.2, 2.6, 0.06, 1.6, 0.80, 0.42],
  ];

  for (const [su, sv, sh, swU, swV, sRot] of fallenSheets) {
    addLocalBox(parts, su - swU / 2, su + swU / 2, 4.04, 4.04 + sh, sv - swV / 2, sv + swV / 2, sRot);
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 5. MARITIME HALOPHYTIC VEGETATION & LICHEN / FERNS (植生)
// =============================================================================
export function createShaft2VegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Coastal brake ferns (Pteris vittata) rooted in moist concrete joints under the bunker
  const fernClusters = [
    [8.4, 7.3, 0.45],
    [12.8, 7.3, 0.52],
    [8.4, 12.5, 0.38],
    [12.8, 12.5, 0.42],
    [10.6, 6.8, 0.48],
    [1.2, 6.8, 0.35],
    [23.8, 6.6, 0.40],
  ];

  for (const [fu, fv, fScale] of fernClusters) {
    // 6 radial fronds
    for (let f = 0; f < 6; f++) {
      const fa = (f / 6) * Math.PI * 2;
      const frondLen = fScale * (0.8 + (f % 2) * 0.3);
      const frondW = 0.08 * fScale;
      const frondH = 0.18 * fScale;

      const geo = new THREE.BoxGeometry(frondW, frondH, frondLen);
      geo.rotateX(-0.4);
      geo.rotateY(fa);
      const [wx, wz] = toWorld(fu, fv);
      geo.translate(wx, 4.04 + frondH / 2, wz);
      parts.push(geo);
    }
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}
