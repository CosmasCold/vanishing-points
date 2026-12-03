"use client";

/**
 * Environmental authoring components for physical traversal.
 *
 * These components carry no geometry: they register physical metadata for
 * geometry the environment already renders and already collides against. The
 * shared probe reads that metadata through the traversal surface registry, so
 * an authored region changes behaviour without adding triggers, raycasts or a
 * second collision representation.
 *
 * Prefer automatic detection. Author explicitly only where geometry cannot
 * communicate the physical intent (a wet patch on dry stone, rotten boards, an
 * ice sheet, a hand-authored ladder).
 *
 * ```tsx
 * <TraversalSurface id="quay-wet" kind="slippery" min={[8, 20]} max={[14, 26]} surface="wet-stone" />
 * <TraversalSurface id="roof-ladder" kind="ladder" min={[..]} max={[..]} minY={4} maxY={9} />
 * ```
 */

import { useEffect } from "react";
import {
  defineSurfaceClass,
  traversalSurfaces,
  type SurfacePhysics,
  type SurfaceRegion,
} from "@/lib/physics/surfaceClassification";

export type TraversalAuthoringKind =
  | "climbable"
  | "handhold"
  | "ladder"
  | "narrow"
  | "ledge"
  | "rubble"
  | "slippery"
  | "unstable"
  | "hazard";

interface Preset {
  surface: string;
  feature: SurfaceRegion["feature"];
  override?: Partial<SurfacePhysics>;
}

/**
 * Named authoring presets. Each one is a physical description, not a script:
 * the shared standard still decides what the investigator may do.
 */
export const TRAVERSAL_PRESETS: Record<TraversalAuthoringKind, Preset> = {
  climbable: { surface: "stone", feature: "climbable", override: { climb: 0.75, handhold: 0.6 } },
  handhold: { surface: "metal", feature: "handhold", override: { handhold: 0.85, climb: 0.5 } },
  ladder: { surface: "metal", feature: "ladder", override: { handhold: 0.9, climb: 0.6 } },
  narrow: { surface: "concrete", feature: "narrow" },
  ledge: { surface: "concrete", feature: "ledge", override: { handhold: 0.5 } },
  rubble: { surface: "rubble", feature: "rubble" },
  slippery: { surface: "wet-stone", feature: "slippery" },
  unstable: { surface: "timber", feature: "unstable", override: { stability: 0.35 } },
  hazard: { surface: "ice", feature: "hazard" },
};

export interface TraversalSurfaceProps {
  /** Stable id (registered/unregistered by this component). */
  id: string;
  kind?: TraversalAuthoringKind;
  /** Explicit surface class (overrides the preset). */
  surface?: string;
  /** Axis-aligned world bounds. */
  min: [number, number];
  max: [number, number];
  minY?: number;
  maxY?: number;
  /** Physics override layered over the class (a wet patch, a rotten corner). */
  override?: Partial<SurfacePhysics>;
  priority?: number;
  label?: string;
}

function regionFor(props: TraversalSurfaceProps): SurfaceRegion {
  const preset = props.kind ? TRAVERSAL_PRESETS[props.kind] : null;
  return {
    id: props.id,
    surface: props.surface ?? preset?.surface ?? "concrete",
    minX: props.min[0],
    maxX: props.max[0],
    minZ: props.min[1],
    maxZ: props.max[1],
    minY: props.minY,
    maxY: props.maxY,
    override: { ...(preset?.override ?? {}), ...(props.override ?? {}) },
    priority: props.priority ?? (preset?.feature ? 5 : 2),
    label: props.label,
    feature: preset?.feature,
  };
}

/** Register one authored physical region for the lifetime of the environment. */
export function TraversalSurface(props: TraversalSurfaceProps) {
  const { id } = props;
  useEffect(() => {
    const region = regionFor(props);
    traversalSurfaces.register(region);
    return () => traversalSurfaces.unregister(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, props.kind, props.surface, props.min[0], props.min[1], props.max[0], props.max[1], props.minY, props.maxY]);
  return null;
}

/** Register a whole authored layer at once (data-driven case definitions). */
export function TraversalSurfaceLayer({ regions }: { regions: readonly SurfaceRegion[] }) {
  useEffect(() => {
    regions.forEach((region) => traversalSurfaces.register(region));
    return () => regions.forEach((region) => traversalSurfaces.unregister(region.id));
  }, [regions]);
  return null;
}

/** Register a project-specific physical surface class. */
export function definePhysicalSurface(id: string, physics: Partial<SurfacePhysics> & { base?: string }): void {
  defineSurfaceClass(id, physics as Parameters<typeof defineSurfaceClass>[1]);
}
