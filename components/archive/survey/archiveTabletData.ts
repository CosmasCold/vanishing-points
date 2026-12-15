/**
 * Archive tablet data provider for the shared Godot-port survey tablet.
 *
 * The Archive uses the same rugged tablet as every case (one presenter,
 * one host): this provider supplies the Archive's own plan content from the
 * existing survey authorities — archiveSurveyLayout zones/doors/floors, the
 * persisted revealed-zone set in the investigation store, and the live
 * Archive camera pose. The generic builder supplies status/inbox scaffolding
 * (condition gauges, field log); the plan and dossier are Archive-specific.
 * No new store, no parallel survey UI.
 */
import {
  ARCHIVE_SURVEY_DOORS,
  ARCHIVE_SURVEY_FLOOR_PLANS,
  ARCHIVE_SURVEY_FLOORS,
  ARCHIVE_SURVEY_ZONES,
  archiveSurveyFloorAt,
} from "@/lib/archive/archiveSurveyLayout";
import { buildGenericTabletData } from "@/components/shared/survey/tablet/tabletData";
import type { TabletUiData } from "@/components/shared/survey/tablet/TabletDisplaySurface";
import { narrativeSnapshot, useGameStore } from "@/stores/gameStore";
import { unlockedArchiveRecordsForSurface, visibleRecordSections } from "@/data/archiveRecords";
import { narrativeToolDefinition } from "@/data/narrativeTypes";
import { observedNarrativeEvidence } from "@/data/evidenceRegistry";

interface ArchivePoseRead {
  x: number;
  y: number;
  z: number;
  feetY: number;
  yaw: number;
}

function readArchivePose(): ArchivePoseRead | null {
  const controls = window.__archiveCameraControls;
  if (!controls) return null;
  const position = controls.getPosition();
  const feetY = controls.getStairFloorElevation();
  const yaw = controls.getYaw();
  if (![position.x, position.y, position.z, feetY, yaw].every(Number.isFinite)) {
    return null;
  }
  return { x: position.x, y: position.y, z: position.z, feetY, yaw };
}

export function doorIsOpen(
  door: (typeof ARCHIVE_SURVEY_DOORS)[number],
  keys: ReadonlySet<string>,
): boolean {
  return (
    keys.has(door.id) ||
    keys.has(door.label) ||
    keys.has(door.label.toUpperCase())
  );
}

