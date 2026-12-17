/**
 * Focused checks for the shared physical traversal standard.
 *
 * Covers the central thresholds, surface classification (defaults + authored
 * overrides), every traversal gate (step, clearance, passage, slope, mantle,
 * ledge, climb, ladder, descent), condition modifiers, fall consequences, and
 * the real controller's hazard behaviour — including the guarantee that a clean
 * floor never causes a stumble.
 *
 * Run with: node --test scripts/verification/traversal-standard.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import * as THREE from "three";

// The game's TypeScript uses bundler-style extensionless imports.
register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const standard = await import("../../lib/physics/traversalStandard.ts");
const surfaces = await import("../../lib/physics/surfaceClassification.ts");
const probe = await import("../../lib/physics/traversalProbe.ts");
const controllerModule = await import("../../components/shared/AdvancedLocomotion.ts");
const consequences = await import("../../lib/expedition/consequences.ts");

const {
  INVESTIGATOR_BODY,
  getTraversalStandard,
  configureTraversalStandard,
  resetTraversalStandard,
  effectiveReach,
  stepDecision,
  clearanceDecision,
  passageDecision,
  slopeDecision,
  mantleDecision,
  ledgeGrabDecision,
  climbDecision,
  ladderDecision,
  descentDecision,
} = standard;
const {
  getSurfaceClass,
  defineSurfaceClass,
  effectiveTraction,
  slipRisk,
  tripRisk,
  impactSoftness,
  surfaceDebugCategory,
} = surfaces;
const { assessTraversal, canTraverse, traversalRejection } = probe;
const { AdvancedLocomotionController } = controllerModule;

/* --------------------------------------------------------------- helpers --- */

const sample = (height, solid = true) => ({ height, solid });

/** Flat world with an optional list of blocked boxes and a height field. */
function world({ height = () => 0, blocked = () => false, surface = null, headroom = null } = {}) {
  const source = {
    sample: (x, z) => {
      const h = height(x, z);
      return Number.isFinite(h) ? sample(h) : sample(-Infinity, false);
    },
    blocked,
  };
  if (surface) source.surface = surface;
  if (headroom) source.headroom = headroom;
  return source;
}

/** Impact severity order used by the shared consequence classifier. */
const SEVERITY_RANK = { minor: 0, ordinary: 1, moderate: 2, heavy: 3, serious: 4, critical: 5 };

const surfaceOf = (id) => () => ({
  id,
  label: id,
  physics: getSurfaceClass(id),
  regionId: null,
  source: "default",
});

/* ------------------------------------------------------------- standard --- */

test("the standard is derived from the investigator's own body", () => {
  const S = getTraversalStandard();
  assert.ok(S.step.maxRise >= 0.35 && S.step.maxRise <= 0.40, "step rise suits a human stride");
  assert.ok(S.step.maxRise < INVESTIGATOR_BODY.crouchHeight, "a step is not a crouch height");
  assert.equal(S.clearance.standing, INVESTIGATOR_BODY.height);
  assert.ok(S.clearance.crouch < S.clearance.standing);
  assert.ok(S.passage.walkWidth > S.passage.sidleWidth, "walkable is wider than the body");
  assert.ok(S.passage.sidleWidth > S.passage.squeezeWidth, "a squeeze is tighter than the body");
  assert.ok(S.passage.squeezeWidth > 0.3, "a squeeze stays superhuman-free");
  assert.ok(S.ledge.minHeight < S.ledge.maxHeight);
  assert.ok(S.mantle.lowMax < S.mantle.highMax);
  const reach = effectiveReach(INVESTIGATOR_BODY);
  assert.ok(reach <= INVESTIGATOR_BODY.handReach && reach > INVESTIGATOR_BODY.handReach * 0.9);
});

test("thresholds are central and reconfigurable, never per-case", () => {
  const before = getTraversalStandard().velocity.walk;
  configureTraversalStandard({ velocity: { walk: 2.4 } });
  assert.equal(getTraversalStandard().velocity.walk, 2.4);
  resetTraversalStandard();
  assert.equal(getTraversalStandard().velocity.walk, before);
});

/* -------------------------------------------------------------- decisions --- */

