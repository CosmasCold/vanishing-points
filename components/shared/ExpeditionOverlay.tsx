"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ExpeditionIncidentRecord from "@/components/archive/ExpeditionIncidentRecord";
import ArchiveRecoverySequence from "./ArchiveRecoverySequence";
import { inputManager, type InputContext } from "@/lib/input/InputManager";
import { conditionLabel, getCondition, subscribeCondition, type ConditionSnapshot } from "@/lib/expedition/condition";
import { getExpeditionSettings, subscribeExpeditionSettings } from "@/lib/expedition/settings";
import type { ExpeditionRecord } from "@/lib/expedition/types";

/**
 * Global expedition presentation:
 * - restrained fade-out / fade-in around a termination,
 * - the archival Expedition Incident Record,
 * - the optional accessibility condition indicator.
 *
 * It owns no gameplay state; everything comes from the expedition manager.
 */
export default function ExpeditionOverlay() {
  const [record, setRecord] = useState<ExpeditionRecord | null>(null);
  const [fading, setFading] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const recoveryPending = useRef(false);
  const [condition, setCondition] = useState<ConditionSnapshot>(() => ({ ...getCondition() }));
  const [showIndicator, setShowIndicator] = useState(() => getExpeditionSettings().showConditionIndicator);
  const ownsInput = useRef(false);
  const returnContext = useRef<InputContext>("AWAITING_POINTER_LOCK");
  const returnFocus = useRef<HTMLElement | null>(null);
  const close = useCallback(() => {
    setRecord(null);
    // A critical return ends with one nonverbal recovery beat once the incident
    // record is set down. It never blocks play; ordinary returns skip it.
    if (recoveryPending.current) {
      recoveryPending.current = false;
      setRecovering(true);
    }
    if (!ownsInput.current) return;
    ownsInput.current = false;
    inputManager.clearAllInput();
    if (inputManager.getContext() === "DOSSIER") inputManager.setContext(returnContext.current);
    if (returnFocus.current?.isConnected) returnFocus.current.focus({ preventScroll: true });
    returnFocus.current = null;
  }, []);

  useEffect(() => {
    let lastUpdate = 0;
    let lastLevel = getCondition().level;
    const unsubscribe = subscribeCondition((snapshot) => {
      const now = performance.now();
      if (snapshot.level === lastLevel && now - lastUpdate < 200) return;
      lastUpdate = now;
      lastLevel = snapshot.level;
      setCondition({ ...snapshot });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const onTerminated = () => {
      setFading(true);
      if (fadeTimer !== undefined) clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => setFading(false), 1250);
    };
    const onReport = (event: Event) => {
      const detail = (event as CustomEvent<ExpeditionRecord>).detail;
      if (!detail) return;
      const context = inputManager.getContext();
      if (context === "TRANSITION" || context === "LOADING") return;
      // Only the automatic post-return record arms the recovery beat; a record
      // opened later from the register or survey is a recollection, not a return.
      recoveryPending.current =
        event.type === "vp:expedition-report" && detail.outcome !== "voluntary-return";
      if (!ownsInput.current) {
        returnContext.current = context === "SURVEY" ? "SURVEY" : "AWAITING_POINTER_LOCK";
        returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      setRecord(detail);
      inputManager.clearAllInput();
      ownsInput.current = true;
      inputManager.setContext("DOSSIER");
      if (document.pointerLockElement) document.exitPointerLock?.();
    };
    const unsubscribeSettings = subscribeExpeditionSettings(settings => setShowIndicator(settings.showConditionIndicator));
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || !ownsInput.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    };
    const unsubscribeInput = inputManager.subscribe(() => {
      if (!ownsInput.current || inputManager.getContext() === "DOSSIER") return;
      ownsInput.current = false;
      setRecord(null);
    });
    window.addEventListener("vp:expedition-terminated", onTerminated);
    window.addEventListener("vp:expedition-report", onReport);
    window.addEventListener("vp:open-expedition-record", onReport);
    window.addEventListener("keydown", onKey, true);
    return () => {
      if (fadeTimer !== undefined) clearTimeout(fadeTimer);
      unsubscribeSettings();
      unsubscribeInput();
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("vp:expedition-terminated", onTerminated);
      window.removeEventListener("vp:expedition-report", onReport);
      window.removeEventListener("vp:open-expedition-record", onReport);
    };
  }, [close]);

  const label = conditionLabel(condition.level);
  const showConditionLine =
    showIndicator && condition.level !== "normal" && !record;

  return (
    <>
      {recovering && (
        <ArchiveRecoverySequence active onComplete={() => setRecovering(false)} />
      )}
      {fading && (
        <div
          aria-hidden="true"
          data-testid="expedition-fade"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 85,
            background: "#070605",
            animation: "vpExpeditionFade 1.25s ease-in-out forwards",
            pointerEvents: "none",
          }}
        />
      )}
      <style>{`@keyframes vpExpeditionFade{0%{opacity:0}38%{opacity:1}100%{opacity:0}}`}</style>
      {showConditionLine && (
        <div
          data-testid="condition-indicator"
          style={{
            position: "fixed",
            left: 22,
            bottom: 22,
            zIndex: 55,
            padding: "6px 12px",
            border: "1px solid rgba(220, 205, 170, 0.16)",
            background: "rgba(10, 8, 6, 0.5)",
            color: "rgba(235, 226, 208, 0.82)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 9.5,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            pointerEvents: "none",
          }}
        >
          {label}
          {condition.breath < 0.98 && condition.submerged
            ? ` · breath ${Math.round(condition.breath * 100)}%`
            : ""}
        </div>
      )}
      {record && <div role="dialog" aria-modal="true" aria-label="Expedition report" tabIndex={-1}
        ref={element => element?.focus({ preventScroll: true })}
        style={{ position: "fixed", inset: 0, zIndex: 250 }}>
        <ExpeditionIncidentRecord record={record} onClose={close} closeLabel={returnContext.current === "SURVEY" ? "RETURN TO SURVEY" : "RETURN"} />
      </div>}
    </>
  );
}
