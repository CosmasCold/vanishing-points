import { register } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

register("./resolve-ts.mjs", import.meta.url);

const { COLLIDERS, groundHeight } = await import(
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

function pathClear(x0, z0, x1, z1, steps = 12) {
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const hit = hitsCollider(x, z, groundHeight(x, z), 0.24);
    if (hit) return { clear: false, x, z, hit };
  }
  return { clear: true };
}

test("Goli Otok P4: Old Wire Barrack 1 & 2 are enterable and through-traversable", () => {
  // Barrack 1 (112, -48): east entrance -> interior -> partition doorway -> south exit
  assert.equal(pathClear(118, -48, 112, -48).clear, true);
  assert.equal(pathClear(112, -48, 112, -38).clear, true);
  // Window sill on Barrack 1 west wall collides
  assert.ok(hitsCollider(107.75, -52.48, groundHeight(112, -48), 0.2));

  // Barrack 2 (139, -52): west entrance -> interior -> partition doorway -> south exit
  assert.equal(pathClear(133, -52, 139, -52).clear, true);
  assert.equal(pathClear(139, -52, 139, -43).clear, true);
});

test("Goli Otok P4: Main Penal Block interior corridor and cell bays are traversable", () => {
  // South entrance -> corridor -> west/east corridor -> central cell bay
  assert.equal(pathClear(268, -56, 268, -62).clear, true);
  assert.equal(pathClear(253, -62, 283, -62).clear, true);
  assert.equal(pathClear(268, -62, 268, -64.8).clear, true);
  // Dividing partition between cells collides
  assert.ok(hitsCollider(264, -64.7, groundHeight(268, -62), 0.2));
});

test("Goli Otok P4: Workshop Hall, Administrative Building, and Harbour Shed interiors", () => {
  // Workshop (244, 62): N loading door -> interior -> S exit, plus E door toward Admin
  assert.equal(pathClear(244, 55, 244, 69).clear, true);
  assert.equal(pathClear(244, 62, 259, 62).clear, true);
  // Workshop structural column collides
  assert.ok(hitsCollider(239, 59.5, groundHeight(244, 62), 0.2));

  // Admin (265, 72): W door -> reception -> NE & SE office rooms
  assert.equal(pathClear(255, 72, 260.5, 72).clear, true);
  assert.equal(pathClear(260.5, 69, 268, 69).clear, true);
  assert.equal(pathClear(260.5, 75, 268, 75).clear, true);
  // Internal E-W partition between NE and SE rooms collides
  assert.ok(hitsCollider(268, 72, groundHeight(265, 72), 0.2));

  // Harbour Shed (22, 22)
  assert.equal(pathClear(15, 22, 22, 22).clear, true);
});

test("Goli Otok P4: all enterable interiors sit inside their streaming section bounds", () => {
  const interiors = [
    { key: "p3-harbour-works", x: 22, z: 22 },
    { key: "p3-old-wire-camp", x: 112, z: -48 },
    { key: "p3-old-wire-camp", x: 139, z: -52 },
    { key: "p3-prison-compound", x: 268, z: -62 },
    { key: "p3-prison-compound", x: 244, z: 62 },
    { key: "p3-prison-compound", x: 265, z: 72 },
  ];
  for (const b of interiors) {
    const sec = P3_SECTIONS.find((s) => s.key === b.key);
    assert.ok(sec);
    assert.ok(
      b.x >= sec.bounds.minX &&
        b.x <= sec.bounds.maxX &&
        b.z >= sec.bounds.minZ &&
        b.z <= sec.bounds.maxZ,
    );
  }
  const ow = buildPhase3SectionGeometries("p3-old-wire-camp", groundHeight);
  assert.ok(ow.barrackFloor);
  for (const g of Object.values(ow)) g?.dispose();
  assert.ok(buildPhase3Colliders(groundHeight).length > 170);
});
