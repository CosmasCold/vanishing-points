import { SURVEY_BUILDINGS, inBuilding, inRing, type Point, type SurveyBuilding } from "./hashimaSurvey";

/** Inferred architectural plans, not measured historic floor plans. Metres, world X/Z. */
export const PLAN_FLOOR_H = 3.15;
export type PlanMaterial = "concrete" | "plaster" | "brick" | "wood" | "darkIron" | "rust" | "tile" | "rubble";
export interface PlanCollider { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number; buildingId: string }
export interface PlanWall { a: Point; b: Point; y: number; height: number; thickness: number; material: PlanMaterial }
export interface PlanRoom { id: string; floor: number; kind: string; polygons: Point[][]; confidence: "inferred" }
export interface PlanStair { id: string; buildingId: string; a: Point; b: Point; y0: number; y1: number; width: number; kind: "concrete" | "steel"; /** Open-air flight carries its own masonry down to the rock instead of hanging on a soffit. */ foundation?: boolean }
export interface PlanDeck { id: string; buildingId: string; minX: number; maxX: number; minZ: number; maxZ: number; y: number; polygon: Point[]; openSky?: boolean; /** Built access pad: rendered whatever its storey offset. */ threshold?: boolean; /** Explicit depth below the pad, for a landing carried by the wall and flight rather than the rock. */ foundation?: number }
export interface BuildingPlan {
  buildingId: string;
  floors: { nominal: number; modeled: number; accessible: readonly number[] };
  confidence: { layout: "inferred"; dimensions: "footprint-derived"; functions: "documented-typology" | "inferred" };
  notes: string[];
  rooms: PlanRoom[];
  walls: PlanWall[];
  /** Exact convex floor fragments; repeated upper levels are supplied by the exterior slab renderer. */
  ground: Point[][];
  landings: PlanDeck[];
  stairs: PlanStair[];
  footprint: readonly Point[];
  holes: readonly (readonly Point[])[];
  base: number;
  center: Point;
  radius: number;
  axis: Point;
  origin: Point;
  /** References describe typology only unless explicitly identified as a measured drawing. */
  sources: readonly string[];
}
type Rect = readonly [number, number, number, number]; // u0,u1,v0,v1
type Frame = { origin: Point; axis: Point; rings: Point[][]; cells: Point[][]; bounds: Rect };
const LEGACY = new Set(["30", "65", "school-70", "17", "18", "winder", "68", "69", "blower", "507180749", "dolphin-south", "507180772", "shaft2-bunker", "507180764", "seawall-workshop", "507180773", "management", "507180766", "meeting", "507180767", "prow-hall-507180774", "507180774", "3", "190946506", "8", "507180736"]);
const H = PLAN_FLOOR_H, EPS = 1e-7;
const stairs: PlanStair[] = [], decks: PlanDeck[] = [], colliders: PlanCollider[] = [];
const shafts: Record<string, Point[][]> = {};
export interface PlanEntry { buildingId: string; a: Point; b: Point; floor: number }
const portals: PlanEntry[] = [];
const buildings = new Map(SURVEY_BUILDINGS.map(b => [b.id, b]));
/**
 * Doorways whose sill lands on raw rock or on a terrace edge have no level
 * ground under the player's feet: the footing test refuses the threshold and
 * the opening is unusable even though the masonry is cut correctly. Each of
 * these blocks gets a masonry stoop at its own floor level, as the historic
 * blocks did. The stoop is founded on the rock, not a shelf in the air.
 */
const THRESHOLDS: Record<string, { width: number; out: number; foundation?: number }> = {
  "13": { width: 3.2, out: 0.9 },
  // Block 14's shelf edge is a 14 m cliff: the landing is a corbelled slab on the wall
  // and the top flight, not a pier reaching down to the alley.
  "14": { width: 3.6, out: 2.2, foundation: 1.4 },
  "25": { width: 3.2, out: 2.0 },
};
const THRESHOLD_IN = 0.4;
/**
 * Entrances whose default (longest) facade is occupied by machinery or a cliff,
 * or faces a rock bank that would swallow the doorway: `fourth-shaft` on the
 * winding-engine bed, `13` on the uphill 10.9 m edge instead of its level
 * north-west face.
 */
const ENTRANCE_EDGE: Record<string, number> = { "fourth-shaft": 2, "13": 12 };
/**
 * Block 14 stands on a 19.2 m shelf with no street frontage; the only ground
 * below is the 4.0 m alley to the north-west. A dog-leg masonry stair, built
 * against the retaining slope, joins the shelf's west ledge to that alley.
 */
