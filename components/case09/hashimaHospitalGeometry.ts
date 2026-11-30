import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function makeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  return parts.map((p) => (p.index ? p.toNonIndexed() : p));
}

// =============================================================================
// HASHIMA MEDICAL COMPLEX: BLOCKS 68 & 69 GEOMETRY GENERATION
// Block 68: 2-Story Isolation Ward (1958 RC)
// Block 69: 4-Story Main Hospital (1958 RC)
// Connecting Bridge: 2-Story Enclosed Covered Walkway (渡り廊下)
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
  geo.translate(minX + w * 0.5, minY + h * 0.5, minZ + d * 0.5);
  parts.push(geo);
}

// Helper: Add wall with window punch-outs
function addWallWithWindows(
  parts: THREE.BufferGeometry[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  windows: { u0: number; u1: number; v0: number; v1: number }[], // u along primary axis, v along Y
  axis: "x" | "z" = "x"
) {
  // If no windows, add solid box
  if (windows.length === 0) {
    addBox(parts, minX, maxX, minY, maxY, minZ, maxZ);
    return;
  }
  // Sort windows by u0
  const sorted = [...windows].sort((a, b) => a.u0 - b.u0);
  const uMin = axis === "x" ? minX : minZ;
  const uMax = axis === "x" ? maxX : maxZ;
  let currU = uMin;

  for (const win of sorted) {
    // Solid wall before window
    if (win.u0 > currU) {
      if (axis === "x") {
        addBox(parts, currU, win.u0, minY, maxY, minZ, maxZ);
      } else {
        addBox(parts, minX, maxX, minY, maxY, currU, win.u0);
      }
    }
    // Wall segment below window
    if (win.v0 > minY) {
      if (axis === "x") {
        addBox(parts, win.u0, win.u1, minY, win.v0, minZ, maxZ);
      } else {
        addBox(parts, minX, maxX, minY, win.v0, win.u0, win.u1);
      }
    }
    // Wall segment above window
    if (win.v1 < maxY) {
      if (axis === "x") {
        addBox(parts, win.u0, win.u1, win.v1, maxY, minZ, maxZ);
      } else {
        addBox(parts, minX, maxX, win.v1, maxY, win.u0, win.u1);
      }
    }
    currU = win.u1;
  }
  // Remaining wall after last window
  if (currU < uMax) {
    if (axis === "x") {
      addBox(parts, currU, uMax, minY, maxY, minZ, maxZ);
    } else {
      addBox(parts, minX, maxX, minY, maxY, currU, uMax);
    }
  }
}

// Helper: Add straight flight of stairs
function addStairFlight(
  parts: THREE.BufferGeometry[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
  steps: number,
  width: number,
  axis: "x" | "z"
) {
  const dx = (x1 - x0) / steps;
  const dz = (z1 - z0) / steps;
  const dy = (y1 - y0) / steps;
  const treadL = Math.hypot(dx, dz);

  for (let i = 0; i < steps; i++) {
    const cx = x0 + dx * (i + 0.5);
    const cz = z0 + dz * (i + 0.5);
    const cy = y0 + dy * i;
    const geo = new THREE.BoxGeometry(
      axis === "z" ? width : treadL * 1.05,
      dy * 1.05,
      axis === "z" ? treadL * 1.05 : width
    );
    geo.translate(cx, cy + dy * 0.5, cz);
    parts.push(geo);
  }
}

// =============================================================================
// 1. REINFORCED CONCRETE SUPERSTRUCTURE & ARCHITECTURE
// =============================================================================
export function createHospitalConcreteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // ---------------------------------------------------------------------------
  // A. BLOCK 69: MAIN HOSPITAL (4 STOREYS + ROOF TERRACE)
  // Base Y = 4.00m, 1F=4.00, 2F=7.15, 3F=10.30, 4F=13.45, Roof=16.60
  // ---------------------------------------------------------------------------
  const b69Levels = [4.0, 7.15, 10.3, 13.45, 16.6];

  // 1. Foundation apron and ground floor slab (Y = 3.75 - 4.00m)
  addBox(parts, -38.5, -16.0, 3.75, 4.0, -230.0, -189.0);

  // 2. Intermediate Floor Slabs (2F, 3F, 4F, Roof)
  for (let fl = 1; fl < b69Levels.length; fl++) {
    const fy = b69Levels[fl];
    // Main body slab (thickness 0.22m)
    addBox(parts, -37.8, -16.5, fy - 0.22, fy, -229.5, -189.5);
    // Solarium / balcony cantilever on east side (fl 1, 2, 3)
    if (fl < 4) {
      addBox(parts, -16.5, -15.2, fy - 0.22, fy, -220.0, -195.0);
      // Balcony curb / parapet
      addBox(parts, -15.35, -15.15, fy, fy + 1.05, -220.0, -195.0);
      addBox(parts, -16.5, -15.15, fy, fy + 1.05, -220.2, -220.0);
      addBox(parts, -16.5, -15.15, fy, fy + 1.05, -195.0, -194.8);
    }
  }

  // 3. Exterior Walls for each of the 4 floors
  for (let fl = 0; fl < 4; fl++) {
    const y0 = b69Levels[fl];
    const y1 = b69Levels[fl + 1] - 0.22; // up to underside of slab above

    // Window heights relative to floor
    const winY0 = y0 + 0.95;
    const winY1 = y0 + 2.45;

    // --- South Main Facade (Z = -190.0m, X in [-37.0, -24.8]) ---
    if (fl === 0) {
      // 1F South: Main Entrance portal at X in [-30.5, -26.5] (open portal, no window)
      addBox(parts, -37.0, -30.5, y0, y1, -190.3, -190.0);
      addBox(parts, -26.5, -24.8, y0, y1, -190.3, -190.0);
      addBox(parts, -30.5, -26.5, y0 + 2.65, y1, -190.3, -190.0); // lintel
      // Entrance portico canopy
      addBox(parts, -31.5, -25.5, y0 + 2.7, y0 + 2.9, -187.0, -190.0);
      // Entrance columns
      addBox(parts, -31.4, -31.0, y0, y0 + 2.7, -187.4, -187.0);
      addBox(parts, -26.0, -25.6, y0, y0 + 2.7, -187.4, -187.0);
    } else {
      // Upper South Facades: Windows
      const southWins = [
        { u0: -35.5, u1: -32.5, v0: winY0, v1: winY1 },
        { u0: -31.0, u1: -28.0, v0: winY0, v1: winY1 },
        { u0: -27.0, u1: -25.0, v0: winY0, v1: winY1 },
      ];
      addWallWithWindows(parts, -37.0, -24.8, y0, y1, -190.3, -190.0, southWins, "x");
    }

    // --- East Facade (X = -16.6m, Z in [-229.2, -190.0]) ---
    const eastWins: { u0: number; u1: number; v0: number; v1: number }[] = [];
    for (let zw = -226.0; zw <= -193.0; zw += 4.5) {
      eastWins.push({ u0: zw, u1: zw + 2.6, v0: winY0, v1: winY1 });
    }
    addWallWithWindows(parts, -16.8, -16.5, y0, y1, -229.2, -190.0, eastWins, "z");

    // --- North Seawall Facade (Z = -229.2m, X in [-31.0, -17.1]) ---
    const northWins = [
      { u0: -29.5, u1: -26.5, v0: winY0, v1: winY1 },
      { u0: -25.0, u1: -22.0, v0: winY0, v1: winY1 },
      { u0: -20.5, u1: -18.0, v0: winY0, v1: winY1 },
    ];
    addWallWithWindows(parts, -31.0, -17.1, y0, y1, -229.5, -229.2, northWins, "x");

    // --- West Facade North Segment (X = -38.0m, Z in [-229.2, -205.5]) ---
    const westNorthWins: { u0: number; u1: number; v0: number; v1: number }[] = [];
    for (let zw = -226.0; zw <= -208.0; zw += 4.5) {
      westNorthWins.push({ u0: zw, u1: zw + 2.4, v0: winY0, v1: winY1 });
    }
    addWallWithWindows(parts, -38.2, -37.9, y0, y1, -229.2, -205.5, westNorthWins, "z");

    // --- West Projection (X-ray 1F & connector anchor, X in [-39.58, -37.9], Z in [-205.5, -201.0]) ---
    // North wall of projection
    addBox(parts, -39.6, -37.9, y0, y1, -205.7, -205.4);
    // South wall of projection
    addBox(parts, -39.6, -37.3, y0, y1, -201.2, -200.9);
    // West wall of projection: on 1F and 2F, opening portal to connector bridge
    if (fl === 0 || fl === 1) {
      addBox(parts, -39.7, -39.4, y0, y1, -205.5, -204.5);
      addBox(parts, -39.7, -39.4, y0, y1, -202.5, -201.0);
      addBox(parts, -39.7, -39.4, y0 + 2.4, y1, -204.5, -202.5); // portal lintel
    } else {
      const westMidWins = [{ u0: -204.5, u1: -202.0, v0: winY0, v1: winY1 }];
      addWallWithWindows(parts, -39.7, -39.4, y0, y1, -205.5, -201.0, westMidWins, "z");
    }

    // --- West Facade South Segment (X = -37.0m, Z in [-201.0, -190.0]) ---
    const westSouthWins: { u0: number; u1: number; v0: number; v1: number }[] = [];
    for (let zw = -199.0; zw <= -192.0; zw += 4.0) {
      westSouthWins.push({ u0: zw, u1: zw + 2.2, v0: winY0, v1: winY1 });
    }
    addWallWithWindows(parts, -37.3, -37.0, y0, y1, -201.0, -190.0, westSouthWins, "z");
  }

  // 4. Block 69 Structural Columns Grid (40x40cm RC columns spaced along corridor and perimeter)
  for (let fl = 0; fl < 4; fl++) {
    const y0 = b69Levels[fl];
    const y1 = b69Levels[fl + 1] - 0.22;
    for (const cx of [-35.0, -29.0, -27.0, -21.0]) {
      for (let cz = -226.0; cz <= -192.0; cz += 6.0) {
        addBox(parts, cx - 0.22, cx + 0.22, y0, y1, cz - 0.22, cz + 0.22);
      }
    }
  }

  // 5. Block 69 Concrete Dog-Leg Staircase (Connecting all 4 floors + roof)
  // Located at X in [-34.5, -30.0], Z in [-199.5, -194.5]
  for (let fl = 0; fl < 4; fl++) {
    const yFloor = b69Levels[fl];
    const yMid = yFloor + 1.575;
    const yNext = b69Levels[fl + 1];

    // Flight 1: Lower half (ascending north along west wall)
    addStairFlight(parts, -33.8, -195.0, -33.8, -198.5, yFloor, yMid, 9, 1.35, "z");
    // Intermediate half-landing
    addBox(parts, -34.5, -30.5, yMid - 0.18, yMid, -199.8, -198.0);
    // Flight 2: Upper half (ascending south along central spine)
    addStairFlight(parts, -31.2, -198.5, -31.2, -195.0, yMid, yNext, 9, 1.35, "z");
    // Arrival floor landing
    addBox(parts, -34.5, -29.0, yNext - 0.22, yNext, -195.5, -194.0);
    // Stairwell central dividing newel wall
    addBox(parts, -32.6, -32.4, yFloor, yNext, -198.8, -194.5);
  }

  // 6. Block 69 Rooftop Terrace (Y = 16.60m)
  // Perimeter concrete parapet (height 1.1m)
  addBox(parts, -38.0, -16.3, 16.6, 17.7, -190.2, -189.9); // South parapet
  addBox(parts, -38.0, -16.3, 16.6, 17.7, -229.5, -229.2); // North parapet
  addBox(parts, -16.6, -16.3, 16.6, 17.7, -229.5, -189.9); // East parapet
  addBox(parts, -38.0, -37.7, 16.6, 17.7, -229.5, -205.5); // West North parapet
  addBox(parts, -39.7, -37.7, 16.6, 17.7, -205.7, -205.4); // West step
  addBox(parts, -39.7, -39.4, 16.6, 17.7, -205.5, -201.0); // West mid
  addBox(parts, -39.7, -37.2, 16.6, 17.7, -201.2, -200.9); // West step
  addBox(parts, -37.3, -37.0, 16.6, 17.7, -201.0, -189.9); // West South parapet

  // Rooftop Stairhead Enclosure & Penthouse (X in [-35.0, -29.5], Z in [-200.5, -194.0], Y in [16.6, 19.8m])
  addBox(parts, -35.2, -29.3, 16.6, 19.8, -200.7, -200.4); // North wall
  addBox(parts, -35.2, -29.3, 16.6, 19.8, -194.3, -194.0); // South wall
  addBox(parts, -35.2, -34.9, 16.6, 19.8, -200.7, -194.0); // West wall
  // East wall with doorway onto terrace
  addBox(parts, -29.6, -29.3, 16.6, 19.8, -200.7, -196.5);
  addBox(parts, -29.6, -29.3, 16.6, 19.8, -194.8, -194.0);
  addBox(parts, -29.6, -29.3, 18.8, 19.8, -196.5, -194.8); // doorway lintel
  // Penthouse roof slab
  addBox(parts, -35.5, -29.0, 19.8, 20.05, -201.0, -193.7);
  // Elevator motor room / water cistern tower base on roof
  addBox(parts, -26.0, -21.0, 16.6, 19.2, -222.0, -216.0);
  addBox(parts, -26.2, -20.8, 19.2, 19.45, -222.2, -215.8);

  // ---------------------------------------------------------------------------
  // B. BLOCK 68: ISOLATION WARD (2 STOREYS + ROOF)
  // Base Y = 4.00m, 1F=4.00, 2F=7.15, Roof=10.30
  // Dimensions: 24.1m x 11.2m
  // ---------------------------------------------------------------------------
  const b68Levels = [4.0, 7.15, 10.3];

  // 1. Foundation apron and ground floor slab (Y = 3.75 - 4.00m)
  addBox(parts, -66.0, -41.2, 3.75, 4.0, -210.5, -198.5);

  // 2. Intermediate Floor Slab (2F) and Roof Slab
  for (let fl = 1; fl < b68Levels.length; fl++) {
    const fy = b68Levels[fl];
    // Main body slab (thickness 0.22m)
    addBox(parts, -65.8, -41.4, fy - 0.22, fy, -210.2, -198.8);
  }

  // 3. Exterior Walls for 1F and 2F
  for (let fl = 0; fl < 2; fl++) {
    const y0 = b68Levels[fl];
    const y1 = b68Levels[fl + 1] - 0.22;
    const winY0 = y0 + 0.95;
    const winY1 = y0 + 2.35;

    // --- South Facade (Z = -198.9m, X in [-65.1, -41.6]) ---
    if (fl === 0) {
      // 1F South: Dedicated isolation entrance at X in [-54.5, -51.5]
      const southWins = [
        { u0: -63.5, u1: -61.0, v0: winY0, v1: winY1 },
        { u0: -59.5, u1: -57.0, v0: winY0, v1: winY1 },
        // entrance door gap [-54.5, -51.5]
        { u0: -48.5, u1: -46.0, v0: winY0, v1: winY1 },
        { u0: -44.5, u1: -42.5, v0: winY0, v1: winY1 },
      ];
      addWallWithWindows(parts, -65.1, -41.6, y0, y1, -199.2, -198.9, southWins, "x");
      // Door lintel
      addBox(parts, -54.5, -51.5, y0 + 2.4, y1, -199.2, -198.9);
      // Entrance canopy
      addBox(parts, -55.5, -50.5, y0 + 2.5, y0 + 2.7, -197.2, -199.2);
    } else {
      const southWins = [
        { u0: -63.5, u1: -61.0, v0: winY0, v1: winY1 },
        { u0: -59.5, u1: -57.0, v0: winY0, v1: winY1 },
        { u0: -54.5, u1: -52.0, v0: winY0, v1: winY1 },
        { u0: -48.5, u1: -46.0, v0: winY0, v1: winY1 },
        { u0: -44.5, u1: -42.5, v0: winY0, v1: winY1 },
      ];
      addWallWithWindows(parts, -65.1, -41.6, y0, y1, -199.2, -198.9, southWins, "x");
    }

    // --- North Facade (Z = -209.8m, X in [-65.5, -45.4]) ---
    const northWins: { u0: number; u1: number; v0: number; v1: number }[] = [];
    for (let xw = -63.5; xw <= -47.0; xw += 3.8) {
      northWins.push({ u0: xw, u1: xw + 2.0, v0: winY0, v1: winY1 });
    }
    addWallWithWindows(parts, -65.5, -45.4, y0, y1, -210.1, -209.8, northWins, "x");

    // --- West Facade (X = -65.4m, Z in [-209.8, -198.9]) ---
    // Ground floor has morgue service exit
    const westWins = [
      { u0: -207.5, u1: -205.5, v0: winY0, v1: winY1 },
      { u0: -203.5, u1: -201.5, v0: winY0, v1: winY1 },
    ];
    addWallWithWindows(parts, -65.7, -65.4, y0, y1, -209.8, -198.9, westWins, "z");

    // --- East Facade of Block 68 (X = -41.6m, Z in [-205.5, -199.0]) ---
    // Portal to connector bridge at Z in [-204.5, -202.5]
    addBox(parts, -41.9, -41.6, y0, y1, -205.5, -204.5);
    addBox(parts, -41.9, -41.6, y0, y1, -202.5, -199.0);
    addBox(parts, -41.9, -41.6, y0 + 2.4, y1, -204.5, -202.5); // portal lintel
  }

  // 4. Block 68 Internal Concrete Staircase (Connecting 1F -> 2F -> Roof)
  // Located at X in [-49.0, -45.5], Z in [-208.8, -204.5]
  for (let fl = 0; fl < 2; fl++) {
    const yFloor = b68Levels[fl];
    const yMid = yFloor + 1.575;
    const yNext = b68Levels[fl + 1];

    // Flight 1: Ascends north along west partition
    addStairFlight(parts, -48.0, -205.0, -48.0, -207.8, yFloor, yMid, 8, 1.25, "z");
    // Half landing
    addBox(parts, -49.2, -45.5, yMid - 0.18, yMid, -208.8, -207.5);
    // Flight 2: Ascends south along east wall
    addStairFlight(parts, -46.5, -207.8, -46.5, -205.0, yMid, yNext, 8, 1.25, "z");
    // Arrival floor landing
    addBox(parts, -49.2, -45.5, yNext - 0.22, yNext, -205.5, -204.2);
    // Dividing newel wall
    addBox(parts, -47.35, -47.15, yFloor, yNext, -208.2, -204.8);
  }

  // 5. Block 68 Rooftop Terrace (Y = 10.30m)
  addBox(parts, -65.7, -41.4, 10.3, 11.35, -199.1, -198.8); // South parapet
  addBox(parts, -65.7, -45.2, 10.3, 11.35, -210.1, -209.8); // North parapet
  addBox(parts, -65.7, -65.4, 10.3, 11.35, -210.1, -198.8); // West parapet
  addBox(parts, -41.7, -41.4, 10.3, 11.35, -205.5, -198.8); // East parapet
  // Stairhead enclosure on roof (X in [-49.2, -45.5], Z in [-209.2, -204.2], Y in [10.3, 12.8m])
  addBox(parts, -49.2, -45.5, 10.3, 12.8, -209.2, -208.9); // North wall
  addBox(parts, -49.2, -45.5, 10.3, 12.8, -204.5, -204.2); // South wall
  addBox(parts, -49.2, -48.9, 10.3, 12.8, -209.0, -204.2); // West wall
  addBox(parts, -45.8, -45.5, 10.3, 12.8, -209.0, -206.5); // East wall north segment
  addBox(parts, -45.8, -45.5, 12.1, 12.8, -206.5, -205.0); // lintel above door
  addBox(parts, -49.4, -45.3, 12.8, 13.05, -209.4, -204.0); // roof slab

  // ---------------------------------------------------------------------------
  // C. COVERED CONNECTING PASSAGEWAY / BRIDGE (渡り廊下)
  // Spans gap between Block 68 (X = -41.63) and Block 69 (X = -39.37)
  // X in [-41.7, -39.3], Z in [-204.8, -202.2]
  // 1F (y=4.0 - 7.15), 2F (y=7.15 - 10.30)
  // ---------------------------------------------------------------------------
  // 1F Floor slab
  addBox(parts, -41.8, -39.2, 3.8, 4.0, -204.8, -202.2);
  // 1F Ceiling / 2F Floor slab
  addBox(parts, -41.8, -39.2, 6.95, 7.15, -204.8, -202.2);
  // 2F Roof slab
  addBox(parts, -41.9, -39.1, 10.3, 10.55, -205.0, -202.0);

  // North wall of connector (with observation windows)
  addWallWithWindows(
    parts,
    -41.7,
    -39.3,
    4.0,
    6.95,
    -205.0,
    -204.7,
    [{ u0: -41.2, u1: -39.8, v0: 4.95, v1: 6.35 }],
    "x"
  );
  addWallWithWindows(
    parts,
    -41.7,
    -39.3,
    7.15,
    10.3,
    -205.0,
    -204.7,
    [{ u0: -41.2, u1: -39.8, v0: 8.1, v1: 9.5 }],
    "x"
  );

  // South wall of connector (with observation windows)
  addWallWithWindows(
    parts,
    -41.7,
    -39.3,
    4.0,
    6.95,
    -202.3,
    -202.0,
    [{ u0: -41.2, u1: -39.8, v0: 4.95, v1: 6.35 }],
    "x"
  );
  addWallWithWindows(
    parts,
    -41.7,
    -39.3,
    7.15,
    10.3,
    -202.3,
    -202.0,
    [{ u0: -41.2, u1: -39.8, v0: 8.1, v1: 9.5 }],
    "x"
  );

  const merged = mergeGeometries(makeNonIndexed(parts), false);
  merged.computeVertexNormals();
  return merged;
}

// =============================================================================
// 2. INTERIOR PARTITION WALLS, DOORS & ROOM ARCHITECTURE
// =============================================================================
export function createHospitalInteriorsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const b69Levels = [4.0, 7.15, 10.3, 13.45, 16.6];
  const b68Levels = [4.0, 7.15, 10.3];

  // Helper: Interior partition with doorways
  function addPartition(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    doors: { pos: number; width?: number; height?: number }[],
    axis: "x" | "z" = "x"
  ) {
    if (doors.length === 0) {
      addBox(parts, x0, x1, y0, y1, z0, z1);
      return;
    }
    const dList = doors.map((d) => ({
      u0: d.pos - (d.width ?? 1.1) * 0.5,
      u1: d.pos + (d.width ?? 1.1) * 0.5,
      h: d.height ?? 2.2,
    }));
    dList.sort((a, b) => a.u0 - b.u0);

    const uMin = axis === "x" ? x0 : z0;
    const uMax = axis === "x" ? x1 : z1;
    let currU = uMin;

    for (const d of dList) {
      if (d.u0 > currU) {
        if (axis === "x") addBox(parts, currU, d.u0, y0, y1, z0, z1);
        else addBox(parts, x0, x1, y0, y1, currU, d.u0);
      }
      // Door lintel
      if (y0 + d.h < y1) {
        if (axis === "x") addBox(parts, d.u0, d.u1, y0 + d.h, y1, z0, z1);
        else addBox(parts, x0, x1, y0 + d.h, y1, d.u0, d.u1);
      }
      currU = d.u1;
    }
    if (currU < uMax) {
      if (axis === "x") addBox(parts, currU, uMax, y0, y1, z0, z1);
      else addBox(parts, x0, x1, y0, y1, currU, uMax);
    }
  }

  // ---------------------------------------------------------------------------
  // A. BLOCK 69 INTERIORS
  // ---------------------------------------------------------------------------
  for (let fl = 0; fl < 4; fl++) {
    const y0 = b69Levels[fl];
    const y1 = b69Levels[fl + 1] - 0.22;

    // 1. Central Corridor East Wall (X = -27.0m, Z in [-228.0, -190.5])
    // Doorways connecting into east wing rooms
    const eastDoors = [
      { pos: -193.5, width: 1.1 },
      { pos: -198.5, width: 1.1 },
      { pos: -203.5, width: 1.1 },
      { pos: -208.5, width: 1.1 },
      { pos: -214.5, width: 1.1 },
      { pos: -220.5, width: 1.1 },
      { pos: -225.5, width: 1.1 },
    ];
    addPartition(-27.15, -27.0, y0, y1, -228.0, -190.5, eastDoors, "z");

    // 2. Central Corridor West Wall (X = -29.0m, Z in [-228.0, -190.5])
    // Doorways connecting into west wing rooms & stairwell
    const westDoors = [
      { pos: -194.5, width: 1.4 }, // Main stairwell access
      { pos: -203.0, width: 1.4 }, // Connector hall & X-ray / West wing
      { pos: -209.0, width: 1.1 }, // Clinic / Ward
      { pos: -215.0, width: 1.4 }, // Operating Theatre / Delivery
      { pos: -221.0, width: 1.1 }, // Sterilization / Recovery
    ];
    addPartition(-29.0, -28.85, y0, y1, -228.0, -190.5, westDoors, "z");

    // 3. East Wing Room Partition Walls (running East-West between rooms)
    for (const pz of [-196.0, -201.0, -206.0, -211.0, -217.0, -223.0]) {
      addBox(parts, -27.0, -16.8, y0, y1, pz - 0.1, pz + 0.1);
    }

    // 4. Specific Floor Features for Block 69
    if (fl === 0) {
      // --- 1F CLINICAL & SURGERY FLOOR ---
      // Reception Counter: Wooden service counter in entrance hall (X in [-31.0, -27.5], Z = -193.5)
      addBox(parts, -31.0, -27.5, y0, y0 + 1.05, -193.7, -193.4);
      addBox(parts, -31.0, -27.5, y0 + 1.05, y0 + 1.1, -193.9, -193.2); // transaction ledge
      // Pharmacy glass sliding partition
      addBox(parts, -31.0, -29.0, y0 + 1.1, y1, -193.6, -193.5);

      // X-Ray Suite Enclosure (West projection: X in [-39.5, -29.0], Z in [-205.5, -201.0])
      addPartition(-39.5, -29.0, y0, y1, -201.1, -200.9, [{ pos: -34.0, width: 1.2 }], "x");
      // Lead-shielded control partition
      addBox(parts, -35.5, -35.35, y0, y1, -205.0, -202.5);

      // Operating Theatre Suite (North wing: X in [-37.5, -29.0], Z in [-228.0, -212.0])
      // Dividing scrub room and main surgical theater
      addPartition(-37.5, -29.0, y0, y1, -216.5, -216.3, [{ pos: -33.5, width: 1.3 }], "x");
      // Tiled scrub sink alcove bench
      addBox(parts, -37.2, -34.5, y0, y0 + 0.9, -216.2, -215.4);
    } else if (fl === 1) {
      // --- 2F MATERNITY & INPATIENT FLOOR ---
      // Delivery Room partition (X in [-37.0, -29.0], Z in [-222.0, -212.0])
      addPartition(-37.0, -29.0, y0, y1, -215.0, -214.8, [{ pos: -33.0, width: 1.2 }], "x");
      // Nurse Station counter in mid-corridor
      addBox(parts, -32.5, -29.1, y0, y0 + 1.05, -201.0, -200.8);
      addBox(parts, -32.5, -32.3, y0, y0 + 1.05, -204.5, -201.0);
    } else if (fl === 2) {
      // --- 3F GENERAL INPATIENT WARDS ---
      // Nurse Station counter
      addBox(parts, -32.5, -29.1, y0, y0 + 1.05, -201.0, -200.8);
      // Large Ward dividing walls
      addPartition(-37.0, -29.0, y0, y1, -212.0, -211.8, [{ pos: -33.0, width: 1.1 }], "x");
    } else if (fl === 3) {
      // --- 4F MEDICAL STAFF QUARTERS & ARCHIVE ---
      // Chief Physician Office dividing wall
      addPartition(-36.5, -27.0, y0, y1, -196.5, -196.3, [{ pos: -31.5, width: 1.1 }], "x");
      // Nurse Dormitory raised tatami platforms (Y = 13.45 + 0.35m)
      addBox(parts, -26.5, -18.0, y0, y0 + 0.35, -205.0, -197.0);
      addBox(parts, -26.5, -18.0, y0, y0 + 0.35, -214.0, -206.0);
    }
  }

  // ---------------------------------------------------------------------------
  // B. BLOCK 68 INTERIORS (ISOLATION WARD)
  // ---------------------------------------------------------------------------
  for (let fl = 0; fl < 2; fl++) {
    const y0 = b68Levels[fl];
    const y1 = b68Levels[fl + 1] - 0.22;

    // 1. Central East-West Corridor Walls (Z = -204.5m and Z = -202.5m)
    // North wall of corridor (facing isolation patient cells)
    const northCellDoors = [
      { pos: -62.5, width: 1.0 },
      { pos: -58.0, width: 1.0 },
      { pos: -53.5, width: 1.0 },
      { pos: -49.0, width: 1.0 },
    ];
    addPartition(-65.0, -42.0, y0, y1, -204.65, -204.5, northCellDoors, "x");

    // South wall of corridor
    const southDoors = [
      { pos: -61.5, width: 1.1 },
      { pos: -56.0, width: 1.1 },
      { pos: -53.0, width: 1.3 }, // Main isolation entrance ante-room
      { pos: -48.0, width: 1.1 },
      { pos: -44.0, width: 1.1 },
    ];
    addPartition(-65.0, -42.0, y0, y1, -202.5, -202.35, southDoors, "x");

    // 2. North Isolation Patient Cell Partitions (running North-South)
    for (const px of [-60.5, -55.5, -51.0, -46.5]) {
      addBox(parts, px - 0.1, px + 0.1, y0, y1, -209.8, -204.5);
    }

    // 3. South Rooms Partitions
    for (const px of [-59.0, -54.5, -49.5]) {
      addBox(parts, px - 0.1, px + 0.1, y0, y1, -202.5, -199.0);
    }

    if (fl === 0) {
      // --- 1F ISOLATION & MORGUE ---
      // Mortuary / Morgue (霊安室) at west end (X in [-65.2, -60.5], Z in [-209.8, -204.5])
      // Heavy stone autopsy/morgue slab (Y = 4.0 - 4.85m)
      addBox(parts, -64.2, -61.8, y0, y0 + 0.85, -208.0, -206.2);
      // Drainage lip around morgue table
      addBox(parts, -64.3, -61.7, y0 + 0.85, y0 + 0.9, -208.1, -206.1);
      // Disinfection barrier counter in nurse ante-room
      addBox(parts, -54.0, -50.5, y0, y0 + 1.05, -202.4, -202.1);
    } else {
      // --- 2F CONVALESCENT ISOLATION ---
      // Nurse monitoring desk
      addBox(parts, -49.0, -46.5, y0, y0 + 1.05, -202.4, -202.1);
    }
  }

  const merged = mergeGeometries(makeNonIndexed(parts), false);
  merged.computeVertexNormals();
  return merged;
}

