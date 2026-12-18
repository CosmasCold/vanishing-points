/**
 * Villa Epecuén (case-11) — layout, terrain, street grid and building
 * programme.
 *
 * Coordinate frame (metres, layout-local):
 * - Origin (0, 0): the historic town centre, on the Avenida de Mayo at the
 *   crossing of the station road. The old railway halt sits east of it.
 * - Vertical datum: y = 0 is the present-day surface of Laguna Epecuén.
 *   The reclaimed town floor stands at about +2.1 m above that water level,
 *   the flood dyke crest at +2.9 m, the exposed salt flat falls from +2.0 m
 *   (at the dyke) to 0 m at the present waterline.
 * - +X east (inland, toward the railway and the pampa).
 * - -X west (toward the lake).
 * - -Z north, +Z south (along the former shore).
 *
 * Research basis: docs/environments/case11/VILLA_EPECUEN_RESEARCH.md.
 * Documented anchors used here: the town stood on the lagoon's eastern
 * margin about 7 km north of Carhué; a protective earth dyke ran between the
 * town and the water and was raised yearly (over 4 m by 1985); the dyke gave
 * way on 10 November 1985 and the town lay under up to ~10 m of salt water
 * until the dry cycle re-exposed it from about 2004. The Sarmiento railway
 * served the town, and the streets were named after the Buenos Aires
 * microcentro (Avenida de Mayo was the main street).
 *
 * Everything below the documented anchors is an explicit spatial
 * interpretation: the street grid is a plausible regular resort grid, not a
 * surveyed plan, and no building footprint is presented as exact.
 *
 * Phase 2 note: walls, openings, floors and colliders moved to
 * `villaArchitecture.ts` (buildings) and `villaEpecuenTraversal.ts` (walker),
 * so this file stays a data-only description of the town.
 */

import type { TerrainWalkerConfig } from "../shared/terrainCollision";

export const LAKE_LEVEL = 0;
export const TOWN_FLOOR = 2.1;
export const DYKE_X = -150;
export const DYKE_CREST = 2.9;

export type Point = readonly [number, number];

// ---------------------------------------------------------------------------
// Deterministic relief
// ---------------------------------------------------------------------------

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function vnoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** The 1985 flood dyke runs north–south; it is breached south of the centre. */
export function dykeBreach(z: number): number {
  // 0 = intact crest, 1 = fully washed through (a 46 m gap at z ≈ +58).
  const gap = 1 - smooth(36, 80, Math.abs(z - 58));
  return gap;
}

export function dykeCrestHeight(z: number): number {
  const breach = dykeBreach(z);
  return DYKE_CREST - breach * 2.35;
}

/** Salt polygons on the exposed lakebed (pale, cracked crust). */
function saltRidges(x: number, z: number): number {
  const cell = 11;
  const px = x / cell;
  const pz = z / cell;
  const edge =
    Math.abs(px - Math.round(px)) + Math.abs(pz - Math.round(pz));
  return Math.max(0, 0.055 - edge * 0.06);
}

/** Terrain height at (x, z). The only source of ground and water depth. */
export function groundHeight(x: number, z: number): number {
  let h: number;

  if (x >= DYKE_X) {
    // Town terrace: almost level pampas ground, a very gentle rise inland.
    h = TOWN_FLOOR + Math.max(0, x - DYKE_X) * 0.0018;
    const ripple =
      0.07 * Math.sin(x * 0.043 + 0.6) * Math.cos(z * 0.031 - 0.2) +
      0.035 * (vnoise(x * 0.07, z * 0.07) - 0.5);
    h += ripple * smooth(20, 90, Math.abs(x - DYKE_X));
  } else if (x >= -268) {
    // Exposed lakebed between the dyke and the present waterline.
    const t = smooth(DYKE_X, -268, x);
    const base = TOWN_FLOOR * (1 - t) + 0.16 * t;
    const polygons = saltRidges(x, z) * (0.4 + 0.6 * t);
    const drift = 0.10 * (vnoise(x * 0.02, z * 0.02) - 0.5) * t;
    h = base + polygons + drift;
  } else {
    // Present shoreline and shallow lake floor (max ~1.7 m at the boundary).
    const t = smooth(-268, -440, x);
    h = 0.14 - 1.85 * t + 0.05 * (vnoise(x * 0.01, z * 0.01) - 0.5);
  }

  // Flood dyke embankment: crest along x = DYKE_X, washed through at the
  // breach. It blends into the ground on both sides and never floats.
  const dx = Math.abs(x - DYKE_X);
  if (dx < 11) {
    const crest = dykeCrestHeight(z);
    const profile = crest - (dx / 11) * (crest - Math.max(h, 0.2));
    h = Math.max(h, profile);
  }

  return h;
}

