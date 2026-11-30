"use client";

import { catalogSurveyFloorLabel } from "@/lib/expedition/surveyMapping";
import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import styles from "./KalyraSettlementSurvey.module.css";
import {
  SurveyBBox,
  PlayerPose,
  CatalogBuilding,
  BuildingFloorPlan,
  UndergroundGallery,
  CirculationRoute,
  InvestigationSpot,
} from "../../shared/survey/surveyTypes";
import { useSurveyViewport } from "../../shared/survey/useSurveyViewport";
import {
  SurveyCompassRose,
  SurveyScaleBar,
  SurveyPlayerMarker,
} from "../../shared/survey/SurveyWidgets";
import {
  KALYRA_MAP_BBOX,
  KALYRA_UNDERGROUND_BBOX,
  MEDITERRANEAN_COASTLINE,
  KALYRA_TOPO_CONTOURS,
  KALYRA_BUILDINGS_CATALOG,
  KALYRA_CIRCULATION_ROUTES,
  KALYRA_UNDERGROUND_GALLERIES,
  KALYRA_INVESTIGATION_POINTS,
  KALYRA_BUILDING_BY_ID,
  KALYRA_GALLERY_BY_ID,
  KALYRA_ROUTE_BY_ID,
  KALYRA_SPOT_BY_ID,
} from "./kalyraSpatialCatalog";

export interface KalyraSettlementSurveyProps {
  onClose: () => void;
  playerPose?: PlayerPose;
  exploredBuildings?: readonly string[];
  discoveredAnchors?: readonly string[];
  initialMode?: "overview" | "floorplan" | "underground";
  initialBuildingId?: string;
}

type SurveyMode = "overview" | "floorplan" | "underground";
type LayerFilter = "all" | "hotel" | "residential" | "commercial" | "civic" | "industrial" | "accessible";

