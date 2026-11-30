"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";

export type StElmoTargetId = "vance-recording" | "st-elmo-lamp-mechanism" | "case-01-field-observation";

interface StElmoInspectionModalProps {
  targetId: StElmoTargetId | null;
  onClose: () => void;
}

export default function StElmoInspectionModal({ targetId, onClose }: StElmoInspectionModalProps) {
  const modalRef = useRef<HTMLElement>(null);

  const evidence = useGameStore((s) => s.evidence);
  const setEvidenceState = useGameStore((s) => s.setEvidenceState);
  const addObservation = useGameStore((s) => s.addObservation);

  useEffect(() => {
    if (!targetId) return;

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const focusable = modalRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || document.activeElement === modalRef.current) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    requestAnimationFrame(() => modalRef.current?.focus());

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [targetId, onClose]);

  if (!targetId) return null;

  // Configuration for the active investigative target
  const config = (() => {
    switch (targetId) {
      case "vance-recording": {
        const item = evidence["E-02"];
        const isObserved = item?.epistemicState === "OBSERVED";
        return {
          evidenceId: "E-02",
          eyebrow: "FIELD INVESTIGATION · AUDIO RECORD",
          title: "VANCE RECORDING APPARATUS",
          subtitle: "Edward Vance · Audio Account · 14 March 1942",
          provenance: item?.provenance ?? "Vance Recording",
          claim: item?.claim ?? "Vance''s account provides a corroborating human record of the lamp anomaly.",
          body: [
            "The spool recording apparatus on the keeper''s work desk holds an audio tape labeled with Edward Vance''s name.",
            "Vance maintained the lighthouse for forty years without missing a night. In this recording, he recounts waking to find the lighthouse lamp already lit.",
            "Archival note: Full voice recording audio asset and transcription remain in pipeline. The physical record is preserved here as primary testimonial evidence.",
          ],
          actionLabel: isObserved ? "✓ RECORD EXAMINED (OBSERVED)" : "EXAMINE RECORDING →",
          isDone: isObserved,
          canAct: !isObserved,
          onAction: () => {
            recordPhysicalInteraction("vance-recording", "case-01");
            setEvidenceState("E-02", "OBSERVED");
          },
        };
      }
      case "st-elmo-lamp-mechanism": {
        const item = evidence["E-03"];
        const isObserved = item?.epistemicState === "OBSERVED";
        return {
          evidenceId: "E-03",
          eyebrow: "FIELD INVESTIGATION · PHYSICAL EXAMINATION",
          title: "ST. ELMO LAMP MECHANISM",
          subtitle: "Drive Assembly & Fresnel Housing · Lantern Room",
          provenance: item?.provenance ?? "Physical examination at St. Elmo Lighthouse",
          claim: item?.claim ?? "The lamp''s mechanical condition is inconsistent with the documented maintenance sequence.",
          body: [
            "Direct physical examination of the rotating drive assembly, bevel gearing, and maintenance inspection panel.",
            "Gearing wear, gear mesh wear patterns, and fastener alignment do not completely agree with the recorded maintenance history.",
            "The physical machine contradicts the documented institutional timeline. The contradiction remains open.",
          ],
          actionLabel: isObserved ? "✓ EXAMINATION RECORDED (OBSERVED)" : "RECORD PHYSICAL EXAMINATION →",
          isDone: isObserved,
          canAct: !isObserved,
          onAction: () => {
            recordPhysicalInteraction("st-elmo-lamp-mechanism", "case-01");
            setEvidenceState("E-03", "OBSERVED");
          },
        };
      }
      case "case-01-field-observation": {
        const item = evidence["E-04"];
        const isObserved = item?.epistemicState === "OBSERVED";
        const e03Observed = evidence["E-03"]?.epistemicState === "OBSERVED";

        let bodyText: string[];
        let actionLabel: string;

        if (isObserved) {
          bodyText = [
            "The investigator''s field notebook is open on the keeper''s work table.",
            "Observation recorded: Mechanical condition does not fully correspond with recorded maintenance history.",
            "The record is preserved in the active case dossier.",
          ];
          actionLabel = "✓ OBSERVATION FILED (OBSERVED)";
        } else if (e03Observed) {
          bodyText = [
            "The investigator''s field notebook is open on the keeper''s work table.",
            "Physical examination of the lamp mechanism has been conducted in the lantern room.",
            "The observed mechanical condition may now be entered into the case record.",
          ];
          actionLabel = "RECORD FIELD OBSERVATION →";
        } else {
          bodyText = [
            "The investigator''s field notebook is open on the keeper''s work table.",
            "No field observation has been recorded. The lighthouse interior and lamp mechanism have not yet been physically examined.",
            "Physical observation of the mechanism is required before entering field notes.",
          ];
          actionLabel = "INSPECTION REQUIRED";
        }

        return {
          evidenceId: "E-04",
          eyebrow: "FIELD INVESTIGATION · NOTEBOOK",
          title: "INVESTIGATOR FIELD NOTEBOOK",
          subtitle: "Case 01 · St. Elmo Lighthouse · Field Notes",
          provenance: item?.provenance ?? "Investigator field record",
          claim: item?.claim ?? "Mechanical condition does not fully correspond with recorded maintenance history.",
          body: bodyText,
          actionLabel,
          isDone: isObserved,
          canAct: e03Observed && !isObserved,
          onAction: () => {
            if (!e03Observed || isObserved) return;
            recordPhysicalInteraction("case-01-field-observation", "case-01");
            setEvidenceState("E-04", "OBSERVED");
            addObservation({
              id: crypto.randomUUID(),
              caseId: "case-01",
              evidenceId: "E-04",
              text: "Mechanical condition does not fully correspond with recorded maintenance history.",
              sourceInteractionId: "case-01-field-observation",
              createdAt: new Date().toISOString(),
            });
          },
        };
      }
    }
  })();

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        display: "grid",
        placeItems: "center",
        padding: "32px",
        backgroundColor: "rgba(5, 7, 10, 0.65)",
        backdropFilter: "var(--vp-interaction-backdrop, none)",
      }}
      onClick={onClose}
    >
      <section
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="st-elmo-modal-title"
        aria-describedby="st-elmo-modal-desc"
        style={{
          position: "relative",
          width: "min(880px, calc(100vw - 64px))",
          maxHeight: "min(720px, calc(100vh - 64px))",
          overflowY: "auto",
          outline: "none",
          backgroundColor: "#13161c",
          border: "1px solid rgba(216, 199, 162, 0.28)",
          boxShadow: "0 28px 80px rgba(0,0,0,0.85)",
          color: "#e8ded0",
          padding: "36px 40px",
          fontFamily: "Georgia, serif",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close document"
          onClick={onClose}
          style={{
            position: "absolute",
            top: "16px",
            right: "20px",
            width: "32px",
            height: "32px",
            background: "rgba(216, 199, 162, 0.08)",
            border: "1px solid rgba(216, 199, 162, 0.25)",
            color: "#e8ded0",
            fontSize: "22px",
            lineHeight: 1,
            cursor: "pointer",
          }}
        >
          ×
        </button>

        <header style={{ borderBottom: "1px solid rgba(216, 199, 162, 0.15)", paddingBottom: "14px", marginBottom: "24px" }}>
          <div style={{ fontSize: "9px", letterSpacing: "0.22em", color: "rgba(216, 199, 162, 0.6)", textTransform: "uppercase", fontFamily: "Arial, sans-serif", fontWeight: 600 }}>
            {config.eyebrow} · {config.evidenceId}
          </div>
          <h1 id="st-elmo-modal-title" style={{ margin: "10px 0 4px", fontSize: "26px", fontWeight: 500, letterSpacing: "0.02em", color: "#f3ead8" }}>
            {config.title}
          </h1>
          <div style={{ fontSize: "11px", letterSpacing: "0.14em", color: "rgba(216, 199, 162, 0.5)", fontFamily: "Arial, sans-serif" }}>
            {config.subtitle}
          </div>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: "28px" }}>
          <div id="st-elmo-modal-desc">
            {config.body.map((p, idx) => (
              <p key={`body-${idx}`} style={{ margin: "0 0 16px", fontSize: "15px", lineHeight: 1.7, color: "rgba(235, 226, 210, 0.88)" }}>
                {p}
              </p>
            ))}
          </div>

          <aside style={{ backgroundColor: "rgba(7, 9, 12, 0.4)", border: "1px solid rgba(216, 199, 162, 0.12)", padding: "20px", fontSize: "12px", fontFamily: "Arial, sans-serif" }}>
            <div style={{ fontSize: "9px", letterSpacing: "0.18em", color: "rgba(216, 199, 162, 0.5)", textTransform: "uppercase", fontWeight: 700, borderBottom: "1px solid rgba(216, 199, 162, 0.1)", paddingBottom: "10px", marginBottom: "12px" }}>
              INVESTIGATION RECORD
            </div>

            <div style={{ marginBottom: "12px" }}>
              <div style={{ color: "rgba(216, 199, 162, 0.4)", fontSize: "8px", letterSpacing: "0.12em", fontWeight: 700 }}>EVIDENCE ID</div>
              <div style={{ color: "#f3ead8", fontSize: "13px", marginTop: "2px", fontFamily: "Georgia, serif" }}>{config.evidenceId}</div>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <div style={{ color: "rgba(216, 199, 162, 0.4)", fontSize: "8px", letterSpacing: "0.12em", fontWeight: 700 }}>PROVENANCE</div>
              <div style={{ color: "#f3ead8", fontSize: "12px", marginTop: "2px", lineHeight: 1.4, fontFamily: "Georgia, serif" }}>{config.provenance}</div>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <div style={{ color: "rgba(216, 199, 162, 0.4)", fontSize: "8px", letterSpacing: "0.12em", fontWeight: 700 }}>EPISTEMIC STATE</div>
              <div style={{ color: config.isDone ? "#78c278" : "#c2aa6f", fontSize: "11px", fontWeight: 700, marginTop: "2px", letterSpacing: "0.1em" }}>
                {evidence[config.evidenceId]?.epistemicState ?? "UNKNOWN"}
              </div>
            </div>

            <button
              type="button"
              onClick={config.onAction}
              disabled={!config.canAct}
              style={{
                width: "100%",
                padding: "12px 14px",
                backgroundColor: config.isDone
                  ? "rgba(120, 194, 120, 0.1)"
                  : config.canAct
                    ? "rgba(216, 199, 162, 0.1)"
                    : "rgba(216, 199, 162, 0.04)",
                border: config.isDone
                  ? "1px solid rgba(120, 194, 120, 0.4)"
                  : config.canAct
                    ? "1px solid rgba(216, 199, 162, 0.35)"
                    : "1px solid rgba(216, 199, 162, 0.12)",
                color: config.isDone
                  ? "#9fe09f"
                  : config.canAct
                    ? "#f3ead8"
                    : "rgba(216, 199, 162, 0.38)",
                fontFamily: "inherit",
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                cursor: config.canAct ? "pointer" : "default",
                textTransform: "uppercase",
              }}
            >
              {config.actionLabel}
            </button>
          </aside>
        </div>
      </section>
    </div>
  );
}