test("ordinary steps are absorbed, tall rises are not", () => {
  const S = getTraversalStandard();
  assert.equal(stepDecision(S.step.maxRise * 0.5).ok, true);
  const high = stepDecision(S.step.maxRise + 0.2);
  assert.equal(high.ok, false);
  assert.equal(high.code, "rise-too-high");
});

test("clearance requires standing height, crouch height when crouched", () => {
  const S = getTraversalStandard();
  assert.equal(clearanceDecision(S.clearance.standing + S.clearance.margin, false).ok, true);
  assert.equal(clearanceDecision(S.clearance.standing - 0.2, false).ok, false);
  assert.equal(clearanceDecision(S.clearance.crouch + S.clearance.margin, true).ok, true);
  assert.equal(clearanceDecision(S.clearance.crouch - 0.2, true).ok, false);
});

test("passages: walk, sidle, refusal at the body limit", () => {
  const S = getTraversalStandard();
  assert.equal(passageDecision(S.passage.walkWidth + 0.3).action, "walk");
  assert.equal(passageDecision(S.passage.sidleWidth).action, "sidle");
  const tooNarrow = passageDecision(S.passage.squeezeWidth - 0.1);
  assert.equal(tooNarrow.ok, false);
  assert.equal(tooNarrow.code, "passage-too-narrow");
});

test("slopes: walking, steep refusal, absolute limit", () => {
  const S = getTraversalStandard();
  assert.equal(slopeDecision(S.slope.walkableRad * 0.5).ok, true);
  assert.equal(slopeDecision(S.slope.maxStandingRad + 0.05).code, "slope-too-steep");
  // Poor footing reduces the walkable angle; it never widens it.
  assert.equal(slopeDecision(0.5, 1).ok, true);
  assert.equal(slopeDecision(0.5, 0.2).code, "surface-unstable");
});

test("stepping down is free; stepping off a cliff is not a step", () => {
  const S = getTraversalStandard();
  assert.equal(descentDecision(S.step.maxRise).ok, true);
  assert.equal(descentDecision(S.drop.hazard * 3).ok, false);
});

test("mantles need an obstacle, a supported top, depth and headroom", () => {
  const S = getTraversalStandard();
  const ok = mantleDecision({ rise: S.mantle.lowMax * 0.7, depth: 0.7, headroom: Infinity, handhold: 0.6, topSupported: true });
  assert.equal(ok.low.ok, true, "a chest-high block with a solid top is a low mantle");
  assert.equal(ok.high.ok, true);

  assert.equal(mantleDecision({ rise: 0, depth: 0, headroom: Infinity, handhold: 0.6, topSupported: false }).low.code, "no-obstacle");
  assert.equal(
    mantleDecision({ rise: S.mantle.lowMax * 0.7, depth: 0.7, headroom: Infinity, handhold: 0.6, topSupported: false }).low.code,
    "no-support-on-top",
  );
  assert.equal(
    mantleDecision({ rise: S.mantle.lowMax * 0.7, depth: 0.05, headroom: Infinity, handhold: 0.6, topSupported: true }).low.code,
    "top-too-narrow",
  );
  assert.equal(
    mantleDecision({ rise: S.mantle.lowMax * 0.7, depth: 0.7, headroom: 1.0, handhold: 0.6, topSupported: true }).low.code,
    "insufficient-headroom",
  );
  const tooHigh = mantleDecision({ rise: S.mantle.highMax + 0.5, depth: 0.7, headroom: Infinity, handhold: 0.6, topSupported: true });
  assert.equal(tooHigh.low.ok, false);
  assert.equal(tooHigh.high.ok, false);
});

test("ledge grabs need reach, depth, a handhold and an arrestable fall", () => {
  const S = getTraversalStandard();
  const base = { rise: 1.4, depth: 0.6, fallSpeed: 2, fallDistance: 0.6, handhold: 0.7 };
  assert.equal(ledgeGrabDecision(base).ok, true);
  assert.equal(ledgeGrabDecision({ ...base, rise: S.ledge.minHeight * 0.5 }).code, "wall-too-far");
  assert.equal(ledgeGrabDecision({ ...base, rise: S.ledge.maxHeight + 0.6 }).code, "rise-beyond-reach");
  assert.equal(ledgeGrabDecision({ ...base, depth: S.ledge.minDepth * 0.4 }).code, "top-too-narrow");
  assert.equal(ledgeGrabDecision({ ...base, handhold: 0.05 }).code, "no-handhold");
  assert.equal(ledgeGrabDecision({ ...base, fallSpeed: S.ledge.maxGrabFallSpeed + 1 }).ok, false);
  assert.equal(ledgeGrabDecision({ ...base, fallDistance: S.ledge.maxGrabFallDistance + 1 }).ok, false);
});

