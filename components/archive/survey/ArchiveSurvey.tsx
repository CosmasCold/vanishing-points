"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useExpeditionSurvey } from "@/components/shared/survey/useExpeditionSurvey";
import { useSurveyViewport } from "@/components/shared/survey/useSurveyViewport";
import { SurveyTablet } from "@/components/shared/survey/tablet/SurveyTablet";
import type {
  SurveyTabletCaseConfig,
  SurveyTabletFloor,
  SurveyTabletMedia,
  SurveyTabletRoomInfo,
} from "@/components/shared/survey/tablet/surveyTabletTypes";
import { IconDoor, IconHazard, IconLock, IconTarget } from "@/components/shared/survey/tablet/SurveyTabletIcons";
import {
  ARCHIVE_SURVEY_DOORS as doors,
  ARCHIVE_SURVEY_FLOORS as floors,
  ARCHIVE_SURVEY_GRAPH_NODES as graphNodes,
  ARCHIVE_SURVEY_FLOOR_PLANS as floorPlans,
  ARCHIVE_SURVEY_STAIRS as stairs,
  ARCHIVE_SURVEY_ZONES as zones,
  archiveSurveyFloorAt,
  archiveSurveyRoute,
  archiveSurveyZonesAt,
} from "@/lib/archive/archiveSurveyLayout";
import { summariseTraversalRegions } from "@/components/shared/survey/traversalLayers";
import { ARCHIVE_TRAVERSAL_REGIONS } from "@/lib/archive/archiveTraversalSurfaces";
import { ArchiveSurveyPlan } from "./ArchiveSurveyPlan";
import { layoutBounds, polygonPoints } from "./archiveSurveyGeometry";
import type { ArchiveSurveyProps } from "./archiveSurveyTypes";
import styles from "./ArchiveSurvey.module.css";

const CASE_ID = "archive";

const PLATE_READING: SurveyTabletMedia = {
  src: "/assets/archive/archive-reading-hall.jpg",
  alt: "Archive reading hall with tall windows, reading tables and shelving in low light",
  caption: "Reading hall · north light, catalogued tables and shelving",
  kind: "photo",
  plate: "PLATE 01",
  credit: "Archive survey photographic register · plate 01 / reading hall",
};

const PLATE_CORRIDOR: SurveyTabletMedia = {
  src: "/assets/archive/archive-corridor.jpg",
  alt: "Oxide-green archive corridor with service doors and stored fabric",
  caption: "East transverse corridor · service doors and stored fabric",
  kind: "photo",
  plate: "PLATE 02",
  credit: "Archive survey photographic register · plate 02 / corridor",
};

const PLATE_REPOSITORY: SurveyTabletMedia = {
  src: "/assets/archive/archive-repository.jpg",
  alt: "Central repository with rolling stacks and a narrow aisle",
  caption: "Central repository · rolling stacks, aisle 3",
  kind: "photo",
  plate: "PLATE 03",
  credit: "Archive survey photographic register · plate 03 / repository",
};

const PLATE_CARREL: SurveyTabletMedia = {
  src: "/assets/archive/carrel-7b.jpg",
  alt: "Carrel 7-B reading desk and lamp",
  caption: "Carrel 7-B · reader's desk, lamp and east window",
  kind: "reference",
  plate: "PLATE 04",
  credit: "Archive survey photographic register · plate 04 / carrel detail",
};

const CASE_CONFIG: SurveyTabletCaseConfig = {
  caseId: CASE_ID,
  caseNumber: "CASE 001",
  caseName: "Meridian Trust · The Archive",
  location: "Kamenice nad Lipou · Bohemia",
  classification: "Institutional survey file",
  designation: "VP-FSI-2",
  status: "Survey live",
  theme: { accent: "#74e4e9", warm: "#e0b473", danger: "#e07763", bg: "#051215" },
  hero: PLATE_READING,
  plates: [PLATE_CORRIDOR, PLATE_REPOSITORY],
  legend: [
    { label: "Measured fabric", color: "#b9c6bd", shape: "square" },
    { label: "Circulation", color: "#6fa3ad", shape: "line" },
    { label: "Threshold", color: "#e0b473", shape: "line" },
    { label: "Restricted hold", color: "#e07763", shape: "diamond" },
    { label: "Stair flight", color: "#74e4e9", shape: "line", dashed: true },
    { label: "Field note", color: "#efcf78", shape: "dot" },
    { label: "Incident", color: "#f28b72", shape: "diamond" },
    { label: "Surveyed route", color: "#74e4e9", shape: "line", dashed: true },
  ],
};

