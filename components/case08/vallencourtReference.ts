/**
 * Case 08 — Vallencourt Estate: reference frame and datums.
 * =========================================================
 * Vallencourt's main residence is reconstructed as a fictionalised Biltmore House (Richard
 * Morris Hunt, 1889–1895). Every dimension below is tied to the published record of that
 * building; where the record stops, the value is an estimate and is marked `est` in the
 * schedule. See docs/environments/case08/VALLENCOURT_ARCHITECTURE.md for the full correspondence table.
 *
 * Units are metric: 1 world unit = 1 metre.
 *
 * World frame (right-handed, Y up). It is Biltmore's own frame, not a generic one:
 *   +Z  east — the 375 ft entrance front, the esplanade and the drive the player arrives on
 *   −Z  west — the rear (Deer-park) elevation, its paired towers and open loggia
 *   +X  north — the banquet hall, bachelors' wing, stables
 *   −X  south — the library pavilion and its terrace
 *   +Y  up
 *
 * A viewer standing on the esplanade looking west therefore sees the library end on the
 * left and the stables end on the right, exactly as in the reference elevations.
 */

export type Rect = readonly [x0: number, z0: number, x1: number, z1: number];

export type InteriorLevel = "b2" | "b1" | "ground" | "f2" | "f3" | "f4" | "attic";
export type FloorLevelId = "grounds" | InteriorLevel;

export type VallencourtSecretId =
  | "secret_jib_serv_w"
  | "secret_jib_serv_e"
  | "secret_lib_bookcase"
  | "secret_vault_stair"
  | "secret_keep_hearth"
  | "secret_chapel_wall"
  | "secret_retreat_mirror"
  | "secret_attic_hatch"
  | "nursery_seal_bar"
  | "secret_crypt_grille"
  | "secret_mausoleum_slab";

/** How the estate was built: Hunt's six-year campaign, then the 1931 sealing. */
export type HistoricalPhase =
  | "phase1-foundation"
  | "phase2-shell"
  | "phase3-finish"
  | "phase4-sealed";

export type RoomCategory =
  | "exterior"
  | "public"
  | "private"
  | "guest"
  | "service"
  | "hidden"
  | "underground"
  | "outbuilding";

export type WindowStyle = "mullion" | "arch" | "lancet" | "arcade" | "glass" | "none";

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  gatedBy?: VallencourtSecretId;
}

export interface WalkableSlab {
  id: string;
  level: FloorLevelId;
  rect: Rect;
  y: number;
  holes?: readonly Rect[];
}

export interface StairRamp {
  id: string;
  rect: Rect;
  axis: "x" | "z";
  yLow: number;
  yHigh: number;
  fromLevel: FloorLevelId;
  toLevel: FloorLevelId;
  gatedBy?: VallencourtSecretId;
}

export interface RoomDefinition {
  id: string;
  name: string;
  frenchName: string;
  level: FloorLevelId;
  phase: HistoricalPhase;
  category: RoomCategory;
  rect: Rect;
  floorY: number;
  ceilingY: number;
  /** Structural slab band above the ceiling (floor-to-floor = clear + slab). */
  slab: number;
  secret?: boolean;
  requiresSecret?: VallencourtSecretId;
  windowStyle?: WindowStyle;
  /** Auto-generated filler volume: never used for discovery or the dossier. */
  auxiliary?: boolean;
  note: string;
}

export interface SecretInteractableSpec {
  id: VallencourtSecretId;
  label: string;
  closedHint: string;
  openedHint: string;
  position: readonly [number, number, number];
  requireEastSideToUnlock?: boolean;
  lockedFromOtherSideText?: string;
}

export interface WallOpening {
  /** Centre of the opening along the wall's running axis. */
  at: number;
  width: number;
  height?: number;
  /** Bottom of the opening above the level's finished floor. Default 0 (a door). */
  sill?: number;
  gatedBy?: VallencourtSecretId;
  kind?: "door" | "window" | "arch";
  style?: WindowStyle;
}

export interface WallSegmentSpec {
  id: string;
  level: FloorLevelId;
  axis: "x" | "z";
  pos: number;
  from: number;
  to: number;
  minY: number;
  maxY: number;
  thickness: number;
  exterior: boolean;
  /** The room whose edge generated this run (drives finishes and window language). */
  roomId?: string;
  openings: readonly WallOpening[];
}

export interface WindowSpec {
  id: string;
  level: InteriorLevel;
  axis: "x" | "z";
  pos: number;
  at: number;
  width: number;
  sill: number;
  head: number;
  style: WindowStyle;
  roomId: string;
}

export interface DoorSpec {
  id: string;
  level: InteriorLevel;
  a: string;
  b: string;
  axis: "x" | "z";
  pos: number;
  at: number;
  width: number;
  height: number;
  gatedBy?: VallencourtSecretId;
  /** Formal/filmic threshold: rendered with an enriched surround and transom. */
  formal?: boolean;
  label?: string;
}

