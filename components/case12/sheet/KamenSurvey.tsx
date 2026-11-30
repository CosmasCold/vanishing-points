"use client";

import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";

import React, { useMemo, useRef, useState } from "react";
import styles from "./KamenSurvey.module.css";
import {
  KAMEN_GALLERY_ITEMS,
  KAMEN_LEVEL_BBOX,
  KAMEN_PORTAL_POINTS,
  KAMEN_ROOM_ITEMS,
  KAMEN_SPOTS,
  KAMEN_SURFACE_BBOX,
  KAMEN_SURFACE_ITEMS,
  KAMEN_TUNNEL_ITEMS,
  KAMEN_UNDERGROUND_BBOX,
  KamenCategory,
  KamenSurveyItem,
  MOUNTAIN_FOOTPRINT,
  UNDERGROUND_OUTLINE,
  UTILITY_RUNS,
} from "./kamenSpatialCatalog";
import { PlayerPose, SurveyBBox } from "../../shared/survey/surveyTypes";
import { useSurveyViewport } from "../../shared/survey/useSurveyViewport";
import { SurveyCompassRose, SurveyPlayerMarker, SurveyScaleBar } from "../../shared/survey/SurveyWidgets";
import { RUNWAYS } from "../kamenLayout";

type Mode = "surface" | "underground" | "hangars" | "technical" | "levels";

const COLORS: Record<KamenCategory, string> = {
  aircraft: "#6fa88d",
  tunnel: "#7f9fb5",
  maintenance: "#b09068",
  technical: "#b5a15e",
  command: "#9b8ec4",
  personnel: "#8fa8a0",
  archive: "#c08a8a",
  surface: "#7e8f86",
  circulation: "#6b7f8f",
};

const MODE_NOTES: Record<Mode, string> = {
  surface: "Airfield datum ±0.00. Four aircraft portals cut the escarpment; runways and taxiways are integrated into the plateau, not floating on it.",
  underground: "Aircraft level ±0.00 and archive level −6.00. Solid outlines are navigable; hatched edges are rock or sealed structure.",
  hangars: "Aircraft circulation. Clear spans are 26–38 m; turning pads allow a 15.7 m airframe to pass every junction without reversing.",
  technical: "Mechanical and electrical support. Ducts, cable trays and water mains terminate at plant rooms and shafts shown here.",
  levels: "Vertical relationships. Select an elevation to isolate its floor plate; connectors show the archive incline and radar ramp.",
};

const FILTERS: Array<{ id: KamenCategory | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "aircraft", label: "Aircraft" },
  { id: "maintenance", label: "Support" },
  { id: "technical", label: "Technical" },
  { id: "personnel", label: "Personnel" },
  { id: "archive", label: "Archive" },
];

const LEVELS: Array<{ y: 0 | -6 | 18; label: string }> = [
  { y: 0, label: "±0.00 Aircraft" },
  { y: -6, label: "−6.00 Archive" },
  { y: 18, label: "+18.00 Radar" },
];

export interface KamenSurveyProps {
  onClose: () => void;
  playerPose?: PlayerPose;
  discoveredAnchors?: readonly string[];
}

