"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ChangeEvent } from "react";
import { useExpeditionStore } from "@/lib/expedition/store";
import { useGameStore } from "@/stores/gameStore";
import { NARRATIVE_FLAGS } from "@/data/narrativeTypes";
import { terminalNarrativeHoldings, unlockedEvidenceHoldings } from "@/lib/archive/terminals/archiveTerminals";
import { inputManager } from "@/lib/input/InputManager";
import {
  ARCHIVE_SURVEY_DOORS,
  ARCHIVE_SURVEY_FLOORS,
  ARCHIVE_SURVEY_ZONES,
} from "@/lib/archive/archiveSurveyLayout";
import {
  ARIS_HISTORY_LIMIT,
  arisSessions,
  type ArchiveTerminalDefinition,
} from "@/lib/archive/terminals/archiveTerminals";
import {
  PHOTOGRAPHIC_REGISTER,
  buildArchiveRecords,
  type ArchiveRecordsInput,
} from "@/lib/archive/records/archiveRecords";
import {
  RECORD_CATEGORIES,
  accessLabel,
  formatRecordDate,
  isRecordDiscoverable,
  normalizeReference,
  recordCategory,
  type ArchiveRecord,
  type RecordCategoryId,
} from "@/lib/archive/records/recordSchema";
import {
  EMPTY_RECORD_QUERY,
  excerpt,
  searchRecords,
  splitHighlights,
  type RecordQuery,
} from "@/lib/archive/records/recordsSearch";
import { CrtCursor, CrtIcon, CrtInstitutionMark, CrtPlate } from "@/components/shared/crt/CrtChrome";
import { playCrtCue } from "@/components/shared/crt/crtAudio";
import { caseDisplayName } from "@/lib/expedition/types";
import type { ArchiveTerminalAppProps } from "./terminalAppProps";
import styles from "./ArisTerminal.module.css";

/**
 * A.R.I.S. — Archival Records Information System.
 *
 * A research machine, not a workstation: an aging institutional catalogue that
 * answers by designation and by keyword from the holdings the registry has
 * actually accessioned. Undiscovered fabric is absent from the index; withheld
 * fabric is listed and refused. There is no decorative search here.
 */

