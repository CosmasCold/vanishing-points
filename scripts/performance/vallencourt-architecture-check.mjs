/**
 * Vallencourt Estate — architectural blockout validator.
 *
 * Verifies the reconstructed plan against the Biltmore-derived brief before any visual work:
 * datum consistency, room tiling, doorway geometry, window-in-room, void/slab agreement,
 * stair landings and full connectivity from the arrival court.
 */
import assert from "node:assert/strict";
import {
  LEVELS,
  VALLENCOURT_ROOMS,
  VALLENCOURT_STAIRS,
  VALLENCOURT_VOIDS,
  FOOTPRINTS,
  rectContains,
} from "../../components/case08/vallencourtPlan.ts";
import {
  ROOMS_BY_LEVEL,
  VALLENCOURT_DOORS,
  VALLENCOURT_FABRIC,
  VALLENCOURT_SLABS,
  VALLENCOURT_WALL_SPECS,
  VALLENCOURT_WINDOWS,
} from "../../components/case08/vallencourtDerive.ts";

const failures = [];
const notes = [];

function fail(msg) {
  failures.push(msg);
}
function overlaps(a, b) {
  const ix = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const iz = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return ix > 0.02 && iz > 0.02 ? ix * iz : 0;
}
const levels = Object.keys(LEVELS);

/* 1 — rooms must not overlap on a level --------------------------------- */
for (const level of levels) {
  const rooms = ROOMS_BY_LEVEL[level];
  for (let i = 0; i < rooms.length; i++) {
    for (let k = i + 1; k < rooms.length; k++) {
      const area = overlaps(rooms[i].rect, rooms[k].rect);
      if (area > 0.05) {
        fail(`[overlap] ${level}: ${rooms[i].id} ∩ ${rooms[k].id} = ${area.toFixed(2)} m²`);
      }
    }
  }
}

/* 2 — ground..attic must tile the footprint exactly --------------------- */
for (const level of ["ground", "f2", "f3", "f4", "attic"]) {
  const rooms = ROOMS_BY_LEVEL[level];
  const area = rooms.reduce((s, r) => s + (r.rect[2] - r.rect[0]) * (r.rect[3] - r.rect[1]), 0);
  const voids = VALLENCOURT_VOIDS.filter(
    (v) => LEVELS[v.level].floorY < LEVELS[level].floorY && v.top > LEVELS[level].floorY + 0.01,
  );
  for (const foot of FOOTPRINTS) {
    let uncovered = 0;
    for (let x = foot[0] + 0.5; x < foot[2]; x += 1.0) {
      for (let z = foot[1] + 0.5; z < foot[3]; z += 1.0) {
        if (voids.some((v) => rectContains(v.rect, x, z))) continue;
        if (rooms.some((r) => rectContains(r.rect, x, z))) continue;
        uncovered++;
      }
    }
    if (uncovered > 0) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let x = foot[0] + 0.5; x < foot[2]; x += 1.0) {
        for (let z = foot[1] + 0.5; z < foot[3]; z += 1.0) {
          if (voids.some((v) => rectContains(v.rect, x, z))) continue;
          if (rooms.some((r) => rectContains(r.rect, x, z))) continue;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
        }
      }
      fail(`[coverage] ${level} wing ${foot.join(",")}: ${uncovered} m² unassigned near [${minX},${minZ}]–[${maxX},${maxZ}]`);
    }
  }
  notes.push(`${level}: ${rooms.length} rooms, ${area.toFixed(0)} m² floor area`);
}

/* 3 — doorways must sit on a real shared threshold --------------------- */
const roomIds = new Set(VALLENCOURT_FABRIC.map((r) => r.id));
for (const d of VALLENCOURT_DOORS) {
  if (!roomIds.has(d.a) || !roomIds.has(d.b)) {
    fail(`[door] ${d.id} references a missing room`);
    continue;
  }
  const a = ROOMS_BY_LEVEL[d.level].find((r) => r.id === d.a);
  const b = ROOMS_BY_LEVEL[d.level].find((r) => r.id === d.b);
  if (!a || !b) {
    fail(`[door] ${d.id} rooms are not on level ${d.level}`);
    continue;
  }
  const span = d.axis === "x" ? [b.rect[0], b.rect[2]] : [b.rect[1], b.rect[3]];
  if (d.at - d.width / 2 < span[0] - 0.05 || d.at + d.width / 2 > span[1] + 0.05) {
    fail(`[door] ${d.id} at ${d.at} escapes the shared wall ${span.join("..")}`);
  }
  if (d.height > LEVELS[d.level].clear - 0.05) {
    fail(`[door] ${d.id} height ${d.height} exceeds storey clear ${LEVELS[d.level].clear}`);
  }
}

