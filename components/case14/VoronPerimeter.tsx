"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { VoronMaterials } from "./voronMaterials";
import { VoronBoxes, VoronInstances, B, InstanceTransform } from "./VoronBatched";
import {
  VORON_BUILDINGS,
  VORON_FENCE_LINES,
  VORON_GATE,
  VORON_SERVICE_GATE,
  VORON_SUBSTATION_GATE,
  levelWindows,
  rectX1,
  rectZ1,
  voronTerrainHeight,
} from "./voronLayout";

/**
 * VORON-2 site perimeter and checkpoint.
 *
 * The fence is generated from one station map shared by every run, so a corner
 * always has exactly one post with rails, curbs, mesh and barbed wire meeting on
 * it. Runs terminate on the gate pylons, the gatehouse walls and the array
 * reservation fence — never in open air.
 */

type RunSpec = { x0: number; z0: number; x1: number; z1: number };

const SITE_CENTRE = { x: 35, z: 20 };
const STATION_SPACING = 2.6;
const POST_BOTTOM = 0.28;
const POST_TOP = 3.45;
const WIRE_HEIGHTS = [3.55, 3.69, 3.83];
const WIRE_OFFSETS = [0.2, 0.34, 0.48];

interface FenceGeometry {
  curbs: B[];
  foundations: B[];
  caps: B[];
  posts: B[];
  rails: B[];
  steel: B[];
  concrete: B[];
  hazard: B[];
  white: B[];
  glass: B[];
  lamps: B[];
  bulbs: B[];
  timber: B[];
  paper: B[];
  backing: B[];
  shutters: B[];
  stiles: B[];
  panels: InstanceTransform[];
  arms: InstanceTransform[];
  braces: InstanceTransform[];
  wires: InstanceTransform[];
  barbs: InstanceTransform[];
  gateTubes: InstanceTransform[];

  gateSign: THREE.Texture | null;
  serviceGateSign: THREE.Texture | null;
  wicketSign: THREE.Texture | null;
  substationGateSign: THREE.Texture | null;
}

function signTexture(title: string, sub: string, bg = "#d6d2c2", ink = "#243027"): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#35513f";
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 232, 512, 24);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText(title, 256, 116);
  ctx.font = "21px monospace";
  ctx.fillText(sub, 256, 162);
  ctx.strokeStyle = "rgba(60,70,58,0.55)";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const upY = new THREE.Vector3(0, 1, 0);
const quatFor = (v: THREE.Vector3) => {
  const q = new THREE.Quaternion().setFromUnitVectors(upY, v.clone().normalize());
  return [q.x, q.y, q.z, q.w] as [number, number, number, number];
};

