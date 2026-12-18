// components/boot/LoadingScreen.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import RainLayer from "./RainLayer";
import { useGameStore } from "@/stores/gameStore";
import { vpTheme, vpGlobalStyles } from "@/components/shared/investigatorTheme";
import { playSelect, playTick } from "@/components/shared/investigatorAudio";

export type BootExit = {
  mode: "enter" | "continue";
};

interface LoadingScreenProps {
  ready?: boolean;
  onEnter?: (exit: BootExit) => void;
}

type SavedSessionInfo = {
  meta: string;
};

const AUDIO_SRC = "/audio/ForgottenArchive.mp3";
const TARGET_VOLUME = 0.55;
const FADE_IN_DURATION_MS = 2400;
const FADE_OUT_DURATION_MS = 1000;
const SAVE_KEY = "vanishing-points-investigation";

function readSavedSession(): SavedSessionInfo | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const state = parsed?.state ?? parsed;
  if (!state || typeof state !== "object") return null;

  const caseProgress =
    state.caseProgress && typeof state.caseProgress === "object"
      ? Object.values(state.caseProgress).filter(Boolean)
      : [];
  const events = Array.isArray(state.events) ? state.events : [];
  const observations = Array.isArray(state.observations) ? state.observations : [];
  const archiveSurvey = Array.isArray(state.archiveSurveyRevealed) ? state.archiveSurveyRevealed : [];
  const archiveRefs = Array.isArray(state.archiveRefsRevealed) ? state.archiveRefsRevealed : [];
  const narrativeUnlocks = Array.isArray(state.narrativeUnlocks) ? state.narrativeUnlocks : [];
  const narrativeTools = Array.isArray(state.narrativeTools) ? state.narrativeTools : [];

  const hasRecord =
    caseProgress.length > 0 ||
    events.length > 0 ||
    observations.length > 0 ||
    archiveSurvey.length > 0 ||
    archiveRefs.length > 0 ||
    narrativeUnlocks.length > 0 ||
    narrativeTools.length > 0;
  if (!hasRecord) return null;

  const latestCase = [...caseProgress]
    .reverse()
    .map((entry: any) => (typeof entry?.caseId === "string" ? entry.caseId : null))
    .find(Boolean) as string | undefined;

  return {
    meta: latestCase
      ? `Resume Archive · Last record ${latestCase.replace(/-/g, " ").toUpperCase()}`
      : "Resume Archive · Field record",
  };
}

