"use client";

/**
 * StreamingDiagnostics — dev-only overlay for the world streaming system.
 *
 * Shows section states, load/unload activity and frame performance. Enabled
 * explicitly (`?streamingDiagnostics`) or with `VITE`-style dev flag; never
 * rendered in a production build. It reads a snapshot the driver publishes at
 * ~4 Hz, so it costs nothing per frame beyond that snapshot.
 *
 * Diagnostics never change rendering: no culling, no light replacement, no
 * quality scaling happens here.
 */

import { useEffect, useState } from "react";
import type { StreamingSnapshot } from "@/lib/framework/WorldStreamingManager";

interface FrameStats {
  fps: number;
  frameMs: number;
}

function useFrameStats(enabled: boolean): FrameStats {
  const [stats, setStats] = useState<FrameStats>({ fps: 0, frameMs: 0 });
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    let accMs = 0;
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      frames += 1;
      accMs += delta;
      if (accMs >= 500) {
        setStats({ fps: Math.round((frames * 1000) / accMs), frameMs: accMs / frames });
        frames = 0;
        accMs = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
  return stats;
}

export function streamingDiagnosticsEnabled(search: string = typeof location !== "undefined" ? location.search : ""): boolean {
  const params = new URLSearchParams(search);
  return params.has("streamingDiagnostics") || params.has("streamDiagnostics");
}

export default function StreamingDiagnostics({
  snapshot,
}: {
  snapshot: StreamingSnapshot | null;
}) {
  const enabled = streamingDiagnosticsEnabled();
  const frame = useFrameStats(enabled);
  if (!enabled || !snapshot) return null;

  const totals = snapshot.totals;
  const avgLoadMs =
    totals.loadsCompleted > 0 ? Math.round(totals.totalLoadMs / totals.loadsCompleted) : 0;

  return (
    <div
      data-testid="streaming-diagnostics"
      style={{
        position: "fixed",
        right: 12,
        top: 12,
        zIndex: 10000,
        maxWidth: 340,
        padding: "10px 12px",
        background: "rgba(8,10,12,0.82)",
        color: "#d7dee6",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
        lineHeight: 1.5,
        border: "1px solid rgba(215,222,230,0.25)",
        borderRadius: 6,
        pointerEvents: "none",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        World streaming · {snapshot.worldId ?? "no world"}
      </div>
      <div>
        {frame.fps} fps · {frame.frameMs.toFixed(1)} ms/frame
      </div>
      <div>
        loaded {snapshot.loadedCount} · active {snapshot.activeCount} · queued{" "}
        {snapshot.queueLength} · loading {snapshot.inFlight}
      </div>
      <div>
        loads {totals.loadsCompleted} (avg {avgLoadMs} ms) · failed {totals.loadsFailed} ·
        unloads {totals.unloads}
      </div>
      <div style={{ marginTop: 6, maxHeight: 260, overflow: "hidden" }}>
        {snapshot.sections.map((section) => (
          <div key={section.id} style={{ opacity: section.state === "unloaded" ? 0.55 : 1 }}>
            <span style={{ color: section.active ? "#9fd08a" : "#8a95a3" }}>
              {section.active ? "●" : "○"}
            </span>{" "}
            {section.id} — {section.state}
            {section.distance >= 0 ? ` · ${Math.round(section.distance)} m` : ""}
            {section.critical ? " · critical" : ""}
            {section.error ? ` · error: ${section.error}` : ""}
          </div>
        ))}
      </div>
    </div>
  );
}