function buildFence(): FenceGeometry {
  const out: FenceGeometry = {
    curbs: [], foundations: [], caps: [], posts: [], rails: [], steel: [], concrete: [],
    hazard: [], white: [], glass: [], lamps: [], bulbs: [], timber: [], paper: [], backing: [], shutters: [], stiles: [],
    panels: [], arms: [], braces: [], wires: [], barbs: [], gateTubes: [],
    gateSign: null, serviceGateSign: null, wicketSign: null, substationGateSign: null,
  };

  type Station = { x: number; z: number; dirs: Set<number>; corners: number };
  const stations = new Map<string, Station>();
  const key = (x: number, z: number) => `${x.toFixed(2)}:${z.toFixed(2)}`;

  const addStation = (x: number, z: number, ry: number, isEnd: boolean) => {
    const k = key(x, z);
    let s = stations.get(k);
    if (!s) {
      s = { x, z, dirs: new Set(), corners: 0 };
      stations.set(k, s);
    }
    s.dirs.add(ry);
    if (isEnd) s.corners += 1;
  };

  for (const run of VORON_FENCE_LINES) {
    const { x0, z0, x1, z1 } = run;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    const ux = dx / len;
    const uz = dz / len;
    const ry = -Math.atan2(dz, dx);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;

    // Outward normal, away from the site centre.
    let nx = -uz;
    let nz = ux;
    if ((mx - SITE_CENTRE.x) * nx + (mz - SITE_CENTRE.z) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }

    const count = Math.max(1, Math.round(len / STATION_SPACING));
    const seg = len / count;
    // This tiny return on the gatehouse side is not a real fence bay; its
    // three short arcs read as stray wire in the approach view.
    const skipWire = (
      (Math.abs(x0 - 5.2) < 0.01 && Math.abs(x1 - 6.0) < 0.01) ||
      (Math.abs(x0 - 7.4) < 0.01 && Math.abs(x1 - 7.72) < 0.01)
    );
    // The west vehicle-gate run terminates on the pylon face at x = -5.2.
    // Let its strands run slightly into the pylon so the attachment is visible.
    const attachesToWestVehiclePylon = Math.abs(x1 + 5.2) < 0.01 && Math.abs(z0 - 224) < 0.01;

    // Sectioned concrete grade beam beneath the fence, following terrain elevation
    // with 2cm expansion joints between bays.
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      const groundY = Math.min(0, voronTerrainHeight(sx, sz));
      const plinthH = 0.28 - groundY;
      out.curbs.push([sx, groundY + plinthH / 2, sz, Math.max(0.2, seg - 0.02), plinthH, 0.34, 0, ry, 0]);
    }

    // Steel tension rails: bottom, waist and top.
    out.rails.push([mx, 0.28, mz, len + 0.26, 0.055, 0.055, 0, ry, 0]);
    out.rails.push([mx, 1.82, mz, len + 0.26, 0.036, 0.036, 0, ry, 0]);
    out.rails.push([mx, 3.32, mz, len + 0.26, 0.07, 0.07, 0, ry, 0]);

    // Three fine rusted strands, segmented into short catenary-like spans.
    // The inset ends terminate on the posts instead of overhanging them.
    for (let k = 0; k < 3 && !skipWire; k++) {
      const off = WIRE_OFFSETS[k];
      // The short left return must land on both post arms; longer runs keep a
      // small inset so a strand never hangs past a post.
      const inset = attachesToWestVehiclePylon ? -0.08 : len < 1.5 ? 0 : 0.12;
      const segmentCount = Math.max(4, Math.ceil(len / 2.4));
      for (let segment = 0; segment < segmentCount; segment++) {
        const a = inset + (len - inset * 2) * segment / segmentCount;
        const b = inset + (len - inset * 2) * (segment + 1) / segmentCount;
        const ta = (a - inset) / (len - inset * 2);
        const tb = (b - inset) / (len - inset * 2);
        const ya = WIRE_HEIGHTS[k] - Math.sin(ta * Math.PI) * 0.065;
        const yb = WIRE_HEIGHTS[k] - Math.sin(tb * Math.PI) * 0.065;
        const start = new THREE.Vector3(x0 + ux * a + nx * off, ya, z0 + uz * a + nz * off);
        const end = new THREE.Vector3(x0 + ux * b + nx * off, yb, z0 + uz * b + nz * off);
        const direction = end.clone().sub(start);
        out.wires.push({
          p: start.clone().add(end).multiplyScalar(0.5).toArray() as [number, number, number],
          q: quatFor(direction),
          s: [0.0035, direction.length(), 0.0035],
        });
      }
    }

    for (let i = 0; i <= count; i++) {
      const t = i / count;
      addStation(x0 + dx * t, z0 + dz * t, ry, i === 0 || i === count);
    }

    // Mesh panels sit inside the posts, never overlapping the posts themselves.
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      out.panels.push({
        p: [x0 + dx * t, 1.80, z0 + dz * t],
        r: [0, ry, 0],
        // Panels overlap the posts slightly so a corner can never show a slit.
        s: [Math.max(0.2, seg + 0.04), 3.06, 1],
      });
      // Short paired points are wound onto each strand rather than represented
      // by large faceted spikes. Each pair crosses the strand at the tie point.
      for (let k = 0; k < 3 && !skipWire; k++) {
        const off = WIRE_OFFSETS[k];
        for (let d = 0.22; d < seg - 0.08; d += 0.36) {
          const px = x0 + ux * (seg * i + d) + nx * off;
          const pz = z0 + uz * (seg * i + d) + nz * off;
          for (const side of [-1, 1]) out.barbs.push({
            p: [px + ux * side * 0.009, WIRE_HEIGHTS[k], pz + uz * side * 0.009],
            q: quatFor(new THREE.Vector3(nx * side * 0.7, 0.72, nz * side * 0.7)),
            s: [0.003, 0.072, 0.003],
          });
        }
      }
    }
  }

  // One post per station, so no corner is built twice or left with a gap.
  let postIndex = 0;
  for (const s of stations.values()) {
    const isCorner = s.dirs.size > 1 || s.corners > 1;
    const ry = [...s.dirs][0];

    out.foundations.push([s.x, 0.16, s.z, 0.44, 0.32, 0.44, 0, ry, 0]);
    out.concrete.push([s.x, 0.3, s.z, 0.26, 0.12, 0.26, 0, ry, 0]);

    const web = isCorner ? 0.16 : 0.12;
    out.posts.push([s.x, (POST_BOTTOM + POST_TOP) / 2, s.z, web, POST_TOP - POST_BOTTOM, 0.055, 0, ry, 0]);
    // Flange plates give the post an I-section silhouette from every side.
    const flangeOffset = 0.05;
    const fx = -Math.sin(ry) * flangeOffset;
    const fz = -Math.cos(ry) * flangeOffset;
    out.posts.push([s.x + fx, (POST_BOTTOM + POST_TOP) / 2, s.z + fz, 0.2, POST_TOP - POST_BOTTOM, 0.024, 0, ry, 0]);
    out.posts.push([s.x - fx, (POST_BOTTOM + POST_TOP) / 2, s.z - fz, 0.2, POST_TOP - POST_BOTTOM, 0.024, 0, ry, 0]);
    if (isCorner) {
      const ox = Math.cos(ry) * flangeOffset;
      const oz = -Math.sin(ry) * flangeOffset;
      out.posts.push([s.x + ox, (POST_BOTTOM + POST_TOP) / 2, s.z + oz, 0.2, POST_TOP - POST_BOTTOM, 0.024, 0, ry, 0]);
      out.posts.push([s.x - ox, (POST_BOTTOM + POST_TOP) / 2, s.z - oz, 0.2, POST_TOP - POST_BOTTOM, 0.024, 0, ry, 0]);
    }
    out.caps.push([s.x, POST_TOP + 0.04, s.z, isCorner ? 0.32 : 0.24, 0.07, isCorner ? 0.32 : 0.24, 0, ry, 0]);

    // 45° outrigger arm holding the three strands.
    let outX = 0;
    let outZ = 0;
    for (const dir of s.dirs) {
      const dnx = Math.cos(dir);
      const dnz = -Math.sin(dir);
      // rotate the run direction by +90° for a consistent lateral axis, then
      // choose the side away from the site centre.
      let cx = -dnz;
      let cz = dnx;
      if ((s.x - SITE_CENTRE.x) * cx + (s.z - SITE_CENTRE.z) * cz < 0) {
        cx = -cx;
        cz = -cz;
      }
      outX += cx;
      outZ += cz;
    }
    const nLen = Math.hypot(outX, outZ) || 1;
    const armVec = new THREE.Vector3(outX / nLen, 1, outZ / nLen);
    const armCentre = new THREE.Vector3(
      s.x + (outX / nLen) * 0.25, POST_TOP + 0.24, s.z + (outZ / nLen) * 0.25,
    );
    out.arms.push({
      p: [armCentre.x, armCentre.y, armCentre.z],
      q: quatFor(armVec),
      s: [0.05, 0.74, 0.05],
    });

    // Occasional diagonal brace down to a concrete deadman on the inside.
    if (isCorner || postIndex % 5 === 0) {
      const bx = -outX / nLen;
      const bz = -outZ / nLen;
      const length = Math.hypot(1.05, POST_TOP - 0.35);
      const braceDir = new THREE.Vector3(bx * 1.05, POST_TOP - 0.35, bz * 1.05);
      out.braces.push({
        p: [s.x + bx * 0.52, (POST_TOP + 0.35) / 2, s.z + bz * 0.52],
        q: quatFor(braceDir),
        s: [0.048, length, 0.048],
      });
      out.foundations.push([s.x + bx * 1.02, 0.14, s.z + bz * 1.02, 0.36, 0.28, 0.36]);
    }
    postIndex++;
  }

  return out;
}

