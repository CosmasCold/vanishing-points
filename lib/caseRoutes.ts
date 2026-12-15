/**
 * Travel is explicit: unknown cases must never silently load St. Elmo.
 *
 * `location` values are the canonical serialized route identities
 * (Game Bible §0, Phase 9.2 roster). Case 04's canonical identity is Ani
 * and Case 15's is St Kilda; the environments currently mounted for those
 * routes are still the earlier Wittenoom/Kalyra builds, which is an
 * environment-replacement matter for a later phase, not a routing one.
 *
 * LOCATION_ALIASES maps every known legacy location identifier onto its
 * canonical replacement so identifiers already written into saves
 * (e.g. TRAVEL_INITIATED event targets) and any legacy callers keep
 * resolving to the correct case. New writes always use the canonical
 * `location` from CASE_ROUTES. Case numbers, caseIds and scene ids are
 * unchanged.
 */
export const CASE_ROUTES = {
  "case-01": { location: "st-elmo-lighthouse", scene: "case-01-arrival" },
  "case-02": { location: "falkenruh", scene: "case-02-arrival" },
  "case-03": { location: "borovsko", scene: "case-03-arrival" },
  "case-04": { location: "ani", scene: "case-04-arrival" },
  "case-05": { location: "sedlec-ossuary", scene: "case-05-arrival" },
  "case-06": { location: "canfranc-station", scene: "case-06-arrival" },
  "case-07": { location: "gedi", scene: "case-07-arrival" },
  "case-08": { location: "vallencourt-estate", scene: "case-08-arrival" },
  "case-09": { location: "hashima-island", scene: "case-09-arrival" },
  "case-10": { location: "goli-otok", scene: "case-10-arrival" },
  "case-11": { location: "villa-epecuen", scene: "case-11-arrival" },
  "case-12": { location: "kamen-12", scene: "case-12-arrival" },
  "case-13": { location: "veyrsk", scene: "case-13-arrival" },
  "case-14": { location: "voron-2", scene: "case-14-arrival" },
  "case-15": { location: "st-kilda", scene: "case-15-arrival" }
} as const;
export type RegisteredCaseId = keyof typeof CASE_ROUTES;
export function caseRoute(id: string | null) {
  return id && Object.hasOwn(CASE_ROUTES, id)
    ? CASE_ROUTES[id as RegisteredCaseId]
    : null;
}

/**
 * Legacy serialized location identifiers → canonical CASE_ROUTES location.
 * `bodie`, `roccavela` and `nara-dreamland` were never routing location ids
 * (their routes already carried canonical locations); they are included so
 * any identifier from those eras resolves to the intended case. Internal
 * non-serialized names (post-processing presets, cinematic scenes, surface
 * audio scenes, movement-capability environment ids, evidence ids) are a
 * separate namespace bound to existing environment builds and are not
 * renamed here.
 */
export const LOCATION_ALIASES: Readonly<Record<string, string>> = {
  "wittenoom": "ani",
  "kalyra": "st-kilda",
  "bodie": "falkenruh",
  "roccavela": "vallencourt-estate",
  "nara-dreamland": "kamen-12",
};

/** Canonical location id for a canonical or legacy identifier; null if unknown input. */
export function resolveLocationId(
  locationId: string | null | undefined,
): string | null {
  if (!locationId) return null;
  if (Object.hasOwn(LOCATION_ALIASES, locationId)) {
    return LOCATION_ALIASES[locationId];
  }
  return locationId;
}

/** Registered caseId for a canonical or legacy location identifier, else null. */
export function caseIdForLocation(
  locationId: string | null | undefined,
): RegisteredCaseId | null {
  const canonical = resolveLocationId(locationId);
  if (!canonical) return null;
  for (const caseId of Object.keys(CASE_ROUTES) as RegisteredCaseId[]) {
    if (CASE_ROUTES[caseId].location === canonical) return caseId;
  }
  return null;
}
