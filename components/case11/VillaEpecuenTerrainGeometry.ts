"use client";

/**
 * Villa Epecuén (case-11) terrain tiles, street ribbons and procedural
 * surface textures: salt crust, dry sediment, weathered masonry and concrete.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BUILDINGS,
  DYKE_X,
  STREETS,
  groundHeight,
  streetDistance,
} from "./villaEpecuenLayout";

export function villaTerrainTileGeometry(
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
  const salt = new THREE.Color("#e4decd");
  const sediment = new THREE.Color("#cec4ac");
  const wet = new THREE.Color("#b3a992");
  const townDust = new THREE.Color("#a2947c");
  const street = new THREE.Color("#877d6b");
  const deadGrass = new THREE.Color("#6f6a51");
  const bed = new THREE.Color("#7e8177");

  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = x0 + (i * size) / n;
      const z = z0 + (j * size) / n;
      let y = groundHeight(x, z);

      // Tile-edge continuity: sample on the shared edge lattice so adjacent
      // tiles agree exactly (no cracks in the walkable ground).
      if (!outer && (x === x0 || x === x0 + size)) {
        const a = Math.floor(z / 64) * 64;
        y = THREE.MathUtils.lerp(
          groundHeight(x, a),
          groundHeight(x, a + 64),
          (z - a) / 64,
        );
      }
      if (!outer && (z === z0 || z === z0 + size)) {
        const a = Math.floor(x / 64) * 64;
        y = THREE.MathUtils.lerp(
          groundHeight(a, z),
          groundHeight(a + 64, z),
          (x - a) / 64,
        );
      }

      positions.push(x, y, z);
      uvs.push(x / 9, z / 9);

      const patch = 0.5 + 0.5 * Math.sin(x * 0.031 + Math.cos(z * 0.027) * 1.7);
      const fine = 0.5 + 0.5 * Math.sin(x * 0.21 + z * 0.17);
      const smooth = (a: number, b: number, v: number) => {
        const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };

      if (y < 0.04) {
        const tWet = smooth(-0.18, 0.04, y);
        c.copy(bed).lerp(wet, tWet);
      } else if (x < DYKE_X - 6) {
        // Smooth transition from wet brine-soaked mud to pale polygonal salt crust.
        const tSalt = smooth(0.18, 0.62, y);
        const drySalt = new THREE.Color().copy(salt).lerp(sediment, 0.25 + 0.35 * patch);
        c.copy(wet).lerp(drySalt, tSalt);
      } else {
        c.copy(townDust);
        if (streetDistance(x, z) < 0.6) c.lerp(street, 0.7);
        else if (patch > 0.72) c.lerp(deadGrass, 0.16 * (patch - 0.72) * 3.5);
      }

      c.multiplyScalar(0.9 + 0.12 * patch + 0.05 * fine);
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * size) / n;
      const z = z0 + ((j + 0.5) * size) / n;
      if (outer && x > -1024 && x < 1024 && z > -1024 && z < 1024) continue;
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

/** Packed-earth street ribbons, laid just above the graded ground. */
export function streetRibbonGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const r of STREETS) {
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
        pos.push(lx, groundHeight(lx, lz) + 0.035, lz);
        pos.push(rx, groundHeight(rx, rz) + 0.035, rz);
        uvs.push(0, t * (len / 7), 1, t * (len / 7));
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

/** Scale box UVs so textured finishes repeat at a fixed world density. */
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

export type VillaFinishTextureKind =
  | "salt"
  | "sediment"
  | "masonry"
  | "brick"
  | "concrete"
  | "plaster"
  | "timber"
  | "rust"
  | "tile"
  | "floorTile"
  | "interior"
  | "iron";

const textureCache = new Map<VillaFinishTextureKind, THREE.CanvasTexture>();

function makeTexture(kind: VillaFinishTextureKind): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle =
    kind === "salt"
      ? "#ded8c8"
      : kind === "brick"
        ? "#b08a72"
        : kind === "rust"
          ? "#8a6a52"
          : kind === "tile"
            ? "#8d6c58"
            : kind === "floorTile"
              ? "#cdc7b6"
              : kind === "interior"
                ? "#c2b9a5"
                : kind === "iron"
                  ? "#3c3a35"
                  : "#d6d1c6";
  ctx.fillRect(0, 0, size, size);

  let seed = 4321;
  for (const ch of kind) seed = ((seed * 31 + ch.charCodeAt(0)) >>> 0) || 1;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (kind === "salt") {
    // Pale polygonal crust: thin darker crack lines and mineral bloom.
    ctx.strokeStyle = "rgba(120, 112, 96, 0.30)";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 90; i++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 120;
        y += (rand() - 0.5) * 120;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 18 + rand() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,250,0.16)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (kind === "sediment") {
    for (let i = 0; i < 220; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 34;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rand() < 0.5 ? "rgba(120,108,88,0.10)" : "rgba(232,224,206,0.12)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  // Common weather blotches and mineral grain.
  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 26 + rand() * 92;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() < 0.6;
    g.addColorStop(0, dark ? "rgba(86,80,68,0.10)" : "rgba(255,252,244,0.10)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.1;
    const shade = 120 + Math.floor(rand() * 105);
    ctx.fillStyle = `rgba(${shade},${shade - 5},${shade - 12},${0.07 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (kind === "masonry") {
    ctx.strokeStyle = "rgba(64,54,42,0.52)";
    ctx.lineWidth = 3;
    for (let y = 0; y <= size; y += 78) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    let row = 0;
    for (let y = 0; y < size; y += 78, row++) {
      const off = row % 2 === 0 ? 0 : 78;
      for (let x = off; x <= size; x += 156) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 78);
        ctx.stroke();
      }
    }
    // Salt bloom in the joints and rising damp.
    ctx.fillStyle = "rgba(246,242,230,0.34)";
    for (let i = 0; i < 70; i++) {
      ctx.fillRect(rand() * size, rand() * size, 20 + rand() * 110, 3 + rand() * 14);
    }
    // Patches of render that fell away and left the brickwork exposed.
    for (let i = 0; i < 9; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 26 + rand() * 70;
      const h = 18 + rand() * 50;
      ctx.fillStyle = "rgba(150,112,88,0.45)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + rand() * 8);
      ctx.lineTo(x + w - rand() * 12, y + h);
      ctx.lineTo(x + rand() * 10, y + h - rand() * 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "brick") {
    ctx.strokeStyle = "rgba(60,44,34,0.24)";
    ctx.lineWidth = 2;
    for (let y = 0; y <= size; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    let row = 0;
    for (let y = 0; y < size; y += 34, row++) {
      const off = row % 2 === 0 ? 0 : 44;
      for (let x = off; x <= size; x += 88) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 34);
        ctx.stroke();
      }
    }
  } else if (kind === "concrete") {
    ctx.strokeStyle = "rgba(52,54,52,0.24)";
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
  } else if (kind === "plaster") {
    ctx.strokeStyle = "rgba(80,76,68,0.20)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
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
    for (let x = 0; x < size; x += 72) {
      ctx.fillStyle = rand() < 0.5 ? "rgba(60,44,30,0.12)" : "rgba(255,240,214,0.08)";
      ctx.fillRect(x, 0, 72, size);
      ctx.fillStyle = "rgba(30,20,12,0.5)";
      ctx.fillRect(x, 0, 3, size);
    }
  } else if (kind === "tile") {
    // Barrel-tile roof: overlapping courses with a salt-bleached top edge.
    for (let y = 0; y < size; y += 26) {
      ctx.fillStyle = "rgba(40,26,18,0.28)";
      ctx.fillRect(0, y + 20, size, 6);
      for (let x = 0; x < size; x += 26) {
        const g = ctx.createLinearGradient(x, 0, x + 26, 0);
        g.addColorStop(0, "rgba(30,20,14,0.30)");
        g.addColorStop(0.45, "rgba(255,238,214,0.10)");
        g.addColorStop(1, "rgba(30,20,14,0.26)");
        ctx.fillStyle = g;
        ctx.fillRect(x, y, 26, 24);
      }
    }
    for (let i = 0; i < 90; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = `rgba(${130 + Math.floor(rand() * 60)},${110 + Math.floor(rand() * 50)},${96 + Math.floor(rand() * 40)},${0.1 + rand() * 0.2})`;
      ctx.fillRect(x, y, 6 + rand() * 22, 3 + rand() * 9);
    }
  } else if (kind === "floorTile") {
    // Stoneware 'baldosa calcárea': large squares with a thin line motif.
    const cell = 128;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const shade = 198 + Math.floor(rand() * 22);
        ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 18})`;
        ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        ctx.strokeStyle = "rgba(96,82,64,0.28)";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 10, y + 10, cell - 20, cell - 20);
        ctx.strokeRect(x + 26, y + 26, cell - 52, cell - 52);
      }
    }
    // Cracks from the salt and the fire.
    ctx.strokeStyle = "rgba(60,50,38,0.4)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 22; i++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 90;
        y += (rand() - 0.5) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (kind === "interior") {
    // Interior plaster with rising damp and salt bloom at the base.
    const g = ctx.createLinearGradient(0, size, 0, 0);
    g.addColorStop(0, "rgba(120,104,84,0.30)");
    g.addColorStop(0.45, "rgba(160,146,122,0.14)");
    g.addColorStop(1, "rgba(255,250,236,0.08)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) {
      const x = rand() * size;
      const y = size - Math.pow(rand(), 2) * size * 0.7;
      const r = 20 + rand() * 70;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, "rgba(246,242,230,0.22)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (kind === "iron") {
    for (let i = 0; i < 140; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 3 + rand() * 18;
      ctx.fillStyle = `rgba(${90 + Math.floor(rand() * 70)},${48 + Math.floor(rand() * 34)},${26 + Math.floor(rand() * 22)},${0.1 + rand() * 0.26})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "rust") {
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 22;
      ctx.fillStyle = `rgba(${96 + Math.floor(rand() * 60)},${52 + Math.floor(rand() * 30)},${30 + Math.floor(rand() * 20)},${0.08 + rand() * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function villaFinishTexture(kind: VillaFinishTextureKind): THREE.CanvasTexture {
  const cached = textureCache.get(kind);
  if (cached) return cached;
  const tex = makeTexture(kind);
  textureCache.set(kind, tex);
  return tex;
}

/** Ground texture: pale cracked salt and dry sediment over the whole town. */
export function villaGroundTexture(): THREE.CanvasTexture {
  return villaFinishTexture("salt");
}

/** Building counts for diagnostics and docs. */
export const VILLA_BUILDING_COUNT = BUILDINGS.length;
