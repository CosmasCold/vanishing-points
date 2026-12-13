/**
 * PhysicsManager — one read-only facade over the shared traversal physics.
 *
 * The physics themselves do not move: traversal thresholds live in
 * `lib/physics/traversalStandard.ts`, surface classification in
 * `lib/physics/surfaceClassification.ts`, probes in
 * `lib/physics/traversalProbe.ts`, and the controllers in
 * `components/shared/`. Cases must not fork or retune them (see AGENTS.md,
 * "Physical traversal standard").
 *
 * This facade exists so the framework, diagnostics and future streaming
 * decisions (e.g. "never unload the section the player is standing on") read
 * one stable interface instead of importing four modules.
 */

import {
  getTraversalStandard,
  type TraversalStandard,
} from "@/lib/physics/traversalStandard";
import {
  getSurfaceClass,
  sampleTraversalSurface,
  type SurfacePhysics,
  type SurfaceSample,
} from "@/lib/physics/surfaceClassification";
import {
  assessTraversal,
  type TraversalAssessment,
  type TraversalContext,
  type TraversalProbeSource,
} from "@/lib/physics/traversalProbe";

export type { TraversalStandard, TraversalAssessment };

export class PhysicsManager {
  /** Current derived traversal thresholds (from INVESTIGATOR_BODY). */
  standard(): TraversalStandard {
    return getTraversalStandard();
  }

  /** Surface physics at a point (authored regions win over the default). */
  surfaceAt(x: number, z: number, feetY = 0): SurfaceSample {
    return sampleTraversalSurface(x, z, feetY);
  }

  surfaceClass(id: string | null | undefined): SurfacePhysics {
    return getSurfaceClass(id);
  }

  /** Bounded probe over an explicit source (same contract the controller uses). */
  assess(context: TraversalContext, source: TraversalProbeSource): TraversalAssessment {
    return assessTraversal(context, source);
  }
}
