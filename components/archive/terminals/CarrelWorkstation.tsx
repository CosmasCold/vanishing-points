"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useExpeditionStore } from "@/lib/expedition/store";
import { OUTCOME_LABELS, caseDisplayName, type ExpeditionIncident, type ExpeditionRecord } from "@/lib/expedition/types";
import { conditionLabel, getCondition, subscribeCondition, type ConditionSnapshot } from "@/lib/expedition/condition";
import { useGameStore } from "@/stores/gameStore";
import { NARRATIVE_FLAGS, type NarrativeSnapshot } from "@/data/narrativeTypes";
import { archiveRecordById, visibleRecordSections, type NarrativeRecord } from "@/data/archiveRecords";
import {
  ARCHIVE_CASE_FOLDERS,
  caseFolderEvidence,
  evidenceStateLabel,
  type ArchiveCaseFolder,
} from "@/data/archiveCaseFolders";
import { ALL_NARRATIVE_EVIDENCE, unlockedNarrativeEvidence } from "@/data/evidenceRegistry";
import type { NarrativeEvidence } from "@/data/case01Evidence";
import {
  CARREL_ROUTES,
  carrelSessions,
  narrativeEvidenceToArchiveRecord,
  narrativeRecordToArchiveRecord,
  type ArchiveTerminalDefinition,
  type CarrelRoute,
} from "@/lib/archive/terminals/archiveTerminals";
import type { ArchiveRecord } from "@/lib/archive/records/recordSchema";
import { inputManager } from "@/lib/input/InputManager";
import type { ArchiveTerminalAppProps } from "./terminalAppProps";
import { expeditionDesignation } from "@/lib/archive/records/archiveRecords";
import { CrtCursor, CrtIcon, CrtInstitutionMark, CrtMeter } from "@/components/shared/crt/CrtChrome";
import { playAlert, playSelect, playStamp, playTick } from "@/components/shared/investigatorAudio";
import styles from "./CarrelWorkstation.module.css";

/**
 * Carrel 7-B — the investigator's personal institutional workstation.
 *
 * Warm P3 amber-ivory phosphor on obsidian glass. Every directory reads from
 * the canonical Game Bible roster and the live investigation/expedition
 * stores: case folders and evidence states, PR-02 site scan, power-event print
 * queue, provenance ledger and unindexed field records. Nothing is invented
 * and an empty directory states its own emptiness.
 */