// =============================================================================
// 3. MEDICAL ASSETS & HISTORICAL PROPS
// (Operating shadowless lamp, surgical table, delivery bed, X-ray machinery,
//  hospital beds, examination tables, medicine cabinets, clinical wash sinks)
// =============================================================================
export function createHospitalMedicalPropsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // ---------------------------------------------------------------------------
  // A. ICONIC CIRCULAR OVERHEAD SHADOWLESS SURGICAL LAMP (無影灯)
  // Located in Block 69 1F Operating Theatre (X = -33.5m, Z = -220.0m)
  // ---------------------------------------------------------------------------
  const lampX = -33.5;
  const lampZ = -220.0;
  const lampY = 6.2; // suspended from ceiling at 7.15m

  // Ceiling mounting plate & drop rod
  addBox(parts, lampX - 0.25, lampX + 0.25, 7.0, 7.15, lampZ - 0.25, lampZ + 0.25);
  addBox(parts, lampX - 0.05, lampX + 0.05, lampY + 0.45, 7.0, lampZ - 0.05, lampZ + 0.05);

  // Articulated counterbalance arm
  const arm = new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8);
  arm.rotateZ(Math.PI / 4);
  arm.translate(lampX + 0.2, lampY + 0.35, lampZ);
  parts.push(arm);

  // Central hub
  const hub = new THREE.CylinderGeometry(0.18, 0.22, 0.15, 12);
  hub.translate(lampX, lampY + 0.08, lampZ);
  parts.push(hub);

  // Main circular reflector dome (1.2m diameter)
  const dome = new THREE.CylinderGeometry(0.62, 0.58, 0.12, 16);
  dome.translate(lampX, lampY, lampZ);
  parts.push(dome);

  // 6 radial satellite lamp pods
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    const px = lampX + Math.cos(ang) * 0.42;
    const pz = lampZ + Math.sin(ang) * 0.42;
    const pod = new THREE.CylinderGeometry(0.14, 0.12, 0.1, 8);
    pod.translate(px, lampY - 0.02, pz);
    parts.push(pod);
  }

  // Handle grips for surgeon positioning
  const handle = new THREE.TorusGeometry(0.12, 0.02, 6, 12);
  handle.rotateX(Math.PI / 2);
  handle.translate(lampX, lampY - 0.12, lampZ);
  parts.push(handle);

  // ---------------------------------------------------------------------------
  // B. SURGICAL OPERATING TABLE (Directly beneath shadowless lamp)
  // ---------------------------------------------------------------------------
  // Heavy cast pedestal base
  addBox(parts, lampX - 0.35, lampX + 0.35, 4.0, 4.35, lampZ - 0.45, lampZ + 0.45);
  // Hydraulic central column
  const tableCol = new THREE.CylinderGeometry(0.12, 0.14, 0.5, 10);
  tableCol.translate(lampX, 4.6, lampZ);
  parts.push(tableCol);
  // Articulated stainless steel tabletop with segmented pads
  addBox(parts, lampX - 0.38, lampX + 0.38, 4.85, 4.95, lampZ - 0.95, lampZ + 0.95);
  // Table mattress cushions
  addBox(parts, lampX - 0.35, lampX + 0.35, 4.95, 5.05, lampZ - 0.92, lampZ + 0.92);
  // Surgical side rail attachments
  addBox(parts, lampX - 0.4, lampX - 0.38, 4.8, 4.95, lampZ - 0.9, lampZ + 0.9);
  addBox(parts, lampX + 0.38, lampX + 0.4, 4.8, 4.95, lampZ - 0.9, lampZ + 0.9);

  // ---------------------------------------------------------------------------
  // C. 2F MATERNITY DELIVERY BED (Block 69 2F, X = -33.5m, Z = -218.0m)
  // ---------------------------------------------------------------------------
  const delX = -33.5;
  const delZ = -218.0;
  const delY = 7.15;
  addBox(parts, delX - 0.4, delX + 0.4, delY, delY + 0.4, delZ - 0.5, delZ + 0.5);
  addBox(parts, delX - 0.42, delX + 0.42, delY + 0.4, delY + 0.52, delZ - 0.9, delZ + 0.9);
  addBox(parts, delX - 0.38, delX + 0.38, delY + 0.52, delY + 0.62, delZ - 0.85, delZ + 0.85);
  // Stirrup supports
  addBox(parts, delX - 0.45, delX - 0.42, delY + 0.4, delY + 0.85, delZ + 0.6, delZ + 0.65);
  addBox(parts, delX + 0.42, delX + 0.45, delY + 0.4, delY + 0.85, delZ + 0.6, delZ + 0.65);

  // ---------------------------------------------------------------------------
  // D. X-RAY MACHINERY & BUCKY STAND (Block 69 1F, X = -36.5m, Z = -203.0m)
  // ---------------------------------------------------------------------------
  const xrayX = -36.5;
  const xrayZ = -203.0;
  // Floor rail track
  addBox(parts, xrayX - 1.8, xrayX + 1.2, 4.0, 4.08, xrayZ - 0.15, xrayZ + 0.15);
  // Vertical radiographic column stand
  addBox(parts, xrayX - 0.2, xrayX + 0.2, 4.08, 6.4, xrayZ - 0.2, xrayZ + 0.2);
  // X-Ray tube collimator housing
  const tube = new THREE.CylinderGeometry(0.18, 0.18, 0.55, 10);
  tube.rotateX(Math.PI / 2);
  tube.translate(xrayX, 5.2, xrayZ + 0.4);
  parts.push(tube);
  // Wall-mounted Bucky vertical chest detector
  addBox(parts, -39.3, -39.1, 4.4, 6.2, -204.2, -203.2);
  // High-voltage generator tank
  addBox(parts, xrayX - 1.5, xrayX - 0.8, 4.0, 5.2, -204.8, -204.0);

  // ---------------------------------------------------------------------------
  // E. TUBULAR STEEL HOSPITAL BEDS (16 Beds across 2F, 3F, and Isolation Ward)
  // ---------------------------------------------------------------------------
  const bedLocations = [
    // 2F Inpatient Rooms
    { x: -24.0, z: -193.5, y: 7.15, rot: "z" },
    { x: -20.0, z: -193.5, y: 7.15, rot: "z" },
    { x: -24.0, z: -198.5, y: 7.15, rot: "z" },
    { x: -20.0, z: -198.5, y: 7.15, rot: "z" },
    { x: -24.0, z: -203.5, y: 7.15, rot: "z" },
    { x: -20.0, z: -203.5, y: 7.15, rot: "z" },
    // 3F Wards
    { x: -24.0, z: -193.5, y: 10.3, rot: "z" },
    { x: -20.0, z: -193.5, y: 10.3, rot: "z" },
    { x: -24.0, z: -198.5, y: 10.3, rot: "z" },
    { x: -20.0, z: -198.5, y: 10.3, rot: "z" },
    { x: -24.0, z: -208.5, y: 10.3, rot: "z" },
    { x: -20.0, z: -208.5, y: 10.3, rot: "z" },
    // Block 68 Isolation Cells
    { x: -62.5, z: -207.5, y: 4.0, rot: "x" },
    { x: -58.0, z: -207.5, y: 4.0, rot: "x" },
    { x: -53.5, z: -207.5, y: 4.0, rot: "x" },
    { x: -49.0, z: -207.5, y: 4.0, rot: "x" },
  ];

  for (const b of bedLocations) {
    const isZ = b.rot === "z";
    const bw = isZ ? 0.95 : 2.05;
    const bd = isZ ? 2.05 : 0.95;

    // 4 Corner tubular posts
    const postH = 0.9;
    const pRad = 0.03;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = b.x + sx * (bw * 0.5 - 0.05);
        const pz = b.z + sz * (bd * 0.5 - 0.05);
        addBox(parts, px - pRad, px + pRad, b.y, b.y + postH, pz - pRad, pz + pRad);
      }
    }
    // Headboard and Footboard rails
    addBox(parts, b.x - bw * 0.5, b.x + bw * 0.5, b.y + 0.4, b.y + 0.85, b.z - bd * 0.5, b.z - bd * 0.5 + 0.04);
    addBox(parts, b.x - bw * 0.5, b.x + bw * 0.5, b.y + 0.4, b.y + 0.65, b.z + bd * 0.5 - 0.04, b.z + bd * 0.5);
    // Steel spring mesh mattress frame
    addBox(parts, b.x - bw * 0.48, b.x + bw * 0.48, b.y + 0.42, b.y + 0.48, b.z - bd * 0.48, b.z + bd * 0.48);
    // Abandoned stained mattress pad
    addBox(parts, b.x - bw * 0.44, b.x + bw * 0.44, b.y + 0.48, b.y + 0.58, b.z - bd * 0.44, b.z + bd * 0.44);
  }

  // ---------------------------------------------------------------------------
  // F. CLINICAL MEDICINE CABINETS & DOCTOR CONSULTATION DESKS
  // ---------------------------------------------------------------------------
  // Medicine cabinets in dispensary (1F) and nurse stations
  const medCabs = [
    { x: -31.2, z: -195.5, y: 4.0 },
    { x: -31.2, z: -197.5, y: 4.0 },
    { x: -33.0, z: -203.0, y: 7.15 },
    { x: -33.0, z: -203.0, y: 10.3 },
  ];
  for (const c of medCabs) {
    // Metal framed cabinet
    addBox(parts, c.x - 0.4, c.x + 0.4, c.y, c.y + 1.8, c.z - 0.7, c.z + 0.7);
    // Glass shelf ledges
    for (let sy = 0.4; sy < 1.6; sy += 0.35) {
      addBox(parts, c.x - 0.38, c.x + 0.38, c.y + sy, c.y + sy + 0.02, c.z - 0.68, c.z + 0.68);
    }
  }

  // Clinical porcelain wash sinks
  const sinks = [
    { x: -27.5, z: -195.0, y: 4.0 },
    { x: -27.5, z: -205.0, y: 4.0 },
    { x: -36.0, z: -215.8, y: 4.0 }, // scrub sink
    { x: -36.0, z: -215.8, y: 7.15 }, // delivery sink
    { x: -50.0, z: -207.5, y: 4.0 }, // isolation scrub
  ];
  for (const s of sinks) {
    // Sink basin
    addBox(parts, s.x - 0.3, s.x + 0.3, s.y + 0.75, s.y + 0.9, s.z - 0.25, s.z + 0.25);
    // Pedestal drain pipe
    addBox(parts, s.x - 0.08, s.x + 0.08, s.y, s.y + 0.75, s.z - 0.08, s.z + 0.08);
  }

  const merged = mergeGeometries(makeNonIndexed(parts), false);
  merged.computeVertexNormals();
  return merged;
}

