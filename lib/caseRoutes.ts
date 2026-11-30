/** Travel is explicit: unknown cases must never silently load St. Elmo. */
export const CASE_ROUTES = {
  "case-01": { location: "st-elmo-lighthouse", scene: "case-01-arrival" },
  "case-02": { location: "falkenruh", scene: "case-02-arrival" },
  "case-03": { location: "borovsko", scene: "case-03-arrival" },
  "case-04": { location: "wittenoom", scene: "case-04-arrival" },
  "case-05": { location: "sedlec-ossuary", scene: "case-05-arrival" },
  "case-06": { location: "canfranc-station", scene: "case-06-arrival" },
  "case-08": { location: "vallencourt-estate", scene: "case-08-arrival" },
  "case-09": { location: "hashima-island", scene: "case-09-arrival" },
  "case-12": { location: "kamen-12", scene: "case-12-arrival" },
  "case-13": { location: "veyrsk", scene: "case-13-arrival" },
  "case-14": { location: "voron-2", scene: "case-14-arrival" },
  "case-15": { location: "kalyra", scene: "case-15-arrival" }
} as const;
export type RegisteredCaseId = keyof typeof CASE_ROUTES;
export function caseRoute(id: string | null) {
  return id && Object.hasOwn(CASE_ROUTES, id)
    ? CASE_ROUTES[id as RegisteredCaseId]
    : null;
}
