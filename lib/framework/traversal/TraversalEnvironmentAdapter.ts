/**
 * TraversalEnvironmentAdapter — what an environment must supply to the shared
 * traversal model, and nothing more.
 *
 * The framework decides *how* the body moves and which traversal states are
 * legal (`lib/physics/traversalStandard.ts` + `TraversalStateModel`). A case
 * supplies its own geometry, water volume, climbables, hazards and interaction
 * targets. Cases keep their existing solvers: the adapter is a descriptor over
 * the functions they already own, not a second physics implementation.
 *
 * Required: identifier, bounds, spawn, ground height.
 * Optional: water volume, body obstruction test, climbables, hazard regions,
 * interaction targets, surface wetness.
 */

export interface TraversalBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Lowest supported elevation for this environment (recovery floor). */
  minY?: number;
}

export interface TraversalSpawn {
  x: number;
  z: number;
  yaw: number;
  pitch?: number;
}

export interface TraversalGroundSample {
  height: number;
  solid: boolean;
}

/**
 * Water supplied by a case: a surface elevation plus the column depth under a
 * point. The surface must be constant while the player is in the water so the
 * swim/dive classification stays continuous across streaming transitions.
 */
export interface TraversalWaterVolume {
  surfaceY: number;
  depthAt: (x: number, z: number) => number;
  /** Optional bed elevation; defaults to `surfaceY - depthAt`. */
  bedAt?: (x: number, z: number) => number;
  /** Authored water temperature (C). */
  temperatureC?: number;
  /** Authoring note: how the volume is bounded. Diagnostics only. */
  kind?: "reservoir" | "stream" | "pool" | "sea";
}

export interface TraversalClimbable {
  id: string;
  kind: "ladder" | "face";
  x: number;
  z: number;
  baseY: number;
  topY: number;
  exit?: { x: number; z: number; y?: number };
  faceYaw?: number;
  /** Physical suitability 0..1 from the surface class, never from visuals. */
  suitability?: number;
}

export type TraversalHazardKind =
  | "slippery"
  | "rubble"
  | "unstable"
  | "ice"
  | "hazard";

