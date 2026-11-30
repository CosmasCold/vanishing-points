/**
 * Case 06 floor-plan derived collision.
 *
 * The player capsule is still owned by CanfrancCamera; this module only stops
 * it crossing masonry, railings and the edges of open stair wells. Interior
 * partitions, stair towers and underpass walls are generated from
 * canfrancSpatialPlan so a rendered doorway is always walkable and a rendered
 * wall is always solid.
 */
import {
  CANFRANC_LEVELS,
  ENTRY_LANDING_DEPTH,
  GROUND_PARTITIONS,
  UPPER_PARTITIONS,
  MAIN_UNDERPASS,
  NORTH_UNDERPASS,
  STAIR_CORES,
  STAIR_LANDINGS,
  VESTIBULE_STAIR,
  partitionSolids,
  stairCoreFootprint,
  type PartitionSpec,
} from "./canfrancSpatialPlan";

export interface WallRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

const walls: WallRect[] = [];
function add(x: number, z: number, sx: number, sz: number, minY = -1.0, maxY = 5.0) {
  // Extents are normalised: plan data may express a run in either direction
  // (the vestibule stair is authored north -> south).
  const hx = Math.abs(sx) / 2;
  const hz = Math.abs(sz) / 2;
  walls.push({
    minX: x - hx,
    maxX: x + hx,
    minZ: z - hz,
    maxZ: z + hz,
    minY,
    maxY,
  });
}
function addWallWithPortal(
  x: number,
  z: number,
  width: number,
  opening: number,
  thickness: number,
  minY = -1.0,
  maxY = 5.0,
) {
  const side = (width - opening) * 0.5;
  if (side < 0.02) return;
  add(x, z - width / 2 + side / 2, thickness, side, minY, maxY);
  add(x, z + width / 2 - side / 2, thickness, side, minY, maxY);
}

/** Add a plan partition's solid segments at their true storey elevation. */
function addPartition(p: PartitionSpec) {
  for (const s of partitionSolids(p)) {
    add(s.x, s.z, s.sx, s.sz, s.y, s.y + s.h);
  }
}
GROUND_PARTITIONS.forEach(addPartition);
UPPER_PARTITIONS.forEach(addPartition);

// ---------------------------------------------------------------------------
// Façade structure (unchanged architectural envelope)
// ---------------------------------------------------------------------------

// Central façades: three real portal arches centred at Z=-8,0,+8.
for (const x of [-6.25, 6.25]) {
  add(x, -12.825, 0.68, 6.35);
  add(x, -4.0, 0.68, 4.7);
  add(x, 4.0, 0.68, 4.7);
  add(x, 12.825, 0.68, 6.35);
}
// Central end gables: 4.4m through passage at ground level.
for (const z of [-15.91, 15.91]) {
  add(-4.31, z, 3.98, 0.43);
  add(4.31, z, 3.98, 0.43);
  // Upper masonry infill above the mezzanine balustrade.
  add(0, z, 10.8, 0.4, 7.2, 13.2);
  // Mezzanine balustrade overlooking the double-height hall.
  add(0, z, 10.8, 0.18, 5.95, 7.2);
}

