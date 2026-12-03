"use client";

import type { ReactNode } from "react";
import type {
  ArchiveSurveyDoor,
  ArchiveSurveyFeature,
  ArchiveSurveyFloor,
  ArchiveSurveyGraphNode,
  ArchiveSurveyStair,
  ArchiveSurveyZone,
} from "@/lib/archive/archiveSurveyLayout";
import { SurveyPlayerMarker } from "@/components/shared/survey/SurveyWidgets";
import type { PlayerPose, SurveyBBox } from "@/components/shared/survey/surveyTypes";
import type { ArchiveSurveyRenderedRoute } from "./archiveSurveyTypes";
import { polygonPoints, routeSegments } from "./archiveSurveyGeometry";
import styles from "./ArchiveSurvey.module.css";

export interface ArchiveSurveyPlanProps {
  floor?: ArchiveSurveyFloor;
  /** Full drawing field, including the drafting margin. */
  sheet: SurveyBBox;
  /** Actual built extent of this floor. */
  planBounds: SurveyBBox;
  features: readonly ArchiveSurveyFeature[];
  zones: readonly ArchiveSurveyZone[];
  doors: readonly ArchiveSurveyDoor[];
  stairs: readonly ArchiveSurveyStair[];
  graphNodes: readonly ArchiveSurveyGraphNode[];
  routes: readonly ArchiveSurveyRenderedRoute[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  hiddenLabelIds: ReadonlySet<string>;
  showOfficial: boolean;
  showAnnotations: boolean;
  expeditionLayer: ReactNode;
  pose?: PlayerPose;
  positionVisible: boolean;
  pulse?: boolean;
  destination?: { x: number; z: number; label: string };
  destinationZoneId?: string | null;
  currentZoneId?: string | null;
  zoom: number;
  pan: { x: number; y: number };
}

const datum = (elevation: number) =>
  Math.abs(elevation) < 0.05 ? "±0.00" : `${elevation > 0 ? "+" : "−"}${Math.abs(elevation).toFixed(2)}`;

function zoneArea(zone: ArchiveSurveyZone) {
  return Math.abs((zone.bounds[2] - zone.bounds[0]) * (zone.bounds[3] - zone.bounds[1]));
}

export function ArchiveSurveyPlan({
  floor,
  sheet,
  planBounds,
  features,
  zones,
  doors,
  stairs,
  graphNodes,
  routes,
  selectedId,
  onSelect,
  hiddenLabelIds,
  showOfficial,
  showAnnotations,
  expeditionLayer,
  pose,
  positionVisible,
  pulse = true,
  destination,
  destinationZoneId,
  currentZoneId,
  zoom,
  pan,
}: ArchiveSurveyPlanProps) {
  const centreX = sheet.minX + sheet.width / 2;
  const centreZ = sheet.minZ + sheet.height / 2;
  const transform = `translate(${pan.x} ${pan.y}) translate(${centreX} ${centreZ}) scale(${zoom}) translate(${-centreX} ${-centreZ})`;

  const labelSize = 1.16 / zoom;
  const areaSize = 0.56 / zoom;
  const metaSize = 0.68 / zoom;
  const width = planBounds.width;
  const depth = planBounds.height;

  const columns: number[] = [];
  for (let x = Math.ceil(sheet.minX); x <= sheet.maxX; x += 1) columns.push(x);
  const rows: number[] = [];
  for (let z = Math.ceil(sheet.minZ); z <= sheet.maxZ; z += 1) rows.push(z);

  const selected = zones.find((zone) => zone.id === selectedId);
  const stair = stairs.find((item) => item.fromFloorId === floor?.id) ?? stairs[0];
  const stairTreads: { x1: number; y1: number; x2: number; y2: number }[] = [];
  let stairArrow: { x1: number; y1: number; x2: number; y2: number } | null = null;
  let stairLabel = "";
  if (stair) {
    const [sx0, sz0, sx1, sz1] = stair.footprint.reduce(
      (acc, [x, z]) => [Math.min(acc[0], x), Math.min(acc[1], z), Math.max(acc[2], x), Math.max(acc[3], z)],
      [Infinity, Infinity, -Infinity, -Infinity],
    );
    const longAxisX = sx1 - sx0 >= sz1 - sz0;
    const length = longAxisX ? sx1 - sx0 : sz1 - sz0;
    const treads = Math.max(4, Math.round(length / 0.32));
    for (let i = 1; i < treads; i += 1) {
      const t = i / treads;
      if (longAxisX) {
        const x = sx0 + length * t;
        stairTreads.push({ x1: x, y1: sz0 + 0.12, x2: x, y2: sz1 - 0.12 });
      } else {
        const z = sz0 + length * t;
        stairTreads.push({ x1: sx0 + 0.12, y1: z, x2: sx1 - 0.12, y2: z });
      }
    }
    const up = (stair.toElevation ?? 0) > (floor?.elevation ?? 0);
    stairLabel = up ? "UP" : "DOWN";
    if (longAxisX) {
      const y = (sz0 + sz1) / 2;
      stairArrow = up
        ? { x1: sx1 - 0.5, y1: y, x2: sx0 + 0.5, y2: y }
        : { x1: sx0 + 0.5, y1: y, x2: sx1 - 0.5, y2: y };
    } else {
      const x = (sx0 + sx1) / 2;
      stairArrow = up
        ? { x1: x, y1: sz1 - 0.5, x2: x, y2: sz0 + 0.5 }
        : { x1: x, y1: sz0 + 0.5, x2: x, y2: sz1 - 0.5 };
    }
  }

  return (
    <svg
      className={styles.planSvg}
      viewBox={`${sheet.minX} ${sheet.minZ} ${sheet.width} ${sheet.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${floor?.label ?? "Archive"} architectural plan`}
    >
      <defs>
        <linearGradient id="plan-room" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0%" stopColor="#1a4a52" />
          <stop offset="55%" stopColor="#0d2c33" />
          <stop offset="100%" stopColor="#082127" />
        </linearGradient>
        <linearGradient id="plan-corridor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#103138" />
          <stop offset="100%" stopColor="#0a242b" />
        </linearGradient>
        <linearGradient id="plan-stair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#15424a" />
          <stop offset="100%" stopColor="#0d2e36" />
        </linearGradient>
        <pattern id="plan-portal" width="0.5" height="0.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="0.5" height="0.5" fill="#2a1d18" />
          <line x1="0" y1="0" x2="0" y2="0.5" stroke="rgba(224, 119, 99, 0.34)" strokeWidth="0.07" />
        </pattern>
        <pattern id="plan-corridor-tex" width="0.7" height="0.7" patternUnits="userSpaceOnUse">
          <circle cx="0.2" cy="0.2" r="0.028" fill="rgba(196, 235, 236, 0.16)" />
          <circle cx="0.55" cy="0.52" r="0.018" fill="rgba(196, 235, 236, 0.1)" />
        </pattern>
        <pattern id="plan-storage-hatch" width="0.62" height="0.62" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="0.62" stroke="rgba(224, 180, 115, 0.24)" strokeWidth="0.04" />
          <line x1="0" y1="0" x2="0.62" y2="0" stroke="rgba(224, 180, 115, 0.13)" strokeWidth="0.03" />
        </pattern>
        <pattern id="plan-wood" width="0.86" height="0.86" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="0.86" stroke="rgba(224, 180, 115, 0.16)" strokeWidth="0.045" />
          <line x1="0.43" y1="0" x2="0.43" y2="0.86" stroke="rgba(224, 180, 115, 0.08)" strokeWidth="0.025" />
        </pattern>
        <filter id="plan-soft-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="0.22" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <marker id="plan-route-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 6 3 0 6Z" fill="#74e4e9" />
        </marker>
        <marker id="plan-dim-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0.6 8 4 0 7.4Z" fill="rgba(216, 236, 234, 0.55)" />
        </marker>
      </defs>

      <g transform={transform}>
        {/* Drafting field ------------------------------------------------- */}
        <rect
          x={sheet.minX}
          y={sheet.minZ}
          width={sheet.width}
          height={sheet.height}
          fill="transparent"
        />
        <g className={styles.gridGroup} aria-hidden="true">
          {columns.map((x) => (
            <line
              key={`gx-${x}`}
              x1={x}
              y1={sheet.minZ}
              x2={x}
              y2={sheet.maxZ}
              className={x % 5 === 0 ? styles.gridMajor : styles.gridMinor}
            />
          ))}
          {rows.map((z) => (
            <line
              key={`gz-${z}`}
              x1={sheet.minX}
              y1={z}
              x2={sheet.maxX}
              y2={z}
              className={z % 5 === 0 ? styles.gridMajor : styles.gridMinor}
            />
          ))}
        </g>

        {/* Sheet frame and scale ticks ----------------------------------- */}
        <g className={styles.sheetFrame} aria-hidden="true">
          <rect
            x={planBounds.minX - 1.5}
            y={planBounds.minZ - 1.5}
            width={planBounds.width + 3}
            height={planBounds.height + 3}
            fill="none"
          />
          {[
            [planBounds.minX - 1.5, planBounds.minZ - 1.5],
            [planBounds.maxX + 1.5, planBounds.minZ - 1.5],
            [planBounds.minX - 1.5, planBounds.maxZ + 1.5],
            [planBounds.maxX + 1.5, planBounds.maxZ + 1.5],
          ].map(([x, y], index) => (
            <path
              key={`corner-${index}`}
              d={index % 2 === 0 ? `M ${x + 0.9} ${y} H ${x} V ${y + 0.9}` : `M ${x - 0.9} ${y} H ${x} V ${y + 0.9}`}
            />
          ))}
        </g>

        {/* North point and frame ticks ------------------------------------ */}
        <g className={styles.northArrow} aria-hidden="true">
          <circle cx={planBounds.minX + 2.1} cy={planBounds.minZ + 6.6} r={1.35} />
          <path d={`M ${planBounds.minX + 2.1} ${planBounds.minZ + 5.55} l 0.42 1.38 l -0.42 -0.3 l -0.42 0.3 Z`} />
          <text x={planBounds.minX + 2.1} y={planBounds.minZ + 4.5} textAnchor="middle" fontSize={metaSize * 1.05}>
            N
          </text>
        </g>
        <g className={styles.frameTicks} aria-hidden="true">
          {columns.filter((x) => x % 5 === 0).map((x) => (
            <g key={`tick-x-${x}`}>
              <line x1={x} y1={planBounds.minZ - 1.5} x2={x} y2={planBounds.minZ - 1.16} />
              <line x1={x} y1={planBounds.maxZ + 1.5} x2={x} y2={planBounds.maxZ + 1.16} />
            </g>
          ))}
          {rows.filter((z) => z % 5 === 0).map((z) => (
            <g key={`tick-z-${z}`}>
              <line x1={planBounds.minX - 1.5} y1={z} x2={planBounds.minX - 1.16} y2={z} />
              <line x1={planBounds.maxX + 1.5} y1={z} x2={planBounds.maxX + 1.16} y2={z} />
            </g>
          ))}
        </g>

        {/* Architecture --------------------------------------------------- */}
        {showOfficial && (
          <>
            <g>
              {zones.map((zone) => {
                const kind = zone.kind;
                return (
                  <polygon
                    key={`fill-${zone.id}`}
                    points={polygonPoints(zone.polygon)}
                    className={styles.room}
                    data-kind={kind}
                    fill={
                      kind === "portal"
                        ? "url(#plan-portal)"
                        : kind === "stairwell" || kind === "landing"
                          ? "url(#plan-stair)"
                          : kind === "corridor"
                            ? "url(#plan-corridor)"
                            : "url(#plan-room)"
                    }
                    stroke="none"
                    role="button"
                    tabIndex={0}
                    aria-label={zone.label}
                    data-testid={`archive-survey-zone-${zone.id}`}
                    onMouseDown={(event) => event.stopPropagation()}
                    onClick={() => onSelect(zone.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(zone.id);
                      }
                    }}
                  >
                    <title>{zone.label}</title>
                  </polygon>
                );
              })}
              {zones.map((zone) => {
                const material =
                  zone.id === "repository" || zone.id === "records-room"
                    ? "url(#plan-storage-hatch)"
                    : zone.kind === "room"
                      ? "url(#plan-wood)"
                      : zone.kind === "corridor"
                        ? "url(#plan-corridor-tex)"
                        : "none";
                return (
                  <polygon
                    key={`tex-${zone.id}`}
                    points={polygonPoints(zone.polygon)}
                    fill={material}
                    stroke="none"
                    pointerEvents="none"
                    opacity={zone.kind === "corridor" ? 0.6 : 0.9}
                  />
                );
              })}
              {zones.filter((zone) => zone.kind === "corridor").map((zone) => {
                const [x0, z0, x1, z1] = zone.bounds;
                const horizontal = x1 - x0 >= z1 - z0;
                const centreZ = (z0 + z1) / 2;
                const centreX = (x0 + x1) / 2;
                return horizontal ? (
                  <line key={`circ-${zone.id}`} x1={x0 + 0.25} y1={centreZ} x2={x1 - 0.25} y2={centreZ} className={styles.circulationLine} />
                ) : (
                  <line key={`circ-${zone.id}`} x1={centreX} y1={z0 + 0.25} x2={centreX} y2={z1 - 0.25} className={styles.circulationLine} />
                );
              })}
            </g>

            {selected && (
              <polygon
                points={polygonPoints(selected.polygon)}
                className={styles.roomSelected}
                fill="rgba(116, 228, 233, 0.075)"
                stroke="none"
                pointerEvents="none"
              />
            )}

            <g className={styles.walls} aria-hidden="true">
              {zones.map((zone) => (
                <polygon
                  key={`poche-${zone.id}`}
                  points={polygonPoints(zone.polygon)}
                  className={styles.wallPoche}
                  strokeWidth={zone.kind === "room" || zone.kind === "stairwell" || zone.kind === "landing" ? 0.42 : 0.3}
                  data-kind={zone.kind}
                />
              ))}
              {zones.map((zone) => (
                <polygon
                  key={`wall-${zone.id}`}
                  points={polygonPoints(zone.polygon)}
                  className={styles.wall}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={zone.kind === "room" ? 1.5 : zone.kind === "portal" ? 1.8 : 1.3}
                  data-kind={zone.kind}
                />
              ))}
              {selected && (
                <polygon
                  points={polygonPoints(selected.polygon)}
                  className={styles.wallSelected}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={1.6}
                />
              )}
            </g>
          </>
        )}

        <g className={styles.planFeatures} aria-hidden="true" pointerEvents="none">
          {features.map((feature) => {
            if (feature.kind === "circle" && feature.center && feature.radius !== undefined) {
              return (
                <circle
                  key={feature.id}
                  cx={feature.center[0]}
                  cy={feature.center[1]}
                  r={feature.radius}
                  fill="none"
                  stroke="#d7b87e"
                  strokeWidth={0.075}
                  strokeDasharray={feature.id === "dome-slit-track" ? "none" : "0.24 0.14"}
                >
                  <title>{feature.label}</title>
                </circle>
              );
            }
            if (feature.kind === "line" && feature.start && feature.end) {
              return (
                <line
                  key={feature.id}
                  x1={feature.start[0]}
                  y1={feature.start[1]}
                  x2={feature.end[0]}
                  y2={feature.end[1]}
                  stroke="#d7b87e"
                  strokeWidth={0.09}
                  strokeDasharray="0.35 0.16"
                >
                  <title>{feature.label}</title>
                </line>
              );
            }
            if (feature.kind === "restricted" && feature.polygon) {
              return (
                <polygon
                  key={feature.id}
                  points={polygonPoints(feature.polygon)}
                  fill="url(#plan-portal)"
                  stroke="#e07763"
                  strokeWidth={0.12}
                >
                  <title>{feature.label}</title>
                </polygon>
              );
            }
            return null;
          })}
        </g>

        {/* Doors ---------------------------------------------------------- */}
        {showOfficial && doors.map((door, index) => {
          const [x, z] = door.center;
          const half = door.width / 2;
          const locked = door.restriction.kind !== "none";
          const sign = index % 3 === 0 ? -1 : 1;
          const alongX = door.axis === "x";
          const gap = alongX
            ? { x1: x - half, y1: z, x2: x + half, y2: z }
            : { x1: x, y1: z - half, x2: x, y2: z + half };
          const hinge = alongX ? [x - half, z] : [x, z - half];
          const leafEnd = alongX ? [x - half, z + sign * door.width] : [x + sign * door.width, z - half];
          const arcStart = alongX ? [x + half, z] : [x, z + half];
          const sweep = alongX ? (sign > 0 ? 1 : 0) : sign > 0 ? 0 : 1;
          return (
            <g key={door.id} className={styles.door}>
              <line {...gap} className={styles.doorGap} />
              <line x1={hinge[0]} y1={hinge[1]} x2={leafEnd[0]} y2={leafEnd[1]} className={styles.doorLeaf} />
              <path
                d={`M ${arcStart[0]} ${arcStart[1]} A ${door.width} ${door.width} 0 0 ${sweep} ${leafEnd[0]} ${leafEnd[1]}`}
                className={locked ? styles.doorArcLocked : styles.doorArc}
              />
              <circle cx={hinge[0]} cy={hinge[1]} r={0.12} className={styles.doorHinge} />
              <title>{door.label}{locked ? " · restricted" : ""}</title>
            </g>
          );
        })}

        {/* Stairs --------------------------------------------------------- */}
        {showOfficial && stair && (
          <g className={styles.stairGroup} aria-hidden="true">
            <polygon points={polygonPoints(stair.footprint)} className={styles.stairBase} />
            {stairTreads.map((tread, index) => (
              <line key={`tread-${index}`} {...tread} className={styles.stairTread} />
            ))}
            {stairArrow && (
              <g>
                <line
                  x1={stairArrow.x1}
                  y1={stairArrow.y1}
                  x2={stairArrow.x2}
                  y2={stairArrow.y2}
                  className={styles.stairArrow}
                  markerEnd="url(#plan-route-arrow)"
                />
                <text
                  x={(stairArrow.x1 + stairArrow.x2) / 2 + 0.5}
                  y={(stairArrow.y1 + stairArrow.y2) / 2 - 0.3}
                  className={styles.stairLabel}
                  fontSize={metaSize}
                >
                  {stairLabel} {(Math.abs(stair.toElevation - stair.fromElevation)).toFixed(1)} m
                </text>
              </g>
            )}
          </g>
        )}

        {/* Dimensions and datum ------------------------------------------- */}
        <g className={styles.dimensions} aria-hidden="true">
          <line
            x1={planBounds.minX}
            y1={planBounds.minZ - 0.95}
            x2={planBounds.maxX}
            y2={planBounds.minZ - 0.95}
            markerStart="url(#plan-dim-arrow)"
            markerEnd="url(#plan-dim-arrow)"
          />
          <line x1={planBounds.minX} y1={planBounds.minZ - 1.15} x2={planBounds.minX} y2={planBounds.minZ - 0.75} />
          <line x1={planBounds.maxX} y1={planBounds.minZ - 1.15} x2={planBounds.maxX} y2={planBounds.minZ - 0.75} />
          <text
            x={(planBounds.minX + planBounds.maxX) / 2}
            y={planBounds.minZ - 1.18}
            fontSize={metaSize}
            textAnchor="middle"
            className={styles.dimensionText}
          >
            {width.toFixed(2)} m
          </text>

          <line
            x1={planBounds.minX - 0.95}
            y1={planBounds.minZ}
            x2={planBounds.minX - 0.95}
            y2={planBounds.maxZ}
            markerStart="url(#plan-dim-arrow)"
            markerEnd="url(#plan-dim-arrow)"
          />
          <line x1={planBounds.minX - 1.15} y1={planBounds.minZ} x2={planBounds.minX - 0.75} y2={planBounds.minZ} />
          <line x1={planBounds.minX - 1.15} y1={planBounds.maxZ} x2={planBounds.minX - 0.75} y2={planBounds.maxZ} />
          <text
            x={planBounds.minX - 1.2}
            y={(planBounds.minZ + planBounds.maxZ) / 2}
            fontSize={metaSize}
            textAnchor="middle"
            className={styles.dimensionText}
            transform={`rotate(-90 ${planBounds.minX - 1.2} ${(planBounds.minZ + planBounds.maxZ) / 2})`}
          >
            {depth.toFixed(2)} m
          </text>

          <g className={styles.datumMark}>
            <path d={`M ${planBounds.minX - 0.4} ${planBounds.maxZ + 0.55} l 0.4 -0.55 l 0.4 0.55 Z`} />
            <text x={planBounds.minX + 0.1} y={planBounds.maxZ + 0.86} fontSize={metaSize}>
              DATUM {datum(floor?.elevation ?? 0)} m
            </text>
          </g>
        </g>

        {/* Survey routes --------------------------------------------------- */}
        {routes.flatMap((item) =>
          routeSegments(item.route.nodeIds, floor?.id ?? "", graphNodes).map((points, index) => (
            <g key={`${item.id}-${index}`}>
              {item.tone === "planned" && <polyline points={points} className={styles.routeCasing} />}
              <polyline
                data-testid={item.id === "planned-route" ? "archive-survey-route" : undefined}
                points={points}
                className={`${styles.route} ${item.tone === "historic" ? styles.routeHistoric : item.tone === "restricted" ? styles.routeRestricted : item.tone === "planned" ? styles.routePlanned : ""}`}
              >
                <title>{item.label ?? item.id}</title>
              </polyline>
            </g>
          )),
        )}

        {destination && (() => {
          const plateWidth = Math.max(3.6, destination.label.length * 0.43 + 0.7);
          return (
            <g className={styles.destination} pointerEvents="none">
              <circle cx={destination.x} cy={destination.z} r={1.7} className={styles.destinationAura} />
              <circle cx={destination.x} cy={destination.z} r={1.05} className={styles.destinationHalo} />
              <circle cx={destination.x} cy={destination.z} r={0.34} className={styles.destinationDot} />
              <line x1={destination.x + 0.4} y1={destination.z} x2={destination.x + 1.1} y2={destination.z} className={styles.calloutRule} />
              <rect
                x={destination.x + 1.08}
                y={destination.z - 0.48}
                width={plateWidth}
                height={1.06}
                rx={0.12}
                className={styles.destinationPlate}
              />
              <text x={destination.x + 1.28} y={destination.z + 0.19} fontSize={metaSize * 1.1} className={styles.destinationLabel}>
                {destination.label.toUpperCase()}
              </text>
            </g>
          );
        })()}

        {/* Storage volumes without surveyed subdivisions ---------------- */}
        {showOfficial && zones.filter((zone) => zone.kind === "room" && zoneArea(zone) > 120).map((zone) => {
          const [x0, z0, x1, z1] = zone.bounds;
          const cx = (x0 + x1) / 2;
          return (
            <g key={`void-${zone.id}`} className={styles.storageAnnotation} pointerEvents="none" aria-hidden="true">
              <text x={cx} y={z1 - 2.2} textAnchor="middle" dominantBaseline="middle" fontSize={metaSize * 0.92}>
                  STORAGE VOLUME
                </text>
                <text x={cx} y={z1 - 1.45} textAnchor="middle" dominantBaseline="middle" fontSize={metaSize * 0.92}>
                  NO SURVEYED SUBDIVISION
                </text>
            </g>
          );
        })}

        {/* Room labels ----------------------------------------------------- */}
        {showOfficial && zones.filter((zone) => zone.kind !== "portal").map((zone) => {
          if (zone.id === destinationZoneId) return null;
          if (hiddenLabelIds.has(zone.id) && zone.id !== selectedId) return null;
          const [x0, z0, x1, z1] = zone.bounds;
          const cx = (x0 + x1) / 2;
          const cz = (z0 + z1) / 2;
          const area = zoneArea(zone);
          const showArea = zone.kind === "room" || zoom > 1.15 || zone.id === selectedId;
          const labelY = zone.id === currentZoneId ? z0 + (z1 - z0) * 0.24 : cz - (showArea ? areaSize * 0.35 : 0);
          return (
            <g key={`label-${zone.id}`} className={styles.labelGroup} pointerEvents="none">
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                dominantBaseline="central"
                className={`${styles.planLabel} ${zone.id === selectedId ? styles.planLabelActive : ""}`}
                fontSize={labelSize}
              >
                {zone.label}
              </text>
              {showArea && (
                <text
                  x={cx}
                  y={labelY + labelSize * 0.78}
                  textAnchor="middle"
                  className={styles.planArea}
                  fontSize={areaSize}
                >
                  {area.toFixed(1)} m²
                </text>
              )}
            </g>
          );
        })}

        {showOfficial && zones.filter((zone) => zone.kind === "portal").map((zone) => {
          const cx = (zone.bounds[0] + zone.bounds[2]) / 2;
          const cz = (zone.bounds[1] + zone.bounds[3]) / 2;
          const active = zone.id === selectedId;
          const showLabel = !hiddenLabelIds.has(zone.id) && (zoom > 1.35 || active);
          return (
            <g
              key={`portal-${zone.id}`}
              className={styles.portalGroup}
              pointerEvents="none"
              data-active={active || undefined}
            >
              <path
                d={`M ${cx} ${cz - 0.22} L ${cx + 0.22} ${cz} L ${cx} ${cz + 0.22} L ${cx - 0.22} ${cz} Z`}
                className={styles.portalMark}
              />
              {showLabel && (
                <text x={cx} y={cz - 0.4} textAnchor="middle" className={styles.portalLabel} fontSize={areaSize}>
                  {zone.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Selected room callout ------------------------------------------ */}
        {selected && showOfficial && (
          <g className={styles.callout} pointerEvents="none">
            {(() => {
              const [x0, z0, x1, z1] = selected.bounds;
              const tick = Math.min(0.7, Math.min(x1 - x0, z1 - z0) * 0.18);
              return (
                <>
                  <path d={`M ${x0 - 0.18} ${z0 + tick} V ${z0 - 0.18} H ${x0 + tick}`} className={styles.cornerBracket} />
                  <path d={`M ${x1 + 0.18} ${z0 + tick} V ${z0 - 0.18} H ${x1 - tick}`} className={styles.cornerBracket} />
                  <path d={`M ${x0 - 0.18} ${z1 - tick} V ${z1 + 0.18} H ${x0 + tick}`} className={styles.cornerBracket} />
                  <path d={`M ${x1 + 0.18} ${z1 - tick} V ${z1 + 0.18} H ${x1 - tick}`} className={styles.cornerBracket} />
                </>
              );
            })()}
          </g>
        )}

        {/* Expedition layer + player -------------------------------------- */}
        {showAnnotations && expeditionLayer}
        {pose && positionVisible && (
          <SurveyPlayerMarker
            pose={{ ...pose, currentFloor: "YOU" }}
            showLabel={false}
            scale={0.5 / Math.max(zoom, 0.6)}
            pulse={pulse}
          />
        )}
      </g>
    </svg>
  );
}
