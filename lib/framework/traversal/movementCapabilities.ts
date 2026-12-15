/**
 * Movement capability registry (Phase 8.1).
 *
 * One explicit entry per playable environment: the 14 registered cases
 * (case-02 and case-12 each contain two distinct environments) plus the
 * Archive hub — 17 environments in total. (case-07's entry is registered
 * ahead of its environment build; the placeholder shell mounts no
 * controller until the Gedi environment lands.) Every entry asserts the same
 * shared contract: the one `AdvancedLocomotionController` posture/state
 * machine (walk/run/crouch/crawl/sidle/squeeze/balance/edge/stumble/jump/
 * fall/land/ledge), the shared `resolvePosture` clearance resolution, and
 * publication of shared `PlayerSimulation` frames. Environments differ
 * only in their controller host (TerrainLocomotion, a bespoke
 * PhysicalTraversal camera, or the Archive's own rig), whether water
 * locomotion is wired, and whether an authored climb/ladder exists.
 * Limits themselves live in `lib/physics/traversalStandard.ts`.
 */

export type MovementControllerKind = "terrain" | "physical" | "archive";

export interface MovementCapabilities {
  /** Registry environment id (case-02 / case-12 own two entries each). */
  environment: string;
  /** Serialized case id this environment belongs to ("archive" for the hub). */
  caseId: string;
  controller: MovementControllerKind;
  /** Shared resolvePosture crawl toggle + crawl eye/collision height. */
  crawl: true;
  /** Explicit KeyQ sidle plus genuine narrow-passage auto-sidle. */
  sidle: "explicit+auto";
  /** Narrow-passage squeeze state from measured passage width. */
  squeeze: true;
  /** Publishes authoritative PlayerSimulation frames every frame. */
  publishesPlayerState: true;
  /** First-person camera states flow from the shared controller state. */
  firstPersonCamera: true;
  water: "swim+wade" | "none";
  climb: boolean;
}

const shared = {
  crawl: true,
  sidle: "explicit+auto",
  squeeze: true,
  publishesPlayerState: true,
  firstPersonCamera: true,
} as const;

export const MOVEMENT_CAPABILITIES: Readonly<Record<string, MovementCapabilities>> = {
  "case-01-st-elmo": { environment: "case-01-st-elmo", caseId: "case-01", controller: "physical", water: "none", climb: false, ...shared },
  "case-02-bodie": { environment: "case-02-bodie", caseId: "case-02", controller: "physical", water: "none", climb: false, ...shared },
  "case-02-falkenruh": { environment: "case-02-falkenruh", caseId: "case-02", controller: "terrain", water: "none", climb: false, ...shared },
  "case-03-borovsko": { environment: "case-03-borovsko", caseId: "case-03", controller: "physical", water: "swim+wade", climb: false, ...shared },
  "case-04-wittenoom": { environment: "case-04-wittenoom", caseId: "case-04", controller: "terrain", water: "swim+wade", climb: false, ...shared },
  "case-05-sedlec": { environment: "case-05-sedlec", caseId: "case-05", controller: "terrain", water: "none", climb: false, ...shared },
  "case-06-canfranc": { environment: "case-06-canfranc", caseId: "case-06", controller: "terrain", water: "none", climb: false, ...shared },
  "case-07-gedi": { environment: "case-07-gedi", caseId: "case-07", controller: "terrain", water: "none", climb: false, ...shared },
  "case-08-vallencourt": { environment: "case-08-vallencourt", caseId: "case-08", controller: "physical", water: "none", climb: false, ...shared },
  "case-09-hashima": { environment: "case-09-hashima", caseId: "case-09", controller: "terrain", water: "none", climb: true, ...shared },
  "case-10-goli-otok": { environment: "case-10-goli-otok", caseId: "case-10", controller: "terrain", water: "swim+wade", climb: false, ...shared },
  "case-11-villa-epecuen": { environment: "case-11-villa-epecuen", caseId: "case-11", controller: "terrain", water: "swim+wade", climb: false, ...shared },
  "case-12-kamen": { environment: "case-12-kamen", caseId: "case-12", controller: "terrain", water: "none", climb: false, ...shared },
  "case-12-nara-dreamland": { environment: "case-12-nara-dreamland", caseId: "case-12", controller: "terrain", water: "none", climb: false, ...shared },
  "case-13-veyrsk": { environment: "case-13-veyrsk", caseId: "case-13", controller: "terrain", water: "none", climb: false, ...shared },
  "case-14-voron-2": { environment: "case-14-voron-2", caseId: "case-14", controller: "physical", water: "none", climb: false, ...shared },
  "case-15-kalyra": { environment: "case-15-kalyra", caseId: "case-15", controller: "terrain", water: "none", climb: false, ...shared },
  "case-15-st-kilda": { environment: "case-15-st-kilda", caseId: "case-15", controller: "terrain", water: "swim+wade", climb: false, ...shared },
  archive: { environment: "archive", caseId: "archive", controller: "archive", water: "none", climb: false, ...shared },
};

/** Every environment id registered for a case route (1 entry normally, 2 for case-02/case-12). */
export function movementCapabilitiesForCase(caseId: string): MovementCapabilities[] {
  return Object.values(MOVEMENT_CAPABILITIES).filter((entry) => entry.caseId === caseId);
}

export function movementCapabilitiesFor(environment: string): MovementCapabilities | undefined {
  return MOVEMENT_CAPABILITIES[environment];
}