export default function KalyraSettlementSurvey({
  onClose,
  playerPose = {
    x: 0.0,
    y: 2.65,
    z: 54.0,
    feetY: 1.0,
    yaw: 0.0,
  },
  exploredBuildings = ["grand-hotel-kalyra", "sunset-court"],
  discoveredAnchors = [],
  initialMode = "overview",
  initialBuildingId,
}: KalyraSettlementSurveyProps) {
  const [mode, setMode] = useState<SurveyMode>(initialMode);
  const [activeLayer, setActiveLayer] = useState<LayerFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(initialBuildingId ?? "grand-hotel-kalyra");
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>("grand-hotel-kalyra");
  const [activeFloorIdx, setActiveFloorIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");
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
    if (mode === "underground") return KALYRA_UNDERGROUND_BBOX;
    if (mode === "floorplan") {
      const bldg = KALYRA_BUILDING_BY_ID[selectedBuildingId];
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
    return KALYRA_MAP_BBOX;
  }, [mode, selectedBuildingId]);

  // Viewport navigation hook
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
    centerOn,
  } = useSurveyViewport({
    bbox: activeBBox,
    minZoom: 0.6,
    maxZoom: 5.5,
    initialZoom: mode === "overview" ? 1.0 : 1.35,
    containerRef,
  });

  // Selected item lookups
  const selectedBuilding: CatalogBuilding | null = useMemo(() => {
    if (!selectedId) return null;
    return KALYRA_BUILDING_BY_ID[selectedId] || null;
  }, [selectedId]);

  const selectedGallery: UndergroundGallery | null = useMemo(() => {
    if (!selectedId || selectedBuilding) return null;
    return KALYRA_GALLERY_BY_ID[selectedId] || null;
  }, [selectedId, selectedBuilding]);

  const selectedRoute: CirculationRoute | null = useMemo(() => {
    if (!selectedId || selectedBuilding || selectedGallery) return null;
    return KALYRA_ROUTE_BY_ID[selectedId] || null;
  }, [selectedId, selectedBuilding, selectedGallery]);

  const selectedSpot: InvestigationSpot | null = useMemo(() => {
    if (!selectedId || selectedBuilding || selectedGallery || selectedRoute) return null;
    return KALYRA_SPOT_BY_ID[selectedId] || null;
  }, [selectedId, selectedBuilding, selectedGallery, selectedRoute]);

  // Filtered buildings list
  const filteredBuildings = useMemo(() => {
    return KALYRA_BUILDINGS_CATALOG.filter((b) => {
      if (activeLayer === "accessible" && !b.hasAccessibleInterior) return false;
      if (activeLayer !== "all" && activeLayer !== "accessible" && b.category !== activeLayer) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          b.id.toLowerCase().includes(q) ||
          b.numberLabel.toLowerCase().includes(q) ||
          b.title.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeLayer, searchQuery]);

  // Current floor plan object for floorplan mode
  const currentBuilding = KALYRA_BUILDING_BY_ID[selectedBuildingId] || KALYRA_BUILDINGS_CATALOG[0];
  const currentFloorPlan: BuildingFloorPlan | null = useMemo(() => {
    if (!currentBuilding.floorPlans || currentBuilding.floorPlans.length === 0) return null;
    return currentBuilding.floorPlans[activeFloorIdx] || currentBuilding.floorPlans[0];
  }, [currentBuilding, activeFloorIdx]);

  // Center on player
  const handleLocatePlayer = useCallback(() => {
    centerOn(playerPose.x, playerPose.z);
  }, [centerOn, playerPose]);

  // Switch to floor plan inspection
  const handleInspectBuildingFloor = useCallback((buildingId: string) => {
    setSelectedBuildingId(buildingId);
    setSelectedId(buildingId);
    setActiveFloorIdx(0);
    setMode("floorplan");
  }, []);

  // Keyboard navigation & Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "KeyM" || e.code === "Escape") {
        if (selectedId && mode === "overview") {
          setSelectedId(null);
        } else if (mode !== "overview") {
          setMode("overview");
        } else {
          onClose();
        }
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
  }, [selectedId, mode, onClose, zoomIn, zoomOut, resetView]);

  const viewBoxStr = `${activeBBox.minX} ${activeBBox.minZ} ${activeBBox.width} ${activeBBox.height}`;

  const expeditionSurvey = useExpeditionSurvey("case-15", playerPose, { floorLabelAt: (p) => catalogSurveyFloorLabel(p, KALYRA_BUILDINGS_CATALOG, KALYRA_UNDERGROUND_GALLERIES), elevation: mode === "floorplan" ? currentFloorPlan?.elevationMsl : undefined, underground: mode === "underground" ? true : mode === "overview" ? false : undefined }, 2);

  return (
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Kalyra Municipal Reconnaissance Survey"
    >
      <div className={styles.sheet} ref={containerRef}>
        {/* Top Header */}
        {expeditionSurvey.controls}
        <header className={styles.header}>
          <div className={styles.metaBlock}>
            <span className={styles.badge}>
              ARCHIVAL FIELD DOSSIER · CASE 15 · EASTERN MEDITERRANEAN
            </span>
            <h1 className={styles.title}>
              KALYRA: MUNICIPAL RECONNAISSANCE SURVEY
              <span className={styles.cyrillicTitle}>ΚΑΛΥΡΑ · ΔΗΜΟΤΙΚΗ ΧΑΡΤΟΓΡΑΦΗΣΗ</span>
            </h1>
            <p className={styles.subtitle}>
              FAMAGUSTA DISTRICT 35°07&apos;N · MEDITERRANEAN COASTLINE · ELEVATION DATUM +0.0m MSL · JULY 1974
            </p>
          </div>

          <div className={styles.toolbar}>
            {/* Mode Switcher Tabs */}
            <nav className={styles.modeTabs} aria-label="Survey modes">
              <button
                className={`${styles.modeTab} ${mode === "overview" ? styles.modeTabActive : ""}`}
                onClick={() => {
                  setMode("overview");
                  resetView();
                }}
              >
                🗺 Municipal Overview
              </button>
              <button
                className={`${styles.modeTab} ${mode === "floorplan" ? styles.modeTabActive : ""}`}
                onClick={() => {
                  setMode("floorplan");
                  resetView();
                }}
              >
                🏛 Building Floor Plans
              </button>
              <button
                className={`${styles.modeTab} ${mode === "underground" ? styles.modeTabActive : ""}`}
                onClick={() => {
                  setMode("underground");
                  resetView();
                }}
              >
                ⛏ Subterranean Network
              </button>
            </nav>

            <button
              className={styles.closeBtn}
              onClick={onClose}
              title="Close Survey (Key Esc / M)"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Secondary Bar: Layer filters & Search */}
        <div className={styles.filterBar}>
          {mode === "overview" && (
            <div className={styles.categoryPills}>
              {(["all", "hotel", "residential", "commercial", "civic", "industrial", "accessible"] as LayerFilter[]).map((cat) => (
                <button
                  key={cat}
                  className={`${styles.catPill} ${activeLayer === cat ? styles.catPillActive : ""}`}
                  onClick={() => setActiveLayer(cat)}
                >
                  {cat === "all" ? "All Sectors" : cat.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          {mode === "floorplan" && (
            <div className={styles.floorSelectorBar}>
              <span className={styles.bldgLabel}>
                {currentBuilding.numberLabel} · {currentBuilding.title}
              </span>
              <div className={styles.floorTabs}>
                {currentBuilding.floorPlans?.map((fp, idx) => (
                  <button
                    key={idx}
                    className={`${styles.floorTab} ${activeFloorIdx === idx ? styles.floorTabActive : ""}`}
                    onClick={() => setActiveFloorIdx(idx)}
                  >
                    {fp.floorLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={styles.searchBlock}>
            <input
              type="text"
              placeholder="Search buildings or rooms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
            {searchQuery && (
              <button className={styles.clearSearch} onClick={() => setSearchQuery("")}>
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Main Body */}
        <div className={styles.mainContainer}>
          {/* Interactive Vector Survey Canvas */}
          <div
            className={styles.mapViewport}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
            style={{ cursor: isDragging ? "grabbing" : "crosshair" }}
          >
            <svg
              className={styles.surveySvg}
              viewBox={viewBoxStr}
              preserveAspectRatio="xMidYMid meet"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <defs>
                <pattern id="sea-waves" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 0 10 Q 5 5, 10 10 T 20 10" fill="none" stroke="#2563eb" strokeWidth="0.5" opacity="0.35" />
                </pattern>
                <pattern id="sand-hatch" width="12" height="12" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="12" y2="12" stroke="#d97706" strokeWidth="0.4" opacity="0.3" />
                </pattern>
                <filter id="anchor-glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* 1. Mediterranean Sea Basin */}
              <rect
                x={activeBBox.minX}
                y={116.0}
                width={activeBBox.width}
                height={activeBBox.maxZ - 116.0}
                fill="#0f2942"
              />
              <rect
                x={activeBBox.minX}
                y={116.0}
                width={activeBBox.width}
                height={activeBBox.maxZ - 116.0}
                fill="url(#sea-waves)"
              />

              {/* 2. Sandy Beach Band (Z: 65 to 116) */}
              <rect
                x={activeBBox.minX}
                y={65.0}
                width={activeBBox.width}
                height={51.0}
                fill="#2c2417"
              />
              <rect
                x={activeBBox.minX}
                y={65.0}
                width={activeBBox.width}
                height={51.0}
                fill="url(#sand-hatch)"
              />

              {/* 3. Mediterranean Coastline Vectors */}
              <polyline
                points={MEDITERRANEAN_COASTLINE.map(([x, z]) => `${x},${z}`).join(" ")}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.2"
                strokeDasharray="4 2"
              />

              {/* Topographic Contours */}
              {KALYRA_TOPO_CONTOURS.map((topo, idx) => (
                <path
                  key={`topo-${idx}`}
                  d={topo.paths.join(" ")}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="0.6"
                  strokeDasharray="2 4"
                />
              ))}

              {/* 4. Circulation Roads & Boulevards */}
              {KALYRA_CIRCULATION_ROUTES.map((route) => {
                if (mode === "underground" && route.type !== "tunnel") return null;
                const isUnderground = route.type === "tunnel";
                return (
                  <line
                    key={route.id}
                    x1={route.from[0]}
                    y1={route.from[1]}
                    x2={route.to[0]}
                    y2={route.to[1]}
                    stroke={isUnderground ? "#ec4899" : "#475569"}
                    strokeWidth={isUnderground ? 3.5 : 5.0}
                    strokeDasharray={isUnderground ? "3 3" : undefined}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* 5. Subterranean Galleries (Underground Mode) */}
              {(mode === "underground" || mode === "overview") &&
                KALYRA_UNDERGROUND_GALLERIES.filter((gal) => !gal.isSecret || discoveredAnchors.includes(gal.investigationAnchorId ?? gal.id)).map((gal) => (
                  <polygon
                    key={gal.id}
                    points={gal.footprint.map(([x, z]) => `${x},${z}`).join(" ")}
                    fill={selectedId === gal.id ? "#f43f5e" : "#881337"}
                    fillOpacity={mode === "underground" ? 0.75 : 0.3}
                    stroke="#f43f5e"
                    strokeWidth={mode === "underground" ? 1.0 : 0.6}
                    strokeDasharray="2 2"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(gal.id);
                    }}
                  />
                ))}

              {/* 6. Building Footprints (Overview Mode) */}
              {mode === "overview" &&
                filteredBuildings.map((bldg) => {
                  const isSelected = selectedId === bldg.id;
                  const isExplored = exploredBuildings.includes(bldg.id);
                  const isAccessible = bldg.hasAccessibleInterior;

                  return (
                    <g key={bldg.id} className={styles.buildingGroup}>
                      <polygon
                        points={bldg.footprint.map(([x, z]) => `${x},${z}`).join(" ")}
                        fill={
                          isSelected
                            ? "#38bdf8"
                            : isExplored
                              ? "#1e293b"
                              : "#0f172a"
                        }
                        fillOpacity={isSelected ? 0.85 : 0.65}
                        stroke={
                          isSelected
                            ? "#7dd3fc"
                            : isAccessible
                              ? "#f59e0b"
                              : "#334155"
                        }
                        strokeWidth={isSelected ? 1.8 : 0.9}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(bldg.id);
                        }}
                        onMouseEnter={(e) => {
                          setHoverItem({
                            title: bldg.title,
                            sub: `${bldg.floors} Floors · ${bldg.yearBuilt}`,
                            meta: bldg.surveyCondition,
                            screenX: e.clientX,
                            screenY: e.clientY,
                          });
                        }}
                        onMouseLeave={() => setHoverItem(null)}
                      />
                      {/* Building Number Label */}
                      <text
                        x={bldg.centroid[0]}
                        y={bldg.centroid[1] + 1.5}
                        fill={isSelected ? "#020617" : "#cbd5e1"}
                        fontSize="3.8"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                        pointerEvents="none"
                      >
                        {bldg.numberLabel}
                      </text>
                    </g>
                  );
                })}

              {/* 7. Detailed Floor Plan Rooms (Floorplan Mode) */}
              {mode === "floorplan" && currentFloorPlan && (
                <g className={styles.floorplanGroup}>
                  {/* Outer Footprint */}
                  <polygon
                    points={currentFloorPlan.footprint.map(([x, z]) => `${x},${z}`).join(" ")}
                    fill="#0f172a"
                    stroke="#64748b"
                    strokeWidth="1.2"
                  />
                  {/* Interior Rooms */}
                  {currentFloorPlan.rooms.filter((room) => !room.isSecret || discoveredAnchors.includes(room.id)).map((room) => (
                    <g key={room.id}>
                      <polygon
                        points={room.bounds.map(([x, z]) => `${x},${z}`).join(" ")}
                        fill={selectedId === room.id ? "#38bdf8" : "#1e293b"}
                        fillOpacity={0.7}
                        stroke="#0ea5e9"
                        strokeWidth="0.8"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(room.id);
                        }}
                      />
                      <text
                        x={room.center[0]}
                        y={room.center[1] + 0.8}
                        fill="#f8fafc"
                        fontSize="2.4"
                        fontFamily="monospace"
                        textAnchor="middle"
                        pointerEvents="none"
                      >
                        {room.name}
                      </text>
                    </g>
                  ))}
                </g>
              )}

              {/* 8. Investigation Evidence Anchors & Return Lamp */}
              {KALYRA_INVESTIGATION_POINTS.map((spot) => (
                <g
                  key={spot.id}
                  transform={`translate(${spot.x}, ${spot.z})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(spot.id);
                  }}
                  filter="url(#anchor-glow)"
                >
                  <circle
                    r={spot.id === "spot-lamp" ? 3.0 : 2.2}
                    fill={spot.id === "spot-lamp" ? "#10b981" : "#eab308"}
                    stroke="#ffffff"
                    strokeWidth="0.6"
                  />
                  <text
                    y="0.8"
                    fill="#000000"
                    fontSize="2.0"
                    fontWeight="bold"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {spot.id === "spot-lamp" ? "★" : "!"}
                  </text>
                </g>
              ))}

              {/* 9. Live Investigator Player Marker */}
              <SurveyPlayerMarker
                pose={playerPose}
                showLabel
              />
            {expeditionSurvey.layer}
            </svg>

            {/* Widgets */}
            <div className={styles.widgetsLayer}>
              <div className={styles.compassWrapper}>
                <SurveyCompassRose />
              </div>
              <div className={styles.scaleWrapper}>
                <SurveyScaleBar meters={100} />
              </div>
              <div className={styles.viewportControls}>
                <button onClick={zoomIn} title="Zoom In (+)">+</button>
                <button onClick={zoomOut} title="Zoom Out (-)">−</button>
                <button onClick={resetView} title="Reset View (0)">⟲</button>
                <button onClick={handleLocatePlayer} title="Locate Player">📍</button>
              </div>
            </div>

            {/* Hover card */}
            {hoverItem && (
              <div
                className={styles.hoverTooltip}
                style={{ left: hoverItem.screenX + 12, top: hoverItem.screenY + 12 }}
              >
                <strong>{hoverItem.title}</strong>
                {hoverItem.sub && <span>{hoverItem.sub}</span>}
                {hoverItem.meta && <small>{hoverItem.meta}</small>}
              </div>
            )}
          </div>

          {/* Right Inspector Drawer */}
          <aside className={styles.inspectorDrawer} aria-label="Survey metadata inspector">
            {selectedBuilding ? (
              <div className={styles.inspectorContent}>
                <div className={styles.drawerHeader}>
                  <span className={styles.bldgNumBadge}>{selectedBuilding.numberLabel}</span>
                  <div>
                    <h2 className={styles.drawerTitle}>{selectedBuilding.title}</h2>
                    <span className={styles.drawerCategory}>{selectedBuilding.category.toUpperCase()} SECTOR</span>
                  </div>
                </div>

                <div className={styles.sectionBlock}>
                  <h3>HISTORICAL RECONNAISSANCE</h3>
                  <p>{selectedBuilding.historicalRole}</p>
                </div>

                <div className={styles.metaGrid}>
                  <div><span>Structure:</span><strong>{selectedBuilding.structureType}</strong></div>
                  <div><span>Built:</span><strong>{selectedBuilding.yearBuilt}</strong></div>
                  <div><span>Floors:</span><strong>{selectedBuilding.floors} Levels</strong></div>
                  <div><span>Datum:</span><strong>+{selectedBuilding.baseY}m MSL</strong></div>
                </div>

                <div className={styles.sectionBlock}>
                  <h3>CONDITION AUDIT</h3>
                  <div className={styles.conditionTag}>{selectedBuilding.surveyCondition}</div>
                </div>

                {selectedBuilding.hasAccessibleInterior && (
                  <button
                    className={styles.inspectFloorBtn}
                    onClick={() => handleInspectBuildingFloor(selectedBuilding.id)}
                  >
                    🏢 Inspect Building Floor Plans
                  </button>
                )}

                <div className={styles.portalsList}>
                  <h3>ENTRY POINTS & CIRCULATION</h3>
                  {selectedBuilding.portals.map((p) => (
                    <div key={p.id} className={styles.portalItem}>
                      <span className={styles.portalDot} />
                      <div>
                        <strong>{p.name}</strong>
                        <small>Coords ({p.x.toFixed(1)}, {p.z.toFixed(1)})</small>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : selectedSpot ? (
              <div className={styles.inspectorContent}>
                <h2>{selectedSpot.name}</h2>
                <div className={styles.conditionTag}>INVESTIGATION ANCHOR</div>
                <p>Coordinates: X {selectedSpot.x.toFixed(1)}, Z {selectedSpot.z.toFixed(1)}</p>
                <p>Elevation: {selectedSpot.y.toFixed(1)}m MSL</p>
              </div>
            ) : (
              <div className={styles.emptyInspector}>
                <p>Click on any building footprint, portal, or evidence marker to inspect architectural records.</p>
              </div>
            )}
          </aside>
        </div>

        {/* Footer */}
        <footer className={styles.footer}>
          <div className={styles.footerStatus}>
            <span>INVESTIGATOR ELEVATION: {playerPose.feetY.toFixed(1)}m MSL</span>
            <span>GRID DATUM: WGS84 / 35°07&apos;N</span>
            <span>BUILDINGS CATALOGED: {KALYRA_BUILDINGS_CATALOG.length}</span>
          </div>
          <span className={styles.footerHint}>
            Scroll to zoom · Drag to pan · Click footprint to inspect · Press M to return to field exploration
          </span>
        </footer>
      </div>
    </div>
  );
}
