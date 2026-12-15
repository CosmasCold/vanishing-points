import type { ExpeditionRecord, FieldAnnotation } from "../../expedition/types";
import { caseDisplayName, OUTCOME_LABELS } from "../../expedition/types";
import { caseRoute } from "../../caseRoutes";
import { isRecordDiscoverable, normalizeReference } from "./recordSchema";
import type { ArchiveRecord, RecordMedia } from "./recordSchema";

/**
 * Builds the A.R.I.S. index from genuine runtime holdings.
 *
 * Sources: the measured Archive survey (zones, levels, portals, photographic
 * plates), the shared expedition records and incident reports, opened case
 * files, and the permanent physical register. Nothing here is authored fiction:
 * if the investigator has not measured, travelled or been issued a file, the
 * holding does not exist in the index.
 */

export interface RecordsZone {
  id: string;
  label: string;
  kind: "room" | "corridor" | "stairwell" | "landing" | "portal";
  floorId: string;
  elevation: number;
  bounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number];
  initiallyKnown: boolean;
  restriction: { kind: string; traversable: boolean; note?: string };
  source: string;
}

export interface RecordsFloor {
  id: string;
  label: string;
  elevation: number;
  underground: boolean;
  initiallyKnown: boolean;
}

export interface RecordsDoor {
  id: string;
  label: string;
  connects: readonly [string, string];
  restriction: { kind: string; traversable: boolean; note?: string };
}

export interface RecordsPlate {
  id: string;
  src: string;
  alt: string;
  caption: string;
  plate: string;
  /** Zone that has to be surveyed before the plate is accessioned. */
  zones?: readonly string[];
  initiallyKnown?: boolean;
}

export interface ArchiveStationRecordSource {
  designation: string;
  systemName: string;
  systemSubtitle: string;
  station: string;
}

export interface ArchiveRecordsInput {
  zones: readonly RecordsZone[];
  floors: readonly RecordsFloor[];
  doors: readonly RecordsDoor[];
  plates: readonly RecordsPlate[];
  expeditions: readonly ExpeditionRecord[];
  annotations: readonly FieldAnnotation[];
  revealedZones: readonly string[];
  discoveredReferences: readonly string[];
  openedCaseIds: readonly string[];
  /** Entries on the permanent physical register. */
  registerEntries: number;
  /** Pass 1 narrative holdings already gated by the caller (unlocked only). */
  narrativeHoldings?: readonly ArchiveRecord[];
  station: ArchiveStationRecordSource;
}

export const PHOTOGRAPHIC_REGISTER: readonly RecordsPlate[] = [
  {
    id: "PHO-01",
    src: "/assets/archive/archive-reading-hall.jpg",
    alt: "Archive reading hall with tall windows, reading tables and shelving in low light",
    caption: "Reading hall · north light, catalogued tables and shelving",
    plate: "PLATE 01",
    initiallyKnown: true,
  },
  {
    id: "PHO-02",
    src: "/assets/archive/archive-corridor.jpg",
    alt: "Oxide-green archive corridor with service doors and stored fabric",
    caption: "East transverse corridor · service doors and stored fabric",
    plate: "PLATE 02",
    zones: ["east-transverse", "west-transverse"],
  },
  {
    id: "PHO-03",
    src: "/assets/archive/archive-repository.jpg",
    alt: "Central repository with rolling stacks and a narrow aisle",
    caption: "Central repository · rolling stacks, aisle 3",
    plate: "PLATE 03",
    zones: ["repository"],
  },
  {
    id: "PHO-04",
    src: "/assets/archive/carrel-7b.jpg",
    alt: "Carrel 7-B reading desk and lamp",
    caption: "Carrel 7-B · reader's desk, lamp and east window",
    plate: "PLATE 04",
    zones: ["carrel-7b"],
  },
];

const ZONE_CLASS: Record<RecordsZone["kind"], string> = {
  room: "Room",
  corridor: "Corridor",
  stairwell: "Stairwell",
  landing: "Landing",
  portal: "Portal / threshold",
};

const SURVEY = "Greater Archive survey";
const INSTITUTION = "Greater Archive Registry";

function zoneArea(zone: RecordsZone): number {
  const [minX, minZ, maxX, maxZ] = zone.bounds;
  return Math.max(0, maxX - minX) * Math.max(0, maxZ - minZ);
}

