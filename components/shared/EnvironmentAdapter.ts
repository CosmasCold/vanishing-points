import {
  type TerrainCollider,
  type TerrainWalkerConfig,
  type TerrainClimbConfig,
  type TerrainWaterConfig,
} from "./terrainCollision";
import type { SurfaceRegion } from "@/lib/physics/surfaceClassification";

/**
 * Environment adapter: the only thing a case supplies to the shared player.
 *
 * Every environment already owns an authoritative floor-height function and an
 * authoritative collision resolver. This helper turns those into the shared
 * `TerrainWalkerConfig` the one player controller consumes, so no case needs to
 * implement movement, acceleration, gait, water or camera behaviour itself.
 */
export interface EnvironmentAdapterSpec {
  caseId: string;
  spawn: { x: number; z: number; yaw: number; pitch?: number };
  /** Authoritative ground elevation under an XZ point. */
  floorHeight: (x: number, z: number, previousHeight?: number) => number;
  /** Authoritative wall/occupancy resolution. Returns the corrected XZ point. */
  resolveCollision?: (x: number, z: number, feetY: number) => { x: number; z: number };
  /** Optional direct occupancy test (cheaper than the resolver when available). */
  blocked?: (x: number, z: number, feetY: number) => boolean;
  /** Playable rectangle, plus an optional floor for the world-boundary guard. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number };
  /** Axis-aligned blockers, when the case defines them directly. */
  colliders?: readonly TerrainCollider[];
  canOccupy?: (x: number, z: number, feetY?: number) => boolean;
  canStand?: (x: number, z: number, feetY: number) => boolean;
  maxStep?: number;
  maxDrop?: number;
  standingEyeHeight?: number;
  crouchingEyeHeight?: number;
  /**
   * Authored physical surface regions for this case. Classification only: the
   * shared probe reads them, collision and geometry are unchanged.
   */
  surfaces?: readonly SurfaceRegion[];
  climb?: TerrainClimbConfig;
  water?: TerrainWaterConfig;
  speedOverrides?: TerrainWalkerConfig["speedOverrides"];
  onInteract?: TerrainWalkerConfig["onInteract"];
}

/** Body radius the cases' collision resolvers use for the player. */
export const PLAYER_RADIUS = 0.34;

function buildOccupancy(
  spec: EnvironmentAdapterSpec,
  resolve: EnvironmentAdapterSpec["resolveCollision"],
): ((x: number, z: number, feetY?: number) => boolean) | undefined {
  if (spec.canOccupy) return spec.canOccupy;
  if (spec.blocked) return (x, z, feetY) => !spec.blocked?.(x, z, feetY ?? 0);
  if (resolve) {
    const blocked = blockedFromResolver(resolve);
    return (x, z, feetY) => !blocked(x, z, feetY ?? 0);
  }
  return undefined;
}

export function createEnvironmentAdapter(spec: EnvironmentAdapterSpec): TerrainWalkerConfig {
  const resolve = spec.resolveCollision;
  const minY = spec.bounds.minY;
  return {
    caseId: spec.caseId,
    height: (x, z, previous) => spec.floorHeight(x, z, previous),
    colliders: spec.colliders ?? [],
    bounds: { ...spec.bounds, minY },
    spawn: spec.spawn,
    maxStep: spec.maxStep,
    maxDrop: spec.maxDrop,
    surfaces: spec.surfaces,
    canOccupy: buildOccupancy(spec, resolve),
    canStand: spec.canStand,
    standingEyeHeight: spec.standingEyeHeight,
    crouchingEyeHeight: spec.crouchingEyeHeight,
    climb: spec.climb,
    water: spec.water,
    speedOverrides: spec.speedOverrides,
    onInteract: spec.onInteract,
  };
}

/**
 * Wrap a case's "resolve the body out of geometry" function as a boolean
 * blocking probe for the shared support/edge/wall samplers. A position counts as
 * blocked when the authoritative resolver displaces the body there.
 */
export function blockedFromResolver(
  resolve: (x: number, z: number, feetY: number) => { x: number; z: number },
  epsilon = 0.16,
) {
  return (x: number, z: number, feetY: number) => {
    const r = resolve(x, z, feetY);
    return Math.hypot(r.x - x, r.z - z) > epsilon;
  };
}

