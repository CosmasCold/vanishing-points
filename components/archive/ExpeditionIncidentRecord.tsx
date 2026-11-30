"use client";

import { useMemo } from "react";
import type { ExpeditionRecord } from "@/lib/expedition/types";
import { OUTCOME_LABELS, caseDisplayName } from "@/lib/expedition/types";

const PAPER = "#d9cdb0";
const INK = "#2b2419";
const FAINT = "rgba(43, 36, 25, 0.55)";
const SERIF = 'Georgia, "Times New Roman", "Iowan Old Style", serif';

function reference(record: ExpeditionRecord) {
  const caseNumber = record.caseId.replace("case-", "").padStart(3, "0");
  return `VP-${caseNumber}-${String(record.number).padStart(3, "0")}`;
}

function formatDuration(ms: number) {
  const totalMinutes = Math.round(ms / 60000);
  if (totalMinutes < 1) return `${Math.max(1, Math.round(ms / 1000))} seconds`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} minutes`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} · ${d.toTimeString().slice(0, 5)}`;
}

const CLASSIFICATION_LABEL: Record<string, string> = {
  minor: "Incidental",
  ordinary: "Ordinary",
  moderate: "Moderate",
  heavy: "Heavy",
  serious: "Serious",
  critical: "Critical",
};

export interface ExpeditionDocumentProps {
  record: ExpeditionRecord;
  onClose?: () => void;
  /** "record" is the incident report; "register" is the expedition sheet. */
  variant?: "record" | "register";
  closeLabel?: string;
}

