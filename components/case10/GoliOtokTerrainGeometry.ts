"use client";

/**
 * Goli Otok (case-10) karst limestone terrain, road ribbons, and procedural
 * weathered limestone texture.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ROADS,
  coastlineX,
  groundHeight,
  roadDistance,
} from "./goliOtokLayout";

export function terrainTileGeometry(
  x0: number,
  z0: number,
  size: number,
  n: number,
  outer = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const c = new THREE.Color();
  const karst = new THREE.Color("#b4aea2"); // pale weathered limestone
  const quarry = new THREE.Color("#9c9382"); // disturbed quarry earth
  const scrub = new THREE.Color("#737663"); // sparse macchia pocket
  const seabed = new THREE.Color("#495254"); // submerged coastal rock

  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = x0 + (i * size) / n;
      const z = z0 + (j * size) / n;
      let y = groundHeight(x, z);

      if (!outer && (x === -512 || x === 1024)) {
        const a = Math.floor(z / 64) * 64;
        y = THREE.MathUtils.lerp(groundHeight(x, a), groundHeight(x, a + 64), (z - a) / 64);
      }
      if (!outer && (z === -512 || z === 1024)) {
        const a = Math.floor(x / 64) * 64;
        y = THREE.MathUtils.lerp(groundHeight(a, z), groundHeight(a + 64, z), (x - a) / 64);
      }

      positions.push(x, y, z);
      uvs.push(x / 8, z / 8);

      const inland = x - coastlineX(z);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.028 + Math.cos(z * 0.023) * 1.8);
      const fine = 0.5 + 0.5 * Math.sin(x * 0.13 + z * 0.11);

      if (inland <= 0.4) {
        c.copy(seabed);
      } else {
        c.copy(karst);
        // Quarry zones & roads look more disturbed/crushed
        const nearQuarry =
          Math.hypot(x - 415, z + 60) < 42 || Math.hypot(x - 525, z + 135) < 38;
        if (nearQuarry || roadDistance(x, z) < 2) {
          c.lerp(quarry, 0.55);
        } else if (patch > 0.62 && y > 2 && y < 45) {
          c.lerp(scrub, 0.25 * (patch - 0.62) * 2.5);
        }
      }
      c.multiplyScalar(0.84 + 0.14 * patch + 0.06 * fine);
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * size) / n;
      const z = z0 + ((j + 0.5) * size) / n;
      if (outer && x > -512 && x < 1024 && z > -512 && z < 1024) continue;
      const a = j * (n + 1) + i;
      const b = a + n + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Crushed limestone road ribbons graded along groundHeight. */
export function roadRibbonGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const r of ROADS) {
    for (let s = 1; s < r.points.length; s++) {
      const [ax, az] = r.points[s - 1];
      const [bx, bz] = r.points[s];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.ceil(len / 4));
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const hw = r.width / 2;

      const pos: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = ax + (bx - ax) * t;
        const cz = az + (bz - az) * t;
        const lx = cx - nx * hw;
        const lz = cz - nz * hw;
        const rx = cx + nx * hw;
        const rz = cz + nz * hw;
        pos.push(lx, groundHeight(lx, lz) + 0.04, lz);
        pos.push(rx, groundHeight(rx, rz) + 0.04, rz);
        uvs.push(0, t * (len / 6), 1, t * (len / 6));
      }
      for (let i = 0; i < steps; i++) {
        const k = i * 2;
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      parts.push(g);
    }
  }
  const merged = mergeGeometries(parts)!;
  merged.computeBoundingSphere();
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Scale a BoxGeometry's per-face UVs by the box dimensions so procedural
 * finish textures land at a consistent world density (~`tile` metres per
 * repeat) instead of stretching one repeat across every face. Box faces
 * are ordered px, nx, py, ny, pz, nz with four vertices each.
 */
export function scaleBoxUVs(
  geo: THREE.BoxGeometry,
  w: number,
  h: number,
  d: number,
  tile = 4,
): void {
  const uv = geo.getAttribute("uv");
  if (!uv) return;
  const dims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  }
  uv.needsUpdate = true;
}

export type GoliFinishTextureKind =
  | "stone"
  | "masonry"
  | "cut"
  | "concrete"
  | "plaster"
  | "timber";

const finishTextureCache = new Map<GoliFinishTextureKind, THREE.CanvasTexture>();

