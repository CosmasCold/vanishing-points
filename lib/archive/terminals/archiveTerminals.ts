import type { RecordCategoryId } from "../records/recordSchema";
import { createTerminalSessionStore } from "@/lib/crt/terminalSession";

/**
 * The physical terminals of the Meridian Trust Archive.
 *
 * Identity lives here, not in the screens: the casing in the scene carries an
 * interaction id, that id resolves to one terminal, and that terminal owns one
 * application and one session. Adding a third machine is a data change.
 */

export type ArchiveTerminalId = "archive-carrel-7b" | "archive-records-room";

export type ArchiveTerminalApp = "carrel-workstation" | "aris";

export interface TerminalPhosphor {
  /** Screen background behind the phosphor. */
  background: string;
  /** Recessed panels and selected rows. */
  surface: string;
  text: string;
  dim: string;
  faint: string;
  line: string;
  accent: string;
  alarm: string;
  /** Colour of the emitted glow around lit text. */
  glow: string;
}

export interface ArchiveTerminalDefinition {
  id: ArchiveTerminalId;
  app: ArchiveTerminalApp;
  /** Interaction id carried by the physical casing in the scene. */
  interactableId: string;
  /** Contextual prompt while the investigator looks at the machine. */
  prompt: string;
  systemName: string;
  systemSubtitle: string;
  /** Institutional designation printed on the casing. */
  designation: string;
  station: string;
  phosphor: TerminalPhosphor;
  /** Restrained standby plate: drawn on the glass while nobody is using it. */
  standby: readonly string[];
}

export const ARCHIVE_TERMINALS: readonly ArchiveTerminalDefinition[] = [
  {
    id: "archive-carrel-7b",
    app: "carrel-workstation",
    interactableId: "archive-terminal",
    prompt: "CARREL 7-B WORKSTATION [CLICK]",
    systemName: "CARREL 7-B",
    systemSubtitle: "Institutional repository · investigator workstation",
    designation: "CARREL 7-B",
    station: "Floor 3 · Carrel 7-B",
    phosphor: {
      background: "#090704",
      surface: "#171006",
      text: "#efc98a",
      dim: "rgba(239, 201, 138, 0.70)",
      faint: "rgba(239, 201, 138, 0.36)",
      line: "rgba(255, 214, 158, 0.18)",
      accent: "#ffe6bd",
      alarm: "#dc8d6e",
      glow: "rgba(255, 187, 102, 0.34)",
    },
    standby: ["CARREL 7-B", "INVESTIGATOR WORKSTATION", "LOCAL INDEX · FLOOR 3 · ONLINE"],
  },
  {
    id: "archive-records-room",
    app: "aris",
    interactableId: "archive-records-terminal",
    prompt: "A.R.I.S. RECORDS TERMINAL [CLICK]",
    systemName: "A.R.I.S.",
    systemSubtitle: "Archival Records Information System",
    designation: "A.R.I.S.",
    station: "Floor 3 · Records Room",
    phosphor: {
      background: "#060807",
      surface: "#101510",
      text: "#b5c6aa",
      dim: "rgba(181, 198, 170, 0.68)",
      faint: "rgba(181, 198, 170, 0.34)",
      line: "rgba(182, 203, 172, 0.16)",
      accent: "#e0ead2",
      alarm: "#cf8f66",
      glow: "rgba(164, 194, 148, 0.30)",
    },
    standby: ["A.R.I.S.", "ARCHIVAL RECORDS", "INFORMATION SYSTEM · READY"],
  },
];

export function archiveTerminalById(id: string | null | undefined): ArchiveTerminalDefinition | undefined {
  if (!id) return undefined;
  return ARCHIVE_TERMINALS.find((terminal) => terminal.id === id);
}

export function archiveTerminalForInteractable(interactableId: string | null | undefined): ArchiveTerminalDefinition | undefined {
  if (!interactableId) return undefined;
  return ARCHIVE_TERMINALS.find((terminal) => terminal.interactableId === interactableId);
}

/* ── Carrel 7-B session ───────────────────────────────────────────────── */

export type CarrelRoute =
  | "dossier"
  | "folders"
  | "scans"
  | "queue"
  | "ledger"
  | "records"
  | "expeditions"
  | "incidents"
  | "condition";

export interface CarrelSession {
  route: CarrelRoute;
  /** Row index inside the active section. */
  focusIndex: number;
  /** Open canonical document inside the active section, if any. */
  selectedId: string | null;
  /** Newest expedition the investigator has already acknowledged. */
  lastSeenExpeditionId: string | null;
}

