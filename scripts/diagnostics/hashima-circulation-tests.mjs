import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  if (file.endsWith(".json")) return JSON.parse(fs.readFileSync(file, "utf8"));
  const m = { exports: {} };
  cache.set(file, m.exports);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  new Function("module", "exports", "require", code)(m, m.exports, (id) => {
    const p = path.resolve(path.dirname(file), id);
    return load(fs.existsSync(p) ? p : p + ".ts");
  });
  cache.set(file, m.exports);
  return m.exports;
}

const { WALKER_CONFIG, EAST_FLIGHTS, CENTRAL_LANDINGS } = load("components/case09/hashimaLayout.ts");
const { terrainPositionBlocked } = load("components/shared/terrainCollision.ts");
const { BUILDING_PLANS } = load("components/case09/hashimaBuildingPlans.ts");

function walkRoute(name, waypoints, startFloor = 4.0) {
  let [x, z] = waypoints[0];
  let floor = WALKER_CONFIG.height(x, z, startFloor);
  assert.ok(
    !terrainPositionBlocked(x, z, WALKER_CONFIG, 0.32, floor),
    `${name}: start point (${x}, ${z}, y=${floor.toFixed(2)}) is blocked`,
  );

  for (let i = 1; i < waypoints.length; i++) {
    const [tx, tz, expectFloor] = waypoints[i];
    const dist = Math.hypot(tx - x, tz - z);
    const steps = Math.max(1, Math.ceil(dist / 0.16));
    const dx = (tx - x) / steps;
    const dz = (tz - z) / steps;
    for (let s = 0; s < steps; s++) {
      const nx = x + dx;
      const nz = z + dz;
      const nh = WALKER_CONFIG.height(nx, nz, floor);
      const rise = nh - floor;
      assert.ok(
        rise <= (WALKER_CONFIG.maxStep ?? 0.38) + 0.001,
        `${name}: step too high (${rise.toFixed(3)}m) at (${nx.toFixed(2)}, ${nz.toFixed(2)}) leg ${i}`,
      );
      assert.ok(
        -rise <= (WALKER_CONFIG.maxDrop ?? 0.45) + 0.001,
        `${name}: drop too steep (${(-rise).toFixed(3)}m) at (${nx.toFixed(2)}, ${nz.toFixed(2)}) leg ${i}`,
      );
      assert.ok(
        !terrainPositionBlocked(nx, nz, WALKER_CONFIG, 0.32, nh),
        `${name}: blocked at (${nx.toFixed(2)}, ${nz.toFixed(2)}, y=${nh.toFixed(2)}) on leg ${i} toward (${tx}, ${tz})`,
      );
      x = nx;
      z = nz;
      floor = nh;
    }
    if (expectFloor !== undefined) {
      assert.ok(
        Math.abs(floor - expectFloor) < 0.35,
        `${name}: leg ${i} expected floor ${expectFloor}m, got ${floor.toFixed(2)}m at (${x.toFixed(2)}, ${z.toFixed(2)})`,
      );
    }
  }
  return floor;
}

test("Test A: Lower Island Apron -> Rebuilt Central Staircase Ascent -> Upper Ridge Plaza", () => {
  const endY = walkRoute("Test A: Main Central Ascent", [
    [25.65, 48.06, 4.0], // Lower Apron Entry Plaza
    [23.8, 42.5],
    [21.975, 38.03, 10.75], // Mid-run rest terrace
    [20.0, 32.5],
    [18.3, 28.0, 17.5], // Top of Flight 0
    [18.3, 26.5, 17.5], // Step onto Switchback Landing Terrace
    [17.15, 26.0, 17.5], // Turn around central terminal newel post on the terrace
    [16.0, 26.5, 17.5], // Walk to Flight 1 foot on the terrace
    [16.0, 28.0, 17.5], // Step onto Flight 1
    [16.0, 31.0, 19.35], // Flight 1 ascent
    [16.0, 34.0, 21.20], // Top of Flight 1
    [15.4, 34.4, 21.20], // Step onto Mid-Saddle Landing
    [14.8, 34.0, 21.20], // Turn west onto Flight 2
    [12.0, 32.5], // Flight 2 ascent
    [8.0, 31.2],
    [5.57, 30.63, 27.97], // Top of Flight 2
    [4.8, 30.63, 27.97], // Upper Ridge Arrival Plaza
  ]);
  assert.ok(Math.abs(endY - 27.97) < 0.25);
});