// ---------------------------------------------------------------------------
// Street grid.
// Street names are documented (the town copied the Buenos Aires microcentro:
// Avenida de Mayo was the main street, with Alvear, 9 de Julio, San Martín,
// Florida, Maipú, Esmeralda, Suipacha, Pellegrini, Cerrito, Talcahuano running
// one way and Alsina, Victoria, Rivadavia, Mitre, Cangallo, Sarmiento the
// other). Which name belongs to which grid line is an interpretation, as are
// widths and block sizes.
// ---------------------------------------------------------------------------

export interface StreetSegment {
  id: string;
  name: string;
  width: number;
  points: readonly Point[];
}

export const STREETS: readonly StreetSegment[] = [
  {
    id: "street-avenida-principal",
    name: "Avenida de Mayo",
    width: 18,
    points: [
      [330, 0],
      [240, 0],
      [120, 0],
      [0, 0],
      [-120, 0],
      [-148, 0],
    ],
  },
  {
    id: "street-costanera",
    name: "Costanera (dyke road)",
    width: 7,
    points: [
      [-150, -340],
      [-150, -120],
      [-150, 0],
      [-150, 120],
      [-150, 340],
    ],
  },
  {
    id: "street-norte",
    name: "Calle Alsina",
    width: 14,
    points: [
      [-120, -220],
      [0, -220],
      [120, -220],
      [240, -220],
      [330, -220],
    ],
  },
  {
    id: "street-sur",
    name: "Calle Sarmiento",
    width: 14,
    points: [
      [-120, 220],
      [0, 220],
      [120, 220],
      [240, 220],
      [330, 220],
    ],
  },
  {
    id: "street-primera",
    name: "Calle Rivadavia",
    width: 14,
    points: [
      [-120, -110],
      [0, -110],
      [120, -110],
      [240, -110],
      [330, -110],
    ],
  },
  {
    id: "street-segunda",
    name: "Calle Mitre",
    width: 14,
    points: [
      [-120, 110],
      [0, 110],
      [120, 110],
      [240, 110],
      [330, 110],
    ],
  },
  {
    id: "street-oeste",
    name: "Calle Alvear",
    width: 14,
    points: [
      [-120, -340],
      [-120, -220],
      [-120, -110],
      [-120, 0],
      [-120, 110],
      [-120, 220],
      [-120, 340],
    ],
  },
  {
    id: "street-central",
    name: "Calle 9 de Julio",
    width: 14,
    points: [
      [0, -340],
      [0, -220],
      [0, -110],
      [0, 0],
      [0, 110],
      [0, 220],
      [0, 340],
    ],
  },
  {
    id: "street-este",
    name: "Calle San Martín",
    width: 14,
    points: [
      [120, -340],
      [120, -220],
      [120, -110],
      [120, 0],
      [120, 110],
      [120, 220],
      [120, 340],
    ],
  },
  {
    id: "street-estacion",
    name: "Calle Uruguay",
    width: 14,
    points: [
      [240, -340],
      [240, -220],
      [240, -110],
      [240, 0],
      [240, 110],
      [240, 220],
      [240, 340],
    ],
  },
  {
    id: "street-rail",
    name: "Railway reserve (Desvío Epecuén)",
    width: 16,
    points: [
      [340, -340],
      [340, -220],
      [340, -110],
      [340, 0],
      [340, 110],
      [340, 220],
      [340, 340],
    ],
  },
];

export function segmentDistance(x: number, z: number, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(x - a[0], z - a[1]);
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lenSq));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

export function streetDistance(x: number, z: number): number {
  let d = Infinity;
  for (const street of STREETS) {
    for (let i = 1; i < street.points.length; i++) {
      d = Math.min(
        d,
        segmentDistance(x, z, street.points[i - 1], street.points[i]) -
          street.width / 2,
      );
    }
  }
  return d;
}

// ---------------------------------------------------------------------------
// Building programme
// ---------------------------------------------------------------------------

