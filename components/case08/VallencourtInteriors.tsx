"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  LEVELS,
  VALLENCOURT_COLUMNS,
  VALLENCOURT_LANDINGS,
  VALLENCOURT_STAIRS,
  VALLENCOURT_VOIDS,
  type InteriorLevel,
  type VallencourtSecretId,
} from "./vallencourtLayout";
import {
  ROOMS_BY_LEVEL,
  VALLENCOURT_DOORS,
  VALLENCOURT_FABRIC,
  VALLENCOURT_SLABS,
  VALLENCOURT_WALL_SPECS,
  roomById,
} from "./vallencourtDerive";
import { VallencourtBatchGroup, type BatchedBoxSpec } from "./VallencourtBatchBuilder";
import type { VallencourtMatKey, VallencourtMaterialSet } from "./vallencourtMaterials";
import type { SectorVisibility } from "./vallencourtVisibility";
import {
  balustrade,
  box,
  ceilingBoxes,
  floorFinish,
  slabBoxes,
  stairBoxes,
  wallBoxes,
} from "./vallencourtGeometry";

export interface VallencourtInteriorsProps {
  materials: VallencourtMaterialSet;
  openSecrets: ReadonlySet<VallencourtSecretId>;
  visibility: SectorVisibility;
}

function wallMaterialFor(roomId: string | undefined, exterior: boolean): VallencourtMatKey {
  if (exterior) return "limestoneExterior";
  const room = roomId ? roomById(roomId) : undefined;
  if (!room) return "peelingPlaster";
  if (room.category === "underground") return "cellarVaultStone";
  if (room.category === "hidden") return "oakPanel";
  if (room.category === "service" || room.level === "f4" || room.level === "attic") return "peelingPlaster";
  if (room.level === "f3") return "fadedDamask";
  if (room.level === "f2") return "fadedDamask";
  return room.id === "library" ? "oakPanel" : "fadedDamask";
}

