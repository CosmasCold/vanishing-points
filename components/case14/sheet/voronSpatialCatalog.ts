// Authoritative survey catalogue for Case 14: Voron-2.
// Generated from the same plan the 3D scene is built from (components/case14/voronLayout.ts),
// so the sheet, the colliders and the world can never drift apart.

import {
  Point,
  SurveyBBox,
  CatalogBuilding,
  BuildingFloorPlan,
  SurveyRoom,
  SurveyPortal,
  CirculationRoute,
  UndergroundGallery,
  InvestigationSpot,
  TopoContour,
} from "../../shared/survey/surveyTypes";
import {
  VORON_BUILDINGS,
  VORON_UNDERGROUND,
  VORON_ROADS,
  VORON_STAIRS,
  VORON_ARRAYS,
  VORON_GALLERY,
  VORON_SPAWN,
  VORON_LAMP_POSITION,
  rectX0,
  rectX1,
  rectZ0,
  rectZ1,
  BuildingSpec,
  RoomSpec,
} from "../voronLayout";
import { VORON_ANCHORS } from "../VoronInvestigationAnchors";

export const VORON_MAP_BBOX: SurveyBBox = {
  minX: -215,
  maxX: 285,
  minZ: -205,
  maxZ: 258,
  width: 500,
  height: 463,
};

export const VORON_UNDERGROUND_BBOX: SurveyBBox = {
  minX: -58,
  maxX: 116,
  minZ: -136,
  maxZ: -42,
  width: 174,
  height: 94,
};

export const VORON_SITE_BOUNDARY: readonly Point[] = [
  [-215, -205],
  [285, -205],
  [285, 258],
  [-215, 258],
];

export const VORON_TOPO_CONTOURS: readonly TopoContour[] = [
  {
    elevation: 4,
    paths: ["M-215,-96 Q-120,-108 -30,-100 Q80,-92 180,-104 Q240,-112 285,-100"],
    label: "+4 m forest rise north of the reservation",
  },
  {
    elevation: 8,
    paths: ["M-215,236 Q-90,248 20,240 Q140,232 285,244"],
    label: "+8 m approach ridge",
  },
  {
    elevation: 6,
    paths: ["M-215,120 Q-160,132 -110,124", "M196,60 Q238,72 285,64"],
    label: "+6 m lateral moraine",
  },
];

function rectPolygon(rect: readonly [number, number, number, number]): Point[] {
  return [
    [rectX0(rect), rectZ0(rect)],
    [rectX1(rect), rectZ0(rect)],
    [rectX1(rect), rectZ1(rect)],
    [rectX0(rect), rectZ1(rect)],
  ];
}

function roomPolygon(room: RoomSpec): Point[] {
  return rectPolygon(room.rect);
}

const floorLabel = (b: BuildingSpec, index: number) => b.levels[index].label;

function floorPlans(b: BuildingSpec): BuildingFloorPlan[] {
  return b.levels.map((level, li) => {
    const rooms: SurveyRoom[] = level.rooms.map((room) => ({
      id: room.id,
      name: room.name,
      cyrillicName: room.cyrillic,
      bounds: roomPolygon(room),
      center: [(rectX0(room.rect) + rectX1(room.rect)) / 2, (rectZ0(room.rect) + rectZ1(room.rect)) / 2],
      purpose: room.note ?? `${room.kind} space`,
      accessible: !room.secret,
      isSecret: room.secret,
    }));

    const portals: SurveyPortal[] = [];
    level.rooms.forEach((room) => {
      (room.doors ?? []).forEach((d, i) => {
        const x = d.side === "e" ? rectX1(room.rect) : d.side === "w" ? rectX0(room.rect) : d.at;
        const z = d.side === "s" ? rectZ1(room.rect) : d.side === "n" ? rectZ0(room.rect) : d.at;
        portals.push({
          id: `${room.id}-door-${i}`,
          name: `${room.name} door`,
          x,
          z,
          floor: level.label,
          type: "ground",
          accessible: true,
        });
      });
    });
    if (li === 0) {
      b.doors.forEach((d, i) => {
        const x = d.side === "e" ? rectX1(b.rect) : d.side === "w" ? rectX0(b.rect) : d.at;
        const z = d.side === "s" ? rectZ1(b.rect) : d.side === "n" ? rectZ0(b.rect) : d.at;
        portals.push({ id: `${b.id}-ext-${i}`, name: "External entrance", x, z, floor: 0, type: "ground", accessible: true });
      });
    }

    const stairs = VORON_STAIRS.filter((s) => {
      const cx = (rectX0(s.rect) + rectX1(s.rect)) / 2;
      const cz = (rectZ0(s.rect) + rectZ1(s.rect)) / 2;
      return (
        cx >= rectX0(b.rect) - 1 &&
        cx <= rectX1(b.rect) + 1 &&
        cz >= rectZ0(b.rect) - 1 &&
        cz <= rectZ1(b.rect) + 1 &&
        Math.abs(s.lowY - level.y) < 1.2
      );
    }).map((s) => ({
      id: s.id,
      label: s.label,
      x: (rectX0(s.rect) + rectX1(s.rect)) / 2,
      z: (rectZ0(s.rect) + rectZ1(s.rect)) / 2,
      connectsTo: `${s.lowY.toFixed(2)} m → ${s.highY.toFixed(2)} m`,
    }));

    return {
      floorNumber: li,
      floorLabel: level.label,
      elevationMsl: level.y,
      footprint: rectPolygon(b.rect),
      rooms,
      portals,
      stairs,
      notes: `${level.rooms.length} surveyed compartments · clear height ${level.height.toFixed(1)} m`,
    };
  });
}