export type BuildingCondition =
  | "roofless"
  | "shell"
  | "collapsed"
  | "skeleton"
  | "foundation"
  | "station"
  | "colonnade"
  | "weathered";

export type BuildingGroup =
  | "hotel"
  | "civic"
  | "residential"
  | "station"
  | "salt"
  | "camping";

/**
 * Architectural families. One family fixes storey height, bay rhythm, opening
 * size, roof type, wall thickness and material, so the town keeps a coherent
 * scale instead of a field of identical boxes.
 */
export type BuildingFamily =
  | "hotel-grand"
  | "hotel-veranda"
  | "hospedaje"
  | "shop-row"
  | "house-masonry"
  | "house-two-storey"
  | "civic-block"
  | "church"
  | "cinema"
  | "station"
  | "goods-shed"
  | "utility"
  | "balneario"
  | "matadero"
  | "castle"
  | "fire-site"
  | "foundation";

export type RoofForm =
  | "gable"
  | "hip"
  | "flat"
  | "parapet"
  | "canopy"
  | "none";

export interface BuildingSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  /** Extent along X (east–west). */
  w: number;
  /** Extent along Z (north–south). */
  d: number;
  /** Storey count used for the intact wall height. */
  storeys: number;
  condition: BuildingCondition;
  group: BuildingGroup;
  family: BuildingFamily;
  roof: RoofForm;
  /** Street-facing side holding the main entrance. */
  door: "n" | "s" | "e" | "w";
  /** Adds an accessible ground-floor interior (lobby, corridor, room). */
  interior?: "hotel" | "lobby" | "nave" | "waiting-room" | "living" | "shop";
  confidence: "HIGH" | "MODERATE" | "LOW";
  note: string;
}

