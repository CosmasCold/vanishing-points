"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { PERIMETER } from "./hashimaLayout";

type SurveyPoint = readonly [number, number];
type Sample = {
  x: number; z: number; nx: number; nz: number; miter: number;
  distance: number; height: number;
};
type Vertex = { x: number; y: number; z: number; u: number; nx: number; nz: number };

type TriBuffer = { positions: number[]; normals: number[]; uvs: number[] };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Preserve the historical exposure hierarchy with gradual, physically joined crest transitions. */
export function hashimaSeawallHeight(x: number, z: number) {
  const west = 1 - smoothstep(-30, -17, x);
  const southernExposure = smoothstep(165, 183, z);
  const tip = (1 - smoothstep(10, 24, x)) * (1 - smoothstep(-222, -202, z));
  return 6.6 + 2.5 * Math.max(west, southernExposure) + 1.6 * tip * (1 - Math.max(west, southernExposure));
}

function samplePerimeter(points: readonly SurveyPoint[]): Sample[] {
  const signedArea = points.reduce((s, [x, z], i) => {
    const [xx, zz] = points[(i + 1) % points.length];
    return s + x * zz - xx * z;
  }, 0);
  // In the XZ plane the interior is LEFT of a positive (CCW) boundary.
  const sign = signedArea < 0 ? 1 : -1;
  const normals = points.map((p, i) => {
    const b = points[(i + 1) % points.length];
    const dx = b[0] - p[0], dz = b[1] - p[1];
    const inv = 1 / Math.max(1e-7, Math.hypot(dx, dz));
    return { nx: -dz * inv * sign, nz: dx * inv * sign };
  });
  const samples: Sample[] = [];
  let distance = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    if (length < 0.01) continue;
    const steps = Math.max(1, Math.ceil(length / 2.5));
    const ticks = new Set<number>();
    for (let k = 0; k < steps; k++) ticks.add(k / steps);
    // Exact breakpoints guarantee an unobstructed Dolphin Pier access gap.
    if (a[0] > 84 && b[0] > 84 && Math.abs(dz) > 1e-6) {
      for (const z of [53.2, 62.8]) {
        const t = (z - a[1]) / dz;
        if (t > 0 && t < 1) ticks.add(t);
      }
    }
    for (const t of [...ticks].sort((l, r) => l - r)) {
      const x = a[0] + dx * t, z = a[1] + dz * t;
      let { nx, nz } = normals[i];
      let miter = 1;
      if (t === 0) {
        const previous = normals[(i - 1 + normals.length) % normals.length];
        const mx = nx + previous.nx, mz = nz + previous.nz;
        const inv = 1 / Math.max(1e-7, Math.hypot(mx, mz));
        if (Math.hypot(mx, mz) > 0.1) {
          nx = mx * inv; nz = mz * inv;
          miter = clamp(1 / Math.max(0.4, nx * normals[i].nx + nz * normals[i].nz), 1, 2.2);
        }
      }
      samples.push({ x, z, nx, nz, miter, distance: distance + length * t, height: hashimaSeawallHeight(x, z) });
    }
    distance += length;
  }
  return samples;
}

function v(s: Sample, offset: number, height: number): Vertex {
  return { x: s.x + s.nx * offset * s.miter, y: height, z: s.z + s.nz * offset * s.miter,
    u: s.distance, nx: s.nx, nz: s.nz };
}

function quad(dst: TriBuffer, a: Vertex, b: Vertex, c: Vertex, d: Vertex, kind: "outer" | "inner" | "top" | "end") {
  const nx = (a.nx + b.nx + c.nx + d.nx) * 0.25;
  const nz = (a.nz + b.nz + c.nz + d.nz) * 0.25;
  const desired = kind === "top" ? [0, 1, 0] : kind === "inner" ? [-nx, 0, -nz] : [nx, 0, nz];
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
  const fn = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  // Manual winding keeps every face front facing, including the opposite inner flank.
  const flip = kind !== "end" && fn[0] * desired[0] + fn[1] * desired[1] + fn[2] * desired[2] < 0;
  const list = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
  const length = Math.hypot(...fn) || 1;
  const flat = [fn[0] / length * (flip ? -1 : 1), fn[1] / length * (flip ? -1 : 1), fn[2] / length * (flip ? -1 : 1)];
  for (const point of list) {
    dst.positions.push(point.x, point.y, point.z);
    // Smoothed normals along engineered wall courses; crisp at coping and breakwater joints.
    let normal = flat;
    if (kind === "outer" || kind === "inner") {
      const dir = kind === "outer" ? 1 : -1;
      normal = [point.nx * dir, flat[1] * 0.48, point.nz * dir];
      const inv = 1 / (Math.hypot(...normal) || 1);
      normal = normal.map(n => n * inv);
    }
    dst.normals.push(...normal);
    dst.uvs.push(point.u, point.y);
  }
}

