"use client";

import React, { useEffect, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";
import type { InvestigationEvent } from "@/types/investigation";

interface BodieInspectionModalProps {
  targetId: string | null;
  onClose: () => void;
  onReturnToArchive: () => void;
}

export default function BodieInspectionModal({
  targetId,
  onClose,
  onReturnToArchive,
}: BodieInspectionModalProps) {
  const modalRef = useRef<HTMLElement>(null);
  const setEvidenceState = useGameStore((s) => s.setEvidenceState);
  const recordEvent = useGameStore((s) => s.recordEvent);

  useEffect(() => {
    if (!targetId) return;

    document.exitPointerLock?.();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [targetId, onClose]);

  if (!targetId) return null;

  const handleExamineEvidence = (evidenceId: string) => {
    setEvidenceState(evidenceId, "OBSERVED");
    recordEvent({
      id: crypto.randomUUID(),
      type: "EVIDENCE_OBSERVED",
      caseId: "case-02",
      targetId: evidenceId,
      createdAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99998,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(10, 8, 6, 0.75)",
        backdropFilter: "var(--vp-interaction-backdrop, none)",
      }}
      onClick={onClose}
    >
      <section
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(620px, 92vw)",
          background: "#161310",
          border: "1px solid rgba(212, 185, 140, 0.35)",
          borderRadius: 4,
          padding: "28px 34px",
          color: "#e8ded0",
          boxShadow: "0 16px 40px rgba(0,0,0,0.85)",
          fontFamily: "Georgia, serif",
        }}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid rgba(212, 185, 140, 0.25)",
            paddingBottom: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: "Arial, sans-serif",
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.15em",
                color: "#c29d60",
                textTransform: "uppercase",
              }}
            >
              CASE 02 · BODIE GHOST TOWN · FIELD EXAMINATION
            </div>
            <div style={{ fontSize: "12px", color: "#9c8e7b", marginTop: 2 }}>
              EASTERN SIERRA HIGH DESERT · 8,375 FT
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "1px solid rgba(212, 185, 140, 0.3)",
              color: "#c29d60",
              fontSize: "16px",
              cursor: "pointer",
              padding: "2px 8px",
            }}
          >
            ×
          </button>
        </div>

        {/* Content depending on target */}
        {targetId === "bodie-surveyor-recording" && (
          <div>
            <h2 style={{ fontSize: "20px", color: "#f5ece0", margin: "0 0 12px 0" }}>
              Surveyor Closure Recording (Reel 04-B)
            </h2>
            <div
              style={{
                background: "rgba(24, 20, 16, 0.8)",
                border: "1px solid rgba(212, 185, 140, 0.2)",
                padding: "16px",
                fontSize: "13.5px",
                lineHeight: 1.65,
                color: "#d4c8b6",
                marginBottom: 20,
                fontStyle: "italic",
              }}
            >
              &ldquo;...Schoolhouse interior inspection complete. Student primers remain open to the
              morning lesson of 12 October. Potbelly stove cold with ash layer intact. Discrepancy
              noted on floorboards: zero footstep compression or displacement in the alkaline silt layer,
              yet acoustic return on this magnetic recording clearly captures footsteps as I traverse the room...&rdquo;
            </div>
            <p style={{ fontSize: "13px", color: "#a89a87", lineHeight: 1.6 }}>
              A narrow-band field dictation recorder rests on the teacher&apos;s desk. The recorded footsteps
              contrast sharply with the untouched dust beneath your boots.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                onClick={() => handleExamineEvidence("E-202")}
                style={{
                  flex: 1,
                  padding: "12px",
                  background: "rgba(194, 157, 96, 0.15)",
                  border: "1px solid #c29d60",
                  color: "#f5ece0",
                  fontFamily: "Arial, sans-serif",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  cursor: "pointer",
                }}
              >
                RECORD OBSERVATION (SURVEYOR RECORDING) →
              </button>
            </div>
          </div>
        )}

        {targetId === "bodie-schoolhouse-slate" && (
          <div>
            <h2 style={{ fontSize: "20px", color: "#f5ece0", margin: "0 0 12px 0" }}>
              Student Lesson Slate & Primer
            </h2>
            <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#d8cebf" }}>
              A slate tablet resting on the pine desk. Faint chalk handwriting details arithmetic
              fractions from the 1940s. The paper primer beside it exhibits zero cellulose rot,
              insect boring, or thermal warping despite eighty harsh alpine freeze-thaw cycles.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                onClick={() => handleExamineEvidence("E-204")}
                style={{
                  flex: 1,
                  padding: "12px",
                  background: "rgba(194, 157, 96, 0.15)",
                  border: "1px solid #c29d60",
                  color: "#f5ece0",
                  fontFamily: "Arial, sans-serif",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  cursor: "pointer",
                }}
              >
                RECORD OBSERVATION (PRESERVED LESSON SLATE) →
              </button>
            </div>
          </div>
        )}

        {targetId === "bodie-closure-survey-1943" && (
          <div>
            <h2 style={{ fontSize: "20px", color: "#f5ece0", margin: "0 0 12px 0" }}>
              Unserved Dining Setting (Domestic Residence)
            </h2>
            <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#d8cebf" }}>
              Ceramic plates and cups arranged symmetrically around the round timber table. A chair
              sits pushed back slightly, leaving a clear track through decades of undisturbed high-desert dust.
              The scene conveys sudden, orderly departure rather than panic or catastrophe.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                onClick={() => handleExamineEvidence("E-201")}
                style={{
                  flex: 1,
                  padding: "12px",
                  background: "rgba(194, 157, 96, 0.15)",
                  border: "1px solid #c29d60",
                  color: "#f5ece0",
                  fontFamily: "Arial, sans-serif",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  cursor: "pointer",
                }}
              >
                RECORD OBSERVATION (PRESERVED DOMESTIC SETTING) →
              </button>
            </div>
          </div>
        )}

        {targetId === "bodie-internal-weathering-sample" && (
          <div>
            <h2 style={{ fontSize: "20px", color: "#f5ece0", margin: "0 0 12px 0" }}>
              Timber Cross-Section (Sample B-12)
            </h2>
            <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#d8cebf" }}>
              A cleaved timber fragment from the interior parlor partition. Microscopic inspection
              reveals that cellular decay, embrittlement, and desiccation originated inside the core
              heartwood rather than progressing from the exterior exposed surfaces inward.
            </p>
            <div
              style={{
                marginTop: 12,
                padding: "10px 14px",
                borderLeft: "2px solid #c29d60",
                background: "rgba(194, 157, 96, 0.08)",
                fontSize: "12.5px",
                color: "#e0d4c0",
              }}
            >
              <strong>Derived Evidence:</strong> Internal Weathering Pattern — physical condition
              diverges from documented exposure history.
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                onClick={() => handleExamineEvidence("E-203")}
                style={{
                  flex: 1,
                  padding: "12px",
                  background: "rgba(194, 157, 96, 0.15)",
                  border: "1px solid #c29d60",
                  color: "#f5ece0",
                  fontFamily: "Arial, sans-serif",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  cursor: "pointer",
                }}
              >
                RECORD OBSERVATION (INTERNAL WEATHERING PATTERN) →
              </button>
            </div>
          </div>
        )}

        {targetId === "bodie-return-vehicle" && (
          <div>
            <h2 style={{ fontSize: "20px", color: "#f5ece0", margin: "0 0 12px 0" }}>
              Field Survey Vehicle
            </h2>
            <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#d8cebf" }}>
              The survey vehicle is parked at the southern boundary trail. You can pack your field
              notes and return to the Greater Archive to formalize findings and correlate cross-case evidence.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                onClick={onReturnToArchive}
                style={{
                  flex: 1,
                  padding: "12px",
                  background: "rgba(194, 157, 96, 0.2)",
                  border: "1px solid #c29d60",
                  color: "#f5ece0",
                  fontFamily: "Arial, sans-serif",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  cursor: "pointer",
                }}
              >
                RETURN TO GREATER ARCHIVE (CARREL 7-B) →
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