// Two repeating galleries, thirteen bay centres per wing.
for (const direction of [-1, 1]) {
  const start = direction < 0 ? -82 : 16;
  const bw = 66 / 13;
  for (let i = 0; i < 13; i++) {
    const z = start + (i + 0.5) * bw;
    const n = i + (direction > 0 ? 40 : 0);
    for (const x of [-5.77, 5.77]) {
      if (n % 7 === 3) addWallWithPortal(x, z, bw, 2.5, 0.69);
      else add(x, z, 0.69, bw + 0.005);
    }
  }
  const pstart = direction < 0 ? -95.5 : 82;
  for (let i = 0; i < 3; i++) {
    const z = pstart + (i + 0.5) * 4.5;
    for (const x of [-6.18, 6.18]) {
      if (i === 1) addWallWithPortal(x, z, 4.5, 2.5, 0.68);
      else add(x, z, 0.68, 4.5);
    }
  }
  for (const x of [-5.99, 5.99]) add(x, direction * 82, 0.8, 0.43);
}
// Terminal pavilion façades and ends are windowed masonry.
for (const zc of [-108, 108]) {
  for (const x of [-6.53, 6.53]) add(x, zc, 0.8, 25);
  const endZ = zc < 0 ? -120.5 : 120.5;
  add(0, endZ, 13.0, 0.55);
}
// Canopy columns on both elevations.
for (let z = -114; z <= 114; z += 6) {
  add(-12.38, z, 0.48, 0.48);
  add(12.38, z, 0.48, 0.48);
}
// Ticket counter suites: two documented bays on the west wall, both south of
// the vestibule stair well so the north aisle and the well edge stay clear.
add(-4.38, 3.4, 1.35, 4.0);
add(-4.38, 12.2, 1.35, 3.6);
for (const x of [-3.95, 3.95]) add(x, 7, 2.42, 0.14);
for (const x of [-4.7, 4.7]) add(x, -21.2, 0.9, 11.1);
add(-1.8, -21, 1.55, 2.65);
// Customs examination counters (resited to leave the central aisle open).
for (const z of [-36, -44]) {
  add(-2.6, z, 2.4, 1.15);
  add(2.6, z, 2.4, 1.15);
}
// Kitchen range and waiting-room stove, now beside the circulation route.
add(3.0, 85, 2.2, 5.0);

// ---------------------------------------------------------------------------
// Stair towers: side walls, far walls, landings and void railings
// ---------------------------------------------------------------------------

for (const core of STAIR_CORES) {
  const fp = stairCoreFootprint(core.core);
  // Stairwell side walls: the west and east flanks of the tower.
  add(fp.x0, (fp.z0 + fp.z1) / 2, 0.22, fp.z1 - fp.z0, 0, 11.5);
  // East flank opens for 2.2 m at the stair head (terminal gallery access).
  const g0 = Math.min(fp.entry, fp.entry + Math.sign(fp.far - fp.entry) * 2.2);
  const g1 = Math.max(fp.entry, fp.entry + Math.sign(fp.far - fp.entry) * 2.2);
  if (g0 > fp.z0) add(fp.x1, (fp.z0 + g0) / 2, 0.22, g0 - fp.z0, 0, 11.5);
  if (g1 < fp.z1) add(fp.x1, (g1 + fp.z1) / 2, 0.22, fp.z1 - g1, 0, 11.5);
  // Central spine between the up and down flights: the void is solid.
  const turn = fp.entry + Math.sign(fp.far - fp.entry) * ENTRY_LANDING_DEPTH;
  const spineZ0 = Math.min(turn, fp.entry + Math.sign(fp.far - fp.entry) * 4.0);
  const spineZ1 = Math.max(turn, fp.entry + Math.sign(fp.far - fp.entry) * 4.0);
  add(0, (spineZ0 + spineZ1) / 2, 0.42, spineZ1 - spineZ0, -0.5, 11.5);
  // Far wall: ground passage at the east half, solid landing edge above.
  const dir = core.dir;
  const farZ = fp.far;
  // Ground-level opening (under the landings) x 0.9 .. 2.1.
  add((fp.x0 + 0.9) / 2, farZ, Math.abs(0.9 - fp.x0), 0.24, 0, 2.4);
  add((2.1 + fp.x1) / 2, farZ, Math.abs(fp.x1 - 2.1), 0.24, 0, 2.4);
  // Landing edge / wall above the ground opening.
  add(0, farZ, (fp.x1 - fp.x0), 0.24, 2.4, 11.5);
  // Balustrade around the first-floor void (west side only; east is gallery).
  add(fp.x0, (fp.z0 + fp.z1) / 2, 0.16, fp.z1 - fp.z0, 6.0, 7.15);
  add(0, fp.far, fp.x1 - fp.x0, 0.16, 6.0, 7.15);
  // Attic void balustrade.
  add(fp.x0, (fp.z0 + fp.z1) / 2, 0.16, fp.z1 - fp.z0, 11.5, 12.6);
  add(0, fp.far, fp.x1 - fp.x0, 0.16, 11.5, 12.6);
  // First-floor gallery rail along the open well (east flank).
  add(fp.x1, (fp.z0 + fp.z1) / 2, 0.16, fp.z1 - fp.z0, 6.0, 7.15);
  void dir;
}
// Landing platforms are walkable, not colliders. Only their outer enclosure
// (the tower walls above) blocks.

