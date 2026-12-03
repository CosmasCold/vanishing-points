/**
 * Physical surface metadata for the Greater Archive.
 *
 * The Archive is a hub: firm, dry, well-maintained footing everywhere, with the
 * only hard surfaces being stone stair treads, the records chamber and the
 * utilitarian departments. Nothing here is hazardous — that is the point: the
 * same standard that makes a ruined site dangerous reports the Archive as safe.
 *
 * Regions are derived from the existing department layout, not hand-measured,
 * so a layout change keeps the metadata true. Collision is unchanged: this is
 * classification only.
 */

import { ARCHIVE_DEPARTMENT_ROOMS, archiveDepartmentBounds, type ArchiveDepartmentKind } from "./archiveDepartmentLayout";
import { ARCHIVE_FLOOR2_ORIGIN, ARCHIVE_FLOOR2_ROOMS } from "./archiveFloor2Layout";
import { ARCHIVE_FLOOR4_WORLD_BOUNDS, ARCHIVE_FLOOR4_ORIGIN } from "./archiveFloor4Layout";
import { ARCHIVE_FLOOR1_ORIGIN, ARCHIVE_FLOOR1_ROOMS } from "./archiveFloor1Layout";
import { SHAFT_CLEAR_LENGTH } from "./archiveStairwellLayout";
import type { SurfaceRegion } from "../physics/surfaceClassification";

/** Department floor finishes. Same standards, different physical material. */
const DEPARTMENT_SURFACE: Record<ArchiveDepartmentKind, string> = {
  carrels: "carpet",
  reading: "carpet",
  "staff-common": "carpet",
  cartography: "parquet",
  office: "parquet",
  communications: "parquet",
  reference: "parquet",
  conservation: "tile",
  photographic: "stone",
  "secure-computing": "stone",
  equipment: "stone",
};

const ROOM_LABEL: Partial<Record<ArchiveDepartmentKind, string>> = {
  carrels: "Reading carrels — carpet",
  reading: "Reading room — carpet",
  "staff-common": "Staff room — carpet",
  conservation: "Conservation bench floor — tile",
  photographic: "Photographic archive — stone",
  "secure-computing": "Secure computing — stone",
  equipment: "Equipment store — stone",
};

const departmentRegions: SurfaceRegion[] = (["east", "west"] as const).flatMap((wing) =>
  ARCHIVE_DEPARTMENT_ROOMS[wing].map((room) => {
    const bounds = archiveDepartmentBounds(room, wing);
    return {
      id: `archive:${room.id}`,
      surface: DEPARTMENT_SURFACE[room.kind] ?? "parquet",
      minX: bounds.minX,
      maxX: bounds.maxX,
      minZ: bounds.minZ,
      maxZ: bounds.maxZ,
      priority: 3,
      label: ROOM_LABEL[room.kind] ?? room.label,
    } satisfies SurfaceRegion;
  }),
);

const FLOOR2_SURFACES: Record<string, { surface: string; label: string }> = {
  "floor2-repository": { surface: "stone", label: "General repository — stone" },
  "floor2-conservation": { surface: "tile", label: "Document conservation — tile" },
  "floor2-photographic": { surface: "stone", label: "Photographic archive — stone" },
  "floor2-microfilm": { surface: "tile", label: "Microfilm department — tile" },
  "floor2-intake": { surface: "stone", label: "Document intake — stone" },
  "floor2-research": { surface: "parquet", label: "Research office — parquet" },
  "floor2-vestibule": { surface: "stone", label: "Floor 2 vestibule — stone" },
  "floor2-preservation": { surface: "stone", label: "Controlled preservation store — stone" },
};

const floor2Regions: SurfaceRegion[] = ARCHIVE_FLOOR2_ROOMS.map((room) => {
  const [minX, minZ, maxX, maxZ] = room.worldBounds;
  const finish = FLOOR2_SURFACES[room.id];
  return {
    id: `archive:${room.id}`,
    surface: finish.surface,
    minX,
    maxX,
    minZ,
    maxZ,
    minY: ARCHIVE_FLOOR2_ORIGIN.elevation - 0.18,
    maxY: ARCHIVE_FLOOR2_ORIGIN.elevation + 0.18,
    priority: 4,
    label: finish.label,
  } satisfies SurfaceRegion;
});

