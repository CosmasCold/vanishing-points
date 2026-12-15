"use client";

/**
 * TabletOverlayHost — the single shared owner of survey-tablet visibility.
 *
 * Mounted once by GameShell across every scene (like InputSystemOverlay).
 * Opening sets the shared SURVEY input context and exits pointer lock so
 * the system cursor is available immediately; the environment keeps
 * rendering behind the transparent presenter stage (no backdrop, no scene
 * or camera switch). Closing requests pointer lock synchronously inside
 * the original close gesture (Esc / survey key / presenter close request)
 * through inputManager.requestGameplayPointerLock, then restores the
 * gameplay context after the presenter's close animation completes.
 *
 * Active in every scene — case scenes and the Archive alike. Scene-
 * specific content comes from data providers registered in tabletData
 * (the Archive registers its own plan provider; case shells register
 * theirs or fall back to the generic builder).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { inputManager } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";
import { TabletPresenter } from "./TabletPresenter";
import { OPEN_TABLET_EVENT, getTabletUiData } from "./tabletData";
import { getTabletWeatherState } from "./TabletGlassRain";

const OPEN_CONTEXTS = ["EXPLORATION", "AWAITING_POINTER_LOCK"] as const;

export default function TabletOverlayHost() {
  const phase = useGameStore((state) => state.session.phase);
  const currentCaseId = useGameStore((state) => state.session.currentCaseId);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const openRef = useRef(false);
  const closingRef = useRef(false);
  const sceneKeyRef = useRef<string | null>(null);

  const openTablet = useCallback(() => {
    if (openRef.current || closingRef.current) return;
    const phaseNow = useGameStore.getState().session.phase;
    if (phaseNow !== "case" && phaseNow !== "archive") return;
    if (!OPEN_CONTEXTS.includes(inputManager.getContext() as (typeof OPEN_CONTEXTS)[number])) return;
    // SURVEY context clears held gameplay keys; exit lock after so the
    // lock-change handler cannot pull the context back to AWAITING.
    inputManager.setContext("SURVEY");
    document.exitPointerLock?.();
    inputManager.clearAllInput();
    openRef.current = true;
    closingRef.current = false;
    setClosing(false);
    setOpen(true);
  }, []);

  const closeTablet = useCallback((requestLock: boolean) => {
    if (!openRef.current || closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    // Reacquire pointer lock inside this user gesture; the presenter plays
    // its close animation meanwhile. If the browser rejects the request
    // (e.g. Esc-exit cooldown), inputManager falls back to
    // AWAITING_POINTER_LOCK and the scene's click-to-lock recovers.
    if (requestLock) inputManager.requestGameplayPointerLock();
  }, []);

  const handleClosed = useCallback(() => {
    openRef.current = false;
    closingRef.current = false;
    setOpen(false);
    setClosing(false);
    inputManager.clearAllInput();
    if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext(
        document.pointerLockElement ? "EXPLORATION" : "AWAITING_POINTER_LOCK",
      );
    }
  }, []);

  // Survey key toggles; Esc closes. Single ownership in every scene:
  // case shells and the Archive supply data only, never key handling.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const phaseNow = useGameStore.getState().session.phase;
      if (phaseNow !== "case" && phaseNow !== "archive") return;
      const target = e.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
      ) {
        return;
      }
      if (e.code === "Escape") {
        if (openRef.current) {
          e.preventDefault();
          closeTablet(true);
        }
        return;
      }
      if (inputManager.settings.bindings.survey.includes(e.code)) {
        e.preventDefault();
        if (openRef.current) closeTablet(true);
        else openTablet();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_TABLET_EVENT, openTablet);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_TABLET_EVENT, openTablet);
    };
  }, [closeTablet, openTablet]);

  // A scene transition while the tablet is open closes it immediately
  // (no lock request: there is no gesture) and returns input ownership to
  // the incoming scene.
  useEffect(() => {
    const key = `${phase}:${currentCaseId ?? ""}`;
    if (sceneKeyRef.current === null) {
      sceneKeyRef.current = key;
      return;
    }
    if (sceneKeyRef.current === key) return;
    sceneKeyRef.current = key;
    if (!openRef.current) return;
    openRef.current = false;
    closingRef.current = false;
    setOpen(false);
    setClosing(false);
    inputManager.clearAllInput();
    if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
    }
  }, [phase, currentCaseId]);

  // Unmount safety: never leave the shared input context stranded.
  useEffect(() => {
    return () => {
      if (!openRef.current) return;
      openRef.current = false;
      inputManager.clearAllInput();
      if (inputManager.getContext() === "SURVEY") {
        inputManager.setContext("AWAITING_POINTER_LOCK");
      }
    };
  }, []);

  if ((phase !== "case" && phase !== "archive") || !open) return null;

  return (
    <div
      data-testid="tablet-overlay"
      style={{ position: "fixed", inset: 0, zIndex: 40 }}
    >
      <TabletPresenter
        visible={!closing}
        getData={() =>
          getTabletUiData(
            useGameStore.getState().session.phase === "archive"
              ? "archive"
              : useGameStore.getState().session.currentCaseId,
          )
        }
        getWeather={() =>
          getTabletWeatherState(
            useGameStore.getState().session.phase === "archive"
              ? "archive"
              : useGameStore.getState().session.currentCaseId,
          )
        }
        onCloseRequest={() => closeTablet(true)}
        onClosed={handleClosed}
      />
    </div>
  );
}
