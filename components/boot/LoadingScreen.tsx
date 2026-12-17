// components/boot/LoadingScreen.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
      ? `ARCHIVE · LAST RECORD ${latestCase.toUpperCase()}`
      : "ARCHIVE · FIELD RECORD",
  };
}

export default function LoadingScreen({ ready = false, onEnter }: LoadingScreenProps) {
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
    const audio = new Audio(AUDIO_SRC);
    audio.loop = true;
    audio.volume = 0;
    audioRef.current = audio;
    if (typeof window !== "undefined") {
      (window as unknown as { __loadingAudio?: HTMLAudioElement | null }).__loadingAudio = audio;
    }

    let hasStarted = false;

    const startFadeIn = () => {
      if (hasStarted) return;
      hasStarted = true;

      audio.play().then(() => {
        const startTime = performance.now();
        if (fadeIntervalRef.current !== null) {
          window.clearInterval(fadeIntervalRef.current);
        }
        fadeIntervalRef.current = window.setInterval(() => {
          const elapsed = performance.now() - startTime;
          const progress = Math.min(elapsed / FADE_IN_DURATION_MS, 1);
          audio.volume = progress * TARGET_VOLUME;

          if (progress >= 1) {
            if (fadeIntervalRef.current !== null) {
              window.clearInterval(fadeIntervalRef.current);
              fadeIntervalRef.current = null;
            }
          }
        }, 30);
      }).catch(() => {
        hasStarted = false;
      });
    };

    startFadeIn();

    const handleFirstGesture = () => {
      startFadeIn();
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
      window.removeEventListener("touchstart", handleFirstGesture);
    };

    window.addEventListener("pointerdown", handleFirstGesture, { passive: true });
    window.addEventListener("keydown", handleFirstGesture, { passive: true });
    window.addEventListener("touchstart", handleFirstGesture, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
      window.removeEventListener("touchstart", handleFirstGesture);

      if (fadeIntervalRef.current !== null) {
        window.clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }

      audio.pause();
      audio.src = "";
      audio.load();
      audioRef.current = null;
      if (typeof window !== "undefined") {
        delete (window as unknown as { __loadingAudio?: HTMLAudioElement | null }).__loadingAudio;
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

        // Ensure the track is actually playing before we begin the fade-out.
        // If the user's first interaction was clicking ENTER, the play() promise
        // from the gesture handler may still be pending; start it deterministically
        // here so the listener hears Forgotten Archive before it fades.
        // If playback is already in progress (volume > 0), skip the extra play()
        // call to avoid InvalidStateError from overlapping play() promises.
        if (audio.paused && audio.volume === 0) {
          audio
            .play()
            .catch(() => {
              // If playback still cannot start, continue with the transition
              // without audio rather than blocking the navigation.
            });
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
    if (!ready || exiting) return;
    const el = activeAction === "continue" && savedSession ? continueRef.current : enterRef.current;
    el?.focus({ preventScroll: true });
  }, [activeAction, ready, exiting, savedSession]);

  const continueActive = activeAction === "continue" && !!savedSession;
  const enterActive = !continueActive;

  const peripheryTicks = useMemo(() => {
    return Array.from({ length: 48 }).map((_, i) => {
      const angle = (i / 48) * Math.PI * 2;
      const major = i % 4 === 0;
      const r1 = 220;
      const r2 = major ? 246 : 234;
      return {
        x1: Math.cos(angle) * r1,
        y1: Math.sin(angle) * r1,
        x2: Math.cos(angle) * r2,
        y2: Math.sin(angle) * r2,
        major,
      };
    });
  }, []);

  return (
    <>
      <style>{vpGlobalStyles}</style>
      <div
        className="vp-root boot-title-screen"
        style={{
          position: "fixed",
          inset: 0,
          width: "100vw",
          height: "100vh",
          backgroundColor: "#020304",
          overflow: "hidden",
          zIndex: 9999,
          margin: 0,
          padding: 0,
          fontFamily: vpTheme.font.ui,
          color: vpTheme.color.text,
        }}
      >
        {/* 1. Underlying WebGL Rain & Interactive Fog Layer */}
        <RainLayer aria-hidden="true" />

        {/* 2. Subtle atmospheric drift over the rain */}
        <div className="boot-drift" aria-hidden="true" />

        {/* 3. Feathered asymmetric graphite vignette */}
        <div className="boot-vignette" aria-hidden="true" />

        {/* 4. Peripheral optical meridian arcs and degree ticks */}
        <svg
          className="boot-periphery boot-periphery--tl"
          viewBox="0 0 320 320"
          aria-hidden="true"
        >
          <g transform="translate(10 10)">
            {peripheryTicks.map((tick, i) => (
              <line
                key={i}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                stroke={tick.major ? "rgba(201,154,69,0.34)" : "rgba(232,226,213,0.16)"}
                strokeWidth="0.8"
              />
            ))}
            <circle cx="0" cy="0" r="220" fill="none" stroke="rgba(232,226,213,0.10)" strokeWidth="0.7" />
            <circle cx="0" cy="0" r="252" fill="none" stroke="rgba(201,154,69,0.14)" strokeWidth="0.6" strokeDasharray="1 8" />
          </g>
        </svg>
        <svg
          className="boot-periphery boot-periphery--br"
          viewBox="0 0 320 320"
          aria-hidden="true"
        >
          <g transform="translate(310 310)">
            {peripheryTicks.map((tick, i) => (
              <line
                key={i}
                x1={-tick.x1}
                y1={-tick.y1}
                x2={-tick.x2}
                y2={-tick.y2}
                stroke={tick.major ? "rgba(201,154,69,0.30)" : "rgba(232,226,213,0.14)"}
                strokeWidth="0.8"
              />
            ))}
            <circle cx="0" cy="0" r="220" fill="none" stroke="rgba(232,226,213,0.09)" strokeWidth="0.7" />
            <circle cx="0" cy="0" r="252" fill="none" stroke="rgba(201,154,69,0.12)" strokeWidth="0.6" strokeDasharray="1 8" />
          </g>
        </svg>

        {/* 5. Centered cinema stage */}
        <div
          className={`cinema-stage boot-stage ${exiting ? "cinema-stage--exiting" : ""}`}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 10,
            width: "100%",
            maxWidth: 1120,
            padding: "0 32px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          <div className="boot-eyebrow">MERIDIAN TRUST · ARCHIVAL FIELD SURVEY</div>

          <div className="boot-title-wrap">
            <svg className="boot-optical-arc" viewBox="0 0 900 220" aria-hidden="true">
              <path
                d="M 30 190 Q 450 10 870 190"
                fill="none"
                stroke="rgba(201,154,69,0.24)"
                strokeWidth="0.9"
              />
              <circle cx="30" cy="190" r="2" fill="rgba(201,154,69,0.55)" />
              <circle cx="870" cy="190" r="2" fill="rgba(201,154,69,0.55)" />
            </svg>

            <h1
              className="cinematic-archival-title boot-title-display"
              style={{ opacity: 0, visibility: "hidden", animationFillMode: "both" }}
            >
              <span className="title-row">VANISHING</span>
              <span className="title-row">POINTS</span>
            </h1>

            <div className="boot-hairline" aria-hidden="true">
              <span />
            </div>
          </div>

          <div className="boot-subtitle">A FIELD INVESTIGATION INTO WHAT THE ARCHIVE REMEMBERS</div>

          <div
            className="boot-action-stack"
            style={{
              opacity: 0,
              pointerEvents: ready ? "auto" : "none",
            }}
          >
            <button
              ref={enterRef}
              type="button"
              onClick={() => handleAction("enter")}
              onMouseEnter={() => handleHover("enter")}
              className={`boot-action boot-action--primary modern-cinema-trigger ${ready ? "is-ready" : ""} ${enterActive ? "is-active" : ""}`}
              aria-label="Enter Investigation"
              disabled={!ready}
            >
              <span className="boot-focal-dot" aria-hidden="true" />
              <span className="boot-action-copy">
                <span className="boot-action-label">{ready ? "ENTER" : "INITIALIZING"}</span>
                <span className="boot-action-meta">Begin a new field survey at the Archive</span>
              </span>
              <span className="boot-action-chevron" aria-hidden="true">↗</span>
            </button>

            <button
              ref={continueRef}
              type="button"
              onClick={() => handleAction("continue")}
              onMouseEnter={() => handleHover("continue")}
              className={`boot-action boot-action--secondary ${savedSession ? "is-available" : "is-muted"} ${continueActive ? "is-active" : ""}`}
              aria-label={savedSession ? "Continue saved investigation" : "Continue unavailable, no field record"}
              disabled={!ready || !savedSession}
            >
              <span className="boot-focal-dot" aria-hidden="true" />
              <span className="boot-action-copy">
                <span className="boot-action-label">CONTINUE</span>
                <span className="boot-action-meta">
                  {savedSession ? savedSession.meta : "Continue · No field record"}
                </span>
              </span>
              <span className="boot-action-chevron" aria-hidden="true">→</span>
            </button>
          </div>

          <div className="boot-keyhint" aria-hidden="true">
            <span>↑ ↓</span> SELECT <span>ENTER</span> CONFIRM
          </div>
        </div>

        {/* 6. Exit Dissolve Curtain */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 100,
            backgroundColor: "#070707",
            pointerEvents: "none",
            opacity: exiting ? 1 : 0,
            transition: "opacity 620ms cubic-bezier(0.65, 0, 0.35, 1) 380ms",
          }}
          aria-hidden="true"
        />

        <style jsx>{`
          .boot-drift {
            position: absolute;
            inset: -8%;
            z-index: 2;
            pointer-events: none;
            background:
              radial-gradient(ellipse 55% 45% at 28% 34%, rgba(201, 154, 69, 0.055), transparent 70%),
              radial-gradient(ellipse 48% 42% at 76% 62%, rgba(128, 146, 162, 0.05), transparent 72%);
            animation: bootDrift 26s ease-in-out infinite alternate;
            will-change: transform, opacity;
            transform: translate3d(0, 0, 0);
          }

          .boot-vignette {
            position: absolute;
            inset: 0;
            z-index: 5;
            pointer-events: none;
            background:
              radial-gradient(
                ellipse 88% 82% at 44% 42%,
                rgba(5, 6, 7, 0) 0%,
                rgba(5, 6, 7, 0.10) 48%,
                rgba(4, 5, 6, 0.50) 78%,
                rgba(3, 4, 5, 0.82) 100%
              ),
              linear-gradient(
                90deg,
                rgba(4, 5, 6, 0.62) 0%,
                rgba(4, 5, 6, 0.16) 36%,
                rgba(4, 5, 6, 0) 60%
              );
          }

          .boot-periphery {
            position: absolute;
            width: 320px;
            height: 320px;
            z-index: 6;
            pointer-events: none;
            opacity: 0;
            animation: bootPeripheryIn 2.8s cubic-bezier(0.16, 1, 0.3, 1) 0.5s both;
          }

          .boot-periphery--tl { left: -26px; top: -26px; }
          .boot-periphery--br { right: -26px; bottom: -26px; }

          .boot-stage {
            animation: bootStageIn 2.4s cubic-bezier(0.16, 1, 0.3, 1) 0.15s both;
          }

          .boot-eyebrow {
            font-family: ${vpTheme.font.mono};
            font-size: 10px;
            letter-spacing: 0.34em;
            text-indent: 0.34em;
            text-transform: uppercase;
            color: rgba(201, 154, 69, 0.92);
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.9);
            animation: bootRise 1.9s cubic-bezier(0.16, 1, 0.3, 1) 0.55s both;
          }

          .boot-title-wrap {
            position: relative;
            margin-top: 18px;
            padding: 0 24px;
            width: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
          }

          .boot-optical-arc {
            position: absolute;
            left: 50%;
            top: 50%;
            width: min(980px, 96vw);
            height: 260px;
            transform: translate(-50%, -50%);
            pointer-events: none;
            opacity: 0;
            animation: bootArcIn 2.8s cubic-bezier(0.16, 1, 0.3, 1) 0.7s both;
          }

          .cinematic-archival-title {
            position: relative;
            z-index: 1;
            margin: 0;
            padding: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            font-family: ${vpTheme.font.editorial};
            font-size: clamp(62px, 9.6vw, 142px);
            font-weight: 300;
            line-height: 0.82;
            letter-spacing: 0.12em;
            text-indent: 0.12em;
            text-transform: uppercase;
            background: linear-gradient(
              180deg,
              #fbf6e8 0%,
              #eee8d8 30%,
              #d6cfbc 64%,
              #b4ad9b 88%,
              #8d8778 100%
            );
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            filter:
              drop-shadow(0 2px 6px rgba(0, 0, 0, 0.92))
              drop-shadow(0 18px 44px rgba(0, 0, 0, 0.72));
            animation: bootTitleSettle 2.6s cubic-bezier(0.16, 1, 0.3, 1) 0.75s both;
            will-change: transform, opacity;
          }

          .title-row {
            display: block;
            position: relative;
          }

          .title-row + .title-row {
            margin-top: 0.04em;
            letter-spacing: 0.2em;
            text-indent: 0.2em;
          }

          .boot-hairline {
            position: relative;
            width: min(620px, 78vw);
            height: 1px;
            margin-top: 34px;
            overflow: hidden;
            opacity: 0;
            animation: bootHairlineIn 220ms ease-out 1.65s both;
          }

          .boot-hairline span {
            display: block;
            width: 100%;
            height: 100%;
            background: linear-gradient(
              90deg,
              transparent 0%,
              rgba(201, 154, 69, 0.2) 18%,
              rgba(223, 180, 98, 0.85) 50%,
              rgba(201, 154, 69, 0.2) 82%,
              transparent 100%
            );
            transform-origin: center center;
            animation: bootHairlineDraw 1.6s cubic-bezier(0.22, 1, 0.36, 1) 1.7s both;
            will-change: transform;
          }

          .boot-subtitle {
            margin-top: 18px;
            font-family: ${vpTheme.font.mono};
            font-size: 9px;
            letter-spacing: 0.26em;
            text-indent: 0.26em;
            text-transform: uppercase;
            color: rgba(210, 202, 188, 0.58);
            text-shadow: 0 2px 10px rgba(0, 0, 0, 0.9);
            animation: bootRise 1.8s cubic-bezier(0.16, 1, 0.3, 1) 2s both;
          }

          .boot-action-stack {
            margin-top: 46px;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: 12px;
            width: min(430px, 86vw);
            animation: bootActionsIn 2s cubic-bezier(0.16, 1, 0.3, 1) 2.15s both;
          }

          .boot-action {
            position: relative;
            display: flex;
            align-items: center;
            gap: 14px;
            width: 100%;
            padding: 15px 24px;
            border: none;
            border-radius: 999px;
            background: rgba(15, 17, 20, 0.46);
            color: ${vpTheme.color.text};
            text-align: left;
            cursor: pointer;
            outline: none;
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.05),
              0 10px 28px rgba(0, 0, 0, 0.34);
            transition:
              transform 0.35s cubic-bezier(0.16, 1, 0.3, 1),
              box-shadow 0.35s ease,
              background 0.35s ease,
              opacity 0.35s ease;
            will-change: transform;
          }

          .boot-action--primary {
            background:
              radial-gradient(circle at 24% 50%, rgba(201, 154, 69, 0.22), rgba(201, 154, 69, 0.05) 68%),
              rgba(15, 17, 20, 0.50);
            box-shadow:
              inset 0 1px 0 rgba(255, 240, 200, 0.12),
              0 10px 30px rgba(0, 0, 0, 0.38),
              0 0 0 1px rgba(201, 154, 69, 0.22);
          }

          .boot-action--secondary.is-available {
            background:
              radial-gradient(circle at 24% 50%, rgba(234, 228, 215, 0.10), rgba(234, 228, 215, 0.02) 68%),
              rgba(15, 17, 20, 0.42);
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.05),
              0 8px 24px rgba(0, 0, 0, 0.30),
              0 0 0 1px rgba(232, 226, 213, 0.12);
          }

          .boot-action--secondary.is-muted {
            background: rgba(15, 17, 20, 0.28);
            color: rgba(210, 202, 188, 0.42);
            cursor: default;
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.02);
          }

          .boot-action:disabled {
            cursor: default;
          }

          .boot-action.is-active:not(:disabled),
          .boot-action:hover:not(:disabled),
          .boot-action:focus-visible:not(:disabled) {
            transform: translateY(-2px);
          }

          .boot-action--primary.is-active:not(:disabled),
          .boot-action--primary:hover:not(:disabled),
          .boot-action--primary:focus-visible:not(:disabled) {
            background:
              radial-gradient(circle at 24% 50%, rgba(201, 154, 69, 0.36), rgba(201, 154, 69, 0.08) 70%),
              rgba(18, 20, 23, 0.55);
            box-shadow:
              inset 0 1px 0 rgba(255, 240, 200, 0.2),
              0 0 0 5px rgba(201, 154, 69, 0.10),
              0 14px 38px rgba(201, 154, 69, 0.24);
          }

          .boot-action--secondary.is-available.is-active:not(:disabled),
          .boot-action--secondary.is-available:hover:not(:disabled),
          .boot-action--secondary.is-available:focus-visible:not(:disabled) {
            background:
              radial-gradient(circle at 24% 50%, rgba(201, 154, 69, 0.20), rgba(201, 154, 69, 0.04) 70%),
              rgba(18, 20, 23, 0.55);
            box-shadow:
              inset 0 1px 0 rgba(255, 240, 200, 0.14),
              0 0 0 5px rgba(201, 154, 69, 0.07),
              0 12px 32px rgba(0, 0, 0, 0.34);
          }

          .boot-focal-dot {
            position: relative;
            flex: 0 0 auto;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: rgba(234, 228, 215, 0.34);
            transition: background 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease;
          }

          .boot-action--primary .boot-focal-dot {
            background: ${vpTheme.color.amberBright};
            box-shadow: 0 0 0 4px rgba(201, 154, 69, 0.12), 0 0 14px rgba(201, 154, 69, 0.55);
          }

          .boot-action.is-active:not(:disabled) .boot-focal-dot,
          .boot-action:hover:not(:disabled) .boot-focal-dot,
          .boot-action:focus-visible:not(:disabled) .boot-focal-dot {
            background: #fff6e5;
            box-shadow: 0 0 0 5px rgba(201, 154, 69, 0.16), 0 0 20px rgba(223, 180, 98, 0.8);
            transform: scale(1.15);
          }

          .boot-action-copy {
            display: flex;
            flex-direction: column;
            gap: 4px;
            flex: 1;
            min-width: 0;
          }

          .boot-action-label {
            font-family: ${vpTheme.font.mono};
            font-size: 11px;
            letter-spacing: 0.34em;
            text-transform: uppercase;
            color: ${vpTheme.color.text};
          }

          .boot-action--secondary.is-muted .boot-action-label {
            color: rgba(210, 202, 188, 0.45);
          }

          .boot-action-meta {
            font-family: ${vpTheme.font.mono};
            font-size: 9px;
            letter-spacing: 0.10em;
            color: rgba(210, 202, 188, 0.50);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .boot-action--secondary.is-available .boot-action-meta {
            color: rgba(223, 180, 98, 0.78);
          }

          .boot-action-chevron {
            font-family: ${vpTheme.font.mono};
            font-size: 12px;
            color: rgba(210, 202, 188, 0.42);
            transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), color 0.3s ease;
          }

          .boot-action.is-active:not(:disabled) .boot-action-chevron,
          .boot-action:hover:not(:disabled) .boot-action-chevron,
          .boot-action:focus-visible:not(:disabled) .boot-action-chevron {
            color: ${vpTheme.color.amberBright};
            transform: translate(2px, -2px);
          }

          .boot-keyhint {
            margin-top: 26px;
            font-family: ${vpTheme.font.mono};
            font-size: 8px;
            letter-spacing: 0.24em;
            color: rgba(190, 182, 168, 0.34);
            animation: bootRise 1.9s cubic-bezier(0.16, 1, 0.3, 1) 2.5s both;
          }

          .boot-keyhint span {
            color: rgba(201, 154, 69, 0.62);
          }

          .cinema-stage--exiting .boot-title-display {
            animation: bootTitleExit 720ms cubic-bezier(0.4, 0, 0.2, 1) both !important;
          }

          .cinema-stage--exiting .boot-action-stack,
          .cinema-stage--exiting .boot-keyhint,
          .cinema-stage--exiting .boot-subtitle,
          .cinema-stage--exiting .boot-eyebrow,
          .cinema-stage--exiting .boot-hairline,
          .cinema-stage--exiting .boot-optical-arc {
            animation: bootFadeExit 360ms ease-out both !important;
          }

          @keyframes bootDrift {
            0% { transform: translate3d(-1.4%, -1.2%, 0) scale(1.02); opacity: 0.72; }
            50% { opacity: 1; }
            100% { transform: translate3d(1.4%, 1.2%, 0) scale(1.05); opacity: 0.8; }
          }

          @keyframes bootStageIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes bootPeripheryIn {
            from { opacity: 0; }
            to { opacity: 0.72; }
          }

          @keyframes bootArcIn {
            from { opacity: 0; transform: translate(-50%, -46%) scale(0.96); }
            to { opacity: 0.7; transform: translate(-50%, -50%) scale(1); }
          }

          @keyframes bootTitleSettle {
            0% { opacity: 0; visibility: visible; transform: translateY(22px) scale(0.985); }
            55% { opacity: 0.82; visibility: visible; transform: translateY(5px) scale(0.996); }
            100% { opacity: 1; visibility: visible; transform: translateY(0) scale(1); }
          }

          @keyframes bootRise {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @keyframes bootHairlineIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes bootHairlineDraw {
            from { transform: scaleX(0); }
            to { transform: scaleX(1); }
          }

          @keyframes bootActionsIn {
            from { opacity: 0; transform: translateY(14px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @keyframes bootTitleExit {
            from { opacity: 1; transform: translateY(0) scale(1); }
            to { opacity: 0; transform: translateY(-10px) scale(0.992); }
          }

          @keyframes bootFadeExit {
            from { opacity: 1; }
            to { opacity: 0; }
          }

          @media (prefers-reduced-motion: reduce) {
            .boot-drift { animation: none; }
            .boot-title-display,
            .boot-eyebrow,
            .boot-subtitle,
            .boot-action-stack,
            .boot-action,
            .boot-hairline span,
            .boot-optical-arc,
            .boot-periphery {
              animation-duration: 1ms !important;
              animation-delay: 0ms !important;
            }
            .boot-action { transition: none; }
          }

          @media (max-width: 640px) {
            .boot-action { padding: 14px 18px; gap: 10px; }
            .boot-action-label { letter-spacing: 0.24em; font-size: 10px; }
            .boot-action-meta { font-size: 8px; }
            .boot-action-stack { width: min(380px, 88vw); margin-top: 36px; }
            .boot-hairline { margin-top: 24px; }
            .boot-periphery { width: 220px; height: 220px; }
          }
        `}</style>
      </div>
    </>
  );
}
