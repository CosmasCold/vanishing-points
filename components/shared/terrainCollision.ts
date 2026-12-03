import { INVESTIGATOR_BODY } from "../../lib/physics/traversalStandard";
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
  const bodyHeight = INVESTIGATOR_BODY.height;
  return config.colliders.some(
    (c) =>
      (feetY === undefined ||
        (feetY < (c.maxY ?? Infinity) &&
          feetY + bodyHeight > (c.minY ?? -Infinity))) &&
      x > c.minX - radius &&
      x < c.maxX + radius &&
      z > c.minZ - radius &&
      z < c.maxZ + radius,
  );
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
      if (c.minY !== undefined && feetY + INVESTIGATOR_BODY.height < c.minY) continue;
      if (c.maxY !== undefined && feetY > c.maxY + INVESTIGATOR_BODY.height * 0.5) continue;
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