function buildGatehouseExterior(g: FenceGeometry) {
  const b = VORON_BUILDINGS.find((x) => x.id === "guard-g0");
  if (!b) return;
  const west = 8;
  const south = rectZ1(b.rect);
  const east = rectX1(b.rect);
  const north = 214;
  const doorX = 13.6;
  const doorZ = 219;

  // Taller door surrounds (2.65m clear opening) with recessed frames and lintels.
  for (const x of [doorX - 0.84, doorX + 0.84]) {
    g.concrete.push([x, 1.48, south + 0.04, 0.22, 2.96, 0.12]);
  }
  g.concrete.push([doorX, 2.92, south + 0.04, 1.9, 0.22, 0.14]);
  for (const z of [doorZ - 0.74, doorZ + 0.74]) {
    g.concrete.push([west - 0.04, 1.48, z, 0.12, 2.96, 0.22]);
  }
  g.concrete.push([west - 0.04, 2.92, doorZ, 0.14, 0.22, 1.7]);

  // Projecting stone sills under every window on both elevations.
  for (const w of levelWindows(b, b.levels[0], 0)) {
    if (w.axis === "x" && Math.abs(w.fixed - south) < 0.1) {
      g.concrete.push([w.at, w.sillY - 0.045, south + 0.08, w.width + 0.24, 0.11, 0.2]);
    }
    if (w.axis === "z" && Math.abs(w.fixed - west) < 0.1) {
      g.concrete.push([west - 0.08, w.sillY - 0.045, w.at, 0.2, 0.11, w.width + 0.24]);
    }
  }

  // Entrance canopy over the wicket and west door, raised to clear the taller doorway.
  g.concrete.push([6.05, 3.3, 219.2, 2.5, 0.14, 4.2]);
  g.steel.push([4.85, 3.36, 219.2, 0.12, 0.24, 4.28]);
  for (const z of [217.1, 221.3]) {
    g.steel.push([5.5, 1.68, z, 0.12, 3.16, 0.12]);
    g.steel.push([5.5, 0.12, z, 0.3, 0.22, 0.3]);
    g.braces.push({
      p: [5.75, 2.78, z],
      q: quatFor(new THREE.Vector3(0.55, 0.95, 0)),
      s: [0.045, 1.2, 0.045],
    });
  }
  // Underside strip lights.
  for (const z of [218.2, 220.4]) {
    g.steel.push([6.1, 3.18, z, 1.4, 0.06, 0.14]);
    g.bulbs.push([6.1, 3.13, z, 1.2, 0.03, 0.08]);
  }

  // South entrance canopy, raised cleanly above the 2.65m doorway.
  g.concrete.push([doorX, 3.24, south + 0.68, 3.2, 0.14, 1.52]);
  g.steel.push([doorX, 3.32, south + 1.42, 3.24, 0.18, 0.08]);
  g.concrete.push([doorX, 3.18, south + 0.66, 3.16, 0.09, 1.38]);

  // Door steps, thresholds and handrails.
  for (let i = 0; i < 2; i++) {
    g.concrete.push([doorX, 0.09 + i * 0.14, south + 1.0 - i * 0.32, 2.1 - i * 0.15, 0.14, 0.5]);
  }
  g.steel.push([doorX, 1.02, south + 0.32, 0.05, 0.05, 0.6]);
  // Landing outside the west door, sitting proud of the wall face.
  g.concrete.push([west - 0.45, 0.09, doorZ, 1.0, 0.18, 1.5]);
  g.concrete.push([west - 0.4, 0.03, doorZ, 0.8, 0.06, 1.2]);

  // Refined recessed window casements & slim security bars seated inside the reveal
  // (no primitive backing, shutters, or protruding plywood boards).
  const win = levelWindows(b, b.levels[0], 0);
  for (const w of win) {
    const h = w.headY - w.sillY;
    const cy = (w.sillY + w.headY) / 2;
    if (w.axis === "x" && Math.abs(w.fixed - south) < 0.1) {
      const z = south + 0.04;
      for (let i = 0; i < 5; i++) {
        g.steel.push([w.at - w.width / 2 + (w.width / 4) * i, cy, z, 0.022, h - 0.04, 0.022]);
      }
      for (const y of [w.sillY + h * 0.33, w.sillY + h * 0.67]) {
        g.steel.push([w.at, y, z, w.width, 0.024, 0.024]);
      }
    }
    if (w.axis === "z" && Math.abs(w.fixed - west) < 0.1) {
      const x = west - 0.04;
      for (let i = 0; i < 5; i++) {
        g.steel.push([x, cy, w.at - w.width / 2 + (w.width / 4) * i, 0.022, h - 0.04, 0.022]);
      }
      for (const y of [w.sillY + h * 0.33, w.sillY + h * 0.67]) {
        g.steel.push([x, y, w.at, 0.024, 0.024, w.width]);
      }
    }
  }

  // Refined hooded industrial wall lamps over both doors.
  const wallLamp = (x: number, y: number, z: number, dx: number, dz: number) => {
    g.steel.push([x - dx * 0.18, y + 0.28, z - dz * 0.18, 0.08, 0.08, 0.05]);
    g.steel.push([x + dx * 0.14, y + 0.28, z + dz * 0.14, dx !== 0 ? 0.42 : 0.035, 0.035, dz !== 0 ? 0.42 : 0.035]);
    g.steel.push([x + dx * 0.34, y + 0.19, z + dz * 0.34, 0.28, 0.055, 0.22]);
    g.bulbs.push([x + dx * 0.34, y + 0.15, z + dz * 0.34, 0.16, 0.025, 0.12]);
  };
  wallLamp(doorX + 1.4, 2.95, south + 0.24, 0, 1);
  wallLamp(west - 0.24, 2.95, doorZ - 0.95, -1, 0);

  // Noticeboard, muster board and a service bell push beside the south door.
  g.steel.push([17.1, 2.2, south + 0.16, 1.5, 1.0, 0.08]);
  g.paper.push([17.1, 2.2, south + 0.21, 1.36, 0.86, 0.02]);
  g.steel.push([17.1, 2.74, south + 0.2, 1.6, 0.06, 0.26]);
  g.white.push([11.6, 1.35, south + 0.16, 0.22, 0.3, 0.06]);

  // Downpipes at both south corners and the north-east corner.
  for (const [x, z] of [[west + 0.22, south - 0.16], [east - 0.22, south - 0.16], [east - 0.22, 214.4]] as const) {
    g.steel.push([x, 2.3, z, 0.11, 4.2, 0.11]);
    for (const y of [1.2, 3.3]) g.steel.push([x, y, z, 0.2, 0.06, 0.2]);
  }

  // Anti-ram bollards east of the entrance, on the approach apron.
  for (const x of [16.4, 18.0, 19.6]) {
    g.steel.push([x, 0.52, south + 1.15, 0.18, 0.9, 0.18]);
    g.steel.push([x, 1.0, south + 1.15, 0.24, 0.08, 0.24]);
    g.concrete.push([x, 0.08, south + 1.15, 0.4, 0.16, 0.4]);
  }

  // Keep the checkpoint roof clear. The old mast/vent/floodlight cluster was
  // not anchored to a plausible roof base and appeared as a floating cube.
}

