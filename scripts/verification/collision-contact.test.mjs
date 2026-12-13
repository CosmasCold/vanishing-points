import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const {
  terrainPositionBlocked,
  terrainCollisionContact,
  resolveTerrainMovement,
} = await import("../../components/shared/terrainCollision.ts");

const config = {
  bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
  colliders: [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1, minY: 0, maxY: 2 }],
  canOccupy: () => true,
};

test("horizontal wall blocks", () => {
  assert.equal(terrainPositionBlocked(0.5, 0.5, config, 0.32, 0, 1.95), true);
});

test("contact returns normal", () => {
  const c = terrainCollisionContact(0.5, 0.5, config, 0.32, 0, 1.95);
  assert.equal(c.blocked, true);
  assert.ok(c.normalX !== 0 || c.normalZ !== 0);
});

test("resolveTerrainMovement stops at wall", () => {
  const r = resolveTerrainMovement(-1, 0.5, 3, 0, config, 0.32, 0, 1.95, 0.2);
  assert.ok(r.x < 0.5);
  assert.equal(r.blockedX, true);
});

test("diagonal corner handling", () => {
  const r = resolveTerrainMovement(-1, -1, 3, 3, config, 0.32, 0, 1.95, 0.2);
  assert.equal(terrainPositionBlocked(r.x, r.z, config, 0.32, 0, 1.95), false);
  assert.ok(r.blockedX || r.blockedZ);
});

test("fast movement does not tunnel", () => {
  const r = resolveTerrainMovement(-5, 0.5, 10, 0, config, 0.32, 0, 1.95, 0.2);
  assert.ok(r.x < 0.5);
});
