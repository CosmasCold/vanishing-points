/**
 * Vallencourt Estate — plan derivation.
 *
 * The room schedule in vallencourtPlan.ts is the single source of truth. Everything below is
 * computed from it so the shell, the interiors, the colliders and the nav solver can never
 * disagree:
 *
 *   rooms  ─┬─► auxiliary fill (perfect tiling, no orphan space)
 *           ├─► communicating doorways (adjacency graph, hermetic to the plan)
 *           ├─► wall runs (merged room edges) with door + window apertures
 *           ├─► window schedule (one per structural bay on exterior walls only)
 *           └─► floor slabs (room rects minus double-height voids and stair openings)
 */

import {
  ENTRANCE_PORTICO,
  EXTERIOR_WALL_T,
  FOOTPRINTS,
  HERO_DOORS,
  JIB_DOORS,
  LEVELS,
  PARTITION_T,
  VALLENCOURT_LANDINGS,
  VALLENCOURT_ROOMS,
  VALLENCOURT_STAIRS,
  VALLENCOURT_VOIDS,
  WALL_T,
  WING_MAIN,
  WING_SERVICE,
  rectContains,
  type DoorSpec,
  type FloorLevelId,
  type InteriorLevel,
  type Rect,
  type RoomDefinition,
  type StairRamp,
  type VoidSpec,
  type WallOpening,
  type WallSegmentSpec,
  type WalkableSlab,
  type WindowSpec,
  type WindowStyle,
} from "./vallencourtPlan.ts";

const EPS = 1e-4;

/* ------------------------------------------------------------------ */
/* 1. Room fabric: curated rooms + auxiliary fill                      */
/* ------------------------------------------------------------------ */

function subtractRects(area: Rect, holes: readonly Rect[]): Rect[] {
  const xs = new Set<number>([area[0], area[2]]);
  const zs = new Set<number>([area[1], area[3]]);
  for (const h of holes) {
    for (const v of [h[0], h[2]]) if (v > area[0] && v < area[2]) xs.add(v);
    for (const v of [h[1], h[3]]) if (v > area[1] && v < area[3]) zs.add(v);
  }
  const xa = [...xs].sort((a, b) => a - b);
  const za = [...zs].sort((a, b) => a - b);

  const cells: Rect[] = [];
  for (let i = 0; i < xa.length - 1; i++) {
    for (let j = 0; j < za.length - 1; j++) {
      const cx = (xa[i] + xa[i + 1]) / 2;
      const cz = (za[j] + za[j + 1]) / 2;
      if (holes.some((h) => rectContains(h, cx, cz))) continue;
      cells.push([xa[i], za[j], xa[i + 1], za[j + 1]]);
    }
  }
  return cells;
}

function mergeCells(cells: Rect[]): Rect[] {
  // Row merge first, then column merge: keeps the count low enough for one merged draw call.
  const rows = new Map<string, Rect[]>();
  for (const c of cells) {
    const key = `${c[1].toFixed(3)}:${c[3].toFixed(3)}`;
    const list = rows.get(key);
    if (list) list.push(c);
    else rows.set(key, [c]);
  }
  const rowMerged: Rect[] = [];
  for (const list of rows.values()) {
    list.sort((a, b) => a[0] - b[0]);
    let cur: Rect | null = null;
    for (const c of list) {
      if (cur && Math.abs(c[0] - cur[2]) < EPS) cur = [cur[0], cur[1], c[2], cur[3]];
      else {
        if (cur) rowMerged.push(cur);
        cur = c;
      }
    }
    if (cur) rowMerged.push(cur);
  }
  return rowMerged;
}

function voidsOnLevel(level: InteriorLevel): VoidSpec[] {
  const y = LEVELS[level].floorY;
  return VALLENCOURT_VOIDS.filter((v) => LEVELS[v.level].floorY < y - EPS && v.top > y + EPS);
}

function levelFixtureRects(level: InteriorLevel): Rect[] {
  return [...VALLENCOURT_LANDINGS.filter((l) => l.level === level).map((l) => l.rect)];
}

