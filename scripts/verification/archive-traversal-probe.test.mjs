import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// Game modules use bundler-style extensionless imports.
register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const { ARCHIVE_SURVEY_ZONES } = await import("../../lib/archive/archiveSurveyLayout.ts");
const { basementBlocked } = await import("../../lib/archive/archiveBasementLayout.ts");
const { createArchiveLocomotionProbe, archivePointOnFloor } = await import(
  "../../lib/archive/archiveLocomotionProbe.ts"
);
const { ARCHIVE_TRAVERSAL_REGIONS } = await import("../../lib/archive/archiveTraversalSurfaces.ts");
const { getSurfaceClass, slipRisk, tripRisk, sampleTraversalSurface, traversalSurfaces } = await import(
  "../../lib/physics/surfaceClassification.ts"
);

const probeAt = (floorElevation) => createArchiveLocomotionProbe(() => floorElevation);

const centre = (zone) => {
  const [minX, minZ, maxX, maxZ] = zone.bounds;
  return [(minX + maxX) / 2, (minZ + maxZ) / 2];
};

test("every surveyed Archive zone answers as supported floor at its own elevation", () => {
  for (const zone of ARCHIVE_SURVEY_ZONES) {
    const probe = probeAt(zone.elevation);
    const [x, z] = centre(zone);
    const sample = probe.sample(x, z);
    assert.equal(sample.solid, true, `${zone.id} reports unsupported floor at its centre`);
    assert.equal(sample.height, zone.elevation, `${zone.id} reports the wrong floor height`);
    // Basement rooms contain real equipment colliders, including at room centres.
    // A supported floor sample is not a promise that the body volume is empty.
    const expectedBlocked = zone.floorId === "basement-b" && z <= 19.5
      ? basementBlocked(x, z, new Set()) : false;
    assert.equal(probe.blocked(x, z), expectedBlocked, `${zone.id} obstruction disagrees with authored geometry`);
  }
});

test("the architectural boundary outside the surveyed footprint is not traversable", () => {
  assert.equal(archivePointOnFloor(40, 40), false);
  assert.equal(archivePointOnFloor(-40, 0), false);
  assert.equal(archivePointOnFloor(0, 60), false);
  const probe = probeAt(0);
  assert.equal(probe.sample(40, 40).solid, false);
  assert.equal(probe.blocked(40, 40), true);
});

test("doorway seams between adjacent zones stay supported", () => {
  // Carrel 7-B -> Repository threshold, and Repository -> East Corridor doors.
  for (const [x, z] of [
    [0, 6], // archive-door
    [4.5, 10.2], // repository-corridor-door
    [4.52, 10.2], // 2 cm inside the corridor zone's inner edge
    [-4.5, 9.8], // west repository doors
    [21.64, 19.6], // stairwell threshold from the east transverse
  ]) {
    assert.equal(archivePointOnFloor(x, z), true, `threshold (${x}, ${z}) reads as a gap`);
  }
});

test("Archive interior surfaces stay safe: no authored hazard on maintained footing", () => {
  const regions = ARCHIVE_TRAVERSAL_REGIONS;
  assert.ok(regions.length > 0, "the Archive authors no physical surfaces");
  for (const region of regions) {
    const physics = getSurfaceClass(region.surface);
    assert.equal(physics.hazard, undefined, `${region.id} is authored as a ${physics.hazard} hazard`);
    assert.ok(physics.traction >= 0.7, `${region.id} has implausibly poor grip for a maintained interior`);
    assert.ok(physics.looseDebris === 0, `${region.id} claims loose debris on a maintained floor`);
    // Walking, not sprinting, at ordinary load: below the shared debt threshold.
    const walk = slipRisk(physics, { speed: 1.6, slopeRad: 0, wetness: 0, turn: 0.1 });
    assert.ok(walk < 0.3, `${region.id} can start slipping at a walking pace (${walk.toFixed(3)})`);
    assert.ok(tripRisk(physics, { speed: 1.6 }) <= 0.2, `${region.id} trips on a clean walk`);
  }
});

test("the traversal surface registry classifies the Archive's authored rooms", () => {
  ARCHIVE_TRAVERSAL_REGIONS.forEach((region) => traversalSurfaces.register(region));
  try {
    const carrel = sampleTraversalSurface(0, 2, 0);
    assert.equal(carrel.source, "region");
    assert.equal(carrel.physics.hazard, undefined);

    const repository = sampleTraversalSurface(0, 10, 0);
    assert.equal(repository.source, "region");

    const stairwell = sampleTraversalSurface(21.64, 21.5, 0);
    assert.equal(stairwell.source, "region");
    assert.ok(["stone", "concrete"].includes(stairwell.id), `stairwell treads read as ${stairwell.id}`);
    assert.ok(stairwell.physics.hardness >= 0.85, "stair treads must be a hard, unforgiving material");
  } finally {
    ARCHIVE_TRAVERSAL_REGIONS.forEach((region) => traversalSurfaces.unregister(region.id));
  }
});
