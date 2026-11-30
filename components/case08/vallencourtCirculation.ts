/**
 * Case 08 — Vallencourt: double-height volumes, flights, thresholds and concealed circulation.
 *
 * The circulation is Biltmore's: a cantilevered grand staircase in the stair tower behind the
 * three-storey east windows, a service stair at each end of the block, the basement service
 * stair, and the concealed routes the fiction adds (library presses, hearth flue, barred
 * nursery, crypt grille, mausoleum slab).
 */

import type { ColumnSpec, InteriorLevel, Rect, SecretInteractableSpec, StairRamp, VallencourtSecretId, VoidSpec } from "./vallencourtReference.ts";
import { ELEV, LEVELS } from "./vallencourtReference.ts";

export const VALLENCOURT_VOIDS: readonly VoidSpec[] = [
  { id: "void_stair_hall", level: "ground", rect: [-12.6, 3, -3.4, 18.5], top: LEVELS.ground.floorY + 20.4, label: "Grand stair well" },
  { id: "void_banquet", level: "ground", rect: [24, 0, 36.8, 21.95], top: LEVELS.ground.floorY + 21.34, label: "Banquet hall barrel vault" },
  { id: "void_library", level: "ground", rect: [-57.15, 0, -41, 21.95], top: LEVELS.ground.floorY + 8.4, label: "Two-storey library" },
  { id: "void_winter_garden", level: "ground", rect: [10, 6, 24, 22], top: LEVELS.ground.floorY + 13.2, label: "Winter garden glasshouse" },
];

/**
 * Flights. Each storey is one straight run: Biltmore's grand stair is a single broad
 * cantilevered flight turning at a curved starting step, not a return stair.
 */
