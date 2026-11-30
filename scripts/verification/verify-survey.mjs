/** Real mapping and Zustand persistence checks, without a renderer or WebGL.
 * node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-survey.mjs
 */
import assert from "node:assert/strict";
import { ANNOTATION_LABELS, catalogSurveyFloorLabel, inSurveySlice, makeSurveyAnnotation, surveyFloorLabel, surveyPoint, surveyRouteSegments } from "../../lib/expedition/surveyMapping.ts";
import { levelAtFeetY, LEVELS } from "../../components/case08/vallencourtLayout.ts";
import { ROUTE_TUNING, routeBreak, simplifyRoute } from "../../lib/expedition/routes.ts";

let checks = 0;
function check(label, fn) { fn(); checks++; console.log(`PASS ${label}`); }
const p = (x, y, z, floor = String(y), extra = {}) => ({ x, y, z, floor, t: x * 1000, ...extra });
check("world XZ projects without eye offset, rotation, or scale", () => {
  assert.deepEqual(surveyPoint({ x: -125.35, z: 238.75 }), [-125.35, 238.75]);
});
check("floor slices separate identical XZ positions", () => {
  assert(inSurveySlice(p(3, -6, 8), { elevation: -6 }));
  assert(!inSurveySlice(p(3, 0, 8), { elevation: -6 }));
  assert(!inSurveySlice(p(3, NaN, 8), {}));
  assert(!inSurveySlice(p(3, -6, 8), { underground: false }));
});
check("legacy incident floor inference requires matching footprint/datum and excludes courtyard holes", () => {
  const footprint = [[0, 0], [10, 0], [10, 10], [0, 10]], holes = [[[4, 4], [6, 4], [6, 6], [4, 6]]];
  const floors = [{ label: "Ground", elevation: 0, footprint, holes }, { label: "Upper", elevation: 4, footprint, holes }];
  assert.equal(surveyFloorLabel(p(2, 4, 2), floors), "Upper");
  assert.equal(surveyFloorLabel(p(2, 0, 2), floors), "Ground");
  assert.equal(surveyFloorLabel(p(12, 4, 2), floors), undefined);
  assert.equal(surveyFloorLabel(p(5, 4, 5), floors), undefined);
  assert.equal(catalogSurveyFloorLabel(p(2, 4, 2), [{ title: "Building", floorPlans: [{ floorLabel: "Secret", elevationMsl: 4, footprint, rooms: [{ isSecret: true }] }] }]), undefined);
});
check("filtered intermediate floor cannot create a fictitious route bridge", () => {
  const route = [p(0, 0, 0), p(1, 0, 0), p(2, -6, 0), p(3, 0, 0), p(4, 0, 0)];
  assert.deepEqual(surveyRouteSegments(route, { elevation: 0 }).map((s) => s.map((p) => p.x)), [[0, 1], [3, 4]]);
});
check("teleport breaks and floor transitions remain separate on a combined sheet", () => {
  const route = [p(0, 0, 0), p(1, 0, 0), p(2, 0, 0, "0", { breakBefore: true }), p(3, -6, 0)];
  assert.deepEqual(surveyRouteSegments(route, {}).map((s) => s.map((p) => p.x)), [[0, 1], [2], [3]]);
});
check("Vallencourt survey floor lookup matches authoritative architecture at every datum", () => {
  for (const [level, spec] of Object.entries(LEVELS)) assert.equal(levelAtFeetY(spec.floorY, 0, 0), level);
  assert.equal(levelAtFeetY(0.2, 95, 60), "grounds");
  assert.equal(levelAtFeetY(6.0, 0, 0), "ground"); // old survey incorrectly reported family floor
});