export interface TraversalHazardRegion {
  id: string;
  kind: TraversalHazardKind;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface TraversalInteractionTarget {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface TraversalEnvironmentAdapter {
  caseId: string;
  bounds: TraversalBounds;
  spawn: TraversalSpawn;
  /** Ground elevation at a point. Must be analytic or collider-derived. */
  ground: (x: number, z: number) => number;
  /** Support sample; defaults to `ground` + bounds test. */
  sample?: (x: number, z: number) => TraversalGroundSample;
  /** True when a body of the shared radius cannot occupy the point. */
  blocked?: (x: number, z: number, feetY?: number) => boolean;
  water?: TraversalWaterVolume;
  climbs?: readonly TraversalClimbable[];
  hazards?: readonly TraversalHazardRegion[];
  interactions?: readonly TraversalInteractionTarget[];
  /** 0..1 environmental wetness (rain, spray, groundwater). */
  wetness?: () => number;
  /** Free-form authoring notes surfaced in diagnostics. */
  notes?: string;
}

/** Structural validation. Returns human-readable problems; empty = valid. */
export function validateTraversalAdapter(
  adapter: TraversalEnvironmentAdapter,
): string[] {
  const problems: string[] = [];
  if (!adapter.caseId || typeof adapter.caseId !== "string") {
    problems.push("caseId missing");
  }
  const b = adapter.bounds;
  if (!b || ![b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite)) {
    problems.push("bounds missing or not finite");
  } else if (b.minX >= b.maxX || b.minZ >= b.maxZ) {
    problems.push("bounds are empty or inverted");
  }
  const s = adapter.spawn;
  if (!s || ![s.x, s.z, s.yaw].every(Number.isFinite)) {
    problems.push("spawn missing or not finite");
  } else if (b && !insideBounds(b, s.x, s.z)) {
    problems.push(`spawn (${s.x}, ${s.z}) outside bounds`);
  }
  if (typeof adapter.ground !== "function") {
    problems.push("ground() missing");
  } else if (s) {
    const h = adapter.ground(s.x, s.z);
    if (!Number.isFinite(h)) problems.push("ground(spawn) is not finite");
  }
  if (adapter.water) {
    if (!Number.isFinite(adapter.water.surfaceY)) {
      problems.push("water.surfaceY is not finite");
    }
    if (typeof adapter.water.depthAt !== "function") {
      problems.push("water.depthAt() missing");
    } else if (s) {
      const d = adapter.water.depthAt(s.x, s.z);
      if (!Number.isFinite(d) || d < 0) {
        problems.push("water.depthAt(spawn) is not a non-negative number");
      }
    }
  }
  for (const climb of adapter.climbs ?? []) {
    if (!(climb.topY > climb.baseY)) {
      problems.push(`climbable ${climb.id} has topY <= baseY`);
    }
  }
  for (const region of adapter.hazards ?? []) {
    if (region.minX >= region.maxX || region.minZ >= region.maxZ) {
      problems.push(`hazard ${region.id} has empty bounds`);
    }
  }
  return problems;
}

export function insideBounds(
  bounds: TraversalBounds,
  x: number,
  z: number,
): boolean {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

/** Ground sample with the shared default: in bounds and finite = solid. */
export function sampleAdapterGround(
  adapter: TraversalEnvironmentAdapter,
  x: number,
  z: number,
): TraversalGroundSample {
  if (adapter.sample) return adapter.sample(x, z);
  const height = adapter.ground(x, z);
  if (!Number.isFinite(height)) return { height: -Infinity, solid: false };
  return { height, solid: insideBounds(adapter.bounds, x, z) };
}

export interface AdapterWaterSample {
  inWater: boolean;
  surfaceY: number;
  depth: number;
  bedY: number;
}

/**
 * Sample the adapter's water at a point. Depth never depends on which visual
 * section is loaded, because the case supplies it analytically.
 */
export function sampleAdapterWater(
  adapter: TraversalEnvironmentAdapter,
  x: number,
  z: number,
): AdapterWaterSample {
  const water = adapter.water;
  if (!water) return { inWater: false, surfaceY: 0, depth: 0, bedY: 0 };
  const depth = Math.max(0, water.depthAt(x, z));
  const bedY = water.bedAt ? water.bedAt(x, z) : water.surfaceY - depth;
  return { inWater: depth > 0.02, surfaceY: water.surfaceY, depth, bedY };
}

/** Interaction targets within `radius` of a point, nearest first. */
export function nearbyInteractions(
  adapter: TraversalEnvironmentAdapter,
  x: number,
  z: number,
): TraversalInteractionTarget[] {
  const out: Array<TraversalInteractionTarget & { distance: number }> = [];
  for (const target of adapter.interactions ?? []) {
    const distance = Math.hypot(target.x - x, target.z - z);
    if (distance <= target.radius) out.push({ ...target, distance });
  }
  out.sort((a, b) => a.distance - b.distance);
  return out;
}

/** Hazard regions containing a point (feet elevation aware). */
export function hazardsAt(
  adapter: TraversalEnvironmentAdapter,
  x: number,
  z: number,
  feetY: number,
): TraversalHazardRegion[] {
  const out: TraversalHazardRegion[] = [];
  for (const region of adapter.hazards ?? []) {
    if (x < region.minX || x > region.maxX || z < region.minZ || z > region.maxZ) continue;
    if (region.minY !== undefined && feetY < region.minY) continue;
    if (region.maxY !== undefined && feetY > region.maxY) continue;
    out.push(region);
  }
  return out;
}

/**
 * Factory for cases whose ground/collision already exist as functions. Keeps
 * the adapter a thin descriptor (no duplicated solver, no second height field).
 */
export function createTraversalAdapter(
  spec: TraversalEnvironmentAdapter,
): TraversalEnvironmentAdapter {
  return spec;
}