/** Builds the definitive room fabric: curated rooms plus auxiliary volumes filling slop. */
function buildFabric(): RoomDefinition[] {
  const out: RoomDefinition[] = [...VALLENCOURT_ROOMS];
  const fillLevels: InteriorLevel[] = ["ground", "f2", "f3", "f4", "attic"];

  for (const level of fillLevels) {
    const spec = LEVELS[level];
    const occupied = out.filter((r) => r.level === level).map((r) => r.rect);
    const holes = voidsOnLevel(level).map((v) => v.rect);
    const landings = levelFixtureRects(level);

    for (const foot of FOOTPRINTS) {
      const free = subtractRects(foot, [...occupied, ...holes, ...landings]);
      const merged = mergeCells(free);
      merged.forEach((rect, i) => {
        const w = rect[2] - rect[0];
        const d = rect[3] - rect[1];
        if (w < 0.45 || d < 0.45) return;
        out.push({
          id: `aux_${level}_${i}_${Math.round(rect[0])}_${Math.round(rect[1])}`,
          name: w > 6 && d > 6 ? "Unassigned Apartment" : "Store & Passage",
          frenchName: w > 6 && d > 6 ? "Appartement Vacant" : "Débarras",
          level,
          phase: "phase3-finish",
          category: "service",
          rect,
          floorY: spec.floorY,
          ceilingY: spec.floorY + spec.clear,
          slab: spec.slab,
          windowStyle: "mullion",
          auxiliary: true,
          note: "Auxiliary volume completing the plan: closed for the season, shuttered, unfurnished.",
        });
      });
    }
  }
  return out;
}

export const VALLENCOURT_FABRIC: readonly RoomDefinition[] = buildFabric();

export const ROOMS_BY_LEVEL: Record<InteriorLevel, RoomDefinition[]> = {
  b2: VALLENCOURT_FABRIC.filter((r) => r.level === "b2"),
  b1: VALLENCOURT_FABRIC.filter((r) => r.level === "b1"),
  ground: VALLENCOURT_FABRIC.filter((r) => r.level === "ground"),
  f2: VALLENCOURT_FABRIC.filter((r) => r.level === "f2"),
  f3: VALLENCOURT_FABRIC.filter((r) => r.level === "f3"),
  f4: VALLENCOURT_FABRIC.filter((r) => r.level === "f4"),
  attic: VALLENCOURT_FABRIC.filter((r) => r.level === "attic"),
};

const ROOM_INDEX = new Map(VALLENCOURT_FABRIC.map((r) => [r.id, r]));

export function roomById(id: string): RoomDefinition | undefined {
  return ROOM_INDEX.get(id);
}

/* ------------------------------------------------------------------ */
/* 2. Doorways                                                          */
/* ------------------------------------------------------------------ */

/** Shared boundary between two rooms, with the overlap interval, or null. */
function sharedEdge(a: Rect, b: Rect): { axis: "x" | "z"; pos: number; from: number; to: number } | null {
  // Vertical boundary (wall runs along Z at x = const)
  for (const xa of [a[0], a[2]]) {
    for (const xb of [b[0], b[2]]) {
      if (Math.abs(xa - xb) > 0.02) continue;
      const from = Math.max(a[1], b[1]);
      const to = Math.min(a[3], b[3]);
      if (to - from > 0.3) return { axis: "z", pos: (xa + xb) / 2, from, to };
    }
  }
  // Horizontal boundary (wall runs along X at z = const)
  for (const za of [a[1], a[3]]) {
    for (const zb of [b[1], b[3]]) {
      if (Math.abs(za - zb) > 0.02) continue;
      const from = Math.max(a[0], b[0]);
      const to = Math.min(a[2], b[2]);
      if (to - from > 0.3) return { axis: "x", pos: (za + zb) / 2, from, to };
    }
  }
  return null;
}

const LEVEL_DOOR_HEIGHT: Record<InteriorLevel, number> = {
  ground: 2.9,
  f2: 2.8,
  f3: 2.6,
  f4: 2.35,
  attic: 2.2,
  b1: 2.45,
  b2: 2.6,
};

