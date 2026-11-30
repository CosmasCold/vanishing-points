"use client";

import { catalogSurveyFloorLabel } from "@/lib/expedition/surveyMapping";
import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./VoronSiteSurvey.module.css";
import {
  Point,
  SurveyBBox,
  PlayerPose,
  CatalogBuilding,
  BuildingFloorPlan,
  UndergroundGallery,
  CirculationRoute,
  InvestigationSpot,
} from "../../shared/survey/surveyTypes";
import { useSurveyViewport } from "../../shared/survey/useSurveyViewport";
import { SurveyCompassRose, SurveyScaleBar, SurveyPlayerMarker } from "../../shared/survey/SurveyWidgets";
import {
  VORON_MAP_BBOX,
  VORON_UNDERGROUND_BBOX,
  VORON_SITE_BOUNDARY,
  VORON_TOPO_CONTOURS,
  VORON_BUILDINGS_CATALOG,
  VORON_CIRCULATION_ROUTES,
  VORON_UNDERGROUND_GALLERIES,
  VORON_INVESTIGATION_POINTS,
  VORON_BUILDING_BY_ID,
  VORON_GALLERY_BY_ID,
  VORON_ROUTE_BY_ID,
  VORON_SPOT_BY_ID,
  VORON_RADAR_FEATURES,
  RADAR_FEATURE_BY_ID,
  RadarFeature,
} from "./voronSpatialCatalog";
import {
  VORON_ARRAYS,
  VORON_GALLERY,
  VORON_FENCE_LINES,
  VORON_ARRAY_FENCE,
  VORON_UNDERGROUND,
  VORON_SUBSTATION,
  rectX0,
  rectX1,
  rectZ0,
  rectZ1,
} from "../voronLayout";

export interface VoronSiteSurveyProps {
  onClose: () => void;
  playerPose?: PlayerPose;
  exploredBuildings?: readonly string[];
  discoveredAnchors?: readonly string[];
  initialMode?: SurveyMode;
  initialBuildingId?: string;
}

type SurveyMode = "overview" | "floorplan" | "underground" | "radar";
type LayerFilter = "all" | "technical" | "command" | "residential" | "utility" | "security" | "accessible";

const MODE_LABEL: Record<SurveyMode, string> = {
  overview: "🗺 Surface Overview",
  floorplan: "🏛 Building Plans",
  underground: "⛏ Underground B1–B3",
  radar: "📡 Radar Engineering",
};

