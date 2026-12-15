import { register } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

register("./resolve-ts.mjs", import.meta.url);

const {
  COLLIDERS,
  PADS,
  QUAY_HEIGHT,
  ROADS,
  SPAWN,
  WALK_BOUNDS,
  coastlineX,
  groundHeight,
} = await import("../../components/case10/goliOtokLayout.ts");

function hitsCollider(x, z, feetY, radius = 0.25) {
  for (const c of COLLIDERS) {
    if (c.maxY <= feetY + 0.35) continue;
    if (c.minY >= feetY + 1.8) continue;
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return c;
    }
  }
  return null;
}

test("Goli Otok P2: coastline, quay datum, and karst elevation progression", () => {
  assert.ok(coastlineX(0) > 10, "Tatinja Cove indents inland near z=0");
  assert.ok(coastlineX(-145) < -65, "north headland projects west");
  assert.ok(coastlineX(125) < -60, "south headland projects west");

  const quayY = groundHeight(SPAWN.x, SPAWN.z);
  assert.ok(Math.abs(quayY - QUAY_HEIGHT) < 0.2, "spawn sits on Tatinja quay");

  const lowerQuarryY = groundHeight(415, -60);
  const upperQuarryY = groundHeight(525, -135);
  assert.ok(lowerQuarryY > 30, "lower quarry sits above 30 m");
  assert.ok(upperQuarryY > lowerQuarryY + 10, "upper quarry rises above lower quarry");

  // Tile seam continuity at x=0, 512 and z=0, 512
  for (const x of [0, 512]) {
    assert.ok(
      Math.abs(groundHeight(x - 0.01, 0) - groundHeight(x + 0.01, 0)) < 0.05,
    );
  }
  assert.equal(WALK_BOUNDS.maxX - WALK_BOUNDS.minX, 900);
  assert.equal(WALK_BOUNDS.maxZ - WALK_BOUNDS.minZ, 700);
});

test("Goli Otok P2: harbour-to-quarry road spine is unobstructed", () => {
  const spine = ROADS.find((r) => r.id === "road-harbour-quarry-spine");
  assert.ok(spine && spine.points.length >= 10);
  for (let i = 1; i < spine.points.length; i++) {
    const [ax, az] = spine.points[i - 1];
    const [bx, bz] = spine.points[i];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const hit = hitsCollider(x, z, groundHeight(x, z), 0.25);
      assert.equal(hit, null, `road spine blocked at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
});

test("Goli Otok P2: 1949-1956 and 1956-1988 pads are explicitly separated", () => {
  const early = PADS.filter((p) => p.period === "1949-1956");
  const later = PADS.filter((p) => p.period === "1956-1988");
  assert.ok(early.length >= 3, "1949-1956 Stara žica pads reserved");
  assert.ok(later.length >= 4, "1956-1988 prison/quarry pads reserved");

  for (const a of early) {
    for (const b of later) {
      const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
      const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
      assert.equal(
        overlapX && overlapZ,
        false,
        `${a.id} (${a.period}) must not overlap ${b.id} (${b.period})`,
      );
    }
  }
});

test("Goli Otok P2: harbour, boulder, and cairn colliders exist", () => {
  assert.ok(COLLIDERS.length >= 18);
  assert.ok(hitsCollider(-12, -10.5, QUAY_HEIGHT, 0.2), "quay bollard collides");
  assert.ok(hitsCollider(18, -36, groundHeight(18, -36), 0.2), "karst boulder collides");
});