export const VORON_BUILDINGS_CATALOG: readonly CatalogBuilding[] = VORON_BUILDINGS.map((b) => {
  const cx = (rectX0(b.rect) + rectX1(b.rect)) / 2;
  const cz = (rectZ0(b.rect) + rectZ1(b.rect)) / 2;
  const levels = b.levels;
  return {
    id: b.id,
    sourceId: b.number,
    numberLabel: b.number,
    title: b.title,
    cyrillicName: b.cyrillic,
    historicalRole: b.role,
    category:
      b.category === "technical" || b.category === "command"
        ? "industrial"
        : b.category === "utility"
          ? "infrastructure"
          : b.category === "security"
            ? "civic"
            : "residential",
    structureType:
      b.finish === "brick"
        ? "Soviet silicate brick masonry on a reinforced concrete plinth; precast floor slabs."
        : b.finish === "render"
          ? "Rendered masonry with a reinforced concrete frame and timber roof structure."
          : b.finish === "steel"
            ? "Structural steel portal frame with corrugated cladding and a sheet roof."
            : "Cast in-situ reinforced concrete frame with infill panels.",
    yearBuilt: b.number.startsWith("R") || b.number.startsWith("S") ? "1962" : b.number.startsWith("K") ? "1968" : "1974",
    floors: levels.length,
    accessibleFloors: levels.map((l, i) => (i === 0 ? 1 : i + 1)),
    baseY: levels[0].y,
    roofY: b.roofY,
    centroid: [cx, cz],
    width: rectX1(b.rect) - rectX0(b.rect),
    depth: rectZ1(b.rect) - rectZ0(b.rect),
    footprint: rectPolygon(b.rect),
    portals: [
      ...b.doors.map((d, i) => ({
        id: `${b.id}-portal-${i}`,
        name: i === 0 ? "Main entrance" : "Service entrance",
        x: d.side === "e" ? rectX1(b.rect) : d.side === "w" ? rectX0(b.rect) : d.at,
        z: d.side === "s" ? rectZ1(b.rect) : d.side === "n" ? rectZ0(b.rect) : d.at,
        floor: 1,
        type: "ground" as const,
        accessible: true,
      })),
    ],
    connections: [
      "Site service road",
      b.anchorId ? "Investigation anchor recorded inside" : "Surveyed interior",
    ],
    surveyCondition: b.condition,
    hasAccessibleInterior: true,
    floorPlans: floorPlans(b),
    investigationAnchorId: b.anchorId,
  };
});

export const VORON_BUILDING_BY_ID: Record<string, CatalogBuilding> = Object.fromEntries(
  VORON_BUILDINGS_CATALOG.map((b) => [b.id, b]),
);

const galleryType = (kind: RoomSpec["kind"]): UndergroundGallery["type"] => {
  switch (kind) {
    case "switchgear":
      return "substation";
    case "plant":
      return "ventilationShaft";
    case "vault":
    case "recording":
    case "classified":
    case "investigation":
      return "archivalVault";
    case "stairs":
      return "portalDecline";
    default:
      return "mainHaulageDrift";
  }
};