test("climbing needs a climbable face, a supported top and clear headroom", () => {
  const S = getTraversalStandard();
  const base = {
    height: S.climb.minHeight + 0.5,
    suitability: 0.8,
    topSupported: true,
    topDepth: 1,
    faceClear: true,
    headroom: S.climb.maxHeight,
  };
  assert.equal(climbDecision(base).ok, true);
  assert.equal(climbDecision({ ...base, suitability: 0.1 }).ok, false, "decorative faces are not climbable");
  assert.equal(climbDecision({ ...base, topSupported: false }).ok, false);
  assert.equal(climbDecision({ ...base, faceClear: false }).ok, false, "a ceiling blocks the ascent");
  assert.equal(climbDecision({ ...base, height: S.climb.maxHeight + 2 }).ok, false);
});

test("ladders need usable rungs, a sane height and proximity", () => {
  const S = getTraversalStandard();
  assert.equal(ladderDecision({ height: 4, suitability: 0.8, distance: 0 }).ok, true);
  assert.equal(ladderDecision({ height: 0.4, suitability: 0.8, distance: 0 }).code, "no-obstacle");
  assert.equal(ladderDecision({ height: S.ladder.maxHeight + 1, suitability: 0.8, distance: 0 }).ok, false);
  assert.equal(ladderDecision({ height: 4, suitability: 0.1, distance: 0 }).code, "no-handhold");
  assert.equal(ladderDecision({ height: 4, suitability: 0.8, distance: S.ladder.mountReach + 1 }).code, "wall-too-far");
});

/* ---------------------------------------------------- surface classification --- */

test("surface classes describe physics, not looks", () => {
  const carpet = getSurfaceClass("carpet");
  const ice = getSurfaceClass("ice");
  const stone = getSurfaceClass("stone");
  assert.ok(carpet.traction > ice.traction, "carpet grips better than ice");
  assert.ok(carpet.hardness < stone.hardness, "carpet cushions impacts stone does not");
  assert.ok(impactSoftness(carpet) > impactSoftness(stone));
  assert.ok(ice.wet && !carpet.wet);
  assert.ok(slipRisk(ice, { speed: 1.65 }) > slipRisk(carpet, { speed: 1.65 }));
});

test("authored regions override the default and beat collider metadata", () => {
  surfaces.traversalSurfaces.setAll([
    { id: "test-wet", surface: "wet-stone", minX: 0, maxX: 2, minZ: 0, maxZ: 2, priority: 4 },
    { id: "test-haz", surface: "rubble", minX: 0.2, maxX: 0.8, minZ: 0.2, maxZ: 0.8, priority: 6 },
  ]);
  const inWet = surfaces.sampleTraversalSurface(1.9, 1.9, 0);
  assert.equal(inWet.regionId, "test-wet");
  assert.equal(inWet.physics.wet, true);
  const inHaz = surfaces.sampleTraversalSurface(0.5, 0.5, 0);
  assert.equal(inHaz.regionId, "test-haz", "the more specific region wins");
  assert.ok(inHaz.physics.looseDebris > 0.5);
  const outside = surfaces.sampleTraversalSurface(6, 6, 0);
  assert.equal(outside.regionId, null);
  surfaces.traversalSurfaces.clear();
});

test("custom classes can be authored without touching the built-ins", () => {
  defineSurfaceClass("test-silt", { base: "mud", traction: 0.3, hazard: "sink" });
  const silt = getSurfaceClass("test-silt");
  assert.equal(silt.traction, 0.3);
  assert.equal(silt.hazard, "sink");
  assert.notEqual(getSurfaceClass("mud").traction, 0.3);
});

