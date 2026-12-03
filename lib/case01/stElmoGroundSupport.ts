import * as THREE from "three";
import { stElmoTerrainHeight } from "@/components/case01/StElmoTerrainMath";
import { getTraversalStandard } from "@/lib/physics/traversalStandard";

/**
 * St Elmo's authored ground support.
 *
 * The lighthouse and its coast are not one infinite floor plane. Three genuine
 * surfaces exist, and only these can hold an investigator up:
 *
 *   1. the primary terrain ground mesh, which stops at a measured, irregular
 *      coastal cut (`stElmoGroundEdgeZ`);
 *   2. the low coastal rock apron that continues seaward from that cut to the
 *      measured cliff toe (`createStElmoCoastalApronSampler`);
 *   3. structural floors authored by the interiors and the buildings.
 *
 * Seaward of the rock apron toe is the Pacific, at `ST_ELMO_WATER_SURFACE_Y`.
 * Interior sub-scenes keep their authored structural floor plane.
 */

/** The playable ground footprint, matching the collision and camera bounds. */
export const ST_ELMO_GROUND_BOUNDS = {
  minX: -61.0,
  maxX: 61.0,
  minZ: -137.0,
  /** Seaward movement fence: the rock apron lip, inland of the cliff toe. */
  maxZ: 18.82,
} as const;

/** Pacific surface height, identical to the ocean mesh and shoreline system. */
export const ST_ELMO_WATER_SURFACE_Y = -6.48;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * The exact inland edge of the primary ground mesh, shared by the terrain
 * geometry, the rock apron and the player's support query so the three can never
 * drift apart.
 */
export function stElmoGroundEdgeZ(x: number): number {
  const ax = Math.abs(x);
  if (ax >= 118) return 14.7;
  if (ax <= 102) {
    return 15.15 +
      0.22 * Math.sin(x * 0.052) +
      0.10 * Math.sin(x * 0.137 + 0.8);
  }
  const t = (ax - 102) / 16;
  const inner =
    15.15 +
    0.22 * Math.sin(x * 0.052) +
    0.10 * Math.sin(x * 0.137 + 0.8);
  return lerp(inner, 14.7, smoothstep(0, 1, t));
}

/** Authored soil/grass surface of the primary ground mesh. */
export function stElmoGroundHeight(x: number, z: number): number {
  return stElmoTerrainHeight(x, z) - 0.05;
}

/** Rise/run of the authored ground surface, the same finite difference the terrain uses. */
export function stElmoGroundSlope(x: number, z: number, eps = 0.5): number {
  const dhdx = (stElmoTerrainHeight(x + eps, z) - stElmoTerrainHeight(x - eps, z)) / (2 * eps);
  const dhdz = (stElmoTerrainHeight(x, z + eps) - stElmoTerrainHeight(x, z - eps)) / (2 * eps);
  return Math.hypot(dhdx, dhdz);
}

export type StElmoGroundZone = "inland" | "slope" | "coastal-rock" | "water" | "out-of-bounds";

export interface StElmoGroundSurface {
  height: number;
  zone: StElmoGroundZone;
  solid: boolean;
}

/**
 * Slope classification for the inland ground. The shared standard owns the
 * angles: beyond `maxStandingRad` no support is granted, and between the
 * walkable and standing limits the footing is reported as a slope for the
 * shared traversal decisions.
 */
export function classifyStElmoInlandSlope(slopeRad: number): {
  zone: "inland" | "slope";
  solid: boolean;
} {
  const S = getTraversalStandard();
  if (slopeRad > S.slope.maxStandingRad) return { zone: "slope", solid: false };
  if (slopeRad > S.slope.walkableRad) return { zone: "slope", solid: true };
  return { zone: "inland", solid: true };
}

/**
 * Height query over the rendered coastal rock apron. Built once from the actual
 * apron mesh vertices, so support follows the same geometry the player sees
 * without a per-frame raycast against ~7k triangles.
 */
export interface StElmoCoastalApronSampler {
  /** Apron surface height, or null inland of the cut, beyond the toe, or in water. */
  heightAt(x: number, z: number): number | null;
  /** Seaward extent of the exposed apron at `x` (the measured cliff toe). */
  toeZAt(x: number): number;
}

