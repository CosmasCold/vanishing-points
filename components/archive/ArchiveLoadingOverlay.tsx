"use client";

import React, { useEffect, useState } from "react";
import { useArchiveLifecycle } from "./room/ArchiveLifecycleStore";

interface ArchiveLoadingOverlayProps {
  onTransitionComplete?: () => void;
}

export default function ArchiveLoadingOverlay({ onTransitionComplete }: ArchiveLoadingOverlayProps) {
  const { stage, progress, message, errorDetail } = useArchiveLifecycle();
  const [visible, setVisible] = useState(true);
  const [opacity, setOpacity] = useState(1);
  const [reduceMotion, setReduceMotion] = useState(false);
  const hasStartedFadeRef = React.useRef(false);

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
    }, 150);

    const removeTimer = setTimeout(() => {
      setVisible(false);
      onTransitionComplete?.();
    }, 650);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, [isReady, onTransitionComplete]);

  if (!visible) return null;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const displayProgress = Math.round(clampedProgress * 100);

  return (
    <div
      aria-label="Archive Loading Screen"
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        // Background image – edge‑to‑edge cover with subtle dark overlay
        backgroundImage: `url("/images/archive/archiveloading.png")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        // A semi‑transparent dark overlay to keep text legible
        backgroundColor: "rgba(0,0,0,0.35)",
        backgroundBlendMode: "overlay",
        zIndex: 100000,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity,
        transition: reduceMotion ? "opacity 200ms ease" : "opacity 450ms cubic-bezier(0.4, 0, 0.2, 1)",
        pointerEvents: (hasStartedFadeRef.current || isReady) ? "none" : "all",
        overflow: "hidden",
      }}
    >
      {/* Subtle film grain */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255, 248, 230, 0.012) 0px, rgba(255, 248, 230, 0.012) 1px, transparent 1px, transparent 2px)",
          opacity: reduceMotion ? 0.25 : 0.4,
          mixBlendMode: "soft-light",
          pointerEvents: "none",
          animation: reduceMotion ? "none" : "archive-grain-drift 18s linear infinite",
        }}
      />

      {/* Content */}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          maxWidth: "560px",
          padding: "40px 32px",
          textAlign: "center",
          color: "#d8cfb8",
          fontFamily: "Cormorant Garamond, Cormorant, Georgia, 'Times New Roman', serif",
          zIndex: 1,
        }}
      >
        <div
          style={{
            fontSize: "11px",
            letterSpacing: "0.42em",
            textTransform: "uppercase",
            color: "rgba(196, 163, 102, 0.9)",
            marginBottom: "18px",
          }}
        >
          Institutional Repository
        </div>

        <h1
          style={{
            fontSize: "clamp(28px, 4vw, 42px)",
            fontWeight: 400,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            margin: "0 0 14px 0",
            color: "#f5efe2",
            textShadow: "0 18px 60px rgba(196, 163, 102, 0.12)",
          }}
        >
          GREATER ARCHIVE
        </h1>

        <div
          style={{
            fontSize: "12px",
            letterSpacing: "0.32em",
            textTransform: "uppercase",
            color: "rgba(216, 207, 184, 0.7)",
            marginBottom: "42px",
          }}
        >
          CARREL 7-B
        </div>

        <div
          style={{
            fontSize: "14px",
            lineHeight: 1.9,
            fontStyle: "italic",
            color: "rgba(216, 207, 184, 0.82)",
            maxWidth: "420px",
            marginBottom: "38px",
            minHeight: "54px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isError ? (
            <span style={{ color: "#f87171", fontStyle: "normal" }}>
              Access withheld · {message}
            </span>
          ) : (
            <span>
              Catalogues are being reconciled. Records are being drawn from decades of accumulated deposit.
            </span>
          )}
        </div>

        {/* Integrated loading indicator */}
        <div
          style={{
            width: "320px",
            maxWidth: "80vw",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "14px",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "1px",
              background: "linear-gradient(90deg, transparent 0%, rgba(196, 163, 102, 0.28) 15%, rgba(196, 163, 102, 0.28) 85%, transparent 100%)",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: isError ? "100%" : `${clampedProgress * 100}%`,
                background: isError
                  ? "linear-gradient(90deg, transparent, rgba(179, 48, 48, 0.9), transparent)"
                  : "linear-gradient(90deg, transparent, rgba(196, 163, 102, 0.9), transparent)",
                transition: reduceMotion ? "none" : "width 320ms cubic-bezier(0.25, 0.8, 0.25, 1)",
                filter: "blur(0px)",
              }}
            />
            {!isError && !reduceMotion && clampedProgress < 0.99 && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "-1px",
                  bottom: "-1px",
                  width: "38%",
                  background:
                    "linear-gradient(90deg, transparent 0%, rgba(240, 232, 214, 0.25) 50%, transparent 100%)",
                  animation: "archive-trace 2.8s ease-in-out infinite",
                  mixBlendMode: "screen",
                }}
              />
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "6px",
              fontSize: "11px",
              letterSpacing: "0.26em",
              textTransform: "uppercase",
              color: "rgba(216, 207, 184, 0.6)",
            }}
          >
            <div>
              {isError ? "Retrieval Interrupted" : isReady ? "Access Granted" : "Preparing the Catalogue"}
            </div>
            {!isError && !isReady && (
              <div style={{ letterSpacing: "0.18em", color: "rgba(196, 163, 102, 0.8)" }}>
                {displayProgress}%
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: "12px",
              fontStyle: "italic",
              color: isError ? "rgba(248, 113, 113, 0.9)" : "rgba(168, 154, 130, 0.85)",
              minHeight: "18px",
              textAlign: "center",
              maxWidth: "380px",
            }}
          >
            {isError ? message : message}
          </div>
        </div>

        {errorDetail && (
          <div
            style={{
              marginTop: "18px",
              fontSize: "10px",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              color: "rgba(156, 163, 175, 0.9)",
              backgroundColor: "rgba(10, 8, 6, 0.6)",
              padding: "10px 14px",
              border: "1px solid rgba(196, 163, 102, 0.18)",
              maxWidth: "100%",
              wordBreak: "break-all",
              textAlign: "left",
            }}
          >
            {errorDetail}
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes archive-grain-drift {
          0% {
            background-position: 0 0, 0 0;
          }
          100% {
            background-position: 0 120px, 40px 80px;
          }
        }
        @keyframes archive-trace {
          0% {
            transform: translateX(-120%);
          }
          70% {
            transform: translateX(220%);
          }
          100% {
            transform: translateX(220%);
          }
        }
      `}</style>
    </div>
  );
}
