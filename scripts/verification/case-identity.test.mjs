import test from "node:test";
import assert from "node:assert/strict";
import {
  CASE_ROUTES,
  LOCATION_ALIASES,
  caseIdForLocation,
  caseRoute,
  resolveLocationId,
} from "../../lib/caseRoutes.ts";

// Canonical serialized location per registered case (Game Bible §0 / Phase 9.3).
const CANONICAL = {
  "case-01": "st-elmo-lighthouse",
  "case-02": "falkenruh",
  "case-03": "borovsko",
  "case-04": "ani",
  "case-05": "sedlec-ossuary",
  "case-06": "canfranc-station",
  "case-07": "gedi",
  "case-08": "vallencourt-estate",
  "case-09": "hashima-island",
  "case-10": "goli-otok",
  "case-11": "villa-epecuen",
  "case-12": "kamen-12",
  "case-13": "veyrsk",
  "case-14": "voron-2",
  "case-15": "st-kilda",
};

// Legacy identifiers that existing saves/callers may still carry.
const LEGACY = {
  "wittenoom": ["case-04", "ani"],
  "kalyra": ["case-15", "st-kilda"],
  "bodie": ["case-02", "falkenruh"],
  "roccavela": ["case-08", "vallencourt-estate"],
  "nara-dreamland": ["case-12", "kamen-12"],
};

test("every registered case carries its canonical location, unchanged scenes", () => {
  const caseIds = Object.keys(CASE_ROUTES);
  assert.equal(caseIds.length, 15);
  const locations = new Set();
  for (const [caseId, location] of Object.entries(CANONICAL)) {
    const route = caseRoute(caseId);
    assert.ok(route, `${caseId} registered`);
    assert.equal(route.location, location, `${caseId} canonical location`);
    assert.equal(route.scene, `${caseId}-arrival`, `${caseId} scene unchanged`);
    locations.add(route.location);
  }
  assert.equal(locations.size, caseIds.length, "no duplicate canonical locations");
});

test("canonical locations resolve to themselves and to their case", () => {
  for (const [caseId, location] of Object.entries(CANONICAL)) {
    assert.equal(resolveLocationId(location), location);
    assert.equal(caseIdForLocation(location), caseId);
  }
});

test("every legacy identifier resolves to its canonical case", () => {
  for (const [legacy, [caseId, canonical]] of Object.entries(LEGACY)) {
    assert.equal(LOCATION_ALIASES[legacy], canonical, `${legacy} alias target`);
    assert.equal(resolveLocationId(legacy), canonical);
    assert.equal(
      caseIdForLocation(legacy),
      caseId,
      `${legacy} -> ${caseId}`,
    );
    assert.equal(caseRoute(caseId)?.location, canonical);
  }
});

test("Hang Son Doong is not registered and does not resolve", () => {
  assert.equal(caseIdForLocation("hang-son-doong"), null);
  assert.equal(caseIdForLocation("hang-son-doong".normalize()), null);
  for (const route of Object.values(CASE_ROUTES)) {
    assert.ok(!/hang|son-doong/i.test(route.location));
    assert.ok(!/hang|son-doong/i.test(route.scene));
  }
});

test("unknown and empty inputs resolve safely", () => {
  assert.equal(resolveLocationId(null), null);
  assert.equal(resolveLocationId(undefined), null);
  assert.equal(resolveLocationId(""), null);
  assert.equal(caseIdForLocation(null), null);
  assert.equal(caseIdForLocation(undefined), null);
  assert.equal(caseIdForLocation(""), null);
  assert.equal(caseIdForLocation("no-such-place"), null);
  assert.equal(caseRoute("case-07")?.location, "gedi", "case-07 registered (Phase 2 skeleton)");
  assert.equal(caseRoute("case-07")?.scene, "case-07-arrival");
  assert.equal(caseRoute("case-10")?.location, "goli-otok", "case-10 registered (Phase 1 placeholder)");
  assert.equal(caseRoute("case-10")?.scene, "case-10-arrival");
  assert.equal(caseRoute("case-11")?.location, "villa-epecuen", "case-11 registered (Phase 1)");
  assert.equal(caseRoute("case-11")?.scene, "case-11-arrival");
  assert.equal(caseRoute(null), null);
});