const FLOOR_SUBTITLES: Record<string, string> = {
  "floor-4": "Observatory & attic",
  "floor-3": "Reading rooms & repository",
  "floor-2": "General archives",
  "floor-1": "Restricted records & administration",
  "basement-b": "Basement & archival vault",
};

function zoneDepartment(zone: (typeof zones)[number]) {
  if (zone.kind === "room") return "Institutional collections";
  if (zone.kind === "corridor" || zone.kind === "portal") return "Archive circulation";
  if (zone.kind === "stairwell" || zone.kind === "landing") return "Vertical circulation";
  return "Archive fabric";
}

function zoneFunction(zone: (typeof zones)[number]) {
  if (zone.kind === "room") return "Catalogued work and holdings space, measured from the built fabric.";
  if (zone.kind === "corridor") return "Primary movement and departmental access route through the stacks.";
  if (zone.kind === "stairwell" || zone.kind === "landing") return "Vertical circulation between recorded levels.";
  if (zone.kind === "portal") return "Controlled threshold; rooms beyond are not included in the accessible survey.";
  return "Archival fabric.";
}

function zoneMedia(zone: (typeof zones)[number]): SurveyTabletMedia[] | undefined {
  if (zone.id === "carrel-7b") return [PLATE_CARREL];
  if (zone.id === "repository") return [PLATE_REPOSITORY];
  if (zone.kind === "corridor" || zone.kind === "portal" || zone.kind === "stairwell" || zone.kind === "landing") {
    return [PLATE_CORRIDOR];
  }
  return undefined;
}

/** Greedy label placement on the survey plane: the largest room wins, and
 * narrower labels are dropped rather than stacked into unreadable clusters. */
function computeHiddenLabels(
  rooms: readonly (typeof zones)[number][],
  labelSize: number,
) {
  const hidden = new Set<string>();
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const sorted = [...rooms].sort(
    (a, b) =>
      (b.bounds[2] - b.bounds[0]) * (b.bounds[3] - b.bounds[1]) -
      (a.bounds[2] - a.bounds[0]) * (a.bounds[3] - a.bounds[1]),
  );
  for (const zone of sorted) {
    const w = zone.bounds[2] - zone.bounds[0];
    const h = zone.bounds[3] - zone.bounds[1];
    if (w < 3.6 || h < 2.1) {
      hidden.add(zone.id);
      continue;
    }
    const cx = (zone.bounds[0] + zone.bounds[2]) / 2;
    const cz = (zone.bounds[1] + zone.bounds[3]) / 2;
    const tw = Math.min(w * 0.94, zone.label.length * labelSize * 0.56 + 0.5);
    const th = labelSize * 1.5;
    const rect = { x0: cx - tw / 2, x1: cx + tw / 2, y0: cz - th / 2, y1: cz + th / 2 };
    if (placed.some((p) => rect.x0 < p.x1 && rect.x1 > p.x0 && rect.y0 < p.y1 && rect.y1 > p.y0)) {
      hidden.add(zone.id);
      continue;
    }
    placed.push(rect);
  }
  return hidden;
}

