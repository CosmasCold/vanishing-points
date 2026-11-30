"use client";

import { catalogSurveyFloorLabel } from "@/lib/expedition/surveyMapping";
import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";

import React, { useState, useRef, useEffect, useMemo } from "react";
import styles from "./FalkenruhSanatoriumSurvey.module.css";
import {
  SurveyBBox,
  PlayerPose,
  CatalogBuilding,
  BuildingFloorPlan,
} from "../../shared/survey/surveyTypes";
import { useSurveyViewport } from "../../shared/survey/useSurveyViewport";
import {
  SurveyCompassRose,
  SurveyScaleBar,
  SurveyPlayerMarker,
} from "../../shared/survey/SurveyWidgets";
import {
  FALKENRUH_MAP_BBOX,
  FALKENRUH_UNDERGROUND_BBOX,
  FALKENRUH_TOPO_CONTOURS,
  FALKENRUH_BUILDINGS_CATALOG,
  FALKENRUH_CIRCULATION_ROUTES,
  FALKENRUH_UNDERGROUND_GALLERIES,
  FALKENRUH_INVESTIGATION_POINTS,
  FALKENRUH_BUILDING_BY_ID,
} from "./falkenruhSpatialCatalog";

export interface FalkenruhSanatoriumSurveyProps {
  onClose: () => void;
  playerPose?: PlayerPose;
  exploredBuildings?: readonly string[];
  discoveredAnchors?: readonly string[];
  initialMode?: "overview" | "floorplan" | "underground";
  initialBuildingId?: string;
}

type SurveyMode = "overview" | "floorplan" | "underground";