const mainEntrance = VALLENCOURT_DOORS.find((d) => d.label === "Main entrance");
if (!mainEntrance || mainEntrance.height < 4 || mainEntrance.height > 5) {
  fail(`[brief] main entrance must be 4–5 m tall, got ${mainEntrance?.height}`);
}
const formal = VALLENCOURT_DOORS.filter((d) => d.formal);
const formalTall = formal.filter((d) => d.height >= 2.8 && d.height <= 3.5);
notes.push(`doors: ${VALLENCOURT_DOORS.length} (${formal.length} formal, ${formalTall.length} in the 2.8–3.5 m band)`);

const bedroomDoors = VALLENCOURT_DOORS.filter((d) => (d.level === "f3" || d.level === "f4") && !d.formal && d.width < 2);
if (bedroomDoors.some((d) => d.height < 2.3 || d.height > 2.7)) {
  fail(`[brief] ordinary bedroom doors must be 2.3–2.7 m, got ${[...new Set(bedroomDoors.map((d) => d.height))]}`);
}

/* 4 — windows belong to exterior walls of real rooms ------------------- */
for (const w of VALLENCOURT_WINDOWS) {
  const room = ROOMS_BY_LEVEL[w.level].find((r) => r.id === w.roomId);
  if (!room) {
    fail(`[window] ${w.id} has no owning room`);
    continue;
  }
  const span = w.axis === "x" ? [room.rect[0], room.rect[2]] : [room.rect[1], room.rect[3]];
  if (w.at - w.width / 2 < span[0] - 0.02 || w.at + w.width / 2 > span[1] + 0.02) {
    fail(`[window] ${w.id} falls outside room ${room.id}`);
  }
  if (w.sill <= room.floorY + 0.5 || w.head >= room.ceilingY - 0.1) {
    fail(`[window] ${w.id} sill/head ${w.sill.toFixed(2)}..${w.head.toFixed(2)} outside ${room.id} clear height`);
  }
}
notes.push(`windows: ${VALLENCOURT_WINDOWS.length} across ${new Set(VALLENCOURT_WINDOWS.map((w) => w.roomId)).size} rooms`);

/* 5 — no slab may cross a double-height volume ------------------------ */
for (const slab of VALLENCOURT_SLABS) {
  if (slab.id.startsWith("slab_landing")) continue; // half-landings live inside the well by design
  const y = slab.y;
  for (const v of VALLENCOURT_VOIDS) {
    if (!(LEVELS[v.level].floorY < y - 0.01 && v.top > y + 0.01)) continue;
    const overlap = overlaps(slab.rect, v.rect);
    if (overlap <= 0.05) continue;
    const holed = (slab.holes ?? []).some((h) => overlaps(h, v.rect) >= overlap - 0.1);
    if (!holed) fail(`[void] slab ${slab.id} at y=${y} crosses ${v.id}`);
  }
}

