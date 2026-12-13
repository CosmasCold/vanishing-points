/**
 * Bridge between the runtime terrain-walker contract and the framework
 * traversal-environment descriptor.
 *
 * Canonical runtime source: TerrainWalkerConfig (case-authored movement config).
 * This module derives a TraversalEnvironmentAdapter for diagnostics/manager use.
 *
 * It does not duplicate geometry: ground/water/climb/bounds/spawn/occupancy come
 * from the walker config. Descriptor-only metadata (hazards/interactions/
 * surface descriptors/notes/wetness) is passed through options because the
 * runtime walker does not own it.
 */
import type { TerrainWalkerConfig } from "../terrainCollision";
import { terrainPositionBlocked } from "../terrainCollision";
import { getSurfaceClass } from "@/lib/physics/surfaceClassification";
import { validateTraversalAdapter } from "@/lib/framework/traversal/TraversalEnvironmentAdapter";
import type {
  TraversalEnvironmentAdapter,
  TraversalHazardRegion,
  TraversalInteractionTarget,
  TraversalClimbable,
} from "@/lib/framework/traversal/TraversalEnvironmentAdapter";

export interface TraversalAdapterBridgeOptions {
  /** Descriptor-only hazard regions (not used by runtime movement). */
  hazards?: readonly TraversalHazardRegion[];
  /** Descriptor-only interaction targets. */
  interactions?: readonly TraversalInteractionTarget[];
  /** Descriptor-only authoring notes. */
  notes?: string;
  /** 0..1 environmental wetness sample for diagnostics. */
  wetness?: () => number;
  /**
   * Override or remove blocked test. `null` omits `blocked` entirely (used by
   * cases that keep collision authority elsewhere, e.g. Borovsko).
   */
  blocked?: ((x: number, z: number, feetY?: number) => boolean) | null;
  /**
   * Override ground sample. When omitted, ground is `config.height(x, z)`.
   */
  ground?: (x: number, z: number) => number;
  /**
   * Water fields that have no TerrainWalkerConfig counterpart (kind, bedAt)
   * or case-specific overrides. These are merged onto `config.water` without
   * duplicating surfaceY/depthAt/temperatureC authored in the walker config.
   */
  water?: Partial<import("@/lib/framework/traversal/TraversalEnvironmentAdapter").TraversalWaterVolume>;
  /**
   * Optional surface descriptors for framework diagnostics. Kept as unknown
   * structural data because the framework adapter type does not currently
   * declare this field; pass-through is handled by the returned object type.
   */
  surfaceDescriptors?: readonly unknown[];
}

/**
 * Derive a framework TraversalEnvironmentAdapter from a runtime TerrainWalkerConfig.
 *
 * Mapping (deterministic):
 * - caseId/bounds/spawn: copied directly.
 * - ground: config.height(x, z) (previousHeight omitted).
 * - blocked: options.blocked ?? !canOccupy ?? terrainPositionBlocked colliders.
 * - water: config.water copied when present.
 * - climbs: config.climb mapped to one TraversalClimbable when present.
 * - hazards/interactions/notes/wetness: descriptor-only options.
 */
export function createTraversalAdapterFromWalker(
  config: TerrainWalkerConfig,
  options: TraversalAdapterBridgeOptions = {},
): TraversalEnvironmentAdapter & { surfaceDescriptors?: readonly unknown[] } {
  if (!config || typeof config !== "object") {
    throw new Error("createTraversalAdapterFromWalker: config is required");
  }
  if (!config.caseId) throw new Error("createTraversalAdapterFromWalker: caseId is required");
  if (!config.bounds) throw new Error("createTraversalAdapterFromWalker: bounds are required");
  if (!config.spawn) throw new Error("createTraversalAdapterFromWalker: spawn is required");
  if (typeof config.height !== "function") {
    throw new Error("createTraversalAdapterFromWalker: height() is required");
  }

  const blocked =
    options.blocked === null
      ? undefined
      : (options.blocked ??
          (typeof config.canOccupy === "function"
            ? (x: number, z: number, feetY?: number) => !config.canOccupy!(x, z, feetY)
            : (x: number, z: number, feetY?: number) =>
                terrainPositionBlocked(x, z, config, 0.32, feetY)));

  const water =
    config.water || options.water
      ? {
          kind: options.water?.kind,
          surfaceY: options.water?.surfaceY ?? config.water?.surfaceY ?? 0,
          depthAt: options.water?.depthAt ?? config.water?.depthAt ?? (() => 0),
          bedAt: options.water?.bedAt,
          temperatureC: options.water?.temperatureC ?? config.water?.temperatureC,
        }
      : undefined;

  const climbs: TraversalClimbable[] | undefined = config.climb
    ? [
        {
          id: `${config.caseId}:ladder`,
          kind: "ladder",
          x: config.climb.x,
          z: config.climb.z,
          baseY: config.climb.baseY,
          topY: config.climb.topY,
          exit: config.climb.exit,
          faceYaw: config.climb.faceYaw,
          suitability: config.climb.surface
            ? getSurfaceClass(config.climb.surface).climb
            : undefined,
        },
      ]
    : undefined;

  const result = {
    caseId: config.caseId,
    bounds: config.bounds,
    spawn: config.spawn,
    ground: options.ground ?? ((x: number, z: number) => config.height(x, z)),
    blocked,
    water,
    climbs,
    hazards: options.hazards,
    interactions: options.interactions,
    wetness: options.wetness,
    notes: options.notes,
    ...(options.surfaceDescriptors ? { surfaceDescriptors: options.surfaceDescriptors } : {}),
  };

  const problems = validateTraversalAdapter(result as any);
  if (problems.length) {
    throw new Error(`createTraversalAdapterFromWalker: invalid configuration: ${problems.join("; ")}`);
  }
  return result;
}