// =============================================================================
// 4. CORRODED STEEL FRAMES, WINDOW MULLIONS, REBAR & DETAIL
// =============================================================================
export function createHospitalMetalDetailGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const b69Levels = [4.0, 7.15, 10.3, 13.45, 16.6];

  // 1. Block 69 Staircase Handrails & Balusters
  for (let fl = 0; fl < 4; fl++) {
    const yFloor = b69Levels[fl];
    const yMid = yFloor + 1.575;
    const yNext = b69Levels[fl + 1];

    // Flight 1 Handrail (incline north)
    const rail1 = new THREE.CylinderGeometry(0.025, 0.025, 3.65, 6);
    rail1.rotateX(Math.PI / 7);
    rail1.translate(-32.9, yFloor + 1.6, -196.7);
    parts.push(rail1);

    // Mid landing rail
    addBox(parts, -34.5, -30.5, yMid + 0.85, yMid + 0.9, -199.8, -199.75);

    // Flight 2 Handrail (incline south)
    const rail2 = new THREE.CylinderGeometry(0.025, 0.025, 3.65, 6);
    rail2.rotateX(-Math.PI / 7);
    rail2.translate(-32.1, yMid + 1.6, -196.7);
    parts.push(rail2);
  }

  // 2. Block 68 Staircase Handrails
  for (let fl = 0; fl < 2; fl++) {
    const yFloor = fl === 0 ? 4.0 : 7.15;
    const yMid = yFloor + 1.575;
    const rail1 = new THREE.CylinderGeometry(0.025, 0.025, 3.2, 6);
    rail1.rotateX(Math.PI / 7);
    rail1.translate(-47.4, yFloor + 1.55, -206.4);
    parts.push(rail1);
    addBox(parts, -49.2, -45.5, yMid + 0.85, yMid + 0.9, -208.8, -208.75);
  }

  // 3. Exposed Corroded Rebar loops bursting from weathered rooftop parapets
  for (let i = 0; i < 28; i++) {
    const rx = -38.0 + (i * 22.0) / 28;
    const rz = i % 2 === 0 ? -190.1 : -229.3;
    const rebar = new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6);
    rebar.rotateZ((Math.sin(i * 1.7) * Math.PI) / 6);
    rebar.translate(rx, 17.85, rz);
    parts.push(rebar);
  }

  // 4. Steel window mullions in main corridor and clinical facade openings
  for (let fl = 0; fl < 4; fl++) {
    const fy = b69Levels[fl];
    for (let zw = -226.0; zw <= -193.0; zw += 4.5) {
      // Cross frame
      addBox(parts, -16.7, -16.65, fy + 0.95, fy + 2.45, zw + 1.25, zw + 1.35);
      addBox(parts, -16.7, -16.65, fy + 1.65, fy + 1.75, zw, zw + 2.6);
    }
  }

  const merged = mergeGeometries(makeNonIndexed(parts), false);
  merged.computeVertexNormals();
  return merged;
}