const APPROACH: Record<string, { flights: { a: Point; b: Point; y0: number; y1: number }[]; landings: { minX: number; maxX: number; minZ: number; maxZ: number; y: number }[] }> = {
  "14": {
    flights: [
      { a: [-17.9, -18.3], b: [-17.9, -11.4], y0: 19.2, y1: 14.3 },
      { a: [-19.4, -10.3], b: [-19.4, -17.2], y0: 14.3, y1: 9.4 },
      { a: [-17.9, -18.3], b: [-24.9, -15.6], y0: 9.4, y1: 4.0 },
    ],
    landings: [
      { minX: -19.4, maxX: -17.9, minZ: -11.4, maxZ: -10.3, y: 14.3 },
      { minX: -19.4, maxX: -17.9, minZ: -18.3, maxZ: -17.2, y: 9.4 },
    ],
  },
};
const frameById = new Map<string, Frame>();
const shaftById = new Map<string, Rect>();

function area(p: readonly Point[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
  return Math.abs(a) / 2;
}
function bounds(p: readonly Point[]): Rect {
  return [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))];
}
function world(f: Frame, p: Point): Point {
  return [f.origin[0] + p[0] * f.axis[0] - p[1] * f.axis[1], f.origin[1] + p[0] * f.axis[1] + p[1] * f.axis[0]];
}
function local(f: Frame, p: Point): Point {
  const x = p[0] - f.origin[0], z = p[1] - f.origin[1];
  return [x * f.axis[0] + z * f.axis[1], -x * f.axis[1] + z * f.axis[0]];
}
function rectangle(r: Rect): Point[] { return [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]]; }
function clip(polygon: readonly Point[], axis: 0 | 1, value: number, greater: boolean): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    const ai = greater ? a[axis] >= value - EPS : a[axis] <= value + EPS;
    const bi = greater ? b[axis] >= value - EPS : b[axis] <= value + EPS;
    if (ai) out.push(a);
    if (ai !== bi) { const t = (value - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function clipRect(polygon: readonly Point[], r: Rect): Point[] {
  let p = clip(polygon, 0, r[0], true); p = clip(p, 0, r[1], false);
  p = clip(p, 1, r[2], true); return clip(p, 1, r[3], false);
}
/** Vertical decomposition handles concavity AND hole rings, without triangulating a bbox. */
function makeFrame(b: SurveyBuilding): Frame {
  let axis: Point = [1, 0], longest = 0;
  for (let i = 0; i < b.footprint.length; i++) {
    const a = b.footprint[i], c = b.footprint[(i + 1) % b.footprint.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len > longest) { longest = len; axis = [(c[0] - a[0]) / len, (c[1] - a[1]) / len]; }
  }
  const f: Frame = { origin: [b.x, b.z], axis, rings: [], cells: [], bounds: [0, 0, 0, 0] };
  f.rings = [b.footprint, ...b.holes].map(r => r.map(p => local(f, p)));
  f.bounds = bounds(f.rings[0]);
  const us = [...new Set(f.rings.flat().map(p => p[0]))].sort((a, c) => a - c);
  for (let j = 0; j + 1 < us.length; j++) {
    const u0 = us[j], u1 = us[j + 1], mid = (u0 + u1) / 2;
    if (u1 - u0 < EPS) continue;
    const crossings: { at: number; v0: number; v1: number }[] = [];
    for (const ring of f.rings) for (let k = 0; k < ring.length; k++) {
      const a = ring[k], c = ring[(k + 1) % ring.length];
      if ((a[0] > mid) === (c[0] > mid)) continue;
      const v = (u: number) => a[1] + (c[1] - a[1]) * (u - a[0]) / (c[0] - a[0]);
      crossings.push({ at: v(mid), v0: v(u0), v1: v(u1) });
    }
    crossings.sort((a, c) => a.at - c.at);
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const a = crossings[k], c = crossings[k + 1];
      const p: Point[] = [[u0, a.v0], [u1, a.v1], [u1, c.v1], [u0, c.v0]];
      if (area(p) > EPS) f.cells.push(p);
    }
  }
  return f;
}
function pieces(f: Frame, r: Rect): Point[][] {
  return f.cells.map(p => clipRect(p, r)).filter(p => p.length >= 3 && area(p) > 0.02);
}
function fits(f: Frame, r: Rect) {
  const expected = (r[1] - r[0]) * (r[3] - r[2]);
  return expected > 0 && Math.abs(pieces(f, r).reduce((s, p) => s + area(p), 0) - expected) < 0.0001;
}
function outsideRect(p: readonly Point[], r: Rect): Point[][] {
  const q = [clip(p, 0, r[0], false), clip(p, 0, r[1], true)];
  const middle = clip(clip(p, 0, r[0], true), 0, r[1], false);
  q.push(clip(middle, 1, r[2], false), clip(middle, 1, r[3], true));
  return q.filter(s => s.length >= 3 && area(s) > 0.02);
}
function subtract(polys: Point[][], r?: Rect) { return r ? polys.flatMap(p => outsideRect(p, r)) : polys; }
function usableRoom(polys: Point[][]) {
  if(!polys.length)return false;
  const [u0,u1,v0,v1]=bounds(polys.flat());
  for(let u=u0+.72;u<u1-.72;u+=.35) for(let v=v0+.72;v<v1-.72;v+=.35) {
    if([-.7,0,.7].every(du=>[-.7,0,.7].every(dv=>polys.some(p=>inRing(u+du,v+dv,p)))))return true;
  }
  return false;
}
function containsRect(r: Rect, p: Point, margin = 0) { return p[0] >= r[0] - margin && p[0] <= r[1] + margin && p[1] >= r[2] - margin && p[1] <= r[3] + margin; }

const sourceSurvey = "https://ci.nii.ac.jp/ncid/BA70984655";
const sourceSOAS = "https://simulating-silence.org/production/buildings/";
const conflicts: Record<string, string> = {
  "20": "Source conflict: survey models 9 floors; published survey-derived inventory lists 7. Geometry and count retained pending verification.",
  "31": "Source conflict: survey models 7 floors; published inventory lists 6. No exterior correction made.",
  "21": "Source conflict: survey models 6 floors; published inventory lists 5.",
  "22": "Source conflict: survey models 7 floors; published inventory lists 5.",
  "39": "Source conflict: survey models 4 floors; published inventory lists 3.",
  "48": "Source conflict: survey models 6 floors; published inventory lists 5 plus basement; datum requires verification.",
  "57": "Source conflict: survey models 5 floors; published inventory lists 4 plus ground/pilotis shops.",
};
function program(b: SurveyBuilding, floor: number): string {
  if (b.id.startsWith("stair-head")) return "circulation-connector";
  if (b.id === "68") return "isolation-ward";
  if (b.id === "69") return "hospital-flexible-clinical-room";
  if (b.id === "66" || b.id === "67") return "shared-dormitory";
  if (b.id === "39" && floor === 0) return "community-hall";
  if (["59", "60"].includes(b.id) && floor === 0) return "commissary";
  if (["8", "31", "61"].includes(b.id) && floor === 0) return "communal-bath";
  if (b.id === "48" && floor === 0) return "recreation";
  if (b.id === "57" && floor === 0) return "shop";
  if (b.id === "25" && floor === 0) return "lodging";
  if (b.id === "gym-71") return "gymnasium-ruin";
  if (["office", "management", "meeting"].includes(b.id)) return "office-ruin";
  if (["east-store", "north-store"].includes(b.id)) return "store-ruin";
  if (b.kind === "industrial") return "industrial-service-ruin";
  if (["2", "3", "14", "56"].includes(b.id)) return "employee-dwelling";
  if (b.id === "13") return "teacher-dwelling";
  return "miner-dwelling";
}

/** Segment parameters inside a rectangle, used to remove stair cores and door openings from walls. */
function rectInterval(a: Point, b: Point, r: Rect): [number, number] | null {
  let lo = 0, hi = 1;
  for (const axis of [0, 1] as const) {
    const d = b[axis] - a[axis], min = r[axis === 0 ? 0 : 2], max = r[axis === 0 ? 1 : 3];
    if (Math.abs(d) < EPS) { if (a[axis] < min || a[axis] > max) return null; }
    else { const t0 = (min - a[axis]) / d, t1 = (max - a[axis]) / d; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); }
    if (lo > hi) return null;
  }
  return [lo, hi];
}
function wall(plan: BuildingPlan, f: Frame, a: Point, b: Point, y: number, core?: Rect, door?: Rect, height = 2.95, circulation: readonly Rect[] = []) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 0.05) return;
  const cuts = [0, 1];
  for (const r of [core, door, ...circulation]) if (r) { const t = rectInterval(a, b, r); if (t) cuts.push(...t); }
  // Exact polygon boundary crossings split walls before conservative thickness checks.
  for (const ring of f.rings) for (let i = 0; i < ring.length; i++) {
    const c = ring[i], d = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], ex = d[0] - c[0], ez = d[1] - c[1], den = dx * ez - dz * ex;
    if (Math.abs(den) < EPS) continue;
    const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / den;
    const s = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / den;
    if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t);
  }
  cuts.sort((x, z) => x - z);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const t0 = cuts[i], t1 = cuts[i + 1], tm = (t0 + t1) / 2;
    const mid: Point = [a[0] + (b[0] - a[0]) * tm, a[1] + (b[1] - a[1]) * tm];
    if ((core && containsRect(core, mid)) || (door && containsRect(door, mid)) || circulation.some(r=>containsRect(r,mid))) continue;
    const wa = world(f, [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]);
    const wb = world(f, [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]);
    // Fine world AABBs are also the rendered blocks: collision and visible masonry agree.
    const n = Math.ceil(Math.hypot(wb[0] - wa[0], wb[1] - wa[1]) / 0.45);
    const accepted: { a: Point; b: Point }[] = [];
    for (let k = 0; k < n; k++) {
      const p: Point = [wa[0] + (wb[0] - wa[0]) * k / n, wa[1] + (wb[1] - wa[1]) * k / n];
      const q: Point = [wa[0] + (wb[0] - wa[0]) * (k + 1) / n, wa[1] + (wb[1] - wa[1]) * (k + 1) / n];
      const r: Rect = [Math.min(p[0], q[0]) - 0.07, Math.max(p[0], q[0]) + 0.07, Math.min(p[1], q[1]) - 0.07, Math.max(p[1], q[1]) + 0.07];
      const building = buildings.get(plan.buildingId)!;
      if (!rectangle(r).every(v => inBuilding(v[0], v[1], building))) continue;
      // Check complete AABB area against the decomposed polygon, including holes.
      const localBox = rectangle(r).map(v => local(f, v));
      if (!localBox.every(v => inRing(v[0], v[1], f.rings[0]) && !f.rings.slice(1).some(h => inRing(v[0], v[1], h)))) continue;
      colliders.push({ buildingId: plan.buildingId, minX: r[0], maxX: r[1], minZ: r[2], maxZ: r[3], minY: y, maxY: y + height });
      accepted.push({ a: p, b: q });
    }
    // Render continuous oriented walls; conservative collider segments stay inside them within 7cm.
    for (const s of accepted) plan.walls.push({ ...s, y, height, thickness: 0.14, material: "plaster" });
  }
}

