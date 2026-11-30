/**
 * Hashima Lighthouse replacement v3, same world anchor as supplied original.
 * Visual/collision reference only. Existing player system must be reconciled.
 * Near-exact walkability uses polar/radial constraints, NOT broad AABBs.
 */
export const LIGHTHOUSE_BASE = { x: -4.5, z: 83.5, terraceY: 34.2 } as const;
export const PLINTH_TOP = 0.92;
export const PLINTH_TOP_Y = LIGHTHOUSE_BASE.terraceY + PLINTH_TOP;
export const TOWER_BASE_R = 1.18;
export const TOWER_TOP_R = 1.04;
export const TOWER_SEAM_COUNT = 4;
export const DECK_Y = 44.91 - PLINTH_TOP_Y;
export const DECK_WORLD_Y = 44.91;
export const GALLERY_OUTER_R = 2.24; // vs 1.76 before; practical human-scale ring
export const GALLERY_INNER_R = 1.035;
export const RAIL_R = 2.17;
export const RAIL_TOP = DECK_Y + 1.04;
export const UPPER_DRUM_R = 0.59;
export const UPPER_DRUM_TOP = 46.20 - PLINTH_TOP_Y;
export const LANTERN_BASE_Y = 46.28 - PLINTH_TOP_Y;
export const LANTERN_GLASS_Y0 = 46.46 - PLINTH_TOP_Y;
export const LANTERN_GLASS_Y1 = 47.39 - PLINTH_TOP_Y;
export const LANTERN_R = 0.539;
export const LANTERN_CORNICE_Y = 47.52 - PLINTH_TOP_Y;
export const DOME_TOP = 47.92 - PLINTH_TOP_Y;
export const FINIAL_TOP = 48.99 - PLINTH_TOP_Y;
export const BEACON_WORLD = { x: -4.5, y: 46.98, z: 83.5 } as const;
export const FLASH_PERIOD_SECONDS = 3;
export const beaconWorldY = (localY: number) => PLINTH_TOP_Y + localY;

export const LADDER = {
  x: LIGHTHOUSE_BASE.x,
  planeZ: LIGHTHOUSE_BASE.z - 1.44,
  bodyZ: LIGHTHOUSE_BASE.z - 1.68,
  baseY: 34.58,
  topY: 45.35,
  railHalfWidth: .335,
  rungSpacing: .295,
  firstRung: .14,
  lastRung: 10.17,
  gapHalf: .57,
  // Top-of-ladder exit is a sideways transition onto the solid ring at this
  // physical, unobstructed location. Integrator must adapt ladder controller.
  exitX: LIGHTHOUSE_BASE.x + .83,
  exitZ: LIGHTHOUSE_BASE.z - 1.43,
  exitY: 44.91,
} as const;

export const GALLERY_DECK_COLLISION = {
  cx: LIGHTHOUSE_BASE.x,
  cz: LIGHTHOUSE_BASE.z,
  y: DECK_WORLD_Y,
  innerRadius: GALLERY_INNER_R,
  outerRadius: GALLERY_OUTER_R,
  // Actual mesh has a RECTANGULAR floor hatch / notch down the seaward (-Z) face.
  notchHalfWidth: .57,
  notchZMax: LIGHTHOUSE_BASE.z - 1.07,
} as const;

export function isGalleryDeckPoint(x: number, z: number, capsuleRadius = 0): boolean {
  const dx = x - LIGHTHOUSE_BASE.x;
  const dz = z - LIGHTHOUSE_BASE.z;
  const r = Math.hypot(dx, dz);
  if (r < GALLERY_INNER_R + capsuleRadius || r > GALLERY_OUTER_R - capsuleRadius) return false;
  if (Math.abs(dx) < .57 + capsuleRadius && dz < -1.07 + capsuleRadius) return false;
  return true;
}

// Legacy AABB surface hints only: they are NOT the real circular deck collision.
// A new collision consumer should build a ring / triangle mesh from the GLB.
export const GALLERY_DECKS = [
  { id: 'beacon-gallery-west', minX: -6.50, maxX: -5.65, minZ: 82.65, maxZ: 84.35 },
  { id: 'beacon-gallery-east', minX: -3.35, maxX: -2.50, minZ: 82.65, maxZ: 84.35 },
  { id: 'beacon-gallery-south', minX: -5.50, maxX: -3.50, minZ: 84.72, maxZ: 85.52 },
  { id: 'beacon-gallery-north-west', minX: -6.17, maxX: -5.52, minZ: 81.71, maxZ: 82.33 },
  { id: 'beacon-gallery-north-east', minX: -3.48, maxX: -2.83, minZ: 81.71, maxZ: 82.33 },
] as const;

// Individual short convex rail proxies, NO bridging across seaward (-Z) gate.
const aStart = -Math.PI/2 + .34;
const aEnd = -Math.PI/2 + 2*Math.PI - .34;
export const GALLERY_RAIL_COLLIDERS = Array.from({ length: 30 }, (_, i) => {
  const a0 = aStart + (aEnd-aStart)*i/30;
  const a1 = aStart + (aEnd-aStart)*(i+1)/30;
  const x0 = LIGHTHOUSE_BASE.x + RAIL_R*Math.cos(a0);
  const x1 = LIGHTHOUSE_BASE.x + RAIL_R*Math.cos(a1);
  const z0 = LIGHTHOUSE_BASE.z + RAIL_R*Math.sin(a0);
  const z1 = LIGHTHOUSE_BASE.z + RAIL_R*Math.sin(a1);
  return { minX: Math.min(x0,x1)-.04, maxX: Math.max(x0,x1)+.04,
           minZ: Math.min(z0,z1)-.04, maxZ: Math.max(z0,z1)+.04 };
});

// Historic collider exports retained as BROAD-PHASE bounds. Convert actual
// shaft to cylinder collider to avoid diagonal AABB protruding into gallery.
export const TOWER_COLLIDER = {
  minX: LIGHTHOUSE_BASE.x - 1.18, maxX: LIGHTHOUSE_BASE.x + 1.18,
  minZ: LIGHTHOUSE_BASE.z - 1.18, maxZ: LIGHTHOUSE_BASE.z + 1.18,
  minY: LIGHTHOUSE_BASE.terraceY, maxY: DECK_WORLD_Y - .06,
} as const;
export const TOWER_CYLINDER_COLLIDER = {
  x: LIGHTHOUSE_BASE.x, z: LIGHTHOUSE_BASE.z, r: 1.18,
  minY: LIGHTHOUSE_BASE.terraceY, maxY: DECK_WORLD_Y,
} as const;
export const UPPER_DRUM_COLLIDER = {
  minX: LIGHTHOUSE_BASE.x - .60, maxX: LIGHTHOUSE_BASE.x + .60,
  minZ: LIGHTHOUSE_BASE.z - .60, maxZ: LIGHTHOUSE_BASE.z + .60,
  minY: DECK_WORLD_Y - .06, maxY: 47.48,
} as const;
export const SHELTER = {
  minX: LIGHTHOUSE_BASE.x + .94,
  maxX: LIGHTHOUSE_BASE.x + 3.32,
  minZ: LIGHTHOUSE_BASE.z - .80,
  maxZ: LIGHTHOUSE_BASE.z + 1.32,
  baseY: LIGHTHOUSE_BASE.terraceY,
  height: 2.60,
} as const;