export default function FalkenruhSanatoriumSurvey({
  onClose,
  playerPose = {
    x: 0.0,
    y: 2.65,
    z: 58.0,
    feetY: 1.0,
    yaw: 0.0,
    currentFloor: "Central Carriage Avenue",
  },
  exploredBuildings = ["building-a-main-sanatorium"],
  discoveredAnchors = [],
  initialMode = "overview",
  initialBuildingId,
}: FalkenruhSanatoriumSurveyProps) {
  const [mode, setMode] = useState<SurveyMode>(initialMode);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(
    initialBuildingId ?? "building-a-main-sanatorium"
  );
  const [activeFloorIdx, setActiveFloorIdx] = useState<number>(0);
  const [hoverItem, setHoverItem] = useState<{
    title: string;
    sub?: string;
    meta?: string;
    screenX: number;
    screenY: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Active Bounding Box based on Mode
  const activeBBox: SurveyBBox = useMemo(() => {
    if (mode === "underground") return FALKENRUH_UNDERGROUND_BBOX;
    if (mode === "floorplan") {
      const bldg = FALKENRUH_BUILDING_BY_ID[selectedBuildingId];
      if (bldg) {
        const pad = Math.max(bldg.width, bldg.depth) * 0.35 + 8;
        return {
          minX: bldg.centroid[0] - bldg.width / 2 - pad,
          maxX: bldg.centroid[0] + bldg.width / 2 + pad,
          minZ: bldg.centroid[1] - bldg.depth / 2 - pad,
          maxZ: bldg.centroid[1] + bldg.depth / 2 + pad,
          width: bldg.width + pad * 2,
          height: bldg.depth + pad * 2,
        };
      }
    }
    return FALKENRUH_MAP_BBOX;
  }, [mode, selectedBuildingId]);

  const {
    zoom,
    pan,
    isDragging,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleWheel,
    zoomIn,
    zoomOut,
    resetView,
  } = useSurveyViewport({
    bbox: activeBBox,
    minZoom: 0.5,
    maxZoom: 5.0,
    initialZoom: mode === "overview" ? 1.0 : 1.4,
    containerRef,
  });

  const viewBoxStr = `${activeBBox.minX} ${activeBBox.minZ} ${activeBBox.width} ${activeBBox.height}`;

  // Keyboard navigation & dismissal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "m" || e.key === "M") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const selectedBuilding: CatalogBuilding | null = useMemo(
    () => FALKENRUH_BUILDING_BY_ID[selectedBuildingId] || null,
    [selectedBuildingId]
  );

  const activeFloorPlan: BuildingFloorPlan | undefined = useMemo(() => {
    if (!selectedBuilding || !selectedBuilding.floorPlans?.length) return undefined;
    return selectedBuilding.floorPlans[activeFloorIdx] ?? selectedBuilding.floorPlans[0];
  }, [selectedBuilding, activeFloorIdx]);

  const expeditionSurvey = useExpeditionSurvey("case-02", playerPose, { floorLabelAt: (p) => catalogSurveyFloorLabel(p, FALKENRUH_BUILDINGS_CATALOG, FALKENRUH_UNDERGROUND_GALLERIES), elevation: mode === "floorplan" ? activeFloorPlan?.elevationMsl : undefined, underground: mode === "underground" ? true : mode === "overview" ? false : undefined }, 2);

  return (
    <div className={styles.overlay}>
      <div className={styles.sheet}>
        {/* Top Header */}
        {expeditionSurvey.controls}
        <header className={styles.header}>
          <div className={styles.metaBlock}>
            <div className={styles.badge}>CASE 02 · ARCHITECTURAL RECONNAISSANCE</div>
            <h1 className={styles.title}>
              Falkenruh Sanatorium
              <span className={styles.cyrillicTitle}>[Lungenheilstätte Brandenburg]</span>
            </h1>
            <p className={styles.subtitle}>
              Institut für Tuberkuloseforschung & Hydrotherapie · Completed 1905
            </p>
          </div>

          <div className={styles.toolbar}>
            <div className={styles.modeSwitch}>
              <button
                className={`${styles.modeBtn} ${mode === "overview" ? styles.modeBtnActive : ""}`}
                onClick={() => setMode("overview")}
              >
                Campus Surface
              </button>
              <button
                className={`${styles.modeBtn} ${mode === "floorplan" ? styles.modeBtnActive : ""}`}
                onClick={() => setMode("floorplan")}
              >
                Floor Plans
              </button>
              <button
                className={`${styles.modeBtn} ${mode === "underground" ? styles.modeBtnActive : ""}`}
                onClick={() => setMode("underground")}
              >
                Fernwärmetunnel
              </button>
            </div>

            <button className={styles.closeBtn} onClick={onClose}>
              CLOSE [ESC]
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <div className={styles.main}>
          <div
            className={styles.canvasContainer}
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
          >
            <svg
              className={styles.canvas}
              viewBox={viewBoxStr}
              preserveAspectRatio="xMidYMid meet"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <defs>
                <pattern id="campusGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
                </pattern>
              </defs>

              <rect
                x={activeBBox.minX}
                y={activeBBox.minZ}
                width={activeBBox.width}
                height={activeBBox.height}
                fill="#0b0f13"
              />
              <rect
                x={activeBBox.minX}
                y={activeBBox.minZ}
                width={activeBBox.width}
                height={activeBBox.height}
                fill="url(#campusGrid)"
              />

              {/* 1. Topographic Contours */}
              {FALKENRUH_TOPO_CONTOURS.map((topo, i) =>
                topo.paths.map((p, j) => (
                  <path
                    key={`topo-${i}-${j}`}
                    d={p}
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                ))
              )}

              {/* 2. Forest Carriage Avenues & Roads (Overview Mode) */}
              {mode !== "underground" &&
                FALKENRUH_CIRCULATION_ROUTES.map((route) => (
                  <line
                    key={route.id}
                    x1={route.from[0]}
                    y1={route.from[1]}
                    x2={route.to[0]}
                    y2={route.to[1]}
                    stroke="#273544"
                    strokeWidth={route.width}
                    strokeLinecap="round"
                  />
                ))}

              {/* 3. Underground Heating Tunnels (Underground Mode or Ghosted) */}
              {(mode === "underground" || mode === "overview") &&
                FALKENRUH_UNDERGROUND_GALLERIES.filter((gal) => !gal.isSecret || discoveredAnchors.includes(gal.investigationAnchorId ?? "anchor-director-vault")).map((gal) => (
                  <polygon
                    key={gal.id}
                    points={gal.footprint.map(([x, z]) => `${x},${z}`).join(" ")}
                    fill={selectedBuildingId === gal.id ? "#f97316" : "#c2410c"}
                    fillOpacity={mode === "underground" ? 0.75 : 0.3}
                    stroke="#f97316"
                    strokeWidth={mode === "underground" ? 1.2 : 0.6}
                    strokeDasharray="2 2"
                  />
                ))}

              {/* 4. Building Footprints & Room Partitions */}
              {FALKENRUH_BUILDINGS_CATALOG.map((b) => {
                const isSelected = b.id === selectedBuildingId;
                const pathStr = b.footprint.reduce(
                  (acc, pt, idx) => `${acc} ${idx === 0 ? "M" : "L"} ${pt[0]} ${pt[1]}`,
                  ""
                ) + " Z";

                return (
                  <g
                    key={b.id}
                    onClick={() => {
                      setSelectedBuildingId(b.id);
                      if (mode === "overview") setMode("floorplan");
                    }}
                    onMouseEnter={(e) => {
                      setHoverItem({
                        title: b.title,
                        sub: b.historicalRole,
                        meta: `${b.floors} Floors · Plinth +${b.yearBuilt}`,
                        screenX: e.clientX,
                        screenY: e.clientY,
                      });
                    }}
                    onMouseLeave={() => setHoverItem(null)}
                    style={{ cursor: "pointer" }}
                  >
                    <path
                      d={pathStr}
                      fill={
                        isSelected
                          ? "rgba(74, 222, 128, 0.25)"
                          : mode === "underground"
                          ? "rgba(30, 41, 59, 0.4)"
                          : "rgba(30, 41, 59, 0.85)"
                      }
                      stroke={isSelected ? "#4ade80" : "#475569"}
                      strokeWidth={isSelected ? "1.8" : "1.0"}
                    />
                    <text
                      x={b.centroid[0]}
                      y={b.centroid[1]}
                      fill={isSelected ? "#86efac" : "#94a3b8"}
                      fontSize={b.id === "building-a-main-sanatorium" ? "4.5" : "3.5"}
                      fontFamily="monospace"
                      fontWeight="bold"
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      {b.numberLabel}
                    </text>
                  </g>
                );
              })}

              {/* 5. Detailed Floor Plan Rooms (When in Floorplan Mode) */}
              {mode === "floorplan" &&
                activeFloorPlan &&
                activeFloorPlan.rooms.filter((room) => !room.isSecret || discoveredAnchors.includes(selectedBuilding?.investigationAnchorId ?? room.id)).map((room) => {
                  const roomPath = room.bounds.reduce(
                    (acc, pt, idx) => `${acc} ${idx === 0 ? "M" : "L"} ${pt[0]} ${pt[1]}`,
                    ""
                  ) + " Z";
                  return (
                    <g key={room.id}>
                      <path
                        d={roomPath}
                        fill="rgba(56, 189, 248, 0.15)"
                        stroke="#38bdf8"
                        strokeWidth="0.8"
                      />
                      <text
                        x={room.center[0]}
                        y={room.center[1]}
                        fill="#bae6fd"
                        fontSize="2.2"
                        fontFamily="monospace"
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        {room.name.split(" ")[0]}
                      </text>
                    </g>
                  );
                })}

              {/* 6. Investigation Spots & Return Lamp */}
              {FALKENRUH_INVESTIGATION_POINTS.filter((spot) => spot.type !== "evidence" || discoveredAnchors.includes(spot.id)).map((spot) => (
                <g key={spot.id} transform={`translate(${spot.x}, ${spot.z})`}>
                  <circle
                    r="2.2"
                    fill={spot.type === "lamp" ? "#fbbf24" : "#f43f5e"}
                    stroke="#ffffff"
                    strokeWidth="0.6"
                  />
                  <text
                    x="3.2"
                    y="1.0"
                    fill="#f8fafc"
                    fontSize="2.6"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {spot.name.split("(")[0]}
                  </text>
                </g>
              ))}

              {/* 7. Live Investigator Marker */}
              {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} showLabel />}
            {expeditionSurvey.layer}
            </svg>

            {/* Widgets */}
            <div style={{ position: "absolute", top: 16, right: 16 }}>
              <SurveyCompassRose />
            </div>
            <div style={{ position: "absolute", bottom: 16, left: 16 }}>
              <SurveyScaleBar meters={50} />
            </div>
          </div>

          {/* Right Detail Sidebar */}
          <aside className={styles.sidebar}>
            {selectedBuilding ? (
              <>
                <div className={styles.sidebarHeader}>
                  <div className={styles.buildingCode}>{selectedBuilding.numberLabel} · MEDICAL SURVEY</div>
                  <h2 className={styles.buildingName}>{selectedBuilding.title}</h2>
                  <p className={styles.buildingHName}>{selectedBuilding.historicalRole}</p>
                </div>

                <div className={styles.sidebarBody}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>Built</span>
                      <span className={styles.metaValue}>{selectedBuilding.yearBuilt}</span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>Height</span>
                      <span className={styles.metaValue}>{selectedBuilding.roofY}m</span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>Category</span>
                      <span className={styles.metaValue}>{selectedBuilding.category.toUpperCase()}</span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>Status</span>
                      <span className={styles.metaValue}>ACCESSIBLE</span>
                    </div>
                  </div>

                  <p className={styles.descBlock}>{selectedBuilding.structureType}</p>

                  {/* Floor Plan Level Selector */}
                  {selectedBuilding.floorPlans && selectedBuilding.floorPlans.length > 0 && (
                    <div className={styles.floorSelector}>
                      <span className={styles.floorTitle}>FLOOR SELECTION</span>
                      <div className={styles.floorTabs}>
                        {selectedBuilding.floorPlans.map((fp, idx) => (
                          <button
                            key={fp.floorNumber}
                            className={`${styles.floorTab} ${idx === activeFloorIdx ? styles.floorTabActive : ""}`}
                            onClick={() => {
                              setActiveFloorIdx(idx);
                              setMode("floorplan");
                            }}
                          >
                            {fp.floorLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className={styles.sidebarBody}>
                <p>Select any pavilion or facility on the survey map to view architectural schematics.</p>
              </div>
            )}
          </aside>
        </div>

        {/* Hover Tooltip */}
        {hoverItem && (
          <div
            className={styles.tooltip}
            style={{ left: hoverItem.screenX, top: hoverItem.screenY }}
          >
            <span className={styles.tooltipTitle}>{hoverItem.title}</span>
            {hoverItem.sub && <span className={styles.tooltipSub}>{hoverItem.sub}</span>}
            {hoverItem.meta && <span className={styles.tooltipMeta}>{hoverItem.meta}</span>}
          </div>
        )}

        {/* Legend Bottom Bar */}
        <footer className={styles.legend}>
          <div className={styles.legendItems}>
            <div className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: "#4ade80" }} />
              <span>Current Investigator Position [X: {playerPose.x.toFixed(1)}, Z: {playerPose.z.toFixed(1)}]</span>
            </div>
            <div className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: "#fbbf24" }} />
              <span>Victorian Return Lamp</span>
            </div>
            <div className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: "#f97316" }} />
              <span>Subterranean Heating Tunnels (-3.5m)</span>
            </div>
          </div>
          <div>PRESS [M] OR [ESC] TO DISMISS SURVEY</div>
        </footer>
      </div>
    </div>
  );
}