test("a clean, dry, flat floor has no risk at any speed", () => {
  for (const id of ["parquet", "carpet", "stone", "concrete", "tile"]) {
    const physics = getSurfaceClass(id);
    assert.equal(tripRisk(physics, { speed: 4 }), 0, `${id} cannot trip a walker`);
    assert.ok(slipRisk(physics, { speed: 3.6 }) < 0.3, `${id} never slips at a run`);
  }
});

test("wet, icy and debris-covered footing raises real risk", () => {
  const stone = getSurfaceClass("stone");
  assert.ok(slipRisk(stone, { speed: 1.65, wetness: 1 }) > slipRisk(stone, { speed: 1.65 }), "wet stone is more slippery");
  const ice = getSurfaceClass("ice");
  assert.ok(slipRisk(ice, { speed: 1.65 }) > 0.3, "walking on ice is risky");
  assert.ok(slipRisk(ice, { speed: 1.65, crouched: true }) < 0.3, "crouched passage over ice stays controlled");
  assert.ok(tripRisk(getSurfaceClass("rubble"), { speed: 1.65 }) > 0.3, "rubble trips a walker");
  assert.equal(tripRisk(getSurfaceClass("parquet"), { speed: 3.6 }), 0, "parquet never trips");
});

/* ------------------------------------------------------ automatic detection --- */

test("clean flat ground offers walking and rejects mantling", () => {
  const source = world();
  const a = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  assert.equal(a.support.supported, true);
  assert.equal(canTraverse(a, "walk"), true);
  assert.equal(a.slip, 0);
  assert.equal(a.trip, 0);
  assert.equal(canTraverse(a, "low-mantle"), false);
  assert.equal(canTraverse(a, "climb"), false);
  assert.equal(canTraverse(a, "ladder"), false);
  assert.equal(traversalRejection(a, "low-mantle").code, "no-obstacle");
});

test("a supported waist-high block is a low mantle", () => {
  // A 0.9 m block: solid to a body standing at floor level, open on top.
  const source = world({
    height: (x, z) => (z < -0.6 ? 0.9 : 0),
    blocked: (x, z, feetY = 0) => z < -0.6 && feetY < 0.9,
  });
  const a = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  assert.equal(a.obstacle.present, true);
  assert.ok(a.obstacle.rise > 0.8 && a.obstacle.rise < 1.0, `rise ${a.obstacle.rise}`);
  assert.equal(a.obstacle.topSupported, true);
  assert.equal(canTraverse(a, "low-mantle"), true);
});

test("a block with no standable top cannot be mantled", () => {
  // A solid mass: no ground on top of it, only floor inside the footprint.
  const source = world({
    height: () => 0,
    blocked: (x, z, feetY = 0) => z < -0.6 && feetY < 3,
  });
  const a = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  assert.equal(a.obstacle.present, true);
  assert.equal(canTraverse(a, "low-mantle"), false);
});

test("a ceiling over a climbable face rejects climbing", () => {
  const source = world({
    height: (x, z) => (z < -0.6 ? 2.2 : 0),
    blocked: (x, z, feetY = 0) => z < -0.6 && feetY < 2.2,
    headroom: () => 1.4,
  });
  const a = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  assert.equal(canTraverse(a, "climb"), false);
});

test("a narrow corridor asks for a sidle", () => {
  const S = getTraversalStandard();
  const source = world({ blocked: (x) => Math.abs(x) > 0.25 });
  const a = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  assert.ok(a.passage.width < S.passage.walkWidth, `width ${a.passage.width}`);
  assert.equal(a.decisions.find((d) => d.action === "sidle").ok, true);
});

test("a drop ahead is measured and reported as a fall hazard", () => {
  const source = world({
    height: (x, z) => (z < -0.5 ? -20 : 0),
  });
  const a = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  assert.ok(a.drop.ahead > 0.5, `drop ${a.drop.ahead}`);
  assert.equal(a.decisions.find((d) => d.action === "fall").ok, true);
});

