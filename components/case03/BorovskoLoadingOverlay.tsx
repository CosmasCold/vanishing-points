"use client";

import React, { useState } from "react";

interface BorovskoLoadingOverlayProps {
  lifecycleStage?: "loading" | "ready" | "error";
  lifecycleProgress?: number;
  lifecycleMessage?: string;
  lifecycleErrorDetail?: string | null;
  reduceMotion?: boolean;
  overlayOpacity?: number;
}

export default function BorovskoLoadingOverlay({
  lifecycleStage = "loading",
  lifecycleProgress = 0,
  lifecycleMessage = "Preparing the Borovsko Reservoir",
  lifecycleErrorDetail = null,
  reduceMotion = false,
  overlayOpacity = 1,
}: BorovskoLoadingOverlayProps) {
  if (lifecycleStage === "ready" && overlayOpacity <= 0) {
    return null;
  }

  return (
    <div
      aria-label="Borovsko Bridge Loading Screen"
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        backgroundImage: "url('/images/borovskoloading.png')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "fixed",
        zIndex: 100000,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: overlayOpacity,
        transition: reduceMotion
          ? "opacity 200ms ease"
          : "opacity 450ms cubic-bezier(0.4, 0, 0.2, 1)",
        pointerEvents: lifecycleStage === "ready" ? "none" : "all",
      }}
    >
      {/* Cold mist gradient overlay for text legibility */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "linear-gradient(to top, rgba(6,18,22,0.90) 0%, rgba(6,18,22,0.55) 30%, rgba(6,18,22,0.22) 60%, rgba(6,18,22,0) 100%)",
        }}
      />

      {/* Atmospheric mist/fog wisps (cold reservoir atmosphere) */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          overflow: "hidden",
          opacity: reduceMotion ? 0.12 : 0.22,
        }}
      >
        {Array.from({ length: 14 }).map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              width: Math.round(Math.random() * 60 + 30) + "px",
              height: Math.round(Math.random() * 2 + 1) + "px",
              background:
                "rgba(180, 200, 210, 0.09)",
              borderRadius: "50%",
              top: Math.round(Math.random() * 100) + "%",
              left: Math.round(Math.random() * 100) + "%",
              animationName: reduceMotion ? "none" : `borovsko-mist-drift-${i % 3}`,
              animationDuration: `${6 + Math.random() * 8}s`,
              animationTimingFunction: "linear",
              animationIterationCount: "infinite",
              animationDelay: -(Math.random() * 8).toFixed(2) + "s",
              opacity: 0.08 + Math.random() * 0.14,
              filter: "blur(2px)",
            }}
          />
        ))}
      </div>

      {/* Institutional identity */}
      <div
        style={{
          fontSize: "11px",
          letterSpacing: "0.42em",
          textTransform: "uppercase",
          color: "rgba(180, 200, 210, 0.85)",
          marginBottom: "18px",
          textAlign: "center",
        }}
      >
        CASE 03
      </div>

      <h1
        style={{
          fontSize: "clamp(28px, 4vw, 42px)",
          fontWeight: 400,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          margin: "0 0 14px 0",
          color: "#e8f0f2",
          textShadow: "0 18px 60px rgba(120, 160, 180, 0.15)",
        }}
      >
        BOROVSKO RESERVOIR
      </h1>

      <div
        style={{
          fontSize: "12px",
          letterSpacing: "0.32em",
          textTransform: "uppercase",
          color: "rgba(180, 200, 210, 0.7)",
          marginBottom: "42px",
          maxWidth: "420px",
          minHeight: "54px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {lifecycleStage === "error" ? (
          <span style={{ color: "#f87171", fontStyle: "normal" }}>
            Access withheld · {lifecycleMessage}
          </span>
        ) : (
          <span>
            The mist is settling over the dam. Records are being drawn from the Borovsko field archive.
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
            background:
              "linear-gradient(90deg, transparent 0%, rgba(150, 190, 200, 0.30) 15%, rgba(150, 190, 200, 0.30) 85%, transparent 100%)",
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
              width:
                lifecycleStage === "error"
                  ? "100%"
                  : `${lifecycleProgress * 100}%`,
              background:
                lifecycleStage === "error"
                  ? "linear-gradient(90deg, transparent, rgba(179, 48, 48, 0.9), transparent)"
                  : "linear-gradient(90deg, transparent, rgba(150, 190, 200, 0.9), transparent)",
              transition: reduceMotion
                ? "none"
                : "width 320ms cubic-bezier(0.25, 0.8, 0.25, 1)",
              filter: "blur(0px)",
            }}
          />
          {lifecycleStage !== "error" &&
            !reduceMotion &&
            lifecycleProgress < 0.99 && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "-1px",
                  bottom: "-1px",
                  width: "38%",
                  background:
                    "linear-gradient(90deg, transparent 0%, rgba(220, 235, 240, 0.22) 50%, transparent 100%)",
                  animation: "archivetrace 2.8s ease-in-out infinite",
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
            color: "rgba(180, 200, 210, 0.6)",
          }}
        >
          <div>
            {lifecycleStage === "error"
              ? "Retrieval Interrupted"
              : lifecycleStage === "ready"
              ? "Access Granted"
              : "Preparing the Borovsko Field Archive"}
          </div>
          {lifecycleStage !== "error" &&
            lifecycleStage !== "ready" && (
              <div
                style={{
                  letterSpacing: "0.18em",
                  color: "rgba(150, 190, 200, 0.8)",
                }}
              >
                {Math.round(lifecycleProgress * 100)}
              </div>
            )}
        </div>

        <div
          style={{
            fontSize: "12px",
            fontStyle: "italic",
            color:
              lifecycleStage === "error"
                ? "rgba(248, 113, 113, 0.9)"
                : "rgba(160, 180, 190, 0.85)",
            minHeight: "18px",
            textAlign: "center",
            maxWidth: "380px",
          }}
        >
          {lifecycleStage === "error"
            ? lifecycleErrorDetail
            : lifecycleMessage}
        </div>
      </div>

      {lifecycleErrorDetail && (
        <div
          style={{
            marginTop: "18px",
            fontSize: "10px",
            fontFamily:
              "ui-monospace, SFMono-Regular, Menlo, monospace",
            color: "rgba(156, 163, 175, 0.9)",
            backgroundColor: "rgba(6, 12, 14, 0.6)",
            padding: "10px 14px",
            border: "1px solid rgba(150, 190, 200, 0.18)",
            maxWidth: "100%",
            wordBreak: "break-all",
            textAlign: "left",
          }}
        >
          {lifecycleErrorDetail}
        </div>
      )}

      {/* Mist drift animations */}
      <style jsx>{`
        @keyframes borovsko-mist-drift-0 {
          0% { transform: translate(0, 0) scaleX(1); opacity: 0; }
          10% { opacity: 0.12; }
          90% { opacity: 0.08; }
          100% { transform: translate(40px, -30px) scaleX(1.4); opacity: 0; }
        }
        @keyframes borovsko-mist-drift-1 {
          0% { transform: translate(0, 0) scaleX(1); opacity: 0; }
          10% { opacity: 0.10; }
          90% { opacity: 0.06; }
          100% { transform: translate(-30px, -25px) scaleX(0.8); opacity: 0; }
        }
        @keyframes borovsko-mist-drift-2 {
          0% { transform: translate(0, 0) scaleX(1); opacity: 0; }
          10% { opacity: 0.14; }
          90% { opacity: 0.10; }
          100% { transform: translate(20px, -35px) scaleX(1.2); opacity: 0; }
        }
        @keyframes archivetrace {
          0% { transform: translateX(-120%); }
          70% { transform: translateX(220%); }
          100% { transform: translateX(220%); }
        }
      `}</style>
    </div>
  );
}