function toGeometry(b: TriBuffer) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(b.normals, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uvs, 2));
  g.setAttribute("wallArc", new THREE.Float32BufferAttribute(b.uvs, 2));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Three consolidated, surveyed extruded ribbons. No instanced boxes, duplicated corners or sharp island-wide height steps. */
export function createHashimaSeawallGeometry(perimeter: readonly SurveyPoint[] = PERIMETER) {
  const face: TriBuffer = { positions: [], normals: [], uvs: [] };
  const toe: TriBuffer = { positions: [], normals: [], uvs: [] };
  const coping: TriBuffer = { positions: [], normals: [], uvs: [] };
  const samples = samplePerimeter(perimeter);
  const n = samples.length;
  const exposed = (a: Sample, b: Sample) => {
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    // The existing pier-access portal is a hard no-build zone.
    return !(x > 85 && z > 53.2 && z < 62.8);
  };
  let segments = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[i], bRaw = samples[(i + 1) % n];
    const b = i + 1 === n ? { ...bRaw, distance: a.distance + Math.hypot(bRaw.x - a.x, bRaw.z - a.z) } : bRaw;
    if (!exposed(a, b)) continue;
    // If the pier opening separates samples across disjoint edges, the cut is generated at exact survey z.
    if (Math.hypot(b.x - a.x, b.z - a.z) > 5) continue;
    segments++;
    // Heavy concrete sea-facing wall, interrupted only by a subtle recessed construction lift.
    const rows = (s: Sample) => [
      v(s, 0.76, s.height - 0.42), v(s, 0.76, Math.max(4.32, s.height - 1.0)),
      v(s, 0.79, 4.16), v(s, 0.88, 3.64),
    ];
    const left = rows(a), right = rows(b);
    for (let j = 0; j < left.length - 1; j++) quad(face, left[j], right[j], right[j + 1], left[j + 1], "outer");
    // Below the upper wall, a pitched, widened wave-dissipating foot sits well into the tide.
    const base = (s: Sample) => [
      v(s, 0.88, 3.64), v(s, 1.17, 2.35), v(s, 1.42, 1.15),
      v(s, 1.62, 0.20), v(s, 1.72, -1.55),
    ];
    const al = base(a), bl = base(b);
    for (let j = 0; j < al.length - 1; j++) quad(toe, al[j], bl[j], bl[j + 1], al[j + 1], "outer");
    // Crisp concrete wave-return lip with two chamfered edges and a sealed crest.
    const cap = (s: Sample) => [
      v(s, 0.76, s.height - 0.42), v(s, 0.87, s.height - 0.12),
      v(s, 1.00, s.height + 0.11), v(s, 0.95, s.height + 0.20),
      v(s, -0.97, s.height + 0.20), v(s, -1.04, s.height + 0.07),
      v(s, -0.78, s.height - 0.42),
    ];
    const ac = cap(a), bc = cap(b);
    for (let j = 0; j < ac.length - 1; j++) {
      quad(coping, ac[j], bc[j], bc[j + 1], ac[j + 1], j === 3 ? "top" : j > 3 ? "inner" : "outer");
    }
    // Inner return face makes the seawall visibly thick from the playable apron.
    quad(face,
      v(a, -0.78, a.height - 0.42), v(b, -0.78, b.height - 0.42),
      v(b, -0.78, 3.91), v(a, -0.78, 3.91), "inner");
    // Reinforced toe is solid rather than an infinitely thin polygon strip.
    quad(toe,
      v(a, 1.72, -1.55), v(b, 1.72, -1.55),
      v(b, -0.82, -1.55), v(a, -0.82, -1.55), "inner");
  }
  return { face: toGeometry(face), toe: toGeometry(toe), coping: toGeometry(coping), segments };
}