export const BUILDINGS: readonly BuildingSpec[] = [
  // --- Lakefront hotel row (west edge of the town, facing the lagoon) -------
  {
    id: "bld-radium-hotel",
    label: "Hotel Radium",
    x: -88,
    z: -55,
    w: 40,
    d: 18,
    storeys: 2,
    condition: "roofless",
    group: "hotel",
    family: "hotel-grand",
    roof: "hip",
    door: "e",
    interior: "hotel",
    confidence: "MODERATE",
    note:
      "Radium Hotel, built 1924–26 by Pablo Alric one block from the Castillo; renamed Savoy in 1927 and destroyed by fire on 19 November 1931. The recorded post-1930 Radium Hotel (later Termas Ciro's) held 3 salons, a dining room, 13 rooms, 3 baths and 2 kitchens. Two storeys, the room count and the plan are a restrained reconstruction; the documented fire-site foundations stand 50 m north-west.",
  },
  {
    id: "bld-plage-hotel",
    label: "Hotel Plage",
    x: -86,
    z: 55,
    w: 34,
    d: 20,
    storeys: 3,
    condition: "shell",
    group: "hotel",
    family: "hotel-grand",
    roof: "parapet",
    door: "e",
    confidence: "MODERATE",
    note:
      "Hotel Plage opened by Fernando Allaire in the Radium Ville lots at the end of 1921, on the barranca above the beach. Three storeys with an arcaded ground floor are an interpretation: no elevation survives.",
  },
  {
    id: "bld-hotel-monterreal",
    label: "Hotel Monterreal",
    x: -92,
    z: 165,
    w: 30,
    d: 20,
    storeys: 2,
    condition: "shell",
    group: "hotel",
    family: "hotel-veranda",
    roof: "gable",
    door: "e",
    interior: "lobby",
    confidence: "LOW",
    note:
      "Monterreal, Parque and Royal are all recorded late hotels. This two-storey veranda hotel is a representative second-row lodging; its plan is not documented.",
  },
  {
    id: "bld-balneario",
    label: "Balneario Municipal",
    x: -104,
    z: -166,
    w: 34,
    d: 16,
    storeys: 1,
    condition: "weathered",
    group: "hotel",
    family: "balneario",
    roof: "canopy",
    door: "e",
    confidence: "HIGH",
    note:
      "Municipal bathing complex built 1968–71 to a competition-winning scheme by Arq. Horacio Scabuzzo with Ing. Luis Sensini and Rubén Rábano: groups of hyperbolic-paraboloid 'mushroom' shells, a 1,600 m² freshwater pool and a 73 m² children's pool, changing rooms, showers, first aid, massage, administration, and a large orange supply tank still standing. Shell count and the pool complex are documented; the exact plan is not surveyed.",
  },
  {
    id: "bld-castillo",
    label: "Castillo de la Princesa",
    x: -126,
    z: -120,
    w: 16,
    d: 14,
    storeys: 2,
    condition: "collapsed",
    group: "hotel",
    family: "castle",
    roof: "none",
    door: "e",
    confidence: "MODERATE",
    note:
      "The whimsical castle Ernestina Allaire ('the princess', married to the Polish noble Mentchesky) built in 1924 on the Radium Ville lots, opposite the Hotel Plage. One tower survives at half height; the other lies fallen. Interior not documented.",
  },
  {
    id: "bld-radium-fire-site",
    label: "Radium Hotel fire foundations",
    x: -138,
    z: -24,
    w: 26,
    d: 11,
    storeys: 1,
    condition: "foundation",
    group: "hotel",
    family: "fire-site",
    roof: "none",
    door: "n",
    confidence: "HIGH",
    note:
      "The 2019 low water exposed the foundations of the first Radium Hotel, almost on the lagoon shore below the barranca: 30 cm wall footings of 4–5 brick courses, raised timber floor joists, stoneware ('baldosa calcárea') tiles in the interior galleries, and 'inglés' glass melted where the 1931 fire fused it. Recorded by the Museo Epecuén and surveyed with Agrim. Fabio Robilotte.",
  },

  // --- Civic core around the plaza -----------------------------------------
  {
    id: "bld-municipal",
    label: "Municipal Offices",
    x: 60,
    z: 25,
    w: 34,
    d: 18,
    storeys: 2,
    condition: "roofless",
    group: "civic",
    family: "civic-block",
    roof: "parapet",
    door: "s",
    interior: "lobby",
    confidence: "LOW",
    note:
      "Civic block on the plaza; position, plan and elevation interpreted. A two-storey municipal building with a recessed portico is consistent with provincial civic architecture of the period.",
  },
  {
    id: "bld-church",
    label: "Parish Church",
    x: 60,
    z: 80,
    w: 30,
    d: 18,
    storeys: 1,
    condition: "shell",
    group: "civic",
    family: "church",
    roof: "gable",
    door: "w",
    interior: "nave",
    confidence: "LOW",
    note:
      "The town had a church by 1930. Nave proportions, gabled facade, buttresses and the broken bell tower are a restrained reconstruction of a small pampas parish church; no survey exists.",
  },
  {
    id: "bld-teatro",
    label: "Cine Teatro",
    x: 60,
    z: -55,
    w: 30,
    d: 24,
    storeys: 2,
    condition: "collapsed",
    group: "civic",
    family: "cinema",
    roof: "gable",
    door: "e",
    confidence: "LOW",
    note:
      "Resort entertainment: three dance halls and a cinema are recorded. The cinema frontage with a marquee band and tall foyer windows is an interpretation.",
  },
  {
    id: "bld-arcade",
    label: "Commercial Arcade",
    x: 180,
    z: 55,
    w: 12,
    d: 56,
    storeys: 1,
    condition: "shell",
    group: "civic",
    family: "shop-row",
    roof: "parapet",
    door: "w",
    interior: "shop",
    confidence: "MODERATE",
    note:
      "About fifty shops are recorded. This narrow frontage row with a continuous veranda and sign band represents the commercial streets; each unit's trade is not documented.",
  },
  {
    id: "bld-matadero",
    label: "Matadero Modelo",
    x: 215,
    z: -236,
    w: 22,
    d: 15,
    storeys: 2,
    condition: "shell",
    group: "civic",
    family: "matadero",
    roof: "parapet",
    door: "w",
    confidence: "HIGH",
    note:
      "The Model Slaughterhouse designed by Francisco Salamone, inaugurated 1938, with its austere tower. Documented work; the exact plan is not surveyed here.",
  },

  // --- Commercial frontage on the Avenida de Mayo --------------------------
  {
    id: "bld-shop-mayo-1",
    label: "Comercio, Avenida de Mayo",
    x: 150,
    z: 20,
    w: 13,
    d: 16,
    storeys: 1,
    condition: "shell",
    group: "residential",
    family: "shop-row",
    roof: "parapet",
    door: "n",
    interior: "shop",
    confidence: "LOW",
    note: "Narrow commercial frontage on the main avenue; representative.",
  },
  {
    id: "bld-shop-mayo-2",
    label: "Comercio, Avenida de Mayo",
    x: 250,
    z: 20,
    w: 12,
    d: 15,
    storeys: 1,
    condition: "roofless",
    group: "residential",
    family: "shop-row",
    roof: "parapet",
    door: "n",
    confidence: "LOW",
    note: "Narrow commercial frontage near the station road; representative.",
  },

  // --- Residential blocks ---------------------------------------------------
  {
    id: "bld-house-a",
    label: "Residence, Calle San Martín",
    x: 180,
    z: -55,
    w: 22,
    d: 16,
    storeys: 2,
    condition: "roofless",
    group: "residential",
    family: "house-two-storey",
    roof: "hip",
    door: "w",
    interior: "living",
    confidence: "LOW",
    note:
      "Two-storey masonry house with a street balcony; representative of the larger houses of the grid.",
  },
  {
    id: "bld-house-b",
    label: "Residence, Calle Alsina",
    x: 180,
    z: -165,
    w: 24,
    d: 16,
    storeys: 1,
    condition: "shell",
    group: "residential",
    family: "house-masonry",
    roof: "gable",
    door: "w",
    confidence: "LOW",
    note: "Single-storey masonry house with a tiled gable roof and veranda.",
  },
  {
    id: "bld-house-c",
    label: "Hospedaje Sur",
    x: 180,
    z: 165,
    w: 22,
    d: 16,
    storeys: 2,
    condition: "collapsed",
    group: "residential",
    family: "hospedaje",
    roof: "hip",
    door: "s",
    confidence: "LOW",
    note:
      "Guesthouse shell; about 118 hospedajes (40 category A, 78 B) are recorded in the town.",
  },
  {
    id: "bld-house-d",
    label: "Residence, Calle Alvear",
    x: -60,
    z: -165,
    w: 20,
    d: 14,
    storeys: 1,
    condition: "shell",
    group: "residential",
    family: "house-masonry",
    roof: "gable",
    door: "e",
    confidence: "LOW",
    note: "Representative house in the western residential block.",
  },
  {
    id: "bld-house-e",
    label: "Residence, Calle Sarmiento",
    x: -60,
    z: 165,
    w: 20,
    d: 14,
    storeys: 1,
    condition: "collapsed",
    group: "residential",
    family: "house-masonry",
    roof: "gable",
    door: "e",
    confidence: "LOW",
    note: "Representative house in the western residential block, partly down.",
  },
  {
    id: "bld-house-f",
    label: "Residence, Calle Mitre",
    x: 60,
    z: 165,
    w: 24,
    d: 16,
    storeys: 2,
    condition: "roofless",
    group: "residential",
    family: "house-two-storey",
    roof: "hip",
    door: "w",
    confidence: "LOW",
    note: "Two-storey house near the plaza with an intact street wall.",
  },
  {
    id: "bld-house-g",
    label: "Casa con patio",
    x: 246,
    z: -150,
    w: 18,
    d: 14,
    storeys: 1,
    condition: "weathered",
    group: "residential",
    family: "house-masonry",
    roof: "flat",
    door: "w",
    confidence: "LOW",
    note:
      "Courtyard house with a rear service wing and site wall; the flat roof and patio follow the local low-house type.",
  },

  // --- Railway district -----------------------------------------------------
  {
    id: "bld-station",
    label: "Estación Epecuén (Parada)",
    x: 318,
    z: 0,
    w: 26,
    d: 12,
    storeys: 1,
    condition: "station",
    group: "station",
    family: "station",
    roof: "hip",
    door: "w",
    interior: "waiting-room",
    confidence: "MODERATE",
    note:
      "The FC Sud Carhué–Rivera branch opened at the end of 1929 and Epecuén had a halt; the FC Oeste published plans for an enormous station at Desvío Epecuén that was never built, so only a modest half-station existed. Small hipped-roof station with platform canopy is consistent with that record.",
  },
  {
    id: "bld-goods-shed",
    label: "Goods Shed",
    x: 316,
    z: 78,
    w: 22,
    d: 11,
    storeys: 1,
    condition: "roofless",
    group: "station",
    family: "goods-shed",
    roof: "gable",
    door: "w",
    confidence: "LOW",
    note: "Railway goods shed with a wide cart door; position and size interpreted.",
  },
  {
    id: "bld-water-tower",
    label: "Railway Water Tower",
    x: 318,
    z: -74,
    w: 7,
    d: 7,
    storeys: 3,
    condition: "skeleton",
    group: "station",
    family: "utility",
    roof: "none",
    door: "w",
    confidence: "LOW",
    note: "Small brick water tower on four legs for locomotives; position interpreted.",
  },

  // --- Salt-margin works and campings ---------------------------------------
  {
    id: "bld-sulfate-plant",
    label: "Sulfate Works",
    x: -212,
    z: 95,
    w: 36,
    d: 20,
    storeys: 1,
    condition: "skeleton",
    group: "salt",
    family: "utility",
    roof: "none",
    door: "e",
    confidence: "MODERATE",
    note:
      "The Sociedad Minas Epecuén set up a sulfate plant in 1923; extraction stopped when rising water made it impossible, abandoned by 1980. Skeletal frame and chimney are interpreted.",
  },
  {
    id: "bld-salt-shed",
    label: "Salt Works Shed",
    x: -238,
    z: -95,
    w: 24,
    d: 12,
    storeys: 1,
    condition: "collapsed",
    group: "salt",
    family: "goods-shed",
    roof: "gable",
    door: "e",
    confidence: "LOW",
    note: "Extraction shed on the exposed lakebed; collapsed.",
  },
  {
    id: "bld-camping-ablutions",
    label: "Camping Ablutions",
    x: -186,
    z: 205,
    w: 12,
    d: 8,
    storeys: 1,
    condition: "shell",
    group: "camping",
    family: "utility",
    roof: "flat",
    door: "e",
    confidence: "LOW",
    note:
      "Three campings with old eucalyptus stands lay toward the water; this ablutions block is representative.",
  },

  // --- Foundation-only remains ---------------------------------------------
  {
    id: "bld-found-1",
    label: "Foundation remains",
    x: -196,
    z: -20,
    w: 18,
    d: 12,
    storeys: 1,
    condition: "foundation",
    group: "salt",
    family: "foundation",
    roof: "none",
    door: "e",
    confidence: "LOW",
    note: "Scoured foundation pad; structure identity unknown.",
  },
  {
    id: "bld-found-2",
    label: "Foundation remains",
    x: -178,
    z: 25,
    w: 14,
    d: 10,
    storeys: 1,
    condition: "foundation",
    group: "salt",
    family: "foundation",
    roof: "none",
    door: "n",
    confidence: "LOW",
    note: "Scoured foundation pad; structure identity unknown.",
  },
  {
    id: "bld-found-3",
    label: "Foundation remains",
    x: -232,
    z: 160,
    w: 16,
    d: 11,
    storeys: 1,
    condition: "foundation",
    group: "salt",
    family: "foundation",
    roof: "none",
    door: "e",
    confidence: "LOW",
    note: "Scoured foundation pad; structure identity unknown.",
  },
  {
    id: "bld-found-4",
    label: "Foundation remains",
    x: -255,
    z: 30,
    w: 13,
    d: 9,
    storeys: 1,
    condition: "foundation",
    group: "salt",
    family: "foundation",
    roof: "none",
    door: "e",
    confidence: "LOW",
    note: "Scoured foundation pad; structure identity unknown.",
  },
  {
    id: "bld-found-5",
    label: "Foundation remains",
    x: 240,
    z: -300,
    w: 20,
    d: 14,
    storeys: 1,
    condition: "foundation",
    group: "residential",
    family: "foundation",
    roof: "none",
    door: "s",
    confidence: "LOW",
    note: "Foundation pad at the northern edge of the grid.",
  },
  {
    id: "bld-found-6",
    label: "Foundation remains",
    x: 30,
    z: 300,
    w: 18,
    d: 12,
    storeys: 1,
    condition: "foundation",
    group: "residential",
    family: "foundation",
    roof: "none",
    door: "n",
    confidence: "LOW",
    note: "Foundation pad at the southern edge of the grid.",
  },
];

