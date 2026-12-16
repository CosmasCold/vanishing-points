/**
 * Shared narrative-progression contracts for Vanishing Points Pass 1.
 *
 * One vocabulary for every unlock-gated record and evidence item: metroidvania
 * tools/clearances, trigger flags, completed cases, observed evidence and the
 * Act V custody choice. Data modules (archive records, case evidence) declare
 * an `UnlockCondition` per item; runtime surfaces (A.R.I.S., Carrel CRT,
 * Survey Tablet providers, the investigation store) evaluate the same
 * conditions against the same `NarrativeSnapshot`, so a record can never be
 * visible in one place and hidden in another.
 *
 * Canonical names (game bible): Surveyor Martin Callaghan (1949–2004);
 * Helen Lind (Records Custodian), Tomasz Kowalski (Systems & Instruments
 * Technician), Nadia Osei (Field Coordinator), Paul Brenner (Comparative
 * Researcher), retired Director Arthur Kemp.
 */

import type { EvidenceState } from "@/types/investigation";

/** Metroidvania tools and Archive clearances. Ids are serialized in saves. */
export type NarrativeToolId =
  | "waders"
  | "laser-prism"
  | "uv-lamp"
  | "floor2-lightbox"
  | "floor1-director"
  | "vault-b90"
  | "observatory"
  | "maintenance-turnkey"
  | "timing-calibrator"
  | "hydrostatic-logger";

export const NARRATIVE_TOOL_IDS: readonly NarrativeToolId[] = [
  "waders",
  "laser-prism",
  "uv-lamp",
  "floor2-lightbox",
  "floor1-director",
  "vault-b90",
  "observatory",
  "maintenance-turnkey",
  "timing-calibrator",
  "hydrostatic-logger",
];

export interface NarrativeToolDefinition {
  id: NarrativeToolId;
  label: string;
  /** Who issues or calibrates it, in fiction. */
  issuedBy: string;
  /** Plain-language statement of what it opens or proves. */
  purpose: string;
}

export const NARRATIVE_TOOLS: readonly NarrativeToolDefinition[] = [
  {
    id: "waders",
    label: "Insulated waders & submersible hydrophone",
    issuedBy: "Tomasz Kowalski, fitted at Borovsko (Case 03)",
    purpose:
      "Safe wading in flooded cellars and reservoir margins; re-opens the deep St. Elmo cellar sump (SE-06).",
  },
  {
    id: "laser-prism",
    label: "Precision laser prism & gorge rigging",
    issuedBy: "Calibrated with Dr. Kemal Arslan at Ani (Case 04)",
    purpose:
      "Long-range sightlines for secondary traverse closures at Falkenruh, Borovsko and the Archive cadastre check.",
  },
  {
    id: "uv-lamp",
    label: "Portable UV examination lamp",
    issuedBy: "Archive Repository, after Sedlec (Case 05)",
    purpose:
      "Reveals bleached transfer annotations and pencil erasures on ledgers and Director's Office cadastres.",
  },
  {
    id: "floor2-lightbox",
    label: "Floor 2 photographic lightbox clearance",
    issuedBy: "Helen Lind, Archive debrief after Case 01",
    purpose:
      "Opens Floor 2 General Archives, microfilm and the photographic lightbox for negative verification.",
  },
  {
    id: "floor1-director",
    label: "Floor 1 Director's Office clearance",
    issuedBy: "Registry, after Sedlec (Case 05)",
    purpose:
      "Access to the Director's Office, Security Office and the boardroom side of the Archive.",
  },
  {
    id: "vault-b90",
    label: "Vault B.90 two-key release",
    issuedBy: "Helen Lind (records custody key) + Tomasz Kowalski (instrument sign-off)",
    purpose:
      "Opens Basement B Vault B.90 after St Kilda (SK-05); releases the 1879 Pre-Charter Ledger.",
  },
  {
    id: "observatory",
    label: "Floor 4 Observatory key",
    issuedBy: "Recovered inside Vault B.90",
    purpose:
      "Ascends to the Floor 4 Observatory for the Final Comparative Traverse (FN-01–FN-03).",
  },
  {
    id: "maintenance-turnkey",
    label: "Maintenance turnkey & acoustic stethoscope",
    issuedBy: "Recovered in the Falkenruh underground service tunnel (Case 02)",
    purpose:
      "Opens locked Floor 3 department doors and Basement B pipe hatches; listens behind sealed masonry walls.",
  },
  {
    id: "timing-calibrator",
    label: "Signal-box timing calibrator",
    issuedBy: "Fitted at Canfranc station (Case 06), calibrated with Tomasz's instrument notes",
    purpose:
      "Calibrates the passive receiving array at Voron-2 (Case 14) against the Canfranc relay timing record.",
  },
  {
    id: "hydrostatic-logger",
    label: "Barometric & hydrostatic depth logger",
    issuedBy: "Calibrated with Joseph Kazungu at Gedi (Case 07)",
    purpose:
      "Logs synchronous water/pressure curves; backtracks to Borovsko (Case 03) and St. Elmo (Case 01) phase-lag comparisons.",
  },
];

