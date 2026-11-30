import test from "node:test";
import assert from "node:assert/strict";
import {
  LEVELS,
  SECRET_INTERACTABLES,
  VALLENCOURT_LOCOMOTION,
  VALLENCOURT_SPAWN,
  VALLENCOURT_STAIRS,
  resolveVallencourtCollision,
  vallencourtFloorHeight,
  vallencourtRoomAt,
} from "../../components/case08/vallencourtLayout.ts";
import {
  VALLENCOURT_DOORS,
  VALLENCOURT_FABRIC,
} from "../../components/case08/vallencourtDerive.ts";

const ALL_SECRETS = new Set(SECRET_INTERACTABLES.map((s) => s.id));
const NO_SECRETS = new Set();
const ROOM = new Map(VALLENCOURT_FABRIC.map((r) => [r.id, r]));

function walk(points, startY, openSecrets = ALL_SECRETS, label = "") {
  let y = startY;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(len / 0.25));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const nx = x0 + (x1 - x0) * t;
      const nz = z0 + (z1 - z0) * t;
      const [rx, rz] = resolveVallencourtCollision(
        nx,
        nz,
        VALLENCOURT_LOCOMOTION.radius,
        y,
        openSecrets,
      );
      const drift = Math.hypot(rx - nx, rz - nz);
      assert.ok(
        drift < 0.1,
        `${label} collision blocked segment ${i} at (${nx.toFixed(2)}, ${nz.toFixed(2)}, y=${y.toFixed(2)}) -> (${rx.toFixed(2)}, ${rz.toFixed(2)})`,
      );
      const nextY = vallencourtFloorHeight(rx, rz, y, openSecrets);
      assert.ok(
        Math.abs(nextY - y) < VALLENCOURT_LOCOMOTION.maxStep,
        `${label} step too steep at (${rx.toFixed(2)}, ${rz.toFixed(2)}): ${y.toFixed(2)} -> ${nextY.toFixed(2)}`,
      );
      y = nextY;
    }
  }
  return y;
}

test("every derived doorway passes the runtime collider and keeps the floor continuous", () => {
  let checked = 0;
  const lockedFailures = [];
  const openFailures = [];
  for (const d of VALLENCOURT_DOORS) {
    const floorY = LEVELS[d.level]?.floorY;
    if (floorY === undefined) continue;
    const p = d.axis === "x" ? [d.at, d.pos] : [d.pos, d.at];
    const a = d.axis === "x" ? [p[0], p[1] - 0.42] : [p[0] - 0.42, p[1]];
    const b = d.axis === "x" ? [p[0], p[1] + 0.42] : [p[0] + 0.42, p[1]];
    try {
      const y = walk([a, b], floorY, ALL_SECRETS, `door ${d.id}`);
      if (d.level !== "grounds" && Math.abs(y - floorY) >= 0.35) {
        openFailures.push(`${d.id}: floor ${floorY} -> ${y.toFixed(2)}`);
      }
    } catch (err) {
      openFailures.push(err.message);
    }
    if (!d.gatedBy) {
      try {
        walk([a, b], floorY, NO_SECRETS, `door ${d.id}`);
      } catch (err) {
        lockedFailures.push(err.message);
      }
    }
    checked++;
  }
  assert.ok(checked > 200, `expected the derived plan to expose >200 doors, found ${checked}`);
  assert.deepEqual(openFailures, []);
  assert.deepEqual(lockedFailures.slice(0, 6), []);
});

test("spawn, gatehouse, avenue, forecourt and the main entrance axis are walkable", () => {
  const spawnY = vallencourtFloorHeight(VALLENCOURT_SPAWN.position[0], VALLENCOURT_SPAWN.position[2], 0);
  assert.ok(Math.abs(spawnY) < 0.05, `spawn floor should be parkland, got ${spawnY}`);
  // The forecourt fountain sits on the axis; drivers and walkers pass either side of the basin.
  const y = walk(
    [
      [4, 108],
      [4, 70],
      [4, 62.5],
      [4, 46],
      [13.0, 44],
      [13.0, 34],
      [8.0, 30],
      [4, 27],
      [4, 24],
      [4, 18],
      [4, 14],
    ],
    0,
    ALL_SECRETS,
    "arrival",
  );
  assert.ok(Math.abs(y - LEVELS.ground.floorY) < 0.05, `entrance hall floor should be ${LEVELS.ground.floorY}, got ${y}`);
});