export const VALLENCOURT_STAIRS: readonly StairRamp[] = [
  // Grand staircase: first floor → second → third → servants' floor, in the stair tower
  { id: "stair_grand_1", rect: [-12.6, 3, -3.4, 18.5], axis: "z", yLow: LEVELS.ground.floorY, yHigh: LEVELS.f2.floorY, fromLevel: "ground", toLevel: "f2" },
  { id: "stair_grand_2", rect: [-12.6, 3, -3.4, 18.5], axis: "z", yLow: LEVELS.f2.floorY, yHigh: LEVELS.f3.floorY, fromLevel: "f2", toLevel: "f3" },
  { id: "stair_grand_3", rect: [-12.6, 3, -3.4, 18.5], axis: "z", yLow: LEVELS.f3.floorY, yHigh: LEVELS.f4.floorY, fromLevel: "f3", toLevel: "f4" },

  // West service stair: first floor → second → third → servants' floor
  { id: "stair_west_1", rect: [-13.2, -12, -9, 2], axis: "z", yLow: LEVELS.ground.floorY, yHigh: LEVELS.f2.floorY, fromLevel: "ground", toLevel: "f2" },
  { id: "stair_west_2", rect: [-13.2, -12, -9, 2], axis: "z", yLow: LEVELS.f2.floorY, yHigh: LEVELS.f3.floorY, fromLevel: "f2", toLevel: "f3" },
  { id: "stair_west_3", rect: [-13.2, -12, -9, 2], axis: "z", yLow: LEVELS.f3.floorY, yHigh: LEVELS.f4.floorY, fromLevel: "f3", toLevel: "f4" },

  // North staff stair: basement → first → second → third → fourth → attic
  { id: "stair_staff_b1", rect: [40, -16, 44, 0], axis: "z", yLow: LEVELS.b1.floorY, yHigh: LEVELS.ground.floorY, fromLevel: "b1", toLevel: "ground" },
  { id: "stair_staff_1", rect: [40, -16, 44, 0], axis: "z", yLow: LEVELS.ground.floorY, yHigh: LEVELS.f2.floorY, fromLevel: "ground", toLevel: "f2" },
  { id: "stair_staff_2", rect: [40, -16, 44, 0], axis: "z", yLow: LEVELS.f2.floorY, yHigh: LEVELS.f3.floorY, fromLevel: "f2", toLevel: "f3" },
  { id: "stair_staff_3", rect: [40, -16, 44, 0], axis: "z", yLow: LEVELS.f3.floorY, yHigh: LEVELS.f4.floorY, fromLevel: "f3", toLevel: "f4" },
  { id: "stair_staff_4", rect: [40, -16, 44, 0], axis: "z", yLow: LEVELS.f4.floorY, yHigh: LEVELS.attic.floorY, fromLevel: "f4", toLevel: "attic" },

  // Kitchen stair down to the crypt level
  { id: "stair_cellar_b2", rect: [-28, -12, -24, 2], axis: "z", yLow: LEVELS.b2.floorY, yHigh: LEVELS.b1.floorY, fromLevel: "b2", toLevel: "b1" },

  // Concealed study stair: library study → cellar → archive
  { id: "stair_vault_1", rect: [-52, -16, -49, -8], axis: "z", yLow: LEVELS.b1.floorY, yHigh: LEVELS.ground.floorY, fromLevel: "ground", toLevel: "b1", gatedBy: "secret_vault_stair" },
  { id: "stair_vault_2", rect: [-52, -8, -49, -4], axis: "z", yLow: LEVELS.b2.floorY, yHigh: LEVELS.b1.floorY, fromLevel: "b1", toLevel: "b2", gatedBy: "secret_vault_stair" },

  // Banquet hall hearth flue: first floor → cellar bins
  { id: "stair_flue", rect: [33, 14, 36.4, 21], axis: "z", yLow: LEVELS.b1.floorY, yHigh: LEVELS.ground.floorY, fromLevel: "ground", toLevel: "b1", gatedBy: "secret_keep_hearth" },

  // Attic hatch ladder into the sealed nursery
  { id: "stair_attic_nursery", rect: [4, 12, 8, 21.4], axis: "z", yLow: LEVELS.f3.floorY, yHigh: LEVELS.attic.floorY, fromLevel: "attic", toLevel: "f3", gatedBy: "secret_attic_hatch" },

  // Estate approaches
  { id: "stair_mausoleum", rect: [72.6, -42, 75.4, -38], axis: "z", yLow: ELEV.OUTBUILDING, yHigh: LEVELS.b2.floorY, fromLevel: "grounds", toLevel: "b2", gatedBy: "secret_mausoleum_slab" },
  { id: "stair_orangery", rect: [65, 2, 69, 6], axis: "x", yLow: LEVELS.b2.floorY, yHigh: ELEV.OUTBUILDING, fromLevel: "b2", toLevel: "grounds" },
  { id: "stair_esplanade", rect: [-2, 26.5, 10, 31], axis: "z", yLow: LEVELS.ground.floorY, yHigh: ELEV.COURT, fromLevel: "ground", toLevel: "grounds" },
];

/** Intermediate landings are real floors and must appear in the slab/doorway maths. */
export const VALLENCOURT_LANDINGS: readonly { id: string; level: InteriorLevel; rect: Rect; y: number }[] = [];