const longRoute = Array.from({ length: 10000 }, (_, i) => {
  const leg = Math.floor(i / 2500), along = (i % 2500) * 0.1;
  const [x, z] = leg === 0 ? [along, 0] : leg === 1 ? [249.9, along] : leg === 2 ? [249.9 - along, 249.9] : [0, 249.9 - along];
  return { t: i * 2000, x, y: i < 5500 ? 0 : 4, z, floor: i < 5500 ? "0" : "4", ...(i === 8000 ? { breakBefore: true } : {}) };
});
const incidentIndex = 3627;
const simplified = simplifyRoute(longRoute, [{ ...longRoute[incidentIndex], x: longRoute[incidentIndex].x + .01 }]);
check("10000 samples simplify below the 420-sample storage cap", () => {
  assert(simplified.length <= ROUTE_TUNING.maxSamples);
  assert.equal(simplified[0], longRoute[0]);
  assert.equal(simplified.at(-1).t, longRoute.at(-1).t);
  assert.equal(simplified.at(-1).z, longRoute.at(-1).z);
});
check("simplification retains sharp corners and the sample nearest an incident", () => {
  for (const index of [2499, 4999, 7499]) assert(simplified.some((p) => Math.hypot(p.x - longRoute[index].x, p.z - longRoute[index].z) < 1e-9), `missing corner ${index}`);
  assert(simplified.some((p) => p.t === longRoute[incidentIndex].t), "missing sample nearest the incident");
});
check("simplification preserves both sides of floor transitions and explicit teleports", () => {
  for (const index of [5499, 5500, 7999, 8000]) assert(simplified.some((p) => p.t === longRoute[index].t), `missing transition ${index}`);
  const splitAt = simplified.findIndex((p) => p === longRoute[8000]);
  assert(routeBreak(simplified[splitAt - 1], simplified[splitAt]));
  const segments = surveyRouteSegments(simplified, {});
  assert(segments.some((segment) => segment[0] === longRoute[8000]));
});
check("long compacted straight edges do not become fictitious teleport gaps", () => {
  const breaks = (route) => route.filter((p, i) => i > 0 && routeBreak(route[i - 1], p)).length;
  assert.equal(breaks(simplified), breaks(longRoute));
});
check("pathological 10000-teleport input stays bounded with an explicit retained-history gap", () => {
  const teleports = Array.from({ length: 10000 }, (_, i) => p(i * 30, 0, 0, "0", { breakBefore: i > 0 }));
  const reduced = simplifyRoute(teleports);
  assert(reduced.length <= ROUTE_TUNING.maxSamples);
  assert.equal(reduced[0].t, teleports[0].t); assert.equal(reduced.at(-1).t, teleports.at(-1).t);
  assert.equal(reduced[1].breakBefore, true);
});

// The real persisted store uses this isolated storage, never a player's save.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};
globalThis.window = { localStorage: globalThis.localStorage };
const { useExpeditionStore, annotationsForCase } = await import("../../lib/expedition/store.ts");
const store = useExpeditionStore;
check("10000 appended route samples remain bounded in the real persisted store", () => {
  store.getState().begin({ id: "survey-stress", caseId: "case-08", route: [], incidents: [{ ...longRoute[incidentIndex] }] });
  for (const sample of longRoute) store.getState().appendRoute(sample);
  const route = store.getState().active.route;
  assert(route.length <= ROUTE_TUNING.maxSamples);
  assert.equal(route[0].t, longRoute[0].t);
  assert.equal(route.at(-1).t, longRoute.at(-1).t);
  assert(route.some((p) => p.t === longRoute[incidentIndex].t), "stored route lost the sample nearest an incident");
  for (const index of [2499, 4999, 7499]) assert(route.some((p) => Math.hypot(p.x - longRoute[index].x, p.z - longRoute[index].z) < 1e-9), `stored route lost corner ${index}`);
  const serializedRoute = JSON.parse(storage.get("vp.expedition.v1")).state.active.route;
  assert(serializedRoute.length <= 420);
  assert.equal(serializedRoute.filter((p, i) => i > 0 && routeBreak(serializedRoute[i - 1], p)).length, 2, "persisted compaction created gaps");
  store.setState({ active: null });
});
const annotation = makeSurveyAnnotation("case-08", p(4.25, 8, -3.75), "danger");
check("all seven annotation categories support optional title/text and exact feet coordinates", () => {
  for (const kind of Object.keys(ANNOTATION_LABELS)) {
    const a = makeSurveyAnnotation("case-08", p(4.25, 8, -3.75), kind);
    assert.equal(a.title, ANNOTATION_LABELS[kind]); assert.equal(a.note, "");
    assert.equal(a.x, 4.25); assert.equal(a.y, 8); assert.equal(a.z, -3.75);
  }
  assert.throws(() => makeSurveyAnnotation("case-08", p(1, NaN, 1), "danger"));
});
check("create and edit persist without changing position or crossing case boundaries", () => {
  store.getState().addAnnotation(annotation);
  store.getState().addAnnotation(makeSurveyAnnotation("case-14", p(1, -9, 1), "route"));
  store.getState().updateAnnotation(annotation.id, { title: "Loose stair", note: "Return with care", kind: "revisit" });
  assert.equal(annotationsForCase("case-08").length, 1);
  const saved = JSON.parse(storage.get("vp.expedition.v1")).state.annotations.find((a) => a.id === annotation.id);
  assert.equal(saved.title, "Loose stair"); assert.equal(saved.kind, "revisit");
  assert.equal(saved.y, 8); assert.equal(saved.z, -3.75);
});
const persisted = storage.get("vp.expedition.v1");
store.setState({ annotations: [] });
storage.set("vp.expedition.v1", persisted);
await store.persist.rehydrate();
check("rehydration restores edited annotations and floor coordinates", () => {
  const saved = annotationsForCase("case-08")[0];
  assert.equal(saved.id, annotation.id); assert.equal(saved.note, "Return with care"); assert.equal(saved.y, 8);
});
store.getState().removeAnnotation(annotation.id);
await store.persist.rehydrate();
check("deletion survives rehydration and preserves other cases", () => {
  assert.equal(annotationsForCase("case-08").length, 0);
  assert.equal(annotationsForCase("case-14").length, 1);
});
console.log(`${checks} survey checks passed`);