export interface ColumnSpec {
  x: number;
  z: number;
  baseY: number;
  height: number;
  radius: number;
  style: "portico" | "arcade" | "mezzanine";
}

export interface VoidSpec {
  id: string;
  level: InteriorLevel;
  rect: Rect;
  /** Absolute Y of the top of the open volume. */
  top: number;
  label: string;
}

export interface LevelSpec {
  level: InteriorLevel;
  floorY: number;
  clear: number;
  slab: number;
  label: string;
}

/* ------------------------------------------------------------------ */
/* The building being reconstructed                                    */
/* ------------------------------------------------------------------ */

/**
 * Documented figures first, then the estimates that the plan relies on. `est` marks anything
 * derived from photographs and proportional measurement rather than a published dimension.
 */
export const BILTMORE_REFERENCE = {
  /** 375 ft east front (SAH Archipedia, Wikipedia, NRHP nomination). */
  facadeLength: 114.3,
  /** Banquet Hall 42 × 72 ft with a 70 ft barrel-vaulted ceiling (Wikipedia, NRHP). */
  banquetHall: { width: 12.8, length: 21.95, height: 21.34 },
  /** Library: two storeys, 10,000 volumes, walnut panelling, painted ceiling. */
  library: { width: 16.15, length: 21.95, ceiling: 8.4 },
  /** 90 ft Tapestry Gallery between the entrance hall and the library. */
  tapestryGalleryLength: 27.43,
  /** Four storeys over a two-level basement; fourth storey is inside the roof. */
  storeys: 4,
  chimneys: 16,
  /** Interior floor area, 178,926 sq ft gross / 135,280 sq ft living (est. in metres). */
  interiorFloorArea: 16258,
  roomCount: 250,
  /** Main block depth, measured off the published plan (est). */
  blockDepth: 40,
  /** Entrance tower: four stages, balustrade, gargoyles, dormer in the roof (documented). */
  entranceTower: { width: 12, projection: 4.5, stoneTop: 22.6, roofTop: 33.0 },
  /** Stair tower with its three-storey winding balustrade on the east front. */
  stairTower: { width: 11.6, stoneTop: 25.2, roofTop: 35.0 },
  /**
   * Lateral ranges: "finished two-story stone elevations" carrying paired third-storey wall
   * dormers (NRHP nomination). Their cornice therefore sits at 12.9 m, not at the 16.3 m of
   * the taller end pavilions.
   */
  lateralRange: { stoneTop: 12.9, dormerBase: 13.0 },
  wings: { stoneTop: 16.3, mansardTop: 20.2, ridgeTop: 27.4 },
} as const;

/* ------------------------------------------------------------------ */
/* Levels — the master set of elevations                               */
/* ------------------------------------------------------------------ */

export const LEVELS: Record<InteriorLevel, LevelSpec> = {
  b2: { level: "b2", floorY: -9.8, clear: 4.2, slab: 0.5, label: "Level B2 · Crypt, Archive & Tunnels" },
  b1: { level: "b1", floorY: -4.4, clear: 3.8, slab: 0.5, label: "Level B1 · Kitchens, Pool, Bowling & Boilers" },
  ground: { level: "ground", floorY: 1.2, clear: 6.2, slab: 0.6, label: "First Floor · State Rooms" },
  f2: { level: "f2", floorY: 8.0, clear: 4.1, slab: 0.6, label: "Second Floor · Living Hall & Family Apartments" },
  f3: { level: "f3", floorY: 12.7, clear: 3.4, slab: 0.5, label: "Third Floor · Guest Suites" },
  f4: { level: "f4", floorY: 16.6, clear: 2.9, slab: 0.5, label: "Fourth Floor · Servants' Quarters" },
  attic: { level: "attic", floorY: 20.0, clear: 3.2, slab: 0.4, label: "Attic & Roof Trusses" },
};

export const INTERIOR_LEVELS: readonly InteriorLevel[] = ["b2", "b1", "ground", "f2", "f3", "f4", "attic"];

export const ELEV = {
  B2: LEVELS.b2.floorY,
  B1: LEVELS.b1.floorY,
  GROUND: LEVELS.ground.floorY,
  OUTBUILDING: 0.25,
  UPPER: LEVELS.f2.floorY,
  F2: LEVELS.f2.floorY,
  F3: LEVELS.f3.floorY,
  F4: LEVELS.f4.floorY,
  ATTIC: LEVELS.attic.floorY,
  /** Windows band of the taller end pavilions. */
  WING_STONE_TOP: BILTMORE_REFERENCE.wings.stoneTop,
  /** Cornice of the two-storey lateral ranges (loggia, winter-garden arcade). */
  RANGE_CORNICE: BILTMORE_REFERENCE.lateralRange.stoneTop,
  TOWER: BILTMORE_REFERENCE.entranceTower.roofTop,
  STAIR_TOWER: BILTMORE_REFERENCE.stairTower.roofTop,
  COURT: 0.0,
} as const;

