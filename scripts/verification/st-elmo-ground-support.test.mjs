/**
 * Regression checks for St Elmo's honest ground support.
 *
 * The camera used to report every point as solid ground. These checks cover the
 * authored surfaces the player can actually stand on — the primary ground, its
 * slopes, stairs and structural floors, the low coastal rock apron — and the
 * places that hold nobody up: gaps, unsupported ledges, the world outside the
 * authored bounds, and the Pacific.
 *
 * Run with: node --test scripts/verification/st-elmo-ground-support.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import * as THREE from "three";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const {
  ST_ELMO_GROUND_BOUNDS,
  ST_ELMO_WATER_SURFACE_Y,
  classifyStElmoInlandSlope,
  createStElmoCoastalApronSampler,
  resolveStElmoSupport,
  stElmoGroundEdgeZ,
  stElmoGroundHeight,
  stElmoGroundSurfaceAt,
} = await import("../../lib/case01/stElmoGroundSupport.ts");
const { getTraversalStandard } = await import("../../lib/physics/traversalStandard.ts");
const { AdvancedLocomotionController } = await import(
  "../../components/shared/AdvancedLocomotion.ts"
);

/** No rock seaward of the ground edge: that band is water. */
const noApron = { heightAt: () => null, toeZAt: () => ST_ELMO_GROUND_BOUNDS.maxZ };

/** A rock apron at a known height that ends at its measured toe. */
const shelfAt = (height, toeZ = 30) => ({
  heightAt: (_x, z) => (z <= toeZ ? height : null),
  toeZAt: () => toeZ,
});

const exterior = (x, z, extra = {}) =>
  resolveStElmoSupport({ x, z, isInterior: false, apron: noApron, ...extra });

test("supported ground reports the authored terrain surface", () => {
  for (const [x, z] of [
    [0, -29.5],
    [-18, 5],
    [13, -60],
    [42, -100],
  ]) {
    const support = exterior(x, z);
    assert.equal(support.solid, true, `(${x}, ${z}) reports no support inland`);
    assert.equal(support.zone, "inland");
    assert.ok(Math.abs(support.height - stElmoGroundHeight(x, z)) < 1e-6);
  }
});

test("absence of authored geometry is not support", () => {
  for (const [x, z] of [
    [ST_ELMO_GROUND_BOUNDS.maxX + 9, 0],
    [0, ST_ELMO_GROUND_BOUNDS.minZ - 45],
  ]) {
    const support = exterior(x, z);
    assert.equal(support.solid, false, `(${x}, ${z}) outside the world claims a floor`);
    assert.equal(support.zone, "out-of-bounds");
  }

  // A seaward point with no apron mesh: a genuine gap, not a floor.
  const beyondCut = stElmoGroundEdgeZ(0) + 0.6;
  const gap = exterior(0, beyondCut);
  assert.equal(gap.solid, false, "a void past the ground cut reports a floor");
  assert.equal(gap.zone, "water");
});

test("stairs and structural floors are support, and keep their own elevation", () => {
  const stairs = exterior(0, 0, { floor: { height: 0.34, stair: true } });
  assert.equal(stairs.solid, true);
  assert.equal(stairs.zone, "stairs");
  assert.equal(stairs.height, 0.34);

  const deck = exterior(0, 0, { floor: { height: 3.1, stair: false } });
  assert.equal(deck.solid, true);
  assert.equal(deck.zone, "floor");
  assert.equal(deck.height, 3.1);

  // A structural deck over the water still holds the investigator up.
  const jetty = exterior(0, 40, { floor: { height: 0.2, stair: false } });
  assert.equal(jetty.solid, true);
  assert.equal(jetty.zone, "floor");
});

test("slopes follow the shared standard, never a per-case angle", () => {
  const S = getTraversalStandard();
  assert.deepEqual(classifyStElmoInlandSlope(0), { zone: "inland", solid: true });
  assert.deepEqual(classifyStElmoInlandSlope(S.slope.walkableRad * 0.6), {
    zone: "inland",
    solid: true,
  });
  const steep = classifyStElmoInlandSlope((S.slope.walkableRad + S.slope.maxStandingRad) / 2);
  assert.equal(steep.zone, "slope", "steep footing is reported as a slope");
  assert.equal(steep.solid, true, "a steep slope still supports before its absolute limit");
  const beyond = classifyStElmoInlandSlope(S.slope.maxStandingRad + 0.05);
  assert.equal(beyond.zone, "slope");
  assert.equal(beyond.solid, false, "beyond the standard's standable angle there is no support");
});

test("the coastal rock apron supports the body up to its measured toe", () => {
  const cut = stElmoGroundEdgeZ(4);
  const rocks = exterior(4, cut + 1.5, { apron: shelfAt(-0.45) });
  assert.equal(rocks.solid, true, "the rendered rock apron holds the body");
  assert.equal(rocks.zone, "coastal-rock");
  assert.equal(rocks.height, -0.45);

  const surface = stElmoGroundSurfaceAt(4, cut + 1.5, shelfAt(-0.45));
  assert.equal(surface.zone, "coastal-rock");
  assert.ok(surface.solid);
});