export default function KamenSurvey({ onClose, playerPose, discoveredAnchors = [] }: KamenSurveyProps) {
  const [mode, setMode] = useState<Mode>("surface");
  const [filter, setFilter] = useState<KamenCategory | "all">("all");
  const [level, setLevel] = useState<0 | -6 | 18>(0);
  const [selectedId, setSelectedId] = useState<string | null>("gallery-main");
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const bbox: SurveyBBox = useMemo(() => {
    if (mode === "levels") return KAMEN_LEVEL_BBOX;
    if (mode === "surface") return KAMEN_SURFACE_BBOX;
    return KAMEN_UNDERGROUND_BBOX;
  }, [mode]);

  const {
    zoom, pan, handleMouseDown, handleMouseMove, handleMouseUp, handleWheel,
    zoomIn, zoomOut, resetView,
  } = useSurveyViewport({ bbox, minZoom: 0.7, maxZoom: 6, initialZoom: 1, containerRef });

  const vbW = bbox.width / zoom;
  const vbH = bbox.height / zoom;
  const cx = bbox.minX + bbox.width / 2 - (pan.x / 1000) * bbox.width;
  const cy = bbox.minZ + bbox.height / 2 - (pan.y / 1000) * bbox.height;

  const items = useMemo(() => {
    let base: KamenSurveyItem[];
    if (mode === "surface") {
      base = [...KAMEN_SURFACE_ITEMS, ...KAMEN_ROOM_ITEMS.filter((r) => r.category === "surface")];
    } else if (mode === "underground") {
      base = [
        ...KAMEN_GALLERY_ITEMS,
        ...KAMEN_TUNNEL_ITEMS,
        ...KAMEN_ROOM_ITEMS.filter((r) => r.category !== "surface"),
      ];
    } else if (mode === "hangars") {
      base = [
        ...KAMEN_GALLERY_ITEMS,
        ...KAMEN_TUNNEL_ITEMS,
        ...KAMEN_ROOM_ITEMS.filter((r) => r.category === "maintenance"),
      ];
    } else if (mode === "technical") {
      base = KAMEN_ROOM_ITEMS.filter((r) => r.category === "technical" || r.category === "maintenance");
    } else {
      base = KAMEN_ROOM_ITEMS.filter((r) => r.level === level);
    }
    base = base.filter((item) => !item.secret || discoveredAnchors.includes(item.investigationId ?? item.id));
    if (filter !== "all") base = base.filter((i) => i.category === filter);
    if (query.trim()) {
      const q = query.toLowerCase();
      base = base.filter((i) => `${i.name} ${i.code ?? ""} ${i.description}`.toLowerCase().includes(q));
    }
    return base;
  }, [mode, filter, level, query, discoveredAnchors]);

  const selected = selectedId ? items.find((item) => item.id === selectedId) ?? null : null;
  const playerInView =
    playerPose &&
    playerPose.x > bbox.minX && playerPose.x < bbox.maxX &&
    playerPose.z > bbox.minZ && playerPose.z < bbox.maxZ;

  const renderItem = (item: KamenSurveyItem) => {
    const isSelected = item.id === selectedId;
    const color = COLORS[item.category];
    const { x0, x1, z0, z1 } = item.rect;
    const labelFont = Math.max(4.5, Math.min(9, 220 / zoom / 12));
    return (
      <g key={item.id} onClick={() => setSelectedId(item.id)} style={{ cursor: "pointer" }}>
        <rect
          x={x0} y={z0} width={x1 - x0} height={z1 - z0}
          fill={color}
          fillOpacity={isSelected ? 0.38 : 0.16}
          stroke={color}
          strokeWidth={isSelected ? 1.6 : 0.7}
        />
        {(zoom > 1.15 || isSelected) && (
          <text
            className={styles.label}
            x={(x0 + x1) / 2} y={(z0 + z1) / 2}
            textAnchor="middle"
            fill={isSelected ? "#ffffff" : "#c2d0c7"}
            fontSize={labelFont}
          >
            {item.name}
          </text>
        )}
      </g>
    );
  };

  const expeditionSurvey = useExpeditionSurvey("case-12", playerPose, { floorLabelAt: (p) => [...KAMEN_GALLERY_ITEMS, ...KAMEN_TUNNEL_ITEMS, ...KAMEN_ROOM_ITEMS, ...KAMEN_SURFACE_ITEMS].find((item) => !item.secret && Math.abs(item.level - p.y) < 1.25 && p.x >= item.rect.x0 && p.x <= item.rect.x1 && p.z >= item.rect.z0 && p.z <= item.rect.z1)?.levelLabel, elevation: mode === "levels" ? level : undefined, underground: mode === "surface" ? false : undefined }, 3);

  return (
    <div className={styles.root} role="dialog" aria-modal="true" aria-label="Kamen-12 military infrastructure survey">
      <div className={styles.sheet}>
        {expeditionSurvey.controls}
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>Institutional Repository · Field Atlas 12</div>
            <h1 className={styles.title}>Kamen-12 <span>· Military Infrastructure Survey</span></h1>
          </div>
          <button className={styles.close} type="button" onClick={onClose}>
            Close · Esc
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.mapSide}>
            <div className={styles.toolbar}>
              {([
                ["surface", "Surface"],
                ["underground", "Underground"],
                ["hangars", "Aircraft"],
                ["technical", "Technical"],
                ["levels", "Levels"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.modeBtn} ${mode === id ? styles.modeActive : ""}`}
                  onClick={() => { setMode(id); resetView(); }}
                >
                  {label}
                </button>
              ))}
              <div className={styles.zoomGroup}>
                <button type="button" className={styles.zoomBtn} onClick={zoomOut} aria-label="Zoom out">−</button>
                <button type="button" className={styles.zoomBtn} onClick={zoomIn} aria-label="Zoom in">+</button>
                <button type="button" className={styles.zoomBtn} onClick={resetView} aria-label="Reset view">⟲</button>
              </div>
              <input
                className={styles.search}
                placeholder="Search runways, portals, rooms…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search survey"
              />
            </div>

            <div
              ref={containerRef}
              className={styles.mapWrap}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
            >
              <div className={styles.mapNote}>{MODE_NOTES[mode]}</div>
              <div className={styles.readout}>
                <div>POS <b>{playerPose ? `${playerPose.x.toFixed(1)} / ${playerPose.z.toFixed(1)}` : "—"}</b></div>
                <div>LVL <b>{playerPose ? playerPose.feetY.toFixed(1) : "—"} m</b> · ZOOM <b>{zoom.toFixed(2)}×</b></div>
                <div>ITEMS <b>{items.length}</b> · FOUND <b>{discoveredAnchors.length}/8</b></div>
              </div>

              <svg
                className={styles.svg}
                viewBox={`${cx - vbW / 2} ${cy - vbH / 2} ${vbW} ${vbH}`}
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <pattern id="ks-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1f2c27" strokeWidth="0.5" />
                  </pattern>
                  <pattern id="ks-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="4" stroke="#6d7f76" strokeWidth="0.6" />
                  </pattern>
                </defs>

                <rect x={bbox.minX} y={bbox.minZ} width={bbox.width} height={bbox.height} fill="url(#ks-grid)" opacity="0.6" />

                {mode === "surface" && (
                  <>
                    <path
                      d={`M ${MOUNTAIN_FOOTPRINT.map(([x, z]) => `${x} ${z}`).join(" L ")} L 420 30 L -420 30 Z`}
                      fill="#18221e"
                      stroke="#3d4d45"
                      strokeWidth="1.1"
                    />
                    <text className={styles.label} x={0} y={-150} textAnchor="middle" fill="#5f7569" fontSize="11" letterSpacing="4">
                      MOUNT KAMEN · LIMESTONE MASSIF
                    </text>
                    {RUNWAYS.map((r) => (
                      <g key={r.id}>
                        <rect
                          x={r.x - r.width / 2} y={r.z0} width={r.width} height={r.z1 - r.z0}
                          fill="#26312d" stroke="#6b8076" strokeWidth="1"
                        />
                        <line x1={r.x} y1={r.z0 + 10} x2={r.x} y2={r.z1 - 10} stroke="#b9c6bf" strokeWidth="0.8" strokeDasharray="6 6" />
                        <line x1={r.x - r.width / 2 + 6} y1={r.z0 + 6} x2={r.x + r.width / 2 - 6} y2={r.z0 + 6} stroke="#b9c6bf" strokeWidth="2" />
                        <line x1={r.x - r.width / 2 + 6} y1={r.z1 - 6} x2={r.x + r.width / 2 - 6} y2={r.z1 - 6} stroke="#b9c6bf" strokeWidth="2" />
                        <text className={styles.label} x={r.x} y={r.z0 - 9} textAnchor="middle" fill="#93a89d" fontSize="9">
                          {r.name.toUpperCase()}
                        </text>
                      </g>
                    ))}
                    <rect x={-280} y={-36} width={560} height={66} fill="#2a3531" stroke="#5f7168" strokeWidth="0.7" opacity="0.9" />
                    <line x1={-240} y1={40} x2={240} y2={40} stroke="#b7a86a" strokeWidth="0.8" strokeDasharray="7 5" />
                    <rect x={-250} y={142} width={132} height={100} fill="#1d2723" stroke="#4b5c53" strokeWidth="0.8" />
                    <text className={styles.label} x={-184} y={138} textAnchor="middle" fill="#8ea398" fontSize="8">
                      BARRACKS COMPOUND
                    </text>
                    <polyline points="0,340 -320,340 -320,200 -250,160" fill="none" stroke="#4d5d54" strokeWidth="3.2" />
                    <polyline points="0,340 320,340 320,210 300,170" fill="none" stroke="#4d5d54" strokeWidth="3.2" />
                    <polyline points="-260,165 -320,165" fill="none" stroke="#4d5d54" strokeWidth="3.2" />
                    {items.map(renderItem)}
                    {KAMEN_PORTAL_POINTS.map((p) => (
                      <g key={p.id} onClick={() => {
                        setMode("underground");
                        setSelectedId(`tunnel-${p.id}`);
                      }} style={{ cursor: "pointer" }}>
                        <rect
                          x={p.x - p.width / 2} y={-44} width={p.width} height={11}
                          fill={p.doorState === "closed" ? "url(#ks-hatch)" : "#3f5a4d"}
                          stroke="#9ec0ae" strokeWidth="1"
                        />
                        <text className={styles.label} x={p.x} y={-48} textAnchor="middle" fill="#cfe0d6" fontSize="7.5">
                          {p.id.toUpperCase()} · {p.doorState.toUpperCase()}
                        </text>
                      </g>
                    ))}
                  </>
                )}

                {(mode === "underground" || mode === "hangars" || mode === "technical" || mode === "levels") && (
                  <>
                    {discoveredAnchors.includes("anchor-archive") && <polygon
                      points={UNDERGROUND_OUTLINE.map(([x, z]) => `${x},${z}`).join(" ")}
                      fill="#17201c"
                      stroke="#43554b"
                      strokeWidth="1"
                      opacity="0.85"
                    />}
                    {mode === "technical" && (
                      <>
                        {UTILITY_RUNS.map((u) => (
                          <g key={u.id}>
                            <polyline
                              points={u.points.map(([x, z]) => `${x},${z}`).join(" ")}
                              fill="none"
                              stroke={u.kind === "duct" ? "#c2ad6c" : u.kind === "water" ? "#6f9cb0" : "#9aa79f"}
                              strokeWidth="1.6"
                              strokeDasharray={u.kind === "cable" ? "5 3" : undefined}
                            />
                            <text
                              className={styles.label}
                              x={u.points[0][0] + 4}
                              y={u.points[0][1] - 3}
                              fill="#b9c8bf"
                              fontSize="6.5"
                            >
                              {u.name}
                            </text>
                          </g>
                        ))}
                        {[-280, -262].map((x) => (
                          <g key={x}>
                            <circle cx={x} cy={-40} r={3.4} fill="none" stroke="#c2ad6c" strokeWidth="1.2" />
                            <text className={styles.label} x={x + 6} y={-38} fill="#c2ad6c" fontSize="6.5">SHAFT</text>
                          </g>
                        ))}
                      </>
                    )}
                    {items.map(renderItem)}
                    {mode === "hangars" && (
                      <>
                        <line x1={-208} y1={-179} x2={208} y2={-179} stroke="#e2d7ae" strokeWidth="1" strokeDasharray="12 6" />
                        {[-112, 112, 0].map((x) => (
                          <g key={x}>
                            <circle cx={x} cy={-179} r={16} fill="none" stroke="#8fb39f" strokeWidth="0.8" strokeDasharray="3 3" />
                            <text className={styles.label} x={x} y={-160} textAnchor="middle" fill="#8fb39f" fontSize="6.5">
                              30 m TURN
                            </text>
                          </g>
                        ))}
                        {[[-40, -179], [40, -179]].map(([x, z], i) => (
                          <g key={i}>
                            <rect x={x - 3.6} y={z - 7.8} width={7.2} height={15.6} fill="#2b3a33" stroke="#8fb39f" strokeWidth="0.7" />
                            <text className={styles.label} x={x + 6} y={z} fill="#9db3a8" fontSize="6">MiG-21</text>
                          </g>
                        ))}
                        {KAMEN_PORTAL_POINTS.map((p) => (
                          <g key={p.id}>
                            <rect x={p.x - p.width / 2} y={-38} width={p.width} height={8} fill="#3f5a4d" stroke="#9ec0ae" strokeWidth="0.8" />
                          </g>
                        ))}
                      </>
                    )}
                    {mode === "levels" && (
                      <>
                        {discoveredAnchors.includes("anchor-archive") && <polyline points="-125,-326 -125,-354" stroke="#c08a8a" strokeWidth="2" />}
                        {discoveredAnchors.includes("anchor-archive") && <text className={styles.label} x={-120} y={-340} fill="#d3a0a0" fontSize="6.5">ARCHIVE INCLINE −6.00</text>}
                        <polyline points="300,146 300,210" stroke="#b5a15e" strokeWidth="2" />
                        <text className={styles.label} x={306} y={176} fill="#d0bd83" fontSize="6.5">RADAR RAMP +18.00</text>
                      </>
                    )}
                    {KAMEN_SPOTS.filter((s) => s.type === "evidence" && discoveredAnchors.includes(s.id)).map((s) => (
                      <g key={s.id} onClick={() => setSelectedId(null)}>
                        <circle cx={s.x} cy={s.z} r={1.9} fill="#e0b07a" stroke="#3a2a18" strokeWidth="0.5" />
                      </g>
                    ))}
                  </>
                )}

                {mode === "surface" &&
                  KAMEN_SPOTS.filter((s) => s.type !== "evidence" || discoveredAnchors.includes(s.id)).map((s) => (
                    <g key={s.id}>
                      <circle
                        cx={s.x}
                        cy={s.z}
                        r={s.type === "lamp" ? 3 : 1.9}
                        fill={s.type === "lamp" ? "#ffcb8a" : s.type === "spawn" ? "#9fd0e0" : "#e0b07a"}
                        stroke="#0d1412"
                        strokeWidth="0.6"
                      />
                      {(s.type === "lamp" || s.type === "spawn") && (
                        <text className={styles.label} x={s.x + 5} y={s.z + 1.5} fill="#e7dcc2" fontSize="7">
                          {s.type === "lamp" ? "RETURN LAMP" : "ARRIVAL"}
                        </text>
                      )}
                    </g>
                  ))}

                {playerInView && playerPose && expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
              {expeditionSurvey.layer}
            </svg>

              <div className={styles.legend}>
                {(Object.keys(COLORS) as KamenCategory[]).map((key) => (
                  <span key={key} className={styles.legendRow}>
                    <span className={styles.swatch} style={{ background: COLORS[key] }} />
                    {key}
                  </span>
                ))}
              </div>
            </div>

            <div className={styles.footer}>
              <SurveyCompassRose />
              <SurveyScaleBar meters={100} />
              <span>
                Survey derived from built geometry · <b>Kamen-12</b> · Archive 12
              </span>
            </div>
          </div>

          <aside className={styles.side}>
            <div className={styles.levelBar}>
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`${styles.chip} ${filter === f.id ? styles.chipActive : ""}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {mode === "levels" && (
              <div className={styles.levelBar}>
                {LEVELS.filter((l) => l.y !== -6 || discoveredAnchors.includes("anchor-archive")).map((l) => (
                  <button
                    key={l.y}
                    type="button"
                    className={`${styles.chip} ${level === l.y ? styles.chipActive : ""}`}
                    onClick={() => setLevel(l.y)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            )}

            <div className={styles.selected}>
              {selected ? (
                <>
                  <div className={styles.selCode}>{selected.code ?? "STRUCTURE"} · {selected.category.toUpperCase()}</div>
                  <h2 className={styles.selName}>{selected.name}</h2>
                  <div className={styles.selMeta}>{selected.levelLabel}</div>
                  <p className={styles.selDesc}>{selected.description}</p>
                  <span className={`${styles.badge} ${selected.secret ? styles.badgeWarn : ""}`}>
                    {selected.secret ? "Restricted · fictional annex" : "Surveyed · navigable"}
                  </span>
                  {selected.investigationId && (
                    <span className={styles.badge} style={{ marginLeft: 6 }}>Investigation point</span>
                  )}
                </>
              ) : (
                <p className={styles.selDesc}>Select a structure on the sheet to read its record.</p>
              )}
            </div>

            <div className={styles.listHead}>
              <span>{mode.toUpperCase()} INVENTORY</span>
              <span>{items.length}</span>
            </div>
            <div className={styles.list}>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.listItem} ${selectedId === item.id ? styles.listActive : ""}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span className={styles.listCode}>{item.code ?? "—"}</span>
                  <span>{item.name}</span>
                  <span className={styles.listCat}>{item.category}</span>
                </button>
              ))}
              {items.length === 0 && (
                <p className={styles.selDesc} style={{ padding: "10px 8px" }}>No structures match this filter.</p>
              )}
            </div>
            <button
              type="button"
              className={styles.close}
              style={{ margin: "0 14px 14px" }}
              onClick={() => { setFilter("all"); setQuery(""); }}
            >
              Clear filters
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
