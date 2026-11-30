"use client";

import { catalogSurveyFloorLabel } from "@/lib/expedition/surveyMapping";
import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import styles from "./VeyrskSettlementSurvey.module.css";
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
import {
  SurveyCompassRose,
  SurveyScaleBar,
  SurveyPlayerMarker,
} from "../../shared/survey/SurveyWidgets";
import {
  VEYRSK_MAP_BBOX,
  VEYRSK_UNDERGROUND_BBOX,
  FJORD_COASTLINE,
  VEYRSK_TOPO_CONTOURS,
  VEYRSK_BUILDINGS_CATALOG,
  VEYRSK_CIRCULATION_ROUTES,
  VEYRSK_UNDERGROUND_GALLERIES,
  VEYRSK_INVESTIGATION_POINTS,
  VEYRSK_BUILDING_BY_ID,
  VEYRSK_GALLERY_BY_ID,
  VEYRSK_ROUTE_BY_ID,
  VEYRSK_SPOT_BY_ID,
} from "./veyrskSpatialCatalog";

export interface VeyrskSettlementSurveyProps {
  onClose: () => void;
  playerPose?: PlayerPose;
  exploredBuildings?: readonly string[];
  discoveredAnchors?: readonly string[];
  initialMode?: "overview" | "floorplan" | "underground";
  initialBuildingId?: string;
}

type SurveyMode = "overview" | "floorplan" | "underground";
type LayerFilter = "all" | "civic" | "residential" | "industrial" | "mining" | "accessible";

