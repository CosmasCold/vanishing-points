import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function makeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =============================================================================
// HASHIMA BUILDING 111: COAL-WASHING BLOWER MACHINERY ROOM (水洗機ブロワー室)
// Historical Identity: 1946/1951 Reinforced Concrete Machinery Hall (111号施設)
// Function: Housed heavy rotary air blowers supplying pulsating compressed air
//           to the Baum jig coal washers (バウムジグ水洗機) in the Coal Prep Plant.
// Footprint: OSM 507180749 | X in [68.21, 74.52], Z in [55.13, 65.91], Y = 4.0m
// =============================================================================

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

// =============================================================================
// 1. REINFORCED CONCRETE INDUSTRIAL ARCHITECTURE
// Columns, Crane Girders, Spandrels, Weathered Ruin Walls, Foundation Plinths
// =============================================================================
export function createBlowerConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const x0 = 68.25;
  const x1 = 74.45;
  const z0 = 55.20;
  const z1 = 65.85;
  const yBase = 4.0;
  const yRoof = 10.2;

  // 1. Foundation Slab & Grade Beam Perimeter
  addBox(parts, x0 - 0.2, x1 + 0.2, yBase - 0.25, yBase + 0.05, z0 - 0.2, z1 + 0.2);

  // Exterior approach apron ramp on West side (transition from Y=3.9m ground to 4.0m floor)
  addBox(parts, x0 - 1.8, x0, yBase - 0.15, yBase + 0.02, 56.5, 64.5);

  // 2. Heavy Structural RC Columns (0.45m x 0.45m)
  const zBays = [z0 + 0.22, 58.75, 62.25, z1 - 0.22];
  for (const zb of zBays) {
    // West column line
    addBox(parts, x0, x0 + 0.45, yBase, yRoof, zb - 0.22, zb + 0.22);
    // East column line
    addBox(parts, x1 - 0.45, x1, yBase, yRoof, zb - 0.22, zb + 0.22);
  }

  // 3. Overhead Traveling Crane Runway Girders (Y in [7.7, 8.1m])
  addBox(parts, x0 + 0.15, x0 + 0.55, 7.7, 8.1, z0, z1);
  addBox(parts, x1 - 0.55, x1 - 0.15, 7.7, 8.1, z0, z1);

  // Corbel column brackets supporting crane girders
  for (const zb of zBays) {
    addBox(parts, x0 + 0.45, x0 + 0.65, 7.3, 7.7, zb - 0.18, zb + 0.18);
    addBox(parts, x1 - 0.65, x1 - 0.45, 7.3, 7.7, zb - 0.18, zb + 0.18);
  }

  // 4. Perimeter Roof Beams & Spandrel Ties (Y in [9.8, 10.3m])
  addBox(parts, x0, x1, 9.8, 10.3, z0 - 0.05, z0 + 0.45); // North spandrel
  addBox(parts, x0, x1, 9.8, 10.3, z1 - 0.45, z1 + 0.05); // South spandrel
  addBox(parts, x0 - 0.05, x0 + 0.45, 9.8, 10.3, z0, z1); // West spandrel
  addBox(parts, x1 - 0.45, x1 + 0.05, 9.8, 10.3, z0, z1); // East spandrel

  // Intermediate transverse roof cross-beams at column lines
  for (const zb of [58.75, 62.25]) {
    addBox(parts, x0 + 0.45, x1 - 0.45, 9.8, 10.25, zb - 0.15, zb + 0.15);
  }

  // 5. Exterior Walls (0.20m thick concrete curtain with historical ruin weathering)
  // --- North Wall (Z = z0) ---
  // Solid lower wall
  addBox(parts, x0 + 0.45, x1 - 0.45, yBase, 6.4, z0, z0 + 0.22);
  // High ventilation louver flanking jambs
  addBox(parts, x0 + 0.45, 69.4, 6.4, 8.6, z0, z0 + 0.22);
  addBox(parts, 73.2, x1 - 0.45, 6.4, 8.6, z0, z0 + 0.22);
  // Louver header lintel
  addBox(parts, x0 + 0.45, x1 - 0.45, 8.6, 9.8, z0, z0 + 0.22);

  // --- South Wall (Z = z1) ---
  // Solid lower wall
  addBox(parts, x0 + 0.45, x1 - 0.45, yBase, 7.2, z1 - 0.22, z1);
  // Pipe aperture flanking jambs (opening X in [70.0, 71.5] for air discharge header)
  addBox(parts, x0 + 0.45, 70.0, 7.2, 8.5, z1 - 0.22, z1);
  addBox(parts, 71.5, x1 - 0.45, 7.2, 8.5, z1 - 0.22, z1);
  // Pipe aperture lintel
  addBox(parts, x0 + 0.45, x1 - 0.45, 8.5, 9.8, z1 - 0.22, z1);

  // --- East Wall (X = x1) ---
  // Facing seawall: solid concrete parapet up to Y=5.8m, clerestory openings with weathered piers
  addBox(parts, x1 - 0.22, x1, yBase, 5.8, z0 + 0.45, z1 - 0.45);
  // Upper window piers between columns
  for (let b = 0; b < 3; b++) {
    const zm = (zBays[b] + zBays[b + 1]) / 2;
    addBox(parts, x1 - 0.22, x1, 5.8, 9.8, zm - 0.2, zm + 0.2); // window dividing mullion pier
  }
  // Upper lintel under spandrel
  addBox(parts, x1 - 0.22, x1, 9.2, 9.8, z0 + 0.45, z1 - 0.45);

  // --- West Wall (X = x0) ---
  // Contains 2 authentic human-scale openings:
  // Doorway 1: Personnel Entrance (Z in [57.1, 59.2], Y in [4.0, 6.2]) -> Width 2.1m, Height 2.2m
  // Doorway 2: Equipment Roll-Up Loading Bay (Z in [60.6, 63.6], Y in [4.0, 7.2]) -> Width 3.0m, Height 3.2m
  // North solid corner segment
  addBox(parts, x0, x0 + 0.22, yBase, 9.8, z0 + 0.45, 57.1);
  // Pier between personnel door and equipment door
  addBox(parts, x0, x0 + 0.22, yBase, 9.8, 59.2, 60.6);
  // South solid corner segment
  addBox(parts, x0, x0 + 0.22, yBase, 9.8, 63.6, z1 - 0.45);
  // Personnel door lintel
  addBox(parts, x0, x0 + 0.22, 6.2, 7.5, 57.1, 59.2);
  // Equipment door lintel
  addBox(parts, x0, x0 + 0.22, 7.2, 8.0, 60.6, 63.6);
  // Upper clerestory band above doors
  addBox(parts, x0, x0 + 0.22, 8.0, 9.8, 57.1, 63.6);

  // 6. Monolithic Blower Foundation Plinths (Stepped heavy concrete machinery beds)
  // West Blower Plinth
  const plinthW_x0 = 69.15;
  const plinthW_x1 = 70.85;
  const plinthZ0 = 57.30;
  const plinthZ1 = 61.70;
  // Main plinth block
  addBox(parts, plinthW_x0, plinthW_x1, yBase, yBase + 0.55, plinthZ0, plinthZ1);
  // Motor mounting raised sub-plinth (north half)
  addBox(parts, plinthW_x0 + 0.1, plinthW_x1 - 0.1, yBase + 0.55, yBase + 0.70, plinthZ0 + 0.15, plinthZ0 + 1.85);
  // Blower volute mounting raised sub-plinth (south half)
  addBox(parts, plinthW_x0 + 0.1, plinthW_x1 - 0.1, yBase + 0.55, yBase + 0.68, plinthZ0 + 2.30, plinthZ1 - 0.15);

  // East Blower Plinth
  const plinthE_x0 = 71.85;
  const plinthE_x1 = 73.55;
  // Main plinth block
  addBox(parts, plinthE_x0, plinthE_x1, yBase, yBase + 0.55, plinthZ0, plinthZ1);
  // Motor mounting raised sub-plinth
  addBox(parts, plinthE_x0 + 0.1, plinthE_x1 - 0.1, yBase + 0.55, yBase + 0.70, plinthZ0 + 0.15, plinthZ0 + 1.85);
  // Blower volute mounting raised sub-plinth
  addBox(parts, plinthE_x0 + 0.1, plinthE_x1 - 0.1, yBase + 0.55, yBase + 0.68, plinthZ0 + 2.30, plinthZ1 - 0.15);

  // 7. Raised Electrical Switchgear Pad at South Wall (Z in [63.6, 65.4])
  addBox(parts, 69.2, 73.5, yBase, yBase + 0.22, 63.6, 65.4);

  // 8. In-floor Cable & Service Drainage Trenches (recessed below floor level)
  // Longitudinal central service trench curb walls
  addBox(parts, 71.18, 71.28, yBase, yBase + 0.08, 56.5, 63.6);
  addBox(parts, 71.42, 71.52, yBase, yBase + 0.08, 56.5, 63.6);
  // Transverse feeder trench curb
  addBox(parts, 70.0, 72.7, yBase, yBase + 0.08, 62.15, 62.25);

  // 9. Surviving Concrete Roof Slabs (Circa 2013: partially collapsed, authentic typhoon ruin)
  // Intact south roof over switchgear bay
  addBox(parts, x0, x1, 10.3, 10.55, 63.2, z1 + 0.1);
  // Intact north roof strip over intake bay
  addBox(parts, x0, x1, 10.3, 10.55, z0 - 0.1, 57.2);
  // Broken fractured slab overhang along west perimeter
  addBox(parts, x0, x0 + 1.4, 10.3, 10.55, 57.2, 60.5);
  // Perimeter roof parapet coping
  addBox(parts, x0 - 0.1, x1 + 0.1, 10.55, 10.85, z0 - 0.15, z0 + 0.2);
  addBox(parts, x0 - 0.1, x1 + 0.1, 10.55, 10.85, z1 - 0.2, z1 + 0.15);
  addBox(parts, x0 - 0.15, x0 + 0.2, 10.55, 10.85, z0, z1);
  addBox(parts, x1 - 0.2, x1 + 0.15, 10.55, 10.85, z0, z1);

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 2. INDUSTRIAL MACHINERY & MECHANICAL SYSTEMS (バウム水洗機用送風機設備)
// Twin Roots-Type Rotary Lobe Blowers, 150kW Induction Motors, Air Headers,
// High-Pressure Discharge Manifold, Valves, Electrical Switchgear
// =============================================================================
export function createBlowerMachineryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const yBase = 4.0;
  const plinthW_x = 70.0;
  const plinthE_x = 72.7;

  // Helper: Assemble one complete Baum-Jig Rotary Lobe Blower & Drive Train Skid
  function addBlowerSkid(cx: number) {
    const motorZ = 58.2;
    const motorY = yBase + 0.70 + 0.58; // Centerline of motor shaft: Y = 5.28m

    // --- A. Electric Induction Drive Motor (150kW, 6-pole heavy industrial) ---
    // Stator cylindrical main body
    addCyl(parts, cx, motorY, motorZ, 0.55, 1.25, "z", 16);
    // Stator cooling longitudinal ribs (8 ribs)
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      const rx = cx + Math.cos(ang) * 0.57;
      const ry = motorY + Math.sin(ang) * 0.57;
      addBox(parts, rx - 0.03, rx + 0.03, ry - 0.03, ry + 0.03, motorZ - 0.60, motorZ + 0.60);
    }
    // End-bell bearing housings
    addCyl(parts, cx, motorY, motorZ - 0.68, 0.38, 0.16, "z", 14);
    addCyl(parts, cx, motorY, motorZ + 0.68, 0.38, 0.16, "z", 14);
    // Motor terminal connection conduit box
    addBox(parts, cx + 0.50, cx + 0.76, motorY - 0.15, motorY + 0.18, motorZ - 0.18, motorZ + 0.18);
    // Motor mounting feet and heavy cast-iron slide rails
    addBox(parts, cx - 0.52, cx - 0.38, yBase + 0.70, motorY - 0.40, motorZ - 0.55, motorZ + 0.55);
    addBox(parts, cx + 0.38, cx + 0.52, yBase + 0.70, motorY - 0.40, motorZ - 0.55, motorZ + 0.55);
    // Steel tensioning screws on slide rails
    addCyl(parts, cx - 0.45, yBase + 0.74, motorZ - 0.65, 0.025, 0.35, "z", 8);
    addCyl(parts, cx + 0.45, yBase + 0.74, motorZ - 0.65, 0.025, 0.35, "z", 8);

    // --- B. Flexible Grid Drive Shaft Coupling ---
    const shaftZ = motorZ + 0.85;
    addCyl(parts, cx, motorY, shaftZ, 0.10, 0.22, "z", 12);
    // Flanged coupling hub
    addCyl(parts, cx, motorY, shaftZ, 0.28, 0.18, "z", 14);
    // Coupling protective perimeter guard cover
    addCyl(parts, cx, motorY, shaftZ, 0.34, 0.22, "z", 14);

    // --- C. Roots-Type Heavy Rotary Lobe Air Blower ---
    const blowerZ = 60.35;
    const blowerY = motorY; // Shared shaft centerline elevation
    // Dual cylindrical lobe chambers (twin horizontally conjoined cylinders)
    addCyl(parts, cx - 0.26, blowerY, blowerZ, 0.46, 1.35, "z", 16);
    addCyl(parts, cx + 0.26, blowerY, blowerZ, 0.46, 1.35, "z", 16);
    // Central volute casing tie-body
    addBox(parts, cx - 0.28, cx + 0.28, blowerY - 0.44, blowerY + 0.44, blowerZ - 0.67, blowerZ + 0.67);
    // Cast-iron perimeter casing ribs (circumferential stiffening)
    for (const bz of [-0.45, -0.15, 0.15, 0.45]) {
      addBox(parts, cx - 0.74, cx + 0.74, blowerY - 0.48, blowerY + 0.48, blowerZ + bz - 0.04, blowerZ + bz + 0.04);
    }
    // Front and rear timing gear / bearing end-cases
    addBox(parts, cx - 0.68, cx + 0.68, blowerY - 0.42, blowerY + 0.42, blowerZ - 0.78, blowerZ - 0.67);
    addBox(parts, cx - 0.68, cx + 0.68, blowerY - 0.42, blowerY + 0.42, blowerZ + 0.67, blowerZ + 0.80);
    // Timing gear oil sight glass and bearing lubrication grease cups
    addCyl(parts, cx + 0.48, blowerY + 0.18, blowerZ + 0.82, 0.04, 0.08, "z", 8);
    addCyl(parts, cx - 0.48, blowerY + 0.18, blowerZ + 0.82, 0.04, 0.08, "z", 8);

    // --- D. Suction Intake Box & Intake Ducting ---
    // Bottom suction inlet duct (drawing from filtered intake chamber)
    addBox(parts, cx - 0.35, cx + 0.35, yBase + 0.68, blowerY - 0.44, blowerZ - 0.45, blowerZ + 0.45);
    // Flanged intake elbow
    addCyl(parts, cx, yBase + 0.68 + 0.25, blowerZ, 0.28, 0.50, "y", 12);

    // --- E. Vertical Air Discharge Nozzle & Valve Manifold ---
    // Top vertical discharge nozzle
    const nozzleY = blowerY + 0.46 + 0.30;
    addCyl(parts, cx, nozzleY, blowerZ, 0.24, 0.60, "y", 14);
    // Heavy flange pair
    addCyl(parts, cx, nozzleY + 0.22, blowerZ, 0.34, 0.06, "y", 14);
    // Cast-iron check valve body (swing check)
    addBox(parts, cx - 0.28, cx + 0.28, nozzleY + 0.28, nozzleY + 0.75, blowerZ - 0.28, blowerZ + 0.28);
    // Main isolating gate valve
    const valveY = nozzleY + 0.85;
    addBox(parts, cx - 0.30, cx + 0.30, valveY, valveY + 0.35, blowerZ - 0.30, blowerZ + 0.30);
    // Valve bonnet and stem rising toward handwheel
    addCyl(parts, cx, valveY + 0.42, blowerZ, 0.06, 0.32, "y", 8);
    // Handwheel (spoke wheel facing east for operator access from central aisle)
    addCyl(parts, cx + 0.28, valveY + 0.58, blowerZ, 0.24, 0.04, "x", 12);

    // Vertical riser continuing up to common overhead header
    addCyl(parts, cx, (valveY + 0.55 + 7.75) / 2, blowerZ, 0.22, 7.75 - (valveY + 0.55), "y", 12);
  }

  // Generate both blower train units
  addBlowerSkid(plinthW_x); // West Blower Train
  addBlowerSkid(plinthE_x); // East Blower Train

  // --- 3. Common Overhead High-Pressure Air Discharge Header (Y = 7.75m) ---
  // Transverse header connecting West and East risers (spanning X in [69.8, 73.0])
  const headerY = 7.75;
  const headerZ = 60.35;
  addCyl(parts, (plinthW_x + plinthE_x) / 2, headerY, headerZ, 0.25, plinthE_x - plinthW_x + 0.4, "x", 14);

  // Tee-junction connecting to main export line running South toward Coal Prep Plant
  addBox(parts, 70.85, 71.35, headerY - 0.28, headerY + 0.28, headerZ - 0.28, headerZ + 0.28);
  // Export line heading South from Z = 60.35 to Z = 65.85 (south wall)
  addCyl(parts, 71.1, headerY, (headerZ + 65.85) / 2, 0.25, 65.85 - headerZ, "z", 14);

  // Pipe flanges along the interior header run
  for (const pz of [62.0, 64.0, 65.5]) {
    addCyl(parts, 71.1, headerY, pz, 0.35, 0.05, "z", 14);
  }

  // Exterior connection: Pipe passes through south wall opening (Z = 65.85),
  // turns West at Z = 66.2, and connects directly to existing pipe rack at X = 65.5!
  addCyl(parts, 71.1, headerY, 66.2, 0.25, 0.70, "z", 14);
  // 90-degree flanged elbow outside south wall
  addBox(parts, 70.85, 71.35, headerY - 0.28, headerY + 0.28, 66.0, 66.5);
  // Transverse feeder pipe running West to join existing rack pipe at X = 65.5
  addCyl(parts, (65.5 + 71.1) / 2, headerY, 66.2, 0.24, 71.1 - 65.5, "x", 14);
  // Joint connection flanged sleeve at pipe rack interface
  addCyl(parts, 65.5, headerY, 66.2, 0.34, 0.12, "x", 14);

  // --- 4. Main Intake Filter Housings & Silencer Ducts (North Wall) ---
  // Large sheet-metal intake air plenums on north wall drawing fresh air
  addBox(parts, 69.4, 73.2, 6.2, 8.8, 55.35, 56.10);
  // Filter box exterior intake weather hood
  addBox(parts, 69.4, 73.2, 6.3, 8.7, 54.80, 55.35);
  // Louver blades on exterior hood (slanted weather louvers)
  for (let ly = 6.5; ly <= 8.5; ly += 0.25) {
    addBox(parts, 69.5, 73.1, ly, ly + 0.04, 54.75, 55.05);
  }
  // Downcomer air ducts running from filter box down to foundation suction boxes
  addCyl(parts, plinthW_x, 5.2, 56.5, 0.26, 2.2, "y", 12);
  addCyl(parts, plinthE_x, 5.2, 56.5, 0.26, 2.2, "y", 12);
  // Horizontal suction tie ducts into blower suction boxes
  addCyl(parts, plinthW_x, 4.3, 56.9, 0.24, 0.9, "z", 12);
  addCyl(parts, plinthE_x, 4.3, 56.9, 0.24, 0.9, "z", 12);

  // --- 5. Electrical Switchgear & Motor Control Center (配電盤) ---
  // Four heavy industrial sheet-steel switchgear cubicles against south wall pad
  const panelXList = [69.5, 70.4, 71.5, 72.4];
  for (const px of panelXList) {
    // Main cabinet body (width 0.8m, depth 0.6m, height 2.2m)
    addBox(parts, px - 0.38, px + 0.38, yBase + 0.22, yBase + 2.42, 64.45, 65.05);
    // Top cabinet ventilator hood
    addBox(parts, px - 0.35, px + 0.35, yBase + 2.42, yBase + 2.54, 64.40, 65.10);
    // Front door panel trim
    addBox(parts, px - 0.34, px + 0.34, yBase + 0.30, yBase + 2.35, 64.38, 64.45);
    // Analog meter dials (voltmeter & ammeter rounds)
    addCyl(parts, px - 0.16, yBase + 1.95, 64.36, 0.08, 0.03, "z", 10);
    addCyl(parts, px + 0.16, yBase + 1.95, 64.36, 0.08, 0.03, "z", 10);
    // Manual rotary breaker switch handle
    addCyl(parts, px, yBase + 1.45, 64.34, 0.04, 0.08, "z", 8);
    addBox(parts, px - 0.02, px + 0.02, yBase + 1.45, yBase + 1.62, 64.32, 64.35);
  }

  // Auxiliary oil-cooled transformer unit at east end of electrical bay
  addBox(parts, 73.1, 74.1, yBase + 0.22, yBase + 1.85, 63.8, 65.1);
  // Cooling radiator fins (external radiator bank)
  for (let rz = 63.9; rz <= 65.0; rz += 0.12) {
    addBox(parts, 74.1, 74.25, yBase + 0.40, yBase + 1.70, rz - 0.02, rz + 0.02);
  }
  // High-voltage ceramic bushing insulators (3 phases on top)
  for (let iz = 64.1; iz <= 64.8; iz += 0.35) {
    addCyl(parts, 73.6, yBase + 2.05, iz, 0.06, 0.40, "y", 8);
    // Corrugated skirt rings on insulators
    addCyl(parts, 73.6, yBase + 1.95, iz, 0.10, 0.04, "y", 8);
    addCyl(parts, 73.6, yBase + 2.10, iz, 0.10, 0.04, "y", 8);
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 3. STRUCTURAL STEEL, CRANE, REBAR, HARDWARE & MULLIONS
// Overhead traveling bridge crane, crane rails, roof purlins, anchor bolts,
// trench tread plates, window frames, door channel frames
// =============================================================================
export function createBlowerSteelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const x0 = 68.25;
  const x1 = 74.45;
  const z0 = 55.20;
  const z1 = 65.85;
  const yBase = 4.0;

  // --- 1. Overhead Traveling Bridge Crane (天井クレーン) ---
  // Crane runway rails mounted on concrete girders (running Z=55.4 to Z=65.6)
  addBox(parts, x0 + 0.30, x0 + 0.40, 8.1, 8.22, z0 + 0.3, z1 - 0.3);
  addBox(parts, x1 - 0.40, x1 - 0.30, 8.1, 8.22, z0 + 0.3, z1 - 0.3);

  // Traveling Crane Bridge Girder (parked at Z = 57.8m above north maintenance bay)
  const craneZ = 57.8;
  const craneY = 8.45;
  // Double I-beam bridge girders
  addBox(parts, x0 + 0.35, x1 - 0.35, craneY - 0.20, craneY + 0.20, craneZ - 0.22, craneZ - 0.10);
  addBox(parts, x0 + 0.35, x1 - 0.35, craneY - 0.20, craneY + 0.20, craneZ + 0.10, craneZ + 0.22);
  // End-carriage trucks resting on rails
  addBox(parts, x0 + 0.22, x0 + 0.48, 8.18, 8.55, craneZ - 0.55, craneZ + 0.55);
  addBox(parts, x1 - 0.48, x1 - 0.22, 8.18, 8.55, craneZ - 0.55, craneZ + 0.55);
  // Steel flanged track wheels on rails
  for (const cz of [craneZ - 0.40, craneZ + 0.40]) {
    addCyl(parts, x0 + 0.35, 8.22, cz, 0.12, 0.08, "x", 10);
    addCyl(parts, x1 - 0.35, 8.22, cz, 0.12, 0.08, "x", 10);
  }
  // Hoist Trolley Unit (riding between girders at X = 71.35)
  const trolX = 71.35;
  addBox(parts, trolX - 0.35, trolX + 0.35, craneY + 0.10, craneY + 0.48, craneZ - 0.32, craneZ + 0.32);
  // Cable drum
  addCyl(parts, trolX, craneY + 0.30, craneZ, 0.15, 0.45, "x", 12);
  // Suspended hoist hook block
  addBox(parts, trolX - 0.14, trolX + 0.14, craneY - 1.10, craneY - 0.85, craneZ - 0.14, craneZ + 0.14);
  // Forged steel crane hook
  addCyl(parts, trolX, craneY - 1.25, craneZ, 0.05, 0.25, "y", 8);

  // --- 2. Structural Steel Roof I-Beam Purlins (surviving framing over breached bay) ---
  for (const zb of [56.2, 57.5, 59.8, 61.2, 62.5, 64.2]) {
    // Transverse steel purlins spanning East-West at Y = 9.85m
    addBox(parts, x0 + 0.45, x1 - 0.45, 9.82, 9.96, zb - 0.06, zb + 0.06);
    // Lower flange
    addBox(parts, x0 + 0.45, x1 - 0.45, 9.80, 9.82, zb - 0.10, zb + 0.10);
  }
  // Diagonal roof wind-bracing rods (turnbuckle cross-ties)
  for (const zb of [57.5, 61.2]) {
    const brace1 = new THREE.CylinderGeometry(0.018, 0.018, 6.2, 6);
    brace1.rotateZ(Math.PI / 18);
    brace1.translate((x0 + x1) / 2, 9.95, zb + 0.6);
    parts.push(brace1);
  }

  // --- 3. Machinery Plinth Anchor Bolts (32mm studs with double hex nuts) ---
  const plinthW_x = 70.0;
  const plinthE_x = 72.7;
  for (const px of [plinthW_x, plinthE_x]) {
    // 8 Anchor bolts per plinth perimeter
    const boltZ = [57.45, 58.70, 59.95, 61.55];
    for (const bz of boltZ) {
      for (const ox of [-0.78, 0.78]) {
        const bx = px + ox;
        const by = yBase + 0.55;
        addCyl(parts, bx, by + 0.06, bz, 0.018, 0.12, "y", 6); // Stud
        addCyl(parts, bx, by + 0.04, bz, 0.035, 0.05, "y", 6); // Hex nut
      }
    }
  }

  // --- 4. Trench Diamond Tread Plates (Removable steel maintenance covers) ---
  for (let tz = 56.6; tz <= 63.2; tz += 1.4) {
    addBox(parts, 71.18, 71.52, yBase + 0.04, yBase + 0.06, tz, tz + 1.15);
  }

  // --- 5. Doorway Steel Structural Channel Frames & Guides ---
  // Personnel door frame (Z in [57.1, 59.2], Y in [4.0, 6.2])
  addBox(parts, x0 - 0.03, x0 + 0.05, yBase, 6.2, 57.06, 57.16); // Left jamb
  addBox(parts, x0 - 0.03, x0 + 0.05, yBase, 6.2, 59.14, 59.24); // Right jamb
  addBox(parts, x0 - 0.03, x0 + 0.05, 6.16, 6.26, 57.06, 59.24); // Head lintel
  // Equipment roll-up bay guide channels (Z in [60.6, 63.6], Y in [4.0, 7.2])
  addBox(parts, x0 - 0.04, x0 + 0.06, yBase, 7.2, 60.54, 60.66); // Left guide
  addBox(parts, x0 - 0.04, x0 + 0.06, yBase, 7.2, 63.54, 63.66); // Right guide
  addBox(parts, x0 - 0.06, x0 + 0.12, 7.14, 7.36, 60.48, 63.72); // Overhead shutter barrel

  // --- 6. Exposed Corroded Rebar Loops Bursting from Ruined Parapet Corners ---
  for (let i = 0; i < 22; i++) {
    const rx = x0 + (i * (x1 - x0)) / 22;
    const rz = i % 2 === 0 ? z0 : z1;
    const rebar = new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6);
    rebar.rotateZ((Math.sin(i * 1.5) * Math.PI) / 5);
    rebar.translate(rx, 10.95, rz);
    parts.push(rebar);
  }

  // --- 7. Steel Window Mullions in East & North Clerestory ---
  for (let zm = 56.5; zm <= 64.5; zm += 2.0) {
    // East window frame verticals
    addBox(parts, x1 - 0.12, x1 - 0.08, 6.0, 9.2, zm - 0.02, zm + 0.02);
    // Transverse window muntin bars
    addBox(parts, x1 - 0.12, x1 - 0.08, 7.6, 7.64, zm - 0.95, zm + 0.95);
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 4. DEBRIS & DETERIORATION GEOMETRY
// Spalled concrete mounds, fallen bricks, rust scale, abandoned industrial drums
// =============================================================================
export function createBlowerDebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const yBase = 4.0;

  // Concrete rubble mounds beneath the collapsed roof breach (central hall area)
  const rubblePiles = [
    { x: 71.3, z: 59.2, r: 0.85, h: 0.28 },
    { x: 69.4, z: 63.8, r: 0.70, h: 0.22 },
    { x: 73.8, z: 62.5, r: 0.65, h: 0.20 },
    { x: 68.1, z: 58.2, r: 0.90, h: 0.25 }, // outside personnel entrance
    { x: 71.1, z: 65.5, r: 0.55, h: 0.18 }, // under south pipe opening
  ];

  for (const rp of rubblePiles) {
    for (let c = 0; c < 10; c++) {
      const ang = (c * Math.PI * 2) / 10 + Math.sin(c * 2.3);
      const dist = (rp.r * (c + 1)) / 12;
      const bx = rp.x + Math.cos(ang) * dist;
      const bz = rp.z + Math.sin(ang) * dist;
      const sz = 0.10 + ((c % 4) * 0.06);
      const sh = 0.08 + ((c % 3) * 0.05);
      addBox(parts, bx - sz / 2, bx + sz / 2, yBase, yBase + sh, bz - sz / 2, bz + sz / 2);
    }
  }

  // Abandoned rusted 200L oil drums near west loading bay (Z = 63.8)
  for (let i = 0; i < 3; i++) {
    const dx = 68.85 + i * 0.42;
    const dz = 63.95 + (i % 2) * 0.25;
    addCyl(parts, dx, yBase + 0.44, dz, 0.28, 0.88, "y", 12);
    // Reinforcing chimes / rolling hoops on drums
    addCyl(parts, dx, yBase + 0.25, dz, 0.295, 0.04, "y", 12);
    addCyl(parts, dx, yBase + 0.63, dz, 0.295, 0.04, "y", 12);
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}

// =============================================================================
// 5. COASTAL PIONEER VEGETATION GEOMETRY
// Halophytic ferns, weeds, and roof moss patches clinging to damp foundation edges
// =============================================================================
export function createBlowerVegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const yBase = 4.0;
  const vegPatches = [
    { x: 68.2, z: 56.2, count: 8, rad: 0.6 },
    { x: 74.5, z: 58.5, count: 6, rad: 0.5 },
    { x: 74.5, z: 64.2, count: 7, rad: 0.6 },
    { x: 71.3, z: 56.8, count: 5, rad: 0.4 }, // near intake downcomer
    { x: 69.1, z: 64.5, count: 5, rad: 0.4 }, // near south pad
  ];

  for (const vp of vegPatches) {
    for (let i = 0; i < vp.count; i++) {
      const ang = (i * Math.PI * 2) / vp.count;
      const r = (vp.rad * (i + 1)) / (vp.count + 1);
      const vx = vp.x + Math.cos(ang) * r;
      const vz = vp.z + Math.sin(ang) * r;
      const leafH = 0.25 + (i % 3) * 0.10;
      const leafW = 0.12 + (i % 2) * 0.05;

      const leaf = new THREE.PlaneGeometry(leafW, leafH);
      leaf.rotateY(ang + Math.PI / 4);
      leaf.rotateX(-Math.PI / 6);
      leaf.translate(vx, yBase + leafH / 2, vz);
      parts.push(leaf);
    }
  }

  return mergeGeometries(makeNonIndexed(parts), false);
}