export default function ExpeditionIncidentRecord({
  record,
  onClose,
  variant = "record",
  closeLabel = "RETURN",
}: ExpeditionDocumentProps) {
  const location = useMemo(() => {
    const incident = record.incidents[record.incidents.length - 1];
    if (!incident) {
      const last = record.route[record.route.length - 1];
      return last
        ? `${last.x.toFixed(1)}, ${last.z.toFixed(1)} · datum ${last.y.toFixed(1)} m`
        : "Not recorded";
    }
    return `${incident.x.toFixed(1)}, ${incident.z.toFixed(1)} · datum ${incident.y.toFixed(1)} m`;
  }, [record]);

  const worst = useMemo(() => {
    const order = ["minor", "ordinary", "moderate", "heavy", "serious", "critical"];
    let level = -1;
    for (const incident of record.incidents) {
      if (!incident.playerCaused) continue;
      level = Math.max(level, order.indexOf(incident.classification));
    }
    return level >= 0 ? CLASSIFICATION_LABEL[order[level]] : "None";
  }, [record]);

  const injuries = record.injuries.length
    ? record.injuries
        .map((i) => `${i.severity} ${i.kind.replace("-", " ")}`)
        .filter((v, i, all) => all.indexOf(v) === i)
        .join(" · ")
    : "None recorded";

  const isRegister = variant === "register";

  return (
    <div
      data-testid="expedition-document"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(5, 4, 3, 0.82)",
        padding: 24,
      }}
    >
      <article
        role="dialog"
        aria-label={`Expedition ${isRegister ? "record" : "incident record"} ${reference(record)}`}
        style={{
          position: "relative",
          width: "min(660px, 94vw)",
          maxHeight: "90vh",
          overflowY: "auto",
          background: `linear-gradient(180deg, ${PAPER} 0%, #cfc2a4 100%)`,
          color: INK,
          fontFamily: SERIF,
          padding: "42px 46px 36px",
          boxShadow: "0 24px 70px rgba(0,0,0,0.65), inset 0 0 90px rgba(96, 76, 42, 0.22)",
          border: "1px solid rgba(60, 48, 26, 0.35)",
        }}
      >
        <div style={{ textAlign: "center", letterSpacing: "0.22em", fontSize: 11 }}>
          THE GREATER ARCHIVE
        </div>
        <div
          style={{
            textAlign: "center",
            letterSpacing: "0.16em",
            fontSize: 9.5,
            color: FAINT,
            marginTop: 4,
            paddingBottom: 14,
            borderBottom: `1px solid ${FAINT}`,
          }}
        >
          DEPARTMENT OF FIELD INVESTIGATIONS
        </div>

        <h2
          style={{
            margin: "18px 0 4px",
            fontSize: 19,
            letterSpacing: "0.14em",
            fontWeight: 500,
            textAlign: "center",
          }}
        >
          {isRegister ? "EXPEDITION RECORD" : "EXPEDITION INCIDENT RECORD"}
        </h2>
        <div style={{ textAlign: "center", fontSize: 10.5, color: FAINT, letterSpacing: "0.12em" }}>
          REFERENCE {reference(record)}
        </div>

        <dl style={{ marginTop: 22, fontSize: 12.5, lineHeight: 1.9 }}>
          <Line label="Case" value={record.caseName || caseDisplayName(record.caseId)} />
          <Line label="Expedition" value={String(record.number).padStart(3, "0")} />
          <Line label="Commenced" value={formatDate(record.startedAt)} />
          <Line label="Duration" value={formatDuration(record.durationMs)} />
          <Line label="Distance travelled" value={`${Math.round(record.distance)} m`} />
          <Line label="Incident" value={record.terminationReason ?? worst} />
          <Line label="Classification" value={outcomeClassification(record)} />
          <Line label="Location" value={location} />
          <Line label="Injuries" value={injuries} />
          <Line label="Maximum fall" value={`${record.maxFallDistance.toFixed(1)} m`} />
          <Line
            label="Areas recorded"
            value={record.areasVisited.length ? record.areasVisited.join(" · ") : "None recorded"}
          />
          <Line label="Discoveries retained" value={record.discoveries ? "All" : "None recorded"} />
          <Line label="Outcome" value={OUTCOME_LABELS[record.outcome]} />
        </dl>

        <div
          style={{
            marginTop: 26,
            paddingTop: 14,
            borderTop: `1px solid ${FAINT}`,
            textAlign: "center",
            letterSpacing: "0.28em",
            fontSize: 10.5,
          }}
        >
          {record.outcome === "active" ? "EXPEDITION IN PROGRESS" : "EXPEDITION TERMINATED"}
        </div>
        <p style={{ marginTop: 16, fontSize: 11.5, lineHeight: 1.85, color: "rgba(43,36,25,0.82)" }}>
          All recorded investigative material has been incorporated into the permanent
          collection. Further field investigation remains authorized.
        </p>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
          <span style={{ fontSize: 8.5, letterSpacing: "0.18em", color: FAINT }}>
            FORM 14-B · FIELD RECORD
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{
                fontFamily: SERIF,
                fontSize: 10.5,
                letterSpacing: "0.18em",
                padding: "7px 16px",
                color: INK,
                background: "transparent",
                border: `1px solid ${FAINT}`,
                cursor: "pointer",
              }}
            >
              {closeLabel}
            </button>
          )}
        </div>
      </article>
    </div>
  );
}

function outcomeClassification(record: ExpeditionRecord) {
  const worst = record.incidents
    .filter((i) => i.playerCaused)
    .reduce<string>((acc, i) => (i.classification === "critical" ? "Critical" : acc), "—");
  if (worst !== "—") return worst;
  if (record.outcome === "drowning") return "Critical";
  return record.injuries.length ? "Substantial" : "None recorded";
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", gap: 12, borderBottom: "1px dotted rgba(43,36,25,0.18)", padding: "3px 0" }}>
      <dt style={{ flex: "0 0 176px", color: FAINT, fontSize: 10.5, letterSpacing: "0.1em", textTransform: "uppercase", paddingTop: 3 }}>
        {label}
      </dt>
      <dd style={{ margin: 0, flex: 1 }}>{value}</dd>
    </div>
  );
}