/** Structural slab, floor finish, walls, ceiling, stairs and balustrades for one level. */
function buildLevel(level: InteriorLevel): {
  structure: BatchedBoxSpec[];
  walls: BatchedBoxSpec[];
  detail: BatchedBoxSpec[];
} {
  const structure: BatchedBoxSpec[] = [];
  const walls: BatchedBoxSpec[] = [];
  const detail: BatchedBoxSpec[] = [];
  const spec = LEVELS[level];

  for (const room of ROOMS_BY_LEVEL[level]) {
    const slab = VALLENCOURT_SLABS.find((s) => s.id === `slab_${room.id}`);
    const holes = slab?.holes ?? [];
    structure.push(...slabBoxes(room.rect, room.floorY, room.floorY === spec.floorY ? 0.5 : 0.4, "limestoneExterior", holes));
    detail.push(...floorFinish(room, holes));
    detail.push(...ceilingBoxes(room));
  }

  // Half-landings: the flights terminate on these, so they are rendered with the stair.
  for (const landing of VALLENCOURT_LANDINGS) {
    if (landing.level !== level) continue;
    structure.push(...slabBoxes(landing.rect, landing.y, 0.42, "limestoneExterior", []));
    structure.push(...slabBoxes(landing.rect, landing.y + 0.012, 0.024, "marbleChecker", []));
  }

  // Landings
  for (const slab of VALLENCOURT_SLABS) {
    if (slab.level !== level || !slab.id.startsWith("slab_landing")) continue;
    structure.push(...slabBoxes(slab.rect, slab.y, 0.4, "limestoneExterior", []));
    structure.push(...slabBoxes(slab.rect, slab.y + 0.012, 0.024, "marbleChecker", []));
  }

  for (const w of VALLENCOURT_WALL_SPECS) {
    if (w.level !== level || w.exterior) continue;
    walls.push(...wallBoxes(w, wallMaterialFor(w.roomId, false)));
  }

  for (const st of VALLENCOURT_STAIRS) {
    if (st.fromLevel !== level && st.toLevel !== level) continue;
    if (st.id.startsWith("stair_tunnel")) continue;
    if (st.toLevel === "grounds") continue;
    const mat: VallencourtMatKey = st.id.startsWith("stair_grand") ? "limestoneExterior" : "oakPanel";
    detail.push(...stairBoxes(st, mat));
    // Stringer / handrail alongside the flight
    const along = st.axis === "z";
    const width = along ? st.rect[2] - st.rect[0] : st.rect[3] - st.rect[1];
    const mid = along
      ? [(st.rect[0] + st.rect[2]) / 2, (st.rect[1] + st.rect[3]) / 2]
      : [(st.rect[0] + st.rect[2]) / 2, (st.rect[1] + st.rect[3]) / 2];
    const rise = st.yHigh - st.yLow;
    const run = along ? st.rect[3] - st.rect[1] : st.rect[2] - st.rect[0];
    const angle = Math.atan2(rise, run);
    const len = Math.hypot(rise, run);
    for (const side of [-1, 1]) {
      const px = along ? mid[0] + side * (width / 2 - 0.1) : mid[0];
      const pz = along ? mid[1] : mid[1] + side * (width / 2 - 0.1);
      detail.push(
        box(
          [px, (st.yLow + st.yHigh) / 2 + 0.95, pz],
          [0.1, 0.12, len],
          "oakPanel",
          { rotX: along ? -angle : 0, rotY: along ? 0 : Math.PI / 2, uv: 0.5 },
        ),
      );
    }
  }

  // Void edges are guarded only on the floors that pass *beside* the opening; the floor a void
  // stands on keeps its own stair foot clear.
  for (const v of VALLENCOURT_VOIDS) {
    const baseY = LEVELS[v.level as keyof typeof LEVELS]?.floorY ?? 0;
    if (spec.floorY < baseY + 3.6) continue;
    detail.push(...balustrade(v.rect, spec.floorY, "oakPanel"));
  }

  for (const c of VALLENCOURT_COLUMNS) {
    if (Math.abs(c.baseY - spec.floorY) > 1.2) continue;
    const mat: VallencourtMatKey = c.style === "arcade" ? "limestoneExterior" : "limestoneExterior";
    detail.push(
      box([c.x, c.baseY + c.height / 2, c.z], [c.radius * 2, c.height, c.radius * 2], mat, { uv: 0.6 }),
      box([c.x, c.baseY + 0.12, c.z], [c.radius * 2.5, 0.24, c.radius * 2.5], mat, { uv: 0.6 }),
      box([c.x, c.baseY + c.height - 0.12, c.z], [c.radius * 2.6, 0.24, c.radius * 2.6], mat, { uv: 0.6 }),
    );
  }

  return { structure, walls, detail };
}

/**
 * Fitted furniture and hard landscaping for the principal rooms. Everything is placed relative
 * to the room rectangles in the schedule, so re-cutting the plan can never leave a table or a
 * press stranded in a wall.
 */
