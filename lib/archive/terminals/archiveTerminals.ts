import type { RecordCategoryId } from "../records/recordSchema";
import { createTerminalSessionStore } from "@/lib/crt/terminalSession";

/**
 * The physical terminals of the Greater Archive.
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
    designation: "C7B-1174",
    station: "Reading room · carrel 7-B",
    phosphor: {
      background: "#0a0703",
      surface: "#1a1005",
      text: "#f2b25c",
      dim: "rgba(242, 178, 92, 0.66)",
      faint: "rgba(242, 178, 92, 0.34)",
      line: "rgba(255, 186, 96, 0.18)",
      accent: "#ffd9a2",
      alarm: "#e07a52",
      glow: "rgba(255, 168, 62, 0.55)",
    },
    standby: ["CARREL 7-B", "INVESTIGATOR WORKSTATION", "AWAITING OPERATOR"],
  },
  {
    id: "archive-records-room",
    app: "aris",
    interactableId: "archive-records-terminal",
    prompt: "A.R.I.S. RECORDS TERMINAL [CLICK]",
    systemName: "A.R.I.S.",
    systemSubtitle: "Archival Records Information System",
    designation: "ARIS-STN-02",
    station: "Records room · intake bay",
    phosphor: {
      background: "#030805",
      surface: "#08130c",
      text: "#a6c9a0",
      dim: "rgba(166, 201, 160, 0.62)",
      faint: "rgba(166, 201, 160, 0.32)",
      line: "rgba(146, 196, 148, 0.17)",
      accent: "#d6e8c8",
      alarm: "#cf8f66",
      glow: "rgba(130, 196, 126, 0.42)",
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

export type CarrelRoute = "dossier" | "condition" | "expeditions" | "incidents" | "cases" | "notes" | "correspondence";

export interface CarrelSession {
  route: CarrelRoute;
  /** Row index inside the active section. */
  focusIndex: number;
  /** Newest expedition the investigator has already acknowledged. */
  lastSeenExpeditionId: string | null;
}

export const CARREL_ROUTES: readonly { id: CarrelRoute; label: string; hint: string }[] = [
  { id: "dossier", label: "Dossier", hint: "Investigator record" },
  { id: "condition", label: "Condition", hint: "Physical state" },
  { id: "expeditions", label: "Expeditions", hint: "Field history" },
  { id: "incidents", label: "Incident reports", hint: "Physical events" },
  { id: "cases", label: "Case progress", hint: "Files in hand" },
  { id: "notes", label: "Field notes", hint: "Personal annotations" },
  { id: "correspondence", label: "Correspondence", hint: "Institutional messages" },
];

export const carrelSessions = createTerminalSessionStore<CarrelSession>(() => ({
  route: "dossier",
  focusIndex: 0,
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