/** Is (x, z) inside any building footprint (used to keep vegetation out)? */
export function insideBuilding(x: number, z: number, pad = 1.5): boolean {
  for (const b of BUILDINGS) {
    if (
      Math.abs(x - b.x) < b.w / 2 + pad &&
      Math.abs(z - b.z) < b.d / 2 + pad
    ) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Spawn, bounds, landmarks
// ---------------------------------------------------------------------------

/** Arrival on the station forecourt, facing west down the Avenida de Mayo. */
export const SPAWN = { x: 288, z: 0, yaw: Math.PI / 2 } as const;

export const WALK_BOUNDS = {
  minX: -430,
  maxX: 470,
  minZ: -380,
  maxZ: 380,
} as const;

export interface VillaLandmark {
  id: string;
  letter: string;
  name: string;
  position: readonly [number, number];
  classification: string;
  description: string;
}

export const LANDMARKS: readonly VillaLandmark[] = [
  {
    id: "villa-station",
    letter: "A",
    name: "Estación Epecuén",
    position: [310, 0],
    classification: "Documented railway (halt site interpreted)",
    description:
      "The Sarmiento railway served Villa Epecuén directly, which is how Buenos Aires visitors reached the resort, and the Carhué–Rivera branch opened at the end of 1929. The FC Oeste drew plans for an enormous station at Desvío Epecuén that was never built; only a modest halt existed. The station, canopy and water tower here are an interpreted reconstruction.",
  },
  {
    id: "villa-radium",
    letter: "B",
    name: "Hotel Radium",
    position: [-88, -55],
    classification: "Recorded hotel name (plan and elevation interpreted)",
    description:
      "The Radium was one of the first hotels of Epecuén, built 1924–26 by Pablo Alric beside the Castillo. It became the Savoy in 1927 and burned to the ground on 19 November 1931; the empty lot kept the name. Two storeys, the balcony bays and the room plan here are a restrained reconstruction of a resort hotel of that decade. The documented fire-site footings lie down the slope to the north-west.",
  },
  {
    id: "villa-plaza",
    letter: "C",
    name: "Plaza and Municipal Offices",
    position: [60, 25],
    classification: "Interpreted civic core",
    description:
      "A plaza with civic buildings, the church and the cinema formed the resort's institutional centre. No surveyed plan of these blocks is published; the arrangement follows a regular grid between the hotel row and the railway.",
  },
  {
    id: "villa-dyke-breach",
    letter: "D",
    name: "Dyke Breach",
    position: [DYKE_X, 58],
    classification: "Documented flood defence (breach point inferred)",
    description:
      "From 1980 the town lived behind an earth dyke raised year after year, over 4 m high by 1985. On the night of 10 November 1985 a storm drove the lagoon over and through it. The water reached 2 m inside houses within a week, 4 m in the streets within a year and nearly 10 m by 1993.",
  },
  {
    id: "villa-balneario",
    letter: "E",
    name: "Balneario Municipal",
    position: [-104, -166],
    classification: "Documented complex (survey not published)",
    description:
      "The 1968–71 municipal bathing complex: hyperbolic-paraboloid shells that people called the 'mushrooms', a 1,600 m² freshwater pool, a children's pool, changing rooms, showers, first aid and a confitería. The large orange supply tank still stood after the town was lost. Pool shells and the tank are documented; the layout here is a reconstruction.",
  },
  {
    id: "villa-sulfate",
    letter: "F",
    name: "Sulfate Works",
    position: [-212, 95],
    classification: "Documented industry (structure interpreted)",
    description:
      "Salt and sulfate extraction plants worked the lagoon margin until rising water made extraction impossible around 1980. Only a skeletal frame and foundation pads remain.",
  },
  {
    id: "villa-camping",
    letter: "G",
    name: "Eucalyptus Camping",
    position: [-196, 232],
    classification: "Documented campings (stand inferred)",
    description:
      "The municipal campings and their old eucalyptus stands lay between the town and the bathing shore. Two decades of salt water killed the trees; their bleached trunks still stand in the salt crust.",
  },
  {
    id: "villa-radium-fire",
    letter: "H",
    name: "Radium Hotel fire foundations",
    position: [-138, -24],
    classification: "Documented remains (surveyed 2019)",
    description:
      "When the 2018–19 low water stripped the sediment, the footings of the first Radium Hotel came back out of the ground almost on the shore below the barranca: 30 cm brick footings four to five courses high, raised timber floor joists, stoneware tiles in the interior galleries, and 'inglés' glass melted and fused by the 1931 fire.",
  },
  {
    id: "villa-return",
    letter: "I",
    name: "Return to the Archive",
    position: [278, 0],
    classification: "Archive field connection",
    description:
      "Close the field connection at the station forecourt and return to the Archive.",
  },
];

export type { TerrainWalkerConfig };