test("Test B: Block 3 Full Architecture: South Forecourt -> Grand Portico -> 1F Foyer & Corridor -> Unit 101 Private Bath & Living -> Stair A Climb to 2F/3F/4F -> Rooftop Deck -> Stair B Descent to Semi-Basement -> Storage & Pumps -> North Exit to Ridge", () => {
  // 1. South Forecourt -> Grand Portico -> 1F Foyer & Unit 101 Exploration
  const b3_1f = walkRoute("Test B1: Block 3 1F Access & Unit 101 Exploration", [
    [4.8, 30.63, 27.97], // Upper Ridge Plaza
    [0.1, 30.0], // Cross to North Promenade
    [0.1, 24.5, 27.6],
    [0.1, 7.0, 27.6],
    [6.95, 7.0, 27.6], // Out onto Block 3 South Forecourt
    [6.95, 4.8, 27.6], // Approach Grand South Portico
    [6.95, 4.15, 27.6], // Step through South Entrance Portal!
    [6.95, 2.0, 27.6], // 1F Entrance Foyer
    [6.95, -0.5, 27.6], // Central Corridor outside Unit 101
    [5.5, -0.5, 27.6], // Unit 101 Genkan entrance
    [3.2, 1.5, 27.6], // Unit 101 Private Bathroom & soaking tub
    [4.5, -0.2, 27.6], // Unit 101 Dining-Kitchen
    [9.5, -1.0, 27.6], // Unit 101 Master Tatami Living Room
    [12.5, -1.0, 27.6], // Unit 101 East Ocean Balcony
    [9.5, -1.0, 27.6], // Return to living room
    [6.95, -0.5, 27.6], // Return to 1F Central Corridor
    [6.95, -4.2, 27.6], // Corridor outside Stair A
  ], 27.97);
  assert.ok(Math.abs(b3_1f - 27.60) < 0.25, `Expected b3_1f ≈ 27.60m, got ${b3_1f}`);

  // 2. Stair A Ascent: 1F -> 2F -> 3F -> 4F -> Rooftop Deck (40.20m)
  const roofY = walkRoute("Test B2: Stair A Climb: 1F -> 2F -> 3F -> 4F -> Rooftop Deck", [
    [6.95, -4.2, 27.6], // Stair A approach
    [8.85, -4.2, 27.6], // Flight 1a foot
    [8.85, -7.4, 29.175], // Flight 1a mid-landing
    [10.55, -7.4, 29.175], // Cross mid-landing
    [10.55, -4.2, 30.75], // Flight 1b 2F Landing
    [6.95, -4.2, 30.75], // 2F Central Corridor
    [8.85, -4.2, 30.75], // Flight 2a foot
    [8.85, -7.4, 32.325], // Flight 2a mid-landing
    [10.55, -7.4, 32.325], // Cross mid-landing
    [10.55, -4.2, 33.90], // Flight 2b 3F Landing
    [6.95, -4.2, 33.90], // 3F Central Corridor
    [8.85, -4.2, 33.90], // Flight 3a foot
    [8.85, -7.4, 35.475], // Flight 3a mid-landing
    [10.55, -7.4, 35.475], // Cross mid-landing
    [10.55, -4.2, 37.05], // Flight 3b 4F Landing
    [6.95, -4.2, 37.05], // 4F Central Corridor
    [8.85, -4.2, 37.05], // Flight 4a foot
    [8.85, -7.4, 38.625], // Flight 4a mid-landing
    [10.55, -7.4, 38.625], // Cross mid-landing
    [10.55, -4.2, 40.20], // Flight 4b Roof Penthouse Landing
    [8.85, -4.2, 40.20],  // Penthouse top landing west
    [7.0, -4.2, 40.20],   // Step through Penthouse Doorway onto Rooftop
    [7.0, -10.0, 40.20],  // Walk along Rooftop Deck!
  ], 27.60);
  assert.ok(Math.abs(roofY - 40.20) < 0.25, `Expected roofY ≈ 40.20m, got ${roofY}`);

  // 3. Return descent to 1F, traverse to Stair B, and descend into Semi-Basement
  const bsY = walkRoute("Test B3: Descend Stair B into Semi-Basement & Exit North", [
    [7.0, -10.0, 40.20], // Rooftop Deck
    [7.0, -4.2, 40.20],  // Penthouse Doorway
    [8.85, -4.2, 40.20], // Penthouse landing west
    [10.55, -4.2, 40.20], // Top of Flight 4b
    [10.55, -7.4, 38.625],
    [8.85, -7.4, 38.625],
    [8.85, -4.2, 37.05],
    [6.95, -4.2, 37.05], // 4F Corridor
    [10.55, -4.2, 37.05],
    [10.55, -7.4, 35.475],
    [8.85, -7.4, 35.475],
    [8.85, -4.2, 33.90],
    [6.95, -4.2, 33.90], // 3F Corridor
    [10.55, -4.2, 33.90],
    [10.55, -7.4, 32.325],
    [8.85, -7.4, 32.325],
    [8.85, -4.2, 30.75],
    [6.95, -4.2, 30.75], // 2F Corridor
    [10.55, -4.2, 30.75],
    [10.55, -7.4, 29.175],
    [8.85, -7.4, 29.175],
    [8.85, -4.2, 27.60],
    [6.95, -4.2, 27.60], // 1F Corridor
    [6.95, -23.8, 27.60], // Walk north along 1F corridor to Stair B
    [10.55, -23.8, 27.60], // Stair B foot
    [10.55, -27.0, 26.20], // Flight 0b mid-landing
    [8.85, -27.0, 26.20], // Cross mid-landing
    [8.85, -23.8, 24.80], // Flight 0a Semi-Basement Slab!
    [7.0, -23.8, 24.80], // Semi-Basement Central Corridor
    [4.5, -20.0, 24.80], // Tenant Storage Lockers inspection
    [9.5, -16.0, 24.80], // Water Booster Pump Plinth inspection
    [11.0, -22.0, 24.80], // Electrical Switchboards
    [7.0, -34.0, 24.80], // North corridor approach
    [7.0, -35.2, 24.80], // Approach North Basement threshold steps
    [7.0, -36.6, 25.45], // Ascend threshold steps through portal onto bedrock terrace!
  ], 40.20);
  assert.ok(Math.abs(bsY - 25.45) < 0.25, `Expected bsY ≈ 25.45m, got ${bsY}`);
});

test("Test B-Units: Traversal of All 20 Individual Apartments & Private Bathrooms (Units 101-105, 201-205, 301-305, 401-405)", () => {
  // Test traversal into every single unit's genkan, private bathroom, and living room on each floor
  const floorLevels = [27.60, 30.75, 33.90, 37.05];
  const bays = [
    { id: 1, centerZ: 0.28, bathZ: 3.00, kitchZ: 0.08, hasStair: false },
    { id: 2, centerZ: -7.68, bathZ: -4.95, kitchZ: -7.88, hasStair: true },
    { id: 3, centerZ: -15.63, bathZ: -12.90, kitchZ: -15.83, hasStair: false },
    { id: 4, centerZ: -23.58, bathZ: -20.85, kitchZ: -23.78, hasStair: true },
    { id: 5, centerZ: -31.53, bathZ: -28.80, kitchZ: -31.73, hasStair: false },
  ];

  for (let fl = 0; fl < 4; fl++) {
    const fy = floorLevels[fl];
    for (let bi = 0; bi < 5; bi++) {
      const bay = bays[bi];
      const bz = bay.centerZ;
      const unitNum = (fl + 1) * 100 + (bi + 1);
      const waypoints = [
        [6.95, bz, fy], // Corridor outside unit
        [5.5, bz, fy], // Genkan entrance
        [3.2, bay.bathZ, fy], // Private Bathroom (内風呂)
        [4.5, bay.kitchZ, fy], // Dining-Kitchen (DK)
        bay.hasStair ? [4.3, bz - 2.0, fy] : [9.5, bz, fy], // Tatami Room
        [6.95, bz, fy], // Return to Corridor
      ];
      const unitY = walkRoute(`Test B Unit ${unitNum}`, waypoints, fy);
      assert.ok(Math.abs(unitY - fy) < 0.25, `Expected unit ${unitNum} Y ≈ ${fy}m, got ${unitY}`);
    }
  }
});

test("Test C: Upper Ridge Plaza -> South Peak Ridge Trail -> Scenic Rest -> Lighthouse Beacon Overlook", () => {
  const endY = walkRoute("Test C: Beacon Overlook Access", [
    [4.8, 30.63, 27.97], // Upper Ridge Plaza
    [1.6, 33.8, 27.97], // South Ridge Trail Start
    [1.6, 45.0, 29.0],
    [1.6, 56.5, 30.2], // Approach Mid-Ridge Terrace
    [1.6, 58.0, 30.2], // Mid-Ridge Scenic Rest Terrace
    [1.0, 65.0, 31.8], // Climbing summit ridge
    [0.5, 76.2, 34.2], // Summit stair arrival portal
    [-1.0, 78.5, 34.2], // Step onto Finished Summit Viewing Terrace
    [-4.5, 79.5, 34.2], // Walk beside Lighthouse Beacon tower
    [-7.0, 81.0, 34.2], // West terrace perimeter around tower
    [-7.0, 84.5, 34.2], // West terrace walkway
    [-4.5, 86.2, 34.2], // Stand at the Directional Orientation Compass Rose Overlook!
    [-8.0, 84.0, 34.2], // West terrace perimeter (panoramic western sea & island view)
  ], 27.97);
  assert.ok(Math.abs(endY - 34.2) < 0.2);
});

