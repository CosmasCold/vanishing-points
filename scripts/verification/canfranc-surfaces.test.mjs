import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const { canfrancSurfaces } = await import("../../components/case06/canfrancSpatialPlan.ts");
const { CANFRANC_TRAVERSAL_SURFACES } = await import(
  "../../components/case06/canfrancTraversalSurfaces.ts"
);
const { getSurfaceClass, tripRisk, traversalSurfaces } = await import(
  "../../lib/physics/surfaceClassification.ts"
);

test("the authored platform band matches the plan's raised platform", () => {
  const platform = CANFRANC_TRAVERSAL_SURFACES.find((r) => r.id === "case06:platform");
  assert.ok(platform, "case 06 authors no platform surface");
  // Sample the plan along the platform and inside the authored band.
  for (const z of [-100, -20, 0, 40, 110]) {
    const surfaces = canfrancSurfaces(10, z).filter((s) => s.kind === "platform");
    assert.equal(surfaces.length, 1, `plan has no platform at (10, ${z})`);
    assert.equal(surfaces[0].y, 0.3);
    assert.ok(platform.minY <= 0.3 && platform.maxY >= 0.3);
    assert.ok(platform.minX <= 10 && platform.maxX >= 10);
    assert.ok(platform.minZ <= z && platform.maxZ >= z);
  }
});

test("the authored track bed matches the plan's ballast formation", () => {
  const track = CANFRANC_TRAVERSAL_SURFACES.find((r) => r.id === "case06:track-ballast");
  assert.ok(track, "case 06 authors no track bed surface");
  for (const z of [-100, -20, 0, 40, 110]) {
    const surfaces = canfrancSurfaces(20, z).filter((s) => s.kind === "track");
    assert.equal(surfaces.length, 1, `plan has no track bed at (20, ${z})`);
    assert.equal(surfaces[0].y, -0.15);
    assert.ok(track.minY <= -0.15 && track.maxY >= -0.15);
  }
});

test("ballast and platform classify as the surfaces they physically are", () => {
  CANFRANC_TRAVERSAL_SURFACES.forEach((region) => traversalSurfaces.register(region));
  try {
    const ballast = getSurfaceClass("gravel");
    assert.equal(ballast.hazard, "trip", "loose ballast must read as trip-risk footing");
    assert.ok(
      tripRisk(ballast, { speed: 1.6 }) > 0.2,
      "walking on ballast should already need care",
    );

    const slab = getSurfaceClass("concrete");
    assert.equal(slab.hazard, undefined);
    assert.ok(tripRisk(slab, { speed: 3.4 }) < 0.1, "the platform slab must stay stumble-free at a run");
  } finally {
    CANFRANC_TRAVERSAL_SURFACES.forEach((region) => traversalSurfaces.unregister(region.id));
  }
});