export const CARREL_ROUTES: readonly { id: CarrelRoute; label: string; hint: string }[] = [
  { id: "dossier", label: "Dossier", hint: "Investigator record" },
  { id: "folders", label: "Case folders", hint: "Canonical files" },
  { id: "scans", label: "Site scans", hint: "Pulled overlays" },
  { id: "queue", label: "Print queue", hint: "Power-event spool" },
  { id: "ledger", label: "Provenance", hint: "Registry ledger" },
  { id: "records", label: "Field records", hint: "Unindexed & observed" },
  { id: "expeditions", label: "Expeditions", hint: "Field history" },
  { id: "incidents", label: "Incidents", hint: "Physical events" },
  { id: "condition", label: "Condition", hint: "Physical state" },
];

export const carrelSessions = createTerminalSessionStore<CarrelSession>(() => ({
  route: "dossier",
  focusIndex: 0,
  selectedId: null,
  lastSeenExpeditionId: null,
}));

/* ── A.R.I.S. session ─────────────────────────────────────────────────── */

export type ArisMode = "search" | "record";

export interface ArisSession {
  mode: ArisMode;
  query: string;
  field: "all" | "identifier";
  categoryId: RecordCategoryId | null;
  caseId: string | null;
  dateFrom: string;
  dateTo: string;
  selectedRecordId: string | null;
  resultIndex: number;
  history: string[];
  /** Zone the terminal was first engaged on, recorded as a holding. */
  engaged: boolean;
}

export const arisSessions = createTerminalSessionStore<ArisSession>(() => ({
  mode: "search",
  query: "",
  field: "all",
  categoryId: null,
  caseId: null,
  dateFrom: "",
  dateTo: "",
  selectedRecordId: null,
  resultIndex: 0,
  history: [],
  engaged: false,
}));

export const ARIS_HISTORY_LIMIT = 8;

/* ── Narrative holdings (Pass 1) ────────────────────────────────────────
 *
 * The terminals expose exactly the archive/ca​se narrative records whose
 * unlock gate passes under the current snapshot, on the surface the record
 * declares. Conversion to the A.R.I.S. `ArchiveRecord` shape happens here so
 * the registry builder stays a pure catalogue of measured/issued fabric.
 */

import {
  unlockedArchiveRecordsForSurface,
  visibleRecordSections,
  type NarrativeRecord,
} from "@/data/archiveRecords";
import type { NarrativeSnapshot } from "@/data/narrativeTypes";
import type { ArchiveRecord } from "@/lib/archive/records/recordSchema";

const NARRATIVE_CATEGORY: Readonly<Record<string, RecordCategoryId>> = {
  "PR-01": "historical",
  "PR-02": "survey",
  "PR-03": "personnel",
  "PR-04": "case-file",
  "AR-01": "historical",
  "AR-02": "memorandum",
  "AR-03": "historical",
  "AR-04": "restricted",
  "FN-01": "survey",
  "FN-02": "survey",
  "FN-03": "memorandum",
};

/** Convert one unlocked narrative record into an A.R.I.S. holding. */
export function narrativeRecordToArchiveRecord(
  record: NarrativeRecord,
  snapshot: NarrativeSnapshot,
): ArchiveRecord {
  const visible = visibleRecordSections(record, snapshot);
  const gated = record.sections.filter((s) => !visible.includes(s));
  return {
    id: record.id,
    designation: record.designation ?? record.id,
    title: record.title,
    category: NARRATIVE_CATEGORY[record.id] ?? "historical",
    typeLabel: "Narrative record",
    caseId: record.caseId,
    date: record.date,
    author: record.author,
    summary: record.summary,
    sections: [
      { heading: "Observation", body: record.observation },
      { heading: "Interpretation", body: record.interpretation },
      {
        heading: "Truth — mundane resolution",
        body: record.mundaneResolution,
      },
      { heading: "Truth — irreducible residual", body: record.residual },
      ...(record.rejected.length
        ? [{ heading: "Negative / rejected evidence", body: record.rejected.join("\n") }]
        : []),
      ...visible.map((s) => ({ heading: s.heading, body: s.body, fields: s.fields })),
    ],
    references: [],
    relatedCaseIds: record.caseId ? [record.caseId] : [],
    media: [],
    access: {
      level: record.id === "AR-04" ? "restricted" : "institutional",
      requirement: record.id === "AR-04" ? "VAULT B.90 TWO-KEY RELEASE" : null,
    },
    discovery: { initiallyKnown: true },
    redactions: gated.map((s) => ({
      heading: s.heading,
      reason: "Withheld until the releasing condition is met.",
      lines: 3,
    })),
    keywords: [...record.keywords, record.id, record.title],
  };
}