export function narrativeToolDefinition(id: NarrativeToolId): NarrativeToolDefinition | undefined {
  return NARRATIVE_TOOLS.find((tool) => tool.id === id);
}

/** Act V permanent custody filing, stamped in the Expedition Register. */
export type EndingSelection = "open" | "restricted" | "distributed";

export const ENDING_SELECTIONS: readonly EndingSelection[] = ["open", "restricted", "distributed"];

export const ENDING_LABELS: Record<EndingSelection, string> = {
  open: "Open Record",
  restricted: "Restricted Custody",
  distributed: "Distributed Custody",
};

/** Verification state of a cross-case edge on the Carrel wall map. */
export type WallMapEdgeState = "verified" | "tentative" | "rejected";

export interface WallMapEdgeDefinition {
  id: string;
  label: string;
  fromCaseId: string;
  toCaseId: string;
  defaultState: WallMapEdgeState;
  note: string;
}

export const WALL_MAP_EDGES: readonly WallMapEdgeDefinition[] = [
  {
    id: "edge.archive-st-elmo",
    label: "Archive cadastre (+1.40 m) ↔ St. Elmo traverse (+8.9 m / 6.1°)",
    fromCaseId: "case-01",
    toCaseId: "archive",
    defaultState: "tentative",
    note: "Both residuals are measured, neither is reconciled. The edge firms only when the Observatory traverse (FN-01) is run.",
  },
  {
    id: "edge.archive-falkenruh",
    label: "Archive cadastre (+1.40 m) ↔ Falkenruh tunnel offset (+2.2 m)",
    fromCaseId: "case-02",
    toCaseId: "archive",
    defaultState: "tentative",
    note: "Falkenruh's +2.2 m of unaccounted masonry was verified locally; any relation to the Archive's own gap remains unproven.",
  },
  {
    id: "edge.archive-vallencourt",
    label: "Archive cadastre (+1.40 m) ↔ Vallencourt tunnel excess (+11.4 m)",
    fromCaseId: "case-08",
    toCaseId: "archive",
    defaultState: "tentative",
    note: "The largest measured interior excess. Recorded twice with the laser prism; still an observation, not a mechanism.",
  },
  {
    id: "edge.st-elmo-st-kilda",
    label: "St. Elmo 6.0 s cadence ↔ St Kilda 1892 marginal benchmark",
    fromCaseId: "case-01",
    toCaseId: "case-15",
    defaultState: "tentative",
    note: "SK-05 ties the 1892 Meridian hydrographic sheet to Callaghan's 1994 Pacific traverse. Tentative until the Final Comparative Traverse.",
  },
  {
    id: "edge.st-elmo-voron",
    label: "St. Elmo 6.0 s cadence ↔ Voron-2 passive return",
    fromCaseId: "case-01",
    toCaseId: "case-14",
    defaultState: "tentative",
    note: "Voron-2's unpowered pulse echoes the St. Elmo interval. The resemblance is documented; a shared cause is not asserted.",
  },
];

/**
 * A declarative gate over the narrative snapshot. Conditions compose with
 * `all`/`any` so multi-step triggers (two keys, custody + sign-off, a tool
 * plus a completed case) stay data, not UI code.
 */
export type UnlockCondition =
  | { kind: "flag"; flag: string }
  | { kind: "tool"; tool: NarrativeToolId }
  | { kind: "caseCompleted"; caseId: string }
  | { kind: "evidenceObserved"; evidenceId: string }
  | { kind: "endingSelected" }
  | { kind: "all"; conditions: readonly UnlockCondition[] }
  | { kind: "any"; conditions: readonly UnlockCondition[] };

