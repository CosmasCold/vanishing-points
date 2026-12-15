"use client";

/**
 * Goli Otok (case-10) Phase 2 structural blockout:
 * - Tatinja Cove stone quay, breakwater mole, and mooring bollards
 * - Karst limestone boulder outcrops
 * - Period-separated reserved compound pads (1949-56 Stara žica vs. 1956-88 Prison)
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BOULDERS,
  QUAY_HEIGHT,
  groundHeight,
} from "./goliOtokLayout";
import type { GoliP3Finish } from "./goliOtokPhase3Architecture";
import {
  goliFinishTexture,
  scaleBoxUVs,
  type GoliFinishTextureKind,
} from "./GoliOtokTerrainGeometry";

export type GoliFinish = GoliP3Finish;

/** Procedural luminance-texture kind per finish (null = plain colour). */
export const GOLI_FINISH_TEXTURE: Record<GoliFinish, GoliFinishTextureKind | null> = {
  quayStone: "stone",
  karstRock: "stone",
  roughStone: "stone",
  barrackTimber: "timber",
  barrackFloor: "timber",
  wireFence: null,
  prisonMasonry: "masonry",
  prisonConcrete: "concrete",
  interiorPlaster: "plaster",
  cutLimestone: "cut",
  quarryRubble: "stone",
  surveyMarker: null,
};

export const GOLI_PALETTE: Record<GoliFinish, string> = {
  quayStone: "#a49e90",
  karstRock: "#9d988c",
  roughStone: "#8a8274",
  barrackTimber: "#6e5a44",
  barrackFloor: "#574634",
  wireFence: "#4a4e52",
  prisonMasonry: "#969185",
  prisonConcrete: "#7d807e",
  interiorPlaster: "#8d8a80",
  cutLimestone: "#cfc8b8",
  quarryRubble: "#8b8476",
  surveyMarker: "#c7b28a",
};

type Batch = Map<GoliFinish, THREE.BufferGeometry[]>;

function pushBox(
  batches: Batch,
  finish: GoliFinish,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  scaleBoxUVs(g, w, h, d);
  g.translate(x, y, z);
  (batches.get(finish) ?? batches.set(finish, []).get(finish)!).push(g);
}

function mergeBatches(batches: Batch): Partial<Record<GoliFinish, THREE.BufferGeometry>> {
  const out: Partial<Record<GoliFinish, THREE.BufferGeometry>> = {};
  for (const [k, gs] of batches.entries()) {
    const m = gs.length === 1 ? gs[0] : mergeGeometries(gs)!;
    m.computeBoundingSphere();
    if (gs.length > 1) for (const g of gs) g.dispose();
    out[k] = m;
  }
  return out;
}

export function buildHarbourGeometries(): Partial<Record<GoliFinish, THREE.BufferGeometry>> {
  const b: Batch = new Map();
  // Tatinja landing quay (x: -16..14, z: -12..12) — the stone mass runs
  // 3.2 m below the waterline so the underwater face reads as solid quay
  // wall against the seabed slope (Phase 5; was a slab ending at -0.85 m).
  pushBox(b, "quayStone", -1, -1.175, 0, 30, 4.05, 24);
  // Breakwater mole (x: -36..-12, z: 12..20), deepened likewise.
  pushBox(b, "quayStone", -24, -1.075, 16, 24, 4.25, 8);
  // Quay outer parapet
  pushBox(b, "prisonMasonry", -35.5, QUAY_HEIGHT + 0.45, 16, 1.2, 0.9, 8);
  // Mooring bollards
  for (const bx of [-12, -2, 8]) {
    pushBox(b, "karstRock", bx, QUAY_HEIGHT + 0.4, -10.5, 0.55, 0.8, 0.55);
  }
  // Return cairn at (-12, 0)
  pushBox(b, "surveyMarker", -12, QUAY_HEIGHT + 0.65, 0, 0.65, 1.3, 0.65);
  return mergeBatches(b);
}

export function buildBouldersGeometries(): Partial<
  Record<GoliFinish, THREE.BufferGeometry>
> {
  const b: Batch = new Map();
  for (const r of BOULDERS) {
    const g = new THREE.DodecahedronGeometry(1, 0);
    g.scale(r.rx, r.ry, r.rz);
    g.translate(r.x, groundHeight(r.x, r.z) + r.ry * 0.45, r.z);
    (b.get("karstRock") ?? b.set("karstRock", []).get("karstRock")!).push(g);
  }
  return mergeBatches(b);
}

export function GoliStructureMeshes({
  geometries,
}: {
  geometries: Partial<Record<GoliFinish, THREE.BufferGeometry>>;
}) {
  return (
    <>
      {(Object.entries(geometries) as [GoliFinish, THREE.BufferGeometry][]).map(
        ([finish, geo]) => {
          const texKind = GOLI_FINISH_TEXTURE[finish];
          return (
            <mesh key={finish} geometry={geo} castShadow receiveShadow>
              <meshStandardMaterial
                color={GOLI_PALETTE[finish]}
                roughness={0.94}
                map={texKind ? goliFinishTexture(texKind) ?? undefined : undefined}
              />
            </mesh>
          );
        },
      )}
    </>
  );
}
