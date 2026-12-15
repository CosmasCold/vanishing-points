"use client";

/**
 * Villa Epecuén (case-11) — Phase 2 architectural renderer.
 *
 * Masonry, roofs, openings, floors and interior details come from
 * `villaArchitecture.ts`, merged into one draw call per material per streamed
 * section. Collision for the same walls lives in `villaEpecuenTraversal.ts`
 * and is generated from the same data, so visible masonry and colliders
 * cannot disagree.
 *
 * Surface history is drawn with the shader, not with random noise: every
 * wall is banded by its height above the town floor — a dark repeatedly
 * wetted band at the base, heavy salt bloom through the zone the lagoon
 * covered in 1985, and cleaner masonry above.
 */

import * as THREE from "three";
import { BUILDINGS, type BuildingSpec } from "./villaEpecuenLayout";
import {
  arrivalParts,
  buildingParts,
  dykeParts,
  railwayParts,
  type ArchBox,
  type ArchLight,
  type BuildingParts,
  type RoofSpec,
  type VillaFinish,
} from "./villaArchitecture";
import {
  scaleBoxUVs,
  villaFinishTexture,
  type VillaFinishTextureKind,
} from "./VillaEpecuenTerrainGeometry";

export type VillaSectionKey =
  | "hotels"
  | "civic"
  | "residential"
  | "station"
  | "salt"
  | "arrival"
  | "dyke";

export interface VillaSectionGeometry {
  geometries: Partial<Record<VillaFinish, THREE.BufferGeometry>>;
  lights: ArchLight[];
}

export const VILLA_FINISH_TEXTURE: Record<VillaFinish, VillaFinishTextureKind | null> = {
  saltMasonry: "masonry",
  plaster: "plaster",
  brick: "brick",
  stone: "concrete",
  concrete: "concrete",
  timber: "timber",
  rustMetal: "rust",
  roofTile: "tile",
  floorTile: "floorTile",
  interiorPlaster: "interior",
  glass: null,
  darkInterior: null,
  rawEarth: "sediment",
  foundation: "concrete",
  ironwork: "iron",
};

export const VILLA_PALETTE: Record<VillaFinish, string> = {
  saltMasonry: "#bdb6a4",
  plaster: "#c6c0b1",
  brick: "#a2846f",
  stone: "#adaba2",
  concrete: "#a2a099",
  timber: "#7d6f5a",
  rustMetal: "#8a6a53",
  roofTile: "#8d6c58",
  floorTile: "#cac4b2",
  interiorPlaster: "#b9b0a0",
  glass: "#2c3336",
  darkInterior: "#1a1d1d",
  rawEarth: "#9c907a",
  foundation: "#aca596",
  ironwork: "#4a4741",
};

/** Surface history bands, expressed as metres above the town floor. */
const STAIN_BASE = 2.1;

let materialCache: Partial<Record<VillaFinish, THREE.MeshStandardMaterial>> = {};