export function buildArchiveTabletData(): TabletUiData {
  const base = buildGenericTabletData("archive");
  const store = useGameStore.getState();
  const revealed = new Set(store.archiveSurveyRevealed);
  const pose = readArchivePose();
  const floor =
    (pose ? archiveSurveyFloorAt(pose.feetY) : undefined) ??
    ARCHIVE_SURVEY_FLOORS.find((candidate) => candidate.id === "floor-3") ??
    ARCHIVE_SURVEY_FLOORS[0];

  const zoneVisible = (zoneId: string, initiallyKnown: boolean) =>
    initiallyKnown || revealed.has(zoneId);

  const openDoorKeys = new Set(window.__archiveOpenDoors ?? []);

  const structures = ARCHIVE_SURVEY_ZONES.filter(
    (zone) => zone.floorId === floor.id && zoneVisible(zone.id, zone.discovery.initiallyKnown),
  ).map((zone) => ({
    rect: [
      zone.bounds[0],
      zone.bounds[1],
      zone.bounds[2] - zone.bounds[0],
      zone.bounds[3] - zone.bounds[1],
    ] as [number, number, number, number],
    name: zone.label,
    kind: (zone.kind === "room" ? "field" : "utility") as "field" | "utility",
  }));

  const waypoints = ARCHIVE_SURVEY_DOORS.filter(
    (door) => door.floorId === floor.id && doorIsOpen(door, openDoorKeys),
  ).map((door) => ({
    pos: [door.center[0], door.center[1]] as [number, number],
    name: door.label,
    kind: "benchmark" as const,
    elev: `${floor.elevation.toFixed(0)} m`,
  }));

  const floorPlan = ARCHIVE_SURVEY_FLOOR_PLANS.find(
    (plan) => plan.floorId === floor.id,
  );
  // Fit to the revealed zones on this floor (the plan grows as discovery
  // accrues), falling back to the whole floor when nothing is revealed.
  const visibleZones = ARCHIVE_SURVEY_ZONES.filter(
    (zone) => zone.floorId === floor.id && zoneVisible(zone.id, zone.discovery.initiallyKnown),
  );
  const bounds =
    visibleZones.length > 0
      ? ([
          Math.min(...visibleZones.map((zone) => zone.bounds[0])) - 2,
          Math.min(...visibleZones.map((zone) => zone.bounds[1])) - 2,
          Math.max(...visibleZones.map((zone) => zone.bounds[2])) + 2,
          Math.max(...visibleZones.map((zone) => zone.bounds[3])) + 2,
        ] as const)
      : floorPlan?.bounds ?? ([-23, -28, 33, 21] as const);
  const planWidth = bounds[2] - bounds[0];
  const planHeight = bounds[3] - bounds[1];

  const floorLabelById = new Map(
    ARCHIVE_SURVEY_FLOORS.map((candidate) => [candidate.id, candidate.label]),
  );
  const snapshot = narrativeSnapshot(store);
  const narrativeDocs = unlockedArchiveRecordsForSurface("archive-tablet", snapshot).map((record) => ({
    id: record.id,
    title: `${record.id} · ${record.title}`,
    tag: "ARCHIVE RECORD",
    body: [
      record.summary,
      `[b]Observation[/b]  ${record.observation}`,
      `[b]Interpretation[/b]  ${record.interpretation}`,
      `[b]Mundane resolution[/b]  ${record.mundaneResolution}`,
      `[b]Residual[/b]  ${record.residual}`,
      ...visibleRecordSections(record, snapshot).map((section) => `[b]${section.heading}[/b]  ${section.body}`),
    ].join(String.fromCharCode(10)),
  }));
  const heldTools = snapshot.tools.map((toolId) => narrativeToolDefinition(toolId)?.label ?? toolId);
  const evidenceDocs = observedNarrativeEvidence(snapshot).map((item) => ({
    id: item.id,
    title: `${item.id} · ${item.claim.slice(0, 60)}`,
    tag: "CASE EVIDENCE",
    body: [
      item.observation,
      `[b]Interpretation[/b]  ${item.interpretation}`,
      `[b]Mundane resolution[/b]  ${item.mundaneResolution}`,
      `[b]Residual[/b]  ${item.residual}`,
    ].join(String.fromCharCode(10, 10)),
  }));

  const docs = [
    ...ARCHIVE_SURVEY_ZONES.filter((zone) =>
      zoneVisible(zone.id, zone.discovery.initiallyKnown),
    ).map((zone) => ({
      id: zone.id,
      title: zone.label,
      tag: zone.kind.toUpperCase(),
      body: `${floorLabelById.get(zone.floorId) ?? zone.floorId}\n\n[b]Extent[/b]  X ${zone.bounds[0]} … ${zone.bounds[2]} m · Z ${zone.bounds[1]} … ${zone.bounds[3]} m\n[b]Source[/b]  ${zone.source}`,
    })),
    ...narrativeDocs,
    ...evidenceDocs,
  ];

  return {
    ...base,
    apps: {
      ...base.apps,
      map: {
        title: "ARCHIVE FIELD SURVEY",
        subtitle: `REPOSITORY · ${floor.label.toUpperCase()}`,
      },
      docs: {
        ...base.apps.docs,
        subtitle: `${docs.length} SURVEY NOTES · REVEALED BY EXPLORATION`,
      },
    },
    plan: {
      kicker: `ARCHIVE PLAN · METRES · GRID NORTH UP (−Z)`,
      title: "The Archive",
      subtitle: floor.label,
      structures,
      tracks: [],
      waypoints,
      // Canvas host paint area is 1280x534 (see Wittenoom provider).
      fitZoom: Math.min(1280 / planWidth, 534 / planHeight),
      fitCenter: [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2],
      footerLegend: "REVEALED ZONE  ●   OPEN DOOR  ●",
      scaleNote: undefined,
      player: pose ? { pos: [pose.x, pose.z], yaw: pose.yaw } : null,
    },
    docs,
    docsKicker: "SURVEY NOTES",
    logEntries: [
      ...base.logEntries.slice(0, 2),
      { time: base.logEntries[2]?.time ?? "", text: "Archive plan loaded", kind: "info" as const },
      ...heldTools.map((label) => ({ time: base.logEntries[2]?.time ?? "", text: `Held: ${label}`, kind: "info" as const })),
      ...(snapshot.endingSelection
        ? [{ time: base.logEntries[2]?.time ?? "", text: `Custody stamped: ${snapshot.endingSelection}`, kind: "ok" as const }]
        : []),
    ],
  };
}
