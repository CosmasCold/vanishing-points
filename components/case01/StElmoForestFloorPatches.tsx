"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  stElmoTerrainHeight,
  getTrailBounds,
  evalGroundGeometryDeformation,
} from "./StElmoLocationTerrain";

const DIFFUSE_PATH = "/objects/case01/textures/brown_mud_leaves_01_diff_1k.jpg";
const NORMAL_PATH = "/objects/case01/textures/brown_mud_leaves_01_nor_gl_1k.jpg";
const ARM_PATH = "/objects/case01/textures/brown_mud_leaves_01_arm_1k.jpg";

interface PatchDef {
  x: number;
  z: number;
  rx: number;
  rz: number;
  yaw: number;
  uvScale: number;
  seed: number;
  isSatellite?: boolean;
  isCollar?: boolean;
  collarAngle?: number;
  collarSpan?: number;
}

/**
 * Builds an organic, non-uniform conforming ground patch geometry.
 * Sits precisely 4mm above the authoritative terrain surface:
 *   Terrain mesh is at: stElmoTerrainHeight(x, z) - 0.050
 *   Patch mesh sits at: stElmoTerrainHeight(x, z) - 0.046 (+0.004m above ground)
 *
 * Dense radial & circumferential resolution (6 concentric rings, 28 spokes)
 * ensures the patch tightly hugs all microtopography hummocks and landforms.
 * Emits vertex `color` (rich humus -> leaf mulch -> mossy turf) and vertex `alpha`
 * that smoothly feathers from 1.0 down to 0.0.
 */
