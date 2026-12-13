import { getPlayerBodyProfile } from "../../lib/physics/playerBodyProfile";
import {
  createSurfaceSample,
  getSurfaceClass,
  traversalSurfaces,
  type SurfaceRegion,
  type SurfaceSample,
} from "../../lib/physics/surfaceClassification";

export interface TerrainCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  /**
   * Physical surface class of this collider (see lib/physics/surfaceClassification).
   * Collider-level metadata: ordinary walls, stairs and furniture need no authoring
   * beyond this one id, and visual material never implies it.
   */
  surface?: string;
  /** Per-collider physical overrides (a wet sill, a rotten landing). */
  surfaceOverride?: Partial<import("../../lib/physics/surfaceClassification").SurfacePhysics>;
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
   * the top or bottom. Walking, jumping, crouching and camera are untouched.
   * Mounting is gated by the shared ladder standard. */
  climb?: TerrainClimbConfig;
  /**
   * Terrain-region surface metadata: authored areas whose physical properties
   * differ from the collider default (wet quay, rubble field, moss, ice).
   * Registered into the shared traversal surface registry while the case runs.
   */
  surfaces?: readonly SurfaceRegion[];
  /** Mesh-level surface lookup for geometry that cannot carry a collider id. */
  surfaceSampler?: (x: number, z: number, feetY: number) => SurfaceSample | null;
  /** 0..1 surface wetness from the case's weather (rain, spray, groundwater). */
  wetness?: () => number;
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
  /** Physical surface class of the ladder (rungs, rails); default: metal. */
  surface?: string;
}

export interface TerrainCollisionContact {
  blocked: boolean;
  normalX: number;
  normalZ: number;
  colliderIndex: number;
}

export function terrainPositionBlocked(
  x: number,
  z: number,
  config: TerrainWalkerConfig,
  radius = getPlayerBodyProfile("standing").radius,
  feetY?: number,
  bodyHeight: number = getPlayerBodyProfile("standing").height,
) {
  return terrainCollisionContact(x, z, config, radius, feetY, bodyHeight).blocked;
}

export function terrainCollisionContact(
  x: number,
  z: number,
  config: TerrainWalkerConfig,
  radius = getPlayerBodyProfile("standing").radius,
  feetY?: number,
  bodyHeight: number = getPlayerBodyProfile("standing").height,
): TerrainCollisionContact {
  const b = config.bounds;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) {
    return { blocked: true, normalX: 0, normalZ: 0, colliderIndex: -1 };
  }
  if (config.canOccupy && !config.canOccupy(x, z, feetY)) {
    return { blocked: true, normalX: 0, normalZ: 0, colliderIndex: -1 };
  }
  for (let i = 0; i < config.colliders.length; i++) {
    const c = config.colliders[i];
    const overlapsY =
      feetY === undefined ||
      (feetY < (c.maxY ?? Infinity) && feetY + bodyHeight > (c.minY ?? -Infinity));
    if (!overlapsY) continue;
    if (x > c.minX - radius && x < c.maxX + radius && z > c.minZ - radius && z < c.maxZ + radius) {
      const dxMin = Math.abs(x - (c.minX - radius));
      const dxMax = Math.abs(c.maxX + radius - x);
      const dzMin = Math.abs(z - (c.minZ - radius));
      const dzMax = Math.abs(c.maxZ + radius - z);
      const min = Math.min(dxMin, dxMax, dzMin, dzMax);
      if (min === dxMin) return { blocked: true, normalX: -1, normalZ: 0, colliderIndex: i };
      if (min === dxMax) return { blocked: true, normalX: 1, normalZ: 0, colliderIndex: i };
      if (min === dzMin) return { blocked: true, normalX: 0, normalZ: -1, colliderIndex: i };
      return { blocked: true, normalX: 0, normalZ: 1, colliderIndex: i };
    }
  }
  return { blocked: false, normalX: 0, normalZ: 0, colliderIndex: -1 };
}

export function resolveTerrainMovement(
  startX: number,
  startZ: number,
  deltaX: number,
  deltaZ: number,
  config: TerrainWalkerConfig,
  radius = getPlayerBodyProfile("standing").radius,
  feetY?: number,
  bodyHeight: number = getPlayerBodyProfile("standing").height,
  maxStep = 0.2,
) {
  let x = startX;
  let z = startZ;
  const distance = Math.hypot(deltaX, deltaZ);
  const steps = Math.max(1, Math.ceil(distance / Math.max(0.05, maxStep)));
  const stepX = deltaX / steps;
  const stepZ = deltaZ / steps;
  let blockedX = false;
  let blockedZ = false;
  for (let i = 0; i < steps; i++) {
    const nx = x + stepX;
    if (!terrainPositionBlocked(nx, z, config, radius, feetY, bodyHeight)) {
      x = nx;
    } else {
      blockedX = true;
    }
    const nz = z + stepZ;
    if (!terrainPositionBlocked(x, nz, config, radius, feetY, bodyHeight)) {
      z = nz;
    } else {
      blockedZ = true;
    }
  }
  return { x, z, blockedX, blockedZ };
}

/**
 * Shared surface sampler for a terrain environment. Resolution order:
 * authored regions (shared registry) → case mesh sampler → collider metadata →
 * neutral default. One pooled sample object: no per-frame allocation.
 */
export function createTerrainSurfaceSampler(
  config: TerrainWalkerConfig,
): (x: number, z: number, feetY: number) => SurfaceSample {
  const pooled = createSurfaceSample();
  return (x, z, feetY) => {
    const inRegion = traversalSurfaces.sampleInto(pooled, x, z, feetY);
    if (inRegion.regionId) return inRegion;
    const mesh = config.surfaceSampler?.(x, z, feetY);
    if (mesh && mesh.physics) return mesh;
    // Collider-level classification: the collider the body is standing in/on.
    for (let i = 0; i < config.colliders.length; i++) {
      const c = config.colliders[i];
      if (!c.surface) continue;
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
      if (c.minY !== undefined && feetY + getPlayerBodyProfile("standing").height < c.minY) continue;
      if (c.maxY !== undefined && feetY > c.maxY + getPlayerBodyProfile("standing").height * 0.5) continue;
      const base = getSurfaceClass(c.surface);
      pooled.id = c.surface;
      pooled.label = c.surface;
      pooled.physics = c.surfaceOverride ? { ...base, ...c.surfaceOverride } : base;
      pooled.regionId = null;
      pooled.source = "default";
      return pooled;
    }
    return pooled;
  };
}
