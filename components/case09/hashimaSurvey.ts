import geography from "./hashimaGeography.json";
export type Point = readonly [number, number];
export interface SurveyBuilding {
  id: string;
  sourceId: string;
  footprint: readonly Point[];
  holes: readonly (readonly Point[])[];
  x: number;
  z: number;
  width: number;
  depth: number;
  floors: number;
  base: number;
  kind: "housing" | "school" | "industrial" | "hospital";
  ruined: boolean;
}
// Floor counts cross-checked against the museum / numbered plan, NOT inferred
// from the inconsistent OSM height tags. Base levels remain photo estimates.
const identities: readonly (readonly [
  string,
  string,
  number,
  number,
  SurveyBuilding["kind"]?,
  boolean?,
])[] = [
  ["30", "r2576326", 7, 4],
  ["31", "163051374", 7, 4],
  // Differentiated ridge construction levels: GSI broad elevations, Japan Time
  // Atlas independent estimates and 2012 photographs. Not centimetric surveys.
  ["25", "190946522", 5, 10.8],
  ["3", "190946506", 4, 27.6],
  ["14", "190946528", 5, 19.2],
  ["13", "190946529", 4, 16.5],
  ["2", "507180771", 3, 25.1],
  ["1", "190946526", 1, 28.4, "industrial"],
  ["8", "507180736", 3, 25.4, "housing", true],
  ["12", "507180735", 3, 13.9, "housing", true],
  ["16", "507180760", 9, 4],
  ["17", "507180761", 9, 4],
  ["18", "507180762", 9, 4],
  ["19", "507180763", 9, 4],
  ["20", "190947084", 9, 4],
  ["stair-head-A", "507180757", 9, 4],
  ["stair-head-B", "507180758", 9, 4],
  ["stair-head-C", "507180759", 9, 4],
  ["stair-head-D", "932129934", 9, 4],
  ["21", "191502694", 6, 4],
  ["22", "190947080", 7, 4],
  ["39", "190947083", 4, 4],
  ["48", "191502691", 6, 4],
  ["51", "190947081", 8, 4],
  ["56", "190946519", 3, 4],
  ["57", "191502695", 1, 4, "housing", true],
  ["59", "190946520", 5, 4],
  ["60", "507180770", 5, 4],
  ["61", "507180769", 5, 4],
  ["65", "190946508", 9, 4, "housing", true],
  ["66", "190946525", 4, 4],
  ["67", "r2576328", 4, 4],
  ["68", "190946518", 2, 4, "hospital"],
  ["69", "190946515", 4, 4, "hospital"],
  ["school-70", "191502692", 7, 4, "school"],
  ["gym-71", "190946507", 2, 4, "industrial", true],
  ["fitter", "190946524", 2, 4, "industrial", true],
  ["office", "507180765", 2, 4, "industrial", true],
  ["management", "507180766", 2, 4, "industrial", true],
  ["meeting", "507180767", 1, 4, "industrial", true],
  ["winder", "191468789", 2, 4, "industrial", true],
  ["filter", "191468790", 2, 4, "industrial", true],
  ["substation", "191468792", 1, 4, "industrial", true],
  ["blower", "507180749", 1, 4, "industrial", true],
  ["dolphin-south", "507180772", 1, 4, "industrial", true],
  ["shaft2-bunker", "507180764", 2, 4, "industrial", true],
  ["seawall-workshop", "507180773", 1, 4, "industrial", true],
  ["flotation", "507180750", 1, 4, "industrial", true],
  ["compressor", "507180751", 1, 4, "industrial", true],
  ["fourth-shaft", "507180752", 1, 4, "industrial", true],
  ["fan", "507180753", 1, 4, "industrial", true],
  ["east-store", "190946527", 1, 4, "industrial", true],
  ["north-store", "507180746", 1, 4, "industrial", true],
  ["water-reservoir", "507180756", 1, 35.8, "industrial"],
];
export const SURVEY_BUILDINGS: readonly SurveyBuilding[] = identities.map(
  ([id, sourceId, floors, base, kind = "housing", ruined = false]) => {
    const source = geography.records.find((r) => r.id === sourceId);
    if (!source) throw Error(`Missing Hashima footprint ${sourceId}`);
    const footprint = source.points.map((p) => [p[0], p[1]] as const),
      holes = ("holes" in source ? (source.holes ?? []) : []).map((r) =>
        r.map((p) => [p[0], p[1]] as const),
      );
    const xs = footprint.map((p) => p[0]),
      zs = footprint.map((p) => p[1]),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs);
    return {
      id,
      sourceId,
      footprint,
      holes,
      x: (x0 + x1) / 2,
      z: (z0 + z1) / 2,
      width: x1 - x0,
      depth: z1 - z0,
      floors,
      base,
      kind,
      ruined,
    };
  },
);
export function inRing(x: number, z: number, ring: readonly Point[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j];
    if (
      a[1] > z !== b[1] > z &&
      x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside;
  }
  return inside;
}
export function inBuilding(x: number, z: number, b: SurveyBuilding) {
  return inRing(x, z, b.footprint) && !b.holes.some((h) => inRing(x, z, h));
}
export const COAST: readonly Point[] = geography.coast.map(
  (p) => [p[0], p[1]] as const,
);
export const SOURCE_GEOGRAPHY = geography;
export const PIER = geography.records
  .find((r) => r.id === "192465234")!
  .points.map((p) => [p[0], p[1]] as const);
export const BEACON = { x: -4.5, z: 83.5, base: 34.2, height: 10 };
export const SHRINE = { x: -4.14, z: -84.79, base: 28.4 };
