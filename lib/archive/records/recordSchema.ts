/**
 * A.R.I.S. holdings schema.
 *
 * The records database is data-driven: every holding is described by the same
 * shape, so a future document found during an expedition is a data entry, not a
 * new screen. Discovery and access are first-class fields — the index may hold a
 * record that the investigator has not yet earned the right to see.
 */

export type RecordCategoryId =
  | "case-file"
  | "expedition"
  | "survey"
  | "historical"
  | "memorandum"
  | "personnel"
  | "photographic"
  | "incident"
  | "restricted";

export interface RecordCategory {
  id: RecordCategoryId;
  /** Three letter code used in result rows and printed indices. */
  code: string;
  label: string;
  blurb: string;
  /** Shown instead of results when the category holds nothing discoverable. */
  emptyNote: string;
}

export const RECORD_CATEGORIES: readonly RecordCategory[] = [
  {
    id: "case-file",
    code: "CAS",
    label: "Case files",
    blurb: "Investigator files opened in the repository",
    emptyNote: "No case file has been opened against this repository.",
  },
  {
    id: "expedition",
    code: "EXP",
    label: "Expedition records",
    blurb: "Field expeditions logged by this repository",
    emptyNote: "No expedition has been logged from this repository.",
  },
  {
    id: "survey",
    code: "SUR",
    label: "Architectural surveys",
    blurb: "Measured fabric, floor drawings and portals",
    emptyNote: "Survey holdings for this floor are not yet catalogued.",
  },
  {
    id: "historical",
    code: "HIS",
    label: "Historical documents",
    blurb: "Pre-repository fabric and documentary history",
    emptyNote: "No historical document has been accessioned to this index.",
  },
  {
    id: "memorandum",
    code: "MEM",
    label: "Institutional memoranda",
    blurb: "Standing instructions and access schedules",
    emptyNote: "No institutional memorandum is held in this index.",
  },
  {
    id: "personnel",
    code: "PER",
    label: "Personnel files",
    blurb: "Staff records held under separate clearance",
    emptyNote: "Personnel files are held under separate clearance and are not indexed here.",
  },
  {
    id: "photographic",
    code: "PHO",
    label: "Photographic references",
    blurb: "Survey plates from the photographic register",
    emptyNote: "The photographic register has no plates for this repository.",
  },
  {
    id: "incident",
    code: "INC",
    label: "Incident reports",
    blurb: "Physical events recorded during field work",
    emptyNote: "No incident has been reported from this repository.",
  },
  {
    id: "restricted",
    code: "RES",
    label: "Restricted material",
    blurb: "Hold notices for fabric withheld from general access",
    emptyNote: "No restricted holding is recorded for this repository.",
  },
];

export function recordCategory(id: RecordCategoryId): RecordCategory {
  return RECORD_CATEGORIES.find((category) => category.id === id) ?? RECORD_CATEGORIES[0];
}

export type RecordAccessLevel = "open" | "institutional" | "restricted";

export interface RecordAccess {
  level: RecordAccessLevel;
  /** Printed reason when the holding is withheld. */
  requirement: string | null;
}

export interface RecordSection {
  heading: string | null;
  body: string;
  /** Tabular detail, rendered as a definition list on the plate. */
  fields?: readonly (readonly [label: string, value: string])[];
}

export interface RecordRedaction {
  heading: string;
  reason: string;
  /** Number of withheld lines, used to reserve the censor bars. */
  lines: number;
}

export interface RecordMedia {
  src: string;
  alt: string;
  caption: string;
  plate: string;
}

export interface RecordDiscovery {
  initiallyKnown?: boolean;
  /** All of these designations must have been found in the field. */
  references?: readonly string[];
  /** Any of these surveyed zones must have been entered. */
  zones?: readonly string[];
  /** The holding appears once a field expedition has been logged. */
  requiresExpedition?: boolean;
}

export interface ArchiveRecord {
  id: string;
  /** Institutional designation printed at the head of the plate. */
  designation: string;
  title: string;
  category: RecordCategoryId;
  typeLabel: string;
  caseId: string | null;
  /** ISO date (YYYY-MM-DD) when the record carries one. */
  date: string | null;
  author: string | null;
  summary: string;
  sections: readonly RecordSection[];
  references: readonly string[];
  relatedCaseIds: readonly string[];
  media: readonly RecordMedia[];
  access: RecordAccess;
  discovery: RecordDiscovery;
  redactions: readonly RecordRedaction[];
  /** Free text used only for keyword matching (never displayed). */
  keywords: readonly string[];
}

export interface RecordDiscoveryContext {
  revealedZones: ReadonlySet<string>;
  discoveredReferences: ReadonlySet<string>;
  expeditionCaseIds: ReadonlySet<string>;
}

export function normalizeReference(value: string): string {
  return value.trim().toUpperCase().replace(/[\s_]+/g, "-");
}

/** Undiscovered holdings are absent from the index entirely: no spoilers. */
export function isRecordDiscoverable(record: ArchiveRecord, context: RecordDiscoveryContext): boolean {
  const discovery = record.discovery;
  if (discovery.initiallyKnown) return true;
  if (discovery.requiresExpedition && record.caseId && context.expeditionCaseIds.has(record.caseId)) return true;
  if (discovery.zones?.some((zoneId) => context.revealedZones.has(zoneId))) return true;
  if (discovery.references?.length && discovery.references.every((reference) => context.discoveredReferences.has(normalizeReference(reference)))) {
    return true;
  }
  return false;
}

export function accessLabel(access: RecordAccess): string {
  switch (access.level) {
    case "open":
      return "Open access";
    case "institutional":
      return "Institutional access";
    case "restricted":
      return "Access restricted";
  }
}

export function formatRecordDate(date: string | null): string {
  if (!date) return "Undated";
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toISOString().slice(0, 10);
}