// ---------------------------------------------------------------------------
// Central vestibule stair and main underpass
// ---------------------------------------------------------------------------

const vs = VESTIBULE_STAIR;
const mu = MAIN_UNDERPASS;
const muZc = (mu.zNorth + mu.zSouth) / 2;
// The corrected stair is north-south: both long cheeks run along Z and the
// south edge is the only open entry from the hall.
add(vs.x0 - 0.18, (vs.z0 + vs.z1) / 2, 0.36, vs.z1 - vs.z0, 0.0, 1.15);
add(vs.x1 + 0.18, (vs.z0 + vs.z1) / 2, 0.36, vs.z1 - vs.z0, 0.0, 1.15);
add((vs.x0 + vs.x1) / 2, vs.z0 - 0.18, vs.x1 - vs.x0 + 0.72, 0.36, 0.0, 1.15);
// The flight is above the underpass; only its bottom landing has below-slab
// cheek walls. Leaving the tunnel span open makes the landing a real junction
// instead of a solid vertical shaft dropped into the passage.
const landingZc = (vs.landing.z0 + vs.landing.z1) / 2;
const landingDepth = vs.landing.z1 - vs.landing.z0;
add(vs.x0 - 0.12, landingZc, 0.24, landingDepth + 0.48, -4.2, 0.0);
add(vs.x1 + 0.12, landingZc, 0.24, landingDepth + 0.48, -4.2, 0.0);

// Tunnel side walls, run along X. The south wall has two real openings: the
// compact vestibule stair landing and the eastern platform stair. This keeps
// the underpass readable as one continuous passage.
add((mu.xMin + mu.xMax) / 2, mu.zNorth, mu.xMax - mu.xMin, 0.42, -5.2, -0.9);
const es = mu.eastStair;
const stairGap0 = vs.x0 - 0.48;
const stairGap1 = vs.x1 + 0.48;
add((mu.xMin + stairGap0) / 2, mu.zSouth, stairGap0 - mu.xMin, 0.42, -5.2, -0.9);
add((stairGap1 + es.x0) / 2, mu.zSouth, es.x0 - stairGap1, 0.42, -5.2, -0.9);
add((es.x1 + mu.xMax) / 2, mu.zSouth, mu.xMax - es.x1, 0.42, -5.2, -0.9);
// End walls beyond the stair heads.
add(mu.xMin - 0.1, muZc, 0.42, 3.9, -5.2, -1.1);
add(mu.xMax + 0.1, muZc, 0.42, 3.9, -5.2, -1.1);
// The Z=-8 east arch is a real platform doorway again; the V9 blind-arch
// railing was only needed while the old stair occupied that bay.
// Western and eastern stairwell cheek walls rising to the surface.
add(-25.0, muZc - 1.85, 5.2, 0.26, -4.2, 0.4);
add(-25.0, muZc + 1.85, 5.2, 0.26, -4.2, 0.4);
// Eastern stairwell cheeks and platform-level balustrade around its head.
add(es.x0, (es.zBottom + es.zTop) / 2, 0.26, es.zTop - es.zBottom, -4.2, 0.55);
add(es.x1, (es.zBottom + es.zTop) / 2, 0.26, es.zTop - es.zBottom, -4.2, 0.55);
add((es.x0 + es.x1) / 2, es.zBottom, es.x1 - es.x0, 0.18, 0.3, 1.45);
add(es.x0, (es.zBottom + es.zTop) / 2, 0.18, es.zTop - es.zBottom, 0.3, 1.45);
add(es.x1, (es.zBottom + es.zTop) / 2, 0.18, es.zTop - es.zBottom, 0.3, 1.45);