export const VORON_UNDERGROUND_GALLERIES: readonly UndergroundGallery[] = VORON_UNDERGROUND.flatMap((level) =>
  level.rooms.map((room) => ({
    id: room.id,
    name: room.name,
    cyrillicName: room.cyrillic,
    level: level.id,
    levelLabel: level.label,
    depthY: level.depth,
    type: galleryType(room.kind),
    footprint: roomPolygon(room),
    center: [(rectX0(room.rect) + rectX1(room.rect)) / 2, (rectZ0(room.rect) + rectZ1(room.rect)) / 2],
    supportType:
      level.depth < -12
        ? "Cast reinforced concrete box, 600 mm walls, sealed construction joints"
        : level.depth < -7
          ? "Reinforced concrete shell with blast-resistant door frames"
          : "Reinforced concrete gallery with cast cable trench",
    status: "accessible" as const,
    description: room.note ?? `${level.label} · clear height ${level.height.toFixed(1)} m`,
    isSecret: Boolean(room.secret),
    investigationAnchorId:
      room.id === "b3-documents"
        ? "anchor-archive-dossier"
        : room.id === "b3-recording"
          ? "anchor-transmission-record"
          : room.id === "b3-investigation"
            ? "anchor-investigation-table"
            : undefined,
  })),
);

export const VORON_GALLERY_BY_ID: Record<string, UndergroundGallery> = Object.fromEntries(
  VORON_UNDERGROUND_GALLERIES.map((g) => [g.id, g]),
);

export const VORON_CIRCULATION_ROUTES: readonly CirculationRoute[] = [
  ...VORON_ROADS.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.kind === "track" || r.kind === "path" ? ("path" as const) : ("road" as const),
    from: (r.w >= r.d ? [r.x - r.w / 2, r.z] : [r.x, r.z - r.d / 2]) as Point,
    to: (r.w >= r.d ? [r.x + r.w / 2, r.z] : [r.x, r.z + r.d / 2]) as Point,
    y0: 0,
    y1: 0,
    width: Math.min(r.w, r.d),
    description: `${r.w.toFixed(1)} × ${r.d.toFixed(1)} m hardstanding, drainage shoulders both sides.`,
  })),
  ...VORON_STAIRS.map((s) => ({
    id: `stair-${s.id}`,
    name: s.label,
    type: "stair" as const,
    from: [rectX0(s.rect), rectZ0(s.rect)] as Point,
    to: [rectX1(s.rect), rectZ1(s.rect)] as Point,
    y0: s.lowY,
    y1: s.highY,
    width: Math.min(rectX1(s.rect) - rectX0(s.rect), rectZ1(s.rect) - rectZ0(s.rect)),
    steps: Math.max(6, Math.round(Math.abs(s.highY - s.lowY) / 0.26)),
    description: `${Math.abs(s.highY - s.lowY).toFixed(1)} m vertical circulation.`,
  })),
  // Buried 6 kV cable duct from P-1 west wall into the U-1 main switch house.
  {
    id: "substation-cable-duct",
    name: "Substation underground cable duct",
    type: "pipeGantry" as const,
    from: [142.5, -68] as Point,
    to: [140, -50] as Point,
    y0: 0,
    y1: 0,
    width: 1.3,
    description: "Buried 6 kV cable conduit in a concrete trench with junction chamber, linking P-1 to the U-1 main switch house.",
  },
];

export const VORON_ROUTE_BY_ID: Record<string, CirculationRoute> = Object.fromEntries(
  VORON_CIRCULATION_ROUTES.map((r) => [r.id, r]),
);

export const VORON_INVESTIGATION_POINTS: readonly InvestigationSpot[] = [
  {
    id: "spawn",
    name: "Secure approach road",
    cyrillicName: "Подъездная дорога",
    x: VORON_SPAWN.position[0],
    z: VORON_SPAWN.position[2],
    y: 0,
    type: "spawn",
    description: "Investigators arrive on the forest approach, south of the checkpoint.",
  },
  {
    id: "lamp",
    name: "Victorian Return Lamp",
    x: VORON_LAMP_POSITION[0],
    z: VORON_LAMP_POSITION[2],
    y: 0,
    type: "lamp",
    description: "Recurring return landmark beside the checkpoint barrier.",
  },
  ...VORON_ANCHORS.filter((a) => a.type !== "portal").map((a) => ({
    id: a.id,
    name: a.label,
    x: a.position[0],
    z: a.position[2],
    y: a.position[1],
    type: "evidence" as const,
    description: a.subtitle,
  })),
];

