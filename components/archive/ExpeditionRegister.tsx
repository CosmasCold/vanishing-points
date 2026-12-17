"use client";

import { useEffect, useRef, useState } from "react";
import { useExpeditionStore } from "@/lib/expedition/store";
import { narrativeSnapshot, useGameStore } from "@/stores/gameStore";
import { ENDING_LABELS, ENDING_SELECTIONS } from "@/data/narrativeTypes";
import { OUTCOME_LABELS, type ExpeditionRecord } from "@/lib/expedition/types";
import { inputManager } from "@/lib/input/InputManager";
import styles from "./ExpeditionRegister.module.css";

function date(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Not recorded";
}

function reference(record: ExpeditionRecord) {
  return `${record.caseId.toUpperCase()} / ${String(record.number).padStart(3, "0")}`;
}

/** The physical register reads the same permanent collection as the CRT. */
export default function ExpeditionRegister() {
  const records = useExpeditionStore((state) => state.records);
  const hydrated = useExpeditionStore((state) => state.hydrated);
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const ownsInput = useRef(false);
  const selected = records.find((record) => record.id === selectedId) ?? records[records.length - 1];

  useEffect(() => {
    const show = () => {
      const context = inputManager.getContext();
      if (context !== "EXPLORATION" && context !== "AWAITING_POINTER_LOCK") return;
      ownsInput.current = true;
      // Reading the ledger is how its own designation enters the record: the
      // physical register then becomes findable in the A.R.I.S. index.
      useGameStore.getState().revealArchiveReferences(["ARCH-REG-01"]);
      inputManager.clearAllInput();
      inputManager.setContext("DOSSIER");
      if (document.pointerLockElement) document.exitPointerLock();
      setSelectedId(null);
      setOpen(true);
    };
    const unsubscribe = inputManager.subscribe(() => {
      // Navigation, loading, or another interface may take ownership.
      if (ownsInput.current && inputManager.getContext() !== "DOSSIER") {
        ownsInput.current = false;
        setOpen(false);
      }
    });
    const yieldToReport = () => {
      if (!ownsInput.current) return;
      // The incident overlay now owns DOSSIER. Dismiss the ledger without
      // releasing input, including when a lifecycle report opens externally.
      ownsInput.current = false;
      setOpen(false);
    };
    window.addEventListener("archive:expedition-register-open", show);
    window.addEventListener("vp:open-expedition-record", yieldToReport);
    window.addEventListener("vp:expedition-report", yieldToReport);
    return () => {
      window.removeEventListener("archive:expedition-register-open", show);
      window.removeEventListener("vp:open-expedition-record", yieldToReport);
      window.removeEventListener("vp:expedition-report", yieldToReport);
      unsubscribe();
      if (ownsInput.current && inputManager.getContext() === "DOSSIER") {
        inputManager.clearAllInput();
        inputManager.setContext("AWAITING_POINTER_LOCK");
      }
      ownsInput.current = false;
    };
  }, []);

  const close = () => {
    if (!ownsInput.current) return;
    ownsInput.current = false;
    inputManager.clearAllInput();
    if (inputManager.getContext() === "DOSSIER") inputManager.setContext("AWAITING_POINTER_LOCK");
    setOpen(false);
  };

  const reviewReport = () => {
    if (!selected || !ownsInput.current) return;
    ownsInput.current = false;
    setOpen(false);
    inputManager.clearAllInput();
    window.dispatchEvent(new CustomEvent("vp:open-expedition-record", { detail: selected }));
  };

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (!ownsInput.current) return;
      if (event.code === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        ownsInput.current = false;
        inputManager.clearAllInput();
        if (inputManager.getContext() === "DOSSIER") inputManager.setContext("AWAITING_POINTER_LOCK");
        setOpen(false);
      } else if (event.key === "Tab") {
        const controls = dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", keydown, true);
    return () => {
      window.removeEventListener("keydown", keydown, true);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className={styles.backdrop} data-testid="expedition-register">
      <div ref={dialogRef} className={styles.ledger} role="dialog" aria-modal="true" aria-labelledby="expedition-register-title" tabIndex={-1}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Meridian Trust · The Archive · Records Room</p>
            <h2 id="expedition-register-title">Register of Field Expeditions</h2>
            <p>Permanent collection · {records.length} entries</p>
          </div>
          <button type="button" onClick={close} aria-label="Close expedition register">Close register · Esc</button>
        </header>
        <div className={styles.pages}>
          <section className={styles.index} aria-label="Expedition index">
            <h3>Index of returns</h3>
            {!hydrated ? <p role="status">Retrieving the permanent collection…</p> : records.length === 0 ? (
              <p>No expeditions have been entered. Field records are filed here upon return to the Archive.</p>
            ) : (
              <ol>
                {records.toReversed().map((record) => (
                  <li key={record.id}>
                    <button type="button" aria-pressed={selected?.id === record.id} onClick={() => setSelectedId(record.id)}>
                      <small>{reference(record)}</small>
                      <strong>{record.caseName}</strong>
                      <span>{OUTCOME_LABELS[record.outcome]}</span>
                      <time dateTime={record.startedAt}>{date(record.startedAt)}</time>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section className={styles.entry} aria-label="Selected expedition" aria-live="polite">
            {selected ? <>
              <RegisterEntry record={selected} />
              <button type="button" onClick={reviewReport}>Review filed report</button>
              <CustodyDisposition />
            </> : <p className={styles.empty}>Awaiting first entry</p>}
          </section>
        </div>
        <footer className={styles.footer}>Department of Field Investigations · Permanent expedition record</footer>
      </div>
    </div>
  );
}

/**
 * Final custody disposition (Act V). Once Case 15 is concluded the register
 * accepts the permanent stamp; before that the page stays silent.
 */
function CustodyDisposition() {
  const game = useGameStore();
  const snapshot = narrativeSnapshot(game);
  const stamped = snapshot.endingSelection;
  if (stamped) {
    return (
      <p className={styles.custodyStamped} role="status">
        Custody stamped · {ENDING_LABELS[stamped]} · permanent
      </p>
    );
  }
  if (!snapshot.completedCases.includes("case-15")) return null;
  return (
    <section className={styles.custodyStamp} aria-label="Final custody disposition">
      <h4>Final custody disposition</h4>
      <p>The register asks for the department&apos;s last instruction. The stamp is permanent.</p>
      <div>
        {ENDING_SELECTIONS.map((ending) => (
          <button key={ending} type="button" onClick={() => game.selectEnding(ending)}>
            {ENDING_LABELS[ending]}
          </button>
        ))}
      </div>
    </section>
  );
}

function RegisterEntry({ record }: { record: ExpeditionRecord }) {
  const rows: [string, string | number][] = [
    ["Reference", reference(record)],
    ["Case", record.caseName],
    ["Commenced", date(record.startedAt)],
    ["Returned", date(record.endedAt)],
    ["Duration", `${Math.floor(record.durationMs / 60000)} min ${Math.floor(record.durationMs / 1000) % 60} sec`],
    ["Distance travelled", `${Math.round(record.distance)} m`],
    ["Outcome", OUTCOME_LABELS[record.outcome]],
    ["Reason", record.terminationReason ?? "Routine return"],
    ["Areas visited", record.areasVisited.join(" · ") || "None recorded"],
    ["Discoveries", record.discoveries],
    ["Documents", record.documents],
    ["Photographs", record.photographs],
    ["Surveys", record.surveys],
    ["Maximum fall", `${record.maxFallDistance.toFixed(1)} m`],
    ["Injuries", record.injuries.map((injury) => `${injury.severity} ${injury.kind.replaceAll("-", " ")}`).join(" · ") || "None recorded"],
  ];
  return <>
    <p className={styles.eyebrow}>Expedition {String(record.number).padStart(3, "0")}</p>
    <h3>{record.caseName}</h3>
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <h4>Incident notations</h4>
    {record.incidents.length ? <ol className={styles.incidents}>{record.incidents.map((incident) => (
      <li key={incident.id}>
        <strong>{incident.classification} · {incident.kind}</strong>
        <p>{incident.summary}</p>
        <small>{Math.floor(incident.at / 1000)} sec · {incident.floor ? `${incident.floor} · ` : ""}{incident.x.toFixed(1)}, {incident.y.toFixed(1)}, {incident.z.toFixed(1)}{!incident.playerCaused && " · Technical recovery"}</small>
      </li>
    ))}</ol> : <p>No incidents recorded.</p>}
  </>;
}
