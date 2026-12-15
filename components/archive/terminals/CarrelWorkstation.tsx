"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useExpeditionStore } from "@/lib/expedition/store";
import { OUTCOME_LABELS, caseDisplayName, type ExpeditionIncident, type ExpeditionRecord } from "@/lib/expedition/types";
import { conditionLabel, getCondition, subscribeCondition, type ConditionSnapshot } from "@/lib/expedition/condition";
import { useGameStore } from "@/stores/gameStore";
import { unlockedArchiveRecordsForSurface, visibleRecordSections } from "@/data/archiveRecords";
import { unlockedNarrativeEvidence } from "@/data/evidenceRegistry";
import { CARREL_ROUTES, carrelSessions, type CarrelRoute } from "@/lib/archive/terminals/archiveTerminals";
import { inputManager } from "@/lib/input/InputManager";
import type { ArchiveTerminalAppProps } from "./terminalAppProps";
import { expeditionDesignation } from "@/lib/archive/records/archiveRecords";
import { CrtCursor, CrtIcon, CrtInstitutionMark, CrtMeter } from "@/components/shared/crt/CrtChrome";
import { playCrtCue } from "@/components/shared/crt/crtAudio";
import styles from "./CarrelWorkstation.module.css";

/**
 * Carrel 7-B — the investigator's personal institutional computer.
 *
 * Amber phosphor, an offline local index, and only what the investigator has
 * actually done: expeditions that returned, incidents that were recorded, files
 * that were opened, notes that were written. Every section states its own
 * emptiness rather than inventing content.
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

export function CarrelWorkstation({ terminal, onExit, onOpenExpeditionRecord }: ArchiveTerminalAppProps) {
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

  const notes = useMemo(
    () => [...annotations].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [annotations],
  );

  // Pass 1 narrative records filed to this carrel (unlocked gates only),
  // appended after the investigator's own field annotations.
  const narrativeNotes = useMemo(() => {
    const snapshot = {
      flags: narrativeUnlocks,
      tools: narrativeTools,
      completedCases: [
        ...new Set([
          ...Object.values(caseProgress).filter((pr) => pr.lifecycle === "ARCHIVE").map((pr) => pr.caseId),
          ...narrativeEvents.filter((e) => e.type === "CASE_CONCLUDED").map((e) => e.caseId),
        ]),
      ],
      evidenceStates: Object.fromEntries(Object.values(narrativeEvidence).map((ev) => [ev.id, ev.epistemicState])),
      endingSelection: narrativeEnding,
    };
    const evidenceNotes = unlockedNarrativeEvidence(snapshot)
      .filter((item) => {
        const state = snapshot.evidenceStates[item.id];
        return state !== undefined && state !== "UNKNOWN" && state !== "REJECTED";
      })
      .map((item) => ({
        id: item.id,
        title: `[${item.id}] ${item.claim.length > 80 ? `${item.claim.slice(0, 77)}…` : item.claim}`,
        note: [item.observation, `Interpretation: ${item.interpretation}`, `Residual: ${item.residual}`].join(String.fromCharCode(10)),
        caseId: item.caseId,
        updatedAt: "",
      }));
    return [...unlockedArchiveRecordsForSurface("carrel", snapshot).map((record) => ({
      id: record.id,
      title: `[${record.id}] ${record.title}`,
      note: [
        record.summary,
        ...visibleRecordSections(record, snapshot).map((section) => `${section.heading}: ${section.body}`),
      ].join("\n"),
      caseId: record.caseId,
      updatedAt: record.date ?? "",
    })), ...evidenceNotes];
  }, [narrativeUnlocks, narrativeTools, narrativeEvidence, narrativeEvents, narrativeEnding, caseProgress]);

  const cases = useMemo(() => {
    return Object.values(caseProgress)
      .filter((progress) => progress.opened || progress.travelInitiated)
      .sort((a, b) => a.caseId.localeCompare(b.caseId))
      .map((progress) => {
        const forCase = ordered.filter((record) => record.caseId === progress.caseId);
        return {
          caseId: progress.caseId,
          name: caseDisplayName(progress.caseId),
          lifecycle: progress.lifecycle,
          travels: forCase.length,
          last: forCase[0] ?? null,
        };
      });
  }, [caseProgress, ordered]);

  const distance = useMemo(() => ordered.reduce((total, record) => total + record.distance, 0), [ordered]);
  const concluded = useMemo(
    () => ordered.filter((record) => record.outcome !== "active").length,
    [ordered],
  );

  const rail: RailEntry[] = useMemo(
    () => [
      { id: "dossier", label: "Dossier", hint: "Investigator record", count: null },
      { id: "condition", label: "Condition", hint: "Physical state", count: condition.level === "normal" ? null : 1 },
      { id: "expeditions", label: "Expeditions", hint: "Field history", count: unread || ordered.length },
      { id: "incidents", label: "Incident reports", hint: "Recorded events", count: incidents.length || null },
      { id: "cases", label: "Case progress", hint: "Files in hand", count: cases.length || null },
      { id: "notes", label: "Field notes", hint: "Personal annotations", count: notes.length || null },
      { id: "correspondence", label: "Correspondence", hint: "Institutional messages", count: null },
    ],
    [condition.level, unread, ordered.length, incidents.length, cases.length, notes.length],
  );

  const selectedRoute = session.route;
  const routeMeta = CARREL_ROUTES.find((route) => route.id === selectedRoute) ?? CARREL_ROUTES[0];

  const go = useCallback(
    (route: CarrelRoute) => {
      if (route === session.route) return;
      playCrtCue("key");
      carrelSessions.update(terminal.id, { route, focusIndex: 0 });
      setPane("rail");
    },
    [session.route, terminal.id],
  );

  // Acknowledging the register clears the unread badge for these two sections.
  useEffect(() => {
    if (session.route !== "expeditions" && session.route !== "incidents") return;
    const newest = ordered[0]?.id ?? null;
    if (newest !== session.lastSeenExpeditionId) {
      carrelSessions.update(terminal.id, { lastSeenExpeditionId: newest });
    }
  }, [session.route, session.lastSeenExpeditionId, ordered, terminal.id]);

  const rowCount = useMemo(() => {
    switch (selectedRoute) {
      case "expeditions":
        return ordered.length;
      case "incidents":
        return incidents.length;
      case "cases":
        return cases.length;
      case "notes":
        return notes.length;
      default:
        return 0;
    }
  }, [selectedRoute, ordered.length, incidents.length, cases.length, notes.length]);

  const focusIndex = Math.min(session.focusIndex, Math.max(0, rowCount - 1));

  const openRow = useCallback(() => {
    if (rowCount === 0) {
      playCrtCue("denied", 0.6);
      return;
    }
    const record =
      selectedRoute === "expeditions" ? ordered[focusIndex] ?? null : selectedRoute === "incidents" ? incidents[focusIndex]?.record ?? null : null;
    if (record) {
      playCrtCue("confirm");
      onOpenExpeditionRecord(record);
      return;
    }
    playCrtCue("confirm", 0.7);
  }, [rowCount, selectedRoute, focusIndex, ordered, incidents, onOpenExpeditionRecord]);

  const moveRow = useCallback(
    (delta: number) => {
      if (rowCount === 0) return;
      playCrtCue("key");
      carrelSessions.update(terminal.id, { focusIndex: (focusIndex + delta + rowCount) % rowCount });
    },
    [rowCount, focusIndex, terminal.id],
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
          playCrtCue("key");
          carrelSessions.update(terminal.id, { focusIndex: focusIndex });
        }
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (pane === "rail") {
          if (rowCount > 0) {
            setPane("list");
            playCrtCue("key");
          } else {
            playCrtCue("confirm", 0.7);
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
        playCrtCue("key");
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

  return (
    <div className={styles.root} data-carrel-app>
      <header className={styles.masthead}>
        <CrtInstitutionMark size={3.1} />
        <div className={styles.mastheadText}>
          <span className={styles.institution}>The Greater Archive</span>
          <span className={styles.mastheadSub}>Institutional repository · investigator workstation</span>
        </div>
        <div className={styles.mastheadMeta}>
          <span className={styles.machineId}>{terminal.designation}</span>
          <span className={styles.mastheadLock}>{unread > 0 ? `${unread} unread` : "local index"}</span>
        </div>
      </header>

      <div className={styles.body}>
        <nav className={styles.rail} aria-label="Workstation sections" data-pane={pane === "rail" ? "active" : "idle"}>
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
                onClick={() => {
                  go(entry.id);
                  setPane("rail");
                }}
                onDoubleClick={() => setPane("list")}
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
            <span className={styles.quietDim}>carrel {terminal.designation.slice(-4)}</span>
          </div>
        </nav>

        <main className={styles.panel} data-pane={pane === "list" ? "active" : "idle"}>
          <div className={styles.panelHead}>
            <div className={styles.panelTitle}>
              <h1>{routeMeta.label}</h1>
              <span className={styles.panelHint}>{routeMeta.hint}</span>
            </div>
            <span className={styles.panelRule} aria-hidden="true" />
            <span className={styles.panelMeta}>{panelMeta(selectedRoute, ordered.length, incidents.length, notes.length, cases.length)}</span>
          </div>

          <div className={styles.panelScroll}>
            {selectedRoute === "dossier" && (
              <DossierSection
                expeditions={ordered.length}
                concluded={concluded}
                distance={distance}
                incidents={incidents.length}
                notes={notes.length}
                cases={cases.length}
                condition={condition}
                latest={ordered[0] ?? null}
                designation={terminal.designation}
                station={terminal.station}
              />
            )}

            {selectedRoute === "condition" && <ConditionSection condition={condition} latest={ordered[0] ?? null} />}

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
                  playCrtCue("confirm");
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
                  playCrtCue("confirm");
                  onOpenExpeditionRecord(record);
                }}
              />
            )}

            {selectedRoute === "cases" && (
              <CasesSection
                rows={cases}
                focusIndex={focusIndex}
                active={pane === "list"}
                onSelect={(index) => {
                  setPane("list");
                  carrelSessions.update(terminal.id, { focusIndex: index });
                }}
                onOpen={(record) => {
                  if (!record) return;
                  playCrtCue("confirm");
                  onOpenExpeditionRecord(record);
                }}
              />
            )}

            {selectedRoute === "notes" && <NotesSection notes={[...notes, ...narrativeNotes]} />}

            {selectedRoute === "correspondence" && (
              <EmptySection
                title="No correspondence held"
                lines={[
                  "This terminal is not connected to the institutional post.",
                  "Messages are handed over at the registry desk and entered in the reading-room diary.",
                  "Nothing is queued for carrel 7-B.",
                ]}
                footer="LOCAL COMMUNICATIONS · OFFLINE"
              />
            )}
          </div>
        </main>
      </div>

      <footer className={styles.foot}>
        <span className={styles.keys}>
          <kbd>↑</kbd>
          <kbd>↓</kbd> select
          <span className={styles.keyGap} />
          <kbd>→</kbd>
          <kbd>↵</kbd> open
          <span className={styles.keyGap} />
          <kbd>←</kbd> directory
          <span className={styles.keyGap} />
          <kbd>esc</kbd> step back
        </span>
        <span className={styles.footRight}>
          {clockText}
          <span className={styles.footDot} />
          {terminal.systemName}
          <CrtCursor className={styles.footCursor} />
        </span>
      </footer>
    </div>
  );
}

function panelMeta(route: CarrelRoute, expeditions: number, incidents: number, notes: number, cases: number): string {
  switch (route) {
    case "dossier":
      return "personnel record";
    case "condition":
      return "live read-out";
    case "expeditions":
      return `${String(expeditions).padStart(3, "0")} logged`;
    case "incidents":
      return `${String(incidents).padStart(3, "0")} recorded`;
    case "cases":
      return `${String(cases).padStart(2, "0")} files`;
    case "notes":
      return `${String(notes).padStart(3, "0")} entries`;
    case "correspondence":
      return "queue empty";
  }
}

/* ── Sections ─────────────────────────────────────────────────────────── */