/** Axes of a doorway: `t` along the facade, `n` out of the building. */
function doorwayAxes(e: PlanEntry, b: SurveyBuilding) {
  const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], len = Math.hypot(dx, dz);
  const t: Point = [dx / len, dz / len];
  const mid: Point = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
  let n: Point = [t[1], -t[0]];
  if (inBuilding(mid[0] + n[0] * 0.5, mid[1] + n[1] * 0.5, b)) n = [-n[0], -n[1]];
  return { t, n, mid };
}
/** Level stoop across a doorway that is cut into rock or a terrace edge. */
function addThreshold(plan: BuildingPlan, e: PlanEntry, b: SurveyBuilding, spec: { width: number; out: number; foundation?: number }) {
  const { t, n, mid } = doorwayAxes(e, b);
  const at = (along: number, out: number): Point => [mid[0] + t[0] * along + n[0] * out, mid[1] + t[1] * along + n[1] * out];
  const hw = spec.width / 2;
  const polygon = [at(-hw, -THRESHOLD_IN), at(hw, -THRESHOLD_IN), at(hw, spec.out), at(-hw, spec.out)];
  const bb = bounds(polygon);
  const deck: PlanDeck = { id: `${plan.buildingId}-threshold`, buildingId: plan.buildingId, minX: bb[0], maxX: bb[1], minZ: bb[2], maxZ: bb[3], y: plan.base + e.floor * H, polygon, openSky: true, threshold: true, foundation: spec.foundation };
  plan.landings.push(deck); decks.push(deck);
}
/** External access flights and their intermediate landings. */
function addApproach(plan: BuildingPlan) {
  const approach = APPROACH[plan.buildingId];
  if (!approach) return;
  approach.flights.forEach((f, i) => {
    const stair: PlanStair = { id: `${plan.buildingId}-approach-${"abcdef"[i]}`, buildingId: plan.buildingId, a: f.a, b: f.b, y0: f.y0, y1: f.y1, width: 1.5, kind: "concrete", foundation: true };
    plan.stairs.push(stair); stairs.push(stair);
  });
  approach.landings.forEach((l, i) => {
    const polygon = rectangle([l.minX, l.maxX, l.minZ, l.maxZ]);
    const deck: PlanDeck = { id: `${plan.buildingId}-approach-landing-${"abcdef"[i]}`, buildingId: plan.buildingId, ...l, polygon, openSky: true, threshold: true };
    plan.landings.push(deck); decks.push(deck);
  });
}
function addDeck(plan: BuildingPlan, f: Frame, id: string, r: Rect, y: number) {
  const polygon = rectangle(r).map(p => world(f, p)), bb = bounds(polygon);
  const d: PlanDeck = { id, buildingId: plan.buildingId, minX: bb[0], maxX: bb[1], minZ: bb[2], maxZ: bb[3], y, polygon };
  plan.landings.push(d); decks.push(d);
}
function findCore(f: Frame, corridor: number): Rect | undefined {
  const [u0, u1, v0, v1] = f.bounds;
  // Full landing 1.5m + two 3.6m flights alongside each other + 1.5m half landing.
  const candidates: { r: Rect; score: number }[] = [];
  for (let u = u0 + 0.35; u + 6.8 < u1; u += 0.65) for (let v = v0 + 1.85; v + 1.85 < v1; v += 0.65) {
    const r: Rect = [u, u + 6.6, v - 1.55, v + 1.55];
    candidates.push({ r, score: Math.abs(Math.abs(v - corridor)-2.95) * 5 + Math.abs(u1 - r[1]) });
  }
  candidates.sort((a, b) => a.score - b.score);
  return candidates.find(c => fits(f, [c.r[0] - 0.15, c.r[1] + 0.15, c.r[2] - 0.15, c.r[3] + 0.15]))?.r;
}
function makePlan(b: SurveyBuilding, supplement = false): BuildingPlan {
  const f = makeFrame(b); frameById.set(b.id, f);
  const excluded = b.id === "1" || b.id === "water-reservoir";
  const connector = b.id.startsWith("stair-head");
  const notes = ["Room divisions, widths, doors, and stair locations are inferred inside the mapped footprint; no exact historical floor plan is claimed."];
  if (conflicts[b.id]) notes.push(conflicts[b.id]);
  if (b.ruined) notes.push("Ground-level ruin access only. No intact upper floors, roofs, reconstructed partitions or machinery are invented.");
  if (connector) notes.push("Mapped stair connector: ground circulation only; independent nine-floor tower and links to legacy blocks are not asserted.");
  if (b.id === "69") notes.push("Hospital functions are documented, but department-to-floor assignments are unknown; clinical rooms are unassigned.");
  if (["59", "60", "61", "48", "57", "25", "31", "39"].includes(b.id)) notes.push("Mixed use is documented; its assignment to the lowest modeled level is a provisional interpretation, not a verified basement/ground datum.");
  const plan: BuildingPlan = {
    buildingId: b.id, floors: { nominal: b.floors, modeled: 0, accessible: [] },
    confidence: { layout: "inferred", dimensions: "footprint-derived", functions: b.kind === "industrial" ? "inferred" : "documented-typology" },
    notes, rooms: [], walls: [], ground: [], landings: [], stairs: [], footprint: b.footprint, holes: b.holes,
    base: b.base, center: [b.x, b.z], radius: Math.hypot(b.width, b.depth) / 2,
    axis: f.axis, origin: f.origin, sources: [sourceSurvey, sourceSOAS],
  };
  if (excluded) { notes.push(b.id === "1" ? "Shrine excluded: existing landmark owns this structure." : "Reservoir excluded: service infrastructure; no public interior or access route is documented."); return plan; }
  plan.ground = f.cells.map(p => p.map(q => world(f, q)));
  const [u0, u1, v0, v1] = f.bounds;
  let corridor = (v0 + v1) / 2, score = -Infinity;
  for (let v = v0 + 1.4; v < v1 - 1.4; v += 0.4) {
    const a = pieces(f, [u0, u1, v - 1, v + 1]).reduce((s, p) => s + area(p), 0) - Math.abs(v - (v0 + v1) / 2) * 0.2;
    if (a > score) { score = a; corridor = v; }
  }
  if (["16", "19", "20"].includes(b.id)) {
    const seaAtLowV = world(f, [(u0 + u1) / 2, v0])[0] < world(f, [(u0 + u1) / 2, v1])[0];
    corridor = seaAtLowV ? v0 + 1.55 : v1 - 1.55;
    notes.push("Day-wage complex: longitudinal circulation placed toward the seaward edge. Corridor dimensions and inter-building links remain inferred/unresolved.");
  }
  const core = !supplement && !b.ruined && !connector && b.floors > 1 ? findCore(f, corridor) : undefined;
  const count = b.ruined || connector || (!supplement && b.floors > 1 && !core) ? 1 : b.floors;
  plan.floors.modeled = count;
  plan.floors.accessible = Array.from({ length: count }, (_, i) => i);
  if (!core && count < b.floors && !b.ruined && !connector) notes.push("Upper access gap: a clear dog-leg stair core could not be fitted; upper floors remain inaccessible.");
  if (b.holes.length) notes.push("Courtyard void retained exactly; corridor fragments around the void are inferred and cross-wing connectivity requires route review.");
  if (core) {
    const runStart = core[0] + 1.5, runEnd = runStart + 3.6, vc = (core[2] + core[3]) / 2;
    const shaft: Rect = [runStart - 0.10, core[1] + 0.10, core[2] - 0.02, core[3] + 0.02];
    shaftById.set(b.id, shaft); shafts[b.id] = [rectangle(shaft).map(p => world(f, p))];
    for (let floor = 0; floor < count; floor++) {
      addDeck(plan, f, `${b.id}-full-${floor}`, [core[0], runStart, core[2], core[3]], b.base + floor * H);
      if (floor + 1 >= count) continue;
      const y = b.base + floor * H;
      addDeck(plan, f, `${b.id}-half-${floor}`, [runEnd, core[1], core[2], core[3]], y + H / 2);
      const pair: PlanStair[] = [
        { id: `${b.id}-stair-${floor}-a`, buildingId: b.id, a: world(f, [runStart, vc - 0.8]), b: world(f, [runEnd, vc - 0.8]), y0: y, y1: y + H / 2, width: 1.3, kind: "concrete" },
        { id: `${b.id}-stair-${floor}-b`, buildingId: b.id, a: world(f, [runEnd, vc + 0.8]), b: world(f, [runStart, vc + 0.8]), y0: y + H / 2, y1: y + H, width: 1.3, kind: "concrete" },
      ];
      plan.stairs.push(...pair); stairs.push(...pair);
    }
  }
  // Entrance on the longest outer edge parallel to the circulation band; reserve a direct vestibule aisle.
  let entry: { a: Point; b: Point; u: number; v: number; score: number } | undefined;
  if (b.id === "3") {
    // Block 3 (Mitsubishi Senior Executive Residence): Historical grand south entrance facing
    // the central staircase arrival plaza and south forecourt!
    const southU = u1;
    const southV = corridor;
    const pA = world(f, [southU, southV - 1.15]);
    const pB = world(f, [southU, southV + 1.15]);
    entry = { a: pA, b: pB, u: southU, v: southV, score: 999 };
  } else {
    const forcedEdge = ENTRANCE_EDGE[b.id];
    for (let i = 0; i < f.rings[0].length; i++) {
      if (forcedEdge !== undefined && i !== forcedEdge) continue;
      const a = f.rings[0][i], c = f.rings[0][(i + 1) % f.rings[0].length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 2.4) continue;
      const u = (a[0] + c[0]) / 2, v = (a[1] + c[1]) / 2;
      const s = len - Math.abs(u - (u0 + u1) / 2) * 0.3;
      if (!entry || s > entry.score) { const t = Math.min(0.45, 1.15 / len); entry = { a: world(f, [u - (c[0] - a[0]) * t, v - (c[1] - a[1]) * t]), b: world(f, [u + (c[0] - a[0]) * t, v + (c[1] - a[1]) * t]), u, v, score: s }; }
    }
  }
  if (entry && !supplement) {
    const portal: PlanEntry = { buildingId: b.id, a: entry.a, b: entry.b, floor: 0 };
    portals.push(portal);
    const threshold = THRESHOLDS[b.id];
    if (threshold) addThreshold(plan, portal, b, threshold);
    if (APPROACH[b.id]) addApproach(plan);
  } else notes.push("Entrance gap: no suitable facade segment identified.");
  const entryAisle: Rect | undefined = entry
    ? b.id === "3"
      ? [u1 - 2.8, u1 + 0.5, corridor - 1.25, corridor + 1.25]
      : [entry.u - 1.2, entry.u + 1.2, Math.min(entry.v, corridor - 1.1) - 0.2, Math.max(entry.v, corridor + 1.1) + 0.2]
    : undefined;
  const branches: Rect[]=[];
  // Longitudinal circulation alone cannot serve an L/U footprint. Reserve
  // transverse corridors in the two best-supported arms, not across courtyards.
  if(v1-v0>15) {
    // Opposing wings of a U/ring need their own longitudinal hall; a
    // transverse connector cannot serve rooms along the far courtyard arm.
    if(b.holes.length || b.footprint.length>8) {
      branches.push([u0,u1,v0+.35,v0+2.55],[u0,u1,v1-2.55,v1-.35]);
    }
    const candidates: {r:Rect;area:number}[]=[];
    for(let u=u0+1.8;u<u1-1.8;u+=.5) {
      const r:Rect=[u-1.1,u+1.1,v0,v1];
      candidates.push({r,area:pieces(f,r).reduce((s,p)=>s+area(p),0)});
    }
    candidates.sort((a,b)=>b.area-a.area);
    for(const candidate of candidates) {
      if(candidate.area<(v1-v0)*1.5||branches.some(r=>r[1]-r[0]<3&&Math.abs(r[0]-candidate.r[0])<8))continue;
      branches.push(candidate.r);if(branches.filter(r=>r[1]-r[0]<3).length===2)break;
    }
  }
  if(core) {
    // The full landing opens into a foyer beside the through hall. A core
    // centered across that hall would isolate every room beyond its shaft.
    branches.push([core[0]-.25,core[0]+1.5,Math.min(core[2],corridor-1.1),Math.max(core[3],corridor+1.1)]);
    for(const side of [1,-1]) {
      const a=side>0?core[3]+.2:core[2]-1.7;
      const r:Rect=[Math.max(u0+.5,core[0]-.8),Math.min(u1-.5,core[1]+1.2),a,a+1.5];
      if(fits(f,r)) { branches.push(r);break; }
    }
  }
  for (let floor = 0; floor < count; floor++) {
    const y = b.base + floor * H, kind = program(b, floor);
    if (b.ruined || connector) {
      plan.rooms.push({ id: `${b.id}-${floor}-retained`, floor, kind, polygons: plan.ground, confidence: "inferred" });
      continue;
    }
    const clearCore: Rect | undefined = core ? [core[0] - 0.25, core[1] + 0.25, core[2] - 0.25, core[3] + 0.25] : undefined;
    const corridorRect: Rect = [u0, u1, corridor - 1.1, corridor + 1.1];
    const circulation = subtract(pieces(f, corridorRect), clearCore);
    for(const branch of branches)circulation.push(...subtract(pieces(f,branch),clearCore));
    if (floor === 0 && entryAisle) circulation.push(...subtract(pieces(f, entryAisle), clearCore));
    plan.rooms.push({ id: `${b.id}-${floor}-corridor`, floor, kind: "corridor", polygons: circulation.map(p => p.map(q => world(f, q))), confidence: "inferred" });
    const bay = kind === "community-hall" || kind === "recreation" || kind === "commissary" || kind === "communal-bath" ? 9 : kind.includes("hospital") || kind.includes("ward") ? 5.8 : kind === "employee-dwelling" ? 7.2 : kind === "shared-dormitory" ? 5 : 6;
    const n = Math.max(1, Math.floor((u1 - u0) / bay)), step = (u1 - u0) / n;
    for (const side of [-1, 1]) {
      const edge = corridor + side * 1.1;
      // A narrow strip between a seaward corridor and facade is not an
      // apartment. Keep it as circulation/structure rather than inventing
      // sub-metre "rooms" with unusable doors.
      if((side<0?edge-v0:v1-edge)<1.8) continue;
      for (let j = 0; j < n; j++) {
        const left = u0 + j * step, right = left + step;
        let polys = subtract(pieces(f, [left, right, side < 0 ? v0 : edge, side < 0 ? edge : v1]), clearCore);
        for(const branch of branches)polys=subtract(polys,branch);
        if (floor === 0) polys = subtract(polys, entryAisle);
        if (polys.reduce((s, p) => s + area(p), 0) < 3 || !usableRoom(polys)) continue;
        plan.rooms.push({ id: `${b.id}-${floor}-${side}-${j}`, floor, kind, polygons: polys.map(p => p.map(q => world(f, q))), confidence: "inferred" });
        // Room frontage: 1.3m doors open directly into a longitudinal corridor.
        const midpoint=(left+right)/2;
        const doorCandidates:number[]=[];
        for(let u=left+.78;u<=right-.78;u+=.12) {
          if(fits(f,[u-.76,u+.76,edge-.5,edge+.5]) && (!clearCore || !containsRect(clearCore,[u,edge],.6))) doorCandidates.push(u);
        }
        doorCandidates.sort((a,b)=>Math.abs(a-midpoint)-Math.abs(b-midpoint));
        const dc=doorCandidates[0]??midpoint, door: Rect = [dc - 0.7, dc + 0.7, edge - 0.2, edge + 0.2];
        wall(plan, f, [left, edge], [right, edge], y, clearCore, door,2.95,branches);
        if (j > 0) wall(plan, f, [left, edge], [left, side < 0 ? v0 : v1], y, clearCore, floor === 0 ? entryAisle : undefined,2.95,branches);
      }
    }
    // Keep the direct ground entry aisle clear of all partitions, not merely its floor polygon.
    if (floor === 0 && entryAisle) {
      plan.walls = plan.walls.filter(w => {
        if (Math.abs(w.y - y) > 0.01) return true;
        const p = local(f, [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]);
        return !containsRect(entryAisle, p, 0.12);
      });
    }
  }
  return plan;
}

