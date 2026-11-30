/**
 * CASE 06 — CANFRANC CIRCULATION & COVERAGE TESTS
 *
 * Loads the real TypeScript spatial plan and collision model (no WebGL, no
 * mocks of the geometry contract) and proves:
 *   - every modelled ground-floor room is reachable from the vestibule;
 *   - every first-floor room and the attic are reachable from the new stair
 *     towers, by walking the actual ramps;
 *   - both underpasses connect their documented surface destinations;
 *   - the central hall, corridors and doorways are free of invisible walls;
 *   - stair rises are continuous (no teleports, no floor-solver gaps);
 *   - headroom is adequate in every reconstructed interior zone.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const CASE_DIR = path.join(process.cwd(), "components", "case06");

function transpile(name) {
  const source = fs.readFileSync(path.join(CASE_DIR, name), "utf8");
  return ts.transpileModule(source, {
    fileName: name,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

function runModule(code, requireFn, filename) {
  const context = { exports: {}, module: { exports: {} }, require: requireFn, console, Math, Object, Array, Number, JSON, Map, Set, Infinity, isFinite };
  context.exports = context.module.exports;
  vm.runInNewContext(code, context, { filename });
  return context.module.exports;
}

const plan = runModule(transpile("canfrancSpatialPlan.ts"), (id) => {
  throw new Error(`Unexpected import in plan: ${id}`);
}, "canfrancSpatialPlan.ts");

const collision = runModule(transpile("canfrancCollision.ts"), (id) => {
  if (id.includes("canfrancSpatialPlan")) return plan;
  throw new Error(`Unexpected import in collision: ${id}`);
}, "canfrancCollision.ts");

const { canfrancFloorHeight, canfrancSurfaces, GROUND_ROOMS, FIRST_ROOMS, ATTIC_ROOMS } = plan;
const { canfrancBlocked } = collision;

const LEVEL = { ground: 0.05, first: 6.05, attic: 11.55 };

// ---------------------------------------------------------------------------
// Walk the real elevation + collision model along a polyline.
// ---------------------------------------------------------------------------
function traverse(points, startFloor = 0, radius = 0.27, sample = 0.1) {
  let floor = startFloor;
  let prevX = points[0][0];
  let prevZ = points[0][1];
  let maxStep = 0;
  const blocked = [];
  for (let i = 1; i < points.length; i++) {
    const [tx, tz] = points[i];
    const distance = Math.hypot(tx - prevX, tz - prevZ);
    const steps = Math.max(1, Math.ceil(distance / sample));
    for (let k = 1; k <= steps; k++) {
      const x = prevX + ((tx - prevX) * k) / steps;
      const z = prevZ + ((tz - prevZ) * k) / steps;
      if (canfrancBlocked(x, z, radius, floor)) blocked.push([+x.toFixed(2), +z.toFixed(2), +floor.toFixed(2)]);
      const next = canfrancFloorHeight(x, z, floor);
      maxStep = Math.max(maxStep, Math.abs(next - floor));
      floor = next;
    }
    prevX = tx;
    prevZ = tz;
  }
  return { floor, maxStep, blocked };
}

// ---------------------------------------------------------------------------
// Grid reachability using the real wall colliders.
// ---------------------------------------------------------------------------
function reachable(start, goal, bounds, y, radius = 0.28, cell = 0.22) {
  const nx = Math.floor((bounds.x1 - bounds.x0) / cell);
  const nz = Math.floor((bounds.z1 - bounds.z0) / cell);
  const toCell = ([x, z]) => [
    Math.max(0, Math.min(nx - 1, Math.round((x - bounds.x0) / cell))),
    Math.max(0, Math.min(nz - 1, Math.round((z - bounds.z0) / cell))),
  ];
  const [sx, sz] = toCell(start);
  const [gx, gz] = toCell(goal);
  const key = (i, j) => i * nz + j;
  const seen = new Uint8Array(nx * nz);
  const queue = [[sx, sz]];
  seen[key(sx, sz)] = 1;
  const at = (i, j) => [bounds.x0 + i * cell, bounds.z0 + j * cell];
  while (queue.length) {
    const [i, j] = queue.shift();
    if (i === gx && j === gz) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz || seen[key(ni, nj)]) continue;
      const [x, z] = at(ni, nj);
      if (canfrancBlocked(x, z, radius, y)) continue;
      seen[key(ni, nj)] = 1;
      queue.push([ni, nj]);
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 1. Plan integrity
// ---------------------------------------------------------------------------
test("plan: partitions have in-range, non-overlapping door openings", () => {
  for (const p of [...plan.GROUND_PARTITIONS, ...plan.UPPER_PARTITIONS]) {
    assert.ok(p.end > p.start, `${p.id}: empty partition`);
    let last = -Infinity;
    for (const d of [...p.doors].sort((a, b) => a.at - b.at)) {
      assert.ok(d.at - d.width / 2 >= p.start - 1e-6, `${p.id}: door outside wall start`);
      assert.ok(d.at + d.width / 2 <= p.end + 1e-6, `${p.id}: door outside wall end`);
      assert.ok(d.width >= 0.85, `${p.id}: door narrower than 0.85m`);
      assert.ok(d.height >= 2.2, `${p.id}: door lower than 2.2m`);
      assert.ok(d.at - d.width / 2 >= last - 1e-6, `${p.id}: overlapping doors`);
      last = d.at + d.width / 2;
    }
  }
});

test("plan: stair flights and landings form a continuous switchback", () => {
  for (const core of ["north", "south"]) {
    const flights = plan.STAIR_FLIGHTS.filter((f) => f.core === core);
    assert.equal(flights.length, 4);
    const spectrum = ["A", "B", "C", "D"].map((id) => flights.find((f) => f.id === id));
    assert.equal(spectrum.map((f) => f.y0).join(","), "0,3,6,9");
    assert.equal(spectrum.map((f) => f.y1).join(","), "3,6,9,11.5");
    const landings = plan.STAIR_LANDINGS.filter((l) => l.core === core);
    assert.equal(landings.filter((l) => l.level <= 2).map((l) => l.y).join(","), "3,9");
    assert.equal(landings.filter((l) => l.level > 2).map((l) => l.y).join(","), "6,11.5");
  }
});

// ---------------------------------------------------------------------------
// 2. Ground floor coverage
// ---------------------------------------------------------------------------
test("ground: every reconstructed room is reachable from the vestibule", () => {
  const bounds = { x0: -5.35, x1: 5.35, z0: -119.5, z1: 120.0 };
  const unreachable = [];
  for (const room of GROUND_ROOMS) {
    if (room.level !== "ground") continue;
    if (!reachable([0, 0], room.centre, bounds, LEVEL.ground)) unreachable.push(room.id);
  }
  assert.deepEqual(unreachable, [], `Unreachable ground rooms: ${unreachable.join(", ")}`);
});

test("ground: entrance axes and the walkable edge of the stair well are unobstructed", () => {
  // All three west portals open straight into the hall now that the well is
  // centred on its axis instead of blocking the Z=-8 east bay.
  for (const z of [-8, 0, 8]) {
    const path = traverse([[-7.6, z], [1.9, z]], 0);
    assert.deepEqual(path.blocked, [], `Entrance axis at z=${z} obstructed`);
  }
  // Both 1.85 m aisles past the centred well are walkable at floor level.
  const eastAisle = traverse([[1.9, -6.5], [1.9, -12.0]], 0);
  assert.deepEqual(eastAisle.blocked, [], "East aisle past the stair well obstructed");
  const westAisle = traverse([[0, -15.0], [-4.7, -15.0], [-4.7, -9.0], [0, -9.0]], 0);
  assert.deepEqual(westAisle.blocked, [], "West aisle past the stair well obstructed");
});

// ---------------------------------------------------------------------------
// 3. Stair towers: ground -> first -> attic -> back
// ---------------------------------------------------------------------------
for (const [name, zStart, zTopBound] of [
  ["south", 100.8, 106.6],
  ["north", -100.8, -106.6],
]) {
  test(`${name} stair tower: climbs ground to first, then attic, and descends`, () => {
    const sign = Math.sign(zStart) || 1;
    const up = traverse(
      [
        [0, sign * 90],
        ...(sign < 0
          ? [[0, -95.5], [0, -98.2], [-1.7, -98.2]]
          : [[0, 95.5], [-1.4, 99.0]]),
        [sign < 0 ? -1.7 : -1.4, zStart + sign * 0.1],
        [sign < 0 ? -1.7 : -1.4, zTopBound],
        [1.4, zTopBound + sign * 0.3],
        [1.4, zStart + sign * 0.05],
        [1.4, zStart + sign * 1.1],
        [0.0, zStart + sign * 1.1],
        [0.0, zStart - sign * 0.4],
      ],
      0,
    );
    assert.deepEqual(up.blocked, [], `${name}: obstruction on lower flight`);
    assert.ok(up.maxStep < 0.2, `${name}: floor discontinuity ${up.maxStep}`);
    assert.ok(Math.abs(up.floor - 6.0) < 0.25, `${name}: first floor not reached (${up.floor})`);

    // First floor -> attic: C up, landing, D back.
    const attic = traverse(
      [
        [0.0, zStart - sign * 0.4],
        [0.0, zStart + sign * 1.1],
        [-1.0, zStart + sign * 1.1],
        [-1.0, zTopBound],
        [-1.0, zTopBound + sign * 1.2],
        [1.4, zTopBound + sign * 1.2],
        [1.4, zStart + sign * 1.1],
        [0.0, zStart + sign * 1.1],
        [0.0, zStart - sign * 0.4],
      ],
      6.0,
    );
    assert.deepEqual(attic.blocked, [], `${name}: obstruction on upper flight`);
    assert.ok(attic.maxStep < 0.2, `${name}: upper floor discontinuity ${attic.maxStep}`);
    assert.ok(Math.abs(attic.floor - 11.5) < 0.3, `${name}: attic not reached (${attic.floor})`);

    // And back down: attic -> first, continuously.
    const down = traverse(
      [
        [0.0, zStart - sign * 0.4],
        [0.0, zStart + sign * 1.1],
        [1.4, zStart + sign * 1.1],
        [1.4, zTopBound],
        [1.4, zTopBound + sign * 1.2],
        [-1.0, zTopBound + sign * 1.2],
        [-1.0, zTopBound],
        [-1.0, zStart + sign * 1.1],
        [0.0, zStart + sign * 1.1],
        [0.0, zStart - sign * 0.4],
      ],
      11.5,
    );
    assert.deepEqual(down.blocked, [], `${name}: obstruction descending`);
    assert.ok(down.maxStep < 0.2, `${name}: descent discontinuity ${down.maxStep}`);
    assert.ok(Math.abs(down.floor - 6.0) < 0.3, `${name}: did not return to first floor (${down.floor})`);
  });
}

// ---------------------------------------------------------------------------
// 4. First floor rooms and attic coverage
// ---------------------------------------------------------------------------
test("first floor: every hotel room and office is reachable from the stair head", () => {
  const failures = [];
  for (const dir of [-1, 1]) {
    const bounds = dir < 0 ? { x0: -5.35, x1: 5.35, z0: -100.6, z1: -16.0 } : { x0: -5.35, x1: 5.35, z0: 16.0, z1: 100.6 };
    const start = [0, dir * 100.0];
    for (const room of FIRST_ROOMS.filter((r) => r.level === "first" && Math.sign(r.centre[1]) === dir)) {
      if (room.centre[1] < -100 || room.centre[1] > 100) continue;
      if (!reachable(start, room.centre, bounds, LEVEL.first, 0.24, 0.2)) failures.push(room.id);
    }
  }
  assert.deepEqual(failures, [], `Unreachable first-floor rooms: ${failures.join(", ")}`);
});

test("attic: reachable from both stair towers", () => {
  for (const dir of [-1, 1]) {
    const bounds = dir < 0 ? { x0: -5.35, x1: 5.35, z0: -118, z1: -16 } : { x0: -5.35, x1: 5.35, z0: 16, z1: 118 };
    assert.ok(reachable([0, dir * 100.0], [0, dir * 60], bounds, LEVEL.attic), `attic ${dir} unreachable`);
  }
});

// ---------------------------------------------------------------------------
// 5. Underpasses
// ---------------------------------------------------------------------------
test("main underpass: the monumental vestibule stair reaches the tunnel and the western portal", () => {
  // Descend the compact north-south flight from the hall, cross its north
  // landing into the tunnel, then climb the western stair to the forecourt.
  const path = traverse(
    [
      [3.2, -6.5],
      [3.2, -7.4],
      [3.2, -10.0],
      [3.2, -12.5],
      [3.2, -14.9],
      [0, -13.9],
      [-6.0, -13.9],
      [-22.6, -13.9],
      [-27.35, -13.9],
      [-28.1, -13.9],
    ],
    0,
  );
  assert.deepEqual(path.blocked, [], "Obstruction between the hall and the western portal");
  assert.ok(path.maxStep < 0.2, `Floor discontinuity ${path.maxStep}`);
  assert.ok(Math.abs(path.floor) < 0.05, `Western exit not at forecourt level (${path.floor})`);

  // And back up from the forecourt, to prove the descent is genuinely reversible.
  const back = traverse(
    [
      [-28.1, -13.9], [-27.35, -13.9], [-22.6, -13.9], [-6.0, -13.9], [0, -13.9],
      [3.2, -14.9], [3.2, -12.5], [3.2, -10.0], [3.2, -7.4], [3.2, -6.5],
    ],
    0,
  );
  assert.deepEqual(back.blocked, [], "Obstruction climbing back into the vestibule");
  assert.ok(back.maxStep < 0.2, `Ascent discontinuity ${back.maxStep}`);
  assert.ok(Math.abs(back.floor) < 0.05, `Vestibule not regained (${back.floor})`);
});

test("main underpass: the vestibule stair profile is continuous and correctly enclosed", () => {
  const vs = plan.VESTIBULE_STAIR;
  const midX = (vs.x0 + vs.x1) / 2;
  // 2.6 m clear width along the hall, 24 even risers, 4.2 m total fall.
  assert.ok(Math.abs(vs.x1 - vs.x0 - 2.6) < 0.01, "stair well is not 2.6 m wide");
  assert.equal(vs.steps, 24);
  const rise = (vs.yTop - vs.yBottom) / vs.steps;
  assert.ok(rise > 0.16 && rise < 0.19, `riser ${rise.toFixed(3)} m outside a historic public stair`);
  const going = (vs.topZ - vs.bottomZ) / vs.steps;
  assert.ok(going > 0.16 && going < 0.23, `going ${going.toFixed(3)} m outside a historic public stair`);

  // Floor elevation is continuous down the centre line and there is headroom
  // throughout the open shaft.
  let previous = 0;
  for (let z = vs.topZ; z >= vs.bottomZ; z -= 0.05) {
    const y = canfrancFloorHeight(midX, z, previous);
    assert.ok(Math.abs(y - previous) < 0.08, `discontinuity at z=${z.toFixed(2)}: ${y}`);
    assert.ok(plan.canfrancCeiling(midX, z, y) - y >= 2.1, `headroom fails at z=${z.toFixed(2)}`);
    previous = y;
  }
  assert.ok(Math.abs(previous - vs.yBottom) < 0.1, `flight does not reach the underpass floor (${previous})`);

  // The side cheeks and north return block the well; the south entry is open.
  for (const [x, z, label] of [
    [vs.x0 - 0.18, (vs.z0 + vs.z1) / 2, "west balustrade"],
    [vs.x1 + 0.18, (vs.z0 + vs.z1) / 2, "east balustrade"],
    [(vs.x0 + vs.x1) / 2, vs.z0 - 0.18, "north balustrade"],
  ]) {
    assert.ok(canfrancBlocked(x, z, 0.05, 0), `${label} does not block`);
  }
  assert.equal(canfrancBlocked(midX, vs.z1 + 0.08, 0.27, 0), false, "stair entry is blocked");
});

test("main underpass: eastern platform stair reaches the platform", () => {
  const path = traverse(
    [
      [0, -13.9],
      [11.2, -13.9],
      [11.2, -10.75],
      [11.2, -5.7],
      [11.2, -5.2],
    ],
    -4.2,
  );
  assert.deepEqual(path.blocked, [], "Obstruction on the eastern platform stair");
  assert.ok(path.maxStep < 0.2, `Floor discontinuity ${path.maxStep}`);
  assert.ok(Math.abs(path.floor - 0.3) < 0.05, `Platform exit wrong elevation (${path.floor})`);
});

test("northern underpass: baggage hall connects to the freight apron both ways", () => {
  const down = traverse(
    [
      [4.6, -61.4],
      [4.6, -63.0],
      [4.6, -67.8],
      [4.6, -69.0],
      [6.0, -68.0],
      [20.6, -68.0],
      [26.3, -68.0],
      [26.9, -68.0],
    ],
    0,
  );
  assert.deepEqual(down.blocked, [], "Obstruction descending the northern underpass");
  assert.ok(down.maxStep < 0.2, `Floor discontinuity ${down.maxStep}`);
  assert.ok(Math.abs(down.floor + 0.15) < 0.2, `Freight apron exit wrong elevation (${down.floor})`);

  const back = traverse(
    [
      [26.9, -68.0],
      [26.3, -68.0],
      [20.6, -68.0],
      [6.0, -68.0],
      [4.6, -69.0],
      [4.6, -67.8],
      [4.6, -63.0],
      [4.6, -62.0],
      [4.0, -61.0],
    ],
    -0.15,
  );
  assert.deepEqual(back.blocked, [], "Obstruction returning through the northern underpass");
  assert.ok(back.maxStep < 0.2, `Return floor discontinuity ${back.maxStep}`);
  assert.ok(Math.abs(back.floor) < 0.1, `Baggage hall not regained (${back.floor})`);
});

// ---------------------------------------------------------------------------
// 6. Headroom
// ---------------------------------------------------------------------------
test("headroom: reconstructed interiors keep at least 2.1 m above finished floor", () => {
  const samples = [
    [0, 0, 0.0, "vestibule"],
    [0, -42, 0.0, "customs hall"],
    [0, -85, 0.0, "waiting room"],
    [0, 57, 0.0, "dining room"],
    [0, 85, 0.0, "kitchen"],
    [0, -21, 0.0, "records room"],
    [0, -4.2, -4.2, "underpass"],
    [3.95, -11.0, -2.0, "vestibule stair"],
    [0, -14.95, -4.2, "vestibule stair landing"],
    [13, -68, -4.2, "northern underpass"],
    [0, 60, 6.0, "first floor"],
    [0, 60, 11.5, "attic"],
    [0, 0, -4.2, "underpass below hall"],
  ];
  for (const [x, z, y, label] of samples) {
    const clear = plan.canfrancCeiling(x, z, y) - y;
    assert.ok(clear >= 2.1, `${label}: headroom ${clear.toFixed(2)} m`);
  }
});

// ---------------------------------------------------------------------------
// 7. Coverage report data
// ---------------------------------------------------------------------------
test("coverage: every scheduled space carries an explicit level and access state", () => {
  const all = [...GROUND_ROOMS, ...FIRST_ROOMS, ...ATTIC_ROOMS];
  assert.ok(all.length >= 40, `Only ${all.length} spaces scheduled`);
  for (const room of all) {
    assert.ok(["ground", "first", "attic", "underpass"].includes(room.level), `${room.id}: bad level`);
    assert.equal(typeof room.accessible, "boolean", `${room.id}: no access state`);
  }
  const count = (level) => all.filter((r) => r.level === level).length;
  console.log(
    `[coverage] ground=${count("ground")} underpass=${count("underpass")} first=${count("first")} attic=${count("attic")} total=${all.length}`,
  );
});