/* 6 — every stair lands on a floor at its own elevation ---------------- */
function slabAt(x, z, y) {
  return VALLENCOURT_SLABS.find(
    (s) =>
      rectContains(s.rect, x, z) &&
      Math.abs(s.y - y) < 0.2 &&
      !(s.holes ?? []).some((h) => rectContains(h, x, z)),
  );
}
for (const s of VALLENCOURT_STAIRS) {
  const lowPoint =
    s.axis === "z" ? [(s.rect[0] + s.rect[2]) / 2, s.rect[1]] : [s.rect[0], (s.rect[1] + s.rect[3]) / 2];
  const highPoint =
    s.axis === "z" ? [(s.rect[0] + s.rect[2]) / 2, s.rect[3]] : [s.rect[2], (s.rect[1] + s.rect[3]) / 2];
  // Probe the floor immediately *beyond* each end of the flight.
  const atLow = slabAt(lowPoint[0], lowPoint[1] - (s.axis === "z" ? 0.55 : 0), s.yLow) ||
    slabAt(lowPoint[0] - (s.axis === "x" ? 0.55 : 0), lowPoint[1], s.yLow);
  const atHigh = slabAt(highPoint[0], highPoint[1] + (s.axis === "z" ? 0.55 : 0), s.yHigh) ||
    slabAt(highPoint[0] + (s.axis === "x" ? 0.55 : 0), highPoint[1], s.yHigh);
  if (!atLow) fail(`[stair] ${s.id} foot at ${lowPoint.map((n) => n.toFixed(1))} y=${s.yLow} has no landing`);
  if (!atHigh) fail(`[stair] ${s.id} head at ${highPoint.map((n) => n.toFixed(1))} y=${s.yHigh} has no landing`);
}

/* 7 — connectivity from the forecourt --------------------------------- */
const nodeKey = (level, id) => `${level}:${id}`;
const graph = new Map();
function link(a, b) {
  if (!graph.has(a)) graph.set(a, new Set());
  if (!graph.has(b)) graph.set(b, new Set());
  graph.get(a).add(b);
  graph.get(b).add(a);
}
for (const d of VALLENCOURT_DOORS) {
  if (d.gatedBy) continue;
  link(nodeKey(d.level, d.a), nodeKey(d.level, d.b));
}
for (const s of VALLENCOURT_STAIRS) {
  if (s.gatedBy) continue;
  if (s.fromLevel === "grounds" || s.toLevel === "grounds") {
    // Outdoor stair: only the indoor end needs a room node.
    const indoor = s.fromLevel === "grounds" ? s.toLevel : s.fromLevel;
    const indoorEnd = s.fromLevel === "grounds" ? [s.rect[0], s.rect[3]] : [s.rect[2], s.rect[3]];
    const room = ROOMS_BY_LEVEL[indoor]?.find((r) => rectContains(r.rect, indoorEnd[0], indoorEnd[1]));
    if (room) link(nodeKey(indoor, room.id), nodeKey(indoor, room.id));
    continue;
  }
  const from = ROOMS_BY_LEVEL[s.fromLevel]?.find((r) => rectContains(r.rect, (s.rect[0] + s.rect[2]) / 2, (s.rect[1] + s.rect[3]) / 2));
  const to = ROOMS_BY_LEVEL[s.toLevel]?.find((r) => rectContains(r.rect, (s.rect[0] + s.rect[2]) / 2, (s.rect[1] + s.rect[3]) / 2));
  if (!from || !to) {
    fail(`[stair] ${s.id} does not sit inside rooms on ${s.fromLevel}/${s.toLevel}`);
    continue;
  }
  link(nodeKey(s.fromLevel, from.id), nodeKey(s.toLevel, to.id));
}
const start = nodeKey("ground", "entrance_hall");
const seen = new Set([start]);
const queue = [start];
while (queue.length) {
  const cur = queue.shift();
  for (const n of graph.get(cur) ?? []) {
    if (seen.has(n)) continue;
    seen.add(n);
    queue.push(n);
  }
}
const unreachable = VALLENCOURT_ROOMS.filter(
  (r) => r.level !== "grounds" && r.category !== "exterior" && !r.secret && !seen.has(nodeKey(r.level, r.id)),
);
if (unreachable.length) {
  fail(`[connectivity] unreachable: ${unreachable.map((r) => `${r.level}/${r.id}`).join(", ")}`);
}