export default function VeyrskSettlementSurvey({
  onClose,
  playerPose = {
    x: -6.0,
    y: 2.45,
    z: 138.0,
    feetY: 0.8,
    yaw: 0.0,
  },
  exploredBuildings = ["dom-kultury", "block-04", "morskoy-sklad"],
  discoveredAnchors = [],
  initialMode = "overview",
  initialBuildingId,
}: VeyrskSettlementSurveyProps) {
  const [mode, setMode] = useState<SurveyMode>(initialMode);
  const [activeLayer, setActiveLayer] = useState<LayerFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(initialBuildingId ?? "dom-kultury");
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>("dom-kultury");
  const [activeFloorIdx, setActiveFloorIdx] = useState<number>(0);
  const [undergroundLevel, setUndergroundLevel] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hoverItem, setHoverItem] = useState<{
    title: string;
    cyrillic?: string;
    meta?: string;
    screenX: number;
    screenY: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Active Bounding Box based on Mode
  const activeBBox: SurveyBBox = useMemo(() => {
    if (mode === "underground") return VEYRSK_UNDERGROUND_BBOX;
    if (mode === "floorplan") {
      const bldg = VEYRSK_BUILDING_BY_ID[selectedBuildingId];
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
    return VEYRSK_MAP_BBOX;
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
    return VEYRSK_BUILDING_BY_ID[selectedId] || null;
  }, [selectedId]);

  const selectedGallery: UndergroundGallery | null = useMemo(() => {
    if (!selectedId || selectedBuilding) return null;
    return VEYRSK_GALLERY_BY_ID[selectedId] || null;
  }, [selectedId, selectedBuilding]);

  const selectedRoute: CirculationRoute | null = useMemo(() => {
    if (!selectedId || selectedBuilding || selectedGallery) return null;
    return VEYRSK_ROUTE_BY_ID[selectedId] || null;
  }, [selectedId, selectedBuilding, selectedGallery]);

  const selectedSpot: InvestigationSpot | null = useMemo(() => {
    if (!selectedId || selectedBuilding || selectedGallery || selectedRoute) return null;
    return VEYRSK_SPOT_BY_ID[selectedId] || null;
  }, [selectedId, selectedBuilding, selectedGallery, selectedRoute]);

  // Filtered buildings list
  const filteredBuildings = useMemo(() => {
    return VEYRSK_BUILDINGS_CATALOG.filter((b) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          b.id.toLowerCase().includes(q) ||
          b.numberLabel.toLowerCase().includes(q) ||
          b.title.toLowerCase().includes(q) ||
          (b.cyrillicName && b.cyrillicName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [searchQuery]);

  // Current floor plan object for floorplan mode
  const currentBuilding = VEYRSK_BUILDING_BY_ID[selectedBuildingId] || VEYRSK_BUILDINGS_CATALOG[0];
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

  const expeditionSurvey = useExpeditionSurvey("case-13", playerPose, { floorLabelAt: (p) => catalogSurveyFloorLabel(p, VEYRSK_BUILDINGS_CATALOG, VEYRSK_UNDERGROUND_GALLERIES), elevation: mode === "floorplan" ? currentFloorPlan?.elevationMsl : undefined, underground: mode === "underground" ? true : mode === "overview" ? false : undefined }, 2);

  return (
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Veyrsk Settlement Reconnaissance Survey"
    >
      <div className={styles.sheet} ref={containerRef}>
        {/* Top Header */}
        {expeditionSurvey.controls}
        <header className={styles.header}>
          <div className={styles.metaBlock}>
            <span className={styles.badge}>
              ARCHIVAL FIELD DOSSIER · CASE 13 · HIGH ARCTIC
            </span>
            <h1 className={styles.title}>
              VEYRSK: SETTLEMENT RECONNAISSANCE SURVEY
              <span className={styles.cyrillicTitle}>ВЕЙРСК · ТОПОГРАФИЧЕСКИЙ ПЛАН И РЕКОГНОСЦИРОВКА</span>
            </h1>
            <p className={styles.subtitle}>
              BILLEFJORDEN 78°39&apos;N · SVALBARD ARCHIPELAGO · TRUST ARKTIKUGOL · ELEVATION DATUM +0.0m MSL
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
                🗺 Settlement Overview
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
                ⛏ Underground Mine Network
              </button>
            </nav>

            {/* Layer Filters (Overview Mode) */}
            {mode === "overview" && (
              <div className={styles.layerFilters} aria-label="Layer filters">
                <button
                  className={`${styles.filterBtn} ${activeLayer === "all" ? styles.filterBtnActive : ""}`}
                  onClick={() => setActiveLayer("all")}
                >
                  All
                </button>
                <button
                  className={`${styles.filterBtn} ${activeLayer === "civic" ? styles.filterBtnActive : ""}`}
                  onClick={() => setActiveLayer("civic")}
                >
                  Civic
                </button>
                <button
                  className={`${styles.filterBtn} ${activeLayer === "residential" ? styles.filterBtnActive : ""}`}
                  onClick={() => setActiveLayer("residential")}
                >
                  Residential
                </button>
                <button
                  className={`${styles.filterBtn} ${activeLayer === "industrial" ? styles.filterBtnActive : ""}`}
                  onClick={() => setActiveLayer("industrial")}
                >
                  Industrial
                </button>
                <button
                  className={`${styles.filterBtn} ${activeLayer === "mining" ? styles.filterBtnActive : ""}`}
                  onClick={() => setActiveLayer("mining")}
                >
                  Mining
                </button>
                <button
                  className={`${styles.filterBtn} ${activeLayer === "accessible" ? styles.filterBtnActive : ""}`}
                  onClick={() => setActiveLayer("accessible")}
                >
                  Accessible
                </button>
              </div>
            )}

            {/* Search Box */}
            <div className={styles.searchBox}>
              <span className={styles.searchIcon}>🔍</span>
              <input
                type="text"
                placeholder="Find structure..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
                aria-label="Search surveyed structures"
              />
            </div>

            {/* Locate Player */}
            <button
              className={styles.locateBtn}
              onClick={handleLocatePlayer}
              title="Locate current investigator position"
            >
              📍 Locate Investigator
            </button>

            {/* Zoom Controls */}
            <div className={styles.zoomGroup} aria-label="Zoom controls">
              <button className={styles.zoomBtn} onClick={zoomIn} title="Zoom in (+)">+</button>
              <button className={styles.zoomBtn} onClick={zoomOut} title="Zoom out (-)">−</button>
              <button className={styles.zoomBtn} onClick={resetView} title="Reset view">Fit</button>
            </div>

            {/* Close */}
            <button className={styles.closeBtn} onClick={onClose} title="Close Survey (M or Esc)">
              Close · Esc
            </button>
          </div>
        </header>

        {/* Subheader: Floor Plan or Underground Selector */}
        {mode === "floorplan" && (
          <div className={styles.subHeader}>
            <div className={styles.breadcrumb}>
              <button className={styles.breadcrumbBtn} onClick={() => setMode("overview")}>
                ← Settlement Overview
              </button>
              <span>/</span>
              <strong>{currentBuilding.title}</strong>
              <span className={styles.cyrillicTitle}>{currentBuilding.cyrillicName}</span>
            </div>

            {/* Floor Selector */}
            {currentBuilding.floorPlans && currentBuilding.floorPlans.length > 0 && (
              <div className={styles.floorSelector}>
                <span className={styles.floorLabel}>LEVEL SELECTOR:</span>
                {currentBuilding.floorPlans.map((fp, idx) => (
                  <button
                    key={`fp-${fp.floorNumber}`}
                    className={`${styles.floorBtn} ${activeFloorIdx === idx ? styles.floorBtnActive : ""}`}
                    onClick={() => setActiveFloorIdx(idx)}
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
              <button className={styles.breadcrumbBtn} onClick={() => setMode("overview")}>
                ← Settlement Overview
              </button>
              <span>/</span>
              <strong>Shtolnya No. 1 Subterranean Mining & Archival Complex</strong>
              <span className={styles.cyrillicTitle}>Штольня №1 · Горные выработки и Спецархив</span>
            </div>

            {/* Underground Level Filter */}
            <div className={styles.floorSelector}>
              <span className={styles.floorLabel}>DEPTH HORIZON:</span>
              <button
                className={`${styles.floorBtn} ${undergroundLevel === "all" ? styles.floorBtnActive : ""}`}
                onClick={() => setUndergroundLevel("all")}
              >
                All Levels (Composite)
              </button>
              <button
                className={`${styles.floorBtn} ${undergroundLevel === "L-1" ? styles.floorBtnActive : ""}`}
                onClick={() => setUndergroundLevel("L-1")}
              >
                L-1: Incline Ramp (+5m → -6m)
              </button>
              <button
                className={`${styles.floorBtn} ${undergroundLevel === "L-2" ? styles.floorBtnActive : ""}`}
                onClick={() => setUndergroundLevel("L-2")}
              >
                L-2: Main Haulage (-6m)
              </button>
              <button
                className={`${styles.floorBtn} ${undergroundLevel === "L-3" ? styles.floorBtnActive : ""}`}
                onClick={() => setUndergroundLevel("L-3")}
              >
                L-3: Archival Vault (-8m)
              </button>
            </div>
          </div>
        )}

        {/* Main Body */}
        <div className={styles.body}>
          {/* Map Viewport */}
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
                {/* Cartographic Coordinate Grid */}
                <pattern id="surveyGrid25" width="25" height="25" patternUnits="userSpaceOnUse">
                  <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#172733" strokeWidth="0.3" strokeDasharray="1 3" />
                </pattern>
                {/* Teplotrassa Pipe Hatch */}
                <pattern id="teploHatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="4" stroke="#d97706" strokeWidth="0.8" />
                </pattern>
                {/* Secret Vault Security Hatch */}
                <pattern id="secretVaultHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#ef4444" strokeWidth="1.0" />
                </pattern>
                {/* Fjord Sea Ice Floes */}
                <pattern id="iceFloePattern" width="16" height="16" patternUnits="userSpaceOnUse">
                  <polygon points="2,2 7,1 11,5 6,8" fill="#1e3442" opacity="0.6" />
                  <polygon points="9,9 15,11 14,15 8,14" fill="#243f50" opacity="0.6" />
                </pattern>
                {/* Glow Filters */}
                <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.8" floodColor="#38bdf8" floodOpacity="0.85" />
                </filter>
                <filter id="glowGreen" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#4ade80" floodOpacity="0.8" />
                </filter>
                <filter id="glowAmber" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#f59e0b" floodOpacity="0.8" />
                </filter>
              </defs>

              {/* ------------------------------------------------------------------ */}
              {/* MODE 1: SETTLEMENT OVERVIEW                                        */}
              {/* ------------------------------------------------------------------ */}
              {mode === "overview" && (
                <>
                  {/* 1. Arctic Fjord Water Background */}
                  <rect x="-115" y="-160" width="230" height="345" fill="#080e13" />

                  {/* 2. Survey Coordinate Grid */}
                  <rect x="-115" y="-160" width="230" height="345" fill="url(#surveyGrid25)" />

                  {/* 3. Coastal Tundra Landmass */}
                  <polygon
                    points={[[-98, -145], [98, -145], [98, 142], [-98, 142]].map((p) => p.join(",")).join(" ")}
                    fill="#101c24"
                    stroke="#233a47"
                    strokeWidth="0.8"
                  />

                  {/* 4. Frozen Billefjorden Fjord & Sea Ice Floes */}
                  <polygon
                    points={FJORD_COASTLINE.map((p) => p.join(",")).join(" ")}
                    fill="#0a151e"
                    stroke="#1e3645"
                    strokeWidth="1.2"
                  />
                  <rect x="-98" y="142" width="196" height="33" fill="url(#iceFloePattern)" pointerEvents="none" />

                  {/* 5. Mount Veyrsk Topographic Elevation Contours */}
                  <g id="overview-topo-contours" pointerEvents="none">
                    {VEYRSK_TOPO_CONTOURS.map((c) => (
                      <g key={`contour-${c.elevation}`}>
                        {c.paths.map((p, idx) => (
                          <path
                            key={`c-${c.elevation}-${idx}`}
                            d={p}
                            fill="none"
                            stroke={c.elevation >= 45 ? "#64748b" : "#334f5e"}
                            strokeWidth={c.elevation % 25 === 0 ? "0.9" : "0.5"}
                            strokeDasharray={c.elevation >= 65 ? "none" : "2.5 2"}
                          />
                        ))}
                      </g>
                    ))}
                    {/* Mountain Crest Label */}
                    <text
                      x="0"
                      y="-138"
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="5.5"
                      fontFamily="monospace"
                      letterSpacing="0.1em"
                    >
                      ▲ MOUNT VEYRSK (+85m MSL)
                    </text>
                  </g>

                  {/* 6. Circulation Routes (Roads, Teplotrassa, Boardwalks, Tracks) */}
                  <g id="overview-circulation">
                    {VEYRSK_CIRCULATION_ROUTES.map((route) => {
                      const isSelected = selectedId === route.id;
                      const isBoulevard = route.type === "road";
                      const isTeplo = route.type === "pipeGantry";
                      const isRail = route.type === "rail";

                      let stroke = "#2a4250";
                      if (isTeplo) stroke = "#d97706";
                      else if (isRail) stroke = "#38bdf8";
                      else if (route.type === "boardwalk") stroke = "#854d0e";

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
                            stroke={isSelected ? "#ffffff" : stroke}
                            strokeWidth={isSelected ? route.width * 1.2 : route.width}
                            strokeLinecap="round"
                            strokeDasharray={isRail ? "1.5 1.5" : isTeplo ? "2 1" : "none"}
                            opacity={0.88}
                          />
                          {/* Central verge for Boulevard */}
                          {isBoulevard && route.width >= 12 && (
                            <line
                              x1={route.from[0]}
                              y1={route.from[1]}
                              x2={route.to[0]}
                              y2={route.to[1]}
                              stroke="#0a1217"
                              strokeWidth="1.2"
                              strokeDasharray="3 2"
                              pointerEvents="none"
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* 7. Surveyed Building Footprints */}
                  <g id="overview-buildings">
                    {VEYRSK_BUILDINGS_CATALOG.map((b) => {
                      const isSelected = selectedId === b.id;
                      const isFiltered = filteredBuildings.some((fb) => fb.id === b.id);
                      const isExplored = exploredBuildings.includes(b.id);
                      const isAccessible = b.hasAccessibleInterior;

                      // Fill colors by category
                      let fill = "#172733";
                      let stroke = "#3b5869";

                      if (b.category === "civic") {
                        fill = "#1d323b";
                        stroke = isSelected ? "#38bdf8" : "#4ade80";
                      } else if (b.category === "residential") {
                        fill = "#1f2d38";
                        stroke = isSelected ? "#38bdf8" : "#60a5fa";
                      } else if (b.category === "industrial") {
                        fill = "#2e211a";
                        stroke = isSelected ? "#38bdf8" : "#ea580c";
                      } else if (b.category === "mining") {
                        fill = "#26231d";
                        stroke = isSelected ? "#38bdf8" : "#f59e0b";
                      } else if (b.category === "sports") {
                        fill = "#143036";
                        stroke = isSelected ? "#38bdf8" : "#2dd4bf";
                      }

                      // Layer visibility opacity
                      let opacity = 1.0;
                      if (!isFiltered) opacity = 0.2;
                      else if (activeLayer === "accessible" && !isAccessible) opacity = 0.3;
                      else if (activeLayer === "civic" && b.category !== "civic") opacity = 0.3;
                      else if (activeLayer === "residential" && b.category !== "residential") opacity = 0.3;
                      else if (activeLayer === "industrial" && b.category !== "industrial") opacity = 0.3;
                      else if (activeLayer === "mining" && b.category !== "mining") opacity = 0.3;

                      const pathD = "M" + b.footprint.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z";

                      return (
                        <g
                          key={b.id}
                          opacity={opacity}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(b.id);
                          }}
                          onDoubleClick={() => {
                            if (b.floorPlans && b.floorPlans.length > 0) {
                              handleInspectBuildingFloor(b.id);
                            }
                          }}
                          onMouseEnter={(e) => {
                            setHoverItem({
                              title: b.title,
                              cyrillic: b.cyrillicName,
                              meta: `Base: +${b.baseY}m · ${b.floors}F (${isAccessible ? "Interior Accessible" : "Exterior Only"})`,
                              screenX: e.clientX,
                              screenY: e.clientY,
                            });
                          }}
                          onMouseLeave={() => setHoverItem(null)}
                          cursor="pointer"
                        >
                          <path
                            d={pathD}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={isSelected ? "1.6" : "0.8"}
                            filter={isSelected ? "url(#glowCyan)" : undefined}
                          />

                          {/* Building Number or Name Label */}
                          <text
                            x={b.centroid[0]}
                            y={b.centroid[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={isSelected ? "#ffffff" : isExplored ? "#38bdf8" : "#cbd5e1"}
                            fontSize={b.width > 25 || b.depth > 25 ? "4.5" : "3.6"}
                            fontFamily="monospace"
                            fontWeight="bold"
                            stroke="#080e13"
                            strokeWidth="1.0"
                            paintOrder="stroke"
                            pointerEvents="none"
                          >
                            {b.numberLabel}
                          </text>

                          {/* Double-click prompt hint for accessible buildings */}
                          {isAccessible && isSelected && (
                            <text
                              x={b.centroid[0]}
                              y={b.centroid[1] + 5.5}
                              textAnchor="middle"
                              fill="#4ade80"
                              fontSize="3.2"
                              fontFamily="monospace"
                              pointerEvents="none"
                            >
                              [INSPECT FLOORPLANS]
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* 8. Walk-In Entrances / Portals */}
                  <g id="overview-portals" pointerEvents="none">
                    {VEYRSK_BUILDINGS_CATALOG.flatMap((b) => b.portals).map((portal) => (
                      <g key={portal.id} transform={`translate(${portal.x}, ${portal.z})`}>
                        <polygon
                          points="0,-2 2,0 0,2 -2,0"
                          fill="#4ade80"
                          stroke="#080e13"
                          strokeWidth="0.5"
                          filter="url(#glowGreen)"
                        />
                      </g>
                    ))}
                  </g>

                  {/* 9. Investigation Spots & Landmarks */}
                  <g id="overview-spots">
                    {VEYRSK_INVESTIGATION_POINTS.map((spot) => {
                      const isSpawn = spot.type === "spawn";
                      const isLamp = spot.type === "lamp";
                      const isSelected = selectedId === spot.id;
                      const isDiscovered = discoveredAnchors.includes(spot.id);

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
                              cyrillic: spot.cyrillicName,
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
                              <circle r="3.5" fill="#0284c7" stroke="#ffffff" strokeWidth="1.0" />
                              <polygon points="0,-2.5 2,2 0,1 -2,2" fill="#ffffff" />
                            </g>
                          ) : isLamp ? (
                            <g filter="url(#glowAmber)">
                              <circle r="3.8" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.0" />
                              <circle r="1.8" fill="#fef3c7" />
                            </g>
                          ) : (
                            <g>
                              <circle
                                r="2.8"
                                fill={isSelected ? "#ffffff" : isDiscovered ? "#4ade80" : "#f59e0b"}
                                stroke="#080e13"
                                strokeWidth="0.8"
                                filter={isDiscovered ? "url(#glowGreen)" : "url(#glowAmber)"}
                              />
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* 10. Live Player Marker */}
                  {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
                </>
              )}

              {/* ------------------------------------------------------------------ */}
              {/* MODE 2: BUILDING FLOOR PLANS                                       */}
              {/* ------------------------------------------------------------------ */}
              {mode === "floorplan" && currentFloorPlan && (
                <>
                  {/* Background grid */}
                  <rect
                    x={activeBBox.minX}
                    y={activeBBox.minZ}
                    width={activeBBox.width}
                    height={activeBBox.height}
                    fill="#0a1217"
                  />
                  <rect
                    x={activeBBox.minX}
                    y={activeBBox.minZ}
                    width={activeBBox.width}
                    height={activeBBox.height}
                    fill="url(#surveyGrid25)"
                  />

                  {/* Outer Wall Boundary Footprint */}
                  <polygon
                    points={currentFloorPlan.footprint.map((p) => p.join(",")).join(" ")}
                    fill="#15242e"
                    stroke="#476678"
                    strokeWidth="1.6"
                  />

                  {/* Rooms and Compartments */}
                  <g id="floorplan-rooms">
                    {currentFloorPlan.rooms.filter((room) => !room.isSecret || discoveredAnchors.includes(room.id)).map((room) => {
                      const isSelected = selectedId === room.id;
                      const pathD = "M" + room.bounds.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z";

                      return (
                        <g
                          key={room.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(room.id);
                          }}
                          onMouseEnter={(e) => {
                            setHoverItem({
                              title: room.name,
                              cyrillic: room.cyrillicName,
                              meta: room.purpose,
                              screenX: e.clientX,
                              screenY: e.clientY,
                            });
                          }}
                          onMouseLeave={() => setHoverItem(null)}
                          cursor="pointer"
                        >
                          <path
                            d={pathD}
                            fill={isSelected ? "#1e3a4b" : room.accessible ? "#112028" : "#0d171d"}
                            stroke={isSelected ? "#38bdf8" : room.accessible ? "#2dd4bf" : "#334b59"}
                            strokeWidth={isSelected ? "1.2" : "0.7"}
                          />
                          {/* Room Name Text */}
                          <text
                            x={room.center[0]}
                            y={room.center[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={isSelected ? "#ffffff" : "#bae6fd"}
                            fontSize="2.8"
                            fontFamily="monospace"
                            fontWeight="600"
                            stroke="#0a1217"
                            strokeWidth="0.6"
                            paintOrder="stroke"
                            pointerEvents="none"
                          >
                            {room.name}
                          </text>
                        </g>
                      );
                    })}
                  </g>

                  {/* Floor Plan Portals & Doors */}
                  <g id="floorplan-portals" pointerEvents="none">
                    {currentFloorPlan.portals.map((p) => (
                      <g key={p.id} transform={`translate(${p.x}, ${p.z})`}>
                        <rect x="-1.5" y="-1.5" width="3" height="3" fill="#4ade80" stroke="#080e13" strokeWidth="0.4" />
                      </g>
                    ))}
                  </g>

                  {/* Floor Plan Stairs */}
                  {currentFloorPlan.stairs && (
                    <g id="floorplan-stairs">
                      {currentFloorPlan.stairs.map((stair) => (
                        <g key={stair.id} transform={`translate(${stair.x}, ${stair.z})`}>
                          <rect x="-2.5" y="-2.5" width="5" height="5" fill="#334155" stroke="#94a3b8" strokeWidth="0.5" />
                          <line x1="-2.5" y1="-1" x2="2.5" y2="-1" stroke="#cbd5e1" strokeWidth="0.4" />
                          <line x1="-2.5" y1="0.5" x2="2.5" y2="0.5" stroke="#cbd5e1" strokeWidth="0.4" />
                          <line x1="-2.5" y1="2" x2="2.5" y2="2" stroke="#cbd5e1" strokeWidth="0.4" />
                        </g>
                      ))}
                    </g>
                  )}

                  {/* Live Player Marker in Floor Plan Mode */}
                  {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
                </>
              )}

              {/* ------------------------------------------------------------------ */}
              {/* MODE 3: UNDERGROUND MINE NETWORK                                  */}
              {/* ------------------------------------------------------------------ */}
              {mode === "underground" && (
                <>
                  {/* Bedrock background */}
                  <rect
                    x={activeBBox.minX}
                    y={activeBBox.minZ}
                    width={activeBBox.width}
                    height={activeBBox.height}
                    fill="#080d11"
                  />
                  <rect
                    x={activeBBox.minX}
                    y={activeBBox.minZ}
                    width={activeBBox.width}
                    height={activeBBox.height}
                    fill="url(#surveyGrid25)"
                  />

                  {/* Underground Galleries */}
                  <g id="underground-galleries">
                    {VEYRSK_UNDERGROUND_GALLERIES.filter((gal) => !gal.isSecret || discoveredAnchors.includes("anchor-sealed-record")).map((gal) => {
                      const isSelected = selectedId === gal.id;
                      const isSecret = gal.isSecret;
                      const isDiscovered = isSecret ? discoveredAnchors.includes("anchor-sealed-record") : true;

                      // Level filter
                      if (undergroundLevel !== "all" && gal.level !== undergroundLevel) {
                        return null;
                      }

                      let fill = "#182832";
                      let stroke = "#38bdf8";

                      if (gal.type === "portalDecline") {
                        fill = "#1b303d";
                        stroke = "#60a5fa";
                      } else if (gal.type === "coalFace") {
                        fill = "#2e2118";
                        stroke = "#f97316";
                      } else if (gal.type === "substation") {
                        fill = "#182e27";
                        stroke = "#34d399";
                      } else if (gal.type === "archivalVault") {
                        fill = isDiscovered ? "#2e1a21" : "url(#secretVaultHatch)";
                        stroke = "#ef4444";
                      }

                      const pathD = "M" + gal.footprint.map((p) => `${p[0]},${p[1]}`).join(" L") + " Z";

                      return (
                        <g
                          key={gal.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(gal.id);
                          }}
                          onMouseEnter={(e) => {
                            setHoverItem({
                              title: isSecret && !isDiscovered ? "RESTRICTED SUBTERRANEAN SECTOR" : gal.name,
                              cyrillic: isSecret && !isDiscovered ? "СЕКТОР ДОСТУПА ЗАКРЫТ" : gal.cyrillicName,
                              meta: `${gal.levelLabel} · Depth: ${gal.depthY}m MSL`,
                              screenX: e.clientX,
                              screenY: e.clientY,
                            });
                          }}
                          onMouseLeave={() => setHoverItem(null)}
                          cursor="pointer"
                        >
                          <path
                            d={pathD}
                            fill={fill}
                            stroke={isSelected ? "#ffffff" : stroke}
                            strokeWidth={isSelected ? "1.4" : "0.8"}
                          />

                          {/* Rail line overlay */}
                          {gal.railLine && (
                            <line
                              x1={gal.railLine[0][0]}
                              y1={gal.railLine[0][1]}
                              x2={gal.railLine[1][0]}
                              y2={gal.railLine[1][1]}
                              stroke="#cbd5e1"
                              strokeWidth="0.9"
                              strokeDasharray="1.2 1.2"
                              pointerEvents="none"
                            />
                          )}

                          {/* Gallery Label */}
                          <text
                            x={gal.center[0]}
                            y={gal.center[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={isSelected ? "#ffffff" : "#bae6fd"}
                            fontSize="2.6"
                            fontFamily="monospace"
                            fontWeight="bold"
                            stroke="#080d11"
                            strokeWidth="0.8"
                            paintOrder="stroke"
                            pointerEvents="none"
                          >
                            {isSecret && !isDiscovered ? "RESTRICTED / OB'YEKT 14" : gal.name}
                          </text>

                          {/* Depth indicator */}
                          <text
                            x={gal.center[0]}
                            y={gal.center[1] + 3.8}
                            textAnchor="middle"
                            fill="#94a3b8"
                            fontSize="2.1"
                            fontFamily="monospace"
                            pointerEvents="none"
                          >
                            [{gal.depthY >= 0 ? "+" : ""}{gal.depthY}m MSL]
                          </text>
                        </g>
                      );
                    })}
                  </g>

                  {/* Surface Portal Access Point Marker */}
                  <g transform="translate(0, -75)" pointerEvents="none">
                    <circle r="4.0" fill="none" stroke="#60a5fa" strokeWidth="0.8" strokeDasharray="1 1" />
                    <text x="0" y="-5.5" textAnchor="middle" fill="#60a5fa" fontSize="2.8" fontFamily="monospace">
                      SHTOLNYA NO. 1 SURFACE ADIT (+5.0m)
                    </text>
                  </g>

                  {/* Live Player Marker in Underground Mode */}
                  {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={playerPose} />}
                </>
              )}
            {expeditionSurvey.layer}
            </svg>

            {/* Overlays: Compass Rose & Scale Bar */}
            <div className={styles.compassContainer}>
              <SurveyCompassRose angle={0} label="0° GRID NORTH" />
            </div>

            <div className={styles.scaleContainer}>
              <SurveyScaleBar meters={mode === "overview" ? 100 : mode === "underground" ? 40 : 20} />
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
                {hoverItem.cyrillic && (
                  <span className={styles.hoverTooltipCyrillic}>{hoverItem.cyrillic}</span>
                )}
                {hoverItem.meta && <span className={styles.hoverTooltipMeta}>{hoverItem.meta}</span>}
              </div>
            )}
          </div>

          {/* Right Side Dossier Drawer */}
          {(selectedBuilding || selectedGallery || selectedRoute || selectedSpot) && (
            <aside className={styles.dossierDrawer} aria-label="Architectural reconnaissance dossier">
              {/* 1. Building Dossier */}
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
                      SURVEY SECTOR · {selectedBuilding.numberLabel}
                    </span>
                    <h2 className={styles.dossierTitle}>{selectedBuilding.title}</h2>
                    <p className={styles.dossierCyrillic}>{selectedBuilding.cyrillicName}</p>
                  </div>

                  <div className={styles.dossierContent}>
                    {/* Accessibility Status */}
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
                          ? `✓ Accessible Interior (${selectedBuilding.accessibleFloors.join(", ")} Modeled)`
                          : "Exterior Shell Only (Inaccessible)"}
                      </div>
                    </div>

                    {/* Structural Specifications */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Architectural Specifications</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Year Built</span>
                          <span className={styles.statVal}>{selectedBuilding.yearBuilt || "1960"}</span>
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
                          <span className={styles.statKey}>Roof Apex</span>
                          <span className={styles.statVal}>+{selectedBuilding.roofY}m MSL</span>
                        </div>
                      </div>
                      <p className={styles.proseText}>{selectedBuilding.structureType}</p>
                    </div>

                    {/* Portals & Entrances */}
                    {selectedBuilding.portals.length > 0 && (
                      <div className={styles.dossierSection}>
                        <span className={styles.sectionLabel}>Walk-in Portals & Entrances</span>
                        <ul className={styles.bulletList}>
                          {selectedBuilding.portals.map((p) => (
                            <li key={p.id}>
                              <strong>{p.name}</strong> ({p.type})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Historical Intelligence */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Field Reconnaissance Note</span>
                      <p className={styles.proseText}>{selectedBuilding.historicalRole}</p>
                    </div>

                    {/* Condition */}
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Preservation Survey Condition</span>
                      <p className={styles.proseText}>{selectedBuilding.surveyCondition}</p>
                    </div>
                  </div>

                  <div className={styles.dossierActions}>
                    {selectedBuilding.floorPlans && selectedBuilding.floorPlans.length > 0 && (
                      <button
                        className={styles.inspectFloorBtn}
                        onClick={() => handleInspectBuildingFloor(selectedBuilding.id)}
                      >
                        🏛 Inspect Building Floor Plans →
                      </button>
                    )}
                    <button
                      className={styles.centerBtn}
                      onClick={() => centerOn(selectedBuilding.centroid[0], selectedBuilding.centroid[1])}
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}

              {/* 2. Underground Gallery Dossier */}
              {selectedGallery && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>SUBTERRANEAN DRIFT · {selectedGallery.level}</span>
                    <h2 className={styles.dossierTitle}>
                      {selectedGallery.isSecret && !discoveredAnchors.includes("anchor-sealed-record")
                        ? "Restricted Deep Section (Ob'yekt 14)"
                        : selectedGallery.name}
                    </h2>
                    <p className={styles.dossierCyrillic}>{selectedGallery.cyrillicName}</p>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Depth & Horizon</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Elevation</span>
                          <span className={styles.statVal}>{selectedGallery.depthY}m MSL</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Drift Type</span>
                          <span className={styles.statVal}>{selectedGallery.type}</span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Ground Support System</span>
                      <p className={styles.proseText}>{selectedGallery.supportType}</p>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Mining Reconnaissance</span>
                      <p className={styles.proseText}>{selectedGallery.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button
                      className={styles.centerBtn}
                      onClick={() => centerOn(selectedGallery.center[0], selectedGallery.center[1])}
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}

              {/* 3. Circulation Route Dossier */}
              {selectedRoute && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>INFRASTRUCTURE CONDUIT</span>
                    <h2 className={styles.dossierTitle}>{selectedRoute.name}</h2>
                  </div>
                  <div className={styles.dossierContent}>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Conduit Profile</span>
                      <div className={styles.statGrid}>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Width</span>
                          <span className={styles.statVal}>{selectedRoute.width} Meters</span>
                        </div>
                        <div className={styles.statItem}>
                          <span className={styles.statKey}>Rise</span>
                          <span className={styles.statVal}>+{selectedRoute.y0}m → +{selectedRoute.y1}m</span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Operational Details</span>
                      <p className={styles.proseText}>{selectedRoute.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button
                      className={styles.centerBtn}
                      onClick={() =>
                        centerOn(
                          (selectedRoute.from[0] + selectedRoute.to[0]) / 2,
                          (selectedRoute.from[1] + selectedRoute.to[1]) / 2,
                        )
                      }
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}

              {/* 4. Investigation Landmark Dossier */}
              {selectedSpot && (
                <>
                  <div className={styles.dossierHeader}>
                    <button className={styles.dossierCloseBtn} onClick={() => setSelectedId(null)}>✕</button>
                    <span className={styles.dossierBadge}>INVESTIGATION TARGET</span>
                    <h2 className={styles.dossierTitle}>{selectedSpot.name}</h2>
                    {selectedSpot.cyrillicName && (
                      <p className={styles.dossierCyrillic}>{selectedSpot.cyrillicName}</p>
                    )}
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
                          <span className={styles.statVal}>
                            {selectedSpot.y >= 0 ? "+" : ""}{selectedSpot.y}m MSL
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dossierSection}>
                      <span className={styles.sectionLabel}>Archival Evidence Intelligence</span>
                      <p className={styles.proseText}>{selectedSpot.description}</p>
                    </div>
                  </div>
                  <div className={styles.dossierActions}>
                    <button
                      className={styles.centerBtn}
                      onClick={() => centerOn(selectedSpot.x, selectedSpot.z)}
                    >
                      Center on Map
                    </button>
                  </div>
                </>
              )}
            </aside>
          )}
        </div>

        {/* Bottom Cartographic Legend */}
        <footer className={styles.legend}>
          <span className={styles.legendTitle}>CARTOGRAPHIC LEGEND:</span>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#1d323b", border: "1px solid #4ade80" }} />
            <span>Civic & Cultural</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#1f2d38", border: "1px solid #60a5fa" }} />
            <span>Residential Blocks</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#2e211a", border: "1px solid #ea580c" }} />
            <span>Industrial & Power Plant</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#26231d", border: "1px solid #f59e0b" }} />
            <span>Mining & Incline Conveyor</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#d97706", height: "3px" }} />
            <span>Teplotrassa Pipe Gantry</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ background: "#38bdf8", height: "3px", borderBottom: "1px dashed #ffffff" }} />
            <span>600mm Narrow-Gauge Rail</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendCircle} style={{ background: "#f59e0b", boxShadow: "0 0 6px #f59e0b" }} />
            <span>Investigation Evidence Anchor</span>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.legendCircle} style={{ background: "#38bdf8", boxShadow: "0 0 6px #38bdf8" }} />
            <span>Live Investigator Position</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