function DossierSection({
  expeditions,
  concluded,
  distance,
  incidents,
  notes,
  cases,
  condition,
  latest,
  designation,
  station,
}: {
  expeditions: number;
  concluded: number;
  distance: number;
  incidents: number;
  notes: number;
  cases: number;
  condition: ConditionSnapshot;
  latest: ExpeditionRecord | null;
  designation: string;
  station: string;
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
            <dt>Designation</dt>
            <dd>{designation}</dd>
          </div>
          <div>
            <dt>Standing</dt>
            <dd>Reading privileges · archive survey</dd>
          </div>
          <div>
            <dt>Assigned station</dt>
            <dd>{station}</dd>
          </div>
          <div>
            <dt>Instrument</dt>
            <dd>VP Field Survey — Mark II</dd>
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
            <span className={styles.statValue}>{String(notes).padStart(2, "0")}</span>
            <span className={styles.statLabel}>field notes</span>
            <span className={styles.statNote}>{cases} file{cases === 1 ? "" : "s"} in hand</span>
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
            Last expedition <strong>{expeditionDesignation(latest)}</strong> to {latest.caseName}, {stamp(latest.startedAt)} ·{" "}
            {OUTCOME_LABELS[latest.outcome].toLowerCase()}. The register is complete and countersigned at the desk.
          </p>
        ) : (
          <p className={styles.prose}>
            No expedition has been logged from this carrel. The register is bound and waiting; entries are made by hand at the
            desk and appear here once a party has returned.
          </p>
        )}
        <p className={styles.proseDim}>
          This machine holds a local copy of the investigator&rsquo;s own record only. Catalogue holdings are held on the records-room
          retrieval station (A.R.I.S.).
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
          <span className={styles.stateNote}>
            {condition.canRun ? "able to move at full pace" : "movement restricted by injury"}
          </span>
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
              {[
                condition.exhausted ? "exhausted" : null,
                condition.coldShock ? "cold shock" : null,
                condition.respiratoryDistress ? "respiratory distress" : null,
                condition.submerged ? "submerged" : null,
              ]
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
            {latest
              ? `No injury was sustained on ${expeditionDesignation(latest)}.`
              : "No expedition has been logged, so there is no injury history to report."}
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
                  <td>{Math.round((injury.durationMs / 1000) / 60)} min</td>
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
          "This register is bound for carrel 7-B and signed at the desk after each return.",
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
                    {expeditionDesignation(row.record)} · {row.kind} · {row.class} · {stamp(row.record.startedAt)} · t+
                    {Math.round(row.at / 1000)}s · {row.position}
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

function CasesSection({
  rows,
  focusIndex,
  active,
  onSelect,
  onOpen,
}: {
  rows: readonly { caseId: string; name: string; lifecycle: string; travels: number; last: ExpeditionRecord | null }[];
  focusIndex: number;
  active: boolean;
  onSelect: (index: number) => void;
  onOpen: (record: ExpeditionRecord | null) => void;
}) {
  if (!rows.length) {
    return (
      <EmptySection
        title="No case files in hand"
        lines={[
          "A file appears once it has been issued to the investigator at the registry desk.",
          "Unissued files are not listed here.",
        ]}
        footer="FILES · 000"
      />
    );
  }
  return (
    <div className={styles.listWrap}>
      <ul className={styles.caseList} role="listbox" aria-label="Case files">
        {rows.map((row, index) => {
          const selected = active && index === focusIndex;
          return (
            <li key={row.caseId}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={`${styles.caseRow} ${selected ? styles.rowActive : ""}`}
                onMouseEnter={() => onSelect(index)}
                onClick={() => {
                  onSelect(index);
                  if (row.last) onOpen(row.last);
                }}
              >
                <span className={styles.caseRef}>{row.caseId.replace("case-", "CASE-")}</span>
                <span className={styles.caseName}>{row.name}</span>
                <span className={styles.caseState}>{row.lifecycle.toLowerCase()}</span>
                <span className={styles.caseTravels}>{row.travels} expedition{row.travels === 1 ? "" : "s"}</span>
                <span className={styles.caseLast}>{row.last ? OUTCOME_LABELS[row.last.outcome] : "no return"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NotesSection({ notes }: { notes: readonly { id: string; title: string; note: string; caseId: string | null; updatedAt: string }[] }) {
  if (!notes.length) {
    return (
      <EmptySection
        title="No field notes"
        lines={[
          "Notes are written with the survey instrument in the field and synchronised here on return.",
          "The page is blank until the investigator writes.",
        ]}
        footer="PAGES · 000"
      />
    );
  }
  return (
    <ul className={styles.noteList}>
      {notes.map((note) => (
        <li key={note.id} className={styles.noteCard}>
          <div className={styles.noteHead}>
            <span className={styles.noteTitle}>{note.title || "Untitled note"}</span>
            <span className={styles.noteMeta}>
              {caseDisplayName(note.caseId)} · {stamp(note.updatedAt)}
            </span>
          </div>
          <p className={styles.noteBody}>{note.note || "No text recorded."}</p>
        </li>
      ))}
    </ul>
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
