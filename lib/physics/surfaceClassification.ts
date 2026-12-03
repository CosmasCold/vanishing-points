/**
 * Shared physical surface classification.
 *
 * Physical properties (traction, stability, footing, climbability, handholds,
 * impact hardness, footing sound) are authored and sampled independently of the
 * visual PBR material. A polished-looking texture is never assumed slippery and
 * a rough-looking one is never assumed grippy: only this metadata decides.
 *
 * Classification levels, most specific first:
 *   1. authored region override (an explicit wet patch, a hazard, rubble)
 *   2. authored region surface class
 *   3. environment-provided sampler (collider / mesh / terrain-region metadata)
 *   4. the neutral default (dry, firm, moderate traction)
 *
 * Pure data + math: no three.js, no React, bounded queries over a spatial hash.
 */

/** Footstep profiles owned by components/shared/InvestigatorSurfaceAudio.ts. */
export type StepSoundId =
  | "archive-parquet"
  | "st-elmo-wet"
  | "bodie-grit"
  | "bodie-plank"
  | "borovsko-concrete"
  | "borovsko-peat"
  | "borovsko-shallow-water";

/** Physical surface classes an environment can paint onto its colliders. */
export type TraversalSurfaceId =
  | "concrete"
  | "stone"
  | "polished-stone"
  | "wet-stone"
  | "timber"
  | "parquet"
  | "plank"
  | "gravel"
  | "rubble"
  | "earth"
  | "mud"
  | "moss"
  | "grass"
  | "sand"
  | "snow"
  | "ice"
  | "metal"
  | "grating"
  | "carpet"
  | "tile";

/** Structural hazards a surface can carry on its own. */
export type SurfaceHazardId = "slip" | "trip" | "collapse" | "unstable" | "sink";

export interface SurfacePhysics {
  /** Dry grip 0..1: how much horizontal force the surface returns. */
  traction: number;
  /** Grip when soaked 0..1. */
  wetTraction: number;
  /** How much footing survives load and shock 0..1 (rot, ballast, ice skin). */
  stability: number;
  /** Physical roughness of the footing 0..1 — not a rendering property. */
  footingRoughness: number;
  /** Material that rolls or shifts underfoot 0..1. */
  looseDebris: number;
  /** How well the surface supports climbing 0..1 (edges, seams, holds). */
  climb: number;
  /** How well it supports load-bearing handholds 0..1. */
  handhold: number;
  /** Impact hardness 0..1: stone and steel are unforgiving, peat and moss are not. */
  hardness: number;
  /** Existing investigator footstep profile to use for this material. */
  stepSound: StepSoundId;
  /** True when the material is standing water; the water system owns depth. */
  wet: boolean;
  hazard?: SurfaceHazardId;
}

export const DEFAULT_SURFACE: SurfacePhysics = {
  traction: 0.82,
  wetTraction: 0.6,
  stability: 0.9,
  footingRoughness: 0.5,
  looseDebris: 0,
  climb: 0.2,
  handhold: 0.15,
  hardness: 0.75,
  stepSound: "bodie-grit",
  wet: false,
};

