"use client";

import { useEffect, useRef, useState } from "react";
import { useArchiveLifecycle, type ArchiveLifecycleStage } from "./room/ArchiveLifecycleStore";
import { vpTheme, vpGlobalStyles } from "@/components/shared/investigatorTheme";

interface ArchiveLoadingOverlayProps {
  onTransitionComplete?: () => void;
}

const STAGE_LABEL: Record<ArchiveLifecycleStage, string> = {
  "loading-assets": "CALIBRATING FIELD RECORDS",
  "initializing-renderer": "INITIALIZING REPOSITORY",
  "warming-shaders": "CALIBRATING FIELD RECORDS",
  "initializing-postprocessing": "PREPARING ARCHIVAL LIGHT",
  "validating-final-frame": "CALIBRATING FIELD RECORDS",
  ready: "ACCESS GRANTED",
  error: "RETRIEVAL INTERRUPTED",
};

const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const DEGREE_TICKS = Array.from({ length: 72 }).map((_, i) => {
  const angle = (i / 72) * Math.PI * 2 - Math.PI / 2;
  const major = i % 6 === 0;
  const r1 = major ? 100 : 102;
  const r2 = 108;
  return {
    x1: 120 + Math.cos(angle) * r1,
    y1: 120 + Math.sin(angle) * r1,
    x2: 120 + Math.cos(angle) * r2,
    y2: 120 + Math.sin(angle) * r2,
    major,
  };
});

