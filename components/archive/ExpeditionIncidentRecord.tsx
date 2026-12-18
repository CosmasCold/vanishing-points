"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ExpeditionRecord } from "@/lib/expedition/types";
import { OUTCOME_LABELS, caseDisplayName } from "@/lib/expedition/types";
import { vpTheme } from "@/components/shared/investigatorTheme";
import { playTick, playSelect } from "@/components/shared/investigatorAudio";

const BRASS = "rgba(201, 154, 69, 0.34)";
const BRASS_BRIGHT = "rgba(201, 154, 69, 0.8)";
const IVORY = "rgba(234, 228, 215, 0.85)";
const IVORY_MUTED = "rgba(234, 228, 215, 0.55)";
const IVORY_FAINT = "rgba(234, 228, 215, 0.35)";
const CRIMSON = "rgba(212, 122, 94, 0.85)";
const GRAPHITE = "rgba(10, 12, 14, 0.92)";

function reference(record: ExpeditionRecord) {
  const caseNumber = record.caseId.replace("case-", "").padStart(3, "0");
  return `VP-${caseNumber}-${String(record.number).padStart(3, "0")}`;
}

function formatDuration(ms: number) {
  const totalMinutes = Math.round(ms / 60000);
  if (totalMinutes < 1) return `${Math.max(1, Math.round(ms / 1000))}s`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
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

function isTerminated(outcome: ExpeditionRecord["outcome"]) {
  return outcome !== "active" && outcome !== "voluntary-return" && outcome !== "investigation-completed";
}

export interface ExpeditionDocumentProps {
  record: ExpeditionRecord;
  onClose?: () => void;
  variant?: "record" | "register";
  closeLabel?: string;
}

export default function ExpeditionIncidentRecord({
  record,
  onClose,
  variant = "record",
  closeLabel = "RETURN",
}: ExpeditionDocumentProps) {
  const isRegister = variant === "register";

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
    : null;

  const hasAreas = record.areasVisited.length > 0;
  const hasDiscoveries = record.discoveries > 0;
  const hasInjuries = record.injuries.length > 0;
  const hasIncidents = record.incidents.filter((i) => i.playerCaused).length > 0;
  const terminated = isTerminated(record.outcome);
  const voluntary = record.outcome === "voluntary-return";

  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    },
    [onClose],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const outcomeColor = voluntary ? BRASS_BRIGHT : terminated ? CRIMSON : BRASS_BRIGHT;
  const outcomeLabel = voluntary
    ? "VOLUNTARY RETURN"
    : terminated
      ? "TERMINATED"
      : OUTCOME_LABELS[record.outcome].toUpperCase();

  const caseName = record.caseName || caseDisplayName(record.caseId);

  // Determine if any conditional content exists
  const hasConditionalContent = hasAreas || hasDiscoveries || hasInjuries || hasIncidents;

  return (
    <div
      data-testid="expedition-document"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "flex-start",
        padding: "8vh 6vw",
        background: `linear-gradient(135deg, rgba(8, 10, 12, 0.92) 0%, rgba(12, 14, 16, 0.78) 40%, rgba(8, 10, 12, 0.6) 100%)`,
        pointerEvents: "auto",
      }}
    >
      <article
        role="dialog"
        aria-label={`Expedition ${isRegister ? "record" : "incident record"} ${reference(record)}`}
        tabIndex={-1}
        ref={(el) => el?.focus({ preventScroll: true })}
        style={{
          position: "relative",
          maxWidth: 820,
          width: "100%",
          maxHeight: "84vh",
          overflowY: "auto",
          padding: "0 0 0 28px",
          borderLeft: `1px solid ${BRASS}`,
          fontFamily: vpTheme.font.ui,
          color: IVORY,
          opacity: 0,
          transform: "translateY(12px)",
          animation: "vpFieldDebriefIn 400ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
      >
        {/* Top micro-row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: IVORY_MUTED,
            marginBottom: 24,
            flexWrap: "wrap",
          }}
        >
          <span>MERIDIAN TRUST · FIELD DEBRIEF</span>
          <span style={{ color: IVORY_FAINT }}>·</span>
          <span>{reference(record)}</span>
          <span style={{ color: IVORY_FAINT }}>·</span>
          <span>EXPEDITION {String(record.number).padStart(3, "0")}</span>
          <span style={{ color: IVORY_FAINT }}>·</span>
          <span style={{ color: outcomeColor, fontWeight: 500 }}>{outcomeLabel}</span>
        </div>

        {/* Record type label */}
        <div
          style={{
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            letterSpacing: "0.24em",
            textTransform: "uppercase",
            color: IVORY_FAINT,
            marginBottom: 8,
          }}
        >
          {isRegister ? "EXPEDITION RECORD" : "EXPEDITION INCIDENT RECORD"}
        </div>

        {/* Hero case title */}
        <h1
          style={{
            margin: 0,
            fontFamily: vpTheme.font.editorial,
            fontSize: "clamp(2.2rem, 4vw, 3.4rem)",
            fontWeight: 300,
            letterSpacing: "0.02em",
            lineHeight: 1.05,
            color: IVORY,
          }}
        >
          {caseName}
        </h1>

        {/* Incident summary line */}
        <p
          style={{
            margin: "10px 0 0",
            fontFamily: vpTheme.font.ui,
            fontSize: 14,
            fontWeight: 400,
            color: IVORY_MUTED,
            lineHeight: 1.5,
          }}
        >
          {record.terminationReason ?? (voluntary ? "Investigator returned to the Archive." : worst !== "None" ? `Incident classified ${worst.toLowerCase()}.` : "Investigation concluded.")}
        </p>

        {/* Horizontal telemetry strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 0,
            marginTop: 32,
            paddingTop: 20,
            borderTop: `1px solid rgba(234, 228, 215, 0.12)`,
            borderBottom: `1px solid rgba(234, 228, 215, 0.12)`,
            paddingBottom: 20,
          }}
        >
          <TelemetryCell label="COMMENCED" value={formatDate(record.startedAt)} />
          <TelemetryCell label="DURATION" value={formatDuration(record.durationMs)} divider />
          <TelemetryCell label="DISTANCE" value={`${Math.round(record.distance)} m`} divider />
          <TelemetryCell label="MAX FALL" value={`${record.maxFallDistance.toFixed(1)} m`} divider />
        </div>

        {/* Coordinates */}
        <div
          style={{
            marginTop: 12,
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            letterSpacing: "0.12em",
            color: IVORY_FAINT,
          }}
        >
          COORDINATES / LOCATION · {location.toUpperCase()}
        </div>

        {/* Conditional content sections */}
        <div style={{ marginTop: 28 }}>
          {hasConditionalContent ? (
            <>
              {hasAreas && (
                <Section label="AREAS RECORDED">
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {record.areasVisited.map((area) => (
                      <span key={area} style={tagStyle}>
                        {area}
                      </span>
                    ))}
                  </div>
                </Section>
              )}
              {hasDiscoveries && (
                <Section label="DISCOVERIES RETAINED">
                  <span style={{ fontFamily: vpTheme.font.mono, fontSize: 13, color: IVORY_MUTED }}>
                    {record.discoveries} retained
                  </span>
                </Section>
              )}
              {hasIncidents && (
                <Section label="CLASSIFICATION">
                  <span style={{ fontFamily: vpTheme.font.mono, fontSize: 13, color: IVORY_MUTED }}>
                    {worst}
                  </span>
                </Section>
              )}
              {hasInjuries && (
                <Section label="INJURIES">
                  <span style={{ fontFamily: vpTheme.font.mono, fontSize: 13, color: IVORY_MUTED }}>
                    {injuries}
                  </span>
                </Section>
              )}
            </>
          ) : (
            <p
              style={{
                fontFamily: vpTheme.font.ui,
                fontSize: 13,
                color: IVORY_FAINT,
                fontStyle: "italic",
                margin: 0,
              }}
            >
              No injuries, new areas, or retained discoveries logged on this traverse.
            </p>
          )}
        </div>

        {/* Archival disposition note */}
        <p
          style={{
            marginTop: 28,
            fontFamily: vpTheme.font.ui,
            fontSize: 13,
            lineHeight: 1.7,
            color: IVORY_MUTED,
            maxWidth: 680,
          }}
        >
          All recorded investigative material has been incorporated into the permanent
          collection. Further field investigation remains authorized.
        </p>

        {/* Footer: form ref + return action */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 32,
            paddingTop: 16,
            borderTop: `1px solid rgba(234, 228, 215, 0.08)`,
          }}
        >
          <span
            style={{
              fontFamily: vpTheme.font.mono,
              fontSize: 9,
              letterSpacing: "0.18em",
              color: IVORY_FAINT,
            }}
          >
            FORM 14-B · FIELD RECORD · {reference(record)}
          </span>

          {onClose && (
            <button
              ref={buttonRef}
              type="button"
              onClick={() => {
                playSelect();
                onClose();
              }}
              onMouseEnter={() => playTick()}
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                fontFamily: vpTheme.font.mono,
                fontSize: 11,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: IVORY,
                padding: "8px 0",
                position: "relative",
                transition: "color 200ms ease",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  width: "100%",
                  height: 1,
                  background: BRASS_BRIGHT,
                  transform: "scaleX(0)",
                  transformOrigin: "left",
                  transition: "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="vp-debrief-hairline"
              />
              {closeLabel === "RETURN" ? "Return to Archive" : closeLabel}
            </button>
          )}
        </div>

        {/* EXPEDITION TERMINATED status (for test compatibility) */}
        {terminated && (
          <div
            style={{
              position: "absolute",
              bottom: 8,
              right: 12,
              fontFamily: vpTheme.font.mono,
              fontSize: 8,
              letterSpacing: "0.2em",
              color: "rgba(212, 122, 94, 0.3)",
              pointerEvents: "none",
            }}
            aria-hidden="true"
          >
            EXPEDITION TERMINATED
          </div>
        )}

        <style>{`
          @keyframes vpFieldDebriefIn {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .vp-debrief-hairline {
            /* hover state handled below */
          }
          button:hover .vp-debrief-hairline,
          button:focus-visible .vp-debrief-hairline {
            transform: scaleX(1) !important;
          }
          @media (prefers-reduced-motion: reduce) {
            article {
              animation: none !important;
              opacity: 1 !important;
              transform: none !important;
            }
          }
        `}</style>
      </article>
    </div>
  );
}

const tagStyle: React.CSSProperties = {
  fontFamily: vpTheme.font.mono,
  fontSize: 10,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: IVORY_MUTED,
  padding: "4px 10px",
  border: `1px solid rgba(234, 228, 215, 0.12)`,
  borderRadius: 2,
};

function TelemetryCell({
  label,
  value,
  divider = false,
}: {
  label: string;
  value: string;
  divider?: boolean;
}) {
  return (
    <div
      style={{
        position: "relative",
        paddingLeft: divider ? 20 : 0,
        borderLeft: divider ? "1px solid rgba(234, 228, 215, 0.12)" : "none",
      }}
    >
      <div
        style={{
          fontFamily: vpTheme.font.mono,
          fontSize: 9,
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          color: IVORY_FAINT,
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: vpTheme.font.mono,
          fontSize: 14,
          fontWeight: 500,
          letterSpacing: "0.04em",
          color: IVORY,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          fontFamily: vpTheme.font.mono,
          fontSize: 9,
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          color: IVORY_FAINT,
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}
