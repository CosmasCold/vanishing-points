import { register } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

register("./resolve-ts.mjs", import.meta.url);

const { COLLIDERS, PADS, groundHeight } = await import(
  "../../components/case07/gediLayout.ts"
);
const { P5_BUILT_PADS, P5_SECTIONS, buildP5Colliders, buildP5SectionGeometries } =
  await import("../../components/case07/gediP5FirstGreatMosque.ts");
const { CASE07_EVIDENCE_PLACEMENTS, case07Evidence, case07Hypotheses } =
  await import("../../data/case07Evidence.ts");
const {
  GEDI_SURVEY_FEATURES,
  buildGediTabletData,
  gediFeaturesWithinReach,
} = await import("../../components/case07/gediTabletData.ts");
const { surveyPoint } = await import("../../lib/expedition/surveyMapping.ts");
const { useGameStore } = await import("../../stores/gameStore.ts");

function pointHitsCollider(x, z, radius = 0.28) {
  const gy = groundHeight(x, z);
  for (const c of COLLIDERS) {
    if (c.maxY <= gy + 0.35) continue;
    if (c.minY >= gy + 1.9) continue;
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

function pathClear(x0, z0, x1, z1, steps = 16) {
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const hit = pointHitsCollider(x, z, 0.24);
    if (hit) return { clear: false, x, z, hit };
  }
  return { clear: true };
}

test("Gedi P5: First Great Mosque identity, footprint, and Great Mosque distinction", () => {
  const great = PADS.find((p) => p.id === "gedi-pad-great-mosque");
  const first = PADS.find((p) => p.id === "gedi-pad-first-great-mosque");
  assert.ok(great && first, "both Great Mosque and First Great Mosque pads exist");
  assert.ok(Math.hypot(great.x - first.x, great.z - first.z) > 100);
  assert.ok(P5_BUILT_PADS.has("gedi-pad-first-great-mosque"));

  const geo = buildP5SectionGeometries("structures-p5-first-great-mosque", groundHeight);
  assert.ok(geo.coralOuterAlt && geo.coralInner && geo.limePlaster && geo.padStone);
  assert.equal(geo.porcelainInset, undefined, "First Great Mosque omits later porcelain insets");
});

test("Gedi P5: First Great Mosque traversal and pier/well collision", () => {
  // South entrance -> central prayer hall aisle -> north mihrab threshold
  const southEntry = pathClear(113.5, 83, 113.5, 76);
  assert.equal(southEntry.clear, true, `south entry blocked: ${JSON.stringify(southEntry)}`);

  const centralAisle = pathClear(113.5, 76, 113.5, 64.5);
  assert.equal(centralAisle.clear, true, `central aisle blocked: ${JSON.stringify(centralAisle)}`);

  // Prayer hall -> eastern courtyard -> east exterior
  const eastCourt = pathClear(119, 71, 134, 71);
  assert.equal(eastCourt.clear, true, `east courtyard blocked: ${JSON.stringify(eastCourt)}`);

  // Interior piers, west cistern, and east well must collide
  assert.ok(pointHitsCollider(109.6, 66.5, 0.2), "NW interior pier has collider");
  assert.ok(pointHitsCollider(102.2, 67.85, 0.2), "west cistern wall has collider");
  assert.ok(pointHitsCollider(134.2, 73.5, 0.2), "east well collar has collider");
  assert.ok(buildP5Colliders(groundHeight).length >= 15);
});

test("Gedi P5: GE-01..GE-04 evidence registration, provenance, confidence, and unobstructed access", () => {
  assert.deepEqual(
    case07Evidence.map((e) => e.id),
    ["GE-01", "GE-02", "GE-03", "GE-04"],
  );
  assert.ok(case07Hypotheses.length >= 2);

  const store = useGameStore.getState();
  for (const ev of case07Evidence) {
    assert.ok(store.evidence[ev.id], `${ev.id} seeded in gameStore`);
    assert.equal(store.evidence[ev.id].caseId, "case-07");
  }

  for (const p of CASE07_EVIDENCE_PLACEMENTS) {
    assert.ok(p.source.length > 10);
    assert.ok(["HIGH", "MODERATE", "LOW"].includes(p.confidence));
    assert.ok(p.observation.length > 20 && p.interpretation.length > 20);
    assert.ok(p.waterSystemLinks.length >= 1);
    const hit = pointHitsCollider(p.position[0], p.position[1], 0.25);
    assert.equal(hit, null, `${p.code} placement (${p.position}) must not sit inside a collider`);
  }
});

test("Gedi P5: Survey Tablet cartography, water features, and progressive discovery", () => {
  const requiredIds = [
    "gedi-north-gate",
    "gedi-east-gate",
    "gedi-south-inner-gate",
    "gedi-palace",
    "gedi-great-mosque",
    "gedi-first-great-mosque",
    "gedi-house-venetian-bead",
    "gedi-mosque-long-conduit",
    "gedi-mosque-between-walls",
    "gedi-tomb-fluted-pillar",
    "gedi-water-great-mosque-well",
    "gedi-water-fgm-well",
  ];
  for (const id of requiredIds) {
    assert.ok(
      GEDI_SURVEY_FEATURES.some((f) => f.id === id),
      `missing Survey feature ${id}`,
    );
  }

  // Initially only gates are exposed, not interior monuments/water features
  useGameStore.setState({ archiveSurveyRevealed: [] });
  const initialPlan = buildGediTabletData({ x: 285, z: 70, yaw: 0 }).plan;
  assert.ok(initialPlan.waypoints.some((w) => w.name === "North Gate (33)"));
  assert.ok(
    !initialPlan.waypoints.some((w) => w.name === "First Great Mosque (22)"),
    "undiscovered First Great Mosque is not exposed prematurely",
  );

  // Proximity reach reveals nearby features and aligns via surveyPoint
  const nearFgm = gediFeaturesWithinReach(118, 72);
  assert.ok(nearFgm.includes("gedi-first-great-mosque"));
  assert.ok(nearFgm.includes("gedi-water-fgm-well"));
  useGameStore.getState().revealArchiveSurveyZones(nearFgm);

  const updatedPlan = buildGediTabletData({ x: 118, z: 72, yaw: 0 }).plan;
  const fgmWp = updatedPlan.waypoints.find((w) => w.name === "First Great Mosque (22)");
  assert.ok(fgmWp, "First Great Mosque appears after discovery");
  assert.deepEqual(fgmWp.pos, surveyPoint({ x: 118, z: 71 }));
  const waterWp = updatedPlan.waypoints.find((w) => w.name === "First Great Mosque East Well");
  assert.ok(waterWp && waterWp.kind === "water");
});

test("Gedi P5: streaming section bounds and geometry disposal", () => {
  assert.equal(P5_SECTIONS.length, 1);
  const sec = P5_SECTIONS[0];
  assert.equal(sec.key, "structures-p5-first-great-mosque");
  assert.ok(sec.bounds.minX < 102 && sec.bounds.maxX > 135);
  assert.ok(sec.bounds.minZ < 60 && sec.bounds.maxZ > 82);
  const geos = buildP5SectionGeometries(sec.key, groundHeight);
  assert.ok(Object.keys(geos).length >= 4);
  for (const g of Object.values(geos)) g?.dispose();
});
