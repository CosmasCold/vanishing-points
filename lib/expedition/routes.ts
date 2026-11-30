import type { ExpeditionIncident, RouteSample } from "./types";

export const ROUTE_TUNING = { maxSamples: 420, compactTo: 310, minDistance: 0.7, intervalMs: 1800, maxJoinedDistance: 12, maxJoinedRise: 1.8 };

export function routeBreak(a: RouteSample, b: RouteSample): boolean {
  return !!b.breakBefore || (a.floor !== undefined && b.floor !== undefined && a.floor !== b.floor)
    // false explicitly certifies a continuous edge after geometric compaction.
    // Its endpoints can legitimately be further apart than the sampling guard.
    || (b.breakBefore !== false && Math.hypot(b.x - a.x, b.z - a.z) > ROUTE_TUNING.maxJoinedDistance)
    || Math.abs(b.y - a.y) > ROUTE_TUNING.maxJoinedRise;
}

/** Bounded, geometric simplification. Preserve endpoints, floor/discontinuity
 * boundaries and the sample closest to each incident before removing detail. */
export function simplifyRoute(route: RouteSample[], incidents: ExpeditionIncident[] = [], target = ROUTE_TUNING.compactTo): RouteSample[] {
  if (route.length <= target) return route.slice();
  const pinned = new Set([0, route.length - 1]);
  for (let i = 1; i < route.length; i++) if (routeBreak(route[i - 1], route[i])) { pinned.add(i - 1); pinned.add(i); }
  for (const incident of incidents) {
    let best = -1, distance = Infinity;
    route.forEach((p, index) => {
      const d = Math.hypot(p.x - incident.x, p.y - incident.y, p.z - incident.z);
      if (d < distance) { distance = d; best = index; }
    });
    if (best >= 0) pinned.add(best);
  }
  const indices = route.map((_, i) => i);
  while (indices.length > target) {
    let remove = -1, least = Infinity;
    for (let j = 1; j < indices.length - 1; j++) {
      if (pinned.has(indices[j])) continue;
      const a = route[indices[j - 1]], p = route[indices[j]], b = route[indices[j + 1]];
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / Math.max(1e-8, dx * dx + dy * dy + dz * dz)));
      const importance = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy, p.z - a.z - t * dz);
      if (importance < least) { least = importance; remove = j; }
    }
    if (remove < 0) break;
    indices.splice(remove, 1);
  }
  // Pathological repeated teleports cannot grow storage without bound. Keep the
  // departure and newest detailed history, explicitly separated from it.
  if (indices.length > ROUTE_TUNING.maxSamples - 1) {
    const tail = indices.slice(-(ROUTE_TUNING.maxSamples - 2)).map(i => route[i]);
    return [route[0], { ...tail[0], breakBefore: true }, ...tail.slice(1)];
  }
  return indices.map((index, i) =>
    i > 0 && index > indices[i - 1] + 1 && !route[index].breakBefore
      ? { ...route[index], breakBefore: false }
      : route[index],
  );
}