test("the same geometry gives the same answer regardless of surface", () => {
  const base = {
    height: (x, z) => (z < -0.6 ? 0.9 : 0),
    blocked: (x, z, feetY = 0) => z < -0.6 && feetY < 0.9,
  };
  const dry = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 1.6 }, world({ ...base, surface: surfaceOf("parquet") }));
  const icy = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 1.6 }, world({ ...base, surface: surfaceOf("ice") }));
  assert.equal(dry.obstacle.rise, icy.obstacle.rise, "surfaces never invent ledges");
  assert.equal(canTraverse(icy, "low-mantle"), canTraverse(dry, "low-mantle"), "a hard edge is still grabbable on ice");
  assert.ok(icy.slip > dry.slip, "but the footing is worse");
});

/* ------------------------------------------------------ condition modifiers --- */

test("injuries reduce control, never physical possibility", () => {
  const source = world({
    height: (x, z) => (z < -0.6 ? 1.8 : 0),
    blocked: (x, z, feetY = 0) => z < -0.6 && feetY < 1.8,
  });
  const healthy = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0 }, source);
  const hurt = assessTraversal({ x: 0, z: 0, feetY: 0, yaw: 0, speed: 0, impairment: 0.9, exhausted: true }, source);
  assert.equal(hurt.obstacle.rise, healthy.obstacle.rise, "the world does not change");
  const hurtReach = effectiveReach(INVESTIGATOR_BODY, { impairment: 0.9 });
  assert.ok(hurtReach < effectiveReach(INVESTIGATOR_BODY), "an injured body reaches less far");
});

/* --------------------------------------------------------- real controller --- */

function drive(controller, { seconds = 4, height = () => 0, blocked = () => false, surface = null, crouched = false, speed = 1.65, wetness } = {}) {
  const probeSource = { sample: (x, z) => sample(height(x, z)), blocked };
  const events = [];
  let last = null;
  const velocity = new THREE.Vector2(0, -speed);
  const desired = new THREE.Vector2(0, -speed);
  let x = 0;
  let z = 0;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    z -= (speed * 1) / 60;
    velocity.set(0, -speed);
    last = controller.update({
      dt: 1 / 60,
      x,
      z,
      feetY: 0,
      yaw: 0,
      desiredVelocity: desired,
      velocity,
      localForward: 1,
      localStrafe: 0,
      crouched,
      sprinting: speed > 2,
      sidleRequested: false,
      traversalRequested: false,
      probe: probeSource,
      surface: surface ?? undefined,
      wetness,
      motionStrength: 1,
    });
    if (last.events.stumble) events.push({ slip: last.events.slip, trip: last.events.trip, t: i / 60 });
  }
  return { events, last };
}

test("the shared controller never stumbles on a clean floor", () => {
  const controller = new AdvancedLocomotionController();
  controller.reset(0, 0, 0, 0);
  const walk = drive(controller, { surface: surfaceOf("parquet") });
  assert.equal(walk.events.length, 0, "clean parquet never costs footing");
  assert.ok(walk.last.slip < 0.2, `slip exposure ${walk.last.slip}`);
  assert.equal(walk.last.trip, 0, "parquet has no debris to trip over");
  assert.ok(walk.last.traction > 0.5);

  const run = new AdvancedLocomotionController();
  run.reset(0, 0, 0, 0);
  assert.equal(drive(run, { surface: surfaceOf("concrete"), speed: 3.6 }).events.length, 0, "and neither does running on concrete");
});

test("walking onto ice eventually costs footing, and crouching prevents it", () => {
  const walk = new AdvancedLocomotionController();
  walk.reset(0, 0, 0, 0);
  const onIce = drive(walk, { surface: surfaceOf("ice"), seconds: 5 });
  assert.ok(onIce.last.slip > 0.3, `slip ${onIce.last.slip}`);
  assert.ok(onIce.events.some((e) => e.slip), "a slip was reported");
  assert.equal(onIce.last.traction < 0.5, true);

  const careful = new AdvancedLocomotionController();
  careful.reset(0, 0, 0, 0);
  const crept = drive(careful, { surface: surfaceOf("ice"), crouched: true, speed: 0.7, seconds: 5 });
  assert.equal(crept.events.length, 0, "a cautious investigator crosses ice without falling");
});

test("a slippery surface caps the pace that can be driven over it", () => {
  const controller = new AdvancedLocomotionController();
  controller.reset(0, 0, 0, 0);
  const result = drive(controller, { surface: surfaceOf("ice"), speed: 3.6, seconds: 1.5 });
  assert.ok(result.last.targetVelocity.length() < 3.6, "the body cannot sprint on ice");
});

