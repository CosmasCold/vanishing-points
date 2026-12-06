"use client";

import React, { useState } from "react";

interface BodieLoadingOverlayProps {
  lifecycleStage?: "loading" | "ready" | "error";
  lifecycleProgress?: number;
  lifecycleMessage?: string;
  lifecycleErrorDetail?: string | null;
  reduceMotion?: boolean;
  overlayOpacity?: number;
}

export default function BodieLoadingOverlay({
  lifecycleStage = "loading",
  lifecycleProgress = 0,
  lifecycleMessage = "Preparing Bodie Ghost Town",
  lifecycleErrorDetail = null,
  reduceMotion = false,
  overlayOpacity = 1,
}: BodieLoadingOverlayProps) {
  if (lifecycleStage === "ready" && overlayOpacity <= 0) {
    return null;
  }

  return (
    <div
      aria-label="Bodie Ghost Town Loading Screen"
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        backgroundImage: "url('/images/bodieload.png')",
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
      {/* Dark gradient overlay for text legibility */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "linear-gradient(to top, rgba(8,6,4,0.88) 0%, rgba(8,6,4,0.50) 30%, rgba(8,6,4,0.18) 60%, rgba(8,6,4,0) 100%)",
        }}
      />

      {/* Dust/haze particles (ambient desert atmosphere) */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          overflow: "hidden",
          opacity: reduceMotion ? 0.15 : 0.25,
        }}
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              width: Math.round(Math.random() * 3 + 1) + "px",
              height: Math.round(Math.random() * 3 + 1) + "px",
              background: "rgba(210, 190, 160, 0.15)",
              borderRadius: "50%",
              top: Math.round(Math.random() * 100) + "%",
              left: Math.round(Math.random() * 100) + "%",
              animationName: reduceMotion ? "none" : `bodie-dust-drift-${i % 3}`,
              animationDuration: `${4 + Math.random() * 6}s`,
              animationTimingFunction: "linear",
              animationIterationCount: "infinite",
              animationDelay: -(Math.random() * 6).toFixed(2) + "s",
              opacity: 0.1 + Math.random() * 0.2,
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
          color: "rgba(216, 207, 184, 0.85)",
          marginBottom: "18px",
          textAlign: "center",
        }}
      >
        CASE 02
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
        BODIE GHOST TOWN
      </h1>

      <div
        style={{
          fontSize: "12px",
          letterSpacing: "0.32em",
          textTransform: "uppercase",
          color: "rgba(216, 207, 184, 0.7)",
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
            The town is settling into the high desert. Records are being drawn from the Bodie field archive.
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
              "linear-gradient(90deg, transparent 0%, rgba(196, 163, 102, 0.28) 15%, rgba(196, 163, 102, 0.28) 85%, transparent 100%)",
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
                  : "linear-gradient(90deg, transparent, rgba(196, 163, 102, 0.9), transparent)",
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
                    "linear-gradient(90deg, transparent 0%, rgba(240, 232, 214, 0.25) 50%, transparent 100%)",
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
            color: "rgba(216, 207, 184, 0.6)",
          }}
        >
          <div>
            {lifecycleStage === "error"
              ? "Retrieval Interrupted"
              : lifecycleStage === "ready"
              ? "Access Granted"
              : "Preparing the Bodie Field Archive"}
          </div>
          {lifecycleStage !== "error" &&
            lifecycleStage !== "ready" && (
              <div
                style={{
                  letterSpacing: "0.18em",
                  color: "rgba(196, 163, 102, 0.8)",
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
                : "rgba(168, 154, 130, 0.85)",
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
            backgroundColor: "rgba(10, 8, 6, 0.6)",
            padding: "10px 14px",
            border: "1px solid rgba(196, 163, 102, 0.18)",
            maxWidth: "100%",
            wordBreak: "break-all",
            textAlign: "left",
          }}
        >
          {lifecycleErrorDetail}
        </div>
      )}

      {/* Dust drift animations */}
      <style jsx>{`
        @keyframes bodie-dust-drift-0 {
          0% { transform: translate(0, 0) scale(1); opacity: 0; }
          10% { opacity: 0.2; }
          90% { opacity: 0.15; }
          100% { transform: translate(30px, -40px) scale(0.6); opacity: 0; }
        }
        @keyframes bodie-dust-drift-1 {
          0% { transform: translate(0, 0) scale(1); opacity: 0; }
          10% { opacity: 0.18; }
          90% { opacity: 0.12; }
          100% { transform: translate(-20px, -50px) scale(0.5); opacity: 0; }
        }
        @keyframes bodie-dust-drift-2 {
          0% { transform: translate(0, 0) scale(1); opacity: 0; }
          10% { opacity: 0.22; }
          90% { opacity: 0.16; }
          100% { transform: translate(15px, -35px) scale(0.7); opacity: 0; }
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
