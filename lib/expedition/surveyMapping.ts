import type { FieldAnnotation, RouteSample } from "./types";
import { routeBreak } from "./routes";

/** All seven architectural sheets plot world X to SVG X and world Z to SVG Y.
 * No camera/eye offset, scale or rotation belongs in this transform. */
export function surveyPoint(point: { x: number; z: number }): [number, number] {
  return [point.x, point.z];
}

export interface SurveyPosition { x: number; y: number; z: number; floor?: string }
export interface SurveySlice {
  elevation?: number;
  underground?: boolean;
  contains?: (point: SurveyPosition) => boolean;
  /** Resolve legacy records using the sheet's authoritative level mapping. */
  floorLabelAt?: (point: SurveyPosition) => string | undefined;
}

/** A level is only inferred when both its footprint and datum agree. Secret
 * rooms/galleries are deliberately omitted by callers, so notes reveal no plan. */
interface SurveyFloorDefinition {
  label: string;
  elevation: number;
  footprint: readonly (readonly [number, number])[];
  holes?: readonly (readonly (readonly [number, number])[])[];
}

export function surveyFloorLabel(point: SurveyPosition, floors: readonly SurveyFloorDefinition[]): string | undefined {
  if (![point.x, point.y, point.z].every(Number.isFinite)) return undefined;
  const contains = (polygon: SurveyFloorDefinition["footprint"]) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, zi] = polygon[i], [xj, zj] = polygon[j];
      if ((zi > point.z) !== (zj > point.z) && point.x < (xj - xi) * (point.z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  for (const floor of floors) {
    if (Math.abs(point.y - floor.elevation) >= 1.25) continue;
    if (contains(floor.footprint) && !floor.holes?.some(contains)) return floor.label;
  }
  return undefined;
}

export function catalogSurveyFloorLabel(point: SurveyPosition, buildings: readonly {
  title: string;
  floorPlans?: readonly { floorLabel: string; elevationMsl: number; footprint: SurveyFloorDefinition["footprint"]; rooms: readonly { isSecret?: boolean }[] }[];
}[], galleries: readonly { name: string; levelLabel: string; depthY: number; footprint: SurveyFloorDefinition["footprint"]; isSecret?: boolean }[] = []): string | undefined {
  return surveyFloorLabel(point, [
    ...buildings.flatMap((b) => (b.floorPlans ?? []).filter((f) => f.rooms.some((r) => !r.isSecret)).map((f) => ({ label: `${b.title} · ${f.floorLabel}`, elevation: f.elevationMsl, footprint: f.footprint }))),
    ...galleries.filter((g) => !g.isSecret).map((g) => ({ label: g.levelLabel, elevation: g.depthY, footprint: g.footprint })),
  ]);
}

export function inSurveySlice(point: SurveyPosition, slice: SurveySlice): boolean {
  if (![point.x, point.y, point.z].every(Number.isFinite)) return false;
  if (slice.contains && !slice.contains(point)) return false;
  if (slice.elevation !== undefined) return Math.abs(point.y - slice.elevation) < 1.25;
  if (slice.underground !== undefined) return slice.underground ? point.y < -1 : point.y >= -1;
  return true;
}

/** Split before filtering: never bridge a hidden floor, invalid point, or gap.
 * Floor tags are authoritative when provided; heights also protect older data. */
export function surveyRouteSegments(route: readonly RouteSample[], slice: SurveySlice): RouteSample[][] {
  const segments: RouteSample[][] = [];
  let segment: RouteSample[] = [];
  let previous: RouteSample | undefined;
  for (const point of route) {
    const visible = inSurveySlice(point, slice);
    const changedFloor = previous && (
      routeBreak(previous, point) ||
      Math.abs(point.y - previous.y) >= 1.25
    );
    if (!visible || changedFloor || point.breakBefore) {
      if (segment.length) segments.push(segment);
      segment = [];
    }
    if (visible) segment.push(point);
    previous = point;
  }
  if (segment.length) segments.push(segment);
  return segments;
}

export const ANNOTATION_LABELS: Record<FieldAnnotation["kind"], string> = {
  danger: "Danger", route: "Route", locked: "Locked access", unexplored: "Unexplored",
  feature: "Feature", revisit: "Revisit", observation: "Observation",
};

export function makeSurveyAnnotation(caseId: string, position: SurveyPosition, kind: FieldAnnotation["kind"], title = "", note = ""): FieldAnnotation {
  if (![position.x, position.y, position.z].every(Number.isFinite)) throw new Error("Invalid annotation position");
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(), caseId, source: "player", kind,
    title: title.trim().slice(0, 100) || ANNOTATION_LABELS[kind], note: note.trim().slice(0, 2000),
    ...position, createdAt: now, updatedAt: now,
  };
}