export default function ArchiveLoadingOverlay({ onTransitionComplete }: ArchiveLoadingOverlayProps) {
  const { stage, progress, message, errorDetail } = useArchiveLifecycle();
  const [visible, setVisible] = useState(true);
  const [opacity, setOpacity] = useState(1);
  const [reduceMotion, setReduceMotion] = useState(false);
  const hasStartedFadeRef = useRef(false);

  const isReady = stage === "ready";
  const isError = stage === "error";

  if (isReady) {
    hasStartedFadeRef.current = true;
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handler);
      return () => mediaQuery.removeEventListener("change", handler);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handler);
      return () => mediaQuery.removeListener(handler);
    }
  }, []);

  useEffect(() => {
    if (!hasStartedFadeRef.current && !isReady) return;

    // Frame-synchronous fade-out once final frame is validated
    const fadeTimer = setTimeout(() => {
      setOpacity(0);
    }, 120);

    const removeTimer = setTimeout(() => {
      setVisible(false);
      onTransitionComplete?.();
    }, 520);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, [isReady, onTransitionComplete]);

  if (!visible) return null;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const displayProgress = Math.round(clampedProgress * 100);
  const statusLabel = isError ? STAGE_LABEL.error : isReady ? STAGE_LABEL.ready : STAGE_LABEL[stage];
  const progressOffset = RING_CIRCUMFERENCE * (1 - clampedProgress);
  const tipAngle = clampedProgress * Math.PI * 2 - Math.PI / 2;
  const tipX = 120 + Math.cos(tipAngle) * RING_RADIUS;
  const tipY = 120 + Math.sin(tipAngle) * RING_RADIUS;
  const showSweep = !isError && !isReady && !reduceMotion;

  return (
    <>
      <style>{vpGlobalStyles}</style>
      <div
        className="vp-root archive-loading"
        aria-label="Archive Loading Screen"
        role="status"
        aria-live="polite"
        style={{
          opacity,
          transition: reduceMotion
            ? "opacity 200ms ease"
            : "opacity 350ms cubic-bezier(0.22, 1, 0.36, 1)",
          pointerEvents: hasStartedFadeRef.current || isReady ? "none" : "all",
        }}
      >
        {/* Preserved Archive background image with slow Ken Burns drift */}
        <div className="archive-bg" aria-hidden="true" />

        {/* Feathered directional graphite vignette */}
        <div className="archive-vignette" aria-hidden="true" />

        {/* Peripheral optical arcs */}
        <svg className="archive-periphery archive-periphery--tl" viewBox="0 0 360 360" aria-hidden="true">
          <circle cx="0" cy="0" r="250" fill="none" stroke="rgba(232,226,213,0.10)" strokeWidth="0.7" />
          <circle cx="0" cy="0" r="282" fill="none" stroke="rgba(201,154,69,0.14)" strokeWidth="0.6" strokeDasharray="1 9" />
          {Array.from({ length: 36 }).map((_, i) => {
            const a = (i / 36) * (Math.PI / 2);
            const major = i % 3 === 0;
            return (
              <line
                key={i}
                x1={Math.cos(a) * 250}
                y1={Math.sin(a) * 250}
                x2={Math.cos(a) * (major ? 274 : 264)}
                y2={Math.sin(a) * (major ? 274 : 264)}
                stroke={major ? "rgba(201,154,69,0.34)" : "rgba(232,226,213,0.16)"}
                strokeWidth="0.8"
              />
            );
          })}
        </svg>

        <svg className="archive-periphery archive-periphery--br" viewBox="0 0 360 360" aria-hidden="true">
          <circle cx="360" cy="360" r="250" fill="none" stroke="rgba(232,226,213,0.09)" strokeWidth="0.7" />
          <circle cx="360" cy="360" r="282" fill="none" stroke="rgba(201,154,69,0.12)" strokeWidth="0.6" strokeDasharray="1 9" />
        </svg>

        <div className="archive-content">
          <div className="archive-copy">
            <div className="archive-micro">MERIDIAN TRUST · ARCHIVAL REPOSITORY</div>
            <h1 className="archive-title">The Archive</h1>
            <div className="archive-sub">CARREL 7-B · FIELD RECORDS</div>
            <p className="archive-copy-line">
              {isError
                ? `Access withheld · ${message}`
                : "Catalogues are being reconciled. Records are being drawn from decades of accumulated deposit."}
            </p>
            {errorDetail && (
              <div className="archive-error-detail" role="note">
                {errorDetail}
              </div>
            )}
          </div>

          <div className="archive-indicator">
            <svg className="archive-ring" viewBox="0 0 240 240" aria-hidden="true">
              <defs>
                <radialGradient id="archive-ring-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(201,154,69,0.16)" />
                  <stop offset="65%" stopColor="rgba(201,154,69,0.03)" />
                  <stop offset="100%" stopColor="rgba(201,154,69,0)" />
                </radialGradient>
              </defs>
              <circle cx="120" cy="120" r="104" fill="url(#archive-ring-glow)" />
              {DEGREE_TICKS.map((tick, i) => (
                <line
                  key={i}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tick.major ? "rgba(201,154,69,0.46)" : "rgba(232,226,213,0.20)"}
                  strokeWidth={tick.major ? 0.9 : 0.6}
                />
              ))}
              <circle
                cx="120"
                cy="120"
                r={RING_RADIUS}
                fill="none"
                stroke="rgba(232,226,213,0.16)"
                strokeWidth="0.8"
              />
              <circle
                cx="120"
                cy="120"
                r={RING_RADIUS}
                fill="none"
                stroke={isError ? "rgba(212,122,94,0.85)" : "#c99a45"}
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={progressOffset}
                transform="rotate(-90 120 120)"
                style={{
                  transition: reduceMotion
                    ? "none"
                    : "stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
              {showSweep && (
                <circle
                  className="archive-sweep"
                  cx="120"
                  cy="120"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(223,180,98,0.58)"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  strokeDasharray={`${RING_CIRCUMFERENCE * 0.08} ${RING_CIRCUMFERENCE * 0.92}`}
                />
              )}
              {!isError && (
                <circle
                  cx={tipX}
                  cy={tipY}
                  r="3"
                  fill={isReady ? "#f4ecdc" : "#dfb462"}
                  style={
                    reduceMotion
                      ? undefined
                      : { transition: "cx 320ms cubic-bezier(0.22, 1, 0.36, 1), cy 320ms cubic-bezier(0.22, 1, 0.36, 1)" }
                  }
                />
              )}
              <circle cx="120" cy="120" r="4" fill="rgba(201,154,69,0.35)" />
              <circle cx="120" cy="120" r="1.6" fill={isError ? "#d47a5e" : "#dfb462"} />
            </svg>

            <div className="archive-status">
              <div className="archive-status-label">{statusLabel}</div>
              {!isError && !isReady && <div className="archive-status-pct">{displayProgress}%</div>}
            </div>
          </div>
        </div>

        <style jsx>{`
          .archive-loading {
            position: fixed;
            inset: 0;
            overflow: hidden;
            z-index: 100000;
            background-color: #040506;
            font-family: ${vpTheme.font.ui};
            color: ${vpTheme.color.text};
          }

          .archive-bg {
            position: absolute;
            inset: -2%;
            z-index: 0;
            background-image: url("/images/archive/archiveloading.png");
            background-size: cover;
            background-position: center center;
            background-repeat: no-repeat;
            filter: brightness(0.90) contrast(1.04) saturate(0.90);
            transform-origin: 46% 52%;
            animation: archiveKenBurns 12s cubic-bezier(0.22, 0.61, 0.36, 1) both;
            will-change: transform;
          }

          .archive-vignette {
            position: absolute;
            inset: 0;
            z-index: 1;
            pointer-events: none;
            background:
              radial-gradient(
                ellipse 90% 85% at 38% 42%,
                rgba(5, 6, 7, 0) 0%,
                rgba(5, 6, 7, 0.08) 45%,
                rgba(4, 5, 6, 0.52) 78%,
                rgba(3, 4, 5, 0.86) 100%
              ),
              linear-gradient(
                90deg,
                rgba(4, 5, 6, 0.58) 0%,
                rgba(4, 5, 6, 0.10) 44%,
                rgba(4, 5, 6, 0.02) 68%
              ),
              linear-gradient(0deg, rgba(4, 5, 6, 0.52) 0%, rgba(4, 5, 6, 0) 40%);
          }

          .archive-periphery {
            position: absolute;
            width: clamp(240px, 28vw, 360px);
            height: clamp(240px, 28vw, 360px);
            z-index: 2;
            pointer-events: none;
            opacity: 0;
            animation: archivePeripheryIn 2.4s cubic-bezier(0.22, 1, 0.36, 1) 0.3s both;
          }

          .archive-periphery--tl { left: -26px; top: -26px; }
          .archive-periphery--br { right: -26px; bottom: -26px; }

          .archive-content {
            position: absolute;
            inset: 0;
            z-index: 3;
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 40px;
            padding: clamp(32px, 6vw, 96px);
            padding-bottom: clamp(44px, 8vh, 104px);
            pointer-events: none;
          }

          .archive-copy {
            max-width: min(780px, 62vw);
            text-align: left;
            animation: archiveCopyIn 1.8s cubic-bezier(0.22, 1, 0.36, 1) both;
            will-change: transform, opacity;
          }

          .archive-micro {
            font-family: ${vpTheme.font.mono};
            font-size: 10px;
            letter-spacing: 0.32em;
            text-transform: uppercase;
            color: ${vpTheme.color.amber};
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.9);
            margin-bottom: clamp(14px, 2vh, 24px);
          }

          .archive-title {
            margin: 0;
            font-family: ${vpTheme.font.editorial};
            font-size: clamp(64px, 9.2vw, 138px);
            font-weight: 300;
            line-height: 0.86;
            letter-spacing: 0.01em;
            color: #f2ebd9;
            background: linear-gradient(
              180deg,
              #fbf6e8 0%,
              #eee8d8 34%,
              #d6cfbc 68%,
              #b6af9d 100%
            );
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            filter:
              drop-shadow(0 2px 6px rgba(0, 0, 0, 0.92))
              drop-shadow(0 18px 44px rgba(0, 0, 0, 0.72));
          }

          .archive-sub {
            margin-top: clamp(16px, 2.4vh, 26px);
            font-family: ${vpTheme.font.mono};
            font-size: 10px;
            letter-spacing: 0.28em;
            text-transform: uppercase;
            color: rgba(210, 202, 188, 0.62);
          }

          .archive-copy-line {
            margin: 18px 0 0 0;
            font-size: 14px;
            line-height: 1.7;
            color: rgba(234, 228, 215, 0.72);
            max-width: 460px;
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.85);
          }

          .archive-error-detail {
            margin-top: 18px;
            padding: 12px 16px;
            border-radius: 12px;
            background: rgba(10, 12, 14, 0.62);
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
            font-family: ${vpTheme.font.mono};
            font-size: 10px;
            line-height: 1.6;
            color: rgba(210, 202, 188, 0.74);
            max-width: 520px;
            word-break: break-word;
          }

          .archive-indicator {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 16px;
            flex: 0 0 auto;
            padding-bottom: 4px;
            animation: archiveIndicatorIn 1.6s cubic-bezier(0.22, 1, 0.36, 1) 0.25s both;
            will-change: transform, opacity;
          }

          .archive-ring {
            width: clamp(184px, 19vw, 244px);
            height: auto;
            overflow: visible;
            filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.45));
          }

          .archive-status {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
            text-align: center;
            font-family: ${vpTheme.font.mono};
            text-transform: uppercase;
          }

          .archive-status-label {
            font-size: 9px;
            letter-spacing: 0.26em;
            color: rgba(234, 228, 215, 0.70);
          }

          .archive-status-pct {
            font-size: 12px;
            letter-spacing: 0.18em;
            color: ${vpTheme.color.amberBright};
          }

          .archive-loading :global(.archive-sweep) {
            transform-origin: 120px 120px;
            animation: archiveVernierSweep 9s linear infinite;
            will-change: transform;
          }

          @keyframes archiveKenBurns {
            from { transform: scale(1); }
            to { transform: scale(1.02); }
          }

          @keyframes archiveCopyIn {
            from { opacity: 0; transform: translateY(18px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @keyframes archiveIndicatorIn {
            from { opacity: 0; transform: translateY(10px) scale(0.97); }
            to { opacity: 0.98; transform: translateY(0) scale(1); }
          }

          @keyframes archivePeripheryIn {
            from { opacity: 0; }
            to { opacity: 0.72; }
          }

          @keyframes archiveVernierSweep {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }

          @media (max-width: 820px) {
            .archive-content {
              flex-direction: column;
              align-items: flex-start;
              justify-content: flex-end;
              gap: 28px;
              padding: 28px 24px 40px;
            }
            .archive-copy {
              max-width: 100%;
            }
            .archive-title {
              font-size: clamp(56px, 15vw, 92px);
            }
            .archive-indicator {
              align-items: flex-start;
            }
            .archive-ring {
              width: 148px;
            }
            .archive-status {
              align-items: flex-start;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .archive-bg { animation: none; }
            .archive-copy,
            .archive-indicator,
            .archive-periphery {
              animation-duration: 1ms !important;
              animation-delay: 0ms !important;
            }
            .archive-loading :global(.archive-sweep) {
              animation: none;
            }
          }
        `}</style>
      </div>
    </>
  );
}