export const VORON_SPOT_BY_ID: Record<string, InvestigationSpot> = Object.fromEntries(
  VORON_INVESTIGATION_POINTS.map((s) => [s.id, s]),
);

/* ------------------------------------------------------------------ */
/* Radar engineering view                                              */
/* ------------------------------------------------------------------ */

export interface RadarFeature {
  id: string;
  name: string;
  cyrillic?: string;
  x: number;
  z: number;
  elevation: string;
  structure: string;
  note: string;
}

export const VORON_RADAR_FEATURES: readonly RadarFeature[] = [
  {
    id: "ant-1",
    name: "Low-band receiving curtain",
    cyrillic: "АНТ-1 · Приёмная антенна НЧ",
    x: -32,
    z: -168,
    elevation: "0 → 140 m",
    structure: "Five welded lattice masts at 68 m centres, X-braced panels at 8 m, 275 m frontage.",
    note: "Driven cage dipoles on a 6.5 m stand-off in front of a galvanised wire reflector, fed by open ladder line.",
  },
  {
    id: "ant-2",
    name: "High-band receiving curtain",
    cyrillic: "АНТ-2 · Приёмная антенна ВЧ",
    x: 188,
    z: -150,
    elevation: "0 → 90 m",
    structure: "Three lattice masts at 70 m centres, 140 m frontage.",
    note: "Shorter curtain for the upper band; the array is electrically steered, with no moving parts.",
  },
  {
    id: "gallery",
    name: "Inspection gallery",
    cyrillic: "Галерея обслуживания",
    x: (VORON_GALLERY.rect[0] + VORON_GALLERY.rect[2]) / 2,
    z: -153,
    elevation: "12 m",
    structure: "Steel deck on 340 mm square columns, 9 m bays, handrails to both edges.",
    note: "The one deliberately accessible elevated route: a 20 m stair from the antenna field to a 69 m gallery.",
  },
  {
    id: "foundations",
    name: "Mast foundations",
    cyrillic: "Фундаменты опор",
    x: -170,
    z: -168,
    elevation: "+2.3 m",
    structure: "Reinforced concrete anchor blocks, 8.6 × 10.6 m, on four guy anchors per mast.",
    note: "Plinths stand proud of the clearing; anchor bolts are visible and corroded.",
  },
  {
    id: "feeders",
    name: "Open-wire feeder run",
    cyrillic: "Фидерный тракт",
    x: -60,
    z: -160,
    elevation: "ground",
    structure: "Galvanised trays on insulators, cable head house at the foot of the field.",
    note: "Feeder galleries continue underground to the receiver hall and the B1 cable gallery.",
  },
  {
    id: "cablehead",
    name: "Cable head house",
    cyrillic: "Кабельный ввод",
    x: 2,
    z: -129,
    elevation: "4.4 m",
    structure: "Concrete chamber, four porcelain bushings, steel door.",
    note: "The physical boundary between the antenna field and the receiver complex.",
  },
  {
    id: "substation-transmission",
    name: "110 kV incoming transmission corridor",
    cyrillic: "ВВОД 110 кВ · ВОСТОЧНАЯ ЛЭП → КВАРТА П-1",
    x: 224,
    z: -97,
    elevation: "ground → +9 m",
    structure: "Three lattice portal pylons approaching from the east forest corridor, terminating on the 110 kV yard gantry at P-1.",
    note: "An external supply corridor from beyond the east perimeter. Its current electrical state is not indicated by the presence of the wires.",
  },
  {
    id: "substation-yard",
    name: "P-1 switchyard",
    cyrillic: "ЩИТОВАЯ П-1 · 110 кВ / 6 кВ",
    x: 177,
    z: -97,
    elevation: "ground",
    structure: "Two 110 kV / 6 kV power transformers on oil-containment bund, 110 kV outdoor circuit breakers, busbar gantry and surge arresters.",
    note: "Located in the north-east power district, connected to technical-cross by road and to U-1 by a buried 6 kV cable duct.",
  },
];

export const RADAR_FEATURE_BY_ID: Record<string, RadarFeature> = Object.fromEntries(
  VORON_RADAR_FEATURES.map((f) => [f.id, f]),
);

export const VORON_ARRAY_SUMMARY = VORON_ARRAYS.map((a) => ({
  id: a.id,
  designation: a.designation,
  title: a.title,
  band: a.band,
  height: a.height,
  width: a.x1 - a.x0,
  masts: a.mastXs.length,
  z: a.z,
}));
