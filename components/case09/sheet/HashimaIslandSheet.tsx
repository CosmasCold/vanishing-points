"use client";

import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";
import { surveyFloorLabel } from "@/lib/expedition/surveyMapping";
import { INTERIOR_FLOOR_H } from "../hashimaInteriors";
import type { PlayerPose } from "../../shared/survey/surveyTypes";
import { SurveyPlayerMarker } from "../../shared/survey/SurveyWidgets";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import styles from "./HashimaIslandSheet.module.css";
import {
  Point,
  CatalogBuilding,
  ReconstructedCoastalFeature,
  CirculationRoute,
  RetainingWallFeature,
  TopoContour,
  InvestigationSpot,
  TOPO_CONTOURS,
  RETAINING_WALLS,
  COASTAL_FEATURES,
  CIRCULATION_ROUTES,
  GAMEPLAY_POINTS,
  SURVEYED_BUILDINGS_CATALOG,
  BUILDING_BY_ID,
} from "./hashimaSpatialCatalog";
import { BLOCKS, PERIMETER } from "../hashimaLayout";

interface Props {
  onClose: () => void;
  playerPose?: PlayerPose;
}

type LayerMode = "all" | "residential" | "industrial" | "circulation" | "topography" | "accessible";

// Initial map boundary and aspect ratio
const MAP_BBOX = {
  minX: -98,
  maxX: 125,
  minZ: -250,
  maxZ: 255,
  width: 223,
  height: 505,
};

