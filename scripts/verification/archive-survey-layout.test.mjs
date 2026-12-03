import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// The layout modules use the game's bundler-style extensionless imports, which
// Node's ESM resolver does not attempt on its own.
register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const {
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
} = await import("../../lib/archive/archiveSurveyLayout.ts");
const { resolveArchiveDepartmentMovement } = await import("../../lib/archive/archiveDepartmentLayout.ts");
const { ARCHIVE_FLOOR2_DOORS, resolveArchiveFloor2Movement } = await import(
  "../../lib/archive/archiveFloor2Layout.ts",
);
const { ARCHIVE_FLOOR4_DOORS, resolveArchiveFloor4Movement } = await import(
  "../../lib/archive/archiveFloor4Layout.ts",
);
const { ARCHIVE_FLOOR1_DOORS, resolveArchiveFloor1Movement } = await import(
  "../../lib/archive/archiveFloor1Layout.ts",
);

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
  assert.deepEqual(ARCHIVE_SURVEY_FLOORS.map((f) => [f.id, f.label, f.underground]), [
    ["floor-4", "Floor 4 — Observatory & Attic", false],
    ["floor-3", "Floor 3 — Main Archive", false],
    ["floor-2", "Floor 2 — General Archives", false],
    ["floor-1", "Floor 1 — Restricted Records & Administration", false],
    ["basement-b", "Basement B — Basement & Archival Vault", true],
  ]);
  assert.deepEqual(ARCHIVE_SURVEY_FLOORS.map((f) => f.elevation), [4, 0, -4, -8, -12]);
  assert.deepEqual(ARCHIVE_SURVEY_STAIRS.map((s) => [s.fromElevation, s.intermediateElevation, s.toElevation]), [
    [4, 2, 0], [0, -2, -4], [-4, -6, -8], [-8, -10, -12],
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

test("uninstantiated branches remain restricted while new department rooms are mapped", () => {
  for (const id of ["west-records-room", "west-stairwell", "west-file-vault"]) {
    const portal = ARCHIVE_SURVEY_ZONES.find((z) => z.id === id);
    assert.equal(portal?.kind, "portal");
    assert.equal(portal?.restriction.kind, "unimplemented-beyond");
    assert.equal(portal?.restriction.traversable, false);
  }
  assert.equal(ARCHIVE_SURVEY_ZONES.find((z) => z.id === "east-cataloguing")?.kind, "room");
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
  assert.equal(archiveSurveyFloorAt(4)?.id, "floor-4");
  assert.equal(archiveSurveyFloorAt(0)?.id, "floor-3");
  assert.equal(archiveSurveyFloorAt(-4)?.id, "floor-2");
  assert.equal(archiveSurveyFloorAt(-8)?.id, "floor-1");
  assert.equal(archiveSurveyFloorAt(-12)?.id, "basement-b");
  assert.equal(archiveSurveyFloorAt(-5), undefined);
  assert.equal(archiveSurveyRoomAt([0, 0], 0)?.id, "carrel-7b");
  assert.equal(archiveSurveyRoomAt([21.64, -13.2], 0)?.id, "records-room");
  assert.equal(archiveSurveyRoomAt([-21.64, -13.2], 0), undefined);
  assert(archiveSurveyZonesAt([21.64, 19.5], -12).some((z) => z.id === "stair-landing-basement-b"));
  assert(archiveSurveyPointInPolygon([3.5, 6], ARCHIVE_SURVEY_ZONES.find((z) => z.id === "carrel-7b").polygon));
});

test("routing crosses implemented doors and stairs but rejects restricted portals", () => {
  const toRecords = archiveSurveyRoute("carrel-7b", "records-room");
  assert(toRecords, "expected implemented route to records room");
  assert(toRecords.edgeIds.some((id) => id.includes("repository-corridor-door")));
  assert(archiveSurveyRoute("east-main-corridor", "east-cataloguing"));
  const underground = archiveSurveyRoute("stair-landing-floor-3", "stair-landing-basement-b");
  assert.equal(underground?.edgeIds.length, 3);
  assert.equal(archiveSurveyRoute("east-storage-wing", "east-secure-computing"), undefined);
  assert(archiveSurveyRoute("east-storage-wing", "east-secure-computing", { includeRestricted: true }));
});

test("department movement respects door state, room exits, west transforms and security glass", () => {
  const eastOpenDoors = new Set(["CATALOGUING"]);
  const entry = resolveArchiveDepartmentMovement({
    current: { x: 12.94, z: 11.3 },
    next: { x: 12.94, z: 11.9 },
    wing: "east",
    openDoors: eastOpenDoors,
  });
  assert.equal(entry?.roomId, "east-cartography");
  assert(entry.z > 11.625, "open door should permit room entry");

  assert.equal(resolveArchiveDepartmentMovement({
    current: { x: 12.94, z: 11.3 },
    next: { x: 12.94, z: 11.9 },
    wing: "east",
    openDoors: new Set(),
  }), undefined);

  const closedExit = resolveArchiveDepartmentMovement({
    current: { x: 12.94, z: 12.2 },
    next: { x: 12.94, z: 11.3 },
    wing: "east",
    openDoors: new Set(),
  });
  assert(closedExit && closedExit.z >= 11.905, "closed door should keep the player in the room");

  const furnitureCollision = resolveArchiveDepartmentMovement({
    current: { x: 13.09, z: 15.2625 },
    next: { x: 13.09, z: 15.2625 },
    wing: "east",
    openDoors: eastOpenDoors,
  });
  assert(furnitureCollision);
  assert(
    Math.abs(furnitureCollision.x - 13.09) > 1 || Math.abs(furnitureCollision.z - 15.2625) > 0.8,
    "cartography table should have a physical collision volume",
  );

  const westEntry = resolveArchiveDepartmentMovement({
    current: { x: -12.94, z: 8.6 },
    next: { x: -12.94, z: 8.0 },
    wing: "west",
    openDoors: new Set(["west/CATALOGUING"]),
  });
  assert.equal(westEntry?.roomId, "west-communications");
  assert(westEntry.z < 8.375, "west transform should permit room entry");

  const glassStop = resolveArchiveDepartmentMovement({
    current: { x: 18.44, z: 7.6 },
    next: { x: 18.44, z: 7.0 },
    wing: "east",
    openDoors: new Set(["STORAGE WING"]),
  });
  assert(glassStop && glassStop.z > 7.15, "security glass should block entry into the computer enclosure");
});

test("Floor 3 survey includes finished departments and the sealed computer enclosure", () => {
  const eastCartographyBounds = ARCHIVE_SURVEY_ZONES.find((z) => z.id === "east-cataloguing")?.bounds;
  assert(eastCartographyBounds?.every((value, index) => Math.abs(value - [10.44, 11.625, 15.44, 18.2][index]) < 1e-8));
  const westCommunicationsBounds = ARCHIVE_SURVEY_ZONES.find((z) => z.id === "west-cataloguing")?.bounds;
  assert(westCommunicationsBounds?.every((value, index) => Math.abs(value - [-15.44, 1.8, -10.44, 8.375][index]) < 1e-8));
  const secureZone = ARCHIVE_SURVEY_ZONES.find((z) => z.id === "east-secure-computing");
  assert.deepEqual(secureZone?.bounds, [17.19, 2.58, 19.69, 7.15]);
  assert.equal(secureZone?.restriction.traversable, false);
  const securityDoor = ARCHIVE_SURVEY_DOORS.find((door) => door.id === "security-door:east-computing");
  assert.equal(securityDoor?.restriction.kind, "closed-door");
  assert.equal(securityDoor?.connects[1], "east-secure-computing");
  for (const id of ["east-carrel-8a", "east-cataloguing", "east-conservation", "east-carrel-8b", "east-inspection-2", "east-storage-wing", "west-carrel-8a", "west-cataloguing", "west-conservation", "west-carrel-8b", "west-inspection-2", "west-storage-wing"]) {
    assert(ARCHIVE_SURVEY_FLOOR_PLANS.find((plan) => plan.floorId === "floor-3")?.footprints.some((footprint) => footprint.zoneId === id), `${id} must be drawn on Floor 3`);
  }
});

test("Floor 4 survey depicts the observatory, service rooms, doors and restricted roof access", () => {
  const floor4 = ARCHIVE_SURVEY_FLOOR_PLANS.find((plan) => plan.floorId === "floor-4");
  assert(floor4);
  for (const id of [
    "floor4-entrance",
    "floor4-observatory",
    "floor4-research-office",
    "floor4-optical-workshop",
    "floor4-records",
    "floor4-attic-storage",
    "floor4-mechanical-bay",
    "stair-landing-floor-4",
  ]) {
    assert(floor4.footprints.some((footprint) => footprint.zoneId === id), `${id} must be drawn`);
  }
  assert(floor4.features.some((feature) => feature.id === "observatory-inner-wall"));
  assert(floor4.features.some((feature) => feature.id === "dome-slit-track"));
  assert(floor4.features.some((feature) => feature.id === "restricted-roof-access"));
  assert.equal(ARCHIVE_SURVEY_DOORS.find((door) => door.id === "upper-archive-door")?.connects[1], "floor4-entrance");
  assert.equal(
    ARCHIVE_SURVEY_DOORS.find((door) => door.id === "upper-archive-door")?.restriction.traversable,
    true,
  );
  assert(archiveSurveyRoute("stair-landing-floor-4", "floor4-research-office"));
});

test("Floor 4 movement requires the stair door and internal room doors", () => {
  const stairToFloor = resolveArchiveFloor4Movement({
    current: { x: 21.64, z: 19.45 },
    next: { x: 21.64, z: 19.0 },
    openDoors: new Set(),
  });
  assert(stairToFloor && stairToFloor.z >= 19.47, "closed entrance door must block the threshold");

  const openEntrance = resolveArchiveFloor4Movement({
    current: { x: 21.64, z: 19.45 },
    next: { x: 21.64, z: 19.0 },
    openDoors: new Set([ARCHIVE_FLOOR4_DOORS.upper]),
  });
  assert(openEntrance && openEntrance.z < 19.2, "open entrance door must allow Floor 4 entry");

  const closedOfficeDoor = resolveArchiveFloor4Movement({
    current: { x: 25.64, z: 13.5 },
    next: { x: 26.5, z: 13.5 },
    openDoors: new Set(),
  });
  assert(closedOfficeDoor && closedOfficeDoor.x < 26.0, "closed office door must stop wall crossing");

  const openOfficeDoor = resolveArchiveFloor4Movement({
    current: { x: 25.64, z: 13.5 },
    next: { x: 26.5, z: 13.5 },
    openDoors: new Set([ARCHIVE_FLOOR4_DOORS.research]),
  });
  assert(openOfficeDoor && openOfficeDoor.x > 26.0, "open office door must permit room entry");
});

test("Floor 2 survey maps the repository, departments, windows and usable stair entrance", () => {
  const floor2 = ARCHIVE_SURVEY_FLOOR_PLANS.find((plan) => plan.floorId === "floor-2");
  assert(floor2);
  for (const id of [
    "floor2-vestibule",
    "floor2-repository",
    "floor2-conservation",
    "floor2-photographic",
    "floor2-microfilm",
    "floor2-intake",
    "floor2-research",
    "floor2-preservation",
    "stair-landing-floor-2",
  ]) {
    assert(floor2.footprints.some((footprint) => footprint.zoneId === id), `${id} must be drawn`);
  }
  assert.equal(ARCHIVE_SURVEY_DOORS.find((door) => door.id === "sublevel-archive-door")?.connects[1], "floor2-vestibule");
  assert.equal(
    ARCHIVE_SURVEY_DOORS.find((door) => door.id === "sublevel-archive-door")?.restriction.traversable,
    true,
  );
  assert.equal(
    ARCHIVE_SURVEY_DOORS.find((door) => door.id === "sublevel-archive-door")?.defaultOpen,
    false,
  );
  assert.equal(floor2.features.filter((feature) => feature.id.startsWith("floor2-shelf-aisle-")).length, 4);
  assert(floor2.features.some((feature) => feature.id === "floor2-catalogue-station"));
  assert.equal(floor2.features.filter((feature) => feature.id.startsWith("floor2-night-window-")).length, 4);
  assert(archiveSurveyRoute("stair-landing-floor-2", "floor2-conservation"));
  assert(archiveSurveyRoute("stair-landing-floor-2", "floor2-preservation"));
});

test("Floor 2 movement honors its doors, room walls and dense shelving collision", () => {
  const closedEntrance = resolveArchiveFloor2Movement({
    current: { x: 21.64, z: 19.45 },
    next: { x: 21.64, z: 19.0 },
    openDoors: new Set(),
  });
  assert(closedEntrance && closedEntrance.z > 19.2, "closed entrance must keep the investigator on the landing");

  const openEntrance = resolveArchiveFloor2Movement({
    current: { x: 21.64, z: 19.45 },
    next: { x: 21.64, z: 19.0 },
    openDoors: new Set([ARCHIVE_FLOOR2_DOORS.entrance]),
  });
  assert(openEntrance && openEntrance.z < 19.2, "open entrance must permit Floor 2 entry");

  const closedDepartment = resolveArchiveFloor2Movement({
    current: { x: 14.14, z: 6.2 },
    next: { x: 14.14, z: 5.7 },
    openDoors: new Set(),
  });
  assert(closedDepartment && closedDepartment.z > 6, "closed conservation door must block room entry");

  const openDepartment = resolveArchiveFloor2Movement({
    current: { x: 14.14, z: 6.2 },
    next: { x: 14.14, z: 5.7 },
    openDoors: new Set([ARCHIVE_FLOOR2_DOORS.conservation]),
  });
  assert(openDepartment && openDepartment.z < 6, "open conservation door must allow entry");

  const shelfCollision = resolveArchiveFloor2Movement({
    current: { x: 18.24, z: 10.8 },
    next: { x: 16.0, z: 10.8 },
    openDoors: new Set(),
  });
  const shelfLocalX = shelfCollision ? shelfCollision.x - 21.64 : Number.NaN;
  assert(
    shelfCollision && (shelfLocalX <= -5.87 - 0.27 || shelfLocalX >= -5.03 + 0.27),
    "shelf run must block traversal",
  );

  const telescopeCollision = resolveArchiveFloor4Movement({
    current: { x: 21.64, z: 13.0 },
    next: { x: 21.64, z: 13.5 },
    openDoors: new Set(),
  });
  assert(telescopeCollision && Math.abs(telescopeCollision.x - 21.64) > 0.8);
});

test("Floor 1 survey maps the entrance, departments, restricted repository and architecture", () => {
  const floor1 = ARCHIVE_SURVEY_FLOOR_PLANS.find((plan) => plan.floorId === "floor-1");
  assert(floor1);
  for (const id of [
    "floor1-entrance-vestibule",
    "floor1-reception-hall",
    "floor1-boardroom",
    "floor1-director-office",
    "floor1-admin-corridor",
    "floor1-secretariat",
    "floor1-personnel-records",
    "floor1-correspondence",
    "floor1-administration",
    "floor1-security-office",
    "floor1-document-examination",
    "floor1-restricted-repository",
    "floor1-exterior-portal",
    "stair-landing-floor-1",
  ]) {
    assert(floor1.footprints.some((footprint) => footprint.zoneId === id), `${id} must be drawn`);
  }
  assert(
    ARCHIVE_SURVEY_ZONES.filter((zone) => zone.floorId === "floor-1").every(
      (zone) => zone.discovery.reveal === "reach-floor",
    ),
    "reaching Floor 1 must survey the complete authored plan",
  );
  const stairDoor = ARCHIVE_SURVEY_DOORS.find((door) => door.id === "restricted-records-door");
  assert.deepEqual(stairDoor?.connects, ["stair-landing-floor-1", "floor1-entrance-vestibule"]);
  assert.equal(stairDoor?.restriction.traversable, true);
  assert.equal(stairDoor?.defaultOpen, false);
  for (const id of ["floor1-exterior-door", "floor1-door:restricted-repository"]) {
    assert.equal(ARCHIVE_SURVEY_DOORS.find((door) => door.id === id)?.restriction.traversable, false);
  }
  assert(floor1.features.some((feature) => feature.id === "floor1-principal-entrance"));
  assert.equal(floor1.features.filter((feature) => feature.id.startsWith("floor1-rain-window-")).length, 4);
  assert(floor1.features.some((feature) => feature.id === "floor1-security-station"));
  assert(floor1.features.some((feature) => feature.kind === "restricted"));
  assert(archiveSurveyRoute("stair-landing-floor-2", "floor1-security-office", () => true));
});

test("Floor 1 movement permits the stair and office doors while blocking locked thresholds and furnishings", () => {
  const closedStair = resolveArchiveFloor1Movement({
    current: { x: 21.64, z: 19.45 },
    next: { x: 21.64, z: 19.0 },
    openDoors: new Set(),
  });
  assert(closedStair && closedStair.z > 19.2, "closed stair door must keep the player on the landing");

  const openStair = resolveArchiveFloor1Movement({
    current: { x: 21.64, z: 19.45 },
    next: { x: 21.64, z: 19.0 },
    openDoors: new Set([ARCHIVE_FLOOR1_DOORS.stair]),
  });
  assert(openStair && openStair.z < 19.2, "open stair door must allow Floor 1 entry");

  const closedDirector = resolveArchiveFloor1Movement({
    current: { x: 25.1, z: 8.0 },
    next: { x: 25.7, z: 8.0 },
    openDoors: new Set(),
  });
  assert(closedDirector && closedDirector.x < 25.5, "closed director door must block room entry");
  const openDirector = resolveArchiveFloor1Movement({
    current: { x: 25.1, z: 8.0 },
    next: { x: 25.7, z: 8.0 },
    openDoors: new Set([ARCHIVE_FLOOR1_DOORS.director]),
  });
  assert(openDirector && openDirector.x > 25.5, "open director door must allow room entry");

  const closedRepository = resolveArchiveFloor1Movement({
    current: { x: 30.64, z: 15.2 },
    next: { x: 30.64, z: 15.8 },
    openDoors: new Set([ARCHIVE_FLOOR1_DOORS.restrictedRepository]),
  });
  assert(closedRepository && closedRepository.z < 15.5, "restricted repository must remain locked");

  const lockedExterior = resolveArchiveFloor1Movement({
    current: { x: 21.64, z: 0.5 },
    next: { x: 21.64, z: -0.5 },
    openDoors: new Set([ARCHIVE_FLOOR1_DOORS.exterior]),
  });
  assert(lockedExterior && lockedExterior.z >= 0, "locked exterior entrance must not permit leaving");

  const deskCollision = resolveArchiveFloor1Movement({
    current: { x: 21.64, z: 8.0 },
    next: { x: 21.64, z: 9.0 },
    openDoors: new Set(),
  });
  assert(deskCollision && (deskCollision.z < 8.5 || Math.abs(deskCollision.x - 21.64) > 1.4));
});

test("UI helpers expose floor, zone, computed plans and live door-aware routes", () => {
  assert.equal(archiveFloorAt(-4)?.id, "floor-2");
  assert.equal(archiveZoneAt(0, 0, "floor-3")?.id, "carrel-7b");
  assert.deepEqual(ARCHIVE_SURVEY_FLOOR_PLANS.find((plan) => plan.floorId === "basement-b")?.bounds, [10.64, 0, 32.64, 24.68]);
  assert.equal(archiveRouteBetweenZones("carrel-7b", "records-room", () => false), undefined);
  assert(archiveRouteBetweenZones("carrel-7b", "records-room", () => true));
});
