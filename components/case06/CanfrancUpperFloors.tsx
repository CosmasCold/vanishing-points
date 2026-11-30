"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, CanfrancBatchedShapes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { createCanfrancPeriodBed, createCanfrancStoneBaluster } from "./canfrancRealismGeometry";
import {
  CANFRANC_LEVELS,
  ENTRY_LANDING_DEPTH,
  STAIR_FLIGHTS,
  STAIR_LANDINGS,
  stairCoreFootprint,
  type StairFlight,
} from "./canfrancSpatialPlan";

const FIRST = CANFRANC_LEVELS.first;
const ATTIC = CANFRANC_LEVELS.attic;
const BAY = 5.1;

/**
 * Canfranc upper floors (1928-1970).
 *
 * First floor: International Hotel rooms, railway administration and company
 * offices, staff accommodation, corridor and terminal galleries.
 * Second floor: mansard attic with king-post trusses, dormer reveals, service
 * stores and staff quarters.
 *
 * The stair towers are stacked switchbacks (see canfrancSpatialPlan). Their
 * voids are cut through every slab, so the flights are the only way up and
 * down and the player never walks through a ceiling.
 */
export function CanfrancUpperFloors() {
  const scene = useMemo(() => {
    const materials = {
      plaster: new THREE.MeshStandardMaterial({ color: "#cfc7b6", roughness: 0.94, name: "canfranc-upper-floor-plaster-walls" }),
      wood: new THREE.MeshStandardMaterial({ color: "#4a3b2c", roughness: 0.86, name: "canfranc-hotel-joinery-oak" }),
      darkWood: new THREE.MeshStandardMaterial({ color: "#32271d", roughness: 0.88, name: "canfranc-hotel-furniture-walnut" }),
      pine: new THREE.MeshStandardMaterial({ color: "#6e5942", roughness: 0.92, name: "canfranc-attic-structural-timber" }),
      trim: new THREE.MeshStandardMaterial({ color: "#c2b59e", roughness: 0.91, name: "canfranc-upper-cornice-and-skirting" }),
      floor: new THREE.MeshStandardMaterial({ color: "#544434", roughness: 0.85, name: "canfranc-hotel-herringbone-parquet" }),
      atticFloor: new THREE.MeshStandardMaterial({ color: "#504337", roughness: 0.96, name: "canfranc-attic-rough-plank-floor" }),
      brass: new THREE.MeshStandardMaterial({ color: "#a48c52", roughness: 0.52, metalness: 0.62, name: "canfranc-hotel-room-brass-hardware" }),
      iron: new THREE.MeshStandardMaterial({ color: "#28302e", roughness: 0.72, metalness: 0.58, name: "canfranc-hotel-bed-black-iron" }),
      linen: new THREE.MeshStandardMaterial({ color: "#e2ddcf", roughness: 0.95, name: "canfranc-hotel-bed-linens" }),
      carpet: new THREE.MeshStandardMaterial({ color: "#5c2a26", roughness: 0.98, name: "canfranc-hotel-runner-carpet" }),
      porcelain: new THREE.MeshStandardMaterial({ color: "#ede9df", roughness: 0.35, name: "canfranc-hotel-washbasin-porcelain" }),
      glass: new THREE.MeshStandardMaterial({ color: "#3a4c4e", roughness: 0.45, transparent: true, opacity: 0.65, depthWrite: false, name: "canfranc-transom-frosted-glass" }),
      stair: new THREE.MeshStandardMaterial({ color: "#8e8574", roughness: 0.9, name: "canfranc-stair-stone-treads" }),
      rail: new THREE.MeshStandardMaterial({ color: "#2a2f2d", roughness: 0.6, metalness: 0.55, name: "canfranc-stair-forged-iron-balustrade" }),
    };

    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(materials.plaster, surfaceAtlas, "plaster");
    applyCanfrancSurfaceWeathering(materials.wood, surfaceAtlas, "timber");
    applyCanfrancSurfaceWeathering(materials.pine, surfaceAtlas, "timber");
    applyCanfrancSurfaceWeathering(materials.floor, surfaceAtlas, "timber");
    applyCanfrancSurfaceWeathering(materials.stair, surfaceAtlas, "cutstone");

    const boxes: Record<string, CanfrancBox[]> = {
      plaster: [], wood: [], darkWood: [], pine: [], trim: [], floor: [], atticFloor: [],
      brass: [], iron: [], linen: [], carpet: [], porcelain: [], glass: [], stair: [], rail: [],
    };
    const add = (k: string, b: CanfrancBox) => boxes[k].push(b);

    const bedGeo = createCanfrancPeriodBed();
    const balusterGeo = createCanfrancStoneBaluster();
    const beds: CanfrancBox[] = [];
    const balusters: CanfrancBox[] = [];

    // -----------------------------------------------------------------------
    // 1. First-floor finishes and attic boards, cut around the stair towers.
    // -----------------------------------------------------------------------
    const TOWER_HALF = 2.7;
    const towerZ = [100.8, 109.2] as const;
    for (const dir of [-1, 1] as const) {
      const inner = dir * 16;
      const outer = dir * 120.3;
      const z0 = Math.min(inner, outer);
      const z1 = Math.max(inner, outer);
      // Slab finish either side of the tower void.
      const before = dir < 0 ? [z0, -109.2] : [z0, 100.8];
      const after = dir < 0 ? [-100.8, z1] : [109.2, z1];
      add("floor", [0, FIRST + 0.135, (before[0] + before[1]) / 2, 10.9, 0.03, before[1] - before[0]]);
      add("floor", [0, FIRST + 0.135, (after[0] + after[1]) / 2, 10.9, 0.03, after[1] - after[0]]);
      // Side strips alongside the void.
      for (const side of [-1, 1]) {
        add("floor", [side * 4.06, FIRST + 0.135, dir * 105, 2.7, 0.03, 8.4]);
      }
      // Corridor runner, stopping before the stair hall.
      const runEnd = dir < 0 ? -100.9 : 100.9;
      add("carpet", [0, FIRST + 0.15, (dir * 16 + runEnd) / 2, 1.4, 0.012, Math.abs(runEnd - dir * 16)]);

      // Attic boards, same voids.
      add("atticFloor", [0, ATTIC + 0.02, (before[0] + before[1]) / 2, 10.9, 0.18, before[1] - before[0]]);
      add("atticFloor", [0, ATTIC + 0.02, (after[0] + after[1]) / 2, 10.9, 0.18, after[1] - after[0]]);
      for (const side of [-1, 1]) {
        add("atticFloor", [side * 4.06, ATTIC + 0.02, dir * 105, 2.7, 0.18, 8.4]);
      }
    }

    // -----------------------------------------------------------------------
    // 2. Stair towers: treads, landings, enclosure and balustrades.
    // -----------------------------------------------------------------------
    const stepFor = (f: StairFlight) => {
      const rise = (f.y1 - f.y0) / 18;
      const run = (f.z1 - f.z0) / 18;
      for (let i = 0; i < 18; i++) {
        const y = f.y0 + rise * (i + 0.5);
        const z = f.z0 + run * (i + 0.5);
        add("stair", [(f.x0 + f.x1) / 2, y - rise * 0.5, z, f.x1 - f.x0, rise, Math.abs(run) + 0.02]);
        // Brass nosing.
        add("brass", [(f.x0 + f.x1) / 2, y + 0.005, z + Math.sign(run) * (Math.abs(run) / 2 - 0.02), f.x1 - f.x0 - 0.06, 0.012, 0.035]);
      }
      // Sloped handrails either side.
      const dz = f.z1 - f.z0;
      const dy = f.y1 - f.y0;
      const len = Math.hypot(dz, dy);
      const angle = -Math.atan2(dy, dz);
      for (const x of [f.x0 - 0.04, f.x1 + 0.04]) {
        add("rail", [x, (f.y0 + f.y1) / 2 + 1.0, (f.z0 + f.z1) / 2, 0.055, 0.07, len, angle, 0, 0]);
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          add("rail", [x, f.y0 + dy * t + 0.5, f.z0 + dz * t, 0.04, 1.0, 0.04]);
        }
      }
    };
    STAIR_FLIGHTS.forEach(stepFor);

    for (const l of STAIR_LANDINGS) {
      add("stair", [(l.x0 + l.x1) / 2, l.y - 0.09, (l.z0 + l.z1) / 2, l.x1 - l.x0, 0.18, l.z1 - l.z0]);
      // The 6.0 m and 11.5 m half-landings are open on both the flight and the
      // wing side; only the mid-height landings carry balustrades.
      if (l.level >= 3) continue;
      // Landing balustrade (open well side).
      add("rail", [l.x0 + 0.06, l.y + 1.0, (l.z0 + l.z1) / 2, 0.06, 0.07, l.z1 - l.z0]);
      add("rail", [(l.x0 + l.x1) / 2, l.y + 1.0, l.z1 - 0.06, l.x1 - l.x0, 0.07, 0.06]);
      for (let z = l.z0 + 0.25; z <= l.z1 - 0.2; z += 0.32) {
        add("rail", [l.x0 + 0.06, l.y + 0.5, z, 0.035, 1.0, 0.035]);
      }
    }

    for (const core of ["north", "south"] as const) {
      const fp = stairCoreFootprint(core);
      const zc = (fp.z0 + fp.z1) / 2;
      const len = fp.z1 - fp.z0;
      // Enclosure side walls from ground to attic. The east wall opens for
      // 2.2 m at the stair head so the landing reaches the terminal gallery.
      add("plaster", [fp.x0, 5.75, zc, 0.22, 11.5, len]);
      const spineSign = Math.sign(fp.far - fp.entry);
      const turn = fp.entry + spineSign * ENTRY_LANDING_DEPTH;
      const spineZ0 = Math.min(turn, fp.entry + spineSign * 4.0);
      const spineZ1 = Math.max(turn, fp.entry + spineSign * 4.0);
      add("plaster", [0, 5.5, (spineZ0 + spineZ1) / 2, 0.42, 12.0, spineZ1 - spineZ0]);
      const sign = Math.sign(fp.far - fp.entry);
      const g0 = Math.min(fp.entry, fp.entry + sign * 2.2);
      const g1 = Math.max(fp.entry, fp.entry + sign * 2.2);
      if (g0 > fp.z0) add("plaster", [fp.x1, 5.75, (fp.z0 + g0) / 2, 0.22, 11.5, g0 - fp.z0]);
      if (g1 < fp.z1) add("plaster", [fp.x1, 5.75, (g1 + fp.z1) / 2, 0.22, 11.5, fp.z1 - g1]);
      // Far wall with a ground passage under the landings.
      const far = fp.far;
      add("plaster", [(fp.x0 + 0.9) / 2, 1.2, far, Math.abs(0.9 - fp.x0), 2.4, 0.24]);
      add("plaster", [(2.1 + fp.x1) / 2, 1.2, far, Math.abs(fp.x1 - 2.1), 2.4, 0.24]);
      add("plaster", [0, 6.95, far, fp.x1 - fp.x0, 9.1, 0.24]);
      add("trim", [0, 2.46, far, fp.x1 - fp.x0, 0.12, 0.3]);
    }

    // -----------------------------------------------------------------------
    // 3. Hotel rooms and offices (furniture only; walls come from the plan).
    // -----------------------------------------------------------------------
    for (const dir of [-1, 1] as const) {
      const start = dir < 0 ? -100.4 : 16.2;
      const end = dir < 0 ? -16.2 : 100.4;
      const bays = Math.floor(Math.abs(end - start) / BAY);
      for (let i = 0; i < bays; i++) {
        const z = start + dir * (i + 0.5) * BAY;
        if (dir > 0) {
          for (const side of [-1, 1]) {
            const roomCenterX = side * 3.35;
            beds.push([roomCenterX + side * 0.5, FIRST + 0.09, z - 1.2, 1, 1, 1, 0, side < 0 ? Math.PI : 0]);
            add("linen", [roomCenterX + side * 0.5, FIRST + 0.42, z - 1.2, 1.3, 0.24, 1.9]);
            add("darkWood", [roomCenterX + side * 1.45, FIRST + 0.45, z - 1.2, 0.5, 0.7, 0.5]);
            add("brass", [roomCenterX + side * 1.45, FIRST + 0.95, z - 1.2, 0.16, 0.3, 0.16]);
            add("darkWood", [side * 5.12, FIRST + 1.45, z + 0.8, 0.6, 2.4, 1.4]);
            add("wood", [roomCenterX - side * 0.85, FIRST + 0.48, z + 1.4, 0.58, 0.76, 0.9]);
            add("porcelain", [roomCenterX - side * 0.85, FIRST + 0.95, z + 1.4, 0.4, 0.15, 0.4]);
            add("wood", [roomCenterX, FIRST + 0.5, z + 0.35, 0.44, 0.85, 0.44]);
          }
        } else {
          for (const side of [-1, 1]) {
            const roomCenterX = side * 3.35;
            add("wood", [roomCenterX, FIRST + 0.48, z, 1.15, 0.78, 1.85]);
            add("darkWood", [roomCenterX, FIRST + 0.88, z, 0.65, 0.02, 0.85]);
            add("wood", [side * 5.12, FIRST + 0.65, z - 0.9, 0.8, 0.95, 1.6]);
            add("iron", [side * 5.12, FIRST + 0.75, z + 1.1, 0.72, 1.25, 0.72]);
            add("wood", [roomCenterX - side * 1.2, FIRST + 1.15, z - 1.4, 0.5, 1.85, 0.9]);
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // 4. Mezzanine gallery overlooking the double-height vestibule.
    // -----------------------------------------------------------------------
    for (const mezZ of [-15.8, 15.8]) {
      add("trim", [0, FIRST + 0.05, mezZ, 10.8, 0.14, 0.32]);
      add("trim", [0, FIRST + 0.95, mezZ, 10.8, 0.12, 0.22]);
      for (let x = -5.1; x <= 5.1; x += 0.42) {
        balusters.push([x, FIRST + 0.12, mezZ, 1, 1, 1]);
      }
    }

    // -----------------------------------------------------------------------
    // 5. Mansard attic structure, dormer reveals, stores and staff quarters.
    // -----------------------------------------------------------------------
    for (const dir of [-1, 1] as const) {
      const start = dir < 0 ? -118 : 16;
      const end = dir < 0 ? -16 : 118;
      for (let z = start + 3; z <= end - 3; z += 6) {
        if (Math.abs(Math.abs(z) - 105) < 4.6) continue;
        add("pine", [0, ATTIC + 0.18, z, 10.8, 0.28, 0.28]);
        add("pine", [0, ATTIC + 1.65, z, 0.26, 2.95, 0.26]);
        for (const side of [-1, 1]) {
          add("pine", [side * 4.2, ATTIC + 1.35, z, 2.6, 0.24, 0.24, 0, 0, side * 0.72]);
          add("pine", [side * 1.8, ATTIC + 2.65, z, 3.4, 0.22, 0.22, 0, 0, side * 0.32]);
          add("pine", [side * 2.2, ATTIC + 1.25, z, 2.4, 0.18, 0.18, 0, 0, -side * 0.58]);
        }
      }
      add("pine", [0, ATTIC + 3.15, (start + end) / 2, 0.24, 0.32, Math.abs(end - start)]);
      for (const side of [-1, 1]) {
        add("pine", [side * 3.8, ATTIC + 2.15, (start + end) / 2, 0.22, 0.24, Math.abs(end - start)]);
      }
      for (let z = start + 2.55; z <= end - 2.55; z += 5.1) {
        if (Math.abs(Math.abs(z) - 105) < 4.6) continue;
        for (const side of [-1, 1]) {
          add("pine", [side * 4.95, ATTIC + 0.95, z - 0.72, 0.18, 1.85, 0.18]);
          add("pine", [side * 4.95, ATTIC + 0.95, z + 0.72, 0.18, 1.85, 0.18]);
          add("pine", [side * 4.95, ATTIC + 1.95, z, 0.18, 0.18, 1.55]);
        }
      }
      for (let z = start + 4; z <= end - 4; z += 8.5) {
        if (Math.abs(Math.abs(z) - 105) < 4.8) continue;
        add("pine", [-2.8, ATTIC + 0.45, z, 1.25, 0.85, 1.45]);
        add("pine", [-2.8, ATTIC + 1.15, z + 0.2, 0.95, 0.65, 1.15]);
        add("darkWood", [2.6, ATTIC + 0.35, z, 0.65, 0.55, 1.1]);
        add("brass", [2.6, ATTIC + 0.35, z + 0.56, 0.08, 0.08, 0.04]);
        add("pine", [2.8, ATTIC + 0.42, z + 1.8, 0.85, 0.75, 1.65]);
        add("linen", [2.8, ATTIC + 0.65, z + 1.8, 0.75, 0.35, 1.45]);
      }
    }

    return { materials, surfaceAtlas, boxes, bedGeo, balusterGeo, beds, balusters };
  }, []);

  useEffect(() => () => {
    Object.values(scene.materials).forEach((m) => m.dispose());
    scene.surfaceAtlas.dispose();
    scene.bedGeo.dispose();
    scene.balusterGeo.dispose();
  }, [scene]);

  const m = scene.materials;
  const b = scene.boxes;

  return (
    <group name="canfranc-upper-floors-aaa">
      <CanfrancBatchedBoxes name="upper-floor-parquet-finish" boxes={b.floor} material={m.floor} receiveShadow />
      <CanfrancBatchedBoxes name="attic-floor-planking" boxes={b.atticFloor} material={m.atticFloor} receiveShadow />
      <CanfrancBatchedBoxes name="upper-plaster-walls" boxes={b.plaster} material={m.plaster} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="upper-interior-mouldings" boxes={b.trim} material={m.trim} />
      <CanfrancBatchedBoxes name="hotel-oak-joinery" boxes={b.wood} material={m.wood} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="hotel-walnut-furniture-and-desks" boxes={b.darkWood} material={m.darkWood} castShadow />
      <CanfrancBatchedBoxes name="attic-structural-timber-trusses" boxes={b.pine} material={m.pine} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="hotel-brass-hardware-and-lamps" boxes={b.brass} material={m.brass} />
      <CanfrancBatchedBoxes name="hotel-corridor-runner-carpet" boxes={b.carpet} material={m.carpet} receiveShadow />
      <CanfrancBatchedBoxes name="hotel-bed-mattresses-and-linens" boxes={b.linen} material={m.linen} />
      <CanfrancBatchedBoxes name="hotel-washbasin-porcelain" boxes={b.porcelain} material={m.porcelain} />
      <CanfrancBatchedBoxes name="hotel-door-transom-glass" boxes={b.glass} material={m.glass} />
      <CanfrancBatchedBoxes name="staircase-stone-treads-and-landings" boxes={b.stair} material={m.stair} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="staircase-forged-iron-balustrades" boxes={b.rail} material={m.rail} castShadow />
      <CanfrancBatchedShapes name="hotel-period-bedsteads" geometry={scene.bedGeo} transforms={scene.beds} material={m.iron} castShadow receiveShadow />
      <CanfrancBatchedShapes name="mezzanine-stone-balusters" geometry={scene.balusterGeo} transforms={scene.balusters} material={m.trim} castShadow receiveShadow />
    </group>
  );
}