function fittedFurniture(): BatchedBoxSpec[] {
  const b: BatchedBoxSpec[] = [];
  const at = (x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: VallencourtMatKey, uv = 0.45) =>
    b.push({ pos: [x, y, z], size: [sx, sy, sz], mat, uvScale: uv });
  const box4 = (id: string): [number, number, number, number] => {
    const r = roomById(id)?.rect;
    return r ? [r[0], r[1], r[2], r[3]] : [0, 0, 0, 0];
  };
  const mid = (id: string): [number, number] => {
    const r = box4(id);
    return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  };
  const area = (id: string): [number, number] => {
    const r = box4(id);
    return [r[2] - r[0], r[3] - r[1]];
  };

  const G = LEVELS.ground.floorY;

  // Banquet hall: the table for 64 running the length of the hall, and the triple hearth
  {
    const [cx, cz] = mid("banquet_hall");
    const [w, d] = area("banquet_hall");
    at(cx, G + 0.42, cz, 3.4, 0.84, d * 0.52, "oakPanel");
    for (let i = 0; i < 12; i++) {
      const cz2 = cz - d * 0.24 + (i / 11) * d * 0.48;
      for (const sx of [-2.3, 2.3]) {
        at(cx + sx, G + 0.23, cz2, 0.46, 0.46, 0.46, "oakPanel", 0.5);
        at(cx + sx * 1.16, G + 0.72, cz2, 0.12, 0.96, 0.46, "oakPanel", 0.5);
      }
    }
    const r = box4("banquet_hall");
    at(r[2] - 0.9, G + 2.1, cz, 0.7, 4.2, 5.4, "limestoneExterior");
    at(r[2] - 1.2, G + 1.0, cz, 0.5, 2.0, 3.6, "wroughtIron");
    // Organ gallery over the south end
    at(r[0] + 1.2, G + 7.2, cz, 2.4, 1.2, d * 0.6, "oakPanel", 0.4);
  }

  // Library: presses to the painted ceiling on three walls, reading tables in the well
  {
    const r = box4("library");
    const [cx, cz] = mid("library");
    const clear = 8.4;
    for (let i = 0; i < 5; i++) {
      at(r[0] + 0.5, G + clear / 2, r[1] + 2 + i * 4.0, 0.5, clear, 3.4, "oakPanel");
      at(r[2] - 0.5, G + clear / 2, r[1] + 2 + i * 4.0, 0.5, clear, 3.4, "oakPanel");
    }
    for (let i = 0; i < 4; i++) at(r[0] + 3 + i * 3.6, G + clear / 2, r[3] - 0.6, 3.2, clear, 0.5, "oakPanel");
    at(cx, G + 0.42, cz - 1.6, 4.6, 0.84, 1.6, "oakPanel");
    at(cx, G + 0.45, cz + 3.0, 3.6, 0.9, 1.4, "dustSheet", 0.5);
  }

  // Entrance hall: marble inlay on the axis, chimneypiece on the west wall
  {
    const r = box4("entrance_hall");
    const [cx, cz] = mid("entrance_hall");
    at(cx, G + 0.03, cz, (r[2] - r[0]) * 0.6, 0.03, (r[3] - r[1]) * 0.6, "marbleChecker", 0.5);
    at(cx, G + 1.6, r[1] + 0.7, 3.4, 3.2, 0.7, "limestoneExterior");
  }

  // Winter garden: Bitter's fountain in the sunken octagon and four planters
  {
    const [cx, cz] = mid("winter_garden");
    at(cx, G + 0.55, cz, 3.2, 1.1, 3.2, "limestoneExterior");
    at(cx, G + 1.55, cz, 0.8, 1.2, 0.8, "limestoneExterior");
    for (const [dx, dz] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]] as const) {
      at(cx + dx, G + 0.5, cz + dz, 1.3, 1.0, 1.3, "limestoneExterior");
    }
  }

  // Music room: concert grand, draped furniture, the carved mantel
  {
    const r = box4("music_room");
    const [cx, cz] = mid("music_room");
    at(cx, G + 0.7, cz + 1.5, 2.2, 1.0, 2.0, "oakPanel");
    at(cx - 3.4, G + 0.55, cz - 2.0, 3.4, 1.1, 2.4, "dustSheet", 0.5);
    at(cx + 3.4, G + 0.55, cz - 2.0, 3.4, 1.1, 2.4, "dustSheet", 0.5);
    at(cx, G + 1.9, r[3] - 0.6, 3.4, 3.4, 0.7, "limestoneExterior");
  }

  // Tapestry gallery: busts on plinths down the long wall
  {
    const r = box4("tapestry_gallery");
    for (let i = 0; i < 6; i++) {
      at(r[0] + 2.5 + i * 4.4, G + 0.55, r[1] + 0.9, 0.7, 1.1, 0.7, "limestoneExterior");
    }
    at((r[0] + r[2]) / 2, G + 2.6, r[1] + 0.4, r[2] - r[0] - 3, 3.2, 0.1, "fadedDamask", 0.25);
  }

  // Bachelors' wing: two billiard tables and the breakfast table
  {
    const [bx, bz] = mid("billiard_room");
    at(bx - 1.9, G + 0.5, bz, 2.6, 0.85, 1.4, "oakPanel");
    at(bx + 1.9, G + 0.5, bz, 2.6, 0.85, 1.4, "oakPanel");
    const [fx, fz] = mid("breakfast_room");
    at(fx, G + 0.42, fz, 3.2, 0.84, 1.6, "oakPanel");
  }

  // Basement: the pool, two maple lanes, the range, the trestle table
  {
    const B1 = LEVELS.b1.floorY;
    const [px, pz] = mid("pool_hall");
    at(px, B1 + 0.9, pz, 14.0, 1.8, 8.0, "waterPuddle", 0.3);
    const [lx, lz] = mid("bowling_alley");
    at(lx - 1.1, B1 + 0.04, lz, 1.05, 0.06, 16.0, "oakPanel", 0.5);
    at(lx + 1.1, B1 + 0.04, lz, 1.05, 0.06, 16.0, "oakPanel", 0.5);
    const r = box4("kitchen");
    at(r[0] + 1.0, B1 + 0.6, (r[1] + r[3]) / 2, 1.5, 1.2, 6.0, "wroughtIron");
    at(r[0] + 1.2, B1 + 3.2, (r[1] + r[3]) / 2, 1.2, 2.4, 5.4, "wroughtIron");
    const [sx, sz] = mid("servants_hall");
    at(sx, B1 + 0.4, sz, 2.0, 0.8, 6.5, "oakPanel");
    at(box4("boiler_room")[0] + 3.0, B1 + 1.4, box4("boiler_room")[1] + 4.0, 3.2, 2.8, 4.0, "wroughtIron");
  }

  // Second floor: Vanderbilt's bed, the oak sitting room, the tapestry hang
  {
    const F2 = LEVELS.f2.floorY;
    const [mx, mz] = mid("master_bedroom");
    at(mx, F2 + 0.5, mz, 2.6, 1.0, 2.9, "dustSheet", 0.5);
    for (const sx of [-1.6, 1.6]) at(mx + sx, F2 + 1.8, mz + 1.2, 0.16, 3.4, 0.16, "oakPanel");
    at(mx, F2 + 3.4, mz + 1.2, 3.6, 0.14, 2.4, "fadedDamask");
    const r = box4("long_gallery_f2");
    at((r[0] + r[2]) / 2, F2 + 3.0, r[1] + 0.35, r[2] - r[0] - 2.4, 4.2, 0.08, "fadedDamask", 0.25);
  }

  // Third floor: the Louis XV beds
  {
    const F3 = LEVELS.f3.floorY;
    for (const id of ["louis_xv_room_a", "louis_xv_room_b"]) {
      const [x, z] = mid(id);
      at(x, F3 + 0.5, z, 2.2, 1.0, 2.4, "dustSheet", 0.5);
    }
  }

  // B2: sarcophagi in the crypt, deed chests in the archive
  {
    const B2 = LEVELS.b2.floorY;
    const r = box4("b2_crypt");
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 2; k++) {
        at(r[0] + 5 + i * 5.5, B2 + 0.6, r[1] + 4 + k * 6.0, 2.2, 1.2, 1.5, "limestoneExterior");
      }
    }
    const a = box4("b2_archive");
    at((a[0] + a[2]) / 2, B2 + 0.7, (a[1] + a[3]) / 2, 3.2, 1.4, 4.0, "wroughtIron");
    at(a[2] - 0.8, B2 + 1.4, (a[1] + a[3]) / 2, 1.2, 2.8, 3.2, "oakPanel");
  }

  return b;
}