const SHORE_NOISE = `
float hcHash(vec2 p) {p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.52);return fract(p.x*p.y);}
float hcNoise(vec2 p) {vec2 i=floor(p), f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hcHash(i),hcHash(i+vec2(1,0)),f.x),mix(hcHash(i+vec2(0,1)),hcHash(i+vec2(1,1)),f.x),f.y);}
float hcFbm(vec2 p) {return hcNoise(p)*0.54+hcNoise(p*2.13+vec2(7.2,4.1))*0.3+hcNoise(p*4.49+vec2(3.1,8.5))*0.16;}
`;

function seawallMaterial(category: "face" | "toe" | "coping") {
  const mat = new THREE.MeshStandardMaterial({
    color: category === "toe" ? "#686e68" : category === "coping" ? "#999a90" : "#8a8d84",
    roughness: category === "toe" ? 0.86 : 0.93,
    metalness: 0.025,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = "attribute vec2 wallArc;varying vec3 hcWp;varying vec2 hcUv;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nhcWp=(modelMatrix*vec4(transformed,1.0)).xyz;hcUv=wallArc;");
    shader.fragmentShader = "varying vec3 hcWp;varying vec2 hcUv;\n" + SHORE_NOISE + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float patch = hcFbm(vec2(hcUv.x * 0.15, hcWp.y * 0.22));
      float aggregate = hcNoise(hcWp.xz * 3.2 + hcWp.y * 0.51);
      float joints = 1.0-smoothstep(0.015,0.052,abs(fract(hcUv.x/5.2)-0.5));
      float lifts = 1.0-smoothstep(0.014,0.05,abs(fract(hcWp.y/1.32)-0.5));
      float streaks = pow(hcNoise(vec2(hcUv.x*1.3+4.5,hcWp.y*0.14)),3.1);
      float tide = 1.0-smoothstep(0.6,4.3+patch*0.9,hcWp.y);
      float salt = smoothstep(2.4,4.0,hcWp.y)*(1.0-smoothstep(6.7,8.0,hcWp.y))*smoothstep(0.43,0.72,patch);
      float spall = smoothstep(0.64,0.79,hcFbm(vec2(hcUv.x*0.41,hcWp.y*0.53)+vec2(1.4,9.1)));
      diffuseColor.rgb *= (0.78+patch*0.29)*(0.93+aggregate*0.1)
        *(1.0-joints*0.13-lifts*0.07-spall*0.11-streaks*0.24);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.47,0.50,0.47),salt*0.26);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.08,0.14,0.13),tide*0.53);
      `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor-tide*0.38,0.36,1.0);`);
  };
  mat.customProgramCacheKey = () => `hashima-seawall-aaa-${category}-v1`;
  return mat;
}

/** Three draw calls, no frame allocations; geometry and shaders cleaned on dismount. */
export default function HashimaSeawall() {
  const resources = useMemo(() => ({
    geometry: createHashimaSeawallGeometry(),
    face: seawallMaterial("face"),
    toe: seawallMaterial("toe"),
    coping: seawallMaterial("coping"),
  }), []);
  useEffect(() => () => {
    resources.geometry.face.dispose();
    resources.geometry.toe.dispose();
    resources.geometry.coping.dispose();
    resources.face.dispose(); resources.toe.dispose(); resources.coping.dispose();
  }, [resources]);
  return <group name="hashima-surveyed-coastal-defences-aaa">
    <mesh name="hashima-seawall-engineered-face" geometry={resources.geometry.face} material={resources.face} castShadow receiveShadow />
    <mesh name="hashima-seawall-battered-splash-toe" geometry={resources.geometry.toe} material={resources.toe} castShadow={false} receiveShadow />
    <mesh name="hashima-seawall-wave-return-coping" geometry={resources.geometry.coping} material={resources.coping} castShadow receiveShadow />
  </group>;
}