export const BUILDING_PLANS: readonly BuildingPlan[] = SURVEY_BUILDINGS.filter(b => !LEGACY.has(b.id)).map(b=>makePlan(b));
/** Supplemental wings preserve the original canyon core, rooms and bridges. */
export const SUPPLEMENTAL_LEGACY_PLANS: readonly BuildingPlan[] = ["17","18"].map(id=>{
  const b=buildings.get(id)!,p=makePlan(b,true);
  const protectedArea:Rect=id==="17"?[-40,-26,-79.5,-67.5]:[-38,-25.5,-58,-47];
  p.walls=p.walls.filter(w=>!containsRect(protectedArea,[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2],.4));
  p.rooms=p.rooms.map(r=>({...r,polygons:r.polygons.flatMap(poly=>outsideRect(poly,protectedArea))})).filter(r=>r.polygons.reduce((s,p)=>s+area(p),0)>3);
  p.ground=[];
  p.notes.push("Supplementary wings only; existing canyon room/stair/bridge geometry retained. Plans remain typological inference.");
  return p;
});
export const PLAN_STAIRS: readonly PlanStair[] = stairs;
export const PLAN_DECKS: readonly PlanDeck[] = decks;
export const PLAN_SHAFTS: Record<string, readonly Point[][]> = shafts;
/** Door segment endpoints lie on the source footprint, at base + floor * PLAN_FLOOR_H. */
export const PLAN_ENTRIES: readonly PlanEntry[] = portals;
// Remove any ground vestibule wall also removed from rendering. No hidden collision walls.
const wallKey = (id: string, x: number, z: number, y: number) => `${id}:${x.toFixed(5)}:${z.toFixed(5)}:${y.toFixed(5)}`;
const visibleWalls = new Set([...BUILDING_PLANS,...SUPPLEMENTAL_LEGACY_PLANS].flatMap(p => p.walls.map(w => wallKey(p.buildingId, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, w.y))));
export const PLAN_COLLIDERS: readonly PlanCollider[] = colliders.filter(c => visibleWalls.has(wallKey(c.buildingId, (c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2, c.minY)));
const active = new Map(BUILDING_PLANS.filter(p => p.floors.accessible.length).map(p => [p.buildingId, p]));
/** A 24m spatial hash limits hot-path lookups to nearby plans. */
const spatial = new Map<string, BuildingPlan[]>();
for (const p of active.values()) {
  const bb = bounds(p.footprint);
  for (let x = Math.floor(bb[0] / 24); x <= Math.floor(bb[1] / 24); x++) for (let z = Math.floor(bb[2] / 24); z <= Math.floor(bb[3] / 24); z++) {
    const key = `${x},${z}`, bin = spatial.get(key) ?? []; bin.push(p); spatial.set(key, bin);
  }
}
function nearby(x: number, z: number) { return spatial.get(`${Math.floor(x / 24)},${Math.floor(z / 24)}`) ?? []; }
function stairY(s: PlanStair, x: number, z: number): number | null {
  const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz;
  const t = ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2;
  if (t < -0.01 || t > 1.01 || Math.abs((x - s.a[0]) * dz - (z - s.a[1]) * dx) / Math.sqrt(l2) > s.width / 2) return null;
  return s.y0 + (s.y1 - s.y0) * Math.max(0, Math.min(1, t));
}
function floorAt(p: BuildingPlan, x: number, z: number, previous: number): number | null {
  const b = buildings.get(p.buildingId)!;
  if (!inBuilding(x, z, b)) return null;
  const floor = Math.round((previous - p.base) / H);
  if (!p.floors.accessible.includes(floor)) return null;
  const y = p.base + floor * H;
  if (Math.abs(y - previous) > 0.48) return null;
  const shaft = shaftById.get(p.buildingId);
  if (floor > 0 && shaft && containsRect(shaft, local(frameById.get(p.buildingId)!, [x, z]))) return null;
  return y;
}
export function hasBuildingPlan(id: string) { return active.has(id); }
export function planHeight(x: number, z: number, previous: number): number | null {
  const plans = nearby(x, z);
  let best: number | null = null, delta = Infinity;
  // Stairs must beat the ordinary slab directly below a flight.
  for (const p of plans) for (const s of p.stairs) {
    const y = stairY(s, x, z);
    if (y !== null && Math.abs(y - previous) <= 0.48 && Math.abs(y - previous) < delta) { best = y; delta = Math.abs(y - previous); }
  }
  if (best !== null) return best;
  for (const p of plans) {
    for (const d of p.landings) if (Math.abs(d.y - previous) <= 0.48 && inRing(x, z, d.polygon) && Math.abs(d.y - previous) < delta) { best = d.y; delta = Math.abs(d.y - previous); }
    const y = floorAt(p, x, z, previous);
    if (y !== null && Math.abs(y - previous) < delta) { best = y; delta = Math.abs(y - previous); }
  }
  return best;
}
export function planSurface(x: number, z: number, y: number): boolean { return planHeight(x, z, y) !== null; }
function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
const portalById = new Map(portals.map(p => [p.buildingId, p]));
export function planPortal(buildingId: string, x: number, z: number, floor: number): boolean {
  const p = portalById.get(buildingId); return !!p && p.floor === floor && distanceToSegment([x, z], p.a, p.b) <= 0.40;
}
export function planSegmentPortal(buildingId: string, x0: number, z0: number, x1: number, z1: number, floor: number): boolean {
  const p = portalById.get(buildingId); if (!p || p.floor !== floor) return false;
  // Actual segment distance, rather than overlapping world bounding boxes.
  const a: Point = [x0, z0], b: Point = [x1, z1];
  const dx = b[0] - a[0], dz = b[1] - a[1], ex = p.b[0] - p.a[0], ez = p.b[1] - p.a[1], den = dx * ez - dz * ex;
  if (Math.abs(den) > EPS) {
    const t = ((p.a[0] - a[0]) * ez - (p.a[1] - a[1]) * ex) / den;
    const s = ((p.a[0] - a[0]) * dz - (p.a[1] - a[1]) * dx) / den;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) return true;
  }
  return Math.min(distanceToSegment(a, p.a, p.b), distanceToSegment(b, p.a, p.b), distanceToSegment(p.a, a, b), distanceToSegment(p.b, a, b)) <= 0.40;
}