test("Test D: Complete Return Descent: Beacon Overlook -> Upper Plaza -> Central Staircase -> Lower Apron", () => {
  const endY = walkRoute(
    "Test D: Return Descent to Lower Island",
    [
      [-8.0, 84.0, 34.2], // Start at west terrace perimeter
      [-7.0, 84.5, 34.2],
      [-7.0, 81.0, 34.2],
      [-4.5, 79.5, 34.2],
      [-1.0, 78.5, 34.2],
      [0.5, 76.2, 34.2], // Descend summit stair
      [1.0, 65.0, 31.8],
      [1.6, 58.0, 30.2], // Scenic rest terrace
      [1.6, 33.8, 27.97], // Arrive at Upper Ridge
      [4.8, 30.63, 27.97], // Upper Ridge Arrival Plaza
      [5.57, 30.63, 27.97], // Top of Flight 2
      [8.0, 31.2],
      [12.0, 32.5],
      [14.8, 34.0, 21.20], // Descend Flight 2
      [15.4, 34.4, 21.20], // Mid-Saddle Landing
      [16.0, 34.0, 21.20], // Top of Flight 1
      [16.0, 31.0, 19.35],
      [16.0, 28.0, 17.50], // Descend Flight 1
      [16.0, 26.5, 17.50], // Step onto Switchback Landing Terrace
      [17.15, 26.0, 17.50], // Turn around central terminal newel post on the terrace
      [18.3, 26.5, 17.50], // Walk to Flight 0 foot on the terrace
      [18.3, 28.0, 17.50], // Top of Flight 0
      [20.0, 32.5],
      [21.975, 38.03, 10.75], // Mid-run rest terrace
      [23.8, 42.5],
      [25.65, 48.06, 4.0], // Arrive safely back at East Coastal Apron!
    ],
    34.2,
  );
  assert.ok(Math.abs(endY - 4.0) < 0.25);
});

test("Test E: Ridge Walk to Block 2 Terrace and Hashima Shrine Approach", () => {
  const shrineY = walkRoute("Test E: Ridge to Block 2 & Shrine", [
    [4.8, 30.63, 27.97], // Upper Ridge Arrival Plaza
    [0.1, 30.0, 27.97],
    [0.1, 7.0, 27.6], // Ridge Promenade
    [14.0, 7.0, 27.6], // East Cliff Walk
    [14.0, -37.2, 27.6], // Cliff walk along Block 3
    [9.6, -40.8, 25.1], // Stepped descent to Block 2 terrace
    [9.6, -62.5, 25.1], // Block 2 terrace walk
    [-4.14, -62.5, 25.1],
    [-4.14, -77.5, 28.4], // Shrine approach stairway
    [-4.14, -80.5, 28.4], // Hashima Shrine Sanctuary!
  ], 27.97);
  assert.ok(Math.abs(shrineY - 28.4) < 0.25);
});

test("Test F: Complete Jigokudan (地獄段) Ascent: Lower Canyon (B16/B59) -> Mid-Landings -> Hashima Shrine", () => {
  const endY = walkRoute("Test F: Jigokudan Full Ascent", [
    [-48.00, -93.00, 4.0], // Lower Canyon Entrance Plaza between Building 59 & 16
    [-44.0, -93.8], // Flight 0 ascent traversing collapsed B57 site
    [-40.0, -94.6],
    [-36.5, -95.3],
    [-33.40, -96.00, 12.0], // Intermediate Landing 1 (Bidamaba Terrace / B57 ruin)
    [-30.0, -92.5], // Flight 1 ascent along bedrock cliff between B16 & B56
    [-26.5, -89.0],
    [-23.5, -86.0],
    [-21.00, -83.50, 20.2], // Intermediate Landing 2 (Cliff Viewing Terrace)
    [-17.0, -81.5], // Flight 2 ascent toward summit knoll
    [-13.0, -79.5],
    [-9.5, -77.5],
    [-6.00, -75.50, 28.4], // Top of Flight 2 / Shrine approach portal
    [-4.14, -78.50, 28.4], // Approach stone steps in front of Torii Gate!
  ], 4.0);
  assert.ok(Math.abs(endY - 28.4) < 0.25);
});

test("Test G: Complete Jigokudan (地獄段) Return Descent: Hashima Shrine -> Mid-Landings -> Lower Canyon", () => {
  const endY = walkRoute("Test G: Jigokudan Full Descent", [
    [-4.14, -78.50, 28.4], // Depart Torii Gate steps
    [-6.00, -75.50, 28.4], // Shrine Arrival Plaza
    [-9.5, -77.5], // Descend Flight 2
    [-13.0, -79.5],
    [-17.0, -81.5],
    [-21.00, -83.50, 20.2], // Intermediate Landing 2
    [-23.5, -86.0], // Descend Flight 1
    [-26.5, -89.0],
    [-30.0, -92.5],
    [-33.40, -96.00, 12.0], // Intermediate Landing 1
    [-36.5, -95.3], // Descend Flight 0
    [-40.0, -94.6],
    [-44.0, -93.8],
    [-48.00, -93.00, 4.0], // Safe arrival at lower canyon entrance!
  ], 28.4);
  assert.ok(Math.abs(endY - 4.0) < 0.25);
});

test("Test H: Lateral Clearance Test: Off-Center Walking Along Left & Right Stair Margins", () => {
  // Test walking with lateral offset (+0.6m and -0.6m) on both central stair and Jigokudan
  // Central Stair Flight 2 with +0.6m lateral offset:
  walkRoute("Test H1: Central Stair Lateral North Offset", [
    [5.57, 31.23, 27.97],
    [10.0, 32.78],
    [14.0, 34.18],
    [15.8, 34.4, 21.2],
  ], 27.97);

  // Central Stair Flight 2 with -0.6m lateral offset:
  walkRoute("Test H2: Central Stair Lateral South Offset", [
    [5.57, 30.03, 27.97],
    [10.0, 31.58],
    [14.0, 32.98],
    [15.8, 34.4, 21.2],
  ], 27.97);

  // Jigokudan Flight 1 with +0.4m lateral offset along flight:
  walkRoute("Test H3: Jigokudan Lateral Right Offset", [
    [-32.0, -94.2, 12.8],
    [-27.0, -89.5],
    [-21.0, -83.5, 20.2],
  ], 12.8);

  // Jigokudan Flight 1 with -0.4m lateral offset along flight:
  walkRoute("Test H4: Jigokudan Lateral Left Offset", [
    [-32.6, -95.2, 12.8],
    [-27.6, -90.5],
    [-21.0, -83.5, 20.2],
  ], 12.8);
});

test("Test I: Industrial Traversal: Thickener West Rim Access Stair & Catwalk Bridge Over Basin", () => {
  const endY = walkRoute("Test I: Thickener Catwalk Ascent & Traverse", [
    [44.6, 40.6, 4.0], // Apron at foot of thickener access stair
    [45.9, 40.6, 4.0], // Stair foot (stair now 4.4 m long for a walkable pitch)
    [48.1, 40.6, 5.2], // Mid-stair
    [50.3, 40.6, 6.42], // West rim platform arrival
    [54.0, 40.6, 6.42], // Catwalk bridge over settling basin
    [58.0, 40.6, 6.42], // Mid-bridge
    [60.7, 40.6, 6.42], // Center drive pier deck!
  ], 4.0);
  assert.ok(Math.abs(endY - 6.42) < 0.25);
});

test("Test J: Industrial Traversal: Eastern Conveyor Portal Ruins Ground Transit", () => {
  const endY = walkRoute("Test J: Eastern Conveyor Ruins Transit", [
    [74.0, -58.0, 4.0], // Thickener & north conveyor portal approach
    [74.5, -30.0, 4.0], // Under northern concrete portal bents
    [74.5, 0.0, 4.0],   // Mid-conveyor apron walk
    [74.8, 25.0, 4.0],  // Under central concrete bents
    [74.8, 48.5, 4.0],  // Former transfer terminal rubble zone
    [75.5, 53.0, 4.0],  // South terminal approach
  ], 4.0);
  assert.ok(Math.abs(endY - 4.0) < 0.25, `Expected endY ≈ 4.0m, got ${endY}`);
});