function useArisSession(terminalId: string) {
  const subscribe = useCallback((listener: () => void) => arisSessions.subscribe(terminalId, listener), [terminalId]);
  const snapshot = useCallback(() => arisSessions.get(terminalId), [terminalId]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function ArisTerminal({ terminal, onExit }: ArchiveTerminalAppProps) {
  const session = useArisSession(terminal.id);
  const records = useExpeditionStore((state) => state.records);
  const annotations = useExpeditionStore((state) => state.annotations);
  const revealedZones = useGameStore((state) => state.archiveSurveyRevealed);
  const caseProgress = useGameStore((state) => state.caseProgress);
  const discoveredReferences = useGameStore((state) => state.archiveRefsRevealed);
  const narrativeUnlocks = useGameStore((state) => state.narrativeUnlocks);
  const narrativeTools = useGameStore((state) => state.narrativeTools);
  const narrativeEvidence = useGameStore((state) => state.evidence);
  const narrativeEvents = useGameStore((state) => state.events);
  const narrativeEnding = useGameStore((state) => state.endingSelection);
  const revealReferences = useGameStore((state) => state.revealArchiveReferences);
  const searchRef = useRef<HTMLInputElement>(null);

  const query: RecordQuery = useMemo(
    () => ({
      text: session.query,
      field: session.field,
      categoryId: session.categoryId,
      caseId: session.caseId,
      dateFrom: session.dateFrom,
      dateTo: session.dateTo,
    }),
    [session.query, session.field, session.categoryId, session.caseId, session.dateFrom, session.dateTo],
  );

  const openedCaseIds = useMemo(
    () => Object.values(caseProgress).filter((progress) => progress.opened).map((progress) => progress.caseId),
    [caseProgress],
  );

  const holdings = useMemo(() => {
    const narrativeSnap = {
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
    const input: ArchiveRecordsInput = {
      zones: ARCHIVE_SURVEY_ZONES.map((zone) => ({
        id: zone.id,
        label: zone.label,
        kind: zone.kind,
        floorId: zone.floorId,
        elevation: zone.elevation,
        bounds: zone.bounds,
        initiallyKnown: zone.discovery.initiallyKnown,
        restriction: zone.restriction,
        source: zone.source,
      })),
      floors: ARCHIVE_SURVEY_FLOORS.map((floor) => ({
        id: floor.id,
        label: floor.label,
        elevation: floor.elevation,
        underground: floor.underground,
        initiallyKnown: floor.discovery.initiallyKnown,
      })),
      doors: ARCHIVE_SURVEY_DOORS.map((door) => ({
        id: door.id,
        label: door.label,
        connects: door.connects,
        restriction: door.restriction,
      })),
      plates: PHOTOGRAPHIC_REGISTER,
      expeditions: records,
      annotations,
      revealedZones,
      discoveredReferences,
      openedCaseIds,
      registerEntries: records.length,
      narrativeHoldings: [...terminalNarrativeHoldings(terminal.id, narrativeSnap), ...unlockedEvidenceHoldings(narrativeSnap)],
      station: {
        designation: terminal.designation,
        systemName: terminal.systemName,
        systemSubtitle: terminal.systemSubtitle,
        station: terminal.station,
      },
    };
    const discovery = {
      revealedZones: new Set(revealedZones),
      discoveredReferences: new Set(discoveredReferences.map(normalizeReference)),
      expeditionCaseIds: new Set(records.map((record) => record.caseId)),
    };
    return buildArchiveRecords(input).filter((record) => isRecordDiscoverable(record, discovery));
  }, [records, annotations, revealedZones, discoveredReferences, openedCaseIds, terminal, narrativeUnlocks, narrativeTools, narrativeEvidence, narrativeEvents, narrativeEnding, caseProgress]);

  const outcome = useMemo(() => searchRecords(holdings, query), [holdings, query]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<RecordCategoryId, number>();
    for (const record of holdings) counts.set(record.category, (counts.get(record.category) ?? 0) + 1);
    return counts;
  }, [holdings]);

  const caseOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const record of holdings) {
      if (record.caseId) ids.add(record.caseId);
      for (const related of record.relatedCaseIds) ids.add(related);
    }
    return [...ids].sort();
  }, [holdings]);

  const datedHoldings = useMemo(() => holdings.filter((record) => record.date).length, [holdings]);

  const byDesignation = useMemo(() => {
    const map = new Map<string, ArchiveRecord>();
    for (const record of holdings) map.set(record.designation.toUpperCase(), record);
    return map;
  }, [holdings]);

  const selected = useMemo(
    () => (session.selectedRecordId ? holdings.find((record) => record.id === session.selectedRecordId) ?? null : null),
    [session.selectedRecordId, holdings],
  );

  // The station accessions its own designation the first time it is used.
  useEffect(() => {
    if (session.engaged) return;
    arisSessions.update(terminal.id, { engaged: true });
    revealReferences([terminal.designation]);
  }, [session.engaged, terminal.id, terminal.designation, revealReferences]);

  const resultIndex = Math.min(session.resultIndex, Math.max(0, outcome.hits.length - 1));

  const openRecord = useCallback(
    (record: ArchiveRecord) => {
      if (record.access.level === "restricted") {
        playCrtCue("denied");
      } else {
        playCrtCue("retrieve");
      }
      arisSessions.update(terminal.id, { mode: "record", selectedRecordId: record.id });
    },
    [terminal.id],
  );

  const backToIndex = useCallback(() => {
    playCrtCue("key");
    arisSessions.update(terminal.id, { mode: "search", selectedRecordId: null });
  }, [terminal.id]);

  const submit = useCallback(() => {
    const text = session.query.trim();
    if (text) {
      // Running a query is the Prologue beat behind PR-03.
      useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.arisQueried);
      const history = [text, ...session.history.filter((entry) => entry.toUpperCase() !== text.toUpperCase())].slice(0, ARIS_HISTORY_LIMIT);
      arisSessions.update(terminal.id, { history, resultIndex: 0 });
    }
    const next = searchRecords(holdings, query);
    const exact = next.hits.find((hit) => hit.record.designation.toUpperCase() === normalizeReference(session.query));
    const target = exact?.record ?? (next.hits.length === 1 ? next.hits[0].record : null);
    if (target) {
      openRecord(target);
    } else if (next.hits.length === 0) {
      playCrtCue("denied", 0.7);
    } else {
      playCrtCue("confirm", 0.6);
    }
  }, [session.query, session.history, terminal.id, holdings, query, openRecord]);

  const moveResult = useCallback(
    (delta: number) => {
      if (!outcome.hits.length) return;
      playCrtCue("key");
      arisSessions.update(terminal.id, { resultIndex: (resultIndex + delta + outcome.hits.length) % outcome.hits.length });
    },
    [outcome.hits.length, resultIndex, terminal.id],
  );

  const setQuery = (patch: Partial<RecordQuery>) => {
    arisSessions.update(terminal.id, {
      ...(patch.text !== undefined ? { query: patch.text } : {}),
      ...(patch.field !== undefined ? { field: patch.field } : {}),
      ...(patch.categoryId !== undefined ? { categoryId: patch.categoryId } : {}),
      ...(patch.caseId !== undefined ? { caseId: patch.caseId } : {}),
      ...(patch.dateFrom !== undefined ? { dateFrom: patch.dateFrom } : {}),
      ...(patch.dateTo !== undefined ? { dateTo: patch.dateTo } : {}),
      mode: "search",
      selectedRecordId: null,
      resultIndex: 0,
    });
  };

  const resetQuery = () => {
    playCrtCue("key");
    setQuery({ ...EMPTY_RECORD_QUERY, field: session.field });
  };

  const handleRootKeyDown = (event: KeyboardEvent) => {
    if (inputManager.getContext() !== "TERMINAL") return;

    const target = event.target as HTMLElement | null;
    const inField = target?.tagName === "INPUT" || target?.tagName === "SELECT" || target?.tagName === "TEXTAREA";

    if (event.key === "Escape") {
      if (event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (session.mode === "record") {
        backToIndex();
      } else {
        onExit();
      }
      return;
    }

    if (event.key === "/" && !inField) {
      event.preventDefault();
      event.stopImmediatePropagation();
      searchRef.current?.focus();
      searchRef.current?.select();
      return;
    }

    if (inField || session.mode === "record") return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveResult(event.key === "ArrowDown" ? 1 : -1);
      return;
    }

    if (event.key === "Enter" && !inField && target?.tagName !== "BUTTON") {
      const hit = outcome.hits[resultIndex];
      if (hit) {
        event.preventDefault();
        openRecord(hit.record);
      }
    }
  };

  const keyHandlerRef = useRef(handleRootKeyDown);
  keyHandlerRef.current = handleRootKeyDown;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const clock = useClockText();

  return (
    <div className={styles.root} data-aris-app>
      <header className={styles.masthead}>
        <div className={styles.brand}>
          <CrtInstitutionMark size={3.2} />
          <div className={styles.brandText}>
            <span className={styles.brandName}>A.R.I.S.</span>
            <span className={styles.brandSub}>Archival records information system</span>
          </div>
        </div>
        <div className={styles.registry}>
          <span className={styles.registryLine}>The Greater Archive · registry computing</span>
          <span className={styles.registryLine}>Station {terminal.designation}</span>
        </div>
        <div className={styles.status}>
          <span className={styles.statusDot} data-state="on" />
          <span>index online</span>
          <span className={styles.statusSep}>/</span>
          <span>read-only</span>
          <span className={styles.statusSep}>/</span>
          <span>{String(holdings.length).padStart(3, "0")} holdings</span>
        </div>
      </header>

      <div className={styles.workspace}>
        <aside className={styles.console}>
          <section className={styles.consoleSection}>
            <div className={styles.consoleHead}>
              <span>Query</span>
              <span className={styles.consoleHeadRule} />
              <span className={styles.consoleHint}>press /</span>
            </div>
            <div className={styles.field}>
              <input
                ref={searchRef}
                className={styles.input}
                value={session.query}
                placeholder="designation or keyword"
                aria-label="Search the archive holdings"
                spellCheck={false}
                autoComplete="off"
                onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery({ text: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    submit();
                  } else if (event.key === "ArrowDown") {
                    event.preventDefault();
                    moveResult(1);
                  }
                }}
              />
              <CrtCursor className={styles.inputCursor} />
            </div>
            <div className={styles.fieldToggle} role="group" aria-label="Search field">
              <button
                type="button"
                className={`${styles.toggle} ${session.field === "all" ? styles.toggleOn : ""}`}
                onClick={() => setQuery({ field: "all" })}
              >
                All fields
              </button>
              <button
                type="button"
                className={`${styles.toggle} ${session.field === "identifier" ? styles.toggleOn : ""}`}
                onClick={() => setQuery({ field: "identifier" })}
              >
                Identifier
              </button>
              <button type="button" className={styles.toggle} onClick={() => submit()}>
                Retrieve
              </button>
            </div>
          </section>

          <section className={styles.consoleSection}>
            <div className={styles.consoleHead}>
              <span>Holdings</span>
              <span className={styles.consoleHeadRule} />
              <span className={styles.consoleHint}>{String(categoryCounts.size).padStart(2, "0")} classes</span>
            </div>
            <ul className={styles.categoryList}>
              <li>
                <button
                  type="button"
                  className={`${styles.category} ${session.categoryId === null ? styles.categoryOn : ""}`}
                  onClick={() => setQuery({ categoryId: null })}
                >
                  <span className={styles.categoryCode}>ALL</span>
                  <span className={styles.categoryLabel}>Complete index</span>
                  <span className={styles.categoryCount}>{String(holdings.length).padStart(3, "0")}</span>
                </button>
              </li>
              {RECORD_CATEGORIES.map((category) => {
                const count = categoryCounts.get(category.id) ?? 0;
                return (
                  <li key={category.id}>
                    <button
                      type="button"
                      className={`${styles.category} ${session.categoryId === category.id ? styles.categoryOn : ""} ${count === 0 ? styles.categoryEmpty : ""}`}
                      onClick={() => setQuery({ categoryId: session.categoryId === category.id ? null : category.id })}
                    >
                      <span className={styles.categoryCode}>{category.code}</span>
                      <span className={styles.categoryLabel}>{category.label}</span>
                      <span className={styles.categoryCount}>{String(count).padStart(3, "0")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={styles.consoleSection}>
            <div className={styles.consoleHead}>
              <span>Case</span>
              <span className={styles.consoleHeadRule} />
              <span className={styles.consoleHint}>{caseOptions.length ? "filter" : "none filed"}</span>
            </div>
            <div className={styles.chips}>
              <button
                type="button"
                className={`${styles.chip} ${session.caseId === null ? styles.chipOn : ""}`}
                onClick={() => setQuery({ caseId: null })}
              >
                all
              </button>
              {caseOptions.map((caseId) => (
                <button
                  key={caseId}
                  type="button"
                  className={`${styles.chip} ${session.caseId === caseId ? styles.chipOn : ""}`}
                  title={caseDisplayName(caseId)}
                  onClick={() => setQuery({ caseId: session.caseId === caseId ? null : caseId })}
                >
                  {caseId.replace("case-", "")}
                </button>
              ))}
            </div>
            <div className={styles.dateRow}>
              <span className={styles.dateLabel}>Date</span>
              <input
                className={styles.dateInput}
                type="text"
                inputMode="numeric"
                placeholder="yyyy-mm-dd"
                aria-label="Earliest date"
                disabled={datedHoldings === 0}
                value={session.dateFrom}
                onChange={(event) => setQuery({ dateFrom: event.target.value })}
              />
              <span className={styles.dateDash}>—</span>
              <input
                className={styles.dateInput}
                type="text"
                inputMode="numeric"
                placeholder="yyyy-mm-dd"
                aria-label="Latest date"
                disabled={datedHoldings === 0}
                value={session.dateTo}
                onChange={(event) => setQuery({ dateTo: event.target.value })}
              />
            </div>
            <p className={styles.dateNote}>
              {datedHoldings === 0
                ? "No dated holding in this index."
                : `${datedHoldings} dated holding${datedHoldings === 1 ? "" : "s"}; undated fabric is excluded while a date filter is set.`}
            </p>
          </section>

          <section className={`${styles.consoleSection} ${styles.historySection}`}>
            <div className={styles.consoleHead}>
              <span>Recall</span>
              <span className={styles.consoleHeadRule} />
              <span className={styles.consoleHint}>{session.history.length ? "recent" : "empty"}</span>
            </div>
            {session.history.length ? (
              <ul className={styles.history}>
                {session.history.map((entry, index) => (
                  <li key={`${entry}-${index}`}>
                    <button
                      type="button"
                      className={styles.historyItem}
                      onClick={() => {
                        playCrtCue("key");
                        arisSessions.update(terminal.id, { query: entry, mode: "search", selectedRecordId: null, resultIndex: 0 });
                      }}
                    >
                      <span className={styles.historyMark}>›</span>
                      {entry}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.historyEmpty}>Retrieved queries are recalled here for the length of the session.</p>
            )}
            <button type="button" className={styles.reset} onClick={resetQuery}>
              Clear query and filters
            </button>
          </section>
        </aside>

        <main className={styles.reading}>
          {session.mode === "record" && selected ? (
            <RecordView
              record={selected}
              byDesignation={byDesignation}
              onBack={backToIndex}
              onOpen={openRecord}
              onSearch={(designation) => {
                playCrtCue("key");
                arisSessions.update(terminal.id, {
                  mode: "search",
                  selectedRecordId: null,
                  query: designation,
                  field: "identifier",
                  resultIndex: 0,
                });
              }}
            />
          ) : (
            <div className={styles.results}>
              <div className={styles.resultsHead}>
                <div className={styles.resultsTitle}>
                  <h1>{session.categoryId ? recordCategory(session.categoryId).label : "Complete index"}</h1>
                  <span className={styles.resultsScope}>{scopeLine(session, caseOptions.length)}</span>
                </div>
                <span className={styles.resultsCount}>
                  {String(outcome.hits.length).padStart(3, "0")} / {String(outcome.considered).padStart(3, "0")}
                </span>
              </div>

              {session.categoryId && (categoryCounts.get(session.categoryId) ?? 0) === 0 ? (
                <EmptyReading
                  title="No holdings in this class"
                  lines={[
                    recordCategory(session.categoryId).emptyNote,
                    "The index reports what has been accessioned. Nothing has been entered under this class.",
                  ]}
                />
              ) : outcome.hits.length === 0 ? (
                <EmptyReading
                  title={outcome.identifierLookup ? "Designation not held" : "No match in the index"}
                  lines={
                    outcome.identifierLookup
                      ? [
                          `No holding matches ${session.query.trim().toUpperCase()}.`,
                          "Designations resolve exactly. A document reference found in the field can be retrieved here once the registry has accessioned it.",
                          "Holdings not yet discovered by the investigator are absent from this index by design.",
                        ]
                      : [
                          "Retrieve by designation (SUR-REPOSITORY, VP-001-001) or by keyword from a title, excerpt or document body.",
                          "The index holds measured fabric, expedition records, incident reports and released catalogue material.",
                        ]
                  }
                />
              ) : (
                <ul className={styles.resultList} role="listbox" aria-label="Retrieved holdings">
                  {outcome.hits.map((hit, index) => {
                    const selectedRow = index === resultIndex;
                    const restricted = hit.record.access.level === "restricted";
                    const category = recordCategory(hit.record.category);
                    return (
                      <li key={hit.record.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selectedRow}
                          className={`${styles.resultRow} ${selectedRow ? styles.resultRowActive : ""}`}
                          onClick={() => openRecord(hit.record)}
                          onMouseEnter={() => arisSessions.update(terminal.id, { resultIndex: index })}
                        >
                          <span className={styles.resultCode}>{category.code}</span>
                          <span className={styles.resultBody}>
                            <span className={styles.resultLine}>
                              <span className={styles.resultDesignation}>{hit.record.designation}</span>
                              {restricted ? (
                                <span className={styles.resultLock}>
                                  <CrtIcon name="lock" size={1.15} /> restricted
                                </span>
                              ) : null}
                              <span className={styles.resultDate}>{formatRecordDate(hit.record.date)}</span>
                            </span>
                            <span className={styles.resultTitle}>
                              <Highlighted text={hit.record.title} terms={hit.terms} />
                            </span>
                            <span className={styles.resultExcerpt}>
                              <Highlighted text={excerpt(hit.record.summary, hit.terms, 132)} terms={hit.terms} />
                            </span>
                          </span>
                          <span className={styles.resultChevron} aria-hidden="true">
                            ›
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </main>
      </div>

      <footer className={styles.foot}>
        <span className={styles.footKeys}>
          <kbd>/</kbd> query <span className={styles.footGap} />
          <kbd>↑</kbd>
          <kbd>↓</kbd> result <span className={styles.footGap} />
          <kbd>↵</kbd> retrieve <span className={styles.footGap} />
          <kbd>esc</kbd> {session.mode === "record" ? "index" : "step back"}
        </span>
        <span className={styles.footStatus}>
          <span>registrar terminal</span>
          <span className={styles.footSep}>·</span>
          <span>{clock}</span>
          <CrtCursor className={styles.footCursor} />
        </span>
      </footer>
    </div>
  );
}

function useClockText() {
  const [text, setText] = useState(() => clockText());
  useEffect(() => {
    const timer = window.setInterval(() => setText(clockText()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return text;
}

function clockText(): string {
  const now = new Date();
  return `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")} UTC`;
}

function scopeLine(session: { caseId: string | null; query: string; field: "all" | "identifier"; dateFrom: string; dateTo: string }, caseCount: number): string {
  const parts: string[] = [];
  if (session.query.trim()) parts.push(session.field === "identifier" ? "designation match" : "keyword match");
  parts.push(session.caseId ? caseDisplayName(session.caseId) : `${caseCount || "no"} case${caseCount === 1 ? "" : "s"} filed`);
  if (session.dateFrom || session.dateTo) parts.push(`${session.dateFrom || "…"} to ${session.dateTo || "…"}`);
  return parts.join(" · ");
}

function Highlighted({ text, terms }: { text: string; terms: readonly string[] }) {
  const segments = splitHighlights(text, terms);
  return (
    <>
      {segments.map((segment, index) =>
        segment.hit ? (
          <mark key={index} className={styles.hit}>
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

function EmptyReading({ title, lines }: { title: string; lines: readonly string[] }) {
  return (
    <div className={styles.empty}>
      <div className={styles.emptyCard}>
        <span className={styles.emptyCode}>NO HOLDING</span>
        <h2 className={styles.emptyTitle}>{title}</h2>
        {lines.map((line) => (
          <p key={line} className={styles.emptyLine}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

function RecordView({
  record,
  byDesignation,
  onBack,
  onOpen,
  onSearch,
}: {
  record: ArchiveRecord;
  byDesignation: ReadonlyMap<string, ArchiveRecord>;
  onBack: () => void;
  onOpen: (record: ArchiveRecord) => void;
  onSearch: (designation: string) => void;
}) {
  const category = recordCategory(record.category);
  const restricted = record.access.level === "restricted";
  const references = record.references.map((reference) => ({
    reference,
    target: byDesignation.get(normalizeReference(reference)) ?? null,
  }));

  return (
    <article className={styles.record} data-record-id={record.id}>
      <div className={styles.recordBar}>
        <button type="button" className={styles.back} onClick={onBack}>
          ‹ index
        </button>
        <span className={styles.crumb}>
          {category.code} / {record.designation}
        </span>
        <span className={`${styles.access} ${restricted ? styles.accessLocked : ""}`}>
          {restricted ? <CrtIcon name="lock" size={1.15} /> : null}
          {accessLabel(record.access)}
        </span>
      </div>

      <div className={styles.recordScroll}>
        <header className={styles.recordHead}>
          <span className={styles.recordDesignation}>{record.designation}</span>
          <h2 className={styles.recordTitle}>{record.title}</h2>
          <p className={styles.recordSummary}>{record.summary}</p>
        </header>

        <dl className={styles.recordMeta}>
          <Meta label="Class" value={`${category.label} · ${record.typeLabel}`} />
          <Meta label="Case" value={record.caseId ? `${caseDisplayName(record.caseId)} (${record.caseId})` : "Repository fabric"} />
          <Meta label="Date" value={formatRecordDate(record.date)} />
          <Meta label="Author" value={record.author ?? "Not attributed"} />
          <Meta label="Access" value={record.access.requirement ? `${accessLabel(record.access)} · ${record.access.requirement}` : accessLabel(record.access)} />
          <Meta label="References" value={String(record.references.length)} />
        </dl>

        {restricted ? (
          <div className={styles.denied}>
            <span className={styles.deniedTag}>ACCESS REFUSED</span>
            <p className={styles.deniedText}>
              This holding is listed in the index but released to no reader at this station.
              {record.access.requirement ? ` ${record.access.requirement} is required.` : ""}
            </p>
            <p className={styles.deniedNote}>Apply at the registry desk; clearance is not granted from a retrieval terminal.</p>
          </div>
        ) : (
          <div className={styles.sections}>
            {record.sections.map((section, index) => (
              <section key={`${section.heading ?? "body"}-${index}`} className={styles.section}>
                {section.heading ? <h3 className={styles.sectionHead}>{section.heading}</h3> : null}
                {section.body ? <p className={styles.sectionBody}>{section.body}</p> : null}
                {section.fields?.length ? (
                  <dl className={styles.recordFields}>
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
        )}

        {record.redactions.length ? (
          <div className={styles.redactions}>
            {record.redactions.map((redaction) => (
              <div key={redaction.heading} className={styles.redaction}>
                <span className={styles.redactionHead}>
                  {redaction.heading} · withheld
                </span>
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

        {record.media.map((media) => (
          <CrtPlate key={media.src} src={media.src} alt={media.alt} plate={media.plate} caption={media.caption} />
        ))}

        {references.length ? (
          <section className={styles.section}>
            <h3 className={styles.sectionHead}>Cross references</h3>
            <ul className={styles.refList}>
              {references.map(({ reference, target }) => (
                <li key={reference}>
                  {target ? (
                    <button type="button" className={styles.refChip} onClick={() => onOpen(target)}>
                      <CrtIcon name="chevron" size={1.05} />
                      {reference}
                      <span className={styles.refTitle}>{target.title}</span>
                    </button>
                  ) : (
                    <button type="button" className={`${styles.refChip} ${styles.refMissing}`} onClick={() => onSearch(reference)}>
                      <CrtIcon name="search" size={1.05} />
                      {reference}
                      <span className={styles.refTitle}>not held in this index</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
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