/** Authored classification for every class the shared system knows. */
const CLASSES: Record<TraversalSurfaceId, SurfacePhysics> = {
  concrete: { ...DEFAULT_SURFACE, traction: 0.86, wetTraction: 0.62, footingRoughness: 0.55, hardness: 0.85, stepSound: "borovsko-concrete", climb: 0.18, handhold: 0.12 },
  stone: { ...DEFAULT_SURFACE, traction: 0.8, wetTraction: 0.5, footingRoughness: 0.6, hardness: 0.9, stepSound: "borovsko-concrete", climb: 0.4, handhold: 0.3 },
  "polished-stone": { ...DEFAULT_SURFACE, traction: 0.62, wetTraction: 0.34, footingRoughness: 0.22, hardness: 0.92, stepSound: "archive-parquet", hazard: "slip", climb: 0.1, handhold: 0.08 },
  "wet-stone": { ...DEFAULT_SURFACE, traction: 0.74, wetTraction: 0.44, footingRoughness: 0.5, hardness: 0.9, wet: true, stepSound: "st-elmo-wet", hazard: "slip", climb: 0.3, handhold: 0.22 },
  timber: { ...DEFAULT_SURFACE, traction: 0.78, wetTraction: 0.5, stability: 0.78, footingRoughness: 0.6, hardness: 0.55, stepSound: "bodie-plank", climb: 0.3, handhold: 0.35 },
  parquet: { ...DEFAULT_SURFACE, traction: 0.8, wetTraction: 0.52, footingRoughness: 0.45, hardness: 0.5, stepSound: "archive-parquet", climb: 0.15, handhold: 0.1 },
  plank: { ...DEFAULT_SURFACE, traction: 0.7, wetTraction: 0.45, stability: 0.62, footingRoughness: 0.55, hardness: 0.45, stepSound: "bodie-plank", climb: 0.25, handhold: 0.3 },
  gravel: { ...DEFAULT_SURFACE, traction: 0.68, wetTraction: 0.46, stability: 0.6, footingRoughness: 0.85, looseDebris: 0.5, hardness: 0.7, stepSound: "bodie-grit", hazard: "trip", climb: 0.2, handhold: 0.1 },
  rubble: { ...DEFAULT_SURFACE, traction: 0.55, wetTraction: 0.35, stability: 0.32, footingRoughness: 0.95, looseDebris: 0.85, hardness: 0.8, stepSound: "bodie-grit", hazard: "collapse", climb: 0.35, handhold: 0.3 },
  earth: { ...DEFAULT_SURFACE, traction: 0.76, wetTraction: 0.4, stability: 0.72, footingRoughness: 0.7, hardness: 0.35, stepSound: "bodie-grit", climb: 0.25, handhold: 0.12 },
  mud: { ...DEFAULT_SURFACE, traction: 0.48, wetTraction: 0.3, stability: 0.5, footingRoughness: 0.6, looseDebris: 0.2, hardness: 0.12, wet: true, stepSound: "borovsko-peat", hazard: "sink", climb: 0.1, handhold: 0.05 },
  moss: { ...DEFAULT_SURFACE, traction: 0.6, wetTraction: 0.4, stability: 0.68, footingRoughness: 0.35, hardness: 0.22, stepSound: "borovsko-peat", hazard: "slip", climb: 0.15, handhold: 0.1 },
  grass: { ...DEFAULT_SURFACE, traction: 0.78, wetTraction: 0.52, stability: 0.75, footingRoughness: 0.5, hardness: 0.3, stepSound: "bodie-grit", climb: 0.15, handhold: 0.08 },
  sand: { ...DEFAULT_SURFACE, traction: 0.6, wetTraction: 0.42, stability: 0.45, footingRoughness: 0.7, looseDebris: 0.35, hardness: 0.16, stepSound: "bodie-grit", hazard: "sink", climb: 0.1, handhold: 0.05 },
  snow: { ...DEFAULT_SURFACE, traction: 0.52, wetTraction: 0.36, stability: 0.42, footingRoughness: 0.3, looseDebris: 0.25, hardness: 0.14, wet: true, stepSound: "bodie-grit", hazard: "slip", climb: 0.2, handhold: 0.08 },
  ice: { ...DEFAULT_SURFACE, traction: 0.26, wetTraction: 0.16, stability: 0.5, footingRoughness: 0.12, hardness: 0.6, wet: true, stepSound: "st-elmo-wet", hazard: "slip", climb: 0.05, handhold: 0.05 },
  metal: { ...DEFAULT_SURFACE, traction: 0.72, wetTraction: 0.42, footingRoughness: 0.4, hardness: 0.88, stepSound: "borovsko-concrete", climb: 0.3, handhold: 0.45 },
  grating: { ...DEFAULT_SURFACE, traction: 0.66, wetTraction: 0.4, footingRoughness: 0.55, hardness: 0.85, stepSound: "borovsko-concrete", climb: 0.35, handhold: 0.5 },
  carpet: { ...DEFAULT_SURFACE, traction: 0.88, wetTraction: 0.6, stability: 0.85, footingRoughness: 0.25, hardness: 0.2, stepSound: "archive-parquet", climb: 0.08, handhold: 0.05 },
  tile: { ...DEFAULT_SURFACE, traction: 0.72, wetTraction: 0.36, footingRoughness: 0.3, hardness: 0.85, stepSound: "archive-parquet", climb: 0.1, handhold: 0.06 },
};

const custom = new Map<string, SurfacePhysics>();

/** Author a new class or override an existing one for this project. */
export function defineSurfaceClass(
  id: string,
  physics: Partial<SurfacePhysics> & { base?: TraversalSurfaceId },
): SurfacePhysics {
  const base = physics.base ? (CLASSES[physics.base] ?? DEFAULT_SURFACE) : DEFAULT_SURFACE;
  const merged: SurfacePhysics = { ...base, ...physics } as SurfacePhysics;
  delete (merged as { base?: TraversalSurfaceId }).base;
  if (!custom.has(id) && !(id in CLASSES)) {
    // New classes live alongside the built-ins.
    (CLASSES as Record<string, SurfacePhysics>)[id] = merged;
    return merged;
  }
  custom.set(id, merged);
  return merged;
}