function buildDoors(): DoorSpec[] {
  const doors: DoorSpec[] = [];
  const heroPairs = new Set(HERO_DOORS.map((h) => `${h.level}:${[h.a, h.b].sort().join("|")}`));
  const jibPairs = new Set(JIB_DOORS.map((j) => `${j.level}:${[j.a, j.b].sort().join("|")}`));

  // Declared hero / secret thresholds
  for (const h of HERO_DOORS) {
    if (h.width < 0.2) continue;
    const a = roomById(h.a);
    const b = roomById(h.b);
    if (!a || !b) continue;
    const edge = sharedEdge(a.rect, b.rect);
    if (!edge) continue;
    const span = edge.to - edge.from;
    if (span < h.width + 0.2) continue;
    const mid = (edge.from + edge.to) / 2 + (h.offset ?? 0);
    doors.push({
      id: `hero_${h.level}_${h.a}_${h.b}`,
      level: h.level,
      a: h.a,
      b: h.b,
      axis: edge.axis,
      pos: edge.pos,
      at: Math.max(edge.from + h.width / 2 + 0.15, Math.min(edge.to - h.width / 2 - 0.15, mid)),
      width: h.width,
      height: Math.min(h.height, LEVELS[h.level].clear - 0.1),
      gatedBy: h.gatedBy,
      formal: h.formal,
      label: h.label,
    });
  }

  for (const j of JIB_DOORS) {
    const a = roomById(j.a);
    const b = roomById(j.b);
    if (!a || !b) continue;
    const edge = sharedEdge(a.rect, b.rect);
    if (!edge) continue;
    const span = edge.to - edge.from;
    if (span < j.width + 0.2) continue;
    doors.push({
      id: `jib_${j.id}`,
      level: j.level,
      a: j.a,
      b: j.b,
      axis: edge.axis,
      pos: edge.pos,
      at: (edge.from + edge.to) / 2,
      width: j.width,
      height: j.height,
      gatedBy: j.id,
    });
  }

  // Automatic communicating doors: every adjacent room pair, except the declared ones
  for (const level of Object.keys(ROOMS_BY_LEVEL) as InteriorLevel[]) {
    const rooms = ROOMS_BY_LEVEL[level].filter((r) => r.category !== "exterior");
    for (let i = 0; i < rooms.length; i++) {
      for (let k = i + 1; k < rooms.length; k++) {
        const a = rooms[i];
        const b = rooms[k];
        if (a.id === b.id) continue;
        // Sealed chambers are entered only through their declared hidden threshold.
        if (a.secret || b.secret) continue;
        const pair = `${level}:${[a.id, b.id].sort().join("|")}`;
        if (heroPairs.has(pair) || jibPairs.has(pair)) continue;
        const edge = sharedEdge(a.rect, b.rect);
        if (!edge) continue;
        const span = edge.to - edge.from;
        if (span < 1.5) continue;
        const bothFormal =
          (a.category === "public" || a.category === "private" || a.category === "guest") &&
          (b.category === "public" || b.category === "private" || b.category === "guest") &&
          !a.auxiliary &&
          !b.auxiliary;
        const width = bothFormal && span >= 3.4 ? 2.4 : 1.6;
        if (span < width + 0.4) continue;
        const at = (edge.from + edge.to) / 2;
        doors.push({
          id: `door_${level}_${a.id}__${b.id}`,
          level,
          a: a.id,
          b: b.id,
          axis: edge.axis,
          pos: edge.pos,
          at,
          width,
          height: LEVEL_DOOR_HEIGHT[level],
          formal: bothFormal,
        });
      }
    }
  }
  return doors;
}

export const VALLENCOURT_DOORS: readonly DoorSpec[] = buildDoors();

const DOORS_BY_LEVEL: Record<InteriorLevel, DoorSpec[]> = {
  b2: [], b1: [], ground: [], f2: [], f3: [], f4: [], attic: [],
};
for (const d of VALLENCOURT_DOORS) DOORS_BY_LEVEL[d.level].push(d);

export function doorsOnLevel(level: InteriorLevel): readonly DoorSpec[] {
  return DOORS_BY_LEVEL[level];
}

/* ------------------------------------------------------------------ */
/* 3. Wall runs with apertures                                          */
/* ------------------------------------------------------------------ */

/**
 * Windows: distributed per 4.2 m structural bay, on exterior walls only, with sill/head
 * derived from the storey so every opening belongs to a real, walkable room.
 */
const WINDOW_BAND: Record<InteriorLevel, { sill: number; head: number } | null> = {
  b2: null,
  b1: { sill: 2.3, head: 3.3 },
  ground: { sill: 2.0, head: 4.9 },
  f2: { sill: 0.9, head: 3.55 },
  f3: { sill: 0.7, head: 2.85 },
  f4: { sill: 1.2, head: 2.5 },
  attic: { sill: 0.9, head: 2.1 },
};

const WINDOW_WIDTH: Record<WindowStyle, number> = {
  mullion: 2.0,
  arch: 2.2,
  lancet: 1.2,
  arcade: 3.4,
  glass: 3.2,
  none: 0,
};

interface WallPiece {
  axis: "x" | "z";
  pos: number;
  from: number;
  to: number;
  room: RoomDefinition;
}