test("soft landing surfaces are reported for the shared impact classifier", () => {
  const controller = new AdvancedLocomotionController();
  controller.reset(0, 0, 0, 0);
  const probeSource = { sample: () => sample(0) };
  let landed = null;
  let feetY = 2.2;
  for (let i = 0; i < 120; i++) {
    const result = controller.update({
      dt: 1 / 60,
      x: 0,
      z: 0,
      feetY,
      yaw: 0,
      desiredVelocity: new THREE.Vector2(0, 0),
      velocity: new THREE.Vector2(0, 0),
      localForward: 0,
      localStrafe: 0,
      crouched: false,
      sprinting: false,
      sidleRequested: false,
      traversalRequested: false,
      probe: probeSource,
      surface: surfaceOf("carpet"),
      motionStrength: 1,
    });
    feetY = result.feetY;
    if (result.events.landing !== "none" && result.events.landing !== "step") {
      landed = result;
      break;
    }
  }
  assert.ok(landed, "the fall landed");
  assert.ok(landed.events.softness > 0.5, `carpet softness ${landed.events.softness}`);
});

/* ------------------------------------------------------- fall consequences --- */

test("the same fall hurts more on stone than on carpet", () => {
  const soft = impactSoftness(getSurfaceClass("carpet"));
  const hard = impactSoftness(getSurfaceClass("stone"));
  let separated = false;
  for (let speed = 1; speed <= 9; speed += 0.1) {
    const onCarpet = consequences.classifyImpact(speed, 2.2, "ground", { impairment: 0, balanceForgiveness: 0.5, surfaceSoftness: soft });
    const onStone = consequences.classifyImpact(speed, 2.2, "ground", { impairment: 0, balanceForgiveness: 0.5, surfaceSoftness: hard });
    assert.ok(
      SEVERITY_RANK[onCarpet] <= SEVERITY_RANK[onStone],
      `soft footing never hurts more (${speed.toFixed(1)} m/s: ${onCarpet} vs ${onStone})`,
    );
    if (SEVERITY_RANK[onCarpet] < SEVERITY_RANK[onStone]) separated = true;
  }
  assert.ok(separated, "impact softness changes the injury band at some speed");
});

test("water cushions a fall that ground does not", () => {
  const water = consequences.classifyImpact(7, 2.5, "water", { waterDepth: 1.8, impairment: 0, balanceForgiveness: 0.5 });
  const ground = consequences.classifyImpact(7, 2.5, "ground", { impairment: 0, balanceForgiveness: 0.5 });
  assert.ok(SEVERITY_RANK[water] < SEVERITY_RANK[ground], `water ${water} vs ground ${ground}`);
});

/* ------------------------------------------------------------- diagnostics --- */

test("debug categories separate support, hazards and climbable geometry", () => {
  assert.equal(surfaceDebugCategory(getSurfaceClass("parquet")), "support");
  assert.equal(surfaceDebugCategory(getSurfaceClass("ice")), "slippery");
  assert.equal(surfaceDebugCategory(getSurfaceClass("rubble")), "unstable");
  assert.equal(surfaceDebugCategory({ ...getSurfaceClass("stone"), climb: 0.8 }), "climbable");
});

test("the debug log is bounded and collapses repeats", async () => {
  const diagnostics = await import("../../lib/physics/traversalDiagnostics.ts");
  diagnostics.resetTraversalDiagnostics();
  for (let i = 0; i < 500; i++) {
    diagnostics.recordTraversalDecision({ action: "low-mantle", code: "no-obstacle", surface: "stone" });
  }
  assert.equal(diagnostics.peekTraversalLog().length, 1);
  for (let i = 0; i < 500; i++) {
    diagnostics.recordTraversalDecision({ action: "climb", code: `code-${i}`, surface: "stone" });
  }
  assert.ok(diagnostics.peekTraversalLog().length <= 64, "the ring buffer is bounded");
  diagnostics.resetTraversalDiagnostics();
  assert.equal(diagnostics.peekTraversalLog().length, 0);
});

