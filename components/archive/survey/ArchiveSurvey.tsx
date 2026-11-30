"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SurveyCompassRose, SurveyPlayerMarker } from "@/components/shared/survey/SurveyWidgets";
import { useExpeditionSurvey } from "@/components/shared/survey/useExpeditionSurvey";
import { useSurveyViewport } from "@/components/shared/survey/useSurveyViewport";
import {
  ARCHIVE_SURVEY_DOORS as doors,
  ARCHIVE_SURVEY_FLOORS as floors,
  ARCHIVE_SURVEY_GRAPH_NODES as graphNodes,
  ARCHIVE_SURVEY_STAIRS as stairs,
  ARCHIVE_SURVEY_ZONES as zones,
  archiveSurveyFloorAt,
  archiveSurveyRoute,
  archiveSurveyZonesAt,
} from "@/lib/archive/archiveSurveyLayout";
import { layoutBounds, polygonPoints, routeSegments } from "./archiveSurveyGeometry";
import type { ArchiveSurveyProps } from "./archiveSurveyTypes";
import styles from "./ArchiveSurvey.module.css";

const CASE_ID = "archive";

export function ArchiveSurvey({ playerPose: pose, routes = [], revealedZoneIds = new Set(), openDoorKeys = new Set(), initialFloorId, onClose, className }: ArchiveSurveyProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bounds = useMemo(() => layoutBounds(zones), []);
  const floorFromPlayer = pose ? archiveSurveyFloorAt(pose.feetY) : undefined;
  const [floorId, setFloorId] = useState(() => initialFloorId ?? floorFromPlayer?.id ?? floors[0]?.id ?? "");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState("");
  const [showOfficial, setShowOfficial] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const initialFloorSynced = useRef(false);
  const floor = floors.find((item) => item.id === floorId) ?? floors[0];
  const selectedRoom = zones.find((zone) => zone.id === selectedRoomId && zone.floorId === floor?.id);
  const padding = Math.max(bounds.width, bounds.height) * .06;
  const viewport = useSurveyViewport({ bbox: bounds, minZoom: .65, maxZoom: 8, containerRef });
  const expedition = useExpeditionSurvey(CASE_ID, pose, {
    elevation: floor?.elevation,
    floorLabelAt: (position) => archiveSurveyFloorAt(position.y)?.label,
  }, Math.max(bounds.width, bounds.height) / 180);

  useEffect(() => {
    if (!floors.some((item) => item.id === floorId) && floors[0]) setFloorId(floors[0].id);
  }, [floorId]);

  useEffect(() => {
    if (!floorFromPlayer || initialFloorSynced.current) return;
    initialFloorSynced.current = true;
    setFloorId(floorFromPlayer.id);
  }, [floorFromPlayer]);

  const recenter = () => {
    if (pose) {
      const playerFloor = archiveSurveyFloorAt(pose.feetY);
      if (playerFloor) setFloorId(playerFloor.id);
      viewport.centerOn(pose.x, pose.z);
    } else viewport.resetView();
  };
  const selectFloor = (id: string) => { setFloorId(id); setSelectedRoomId(null); viewport.resetView(); };
  const viewBox = `${bounds.minX - padding} ${bounds.minZ - padding} ${bounds.width + padding * 2} ${bounds.height + padding * 2}`;
  const isRevealed = (zone: (typeof zones)[number]) => zone.discovery.initiallyKnown || revealedZoneIds.has(zone.id);
  const visibleZones = zones.filter(isRevealed);
  const floorRooms = visibleZones.filter((zone) => zone.floorId === floor?.id);
  const currentZone = pose ? archiveSurveyZonesAt([pose.x, pose.z], pose.feetY).find(isRevealed) : undefined;
  // A closed ordinary door remains a usable architectural route; only authored
  // locked/unimplemented restrictions are excluded by the graph.
  const plannedRoute = currentZone && destinationId ? archiveSurveyRoute(currentZone.id, destinationId) : undefined;
  const renderedRoutes = plannedRoute ? [...routes, { id: "planned-route", route: plannedRoute, label: "Selected route", tone: "planned" as const }] : routes;
  const visibleDoor = (door: (typeof doors)[number]) => door.discovery.initiallyKnown || door.connects.some((id) => visibleZones.some((zone) => zone.id === id)) || openDoorKeys.has(door.label) || openDoorKeys.has(door.label.toUpperCase());

  return <section data-testid="archive-survey" className={`${styles.survey}${className ? ` ${className}` : ""}`} aria-label="Greater Archive survey">
    <header className={styles.header}>
      <div><h1 className={styles.title}>THE GREATER ARCHIVE</h1><p className={styles.subtitle}>INTERNAL ARCHITECTURAL SURVEY</p></div>
      <div className={styles.headerActions}>
        <button className={styles.button} type="button" onClick={viewport.zoomOut} aria-label="Zoom out">−</button>
        <button className={styles.button} type="button" onClick={viewport.zoomIn} aria-label="Zoom in">+</button>
        <button className={styles.button} type="button" onClick={viewport.resetView}>Fit</button>
        <button className={styles.button} type="button" onClick={recenter}>Recenter</button>
        {onClose && <button className={styles.button} type="button" onClick={onClose}>Close</button>}
      </div>
    </header>
    <div className={styles.body}>
      <aside className={styles.rail} data-testid="archive-survey-floors"><h2>Drawing register</h2><div className={styles.floorList} role="tablist" aria-label="Archive floors">
        {floors.map((item) => <button key={item.id} className={`${styles.floorButton} ${item.id === floor?.id ? styles.floorButtonActive : ""}`} type="button" role="tab" aria-selected={item.id === floor?.id} onClick={() => selectFloor(item.id)}>{item.label}<br /><small>Datum {item.elevation.toFixed(1)} m</small></button>)}
      </div></aside>
      <div ref={containerRef} data-testid="archive-survey-sheet" className={`${styles.sheet} ${viewport.isDragging ? styles.sheetDragging : ""}`} onMouseDown={viewport.handleMouseDown} onMouseMove={viewport.handleMouseMove} onMouseUp={viewport.handleMouseUp} onMouseLeave={viewport.handleMouseUp} onWheel={viewport.handleWheel}>
        <svg className={styles.svg} viewBox={viewBox} role="img" aria-label={`${floor?.label ?? "Archive"} architectural plan`}>
          <g transform={`translate(${viewport.pan.x / viewport.zoom} ${viewport.pan.y / viewport.zoom}) scale(${viewport.zoom})`}>
            {showOfficial && floorRooms.map((room) => <g key={room.id} data-testid={`archive-survey-zone-${room.id}`} role="button" tabIndex={0} aria-label={room.label} onMouseDown={(event) => event.stopPropagation()} onClick={() => setSelectedRoomId(room.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedRoomId(room.id); } }}>
              <polygon points={polygonPoints(room.polygon)} className={`${styles.room} ${room.id === selectedRoomId ? styles.roomSelected : ""}`}><title>{room.label}</title></polygon>
              <text x={(room.bounds[0] + room.bounds[2]) / 2} y={(room.bounds[1] + room.bounds[3]) / 2} textAnchor="middle" className={styles.label}>{room.label}</text>
            </g>)}
            {showOfficial && doors.filter((door) => door.floorId === floor?.id && visibleDoor(door)).map((door) => { const half = door.width / 2; const [x, z] = door.center; const swing = door.axis === "x" ? `M ${x - half} ${z} A ${door.width} ${door.width} 0 0 1 ${x} ${z + door.width}` : `M ${x} ${z - half} A ${door.width} ${door.width} 0 0 0 ${x + door.width} ${z}`; return <g key={door.id}><line x1={x - (door.axis === "x" ? half : 0)} y1={z - (door.axis === "z" ? half : 0)} x2={x + (door.axis === "x" ? half : 0)} y2={z + (door.axis === "z" ? half : 0)} className={styles.door}><title>{door.label}</title></line><path d={swing} className={styles.doorSwing} /></g>; })}
            {showOfficial && stairs.filter((stair) => stair.fromFloorId === floor?.id || stair.toFloorId === floor?.id).map((stair) => <polygon key={stair.id} points={polygonPoints(stair.footprint)} className={styles.stair}><title>{`${stair.fromFloorId} to ${stair.toFloorId}`}</title></polygon>)}
            {renderedRoutes.flatMap((item) => routeSegments(item.route.nodeIds, floor?.id ?? "", graphNodes).map((points, index) => <polyline data-testid={item.id === "planned-route" ? "archive-survey-route" : undefined} key={`${item.id}-${index}`} points={points} className={`${styles.route} ${item.tone === "historic" ? styles.routeHistoric : item.tone === "restricted" ? styles.routeRestricted : ""}`}><title>{item.label ?? item.id}</title></polyline>))}
            {showAnnotations && expedition.layer}
            {pose && expedition.positionVisible(pose) && <SurveyPlayerMarker pose={{ ...pose, currentFloor: floor?.label }} />}
          </g>
        </svg>
        <div style={{ position: "absolute", right: 14, top: 14 }}><SurveyCompassRose label="ARCHIVE NORTH" /></div>
        <div className={styles.scaleBar} aria-label="Five metre scale"><span>0</span><i /><span>5 m</span></div>
      </div>
      <aside className={styles.info} data-testid="archive-survey-info" aria-live="polite"><h2>Room ledger</h2>
        <label>Destination <select data-testid="archive-survey-destination" value={destinationId} onChange={(event) => setDestinationId(event.target.value)}><option value="">None</option>{visibleZones.filter((zone) => zone.restriction.traversable).map((zone) => <option key={zone.id} value={zone.id}>{zone.label}</option>)}</select></label>
        <label><input type="checkbox" checked={showOfficial} onChange={(event) => setShowOfficial(event.target.checked)} /> Official drawing</label>
        <label><input type="checkbox" checked={showAnnotations} onChange={(event) => setShowAnnotations(event.target.checked)} /> Field annotations</label>
        <p data-testid="archive-survey-current-zone"><strong>Current:</strong> {currentZone?.label ?? "Uncharted position"}</p>
        {selectedRoom ? <dl className={styles.details}>
        <div><dt>Designation</dt><dd>{selectedRoom.label}</dd></div><div><dt>Department</dt><dd>{selectedRoom.kind === "room" ? "Institutional collections" : "Archive circulation"}</dd></div><div><dt>Function</dt><dd>{selectedRoom.kind === "room" ? "Catalogued work and holdings space." : selectedRoom.kind === "stairwell" || selectedRoom.kind === "landing" ? "Vertical circulation between recorded levels." : selectedRoom.kind === "portal" ? "Controlled threshold; rooms beyond are not included in the accessible survey." : "Primary movement and departmental access route."}</dd></div><div><dt>Level</dt><dd>{floor?.label} · datum {selectedRoom.elevation.toFixed(1)} m</dd></div><div><dt>Connected passages</dt><dd>{doors.filter((door) => door.connects.includes(selectedRoom.id)).map((door) => door.label).join(", ") || "Internal circulation"}</dd></div><div><dt>Access</dt><dd>{selectedRoom.restriction.traversable ? "Traversable" : selectedRoom.restriction.note ?? selectedRoom.restriction.kind}</dd></div>
      </dl> : <p className={styles.empty}>Select a chamber on the drawing to consult its ledger entry.</p>}</aside>
    </div>
    <footer className={styles.footer} data-testid="archive-survey-legend"><span>▧ known fabric · red door · teal stair · dashed route · ◆ investigator</span><span>Scale: world metres · 1 grid = 1 m</span><span className={styles.status}>{floor?.label ?? "No drawing"} · {Math.round(viewport.zoom * 100)}%</span></footer>
    {expedition.controls}
  </section>;
}

export default ArchiveSurvey;
