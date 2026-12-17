"use client";

import { useState, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";
import { playTick } from "./investigatorAudio";

type Pt = { x: number; y: number };

export default function InvestigationLightTable() {
  const evidence = useGameStore((s) => s.evidence);
  const observations = useGameStore((s) => s.observations);
  const entries = Object.entries(evidence);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Pt>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const last = useRef<Pt | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [trayOpen, setTrayOpen] = useState(true);

  const groups = new Map<string, string[]>();
  entries.forEach(([id]) => {
    const prefix = id.split(/[-_]/)[0] || "GE";
    if (!groups.has(prefix)) groups.set(prefix, []);
    groups.get(prefix)!.push(id);
  });

  const cardPos = new Map<string, Pt>();
  let gx = 40;
  groups.forEach((ids) => {
    ids.forEach((id, i) => {
      cardPos.set(id, { x: gx, y: 60 + i * 96 });
    });
    gx += 272;
  });

  const threads: Array<[string, string]> = [];
  const ids = entries.map(([id]) => id);
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i].split(/[-_]/)[0];
      const b = ids[j].split(/[-_]/)[0];
      if (a && a === b) threads.push([ids[i], ids[j]]);
    }
  }

  const onMouseDown = (e: React.MouseEvent) => {
    setDragging(true);
    last.current = { x: e.clientX, y: e.clientY };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !last.current) return;
    setPan((p) => ({ x: p.x + (e.clientX - last.current!.x), y: p.y + (e.clientY - last.current!.y) }));
    last.current = { x: e.clientX, y: e.clientY };
  };
  const onMouseUp = () => {
    setDragging(false);
    last.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(1.6, Math.max(0.65, z - e.deltaY * 0.001)));
  };

  if (entries.length === 0) {
    return (
      <div style={{ position: "relative", padding: 24, minHeight: 320, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, borderRadius: 20, background: "radial-gradient(circle at 50% 50%, rgba(201,154,69,0.05), transparent 60%)" }}>
        <div style={{ fontFamily: "monospace", fontSize: 10, color: "rgba(234,228,215,0.4)", letterSpacing: "0.22em" }}>ARCHIVAL DATUM FIELD</div>
        <div style={{ fontFamily: "monospace", fontSize: 11, color: "rgba(234,228,215,0.6)" }}>0 EVIDENCE · {observations.length} OBSERVATIONS</div>
        <div style={{ width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle, rgba(232,226,213,0.06), transparent 70%)" }} />
      </div>
    );
  }

  return (
    <div style={{ position: "relative", height: 520, overflow: "hidden", borderRadius: 20, background: "#0a0c0e", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
      <div style={{ position: "absolute", top: 10, right: 10, zIndex: 3, display: "flex", gap: 8 }}>
        <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); playTick(); }} style={{ padding: "6px 12px", background: "rgba(234,228,215,0.05)", border: "none", borderRadius: 999, color: "rgba(234,228,215,0.7)", fontFamily: "monospace", fontSize: 9, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,0.25)" }}>RESET VIEW</button>
        <span style={{ fontFamily: "monospace", fontSize: 9, color: "rgba(234,228,215,0.5)", alignSelf: "center" }}>{Math.round(zoom * 100)}%</span>
      </div>

      <div
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onWheel={onWheel}
        style={{ width: "100%", height: "100%", cursor: dragging ? "grabbing" : "grab", position: "relative" }}
      >
        <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0", position: "absolute", inset: 0 }}>
          <svg aria-hidden="true" style={{ position: "absolute", inset: 0, width: 2000, height: 1200, pointerEvents: "none" }}>
            <defs>
              <pattern id="vp-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="0.6" fill="rgba(232,226,213,0.08)" />
              </pattern>
            </defs>
            <rect width="2000" height="1200" fill="url(#vp-dots)" />
            <circle cx="400" cy="300" r="160" fill="none" stroke="rgba(201,154,69,0.08)" strokeWidth="0.6" />
            <circle cx="400" cy="300" r="280" fill="none" stroke="rgba(232,226,213,0.05)" strokeWidth="0.4" strokeDasharray="2 4" />
            {threads.map(([a, b], i) => {
              const pa = cardPos.get(a)!;
              const pb = cardPos.get(b)!;
              const active = hovered === a || hovered === b;
              const mx = (pa.x + pb.x) / 2;
              const my = (pa.y + pb.y) / 2 - 60;
              return (
                <path
                  key={i}
                  d={`M ${pa.x + 110} ${pa.y + 44} C ${mx + 40} ${my}, ${mx + 180} ${my + 20}, ${pb.x + 110} ${pb.y + 44}`}
                  stroke={active ? "#c99a45" : "rgba(232,226,213,0.14)"}
                  strokeWidth={active ? 1.3 : 0.7}
                  fill="none"
                  opacity={hovered && !active ? 0.25 : 1}
                />
              );
            })}
          </svg>

          {entries.map(([id, record], index) => {
            const p = cardPos.get(id)!;
            const group = id.split(/[-_]/)[0];
            const dimmed = hovered && !threads.some(([a, b]) => (a === id || b === id) && (hovered === a || hovered === b));
            const angle = ((index % 5) - 2) * 0.75;
            return (
              <div
                key={id}
                onMouseEnter={() => setHovered(id)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  position: "absolute",
                  left: p.x,
                  top: p.y,
                  width: 220,
                  padding: 12,
                  borderRadius: 8,
                  background: "rgba(22,25,29,0.92)",
                  boxShadow: hovered === id ? "0 16px 36px rgba(0,0,0,0.45), 0 0 0 1px rgba(201,154,69,0.35)" : "0 10px 26px rgba(0,0,0,0.35)",
                  opacity: dimmed ? 0.35 : 1,
                  transform: hovered === id ? "rotate(0deg) translateY(-2px)" : `rotate(${angle}deg)`,
                  transition: "opacity 180ms, transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontFamily: "monospace", fontSize: 8, letterSpacing: "0.16em", color: "rgba(234,228,215,0.45)", marginBottom: 4 }}>{group}</div>
                <div style={{ fontFamily: "monospace", fontSize: 11, color: "#eae4d7" }}>{id}</div>
                <div style={{ fontFamily: "monospace", fontSize: 9, color: "#c99a45", marginTop: 4 }}>
                  {typeof record === "object" && record && "state" in record ? String((record as any).state ?? "RECORDED").toUpperCase() : "RECORDED"}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {trayOpen && (
        <div style={{ position: "absolute", left: 10, bottom: 10, right: 10, maxHeight: 120, overflowY: "auto", background: "rgba(10,12,14,0.82)", borderRadius: 12, padding: 10, zIndex: 3, boxShadow: "0 10px 24px rgba(0,0,0,0.35)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontFamily: "monospace", fontSize: 9, color: "#c99a45", letterSpacing: "0.18em" }}>FIELD OBSERVATIONS ({observations.length})</span>
            <button type="button" onClick={() => setTrayOpen(false)} style={{ background: "transparent", border: "none", color: "rgba(234,228,215,0.5)", cursor: "pointer", fontSize: 9, borderRadius: 999 }}>HIDE</button>
          </div>
          {observations.length === 0 ? (
            <div style={{ fontFamily: "monospace", fontSize: 10, color: "rgba(234,228,215,0.4)" }}>No field observations recorded.</div>
          ) : (
            observations.slice(0, 8).map((obs, i) => (
              <div key={i} style={{ fontFamily: "monospace", fontSize: 10, color: "rgba(234,228,215,0.7)", padding: "4px 0" }}>
                {typeof obs === "string" ? obs : typeof obs === "object" && obs && "text" in obs ? String((obs as any).text) : JSON.stringify(obs)}
              </div>
            ))
          )}
        </div>
      )}
      {!trayOpen && (
        <button type="button" onClick={() => setTrayOpen(true)} style={{ position: "absolute", left: 10, bottom: 10, padding: "6px 12px", background: "rgba(234,228,215,0.05)", border: "none", borderRadius: 999, color: "rgba(234,228,215,0.7)", fontFamily: "monospace", fontSize: 9, cursor: "pointer", zIndex: 3, boxShadow: "0 4px 12px rgba(0,0,0,0.25)" }}>SHOW OBSERVATIONS</button>
      )}
    </div>
  );
}