function buildWallsAndWindows(): { walls: WallSegmentSpec[]; windows: WindowSpec[] } {
  const walls: WallSegmentSpec[] = [];
  const windows: WindowSpec[] = [];

  for (const level of Object.keys(ROOMS_BY_LEVEL) as InteriorLevel[]) {
    const spec = LEVELS[level];
    const rooms = ROOMS_BY_LEVEL[level].filter((r) => r.category !== "exterior");
    const pieces: WallPiece[] = [];
    for (const r of rooms) {
      pieces.push({ axis: "x", pos: r.rect[3], from: r.rect[0], to: r.rect[2], room: r });
      pieces.push({ axis: "x", pos: r.rect[1], from: r.rect[0], to: r.rect[2], room: r });
      pieces.push({ axis: "z", pos: r.rect[0], from: r.rect[1], to: r.rect[3], room: r });
      pieces.push({ axis: "z", pos: r.rect[2], from: r.rect[1], to: r.rect[3], room: r });
    }

    // One wall line per unique (axis, position); split at every room corner so each atomic
    // segment has one owner and one inside/outside state.
    const lines = new Map<string, { axis: "x" | "z"; pos: number; cuts: Set<number>; pieces: WallPiece[] }>();
    for (const p of pieces) {
      const key = `${p.axis}@${p.pos.toFixed(3)}`;
      const line = lines.get(key) ?? { axis: p.axis, pos: p.pos, cuts: new Set<number>(), pieces: [] };
      line.cuts.add(Math.round(p.from * 100) / 100);
      line.cuts.add(Math.round(p.to * 100) / 100);
      line.pieces.push(p);
      lines.set(key, line);
    }

    const levelDoors = DOORS_BY_LEVEL[level];
    const minY = spec.floorY - 0.05;
    const maxY = spec.floorY + spec.clear + spec.slab + 0.05;
    let segmentIndex = 0;

    for (const line of lines.values()) {
      const cuts = [...line.cuts].sort((a, b) => a - b);
      interface Seg { from: number; to: number; exterior: boolean; room: RoomDefinition }
      const segments: Seg[] = [];

      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i];
        const b = cuts[i + 1];
        if (b - a < 0.2) continue;
        const owner = line.pieces.find((p) => p.from <= a + 0.012 && p.to >= b - 0.012)?.room;
        if (!owner) continue;
        const mid = (a + b) / 2;
        const solid = (offset: number) => {
          const px = line.axis === "x" ? mid : line.pos + offset;
          const pz = line.axis === "x" ? line.pos + offset : mid;
          return rooms.some((r) => rectContains(r.rect, px, pz, -0.02));
        };
        const exterior = !(solid(0.45) && solid(-0.45));
        segments.push({ from: a, to: b, exterior, room: owner });
      }

      // Merge consecutive segments with the same owner and side so a facade is one run.
      const merged: Seg[] = [];
      for (const s of segments) {
        const prev = merged[merged.length - 1];
        if (prev && Math.abs(prev.to - s.from) < 0.01 && prev.exterior === s.exterior && prev.room.id === s.room.id) {
          prev.to = s.to;
        } else {
          merged.push({ ...s });
        }
      }

      // Stair wells are shafts: no wall may cross a flight, its half-landing or its well.
      const levelStairs = VALLENCOURT_STAIRS.filter((s) => s.fromLevel === level || s.toLevel === level);
      const clipped: Seg[] = [];
      for (const seg of merged) {
        let spans: [number, number][] = [[seg.from, seg.to]];
        for (const s of levelStairs) {
          const flightAlongX = s.axis === "x";
          const wallAlongX = line.axis === "x";
          // A wall perpendicular to the flight is an end wall: it must be open at the well mouth
          // (inclusive). A wall parallel to the flight is a side wall: only one standing inside
          // the well is removed (exclusive).
          const perpendicular = flightAlongX !== wallAlongX;
          const perpLo = wallAlongX ? s.rect[1] : s.rect[0];
          const perpHi = wallAlongX ? s.rect[3] : s.rect[2];
          const eps = perpendicular ? 0.02 : -0.02;
          if (!(line.pos > perpLo - eps && line.pos < perpHi + eps)) continue;
          const cut: [number, number] = wallAlongX ? [s.rect[0], s.rect[2]] : [s.rect[1], s.rect[3]];
          const next: [number, number][] = [];
          for (const [a, b] of spans) {
            if (cut[1] <= a + 0.01 || cut[0] >= b - 0.01) {
              next.push([a, b]);
              continue;
            }
            if (cut[0] - a > 0.2) next.push([a, cut[0]]);
            if (b - cut[1] > 0.2) next.push([cut[1], b]);
          }
          spans = next;
        }
        for (const [a, b] of spans) if (b - a > 0.2) clipped.push({ ...seg, from: a, to: b });
      }

      for (const seg of clipped) {
        const openings: WallOpening[] = [];
        for (const d of levelDoors) {
          if (d.axis !== line.axis) continue;
          if (Math.abs(d.pos - line.pos) > 0.03) continue;
          if (d.at + d.width / 2 < seg.from - 0.01 || d.at - d.width / 2 > seg.to + 0.01) continue;
          openings.push({ at: d.at, width: d.width, height: d.height, sill: 0, kind: "door", gatedBy: d.gatedBy });
        }

        const style: WindowStyle = seg.room.windowStyle ?? "none";
        const band = WINDOW_BAND[level];
        // The attic sits inside the mansard, so an attic opening on the east front plane would be
        // buried in slate: the front's third storey is carried by the wall dormers instead.
        const buriedInRoof = level === "attic" && line.axis === "x" && line.pos > WING_MAIN[3] - 0.3;
        if (seg.exterior && style !== "none" && band && !buriedInRoof) {
          const width = WINDOW_WIDTH[style];
          // Biltmore's third storey is not a continuous glazed band on the east front: the lateral
          // ranges carry it in paired windows under stone wall dormers, set wide apart.
          const paired = level === "f3" && line.axis === "x" && Math.abs(line.pos - WING_MAIN[3]) < 0.05;
          const edge = paired ? 1.2 : 0;
          const usableFrom = seg.from + 1.5 + width / 2 + edge;
          const usableTo = seg.to - 1.5 - width / 2 - edge;
          const span = usableTo - usableFrom;
          if (span > 0.4) {
            const spacing = paired ? 8.4 : 4.2;
            const count = Math.max(1, Math.floor(span / spacing) + 1);
            const step = span / Math.max(1, count - 1);
            const clear = seg.room.ceilingY - seg.room.floorY;
            const tiers = clear > 16 ? 4 : clear > 11 ? 3 : 1;
            for (let i = 0; i < count; i++) {
              const at = count === 1 ? (usableFrom + usableTo) / 2 : usableFrom + step * i;
              for (const [k, dx] of (paired ? [-1.15, 1.15] : [0]).entries()) {
                const wx = at + dx;
                const clash = openings.some((o) => Math.abs(o.at - wx) < (o.width + width) / 2 + 0.4);
                if (clash) continue;
                for (let t = 0; t < tiers; t++) {
                  const lift = t * 4.0;
                  const sill = band.sill + lift;
                  const head = band.head + lift;
                  if (head > clear - 0.45) continue;
                  openings.push({ at: wx, width, height: head - sill, sill, kind: "window", style });
                  windows.push({
                    id: `win_${level}_${segmentIndex}_${i}_${k}_${t}`,
                    level,
                    axis: line.axis,
                    pos: line.pos,
                    at: wx,
                    width,
                    sill: spec.floorY + sill,
                    head: spec.floorY + head,
                    style,
                    roomId: seg.room.id,
                  });
                }
              }
            }
          }
        }

        walls.push({
          id: `wall_${level}_${segmentIndex}`,
          level,
          axis: line.axis,
          pos: line.pos,
          from: seg.from,
          to: seg.to,
          minY,
          maxY,
          thickness: seg.exterior ? EXTERIOR_WALL_T : seg.room.auxiliary ? PARTITION_T : WALL_T,
          exterior: seg.exterior,
          roomId: seg.room.id,
          openings,
        });
        segmentIndex++;
      }
    }
  }

  return { walls, windows };
}