/**
 * Near-white luminance variation maps for structure finishes (the palette
 * colour stays on the material and multiplies the map): weathered speckle
 * and blotching for all kinds, plus block courses (masonry), saw strata
 * (cut limestone), formwork panels and streaks (concrete), quiet blotch
 * (plaster) and plank grain (timber). One 256 px tile per kind, cached.
 */
export function goliFinishTexture(kind: GoliFinishTextureKind): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const cached = finishTextureCache.get(kind);
  if (cached) return cached;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d9d5cd";
  ctx.fillRect(0, 0, size, size);

  let seed = 1010;
  for (const ch of kind) seed = ((seed * 31 + ch.charCodeAt(0)) >>> 0) || 1;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Weather blotches (dark damp patches and pale sun-bleach).
  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 28 + rand() * 96;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() < 0.62;
    g.addColorStop(0, dark ? "rgba(96,90,78,0.09)" : "rgba(255,252,244,0.09)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Fine mineral grit (sub-2px circles to avoid close-range blockiness).
  for (let i = 0; i < 2800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.1;
    const shade = 118 + Math.floor(rand() * 105);
    ctx.fillStyle = `rgba(${shade},${shade - 4},${shade - 11},${0.08 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (kind === "masonry") {
    ctx.strokeStyle = "rgba(44,39,32,0.36)";
    ctx.lineWidth = 3;
    for (let y = 0; y <= size; y += 84) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    let row = 0;
    for (let y = 0; y < size; y += 84, row++) {
      const off = row % 2 === 0 ? 0 : 84;
      for (let x = off; x <= size; x += 168) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 84);
        ctx.stroke();
      }
    }
  } else if (kind === "cut") {
    ctx.fillStyle = "rgba(92,84,66,0.16)";
    for (let y = 12; y < size; y += 26 + rand() * 34) {
      ctx.fillRect(0, y, size, 2.4);
    }
    ctx.fillStyle = "rgba(255,255,250,0.09)";
    for (let i = 0; i < 36; i++) ctx.fillRect(rand() * size, rand() * size, 36 + rand() * 100, 2.5);
  } else if (kind === "concrete") {
    ctx.strokeStyle = "rgba(52,54,52,0.26)";
    ctx.lineWidth = 3;
    for (const p of [0, 256, 512]) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    for (let i = 0; i < 34; i++) {
      const x = rand() * size;
      const w = 2 + rand() * 7;
      const len = 40 + rand() * 160;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, "rgba(70,72,66,0.13)");
      g.addColorStop(1, "rgba(70,72,66,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x, rand() * (size - len), w, len);
    }
  } else if (kind === "plaster") {
    ctx.strokeStyle = "rgba(80,76,68,0.20)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 9; s++) {
        x += (rand() - 0.5) * 64;
        y += rand() * 38;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (kind === "timber") {
    const plankW = 72;
    for (let x = 0; x < size; x += plankW) {
      ctx.fillStyle = rand() < 0.5 ? "rgba(60,44,30,0.10)" : "rgba(255,240,214,0.08)";
      ctx.fillRect(x, 0, plankW, size);
      ctx.fillStyle = "rgba(30,20,12,0.55)";
      ctx.fillRect(x, 0, 3, size);
    }
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 24 + rand() * 120;
      ctx.strokeStyle = `rgba(52,36,22,${0.06 + rand() * 0.10})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 6, y + len);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = "rgba(40,26,16,0.28)";
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 2.6, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  finishTextureCache.set(kind, tex);
  return tex;
}

export function limestoneTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c8c2b4";
  ctx.fillRect(0, 0, size, size);

  let seed = 1010;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Soft layered karst weathering blotches (no hard rectangular blocks).
  for (let i = 0; i < 84; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 22 + rand() * 76;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() < 0.55;
    g.addColorStop(0, dark ? "rgba(112,106,94,0.11)" : "rgba(232,228,218,0.11)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Subtle limestone fissures.
  for (let i = 0; i < 32; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.strokeStyle = `rgba(92,88,78,${0.06 + rand() * 0.08})`;
    ctx.lineWidth = 0.8 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rand() - 0.5) * 38;
      y += (rand() - 0.5) * 38;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Fine mineral grain.
  for (let i = 0; i < 2800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.55 + rand() * 1.15;
    const shade = 150 + Math.floor(rand() * 65);
    ctx.fillStyle = `rgba(${shade},${shade - 4},${shade - 10},${0.16 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
