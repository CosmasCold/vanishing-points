"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";
import { recordEvidenceDiscovery, recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import type { NarrativeEvidence } from "@/data/case01Evidence";

/**
 * Canonical Case 01 examination targets (data/case01Evidence.ts,
 * SE-01..SE-06). Target ids are internal plumbing, not serialized;
 * each maps to exactly one canonical evidence item.
 */
export type StElmoTargetId =
  | "keeper-log"
  | "cellar-breaker"
  | "callaghan-pin"
  | "weather-ledger"
  | "lantern-receiver"
  | "sealed-log-tube";

interface StElmoInspectionModalProps {
  targetId: StElmoTargetId | null;
  onClose: () => void;
}

export default function StElmoInspectionModal({ targetId, onClose }: StElmoInspectionModalProps) {
  const modalRef = useRef<HTMLElement>(null);

  const evidence = useGameStore((s) => s.evidence);
  const narrativeUnlocks = useGameStore((s) => s.narrativeUnlocks);
  const narrativeTools = useGameStore((s) => s.narrativeTools);
  const caseProgress = useGameStore((s) => s.caseProgress);
  // Discovery writes go through recordEvidenceDiscovery, which records
  // OBSERVED exactly once (persisted) and is a no-op afterwards.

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

  const observed = (id: string) => evidence[id]?.epistemicState === "OBSERVED";
  const narrativeItem = (id: string) => evidence[id] as NarrativeEvidence | undefined;
  const canonicalBody = (id: string, context: string): string[] => {
    const item = narrativeItem(id);
    return [context, item?.observation, item?.interpretation].filter(
      (p): p is string => typeof p === "string" && p.length > 0,
    );
  };
  // Flag BEFORE discovery: recordEvidenceDiscovery does not evaluate
  // unlock gates (data/case01Evidence.ts), so the caller enforces them.
  const examine = (target: StElmoTargetId, evidenceId: string, flag: string) => () => {
    useGameStore.getState().unlockNarrativeFlag(flag);
    recordPhysicalInteraction(target, "case-01");
    recordEvidenceDiscovery(evidenceId, { caseId: "case-01", targetId: target });
  };

  // Configuration for the active investigative target
  const config = (() => {
    switch (targetId) {
      case "keeper-log": {
        const item = narrativeItem("SE-01");
        const isObserved = observed("SE-01");
        return {
          evidenceId: "SE-01",
          eyebrow: "KEEPER'S HOUSE · PARLOUR",
          title: "KEEPER'S LOG — FINAL ENTRY",
          subtitle: "Leather Logbook · Parlour Desk Drawer · 14 March 1942",
          provenance: item?.provenance ?? "Keeper's House parlor desk",
          claim: item?.claim ?? "Hale's final watch log records the corpusant and the 248° reef bearing.",
          body: canonicalBody(
            "SE-01",
            "Thomas Hale's logbook in the parlour desk drawer, under the dust sheet — final entries to 14 March 1942.",
          ),
          actionLabel: isObserved ? "✓ LOG EXAMINED (OBSERVED)" : "EXAMINE LOG →",
          isDone: isObserved,
          canAct: !isObserved,
          onAction: examine("keeper-log", "SE-01", "case01.keeper-log-inspected"),
        };
      }
      case "cellar-breaker": {
        const item = narrativeItem("SE-02");
        const isObserved = observed("SE-02");
        return {
          evidenceId: "SE-02",
          eyebrow: "KEEPER'S HOUSE · FLOODED CELLAR",
          title: "CELLAR BREAKER BOX & GROUND STRAP",
          subtitle: "Severed Mains · Braided Copper Cable · Earth Spike",
          provenance: item?.provenance ?? "Keeper's House flooded cellar",
          claim: item?.claim ?? "The flooded cellar breaker box shows mains cut in 1942 and a corroded ground clamp.",
          body: canonicalBody(
            "SE-02",
            "Ankle-deep seawater in the flooded cellar. The district crew's bolt-cutter work, eighty years cold.",
          ),
          actionLabel: isObserved ? "✓ BREAKER BOX EXAMINED (OBSERVED)" : "EXAMINE BREAKER BOX →",
          isDone: isObserved,
          canAct: !isObserved,
          onAction: examine("cellar-breaker", "SE-02", "case01.cellar-breaker-inspected"),
        };
      }
      case "callaghan-pin": {
        const item = narrativeItem("SE-03");
        const isObserved = observed("SE-03");
        const traverseRun = narrativeUnlocks.includes("case01.traverse-run");
        const base = {
          evidenceId: "SE-03",
          eyebrow: "BOULDER JETTY · BENCHMARK M.C. #2",
          title: "CALLAGHAN'S BRASS PIN",
          subtitle: "Stamped Benchmark · M.T. 1994 — M.C. #2",
          provenance: item?.provenance ?? "Coastal boulder jetty",
          claim: item?.claim ?? "Callaghan's stamped brass jetty pin still sits where he left it in 1994.",
        };
        if (!isObserved) {
          return {
            ...base,
            body: canonicalBody(
              "SE-03",
              "A stamped brass benchmark pin in the jetty boulders, kelp brushed off its face. In the shed's field tin: the spare bronze clamp and Callaghan's waterproof notepad.",
            ),
            actionLabel: "EXAMINE THE PIN →",
            isDone: false,
            canAct: true,
            onAction: examine("callaghan-pin", "SE-03", "case01.callaghan-pin-inspected"),
          };
        }
        if (!traverseRun) {
          return {
            ...base,
            body: [
              "M.C. #2 is recovered and recorded. Callaghan closed his own loop clean — the disagreement lives between his survey and the 1942 chart, not inside his work.",
              "Run the survey traverse from this pin to the lighthouse centre — twice — and seat the spare bronze ground clamp on the earth spike. The lantern-room receiver is the third instrument, and it only becomes evidence after both runs.",
            ],
            actionLabel: "RUN TRAVERSE — PIN TO TOWER →",
            isDone: false,
            canAct: true,
            onAction: () => {
              useGameStore.getState().unlockNarrativeFlag("case01.traverse-run");
              recordPhysicalInteraction("callaghan-pin", "case-01");
            },
          };
        }
        return {
          ...base,
          body: [
            "Traverse filed: two runs from M.C. #2 agree within centimetres with Callaghan's 1994 coordinates — and fail to close against the 1942 chart by the same 8.9 m / 6.1°.",
            "Read the lantern-room receiver to complete the discriminating experiment (SE-05).",
          ],
          actionLabel: "✓ TRAVERSE RECORDED",
          isDone: true,
          canAct: false,
          onAction: () => undefined,
        };
      }
      case "weather-ledger": {
        const item = narrativeItem("SE-04");
        const isObserved = observed("SE-04");
        return {
          evidenceId: "SE-04",
          eyebrow: "COASTAL SHED · WORKBENCH",
          title: "COUNTY WEATHER & TIDE LEDGER",
          subtitle: "County Record · 13–14 March 1942 · Control Record",
          provenance: item?.provenance ?? "County weather & tide ledger, Coastal Shed workbench",
          claim: item?.claim ?? "The county ledger corroborates the 14 March 1942 squall Hale logged.",
          body: canonicalBody(
            "SE-04",
            "The county weather and tide ledger on the Coastal Shed workbench — Hale's storm, corroborated independently.",
          ),
          actionLabel: isObserved ? "✓ LEDGER READ (OBSERVED)" : "READ LEDGER →",
          isDone: isObserved,
          canAct: !isObserved,
          onAction: examine("weather-ledger", "SE-04", "case01.weather-ledger-inspected"),
        };
      }
      case "lantern-receiver": {
        const item = narrativeItem("SE-05");
        const isObserved = observed("SE-05");
        const se02Observed = observed("SE-02");
        const traverseRun = narrativeUnlocks.includes("case01.traverse-run");
        const base = {
          evidenceId: "SE-05",
          eyebrow: "LANTERN ROOM · RECEIVER CABINET",
          title: "LANTERN-ROOM RECEIVER",
          subtitle: "Passive Receiver · Dead Lens Cadence · 6.0 s",
          provenance: item?.provenance ?? "Lantern-room receiver cabinet",
          claim: item?.claim ?? "The passive receiver needle drops to zero every 6.0 seconds on a clean, silent coil.",
        };
        if (isObserved) {
          return {
            ...base,
            body: canonicalBody("SE-05", "The discriminating experiment, filed."),
            actionLabel: "✓ RECEIVER READ (OBSERVED)",
            isDone: true,
            canAct: false,
            onAction: () => undefined,
          };
        }
        if (!se02Observed) {
          return {
            ...base,
            body: [
              "A passive receiver in the lantern room, unpowered since 1942. Before its needle can mean anything, the power path must be known.",
              "The tower mains were cut at the flooded cellar breaker box (SE-02). Examine the cellar first — a reading taken blind proves nothing.",
            ],
            actionLabel: "CELLAR BREAKER BOX REQUIRED (SE-02)",
            isDone: false,
            canAct: false,
            onAction: () => undefined,
          };
        }
        if (!traverseRun) {
          return {
            ...base,
            body: [
              "The mains are severed and the strap is known — power is not this receiver's story.",
              "But the receiver is the third instrument in a sequence that starts at Callaghan's brass pin on the jetty (SE-03). Run the traverse to the tower first; only then does the 6.0 s needle drop become evidence rather than noise.",
            ],
            actionLabel: "TRAVERSE RUN REQUIRED (SE-03)",
            isDone: false,
            canAct: false,
            onAction: () => undefined,
          };
        }
        return {
          ...base,
          body: canonicalBody(
            "SE-05",
            "Ground strap clamped with the shed's spare bronze clamp. Storm static at zero — and the needle still drops, every 6.0 seconds.",
          ),
          actionLabel: "READ THE RECEIVER →",
          isDone: false,
          canAct: true,
          // Gate already satisfied (traverse-run flag from the pin +
          // SE-02 observed at the cellar); the sequence checks above
          // enforce it before this action is reachable.
          onAction: () => {
            recordPhysicalInteraction("lantern-receiver", "case-01");
            recordEvidenceDiscovery("SE-05", { caseId: "case-01", targetId: "lantern-receiver" });
          },
        };
      }
      case "sealed-log-tube": {
        const item = narrativeItem("SE-06");
        const isObserved = observed("SE-06");
        const hasWaders = narrativeTools.includes("waders");
        const case03Done = caseProgress["case-03"]?.lifecycle === "ARCHIVE";
        const base = {
          evidenceId: "SE-06",
          eyebrow: "FLOODED CELLAR · DEEP SUMP",
          title: "SEALED LOG-TUBE",
          subtitle: "Hale's 1939 Brass Tube · Behind the Boiler",
          provenance: item?.provenance ?? "Deep flooded rear cellar sump behind the boiler",
          claim: item?.claim ?? "Hale's sealed 1939 brass log-tube carries his pre-war reef bearings.",
        };
        if (isObserved) {
          return {
            ...base,
            body: canonicalBody("SE-06", "The tube is open, catalogued, and filed."),
            actionLabel: "✓ LOG-TUBE RECOVERED (OBSERVED)",
            isDone: true,
            canAct: false,
            onAction: () => undefined,
          };
        }
        if (!hasWaders) {
          return {
            ...base,
            body: [
              "Shouldered into the sump brickwork behind the cellar boiler, a brass tube glints through standing seawater — deep, black, and electrically suspect after eighty flooded years.",
              "Bare hands and street clothes cannot work down there. Insulated waders are required before anything is touched.",
            ],
            actionLabel: "INSULATED WADERS REQUIRED",
            isDone: false,
            canAct: false,
            onAction: () => undefined,
          };
        }
        if (!case03Done) {
          return {
            ...base,
            body: [
              "The waders hold; the sump is workable now and the tube is within reach.",
              "Deep-cache recoveries are catalogued under the Case 03 tide-gauge protocol — conclude the Bodie expedition (Case 03) before lifting a sealed keeper's cache out of the water.",
            ],
            actionLabel: "CASE 03 REQUIRED",
            isDone: false,
            canAct: false,
            onAction: () => undefined,
          };
        }
        return {
          ...base,
          body: canonicalBody(
            "SE-06",
            "Hale's sealed 1939 brass log-tube, shouldered into the deep sump brickwork behind the boiler.",
          ),
          actionLabel: "RECOVER THE LOG-TUBE →",
          isDone: false,
          canAct: true,
          onAction: examine("sealed-log-tube", "SE-06", "case01.log-tube-recovered"),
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