// ---------------------------------------------------------------------------
// Northern service underpass
// ---------------------------------------------------------------------------

const nu = NORTH_UNDERPASS;
// Tunnel side walls.
add((nu.xMin + nu.xMax) / 2, nu.z0 - 0.11, nu.xMax - nu.xMin, 0.34, -5.2, -0.9);
add((nu.xMin + nu.xMax) / 2, nu.z1 + 0.11, nu.xMax - nu.xMin, 0.34, -5.2, -0.9);
// West stairwell cheeks (inside the baggage hall) and its floor void rails.
const nuStairHalf = Math.abs(nu.westStair.zTop - nu.westStair.zBottom) / 2;
add(nu.westStair.x0, (nu.westStair.zTop + nu.westStair.zBottom) / 2, 0.16, nuStairHalf * 2, 0, 1.15);
add(nu.westStair.x1, (nu.westStair.zTop + nu.westStair.zBottom) / 2, 0.16, nuStairHalf * 2, 0, 1.15);
// East stairwell cheeks rising to the freight apron headhouse.
add((nu.eastStair.xBottom + nu.eastStair.xTop) / 2, nu.z0 - 0.11, nu.eastStair.xTop - nu.eastStair.xBottom, 0.3, -4.2, 0.0);
add((nu.eastStair.xBottom + nu.eastStair.xTop) / 2, nu.z1 + 0.11, nu.eastStair.xTop - nu.eastStair.xBottom, 0.3, -4.2, 0.0);

// Freight transshipment building exterior.
add(38.5, -15.0, 0.45, 100.0, -1.0, 6.0);

export function canfrancBlocked(x: number, z: number, radius = 0.32, y = 0): boolean {
  for (const w of walls) {
    if (w.minY !== undefined && y < w.minY - 0.05) continue;
    // A wall whose top is at or below the player's feet is structure beneath
    // the current floor (underpass walls under the hall), not an obstacle.
    if (w.maxY !== undefined && y >= w.maxY - 0.02) continue;
    if (w.maxY !== undefined && y > w.maxY + 0.05) continue;
    const nearX = Math.max(w.minX, Math.min(x, w.maxX));
    const nearZ = Math.max(w.minZ, Math.min(z, w.maxZ));
    const dx = x - nearX;
    const dz = z - nearZ;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

/** Sliding collision. Cross-axis movement remains possible against wall faces. */
export function resolveCanfrancWallCollision(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius = 0.32,
  y = 0,
): { x: number; z: number } {
  let x = fromX;
  let z = fromZ;
  // A fast stride can still tunnel through a 40cm wall. Substep to <=0.18m.
  const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / 0.18));
  const stepX = (toX - fromX) / steps;
  const stepZ = (toZ - fromZ) / steps;
  for (let i = 0; i < steps; i++) {
    if (!canfrancBlocked(x + stepX, z, radius, y)) x += stepX;
    if (!canfrancBlocked(x, z + stepZ, radius, y)) z += stepZ;
  }
  return { x, z };
}

/** Exposed for the coverage tests: total collider count by storey. */
export function canfrancWallCount(): number {
  return walls.length;
}

/** Exposed for diagnostics and coverage tests. */
export function canfrancWallRects(): readonly WallRect[] {
  return walls;
}

export { CANFRANC_LEVELS, STAIR_LANDINGS };