function buildGates(g: FenceGeometry) {
  const gate = VORON_GATE;
  const z = gate.z;

  const rod = (a: [number, number, number], b: [number, number, number], radius: number) => {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    g.gateTubes.push({
      p: [start.x + direction.x / 2, start.y + direction.y / 2, start.z + direction.z / 2],
      q: quatFor(direction),
      s: [radius, direction.length(), radius],
    });
  };

  // Refined taller steel portal piers (5.05m) on stepped concrete bases,
  // giving large military vehicles ~4.85m clear height under the truss.
  for (const sx of [-1, 1]) {
    const x = sx * gate.pylonX;
    // Stepped concrete pier base
    g.concrete.push([x, 0.12, z, 0.76, 0.24, 0.76]);
    g.concrete.push([x, 0.30, z, 0.58, 0.12, 0.58]);
    // Structural steel H-column pier (web + front/back flanges)
    g.steel.push([x, 2.68, z, 0.26, 4.64, 0.036]);
    g.steel.push([x, 2.68, z + 0.16, 0.34, 4.64, 0.032]);
    g.steel.push([x, 2.68, z - 0.16, 0.34, 4.64, 0.032]);
    // Base gussets & top cap plate
    g.steel.push([x, 0.46, z, 0.42, 0.2, 0.42]);
    g.steel.push([x, 5.04, z, 0.44, 0.07, 0.44]);
    // Low safety bumper & top clearance beacon
    g.hazard.push([x, 0.85, z - 0.19, 0.32, 0.14, 0.02]);
    g.hazard.push([x, 5.14, z, 0.14, 0.12, 0.14]);
    // Hinge cheek plates aligned with the gate leaves
    g.steel.push([x - sx * 0.24, 1.6, z - 0.025, 0.06, 2.45, 0.22]);
  }

  // Engineered steel lattice portal truss (4.92m clear underside -> 5.36m top chord).
  const trussBot = 4.92;
  const trussTop = 5.36;
  g.steel.push([0, trussBot, z, 10.1, 0.085, 0.12]);
  g.steel.push([0, trussTop, z, 10.1, 0.085, 0.12]);
  for (let tx = -4.5; tx <= 4.55; tx += 1.125) {
    rod([tx, trussBot, z], [tx, trussTop, z], 0.022);
    if (tx < 4.0) {
      rod([tx, trussBot, z], [tx + 1.125, trussTop, z], 0.018);
    }
  }
  // Corner knee-braces tying truss into portal piers
  for (const sx of [-1, 1]) {
    rod([sx * gate.pylonX, 4.28, z], [sx * (gate.pylonX - 0.85), trussBot, z], 0.026);
  }
  // Slim hooded industrial overhead gate lamps (3 across span)
  for (const x of [-3, 0, 3]) {
    rod([x, trussBot, z], [x, 4.74, z], 0.018);
    g.steel.push([x, 4.73, z, 0.09, 0.065, 0.09]);
    g.steel.push([x, 4.67, z, 0.38, 0.045, 0.24]);
    g.bulbs.push([x, 4.635, z, 0.22, 0.022, 0.14]);
  }
  // Hanging clearance/stop board tucked neatly under the taller truss
  g.steel.push([-0.26, 4.72, z, 0.025, 0.38, 0.025]);
  g.steel.push([0.26, 4.72, z, 0.025, 0.38, 0.025]);
  g.hazard.push([0, 4.52, z + 0.02, 0.62, 0.4, 0.02]);
  g.white.push([0, 4.52, z + 0.035, 0.42, 0.1, 0.018]);

  // Two closed welded-tube leaves meet at a central locking stile.
  const leaf = (hingeX: number, direction: -1 | 1) => {
    const innerX = hingeX + direction * gate.leafWidth;
    const cx = (hingeX + innerX) / 2;
    const leafZ = z - 0.025;
    for (const y of [0.26, 1.60, 2.95]) {
      rod([hingeX, y, leafZ], [innerX, y, leafZ], y === 1.60 ? 0.026 : 0.04);
    }
    for (const x of [hingeX, innerX]) rod([x, 0.26, leafZ], [x, 2.95, leafZ], 0.043);
    rod([hingeX, 0.3, leafZ - 0.025], [innerX, 2.92, leafZ - 0.025], 0.024);
    for (let step = 1; step < 5; step++) {
      const x = hingeX + direction * gate.leafWidth * step / 5;
      rod([x, 0.3, leafZ], [x, 2.91, leafZ], 0.013);
    }
    g.panels.push({ p: [cx, 1.60, leafZ], r: [0, 0, 0], s: [gate.leafWidth - 0.09, 2.62, 1] });
    for (const y of [0.55, 1.60, 2.65]) {
      g.steel.push([hingeX - direction * 0.02, y, leafZ, 0.16, 0.16, 0.14]);
      g.steel.push([hingeX + direction * 0.12, y, leafZ, 0.22, 0.045, 0.045]);
    }
    // The latch and drop bolt sit on the meeting stiles.
    g.steel.push([innerX, 1.2, leafZ - 0.09, 0.16, 0.11, 0.13]);
    g.hazard.push([cx, 0.73, leafZ + 0.065, gate.leafWidth - 0.25, 0.12, 0.016]);
    for (let band = 0; band < 4; band++) {
      g.white.push([Math.min(hingeX, innerX) + 0.55 + band * 1.05, 0.73, leafZ + 0.077, 0.48, 0.122, 0.012]);
    }
  };
  leaf(-4.4, 1);
  leaf(4.4, -1);
  rod([-0.05, 1.35, z - 0.15], [0.05, 1.35, z - 0.15], 0.055);
  rod([0, 0.2, z - 0.13], [0, 1.15, z - 0.13], 0.025);

  // Wicket posts and lintel; the hinged leaf is rendered separately so it can open.
  for (const x of [gate.wicket[0], gate.wicket[1]]) {
    g.steel.push([x, 1.75, z, 0.14, 3.2, 0.14]);
    g.steel.push([x, 3.38, z, 0.22, 0.06, 0.22]);
    g.foundations.push([x, 0.14, z, 0.34, 0.28, 0.34]);
  }
  g.steel.push([(gate.wicket[0] + gate.wicket[1]) / 2, 3.28, z, gate.wicket[1] - gate.wicket[0] + 0.3, 0.08, 0.08]);
  // Continuous counterweighted boom ahead of the gate.
  const bz = z - 2.4;
  g.concrete.push([4.95, 0.1, bz, 0.8, 0.2, 0.8]);
  g.steel.push([4.95, 0.85, bz, 0.5, 1.3, 0.5]);
  g.steel.push([4.95, 1.55, bz, 0.62, 0.24, 0.6]);
  g.hazard.push([4.95, 1.32, bz + 0.26, 0.3, 0.6, 0.03]);
  g.steel.push([4.55, 1.2, bz, 0.6, 0.22, 0.26]);
  g.steel.push([0.05, 1.36, bz, 9.1, 0.14, 0.16]);
  g.hazard.push([0.05, 1.36, bz + 0.084, 9.08, 0.125, 0.012]);
  for (let i = 0; i < 8; i++) {
    g.white.push([-4.2 + i * 1.15, 1.36, bz + 0.094, 0.56, 0.126, 0.012]);
  }
  g.steel.push([-4.6, 1.1, bz, 0.2, 1.0, 0.2]);
  g.steel.push([-4.6, 1.55, bz, 0.4, 0.16, 0.3]);
  g.concrete.push([-4.6, 0.12, bz, 0.5, 0.24, 0.5]);

  // Road threshold plate and drainage across the vehicle opening.
  g.steel.push([0, 0.06, z, 8.8, 0.08, 0.5]);
  g.steel.push([0, 0.24, z + 0.32, 0.35, 0.08, 0.35]);
  for (let i = 0; i < 9; i++) {
    g.steel.push([-3.8 + i * 0.95, 0.09, z - 0.02, 0.16, 0.05, 0.5]);
  }

  // Service-gate posts and overhead sign frame. The leaves are separate so
  // they can swing open without leaving a visual or collision barrier.
  const sg = VORON_SERVICE_GATE;
  for (const x of [sg.x0, sg.x1]) {
    g.steel.push([x, 1.75, sg.z, 0.16, 3.3, 0.16]);
    g.foundations.push([x, 0.14, sg.z, 0.4, 0.28, 0.4]);
  }
  const scx = (sg.x0 + sg.x1) / 2;
  const sw = sg.x1 - sg.x0;
  g.steel.push([scx, 3.45, sg.z, sw + 0.18, 0.07, 0.07]);
}

