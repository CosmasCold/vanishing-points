/**
 * Kamen-12 survey catalog. Every entry is derived from the same constants the
 * renderer and collision solver use, so the map cannot drift from the scene.
 */
import {
  AIRFIELD,
  ENTRY_TUNNELS,
  GALLERIES,
  KAMEN_LAMP_POSITION,
  KAMEN_SPAWN,
  PORTALS,
  RADAR_TERRACE,
  ROOMS,
  RUNWAYS,
  TAXIWAY,
  KamenRoom,
} from "../kamenLayout";
import { SurveyBBox, Point } from "../../shared/survey/surveyTypes";

export const KAMEN_SURFACE_BBOX: SurveyBBox = {
  minX: -400, maxX: 400, minZ: -220, maxZ: 400, width: 800, height: 620,
};

export const KAMEN_UNDERGROUND_BBOX: SurveyBBox = {
  minX: -220, maxX: 330, minZ: -450, maxZ: -10, width: 550, height: 440,
};

export const KAMEN_LEVEL_BBOX: SurveyBBox = {
  minX: -220, maxX: 330, minZ: -450, maxZ: -290, width: 550, height: 160,
};

export type KamenCategory =
  | "aircraft"
  | "tunnel"
  | "maintenance"
  | "technical"
  | "command"
  | "personnel"
  | "archive"
  | "surface"
  | "circulation";

export interface KamenSurveyItem {
  id: string;
  name: string;
  code?: string;
  category: KamenCategory;
  rect: { x0: number; x1: number; z0: number; z1: number };
  level: number;
  levelLabel: string;
  description: string;
  investigationId?: string;
  secret?: boolean;
}

const roomCategory = (r: KamenRoom): KamenCategory => {
  switch (r.category) {
    case "maintenance": return "maintenance";
    case "technical": return "technical";
    case "command": return "command";
    case "personnel": return "personnel";
    case "archive": return "archive";
    case "surface": return "surface";
    default: return "circulation";
  }
};

export const KAMEN_GALLERY_ITEMS: KamenSurveyItem[] = GALLERIES.map((g, i) => ({
  id: g.id,
  name: g.name,
  code: `G-${i + 1}`,
  category: "aircraft",
  rect: { x0: g.x0, x1: g.x1, z0: g.z0, z1: g.z1 },
  level: g.level,
  levelLabel: g.levelLabel,
  description: g.description,
}));

export const KAMEN_TUNNEL_ITEMS: KamenSurveyItem[] = ENTRY_TUNNELS.map((t, i) => ({
  id: t.id,
  name: `Entry Tunnel ${String.fromCharCode(65 + i)}`,
  code: `T-${i + 1}`,
  category: "tunnel",
  rect: { x0: t.x0, x1: t.x1, z0: t.z0, z1: t.z1 },
  level: 0,
  levelLabel: "Aircraft Level · ±0.00",
  description:
    "Aircraft clearance tunnel connecting the portal threshold to the main gallery. 26 m clear span at the crown, 21 m headroom, with a drained central channel.",
}));

export const KAMEN_ROOM_ITEMS: KamenSurveyItem[] = ROOMS.map((r, i) => ({
  id: r.id,
  name: r.name,
  code: `R-${String(i + 1).padStart(2, "0")}`,
  category: roomCategory(r),
  rect: { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 },
  level: r.floor,
  levelLabel:
    r.floor < -3 ? "Archive Level · −6.00" : r.floor > 3 ? "Radar Terrace · +18.00" : "Aircraft Level · ±0.00",
  description: r.description,
  investigationId: r.investigationAnchorId,
  secret: r.category === "archive",
}));

export const KAMEN_SURFACE_ITEMS: KamenSurveyItem[] = [
  ...RUNWAYS.map((r) => ({
    id: r.id,
    name: r.name,
    category: "surface" as const,
    rect: { x0: r.x - r.width / 2, x1: r.x + r.width / 2, z0: r.z0, z1: r.z1 },
    level: 0,
    levelLabel: "Airfield Datum · ±0.00",
    description:
      "Concrete runway, 44 m wide, on 6 m precast bays. Threshold bars, centreline, edge lighting and shoulder drainage survive; the surface is heaved and weed-split.",
  })),
  {
    id: "apron",
    name: "Main Apron & Taxiway Spine",
    category: "surface",
    rect: { x0: -280, x1: 280, z0: -36, z1: 30 },
    level: 0,
    levelLabel: "Airfield Datum · ±0.00",
    description:
      "Aircraft apron serving all four portals, linked east–west at Z +40 and north to both runway thresholds.",
  },
  {
    id: "radar-bench",
    name: "Radar Installation",
    category: "technical",
    rect: {
      x0: RADAR_TERRACE.x - RADAR_TERRACE.width / 2,
      x1: RADAR_TERRACE.x + RADAR_TERRACE.width / 2,
      z0: RADAR_TERRACE.z - RADAR_TERRACE.depth / 2,
      z1: RADAR_TERRACE.z + RADAR_TERRACE.depth / 2,
    },
    level: 18,
    levelLabel: "Radar Terrace · +18.00",
    description:
      "Raised control and search-radar bench cut into the eastern limestone shoulder, reached by a graded vehicle ramp from the perimeter road.",
  },
  {
    id: "compound",
    name: "Surface Barracks Compound",
    category: "surface",
    rect: { x0: -250, x1: -118, z0: 142, z1: 242 },
    level: 0,
    levelLabel: "Compound Datum · ±0.00",
    description:
      "Guardhouse, administration, accommodation, vehicle workshop and stores grouped around a formal gravel yard west of the airfield.",
  },
];