export default function LoadingScreen({ ready = false, onEnter }: LoadingScreenProps) {
  const [visualReady, setVisualReady] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [activeAction, setActiveAction] = useState<"enter" | "continue">("enter");
  const [savedSession, setSavedSession] = useState<SavedSessionInfo | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeIntervalRef = useRef<number | null>(null);
  const enterRef = useRef<HTMLButtonElement | null>(null);
  const continueRef = useRef<HTMLButtonElement | null>(null);

  const hydrated = useGameStore((state) => state.hydrated);
  const caseProgress = useGameStore((state) => state.caseProgress);
  const observations = useGameStore((state) => state.observations);
  const events = useGameStore((state) => state.events);

  useEffect(() => {
    if (!hydrated) return;
    setSavedSession(readSavedSession());
  }, [hydrated, caseProgress, observations, events]);

  useEffect(() => {
    let disposed = false;

    if (typeof window !== "undefined") {
      const existing = (window as unknown as { __loadingAudio?: HTMLAudioElement | null }).__loadingAudio;
      if (existing) {
        existing.pause();
        existing.src = "";
        existing.load();
      }
    }

    const audio = new Audio(AUDIO_SRC);
    audio.loop = true;
    audio.volume = 0;
    audioRef.current = audio;
    if (typeof window !== "undefined") {
      (window as unknown as { __loadingAudio?: HTMLAudioElement | null }).__loadingAudio = audio;
    }

    let hasStarted = false;

    const handleFirstGesture = () => {
      startFadeIn();
    };

    const removeGestureListeners = () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("click", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
      window.removeEventListener("touchstart", handleFirstGesture);
    };

    const stopAudio = () => {
      if (fadeIntervalRef.current !== null) {
        window.clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      audio.pause();
      audio.currentTime = 0;
      audio.src = "";
      audio.load();
    };

    const startFadeIn = () => {
      if (hasStarted || disposed) return;
      hasStarted = true;

      audio
        .play()
        .then(() => {
          if (disposed) {
            stopAudio();
            return;
          }
          removeGestureListeners();

          const startTime = performance.now();
          if (fadeIntervalRef.current !== null) {
            window.clearInterval(fadeIntervalRef.current);
          }
          fadeIntervalRef.current = window.setInterval(() => {
            if (disposed) {
              stopAudio();
              return;
            }
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / FADE_IN_DURATION_MS, 1);
            audio.volume = progress * TARGET_VOLUME;

            if (progress >= 1 && fadeIntervalRef.current !== null) {
              window.clearInterval(fadeIntervalRef.current);
              fadeIntervalRef.current = null;
            }
          }, 30);
        })
        .catch(() => {
          hasStarted = false;
        });
    };

    const handleUnload = () => {
      disposed = true;
      stopAudio();
    };

    window.addEventListener("pointerdown", handleFirstGesture, { passive: true });
    window.addEventListener("click", handleFirstGesture, { passive: true });
    window.addEventListener("keydown", handleFirstGesture, { passive: true });
    window.addEventListener("touchstart", handleFirstGesture, { passive: true });
    window.addEventListener("pagehide", handleUnload);
    window.addEventListener("beforeunload", handleUnload);

    startFadeIn();

    return () => {
      disposed = true;
      removeGestureListeners();
      window.removeEventListener("pagehide", handleUnload);
      window.removeEventListener("beforeunload", handleUnload);

      stopAudio();
      audioRef.current = null;
      if (typeof window !== "undefined") {
        const win = window as unknown as { __loadingAudio?: HTMLAudioElement | null };
        if (win.__loadingAudio === audio) {
          delete win.__loadingAudio;
        }
      }
    };
  }, []);

  const handleAction = useCallback(
    (mode: "enter" | "continue") => {
      if (exiting || !ready) return;
      if (mode === "continue" && !savedSession) return;
      setExiting(true);
      playSelect();

      const audio = audioRef.current;
      if (audio) {
        if (fadeIntervalRef.current !== null) {
          window.clearInterval(fadeIntervalRef.current);
          fadeIntervalRef.current = null;
        }

        if (audio.paused && audio.volume === 0) {
          audio.play().catch(() => {});
        }

        const startVol = audio.volume || TARGET_VOLUME;
        const startTime = performance.now();

        fadeIntervalRef.current = window.setInterval(() => {
          const elapsed = performance.now() - startTime;
          const progress = Math.min(elapsed / FADE_OUT_DURATION_MS, 1);
          audio.volume = Math.max(0, startVol * (1 - progress));

          if (progress >= 1) {
            if (fadeIntervalRef.current !== null) {
              window.clearInterval(fadeIntervalRef.current);
              fadeIntervalRef.current = null;
            }
            audio.pause();
          }
        }, 30);
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("vp:boot-enter"));
      }

      setTimeout(() => {
        onEnter?.({ mode });
      }, 1100);
    },
    [exiting, ready, savedSession, onEnter],
  );

  const handleHover = useCallback(
    (action: "enter" | "continue") => {
      if (!ready || exiting) return;
      if (action === "continue" && !savedSession) return;
      if (activeAction !== action) {
        setActiveAction(action);
        playTick();
      }
    },
    [ready, exiting, activeAction, savedSession],
  );

  useEffect(() => {
    if (!ready || exiting) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (typing) return;

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!savedSession) {
          setActiveAction("enter");
          return;
        }
        setActiveAction((prev) => (prev === "enter" ? "continue" : "enter"));
        playTick();
      } else if (event.key === "Enter") {
        event.preventDefault();
        handleAction(activeAction === "continue" && savedSession ? "continue" : "enter");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ready, exiting, savedSession, activeAction, handleAction]);

  useEffect(() => {
    if (!ready || exiting || !visualReady) return;
    const el = activeAction === "continue" && savedSession ? continueRef.current : enterRef.current;
    el?.focus({ preventScroll: true });
  }, [activeAction, ready, exiting, savedSession, visualReady]);

  const continueActive = activeAction === "continue" && !!savedSession;
  const enterActive = !continueActive;

  return (
    <>
      <style>{vpGlobalStyles}</style>
      <div
        className="vp-root vp-boot-root"
        style={{
          position: "fixed",
          inset: 0,
          width: "100vw",
          height: "100vh",
          backgroundColor: "#040507",
          overflow: "hidden",
          zIndex: 9999,
          margin: 0,
          padding: 0,
          fontFamily: vpTheme.font.ui,
          color: vpTheme.color.text,
        }}
      >
        <h1 className="sr-only">Vanishing Points</h1>

        {/* Unified reveal: WebGL wet-glass title + interactive actions */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: visualReady ? 1 : 0,
            transition: "opacity 680ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <RainLayer
            aria-hidden="true"
            exiting={exiting}
            onReady={() => setVisualReady(true)}
          />

          <div
            className={`vp-boot-controls ${visualReady ? "is-visible" : ""} ${exiting ? "is-exiting" : ""}`}
            style={{ visibility: visualReady ? "visible" : "hidden" }}
          >
            <p className="vp-boot-tagline">A field investigation into what the Archive remembers.</p>

            <nav className="vp-boot-menu" aria-label="Title actions">
              <button
                ref={enterRef}
                type="button"
                onClick={() => handleAction("enter")}
                onMouseEnter={() => handleHover("enter")}
                className={`vp-boot-link ${enterActive ? "is-active" : ""}`}
                aria-label="Enter Investigation"
                disabled={!ready}
              >
                <span className="vp-boot-marker" aria-hidden="true" />
                <span className="vp-boot-link-body">
                  <span className="vp-boot-link-label">{ready ? "Enter" : "Initializing…"}</span>
                  <span className="vp-boot-link-meta">Begin field survey at the Archive</span>
                </span>
              </button>

              <button
                ref={continueRef}
                type="button"
                onClick={() => handleAction("continue")}
                onMouseEnter={() => handleHover("continue")}
                className={`vp-boot-link ${savedSession ? "" : "is-disabled"} ${continueActive ? "is-active" : ""}`}
                aria-label={savedSession ? "Continue saved investigation" : "Continue unavailable, no field record"}
                disabled={!ready || !savedSession}
              >
                <span className="vp-boot-marker" aria-hidden="true" />
                <span className="vp-boot-link-body">
                  <span className="vp-boot-link-label">Continue</span>
                  <span className="vp-boot-link-meta">
                    {savedSession ? savedSession.meta : "No field record"}
                  </span>
                </span>
              </button>
            </nav>
          </div>

          <div
            className={`vp-boot-footer ${exiting ? "is-exiting" : ""}`}
            style={{ visibility: visualReady ? "visible" : "hidden" }}
            aria-hidden="true"
          >
            <span>↑ ↓ SELECT</span>
            <span>·</span>
            <span>ENTER CONFIRM</span>
          </div>
        </div>

        {/* Exit Dissolve Curtain */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 100,
            backgroundColor: "#040507",
            pointerEvents: "none",
            opacity: exiting ? 1 : 0,
            transition: "opacity 640ms cubic-bezier(0.65, 0, 0.35, 1) 420ms",
          }}
          aria-hidden="true"
        />

        <style jsx>{`
          .vp-boot-controls {
            position: absolute;
            z-index: 10;
            left: clamp(32px, 6.5vw, 96px);
            bottom: clamp(44px, 9vh, 92px);
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            user-select: none;
            opacity: 0;
            transform: translateY(10px);
            transition:
              opacity 1.1s cubic-bezier(0.16, 1, 0.3, 1) 0.9s,
              transform 1.1s cubic-bezier(0.16, 1, 0.3, 1) 0.9s;
          }

          .vp-boot-controls.is-visible {
            opacity: 1;
            transform: translateY(0);
          }

          .vp-boot-controls.is-exiting,
          .vp-boot-footer.is-exiting {
            opacity: 0 !important;
            transition: opacity 320ms ease-out !important;
          }

          .vp-boot-tagline {
            margin: 0 0 28px 0;
            font-family: ${vpTheme.font.ui};
            font-size: 13.5px;
            font-weight: 300;
            letter-spacing: 0.04em;
            color: rgba(234, 228, 215, 0.72);
            text-shadow: 0 2px 14px rgba(0, 0, 0, 0.85);
          }

          .vp-boot-menu {
            display: flex;
            flex-direction: column;
            gap: 18px;
            pointer-events: auto;
          }

          .vp-boot-link {
            position: relative;
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 4px 0;
            background: transparent;
            border: none;
            text-align: left;
            cursor: pointer;
            outline: none;
            transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease;
          }

          .vp-boot-link.is-disabled {
            opacity: 0.36;
            cursor: default;
          }

          .vp-boot-link:not(:disabled):hover,
          .vp-boot-link.is-active:not(:disabled) {
            transform: translateX(8px);
          }

          .vp-boot-marker {
            width: 18px;
            height: 1px;
            background: rgba(234, 228, 215, 0.28);
            transition: width 240ms cubic-bezier(0.22, 1, 0.36, 1), background 240ms ease, box-shadow 240ms ease;
          }

          .vp-boot-link.is-active:not(:disabled) .vp-boot-marker,
          .vp-boot-link:hover:not(:disabled) .vp-boot-marker {
            width: 30px;
            background: ${vpTheme.color.amberBright};
            box-shadow: 0 0 12px rgba(201, 154, 69, 0.75);
          }

          .vp-boot-link-body {
            display: flex;
            flex-direction: column;
            gap: 3px;
          }

          .vp-boot-link-label {
            font-family: ${vpTheme.font.editorial};
            font-size: 30px;
            font-weight: 400;
            line-height: 1.05;
            letter-spacing: 0.04em;
            color: rgba(234, 228, 215, 0.72);
            transition: color 220ms ease;
          }

          .vp-boot-link.is-active:not(:disabled) .vp-boot-link-label,
          .vp-boot-link:hover:not(:disabled) .vp-boot-link-label {
            color: #fbf6e8;
          }

          .vp-boot-link-meta {
            font-family: ${vpTheme.font.mono};
            font-size: 9.5px;
            letter-spacing: 0.14em;
            text-transform: uppercase;
            color: rgba(210, 202, 188, 0.46);
            transition: color 220ms ease;
          }

          .vp-boot-link.is-active:not(:disabled) .vp-boot-link-meta,
          .vp-boot-link:hover:not(:disabled) .vp-boot-link-meta {
            color: rgba(223, 180, 98, 0.86);
          }

          .vp-boot-footer {
            position: absolute;
            z-index: 10;
            right: clamp(28px, 4vw, 56px);
            bottom: clamp(28px, 4vh, 44px);
            display: flex;
            gap: 10px;
            font-family: ${vpTheme.font.mono};
            font-size: 9px;
            letter-spacing: 0.22em;
            color: rgba(210, 202, 188, 0.36);
            user-select: none;
          }

          @media (max-width: 640px) {
            .vp-boot-controls {
              left: 24px;
              right: 24px;
              bottom: 48px;
            }
            .vp-boot-footer {
              display: none;
            }
          }
        `}</style>
      </div>
    </>
  );
}