export default function VoronPerimeter({ materials: m, wicketOpen = false, serviceGateOpen = true, substationGateOpen = true }: {
  materials: VoronMaterials; wicketOpen?: boolean; serviceGateOpen?: boolean; substationGateOpen?: boolean;
}) {
  const geo = useMemo(() => {
    const g = buildFence();
    buildGates(g);
    // G-0 is rendered as a dedicated refined shell. This perimeter pass owns
    // only the fence, gate leaves, and their hardware.
    g.gateSign = signTexture("ВОРОН-2", "ВОЙСКОВАЯ ЧАСТЬ 44121 · ПРОХОД ПО ПРОПУСКАМ");
    g.serviceGateSign = signTexture("ПОСТ 4", "ПРОЕЗД ПО ПРОПУСКАМ · СЛУЖЕБНЫЙ", "#cfc9b4");
    g.wicketSign = signTexture("ПРОХОД", "ПЕШИЙ ПОСТ", "#cfc9b4", "#1f2a22");
    // One consolidated substation compound gate across the front road gap.
    const ssg = VORON_SUBSTATION_GATE;
    for (const x of [ssg.x0, ssg.x1]) {
      g.steel.push([x, 1.75, ssg.z, 0.14, 3.3, 0.14]);
      g.foundations.push([x, 0.14, ssg.z, 0.4, 0.28, 0.4]);
    }
    g.steel.push([(ssg.x0 + ssg.x1) / 2, 3.5, ssg.z, ssg.x1 - ssg.x0 + 0.18, 0.07, 0.07]);
    g.serviceGateSign && (g.substationGateSign = signTexture("КВАРТА ВЫСОКОВОЛЬТНОГО ПРЕОБРАЗОВАНИЯ", "П-1 · 110 кВ · ВХОД", "#cfc9b4", "#1f2a22"));
    return g;
  }, []);

  const meshGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const boxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const tubeGeo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 10), []);
  const wireGeometry = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 6), []);

  // Perimeter mesh is a finer weave than the antenna reflector screens, so it
  // gets its own texture repeat instead of inheriting the array's coarse grid.
  const fenceMeshMaterial = useMemo(() => {
    const mat = m.wireScreen.clone();
    const finer = (t: THREE.Texture | null) => {
      if (!t) return null;
      const c = t.clone();
      c.needsUpdate = true;
      c.wrapS = THREE.RepeatWrapping;
      c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(2.6, 3.0);
      return c;
    };
    mat.map = finer(m.wireScreen.map);
    mat.alphaMap = finer(m.wireScreen.alphaMap);
    // Galvanised mesh is matte: without this the gate lamps blow the weave out.
    mat.color = new THREE.Color("#8b968f");
    mat.roughness = 0.66;
    mat.metalness = 0.32;
    return mat;
  }, [m]);

  // Aged, slightly retro-reflective safety strip materials (weathered Soviet signal
  // red & off-white with world-space grime/scuffing and restrained specular sheen).
  const { safetyRedMaterial, safetyWhiteMaterial } = useMemo(() => {
    const makeSafety = (baseHex: string, tag: string) => {
      const mat = new THREE.MeshStandardMaterial({
        name: `voron-safety-${tag}`,
        color: baseHex,
        roughness: 0.42,
        metalness: 0.16,
        envMapIntensity: 0.48,
      });
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = `
          varying vec3 vSafetyWorld;
          ${shader.vertexShader}
        `.replace(
          "#include <project_vertex>",
          `vec4 swPos = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            swPos = instanceMatrix * swPos;
          #endif
          swPos = modelMatrix * swPos;
          vSafetyWorld = swPos.xyz;
          #include <project_vertex>`,
        );
        shader.fragmentShader = `
          varying vec3 vSafetyWorld;
          float safetyHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float safetyNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(safetyHash(i), safetyHash(i + vec2(1.0, 0.0)), f.x),
                       mix(safetyHash(i + vec2(0.0, 1.0)), safetyHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          float safetyScuff = 0.0;
          ${shader.fragmentShader}
        `.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          {
            float n1 = safetyNoise(vSafetyWorld.xy * 5.2 + vSafetyWorld.zy * 3.7);
            float n2 = safetyNoise(vSafetyWorld.xz * 14.0 + vec2(4.1, -2.3));
            float grime = smoothstep(0.35, 0.85, n1 * 0.65 + n2 * 0.35);
            safetyScuff = smoothstep(0.58, 0.88, n2 * 0.6 + n1 * 0.4);
            diffuseColor.rgb *= mix(1.0, 0.66, grime * 0.55);
          }`,
        ).replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(0.34, 0.84, safetyScuff);`,
        );
      };
      mat.customProgramCacheKey = () => `voron-safety-strip-${tag}-v1`;
      return mat;
    };
    return {
      safetyRedMaterial: makeSafety("#8e2c22", "red"),
      safetyWhiteMaterial: makeSafety("#c4bfb2", "white"),
    };
  }, []);

  useEffect(() => {
    return () => {
      meshGeo.dispose();
      boxGeo.dispose();
      tubeGeo.dispose();
      wireGeometry.dispose();
      safetyRedMaterial.dispose();
      safetyWhiteMaterial.dispose();
      fenceMeshMaterial.map?.dispose();
      fenceMeshMaterial.alphaMap?.dispose();
      fenceMeshMaterial.dispose();
      geo.gateSign?.dispose();
      geo.serviceGateSign?.dispose();
      geo.wicketSign?.dispose();
    };
  }, [meshGeo, boxGeo, tubeGeo, wireGeometry, safetyRedMaterial, safetyWhiteMaterial, fenceMeshMaterial, geo]);

  return (
    <group name="voron-perimeter-and-checkpoint">
      <VoronBoxes name="perimeter-curbs" boxes={geo.curbs} material={m.crackedConcrete} castShadow receiveShadow />
      <VoronBoxes name="perimeter-footings" boxes={geo.foundations} material={m.crackedConcrete} receiveShadow />
      {/* Galvanised posts and rails weather from the ground up on an abandoned
          1989 site: oxidised metal on the whole fence framework. */}
      <VoronBoxes name="perimeter-posts" boxes={geo.posts} material={m.rustyMetal} castShadow receiveShadow />
      <VoronBoxes name="perimeter-post-caps" boxes={geo.caps} material={m.rustyMetal} castShadow />
      <VoronBoxes name="perimeter-tension-rails" boxes={geo.rails} material={m.rustyMetal} castShadow />
      {/* Hinge cheeks, brackets, plate straps and gate hardware: pressed plate. */}
      <VoronBoxes name="perimeter-steel-detail" boxes={geo.steel} material={m.metalPlate} />
      <VoronBoxes name="perimeter-concrete" boxes={geo.concrete} material={m.crackedConcrete} receiveShadow />
      <VoronBoxes name="perimeter-hazard-paint" boxes={geo.hazard} material={safetyRedMaterial} />
      <VoronBoxes name="perimeter-white-paint" boxes={geo.white} material={safetyWhiteMaterial} />
      <VoronBoxes name="perimeter-glass" boxes={geo.glass} material={m.glass} />
      <VoronBoxes name="perimeter-lamp-housings" boxes={geo.lamps} material={m.lamp} />
      <VoronBoxes name="perimeter-lamp-bulbs" boxes={geo.bulbs} material={m.lampWarm} />
      <VoronBoxes name="perimeter-timber" boxes={geo.timber} material={m.timber} />
      <VoronBoxes name="perimeter-notices" boxes={geo.paper} material={m.paper} />
      <VoronBoxes name="checkpoint-window-backing" boxes={geo.backing} material={m.concreteDark} />
      <VoronBoxes name="checkpoint-window-shutters" boxes={geo.shutters} material={m.metalPlate} />

      <VoronInstances
        name="perimeter-mesh"
        geometry={meshGeo}
        material={fenceMeshMaterial}
        transforms={geo.panels}
        castShadow
      />
      <VoronInstances
        name="perimeter-outriggers"
        geometry={boxGeo}
        material={m.rustyMetal}
        transforms={geo.arms}
      />
      <VoronInstances
        name="perimeter-braces"
        geometry={boxGeo}
        material={m.rustyMetal}
        transforms={geo.braces}
      />
      <VoronInstances
        name="checkpoint-welded-gate-tubes"
        geometry={tubeGeo}
        material={m.metalPlate}
        transforms={geo.gateTubes}
        castShadow
      />
      <VoronInstances
        name="perimeter-twisted-barbed-wire"
        geometry={wireGeometry}
        material={m.rustyMetal}
        transforms={geo.wires}
      />
      <VoronInstances
        name="perimeter-barb-spurs"
        geometry={wireGeometry}
        material={m.rustyMetal}
        transforms={geo.barbs}
      />

      {([-1, 1] as const).map((side) => {
        const hingeX = side < 0 ? VORON_SERVICE_GATE.x0 : VORON_SERVICE_GATE.x1;
        const direction = side < 0 ? 1 : -1;
        return (
          <group key={`array-service-leaf-${side}`} name="array-service-gate-leaf"
            position={[hingeX, 0, VORON_SERVICE_GATE.z]}
            rotation={[0, serviceGateOpen ? side * -Math.PI / 2 : 0, 0]}>
            {[0.28, 1.76, 3.24].map(y => (
              <mesh key={`rail-${y}`} position={[direction * 1.96, y, 0]} castShadow>
                <boxGeometry args={[3.88, 0.055, 0.065]} />
                <primitive object={m.metalPlate} attach="material" />
              </mesh>
            ))}
            {[0.08, 3.84].map(x => (
              <mesh key={`stile-${x}`} position={[direction * x, 1.76, 0]} castShadow>
                <boxGeometry args={[0.065, 2.98, 0.07]} />
                <primitive object={m.metalPlate} attach="material" />
              </mesh>
            ))}
            <mesh position={[direction * 1.96, 1.76, 0]} material={fenceMeshMaterial}>
              <planeGeometry args={[3.76, 2.92]} />
            </mesh>
            <mesh position={[direction * 1.96, 1.76, 0.015]} material={fenceMeshMaterial} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[3.76, 2.92]} />
            </mesh>
          </group>
        );
      })}

      <group name="checkpoint-pedestrian-wicket" position={[VORON_GATE.wicket[0], 0, VORON_GATE.z]} rotation={[0, wicketOpen ? Math.PI / 2 : 0, 0]}>
        {[0.32, 1.76, 3.18].map((y) =>
          <mesh key={`wicket-rail-${y}`} position={[0.7, y, 0]} castShadow>
            <boxGeometry args={[1.28, 0.055, 0.065]} />
            <primitive object={m.metalPlate} attach="material" />
          </mesh>
        )}
        {[0.06, 1.34].map((x) =>
          <mesh key={`wicket-stile-${x}`} position={[x, 1.75, 0]} castShadow>
            <boxGeometry args={[0.065, 2.92, 0.065]} />
            <primitive object={m.metalPlate} attach="material" />
          </mesh>
        )}
        <mesh position={[0.7, 1.75, 0]}>
          <planeGeometry args={[1.22, 2.84]} />
          <primitive object={fenceMeshMaterial} attach="material" />
        </mesh>
        <mesh position={[1.22, 1.17, 0.11]} castShadow>
          <boxGeometry args={[0.22, 0.16, 0.13]} />
          <primitive object={m.galvanized} attach="material" />
        </mesh>
      </group>

      {geo.gateSign && (
        <group name="checkpoint-signage">
          {/* Unit sign on the gatehouse south elevation, above the noticeboard. */}
          <mesh position={[17.0, 3.62, 224.36]} rotation={[0, 0, 0]}>
            <planeGeometry args={[2.5, 1.22]} />
            <meshStandardMaterial map={geo.gateSign} color="#8d887b" roughness={0.86} metalness={0.02} />
          </mesh>
          <mesh position={[17.0, 3.62, 224.33]}>
            <planeGeometry args={[2.75, 1.44]} />
            <primitive object={m.steelDark} attach="material" />
          </mesh>
          <mesh position={[(VORON_GATE.wicket[0] + VORON_GATE.wicket[1]) / 2, 1.95, 223.9]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.7, 0.32]} />
            <meshStandardMaterial map={geo.wicketSign} roughness={0.7} />
          </mesh>
          <mesh position={[(VORON_SERVICE_GATE.x0 + VORON_SERVICE_GATE.x1) / 2, 3.45, VORON_SERVICE_GATE.z]}>
            <planeGeometry args={[1.5, 0.75]} />
            <meshStandardMaterial map={geo.serviceGateSign} roughness={0.75} />
          </mesh>
          {([-1, 1] as const).map((side) => {
            const hingeX = side < 0 ? VORON_SUBSTATION_GATE.x0 : VORON_SUBSTATION_GATE.x1;
            const direction = side < 0 ? 1 : -1;
            const leafW = (VORON_SUBSTATION_GATE.x1 - VORON_SUBSTATION_GATE.x0) / 2 - 0.04;
            return (
              <group key={`substation-gate-leaf-${side}`} name="substation-gate-leaf"
                position={[hingeX, 0, VORON_SUBSTATION_GATE.z]}
                rotation={[0, substationGateOpen ? side * -Math.PI / 2 : 0, 0]}>
                {[0.28, 1.76, 3.24].map(y => (
                  <mesh key={`rail-${y}`} position={[direction * (leafW / 2), y, 0]} castShadow>
                    <boxGeometry args={[leafW, 0.055, 0.065]} />
                    <primitive object={m.metalPlate} attach="material" />
                  </mesh>
                ))}
                {[0.06, leafW - 0.06].map(x => (
                  <mesh key={`stile-${x}`} position={[direction * x, 1.76, 0]} castShadow>
                    <boxGeometry args={[0.065, 2.98, 0.07]} />
                    <primitive object={m.metalPlate} attach="material" />
                  </mesh>
                ))}
                <mesh position={[direction * (leafW / 2), 1.76, 0]} material={fenceMeshMaterial}>
                  <planeGeometry args={[Math.max(0.2, leafW - 0.12), 2.92]} />
                </mesh>
                <mesh position={[direction * (leafW / 2), 1.76, 0.015]} material={fenceMeshMaterial} rotation={[0, Math.PI, 0]}>
                  <planeGeometry args={[Math.max(0.2, leafW - 0.12), 2.92]} />
                </mesh>
              </group>
            );
          })}
          {geo.substationGateSign && (
            <mesh position={[(VORON_SUBSTATION_GATE.x0 + VORON_SUBSTATION_GATE.x1) / 2, 3.5, VORON_SUBSTATION_GATE.z]}>
              <planeGeometry args={[2.2, 1.0]} />
              <meshStandardMaterial map={geo.substationGateSign} roughness={0.78} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
