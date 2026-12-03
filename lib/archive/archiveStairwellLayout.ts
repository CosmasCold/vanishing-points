/** Authoritative Archive storey and switchback geometry (metres). */
export const STOREY_RISE = 4.0;
export const HALF_RISE = STOREY_RISE / 2;
export const NUM_RISERS = 12;
export const RISER_HEIGHT = HALF_RISE / NUM_RISERS; // ~0.16667m
export const NUM_TREADS = NUM_RISERS - 1;
export const TREAD_DEPTH = 0.28;
export const FLIGHT_RUN = NUM_TREADS * TREAD_DEPTH; // 3.08m
export const FLIGHT_WIDTH = 1.00;
export const WELL_GAP = 0.20;
export const SHAFT_CLEAR_WIDTH = FLIGHT_WIDTH * 2 + WELL_GAP; // 2.20m
export const HALF_CLEAR_W = SHAFT_CLEAR_WIDTH / 2; // 1.10m
export const LANDING_DEPTH = 1.20;
export const SHAFT_CLEAR_LENGTH = LANDING_DEPTH + FLIGHT_RUN + LANDING_DEPTH; // 5.48m
export const WALL_THICKNESS = 0.18;
export const FLOOR_THICKNESS = 0.16;

// `level` remains the legacy world-elevation key used by scene geometry.
export const FLOOR_LEVELS = [
  { level: 1, y: 4.00, code: "FLOOR 4", name: "OBSERVATORY & ATTIC" },
  { level: 0, y: 0.00, code: "FLOOR 3", name: "MAIN ARCHIVE" },
  { level: -1, y: -4.00, code: "FLOOR 2", name: "GENERAL ARCHIVES" },
  { level: -2, y: -8.00, code: "FLOOR 1", name: "RESTRICTED RECORDS & ADMINISTRATION" },
  { level: -3, y: -12.00, code: "BASEMENT B", name: "BASEMENT & ARCHIVAL VAULT" },
];

export const STOREYS = FLOOR_LEVELS.slice(0, -1).map((floor, index) => ({
  index, yUpper: floor.y, yMid: floor.y - HALF_RISE, yLower: floor.y - STOREY_RISE,
}));

/** Existing ramp support model, shared with geometry and regression checks. */
export function archiveStairElevation(localX: number, localZ: number, currentY: number): number {
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  if (localZ <= LANDING_DEPTH) return -clamp(Math.round(currentY / -STOREY_RISE), -1, 3) * STOREY_RISE;
  if (localZ >= LANDING_DEPTH + FLIGHT_RUN) {
    return HALF_RISE - clamp(Math.round((currentY - HALF_RISE) / -STOREY_RISE), 0, 3) * STOREY_RISE;
  }
  const u = clamp((localZ - LANDING_DEPTH) / FLIGHT_RUN, 0, 1);
  const offset = localX <= 0 ? HALF_RISE / 2 : STOREY_RISE - HALF_RISE / 2;
  const upper = -clamp(Math.round(-(currentY + offset) / STOREY_RISE), -1, 2) * STOREY_RISE;
  return localX <= 0 ? upper - u * HALF_RISE : upper - STOREY_RISE + u * HALF_RISE;
}