// =============================================================================
// 5. DEBRIS & COLLAPSE AGGREGATE
// (Broken concrete spall chunks, fallen plaster, crumbled mortar)
// =============================================================================
export function createHospitalDebrisGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Ground perimeter debris drifts along north seawall and alleyway
  const debrisDrifts = [
    { x: -35.0, z: -229.0, count: 18, radius: 2.2, baseY: 4.0 },
    { x: -22.0, z: -229.0, count: 16, radius: 2.0, baseY: 4.0 },
    { x: -40.6, z: -203.2, count: 22, radius: 1.8, baseY: 4.0 }, // alley between B68 & B69
    { x: -55.0, z: -210.0, count: 20, radius: 2.4, baseY: 4.0 }, // B68 north wall
    { x: -33.5, z: -220.0, count: 14, radius: 1.5, baseY: 4.0 }, // Operating theatre floor debris
    { x: -33.5, z: -218.0, count: 12, radius: 1.4, baseY: 7.15 }, // 2F delivery floor debris
  ];

  for (const drift of debrisDrifts) {
    for (let i = 0; i < drift.count; i++) {
      const angle = (i / drift.count) * Math.PI * 2 + Math.sin(i * 1.3);
      const dist = (Math.sin(i * 2.7) * 0.5 + 0.5) * drift.radius;
      const px = drift.x + Math.cos(angle) * dist;
      const pz = drift.z + Math.sin(angle) * dist;
      const sx = 0.15 + Math.abs(Math.sin(i * 3.1)) * 0.35;
      const sy = 0.08 + Math.abs(Math.cos(i * 2.3)) * 0.22;
      const sz = 0.15 + Math.abs(Math.sin(i * 4.7)) * 0.35;

      const chunk = new THREE.BoxGeometry(sx, sy, sz);
      chunk.rotateX(Math.sin(i) * 0.6);
      chunk.rotateY(Math.cos(i) * 1.2);
      chunk.translate(px, drift.baseY + sy * 0.5, pz);
      parts.push(chunk);
    }
  }

  const merged = mergeGeometries(makeNonIndexed(parts), false);
  merged.computeVertexNormals();
  return merged;
}