export const WALL_T = 0.5;
export const EXTERIOR_WALL_T = 0.9;
export const PARTITION_T = 0.32;
export const SLAB_T = 0.6;

export const VALLENCOURT_LOCOMOTION = {
  radius: 0.36,
  // Continuous ramp tolerance for the circulation plan checks; live traversal
  // still enforces the shared step/slope standard.
  maxStep: 0.48,
  bodyHeight: 1.8,
} as const;

/* ------------------------------------------------------------------ */
/* Building footprints                                                 */
/* ------------------------------------------------------------------ */

/** The 114.3 m × 40 m main block: one coherent rectangle, as Biltmore's plan is. */
export const WING_MAIN: Rect = [-57.15, -18, 57.15, 22];

/** The attached stable and carriage range closing the north court (exterior mass only). */
export const WING_SERVICE: Rect = [57.15, -6, 70, 10];

/** The four-stage entrance tower's porch and steps footprint. */
export const ENTRANCE_PORTICO: Rect = [-2, 22, 10, 26.5];

/** Only the main block is subdivided into interior volumes. */
export const FOOTPRINTS: readonly Rect[] = [WING_MAIN];

export const HOUSE_EXTENTS = {
  x0: -57.15,
  x1: 57.15,
  z0: -25.5,
  z1: 26.5,
  eaveY: LEVELS.attic.floorY,
  ridgeY: BILTMORE_REFERENCE.wings.ridgeTop,
} as const;

/* ------------------------------------------------------------------ */
/* Estate setting                                                      */
/* ------------------------------------------------------------------ */

export const VALLENCOURT_SPAWN = {
  position: [4.0, 0.0, 108.0] as const,
  yaw: 0.0,
  pitch: 0.03,
} as const;

/** The Victorian return lamp at the gatehouse, on the drive axis. */
export const VALLENCOURT_LAMP_POSITION: readonly [number, number, number] = [4.0, 0.0, 62.5];

export const VALLENCOURT_WORLD_BOUNDS: Rect = [-130, -115, 130, 140];

/** Forecourt, drive, outbuildings and mausoleum pads (all at the exact building datums). */
export const ESTATE_PADS: readonly { rect: Rect; y: number; fade: number }[] = [
  // House platform and the west terrace that sheathes the basement
  { rect: [-72, -30, 74, 30], y: 0.0, fade: 10.0 },
  // Esplanade and forecourt on the east front
  { rect: [-52, 22, 60, 62], y: 0.0, fade: 8.0 },
  // The drive, on the entrance axis
  { rect: [-7.5, 58, 15.5, 132], y: 0.0, fade: 7.0 },
  { rect: [-16.0, 56.0, 20.0, 70.0], y: 0.0, fade: 5.0 },
  // Library terrace and arbour at the south end
  { rect: [-72, 4, -57.15, 24], y: 1.2, fade: 4.0 },
  // Stable court and orangery court at the north end
  { rect: [57.15, -18, 96, 22], y: 0.25, fade: 7.0 },
  // Carriage barn (west service court)
  { rect: [-96.0, -34.0, -66.0, 16.0], y: 0.0, fade: 8.0 },
  // Orangery and mausoleum in the park
  { rect: [70.0, -16.0, 94.0, 12.0], y: 0.25, fade: 7.0 },
  { rect: [68.0, -56.0, 90.0, -34.0], y: 0.25, fade: 9.0 },
];

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1)));
  return t * t * (3 - 2 * t);
}

export function rectContains(r: Rect, x: number, z: number, pad = 0): boolean {
  return x >= r[0] - pad && x <= r[2] + pad && z >= r[1] - pad && z <= r[3] + pad;
}

export function rectDist(r: Rect, x: number, z: number): number {
  const dx = Math.max(r[0] - x, 0, x - r[2]);
  const dz = Math.max(r[1] - z, 0, z - r[3]);
  return Math.hypot(dx, dz);
}

export function vallencourtTerrainHeight(x: number, z: number): number {
  const rolling =
    Math.sin(x * 0.032 + 0.6) * Math.cos(z * 0.028 - 0.4) * 0.42 +
    Math.sin(x * 0.078 - z * 0.064) * 0.16 +
    (z < -52 ? smoothstep(-52, -115, z) * 1.45 : 0) +
    (Math.abs(x) > 84 ? smoothstep(84, 130, Math.abs(x)) * 0.95 : 0);

  let y = rolling;
  let maxWeight = 0;
  let weightedTarget = 0;
  for (const pad of ESTATE_PADS) {
    const d = rectDist(pad.rect, x, z);
    if (d === 0) return pad.y;
    if (d < pad.fade) {
      const w = 1 - smoothstep(0, pad.fade, d);
      if (w > maxWeight) {
        maxWeight = w;
        weightedTarget = pad.y;
      }
    }
  }
  if (maxWeight > 0) y = y * (1 - maxWeight) + weightedTarget * maxWeight;
  return y;
}