/** Physical panels standing in the concealed thresholds, swinging or sliding when opened. */
function SecretPanels({
  materials,
  openSecrets,
}: {
  materials: VallencourtMaterialSet;
  openSecrets: ReadonlySet<VallencourtSecretId>;
}) {
  const refs = useRef<Record<string, THREE.Group | null>>({});

  useFrame((_, delta) => {
    const lerp = Math.min(1, 5.0 * Math.min(delta, 0.05));
    for (const d of VALLENCOURT_DOORS) {
      if (!d.gatedBy) continue;
      const g = refs.current[d.id];
      if (!g) continue;
      const target = openSecrets.has(d.gatedBy) ? -Math.PI * 0.46 : 0;
      g.rotation.y += (target - g.rotation.y) * lerp;
    }
  });

  const m = materials.materials;
  const panels: React.ReactNode[] = [];

  for (const d of VALLENCOURT_DOORS) {
    if (!d.gatedBy) continue;
    const room = roomById(d.a) ?? roomById(d.b);
    if (!room) continue;
    const floorY = LEVELS[room.level as InteriorLevel]?.floorY ?? room.floorY;
    const hingeAt = d.axis === "x" ? [d.at - d.width / 2, d.pos] : [d.pos, d.at - d.width / 2];
    const mat = d.a === "library" || d.a === "oak_sitting_room" ? "oakPanel" : "oakPanel";
    panels.push(
      <group
        key={d.id}
        position={[hingeAt[0], floorY, hingeAt[1]]}
        ref={(el) => {
          refs.current[d.id] = el;
        }}
      >
        <mesh
          position={d.axis === "x" ? [d.width / 2, d.height / 2, 0] : [0, d.height / 2, d.width / 2]}
          material={m[mat]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={d.axis === "x" ? [d.width, d.height, 0.14] : [0.14, d.height, d.width]} />
        </mesh>
        <mesh
          position={d.axis === "x" ? [d.width * 0.82, d.height * 0.5, 0.09] : [0.09, d.height * 0.5, d.width * 0.82]}
          material={m.tarnishedBrass}
        >
          <boxGeometry args={[0.07, 0.24, 0.07]} />
        </mesh>
      </group>,
    );
  }

  return <group name="vallencourt-secret-panels">{panels}</group>;
}

export default function VallencourtInteriors({ materials, openSecrets, visibility }: VallencourtInteriorsProps) {
  const levels = useMemo(() => {
    const map: Record<string, { structure: BatchedBoxSpec[]; walls: BatchedBoxSpec[]; detail: BatchedBoxSpec[] }> = {};
    for (const level of ["ground", "f2", "f3", "f4", "attic", "b1", "b2"] as InteriorLevel[]) {
      map[level] = buildLevel(level);
    }
    return map;
  }, []);

  const furniture = useMemo(() => fittedFurniture(), []);

  const vis: Record<InteriorLevel, boolean> = {
    ground: visibility.groundInteriors,
    f2: visibility.f2Interiors,
    f3: visibility.f3Interiors,
    f4: visibility.f4Interiors,
    attic: visibility.atticAndTower,
    b1: visibility.b1Interiors,
    b2: visibility.b2Interiors,
  };

  return (
    <group name="vallencourt-interiors">
      {(Object.keys(levels) as InteriorLevel[]).map((level) => (
        <group key={level} name={`interior-${level}`}>
          <VallencourtBatchGroup name={`structure-${level}`} boxes={levels[level].structure} materials={materials} visible={vis[level]} />
          <VallencourtBatchGroup name={`walls-${level}`} boxes={levels[level].walls} materials={materials} visible={vis[level]} />
          <VallencourtBatchGroup name={`detail-${level}`} boxes={levels[level].detail} materials={materials} visible={vis[level]} />
        </group>
      ))}
      <VallencourtBatchGroup
        name="interior-furniture"
        boxes={furniture}
        materials={materials}
        visible={vis.ground || vis.f2 || vis.f3 || vis.b1 || vis.b2}
      />
      <SecretPanels materials={materials} openSecrets={openSecrets} />
    </group>
  );
}

/** Exported for the dossier/validation scripts. */
export const INTERIOR_ROOM_COUNT = VALLENCOURT_FABRIC.length;