function createOrganicPatchGeometry(
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  yaw: number,
  uvScale: number,
  seed: number,
  isSatellite = false,
  isCollar = false,
  collarAngle = 0,
  collarSpan = Math.PI * 2,
): THREE.BufferGeometry {
  const rings = isSatellite ? 4 : 6;
  const spokes = isSatellite ? 18 : 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const uv2s: number[] = [];
  const colors: number[] = [];
  const alphas: number[] = [];
  const indices: number[] = [];

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  // Center vertex: exactly 4mm above the physical terrain mesh
  const cy = stElmoTerrainHeight(cx, cz) - 0.046 + evalGroundGeometryDeformation(cx, cz);
  positions.push(cx, cy, cz);
  uvs.push(cx * uvScale * 0.28, cz * uvScale * 0.28);
  uv2s.push(cx * uvScale * 0.28, cz * uvScale * 0.28);

  // Core humus tint: deep damp organic earth
  const centerDarkness = isCollar ? 0.70 : 0.80;
  colors.push(0.24 * centerDarkness, 0.18 * centerDarkness, 0.13 * centerDarkness);
  alphas.push(isCollar && collarSpan < Math.PI * 1.8 ? 0.0 : 1.0);

  // Pseudo-random harmonic parameters for organic perimeter skew & lobes
  const p1 = Math.sin(seed * 1.37) * 0.28;
  const p2 = Math.cos(seed * 2.81) * 0.20;
  const p3 = Math.sin(seed * 4.19) * 0.14;
  const p4 = Math.cos(seed * 6.73) * 0.08;

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    // Inner 55% stays full opacity; outer 45% feathers smoothly to 0.0
    const ringAlpha = f < 0.55 ? 1.0 : Math.pow(1.0 - (f - 0.55) / 0.45, 1.8);

    // Color gradient across the patch:
    // Core (f < 0.45): dark damp humus soil
    // Mid (0.45 <= f < 0.80): rich autumn leaf & needle mulch
    // Outer fringe (f >= 0.80): olive mossy soil blending into turf
    let rC: number, gC: number, bC: number;
    if (f < 0.45) {
      const t = f / 0.45;
      rC = 0.22 + t * 0.12;
      gC = 0.16 + t * 0.08;
      bC = 0.11 + t * 0.04;
    } else {
      const t = (f - 0.45) / 0.55;
      rC = 0.34 - t * 0.10;
      gC = 0.24 + t * 0.04;
      bC = 0.15 + t * 0.03;
    }

    for (let s = 0; s < spokes; s++) {
      const th = (s / spokes) * Math.PI * 2;
      let harm =
        1.0 +
        p1 * Math.sin(2 * th + seed) +
        p2 * Math.cos(3 * th + seed * 1.5) +
        p3 * Math.sin(5 * th + seed * 2.3) +
        p4 * Math.cos(7 * th + seed * 3.7);

      if (isCollar) {
        if (collarSpan < Math.PI * 1.8) {
          // Crescent rock apron (hugging uphill / sheltered rock flank)
          const angDiff = Math.atan2(Math.sin(th - collarAngle), Math.cos(th - collarAngle));
          const halfSpan = collarSpan * 0.5;
          if (Math.abs(angDiff) > halfSpan) {
            harm = 0.001;
          } else {
            const mask = Math.cos((angDiff / halfSpan) * (Math.PI * 0.5));
            harm *= Math.pow(mask, 1.25);
          }
        } else {
          // Tree root flare lobes (3-4 asymmetric root buttress fingers)
          const lobeCount = (seed % 2 === 0) ? 3 : 4;
          const lobe = 0.80 + 0.38 * Math.pow(Math.max(0, Math.cos(lobeCount * th + seed * 0.7)), 1.8);
          harm *= lobe;
        }
      }

      const rad = f * Math.max(0.18, harm);
      const lx = rad * rx * Math.cos(th);
      const lz = rad * rz * Math.sin(th);

      const wx = cx + lx * cosY - lz * sinY;
      const wz = cz + lx * sinY + lz * cosY;
      const wy = stElmoTerrainHeight(wx, wz) - 0.046 + evalGroundGeometryDeformation(wx, wz);

      positions.push(wx, wy, wz);
      uvs.push(wx * uvScale * 0.28, wz * uvScale * 0.28);
      uv2s.push(wx * uvScale * 0.28, wz * uvScale * 0.28);

      // Subtle sector color variation
      const sJitter = Math.sin(th * 4.0 + seed) * 0.03;
      colors.push(
        Math.max(0.08, Math.min(0.60, rC + sJitter)),
        Math.max(0.06, Math.min(0.50, gC + sJitter * 0.8)),
        Math.max(0.04, Math.min(0.40, bC + sJitter * 0.5)),
      );
      alphas.push(ringAlpha);
    }
  }

  // Center triangle fan
  for (let s = 0; s < spokes; s++) {
    const nextS = (s + 1) % spokes;
    indices.push(0, 1 + s, 1 + nextS);
  }

  // Concentric ring quads (2 triangles each)
  for (let r = 1; r < rings; r++) {
    const rCurr = 1 + (r - 1) * spokes;
    const rNext = 1 + r * spokes;
    for (let s = 0; s < spokes; s++) {
      const nextS = (s + 1) % spokes;
      const a = rCurr + s;
      const b = rCurr + nextS;
      const c = rNext + s;
      const d = rNext + nextS;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("uv2", new THREE.Float32BufferAttribute(uv2s, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("alpha", new THREE.Float32BufferAttribute(alphas, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generate large ecological forest floor patches + organic tree/rock base transitions.
 * Balanced distribution with ample negative space.
 */
function generatePatchDefinitions(): PatchDef[] {
  const patches: PatchDef[] = [];

  // =========================================================================
  // 1. Trail Margins & Trailside Verges (10 major patches + satellites)
  // Sits on verge margins, spilling naturally between trail and woods
  // =========================================================================
  const trailZSteps = [-132, -120, -107, -95, -83, -71, -57, -44, -31, -19];
  trailZSteps.forEach((z, idx) => {
    const bounds = getTrailBounds(z);
    const side = idx % 2 === 0 ? 1 : -1;
    const edgeX = side > 0 ? bounds.rightEdgeX : bounds.leftEdgeX;
    const cx = edgeX + side * (1.2 + (idx % 3) * 0.4);
    const rx = 2.8 + ((idx * 7) % 5) * 0.45; // 2.8 - 4.6m
    const rz = 2.5 + ((idx * 11) % 4) * 0.55; // 2.5 - 4.1m
    const yaw = (idx * 1.37) % (Math.PI * 2);
    const uvScale = 0.85 + (idx % 4) * 0.12;
    const seed = 101.5 + idx * 31.7;

    patches.push({ x: cx, z, rx, rz, yaw, uvScale, seed });

    // 1-2 satellite fragments
    const satCount = 1 + (idx % 2);
    for (let k = 0; k < satCount; k++) {
      const satAngle = yaw + (k + 1) * 1.8;
      const dist = Math.max(rx, rz) * (1.15 + k * 0.35);
      patches.push({
        x: cx + Math.cos(satAngle) * dist,
        z: z + Math.sin(satAngle) * dist,
        rx: 1.2 + (k * 0.4),
        rz: 1.0 + (k * 0.35),
        yaw: satAngle + 0.4,
        uvScale: uvScale * 1.1,
        seed: seed + 47.1 * (k + 1),
        isSatellite: true,
      });
    }
  });

  // =========================================================================
  // 2. Immediate Foreground & Visible Forest Openings Along Trail Corridor
  // Large irregular organic patches in the woods flanking the trail
  // =========================================================================
  const foregroundForestOpenings: [number, number, number, number][] = [
    [-18.5, -128.0, 5.2, 4.4],
    [16.2, -125.5, 4.8, 4.2],
    [-22.0, -112.0, 5.5, 4.8],
    [20.5, -108.5, 5.0, 4.6],
    [-14.8, -96.0, 4.6, 4.0],
    [18.2, -88.0, 5.4, 4.5],
    [-24.5, -82.0, 5.8, 4.8],
    [15.8, -72.0, 4.8, 4.2],
    [-18.2, -60.0, 5.2, 4.6],
    [22.4, -52.0, 5.0, 4.4],
    [-16.0, -42.0, 4.6, 4.0],
    [18.0, -32.0, 4.8, 4.2],
  ];

  foregroundForestOpenings.forEach(([x, z, rx, rz], idx) => {
    const yaw = (idx * 0.83) % (Math.PI * 2);
    const uvScale = 0.90 + (idx % 3) * 0.12;
    const seed = 160.0 + idx * 37.3;
    patches.push({ x, z, rx, rz, yaw, uvScale, seed });

    // 2 satellite fragments per opening
    for (let k = 0; k < 2; k++) {
      const satAngle = yaw + k * 2.1 + 0.7;
      const dist = Math.max(rx, rz) * (1.1 + k * 0.35);
      patches.push({
        x: x + Math.cos(satAngle) * dist,
        z: z + Math.sin(satAngle) * dist,
        rx: 1.3 + k * 0.4,
        rz: 1.1 + k * 0.35,
        yaw: satAngle,
        uvScale,
        seed: seed + 53.1 * (k + 1),
        isSatellite: true,
      });
    }
  });

  // =========================================================================
  // 3. Terrain Hollows & Natural Drainage Depressions (10 major patches)
  // =========================================================================
  const depressionLocations = [
    [-28, -122, 4.8, 4.0],
    [26, -114, 4.4, 4.6],
    [-34, -98, 5.2, 4.2],
    [32, -86, 4.5, 4.8],
    [-38, -74, 5.4, 4.2],
    [36, -64, 4.6, 4.6],
    [-44, -48, 5.6, 4.4],
    [40, -38, 4.8, 5.0],
    [-12, -78, 4.0, 3.6],
    [12, -48, 4.2, 3.8],
  ];

  depressionLocations.forEach(([x, z, rx, rz], idx) => {
    const yaw = (idx * 0.91) % (Math.PI * 2);
    const uvScale = 0.90 + (idx % 3) * 0.15;
    const seed = 205.3 + idx * 43.1;
    patches.push({ x, z, rx, rz, yaw, uvScale, seed });

    // 1-2 satellites
    const satCount = 1 + (idx % 2);
    for (let k = 0; k < satCount; k++) {
      const satAngle = yaw + k * 2.2 + 0.8;
      const dist = Math.max(rx, rz) * (1.15 + k * 0.35);
      patches.push({
        x: x + Math.cos(satAngle) * dist,
        z: z + Math.sin(satAngle) * dist,
        rx: 1.3 + k * 0.4,
        rz: 1.1 + k * 0.35,
        yaw: satAngle,
        uvScale,
        seed: seed + 63.2 * (k + 1),
        isSatellite: true,
      });
    }
  });

  // =========================================================================
  // 4. Tree-Base Transition Collars (Softening Trunk-to-Ground Intersections)
  // Asymmetric multi-lobed root flare mulch aprons around visible forest trees
  // =========================================================================
  const treeCollarTargets: [number, number, number, number][] = [
    [-25.64, -127.09, 2.2, 120.1],
    [-16.20, -126.81, 1.8, 125.4],
    [-6.97, -119.83, 1.9, 131.7],
    [19.20, -121.62, 1.8, 137.2],
    [28.08, -123.25, 2.0, 143.5],
    [-37.59, -117.93, 2.1, 149.8],
    [-20.14, -106.15, 2.2, 156.1],
    [17.46, -101.60, 2.4, 162.4],
    [22.95, -101.77, 2.0, 168.7],
    [-30.70, -98.83, 2.1, 175.0],
    [-15.41, -91.91, 2.3, 181.3],
    [16.82, -91.08, 2.3, 187.6],
    [-24.07, -87.09, 2.0, 193.9],
    [37.56, -80.19, 2.1, 200.2],
    [-13.16, -74.90, 2.2, 206.5],
    [-31.35, -70.51, 2.1, 212.8],
    [-13.30, -64.63, 2.3, 219.1],
    [-8.23, -62.34, 2.2, 225.4],
    [-29.42, -59.02, 2.1, 231.7],
    [-40.48, -58.13, 2.0, 238.0],
    [10.13, -42.33, 2.2, 244.3],
    [-33.60, -42.22, 2.5, 250.6],
    [-24.19, -39.40, 2.0, 256.9],
    [55.59, -24.09, 2.2, 263.2],
    [58.12, -22.07, 2.3, 269.5],
  ];

  treeCollarTargets.forEach(([x, z, r, seed], idx) => {
    // Subtle offset (10-25cm) so root mound center is asymmetric to trunk center
    const offAngle = (seed * 0.73) % (Math.PI * 2);
    const offDist = 0.15 + (idx % 3) * 0.08;
    const cx = x + Math.cos(offAngle) * offDist;
    const cz = z + Math.sin(offAngle) * offDist;

    const rx = r * (0.95 + (idx % 4) * 0.12);
    const rz = r * (0.90 + ((idx + 2) % 4) * 0.14);
    const yaw = offAngle;

    patches.push({
      x: cx,
      z: cz,
      rx,
      rz,
      yaw,
      uvScale: 1.1,
      seed,
      isCollar: true,
      collarSpan: Math.PI * 2, // Full multi-lobed flare
    });
  });

  // =========================================================================
  // 5. Rock-Base Crescent Aprons (Softening Boulder-to-Ground Intersections)
  // Crescent/wedge-shaped aprons hugging uphill & sheltered margins of boulders
  // =========================================================================
  const rockApronTargets: [number, number, number, number, number][] = [
    [-8.8, -120.2, 2.2, -0.6, 2.8],
    [9.4, -114.6, 2.0, 0.4, 2.6],
    [-14.6, -98.4, 2.3, -0.8, 3.0],
    [13.8, -91.2, 2.2, 0.6, 2.8],
    [-9.2, -84.6, 2.1, -0.5, 2.7],
    [15.4, -74.2, 2.3, 0.5, 2.9],
    [-13.8, -63.6, 2.2, -0.7, 2.8],
    [11.2, -54.8, 2.0, 0.3, 2.6],
    [-7.6, -44.2, 2.1, -0.4, 2.7],
    [-24.2, -78.4, 2.4, -0.9, 3.1],
    [21.6, -68.8, 2.3, 0.7, 2.9],
  ];

  rockApronTargets.forEach(([x, z, r, angle, span], idx) => {
    // Offset slightly toward the accumulation side
    const cx = x + Math.cos(angle) * (r * 0.25);
    const cz = z + Math.sin(angle) * (r * 0.25);
    const seed = 310.0 + idx * 41.3;

    patches.push({
      x: cx,
      z: cz,
      rx: r * 1.15,
      rz: r * 1.05,
      yaw: angle,
      uvScale: 1.15,
      seed,
      isCollar: true,
      collarAngle: angle,
      collarSpan: span,
    });
  });

  // =========================================================================
  // 6. Side Hills & Deep Woodland Canopies (12 major patches)
  // =========================================================================
  const hillLocations = [
    [-72, -102, 5.0, 4.2],
    [68, -98, 4.8, 4.6],
    [-86, -78, 5.4, 4.2],
    [82, -74, 5.0, 4.5],
    [-98, -52, 4.8, 4.0],
    [94, -48, 4.6, 4.4],
    [-62, -34, 4.8, 4.2],
    [58, -30, 4.5, 4.6],
    [-112, -78, 4.6, 4.2],
    [114, -72, 4.4, 4.0],
    [-84, -120, 3.8, 3.5],
    [86, -118, 3.9, 3.4],
  ];

  hillLocations.forEach(([x, z, rx, rz], idx) => {
    const yaw = (idx * 0.73) % (Math.PI * 2);
    const uvScale = 0.95 + (idx % 3) * 0.1;
    const seed = 489.1 + idx * 37.8;
    patches.push({ x, z, rx, rz, yaw, uvScale, seed });

    // 1 satellite
    const satAngle = yaw + 1.9;
    const dist = Math.max(rx, rz) * 1.25;
    patches.push({
      x: x + Math.cos(satAngle) * dist,
      z: z + Math.sin(satAngle) * dist,
      rx: 1.2,
      rz: 1.0,
      yaw: satAngle,
      uvScale,
      seed: seed + 55.4,
      isSatellite: true,
    });
  });

  return patches;
}

export default function StElmoForestFloorPatches() {
  const [diff, nor] = useTexture([DIFFUSE_PATH, NORMAL_PATH]);

  const patchMaterial = useMemo(() => {
    const diffuseMap = diff.clone();
    const normalMap = nor.clone();

    diffuseMap.colorSpace = THREE.SRGBColorSpace;
    for (const tex of [diffuseMap, normalMap]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    }

    const mat = new THREE.MeshStandardMaterial({
      map: diffuseMap,
      normalMap: normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.62, // Matches post-rain wet forest floor
      metalness: 0.0,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    mat.customProgramCacheKey = () => "st-elmo-forest-patches-v3";

    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
attribute float alpha;
varying float vPatchAlpha;`,
      ).replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
vPatchAlpha = alpha;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying float vPatchAlpha;`,
      ).replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
gl_FragColor.a *= vPatchAlpha;`,
      );
    };

    return mat;
  }, [diff, nor]);

  const regionalGeometries = useMemo(() => {
    const patchDefs = generatePatchDefinitions();
    const groups: Record<"south" | "mid" | "north", THREE.BufferGeometry[]> = {
      south: [],
      mid: [],
      north: [],
    };

    for (const p of patchDefs) {
      const geo = createOrganicPatchGeometry(
        p.x,
        p.z,
        p.rx,
        p.rz,
        p.yaw,
        p.uvScale,
        p.seed,
        !!p.isSatellite,
        !!p.isCollar,
        p.collarAngle ?? 0,
        p.collarSpan ?? Math.PI * 2,
      );
      if (p.z < -65) groups.south.push(geo);
      else if (p.z < -15) groups.mid.push(geo);
      else groups.north.push(geo);
    }

    const result: THREE.BufferGeometry[] = [];
    (["south", "mid", "north"] as const).forEach((key) => {
      const subGeos = groups[key];
      if (subGeos.length > 0) {
        const merged = mergeGeometries(subGeos, false);
        merged.computeBoundingSphere();
        subGeos.forEach((g) => g.dispose());
        result.push(merged);
      }
    });

    return result;
  }, []);

  return (
    <group name="st-elmo-forest-floor-patches-organic">
      {regionalGeometries.map((geo, idx) => (
        <mesh
          key={idx}
          geometry={geo}
          material={patchMaterial}
          renderOrder={1}
          receiveShadow
          frustumCulled={true}
        />
      ))}
    </group>
  );
}

// [OPTIMIZATION: On-demand load] 