// Second pass with every concealed panel open: nothing may stay orphaned.
for (const d of VALLENCOURT_DOORS) link(nodeKey(d.level, d.a), nodeKey(d.level, d.b));
for (const s of VALLENCOURT_STAIRS) {
  const from = ROOMS_BY_LEVEL[s.fromLevel]?.find((r) => rectContains(r.rect, (s.rect[0] + s.rect[2]) / 2, (s.rect[1] + s.rect[3]) / 2));
  const to = ROOMS_BY_LEVEL[s.toLevel]?.find((r) => rectContains(r.rect, (s.rect[0] + s.rect[2]) / 2, (s.rect[1] + s.rect[3]) / 2));
  if (from && to) link(nodeKey(s.fromLevel, from.id), nodeKey(s.toLevel, to.id));
}
const seenOpen = new Set([start]);
const queueOpen = [start];
while (queueOpen.length) {
  const cur = queueOpen.shift();
  for (const n of graph.get(cur) ?? []) {
    if (seenOpen.has(n)) continue;
    seenOpen.add(n);
    queueOpen.push(n);
  }
}
const orphaned = VALLENCOURT_ROOMS.filter(
  (r) => r.level !== "grounds" && r.category !== "exterior" && !seenOpen.has(nodeKey(r.level, r.id)),
);
if (orphaned.length) {
  fail(`[connectivity] orphaned even with all secrets open: ${orphaned.map((r) => `${r.level}/${r.id}`).join(", ")}`);
}
notes.push(`reachable without secrets: ${seen.size} nodes; with all secrets: ${seenOpen.size} nodes`);

/* 8 — scale brief ------------------------------------------------------ */
const g = LEVELS.ground;
if (g.clear < 5 || g.clear > 6.2) fail(`[brief] ground clear ceiling ${g.clear} outside 5–6 m (with trabeated clear)`);
if (LEVELS.f2.clear < 3.8 || LEVELS.f2.clear > 4.5) fail(`[brief] family ceiling ${LEVELS.f2.clear}`);
if (LEVELS.f3.clear < 3.2 || LEVELS.f3.clear > 4) fail(`[brief] guest ceiling ${LEVELS.f3.clear}`);
if (LEVELS.f4.clear < 2.7 || LEVELS.f4.clear > 3.2) fail(`[brief] servant ceiling ${LEVELS.f4.clear}`);
const banquet = VALLENCOURT_ROOMS.find((r) => r.id === "banquet_hall");
if (!banquet) fail("[brief] missing banquet hall");
else {
  const w = banquet.rect[2] - banquet.rect[0];
  const l = banquet.rect[3] - banquet.rect[1];
  const h = banquet.ceilingY - banquet.floorY;
  if (Math.abs(w - 12.8) > 0.6 || Math.abs(l - 21.95) > 0.6 || Math.abs(h - 21.34) > 0.6) {
    fail(`[brief] banquet hall ${w}×${l}×${h} diverges from Biltmore 12.8×21.95×21.34`);
  }
  notes.push(`banquet hall: ${w.toFixed(1)} × ${l.toFixed(1)} × ${h.toFixed(2)} m`);
}
const library = VALLENCOURT_ROOMS.find((r) => r.id === "library");
if (library) {
  const lh = library.ceilingY - library.floorY;
  if (lh < 7.6 || lh > 9) fail(`[brief] library height ${lh} should be about 8.2 m (two-storey)`);
}
const tapestry = VALLENCOURT_FABRIC.find((r) => r.id === "tapestry_gallery");
if (tapestry) {
  const len = Math.max(tapestry.rect[2] - tapestry.rect[0], tapestry.rect[3] - tapestry.rect[1]);
  if (Math.abs(len - 27.43) > 1.6) fail(`[brief] tapestry gallery ${len} m vs 27.4 m (90 ft)`);
}

const totalArea = VALLENCOURT_FABRIC.reduce(
  (s, r) => s + (r.rect[2] - r.rect[0]) * (r.rect[3] - r.rect[1]),
  0,
);
notes.push(`fabric: ${VALLENCOURT_FABRIC.length} volumes, ${totalArea.toFixed(0)} m² gross`);
notes.push(`walls: ${VALLENCOURT_WALL_SPECS.length} runs (${VALLENCOURT_WALL_SPECS.filter((w) => w.exterior).length} exterior)`);
notes.push(`slabs: ${VALLENCOURT_SLABS.length}, stairs: ${VALLENCOURT_STAIRS.length}`);

console.log(notes.join("\n"));
if (failures.length) {
  console.error(`\n${failures.length} ARCHITECTURAL FAILURE(S):`);
  for (const f of failures.slice(0, 60)) console.error(" - " + f);
  if (failures.length > 60) console.error(` ... and ${failures.length - 60} more`);
  process.exit(1);
}
assert.ok(true);
console.log("\nARCHITECTURAL BLOCKOUT: PASS");