const built = buildWallsAndWindows();
export const VALLENCOURT_WALL_SPECS: readonly WallSegmentSpec[] = built.walls;
export const VALLENCOURT_WINDOWS: readonly WindowSpec[] = built.windows;

/* ------------------------------------------------------------------ */
/* 4. Floor slabs                                                       */
/* ------------------------------------------------------------------ */

function stairHolesAt(level: InteriorLevel): Rect[] {
  const y = LEVELS[level].floorY;
  return VALLENCOURT_STAIRS.filter((s: StairRamp) => {
    const lo = Math.min(s.yLow, s.yHigh);
    const hi = Math.max(s.yLow, s.yHigh);
    return lo < y - 0.12 && hi > y + 0.12;
  }).map((s) => s.rect);
}

function buildSlabs(): WalkableSlab[] {
  const slabs: WalkableSlab[] = [];

  // Underground: floors exactly under the rooms that exist.
  for (const level of ["b1", "b2"] as const) {
    for (const r of ROOMS_BY_LEVEL[level]) {
      slabs.push({ id: `slab_${r.id}`, level, rect: r.rect, y: LEVELS[level].floorY });
    }
  }

  // Above-ground floors: one slab per room, with the voids and stair openings punched out.
  for (const level of ["ground", "f2", "f3", "f4", "attic"] as const) {
    const voids = voidsOnLevel(level).map((v) => v.rect);
    const stairs = stairHolesAt(level);
    for (const r of ROOMS_BY_LEVEL[level]) {
      const holes = [...voids, ...stairs].filter((h) => {
        const ix0 = Math.max(h[0], r.rect[0]);
        const iz0 = Math.max(h[1], r.rect[1]);
        const ix1 = Math.min(h[2], r.rect[2]);
        const iz1 = Math.min(h[3], r.rect[3]);
        return ix1 - ix0 > 0.1 && iz1 - iz0 > 0.1;
      });
      slabs.push({ id: `slab_${r.id}`, level, rect: r.rect, y: LEVELS[level].floorY, holes });
    }
  }

  // Intermediate stair landings
  for (const l of VALLENCOURT_LANDINGS) {
    slabs.push({ id: `slab_${l.id}`, level: l.level, rect: l.rect, y: l.y });
  }

  // Estate outbuildings
  slabs.push(
    { id: "slab_gatehouse_floor", level: "grounds", rect: [-15, 58, -5.5, 67.5], y: 0.25 },
    { id: "slab_carriage_barn", level: "grounds", rect: [-92, -30, -70, 12], y: 0.25 },
    { id: "slab_orangery_floor", level: "grounds", rect: [68, -11, 92, 11], y: 0.25 },
    { id: "slab_mausoleum_floor", level: "grounds", rect: [72, -54, 86, -36], y: 0.25, holes: [[72.6, -42, 75.4, -36]] },
    { id: "slab_forecourt", level: "grounds", rect: [-52, 22, 60, 62], y: 0.0 },
    // The entrance porch, on the tower's floor level, and the loggia terrace beside it
    { id: "slab_portico", level: "grounds", rect: ENTRANCE_PORTICO, y: LEVELS.ground.floorY },
    { id: "slab_loggia_terrace", level: "grounds", rect: [-41, 22, -13.6, 25.6], y: LEVELS.ground.floorY },
  );

  return slabs;
}

