// components/boot/LoadingScreen.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import RainLayer from "./RainLayer";

interface LoadingScreenProps {
  ready?: boolean;
  onEnter?: () => void;
}

const AUDIO_SRC = "/audio/ForgottenArchive.mp3";
const TARGET_VOLUME = 0.55;
const FADE_IN_DURATION_MS = 2400;
const FADE_OUT_DURATION_MS = 1000;

export default function LoadingScreen({ ready = false, onEnter }: LoadingScreenProps) {
  const [exiting, setExiting] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeIntervalRef = useRef<number | null>(null);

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

  const handleEnter = () => {
    if (exiting) return;
    setExiting(true);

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
      onEnter?.();
    }, 1100);
  };

  return (
    <div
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
      }}
    >
      {/* 1. Underlying WebGL Rain & Interactive Fog Layer */}
      <RainLayer aria-hidden="true" />

      {/* 2. Centered Cinema Stage */}
      <div
        className={`cinema-stage ${exiting ? "cinema-stage--exiting" : ""}`}
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 10,
          width: "100%",
          maxWidth: "1100px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {/* ARCHIVAL TITLE: Hidden inline by default to prevent initial hydration/font-swap flash */}
        <h1
          className="cinematic-archival-title"
          style={{
            opacity: 0,
            visibility: "hidden",
            animationFillMode: "both",
          }}
        >
          <span className="title-row" data-text="VANISHING">VANISHING</span>
          <span className="title-row" data-text="POINTS">POINTS</span>
        </h1>

        {/* CONTEMPORARY MINIMALIST CINEMATIC TRIGGER */}
        <div
          className="cinematic-trigger-wrap"
          style={{
            opacity: 0,
            pointerEvents: ready ? "auto" : "none",
          }}
        >
          <button
            type="button"
            onClick={handleEnter}
            className={`modern-cinema-trigger ${ready ? "is-ready" : ""}`}
            aria-label="Enter Investigation"
            disabled={!ready}
          >
            <span className="trigger-ray trigger-ray--l" aria-hidden="true" />
            <span className="trigger-label">{ready ? "ENTER" : "INITIALIZING"}</span>
            <span className="trigger-ray trigger-ray--r" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3. Perimeter Lens Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 15,
          pointerEvents: "none",
          boxShadow:
            "inset 0 0 0 1px rgba(255, 255, 255, 0.03), inset 0 0 180px rgba(0, 0, 0, 0.92)",
        }}
        aria-hidden="true"
      />

      {/* 4. Exit Dissolve Curtain */}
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
        .cinema-stage--exiting .cinematic-archival-title {
          visibility: visible !important;
          animation: titleGlitchExit 850ms steps(1, end) both;
        }

        .cinema-stage--exiting .cinematic-trigger-wrap {
          animation: triggerExit 260ms ease-out both;
        }

        .cinematic-archival-title {
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          align-items: center;

          font-family: "Cinzel", "Didot", "Bodoni MT", Georgia, serif;
          font-size: clamp(54px, 7.8vw, 110px);
          font-weight: 400;
          line-height: 0.93;
          letter-spacing: 0.24em;
          text-indent: 0.24em;

          background: linear-gradient(
            180deg,
            #ffffff 0%,
            #eae6dc 25%,
            #c5bfb2 58%,
            #928c80 84%,
            #686256 100%
          );
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;

          animation: cinematicTitleDissolve 4.8s cubic-bezier(0.16, 1, 0.3, 1) 0.8s both;
        }

        .title-row {
          display: block;
          position: relative;
        }

        .cinema-stage--exiting .title-row::before,
        .cinema-stage--exiting .title-row::after {
          content: attr(data-text);
          position: absolute;
          inset: 0;
          color: #d4e6e5;
          -webkit-text-fill-color: currentColor;
          pointer-events: none;
          opacity: 0;
          clip-path: inset(30% 0 48% 0);
          animation: glitchSlice 600ms steps(1, end) both;
        }

        .cinema-stage--exiting .title-row::after {
          color: #b86b71;
          clip-path: inset(65% 0 19% 0);
          animation-delay: 70ms;
        }

        .cinematic-trigger-wrap {
          margin-top: 56px;
          animation: triggerCinemaFade 3.5s cubic-bezier(0.16, 1, 0.3, 1) 2.6s both;
        }

        .modern-cinema-trigger {
          position: relative;
          cursor: pointer;
          outline: none;
          background: transparent;
          border: none;
          padding: 12px 28px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 22px;
          transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.4s ease;
        }

        .modern-cinema-trigger:disabled {
          cursor: default;
          opacity: 0.45;
        }

        .trigger-label {
          font-family: "Cinzel", Georgia, serif;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.55em;
          text-indent: 0.55em;
          text-transform: uppercase;
          color: rgba(225, 220, 208, 0.65);
          text-shadow: 0 2px 14px rgba(0, 0, 0, 0.95);
          transition: color 0.4s ease, letter-spacing 0.5s cubic-bezier(0.16, 1, 0.3, 1), text-shadow 0.4s ease;
        }

        .trigger-ray {
          display: block;
          height: 1px;
          width: 32px;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(225, 220, 208, 0.35) 50%,
            transparent 100%
          );
          transition: width 0.5s cubic-bezier(0.16, 1, 0.3, 1), background 0.4s ease;
        }

        .modern-cinema-trigger.is-ready:hover,
        .modern-cinema-trigger.is-ready:focus-visible {
          transform: translateY(-1px);
        }

        .modern-cinema-trigger.is-ready:hover .trigger-label {
          color: #ffffff;
          letter-spacing: 0.65em;
          text-shadow: 0 0 20px rgba(255, 255, 255, 0.55),
                       0 2px 10px rgba(0, 0, 0, 0.9);
        }

        .modern-cinema-trigger.is-ready:hover .trigger-ray {
          width: 52px;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.75) 50%,
            transparent 100%
          );
        }

        .modern-cinema-trigger:active {
          transform: translateY(1px);
        }

        @keyframes cinematicTitleDissolve {
          0% {
            opacity: 0;
            visibility: visible;
            filter: blur(14px) brightness(1.6);
            transform: translateY(10px) scale(0.985);
          }
          30% {
            opacity: 0.35;
            visibility: visible;
            filter: blur(8px) brightness(1.3);
          }
          65% {
            opacity: 0.75;
            visibility: visible;
            filter: blur(2px) brightness(1.1);
          }
          100% {
            opacity: 1;
            visibility: visible;
            filter: blur(0px) brightness(1)
                    drop-shadow(0 2px 4px rgba(0, 0, 0, 0.95))
                    drop-shadow(0 14px 40px rgba(0, 0, 0, 0.98))
                    drop-shadow(0 0 50px rgba(234, 230, 220, 0.12));
            transform: translateY(0) scale(1);
          }
        }

        @keyframes triggerCinemaFade {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes titleGlitchExit {
          0%, 16% { opacity: 1; transform: translateX(0); filter: none; }
          18% { opacity: .78; transform: translateX(-5px) skewX(2deg); }
          22%, 35% { opacity: 1; transform: translateX(2px); }
          37% { opacity: .55; transform: translateX(6px) skewX(-3deg); }
          41%, 52% { opacity: .9; transform: translateX(0); }
          55% { opacity: .4; transform: translateX(-3px) scaleY(.97); }
          61% { opacity: .72; transform: translateX(2px); filter: blur(1px); }
          73% { opacity: .22; transform: translateX(-1px); filter: blur(3px); }
          100% { opacity: 0; transform: scale(.99); filter: blur(5px); }
        }

        @keyframes glitchSlice {
          0%, 15%, 23%, 34%, 42%, 54%, 64%, 100% { opacity: 0; transform: translateX(0); }
          17%, 37% { opacity: .65; transform: translateX(-9px); }
          20%, 39%, 58% { opacity: .5; transform: translateX(7px); }
        }

        @keyframes triggerExit { to { opacity: 0; transform: translateY(3px); } }

        @media (prefers-reduced-motion: reduce) {
          .cinema-stage--exiting .cinematic-archival-title,
          .cinema-stage--exiting .cinematic-trigger-wrap { animation: triggerExit 180ms ease-out both; }
          .cinema-stage--exiting .title-row::before,
          .cinema-stage--exiting .title-row::after { animation: none; }
        }
      `}</style>
    </div>
  );
}