export function getSurfaceClass(id: string | null | undefined): SurfacePhysics {
  if (!id) return DEFAULT_SURFACE;
  return custom.get(id) ?? (CLASSES as Record<string, SurfacePhysics>)[id] ?? DEFAULT_SURFACE;
}

export function surfaceClassIds(): string[] {
  return [...Object.keys(CLASSES), ...custom.keys()];
}

/* ------------------------------------------------------------ regions ---- */

/**
 * Authored physical region. Regions are data, not triggers: they classify the
 * surface for the shared probe, which then applies the shared standards.
 */
export interface SurfaceRegion {
  id: string;
  /** Surface class id, or a custom one registered with defineSurfaceClass. */
  surface: string;
  /** Axis-aligned box in world space (metres). */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Vertical extent; omit for "any height". */
  minY?: number;
  maxY?: number;
  /** Per-region physical overrides (a wet patch on dry stone, an icier corner). */
  override?: Partial<SurfacePhysics>;
  /** Higher wins when regions overlap. */
  priority?: number;
  /** Shown by the traversal debug overlay and the survey hazard layer. */
  label?: string;
  /** Traversal feature this region describes, when it is more than material. */
  feature?: "climbable" | "handhold" | "ladder" | "rubble" | "slippery" | "unstable" | "hazard" | "narrow" | "ledge";
}

export interface SurfaceSample {
  /** Effective class id after region overrides. */
  id: string;
  label: string;
  physics: SurfacePhysics;
  /** Region that classified this point, when one did. */
  regionId: string | null;
  source: "region" | "default";
}

const CELL = 4;
const hashCell = (cx: number, cz: number) => (cx * 73856093) ^ (cz * 19349663);

/**
 * Spatial hash of authored regions. Insertion is bounded: regions larger than a
 * few cells are kept in a global list that every query scans, so no query ever
 * walks a long candidate list.
 */
export class SurfaceRegionRegistry {
  private cells = new Map<number, SurfaceRegion[]>();
  private large: SurfaceRegion[] = [];
  private byId = new Map<string, SurfaceRegion>();

