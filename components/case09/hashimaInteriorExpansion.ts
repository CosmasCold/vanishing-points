import { SURVEY_BUILDINGS, inBuilding } from "./hashimaSurvey";
import type {
  BuildingPortal,
  InteriorDeck,
  InteriorStair,
  InteriorWallBox,
} from "./hashimaInteriors";

/** Extend the established circulation rather than installing a second, competing
 * stair system. Floor plans are typological reconstructions, not measured plans. */
export function expandLegacyInteriors(
  decks: InteriorDeck[],
  stairs: InteriorStair[],
  walls: InteriorWallBox[],
  portals: BuildingPortal[],
) {
  const pitch = 3.15;
  const ids = ["30", "school-70", "17", "18"];
  for (const id of ids) {
    const b = SURVEY_BUILDINGS.find((v) => v.id === id)!;
    const sourceDecks = decks.filter(
      (d) => d.buildingId === id && Math.abs(d.y - 4) < 0.01 && !d.openSky,
    );
    const sourceLandings = decks.filter(
      (d) => d.buildingId === id && Math.abs(d.y - 5.575) < 0.01,
    );
    const sourceStairs = stairs.filter(
      (s) => s.buildingId === id && s.y0 < 7.14,
    );
    const sourceWalls = walls.filter(
      (w) => w.buildingId === id && w.minY === 4 && w.mat !== "rubble",
    );
    for (let f = 3; f < b.floors; f++) {
      for (const d of sourceDecks)
        decks.push({ ...d, id: `${d.id}-extended-${f + 1}`, y: 4 + f * pitch });
      for (const w of sourceWalls)
        walls.push({
          ...w,
          minY: w.minY + f * pitch,
          maxY: w.maxY + f * pitch,
        });
      if (id === "30") {
        const gallery = decks.find((d) => d.id === "b30-3f-gallery")!;
        decks.push({
          ...gallery,
          id: `b30-${f + 1}f-gallery`,
          y: 4 + f * pitch,
        });
      }
      // Courtyard gallery apertures continue with the same facade, not fake black panels.
      for (const p of portals.filter(
        (p) =>
          p.buildingId === id && p.floor === 2 && p.id.includes("lightwell"),
      )) {
        portals.push({ ...p, id: `${p.id}-${f + 1}`, floor: f });
      }
    }
    for (let f = 2; f < b.floors - 1; f++) {
      for (const s of sourceStairs)
        stairs.push({
          ...s,
          id: `${s.id}-extended-${f + 1}`,
          y0: s.y0 + f * pitch,
          y1: s.y1 + f * pitch,
        });
      for (const d of sourceLandings)
        decks.push({
          ...d,
          id: `${d.id}-extended-${f + 1}`,
          y: d.y + f * pitch,
        });
    }
  }
  // This was an invented "plausible collapse" used to cap the former 3F demo.
  // No dated evidence supports it. Remove it rather than preserving a fake block.
  for (let i = walls.length - 1; i >= 0; i--)
    if (walls[i].buildingId === "30" && walls[i].mat === "rubble")
      walls.splice(i, 1);

  // Complete the omitted northern wing of the U and northern ring of 30.
  // Narrow contiguous strips are footprint-clipped, including courtyard holes.
  // They supply real floor support; no bounding-box floor may bridge a lightwell.
  for (const id of ids) {
    const b = SURVEY_BUILDINGS.find((v) => v.id === id)!;
    for (let f = 0; f < b.floors; f++) {
      const y = b.base + f * pitch;
      for (
        let z = b.z - b.depth / 2 + 0.45;
        z < b.z + b.depth / 2 - 0.45;
        z += 0.7
      ) {
        let start: number | null = null;
        const endX = b.x + b.width / 2;
        for (let x = b.x - b.width / 2; x <= endX + 0.35; x += 0.35) {
          const safe =
            x <= endX &&
            [-0.23, 0.23].every((dx) =>
              [-0.36, 0.36].every((dz) => inBuilding(x + dx, z + dz, b)),
            );
          if (safe && start === null) start = x - 0.17;
          if (!safe && start !== null) {
            if (x - start > 0.7)
              decks.push({
                id: `${id}-polygon-floor-${f}-${z.toFixed(1)}-${start.toFixed(1)}`,
                buildingId: id,
                minX: start,
                maxX: x - 0.18,
                minZ: z - 0.36,
                maxZ: z + 0.36,
                y,
              });
            start = null;
          }
        }
      }
    }
  }

  const wall = (
    id: string,
    f: number,
    axis: "x" | "z",
    fixed: number,
    lo: number,
    hi: number,
    door: number | null,
  ) => {
    const b = SURVEY_BUILDINGS.find((v) => v.id === id)!;
    const y = b.base + f * pitch;
    const emit = (
      a: number,
      c: number,
      y0: number,
      y1: number,
      solid = true,
    ) => {
      // Small segments let angled footprint edges trim a wall instead of
      // allowing a full AABB to extend through the exterior or courtyard.
      const count = Math.max(1, Math.ceil((c - a) / 0.35));
      let runStart: number | null = null;
      for (let k = 0; k < count; k++) {
        const p = a + ((c - a) * k) / count,
          q = a + ((c - a) * (k + 1)) / count;
        const x0 = axis === "x" ? p : fixed - 0.1,
          x1 = axis === "x" ? q : fixed + 0.1;
        const z0 = axis === "x" ? fixed - 0.1 : p,
          z1 = axis === "x" ? fixed + 0.1 : q;
        const safe = [x0, x1].every((x) =>
          [z0, z1].every((z) => inBuilding(x, z, b)),
        );
        if (safe && runStart === null) runStart = p;
        if (runStart !== null && (!safe || k === count - 1)) {
          const end = safe ? q : p;
          walls.push({
            buildingId: id,
            minX: axis === "x" ? runStart : fixed - 0.1,
            maxX: axis === "x" ? end : fixed + 0.1,
            minZ: axis === "x" ? fixed - 0.1 : runStart,
            maxZ: axis === "x" ? fixed + 0.1 : end,
            minY: y0,
            maxY: y1,
            mat: "plaster",
            solid,
          });
          runStart = null;
        }
      }
    };
    if (door === null) emit(lo, hi, y, y + pitch);
    else {
      emit(lo, door - 0.9, y, y + pitch);
      emit(door + 0.9, hi, y, y + pitch);
      emit(door - 0.9, door + 0.9, y + 2.35, y + pitch, false);
    }
  };
  // Previously omitted north/east rooms in the ring-shaped Building 30.
  for (let f = 0; f < 7; f++) {
    wall("30", f, "x", 134.4, -7.2, 4.8, -1.8);
    wall("30", f, "z", -2.8, 134.4, 137.5, null);
    wall("30", f, "z", 1, 124.6, 134.4, f === 0 ? 127.2 : 129.2);
    wall("30", f, "x", 130.9, 1, 5.5, 3.3);
  }
  // School east classrooms previously disappeared above the ground floor.
  for (let f = 1; f < 7; f++) {
    const oldEnd = f === 1 ? 43.6 : f === 2 ? 35.6 : 55.6;
    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i];
      if (
        w.buildingId === "school-70" &&
        Math.abs(w.minY - (4 + f * pitch)) < 0.01 &&
        Math.abs((w.minX + w.maxX) / 2 - oldEnd) < 0.05 &&
        w.maxZ - w.minZ > 8
      )
        walls.splice(i, 1);
    }
    for (let x = f === 2 ? 32 : 44; x < 62; x += 10) {
      wall("school-70", f, "x", -159.4, x, Math.min(62, x + 10), x + 5);
      wall("school-70", f, "z", x, -168, -159.4, null);
    }
  }
}