export function createStElmoCoastalApronSampler(
  object: THREE.Object3D | null,
): StElmoCoastalApronSampler | null {
  const mesh = object as THREE.Mesh | null;
  if (!mesh || mesh.isMesh !== true || !mesh.geometry) return null;
  const attribute = mesh.geometry.getAttribute("position");
  if (!attribute || attribute.count < 15) return null;

  object!.updateWorldMatrix(true, false);
  const count = attribute.count;
  const positions = new Float32Array(count * 3);
  const vertex = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    vertex.fromBufferAttribute(attribute, i).applyMatrix4(object!.matrixWorld);
    positions[i * 3] = vertex.x;
    positions[i * 3 + 1] = vertex.y;
    positions[i * 3 + 2] = vertex.z;
  }

  // The apron is a row-major grid: each row re-walks the same columns in x.
  let cols = 0;
  for (let i = 1; i < count; i += 1) {
    if (positions[i * 3] <= positions[(i - 1) * 3] + 1e-4) {
      cols = i;
      break;
    }
  }
  if (cols < 3 || count % cols !== 0) return null;
  const rows = count / cols;
  if (rows < 4) return null;

  const xs = new Float32Array(cols);
  const zs = new Float32Array(rows * cols);
  const ys = new Float32Array(rows * cols);
  for (let c = 0; c < cols; c += 1) xs[c] = positions[c * 3];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i = r * cols + c;
      zs[i] = positions[i * 3 + 2];
      ys[i] = positions[i * 3 + 1];
    }
  }

  const columnAt = (x: number): number => {
    let c = 0;
    while (c < cols - 2 && x > xs[c + 1]) c += 1;
    return c;
  };

  // Exposed apron rows only: row 0 is buried under the ground overlap and the
  // last row is the underwater continuation beneath the surf.
  const profileY = (c: number, z: number): number | null => {
    const first = 1;
    const last = rows - 2;
    if (z < zs[first * cols + c] - 1e-3 || z > zs[last * cols + c] + 1e-3) return null;
    for (let r = first; r < last; r += 1) {
      const z0 = zs[r * cols + c];
      const z1 = zs[(r + 1) * cols + c];
      if (z < z0 || z > z1) continue;
      const y0 = ys[r * cols + c];
      const y1 = ys[(r + 1) * cols + c];
      return z1 - z0 > 1e-6 ? lerp(y0, y1, (z - z0) / (z1 - z0)) : y0;
    }
    // Local shelf wobble can reverse z slightly; fall back to the nearest row.
    let nearest = first;
    let best = Infinity;
    for (let r = first; r <= last; r += 1) {
      const d = Math.abs(zs[r * cols + c] - z);
      if (d < best) {
        best = d;
        nearest = r;
      }
    }
    return ys[nearest * cols + c];
  };

  return {
    heightAt(x: number, z: number): number | null {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
      if (x <= xs[0] || x >= xs[cols - 1]) return null;
      const c = columnAt(x);
      const tx = (x - xs[c]) / Math.max(1e-6, xs[c + 1] - xs[c]);
      const y0 = profileY(c, z);
      const y1 = profileY(c + 1, z);
      if (y0 === null || y1 === null) return null;
      return lerp(y0, y1, tx);
    },
    toeZAt(x: number): number {
      const c = columnAt(Math.max(xs[0], Math.min(xs[cols - 1], x)));
      const tx = Math.max(0, Math.min(1, (x - xs[c]) / Math.max(1e-6, xs[c + 1] - xs[c])));
      return lerp(zs[(rows - 2) * cols + c], zs[(rows - 2) * cols + c + 1], tx);
    },
  };
}

/** Ground support answer for one XZ point, before structural floors. */
export function stElmoGroundSurfaceAt(
  x: number,
  z: number,
  apron: StElmoCoastalApronSampler | null = null,
): StElmoGroundSurface {
  const bounds = ST_ELMO_GROUND_BOUNDS;
  const groundHeight = (): number =>
    z <= stElmoGroundEdgeZ(x) + 0.02
      ? stElmoGroundHeight(x, z)
      : apron?.heightAt(x, z) ?? ST_ELMO_WATER_SURFACE_Y;

  if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) {
    // Outside the authored world: no floor, so gravity owns the body.
    return { height: groundHeight(), zone: "out-of-bounds", solid: false };
  }

  if (z <= stElmoGroundEdgeZ(x) + 0.02) {
    const height = stElmoGroundHeight(x, z);
    const classification = classifyStElmoInlandSlope(Math.atan(stElmoGroundSlope(x, z)));
    return { height, zone: classification.zone, solid: classification.solid };
  }

  const apronHeight = apron?.heightAt(x, z) ?? null;
  if (apronHeight !== null && Number.isFinite(apronHeight)) {
    return { height: apronHeight, zone: "coastal-rock", solid: true };
  }

  return { height: ST_ELMO_WATER_SURFACE_Y, zone: "water", solid: false };
}

/** A structural floor found under (x,z): stairs, decks, interior slabs. */
export interface StElmoFloorSample {
  height: number;
  stair: boolean;
}

export type StElmoFootingZone = StElmoGroundZone | "stairs" | "floor" | "interior-floor";

export interface StElmoSupportSample {
  height: number;
  solid: boolean;
  zone: StElmoFootingZone;
}

export interface StElmoSupportQuery {
  x: number;
  z: number;
  isInterior: boolean;
  /** Structural floor under the body, when one was actually hit. */
  floor?: StElmoFloorSample | null;
  apron?: StElmoCoastalApronSampler | null;
}

/**
 * The authoritative ground-support answer fed to the shared traversal probe.
 *
 * "Solid" means the player really is standing on authored geometry: the ground
 * mesh, a slope the standard still accepts, the rock apron, or a structural
 * floor. Water, gaps and the world outside the authored ground are not support,
 * so the shared controller is free to start a fall, land, injure and recover.
 */
export function resolveStElmoSupport(query: StElmoSupportQuery): StElmoSupportSample {
  if (query.isInterior) {
    if (query.floor) {
      return {
        height: query.floor.height,
        solid: true,
        zone: query.floor.stair ? "stairs" : "interior-floor",
      };
    }
    // Interior sub-scenes keep their authored structural floor plane at y = 0.
    return { height: 0, solid: true, zone: "interior-floor" };
  }

  if (query.floor) {
    return {
      height: query.floor.height,
      solid: true,
      zone: query.floor.stair ? "stairs" : "floor",
    };
  }

  const ground = stElmoGroundSurfaceAt(query.x, query.z, query.apron ?? null);
  return { height: ground.height, solid: ground.solid, zone: ground.zone };
}