function metres(value: number): string {
  return `${value.toFixed(2)} m`;
}

function area(value: number): string {
  return `${value.toFixed(1)} m²`;
}

function isoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

export function expeditionDesignation(record: ExpeditionRecord): string {
  const caseNumber = record.caseId.replace("case-", "").padStart(3, "0");
  return `VP-${caseNumber}-${String(record.number).padStart(3, "0")}`;
}

function durationLabel(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min`;
}

function zoneRecord(zone: RecordsZone, input: ArchiveRecordsInput, floorLabel: string): ArchiveRecord {
  const connected = input.doors.filter((door) => door.connects.includes(zone.id));
  const [, minZ, , maxZ] = zone.bounds;
  const [minX] = zone.bounds;
  const fabric = [
    ["Zone class", ZONE_CLASS[zone.kind]],
    ["Level", floorLabel],
    ["Elevation", `${zone.elevation.toFixed(1)} m`],
    ["Surveyed extent", `${metres(minX)}–${metres(zone.bounds[2])} X · ${metres(minZ)}–${metres(maxZ)} Z`],
    ["Floor area", area(zoneArea(zone))],
    ["Survey source", zone.source],
  ] as const;

  const access = zone.restriction.traversable
    ? "Open access. Fabric is traversable and continues beyond this threshold."
    : zone.restriction.note ?? "Access is held by the registry. No traversable fabric is recorded beyond this threshold.";

  const sections: ArchiveRecord["sections"][number][] = [
    { heading: "Measured fabric", body: "", fields: fabric },
    { heading: "Access", body: access },
  ];
  if (connected.length) {
    sections.push({
      heading: "Connected fabric",
      body: connected.map((door) => `${door.label} — ${door.restriction.note ?? "open threshold"}`).join("\n"),
      fields: connected.map((door) => [door.label, door.restriction.traversable ? "Threshold in use" : "Threshold held"] as const),
    });
  }

  return {
    id: `SUR-${zone.id.toUpperCase()}`,
    designation: `SUR-${zone.id.toUpperCase()}`,
    title: zone.label,
    category: "survey",
    typeLabel: "Zone survey",
    caseId: null,
    date: null,
    author: SURVEY,
    summary: `${ZONE_CLASS[zone.kind]} survey · ${floorLabel} · ${area(zoneArea(zone))} measured`,
    sections,
    references: connected.map((door) => (door.connects[0] === zone.id ? door.connects[1] : door.connects[0])),
    relatedCaseIds: [],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { initiallyKnown: zone.initiallyKnown, zones: [zone.id] },
    redactions: [],
    keywords: [zone.id, zone.label, zone.kind, zone.source, "survey", "floor", "fabric"],
  };
}

function floorRecord(floor: RecordsFloor, zones: readonly RecordsZone[]): ArchiveRecord {
  const surveyed = zones.filter((zone) => zone.floorId === floor.id);
  const measured = surveyed.reduce((total, zone) => total + zoneArea(zone), 0);
  const rooms = surveyed.filter((zone) => zone.kind === "room").length;
  const portals = surveyed.filter((zone) => zone.kind === "portal").length;

  return {
    id: `SUR-${floor.id.toUpperCase()}`,
    designation: `SUR-${floor.id.toUpperCase()}`,
    title: `${floor.label} — floor drawing`,
    category: "survey",
    typeLabel: "Floor drawing",
    caseId: null,
    date: null,
    author: SURVEY,
    summary: `Survey drawing compiled from measured fabric · ${rooms} rooms · ${area(measured)}`,
    sections: [
      {
        heading: "Drawing register",
        body: "",
        fields: [
          ["Level", floor.label],
          ["Storey elevation", `${floor.elevation.toFixed(1)} m${floor.underground ? " (below grade)" : ""}`],
          ["Rooms measured", String(rooms)],
          ["Portals recorded", String(portals)],
          ["Measured floor area", area(measured)],
        ],
      },
      {
        heading: "Sheet note",
        body:
          "This drawing is compiled only from fabric the survey has measured. Rooms, thresholds and stair shafts not yet entered are absent from the sheet rather than estimated.",
      },
    ],
    references: surveyed.filter((zone) => zone.kind !== "landing").map((zone) => `SUR-${zone.id.toUpperCase()}`),
    relatedCaseIds: [],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { initiallyKnown: floor.initiallyKnown, zones: surveyed.map((zone) => zone.id) },
    redactions: [],
    keywords: [floor.id, floor.label, "drawing", "plan", "level", "survey"],
  };
}

function holdNoticeRecord(zone: RecordsZone, floorLabel: string): ArchiveRecord {
  const requirement = "CLEARANCE LEVEL 2";
  return {
    id: `RES-${zone.id.toUpperCase()}`,
    designation: `RES-${zone.id.toUpperCase()}`,
    title: `${zone.label} — hold notice`,
    category: "restricted",
    typeLabel: "Hold notice",
    caseId: null,
    date: null,
    author: INSTITUTION,
    summary: `Holding withheld at ${zone.label.toLowerCase()} · ${floorLabel}`,
    sections: [
      {
        heading: "Holding",
        body: `${zone.label} carries a registry hold. The fabric is recorded on the survey but its contents are not released through this terminal.`,
        fields: [
          ["Level", floorLabel],
          ["Hold class", zone.restriction.kind === "unimplemented-beyond" ? "Unsurveyed threshold" : "Secured enclosure"],
          ["Clearance required", requirement],
        ],
      },
    ],
    references: [`SUR-${zone.id.toUpperCase()}`],
    relatedCaseIds: [],
    media: [],
    access: { level: "restricted", requirement },
    discovery: { initiallyKnown: zone.initiallyKnown, zones: [zone.id] },
    redactions: [
      {
        heading: "Holding description",
        reason: `Withheld under ${requirement.toLowerCase()}.`,
        lines: 4,
      },
    ],
    keywords: [zone.id, zone.label, "hold", "restricted", "clearance", "registry"],
  };
}

function accessScheduleRecord(zones: readonly RecordsZone[]): ArchiveRecord {
  const heldPortals = zones.filter((zone) => zone.kind === "portal" && !zone.restriction.traversable);
  const secured = zones.filter((zone) => zone.kind === "room" && !zone.restriction.traversable);
  const rows = [...heldPortals, ...secured]
    .slice(0, 14)
    .map((zone) => [zone.label, zone.restriction.note ?? "Registry hold"] as const);

  return {
    id: "MEM-ACC-01",
    designation: "MEM-ACC-01",
    title: "Access control schedule — surveyed fabric",
    category: "memorandum",
    typeLabel: "Standing instruction",
    caseId: null,
    date: null,
    author: INSTITUTION,
    summary: `Standing access schedule · ${rows.length} thresholds recorded on the survey`,
    sections: [
      {
        heading: "Instruction",
        body:
          "Thresholds listed below are held by the registry. Investigators may record their fabric but may not pass, photograph or retrieve material beyond them without a written clearance.",
      },
      rows.length
        ? { heading: "Held thresholds (abridged to surveyed fabric)", body: "", fields: rows }
        : { heading: "Held thresholds", body: "No held threshold has been surveyed on this level." },
      {
        heading: "Schedule note",
        body: "The full schedule is held at the registry desk. This terminal prints only those thresholds already recorded by the investigator's survey.",
      },
    ],
    references: [...heldPortals, ...secured].slice(0, 14).map((zone) => `SUR-${zone.id.toUpperCase()}`),
    relatedCaseIds: [],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { initiallyKnown: true },
    redactions: [],
    keywords: ["access", "schedule", "clearance", "policy", "memorandum", "registry", "held"],
  };
}

function plateRecord(plate: RecordsPlate): ArchiveRecord {
  const media: RecordMedia = { src: plate.src, alt: plate.alt, caption: plate.caption, plate: plate.plate };
  return {
    id: plate.id,
    designation: plate.id,
    title: plate.caption,
    category: "photographic",
    typeLabel: "Photographic plate",
    caseId: null,
    date: null,
    author: "Archive survey photographic register",
    summary: `${plate.plate} · ${plate.caption}`,
    sections: [
      {
        heading: "Plate register",
        body: "",
        fields: [
          ["Plate", plate.plate],
          ["Register", "Survey photographic register"],
          ["Emulsion", "Silver gelatin, contact print"],
          ["Negative", "Held by the registry"],
        ],
      },
    ],
    references: [],
    relatedCaseIds: [],
    media: [media],
    access: { level: "institutional", requirement: null },
    discovery: plate.initiallyKnown ? { initiallyKnown: true } : { zones: plate.zones ?? [] },
    redactions: [],
    keywords: [plate.id, plate.plate, "photograph", "plate", "register", plate.caption],
  };
}

function caseFileRecord(
  caseId: string,
  expeditions: readonly ExpeditionRecord[],
  annotations: readonly FieldAnnotation[],
): ArchiveRecord {
  const forCase = expeditions.filter((record) => record.caseId === caseId);
  const route = caseRoute(caseId);
  const distance = forCase.reduce((total, record) => total + record.distance, 0);
  const incidents = forCase.reduce((total, record) => total + record.incidents.length, 0);
  const last = [...forCase].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];
  const notes = annotations.filter((annotation) => annotation.caseId === caseId).length;
  const designation = `CASE-${caseId.replace("case-", "")}`;
  const latest = isoDate(last?.startedAt);

  return {
    id: designation,
    designation,
    title: `${caseDisplayName(caseId)} — case file`,
    category: "case-file",
    typeLabel: "Investigator file",
    caseId,
    date: latest,
    author: "Field investigation office",
    summary: forCase.length
      ? `${forCase.length} expedition${forCase.length === 1 ? "" : "s"} logged · ${(distance / 1000).toFixed(2)} km travelled`
      : "File opened. No expedition logged against this file.",
    sections: [
      {
        heading: "File",
        body: "",
        fields: [
          ["Designation", designation],
          ["Subject", caseDisplayName(caseId)],
          ["Repository route", route ? `/${route.location}` : "Registry index"],
          ["Scene record", route?.scene ?? "not instantiated"],
        ],
      },
      forCase.length
        ? {
            heading: "Field activity",
            body: "",
            fields: [
              ["Expeditions", String(forCase.length)],
              ["Distance travelled", `${(distance / 1000).toFixed(2)} km`],
              ["Incidents recorded", String(incidents)],
              ["Field notes", String(notes)],
              ["Last expedition", latest ?? "undated"],
              ["Last outcome", last ? OUTCOME_LABELS[last.outcome] : "—"],
            ],
          }
        : { heading: "Field activity", body: "No expedition has returned from this file." },
      {
        heading: "Expedition records",
        body: forCase.length
          ? forCase.map((record) => `${expeditionDesignation(record)} · ${isoDate(record.startedAt) ?? "undated"}`).join("\n")
          : "No expedition record is attached.",
      },
    ],
    references: forCase.map(expeditionDesignation),
    relatedCaseIds: [],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { initiallyKnown: true },
    redactions: [],
    keywords: [caseId, designation, caseDisplayName(caseId), route?.location ?? "", "case", "file", "subject"],
  };
}

function expeditionRecordEntry(record: ExpeditionRecord): ArchiveRecord {
  const id = expeditionDesignation(record);
  const incidents = record.incidents;
  return {
    id,
    designation: id,
    title: `${record.caseName} · expedition ${record.number}`,
    category: "expedition",
    typeLabel: "Expedition record",
    caseId: record.caseId,
    date: isoDate(record.startedAt),
    author: "Field investigation office",
    summary: `${OUTCOME_LABELS[record.outcome]} · ${durationLabel(record.durationMs)} · ${(record.distance / 1000).toFixed(2)} km`,
    sections: [
      {
        heading: "Expedition",
        body: "",
        fields: [
          ["Designation", id],
          ["Case", caseDisplayName(record.caseId)],
          ["Started", record.startedAt.replace("T", " ").slice(0, 16) + " UTC"],
          ["Concluded", record.endedAt ? record.endedAt.replace("T", " ").slice(0, 16) + " UTC" : "record still open"],
          ["Duration", durationLabel(record.durationMs)],
          ["Outcome", OUTCOME_LABELS[record.outcome]],
          ["Termination", record.terminationReason ?? "—"],
        ],
      },
      {
        heading: "Field returns",
        body: "",
        fields: [
          ["Distance travelled", `${(record.distance / 1000).toFixed(2)} km`],
          ["Areas visited", String(record.areasVisited.length)],
          ["Discoveries", String(record.discoveries)],
          ["Documents", String(record.documents)],
          ["Photographs", String(record.photographs)],
          ["Surveys", String(record.surveys)],
          ["Incidents", String(incidents.length)],
          ["Greatest fall", record.maxFallDistance > 0 ? `${record.maxFallDistance.toFixed(2)} m` : "none recorded"],
        ],
      },
      {
        heading: "Route",
        body: record.route.length
          ? record.route
              .slice(0, 6)
              .map(
                (sample) =>
                  `t+${Math.round(sample.t / 1000)}s · ${sample.x.toFixed(1)}, ${sample.z.toFixed(1)} · ${sample.y.toFixed(1)} m${sample.floor ? ` · ${sample.floor}` : ""}`,
              )
              .join("\n")
          : "No route samples were retained for this expedition.",
      },
    ],
    references: incidents.map((_, index) => `${id}/INC-${index + 1}`),
    relatedCaseIds: [record.caseId],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { requiresExpedition: true },
    redactions: [],
    keywords: [id, record.caseName, record.caseId, OUTCOME_LABELS[record.outcome], "expedition", "field", "record"],
  };
}

function incidentRecordEntry(record: ExpeditionRecord, index: number): ArchiveRecord {
  const expeditionId = expeditionDesignation(record);
  const incident = record.incidents[index];
  const id = `${expeditionId}/INC-${index + 1}`;
  const position = `${incident.x.toFixed(1)}, ${incident.z.toFixed(1)} · ${incident.y.toFixed(1)} m`;
  return {
    id,
    designation: id,
    title: `${record.caseName} · incident ${index + 1}`,
    category: "incident",
    typeLabel: "Incident report",
    caseId: record.caseId,
    date: isoDate(record.startedAt),
    author: "Field investigation office",
    summary: incident.summary,
    sections: [
      {
        heading: "Incident",
        body: "",
        fields: [
          ["Designation", id],
          ["Expedition", expeditionId],
          ["Class", incident.classification],
          ["Kind", incident.kind],
          ["Occurred at", `t+${Math.round(incident.at / 1000)}s`],
          ["Position", position],
          ["Level", incident.floor ?? "not recorded"],
          ["Fall distance", incident.fallDistance > 0 ? `${incident.fallDistance.toFixed(2)} m` : "—"],
          ["Impact speed", incident.impactSpeed > 0 ? `${incident.impactSpeed.toFixed(2)} m/s` : "—"],
          ["Surface", incident.surface],
          ["Investigator caused", incident.playerCaused ? "yes" : "no — technical recovery"],
        ],
      },
      { heading: "Recorded event", body: incident.summary },
    ],
    references: [expeditionId],
    relatedCaseIds: [record.caseId],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { requiresExpedition: true },
    redactions: [],
    keywords: [id, incident.summary, incident.kind, incident.classification, "incident", "report"],
  };
}

function registerRecord(input: ArchiveRecordsInput): ArchiveRecord {
  const latest = [...input.expeditions].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];
  return {
    id: "ARCH-REG-01",
    designation: "ARCH-REG-01",
    title: "Permanent expedition register",
    category: "memorandum",
    typeLabel: "Register",
    caseId: null,
    date: isoDate(latest?.startedAt),
    author: INSTITUTION,
    summary: `Physical register held in the records room · ${input.registerEntries} entries`,
    sections: [
      {
        heading: "Register",
        body:
          "The permanent register is a bound volume kept on the records room stand. Each field expedition is entered by hand at the desk and countersigned on return.",
        fields: [
          ["Entries", String(input.registerEntries)],
          ["Custody", "Records room · register stand"],
          ["Medium", "Ink on rag paper"],
          ["Electronic copy", latest ? `latest entry ${isoDate(latest.startedAt) ?? "undated"}` : "none"],
        ],
      },
      {
        heading: "Register note",
        body: "This index entry mirrors the physical volume. Corrections are made at the desk, not at this terminal.",
      },
    ],
    references: input.expeditions.map(expeditionDesignation),
    relatedCaseIds: [],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { references: ["ARCH-REG-01"] },
    redactions: [],
    keywords: ["register", "physical", "desk", "entries", "ARCH-REG-01"],
  };
}

function stationRecord(
  station: ArchiveStationRecordSource,
  records: readonly ArchiveRecord[],
): ArchiveRecord {
  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.category, (counts.get(record.category) ?? 0) + 1);
  const surveyCount = counts.get("survey") ?? 0;
  const expeditionCount = counts.get("expedition") ?? 0;
  const incidentCount = counts.get("incident") ?? 0;
  const restrictedCount = counts.get("restricted") ?? 0;

  return {
    id: station.designation,
    designation: station.designation,
    title: `${station.systemName} — station record`,
    category: "memorandum",
    typeLabel: "Station record",
    caseId: null,
    date: null,
    author: "Institutional computing",
    summary: `${station.systemSubtitle} · ${station.station}`,
    sections: [
      {
        heading: "Station",
        body: "",
        fields: [
          ["Designation", station.designation],
          ["System", `${station.systemName} — ${station.systemSubtitle}`],
          ["Installed at", station.station],
          ["Mode", "Read-only catalogue"],
          ["Holdings indexed", String(records.length)],
        ],
      },
      {
        heading: "Holdings summary",
        body: "",
        fields: [
          ["Surveyed fabric", String(surveyCount)],
          ["Expedition records", String(expeditionCount)],
          ["Incident reports", String(incidentCount)],
          ["Held material", String(restrictedCount)],
        ],
      },
      {
        heading: "Notice",
        body:
          "Holdings are released to this station only after they have been discovered in the field or issued to the investigator. The index reports what it holds, never what it does not.",
      },
    ],
    references: [],
    relatedCaseIds: [],
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { initiallyKnown: true },
    redactions: [],
    keywords: [station.designation, station.systemName, "station", "terminal", "A.R.I.S."],
  };
}

const CASE_ORDER = [
  "case-01", "case-02", "case-03", "case-04", "case-05", "case-06", "case-07",
  "case-08", "case-09", "case-10", "case-11", "case-12", "case-13", "case-14", "case-15",
];

export function buildArchiveRecords(input: ArchiveRecordsInput): ArchiveRecord[] {
  const floorLabels = new Map(input.floors.map((floor) => [floor.id, floor.label]));
  // Only surveyed fabric enters the index. Undiscovered rooms, thresholds and
  // their door labels are absent, so counts and cross references cannot leak.
  const revealed = new Set(input.revealedZones);
  const zoneIsKnown = (zone: RecordsZone) => zone.initiallyKnown || revealed.has(zone.id);
  const knownZoneIds = new Set(input.zones.filter(zoneIsKnown).map((zone) => zone.id));
  const knownDoors = input.doors.filter(
    (door) => knownZoneIds.has(door.connects[0]) && knownZoneIds.has(door.connects[1]),
  );
  const knownZones = input.zones.filter(zoneIsKnown);
  const zoneInput: ArchiveRecordsInput = { ...input, doors: knownDoors };
  const records: ArchiveRecord[] = [];

  for (const floor of input.floors) records.push(floorRecord(floor, knownZones));
  for (const zone of knownZones) {
    records.push(zoneRecord(zone, zoneInput, floorLabels.get(zone.floorId) ?? zone.floorId));
  }
  for (const zone of knownZones) {
    if (zone.restriction.kind !== "none") {
      records.push(holdNoticeRecord(zone, floorLabels.get(zone.floorId) ?? zone.floorId));
    }
  }
  records.push(accessScheduleRecord(knownZones));

  for (const plate of input.plates) records.push(plateRecord(plate));

  const caseIds = new Set<string>([...input.openedCaseIds, ...input.expeditions.map((record) => record.caseId)]);
  for (const caseId of CASE_ORDER) {
    if (caseIds.has(caseId)) records.push(caseFileRecord(caseId, input.expeditions, input.annotations));
  }
  for (const caseId of caseIds) {
    if (!CASE_ORDER.includes(caseId)) records.push(caseFileRecord(caseId, input.expeditions, input.annotations));
  }

  for (const record of input.expeditions) {
    records.push(expeditionRecordEntry(record));
    record.incidents.forEach((_, index) => records.push(incidentRecordEntry(record, index)));
  }

  if (input.narrativeHoldings) records.push(...input.narrativeHoldings);

  if (input.registerEntries >= 0) records.push(registerRecord(input));
  const discoveryContext = {
    revealedZones: revealed,
    discoveredReferences: new Set(input.discoveredReferences.map(normalizeReference)),
    expeditionCaseIds: new Set(input.expeditions.map((record) => record.caseId)),
  };
  records.push(
    stationRecord(
      input.station,
      records.filter((record) => isRecordDiscoverable(record, discoveryContext)),
    ),
  );

  return records.sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.id.localeCompare(b.id);
  });
}