/** Overrides for the architectural set-pieces; every other pair gets an automatic door. */
export const HERO_DOORS: readonly {
  level: InteriorLevel;
  a: string;
  b: string;
  width: number;
  height: number;
  offset?: number;
  formal?: boolean;
  gatedBy?: VallencourtSecretId;
  label?: string;
}[] = [
  { level: "ground", a: "vestibule", b: "entrance_porch", width: 4.8, height: 4.6, formal: true, label: "Main entrance" },
  { level: "ground", a: "vestibule", b: "entrance_hall", width: 5.0, height: 4.4, formal: true, label: "Glazed screen" },
  { level: "ground", a: "entrance_hall", b: "grand_stair_hall", width: 5.0, height: 6.0, formal: true, label: "Stair hall arch" },
  { level: "ground", a: "entrance_hall", b: "winter_garden", width: 5.0, height: 6.0, formal: true, label: "Winter garden arcade" },
  { level: "ground", a: "entrance_hall", b: "music_anteroom", width: 3.4, height: 4.2, formal: true },
  { level: "ground", a: "music_anteroom", b: "music_room", width: 4.0, height: 4.8, formal: true, label: "Music room doors" },
  { level: "ground", a: "winter_garden", b: "banquet_hall", width: 4.4, height: 5.6, formal: true, label: "Banquet hall doors" },
  { level: "ground", a: "banquet_hall", b: "east_anteroom", width: 4.0, height: 5.0, formal: true },
  { level: "ground", a: "banquet_hall", b: "north_hall", width: 3.6, height: 4.2, formal: true },
  { level: "ground", a: "library", b: "tapestry_gallery", width: 4.0, height: 5.0, formal: true, label: "Library doors" },
  { level: "ground", a: "tapestry_gallery", b: "salon", width: 3.6, height: 4.2, formal: true },
  { level: "ground", a: "tapestry_gallery", b: "morning_room", width: 3.6, height: 4.2, formal: true },
  { level: "ground", a: "tapestry_gallery", b: "grand_stair_hall", width: 3.6, height: 4.4, formal: true },
  { level: "ground", a: "grand_stair_hall", b: "morning_room", width: 3.0, height: 3.8, formal: true },
  { level: "ground", a: "library", b: "library_corridor", width: 2.6, height: 3.0, formal: true },
  { level: "ground", a: "billiard_room", b: "smoking_room", width: 3.2, height: 4.0, formal: true, label: "Bachelors' wing arch" },
  { level: "ground", a: "billiard_room", b: "breakfast_room", width: 3.2, height: 4.0, formal: true },
  { level: "ground", a: "smoking_room", b: "gun_room", width: 1.6, height: 2.9, gatedBy: "secret_chapel_wall" },
  { level: "ground", a: "banquet_hall", b: "pantry_store", width: 1.6, height: 2.9, gatedBy: "secret_jib_serv_w" },
  { level: "ground", a: "breakfast_room", b: "north_hall", width: 1.6, height: 2.9, gatedBy: "secret_jib_serv_e" },
  { level: "ground", a: "library", b: "library_store", width: 1.8, height: 2.9, gatedBy: "secret_lib_bookcase" },
  { level: "f2", a: "living_hall", b: "long_gallery_f2", width: 3.2, height: 3.6, formal: true, label: "Gallery arch" },
  { level: "f2", a: "master_bedroom", b: "oak_sitting_room", width: 2.4, height: 3.2, formal: true },
  { level: "f2", a: "family_sitting", b: "east_gallery", width: 1.6, height: 2.7, gatedBy: "secret_retreat_mirror" },
  { level: "f3", a: "sealed_nursery", b: "stair_gallery_f3", width: 2.2, height: 2.9, gatedBy: "nursery_seal_bar" },
  { level: "b2", a: "b2_archive", b: "b2_archive_link", width: 2.4, height: 2.6, gatedBy: "secret_crypt_grille" },
];

/** Jib panels: a flush wainscot door in a panelled wall. */
export const JIB_DOORS: readonly {
  id: VallencourtSecretId;
  level: InteriorLevel;
  a: string;
  b: string;
  width: number;
  height: number;
  position: readonly [number, number, number];
}[] = [
  {
    id: "secret_jib_serv_w",
    level: "ground",
    a: "breakfast_room",
    b: "gun_room",
    width: 1.4,
    height: 2.6,
    position: [47.2, 2.8, 7.5],
  },
  {
    id: "secret_jib_serv_e",
    level: "ground",
    a: "north_hall",
    b: "guest_cloak",
    width: 1.4,
    height: 2.6,
    position: [47.2, 2.8, -3.0],
  },
];

