export interface TerrainCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}
/**
 * Water volume supplied by an environment. The shared controller owns the
 * wading/swimming behaviour; the case only says where the surface is and how
 * deep the bed is beneath it.
 */
export interface TerrainWaterConfig {
  /** World-space elevation of the still-water surface. */
  surfaceY: number;
  /** Water column depth at an XZ sample; 0 when dry. */
  depthAt: (x: number, z: number) => number;
  /** Optional per-case pace multiplier applied on top of the shared swim pace. */
  speedScale?: number;
  /** Authored water temperature (C). Below 14 C the entry causes cold shock. */
  temperatureC?: number;
  /** Optional hook receiving the resolved water state every frame. */
  onSample?: (info: { mode: string; depth: number; feetY: number; eyeY: number }) => void;
}

export interface TerrainWalkerConfig {
  /** Environment identifier, used by gameplay events. */
  caseId?: string;
  height: (x: number, z: number, previousHeight?: number) => number;
  /** Optional water volume: enables wading, surface swimming and diving. */
  water?: TerrainWaterConfig;
  /** Optional contextual interaction (E) in addition to the built-in climb. */
  onInteract?: (pose: { x: number; z: number; feetY: number; yaw: number; pitch: number }) => void;
  /** Optional per-case traversal pace calibration (metres/second). */
  speedOverrides?: { forwardSpeed?: number; runForwardSpeed?: number; crouchForwardSpeed?: number };
  colliders: readonly TerrainCollider[];
  bounds: TerrainCollider;
  spawn: { x: number; z: number; yaw: number; pitch?: number };
  maxStep?: number;
  maxDrop?: number;
  canOccupy?: (x: number, z: number, feetY?: number) => boolean;
  /** Optional metre-based calibration; omitted values preserve the shared gait. */
  standingEyeHeight?: number;
  crouchingEyeHeight?: number;
  /** Optional overhead clearance test. Return false when the player cannot stand. */
  canStand?: (x: number, z: number, feetY: number) => boolean;
  /** Optional fixed ladder. When present, walking into its foot (or pressing E)
   * attaches the climber; W/S ascend and descend, then the walker steps off at
   * the top or bottom. Walking, jumping, crouching and camera are untouched. */
  climb?: TerrainClimbConfig;
}

export interface TerrainClimbConfig {
  /** Climber body position at the foot of the ladder. */
  x: number;
  z: number;
  baseY: number;
  topY: number;
  /** Where the player steps off at the top. */
  exit: { x: number; z: number; y?: number };
  /** Yaw that faces the ladder (locked while climbing). */
  faceYaw: number;
  /** Horizontal radius that attaches on contact. */
  attachRadius?: number;
  /** Metres per second on the rungs. */
  speed?: number;
}
export function terrainPositionBlocked(
  x: number,
  z: number,
  config: TerrainWalkerConfig,
  radius = 0.32,
  feetY?: number,
) {
  const b = config.bounds;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
  if (config.canOccupy && !config.canOccupy(x, z, feetY)) return true;
  return config.colliders.some(
    (c) =>
      (feetY === undefined ||
        (feetY < (c.maxY ?? Infinity) &&
          feetY + 1.95 > (c.minY ?? -Infinity))) &&
      x > c.minX - radius &&
      x < c.maxX + radius &&
      z > c.minZ - radius &&
      z < c.maxZ + radius,
  );
}