export default function VoronSiteSurvey({
  onClose,
  playerPose = { x: 0, y: 1.7, z: 238, feetY: 0, yaw: 0, currentFloor: "Checkpoint Approach" },
  exploredBuildings = [],
  discoveredAnchors = [],
  initialMode = "overview",
  initialBuildingId = "receiver-r1",
}: VoronSiteSurveyProps) {
  const [mode, setMode] = useState<SurveyMode>(initialMode);
  const [activeLayer, setActiveLayer] = useState<LayerFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(initialBuildingId);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(initialBuildingId);
  const [floorIdx, setFloorIdx] = useState(0);
  const [undergroundLevel, setUndergroundLevel] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [hover, setHover] = useState<{ title: string; meta?: string; cyrillic?: string; x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const archiveUnsealed =
    discoveredAnchors.includes("anchor-archive-dossier") ||
    discoveredAnchors.includes("anchor-transmission-record") ||
    discoveredAnchors.includes("anchor-investigation-table");

  const activeBBox: SurveyBBox = useMemo(() => {
    if (mode === "underground") return VORON_UNDERGROUND_BBOX;
    if (mode === "floorplan") {
      const b = VORON_BUILDING_BY_ID[selectedBuildingId];
      if (b) {
        const pad = Math.max(b.width, b.depth) * 0.3 + 5;
        return {
          minX: b.centroid[0] - b.width / 2 - pad,
          maxX: b.centroid[0] + b.width / 2 + pad,
          minZ: b.centroid[1] - b.depth / 2 - pad,
          maxZ: b.centroid[1] + b.depth / 2 + pad,
          width: b.width + pad * 2,
          height: b.depth + pad * 2,
        };
      }
    }
    if (mode === "radar") {
      return { minX: -200, maxX: 280, minZ: -190, maxZ: -120, width: 480, height: 70 };
    }
    return VORON_MAP_BBOX;
  }, [mode, selectedBuildingId]);

  const { zoom, pan, isDragging, handleMouseDown, handleMouseMove, handleMouseUp, handleWheel, zoomIn, zoomOut, resetView, centerOn } =
    useSurveyViewport({
      bbox: activeBBox,
      minZoom: 0.6,
      maxZoom: 6,
      initialZoom: mode === "overview" ? 1 : 1.4,
      containerRef,
    });

  const building: CatalogBuilding | null = selectedId ? VORON_BUILDING_BY_ID[selectedId] ?? null : null;
  const gallery: UndergroundGallery | null = !building && selectedId ? VORON_GALLERY_BY_ID[selectedId] ?? null : null;
  const route: CirculationRoute | null = !building && !gallery && selectedId ? VORON_ROUTE_BY_ID[selectedId] ?? null : null;
  const spot: InvestigationSpot | null = !building && !gallery && !route && selectedId ? VORON_SPOT_BY_ID[selectedId] ?? null : null;
  const feature: RadarFeature | null = !building && !gallery && !route && !spot && selectedId ? RADAR_FEATURE_BY_ID[selectedId] ?? null : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VORON_BUILDINGS_CATALOG.filter((b) => {
      if (!q) return true;
      return (
        b.id.includes(q) ||
        b.numberLabel.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        (b.cyrillicName ?? "").toLowerCase().includes(q)
      );
    });
  }, [search]);

  const current = VORON_BUILDING_BY_ID[selectedBuildingId] ?? VORON_BUILDINGS_CATALOG[0];
  const floorPlan: BuildingFloorPlan | null = current.floorPlans?.[floorIdx] ?? current.floorPlans?.[0] ?? null;

  const inspectedFloors = useMemo(
    () => VORON_BUILDINGS_CATALOG.filter((b) => (b.floorPlans?.length ?? 0) > 0),
    [],
  );

  const selectFloorPlan = useCallback((id: string) => {
    setSelectedBuildingId(id);
    setSelectedId(id);
    setFloorIdx(0);
    setMode("floorplan");
    setTimeout(resetView, 0);
  }, [resetView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyM" || e.code === "Escape") {
        if (selectedId && mode === "overview") setSelectedId(null);
        else if (mode !== "overview") {
          setMode("overview");
          resetView();
        } else onClose();
      } else if (e.code === "Equal" || e.code === "NumpadAdd") zoomIn();
      else if (e.code === "Minus" || e.code === "NumpadSubtract") zoomOut();
      else if (e.code === "Digit0" || e.code === "Numpad0") resetView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, mode, onClose, zoomIn, zoomOut, resetView]);

  const viewBoxStr = `${activeBBox.minX} ${activeBBox.minZ} ${activeBBox.width} ${activeBBox.height}`;

  const categoryColor = (b: CatalogBuilding) => {
    switch (b.category) {
      case "industrial":
        return { fill: "#2a2620", stroke: "#b07a3e" };
      case "residential":
        return { fill: "#2a2523", stroke: "#b5755a" };
      case "infrastructure":
        return { fill: "#212a26", stroke: "#5f9c86" };
      default:
        return { fill: "#242c30", stroke: "#7f9aa8" };
    }
  };

  const expeditionSurvey = useExpeditionSurvey("case-14", playerPose, { floorLabelAt: (p) => catalogSurveyFloorLabel(p, VORON_BUILDINGS_CATALOG, VORON_UNDERGROUND_GALLERIES), elevation: mode === "floorplan" ? floorPlan?.elevationMsl : mode === "underground" ? VORON_UNDERGROUND.find((l) => l.id === undergroundLevel)?.depth : undefined, underground: mode === "underground" ? true : mode === "overview" || mode === "radar" ? false : undefined }, 2);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Voron-2 military facility survey"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.sheet} ref={containerRef}>
        {expeditionSurvey.controls}
        <header className={styles.header}>
          <div className={styles.metaBlock}>
            <span className={styles.badge}>CASE 14 · ARCHIVAL FIELD DOSSIER · WESTERN RESERVATION</span>
            <h1 className={styles.title}>
              VORON-2: MILITARY FACILITY SURVEY
              <span className={styles.cyrillicTitle}>ВОРОН-2 · ТОПОГРАФИЧЕСКИЙ ПЛАН И ИНЖЕНЕРНЫЙ РАЗРЕЗ</span>
            </h1>
            <p className={styles.subtitle}>
              OVER-THE-HORIZON RECEIVING INSTALLATION · 51°18′N 30°04′E · DATUM ±0.00 m · SURVEYED 1989 / 2019
            </p>
          </div>
          <div className={styles.toolbar}>
            <nav className={styles.modeTabs} aria-label="Survey modes">
              {(Object.keys(MODE_LABEL) as SurveyMode[]).map((m) => (
                <button
                  key={m}
                  className={`${styles.modeTab} ${mode === m ? styles.modeTabActive : ""}`}
                  onClick={() => {
                    setMode(m);
                    resetView();
                  }}
                >
                  {MODE_LABEL[m]}
                </button>
              ))}
            </nav>
            {mode === "overview" && (
              <div className={styles.layerFilters} aria-label="Layer filters">
                {(["all", "technical", "command", "residential", "utility", "security", "accessible"] as LayerFilter[]).map((l) => (
                  <button
                    key={l}
                    className={`${styles.filterBtn} ${activeLayer === l ? styles.filterBtnActive : ""}`}
                    onClick={() => setActiveLayer(l)}
                  >
                    {l === "all" ? "All" : l[0].toUpperCase() + l.slice(1)}
                  </button>
                ))}
              </div>
            )}
            <div className={styles.searchBox}>
              <span className={styles.searchIcon}>🔍</span>
              <input
                className={styles.searchInput}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find structure or number…"
                aria-label="Search structures by name or number"
              />
            </div>
            <button
              className={styles.locateBtn}
              onClick={() => {
                centerOn(playerPose.x, playerPose.z);
              }}
              title="Locate investigator"
            >
              📍 Locate Investigator
            </button>
            <div className={styles.zoomGroup}>
              <button className={styles.zoomBtn} onClick={zoomIn} title="Zoom in (+)">+</button>
              <button className={styles.zoomBtn} onClick={zoomOut} title="Zoom out (−)">−</button>
              <button className={styles.zoomBtn} onClick={resetView} title="Reset view (0)">Fit</button>
            </div>
            <button className={styles.closeBtn} onClick={onClose} title="Close survey (M / Esc)">
              Close · Esc
            </button>
          </div>
        </header>

        {mode === "floorplan" && (
          <div className={styles.subHeader}>
            <div className={styles.breadcrumb}>
              <button className={styles.breadcrumbBtn} onClick={() => setMode("overview")}>← Surface overview</button>
              <span>/</span>
              <strong>{current.title}</strong>
              <span className={styles.cyrillicTitle}>{current.cyrillicName}</span>
            </div>
            <div className={styles.floorSelector}>
              <span className={styles.floorLabel}>STRUCTURE:</span>
              <select
                value={selectedBuildingId}
                onChange={(e) => {
                  setSelectedBuildingId(e.target.value);
                  setFloorIdx(0);
                  setSelectedId(e.target.value);
                }}
                className={styles.select}
              >
                {inspectedFloors.map((b) => (
                  <option key={b.id} value={b.id}>{b.numberLabel} · {b.title}</option>
                ))}
              </select>
            </div>
            {current.floorPlans && current.floorPlans.length > 1 && (
              <div className={styles.floorSelector}>
                <span className={styles.floorLabel}>LEVEL:</span>
                {current.floorPlans.map((fp, i) => (
                  <button
                    key={`${fp.floorNumber}`}
                    className={`${styles.floorBtn} ${floorIdx === i ? styles.floorBtnActive : ""}`}
                    onClick={() => setFloorIdx(i)}
                  >
                    {fp.floorLabel}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === "underground" && (
          <div className={styles.subHeader}>
            <div className={styles.breadcrumb}>
              <button className={styles.breadcrumbBtn} onClick={() => setMode("overview")}>← Surface overview</button>
              <span>/</span>
              <strong>Protected technical and command complex</strong>
              <span className={styles.cyrillicTitle}>Защищённый комплекс Б1–Б3</span>
            </div>
            <div className={styles.floorSelector}>
              <span className={styles.floorLabel}>HORIZON:</span>
              {[{ id: "all", label: "Composite" }, ...VORON_UNDERGROUND.map((l) => ({ id: l.id, label: l.label }))].map((l) => (
                <button
                  key={l.id}
                  className={`${styles.floorBtn} ${undergroundLevel === l.id ? styles.floorBtnActive : ""}`}
                  onClick={() => setUndergroundLevel(l.id)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.body}>
          <div
            className={`${styles.mapViewport} ${isDragging ? styles.mapViewportGrabbing : ""}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          >
            <svg
              viewBox={viewBoxStr}
              className={styles.mapSvg}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "center center",
                transition: isDragging ? "none" : "transform 0.12s ease-out",
              }}
            >
              <defs>
                <pattern id="voronGrid25" width="25" height="25" patternUnits="userSpaceOnUse">
                  <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#1b2b28" strokeWidth="0.3" strokeDasharray="1 3" />
                </pattern>
                <pattern id="voronForest" width="9" height="9" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="0.7" fill="#243026" />
                  <circle cx="6.5" cy="6" r="0.55" fill="#1f2a22" />
                </pattern>
                <pattern id="voronSecret" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#b4443c" strokeWidth="1" />
                </pattern>
                <pattern id="voronBund" width="7" height="7" patternUnits="userSpaceOnUse">
                  <path d="M0 7 L7 0" stroke="#3d5a4c" strokeWidth="0.6" />
                </pattern>
                <filter id="voronGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.6" floodColor="#7fd4bc" floodOpacity="0.8" />
                </filter>
                <filter id="voronAmber" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.6" floodColor="#ffb15c" floodOpacity="0.85" />
                </filter>
                <marker id="voronArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 z" fill="#8fb8ab" />
                </marker>
              </defs>

              {/* ---------------- OVERVIEW ---------------- */}
              {mode === "overview" && (
                <>
                  <rect x="-215" y="-205" width="500" height="463" fill="#0a1110" />
                  <rect x="-215" y="-205" width="500" height="463" fill="url(#voronGrid25)" />
                  <rect x="-215" y="-205" width="500" height="463" fill="url(#voronForest)" opacity="0.65" />
                  <polygon
                    points={VORON_SITE_BOUNDARY.map((p) => p.join(",")).join(" ")}
                    fill="#0e1815"
                    stroke="#2c4038"
                    strokeWidth="0.9"
                  />
                  {VORON_TOPO_CONTOURS.map((c) => (
                    <g key={c.elevation} pointerEvents="none">
                      {c.paths.map((d, i) => (
                        <path key={i} d={d} fill="none" stroke="#33504a" strokeWidth="0.5" strokeDasharray="2 2" />
                      ))}
                    </g>
                  ))}

                  {/* Roads */}
                  <g id="voron-overview-roads">
                    {VORON_CIRCULATION_ROUTES.filter((r) => r.type === "road" || r.type === "path").map((r) => {
                      const isSel = selectedId === r.id;
                      return (
                        <line
                          key={r.id}
                          x1={r.from[0]}
                          y1={r.from[1]}
                          x2={r.to[0]}
                          y2={r.to[1]}
                          stroke={isSel ? "#ffffff" : r.type === "path" ? "#4d4436" : "#465250"}
                          strokeWidth={isSel ? r.width * 1.15 : r.width}
                          strokeLinecap="square"
                          opacity={0.9}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(r.id);
                          }}
                          cursor="pointer"
                        />
                      );
                    })}
                  </g>

                  {/* Fence lines */}
                  <g pointerEvents="none" stroke="#5c6f62" strokeWidth="0.4" strokeDasharray="1.5 1.5">
                    {VORON_FENCE_LINES.map((f, i) => (
                      <line key={i} x1={f.x0} y1={f.z0} x2={f.x1} y2={f.z1} />
                    ))}
                    <rect
                      x={VORON_ARRAY_FENCE.x0}
                      y={VORON_ARRAY_FENCE.z0}
                      width={VORON_ARRAY_FENCE.x1 - VORON_ARRAY_FENCE.x0}
                      height={VORON_ARRAY_FENCE.z1 - VORON_ARRAY_FENCE.z0}
                      fill="none"
                    />
                  </g>

                  {/* Arrays in plan */}
                  <g id="voron-overview-arrays">
                    {VORON_ARRAYS.map((a) => {
                      const yMid = a.z;
                      return (
                        <g
                          key={a.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMode("radar");
                            setSelectedId(a.id === "array-low" ? "ant-1" : "ant-2");
                          }}
                          onMouseEnter={(e) =>
                            setHover({
                              title: a.title,
                              cyrillic: a.cyrillic,
                              meta: `${a.height} m high · ${a.x1 - a.x0} m wide · ${a.mastXs.length} masts`,
                              x: e.clientX,
                              y: e.clientY,
                            })
                          }
                          onMouseLeave={() => setHover(null)}
                          cursor="pointer"
                        >
                          <rect
                            x={a.x0}
                            y={yMid - a.standoff - 2.6}
                            width={a.x1 - a.x0}
                            height={a.standoff + 5.2}
                            fill="#1a2420"
                            stroke="#8b7a4e"
                            strokeWidth="0.9"
                          />
                          <line x1={a.x0} y1={yMid + 2.4} x2={a.x1} y2={yMid + 2.4} stroke="#c0a466" strokeWidth="1.1" />
                          <line x1={a.x0} y1={yMid - a.standoff} x2={a.x1} y2={yMid - a.standoff} stroke="#7f8c7c" strokeWidth="0.5" strokeDasharray="1 1" />
                          {a.mastXs.map((mx) => (
                            <g key={`${a.id}-${mx}`}>
                              <rect x={mx - 2.4} y={yMid - 2.4} width="4.8" height="4.8" fill="#3d3a2a" stroke="#d3b169" strokeWidth="0.6" />
                              <text x={mx} y={yMid + 0.8} textAnchor="middle" fontSize="2.2" fill="#e6d5a8" fontFamily="monospace">
                                M
                              </text>
                            </g>
                          ))}
                          <text
                            x={(a.x0 + a.x1) / 2}
                            y={yMid + a.standoff + 8}
                            textAnchor="middle"
                            fontSize="4.4"
                            fontFamily="monospace"
                            fill="#cbb98c"
                            letterSpacing="0.08em"
                          >
                            {a.designation} · {a.title.toUpperCase()} · {a.height} m
                          </text>
                        </g>
                      );
                    })}
                    {/* Gallery */}
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        setMode("radar");
                        setSelectedId("gallery");
                      }}
                      cursor="pointer"
                    >
                      <rect
                        x={rectX0(VORON_GALLERY.rect)}
                        y={rectZ0(VORON_GALLERY.rect)}
                        width={rectX1(VORON_GALLERY.rect) - rectX0(VORON_GALLERY.rect)}
                        height={rectZ1(VORON_GALLERY.rect) - rectZ0(VORON_GALLERY.rect)}
                        fill="#2b3a32"
                        stroke="#7fd4bc"
                        strokeWidth="0.7"
                      />
                      <text x={-135} y={-152} fontSize="3" fill="#9fe0cc" fontFamily="monospace">GALLERY +12.0</text>
                    </g>
                  </g>

                  {/* Buildings */}
                  <g id="voron-overview-buildings">
                    {VORON_BUILDINGS_CATALOG.map((b) => {
                      const c = categoryColor(b);
                      const isSelected = selectedId === b.id;
                      const isFiltered = filtered.some((f) => f.id === b.id);
                      const isExplored = exploredBuildings.includes(b.id);
                      const accessible = b.hasAccessibleInterior;
                      let opacity = 1;
                      if (!isFiltered) opacity = 0.2;
                      else if (activeLayer === "accessible" && !accessible) opacity = 0.3;
                      else if (activeLayer === "technical" && b.category !== "industrial") opacity = 0.3;
                      else if (activeLayer === "residential" && b.category !== "residential") opacity = 0.3;
                      else if (activeLayer === "utility" && b.category !== "infrastructure") opacity = 0.3;
                      else if (activeLayer === "security" && b.numberLabel !== "G-0") opacity = 0.25;
                      else if (activeLayer === "command" && b.numberLabel !== "K-1") opacity = 0.25;
                      return (
                        <g
                          key={b.id}
                          opacity={opacity}
                          cursor="pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(b.id);
                          }}
                          onDoubleClick={() => selectFloorPlan(b.id)}
                          onMouseEnter={(e) =>
                            setHover({
                              title: b.title,
                              cyrillic: b.cyrillicName,
                              meta: `${b.numberLabel} · ${b.floors}F · ${b.hasAccessibleInterior ? "interior accessible" : "shell only"}`,
                              x: e.clientX,
                              y: e.clientY,
                            })
                          }
                          onMouseLeave={() => setHover(null)}
                        >
                          <polygon
                            points={b.footprint.map((p) => p.join(",")).join(" ")}
                            fill={c.fill}
                            stroke={isSelected ? "#7fd4bc" : c.stroke}
                            strokeWidth={isSelected ? 1.4 : 0.7}
                            filter={isSelected ? "url(#voronGlow)" : undefined}
                          />
                          <text
                            x={b.centroid[0]}
                            y={b.centroid[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={b.width > 40 ? "3.6" : "2.7"}
                            fontFamily="monospace"
                            fontWeight="bold"
                            fill={isExplored ? "#9fe0cc" : "#d7e4dc"}
                            stroke="#0a1110"
                            strokeWidth="0.8"
                            paintOrder="stroke"
                            pointerEvents="none"
                          >
                            {b.numberLabel}
                          </text>
                        </g>
                      );
                    })}
                  </g>

                  {/* Substation utility infrastructure: yard parcel, incoming 110 kV transmission corridor, underground cable duct. */}
                  <g id="voron-overview-utilities" pointerEvents="none">
                    {/* Incoming 110 kV transmission corridor from east forest pylons to the yard gantry. */}
                    <line
                      x1={VORON_SUBSTATION.transmissionLine.pylonXs[0]}
                      y1={VORON_SUBSTATION.transmissionLine.z}
                      x2={VORON_SUBSTATION.transmissionLine.gantryX}
                      y2={VORON_SUBSTATION.transmissionLine.z}
                      stroke="#c9a25a"
                      strokeWidth="0.6"
                      strokeDasharray="3 2"
                      opacity={0.9}
                    />
                    {VORON_SUBSTATION.transmissionLine.pylonXs.map((px) => (
                      <rect
                        key={`pylon-${px}`}
                        x={px - 1.1}
                        y={VORON_SUBSTATION.transmissionLine.z - 2.4}
                        width="2.2"
                        height="4.8"
                        fill="#2a2620"
                        stroke="#c9a25a"
                        strokeWidth="0.45"
                      />
                    ))}
                    {/* Transformer pad & junction chamber. */}
                    <polygon
                      points={`${VORON_SUBSTATION.transformerPad[0]},${VORON_SUBSTATION.transformerPad[1]} ${VORON_SUBSTATION.transformerPad[2]},${VORON_SUBSTATION.transformerPad[1]} ${VORON_SUBSTATION.transformerPad[2]},${VORON_SUBSTATION.transformerPad[3]} ${VORON_SUBSTATION.transformerPad[0]},${VORON_SUBSTATION.transformerPad[3]}`}
                      fill="rgba(201, 162, 90, 0.08)"
                      stroke="#c9a25a"
                      strokeWidth="0.45"
                    />
                    <g>
                      <rect
                        x={VORON_SUBSTATION.cableDuct.junctionX - 1.4}
                        y={VORON_SUBSTATION.cableDuct.junctionZ - 1.4}
                        width="2.8"
                        height="2.8"
                        fill="#2a2620"
                        stroke="#b5755a"
                        strokeWidth="0.5"
                      />
                      <text
                        x={VORON_SUBSTATION.cableDuct.junctionX}
                        y={VORON_SUBSTATION.cableDuct.junctionZ + 0.6}
                        textAnchor="middle"
                        fontSize="1.8"
                        fill="#d8b487"
                        fontFamily="monospace"
                        pointerEvents="none"
                      >
                        6kV
                      </text>
                    </g>
                    {/* Switchyard parcel (outdoor yard, not a building). */}
                    <g
                      opacity={1}
                      pointerEvents="none"
                    >
                      <polygon
                        points={`${VORON_SUBSTATION.yard[0]},${VORON_SUBSTATION.yard[1]} ${VORON_SUBSTATION.yard[2]},${VORON_SUBSTATION.yard[1]} ${VORON_SUBSTATION.yard[2]},${VORON_SUBSTATION.yard[3]} ${VORON_SUBSTATION.yard[0]},${VORON_SUBSTATION.yard[3]}`}
                        fill="none"
                        stroke="#c9a25a"
                        strokeWidth="0.6"
                        strokeDasharray="2 2"
                      />
                      <text
                        x={(VORON_SUBSTATION.yard[0] + VORON_SUBSTATION.yard[2]) / 2}
                        y={VORON_SUBSTATION.yard[1] - 2.4}
                        textAnchor="middle"
                        fontSize="2.0"
                        fill="#d8b487"
                        fontFamily="monospace"
                        pointerEvents="none"
                      >
                        ЩИТОВАЯ П-1
                      </text>
                    </g>
                    {/* Underground 6 kV cable duct to U-1. */}
                    {VORON_CIRCULATION_ROUTES
                      .filter((r) => r.type === "pipeGantry" || r.type === "tunnel")
                      .map((r) => (
                        <line
                          key={r.id}
                          x1={r.from[0]}
                          y1={r.from[1]}
                          x2={r.to[0]}
                          y2={r.to[1]}
                          stroke="#7f8c7c"
                          strokeWidth={r.width}
                          strokeLinecap="round"
                          strokeDasharray="4 3"
                          opacity={0.85}
                        />
                      ))}
                  </g>

                  {/* Portals */}
                  <g pointerEvents="none">
                    {VORON_BUILDINGS_CATALOG.flatMap((b) => b.portals).map((p) => (
                      <polygon
                        key={p.id}
                        points={`${p.x},${p.z - 1.3} ${p.x + 1.3},${p.z} ${p.x},${p.z + 1.3} ${p.x - 1.3},${p.z}`}
                        fill="#7fd4bc"
                        stroke="#0a1110"
                        strokeWidth="0.4"
                      />
                    ))}
                  </g>

                  {/* Investigation spots */}
                  <g>
                    {VORON_INVESTIGATION_POINTS.map((s) => {
                      const isSpawn = s.type === "spawn";
                      const isLamp = s.type === "lamp";
                      const found = discoveredAnchors.includes(s.id);
                      return (
                        <g
                          key={s.id}
                          transform={`translate(${s.x}, ${s.z})`}
                          cursor="pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(s.id);
                          }}
                          onMouseEnter={(e) => setHover({ title: s.name, meta: s.description, x: e.clientX, y: e.clientY })}
                          onMouseLeave={() => setHover(null)}
                        >
                          {isSpawn ? (
                            <g>
                              <circle r="3.2" fill="#2f6f8f" stroke="#ffffff" strokeWidth="0.9" />
                              <polygon points="0,-2.2 1.8,1.8 0,0.8 -1.8,1.8" fill="#ffffff" />
                            </g>
                          ) : isLamp ? (
                            <g filter="url(#voronAmber)">
                              <circle r="3.6" fill="#b57a2c" stroke="#ffe0b0" strokeWidth="0.9" />
                              <circle r="1.6" fill="#ffe9c4" />
                            </g>
                          ) : (
                            <circle
                              r="2.4"
                              fill={found ? "#7fd4bc" : "#c9a25a"}
                              stroke="#0a1110"
                              strokeWidth="0.7"
                              filter={found ? "url(#voronGlow)" : undefined}
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
                </>
              )}

              {/* ---------------- FLOOR PLAN ---------------- */}
              {mode === "floorplan" && floorPlan && (
                <>
                  <rect x={activeBBox.minX} y={activeBBox.minZ} width={activeBBox.width} height={activeBBox.height} fill="#0a1110" />
                  <rect x={activeBBox.minX} y={activeBBox.minZ} width={activeBBox.width} height={activeBBox.height} fill="url(#voronGrid25)" />
                  <polygon
                    points={floorPlan.footprint.map((p) => p.join(",")).join(" ")}
                    fill="#131d1a"
                    stroke="#4f6a5f"
                    strokeWidth="0.9"
                  />
                  {floorPlan.rooms.filter((room) => !room.isSecret || archiveUnsealed).map((room) => {
                    const sel = selectedId === room.id;
                    const path = "M" + room.bounds.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z";
                    return (
                      <g
                        key={room.id}
                        cursor="pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(room.id);
                        }}
                        onMouseEnter={(e) =>
                          setHover({
                            title: room.name,
                            cyrillic: room.cyrillicName,
                            meta: room.purpose,
                            x: e.clientX,
                            y: e.clientY,
                          })
                        }
                        onMouseLeave={() => setHover(null)}
                      >
                        <path
                          d={path}
                          fill={sel ? "#1d3a33" : room.accessible ? "#152723" : "#101a17"}
                          stroke={sel ? "#7fd4bc" : room.accessible ? "#3f7a68" : "#33473f"}
                          strokeWidth={sel ? 1.1 : 0.55}
                        />
                        <text
                          x={room.center[0]}
                          y={room.center[1]}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="0.9"
                          fontFamily="monospace"
                          fill={sel ? "#ffffff" : "#b9cec3"}
                          stroke="#0a1110"
                          strokeWidth="0.25"
                          paintOrder="stroke"
                          pointerEvents="none"
                        >
                          {room.name.length > 26 ? `${room.name.slice(0, 24)}…` : room.name}
                        </text>
                      </g>
                    );
                  })}
                  {floorPlan.portals.filter((p) => archiveUnsealed || !floorPlan.rooms.some((r) => r.isSecret && p.id.startsWith(`${r.id}-door-`))).map((p) => (
                    <rect key={p.id} x={p.x - 0.6} y={p.z - 0.6} width="1.2" height="1.2" fill="#7fd4bc" stroke="#0a1110" strokeWidth="0.25" pointerEvents="none" />
                  ))}
                  {floorPlan.stairs?.map((s) => (
                    <g key={s.id} transform={`translate(${s.x}, ${s.z})`} pointerEvents="none">
                      <rect x="-1.6" y="-1.6" width="3.2" height="3.2" fill="#26382f" stroke="#9fe0cc" strokeWidth="0.35" />
                      {[-1, -0.3, 0.4, 1.1].map((yy) => (
                        <line key={yy} x1="-1.6" y1={yy} x2="1.6" y2={yy} stroke="#cfe8dd" strokeWidth="0.22" />
                      ))}
                    </g>
                  ))}
                  {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
                </>
              )}

              {/* ---------------- UNDERGROUND ---------------- */}
              {mode === "underground" && (
                <>
                  <rect x={activeBBox.minX} y={activeBBox.minZ} width={activeBBox.width} height={activeBBox.height} fill="#080e0d" />
                  <rect x={activeBBox.minX} y={activeBBox.minZ} width={activeBBox.width} height={activeBBox.height} fill="url(#voronGrid25)" />
                  <g>
                    {VORON_UNDERGROUND_GALLERIES.filter((g) => !g.isSecret || archiveUnsealed).filter((g) => undergroundLevel === "all" || g.level === undergroundLevel).map((g) => {
                      const secretHidden = g.isSecret && !archiveUnsealed;
                      const sel = selectedId === g.id;
                      const path = "M" + g.footprint.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z";
                      return (
                        <g
                          key={g.id}
                          cursor="pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!secretHidden) setSelectedId(g.id);
                          }}
                          onMouseEnter={(e) =>
                            setHover({
                              title: secretHidden ? "RESTRICTED SECTOR" : g.name,
                              cyrillic: secretHidden ? "ДОСТУП ЗАКРЫТ" : g.cyrillicName,
                              meta: `${g.levelLabel} · ${g.depthY.toFixed(1)} m datum`,
                              x: e.clientX,
                              y: e.clientY,
                            })
                          }
                          onMouseLeave={() => setHover(null)}
                        >
                          <path
                            d={path}
                            fill={
                              secretHidden
                                ? "url(#voronSecret)"
                                : g.type === "archivalVault"
                                  ? "#2b1a19"
                                  : g.type === "substation"
                                    ? "#1a2c25"
                                    : sel
                                      ? "#24443b"
                                      : "#16241f"
                            }
                            stroke={secretHidden ? "#b4443c" : sel ? "#7fd4bc" : g.type === "archivalVault" ? "#b4443c" : "#4c7a6a"}
                            strokeWidth={sel ? 1.2 : 0.6}
                          />
                          <text
                            x={g.center[0]}
                            y={g.center[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="1.5"
                            fontFamily="monospace"
                            fill={secretHidden ? "#d08a84" : "#bfd6ca"}
                            stroke="#080e0d"
                            strokeWidth="0.35"
                            paintOrder="stroke"
                            pointerEvents="none"
                          >
                            {secretHidden ? "СЕКТОР ЗАКРЫТ" : g.name}
                          </text>
                          {!secretHidden && (
                            <text
                              x={g.center[0]}
                              y={g.center[1] + 2.4}
                              textAnchor="middle"
                              fontSize="1.1"
                              fontFamily="monospace"
                              fill="#7d9a8d"
                              pointerEvents="none"
                            >
                              [{g.depthY.toFixed(1)} m]
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                  {/* Vertical circulation markers */}
                  <g pointerEvents="none">
                    {[
                      { x: -44, z: -88, label: "SH-1 · R-1 stair" },
                      { x: 91, z: -72, label: "SH-8 · K-1 stair" },
                      { x: 78, z: -86, label: "SH-9 · B1/B2" },
                      { x: 24, z: -94, label: "SH-10 · B2/B3" },
                    ].map((s) => (
                      <g key={s.label} transform={`translate(${s.x}, ${s.z})`}>
                        <circle r="2.2" fill="none" stroke="#8fb8ab" strokeWidth="0.45" strokeDasharray="0.8 0.8" />
                        <circle r="0.9" fill="#8fb8ab" />
                        <text x="3" y="0.8" fontSize="1.4" fontFamily="monospace" fill="#9fb8ac">{s.label}</text>
                      </g>
                    ))}
                  </g>
                  {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
                </>
              )}

              {/* ---------------- RADAR ENGINEERING ---------------- */}
              {mode === "radar" && <RadarElevation onSelect={setSelectedId} selectedId={selectedId} onHover={setHover} onLeave={() => setHover(null)} />}
            {expeditionSurvey.layer}
            </svg>

            <div className={styles.compassContainer}>
              <SurveyCompassRose angle={0} label="0° GRID NORTH" />
            </div>
            <div className={styles.scaleContainer}>
              <SurveyScaleBar meters={mode === "overview" ? 100 : mode === "radar" ? 50 : mode === "underground" ? 20 : 10} />
            </div>

            {hover && (
              <div className={styles.hoverTooltip} style={{ left: hover.x, top: hover.y }}>
                <span className={styles.hoverTooltipTitle}>{hover.title}</span>
                {hover.cyrillic && <span className={styles.hoverTooltipCyrillic}>{hover.cyrillic}</span>}
                {hover.meta && <span className={styles.hoverTooltipMeta}>{hover.meta}</span>}
              </div>
            )}
          </div>

          {/* Drawer */}
          {(building || gallery || route || spot || feature) && (
            <aside className={styles.dossierDrawer} aria-label="Survey dossier">
              {building && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>SURVEYED STRUCTURE · {building.numberLabel}</span>
                    <h2 className={styles.dossierTitle}>{building.title}</h2>
                    <p className={styles.dossierCyrillic}>{building.cyrillicName}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Interior exploration</span>
                      <div className={`${styles.accessBadge} ${styles.accessBadgeActive}`}>
                        ✓ Accessible interior · {building.floors} level{building.floors > 1 ? "s" : ""}
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Structural specifications</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}><span className={styles.statKey}>Year built</span><span className={styles.statVal}>{building.yearBuilt}</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Storeys</span><span className={styles.statVal}>{building.floors}</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Base datum</span><span className={styles.statVal}>+{building.baseY.toFixed(2)} m</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Roof</span><span className={styles.statVal}>+{building.roofY.toFixed(1)} m</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Footprint</span><span className={styles.statVal}>{building.width.toFixed(1)} × {building.depth.toFixed(1)} m</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Centroid</span><span className={styles.statVal}>{building.centroid[0].toFixed(0)}, {building.centroid[1].toFixed(0)}</span></div>
                      </div>
                      <p className={styles.proseText}>{building.structureType}</p>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Function</span>
                      <p className={styles.proseText}>{building.historicalRole}</p>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Survey condition</span>
                      <p className={styles.proseText}>{building.surveyCondition}</p>
                    </div>
                    {(building.floorPlans?.length ?? 0) > 0 && (
                      <div className={styles.dossierSection}>
                        <span className={styles.sectionLabel}>Surveyed levels</span>
                        <ul className={styles.bulletList}>
                          {building.floorPlans?.map((fp) => (
                            <li key={`${fp.floorNumber}`}>{fp.floorLabel} — {fp.rooms.length} compartments @ {fp.elevationMsl.toFixed(2)} m</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  <div className={styles.dossierActions}>
                    <button className={styles.inspectFloorBtn} onClick={() => selectFloorPlan(building.id)}>
                      🏛 Inspect floor plans
                    </button>
                    <button className={styles.centerBtn} onClick={() => centerOn(building.centroid[0], building.centroid[1])}>
                      Center on map
                    </button>
                  </div>
                </>
              )}

              {gallery && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>{gallery.levelLabel}</span>
                    <h2 className={styles.dossierTitle}>{gallery.name}</h2>
                    <p className={styles.dossierCyrillic}>{gallery.cyrillicName}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Datum & structure</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}><span className={styles.statKey}>Level</span><span className={styles.statVal}>{gallery.levelLabel}</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Depth</span><span className={styles.statVal}>{gallery.depthY.toFixed(1)} m</span></div>
                      </div>
                      <p className={styles.proseText}>{gallery.supportType}</p>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Function</span>
                      <p className={styles.proseText}>{gallery.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button className={styles.centerBtn} onClick={() => centerOn(gallery.center[0], gallery.center[1])}>Center on map</button>
                  </div>
                </>
              )}

              {route && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>CIRCULATION</span>
                    <h2 className={styles.dossierTitle}>{route.name}</h2>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <p className={styles.proseText}>{route.description}</p>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}><span className={styles.statKey}>Width</span><span className={styles.statVal}>{route.width.toFixed(1)} m</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Datum</span><span className={styles.statVal}>{route.y0.toFixed(2)} → {route.y1.toFixed(2)} m</span></div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {spot && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>{spot.type === "lamp" ? "RETURN LANDMARK" : spot.type === "spawn" ? "ARRIVAL POINT" : "INVESTIGATION ANCHOR"}</span>
                    <h2 className={styles.dossierTitle}>{spot.name}</h2>
                    <p className={styles.dossierCyrillic}>{spot.cyrillicName}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <p className={styles.proseText}>{spot.description}</p>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}><span className={styles.statKey}>Easting</span><span className={styles.statVal}>{spot.x.toFixed(1)}</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Northing</span><span className={styles.statVal}>{spot.z.toFixed(1)}</span></div>
                      </div>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button className={styles.centerBtn} onClick={() => centerOn(spot.x, spot.z)}>Center on map</button>
                  </div>
                </>
              )}

              {feature && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>RADAR ENGINEERING · {feature.id.toUpperCase()}</span>
                    <h2 className={styles.dossierTitle}>{feature.name}</h2>
                    <p className={styles.dossierCyrillic}>{feature.cyrillic}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Elevation / extent</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}><span className={styles.statKey}>Vertical</span><span className={styles.statVal}>{feature.elevation}</span></div>
                        <div className={styles.statItem}><span className={styles.statKey}>Grid ref</span><span className={styles.statVal}>{feature.x.toFixed(0)}, {feature.z.toFixed(0)}</span></div>
                      </div>
                      <p className={styles.proseText}>{feature.structure}</p>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Engineering note</span>
                      <p className={styles.proseText}>{feature.note}</p>
                    </div>
                  </div>
                </>
              )}
            </aside>
          )}
        </div>

        <footer className={styles.legend}>
          <span className={styles.legendTitle}>SURVEY LEGEND</span>
          <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "#2a2620", border: "1px solid #b07a3e" }} /> Technical</span>
          <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "#2a2523", border: "1px solid #b5755a" }} /> Residential</span>
          <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "#212a26", border: "1px solid #5f9c86" }} /> Utility</span>
          <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "#1a2420", border: "1px solid #c0a466" }} /> Array / mast line</span>
          <span className={styles.legendItem}><span className={styles.legendCircle} style={{ background: "#7fd4bc" }} /> Entrance / stair</span>
          <span className={styles.legendItem}><span className={styles.legendCircle} style={{ background: "#c9a25a" }} /> Investigation anchor</span>
          <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "url(#voronSecret)", border: "1px solid #b4443c" }} /> Sealed sector</span>
        </footer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Radar engineering elevation                                         */
/* ------------------------------------------------------------------ */

function RadarElevation({
  onSelect,
  selectedId,
  onHover,
  onLeave,
}: {
  onSelect: (id: string) => void;
  selectedId: string | null;
  onHover: (h: { title: string; cyrillic?: string; meta?: string; x: number; y: number }) => void;
  onLeave: () => void;
}) {
  const groundY = 470;
  const vScale = 2.5;
  const bands = VORON_ARRAYS;

  const layout = [
    { x0: 70, x1: 630, spec: bands[0] },
    { x0: 690, x1: 960, spec: bands[1] },
  ];

  return (
    <g>
      <rect x="-200" y="-190" width="480" height="120" fill="#0a1110" />
      <rect x="-200" y="-190" width="480" height="120" fill="url(#voronGrid25)" />
      <text x="-190" y="-176" fontSize="7" fontFamily="monospace" fill="#8fb8ab" letterSpacing="0.12em">
        ELEVATION · RECEIVING CURTAINS · VERTICAL EXAGGERATION ×1.0 · HORIZONTAL 0.62:1
      </text>

      {/* ground */}
      <line x1="-190" y1="0" x2="270" y2="0" stroke="#5c6f62" strokeWidth="1.2" />
      <rect x="-190" y="-2.4" width="460" height="2.4" fill="#1b2a24" />

      {layout.map(({ x0, x1, spec }) => {
        const hgt = spec.height * 0.42;
        const mastX = spec.mastXs.map((m) => x0 + ((m - spec.x0) / (spec.x1 - spec.x0)) * (x1 - x0));
        return (
          <g key={spec.id}>
            {/* masts */}
            {mastX.map((mx, i) => (
              <g
                key={i}
                cursor="pointer"
                onClick={() => onSelect(spec.id === "array-low" ? "ant-1" : "ant-2")}
                onMouseEnter={(e) =>
                  onHover({
                    title: `${spec.designation} · mast ${i + 1}`,
                    meta: `${spec.height} m · X-braced lattice, 8 m panels`,
                    x: e.clientX,
                    y: e.clientY,
                  })
                }
                onMouseLeave={onLeave}
              >
                <path d={`M${mx - 3.2},0 L${mx - 1.5},${-hgt} L${mx + 1.5},${-hgt} L${mx + 3.2},0`} fill="none" stroke="#c0a466" strokeWidth="1.1" />
                {Array.from({ length: Math.floor(hgt / 14) }).map((_, k) => {
                  const yA = -(k * 14);
                  const yB = -((k + 1) * 14);
                  const tA = 1 + (yA / hgt) * 0.5;
                  const tB = 1 + (yB / hgt) * 0.5;
                  return (
                    <g key={k}>
                      <line x1={mx - 3.2 * tA} y1={yA} x2={mx + 3.2 * tB} y2={yB} stroke="#8d7c50" strokeWidth="0.45" />
                      <line x1={mx + 3.2 * tA} y1={yA} x2={mx - 3.2 * tB} y2={yB} stroke="#8d7c50" strokeWidth="0.45" />
                    </g>
                  );
                })}
                <line x1={mx} y1={-hgt} x2={mx} y2={-hgt - 10} stroke="#b4443c" strokeWidth="0.7" />
                <circle cx={mx} cy={-hgt - 10} r="1.3" fill="#ff6a3a" />
              </g>
            ))}

            {/* curtain rows and dipoles */}
            {Array.from({ length: Math.floor((spec.height - 12) / spec.rowSpacing) }).map((_, r) => {
              const y = -(16 + r * spec.rowSpacing * 0.42);
              return (
                <g key={r} pointerEvents="none">
                  <line x1={x0} y1={y} x2={x1} y2={y} stroke="#7f8c7c" strokeWidth="0.5" />
                  {Array.from({ length: 44 }).map((_, d) => (
                    <line
                      key={d}
                      x1={x0 + 4 + d * ((x1 - x0 - 8) / 43)}
                      y1={y - 1.1}
                      x2={x0 + 4 + d * ((x1 - x0 - 8) / 43)}
                      y2={y + 1.1}
                      stroke="#cfd6d0"
                      strokeWidth="0.4"
                      opacity="0.7"
                    />
                  ))}
                </g>
              );
            })}
            {/* reflector screen */}
            <rect x={x0} y={-hgt + 6} width={x1 - x0} height={hgt - 10} fill="url(#voronGrid25)" stroke="#3d5248" strokeWidth="0.4" opacity="0.55" />

            {/* gallery on the low band */}
            {spec.id === "array-low" && (
              <g
                cursor="pointer"
                onClick={() => onSelect("gallery")}
                onMouseEnter={(e) => onHover({ title: "Inspection gallery", meta: "+12.0 m deck · 69 m long · 20 m access stair", x: e.clientX, y: e.clientY })}
                onMouseLeave={onLeave}
              >
                <line x1={x0 + 6} y1={-12} x2={x0 + 150} y2={-12} stroke="#7fd4bc" strokeWidth="2.4" />
                <line x1={x0 + 6} y1={-12} x2={x0 + 6} y2={0} stroke="#4f6a5f" strokeWidth="1" />
                <line x1={x0 + 150} y1={-12} x2={x0 + 150} y2={0} stroke="#4f6a5f" strokeWidth="1" />
                <text x={x0 + 20} y={-14} fontSize="3.6" fontFamily="monospace" fill="#9fe0cc">GALLERY +12.0</text>
              </g>
            )}

            {/* dimensions */}
            <g stroke="#5c766a" strokeWidth="0.4" fill="#8fb8ab" fontSize="3.4" fontFamily="monospace">
              <line x1={x0} y1={8} x2={x1} y2={8} markerEnd="url(#voronArrow)" markerStart="url(#voronArrow)" />
              <text x={(x0 + x1) / 2} y={6} textAnchor="middle" stroke="none">{spec.x1 - spec.x0} m FRONTAGE</text>
              <line x1={x1 + 8} y1={0} x2={x1 + 8} y2={-hgt} markerEnd="url(#voronArrow)" markerStart="url(#voronArrow)" />
              <text x={x1 + 11} y={-hgt / 2} stroke="none">{spec.height} m</text>
            </g>

            <text x={x0} y={-hgt - 18} fontSize="4.6" fontFamily="monospace" fill="#d7e4dc" letterSpacing="0.1em">
              {spec.designation} · {spec.title.toUpperCase()}
            </text>
          </g>
        );
      })}

      {/* Feature hotspots */}
      {VORON_RADAR_FEATURES.map((f, i) => {
        const hx = -150 + i * 62;
        const hy = -30 - (i % 3) * 26;
        return (
          <g
            key={f.id}
            transform={`translate(${hx}, ${hy})`}
            cursor="pointer"
            onClick={() => onSelect(f.id)}
            onMouseEnter={(e) => onHover({ title: f.name, cyrillic: f.cyrillic, meta: `${f.elevation} · ${f.structure}`, x: e.clientX, y: e.clientY })}
            onMouseLeave={onLeave}
          >
            <circle r="3.4" fill={selectedId === f.id ? "#ffffff" : "#1d3a33"} stroke="#7fd4bc" strokeWidth="0.8" />
            <text textAnchor="middle" y="1.2" fontSize="3.2" fontFamily="monospace" fill="#9fe0cc">{i + 1}</text>
          </g>
        );
      })}
      <text x="-190" y="-118" fontSize="3.6" fontFamily="monospace" fill="#7d9a8d">
        FEATURE INDEX · 1 ANT-1 · 2 ANT-2 · 3 GALLERY · 4 FOUNDATIONS · 5 FEEDERS · 6 CABLE HEAD
      </text>

      {/* Tower section detail */}
      <g transform="translate(150, -150) scale(0.55)">
        <text x="0" y="-6" fontSize="5" fontFamily="monospace" fill="#8fb8ab">MAST SECTION A–A</text>
        <path d="M-6,120 L-3,0 L3,0 L6,120" fill="none" stroke="#c0a466" strokeWidth="1.4" />
        {Array.from({ length: 9 }).map((_, k) => {
          const y0 = 120 - k * 13;
          const y1 = 120 - (k + 1) * 13;
          const t0 = 1 + (y0 / 120) * 1;
          const t1 = 1 + (y1 / 120) * 1;
          return (
            <g key={k}>
              <line x1={-6 * (1 - k * 0.055)} y1={y0} x2={6 * (1 - k * 0.055)} y2={y0} stroke="#8d7c50" strokeWidth="0.6" />
              <line x1={-3 * t0} y1={y0} x2={3 * t1} y2={y1} stroke="#8d7c50" strokeWidth="0.5" />
              <line x1={3 * t0} y1={y0} x2={-3 * t1} y2={y1} stroke="#8d7c50" strokeWidth="0.5" />
            </g>
          );
        })}
        <text x="-40" y="140" fontSize="4" fontFamily="monospace" fill="#7d9a8d">ANCHOR BLOCK 8.6 × 10.6 m</text>
      </g>
    </g>
  );
}