test("unsupported ledges and the water boundary hold nobody up", () => {
  // Within the seaward movement fence, the apron stops at its measured toe and
  // the Pacific begins: no support, and the water surface is the fall's end.
  const beyondToe = exterior(0, 17.5, { apron: shelfAt(-5.74, 17) });
  assert.equal(beyondToe.solid, false, "the Pacific reports a floor");
  assert.equal(beyondToe.zone, "water");
  assert.equal(beyondToe.height, ST_ELMO_WATER_SURFACE_Y);
  assert.ok(ST_ELMO_WATER_SURFACE_Y < 0);

  // Standing right at the rock lip is still supported; half a metre further is not.
  const lipZ = stElmoGroundEdgeZ(-12) + 0.4;
  assert.equal(exterior(-12, lipZ, { apron: shelfAt(-0.2) }).solid, true);
  assert.equal(exterior(-12, lipZ, { apron: noApron }).solid, false);
});

test("the apron sampler follows the rendered mesh's own grid", () => {
  const cols = 4;
  const xs = [-1.5, -0.5, 0.5, 1.5];
  // Row 0 is the buried overlap, row 1 the shared edge, row 4 the underwater
  // continuation. Rows 2-3 are the exposed apron surface.
  const rowsZ = [-1.5, 0, 1, 2, 3.1];
  const rowsY = [-0.08, -0.05, -0.6, -1.2, -6.65];
  const positions = [];
  for (let r = 0; r < rowsZ.length; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      positions.push(xs[c], rowsY[r], rowsZ[r]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const mesh = new THREE.Mesh(geometry);
  const sampler = createStElmoCoastalApronSampler(mesh);
  assert.ok(sampler, "the apron sampler was not built from the mesh");

  assert.ok(Math.abs(sampler.heightAt(0, 0) - rowsY[1]) < 1e-6, "the shared edge is the apron lip");
  assert.ok(Math.abs(sampler.heightAt(0, 1.5) - -0.9) < 1e-4, "the apron interpolates its surface");
  assert.equal(sampler.heightAt(0, 2.5), null, "beyond the toe is water");
  assert.equal(sampler.heightAt(0, -1), null, "inland of the cut is the ground, not the apron");
  assert.equal(sampler.heightAt(9, 1), null, "outside the mesh is not apron");
  assert.ok(Math.abs(sampler.toeZAt(0) - 2) < 1e-6);
});

test("interior sub-scenes keep their authored structural floor", () => {
  const floor = resolveStElmoSupport({
    x: 0,
    z: 0,
    isInterior: true,
    floor: { height: -0.075, stair: false },
  });
  assert.equal(floor.solid, true);
  assert.equal(floor.zone, "interior-floor");
  assert.equal(floor.height, -0.075);

  const base = resolveStElmoSupport({ x: 0, z: 0, isInterior: true });
  assert.equal(base.solid, true);
  assert.equal(base.height, 0);

  const stair = resolveStElmoSupport({
    x: 0,
    z: 0,
    isInterior: true,
    floor: { height: 2.1, stair: true },
  });
  assert.equal(stair.zone, "stairs");
  assert.equal(stair.height, 2.1);
});

function makeVelocity() {
  return new THREE.Vector2(0, 0);
}

test("the shared controller falls when the world stops supporting the body", () => {
  const unsupported = { sample: () => ({ height: 0, solid: false }), blocked: () => false };
  const controller = new AdvancedLocomotionController();
  controller.reset(0, 0, 0, 0);
  const velocity = makeVelocity();
  let feetY = 0;
  let result = null;

  for (let i = 0; i < 120; i += 1) {
    result = controller.update({
      dt: 1 / 60,
      x: 0,
      z: 0,
      feetY,
      yaw: 0,
      desiredVelocity: velocity,
      velocity,
      localForward: 0,
      localStrafe: 0,
      crouched: false,
      sprinting: false,
      sidleRequested: false,
      traversalRequested: false,
      probe: unsupported,
      motionStrength: 1,
      escapeFloor: ST_ELMO_WATER_SURFACE_Y - 0.2,
    });
    feetY = result.feetY;
    if (result.recovery) break;
  }

  assert.ok(result, "the controller did not update");
  assert.equal(result.grounded, false, "an unsupported body stayed grounded");
  assert.ok(result.events.fallStarted || result.state === "falling" || result.recovery);
  assert.ok(result.recovery, "a fall into water did not reach recovery");
  assert.deepEqual(result.recovery, { x: 0, z: 0, feetY: 0 }, "recovery returns to the last footing");
});

test("the shared controller lands on a lower supported surface", () => {
  const lowerFloor = { sample: () => ({ height: -2, solid: true }), blocked: () => false };
  const controller = new AdvancedLocomotionController();
  controller.reset(0, 0, 4, 0);
  const velocity = makeVelocity();
  let feetY = 4;
  let result = null;

  for (let i = 0; i < 90; i += 1) {
    result = controller.update({
      dt: 1 / 60,
      x: 0,
      z: 0,
      feetY,
      yaw: 0,
      desiredVelocity: velocity,
      velocity,
      localForward: 0,
      localStrafe: 0,
      crouched: false,
      sprinting: false,
      sidleRequested: false,
      traversalRequested: false,
      probe: lowerFloor,
      motionStrength: 1,
    });
    feetY = result.feetY;
    if (result.events.landing !== "none" && result.events.landing !== "step") break;
  }

  assert.ok(result, "the controller did not update");
  assert.ok(Math.abs(result.feetY - -2) < 1e-3, `landed at ${result.feetY}`);
  assert.notEqual(result.events.landing, "none", "the landing was not reported");
  assert.ok(result.events.impactSpeed > 0);
});