function useCarrelSession(terminalId: string) {
  const subscribe = useCallback((listener: () => void) => carrelSessions.subscribe(terminalId, listener), [terminalId]);
  const snapshot = useCallback(() => carrelSessions.get(terminalId), [terminalId]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function useConditionSnapshot(): ConditionSnapshot {
  const [snapshot, setSnapshot] = useState<ConditionSnapshot>(() => ({ ...getCondition() }));
  useEffect(() => {
    setSnapshot({ ...getCondition() });
    return subscribeCondition((next) => setSnapshot({ ...next }));
  }, []);
  return snapshot;
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function stamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(0, 10);
}

function minutes(ms: number): string {
  const total = Math.max(1, Math.round(ms / 60000));
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")}`;
}

function clip(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function incidentLine(incident: ExpeditionIncident, index: number) {
  return {
    key: `${incident.id}-${index}`,
    class: incident.classification,
    kind: incident.kind,
    summary: incident.summary,
    at: incident.at,
    position: `${incident.x.toFixed(1)}, ${incident.z.toFixed(1)}`,
  };
}

interface RailEntry {
  id: CarrelRoute;
  label: string;
  hint: string;
  count: number | null;
}

interface FolderRow {
  folder: ArchiveCaseFolder;
  status: "ARCHIVED" | "OPEN" | "ON DESK" | "UNISSUED";
  inHand: boolean;
  completed: boolean;
  evidence: readonly NarrativeEvidence[];
  observed: number;
  packet: string;
}

interface QueueRow {
  key: string;
  recordId: "PR-01" | "PR-02";
  kind: string;
  unlocked: boolean;
  status: string;
  alert: boolean;
}

interface LedgerRow {
  key: string;
  recordId: string;
  record: NarrativeRecord;
  unlocked: boolean;
  hint: string;
  entryCount: number | null;
}

interface FieldRow {
  key: string;
  kind: "FIELD NOTE" | "CASE EVIDENCE" | "UNINDEXED RECORD";
  ref: string;
  title: string;
  meta: string;
  preview: string;
  annotation?: { id: string; title: string; note: string; caseId: string | null; updatedAt: string };
  evidence?: NarrativeEvidence;
  record?: NarrativeRecord;
  state?: string;
}

const LEDGER_INDEX: readonly { recordId: string; hint: string }[] = [
  {
    recordId: "PR-03",
    hint: "Query CALLAGHAN or ST ELMO at the A.R.I.S. records terminal (Floor 3 Records Room).",
  },
  {
    recordId: "AR-03",
    hint: "Open Cage B.22 after Case 12, or audit Basement B at the Act II turning point.",
  },
  {
    recordId: "AR-04",
    hint: "After St Kilda (Case 15) with SK-05: two-key release (Helen Lind + Tomasz Kowalski) and open Vault B.90.",
  },
  {
    recordId: "AR-02",
    hint: "After Sedlec (Case 05), open Floor 1 and inspect the Director's desk.",
  },
  {
    recordId: "FN-02",
    hint: "Open Vault B.90, then ascend to the Floor 4 Observatory.",
  },
];

const UNINDEXED_RECORD_IDS = ["PR-01", "PR-02", "PR-04"] as const;

export function CarrelWorkstation({ terminal, onExit, onOpenExpeditionRecord }: ArchiveTerminalAppProps & { terminal: ArchiveTerminalDefinition }) {
  const session = useCarrelSession(terminal.id);
  const records = useExpeditionStore((state) => state.records);
  const annotations = useExpeditionStore((state) => state.annotations);
  const caseProgress = useGameStore((state) => state.caseProgress);
  const narrativeUnlocks = useGameStore((state) => state.narrativeUnlocks);
  const narrativeTools = useGameStore((state) => state.narrativeTools);
  const narrativeEvidence = useGameStore((state) => state.evidence);
  const narrativeEvents = useGameStore((state) => state.events);
  const narrativeEnding = useGameStore((state) => state.endingSelection);
  const condition = useConditionSnapshot();
  const clock = useClock();
  const [pane, setPane] = useState<"rail" | "list">("rail");

  const snapshot: NarrativeSnapshot = useMemo(() => {
    const completedCases = [
      ...new Set([
        ...Object.values(caseProgress).filter((pr) => pr.lifecycle === "ARCHIVE").map((pr) => pr.caseId),
        ...narrativeEvents.filter((e) => e.type === "CASE_CONCLUDED").map((e) => e.caseId),
      ]),
    ];
    return {
      flags: narrativeUnlocks,
      tools: narrativeTools,
      completedCases,
      evidenceStates: Object.fromEntries(Object.values(narrativeEvidence).map((ev) => [ev.id, ev.epistemicState])),
      endingSelection: narrativeEnding,
    };
  }, [narrativeUnlocks, narrativeTools, narrativeEvidence, narrativeEvents, narrativeEnding, caseProgress]);

  const completedCaseSet = useMemo(() => new Set(snapshot.completedCases), [snapshot]);
  const switchboardEngaged = narrativeUnlocks.includes(NARRATIVE_FLAGS.switchboardE01Engaged);
  const receptionLogged = narrativeUnlocks.includes(NARRATIVE_FLAGS.receptionRadioApproached);
  const arisQueried = narrativeUnlocks.includes(NARRATIVE_FLAGS.arisQueried);

  const ordered = useMemo(
    () => [...records].sort((a, b) => (a.startedAt < b.startedAt ? 1 : a.startedAt > b.startedAt ? -1 : b.number - a.number)),
    [records],
  );

  const unread = useMemo(() => {
    if (!ordered.length) return 0;
    if (!session.lastSeenExpeditionId) return ordered.length;
    const index = ordered.findIndex((record) => record.id === session.lastSeenExpeditionId);
    return index < 0 ? ordered.length : index;
  }, [ordered, session.lastSeenExpeditionId]);

  const incidents = useMemo(
    () =>
      ordered.flatMap((record) =>
        record.incidents.map((incident, index) => ({
          record,
          ...incidentLine(incident, index),
        })),
      ),
    [ordered],
  );

  const notes = useMemo(() => [...annotations].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)), [annotations]);

  const unlockedRecordIds = useMemo(() => {
    const ids = new Set<string>();
    for (const id of ["PR-01", "PR-02", "PR-03", "PR-04", "AR-01", "AR-02", "AR-03", "AR-04", "FN-01", "FN-02", "FN-03"]) {
      const record = archiveRecordById(id);
      if (!record || !record.surfaces.includes("carrel")) continue;
      const gateSnapshot = snapshot;
      const visible = visibleRecordSections(record, gateSnapshot);
      // A record's own unlock gate is evaluated through its presence in the
      // canonical archive helpers; — visible sections alone may all be optional.
      // Evaluate the declared gate directly.
      if (isNarrativeRecordUnlocked(record, gateSnapshot)) ids.add(id);
    }
    return ids;
  }, [snapshot]);

  const unlockedCarrelRecords = useMemo(
    () => [...unlockedRecordIds].map((id) => archiveRecordById(id)).filter((r): r is NarrativeRecord => Boolean(r)),
    [unlockedRecordIds],
  );

  const observedEvidence = useMemo(
    () =>
      ALL_NARRATIVE_EVIDENCE.filter((item) => {
        const state = narrativeEvidence[item.id]?.epistemicState;
        return state !== undefined && state !== "UNKNOWN" && state !== "REJECTED";
      }),
    [narrativeEvidence],
  );

  const isCaseInHand = useCallback(
    (caseId: string) => {
      if (caseId === "case-01" && narrativeUnlocks.includes(NARRATIVE_FLAGS.carrelCrtAccessed)) return true;
      const progress = caseProgress[caseId];
      if (progress?.opened || progress?.travelInitiated || progress?.lifecycle === "ARCHIVE") return true;
      return narrativeEvents.some((event) => event.caseId === caseId);
    },
    [caseProgress, narrativeEvents, narrativeUnlocks],
  );

  const folderRows: FolderRow[] = useMemo(
    () =>
      ARCHIVE_CASE_FOLDERS.map((folder) => {
        const progress = caseProgress[folder.caseId];
        const completed = completedCaseSet.has(folder.caseId);
        const inHand = isCaseInHand(folder.caseId);
        const status: FolderRow["status"] = completed
          ? "ARCHIVED"
          : inHand
            ? folder.caseId === "case-01" && !progress?.opened && !progress?.travelInitiated
              ? "ON DESK"
              : "OPEN"
            : "UNISSUED";
        const evidence = caseFolderEvidence(folder.caseId);
        const observed = evidence.filter((item) => {
          const state = narrativeEvidence[item.id]?.epistemicState;
          return state !== undefined && state !== "UNKNOWN" && state !== "REJECTED";
        }).length;
        return { folder, status, inHand, completed, evidence, observed, packet: folder.packet };
      }),
    [caseProgress, completedCaseSet, isCaseInHand, narrativeEvidence],
  );

  const foldersInHand = useMemo(() => folderRows.filter((row) => row.inHand).length, [folderRows]);

  const scanRows = useMemo(
    () => [
      {
        key: "scan:PR-02",
        recordId: "PR-02",
        unlocked: unlockedRecordIds.has("PR-02"),
        designation: "00/00/0000",
        title: "St. Elmo coastal survey overlay",
        status: "LOCAL PRINT QUEUE · PULLED TO CARREL 7-B",
        meta: "Two survey layers · 8.9 m shear · 248° — UNCLOSED",
      },
    ],
    [unlockedRecordIds],
  );

  const queueRows: QueueRow[] = useMemo(
    () => [
      {
        key: "queue:PR-02",
        recordId: "PR-02",
        kind: "PRINT SPOOL",
        unlocked: unlockedRecordIds.has("PR-02"),
        status: "LOCAL PRINT QUEUE · PULLED TO CARREL 7-B",
        alert: false,
      },
      {
        key: "queue:PR-01",
        recordId: "PR-01",
        kind: "UNINDEXED FIELD RECORD",
        unlocked: unlockedRecordIds.has("PR-01"),
        status: receptionLogged ? "VOICE-LOGGER PLAYBACK LOGGED · UNINDEXED — HOLD" : "UNINDEXED — HOLD · AWAITING RECEPTION PLAYBACK",
        alert: !receptionLogged,
      },
    ],
    [receptionLogged, unlockedRecordIds],
  );

  const ledgerRows: LedgerRow[] = useMemo(
    () =>
      LEDGER_INDEX.flatMap(({ recordId, hint }) => {
        const record = archiveRecordById(recordId);
        if (!record) return [];
        const sections = visibleRecordSections(record, snapshot);
        return [
          {
            key: `ledger:${recordId}`,
            recordId,
            record,
            unlocked: unlockedRecordIds.has(recordId),
            hint,
            entryCount: recordId === "PR-03" ? sections.length : null,
          },
        ];
      }),
    [snapshot, unlockedRecordIds],
  );
  const unlockedLedgerCount = useMemo(() => ledgerRows.filter((row) => row.unlocked).length, [ledgerRows]);

  const fieldRows: FieldRow[] = useMemo(() => {
    const rows: FieldRow[] = [];
    for (const record of unlockedCarrelRecords) {
      if (!(UNINDEXED_RECORD_IDS as readonly string[]).includes(record.id)) continue;
      rows.push({
        key: `record:${record.id}`,
        kind: "UNINDEXED RECORD",
        ref: record.designation ?? record.id,
        title: record.title,
        meta: `${record.author ?? "Unattributed"} · ${record.date ?? "undated"}`,
        preview: record.summary,
        record,
      });
    }
    for (const item of observedEvidence) {
      const state = narrativeEvidence[item.id]?.epistemicState;
      rows.push({
        key: `evidence:${item.id}`,
        kind: "CASE EVIDENCE",
        ref: item.id,
        title: item.claim,
        meta: `${caseDisplayName(item.caseId)} · ${evidenceStateLabel(state)}`,
        preview: item.observation,
        evidence: item,
        state,
      });
    }
    for (const note of notes) {
      rows.push({
        key: `note:${note.id}`,
        kind: "FIELD NOTE",
        ref: "NOTE",
        title: note.title || "Untitled note",
        meta: `${caseDisplayName(note.caseId)} · ${stamp(note.updatedAt)}`,
        preview: note.note || "No text recorded.",
        annotation: note,
      });
    }
    return rows;
  }, [notes, narrativeEvidence, observedEvidence, unlockedCarrelRecords]);

  const distance = useMemo(() => ordered.reduce((total, record) => total + record.distance, 0), [ordered]);
  const concluded = useMemo(() => ordered.filter((record) => record.outcome !== "active").length, [ordered]);

  const rail: RailEntry[] = useMemo(
    () => [
      { id: "dossier", label: "Dossier", hint: "Investigator record", count: null },
      { id: "folders", label: "Case folders", hint: "Canonical files", count: foldersInHand || null },
      { id: "scans", label: "Site scans", hint: "Pulled overlays", count: scanRows.length || null },
      { id: "queue", label: "Print queue", hint: "Power-event spool", count: queueRows.length || null },
      { id: "ledger", label: "Provenance", hint: "Registry ledger", count: unlockedLedgerCount || null },
      { id: "records", label: "Field records", hint: "Unindexed & observed", count: fieldRows.length || null },
      { id: "expeditions", label: "Expeditions", hint: "Field history", count: unread || ordered.length || null },
      { id: "incidents", label: "Incidents", hint: "Physical events", count: incidents.length || null },
      { id: "condition", label: "Condition", hint: "Physical state", count: condition.level === "normal" ? null : 1 },
    ],
    [condition.level, fieldRows.length, foldersInHand, incidents.length, ordered.length, queueRows.length, scanRows.length, unread, unlockedLedgerCount],
  );

  const selectedRoute = session.route;
  const routeMeta = CARREL_ROUTES.find((route) => route.id === selectedRoute) ?? CARREL_ROUTES[0];
  const selectedId = session.selectedId;

  const rowKeys = useMemo(() => {
    switch (selectedRoute) {
      case "folders":
        return folderRows.map((row) => row.folder.caseId);
      case "scans":
        return scanRows.map((row) => row.key);
      case "queue":
        return queueRows.map((row) => row.key);
      case "ledger":
        return ledgerRows.map((row) => row.key);
      case "records":
        return fieldRows.map((row) => row.key);
      default:
        return [];
    }
  }, [fieldRows, folderRows, ledgerRows, queueRows, scanRows, selectedRoute]);

  const rowCount = useMemo(() => {
    switch (selectedRoute) {
      case "expeditions":
        return ordered.length;
      case "incidents":
        return incidents.length;
      default:
        return rowKeys.length;
    }
  }, [incidents.length, ordered.length, rowKeys.length, selectedRoute]);

  const focusIndex = Math.min(session.focusIndex, Math.max(0, rowCount - 1));

  const toSheet = useCallback(
    (record: NarrativeRecord | undefined, id: string): ArchiveRecord | null => {
      if (!record || !unlockedRecordIds.has(id)) return null;
      return narrativeRecordToArchiveRecord(record, snapshot);
    },
    [snapshot, unlockedRecordIds],
  );

  const toEvidenceSheet = useCallback(
    (item: NarrativeEvidence | undefined): ArchiveRecord | null => {
      if (!item) return null;
      return narrativeEvidenceToArchiveRecord(item, snapshot);
    },
    [snapshot],
  );

  const go = useCallback(
    (route: CarrelRoute) => {
      if (route === session.route) return;
      playTick();
      carrelSessions.update(terminal.id, { route, focusIndex: 0, selectedId: null });
      setPane("rail");
    },
    [session.route, terminal.id],
  );

  useEffect(() => {
    if (session.route !== "expeditions" && session.route !== "incidents") return;
    const newest = ordered[0]?.id ?? null;
    if (newest !== session.lastSeenExpeditionId) {
      carrelSessions.update(terminal.id, { lastSeenExpeditionId: newest });
    }
  }, [session.route, session.lastSeenExpeditionId, ordered, terminal.id]);

  const openDetail = useCallback(
    (key: string, route = selectedRoute) => {
      if (route === "folders") playStamp();
      else if (route === "queue" || route === "ledger") playStamp();
      else playSelect();
      carrelSessions.update(terminal.id, { selectedId: key });
      setPane("list");
    },
    [selectedRoute, terminal.id],
  );

  const closeDetail = useCallback(() => {
    playTick();
    carrelSessions.update(terminal.id, { selectedId: null });
  }, [terminal.id]);

  const openRow = useCallback(() => {
    if (rowCount === 0) {
      playAlert();
      return;
    }
    if (selectedRoute === "expeditions") {
      const record = ordered[focusIndex] ?? null;
      if (record) {
        playSelect();
        onOpenExpeditionRecord(record);
      }
      return;
    }
    if (selectedRoute === "incidents") {
      const record = incidents[focusIndex]?.record ?? null;
      if (record) {
        playSelect();
        onOpenExpeditionRecord(record);
      }
      return;
    }
    const key = rowKeys[focusIndex];
    if (key) openDetail(key);
  }, [focusIndex, incidents, onOpenExpeditionRecord, openDetail, ordered, rowCount, rowKeys, selectedRoute]);

  const moveRow = useCallback(
    (delta: number) => {
      if (rowCount === 0) return;
      playTick();
      carrelSessions.update(terminal.id, { focusIndex: (focusIndex + delta + rowCount) % rowCount });
    },
    [focusIndex, rowCount, terminal.id],
  );

  const handleKeyDown = (event: KeyboardEvent) => {
    if (inputManager.getContext() !== "TERMINAL") return;

    if (event.key === "Escape") {
      if (event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onExit();
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (event.key === "Tab") return;

    if (selectedId) {
      if (event.key === "Backspace" || event.key === "ArrowLeft") {
        event.preventDefault();
        closeDetail();
      }
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      if (pane === "rail") {
        const index = CARREL_ROUTES.findIndex((route) => route.id === session.route);
        const next = CARREL_ROUTES[(index + delta + CARREL_ROUTES.length) % CARREL_ROUTES.length];
        go(next.id);
      } else {
        moveRow(delta);
      }
      return;
    }

    if (event.key === "ArrowRight" || event.key === "Enter") {
      if (pane === "rail" && event.key === "ArrowRight") {
        event.preventDefault();
        if (rowCount > 0) {
          setPane("list");
          playTick();
        }
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (pane === "rail") {
          if (rowCount > 0) {
            setPane("list");
            playTick();
          } else {
            playSelect();
          }
        } else {
          openRow();
        }
      }
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "Backspace") {
      if (pane === "list") {
        event.preventDefault();
        setPane("rail");
        playTick();
      }
    }
  };

  const keyHandlerRef = useRef(handleKeyDown);
  keyHandlerRef.current = handleKeyDown;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const clockText = `${String(clock.getUTCHours()).padStart(2, "0")}:${String(clock.getUTCMinutes()).padStart(2, "0")} UTC`;

  const selectedFolder = selectedRoute === "folders" ? folderRows.find((row) => row.folder.caseId === selectedId) : undefined;
  const selectedScan = selectedRoute === "scans" ? scanRows.find((row) => row.key === selectedId) : undefined;
  const selectedQueue = selectedRoute === "queue" ? queueRows.find((row) => row.key === selectedId) : undefined;
  const selectedLedger = selectedRoute === "ledger" ? ledgerRows.find((row) => row.key === selectedId) : undefined;
  const selectedField = selectedRoute === "records" ? fieldRows.find((row) => row.key === selectedId) : undefined;

  return (
    <div className={styles.root} data-carrel-app data-route={selectedRoute}>
      <header className={styles.masthead}>
        <CrtInstitutionMark size={3.1} />
        <div className={styles.mastheadText}>
          <span className={styles.institution}>Meridian Trust · The Archive</span>
          <span className={styles.mastheadSub}>{terminal.systemSubtitle}</span>
        </div>
        <div className={styles.mastheadMeta}>
          <span className={styles.machineId}>{terminal.designation}</span>
          <span className={styles.mastheadLock}>{unread > 0 ? `${unread} unread` : "local index · online"}</span>
        </div>
      </header>

      <div className={styles.body}>
        <nav className={styles.rail} aria-label="Workstation directories" data-pane={pane === "rail" ? "active" : "idle"}>
          <div className={styles.railHead}>
            <span>Directories</span>
            <span className={styles.railHeadRule} />
          </div>
          {rail.map((entry, index) => {
            const active = entry.id === selectedRoute;
            return (
              <button
                key={entry.id}
                type="button"
                className={`${styles.railItem} ${active ? styles.railItemActive : ""}`}
                aria-current={active ? "true" : undefined}
                onClick={() => go(entry.id)}
                onDoubleClick={() => {
                  if (rowCount > 0) setPane("list");
                }}
              >
                <span className={styles.railIndex}>{String(index + 1).padStart(2, "0")}</span>
                <span className={styles.railLabel}>{entry.label}</span>
                {entry.count !== null && entry.count > 0 ? <span className={styles.railCount}>{String(entry.count).padStart(2, "0")}</span> : null}
                {active ? <span className={styles.railCaret} aria-hidden="true">▐</span> : null}
              </button>
            );
          })}
          <div className={styles.railFoot}>
            <span className={styles.quiet}>Offline index</span>
            <span className={styles.quietDim}>Floor 3 · Carrel 7-B</span>
          </div>
        </nav>

        <main className={styles.panel} data-pane={pane === "list" ? "active" : "idle"}>
          <div className={styles.panelHead}>
            <div className={styles.panelTitle}>
              <h1>{routeMeta.label}</h1>
              <span className={styles.panelHint}>{routeMeta.hint}</span>
            </div>
            <span className={styles.panelRule} aria-hidden="true" />
            <span className={styles.panelMeta}>
              {panelMeta(selectedRoute, {
                inHand: foldersInHand,
                scans: scanRows.length,
                queue: queueRows.length,
                ledger: unlockedLedgerCount,
                ledgerTotal: ledgerRows.length,
                records: fieldRows.length,
                expeditions: ordered.length,
                incidents: incidents.length,
              })}
            </span>
          </div>

          <div className={styles.panelScroll}>
            {selectedRoute === "dossier" && (
              <DossierSection
                expeditions={ordered.length}
                concluded={concluded}
                distance={distance}
                incidents={incidents.length}
                notes={notes.length}
                foldersInHand={foldersInHand}
                observedEvidence={observedEvidence.length}
                condition={condition}
                latest={ordered[0] ?? null}
                terminal={terminal}
              />
            )}

            {selectedRoute === "folders" &&
              (selectedFolder ? (
                <FolderDetail
                  row={selectedFolder}
                  record={selectedFolder.folder.caseId === "case-01" ? toSheet(archiveRecordById("PR-04"), "PR-04") : null}
                  narrativeEvidence={narrativeEvidence}
                  onBack={closeDetail}
                />
              ) : (
                <FoldersList
                  rows={folderRows}
                  focusIndex={focusIndex}
                  active={pane === "list"}
                  onSelect={(index) => {
                    carrelSessions.update(terminal.id, { focusIndex: index });
                    setPane("list");
                  }}
                  onOpen={(key) => openDetail(key, "folders")}
                />
              ))}

            {selectedRoute === "scans" &&
              (selectedScan ? (
                <RecordDetail
                  backLabel="site scans"
                  record={toSheet(archiveRecordById(selectedScan.recordId), selectedScan.recordId)}
                  fallbackTitle={selectedScan.title}
                  fallbackDesignation={selectedScan.designation}
                  fallbackSummary="Site scan has not been pulled to this carrel."
                  onBack={closeDetail}
                  extra={<ScanOverlayPlate />}
                />
              ) : (
                <ScansList
                  rows={scanRows}
                  focusIndex={focusIndex}
                  active={pane === "list"}
                  onSelect={(index) => {
                    carrelSessions.update(terminal.id, { focusIndex: index });
                    setPane("list");
                  }}
                  onOpen={(key) => openDetail(key, "scans")}
                />
              ))}

            {selectedRoute === "queue" &&
              (selectedQueue ? (
                <QueueDetail
                  row={selectedQueue}
                  record={toSheet(archiveRecordById(selectedQueue.recordId), selectedQueue.recordId)}
                  onBack={closeDetail}
                />
              ) : (
                <QueuePage
                  rows={queueRows}
                  switchboardEngaged={switchboardEngaged}
                  receptionLogged={receptionLogged}
                  focusIndex={focusIndex}
                  active={pane === "list"}
                  onSelect={(index) => {
                    carrelSessions.update(terminal.id, { focusIndex: index });
                    setPane("list");
                  }}
                  onOpen={(key) => openDetail(key, "queue")}
                />
              ))}

            {selectedRoute === "ledger" &&
              (selectedLedger ? (
                <LedgerDetail row={selectedLedger} record={toSheet(selectedLedger.record, selectedLedger.recordId)} onBack={closeDetail} />
              ) : (
                <LedgerList
                  rows={ledgerRows}
                  focusIndex={focusIndex}
                  active={pane === "list"}
                  onSelect={(index) => {
                    carrelSessions.update(terminal.id, { focusIndex: index });
                    setPane("list");
                  }}
                  onOpen={(key) => openDetail(key, "ledger")}
                />
              ))}

            {selectedRoute === "records" &&
              (selectedField ? (
                <FieldRecordDetail
                  row={selectedField}
                  sheet={
                    selectedField.record
                      ? toSheet(selectedField.record, selectedField.record.id)
                      : selectedField.evidence
                        ? toEvidenceSheet(selectedField.evidence)
                        : null
                  }
                  onBack={closeDetail}
                />
              ) : (
                <FieldRecordsList
                  rows={fieldRows}
                  focusIndex={focusIndex}
                  active={pane === "list"}
                  onSelect={(index) => {
                    carrelSessions.update(terminal.id, { focusIndex: index });
                    setPane("list");
                  }}
                  onOpen={(key) => openDetail(key, "records")}
                />
              ))}

            {selectedRoute === "expeditions" && (
              <ExpeditionsSection
                records={ordered}
                focusIndex={focusIndex}
                active={pane === "list"}
                onSelect={(index) => {
                  setPane("list");
                  carrelSessions.update(terminal.id, { focusIndex: index });
                }}
                onOpen={(record) => {
                  playSelect();
                  onOpenExpeditionRecord(record);
                }}
              />
            )}

            {selectedRoute === "incidents" && (
              <IncidentsSection
                rows={incidents}
                focusIndex={focusIndex}
                active={pane === "list"}
                onSelect={(index) => {
                  setPane("list");
                  carrelSessions.update(terminal.id, { focusIndex: index });
                }}
                onOpen={(record) => {
                  playSelect();
                  onOpenExpeditionRecord(record);
                }}
              />
            )}

            {selectedRoute === "condition" && <ConditionSection condition={condition} latest={ordered[0] ?? null} />}
          </div>
        </main>
      </div>

      <footer className={styles.foot}>
        <span className={styles.keys}>
          <kbd>↑</kbd>
          <kbd>↓</kbd> directory / select
          <span className={styles.keyGap} />
          <kbd>→</kbd>
          <kbd>↵</kbd> open
          <span className={styles.keyGap} />
          <kbd>←</kbd>
          <kbd>bksp</kbd> back
          <span className={styles.keyGap} />
          <kbd>esc</kbd> return to Archive
        </span>
        <span className={styles.footRight}>
          {clockText}
          <span className={styles.footDot} />
          {terminal.designation}
          <CrtCursor className={styles.footCursor} />
        </span>
      </footer>
    </div>
  );
}

/** Evaluate a record's declared unlock gate (mirrors data/archiveRecords). */
import { evaluateUnlockCondition } from "@/data/narrativeTypes";
function isNarrativeRecordUnlocked(record: NarrativeRecord, snapshot: NarrativeSnapshot): boolean {
  return evaluateUnlockCondition(record.unlockCondition, snapshot);
}

function panelMeta(
  route: CarrelRoute,
  counts: {
    inHand: number;
    scans: number;
    queue: number;
    ledger: number;
    ledgerTotal: number;
    records: number;
    expeditions: number;
    incidents: number;
  },
): string {
  switch (route) {
    case "dossier":
      return "personnel record";
    case "folders":
      return `${String(counts.inHand).padStart(2, "0")} / ${ARCHIVE_CASE_FOLDERS.length} files in hand`;
    case "scans":
      return `${String(counts.scans).padStart(2, "0")} pulled`;
    case "queue":
      return `${String(counts.queue).padStart(2, "0")} local jobs`;
    case "ledger":
      return `${String(counts.ledger).padStart(2, "0")} / ${String(counts.ledgerTotal).padStart(2, "0")} released`;
    case "records":
      return `${String(counts.records).padStart(3, "0")} entries`;
    case "expeditions":
      return `${String(counts.expeditions).padStart(3, "0")} logged`;
    case "incidents":
      return `${String(counts.incidents).padStart(3, "0")} recorded`;
    case "condition":
      return "live read-out";
  }
}

/* ── Dossier & condition ─────────────────────────────────────────────── */

function DossierSection({
  expeditions,
  concluded,
  distance,
  incidents,
  notes,
  foldersInHand,
  observedEvidence,
  condition,
  latest,
  terminal,
}: {
  expeditions: number;
  concluded: number;
  distance: number;
  incidents: number;
  notes: number;
  foldersInHand: number;
  observedEvidence: number;
  condition: ConditionSnapshot;
  latest: ExpeditionRecord | null;
  terminal: ArchiveTerminalDefinition;
}) {
  return (
    <div className={styles.dossier}>
      <section className={styles.card}>
        <div className={styles.cardHead}>
          <CrtIcon name="person" />
          <span>Investigator</span>
        </div>
        <dl className={styles.fields}>
          <div>
            <dt>Station</dt>
            <dd>{terminal.station}</dd>
          </div>
          <div>
            <dt>Standing</dt>
            <dd>Field investigator · Archive survey</dd>
          </div>
          <div>
            <dt>Custodian</dt>
            <dd>Helen Lind · Records Custodian</dd>
          </div>
          <div>
            <dt>Instruments</dt>
            <dd>Tomasz Kowalski · Systems &amp; Instruments</dd>
          </div>
          <div>
            <dt>Condition</dt>
            <dd className={condition.level === "normal" ? undefined : styles.alarm}>{conditionLabel(condition.level)}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHead}>
          <CrtIcon name="file" />
          <span>Service record</span>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{String(expeditions).padStart(2, "0")}</span>
            <span className={styles.statLabel}>field expeditions</span>
            <span className={styles.statNote}>{concluded} concluded</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{(distance / 1000).toFixed(2)}</span>
            <span className={styles.statLabel}>kilometres travelled</span>
            <span className={styles.statNote}>logged routes</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{String(incidents).padStart(2, "0")}</span>
            <span className={styles.statLabel}>physical incidents</span>
            <span className={styles.statNote}>reported in the field</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{String(foldersInHand).padStart(2, "0")}</span>
            <span className={styles.statLabel}>case files in hand</span>
            <span className={styles.statNote}>{observedEvidence} evidence logged · {notes} notes</span>
          </div>
        </div>
      </section>

      <section className={`${styles.card} ${styles.cardWide}`}>
        <div className={styles.cardHead}>
          <CrtIcon name="terminal" />
          <span>Terminal</span>
        </div>
        {latest ? (
          <p className={styles.prose}>
            Last expedition <strong>{expeditionDesignation(latest)}</strong> to {caseDisplayName(latest.caseId)}, {stamp(latest.startedAt)} ·{" "}
            {OUTCOME_LABELS[latest.outcome].toLowerCase()}. The register is countersigned at the records-room desk.
          </p>
        ) : (
          <p className={styles.prose}>
            No expedition has been logged from this carrel. The register is bound and waiting; entries are made by hand at the
            records-room desk and appear here once a party has returned.
          </p>
        )}
        <p className={styles.proseDim}>
          This machine holds the investigator&rsquo;s local index. Catalogue holdings are held on the Floor 3 Records Room retrieval station
          (A.R.I.S.). Esc returns to the Archive.
        </p>
      </section>
    </div>
  );
}

function ConditionSection({ condition, latest }: { condition: ConditionSnapshot; latest: ExpeditionRecord | null }) {
  const injuries = latest?.injuries ?? [];
  const levelName = conditionLabel(condition.level);
  return (
    <div className={styles.condition}>
      <section className={styles.card}>
        <div className={styles.cardHead}>
          <CrtIcon name="incident" />
          <span>Physical read-out</span>
        </div>
        <div className={`${styles.stateBanner} ${condition.level === "normal" ? "" : styles.stateBannerAlarm}`}>
          <span className={styles.stateLabel}>{levelName.toUpperCase()}</span>
          <span className={styles.stateNote}>{condition.canRun ? "able to move at full pace" : "movement restricted by injury"}</span>
        </div>
        <div className={styles.meters}>
          <MeterRow label="Integrity" value={1 - condition.impairment} readout={`${Math.round(condition.impairment * 100)}% impairment`} />
          <MeterRow label="Stamina" value={condition.stamina} readout={`${Math.round(condition.stamina * 100)}%`} />
          <MeterRow label="Breath" value={condition.breath} readout={`${Math.round(condition.breath * 100)}%`} />
        </div>
        <dl className={styles.fields}>
          <div>
            <dt>Gait</dt>
            <dd>{condition.gaitAsymmetry > 0.08 ? `asymmetric · ${Math.round(condition.gaitAsymmetry * 100)}%` : "even"}</dd>
          </div>
          <div>
            <dt>Pace</dt>
            <dd>{Math.round(condition.speedScale * 100)}% of normal</dd>
          </div>
          <div>
            <dt>Flags</dt>
            <dd>
              {[condition.exhausted ? "exhausted" : null, condition.coldShock ? "cold shock" : null, condition.respiratoryDistress ? "respiratory distress" : null, condition.submerged ? "submerged" : null]
                .filter(Boolean)
                .join(" · ") || "none"}
            </dd>
          </div>
        </dl>
      </section>

      <section className={`${styles.card} ${styles.cardWide}`}>
        <div className={styles.cardHead}>
          <span>Injuries · last expedition</span>
        </div>
        {injuries.length === 0 ? (
          <p className={styles.proseDim}>
            {latest ? `No injury was sustained on ${expeditionDesignation(latest)}.` : "No expedition has been logged, so there is no injury history to report."}
          </p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Kind</th>
                <th>Elapsed</th>
                <th>Impairment</th>
              </tr>
            </thead>
            <tbody>
              {injuries.map((injury) => (
                <tr key={injury.id}>
                  <td>{injury.severity}</td>
                  <td>{injury.kind}</td>
                  <td>t+{Math.round(injury.at / 1000)}s</td>
                  <td>{Math.round(injury.durationMs / 1000 / 60)} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function MeterRow({ label, value, readout }: { label: string; value: number; readout: string }) {
  return (
    <div className={styles.meterRow}>
      <span className={styles.meterLabel}>{label}</span>
      <CrtMeter value={value} tone={value < 0.34 ? "alarm" : "normal"} />
      <span className={styles.meterReadout}>{readout}</span>
    </div>
  );
}

/* ── Case folders ────────────────────────────────────────────────────── */

function FoldersList({
  rows,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly FolderRow[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (key: string) => void;
}) {
  return (
    <div className={styles.listWrap}>
      <div className={styles.folderSummary}>
        <span>
          <strong>{String(rows.filter((r) => r.inHand).length).padStart(2, "0")}</strong> issued to Carrel 7-B
        </span>
        <span className={styles.summarySep}>·</span>
        <span>
          <strong>{String(rows.filter((r) => r.completed).length).padStart(2, "0")}</strong> archived
        </span>
        <span className={styles.summarySep}>·</span>
        <span>{ARCHIVE_CASE_FOLDERS.length} canonical site files</span>
      </div>
      <div className={`${styles.listHead} ${styles.folderHead}`}>
        <span>File</span>
        <span>Canonical site</span>
        <span>Region</span>
        <span>Packet</span>
        <span>Evidence</span>
        <span>Status</span>
      </div>
      <ul className={styles.list} role="listbox" aria-label="Case folders">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          const statusClass = row.status === "ARCHIVED" ? styles.statusArchived : row.inHand ? styles.statusOpen : styles.statusHeld;
          return (
            <li key={row.folder.caseId}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                data-folder-id={row.folder.caseId}
                className={`${styles.row} ${styles.folderRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(row.folder.caseId);
                }}
              >
                <span className={`${styles.ref} ${styles.folderRef}`}>{row.folder.caseNumber}</span>
                <span className={`${styles.subject} ${styles.folderSite}`}>{row.folder.title}</span>
                <span className={styles.folderRegion}>{row.folder.region}</span>
                <span className={styles.folderPacket}>{row.folder.packet}</span>
                <span className={styles.folderEvidence}>
                  {row.observed}/{row.evidence.length}
                </span>
                <span className={`${styles.folderStatus} ${statusClass}`}>{row.status}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.listNote}>
        <CrtIcon name="chevron" size={1.2} /> Enter opens the folder and its live evidence inventory. Unissued files carry registry index metadata only.
      </p>
    </div>
  );
}

function FolderDetail({
  row,
  record,
  narrativeEvidence,
  onBack,
}: {
  row: FolderRow;
  record: ArchiveRecord | null;
  narrativeEvidence: Record<string, { epistemicState: string }>;
  onBack: () => void;
}) {
  const { folder, status, inHand, evidence } = row;
  const statusClass = status === "ARCHIVED" ? styles.statusArchived : inHand ? styles.statusOpen : styles.statusHeld;
  return (
    <article className={styles.detail} data-record-id={`folder-${folder.caseId}`}>
      <div className={styles.detailBar}>
        <button type="button" className={styles.back} onClick={onBack}>
          ‹ case folders
        </button>
        <span className={styles.crumb}>CASE FILES / {folder.caseNumber}</span>
        <span className={`${styles.access} ${inHand ? "" : styles.accessLocked}`}>{status}</span>
      </div>
      <div className={styles.detailScroll}>
        <header className={styles.detailHead}>
          <span className={styles.detailDesignation}>{folder.folderStamp}</span>
          <h2 className={styles.detailTitle}>{folder.caseNumber} — {folder.title}</h2>
          <p className={styles.detailSummary}>
            {folder.region}
            {folder.coordinate ? ` · ${folder.coordinate}` : ""} · route /{folder.route}
          </p>
        </header>

        <dl className={styles.detailMeta}>
          <Meta label="Case" value={folder.caseNumber} />
          <Meta label="Canonical site" value={folder.title} />
          <Meta label="Region" value={folder.region} />
          <Meta label="Route" value={`/${folder.route}`} />
          <Meta label="Evidence packet" value={folder.packet} />
          <Meta label="Status" value={status} />
        </dl>

        {!inHand ? (
          <div className={styles.held}>
            <span className={styles.heldTag}>FILE NOT YET ISSUED</span>
            <p className={styles.heldText}>
              This canonical site file has not been issued to Carrel 7-B. Only the registry index entry above is held on this machine.
            </p>
            <p className={styles.heldNote}>Field evidence is withheld until the case is opened in the Archive.</p>
          </div>
        ) : (
          <>
            {folder.caseId === "case-01" && record ? <RecordBody record={record} /> : null}

            <section className={styles.detailSection}>
              <h3 className={styles.detailSectionHead}>Evidence inventory · {folder.packet}</h3>
              <p className={styles.detailBody}>
                {row.observed} of {evidence.length} canonical items recorded · {status === "ARCHIVED" ? "case archived in the Archive" : "file in hand"}
              </p>
              <ul className={styles.folderEvidenceList}>
                {evidence.map((item) => {
                  const state = narrativeEvidence[item.id]?.epistemicState;
                  const known = state !== undefined && state !== "UNKNOWN" && state !== "REJECTED";
                  return (
                    <li key={item.id} className={styles.folderEvidenceItem}>
                      <span className={styles.folderEvidenceRef}>{item.id}</span>
                      <span className={styles.folderEvidenceClaim}>
                        {known ? item.claim : "Not yet recorded in the field — entry withheld until observed."}
                      </span>
                      <span className={`${styles.folderEvidenceState} ${known ? styles.evidenceKnown : ""}`}>{evidenceStateLabel(state)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>

            {record && folder.caseId !== "case-01" ? <RecordBody record={record} /> : null}
          </>
        )}
      </div>
    </article>
  );
}

/* ── Site scans ──────────────────────────────────────────────────────── */

function ScansList({
  rows,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly { key: string; designation: string; title: string; status: string; meta: string }[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (key: string) => void;
}) {
  const has = rows.some((row) => row.key === "scan:PR-02" && row.designation);
  if (!has) {
    return (
      <EmptySection
        title="No site scan pulled"
        lines={["The local scan queue is empty.", "Engage the Carrel 7-B CRT from the prologue to pull the St. Elmo coastal overlay."]}
        footer="SITE SCANS · 000"
      />
    );
  }
  return (
    <div className={styles.listWrap}>
      <ul className={styles.recordList} role="listbox" aria-label="Site scans">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          return (
            <li key={row.key}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.recordRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(row.key);
                }}
              >
                <span className={styles.recordKind}>SITE SCAN</span>
                <span className={styles.recordBody}>
                  <span className={styles.recordLine}>
                    <span className={styles.recordRef}>{row.designation}</span>
                    <span className={styles.recordStatus}>{row.status}</span>
                  </span>
                  <span className={styles.recordTitle}>{row.title}</span>
                  <span className={styles.recordPreview}>{row.meta}</span>
                </span>
                <span className={styles.resultChevron} aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.listNote}>
        <CrtIcon name="chevron" size={1.2} /> PR-02 is available from the Prologue and appends the live traverse comparison after Case 01.
      </p>
    </div>
  );
}

function ScanOverlayPlate() {
  return (
    <figure className={styles.scanPlate}>
      <svg viewBox="0 0 660 372" role="img" aria-label="St. Elmo coastal survey overlay: two survey layers aligned on the tower footprint with an 8.9 metre shear across the jetty and reef shoreline and a 248 degree unclosed pencil bearing.">
        <defs>
          <pattern id="scanGrid" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M 22 0 L 0 0 0 22" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.18" />
          </pattern>
        </defs>
        <rect x="1" y="1" width="658" height="370" fill="url(#scanGrid)" stroke="currentColor" strokeWidth="1.2" opacity="0.9" />
        <text x="18" y="28" className={styles.scanMicro}>ST. ELMO COASTAL SURVEY OVERLAY</text>
        <text x="642" y="28" textAnchor="end" className={styles.scanMicro}>00/00/0000 · LOCAL PRINT QUEUE</text>

        {/* Common tower footprint */}
        <circle cx="218" cy="162" r="38" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="218" cy="162" r="28" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" opacity="0.75" />
        <path d="M218 112V212M168 162H268" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
        <text x="218" y="94" textAnchor="middle" className={styles.scanMicro}>TOWER FOOTPRINT · COMMON DATUM</text>

        {/* Layer A: jetty and reef shoreline */}
        <path className={styles.scanLayerA} d="M256 188 C324 196 372 220 430 234 C484 247 534 252 612 262" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <path className={styles.scanLayerA} d="M256 206 C304 212 346 236 392 248 C450 263 512 270 612 286" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="8 5" />
        <text x="606" y="252" textAnchor="end" className={styles.scanMicro}>LAYER A · JETTY / REEF</text>

        {/* Layer B: same layers sheared 8.9 m seaward */}
        <path className={styles.scanLayerB} d="M256 188 C324 196 372 220 430 234 C484 247 534 252 612 262 L612 304 C512 288 450 281 392 266 C346 254 304 230 256 224 Z" fill="currentColor" fillOpacity="0.045" stroke="currentColor" strokeWidth="1.8" />
        <text x="440" y="340" textAnchor="middle" className={styles.scanMicro}>LAYER B · SHEARED 8.9 m ACROSS JETTY &amp; REEF</text>

        {/* Shear dimension */}
        <g className={styles.scanDimension}>
          <path d="M522 240V300" stroke="currentColor" strokeWidth="1.2" />
          <path d="M512 240H532M512 300H532" stroke="currentColor" strokeWidth="1.2" />
          <path d="M516 248L528 232M516 308L528 292" stroke="currentColor" strokeWidth="1" opacity="0.65" />
          <text x="540" y="274" className={styles.scanStrong}>8.9 m SHEAR</text>
        </g>

        {/* 248° unclosed pencil bearing */}
        <g className={styles.scanPencil}>
          <path d="M218 162 L558 62" stroke="currentColor" strokeWidth="1.3" strokeDasharray="6 4" />
          <path d="M538 68 L558 62 L552 82" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <text x="564" y="76" className={styles.scanPencilText}>248° —</text>
          <text x="564" y="98" className={styles.scanPencilText}>UNCLOSED</text>
        </g>

        <g className={styles.scanLegend}>
          <text x="18" y="344" className={styles.scanMicro}>LAYER A · REGISTERED TOWER, 1942 CHART</text>
          <text x="18" y="360" className={styles.scanMicro}>LAYER B · SHEARED JETTY / REEF LINEWORK</text>
          <text x="642" y="356" textAnchor="end" className={styles.scanMicro}>MARGIN: HAND-DRAWN PENCIL</text>
        </g>
      </svg>
      <figcaption className={styles.scanCaption}>
        PR-02 · two survey layers aligned on the circular tower footprint; jetty and reef shoreline sheared 8.9 m; margin bearing 248° — UNCLOSED;
        metadata date 00/00/0000.
      </figcaption>
    </figure>
  );
}

/* ── Power-event print queue ─────────────────────────────────────────── */

function QueuePage({
  rows,
  switchboardEngaged,
  receptionLogged,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly QueueRow[];
  switchboardEngaged: boolean;
  receptionLogged: boolean;
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (key: string) => void;
}) {
  return (
    <div className={styles.queuePage}>
      <section className={`${styles.card} ${styles.powerCard}`}>
        <div className={styles.cardHead}>
          <CrtIcon name="incident" />
          <span>Power event · 02:14</span>
          <span className={`${styles.eventBadge} ${switchboardEngaged ? styles.eventBadgeOk : styles.eventBadgeAlert}`}>
            {switchboardEngaged ? "TRANSFER THROWN" : "TRANSFER REQUIRED"}
          </span>
        </div>
        <dl className={styles.eventFields}>
          <div>
            <dt>Event</dt>
            <dd>MERIDIAN TRUST — ARCHIVE FACILITY · PRIMARY MAINS OFFLINE · 02:14</dd>
          </div>
          <div>
            <dt>Transfer</dt>
            <dd>
              {switchboardEngaged
                ? "BASEMENT B · PANEL E-01 THROWN · BOILER RELAYS CYCLED · VOLTAGE STABILISED"
                : "BACKUP TRANSFER REQUIRES MANUAL ENGAGEMENT (BASEMENT B · PANEL E-01)"}
            </dd>
          </div>
          <div>
            <dt>Reception</dt>
            <dd>
              {receptionLogged
                ? "RECEPTION/REPOSITORY VOICE-LOGGER AUTO-RESUMED · UNINDEXED REEL IN TRANSPORT"
                : "VOICE-LOGGER NOT YET APPROACHED"}
            </dd>
          </div>
          <div>
            <dt>Local spool</dt>
            <dd>CARREL 7-B CRT · LOCAL PRINT QUEUE · PR-02 PULLED</dd>
          </div>
        </dl>
      </section>

      <div className={styles.listHead}>
        <span>Job</span>
        <span>Record</span>
        <span>Status</span>
      </div>
      <ul className={styles.recordList} role="listbox" aria-label="Print queue records">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          const record = archiveRecordById(row.recordId);
          return (
            <li key={row.key}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.recordRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(row.key);
                }}
              >
                <span className={styles.recordKind}>{row.kind}</span>
                <span className={styles.recordBody}>
                  <span className={styles.recordLine}>
                    <span className={styles.recordRef}>{record?.designation ?? row.recordId}</span>
                    <span className={`${styles.recordStatus} ${row.alert ? styles.recordStatusAlert : ""}`}>{row.status}</span>
                  </span>
                  <span className={styles.recordTitle}>{record?.title ?? row.recordId}</span>
                  <span className={styles.recordPreview}>{record?.summary ?? ""}</span>
                </span>
                <span className={styles.resultChevron} aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function QueueDetail({ row, record, onBack }: { row: QueueRow; record: ArchiveRecord | null; onBack: () => void }) {
  return (
    <article className={styles.detail} data-record-id={row.key}>
      <div className={styles.detailBar}>
        <button type="button" className={styles.back} onClick={onBack}>
          ‹ print queue
        </button>
        <span className={styles.crumb}>{row.kind} / {row.recordId}</span>
        <span className={`${styles.access} ${record ? "" : styles.accessLocked}`}>{record ? "SPOOLED" : "HELD"}</span>
      </div>
      <div className={styles.detailScroll}>
        {row.recordId === "PR-02" && record ? <ScanOverlayPlate /> : null}
        {record ? (
          <RecordBody record={record} />
        ) : (
          <div className={styles.held}>
            <span className={styles.heldTag}>{row.recordId === "PR-01" ? "UNINDEXED — HOLD" : "NOT YET PULLED"}</span>
            <p className={styles.heldText}>
              {row.recordId === "PR-01"
                ? "Martin Callaghan's 1994 magnetic field reel is still in the logger transport. Approach the reception/repository voice-logger after throwing Basement B switchboard E-01."
                : "No site scan has been pulled to the carrel print queue."}
            </p>
            <p className={styles.heldNote}>The entry is listed for the queue audit; its contents are released only after the trigger in the field.</p>
          </div>
        )}
      </div>
    </article>
  );
}

/* ── Provenance ledger ───────────────────────────────────────────────── */

function LedgerList({
  rows,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly LedgerRow[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (key: string) => void;
}) {
  return (
    <div className={styles.listWrap}>
      <ul className={styles.recordList} role="listbox" aria-label="Provenance ledger">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          return (
            <li key={row.key}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.recordRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(row.key);
                }}
              >
                <span className={styles.recordKind}>LEDGER</span>
                <span className={styles.recordBody}>
                  <span className={styles.recordLine}>
                    <span className={styles.recordRef}>{row.record.designation ?? row.recordId}</span>
                    <span className={`${styles.recordStatus} ${row.unlocked ? "" : styles.recordStatusAlert}`}>
                      {row.unlocked ? "RELEASED" : "HELD"}
                    </span>
                  </span>
                  <span className={styles.recordTitle}>{row.record.title}</span>
                  <span className={styles.recordPreview}>
                    {row.record.author ?? "Unattributed"} · {row.record.date ?? "undated"}
                  </span>
                </span>
                <span className={styles.resultChevron} aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.listNote}>
        <CrtIcon name="chevron" size={1.2} /> The ledger lists canonical provenance holdings; sealed entries show only their registry citation until released.
      </p>
    </div>
  );
}

function LedgerDetail({ row, record, onBack }: { row: LedgerRow; record: ArchiveRecord | null; onBack: () => void }) {
  return (
    <article className={styles.detail} data-record-id={row.key}>
      <div className={styles.detailBar}>
        <button type="button" className={styles.back} onClick={onBack}>
          ‹ provenance
        </button>
        <span className={styles.crumb}>PROVENANCE LEDGER / {row.recordId}</span>
        <span className={`${styles.access} ${record ? "" : styles.accessLocked}`}>{record ? "RELEASED" : "HELD"}</span>
      </div>
      <div className={styles.detailScroll}>
        {record ? (
          <RecordBody record={record} />
        ) : (
          <>
            <header className={styles.detailHead}>
              <span className={styles.detailDesignation}>{row.record.designation ?? row.recordId}</span>
              <h2 className={styles.detailTitle}>{row.record.title}</h2>
              <p className={styles.detailSummary}>{row.record.summary}</p>
            </header>
            <div className={styles.held}>
              <span className={styles.heldTag}>LEDGER ENTRY HELD</span>
              <p className={styles.heldText}>{row.hint}</p>
              <p className={styles.heldNote}>The record is cited in the ledger index; its body is withheld until its canonical release condition is met.</p>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

/* ── Field records ───────────────────────────────────────────────────── */

function FieldRecordsList({
  rows,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly FieldRow[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (key: string) => void;
}) {
  if (!rows.length) {
    return (
      <EmptySection
        title="No field records"
        lines={[
          "Notes are written with the survey instrument in the field and synchronised here on return.",
          "Observed case evidence and unindexed records appear once they are recovered.",
        ]}
        footer="RECORDS · 000"
      />
    );
  }
  return (
    <div className={styles.listWrap}>
      <ul className={styles.recordList} role="listbox" aria-label="Field records">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          return (
            <li key={row.key}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.recordRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(row.key);
                }}
              >
                <span className={styles.recordKind}>{row.kind}</span>
                <span className={styles.recordBody}>
                  <span className={styles.recordLine}>
                    <span className={styles.recordRef}>{row.ref}</span>
                    <span className={`${styles.recordStatus} ${row.state === "REJECTED" ? styles.recordStatusAlert : ""}`}>{row.meta}</span>
                  </span>
                  <span className={styles.recordTitle}>{clip(row.title, 132)}</span>
                  <span className={styles.recordPreview}>{clip(row.preview, 190)}</span>
                </span>
                <span className={styles.resultChevron} aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FieldRecordDetail({
  row,
  sheet,
  onBack,
}: {
  row: FieldRow;
  sheet: ArchiveRecord | null;
  onBack: () => void;
}) {
  return (
    <article className={styles.detail} data-record-id={row.key}>
      <div className={styles.detailBar}>
        <button type="button" className={styles.back} onClick={onBack}>
          ‹ field records
        </button>
        <span className={styles.crumb}>{row.kind} / {row.ref}</span>
        <span className={styles.access}>{row.state ? evidenceStateLabel(row.state) : row.kind}</span>
      </div>
      <div className={styles.detailScroll}>
        {sheet ? (
          <RecordBody record={sheet} />
        ) : row.annotation ? (
          <>
            <header className={styles.detailHead}>
              <span className={styles.detailDesignation}>{row.annotation.caseId ? caseDisplayName(row.annotation.caseId) : "General"}</span>
              <h2 className={styles.detailTitle}>{row.annotation.title || "Untitled note"}</h2>
              <p className={styles.detailSummary}>Field note · {stamp(row.annotation.updatedAt)}</p>
            </header>
            <p className={styles.detailBody}>{row.annotation.note || "No text recorded."}</p>
          </>
        ) : (
          <p className={styles.detailBody}>No record body is held.</p>
        )}
      </div>
    </article>
  );
}

/* ── Record renderer ─────────────────────────────────────────────────── */

function RecordBody({ record, compact = false }: { record: ArchiveRecord; compact?: boolean }) {
  return (
    <div className={styles.recordSheet}>
      <header className={styles.detailHead}>
        <span className={styles.detailDesignation}>{record.designation}</span>
        <h2 className={styles.detailTitle}>{record.title}</h2>
        <p className={styles.detailSummary}>{record.summary}</p>
      </header>
      {!compact && (
        <dl className={styles.detailMeta}>
          <Meta label="Class" value={`${record.typeLabel}${record.caseId ? ` · ${caseDisplayName(record.caseId)}` : ""}`} />
          <Meta label="Date" value={record.date ?? "Undated"} />
          <Meta label="Author" value={record.author ?? "Not attributed"} />
          <Meta label="Access" value={record.access.requirement ? `${record.access.level} · ${record.access.requirement}` : record.access.level} />
        </dl>
      )}
      <div className={styles.detailSections}>
        {record.sections.map((section, index) => (
          <section key={`${section.heading ?? "body"}-${index}`} className={styles.detailSection}>
            {section.heading ? <h3 className={styles.detailSectionHead}>{section.heading}</h3> : null}
            {section.body ? <p className={styles.detailBody}>{section.body}</p> : null}
            {section.fields?.length ? (
              <dl className={styles.detailFields}>
                {section.fields.map(([label, value]) => (
                  <div key={`${label}-${value}`}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </section>
        ))}
      </div>
      {record.redactions.length ? (
        <div className={styles.redactions}>
          {record.redactions.map((redaction) => (
            <div key={redaction.heading} className={styles.redaction}>
              <span className={styles.redactionHead}>{redaction.heading} · withheld</span>
              <div className={styles.censor} aria-label={redaction.reason}>
                {Array.from({ length: redaction.lines }, (_, index) => (
                  <span key={index} className={styles.censorLine} />
                ))}
              </div>
              <span className={styles.redactionReason}>{redaction.reason}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function RecordDetail({
  backLabel,
  record,
  fallbackTitle,
  fallbackDesignation,
  fallbackSummary,
  onBack,
  extra,
}: {
  backLabel: string;
  record: ArchiveRecord | null;
  fallbackTitle: string;
  fallbackDesignation: string;
  fallbackSummary: string;
  onBack: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <article className={styles.detail} data-record-id={record?.id ?? "scan"}>
      <div className={styles.detailBar}>
        <button type="button" className={styles.back} onClick={onBack}>
          ‹ {backLabel}
        </button>
        <span className={styles.crumb}>SITE SCANS / {record?.designation ?? fallbackDesignation}</span>
        <span className={`${styles.access} ${record ? "" : styles.accessLocked}`}>{record ? "PULLED" : "HELD"}</span>
      </div>
      <div className={styles.detailScroll}>
        {extra}
        {record ? (
          <RecordBody record={record} />
        ) : (
          <>
            <header className={styles.detailHead}>
              <span className={styles.detailDesignation}>{fallbackDesignation}</span>
              <h2 className={styles.detailTitle}>{fallbackTitle}</h2>
              <p className={styles.detailSummary}>{fallbackSummary}</p>
            </header>
            <div className={styles.held}>
              <span className={styles.heldTag}>SCAN NOT PULLED</span>
              <p className={styles.heldText}>Engage the Carrel 7-B CRT from the prologue to pull the local print job.</p>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metaItem}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/* ── Expeditions & incidents ─────────────────────────────────────────── */

function ExpeditionsSection({
  records,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  records: readonly ExpeditionRecord[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (record: ExpeditionRecord) => void;
}) {
  if (!records.length) {
    return (
      <EmptySection
        title="No expeditions recorded"
        lines={[
          "This register is bound for Carrel 7-B and signed at the records-room desk after each return.",
          "Nothing has been entered against the investigator's name.",
          "Records appear here the moment a party returns from a case.",
        ]}
        footer="REGISTER EMPTY · 000 ENTRIES"
      />
    );
  }
  return (
    <div className={styles.listWrap}>
      <div className={styles.listHead}>
        <span className={styles.colRef}>Ref</span>
        <span className={styles.colSubject}>Subject</span>
        <span className={styles.colDate}>Date</span>
        <span className={styles.colDuration}>Duration</span>
        <span className={styles.colOutcome}>Outcome</span>
      </div>
      <ul className={styles.list} role="listbox" aria-label="Expedition records">
        {records.map((record, index) => {
          const selected = active && index === focusIndex;
          return (
            <li key={record.id}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.row} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(record);
                }}
              >
                <span className={`${styles.colRef} ${styles.ref}`}>{expeditionDesignation(record)}</span>
                <span className={`${styles.colSubject} ${styles.subject}`}>{record.caseName}</span>
                <span className={styles.colDate}>{stamp(record.startedAt)}</span>
                <span className={styles.colDuration}>{minutes(record.durationMs)}</span>
                <span className={styles.colOutcome}>{OUTCOME_LABELS[record.outcome]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.listNote}>
        <CrtIcon name="chevron" size={1.2} /> Enter opens the countersigned report through the shared expedition record.
      </p>
    </div>
  );
}

function IncidentsSection({
  rows,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly { record: ExpeditionRecord; key: string; class: string; kind: string; summary: string; at: number; position: string }[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (record: ExpeditionRecord) => void;
}) {
  if (!rows.length) {
    return (
      <EmptySection
        title="No incident reports"
        lines={[
          "Incident reports are written only when a physical event is recorded in the field.",
          "Nothing has been raised against the investigator's expeditions.",
        ]}
        footer="REPORTS · 000"
      />
    );
  }
  return (
    <div className={styles.listWrap}>
      <ul className={styles.incidentList} role="listbox" aria-label="Incident reports">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          return (
            <li key={row.key}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.incidentRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  onOpen(row.record);
                }}
              >
                <span className={styles.incidentBadge}>
                  <CrtIcon name="incident" size={1.4} />
                </span>
                <span className={styles.incidentBody}>
                  <span className={styles.incidentSummary}>{row.summary}</span>
                  <span className={styles.incidentMeta}>
                    {expeditionDesignation(row.record)} · {row.kind} · {row.class} · {stamp(row.record.startedAt)} · t+{Math.round(row.at / 1000)}s · {row.position}
                  </span>
                </span>
                <span className={styles.incidentOpen}>open report</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EmptySection({ title, lines, footer }: { title: string; lines: readonly string[]; footer: string }) {
  return (
    <div className={styles.empty}>
      <div className={styles.emptyFrame}>
        <span className={styles.emptyCaret} aria-hidden="true">
          ▸
        </span>
        <div>
          <h2 className={styles.emptyTitle}>{title}</h2>
          {lines.map((line) => (
            <p key={line} className={styles.emptyLine}>
              {line}
            </p>
          ))}
        </div>
      </div>
      <div className={styles.emptyFoot}>{footer}</div>
    </div>
  );
}