function saltShaderExtras(mat: THREE.MeshStandardMaterial, finish: VillaFinish) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStainBase = { value: STAIN_BASE };
    shader.uniforms.uStain = {
      value:
        finish === "glass" || finish === "darkInterior"
          ? 0
          : finish === "roofTile"
            ? 0.7
            : finish === "interiorPlaster"
              ? 0.55
              : 1,
    };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vVillaY;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvVillaY = (modelMatrix * vec4(transformed, 1.0)).y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vVillaY;\nuniform float uStainBase;\nuniform float uStain;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float villaH = vVillaY - uStainBase;
        // Repeatedly wetted base: darker, greyer, damp-looking.
        float villaWet = 1.0 - smoothstep(0.15, 1.45, villaH);
        // The 1985 inundation reached metres above the floor: heavy bloom.
        float villaSalt = smoothstep(0.7, 2.2, villaH) * (1.0 - smoothstep(4.0, 8.0, villaH));
        float villaRinse = smoothstep(4.0, 9.0, villaH);
        diffuseColor.rgb *= mix(1.0, 0.66, villaWet * uStain);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.89, 0.83), villaSalt * 0.34 * uStain);
        // Mineral speckle where the brine dried out, not a uniform white wash.
        vec2 villaSeed = vec2(floor(vVillaY * 6.0), floor((vVillaY + vVillaY) * 3.0));
        float villaSpeck = fract(sin(dot(villaSeed + vVillaY, vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.95, 0.90),
          smoothstep(0.82, 1.0, villaSpeck) * villaSalt * 0.45 * uStain);
        diffuseColor.rgb *= mix(1.0, 1.06, villaRinse * uStain);
        `,
      );
  };
  mat.customProgramCacheKey = () => `villa-surface-${finish}`;
}

export function villaFinishMaterial(finish: VillaFinish): THREE.MeshStandardMaterial {
  const cached = materialCache[finish];
  if (cached) return cached;
  const texKind = VILLA_FINISH_TEXTURE[finish];
  const glass = finish === "glass";
  const mat = new THREE.MeshStandardMaterial({
    color: VILLA_PALETTE[finish],
    vertexColors: true,
    roughness: glass ? 0.35 : finish === "rustMetal" || finish === "ironwork" ? 0.82 : 0.94,
    metalness: finish === "rustMetal" ? 0.25 : finish === "ironwork" ? 0.45 : 0.02,
    map: texKind ? villaFinishTexture(texKind) : undefined,
    transparent: glass,
    opacity: glass ? 0.62 : 1,
    depthWrite: !glass,
    // Roof surfaces are seen from below through open ruins; glass is thin.
    side: glass || finish === "roofTile" ? THREE.DoubleSide : THREE.FrontSide,
  });
  saltShaderExtras(mat, finish);
  materialCache[finish] = mat;
  return mat;
}

export function disposeVillaMaterials() {
  for (const m of Object.values(materialCache)) m?.dispose();
  materialCache = {};
}

// ---------------------------------------------------------------------------
// Geometry assembly
// ---------------------------------------------------------------------------

function boxGeometry(box: ArchBox): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(box.w, box.h, box.d);
  scaleBoxUVs(g, box.w, box.h, box.d, box.tile ?? 3.2);
  const euler = new THREE.Euler(box.rotX ?? 0, box.rotY ?? 0, box.rotZ ?? 0, "YXZ");
  if (box.rotX || box.rotY || box.rotZ) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler));
  g.translate(box.x, box.y, box.z);
  if (box.tint) {
    const count = g.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = box.tint[0];
      colors[i * 3 + 1] = box.tint[1];
      colors[i * 3 + 2] = box.tint[2];
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  return g;
}

/**
 * Hyperbolic-paraboloid shell: a ruled surface with four rising corners and a
 * dipped centre, given a shell thickness. This is the 'mushroom' canopy of the
 * 1968–71 municipal balneario.
 */
function shellGeometry(size: number, rise: number, phase: number): THREE.BufferGeometry {
  const n = 10;
  const half = size / 2;
  const at = (u: number, v: number, off: number) => {
    const twist = Math.sin(phase * Math.PI) * 0.25;
    const y = rise * (0.28 + 0.72 * u * u * v * v + twist * u * v) + off;
    return [u * half, y, v * half];
  };
  const pos: number[] = [];
  const uv: number[] = [];
  const push = (a: number[], b: number[], c: number[], off: number) => {
    pos.push(...a, ...b, ...c);
    uv.push(a[0] / 2 + 0.5, a[2] / 2 + 0.5, b[0] / 2 + 0.5, b[2] / 2 + 0.5, c[0] / 2 + 0.5, c[2] / 2 + 0.5);
    void off;
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const u0 = -1 + (2 * i) / n;
      const u1 = -1 + (2 * (i + 1)) / n;
      const v0 = -1 + (2 * j) / n;
      const v1 = -1 + (2 * (j + 1)) / n;
      for (const off of [0.09, -0.09]) {
        const a = at(u0, v0, off);
        const b = at(u1, v0, off);
        const c = at(u0, v1, off);
        const d = at(u1, v1, off);
        push(a, b, c, off);
        push(b, d, c, off);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/**
 * Gable / hip roof from rotated slabs. The covering is kept only in the
 * segments that survived, so a partial roof shows real rafters and a cut
 * edge instead of a shrunken miniature roof.
 */
/** True hipped roof: two trapezoid slopes and two triangular hips. */
function hipGeometry(w: number, d: number, rise: number): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const rx = Math.max(0.001, (w - d) / 2);
  const pos: number[] = [];
  const uv: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => {
    pos.push(...a, ...b, ...c);
    uv.push(a[0] / 1.9, a[2] / 1.9, b[0] / 1.9, b[2] / 1.9, c[0] / 1.9, c[2] / 1.9);
  };
  const e0 = [-hw, 0, -hd];
  const e1 = [hw, 0, -hd];
  const e2 = [hw, 0, hd];
  const e3 = [-hw, 0, hd];
  const r0 = [-rx, rise, 0];
  const r1 = [rx, rise, 0];
  tri(e0, e1, r1);
  tri(e0, r1, r0);
  tri(e3, r0, r1);
  tri(e3, r1, e2);
  tri(e0, r0, e3);
  tri(e1, e2, r1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function roofGeometries(
  roof: RoofSpec,
  out: THREE.BufferGeometry[],
  outGable: THREE.BufferGeometry[],
) {
  const angle = Math.atan2(roof.rise, roof.d / 2);
  const slope = Math.hypot(roof.d / 2, roof.rise);
  const segments = 3;
  const keep = Math.max(1, Math.round(segments * roof.remaining));
  const segW = roof.w / segments;
  const local: THREE.BufferGeometry[] = [];

  for (let i = 0; i < keep; i++) {
    const cx = -roof.w / 2 + (i + 0.5) * segW;
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(segW, 0.16, slope + 0.12);
      scaleBoxUVs(g, segW, 0.16, slope + 0.12, 1.9);
      g.applyMatrix4(new THREE.Matrix4().makeRotationX(s * angle));
      g.translate(cx, roof.rise / 2 - 0.02, (s * roof.d) / 4);
      local.push(g);
    }
    // Ridge cap over the kept segments.
    const cap = new THREE.BoxGeometry(segW, 0.1, 0.34);
    scaleBoxUVs(cap, segW, 0.1, 0.34, 1.4);
    cap.translate(cx, roof.rise + 0.06, 0);
    local.push(cap);
  }

  // A complete hip is a real four-sided surface, not slabs with end caps.
  if (roof.kind === "hip" && roof.remaining > 0.9) {
    for (const g of local) g.dispose();
    local.length = 0;
    local.push(hipGeometry(roof.w, roof.d, roof.rise));
  }

  // Masonry gable walls, kept at the ends that still stand.
  if (roof.endWalls) {
    for (const s of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(-roof.d / 2, 0);
      shape.lineTo(roof.d / 2, 0);
      shape.lineTo(0, roof.rise * 0.94);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 0.4,
        bevelEnabled: false,
        curveSegments: 1,
      });
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      g.translate(s * (roof.w / 2) - (s > 0 ? 0.4 : 0), -0.1, 0);
      outGable.push(g);
    }
  }

  // Place the roof: rotate if the ridge runs along Z, then move to the site.
  const place = new THREE.Matrix4();
  if (roof.rotated) place.makeRotationY(Math.PI / 2);
  place.setPosition(roof.x, roof.y, roof.z);
  for (const g of [...local, ...outGable]) {
    g.applyMatrix4(place);
    g.computeVertexNormals();
  }
  out.push(...local);
}

/**
 * Concatenate non-indexed masonry into one buffer. A plain buffer join is used
 * instead of mergeGeometries because extruded roofs and boxes do not share an
 * index layout; a failed merge would silently drop architecture.
 */
function concatenate(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  for (const g of list) total += g.getAttribute("position").count;
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const color = new Float32Array(total * 3).fill(1);
  let v = 0;
  for (const g of list) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const t = g.getAttribute("uv");
    const c = g.getAttribute("color");
    position.set(p.array as Float32Array, v * 3);
    if (n) normal.set(n.array as Float32Array, v * 3);
    if (t) uv.set(t.array as Float32Array, v * 2);
    if (c) color.set(c.array as Float32Array, v * 3);
    v += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(position, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return out;
}

function tintFor(id: string): readonly [number, number, number] {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const t = (h % 1000) / 1000;
  const v = 0.82 + t * 0.22;
  return [v * (0.99 + (t - 0.5) * 0.06), v, v * (0.96 + (t - 0.5) * 0.05)];
}

function collectParts(section: VillaSectionKey): BuildingParts {
  const parts: BuildingParts = { boxes: [], roofs: [], shells: [], colliders: [], lights: [] };
  if (section === "arrival") return arrivalParts();
  if (section === "dyke") return dykeParts();
  if (section === "station") {
    const rail = railwayParts();
    parts.boxes.push(...rail.boxes);
    parts.roofs.push(...rail.roofs);
    parts.shells.push(...rail.shells);
    parts.colliders.push(...rail.colliders);
    parts.lights.push(...rail.lights);
  }
  const wantGroup: BuildingSpec["group"] | null =
    section === "hotels"
      ? "hotel"
      : section === "civic"
        ? "civic"
        : section === "residential"
          ? "residential"
          : section === "station"
            ? "station"
            : section === "salt"
              ? "salt"
              : null;
  for (const b of BUILDINGS) {
    const group = b.group === "camping" ? "salt" : b.group;
    if (wantGroup && group !== wantGroup) continue;
    if (section === "salt" && group !== "salt") continue;
    const bp = buildingParts(b);
    // Per-building surface tint so two houses of the same family never read as
    // copies of one another.
    const tint = tintFor(b.id);
    for (const box of bp.boxes) box.tint = tint;
    parts.boxes.push(...bp.boxes);
    parts.roofs.push(...bp.roofs);
    parts.shells.push(...bp.shells);
    parts.colliders.push(...bp.colliders);
    parts.lights.push(...bp.lights);
  }
  return parts;
}

export function buildVillaSectionGeometries(section: VillaSectionKey): VillaSectionGeometry {
  const parts = collectParts(section);
  const batches = new Map<VillaFinish, THREE.BufferGeometry[]>();
  const push = (finish: VillaFinish, source: THREE.BufferGeometry) => {
    // Extruded roofs are non-indexed while boxes are indexed; merging needs a
    // single form, so everything enters the batch non-indexed.
    const g = source.index ? source.toNonIndexed() : source;
    if (g !== source) source.dispose();
    const list = batches.get(finish);
    if (list) list.push(g);
    else batches.set(finish, [g]);
  };
  for (const box of parts.boxes) push(box.finish, boxGeometry(box));
  for (const roof of parts.roofs) {
    const list: THREE.BufferGeometry[] = [];
    const gables: THREE.BufferGeometry[] = [];
    roofGeometries(roof, list, gables);
    for (const g of list) push(roof.finish, g);
    // Masonry gable ends belong to the wall material, not the roof covering.
    for (const g of gables) push(roof.endFinish, g);
  }
  for (const shell of parts.shells) {
    const g = shellGeometry(shell.size, shell.rise, shell.phase);
    g.translate(shell.x, shell.y, shell.z);
    push(shell.finish, g);
  }

  const geometries: Partial<Record<VillaFinish, THREE.BufferGeometry>> = {};
  for (const [finish, list] of batches) {
    const merged = concatenate(list);
    for (const g of list) g.dispose();
    merged.computeBoundingSphere();
    geometries[finish] = merged;
  }
  // Interior lighting is a fixed scene budget (see villaInteriorLights), so a
  // section never changes the light count and no material recompiles on
  // approach.
  return { geometries, lights: [] };
}

export function disposeVillaSection(data: VillaSectionGeometry) {
  for (const g of Object.values(data.geometries)) g?.dispose();
}

/** Interior lights for a streamed section, removed with it on unload. */
export function VillaInteriorLights({ lights }: { lights: ArchLight[] }) {
  return (
    <>
      {lights.map((l, i) => (
        <pointLight
          key={i}
          position={[l.x, l.y, l.z]}
          color={l.color}
          intensity={l.intensity}
          distance={l.distance}
          decay={2}
          castShadow={false}
        />
      ))}
    </>
  );
}

export function VillaStructureMeshes({
  data,
}: {
  data: VillaSectionGeometry;
}) {
  const entries = Object.entries(data.geometries) as [VillaFinish, THREE.BufferGeometry][];
  return (
    <>
      {entries.map(([finish, geo]) => (
        <mesh
          key={finish}
          name={`villa-${finish}`}
          geometry={geo}
          material={villaFinishMaterial(finish)}
          castShadow={finish !== "glass" && finish !== "darkInterior"}
          receiveShadow
        />
      ))}
      <VillaInteriorLights lights={data.lights} />
    </>
  );
}