  register(region: SurfaceRegion): void {
    if (!Number.isFinite(region.minX) || !Number.isFinite(region.maxX)) return;
    const existing = this.byId.get(region.id);
    if (existing) this.unregister(region.id);
    const normalised: SurfaceRegion = {
      ...region,
      minX: Math.min(region.minX, region.maxX),
      maxX: Math.max(region.minX, region.maxX),
      minZ: Math.min(region.minZ, region.maxZ),
      maxZ: Math.max(region.minZ, region.maxZ),
    };
    this.byId.set(normalised.id, normalised);
    const cx0 = Math.floor(normalised.minX / CELL);
    const cx1 = Math.floor(normalised.maxX / CELL);
    const cz0 = Math.floor(normalised.minZ / CELL);
    const cz1 = Math.floor(normalised.maxZ / CELL);
    const count = (cx1 - cx0 + 1) * (cz1 - cz0 + 1);
    if (!Number.isFinite(count) || count > 64) {
      this.large.push(normalised);
      return;
    }
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = hashCell(cx, cz);
        const bucket = this.cells.get(key);
        if (bucket) bucket.push(normalised);
        else this.cells.set(key, [normalised]);
      }
    }
  }

  unregister(id: string): void {
    if (!this.byId.delete(id)) return;
    for (const [key, bucket] of this.cells) {
      const next = bucket.filter((region) => region.id !== id);
      if (next.length === 0) this.cells.delete(key);
      else if (next.length !== bucket.length) this.cells.set(key, next);
    }
    this.large = this.large.filter((region) => region.id !== id);
  }

  clear(): void {
    this.cells.clear();
    this.large.length = 0;
    this.byId.clear();
  }

  get size(): number {
    return this.byId.size;
  }

  regions(): SurfaceRegion[] {
    return [...this.byId.values()];
  }

  /** Idempotent bulk registration used by scene components and tests. */
  setAll(regions: SurfaceRegion[]): void {
    this.clear();
    for (const region of regions) this.register(region);
  }

  /**
   * Classify a world point. Writes into `out` so per-frame callers allocate
   * nothing. `fallback` lets a case supply collider-derived physics.
   */
  sampleInto(
    out: SurfaceSample,
    x: number,
    z: number,
    feetY: number,
    fallback?: SurfacePhysics | null,
    fallbackId?: string,
  ): SurfaceSample {
    let best: SurfaceRegion | null = null;
    let bestPriority = -Infinity;
    const consider = (region: SurfaceRegion) => {
      if (x < region.minX || x > region.maxX || z < region.minZ || z > region.maxZ) return;
      if (region.minY !== undefined && feetY < region.minY) return;
      if (region.maxY !== undefined && feetY > region.maxY) return;
      const priority = region.priority ?? 0;
      if (priority > bestPriority) {
        bestPriority = priority;
        best = region;
      }
    };
    const bucket = this.cells.get(hashCell(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (bucket) for (let i = 0; i < bucket.length; i++) consider(bucket[i]);
    for (let i = 0; i < this.large.length; i++) consider(this.large[i]);
    const region = best as SurfaceRegion | null;
    if (region) {
      const base = getSurfaceClass(region.surface);
      out.id = region.surface;
      out.label = region.label ?? region.id;
      out.physics = region.override ? { ...base, ...region.override } : base;
      out.regionId = region.id;
      out.source = "region";
      return out;
    }
    const physics = fallback ?? DEFAULT_SURFACE;
    out.id = fallbackId ?? (fallback ? "environment" : "default");
    out.label = fallbackId ?? (fallback ? "Environment surface" : "Unclassified (dry, firm)");
    out.physics = physics;
    out.regionId = null;
    out.source = "default";
    return out;
  }

  sample(x: number, z: number, feetY: number, out?: SurfaceSample): SurfaceSample {
    return this.sampleInto(out ?? createSurfaceSample(), x, z, feetY);
  }

  /** Region containing a point, ignoring height. For debug/survey overlays. */
  regionAt(x: number, z: number): SurfaceRegion | null {
    let found: SurfaceRegion | null = null;
    let priority = -Infinity;
    const check = (region: SurfaceRegion) => {
      if (x < region.minX || x > region.maxX || z < region.minZ || z > region.maxZ) return;
      const p = region.priority ?? 0;
      if (p > priority) {
        priority = p;
        found = region;
      }
    };
    const bucket = this.cells.get(hashCell(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (bucket) for (const region of bucket) check(region);
    for (const region of this.large) check(region);
    return found;
  }
}

export function createSurfaceSample(): SurfaceSample {
  return { id: "default", label: "Unclassified (dry, firm)", physics: DEFAULT_SURFACE, regionId: null, source: "default" };
}

/** The project-wide registry every environment writes its authored regions into. */
export const traversalSurfaces = new SurfaceRegionRegistry();

let pooledSample: SurfaceSample = createSurfaceSample();
/** Shared read-only sample for hot paths; copy fields before retaining them. */
export function sampleTraversalSurface(x: number, z: number, feetY: number): SurfaceSample {
  return traversalSurfaces.sampleInto(pooledSample, x, z, feetY);
}

/* --------------------------------------------------------- physics math ---- */

export function effectiveTraction(physics: SurfacePhysics, wetness = 0): number {
  const w = physics.wet ? 1 : Math.max(0, Math.min(1, wetness));
  return physics.traction * (1 - w) + physics.wetTraction * w;
}

export interface SlipContext {
  slopeRad?: number;
  speed?: number;
  /** Surface wetness from weather, water or soaked clothing 0..1. */
  wetness?: number;
  /** Lateral acceleration as a fraction of the player's grip budget 0..1. */
  turn?: number;
  crouched?: boolean;
  cautious?: boolean;
}

/**
 * Slip risk 0..1. Zero on clean, dry, flat footing of any surface class; the
 * risk comes from the material, the slope, the wetness and the approach speed.
 */
export function slipRisk(physics: SurfacePhysics, context: SlipContext = {}): number {
  const wetness = Math.max(0, Math.min(1, context.wetness ?? 0));
  const traction = effectiveTraction(physics, wetness);
  const slipperiness = Math.max(0, 1 - traction) * 1.25;
  const materialRisk = Math.min(
    1,
    Math.max(slipperiness, physics.hazard === "slip" ? 0.55 : 0, physics.hazard === "sink" ? 0.35 : 0),
  );
  const slope = Math.max(0, Math.min(1, (context.slopeRad ?? 0) / 0.9));
  const speed = Math.max(0, Math.min(1, (context.speed ?? 0) / 4));
  const turn = Math.max(0, Math.min(1, context.turn ?? 0));
  const load = 0.42 * slope + 0.34 * speed + 0.24 * turn;
  const care = (context.crouched ? 0.45 : 1) * (context.cautious ? 0.6 : 1);
  const stability = 0.55 + 0.45 * physics.stability;
  return Math.max(0, Math.min(1, ((materialRisk * load * care) / stability) * 2.4));
}

export interface TripContext {
  speed?: number;
  slopeRad?: number;
  /** Height of an obstacle struck this frame (0 = none). */
  obstacleRise?: number;
  /** True when footing width narrowed abruptly. */
  narrow?: boolean;
  crouched?: boolean;
}

/**
 * Trip risk 0..1. Requires a genuine physical hazard: debris, roughness under
 * load, an uneven surface, or a real obstacle/edge encounter. A clean flat floor
 * always returns 0, whatever the player's speed.
 */
export function tripRisk(physics: SurfacePhysics, context: TripContext = {}): number {
  const speed = Math.max(0, Math.min(1, (context.speed ?? 0) / 4));
  const debris = physics.looseDebris * 0.8 + (physics.hazard === "trip" ? 0.4 : 0);
  const uneven = Math.max(0, physics.footingRoughness - 0.7) * 0.9;
  const obstacle = Math.max(0, Math.min(1, (context.obstacleRise ?? 0) / 0.4));
  const narrow = context.narrow ? 0.35 : 0;
  const slope = Math.max(0, Math.min(1, (context.slopeRad ?? 0) / 0.9)) * 0.3;
  const hazard = debris + uneven + obstacle + narrow + slope;
  if (hazard <= 0.02) return 0;
  const care = context.crouched ? 0.35 : 1;
  return Math.max(0, Math.min(1, hazard * (0.35 + 0.65 * speed) * care));
}

/** 0..1 softness handed to the shared impact classifier (1 = cushions). */
export function impactSoftness(physics: SurfacePhysics): number {
  return Math.max(0, Math.min(1, 1 - physics.hardness));
}

/** Hazard severity 0..1 used by the survey hazard layer and the debug overlay. */
export function surfaceHazardSeverity(physics: SurfacePhysics, wetness = 0): number {
  const slip = Math.max(0, 1 - effectiveTraction(physics, wetness));
  const loose = physics.looseDebris;
  const collapse = physics.hazard === "collapse" ? 0.8 : 0;
  const instability = Math.max(0, 1 - physics.stability);
  return Math.max(0, Math.min(1, Math.max(slip, loose, collapse, instability)));
}

/** Debug/survey colours. Distinct per category, never used in gameplay render. */
export const SURFACE_DEBUG_COLORS = {
  support: "#4ade80",
  unstable: "#facc15",
  slippery: "#38bdf8",
  climbable: "#c084fc",
  narrow: "#fb923c",
  drop: "#ef4444",
  obstacle: "#f472b6",
  neutral: "#94a3b8",
} as const;

export type SurfaceDebugCategory = keyof typeof SURFACE_DEBUG_COLORS;

export function surfaceDebugCategory(
  physics: SurfacePhysics,
  wetness = 0,
): SurfaceDebugCategory {
  if (physics.climb >= 0.5 || physics.handhold >= 0.5) return "climbable";
  if (effectiveTraction(physics, wetness) < 0.5 || physics.hazard === "slip" || physics.hazard === "sink") {
    return "slippery";
  }
  if (physics.looseDebris > 0.3 || physics.stability < 0.6 || physics.hazard === "collapse" || physics.hazard === "unstable") {
    return "unstable";
  }
  return "support";
}

export function describeSurface(physics: SurfacePhysics, id?: string): string {
  const parts = [
    id ? `class ${id}` : "class —",
    `traction ${physics.traction.toFixed(2)} (wet ${physics.wetTraction.toFixed(2)})`,
    `stability ${physics.stability.toFixed(2)}`,
    `footing ${physics.footingRoughness.toFixed(2)}`,
    physics.looseDebris > 0 ? `debris ${physics.looseDebris.toFixed(2)}` : null,
    `climb ${physics.climb.toFixed(2)}`,
    `handhold ${physics.handhold.toFixed(2)}`,
    `hardness ${physics.hardness.toFixed(2)}`,
    physics.hazard ? `hazard ${physics.hazard}` : null,
  ];
  return parts.filter(Boolean).join(" · ");
}