export function ArchiveSurvey({
  playerPose: pose,
  routes = [],
  revealedZoneIds = new Set(),
  openDoorKeys = new Set(),
  initialFloorId,
  onClose,
  className,
  closing,
}: ArchiveSurveyProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const floorFromPlayer = pose ? archiveSurveyFloorAt(pose.feetY) : undefined;
  const [floorId, setFloorId] = useState(
    () => initialFloorId ?? floorFromPlayer?.id ?? "floor-3",
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState("");
  const [showOfficial, setShowOfficial] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const initialFloorSynced = useRef(false);

  const floor = floors.find((item) => item.id === floorId) ?? floors.find((item) => item.id === "floor-3") ?? floors[0];
  const floorDefinition = useMemo(() => zones.filter((zone) => zone.floorId === floor?.id), [floor?.id]);
  const floorBounds = useMemo(() => layoutBounds(floorDefinition), [floorDefinition]);
  const floorPlan = floorPlans.find((plan) => plan.floorId === floor?.id);

  const margin = Math.min(1.8, Math.max(0.7, Math.max(floorBounds.width, floorBounds.height) * 0.04));
  const sheet = useMemo(
    () => ({
      minX: floorBounds.minX - margin,
      maxX: floorBounds.maxX + margin,
      minZ: floorBounds.minZ - margin,
      maxZ: floorBounds.maxZ + margin,
      width: floorBounds.width + margin * 2,
      height: floorBounds.height + margin * 2,
    }),
    [floorBounds, margin],
  );

  const viewport = useSurveyViewport({ bbox: sheet, minZoom: 1, maxZoom: 6, containerRef });

  const isRevealed = (zone: (typeof zones)[number]) =>
    zone.discovery.initiallyKnown || revealedZoneIds.has(zone.id);
  const visibleZones = zones.filter(isRevealed);
  const floorRooms = visibleZones.filter((zone) => zone.floorId === floor?.id);
  // Revealed sectors only: the physical layer cannot describe what has not been
  // surveyed yet.
  const traversal = useMemo(
    () =>
      summariseTraversalRegions(
        ARCHIVE_TRAVERSAL_REGIONS,
        floorRooms.map((zone) => zone.bounds as readonly [number, number, number, number]),
      ),
    [floorRooms],
  );
  const selectedRoom = floorRooms.find((zone) => zone.id === selectedRoomId);
  const currentZone = pose ? archiveSurveyZonesAt([pose.x, pose.z], pose.feetY).find(isRevealed) : undefined;
  const recordedArea = floorDefinition.reduce(
    (sum, zone) => sum + (zone.bounds[2] - zone.bounds[0]) * (zone.bounds[3] - zone.bounds[1]),
    0,
  );
  const hasMeasuredPlan = floorDefinition.length > 2 && recordedArea > 60;
  const floorZoneCount = zones.filter((zone) => zone.floorId === floor?.id).length;
  const coveragePercent = floorZoneCount > 0 ? Math.round((floorRooms.length / floorZoneCount) * 100) : 0;
  const markerSize = Math.max(0.3, Math.max(sheet.width, sheet.height) / 150);

  const expedition = useExpeditionSurvey(
    CASE_ID,
    pose,
    {
      elevation: floor?.elevation,
      floorLabelAt: (position) => archiveSurveyFloorAt(position.y)?.label,
    },
    markerSize,
    { controls: "inline", defaultExpanded: true },
  );

  useEffect(() => {
    if (!floors.some((item) => item.id === floorId)) setFloorId("floor-3");
  }, [floorId]);

  useEffect(() => {
    if (!floorFromPlayer || initialFloorSynced.current) return;
    initialFloorSynced.current = true;
    setFloorId(floorFromPlayer.id);
  }, [floorFromPlayer]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const recenter = () => {
    if (pose) {
      const playerFloor = archiveSurveyFloorAt(pose.feetY);
      if (playerFloor) setFloorId(playerFloor.id);
      viewport.centerOn(pose.x, pose.z);
    } else {
      viewport.resetView();
    }
  };

  const selectFloor = (id: string) => {
    if (id === floorId) return;
    setFloorId(id);
    setSelectedRoomId(null);
    viewport.resetView();
  };

  const visibleDoor = (door: (typeof doors)[number]) =>
    door.discovery.initiallyKnown ||
    door.connects.some((id) => visibleZones.some((zone) => zone.id === id)) ||
    openDoorKeys.has(door.label) ||
    openDoorKeys.has(door.label.toUpperCase());

  const hiddenLabelIds = computeHiddenLabels(floorRooms, 1.16 / viewport.zoom);
  const plannedRoute = currentZone && destinationId ? archiveSurveyRoute(currentZone.id, destinationId) : undefined;
  const renderedRoutes = plannedRoute
    ? [...routes, { id: "planned-route", route: plannedRoute, label: "Selected route", tone: "planned" as const }]
    : routes;
  const destinationZone = floorRooms.find((zone) => zone.id === destinationId);
  const destination = destinationZone
    ? {
        x: (destinationZone.bounds[0] + destinationZone.bounds[2]) / 2,
        z: (destinationZone.bounds[1] + destinationZone.bounds[3]) / 2,
        label: destinationZone.label,
      }
    : undefined;

  const floorMap: SurveyTabletFloor[] = floors.map((item) => ({
    id: item.id,
    label: item.label,
    shortLabel: item.label,
    elevation: item.elevation,
    subtitle: FLOOR_SUBTITLES[item.id],
    underground: item.underground,
  }));

  const selectedInfo: SurveyTabletRoomInfo | null = selectedRoom
    ? {
        id: selectedRoom.id,
        title: selectedRoom.label,
        subtitle:
          selectedRoom.kind === "room"
            ? "Catalogued chamber"
            : selectedRoom.kind === "portal"
              ? "Restricted threshold"
              : "Circulation",
        status: selectedRoom.restriction.traversable ? "Surveyed" : "Restricted",
        statusTone: selectedRoom.restriction.traversable ? "ok" : "danger",
        description: zoneFunction(selectedRoom),
        details: [
          { label: "Designation", value: selectedRoom.label },
          { label: "Department", value: zoneDepartment(selectedRoom) },
          {
            label: "Level",
            value: `${floor?.label ?? "—"} · datum ${selectedRoom.elevation.toFixed(1)} m`,
          },
          {
            label: "Connected",
            value:
              doors
                .filter((door) => door.connects.includes(selectedRoom.id))
                .map((door) => door.label)
                .join(", ") || "Internal circulation",
          },
          {
            label: "Fabric area",
            value: `${(
              (selectedRoom.bounds[2] - selectedRoom.bounds[0]) *
              (selectedRoom.bounds[3] - selectedRoom.bounds[1])
            ).toFixed(1)} m²`,
          },
          {
            label: "Access",
            value: selectedRoom.restriction.traversable
              ? "Traversable"
              : selectedRoom.restriction.note ?? selectedRoom.restriction.kind,
          },
        ],
        tags: selectedRoom.discovery.initiallyKnown
          ? ["Measured fabric", "Survey plate held"]
          : ["Discovered on site", "Entry recorded"],
        media: zoneMedia(selectedRoom),
      }
    : null;

  const map = (
    <div
      ref={containerRef}
      data-testid="archive-survey-sheet"
      className={`${styles.mapWrap} ${viewport.isDragging ? styles.mapDragging : ""}`}
      onMouseDown={viewport.handleMouseDown}
      onMouseMove={viewport.handleMouseMove}
      onMouseUp={viewport.handleMouseUp}
      onMouseLeave={viewport.handleMouseUp}
      onWheel={viewport.handleWheel}
    >
      <ArchiveSurveyPlan
        key={floor?.id}
        floor={floor}
        sheet={sheet}
        planBounds={floorBounds}
        features={floorPlan?.features ?? []}
        zones={floorRooms}
        doors={doors.filter((door) => door.floorId === floor?.id && visibleDoor(door))}
        stairs={stairs.filter((stair) => stair.fromFloorId === floor?.id || stair.toFloorId === floor?.id)}
        graphNodes={graphNodes}
        routes={renderedRoutes}
        selectedId={selectedRoomId}
        onSelect={setSelectedRoomId}
        hiddenLabelIds={hiddenLabelIds}
        showOfficial={showOfficial}
        showAnnotations={showAnnotations}
        expeditionLayer={expedition.layer}
        pose={pose}
        positionVisible={Boolean(pose && expedition.positionVisible(pose))}
        pulse={!reduceMotion}
        destination={destination}
        destinationZoneId={destinationId || null}
        currentZoneId={currentZone?.id ?? null}
        zoom={viewport.zoom}
        pan={viewport.pan}
      />
    </div>
  );

  const layersContent = (
    <div className={styles.layerStack} data-testid="archive-survey-layers">
      <p className={styles.panelLabel}>Drawing register</p>
      <button
        type="button"
        className={`${styles.layerRow} ${showOfficial ? styles.layerRowActive : ""}`}
        onClick={() => setShowOfficial(!showOfficial)}
        aria-pressed={showOfficial}
      >
        <span className={styles.layerGlyph} data-layer="fabric" />
        <span>Official drawing</span>
        <b>{floorRooms.length}</b>
      </button>
      <button
        type="button"
        className={`${styles.layerRow} ${showAnnotations ? styles.layerRowActive : ""}`}
        onClick={() => setShowAnnotations(!showAnnotations)}
        aria-pressed={showAnnotations}
      >
        <span className={styles.layerGlyph} data-layer="notes" />
        <span>Field annotations</span>
        <b>{showAnnotations ? "on" : "off"}</b>
      </button>
      <div className={styles.layerRowStatic}>
        <span className={styles.layerGlyph} data-layer="routes" />
        <span>Expedition routes</span>
        <b>{renderedRoutes.length}</b>
      </div>
      {/* Physical traversal layer: same authored surface metadata the locomotion
          system reads, restricted to the sectors already revealed. */}
      <div className={styles.layerRowStatic} data-testid="archive-survey-traversal">
        <span className={styles.layerGlyph} data-layer="hazard" />
        <span>Physical footing</span>
        <b>{traversal.clear ? "firm" : `${traversal.hazards.length} flagged`}</b>
      </div>
      {traversal.regions > 0 ? (
        <p className={styles.routeHint}>
          {traversal.surfaces
            .slice(0, 3)
            .map((surface) => `${surface.id} ×${surface.count}`)
            .join(" · ")}
          {traversal.climbable > 0 ? ` · ${traversal.climbable} climbable` : ""}
          {traversal.narrow > 0 ? ` · ${traversal.narrow} narrow` : ""}
          {traversal.hazards.length > 0 ? ` · ${traversal.hazards.map((hazard) => hazard.label).slice(0, 2).join(", ")}` : ""}
        </p>
      ) : null}

      <dl className={styles.layerMeta}>
        <div>
          <dt>Scale</dt>
          <dd>1 : 200</dd>
        </div>
        <div>
          <dt>Grid</dt>
          <dd>1 m · ref 5 m</dd>
        </div>
        <div>
          <dt>Datum</dt>
          <dd>{floor ? `${floor.elevation > 0 ? "+" : ""}${floor.elevation.toFixed(2)} m` : "—"}</dd>
        </div>
        <div>
          <dt>Sheet</dt>
          <dd>
            {hasMeasuredPlan ? "Measured survey" : "Circulation record"}
          </dd>
        </div>
      </dl>
    </div>
  );

  const routeContent = (
    <div className={styles.routeModule}>
      <label className={styles.fieldBlock}>
        <span className={styles.fieldLabel}>Route destination</span>
        <select
          data-testid="archive-survey-destination"
          className={styles.select}
          value={destinationId}
          onChange={(event) => setDestinationId(event.target.value)}
        >
          <option value="">No destination set</option>
          {visibleZones
            .filter((zone) => zone.restriction.traversable)
            .map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.label}
              </option>
            ))}
        </select>
      </label>
      {plannedRoute ? (
        <p className={styles.routeMeta}>
          <IconTarget size={12} /> {plannedRoute.distance.toFixed(1)} m · {plannedRoute.nodeIds.length - 1} graph
          edges
        </p>
      ) : (
        <p className={styles.routeHint}>Set a destination to trace a navigable route across the surveyed fabric.</p>
      )}
      <p data-testid="archive-survey-current-zone" className={styles.currentZone}>
        <span>Current sector</span>
        <strong>{currentZone?.label ?? "Uncharted position"}</strong>
      </p>
    </div>
  );

  const legend = (
    <div data-testid="archive-survey-legend" className={styles.legend}>
      <span>
        <IconDoor size={11} /> threshold
      </span>
      <span>
        <IconLock size={11} /> restricted
      </span>
      <span>
        <IconHazard size={11} /> hazard
      </span>
      <span>1 m grid</span>
    </div>
  );

  const keyPlan = hasMeasuredPlan ? (
    <aside className={styles.keyPlan} aria-label="Archive key plan">
      <header className={styles.keyPlanHead}>
        <span>Key plan</span>
        <b>{floor?.label ?? "Archive"}</b>
      </header>
      <svg
        className={styles.keyPlanMap}
        viewBox={`${floorBounds.minX - 0.7} ${floorBounds.minZ - 0.7} ${floorBounds.width + 1.4} ${floorBounds.height + 1.4}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {showOfficial && floorDefinition.map((zone) => (
          <polygon
            key={zone.id}
            points={polygonPoints(zone.polygon)}
            className={zone.id === selectedRoomId ? styles.keyPlanRoomActive : styles.keyPlanRoom}
            data-kind={zone.kind}
          />
        ))}
        {pose && (
          <g className={styles.keyPlanPose}>
            <circle cx={pose.x} cy={pose.z} r={2.1} />
            <circle cx={pose.x} cy={pose.z} r={0.8} />
          </g>
        )}
      </svg>
      <footer className={styles.keyPlanFoot}>
        <span>Surveyed fabric</span>
        <span>{String(floorRooms.length).padStart(2, "0")} zones</span>
      </footer>
    </aside>
  ) : null;

  const mapOverlay = !hasMeasuredPlan ? (
    <aside className={styles.sheetNotice} role="status" onMouseDown={(event) => event.stopPropagation()}>
      <p className={styles.noticeKicker}>Circulation record</p>
      <h2 className={styles.noticeTitle}>{floor?.label ?? "Unrecorded level"}</h2>
      <p className={styles.noticeBody}>
        Only the stair shaft, its landing and the recorded threshold are held for this level. The measured plan has
        not been recovered, so the sheet is drawn as an accurate detail rather than an assumed room layout.
      </p>
      <dl className={styles.noticeMeta}>
        <div>
          <dt>Datum</dt>
          <dd>{floor ? `${floor.elevation > 0 ? "+" : ""}${floor.elevation.toFixed(2)} m` : "—"}</dd>
        </div>
        <div>
          <dt>Recorded thresholds</dt>
          <dd>{floorDefinition.length}</dd>
        </div>
        <div>
          <dt>Sheet</dt>
          <dd>Detail · stair</dd>
        </div>
      </dl>
      <button type="button" className={styles.noticeBtn} onClick={() => selectFloor("floor-3")}>
        Open Floor 3 plan
      </button>
    </aside>
  ) : null;

  return (
    <div data-testid="archive-survey" className={`${styles.archive}${className ? ` ${className}` : ""}`}>
      <SurveyTablet
        config={CASE_CONFIG}
        floors={floorMap}
        activeFloorId={floor?.id ?? ""}
        onFloorChange={selectFloor}
        onClose={onClose}
        onZoomIn={viewport.zoomIn}
        onZoomOut={viewport.zoomOut}
        onFit={viewport.resetView}
        onRecenter={recenter}
        zoom={viewport.zoom}
        pose={pose}
        currentRoomLabel={currentZone?.label}
        selectedRoom={selectedInfo}
        collapseSelection={Boolean(plannedRoute)}
        dossierTitle="Location dossier"
        dossierEmptyText={
          hasMeasuredPlan
            ? "Select a chamber on the drawing to consult its measured fabric, photographic plate and field record."
            : `No measured plan is held for ${floor?.label ?? "this level"}. The ground plan carries the complete survey.`
        }
        layersContent={layersContent}
        routeContent={routeContent}
        notesContent={
          <div className={styles.notesComposition}>
            <aside className={styles.fieldLedger} aria-label="Survey ledger">
              <p className={styles.ledgerKicker}>Survey ledger</p>
              <dl className={styles.ledgerStats}>
                <div>
                  <dt>Recorded fabric</dt>
                  <dd>
                    {floorRooms.length}
                    <span> / {floorZoneCount} zones</span>
                  </dd>
                </div>
                <div>
                  <dt>Expedition routes</dt>
                  <dd>{routes.length}</dd>
                </div>
                <div>
                  <dt>Sheet</dt>
                  <dd className={styles.ledgerSheet}>{floor?.label ?? "—"}</dd>
                </div>
              </dl>
              <div className={styles.coverage}>
                <div className={styles.coverageHead}>
                  <span>Survey coverage</span>
                  <strong>{coveragePercent}%</strong>
                </div>
                <div className={styles.coverageTrack} aria-hidden="true">
                  <span style={{ width: `${coveragePercent}%` }} />
                </div>
              </div>
              <p className={styles.ledgerNote}>
                Entries are written against the instrument&rsquo;s current position and persist with the expedition
                record.
              </p>
              <ol className={styles.ledgerIndex}>
                <li>
                  <span>01</span> Route layers
                </li>
                <li>
                  <span>02</span> Incident markers
                </li>
                <li>
                  <span>03</span> Field annotations
                </li>
              </ol>
            </aside>
            <div className={styles.notesRegister}>
              <p className={styles.notesIntro}>
                Field annotations, incident markers and expedition traces are held on this instrument for the duration
                of the investigation.
              </p>
              <div className={styles.expeditionDock}>{expedition.controls}</div>
            </div>
          </div>
        }
        footerLeft={legend}
        footerRight={
          <span>
            {floor?.label ?? "No drawing"} · {floorRooms.length} recorded {floorRooms.length === 1 ? "zone" : "zones"}
          </span>
        }
        map={map}
        mapOverlay={<>{!selectedRoomId && keyPlan}{mapOverlay}</>}
        compassLabel="ARCHIVE NORTH"
        scaleMeters={5}
        bbox={sheet}
        closing={closing}
      />
    </div>
  );
}

export default ArchiveSurvey;