export const SECRET_INTERACTABLES: readonly SecretInteractableSpec[] = [
  {
    id: "secret_jib_serv_w",
    label: "Wainscot Jib Panel (Bachelors' Wing)",
    closedHint: "[E] Press the flush oak jib-panel beside the hearth",
    openedHint: "Bachelors' wing service door open",
    position: [47.2, 2.8, 7.5],
  },
  {
    id: "secret_jib_serv_e",
    label: "Wainscot Jib Panel (North Hall)",
    closedHint: "[E] Unlatch the north hall jib-door",
    openedHint: "Servants' route behind the cloak room open",
    position: [47.2, 2.8, -3.0],
  },
  {
    id: "secret_lib_bookcase",
    label: "Folio Bookpress Pivot (Library)",
    closedHint: "[E] Pull the brass folio latch behind the presses",
    openedHint: "Secret passage to the private study exposed",
    position: [-52.0, 2.9, -0.6],
  },
  {
    id: "secret_vault_stair",
    label: "Panelled Charter Cabinet (Private Study)",
    closedHint: "[E] Swing the concealed stair panel",
    openedHint: "Descent to the B2 archive vault open",
    position: [-50.5, 2.9, -16.4],
  },
  {
    id: "secret_keep_hearth",
    label: "Heraldic Fireback (Banquet Hall)",
    closedHint: "[E] Turn the iron heraldic bracket in the triple hearth",
    openedHint: "Chimney-flue descent to the cellar bins open",
    position: [36.2, 3.0, 17.5],
  },
  {
    id: "secret_chapel_wall",
    label: "Carved Panel (Smoking Room)",
    closedHint: "[E] Slide the carved oak panel beside the inglenook",
    openedHint: "Gun room panel open",
    position: [52.0, 2.9, 12.6],
  },
  {
    id: "secret_retreat_mirror",
    label: "Beveled Dressing Mirror (East Gallery)",
    closedHint: "[E] Unlatch the mirror door in the family sitting room",
    openedHint: "Hidden gallery stair open",
    position: [4.0, 9.7, 13.6],
  },
  {
    id: "secret_attic_hatch",
    label: "Nursery Attic Maintenance Hatch",
    closedHint: "[E] Lift the timber trapdoor hatch",
    openedHint: "Ladder descent into the sealed nursery open",
    position: [6.0, 21.0, 19.8],
  },
  {
    id: "nursery_seal_bar",
    label: "Barred Nursery Gallery Door",
    closedHint: "[E] Lift the oak security bar on the nursery door",
    openedHint: "Nursery wing unbarred onto the third-floor gallery",
    position: [-2.0, 14.2, 19.5],
    requireEastSideToUnlock: true,
    lockedFromOtherSideText: "Barred firmly from the nursery interior — find another route inside.",
  },
  {
    id: "secret_crypt_grille",
    label: "Rusted Wrought-Iron Archive Grille (B2)",
    closedHint: "[E] Unpin the iron bolt between crypt and archive",
    openedHint: "B2 archive–crypt gate unbolted",
    position: [-42.0, -7.1, -8.0],
  },
  {
    id: "secret_mausoleum_slab",
    label: "Displaced Marble Cenotaph Slab",
    closedHint: "[E] Brace a shoulder and slide the ledger open",
    openedHint: "Mausoleum shaft to the B2 tunnel clear",
    position: [74.0, 1.1, -39.5],
  },
];

/* ------------------------------------------------------------------ */
/* Structural colonnades & facade order                                */
/* ------------------------------------------------------------------ */

const WINTER_RING: [number, number][] = [
  [-6.2, 0], [-4.4, 4.4], [0, 6.2], [4.4, 4.4], [6.2, 0], [4.4, -4.4], [0, -6.2], [-4.4, -4.4],
];

export const VALLENCOURT_COLUMNS: readonly ColumnSpec[] = [
  // Sunken winter garden: the octagonal ring of stone arches
  ...WINTER_RING.map(([dx, dz]) => ({
    x: 17 + dx,
    z: 14 + dz,
    baseY: LEVELS.ground.floorY,
    height: 12.6,
    radius: 0.3,
    style: "arcade" as const,
  })),
  // East front open loggia in front of the tapestry gallery
  ...[-39, -34.5, -30, -25.5, -21, -16.5].map((x) => ({
    x,
    z: 23.2,
    baseY: LEVELS.ground.floorY,
    height: 5.6,
    radius: 0.34,
    style: "arcade" as const,
  })),
  // West loggia, opening the state rooms to the mountains
  ...[-38, -33.5, -29, -24.5, -20, -15.5, -11].map((x) => ({
    x,
    z: -16,
    baseY: LEVELS.ground.floorY,
    height: 5.6,
    radius: 0.34,
    style: "arcade" as const,
  })),
];
