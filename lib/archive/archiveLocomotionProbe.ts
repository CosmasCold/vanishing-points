/**
 * Physical support and wall queries for the Greater Archive.
 *
 * The Archive owns its own vertical integration: every walkable plane is the
 * authoritative floor elevation the movement solver already resolves (ramped
 * switchback stairs, five floor plates, no pits and no floor openings the
 * investigator can fall through). This module therefore answers the shared
 * traversal probe from that same authority instead of inventing a second
 * heightfield:
 *
 * - `sample` reports the floor the solver is standing on for any point inside
 *   a surveyed zone, and an unsupported sample only outside the surveyed
 *   footprint — the architectural boundary.
 * - `blocked` is the same footprint test inverted: walls are the space between
 *   zones, so width, sidling and landing-clearance queries read the real
 *   corridor widths.
 *
 * Footprints come from `archiveSurveyLayout`, the same table the Archive's zone
 * clamps and its survey report are built from, so a layout change keeps the
 * query true. No geometry is added, nothing is raycast and no state is written.
 */

import { ARCHIVE_SURVEY_ZONES, type ArchiveSurveyZone } from "./archiveSurveyLayout";
import { basementBlocked, isArchiveBasementPosition } from "./archiveBasementLayout";

/** Closes sub-centimetre seams between adjacent zones (doorway thresholds). */
export const ARCHIVE_PROBE_MARGIN = 0.12;

export interface ArchiveSupportSample {
  height: number;
  solid: boolean;
}

const ZONES: readonly ArchiveSurveyZone[] = ARCHIVE_SURVEY_ZONES;

function contains(zone: ArchiveSurveyZone, x: number, z: number, margin: number): boolean {
  const [minX, minZ, maxX, maxZ] = zone.bounds;
  return x >= minX - margin && x <= maxX + margin && z >= minZ - margin && z <= maxZ + margin;
}

/** Surveyed zone covering a point, if any. */
export function archiveSurveyZoneContaining(
  x: number,
  z: number,
  margin = ARCHIVE_PROBE_MARGIN,
): ArchiveSurveyZone | null {
  for (let i = 0; i < ZONES.length; i++) {
    if (contains(ZONES[i], x, z, margin)) return ZONES[i];
  }
  return null;
}

/**
 * True when a point lies on surveyed Archive floor. Positions outside every
 * zone are architectural boundary, not traversable ground.
 */
export function archivePointOnFloor(x: number, z: number): boolean {
  return archiveSurveyZoneContaining(x, z) !== null;
}

/** Shared probe shape; kept structural so this module stays environment-only. */
export interface ArchiveLocomotionProbe {
  sample: (x: number, z: number) => ArchiveSupportSample;
  blocked: (x: number, z: number, feetY?: number) => boolean;
}

/**
 * Build the probe. `floorElevation` is read every query, so the probe always
 * reports the height the solver resolved this frame (including a stair flight).
 */
export function createArchiveLocomotionProbe(readFloorElevation: () => number, readOpenDoors: () => ReadonlySet<string> = () => new Set()): ArchiveLocomotionProbe {
  const sample = (x: number, z: number): ArchiveSupportSample => {
    const height = readFloorElevation();
    return { height, solid: Number.isFinite(x) && Number.isFinite(z) && archivePointOnFloor(x, z) };
  };
  return {
    sample,
    blocked: (x: number, z: number, feetY = readFloorElevation()) =>
      (readFloorElevation() < -11 && isArchiveBasementPosition(x,z,0.3))
        ? basementBlocked(x,z,readOpenDoors(),0.28,feetY)
        : !archivePointOnFloor(x, z),
  };
}
