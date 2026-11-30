"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { VallencourtMatKey, VallencourtMaterialSet } from "./vallencourtMaterials";

export interface BatchedBoxSpec {
  pos: readonly [number, number, number];
  size: readonly [number, number, number];
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  mat: VallencourtMatKey;
  uvScale?: number;
}

/**
 * Scales BoxGeometry UVs proportionally to world-space meters so repeating masonry,
 * woodwork, and stone slabs never stretch or squash across varying wall lengths.
 */
function makeWorldBoxGeometry(
  w: number,
  h: number,
  d: number,
  pos: readonly [number, number, number],
  rotX = 0,
  rotY = 0,
  rotZ = 0,
  uvScale = 0.28,
): THREE.BufferGeometry {
  const geom = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const posAttr = geom.getAttribute("position");
  const normAttr = geom.getAttribute("normal");
  const uvAttr = geom.getAttribute("uv");

  for (let i = 0; i < uvAttr.count; i++) {
    const nx = Math.abs(normAttr.getX(i));
    const ny = Math.abs(normAttr.getY(i));
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);

    if (nx > 0.5) {
      uvAttr.setXY(i, (vz + d * 0.5) * uvScale, (vy + h * 0.5) * uvScale);
    } else if (ny > 0.5) {
      uvAttr.setXY(i, (vx + w * 0.5) * uvScale, (vz + d * 0.5) * uvScale);
    } else {
      uvAttr.setXY(i, (vx + w * 0.5) * uvScale, (vy + h * 0.5) * uvScale);
    }
  }
  uvAttr.needsUpdate = true;

  if (rotX !== 0 || rotY !== 0 || rotZ !== 0) {
    const euler = new THREE.Euler(rotX, rotY, rotZ, "YXZ");
    const mat4 = new THREE.Matrix4().makeRotationFromEuler(euler);
    geom.applyMatrix4(mat4);
  }
  geom.translate(pos[0], pos[1], pos[2]);
  return geom;
}

export interface VallencourtBatchGroupProps {
  name: string;
  boxes: readonly BatchedBoxSpec[];
  materials: VallencourtMaterialSet;
  castShadow?: boolean;
  receiveShadow?: boolean;
  visible?: boolean;
}

export const VallencourtBatchGroup = React.memo(function VallencourtBatchGroup({
  name,
  boxes,
  materials,
  castShadow = true,
  receiveShadow = true,
  visible = true,
}: VallencourtBatchGroupProps) {
  const mergedByMat = useMemo(() => {
    const buckets = new Map<VallencourtMatKey, THREE.BufferGeometry[]>();
    for (const b of boxes) {
      if (b.size[0] <= 0.002 || b.size[1] <= 0.002 || b.size[2] <= 0.002) continue;
      const g = makeWorldBoxGeometry(
        b.size[0],
        b.size[1],
        b.size[2],
        b.pos,
        b.rotX ?? 0,
        b.rotY ?? 0,
        b.rotZ ?? 0,
        b.uvScale ?? 0.28,
      );
      const list = buckets.get(b.mat);
      if (list) list.push(g);
      else buckets.set(b.mat, [g]);
    }

    const out: { matKey: VallencourtMatKey; geometry: THREE.BufferGeometry }[] = [];
    for (const [matKey, geoms] of buckets) {
      const merged = BufferGeometryUtils.mergeGeometries(geoms, false);
      for (const src of geoms) src.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        out.push({ matKey, geometry: merged });
      }
    }
    return out;
  }, [boxes]);

  useEffect(() => {
    return () => {
      for (const item of mergedByMat) item.geometry.dispose();
    };
  }, [mergedByMat]);

  return (
    <group name={name} visible={visible}>
      {mergedByMat.map(({ matKey, geometry }) => {
        const isGlass = matKey === "glassPane" || matKey === "stainedGlass";
        return (
          <mesh
            key={matKey}
            name={`${name}-${matKey}`}
            geometry={geometry}
            material={materials.materials[matKey]}
            castShadow={castShadow && !isGlass}
            receiveShadow={receiveShadow}
          />
        );
      })}
    </group>
  );
});

/** Helper to turn a [x0,z0,x1,z1] horizontal slab into BatchedBoxSpec with optional rectangular cutouts */
export function buildCutoutSlabBoxes(
  rect: readonly [number, number, number, number],
  yTop: number,
  thickness: number,
  mat: VallencourtMatKey,
  holes: readonly (readonly [number, number, number, number])[] = [],
  uvScale = 0.28,
): BatchedBoxSpec[] {
  let rects: [number, number, number, number][] = [[rect[0], rect[1], rect[2], rect[3]]];

  for (const h of holes) {
    const next: [number, number, number, number][] = [];
    for (const r of rects) {
      const ix0 = Math.max(r[0], h[0]);
      const iz0 = Math.max(r[1], h[1]);
      const ix1 = Math.min(r[2], h[2]);
      const iz1 = Math.min(r[3], h[3]);
      if (ix0 >= ix1 || iz0 >= iz1) {
        next.push(r);
        continue;
      }
      if (r[0] < ix0) next.push([r[0], r[1], ix0, r[3]]);
      if (ix1 < r[2]) next.push([ix1, r[1], r[2], r[3]]);
      if (r[1] < iz0) next.push([ix0, r[1], ix1, iz0]);
      if (iz1 < r[3]) next.push([ix0, iz1, ix1, r[3]]);
    }
    rects = next;
  }

  const cy = yTop - thickness * 0.5;
  return rects.map((r) => ({
    pos: [(r[0] + r[2]) * 0.5, cy, (r[1] + r[3]) * 0.5] as const,
    size: [r[2] - r[0], thickness, r[3] - r[1]] as const,
    mat,
    uvScale,
  }));
}

/** Helper generating physical 3D step treads along a StairRamp */
export function buildStairStepBoxes(
  rect: readonly [number, number, number, number],
  axis: "x" | "z",
  yLow: number,
  yHigh: number,
  mat: VallencourtMatKey,
  stepHeight = 0.21,
): BatchedBoxSpec[] {
  const steps = Math.max(4, Math.min(36, Math.ceil(Math.abs(yHigh - yLow) / stepHeight)));
  const out: BatchedBoxSpec[] = [];
  const xMid = (rect[0] + rect[2]) * 0.5;
  const zMid = (rect[1] + rect[3]) * 0.5;
  const spanX = rect[2] - rect[0];
  const spanZ = rect[3] - rect[1];

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const tm = (t0 + t1) * 0.5;
    const yStep = yLow + tm * (yHigh - yLow);
    const treadThickness = 0.24;

    if (axis === "z") {
      const z0 = rect[1] + t0 * spanZ;
      const z1 = rect[1] + t1 * spanZ;
      out.push({
        pos: [xMid, yStep - treadThickness * 0.5, (z0 + z1) * 0.5],
        size: [spanX, treadThickness, Math.abs(z1 - z0) + 0.04],
        mat,
        uvScale: 0.4,
      });
    } else {
      const x0 = rect[0] + t0 * spanX;
      const x1 = rect[0] + t1 * spanX;
      out.push({
        pos: [(x0 + x1) * 0.5, yStep - treadThickness * 0.5, zMid],
        size: [Math.abs(x1 - x0) + 0.04, treadThickness, spanZ],
        mat,
        uvScale: 0.4,
      });
    }
  }
  return out;
}
