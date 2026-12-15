import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./resolve-ts.mjs", import.meta.url);

const {
  COLLIDERS,
  PADS,
  STREETS,
  groundHeight,
} = await import("../../components/case07/gediLayout.ts");
const {
  P4_BOXES,
  P4_CYLINDERS,
  P4_SECTIONS,
} = await import("../../components/case07/gediP4Fabric.ts");

function colliderBlocksPoint(x, z, radius = 0.25) {
  const gy = groundHeight(x, z);
  const footMinY = gy + 0.1;
  const footMaxY = gy + 1.65;
  return COLLIDERS.some(
    (c) =>
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ &&
      (c.maxY ?? Infinity) > footMinY &&
      (c.minY ?? -Infinity) < footMaxY,
  );
}

test("Gedi P4: six named houses and subsidiary mosques have unobstructed entrances", () => {
  const doorways = [
    ["Venetian Bead east entry", -82.5, 101.0],
    ["Venetian Bead south entry", -91.0, 106.7],
    ["Chinese Cash east entry", -82.5, 119.0],
    ["Iron Lamp east entry", -78.5, 89.2],
    ["Ivory Box east entry", -77.5, 77.0],
    ["Scissors south entry", -74.0, 68.3],
    ["Porcelain Bowl south entry", -90.0, 136.3],
    ["Mosque of the Long Conduit east court", -24.0, 77.5],
    ["Mosque Between the Walls east entry", 244.5, 207.0],
    ["Mosque of the Three Aisles east entry", 141.5, 224.0],
    ["Small Mosque south entry", 10.0, 301.8],
    ["Mosque of the Sarcophagi east entry", -93.5, 271.0],
  ];
  for (const [label, x, z] of doorways) {
    assert.equal(
      colliderBlocksPoint(x, z, 0.22),
      false,
      `${label} at (${x}, ${z}) should be unobstructed`,
    );
  }
});

test("Gedi P4: pillar tombs and well collars have solid colliders", () => {
  const solids = [
    ["Fluted Pillar shaft", -15.4, 132.0],
    ["Northern Palace Pillar shaft", -116.2, 98.0],
    ["Dated Tomb stele", 43.3, 65.0],
    ["Chinese Cash well", -93.5, 114.8],
    ["Scissors well", -87.2, 56.5],
    ["Mosque of Long Conduit well", -10.8, 81.0],
    ["Mosque Between the Walls well", 252.8, 204.5],
    ["Between-walls lane well", 201.0, 200.0],
  ];
  for (const [label, x, z] of solids) {
    assert.equal(
      colliderBlocksPoint(x, z, 0.2),
      true,
      `${label} at (${x}, ${z}) should be collided`,
    );
  }
});

test("Gedi P4: between-walls lane and central E-W street remain clear", () => {
  const bwLane = STREETS.find((s) => s.name === "East between-walls lane");
  assert.ok(bwLane);
  for (const [x, z] of bwLane.points) {
    assert.equal(
      colliderBlocksPoint(x, z, 0.3),
      false,
      `East between-walls lane point (${x}, ${z}) must stay clear`,
    );
  }
  for (const [x, z] of [
    [-114, 139],
    [-90, 140],
    [-30, 142],
  ]) {
    assert.equal(
      colliderBlocksPoint(x, z, 0.3),
      false,
      `Central E-W street (${x}, ${z}) must stay clear`,
    );
  }
});

test("Gedi P4: streaming sections, geometry, and First Great Mosque distinction", () => {
  assert.equal(P4_SECTIONS.length, 4);
  assert.ok(P4_BOXES.length > 100);
  assert.ok(P4_CYLINDERS.length >= 7); // mlc-well transferred to gediP5AWellDiscovery.ts
  const fgm = PADS.find((p) => p.id === "gedi-pad-first-great-mosque");
  const gm = PADS.find((p) => p.id === "gedi-pad-great-mosque");
  assert.ok(fgm && gm);
  assert.ok(Math.hypot(fgm.x - gm.x, fgm.z - gm.z) > 100);
});