test("every staircase connects its two datums with a continuous walkable surface", () => {
  const failures = [];
  for (const s of VALLENCOURT_STAIRS) {
    if (s.fromLevel === "grounds" || s.toLevel === "grounds") continue;
    const alongZ = s.axis === "z";
    const cx = (s.rect[0] + s.rect[2]) / 2;
    const cz = (s.rect[1] + s.rect[3]) / 2;
    // The ramp is linear from rect min (yLow) to rect max (yHigh); walk it from its own base.
    const point = (t) =>
      alongZ
        ? [cx, s.rect[1] + (s.rect[3] - s.rect[1]) * t]
        : [s.rect[0] + (s.rect[2] - s.rect[0]) * t, cz];
    try {
      const y = walk([point(0.02), point(0.98)], s.yLow, ALL_SECRETS, `stair ${s.id}`);
      if (Math.abs(y - s.yHigh) >= 0.5) failures.push(`${s.id}: reached ${y.toFixed(2)} of ${s.yHigh}`);
    } catch (err) {
      failures.push(`${s.id}: ${err.message}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("each principal room reports its own level from its centre", () => {
  const heroes = [
    "entrance_hall",
    "grand_stair_hall",
    "banquet_hall",
    "library",
    "winter_garden",
    "music_room",
    "long_gallery_f2",
    "servants_hall",
    "pool_hall",
    "bowling_alley",
    "boiler_room",
    "b2_archive",
    "b2_crypt",
    "state_bedroom",
    "tapestry_gallery",
    "oak_sitting_room",
    "sealed_nursery",
    "attic_main",
  ];
  for (const id of heroes) {
    const room = ROOM.get(id);
    assert.ok(room, `missing principal room ${id}`);
    const cx = (room.rect[0] + room.rect[2]) / 2;
    const cz = (room.rect[1] + room.rect[3]) / 2;
    const probeY = LEVELS[room.level].floorY + 1.2;
    const hit = vallencourtRoomAt(cx, probeY, cz);
    assert.ok(hit, `${id} centre (${cx}, ${cz}) resolves to no room`);
    assert.equal(hit.id, id, `${id} centre resolves to ${hit.id}`);
    const floor = vallencourtFloorHeight(cx, cz, LEVELS[room.level].floorY + 0.05, ALL_SECRETS);
    assert.ok(
      Math.abs(floor - LEVELS[room.level].floorY) < 0.06,
      `${id} floor should be ${LEVELS[room.level].floorY}, got ${floor}`,
    );
  }
});

test("banquet hall volume matches the Biltmore benchmark", () => {
  const room = ROOM.get("banquet_hall");
  const width = room.rect[2] - room.rect[0];
  const length = room.rect[3] - room.rect[1];
  assert.ok(Math.abs(width - 12.8) < 0.35, `width ${width}`);
  assert.ok(Math.abs(length - 21.95) < 0.6, `length ${length}`);
  const height = (room.ceilingY ?? 0) - room.floorY;
  assert.ok(Math.abs(height - 21.34) < 0.3, `height ${height}`);
});

test("no upper slab crosses a monumental double-height volume", () => {
  // Stair wells and their landings are exempt: a switchback flight legitimately passes a landing
  // inside the stair hall's volume.
  const isStairSpace = (id) => /stair|landing/.test(id);
  const failures = [];
  for (const room of VALLENCOURT_FABRIC) {
    const top = room.ceilingY ?? 0;
    if (top - room.floorY < 8) continue;
    if (isStairSpace(room.id)) continue;
    for (const other of VALLENCOURT_FABRIC) {
      if (other.level === room.level) continue;
      if (isStairSpace(other.id)) continue;
      if (other.floorY <= room.floorY || other.floorY >= top) continue;
      const overlaps =
        other.rect[0] < room.rect[2] &&
        other.rect[2] > room.rect[0] &&
        other.rect[1] < room.rect[3] &&
        other.rect[3] > room.rect[1];
      if (overlaps) failures.push(`${other.id} (${other.level}) crosses the volume of ${room.id}`);
    }
  }
  assert.deepEqual(failures, []);
});
