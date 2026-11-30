import test from "node:test";
import assert from "node:assert/strict";
import {
  ARCHIVE_SURVEY_DOORS,
  ARCHIVE_SURVEY_FLOORS,
  ARCHIVE_SURVEY_GRAPH_EDGES,
  ARCHIVE_SURVEY_GRAPH_NODES,
  ARCHIVE_SURVEY_FLOOR_PLANS,
  ARCHIVE_SURVEY_LAYOUT,
  ARCHIVE_SURVEY_METRICS,
  ARCHIVE_SURVEY_STAIRS,
  ARCHIVE_SURVEY_ZONES,
  archiveSurveyFloorAt,
  archiveSurveyPointInPolygon,
  archiveSurveyRoomAt,
  archiveSurveyRoute,
  archiveSurveyZonesAt,
  archiveFloorAt,
  archiveZoneAt,
  archiveRouteBetweenZones,
} from "../../lib/archive/archiveSurveyLayout.ts";

const zoneIds = new Set(ARCHIVE_SURVEY_ZONES.map((z) => z.id));
const nodeIds = new Set(ARCHIVE_SURVEY_GRAPH_NODES.map((n) => n.id));

test("survey preserves the audited Greater Archive dimensions and transforms", () => {
  assert.deepEqual(ARCHIVE_SURVEY_METRICS.recordsRoom.center, [21.64, -13.2]);
  assert.deepEqual(ARCHIVE_SURVEY_METRICS.stairwell.origin, [21.64, 19.2]);
  assert.deepEqual(ARCHIVE_SURVEY_ZONES.find((z) => z.id === "carrel-7b").bounds, [-3.5, -1.9, 3.5, 6]);
  assert.deepEqual(ARCHIVE_SURVEY_ZONES.find((z) => z.id === "repository").bounds, [-4.5, 6, 4.5, 14]);
  assert.deepEqual(ARCHIVE_SURVEY_ZONES.find((z) => z.id === "records-room").bounds, [16.24, -27.6, 27.04, 1.2]);
});

test("all five stair floors and four storey connections retain exact elevations", () => {
  assert.deepEqual(ARCHIVE_SURVEY_FLOORS.map((f) => f.elevation), [3.2, 0, -3.2, -6.4, -9.6]);
  assert.deepEqual(ARCHIVE_SURVEY_STAIRS.map((s) => [s.fromElevation, s.intermediateElevation, s.toElevation]), [
    [3.2, 1.6, 0], [0, -1.6, -3.2], [-3.2, -4.8, -6.4], [-6.4, -8, -9.6],
  ]);
});

test("every implemented door endpoint and graph edge references authoritative data", () => {
  for (const door of ARCHIVE_SURVEY_DOORS) {
    assert(zoneIds.has(door.connects[0]), `${door.id} missing source zone`);
    if (door.restriction.kind !== "closed-door") assert(zoneIds.has(door.connects[1]), `${door.id} missing destination zone`);
  }
  for (const edge of ARCHIVE_SURVEY_GRAPH_EDGES) {
    assert(nodeIds.has(edge.from), `${edge.id} missing from node`);
    assert(nodeIds.has(edge.to), `${edge.id} missing to node`);
    assert(edge.distance >= 0, `${edge.id} must have non-negative route cost`);
  }
});

test("uninstantiated west branches and labelled side rooms are explicit restrictions", () => {
  for (const id of ["west-records-room", "west-stairwell", "east-cataloguing", "west-file-vault"]) {
    const portal = ARCHIVE_SURVEY_ZONES.find((z) => z.id === id);
    assert.equal(portal?.kind, "portal");
    assert.equal(portal?.restriction.kind, "unimplemented-beyond");
    assert.equal(portal?.restriction.traversable, false);
  }
  assert.equal(ARCHIVE_SURVEY_ZONES.filter((z) => z.id === "records-room").length, 1);
  assert.equal(ARCHIVE_SURVEY_ZONES.filter((z) => z.id === "east-stairwell").length, 1);
});

test("polygons, bounds and the exported aggregate remain complete and finite", () => {
  assert.equal(ARCHIVE_SURVEY_LAYOUT.zones, ARCHIVE_SURVEY_ZONES);
  for (const zone of ARCHIVE_SURVEY_ZONES) {
    assert(zone.polygon.length >= 4, `${zone.id} polygon`);
    assert(zone.bounds.every(Number.isFinite), `${zone.id} finite bounds`);
    const [minX, minZ, maxX, maxZ] = zone.bounds;
    assert(minX < maxX && minZ < maxZ, `${zone.id} ordered bounds`);
  }
});

test("point, room and floor helpers resolve implemented fabric without inventing floors", () => {
  assert.equal(archiveSurveyFloorAt(-6.4)?.id, "sublevel-2");
  assert.equal(archiveSurveyFloorAt(-5), undefined);
  assert.equal(archiveSurveyRoomAt([0, 0], 0)?.id, "carrel-7b");
  assert.equal(archiveSurveyRoomAt([21.64, -13.2], 0)?.id, "records-room");
  assert.equal(archiveSurveyRoomAt([-21.64, -13.2], 0), undefined);
  assert(archiveSurveyZonesAt([21.64, 19.5], -9.6).some((z) => z.id === "stair-landing-sublevel-3"));
  assert(archiveSurveyPointInPolygon([3.5, 6], ARCHIVE_SURVEY_ZONES.find((z) => z.id === "carrel-7b").polygon));
});

test("routing crosses implemented doors and stairs but rejects restricted portals", () => {
  const toRecords = archiveSurveyRoute("carrel-7b", "records-room");
  assert(toRecords, "expected implemented route to records room");
  assert(toRecords.edgeIds.some((id) => id.includes("repository-corridor-door")));
  const underground = archiveSurveyRoute("stair-landing-ground", "stair-landing-sublevel-3");
  assert.equal(underground?.edgeIds.length, 3);
  assert.equal(archiveSurveyRoute("east-main-corridor", "east-cataloguing"), undefined);
  assert(archiveSurveyRoute("east-main-corridor", "east-cataloguing", { includeRestricted: true }));
});

test("UI helpers expose floor, zone, computed plans and live door-aware routes", () => {
  assert.equal(archiveFloorAt(-3.2)?.id, "sublevel-1");
  assert.equal(archiveZoneAt(0, 0, "ground")?.id, "carrel-7b");
  assert.deepEqual(ARCHIVE_SURVEY_FLOOR_PLANS.find((plan) => plan.floorId === "sublevel-3")?.bounds, [20.54, 19.2, 22.74, 23.84]);
  assert.equal(archiveRouteBetweenZones("carrel-7b", "records-room", () => false), undefined);
  assert(archiveRouteBetweenZones("carrel-7b", "records-room", () => true));
});