export const ALL_KAMEN_ITEMS: KamenSurveyItem[] = [
  ...KAMEN_SURFACE_ITEMS,
  ...KAMEN_GALLERY_ITEMS,
  ...KAMEN_TUNNEL_ITEMS,
  ...KAMEN_ROOM_ITEMS,
];

export const ITEM_BY_ID: Record<string, KamenSurveyItem> = Object.fromEntries(
  ALL_KAMEN_ITEMS.map((i) => [i.id, i]),
);

export const KAMEN_PORTAL_POINTS = PORTALS.map((p) => ({
  id: p.id,
  name: p.name,
  x: p.x,
  z: -34,
  width: p.width,
  doorState: p.doorState,
  note: p.note,
}));

export const KAMEN_SPOTS = [
  { id: "spawn", name: "Arrival — Airfield Threshold", x: KAMEN_SPAWN.position[0], z: KAMEN_SPAWN.position[2], type: "spawn" as const },
  { id: "lamp", name: "Victorian Return Lamp", x: KAMEN_LAMP_POSITION[0], z: KAMEN_LAMP_POSITION[2], type: "lamp" as const },
  { id: "evidence-guard", name: "Movement Control Log", x: -231, z: 207, type: "evidence" as const },
  { id: "evidence-ops", name: "Aircraft Movement Register", x: 216, z: 190, type: "evidence" as const },
  { id: "evidence-gallery", name: "Towing Clearance Board", x: -4, z: -170, type: "evidence" as const },
  { id: "evidence-maint", name: "Engine Change Work Order", x: 242, z: -262, type: "evidence" as const },
  { id: "evidence-command", name: "Operations Plot Sheet", x: -46, z: -358, type: "evidence" as const },
  { id: "evidence-comms", name: "Relay Watch Record", x: 12, z: -360, type: "evidence" as const },
  { id: "evidence-quarters", name: "Billet Allocation Sheet", x: 100, z: -374, type: "evidence" as const },
  { id: "evidence-archive", name: "Sealed Annex Inventory", x: -140, z: -378, type: "evidence" as const },
];

/** Simplified mountain footprint for the surface sheet (world coords). */
export const MOUNTAIN_FOOTPRINT: Point[] = [
  [-420, -220], [-400, -140], [-330, -80], [-250, -48], [-150, -40], [-40, -38],
  [80, -40], [180, -46], [280, -60], [360, -100], [410, -170], [420, -220],
];

/** Constructed subterranean outlines used by the underground sheet. */
export const UNDERGROUND_OUTLINE: Point[] = [
  [-210, -198], [-210, -160], [-165, -160], [-165, -33], [-135, -33], [-135, -160],
  [-65, -160], [-65, -33], [-35, -33], [-35, -160], [35, -160], [35, -33],
  [65, -33], [65, -160], [135, -160], [135, -33], [165, -33], [165, -160],
  [210, -160], [210, -198], [150, -198], [150, -300], [150, -326], [150, -326],
  [34, -326], [34, -381], [-18, -381], [-18, -326], [-54, -326], [-54, -400],
  [-96, -400], [-96, -402], [-178, -402], [-178, -340], [-210, -340],
  [-210, -198],
];

export const CIRCULATION_ROUTES = [
  {
    id: "rwy-a-circulation",
    name: "Western Runway Circuit",
    points: [[-150, 300], [-150, 90], [-60, 40], [-150, 6], [-150, 40]] as Point[],
    description: "Approach from the west runway threshold, taxi via the spine and apron into Portal A.",
  },
  {
    id: "rwy-b-circulation",
    name: "Eastern Runway Circuit",
    points: [[150, 300], [150, 90], [60, 40], [150, 6], [150, 40]] as Point[],
    description: "Eastern threshold circuit to Portal C, with a turning pad in front of the mouth.",
  },
  {
    id: "gallery-circulation",
    name: "Aircraft Circulation Spine",
    points: [[-210, -179], [210, -179]] as Point[],
    description: "420 m main gallery; 38 m clear span with a 30 m turning circle at each junction.",
  },
];

/** Utility runs are drawn only where pipes/ducts actually exist. */
export const UTILITY_RUNS = [
  { id: "u-cable", name: "Main cable tray", points: [[-208, -161], [208, -161]] as Point[], kind: "cable" },
  { id: "u-water", name: "Fire main", points: [[-208, -197], [208, -197]] as Point[], kind: "water" },
  { id: "u-vent", name: "Ventilation shaft A", points: [[-280, -192], [-280, -40]] as Point[], kind: "duct" },
  { id: "u-vent2", name: "Ventilation shaft B", points: [[-262, -192], [-262, -40]] as Point[], kind: "duct" },
  { id: "u-north", name: "North gallery services", points: [[-150, -313], [150, -313]] as Point[], kind: "cable" },
];