const FLOOR1_SURFACES: Record<string, { surface: string; label: string }> = {
  "floor1-entrance-vestibule": { surface: "stone", label: "Entrance vestibule — stone" },
  // The visual finish is polished stone, but the maintained interior is dry
  // and slip-free. Keep the physical classification conservative so the
  // reception does not invent a hazard from its appearance alone.
  "floor1-reception-hall": { surface: "stone", label: "Reception hall — polished stone" },
  "floor1-boardroom": { surface: "carpet", label: "Boardroom — carpet" },
  "floor1-director-office": { surface: "parquet", label: "Director's office — parquet" },
  "floor1-admin-corridor": { surface: "parquet", label: "Administrative corridor — parquet" },
  "floor1-secretariat": { surface: "parquet", label: "Secretariat — parquet" },
  "floor1-personnel-records": { surface: "parquet", label: "Personnel records — parquet" },
  "floor1-correspondence": { surface: "parquet", label: "Correspondence — parquet" },
  "floor1-administration": { surface: "parquet", label: "Administration — parquet" },
  "floor1-security-office": { surface: "stone", label: "Security office — stone" },
  "floor1-document-examination": { surface: "tile", label: "Document examination — tile" },
  "floor1-restricted-repository": { surface: "stone", label: "Restricted records — stone" },
  "floor1-exterior-portal": { surface: "stone", label: "Principal entrance threshold — stone" },
};

const floor1Regions: SurfaceRegion[] = ARCHIVE_FLOOR1_ROOMS.map((room) => {
  const [minX, minZ, maxX, maxZ] = room.worldBounds;
  const finish = FLOOR1_SURFACES[room.id];
  return {
    id: `archive:${room.id}`,
    surface: finish.surface,
    minX,
    maxX,
    minZ,
    maxZ,
    minY: ARCHIVE_FLOOR1_ORIGIN.elevation - 0.18,
    maxY: ARCHIVE_FLOOR1_ORIGIN.elevation + 0.18,
    priority: 4,
    label: finish.label,
  } satisfies SurfaceRegion;
});

/** Stairwell, records chamber and the repository base floor. */
const structuralRegions: SurfaceRegion[] = [
  {
    id: "archive:floor4-observatory",
    surface: "parquet",
    minX: ARCHIVE_FLOOR4_WORLD_BOUNDS.minX,
    maxX: ARCHIVE_FLOOR4_WORLD_BOUNDS.maxX,
    minZ: ARCHIVE_FLOOR4_WORLD_BOUNDS.minZ,
    maxZ: ARCHIVE_FLOOR4_WORLD_BOUNDS.maxZ,
    minY: ARCHIVE_FLOOR4_ORIGIN.elevation - 0.2,
    maxY: ARCHIVE_FLOOR4_ORIGIN.elevation + 0.2,
    priority: 5,
    label: "Observatory & attic — aged oak",
  },
  {
    id: "archive:stairwell",
    surface: "stone",
    minX: 20.54,
    maxX: 22.74,
    minZ: 19.0,
    maxZ: 19.2 + SHAFT_CLEAR_LENGTH,
    priority: 4,
    label: "Stairwell — stone treads",
  },
  {
    id: "archive:records-room",
    surface: "stone",
    minX: 17.35,
    maxX: 25.93,
    minZ: -26.45,
    maxZ: 1.2,
    priority: 3,
    label: "Records room — stone",
  },
];

/** Union of every playable area, used for the repository's parquet base. */
function repositoryBase(): SurfaceRegion {
  const xs: number[] = [];
  const zs: number[] = [];
  for (const region of [...departmentRegions, ...structuralRegions]) {
    xs.push(region.minX, region.maxX);
    zs.push(region.minZ, region.maxZ);
  }
  return {
    id: "archive:repository-floor",
    surface: "parquet",
    minX: Math.min(...xs) - 4,
    maxX: Math.max(...xs) + 4,
    minZ: Math.min(...zs) - 4,
    maxZ: Math.max(...zs) + 4,
    priority: 0,
    label: "Repository — parquet",
  };
}

/** All Archive physical regions. Deterministic, safe to share between systems. */
export const ARCHIVE_TRAVERSAL_REGIONS: readonly SurfaceRegion[] = Object.freeze([
  repositoryBase(),
  ...departmentRegions,
  ...floor2Regions,
  ...floor1Regions,
  ...structuralRegions,
]);
