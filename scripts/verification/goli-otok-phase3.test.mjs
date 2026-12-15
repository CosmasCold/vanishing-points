import { register } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

register("./resolve-ts.mjs", import.meta.url);

const { COLLIDERS, ROADS, groundHeight } = await import(
  "../../components/case10/goliOtokLayout.ts"
);
const {
  P3_SECTIONS,
  buildPhase3Colliders,
  buildPhase3SectionGeometries,
} = await import("../../components/case10/goliOtokPhase3Architecture.ts");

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

test("Goli Otok P3: all roads remain unobstructed by Phase 3 architecture", () => {
  for (const r of ROADS) {
    for (let i = 1; i < r.points.length; i++) {
      const [ax, az] = r.points[i - 1];
      const [bx, bz] = r.points[i];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const hit = hitsCollider(x, z, groundHeight(x, z), 0.24);
        assert.equal(hit, null, `${r.id} blocked at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
  }
});

test("Goli Otok P3: harbour, Old Wire, prison gates, and quarry entrances are traversable", () => {
  // Harbour shed west entrance (16.5 -> 22, z=22)
  assert.equal(hitsCollider(16.5, 22, groundHeight(16.5, 22)), null);
  assert.equal(hitsCollider(22, 22, groundHeight(22, 22)), null);
  // Harbour cistern plinth collides
  assert.ok(hitsCollider(13.5, 24.5, groundHeight(13.5, 24.5), 0.2));

  // Main Prison Compound south gatehouse (x=268, z=-34) into central yard (268, -52)
  for (const z of [-30, -34, -40, -52]) {
    assert.equal(hitsCollider(268, z, groundHeight(268, z)), null, `compound gate clear at z=${z}`);
  }
  // Compound enclosure wall collides away from gate
  assert.ok(hitsCollider(245, -34, groundHeight(245, -34), 0.2));

  // Quarry cut-limestone faces collide
  assert.ok(hitsCollider(415, -80, groundHeight(415, -60), 0.2));
  assert.ok(hitsCollider(550, -135, groundHeight(525, -135), 0.2));
});

test("Goli Otok P3: material differentiation, streaming sections, and disposal", () => {
  assert.equal(P3_SECTIONS.length, 4);
  const ow = buildPhase3SectionGeometries("p3-old-wire-camp", groundHeight);
  assert.ok(ow.barrackTimber && ow.wireFence && ow.roughStone);
  assert.equal(ow.prisonMasonry, undefined, "Old Wire does not use 1956-88 prison masonry");

  const pr = buildPhase3SectionGeometries("p3-prison-compound", groundHeight);
  assert.ok(pr.prisonMasonry && pr.prisonConcrete);
  assert.equal(pr.barrackTimber, undefined, "Later prison does not mix Old Wire timber");

  const qr = buildPhase3SectionGeometries("p3-quarry-works", groundHeight);
  assert.ok(qr.cutLimestone && qr.quarryRubble && qr.quayStone);

  for (const sec of P3_SECTIONS) {
    const geos = buildPhase3SectionGeometries(sec.key, groundHeight);
    assert.ok(Object.keys(geos).length >= 2);
    for (const g of Object.values(geos)) g?.dispose();
  }
  assert.ok(buildPhase3Colliders(groundHeight).length >= 50);
});