export const VALLENCOURT_SLABS: readonly WalkableSlab[] = buildSlabs();

/* ------------------------------------------------------------------ */
/* 5. Lookups used by the camera, HUD and dossier                      */
/* ------------------------------------------------------------------ */

export function levelAtFeetY(feetY: number, x: number, z: number): FloorLevelId {
  if (feetY < LEVELS.b2.floorY + 2.4) return "b2";
  if (feetY < LEVELS.b1.floorY + 2.4) return "b1";
  if (feetY < LEVELS.f2.floorY - 0.6) {
    const inHouse = FOOTPRINTS.some((f) => rectContains(f, x, z)) || rectContains(ENTRANCE_PORTICO, x, z);
    return inHouse ? "ground" : "grounds";
  }
  if (feetY < LEVELS.f3.floorY - 0.5) return "f2";
  if (feetY < LEVELS.f4.floorY - 0.5) return "f3";
  if (feetY < LEVELS.attic.floorY - 0.4) return "f4";
  return "attic";
}

export function roomAt(x: number, feetY: number, z: number): RoomDefinition | null {
  const level = levelAtFeetY(feetY, x, z);
  if (level === "grounds") {
    for (const r of [
      "out_stables", "out_orangery", "out_mausoleum", "ext_approach", "ext_forecourt",
    ]) void r;
  }
  const rooms = ROOMS_BY_LEVEL[level as InteriorLevel];
  if (!rooms) return null;
  let best: RoomDefinition | null = null;
  for (const r of rooms) {
    if (!rectContains(r.rect, x, z, -0.02)) continue;
    if (!best || (best.auxiliary && !r.auxiliary)) best = r;
  }
  return best;
}

export function houseRoomAt(x: number, feetY: number, z: number): RoomDefinition | null {
  return roomAt(x, feetY, z);
}

export { WING_MAIN, WING_SERVICE, WALL_T };