test("Test K: Industrial Traversal: Oliver Rotary Vacuum Filter Plant Ground Floor & Upper Maintenance Gallery", () => {
  // 1. Enter through South Main Portal (y = 4.0m) and walk ground floor central aisle
  const groundY = walkRoute("Test K1: Filter Plant Ground Floor Traversal", [
    [41.7, -35.0, 4.0], // Colliery yard approach
    [41.7, -33.2, 4.0], // South main entrance doorway
    [41.7, -26.0, 4.0], // South aisle
    [38.0, -28.0, 4.0], // Foot of maintenance gallery stair
  ], 4.0);
  assert.ok(Math.abs(groundY - 4.0) < 0.25, `Expected groundY ≈ 4.0m, got ${groundY}`);

  // 2. Ascend steel maintenance stair to 2F Gallery (y = 7.2m)
  const galleryY = walkRoute("Test K2: Filter Plant Gallery Stair Ascent & Overlook", [
    [37.6, -28.0, 4.0], // Stair foot
    [37.6, -26.0, 5.5], // Mid-flight
    [37.6, -23.8, 7.2], // 2F maintenance gallery arrival!
    [37.6, -18.0, 7.2], // Overlook Unit 2 foundation plinth
    [37.6, -10.0, 7.2], // Mid-gallery overlook
    [37.6, -2.0, 7.2],  // Overlook Unit 1 Hero Rotary Drum Filter!
    [37.6, 2.0, 7.2],   // North gallery end
  ], 4.0);
  assert.ok(Math.abs(galleryY - 7.2) < 0.25, `Expected galleryY ≈ 7.2m, got ${galleryY}`);

  // 3. Return descent and exit through North Flotation Portal (z = 12.8m)
  const northExitY = walkRoute("Test K3: Gallery Return & North Flotation Portal Exit", [
    [37.6, -23.8, 7.2], // Gallery top of stair
    [37.6, -26.0, 5.5], // Descend mid-flight
    [37.6, -28.0, 4.0], // Ground floor landing
    [37.6, -29.5, 4.0], // Walk clear of stair landing onto ground slab
    [39.0, -29.5, 4.0], // Step into west maintenance aisle
    [38.0, -18.0, 4.0], // Walk north along west aisle past Unit 2 plinth
    [38.0, -2.0, 4.0],  // West aisle past Unit 1 rotary drum filter
    [38.0, 4.0, 4.0],   // North of Unit 1
    [41.7, 6.0, 4.0],   // Turn into north central aisle
    [41.7, 12.8, 4.0],  // North portal doorway
    [41.7, 15.0, 4.0],  // Arrive in Froth Flotation Plant (Facility 92)!
  ], 7.2);
  assert.ok(Math.abs(northExitY - 4.0) < 0.25, `Expected northExitY ≈ 4.0m, got ${northExitY}`);
});

test("Test L: Industrial Traversal: Fire-Suppression & Slurry Tanks Ground Aisle, Access Stair Ascent & Catwalk Overlook", () => {
  // 1. Walk southern industrial yard apron and turn north onto the eastern seawall promenade past the tanks
  const groundAisleY = walkRoute("Test L1: South Apron & East Promenade Traversal", [
    [55.0, -78.0, 4.0], // South industrial apron approach
    [72.0, -78.0, 4.0], // Seawall junction
    [72.0, -90.0, 4.0], // East promenade opposite East Slurry Basin
    [72.0, -100.0, 4.0], // North of reservoir basin along seawall margin
  ], 4.0);
  assert.ok(Math.abs(groundAisleY - 4.0) < 0.25, `Expected groundAisleY ≈ 4.0m, got ${groundAisleY}`);

  // 2. Approach Southern Access Stair flight and ascend to elevated central catwalk (y = 7.65m)
  const catwalkY = walkRoute("Test L2: Tank Southern Access Stair Ascent & Catwalk Overlook", [
    [60.59, -82.0, 4.0], // South approach aisle
    [60.59, -84.9, 4.0], // Foot of access stair
    [60.59, -87.0, 5.8], // Mid-flight ascent
    [60.59, -89.1, 7.65], // Catwalk south arrival
    [60.59, -95.1, 7.65], // Catwalk center overlook (dividing wall between West fire cistern & East slurry basin)
    [60.59, -101.1, 7.65], // Catwalk north terminal
  ], 4.0);
  assert.ok(Math.abs(catwalkY - 7.65) < 0.25, `Expected catwalkY ≈ 7.65m, got ${catwalkY}`);

  // 3. Complete return descent from catwalk back to ground apron
  const returnY = walkRoute("Test L3: Tank Catwalk Return Descent", [
    [60.59, -95.1, 7.65], // Walk south along catwalk
    [60.59, -89.1, 7.65], // Top of stair
    [60.59, -87.0, 5.8], // Descend mid-flight
    [60.59, -84.9, 4.0], // Stair foot
    [60.59, -82.0, 4.0], // Step onto ground apron
  ], 7.65);
  assert.ok(Math.abs(returnY - 4.0) < 0.25, `Expected returnY ≈ 4.0m, got ${returnY}`);
});

test("Test M: Industrial Traversal: Shaft 4 Wind Tunnel, Pithead Collar Approach & Coal Preparation Plant", () => {
  // 1. Walk through Compressor House north yard, turn west toward wind tunnel, enter via doorway at Z = -90.5
  const tunnelY = walkRoute("Test M1: Compressor Yard into Wind Tunnel", [
    [44.0, -78.0, 4.0], // South approach outside Compressor House
    [44.0, -84.0, 4.0], // Compressor central aisle
    [44.0, -96.0, 4.0], // Open yard north of compressor plinths
    [38.0, -96.0, 4.0], // West toward wind tunnel shaft junction
    [38.0, -90.5, 4.0], // Approach east wall doorway of wind tunnel
    [34.0, -90.5, 4.0], // Enter Wind Tunnel aircourse passage!
    [33.8, -94.0, 4.0], // Walk along tunnel beneath collapsed ceiling breach
    [33.8, -97.0, 4.0], // Approach shaft duct transition
  ], 4.0);
  assert.ok(Math.abs(tunnelY - 4.0) < 0.25, `Expected tunnelY ≈ 4.0m, got ${tunnelY}`);

  // 2. Exit Wind Tunnel and walk around Shaft 4 Pithead collar rim
  const collarY = walkRoute("Test M2: Shaft 4 Pithead Collar Rim Inspection", [
    [34.0, -90.5, 4.0], // Return to doorway
    [38.0, -90.5, 4.0], // Open yard outside doorway
    [40.55, -96.0, 4.0], // South approach to Shaft 4 collar
    [45.5, -96.0, 4.0], // East of southern pier
    [45.5, -102.0, 4.0], // East margin of shaft collar
    [45.5, -110.0, 4.0], // Northeast past winding engine bed
    [40.55, -110.0, 4.0], // North of winding engine bed looking south at shaft collar
  ], 4.0);
  assert.ok(Math.abs(collarY - 4.0) < 0.25, `Expected collarY ≈ 4.0m, got ${collarY}`);

  // 3. Walk southeast to Coal Preparation Plant and walk past Baum Jig Washer
  const coalPrepY = walkRoute("Test M3: Coal Preparation Hall & Baum Jig Washer Aisle", [
    [40.55, -110.0, 4.0], // North of collar / winder
    [45.5, -110.0, 4.0], // East yard
    [45.5, -96.0, 4.0], // Southward along yard aisle
    [44.0, -96.0, 4.0], // Enter Compressor House north portal
    [44.0, -84.0, 4.0], // Walk down compressor central aisle
    [44.0, -75.0, 4.0], // Exit south portal to open apron
    [44.0, -62.0, 4.0], // Approach Coal Prep Hall
    [44.0, -54.0, 4.0], // West aisle along Baum washer tank
    [44.0, -48.0, 4.0], // North of Baum washer
    [52.0, -48.0, 4.0], // East side of Baum washer
    [52.0, -58.0, 4.0], // Past refuse elevator boot
  ], 4.0);
  assert.ok(Math.abs(coalPrepY - 4.0) < 0.25, `Expected coalPrepY ≈ 4.0m, got ${coalPrepY}`);
});