export default function HashimaIslandSheet({ onClose, playerPose }: Props) {
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [activeLayer, setActiveLayer] = useState<LayerMode>("all");
  const [selectedId, setSelectedId] = useState<string | null>("30");
  const [searchQuery, setSearchQuery] = useState("");
  const [hoverItem, setHoverItem] = useState<{
    title: string;
    kanji?: string;
    meta?: string;
    screenX: number;
    screenY: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Selected object lookup
  const selectedBuilding = useMemo(() => {
    if (!selectedId) return null;
    return BUILDING_BY_ID[selectedId] || null;
  }, [selectedId]);

  const selectedCoastal = useMemo(() => {
    if (!selectedId || selectedBuilding) return null;
    return COASTAL_FEATURES.find((c) => c.id === selectedId) || null;
  }, [selectedId, selectedBuilding]);

  const selectedRoute = useMemo(() => {
    if (!selectedId || selectedBuilding || selectedCoastal) return null;
    return CIRCULATION_ROUTES.find((r) => r.id === selectedId) || null;
  }, [selectedId, selectedBuilding, selectedCoastal]);

  const selectedSpot = useMemo(() => {
    if (!selectedId || selectedBuilding || selectedCoastal || selectedRoute) return null;
    return GAMEPLAY_POINTS.find((p) => p.id === selectedId) || null;
  }, [selectedId, selectedBuilding, selectedCoastal, selectedRoute]);

  // Pan and drag handling
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  }, [pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Wheel zoom centered on cursor
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((prevZoom) => {
      const nextZoom = Math.min(Math.max(prevZoom * factor, 0.7), 4.5);
      return Number(nextZoom.toFixed(3));
    });
  }, []);

  // Zoom controls
  const zoomIn = () => setZoom((z) => Math.min(Number((z * 1.25).toFixed(3)), 4.5));
  const zoomOut = () => setZoom((z) => Math.max(Number((z / 1.25).toFixed(3)), 0.7));
  const resetView = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
    setSelectedId(null);
  };

  // Center on coordinates
  const centerOn = useCallback((worldX: number, worldZ: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    // In our SVG viewBox="-100 -255 235 520", calculate center offset
    const scaleX = rect.width / MAP_BBOX.width;
    const scaleY = rect.height / MAP_BBOX.height;
    const scale = Math.min(scaleX, scaleY) * zoom;

    const mapCenterX = MAP_BBOX.minX + MAP_BBOX.width / 2;
    const mapCenterZ = MAP_BBOX.minZ + MAP_BBOX.height / 2;

    const dx = (mapCenterX - worldX) * scale;
    const dy = (mapCenterZ - worldZ) * scale;

    setPan({ x: dx, y: dy });
  }, [zoom]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        if (selectedId) setSelectedId(null);
        else onClose();
      } else if (e.code === "Equal" || e.code === "NumpadAdd") {
        zoomIn();
      } else if (e.code === "Minus" || e.code === "NumpadSubtract") {
        zoomOut();
      } else if (e.code === "Digit0" || e.code === "Numpad0") {
        resetView();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedId, onClose]);

  // Filtered building list based on search or active layer
  const filteredBuildings = useMemo(() => {
    return SURVEYED_BUILDINGS_CATALOG.filter((b) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          b.id.toLowerCase().includes(q) ||
          b.numberLabel.toLowerCase().includes(q) ||
          b.title.toLowerCase().includes(q) ||
          b.japaneseName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [searchQuery]);

  // SVG transform
  const viewBoxStr = `${MAP_BBOX.minX} ${MAP_BBOX.minZ} ${MAP_BBOX.width} ${MAP_BBOX.height}`;

  const expeditionSurvey = useExpeditionSurvey("case-09", playerPose, {
    floorLabelAt: (p) => surveyFloorLabel(p, BLOCKS.flatMap((b) => Array.from({ length: b.floors }, (_, i) => ({
      label: `Block ${b.id} · Floor ${i + 1}`, elevation: b.base + i * INTERIOR_FLOOR_H,
      footprint: b.footprint, holes: b.holes,
    })))),
  }, 3);

  return (
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Hashima Island Architectural Survey Sheet"
    >
      <div className={styles.sheet} ref={containerRef}>
        {/* Top Header */}
        {expeditionSurvey.controls}
        <header className={styles.header}>
          <div className={styles.metaBlock}>
            <span className={styles.badge}>
              FIELD CASE 09 · ARCHITECTURAL RECONNAISSANCE DOSSIER
            </span>
            <h1 className={styles.title}>
              Hashima Island Survey Sheet
              <span className={styles.kanjiTitle}>端島 (軍艦島) 総合実測図</span>
            </h1>
            <p className={styles.subtitle}>
              NAGASAKI PREFECTURE · GUNKANJIMA · 51 SURVEYED STRUCTURES · ELEVATION DATUM +4.0m MSL
            </p>
          </div>

          <div className={styles.toolbar}>
            {/* Layer Filters */}
            <nav className={styles.layerFilters} aria-label="Map layer filters">
              <button
                className={`${styles.filterBtn} ${activeLayer === "all" ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveLayer("all")}
                title="Show all architectural, industrial, circulation and elevation features"
              >
                All Features
              </button>
              <button
                className={`${styles.filterBtn} ${activeLayer === "residential" ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveLayer("residential")}
                title="Highlight residential blocks and housing terraces"
              >
                Residential (住宅)
              </button>
              <button
                className={`${styles.filterBtn} ${activeLayer === "industrial" ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveLayer("industrial")}
                title="Highlight colliery, winding engine houses, and coal preparation plants"
              >
                Colliery (鉱山)
              </button>
              <button
                className={`${styles.filterBtn} ${activeLayer === "circulation" ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveLayer("circulation")}
                title="Highlight grand staircases, switchbacks, skybridges, and promenade decks"
              >
                Stairs & Bridges (通路)
              </button>
              <button
                className={`${styles.filterBtn} ${activeLayer === "topography" ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveLayer("topography")}
                title="Highlight rock ridge elevation contours and ishigaki retaining walls"
              >
                Topography (地形)
              </button>
              <button
                className={`${styles.filterBtn} ${activeLayer === "accessible" ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveLayer("accessible")}
                title="Highlight buildings with walk-in accessible interior rooms and floors"
              >
                Accessible (進入可能)
              </button>
            </nav>

            {/* Quick Search */}
            <div className={styles.searchBox}>
              <span className={styles.searchIcon}>🔍</span>
              <input
                type="text"
                placeholder="Find structure..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
                aria-label="Search surveyed buildings by number or name"
              />
            </div>

            {/* Zoom Controls */}
            <div className={styles.zoomGroup} aria-label="Zoom controls">
              <button className={styles.zoomBtn} onClick={zoomIn} title="Zoom in (+)">
                +
              </button>
              <button className={styles.zoomBtn} onClick={zoomOut} title="Zoom out (-)">
                −
              </button>
              <button className={styles.zoomBtn} onClick={resetView} title="Reset view and fit island">
                Fit
              </button>
            </div>

            {/* Close Button */}
            <button className={styles.closeBtn} onClick={onClose} title="Close Island Sheet (Escape)">
              Close · Esc
            </button>
          </div>
        </header>

        {/* Main Map Body */}
        <div className={styles.body}>
          {/* SVG Viewport */}
          <div
            className={`${styles.mapViewport} ${isDragging ? styles.mapViewportGrabbing : ""}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          >
            <svg
              ref={svgRef}
              viewBox={viewBoxStr}
              className={styles.mapSvg}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "center center",
                transition: isDragging ? "none" : "transform 0.12s ease-out",
              }}
            >
              <defs>
                {/* Patterns & Gradients */}
                <pattern id="surveyGrid20" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1d2e38" strokeWidth="0.3" strokeDasharray="1 3" />
                </pattern>
                <pattern id="ishigakiHatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="4" stroke="#8c7755" strokeWidth="0.8" />
                </pattern>
                <pattern id="rubblePattern" width="6" height="6" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="0.75" fill="#a89270" />
                  <circle cx="5" cy="5" r="0.5" fill="#78664f" />
                </pattern>
                <filter id="glowGreen" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#4ade80" floodOpacity="0.8" />
                </filter>
                <filter id="glowAmber" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#f59e0b" floodOpacity="0.8" />
                </filter>
              </defs>

              {/* 1. Sea Water Background */}
              <rect x="-140" y="-300" width="320" height="600" fill="#0c141a" />

              {/* 2. 20-Meter Coordinate Survey Grid */}
              <rect x="-140" y="-300" width="320" height="600" fill="url(#surveyGrid20)" />

              {/* 3. Outer Seawall & Island Ground Base */}
              <polygon
                points={PERIMETER.map((p) => `${p[0]},${p[1]}`).join(" ")}
                fill="#16232b"
                stroke="#334b59"
                strokeWidth="1.2"
              />

              {/* Seawall Coping & Wave Deflector Band */}
              <polygon
                points={PERIMETER.map((p) => `${p[0]},${p[1]}`).join(" ")}
                fill="none"
                stroke="#476678"
                strokeWidth="0.6"
                strokeDasharray="2.5 1.5"
              />

              {/* 4. Topography: Rock Contours (Active in all, topography, accessible) */}
              {(activeLayer === "all" || activeLayer === "topography") && (
                <g id="layer-contours" opacity={activeLayer === "topography" ? 1.0 : 0.65}>
                  {TOPO_CONTOURS.map((c) => (
                    <g key={`contour-${c.elevation}`}>
                      {c.paths.map((p, idx) => (
                        <path
                          key={`c-${c.elevation}-${idx}`}
                          d={p}
                          fill="none"
                          stroke={c.elevation >= 26 ? "#947a54" : "#455f52"}
                          strokeWidth={c.elevation % 12 === 0 ? "0.9" : "0.5"}
                          strokeDasharray={c.elevation % 6 === 0 ? "none" : "2 2"}
                        />
                      ))}
                    </g>
                  ))}
                </g>
              )}

              {/* 5. Topography: Retaining Walls (Ishigaki masonry vs concrete) */}
              {(activeLayer === "all" || activeLayer === "topography") && (
                <g id="layer-retaining-walls">
                  {RETAINING_WALLS.map((w) => (
                    <rect
                      key={w.id}
                      x={w.x - w.sx / 2}
                      y={w.z - w.sz / 2}
                      width={w.sx}
                      height={w.sz}
                      fill={w.material === "ishigaki" ? "url(#ishigakiHatch)" : "#384d59"}
                      stroke={w.material === "ishigaki" ? "#b59e72" : "#698696"}
                      strokeWidth="0.35"
                    >
                      <title>{`${w.label} (${w.material.toUpperCase()}, +${w.top}m)`}</title>
                    </rect>
                  ))}
                </g>
              )}

              {/* 6. Reconstructed Coastal & Industrial Infrastructure */}
              {(activeLayer === "all" || activeLayer === "industrial" || activeLayer === "accessible") && (
                <g id="layer-coastal-industrial">
                  {/* Dolphin Pier */}
                  {COASTAL_FEATURES.map((feat) => {
                    const isSelected = selectedId === feat.id;
                    const pathD = "M" + feat.footprint.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z";
                    return (
                      <g
                        key={feat.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(feat.id);
                        }}
                        onMouseEnter={(e) => {
                          setHoverItem({
                            title: feat.label,
                            kanji: feat.japaneseName,
                            meta: `Base: +${feat.baseY}m · ${feat.accessible ? "Accessible Area" : "Industrial Landmark"}`,
                            screenX: e.clientX,
                            screenY: e.clientY,
                          });
                        }}
                        onMouseLeave={() => setHoverItem(null)}
                        cursor="pointer"
                      >
                        <path
                          d={pathD}
                          fill={feat.category === "dock" ? "#2a3d47" : "#3b2621"}
                          stroke={isSelected ? "#38bdf8" : feat.category === "dock" ? "#62899e" : "#b45309"}
                          strokeWidth={isSelected ? "1.4" : "0.75"}
                        />
                        {/* Structure specific adornments */}
                        {feat.id === "thickener" && (
                          <g pointerEvents="none">
                            {/* Circular tank outline */}
                            <circle cx="60.7" cy="40.6" r="10.2" fill="#1b2e29" stroke="#38bdf8" strokeWidth="0.6" />
                            {/* Inner slurry pool */}
                            <circle cx="60.7" cy="40.6" r="9.6" fill="#14211e" />
                            {/* Rotary rake truss bridge (rotated 22 deg) */}
                            <line
                              x1="50.6"
                              y1="36.5"
                              x2="70.8"
                              y2="44.7"
                              stroke="#d97706"
                              strokeWidth="1.2"
                            />
                            {/* Central pier hub */}
                            <circle cx="60.7" cy="40.6" r="1.8" fill="#52525b" stroke="#f59e0b" strokeWidth="0.5" />
                          </g>
                        )}
                        {feat.id === "conveyor-gantry" && (
                          <g pointerEvents="none">
                            <line x1="74.8" y1="-58.0" x2="74.8" y2="48.0" stroke="#f97316" strokeWidth="1.6" strokeDasharray="3 1.5" />
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* 7. Circulation & Vertical Traversal Routes */}
              {(activeLayer === "all" || activeLayer === "circulation" || activeLayer === "accessible") && (
                <g id="layer-circulation">
                  {CIRCULATION_ROUTES.map((route) => {
                    const isSelected = selectedId === route.id;
                    const isSkybridge = route.type === "skybridge";
                    const isPromenade = route.type === "promenade";
                    const isRubble = route.type === "rubble";
                    const isFlight = route.type === "flight";

                    const strokeColor = isSkybridge
                      ? "#38bdf8"
                      : isPromenade
                      ? "#facc15"
                      : isRubble
                      ? "#fb923c"
                      : "#4ade80";

                    return (
                      <g
                        key={route.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(route.id);
                        }}
                        cursor="pointer"
                      >
                        <line
                          x1={route.from[0]}
                          y1={route.from[1]}
                          x2={route.to[0]}
                          y2={route.to[1]}
                          stroke={isSelected ? "#ffffff" : strokeColor}
                          strokeWidth={isSelected ? route.width * 1.3 : route.width}
                          strokeLinecap="round"
                          strokeDasharray={isSkybridge ? "2.5 1.5" : isRubble ? "1.5 2" : "none"}
                          opacity={0.85}
                        />
                        {/* Step tick marks for flights */}
                        {isFlight && (
                          <line
                            x1={route.from[0]}
                            y1={route.from[1]}
                            x2={route.to[0]}
                            y2={route.to[1]}
                            stroke="#0f172a"
                            strokeWidth={route.width * 0.7}
                            strokeDasharray="1.2 1.8"
                            pointerEvents="none"
                          />
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* 8. 51 Surveyed Buildings */}
              <g id="layer-buildings">
                {SURVEYED_BUILDINGS_CATALOG.map((b) => {
                  const isSelected = selectedId === b.id;
                  const isFiltered = filteredBuildings.some((fb) => fb.id === b.id);
                  const isAccessible = b.hasAccessibleInterior;

                  // Dim non-matching buildings in layer mode
                  let fill = "#22313a";
                  let stroke = "#546e7a";

                  if (isAccessible) {
                    fill = "#1d382e";
                    stroke = isSelected ? "#38bdf8" : "#4ade80";
                  } else if (b.category === "industrial") {
                    fill = "#33221d";
                    stroke = isSelected ? "#38bdf8" : "#c26338";
                  } else if (b.category === "civic") {
                    fill = "#362a1c";
                    stroke = isSelected ? "#38bdf8" : "#d97706";
                  } else if (b.isRuined) {
                    fill = "#252b2f";
                    stroke = isSelected ? "#38bdf8" : "#8c7f69";
                  }

                  let opacity = 1.0;
                  if (!isFiltered) opacity = 0.25;
                  else if (activeLayer === "accessible" && !isAccessible) opacity = 0.35;
                  else if (activeLayer === "residential" && b.category !== "residential") opacity = 0.35;
                  else if (activeLayer === "industrial" && b.category !== "industrial") opacity = 0.35;
                  else if (activeLayer === "circulation") opacity = 0.45;
                  else if (activeLayer === "topography") opacity = 0.45;

                  const pathD = [b.footprint, ...b.holes]
                    .map((ring) => "M" + ring.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z")
                    .join(" ");

                  return (
                    <g
                      key={`bldg-${b.id}`}
                      opacity={opacity}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(b.id);
                      }}
                      onMouseEnter={(e) => {
                        setHoverItem({
                          title: b.title,
                          kanji: b.japaneseName,
                          meta: `Base: +${b.baseY}m · ${b.floors}F (${b.accessibleFloors.length ? `${b.accessibleFloors.join(",")}F Accessible` : "Exterior Only"})`,
                          screenX: e.clientX,
                          screenY: e.clientY,
                        });
                      }}
                      onMouseLeave={() => setHoverItem(null)}
                      cursor="pointer"
                    >
                      <path
                        d={pathD}
                        fillRule="evenodd"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isSelected ? "1.6" : "0.75"}
                        filter={isSelected ? "url(#glowGreen)" : undefined}
                      />
                      {/* Building Number Label */}
                      <text
                        x={b.centroid[0]}
                        y={b.centroid[1]}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={isSelected ? "#ffffff" : isAccessible ? "#4ade80" : "#dbeafe"}
                        fontSize={b.width > 18 || b.depth > 18 ? "6.5" : "5.0"}
                        fontFamily="monospace"
                        fontWeight="700"
                        stroke="#0d151c"
                        strokeWidth="1.2"
                        paintOrder="stroke"
                        pointerEvents="none"
                      >
                        {b.numberLabel}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* 9. Walk-In Entrances & Skybridge Portals */}
              {(activeLayer === "all" || activeLayer === "accessible" || activeLayer === "circulation") && (
                <g id="layer-portals" pointerEvents="none">
                  {SURVEYED_BUILDINGS_CATALOG.flatMap((b) => b.portals).map((portal) => (
                    <g key={portal.id} transform={`translate(${portal.x}, ${portal.z})`}>
                      <polygon
                        points="0,-2.2 2.2,0 0,2.2 -2.2,0"
                        fill={portal.type === "skybridge" ? "#38bdf8" : "#4ade80"}
                        stroke="#0f172a"
                        strokeWidth="0.6"
                        filter="url(#glowGreen)"
                      />
                    </g>
                  ))}
                </g>
              )}

              {/* 10. Gameplay & Investigation Points */}
              <g id="layer-gameplay-points">
                {GAMEPLAY_POINTS.map((spot) => {
                  const isSpawn = spot.type === "spawn";
                  const isLamp = spot.type === "lamp";
                  const isSelected = selectedId === spot.id;

                  return (
                    <g
                      key={spot.id}
                      transform={`translate(${spot.x}, ${spot.z})`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(spot.id);
                      }}
                      onMouseEnter={(e) => {
                        setHoverItem({
                          title: spot.name,
                          meta: spot.description,
                          screenX: e.clientX,
                          screenY: e.clientY,
                        });
                      }}
                      onMouseLeave={() => setHoverItem(null)}
                      cursor="pointer"
                    >
                      {isSpawn ? (
                        <g>
                          <circle r="4.2" fill="#0284c7" stroke="#ffffff" strokeWidth="1.2" />
                          <polygon points="0,-3.2 2.6,2.6 0,1.2 -2.6,2.6" fill="#ffffff" />
                        </g>
                      ) : isLamp ? (
                        <g filter="url(#glowAmber)">
                          <circle r="4.0" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.2" />
                          <circle r="2.0" fill="#fef3c7" />
                        </g>
                      ) : (
                        <g>
                          <circle
                            r="2.6"
                            fill={isSelected ? "#ffffff" : "#eab308"}
                            stroke="#0f172a"
                            strokeWidth="0.8"
                          />
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* 11. Selected Highlight Ring */}
              {selectedBuilding && (
                <circle
                  cx={selectedBuilding.centroid[0]}
                  cy={selectedBuilding.centroid[1]}
                  r={Math.max(selectedBuilding.width, selectedBuilding.depth) / 1.5 + 4}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  pointerEvents="none"
                />
              )}
            {playerPose && expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
            {expeditionSurvey.layer}
            </svg>

            {/* Compass Rose Overlay */}
            <div className={styles.compassRose} aria-label="North compass rose (Oriented 34° East of North)">
              <svg viewBox="-25 -25 50 50">
                <g transform="rotate(-34)">
                  <polygon points="0,-22 5,0 0,-4 -5,0" fill="#ef4444" />
                  <polygon points="0,22 5,0 0,4 -5,0" fill="#64748b" />
                  <text x="0" y="-23" textAnchor="middle" fill="#ef4444" fontSize="8" fontWeight="bold">
                    N
                  </text>
                </g>
              </svg>
              <span className={styles.compassLabel}>GRID 34°E</span>
            </div>

            {/* Scale Bar Overlay */}
            <div className={styles.scaleBarContainer} aria-label="Scale bar (0 to 100 meters)">
              <span className={styles.scaleLabel}>0 — 25 — 50 — 100 METERS</span>
              <svg className={styles.scaleBarSvg} viewBox="0 0 100 12">
                <rect x="0" y="2" width="25" height="4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
                <rect x="25" y="2" width="25" height="4" fill="#475569" stroke="#334155" strokeWidth="0.5" />
                <rect x="50" y="2" width="25" height="4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
                <rect x="75" y="2" width="25" height="4" fill="#475569" stroke="#334155" strokeWidth="0.5" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#cbd5e1" strokeWidth="1" />
                <line x1="25" y1="0" x2="25" y2="8" stroke="#cbd5e1" strokeWidth="1" />
                <line x1="50" y1="0" x2="50" y2="8" stroke="#cbd5e1" strokeWidth="1" />
                <line x1="100" y1="0" x2="100" y2="8" stroke="#cbd5e1" strokeWidth="1" />
              </svg>
            </div>

            {/* Hover Tooltip */}
            {hoverItem && (
              <div
                className={styles.hoverTooltip}
                style={{
                  left: hoverItem.screenX,
                  top: hoverItem.screenY,
                }}
              >
                <span className={styles.hoverTooltipTitle}>{hoverItem.title}</span>
                {hoverItem.kanji && <span className={styles.hoverTooltipKanji}>{hoverItem.kanji}</span>}
                {hoverItem.meta && <span className={styles.hoverTooltipMeta}>{hoverItem.meta}</span>}
              </div>
            )}
          </div>

          {/* Right Side Pane: Architectural Reconnaissance Dossier Drawer */}
          {(selectedBuilding || selectedCoastal || selectedRoute || selectedSpot) && (
            <aside className={styles.dossierDrawer} aria-label="Architectural reconnaissance dossier">
              {/* Building Dossier */}
              {selectedBuilding && (
                <>
                  <div className={styles.dossierHeader}>
                    <button
                      className={styles.dossierCloseBtn}
                      onClick={() => setSelectedId(null)}
                      title="Close drawer"
                    >
                      ✕
                    </button>
                    <span className={styles.dossierBadge}>
                      SURVEY BUILDING · {selectedBuilding.numberLabel}
                    </span>
                    <h2 className={styles.dossierTitle}>{selectedBuilding.title}</h2>
                    <p className={styles.dossierKanji}>{selectedBuilding.japaneseName}</p>
                  </div>

                  <div className={styles.dossierContent}>
                    {/* Accessibility Banner */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Interior Exploration Status</span>
                      <div
                        className={`${styles.accessBadge} ${
                          selectedBuilding.hasAccessibleInterior
                            ? styles.accessBadgeActive
                            : styles.accessBadgeInactive
                        }`}
                      >
                        {selectedBuilding.hasAccessibleInterior
                          ? `✓ Accessible Interior (${selectedBuilding.accessibleFloors.join(", ")}F Modeled)`
                          : "Exterior Facade Only (Inaccessible)"}
                      </div>
                    </div>

                    {/* Architectural Specifications */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Structural Specifications</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Year Built</span>
                          <span className={styles.statVal}>{selectedBuilding.yearBuilt}</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Storeys</span>
                          <span className={styles.statVal}>{selectedBuilding.floors} Floors</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Base Datum</span>
                          <span className={styles.statVal}>+{selectedBuilding.baseY}m MSL</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Roof Crest</span>
                          <span className={styles.statVal}>+{selectedBuilding.roofY}m MSL</span>
                        </div>
                      </div>
                      <p className={styles.proseText}>{selectedBuilding.structureType}</p>
                    </div>

                    {/* Walk-in Portals & Entrances */}
                    {selectedBuilding.portals.length > 0 && (
                      <div className={styles.dossierSection}>
                        <span className={styles.sectionLabel}>Walk-in Portals & Skybridge Openings</span>
                        <ul className={styles.bulletList}>
                          {selectedBuilding.portals.map((p) => (
                            <li key={p.id}>
                              <strong>{p.name}</strong> ({p.type} · {p.floor}F)
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Documented Connections */}
                    {selectedBuilding.connections.length > 0 && (
                      <div className={styles.dossierSection}>
                        <span className={styles.sectionLabel}>Interconnections & Traversal Routes</span>
                        <ul className={styles.bulletList}>
                          {selectedBuilding.connections.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Historical Background */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Historical Intelligence Dossier</span>
                      <p className={styles.proseText}>{selectedBuilding.historicalRole}</p>
                    </div>

                    {/* Preservation & Ruin Condition */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Preservation Survey Condition</span>
                      <p className={styles.proseText}>{selectedBuilding.surveyCondition}</p>
                    </div>
                  </div>

                  <div className={styles.dossierActions}>
                    <button
                      className={styles.centerBtn}
                      onClick={() => centerOn(selectedBuilding.centroid[0], selectedBuilding.centroid[1])}
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}

              {/* Coastal Infrastructure Dossier */}
              {selectedCoastal && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>
                      ✕
                    </button>
                    <span className={styles.dossierBadge}>COASTAL INFRASTRUCTURE</span>
                    <h2 className={styles.dossierTitle}>{selectedCoastal.label}</h2>
                    <p className={styles.dossierKanji}>{selectedCoastal.japaneseName}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Category & Elevation</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Type</span>
                          <span className={styles.statVal}>{selectedCoastal.category.toUpperCase()}</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Elevation</span>
                          <span className={styles.statVal}>+{selectedCoastal.baseY}m MSL</span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Operational Function</span>
                      <p className={styles.proseText}>{selectedCoastal.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button
                      className={styles.centerBtn}
                      onClick={() => centerOn(selectedCoastal.footprint[0][0], selectedCoastal.footprint[0][1])}
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}

              {/* Circulation Route Dossier */}
              {selectedRoute && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>
                      ✕
                    </button>
                    <span className={styles.dossierBadge}>TRAVERSAL ROUTE</span>
                    <h2 className={styles.dossierTitle}>{selectedRoute.name}</h2>
                    <p className={styles.dossierKanji}>{selectedRoute.japaneseName}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Vertical Profile</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Rise Profile</span>
                          <span className={styles.statVal}>+{selectedRoute.y0}m → +{selectedRoute.y1}m</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Width / Steps</span>
                          <span className={styles.statVal}>
                            {selectedRoute.width}m {selectedRoute.steps ? `(${selectedRoute.steps} steps)` : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Route Intelligence</span>
                      <p className={styles.proseText}>{selectedRoute.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button
                      className={styles.centerBtn}
                      onClick={() => centerOn((selectedRoute.from[0] + selectedRoute.to[0]) / 2, (selectedRoute.from[1] + selectedRoute.to[1]) / 2)}
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}

              {/* Landmark / Gameplay Point Dossier */}
              {selectedSpot && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>
                      ✕
                    </button>
                    <span className={styles.dossierBadge}>INVESTIGATION LANDMARK</span>
                    <h2 className={styles.dossierTitle}>{selectedSpot.name}</h2>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Field Coordinates</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Position (X, Z)</span>
                          <span className={styles.statVal}>[{selectedSpot.x}, {selectedSpot.z}]</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Elevation</span>
                          <span className={styles.statVal}>+{selectedSpot.y}m MSL</span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Field Reconnaissance Note</span>
                      <p className={styles.proseText}>{selectedSpot.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button className={styles.centerBtn} onClick={() => centerOn(selectedSpot.x, selectedSpot.z)}>
                      Center on Map
                    </button>
                  </div>
                </>
              )}
            </aside>
          )}
        </div>

        {/* Bottom Legend */}
        <footer className={styles.legend}>
          <span className={styles.legendTitle}>CARTOGRAPHIC LEGEND:</span>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#1d382e", border: "1px solid #4ade80" }} />
            <span>Accessible Interior (1F–3F)</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#22313a", border: "1px solid #546e7a" }} />
            <span>Residential Block</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#33221d", border: "1px solid #c26338" }} />
            <span>Colliery & Industrial</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#362a1c", border: "1px solid #d97706" }} />
            <span>Civic / School / Shrine</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#8c7755", border: "1px solid #b59e72" }} />
            <span>Ishigaki Retaining Wall</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#4ade80", height: "3px" }} />
            <span>Grand Staircase / Flight</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#38bdf8", height: "3px", borderBottom: "1px dashed #ffffff" }} />
            <span>Elevated Skybridge (3F)</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendCircle} style={{ background: "#f59e0b", boxShadow: "0 0 6px #f59e0b" }} />
            <span>Victorian Return Lamp</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendCircle} style={{ background: "#0284c7" }} />
            <span>Dolphin Pier Spawn</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
