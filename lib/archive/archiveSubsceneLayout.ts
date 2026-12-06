import type { Vector3 } from "three";
import { getStoreyOccupancy } from "./spatialHierarchy";

/** Logical resource boundaries, distinct from the finer portal-culling zones. */
export const ARCHIVE_SUBSCENES = {
  "carrel-repository": {
    label: "Carrel 7-B and Repository",
    neighbors: ["east-corridor", "west-corridor"],
  },
  "east-corridor": {
    label: "East corridor and adjoining rooms",
    neighbors: ["carrel-repository", "stairwell"],
  },
  "west-corridor": {
    label: "West corridor and adjoining rooms",
    // The western architectural stair door does not connect to the actual
    // eastern stair shaft. Do not invent a loading connection through a wall.
    neighbors: ["carrel-repository"],
  },
  stairwell: {
    label: "Shared stairwell",
    neighbors: ["east-corridor", "floor1", "floor2", "basement", "floor4"],
  },
  floor1: { label: "Restricted Records and Administration", neighbors: ["stairwell"] },
  floor2: { label: "General Archives", neighbors: ["stairwell"] },
  basement: { label: "Basement", neighbors: ["stairwell"] },
  floor4: { label: "Observatory and attic", neighbors: ["stairwell"] },
} as const;

export type ArchiveSubsceneId = keyof typeof ARCHIVE_SUBSCENES;

/** Uses the same world-space occupancy as gameplay and existing portal culling. */
export function getArchiveSubsceneAt(position: Vector3): ArchiveSubsceneId {
  const occupancy = getStoreyOccupancy(position);
  if (!occupancy.validPos) return "carrel-repository";
  if (occupancy.inStairwell) return "stairwell";
  if (occupancy.inFloor4) return "floor4";
  if (occupancy.inFloor2) return "floor2";
  if (occupancy.inFloor1) return "floor1";
  if (occupancy.inBasement) return "basement";
  if (occupancy.inWestCorridor) return "west-corridor";
  if (occupancy.inCorridor || occupancy.inRecords) return "east-corridor";
  return "carrel-repository";
}