test("Test N: School Complex Traversal: Block 71 School Gymnasium 1F Martial Arts, Stairway Climb & 2F Athletic Hall", () => {
  // 1. Enter Block 71 through south courtyard entrance into vestibule, dojos & corridor
  const dojoY = walkRoute("Test N1: School Courtyard -> Main South Entrance -> Judo & Kendo Dojos", [
    [20.4, -145.0, 4.0], // Open school courtyard facing Block 70
    [20.4, -139.5, 4.0], // Approach south main entrance portal
    [20.4, -136.5, 4.0], // Walk through south portal into entrance vestibule
    [20.4, -133.0, 4.0], // Vestibule shoe locker hall
    [20.4, -130.8, 4.0], // Align with stairwell/corridor portal
    [23.0, -130.8, 4.0], // Step east through doorway into corridor zone
    [23.0, -131.2, 4.0], // Align with east-west corridor aisle
    [26.5, -131.2, 4.0], // East along corridor past serving hatch
    [26.5, -126.0, 4.0], // North through double-door into Judo Dojo (tatami arena)
    [32.0, -126.0, 4.0], // Approach connecting doorway between dojos
    [35.0, -126.0, 4.0], // Step through into Kendo Dojo (sprung hardwood)
    [36.8, -126.0, 4.0], // Position before Kendo corridor doorway
    [36.8, -131.2, 4.0], // South through doorway into central corridor aisle
    [23.0, -131.2, 4.0], // Return west down corridor to stairwell approach
    [23.0, -130.8, 4.0], // Align with stairwell portal
    [20.4, -130.8, 4.0], // Step through portal into vestibule
    [20.4, -133.0, 4.0], // Back to vestibule shoe lockers
  ], 4.0);
  assert.ok(Math.abs(dojoY - 4.0) < 0.25, `Expected dojoY ≈ 4.0m, got ${dojoY}`);

  // 2. Climb internal concrete staircase to 2F Upper Gymnasium & Stage
  const gymY = walkRoute("Test N2: Block 71 Concrete Staircase Climb to 2F Athletic Hall & Stage", [
    [20.4, -130.8, 4.0], // Vestibule stair approach
    [19.2, -131.0, 4.0], // Foot of lower flight
    [19.2, -125.5, 5.75], // Intermediate stair landing
    [20.8, -125.5, 5.75], // Turn on intermediate landing
    [20.8, -131.0, 7.50], // Top step of upper flight (2F arrival corridor)
    [24.0, -131.0, 7.50], // Step east onto 2F Gymnasium court floor
    [31.0, -130.0, 7.50], // Center of basketball court beneath roof breach
    [38.5, -134.5, 7.50], // Base of stage access steps
    [41.0, -134.5, 8.20], // Climb steps onto east assembly stage
  ], 4.0);
  assert.ok(Math.abs(gymY - 8.2) < 0.25, `Expected gymY ≈ 8.2m on stage, got ${gymY}`);
});

test("Test O: Block 65 & Hashima Park Courtyard: Western Approach -> Courtyard Ground -> East Entrance -> 1F Gallery", () => {
  const parkY = walkRoute("Test O: Hashima Park Western Approach -> Park Center -> B65 1F East Entrance", [
    [-34.0, -153.0, 4.0], // Courtyard west paved terrace
    [-28.0, -153.0, 4.0], // Approach central open park area
    [-22.0, -153.0, 4.0], // Center of Hashima Park
    [-15.0, -153.0, 4.0], // Eastward toward Block 65 East Wing
    [-9.5, -153.0, 4.0],  // Courtyard entrance portal threshold
    [-6.5, -153.0, 4.0],  // Walk through 1F ground entrance
    [-5.0, -153.0, 4.0],  // Interior corridor gallery of East Wing
  ], 4.0);
  assert.ok(Math.abs(parkY - 4.0) < 0.25, `Expected parkY ≈ 4.0m, got ${parkY}`);
});

test("Test P: Street Canyon past Block 57 -> Bidamaba Terrace (Landing 1) -> Jigokudan Flight 1 Ascent", () => {
  const routeY = walkRoute("Test P: Street Canyon past Block 57 -> Bidamaba Terrace -> Flight 1", [
    [-43.8, -115.0, 4.0], // North canyon street between Block 59 and Block 57
    [-43.8, -106.0, 4.0], // Mid-canyon alongside Block 57 west cantilevered balconies & shoring
    [-43.8, -98.0, 4.0],  // South canyon junction past Block 57 southwest corner
    [-44.8, -96.0, 4.0],  // Guiding past corner of Block 59
    [-48.5, -94.0, 4.0],  // Open plaza west of Jigokudan stair foot
    [-48.0, -93.0, 4.0],  // Lower entry plaza / Foot of Jigokudan Flight 0
    [-44.0, -93.8],       // Ascending Flight 0
    [-40.0, -94.6],       // Flight 0 mid-run
    [-36.5, -95.3],       // Flight 0 upper run
    [-33.40, -96.00, 12.0], // Arrive at Landing 1 (Bidamaba Terrace / adjacent B57 bedrock)
    [-30.0, -92.5],       // Ascend Jigokudan Flight 1
    [-26.5, -89.0],       // Mid-run Flight 1
    [-21.00, -83.50, 20.2], // Arrive at Intermediate Landing 2 (Cliff Viewing Terrace)
  ], 4.0);
  assert.ok(Math.abs(routeY - 20.2) < 0.25, `Expected routeY ≈ 20.2m, got ${routeY}`);
});

