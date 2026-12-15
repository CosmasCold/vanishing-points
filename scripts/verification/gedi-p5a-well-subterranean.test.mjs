import { register } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

register("./resolve-ts.mjs", import.meta.url);

const {
  COLLIDERS,
  COLLIDERS_WELL_OPEN,
  LONG_CONDUIT_CLIMB,
  groundHeight,
  surfaceGroundHeight,
} = await import("../../components/case07/gediLayout.ts");
const {
  LONG_CONDUIT_WELL,
  P5A_SECTIONS,
  buildP5AColliders,
  buildP5ASectionGeometries,
  isInsideSubterraneanFootprint,
} = await import("../../components/case07/gediP5AWellDiscovery.ts");
const { ladderDecision } = await import(
  "../../lib/physics/traversalStandard.ts"
);
const { useGameStore } = await import("../../stores/gameStore.ts");

function hitsCollider(colliders, x, z, feetY, radius = 0.25) {
  for (const c of colliders) {
    if (c.maxY <= feetY + 0.35) continue;
    if (c.minY >= feetY + 1.85) continue;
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

test("Gedi P5A: closed well prevents entry and open cover shifts collider aside", () => {
  const sy = surfaceGroundHeight(LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z);
  const closedHit = hitsCollider(
    COLLIDERS,
    LONG_CONDUIT_WELL.x,
    LONG_CONDUIT_WELL.z,
    sy,
    0.25,
  );
  assert.ok(closedHit, "closed well cover blocks center of well");

  const openHit = hitsCollider(
    COLLIDERS_WELL_OPEN,
    LONG_CONDUIT_WELL.x,
    LONG_CONDUIT_WELL.z,
    sy,
    0.25,
  );
  assert.equal(openHit, null, "open well leaves center of shaft clear");

  // Open cover collider rests south-east of the rim
  const coverRestingHit = hitsCollider(
    COLLIDERS_WELL_OPEN,
    LONG_CONDUIT_WELL.x,
    LONG_CONDUIT_WELL.z + 2.4,
    sy,
    0.25,
  );
  assert.ok(coverRestingHit, "slid cover has solid collider in open position");
});

test("Gedi P5A: cover interaction state persists in gameStore", () => {
  useGameStore.setState({ archiveRefsRevealed: [] });
  assert.equal(
    useGameStore.getState().archiveRefsRevealed.includes("GEDI-MLC-WELL-OPEN"),
    false,
  );
  useGameStore.getState().revealArchiveReferences(["GEDI-MLC-WELL-OPEN"]);
  assert.equal(
    useGameStore.getState().archiveRefsRevealed.includes("GEDI-MLC-WELL-OPEN"),
    true,
  );
});

test("Gedi P5A: shaft climb standard, surface-to-underground continuity, and return", () => {
  const sy = surfaceGroundHeight(LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z);
  const verdict = ladderDecision({
    height: Math.abs(LONG_CONDUIT_CLIMB.topY - LONG_CONDUIT_CLIMB.baseY),
    suitability: 0.8,
    distance: 0,
  });
  assert.equal(verdict.ok, true, "shaft climb passes shared ladderDecision");
  assert.ok(
    Math.hypot(
      LONG_CONDUIT_CLIMB.exit.x - LONG_CONDUIT_CLIMB.x,
      LONG_CONDUIT_CLIMB.exit.z - LONG_CONDUIT_CLIMB.z,
    ) < 1.9,
    "top exit is within climb attach radius",
  );
  assert.equal(
    hitsCollider(
      COLLIDERS_WELL_OPEN,
      LONG_CONDUIT_CLIMB.exit.x,
      LONG_CONDUIT_CLIMB.exit.z,
      sy,
    ),
    null,
    "surface exit beside open well is unobstructed",
  );

  // Surface vs underground floor continuity
  const subY = groundHeight(4.0, 81.0, LONG_CONDUIT_CLIMB.baseY);
  assert.ok(subY < sy - 7.5, "subterranean floor resolves ~8.4 m below surface");
  const surfY = groundHeight(LONG_CONDUIT_CLIMB.exit.x, LONG_CONDUIT_CLIMB.exit.z, sy);
  assert.ok(Math.abs(surfY - sy) < 0.25, "return to exit resolves surface floor");
});

test("Gedi P5A: subterranean passage, chamber traversal, and collision", () => {
  const subY = LONG_CONDUIT_CLIMB.baseY;
  // Walkable route from shaft base (-10.8, 81) -> passage (-5, 81) -> chamber (0, 81) -> (6.5, 81)
  for (const x of [-10.8, -8.5, -6.0, -3.0, 0.0, 3.5, 6.2]) {
    assert.equal(
      hitsCollider(COLLIDERS_WELL_OPEN, x, 81.0, subY, 0.25),
      null,
      `subterranean route clear at x=${x}`,
    );
  }
  // Chamber piers, plinth, and perimeter walls must collide
  assert.ok(hitsCollider(COLLIDERS_WELL_OPEN, 1.8, 77.6, subY, 0.2), "NW pier collides");
  assert.ok(hitsCollider(COLLIDERS_WELL_OPEN, 7.8, 81.0, subY, 0.2), "cut-coral plinth collides");
  assert.ok(hitsCollider(COLLIDERS_WELL_OPEN, 4.0, 74.6, subY, 0.2), "north chamber wall collides");
  assert.ok(buildP5AColliders(surfaceGroundHeight).length >= 16);
});

test("Gedi P5A: streaming section covers subterranean footprint and disposes cleanly", () => {
  assert.equal(P5A_SECTIONS.length, 1);
  const sec = P5A_SECTIONS[0];
  for (let x = -12; x <= 10; x += 2) {
    for (let z = 75; z <= 87; z += 3) {
      if (!isInsideSubterraneanFootprint(x, z)) continue;
      assert.ok(
        x >= sec.bounds.minX &&
          x <= sec.bounds.maxX &&
          z >= sec.bounds.minZ &&
          z <= sec.bounds.maxZ,
        `underground (${x}, ${z}) stays inside streaming bounds`,
      );
    }
  }
  const geos = buildP5ASectionGeometries(sec.key, surfaceGroundHeight);
  assert.ok(Object.keys(geos).length >= 4);
  for (const g of Object.values(geos)) g?.dispose();
});