const TERMINAL_SURFACE: Readonly<Record<string, "aris" | "carrel">> = {
  "archive-records-room": "aris",
  "archive-carrel-7b": "carrel",
};

/** Unlocked narrative holdings for one physical terminal. */
export function terminalNarrativeHoldings(
  terminalId: string,
  snapshot: NarrativeSnapshot,
): ArchiveRecord[] {
  const surface = TERMINAL_SURFACE[terminalId];
  if (!surface) return [];
  return unlockedArchiveRecordsForSurface(surface, snapshot).map((record) =>
    narrativeRecordToArchiveRecord(record, snapshot),
  );
}

/* ── Case evidence holdings (Pass 2) ────────────────────────────────────
 *
 * Unlocked narrative evidence becomes an A.R.I.S. holding with the same
 * three-layer sections, so rejected/mundane findings and cross-case links
 * (relatedCaseIds, backtrack notes gated by their own conditions) are
 * readable at the terminal exactly as they are on the tablet.
 */

import {
  ALL_NARRATIVE_EVIDENCE,
  isEvidenceUnlockedById,
} from "@/data/evidenceRegistry";
import type { NarrativeEvidence } from "@/data/case01Evidence";
import { evaluateUnlockCondition } from "@/data/narrativeTypes";

/** Convert one unlocked evidence item into an A.R.I.S. holding. */
export function narrativeEvidenceToArchiveRecord(
  item: NarrativeEvidence,
  snapshot: NarrativeSnapshot,
): ArchiveRecord {
  const visibleNotes = (item.backtrackNotes ?? []).filter((note) =>
    evaluateUnlockCondition(note.unlockCondition, snapshot),
  );
  const gatedNotes = (item.backtrackNotes ?? []).filter(
    (note) => !evaluateUnlockCondition(note.unlockCondition, snapshot),
  );
  return {
    id: item.id,
    designation: item.id,
    title: `${item.id} — ${item.claim.length > 90 ? `${item.claim.slice(0, 87)}…` : item.claim}`,
    category: "case-file",
    typeLabel: "Case evidence",
    caseId: item.caseId,
    date: null,
    author: item.observedBy === "SOURCE" ? "Source document" : "Field investigation office",
    summary: item.claim,
    sections: [
      { heading: "Observation", body: item.observation },
      { heading: "Interpretation", body: item.interpretation },
      { heading: "Truth — mundane resolution", body: item.mundaneResolution },
      { heading: "Truth — irreducible residual", body: item.residual },
      ...(item.rejected.length
        ? [{ heading: "Negative / rejected evidence", body: item.rejected.join("\n") }]
        : []),
      ...(item.optionalArtifact
        ? [{ heading: `Optional artifact — ${item.optionalArtifact.title}`, body: item.optionalArtifact.body }]
        : []),
      ...visibleNotes.map((note) => ({ heading: `Backtrack — ${note.label}`, body: note.body })),
      {
        heading: "Provenance",
        body: "",
        fields: [
          ["Source", item.sourceType.replace(/_/g, " ")],
          ["Reference", item.sourceRef],
          ["Held at", item.provenance],
          ["Case", item.caseId.replace("case-", "Case ").toUpperCase()],
          ["Tags", item.tags.join(", ")],
        ],
      },
    ],
    references: [],
    relatedCaseIds: crossCaseLinks(item),
    media: [],
    access: { level: "institutional", requirement: null },
    discovery: { initiallyKnown: true },
    redactions: gatedNotes.map((note) => ({
      heading: `Backtrack — ${note.label}`,
      reason: "Withheld until the releasing instrument or clearance is held.",
      lines: 3,
    })),
    keywords: [...item.tags, item.id, item.caseId, item.sourceRef],
  };
}

/** Cross-case links declared by hypothesis/exposure: derived from item tags. */
function crossCaseLinks(item: NarrativeEvidence): string[] {
  const links = new Set<string>([item.caseId]);
  const text = `${item.id} ${item.tags.join(" ")} ${item.observation} ${item.interpretation}`;
  for (const other of ALL_NARRATIVE_EVIDENCE) {
    if (other.id !== item.id && text.includes(other.id)) links.add(other.caseId);
  }
  return [...links].filter((caseId) => caseId !== item.caseId);
}

/** All unlocked evidence holdings for the A.R.I.S. index. */
export function unlockedEvidenceHoldings(snapshot: NarrativeSnapshot): ArchiveRecord[] {
  return ALL_NARRATIVE_EVIDENCE.filter((item) =>
    isEvidenceUnlockedById(item.id, snapshot),
  ).map((item) => narrativeEvidenceToArchiveRecord(item, snapshot));
}