test("Test Q: Hospital Complex Full Traversal: South Avenue -> B69 1F Reception -> Surgery -> Stair Climb to 2F Maternity -> 3F Inpatient -> 4F Quarters -> Roof Terrace -> Descend to 1F -> Covered Bridge -> B68 1F Isolation & Morgue -> Stair Climb to 2F Convalescent -> Exterior Exit", () => {
  // 1. South Hospital Avenue -> B69 Main Entrance Portico -> 1F Reception & Surgery Suite
  const b69_1f = walkRoute("Test Q1: B69 South Entrance -> 1F Reception -> Surgery Suite", [
    [-28.5, -185.0, 4.0], // South hospital approach avenue
    [-28.5, -188.5, 4.0], // Entrance portico steps
    [-28.5, -191.0, 4.0], // Walk through south main entrance portal
    [-28.0, -193.5, 4.0], // 1F Central reception & dispensary hall
    [-32.0, -193.5, 4.0], // West consultation room entrance
    [-28.0, -200.0, 4.0], // Central corridor north toward operating theatre
    [-32.0, -200.0, 4.0], // Anteroom to operating theatre
    [-34.0, -212.0, 4.0], // Beneath circular shadowless surgical lamp (無影灯)
    [-28.0, -212.0, 4.0], // Return to central corridor
    [-28.0, -220.0, 4.0], // North corridor to X-ray suite
    [-32.0, -220.0, 4.0], // Pneumoconiosis / silicosis X-ray examination bay
    [-28.0, -196.5, 4.0], // Return south to stairwell vestibule
  ], 4.0);
  assert.ok(Math.abs(b69_1f - 4.0) < 0.25, `Expected b69_1f ≈ 4.0m, got ${b69_1f}`);

  // 2. Dog-leg Stair Climb from 1F -> 2F Maternity -> 3F Inpatient -> 4F Quarters -> Rooftop Terrace (16.60m)
  const roofY = walkRoute("Test Q2: B69 Stair Climb: 1F -> 2F -> 3F -> 4F -> Rooftop Terrace", [
    [-28.0, -196.5, 4.0],   // Stair approach vestibule
    [-33.8, -195.0, 4.0],   // Foot of 1F flight
    [-33.8, -198.5, 5.575], // Landing 1 foot
    [-31.2, -198.5, 5.575], // Turn on Landing 1
    [-31.2, -195.0, 7.15],  // 2F stair arrival
    [-28.0, -195.0, 7.15],  // Step into 2F corridor
    [-26.8, -204.0, 7.15],  // 2F Maternity & delivery room
    [-28.0, -195.0, 7.15],  // Return to 2F stairwell
    [-33.8, -195.0, 7.15],  // Foot of 2F flight
    [-33.8, -198.5, 8.725], // Landing 2 foot
    [-31.2, -198.5, 8.725], // Turn on Landing 2
    [-31.2, -195.0, 10.30], // 3F stair arrival
    [-28.0, -195.0, 10.30], // Step into 3F corridor
    [-28.0, -208.0, 10.30], // 3F Inpatient ward corridor
    [-26.8, -208.0, 10.30], // Multi-bed inpatient room
    [-28.0, -195.0, 10.30], // Return to 3F stairwell
    [-33.8, -195.0, 10.30], // Foot of 3F flight
    [-33.8, -198.5, 11.875],// Landing 3 foot
    [-31.2, -198.5, 11.875],// Turn on Landing 3
    [-31.2, -195.0, 13.45], // 4F stair arrival
    [-28.0, -195.0, 13.45], // Step into 4F corridor
    [-28.0, -200.0, 13.45], // 4F Medical staff quarters
    [-28.0, -195.0, 13.45], // Return to 4F stairwell
    [-33.8, -195.0, 13.45], // Foot of 4F flight
    [-33.8, -198.5, 15.025],// Landing 4 foot
    [-31.2, -198.5, 15.025],// Turn on Landing 4
    [-31.2, -195.0, 16.60], // 4F Upper stair arrival
    [-29.2, -195.5, 16.60], // Penthouse exit threshold
    [-27.0, -195.5, 16.60], // Step onto Block 69 rooftop terrace
    [-30.0, -210.0, 16.60], // Central rooftop terrace overview
  ], 4.0);
  assert.ok(Math.abs(roofY - 16.60) < 0.25, `Expected roofY ≈ 16.60m, got ${roofY}`);

  // 3. Inter-building Covered Bridge (渡り廊下) from B69 1F -> B68 1F Isolation Ward & Morgue
  const morgueY = walkRoute("Test Q3: Covered Passageway -> B68 Isolation Ward & Morgue", [
    [-28.0, -203.25, 4.0], // B69 1F corridor opposite covered bridge portal
    [-37.5, -203.25, 4.0], // B69 bridge approach hallway
    [-39.5, -203.25, 4.0], // Pass through B69 bridge portal
    [-40.6, -203.25, 4.0], // Inside 2-story covered bridge over the 2.05m gap
    [-41.8, -203.25, 4.0], // Pass through B68 bridge portal
    [-44.0, -203.25, 4.0], // Arrive in Block 68 1F isolation corridor
    [-50.0, -203.5, 4.0],  // Westward along isolation corridor
    [-53.0, -203.5, 4.0],  // Decontamination barrier ante-room
    [-60.0, -202.0, 4.0],  // Mortuary & autopsy slab room (霊安室)
    [-60.0, -207.0, 4.0],  // Acute quarantine cell
    [-46.0, -203.5, 4.0],  // Return east to B68 stairwell approach
  ], 4.0);
  assert.ok(Math.abs(morgueY - 4.0) < 0.25, `Expected morgueY ≈ 4.0m, got ${morgueY}`);

  // 4. B68 Stair Climb to 2F Convalescent Ward and Exit via South Ground Isolation Doorway
  const exitY = walkRoute("Test Q4: B68 Stair Climb to 2F -> Return -> Ground Exterior Exit", [
    [-46.0, -203.5, 4.0],   // Stair approach
    [-48.0, -204.8, 4.0],   // Foot of lower flight
    [-48.0, -208.0, 5.575], // Landing 1 foot
    [-46.5, -208.0, 5.575], // Turn on Landing 1
    [-46.5, -204.8, 7.15],  // 2F arrival
    [-47.5, -203.5, 7.15],  // Step onto 2F convalescent ward corridor
    [-56.0, -203.5, 7.15],  // West end of 2F isolation corridor
    [-47.5, -203.5, 7.15],  // Return to 2F stairhead
    [-46.5, -204.8, 7.15],  // Stairhead top step
    [-46.5, -208.0, 5.575], // Descend to Landing 1
    [-48.0, -208.0, 5.575], // Turn on Landing 1
    [-48.0, -204.8, 4.0],   // Descend to 1F
    [-46.0, -203.5, 4.0],   // Step onto 1F corridor
    [-53.0, -203.5, 4.0],   // Align with south isolation doorway
    [-53.0, -200.5, 4.0],   // Pass through ground isolation portal
    [-53.0, -197.0, 4.0],   // Exterior courtyard between Block 68 and Block 65
  ], 4.0);
  assert.ok(Math.abs(exitY - 4.0) < 0.25, `Expected exitY ≈ 4.0m, got ${exitY}`);
});

test("Test R: Coal-Washing Blower Machinery Room (111号施設 水洗機ブロワー室) Traversal: Western Apron -> Personnel Doorway -> Machinery Hall -> Blower Skids -> Central Aisle -> South Electrical Bay -> Equipment Loading Bay Exit", () => {
  const blowerY = walkRoute("Test R: Building 111 Blower Machinery Room Traversal", [
    [63.0, 58.1, 4.0], // West industrial apron opposite personnel doorway
    [66.0, 58.1, 4.0], // Approach concrete apron ramp
    [68.4, 58.1, 4.0], // Step through west personnel entrance portal
    [68.7, 56.5, 4.0], // Walk north past west plinth into north bay
    [71.35, 56.5, 4.0], // Head of central aisle beneath traveling crane
    [71.35, 59.5, 4.0], // Mid-run down central aisle between Roots blower skids
    [71.35, 62.5, 4.0], // Aisle south of blower volutes
    [71.35, 63.8, 4.0], // Inspection spot facing south electrical switchboards
    [70.0, 63.8, 4.0],  // West side of electrical bay
    [70.0, 62.1, 4.0],  // Align with equipment loading bay
    [68.4, 62.1, 4.0],  // Step through equipment roll-up doorway portal
    [65.0, 62.1, 4.0],  // Outside on west industrial apron
  ], 4.0);
  assert.ok(Math.abs(blowerY - 4.0) < 0.25, `Expected blowerY ≈ 4.0m, got ${blowerY}`);
});