// =============================================================================
// 6. COASTAL WEEDS & SPALL CREVICE VEGETATION
// =============================================================================
export function createHospitalVegetationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const weedClusters = [
    { x: -40.6, z: -201.0, count: 14, rad: 1.5, y: 4.0 }, // courtyard alley
    { x: -40.6, z: -206.0, count: 12, rad: 1.4, y: 4.0 },
    { x: -37.5, z: -189.5, count: 10, rad: 1.2, y: 4.0 }, // south foundation
    { x: -53.5, z: -198.5, count: 12, rad: 1.5, y: 4.0 }, // B68 entrance
    { x: -65.5, z: -204.0, count: 16, rad: 1.8, y: 4.0 }, // B68 west morgue wall
    { x: -28.0, z: -229.0, count: 14, rad: 1.6, y: 4.0 }, // north seawall road
    { x: -34.0, z: -200.0, count: 8, rad: 1.0, y: 16.6 }, // B69 roof parapet crevice
    { x: -43.0, z: -205.0, count: 8, rad: 1.0, y: 10.3 }, // B68 roof parapet crevice
  ];

  for (const cluster of weedClusters) {
    for (let i = 0; i < cluster.count; i++) {
      const ang = (i / cluster.count) * Math.PI * 2;
      const r = (Math.sin(i * 2.3) * 0.5 + 0.5) * cluster.rad;
      const px = cluster.x + Math.cos(ang) * r;
      const pz = cluster.z + Math.sin(ang) * r;
      const h = 0.25 + Math.abs(Math.sin(i * 1.9)) * 0.35;
      const w = 0.18 + Math.abs(Math.cos(i * 2.1)) * 0.22;

      // Two crossed quad blades
      const b1 = new THREE.PlaneGeometry(w, h);
      b1.rotateY(Math.sin(i * 1.4) * Math.PI);
      b1.translate(px, cluster.y + h * 0.5, pz);
      parts.push(b1);

      const b2 = new THREE.PlaneGeometry(w, h);
      b2.rotateY(Math.sin(i * 1.4) * Math.PI + Math.PI / 2);
      b2.translate(px, cluster.y + h * 0.5, pz);
      parts.push(b2);
    }
  }

  const merged = mergeGeometries(makeNonIndexed(parts), false);
  merged.computeVertexNormals();
  return merged;
}