export const flag = (flagId: string): UnlockCondition => ({ kind: "flag", flag: flagId });
export const tool = (toolId: NarrativeToolId): UnlockCondition => ({ kind: "tool", tool: toolId });
export const caseCompleted = (caseId: string): UnlockCondition => ({ kind: "caseCompleted", caseId });
export const evidenceObserved = (evidenceId: string): UnlockCondition => ({
  kind: "evidenceObserved",
  evidenceId,
});
export const allOf = (...conditions: UnlockCondition[]): UnlockCondition => ({ kind: "all", conditions });
export const anyOf = (...conditions: UnlockCondition[]): UnlockCondition => ({ kind: "any", conditions });

/** Trigger flags written by Archive/case interactions (serialized in saves). */
export const NARRATIVE_FLAGS = {
  switchboardE01Engaged: "prologue.switchboard-e01-engaged",
  receptionRadioApproached: "prologue.reception-radio-approached",
  carrelCrtAccessed: "prologue.carrel-crt-accessed",
  arisQueried: "prologue.aris-queried",
  schopenhauerInspected: "archive.schopenhauer-inspected",
  kempMemoRead: "archive.kemp-memo-read",
  directorDeskInspected: "archive.director-desk-inspected",
  basementBAuditChosen: "archive.basement-b-audit-chosen",
  cageB22Opened: "archive.cage-b22-opened",
  helenCustodyRelease: "archive.helen-custody-release",
  tomaszInstrumentSignOff: "archive.tomasz-instrument-signoff",
  vaultB90Opened: "archive.vault-b90-opened",
  observatoryAscended: "archive.observatory-ascended",
  finalTraverseRun: "archive.final-traverse-run",
} as const;

/** Read-only view of progression that every surface evaluates against. */
export interface NarrativeSnapshot {
  /** Trigger flags the investigator has set. */
  flags: readonly string[];
  /** Tools/clearances granted. */
  tools: readonly NarrativeToolId[];
  /** Cases whose investigation has been concluded and archived. */
  completedCases: readonly string[];
  /** Epistemic state per evidence id. */
  evidenceStates: Readonly<Record<string, EvidenceState>>;
  /** Act V custody choice, once stamped. */
  endingSelection: EndingSelection | null;
}

const OBSERVED_STATES: ReadonlySet<EvidenceState> = new Set([
  "OBSERVED",
  "VERIFIED",
  "RECORDED",
  "SUPPORTED",
  "STRONGLY_SUPPORTED",
]);

export function evaluateUnlockCondition(
  condition: UnlockCondition | null | undefined,
  snapshot: NarrativeSnapshot,
): boolean {
  if (!condition) return true;
  switch (condition.kind) {
    case "flag":
      return snapshot.flags.includes(condition.flag);
    case "tool":
      return snapshot.tools.includes(condition.tool);
    case "caseCompleted":
      return snapshot.completedCases.includes(condition.caseId);
    case "evidenceObserved": {
      const state = snapshot.evidenceStates[condition.evidenceId];
      return state !== undefined && OBSERVED_STATES.has(state);
    }
    case "endingSelected":
      return snapshot.endingSelection !== null;
    case "all":
      return condition.conditions.every((c) => evaluateUnlockCondition(c, snapshot));
    case "any":
      return condition.conditions.some((c) => evaluateUnlockCondition(c, snapshot));
  }
}

/** Human-readable rendering of a gate, for CRT/tablet "held until" notes. */
export function describeUnlockCondition(condition: UnlockCondition | null | undefined): string {
  if (!condition) return "Available";
  switch (condition.kind) {
    case "flag":
      return `Requires: ${condition.flag.replace(/^(prologue|archive)\./, "").replace(/-/g, " ")}`;
    case "tool":
      return `Requires: ${narrativeToolDefinition(condition.tool)?.label ?? condition.tool}`;
    case "caseCompleted":
      return `Requires: ${condition.caseId.replace("case-", "Case ").toUpperCase()} concluded`;
    case "evidenceObserved":
      return `Requires: ${condition.evidenceId} recorded`;
    case "endingSelected":
      return "Requires: Act V custody choice stamped";
    case "all":
      return condition.conditions.map(describeUnlockCondition).join(" + ");
    case "any":
      return condition.conditions.map(describeUnlockCondition).join(" or ");
  }
}