test("Test S: Dolphin-South Coal Sorting Terrace & Pipe Yard (507180772) Traversal: North Blower Alley -> North Gateway -> Central Utility Corridor -> Raised Sorting Deck -> Flotation & Dewatering Screens -> East Seawall Portal -> Eastern Coastal Apron", () => {
  const terraceY = walkRoute("Test S: Dolphin-South Sorting Terrace & Pipe Yard Traversal", [
    [63.5, 66.5, 4.0], // North Blower alley outside Blower House south wall
    [63.5, 69.4, 4.0], // Step through North Gateway portal onto terrace slab
    [63.5, 74.0, 4.0], // Central utility corridor west of pipe rack Bent 2
    [61.0, 74.0, 4.0], // Approach to northern access steps
    [59.5, 74.0, 4.0], // Step onto raised western machinery deck walkway
    [59.5, 77.5, 4.0], // Raised deck corridor past flotation battery
    [59.5, 81.0, 4.0], // Walkway alongside vibrating dewatering screen
    [61.0, 81.0, 4.0], // Southern deck steps descent
    [63.5, 81.0, 4.0], // Return to lower yard level beneath pipe bridge
    [63.5, 76.0, 4.0], // Central aisle turning east towards seawall
    [68.0, 76.0, 4.0], // Transverse aisle between Bent 2 and Bent 3
    [71.1, 76.0, 4.0], // Step through East Breach Portal in retaining wall
    [74.5, 76.0, 4.0], // Arrive on eastern coastal apron facing Dolphin Pier
  ], 4.0);
  assert.ok(Math.abs(terraceY - 4.0) < 0.25, `Expected terraceY ≈ 4.0m, got ${terraceY}`);
});

test("Test T: Shaft 2 Coal Bunker & Screening Hall (507180764) Traversal: North Apron -> Under-Trestle Central Runway -> Raw-Coal Hopper Inspection -> Transfer Conveyor Aisle -> South Portal -> Return -> East Seawall Exit", () => {
  const bunkerY = walkRoute("Test T: Shaft 2 Coal Bunker & Screening Hall Traversal", [
    [76.0, 107.5, 4.0], // North industrial yard margin from Dolphin-South
    [72.5, 106.0, 4.0], // Step through North Gateway portal onto Shaft 2 slab
    [67.0, 103.5, 4.0], // Under-trestle runway between RC portal bents
    [61.5, 101.0, 4.0], // Inspection point beside raw-coal hopper and tippler base
    [57.5, 99.0, 4.0],  // Southern runway near stair starter and buffer stops
    [54.0, 97.5, 4.0],  // Step through south portal toward Winder and General Office
    [57.5, 99.0, 4.0],  // Return through south portal onto trestle foundation
    [62.0, 97.5, 4.0],  // Turn east along transverse bent aisle
    [68.0, 100.5, 4.0], // Seawall-side industrial walkway
    [74.5, 104.0, 4.0], // Step through east portal onto coastal seawall boardwalk
  ], 4.0);
  assert.ok(Math.abs(bunkerY - 4.0) < 0.25, `Expected bunkerY ≈ 4.0m, got ${bunkerY}`);
});

test("Test U: South-East Seawall Workshop Ruins (507180773) Traversal: North Approach -> Throat Entrance -> Central Service Aisle -> General Office Alley Threshold -> East Seawall Portal -> Lathe Plinth Inspection -> Hydraulic Press Bay -> South Coastal Threshold Exit", () => {
  const workshopY = walkRoute("Test U: South-East Seawall Workshop Ruins Traversal", [
    [81.5, 126.5, 4.0], // North approach lane from Shaft 2 rail yard
    [81.0, 129.8, 4.0], // Step through North Throat Portal onto workshop slab
    [79.0, 133.5, 4.0], // Bay 1 central service aisle
    [77.0, 137.5, 4.0], // Bay 2 transition area
    [74.0, 137.5, 4.0], // Step west to General Office alley threshold
    [77.0, 137.5, 4.0], // Return to central service aisle
    [77.5, 139.5, 4.0], // Align with Bay 2 east crosswalk
    [81.5, 139.5, 4.0], // Step through East Seawall Portal onto coastal observation boardwalk
    [77.5, 139.5, 4.0], // Return through east portal onto workshop slab
    [75.5, 143.0, 4.0], // Central aisle past heavy gap-bed lathe plinth
    [74.0, 147.0, 4.0], // Central aisle beside inspection pit and hydraulic wheel press
    [73.0, 150.5, 4.0], // Bay 5 south bay past blacksmith forge hearth
    [72.0, 153.5, 4.0], // Step through South Portal onto southern colliery apron
  ], 4.0);
  assert.ok(Math.abs(workshopY - 4.0) < 0.25, `Expected workshopY ≈ 4.0m, got ${workshopY}`);
});

test("Test V: General Colliery Management Building (507180766) Traversal: North Apron -> Meiji Brick Arch Gateway -> Winding Hall -> Bathhouse Pools -> Shift Entrance -> Admin Vestibule -> SW Rounded Entrance -> Central Staircase -> 2F Gallery -> 2F Meeting Bridge Threshold", () => {
  // 1. Ground floor traversal: North Arch -> East Winder Aisle -> Central Corridor -> Bathhouse -> West Shift Door -> Reception -> SW Main Entrance
  const groundY = walkRoute("Test V1: Ground Floor Traversal", [
    [49.5, 110.0, 4.0], // North colliery apron facing Shaft 2 pithead
    [49.5, 114.8, 4.04], // Step through monumental North Meiji Brick Arch Gateway
    [52.0, 119.8, 4.04], // East winder bay center past Pedestal 2
    [50.5, 123.5, 4.04], // Aisle beside machinery foundations
    [48.36, 128.94, 4.04], // Step through interior brick archway into Central Hall
    [42.71, 129.61, 4.04], // Central corridor outside stairwell
    [41.14, 132.21, 4.04], // Step through bathhouse doorway
    [35.65, 132.5, 4.04],  // Cross-aisle between Pool 1 and Pool 2
    [30.84, 132.96, 4.04], // Threshold of West Miner Shift Doorway
    [30.29, 135.97, 4.04], // West bathhouse aisle past Pool 2
    [28.81, 139.69, 4.04], // West corridor approaching administrative vestibule
    [28.92, 144.03, 4.04], // Administrative entrance vestibule beside Shift Token Board
    [28.83, 145.61, 4.04], // Step through SW Main Entrance portal (rounded canopy)
    [27.72, 148.4, 4.0],   // Exterior courtyard facing Meeting Hall
    [28.83, 145.61, 4.04], // Re-enter through SW main entrance
    [28.92, 144.03, 4.04], // Inside entrance vestibule
    [32.81, 142.35, 4.04], // Aisle in front of reception counter
    [36.98, 138.63, 4.04], // Central corridor heading north
    [40.59, 133.6, 4.04],  // Corridor approaching stairwell
    [43.83, 130.05, 4.04], // Approach floor in front of central staircase
  ], 4.04);
  assert.ok(Math.abs(groundY - 4.04) < 0.25, `Expected groundY ≈ 4.04m, got ${groundY}`);

  // 2. Stair Climb to 2F Surviving Gallery and Meeting Bridge Overlook
  const bridgeY = walkRoute("Test V2: Stair Climb to 2F & Meeting Bridge Threshold", [
    [43.83, 130.05, 4.04], // Floor in front of stairs
    [43.46, 130.98, 4.04], // Foot of lower flight
    [41.98, 134.7, 5.61],  // Ascend south to Intermediate Landing
    [42.2, 134.8, 5.61],   // Turn on intermediate landing
    [43.19, 135.2, 5.61],  // Foot of upper flight
    [44.67, 131.5, 7.18],  // Ascend north to 2F top of stairs
    [45.04, 130.53, 7.18], // Step north off stair flight onto 2F floor
    [41.32, 129.05, 7.18], // Move west to 2F corridor clear of stairwell
    [38.55, 136.02, 7.18], // 2F corridor heading south
    [36.34, 141.6, 7.18],  // 2F corridor entering south administrative wing
    [30.78, 144.77, 7.18], // 2F corridor bridge approach
    [29.29, 146.87, 7.18], // Step onto 2F bridge threshold with cantilever corbels
    [28.74, 148.27, 7.18], // Cantilever overlook toward Meeting Hall (OSM 507180767)
  ], 4.04);
  assert.ok(Math.abs(bridgeY - 7.18) < 0.35, `Expected bridgeY ≈ 7.18m, got ${bridgeY}`);
});

test("Test W: Colliery Meeting Hall (鉱山会議室 / Facility 107 · OSM 507180767) Traversal: South Apron -> Main Entrance -> 1F Assembly Hall -> Supervisor Office -> West Exit -> Dog-Leg Stairs -> 2F Executive Room -> Elevated Skybridge -> General Office 2F Threshold", () => {
  // 1. Ground Floor Traversal & Assembly Hall Inspection
  const groundY = walkRoute("Test W1: Ground Floor & Assembly Hall Traversal", [
    [24.24, 175.0, 4.04],  // South colliery apron approach
    [24.24, 172.9, 4.04],  // Through south entrance doorway
    [24.50, 170.0, 4.04],  // Entrance vestibule
    [24.50, 167.0, 4.04],  // Pass through vestibule partition doorway
    [25.00, 163.0, 4.04],  // Center aisle of main assembly hall
    [25.00, 160.0, 4.04],  // Approach presentation rostrum plinth
    [24.59, 157.0, 4.04],  // Hall aisle in front of staircase foot
    [23.50, 154.0, 4.04],  // Passage into supervisor briefing office
    [22.80, 152.0, 4.04],  // West service doorway out to alleyway
  ], 4.04);
  assert.ok(Math.abs(groundY - 4.04) < 0.25, `Expected groundY ≈ 4.04m, got ${groundY}`);

  // 2. Stair Climb to 2F, Executive Conference Room & Elevated Skybridge Crossing to General Management Building
  const bridgeY = walkRoute("Test W2: Stair Climb to 2F & Elevated Skybridge Crossing", [
    [24.59, 156.63, 4.04], // Foot of lower flight
    [25.43, 154.17, 5.61], // Ascend north along lower flight to intermediate landing
    [26.23, 153.38, 5.61], // Step onto intermediate resting landing
    [26.66, 154.59, 5.61], // Foot of upper flight on landing
    [25.82, 157.05, 7.18], // Ascend south along upper flight to 2F top
    [26.50, 158.50, 7.18], // Step onto 2F gallery
    [26.50, 164.00, 7.18], // Enter 2F Executive Conference Room
    [26.50, 168.00, 7.18], // Executive conference table inspection
    [27.50, 160.00, 7.18], // Return north along 2F east gallery
    [27.50, 154.00, 7.18], // 2F North Bridge Lobby
    [27.83, 150.87, 7.18], // Step through north doorway onto 2F elevated skybridge
    [28.50, 149.00, 7.18], // Cross elevated skybridge north over alleyway
    [29.20, 147.10, 7.18], // Arrive at General Colliery Management Building 2F threshold corbel
  ], 4.04);
  assert.ok(Math.abs(bridgeY - 7.18) < 0.35, `Expected bridgeY ≈ 7.18m, got ${bridgeY}`);
});

test("Test X: Southern Prow Service Hall & Maintenance Ruins (南舳先サービスホール・製缶鍛冶工場跡 · Facilities 106/108 · OSM 507180774) Traversal: Tourist Walkway -> East Portal -> Canister Hall -> Archway -> Forge Hall -> Drop-Hammer Plinth -> Seawall Breach -> North Forecourt -> Stair Climb to 2F -> Mezzanine Catwalk Overlook", () => {
  // 1. Ground Floor & Workshop Halls Traversal
  const groundY = walkRoute("Test X1: Ground Floor & Workshop Halls Traversal", [
    [-21.50, 203.50, 4.04], // Tourist walkway 163051375 approach
    [-23.00, 203.50, 4.04], // Step through east entrance portal
    [-25.00, 203.50, 4.04], // Canister & platework hall (Facility 106) central aisle
    [-26.50, 203.50, 4.04], // Pass through central dividing archway
    [-28.35, 203.50, 4.04], // Forge shop (Facility 108) main floor
    [-28.00, 200.50, 4.04], // Approach drop-hammer anvil block
    [-28.35, 203.50, 4.04], // Return to central aisle
    [-28.35, 208.50, 4.04], // Aisle south of forge hearth
    [-30.50, 209.50, 4.04], // Approach south seawall breach
    [-31.50, 211.00, 4.04], // Step out onto southern seawall apron
    [-30.50, 209.50, 4.04], // Return through south breach
    [-28.35, 208.50, 4.04], // Forge shop south aisle
    [-28.35, 196.00, 4.04], // North bay passage
    [-28.35, 194.00, 4.04], // North main entrance threshold
    [-28.35, 192.00, 4.04], // Step out onto Block 30 forecourt promenade
  ], 4.04);
  assert.ok(Math.abs(groundY - 4.04) < 0.25, `Expected groundY ≈ 4.04m, got ${groundY}`);

  // 2. Stair Climb to 2F & Mezzanine Catwalk Overlook
  const mezzY = walkRoute("Test X2: Stair Climb to 2F & Mezzanine Catwalk Overlook", [
    [-27.83, 198.82, 4.04], // Foot of lower flight
    [-27.65, 197.80, 4.82], // Climb lower flight north toward intermediate landing
    [-27.46, 196.75, 5.61], // Step onto intermediate landing
    [-27.28, 195.76, 5.61], // Foot of upper flight on landing
    [-27.12, 194.88, 6.40], // Climb upper flight north toward 2F top
    [-26.97, 193.99, 7.18], // Step onto 2F Mezzanine at top of stair
    [-28.50, 194.50, 7.18], // Mezzanine tool crib area
    [-30.00, 196.00, 7.18], // Walk out onto Mezzanine observation catwalk overlooking southern seawall
  ], 4.04);
  assert.ok(Math.abs(mezzY - 7.18) < 0.35, `Expected mezzY ≈ 7.18m, got ${mezzY}`);
});










