"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { VoronMaterials } from "./voronMaterials";
import { VoronBoxes, B } from "./VoronBatched";
import { buildReceiverExterior, buildReceiverHall } from "./VoronReceiverHall";
import { buildSignalHall } from "./VoronSignalHall";
import VoronGatehouseShell from "./VoronGatehouseShell";
import {
  VORON_BUILDINGS,
  VORON_RECEIVER_BAY_A_RACKS,
  VORON_STAIRS,
  BuildingSpec,
  LevelSpec,
  RoomSpec,
  exteriorWalls,
  interiorWalls,
  technicalHallInteriorWalls,
  levelWindows,
  rectX0,
  rectX1,
  rectZ0,
  rectZ1,
  StairSpec,
  stairFloorHeight,
  slabPieces,
  stairOpeningsAt,
  wallRun,
} from "./voronLayout";

export type Buckets = {
  finish: "brick" | "render" | "concrete" | "steel";
  exterior: B[];
  interior: B[];
  floor: B[];
  roof: B[];
  glass: B[];
  steel: B[];
  timber: B[];
  machine: B[];
  cloth: B[];
  paper: B[];
  white: B[];
  emissive: B[];
  tile: B[];
  lino: B[];
  concrete: B[];
  concreteDark: B[];
  gravel: B[];
  copper: B[];
};

export const emptyBuckets = (finish: Buckets["finish"]): Buckets => ({
  finish,
  exterior: [], interior: [], floor: [], roof: [], glass: [], steel: [], timber: [],
  machine: [], cloth: [], paper: [], white: [], emissive: [], tile: [], lino: [],
  concrete: [], concreteDark: [], gravel: [], copper: [],
});

const add = (arr: B[], x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) => {
  arr.push([x, y, z, w, h, d, rx, ry, rz]);
};

function cableHeadSignTexture(): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#d3d3cb";
  ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = "#334149";
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 752, 176);
  ctx.fillStyle = "#1b2930";
  ctx.textAlign = "center";
  ctx.font = "bold 59px Arial";
  ctx.fillText("КАБЕЛЬНЫЙ ВВОД  C-1", 384, 88);
  ctx.font = "32px Arial";
  ctx.fillText("АНТЕННЫЕ ФИДЕРЫ · ВХОД", 384, 143);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Solid wall boxes and glazing for one level of one building. */
function buildShell(b: BuildingSpec, lvl: LevelSpec, li: number, buckets: Buckets) {
  // R-1's ground envelope stops at the gallery slab; its upper envelope then
  // continues to the roof without doubling a wall across the upper windows.
  const outerLevel = b.id === "receiver-r1" && li === 0 ? { ...lvl, height: 6 } : lvl;
  for (const w of exteriorWalls(b, outerLevel, li)) add(buckets.exterior, w.x, w.y + w.h / 2, w.z, w.w, w.h, w.d);
  const partitions = b.id === "receiver-r1" || b.id === "signal-s1" || b.id === "cable-head-c1"
    ? technicalHallInteriorWalls(b, lvl) : interiorWalls(lvl);
  for (const w of partitions) {
    // The hall/annex spine is a masonry wall, with lighter partitions inside the annex.
    const material = b.id === "receiver-r1" &&
      ((w.w < w.d && Math.abs(w.x + 14) < .03) ||
       (w.w > w.d && Math.abs(w.z + 54) < .03))
      ? buckets.exterior : buckets.interior;
    add(material, w.x, w.y + w.h / 2, w.z, w.w, w.h, w.d);
  }

  for (const win of levelWindows(b, outerLevel, li)) {
    const h = win.headY - win.sillY;
    const cy = (win.headY + win.sillY) / 2;
    if (win.axis === "x") {
      add(buckets.glass, win.at, cy, win.fixed, win.width, h, 0.06);
      add(buckets.steel, win.at, win.headY, win.fixed, win.width + 0.1, 0.08, 0.16);
      add(buckets.steel, win.at, win.sillY, win.fixed, win.width + 0.2, 0.1, 0.24);
      add(buckets.steel, win.at, cy, win.fixed, 0.06, h, 0.1);
    } else {
      add(buckets.glass, win.fixed, cy, win.at, 0.06, h, win.width);
      add(buckets.steel, win.fixed, win.headY, win.at, 0.16, 0.08, win.width + 0.1);
      add(buckets.steel, win.fixed, win.sillY, win.at, 0.24, 0.1, win.width + 0.2);
      add(buckets.steel, win.fixed, cy, win.at, 0.1, h, 0.06);
    }
  }
}

export function floorMaterial(kind: RoomSpec["kind"]): keyof Buckets {
  switch (kind) {
    case "mess":
    case "kitchen":
    case "medical":
    case "decon":
    case "guard":
      return "tile";
    case "workshop":
    case "generator":
    case "switchgear":
    case "plant":
    case "store":
    case "supply":
      return "concrete";
    case "vault":
    case "recording":
    case "classified":
    case "investigation":
      return "concreteDark";
    case "club":
      return "timber";
    default:
      return "lino";
  }
}

/** Furniture and fitted equipment, keyed by room function. */
export function furnishRoom(room: RoomSpec, y: number, buckets: Buckets) {
  const x0 = rectX0(room.rect) + 0.7;
  const x1 = rectX1(room.rect) - 0.7;
  const z0 = rectZ0(room.rect) + 0.7;
  const z1 = rectZ1(room.rect) - 0.7;
  const w = Math.max(1, x1 - x0);
  const d = Math.max(1, z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const k = room.kind;
  const f = y + 0.05;

  const chair = (x: number, z: number, ry = 0) => {
    add(buckets.timber, x, f + 0.45, z, 0.45, 0.06, 0.45, 0, ry, 0);
    add(buckets.timber, x, f + 0.75, z - 0.2, 0.45, 0.5, 0.06, 0, ry, 0);
  };
  const desk = (x: number, z: number, dw: number, dd: number) => {
    add(buckets.timber, x, f + 0.74, z, dw, 0.07, dd);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(buckets.steel, x + sx * (dw / 2 - 0.1), f + 0.36, z + sz * (dd / 2 - 0.1), 0.06, 0.72, 0.06);
  };
  const rackRow = (zc: number, from: number, to: number, step: number) => {
    for (let x = from; x <= to; x += step) {
      add(buckets.machine, x, f + 1.0, zc, 0.92, 2.0, 0.72);
      add(buckets.steel, x, f + 2.06, zc, 1.02, 0.08, 0.8);
      add(buckets.emissive, x, f + 1.45, zc + 0.38, 0.5, 0.1, 0.03);
    }
    add(buckets.steel, (from + to) / 2, f + 2.6, zc, to - from + 1, 0.16, 0.5);
    add(buckets.steel, (from + to) / 2, f + 3.05, zc, to - from + 1, 0.12, 0.3);
  };

  switch (k) {
    case "receiver":
    case "rack": {
      const rows = Math.min(4, Math.max(1, Math.floor(d / 3.2)));
      for (let r = 0; r < rows; r++) {
        rackRow(z0 + 1.6 + r * ((d - 3) / Math.max(1, rows - 1) || 1), x0 + 1, x1 - 1, 1.55);
      }
      desk(cx, z1 - 1.2, Math.min(4, w * 0.6), 1.1);
      chair(cx - 0.8, z1 - 2.2);
      chair(cx + 0.8, z1 - 2.2);
      add(buckets.steel, cx, y + 3.4, z0 + 0.4, w * 0.9, 0.22, 0.5);
      break;
    }
    case "comms": {
      rackRow(z0 + 1.3, x0 + 0.6, Math.min(x1 - 0.6, x0 + 6), 1.2);
      desk(cx + 1, cz, Math.min(4.2, w * 0.6), 1.0);
      chair(cx + 1, cz + 1.1);
      // Telephone switchboard on the free wall.
      add(buckets.machine, x1 - 0.5, f + 1.0, cz, 0.5, 2.0, Math.min(3.4, d * 0.7));
      for (let i = 0; i < 12; i++) add(buckets.white, x1 - 0.72, f + 1.6 + (i % 6) * 0.12, cz - 1.4 + (i % 3) * 0.06, 0.03, 0.06, 0.06);
      break;
    }
    case "ops": {
      add(buckets.concrete, cx, y + 0.18, cz - 0.6, w * 0.86, 0.36, d * 0.62);
      // Wall-sized situation plot on the north wall.
      add(buckets.paper, cx, y + 2.3, z0 + 0.05, Math.min(w * 0.8, 16), 2.2, 0.05);
      add(buckets.steel, cx, y + 3.55, z0 + 0.12, Math.min(w * 0.82, 16.4), 0.12, 0.14);
      // Three console rows facing the plot.
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        const z = z1 - 2.2 - r * 3.0;
        for (let x = x0 + 1.2; x <= x1 - 1.2; x += 2.5) {
          add(buckets.machine, x, y + 0.55 + 0.36, z, 2.1, 0.7, 0.85);
          add(buckets.emissive, x, y + 1.02, z + 0.1, 0.6, 0.28, 0.04);
          chair(x, z + 1.1);
        }
      }
      add(buckets.steel, cx, y + 3.2, cz, 0.16, 0.16, 4.5);
      add(buckets.white, x1 - 1.4, y + 3.3, z1 - 1.4, 0.5, 0.5, 0.12);
      break;
    }
    case "map": {
      add(buckets.timber, cx, f + 0.82, cz, Math.min(5.4, w * 0.8), 0.1, Math.min(2.6, d * 0.6));
      add(buckets.paper, cx, f + 0.9, cz, Math.min(5.0, w * 0.74), 0.03, Math.min(2.2, d * 0.5));
      for (const sx of [-1.4, 1.4]) for (const sz of [-0.8, 0.8]) add(buckets.steel, cx + sx, f + 0.4, cz + sz, 0.09, 0.8, 0.09);
      chair(cx - 2.2, cz);
      chair(cx + 2.2, cz);
      add(buckets.timber, x1 - 0.5, f + 1.0, cz, 0.4, 2.0, Math.min(3.2, d * 0.7));
      break;
    }
    case "briefing": {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) chair(x0 + 1.4 + c * 1.5, z0 + 1.6 + r * 1.6);
      add(buckets.paper, cx, y + 1.8, z0 + 0.1, Math.min(w * 0.7, 5), 1.2, 0.05);
      break;
    }
    case "archive":
    case "vault": {
      const rows = Math.max(2, Math.floor(d / 2.4));
      for (let r = 0; r < rows; r++) {
        const z = z0 + 1.0 + r * 2.2;
        add(buckets.steel, cx, f + 1.2, z, w - 1.2, 2.2, 0.45);
        for (let x = x0 + 0.6; x < x1 - 0.6; x += 0.7) add(buckets.paper, x, f + 1.35, z + 0.05, 0.45, 0.5, 0.3);
      }
      break;
    }
    case "store":
    case "supply": {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const bw = 1.1;
        add(buckets.timber, x0 + 1 + c * 2.0, f + 0.5, z0 + 1 + r * 2.2, bw, 1.0, bw);
        add(buckets.timber, x0 + 1 + c * 2.0, f + 1.5, z0 + 1 + r * 2.2, 0.9, 0.6, 0.9);
      }
      add(buckets.steel, x1 - 0.4, f + 1.1, cz, 0.5, 2.2, d - 1.2);
      break;
    }
    case "barracks": {
      const bunks = Math.max(2, Math.floor(w / 2.4));
      for (let i = 0; i < bunks; i++) {
        const x = x0 + 1.1 + i * 2.3;
        for (const tier of [0.45, 1.25]) {
          add(buckets.steel, x, f + tier, z0 + 1.0, 1.0, 0.1, 2.0);
          add(buckets.cloth, x, f + tier + 0.12, z0 + 1.0, 0.94, 0.16, 1.9);
          add(buckets.white, x + 0.36, f + tier + 0.18, z0 + 0.4, 0.28, 0.1, 0.3);
        }
        add(buckets.steel, x, f + 1.3, z0 + 1.95, 0.08, 2.6, 0.08);
        add(buckets.steel, x, f + 1.3, z0 + 0.05, 0.08, 2.6, 0.08);
      }
      for (let i = 0; i < 3; i++) add(buckets.steel, x1 - 0.5, f + 0.9, z1 - 0.8 - i * 0.8, 0.45, 1.8, 0.6);
      desk(cx + w * 0.22, z1 - 1.6, 1.6, 0.9);
      break;
    }
    case "mess": {
      for (let r = 0; r < 3; r++) {
        const z = z0 + 1.4 + r * 2.6;
        add(buckets.timber, cx, f + 0.74, z, Math.min(w - 2, 8), 0.09, 1.1);
        for (const dz of [-0.85, 0.85]) add(buckets.timber, cx, f + 0.45, z + dz, Math.min(w - 2, 8), 0.08, 0.32);
        for (const sx of [-1, 1]) add(buckets.steel, cx + sx * (Math.min(w - 2, 8) / 2 - 0.4), f + 0.37, z, 0.08, 0.74, 0.08);
      }
      add(buckets.steel, x1 - 0.8, f + 0.5, cz, 1.2, 1.0, d - 2);
      for (let i = 0; i < 4; i++) add(buckets.machine, x1 - 0.8, f + 1.2, cz - 1.5 + i * 1.0, 0.9, 0.7, 0.7);
      break;
    }
    case "kitchen": {
      add(buckets.steel, cx, f + 0.45, z0 + 0.6, w - 1, 0.9, 0.7);
      add(buckets.machine, cx, f + 0.5, z1 - 0.7, w - 1, 1.0, 0.7);
      for (let i = 0; i < 4; i++) add(buckets.concreteDark, cx - 0.9 + i * 0.6, f + 1.02, z1 - 0.7, 0.36, 0.05, 0.36);
      add(buckets.steel, cx, y + 2.5, z1 - 0.6, w - 1.4, 0.6, 1.2);
      add(buckets.white, cx - 1.2, f + 0.55, z0 + 0.6, 0.9, 0.25, 0.6);
      break;
    }
    case "medical": {
      for (let i = 0; i < 2; i++) {
        const z = z0 + 1.6 + i * 2.2;
        add(buckets.steel, cx, f + 0.55, z, 0.95, 0.12, 2.0);
        add(buckets.white, cx, f + 0.64, z, 0.9, 0.12, 1.95);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(buckets.steel, cx + sx * 0.42, f + 0.28, z + sz * 0.9, 0.05, 0.55, 0.05);
      }
      add(buckets.white, x1 - 0.8, f + 0.9, cz, 0.6, 1.8, 1.4);
      add(buckets.steel, x0 + 0.8, f + 1.0, z0 + 1.0, 0.6, 2.0, 0.9);
      break;
    }
    case "workshop": {
      add(buckets.timber, cx - w * 0.15, f + 0.9, z0 + 1.0, Math.min(w * 0.7, 6), 0.12, 1.2);
      for (const sx of [-2, 2]) add(buckets.steel, cx + sx, f + 0.45, z0 + 1.0, 0.1, 0.9, 1.0);
      add(buckets.machine, cx + w * 0.2, f + 0.75, z1 - 2.0, 3.2, 1.5, 1.4);
      add(buckets.machine, cx - w * 0.24, f + 0.7, z1 - 2.0, 2.2, 1.4, 1.2);
      add(buckets.steel, cx, f + 1.9, z0 + 0.4, w - 2, 1.4, 0.12);
      add(buckets.concreteDark, cx, f + 0.01, cz + 1.2, 3.4, 0.06, 1.2);
      break;
    }
    case "generator": {
      for (let i = 0; i < 3; i++) {
        const x = x0 + 3.4 + i * (w - 6.8) / 2;
        add(buckets.concrete, x, f + 0.3, cz, 3.2, 0.6, 2.2);
        add(buckets.machine, x, f + 1.4, cz, 3.0, 1.6, 1.6);
        add(buckets.steel, x - 0.8, f + 2.3, cz, 0.5, 0.5, 0.5);
        add(buckets.steel, x - 0.8, f + 3.4, cz, 0.24, 2.2, 0.24);
        add(buckets.machine, x + 0.9, f + 2.35, cz, 0.7, 0.4, 0.5);
      }
      add(buckets.machine, x1 - 0.9, f + 0.9, z1 - 1.0, 0.7, 1.8, 2.4);
      break;
    }
    case "switchgear": {
      for (let x = x0 + 1; x <= x1 - 1; x += 1.6) {
        add(buckets.machine, x, f + 1.15, cz, 1.2, 2.3, 0.9);
        add(buckets.white, x, f + 1.5, cz + 0.47, 0.5, 0.18, 0.03);
        add(buckets.machine, x + 0.35, f + 1.15, cz + 0.5, 0.12, 0.5, 0.12);
      }
      for (const sz of [-1, 1]) add(buckets.steel, cx, y + 3.0, cz + sz * 1.6, w - 1.2, 0.16, 0.4);
      break;
    }
    case "plant": {
      for (let i = 0; i < 2; i++) {
        const x = x0 + 2.2 + i * (w - 4.4);
        add(buckets.machine, x, f + 1.2, cz, 1.8, 2.4, 1.8);
        add(buckets.steel, x, f + 2.6, cz, 0.9, 0.8, 0.9);
      }
      add(buckets.steel, cx, f + 2.7, z0 + 0.6, w - 1.4, 0.7, 0.7);
      for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.4) add(buckets.steel, x, f + 0.9, z1 - 0.8, 0.5, 1.8, 0.6);
      break;
    }
    case "control": {
      for (let x = x0 + 1; x < x1 - 0.5; x += 1.3) {
        add(buckets.machine, x, f + 1.05, cz, 0.9, 2.1, 0.65);
        add(buckets.emissive, x, f + 1.5, cz + 0.34, 0.4, 0.12, 0.02);
      }
      desk(cx, z1 - 1.0, Math.min(3.4, w * 0.7), 0.8);
      chair(cx, z1 - 1.9);
      break;
    }
    case "office": {
      desk(cx, cz, Math.min(2.2, w * 0.6), 1.0);
      chair(cx, cz + 1.1);
      add(buckets.steel, x1 - 0.6, f + 0.8, z0 + 1.0, 0.5, 1.6, 0.9);
      add(buckets.timber, x0 + 0.6, f + 1.2, z1 - 1.2, 0.6, 2.3, 1.2);
      add(buckets.cloth, cx, f + 0.03, cz + 0.4, Math.min(3.4, w * 0.7), 0.04, Math.min(2.4, d * 0.6));
      add(buckets.emissive, cx + 0.5, f + 0.86, cz - 0.2, 0.22, 0.3, 0.22);
      break;
    }
    case "lab": {
      for (let x = x0 + 1; x < x1 - 1; x += 2.2) {
        add(buckets.timber, x, f + 0.82, cz, 1.4, 0.1, 0.9);
        add(buckets.machine, x - 0.3, f + 1.0, cz, 0.45, 0.35, 0.4);
        add(buckets.machine, x + 0.3, f + 1.05, cz, 0.5, 0.45, 0.4);
      }
      add(buckets.steel, cx, f + 1.8, z0 + 0.45, w - 2, 0.5, 0.35);
      break;
    }
    case "cinema": {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < Math.min(8, Math.floor(w / 0.8)); c++) {
          add(buckets.timber, x0 + 0.8 + c * 0.8, f + 0.45, z0 + 1.6 + r * 1.3, 0.55, 0.1, 0.55);
          add(buckets.timber, x0 + 0.8 + c * 0.8, f + 0.8, z0 + 1.3 + r * 1.3, 0.55, 0.6, 0.1);
        }
      }
      add(buckets.timber, cx, f + 0.6, z1 - 1.4, w - 2, 1.2, 2.0);
      add(buckets.white, cx, y + 3.2, z1 - 0.35, w - 2, 2.6, 0.08);
      add(buckets.cloth, cx, y + 3.2, z1 - 0.5, w - 2, 2.6, 0.04);
      break;
    }
    case "club": {
      add(buckets.timber, cx, f + 0.85, cz, 2.6, 0.12, 1.4);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(buckets.timber, cx + sx * 1.15, f + 0.42, cz + sz * 0.6, 0.14, 0.84, 0.14);
      add(buckets.steel, x1 - 0.7, f + 0.55, cz, 0.6, 1.1, d - 1);
      for (let i = 0; i < 3; i++) chair(x0 + 1.4 + i * 1.2, z1 - 1.2);
      break;
    }
    case "guard": {
      desk(cx, cz - 0.4, Math.min(2.4, w * 0.7), 0.9);
      chair(cx, cz + 0.6);
      add(buckets.paper, x0 + 0.1, f + 1.6, cz, 0.06, 0.9, 1.4);
      add(buckets.steel, x1 - 0.4, f + 0.6, z0 + 0.6, 0.35, 1.2, 0.35);
      add(buckets.emissive, cx, y + 2.9, cz, 0.5, 0.08, 0.3);
      break;
    }
    case "vestibule": {
      add(buckets.timber, x1 - 1.2, f + 0.45, cz, 0.5, 0.1, 2.0);
      add(buckets.paper, x0 + 0.12, f + 1.7, cz, 0.05, 0.8, 1.2);
      add(buckets.cloth, cx, f + 0.02, cz, Math.min(2.6, w * 0.6), 0.03, Math.min(2.0, d * 0.6));
      add(buckets.emissive, cx, y + 2.85, cz, 0.6, 0.1, 0.3);
      break;
    }
    case "corridor": {
      add(buckets.steel, cx, y + 2.55, z0 + 0.35, w - 1, 0.14, 0.35);
      add(buckets.steel, cx, y + 2.85, z0 + 0.35, w - 1, 0.1, 0.25);
      for (let x = x0 + 2; x < x1 - 1; x += 4.5) add(buckets.emissive, x, y + 2.95, cz, 0.9, 0.08, 0.22);
      break;
    }
    case "stairs": {
      add(buckets.steel, cx, y + 2.4, z0 + 0.2, 0.6, 0.12, 0.2);
      break;
    }
    case "gallery": {
      add(buckets.machine, cx, f + 0.8, cz, 1.4, 0.1, 0.7);
      add(buckets.steel, cx, y + 1.05, z0 + 0.2, w - 0.6, 0.08, 0.08);
      break;
    }
    case "decon": {
      for (let i = 0; i < 3; i++) {
        add(buckets.tile, x0 + 0.9 + i * 1.4, f + 0.35, z1 - 0.5, 0.9, 0.12, 0.5);
        add(buckets.steel, x0 + 0.9 + i * 1.4, y + 2.6, z1 - 0.3, 0.16, 0.16, 0.3);
      }
      add(buckets.white, x0 + 0.5, f + 0.5, z0 + 0.6, 0.6, 0.2, 0.6);
      break;
    }
    case "investigation": {
      add(buckets.timber, cx, f + 0.8, cz, Math.min(3.2, w * 0.7), 0.1, 1.2);
      add(buckets.machine, cx - 0.6, f + 1.05, cz, 0.7, 0.4, 0.5);
      for (let i = 0; i < 6; i++) add(buckets.paper, cx - 1.2 + (i % 3) * 1.1, f + 0.9, cz - 0.3 + Math.floor(i / 3) * 0.6, 0.42, 0.02, 0.3);
      add(buckets.paper, cx, y + 1.9, z0 + 0.1, Math.min(w * 0.8, 4), 1.2, 0.04);
      chair(cx + 1.4, cz + 0.9);
      break;
    }
    case "recording":
    case "classified": {
      for (let r = 0; r < Math.max(2, Math.floor(d / 2.6)); r++) {
        const z = z0 + 1.2 + r * 2.5;
        add(buckets.machine, cx, f + 1.1, z, w - 1.6, 2.1, 0.7);
        for (let x = x0 + 0.8; x < x1 - 0.8; x += 0.9) add(buckets.white, x, f + 1.4, z + 0.3, 0.5, 0.4, 0.1);
      }
      add(buckets.steel, cx, f + 0.8, cz + 2.2, 2.4, 1.5, 0.8);
      break;
    }
    default:
      break;
  }
}

function buildStairs(stair: StairSpec, buckets: Buckets) {
  const x0 = Math.min(stair.rect[0], stair.rect[2]);
  const x1 = Math.max(stair.rect[0], stair.rect[2]);
  const z0 = Math.min(stair.rect[1], stair.rect[3]);
  const z1 = Math.max(stair.rect[1], stair.rect[3]);
  const alongZ = stair.axis === "z";
  const span = alongZ ? z1 - z0 : x1 - x0;
  const width = (alongZ ? x1 - x0 : z1 - z0) - 0.45;
  const riseTotal = Math.abs(stair.highY - stair.lowY);
  const lowLanding = stair.lowLanding ?? 0;
  const highLanding = stair.highLanding ?? 0;
  const flightSpan = span - lowLanding - highLanding;
  const steps = Math.max(6, Math.round(riseTotal / 0.26));
  const rise = riseTotal / steps;
  const run = flightSpan / steps;
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;
  const lowAtMin = stair.ascendToMax;
  const lowEnd = lowAtMin ? (alongZ ? z0 : x0) : (alongZ ? z1 : x1);
  const direction = lowAtMin ? 1 : -1;
  for (let i = 0; i < steps; i++) {
    const frac = (i + 0.5) / steps;
    const y = stair.lowY + riseTotal * frac;
    const pos = lowEnd + direction * (lowLanding + (i + 0.5) * run);
    if (alongZ) {
      add(buckets.concrete, midX, y - rise / 2, pos, width, rise, run + 0.02);
    } else {
      add(buckets.concrete, pos, y - rise / 2, midZ, run + 0.02, rise, width);
    }
    // A dark anti-slip nosing makes each tread legible in the flashlight.
    if (alongZ) add(buckets.steel, midX, y + rise / 2 + .012, pos + (lowAtMin ? -1 : 1) * run * .37, width - .12, .024, .055);
    else add(buckets.steel, pos + (lowAtMin ? -1 : 1) * run * .37, y + rise / 2 + .012, midZ, .055, .024, width - .12);
  }
  // The lower archive landing uses the B3 slab; the high landing bridges the
  // B2 slab opening and gives the side door a flat place to turn.
  if (highLanding > 0) {
    const pos = lowEnd + direction * (span - highLanding / 2);
    if (alongZ) add(buckets.concrete, midX, stair.highY - .11, pos, width, .22, highLanding + .02);
    else add(buckets.concrete, pos, stair.highY - .11, midZ, highLanding + .02, .22, width);
  }
  // Rails run along the two sides of the flight. Crosswise bars blocked the
  // route visually and made the stair read as a row of barriers.
  const segments = Math.ceil(steps / 4);
  const railDistances = [0];
  if (lowLanding > 0) railDistances.push(lowLanding);
  for (let i = 1; i <= segments; i++) railDistances.push(lowLanding + i * flightSpan / segments);
  if (highLanding > 0) railDistances.push(span);
  for (let i = 0; i < railDistances.length - 1; i++) {
    const from = railDistances[i];
    const to = railDistances[i + 1];
    const start = lowEnd + direction * from;
    const end = lowEnd + direction * to;
    const y0 = stairFloorHeight(stair, alongZ ? midX : start, alongZ ? start : midZ);
    const y1 = stairFloorHeight(stair, alongZ ? midX : end, alongZ ? end : midZ);
    const angle = Math.atan((y1 - y0) / (end - start));
    const length = Math.hypot(end - start, y1 - y0);
    for (const side of [-1, 1]) {
      // The archive stair is entered from the side at both landings. End the
      // wall-side rails before those openings so the turn is physically clear.
      if (stair.id === "sh10" &&
        ((side === -1 && to <= lowLanding + .001) ||
          (side === 1 && from >= span - highLanding - .001))) continue;
      if (alongZ) {
        const x = midX + side * (width / 2 - .12);
        add(buckets.steel, x, y0 + 1.05, start, .055, 1.05, .055);
        add(buckets.steel, x, (y0 + y1) / 2 + 1.05, (start + end) / 2, .075, .075, length, -angle);
        add(buckets.steel, x, (y0 + y1) / 2 + .58, (start + end) / 2, .05, .05, length, -angle);
      } else {
        const z = midZ + side * (width / 2 - .12);
        add(buckets.steel, start, y0 + 1.05, z, .055, 1.05, .055);
        add(buckets.steel, (start + end) / 2, (y0 + y1) / 2 + 1.05, z, length, .075, .075, 0, 0, angle);
      }
    }
  }
}

function buildReceiverDescent(buckets: Buckets) {
  // The north entrance opens onto a level vestibule before the central flight.
  // Edge rails guard the open shaft while leaving the 2 m approach clear.
  add(buckets.concrete, -46, .05, -99.05, 4.8, .2, 1.9);
  add(buckets.concreteDark, -45, 3.7, -90, 13.2, .24, 19.2);
  add(buckets.steel, -45, 3.34, -94.8, 10.4, .3, .48);
  add(buckets.steel, -45, 3.34, -85.3, 10.4, .3, .48);
  for (const x of [-48.2, -43.8]) {
    add(buckets.steel, x, .73, -89, .08, .08, 18);
    for (const z of [-98, -95, -92, -89, -86, -83, -80.5]) {
      add(buckets.steel, x, .43, z, .075, .86, .075);
    }
    add(buckets.concreteDark, x, .20, -89, .28, .4, 18);
  }
  // Cast-concrete jambs and an overhead lintel make the stair entrance legible
  // as a protected route rather than another receiver-room doorway.
  for (const x of [-47.25, -44.75]) {
    add(buckets.concreteDark, x, 1.35, -99.72, .24, 2.55, .38);
    add(buckets.steel, x, 1.45, -99.42, .07, 2.25, .08);
  }
  add(buckets.concreteDark, -46, 2.66, -99.72, 2.75, .32, .38);
  add(buckets.emissive, -46, 2.98, -98.25, 1.0, .12, .3);
  add(buckets.emissive, -45.9, 2.45, -95.6, .65, .11, .22);
  add(buckets.emissive, -45.9, 1.42, -91.6, .65, .11, .22);
  // A parked blast leaf sits outside the clear opening.
  add(buckets.steel, -48.45, 1.35, -99.55, .22, 2.45, 1.5);
  add(buckets.machine, -48.26, 1.28, -99.55, .08, .7, .5);
  // Surface-side breaker cabinets and a maintenance bench occupy the broad
  // side platforms; the central flight and receiver-bay doorway stay clear.
  for (const z of [-94.2, -91.9, -89.6]) {
    add(buckets.machine, -50.5, 1.2, z, .72, 2.15, 1.45);
    add(buckets.white, -50.1, 1.72, z, .045, .35, .65);
  }
  add(buckets.steel, -39.8, .62, -88.3, 1.05, .16, 4.2);
  for (const z of [-89.8, -86.8]) add(buckets.machine, -39.8, 1.14, z, .76, .88, .64);
}

function buildReceiverBayA(buckets: Buckets) {
  // Two wall-facing equipment banks leave a six-metre circulation spine. It
  // bends cleanly from the annex door at Z=-84 to the stair door at Z=-97.5.
  for (const rack of VORON_RECEIVER_BAY_A_RACKS) {
    add(buckets.machine, rack.x, 1.34, rack.z, 1.3, 2.38, 1.1);
    add(buckets.steel, rack.x, 2.53, rack.z, 1.35, .09, 1.13);
    add(buckets.emissive, rack.x + (rack.x < -30 ? .67 : -.67), 1.75, rack.z, .045, .16, .45);
    for (const y of [.63, 1.02, 1.42]) {
      add(buckets.white, rack.x + (rack.x < -30 ? .67 : -.67), y, rack.z, .055, .075, .62);
    }
  }
  add(buckets.steel, -30.3, 3.05, -89.8, .36, .14, 13.2);
  add(buckets.steel, -30.3, 2.8, -89.8, .22, .11, 13.2);
  for (const z of [-94, -90, -86]) add(buckets.emissive, -30.3, 3.1, z, .92, .1, .34);
  // Calibration benches occupy the far south wall, outside the east doorway.
  for (const x of [-34.5, -30, -25.5]) {
    add(buckets.steel, x, .83, -80.1, 2.3, .14, .85);
    add(buckets.machine, x, 1.18, -80.3, .66, .55, .48);
  }
}

function buildRoof(b: BuildingSpec, buckets: Buckets) {
  const x0 = rectX0(b.rect);
  const x1 = rectX1(b.rect);
  const z0 = rectZ0(b.rect);
  const z1 = rectZ1(b.rect);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  const top = b.levels[b.levels.length - 1];
  const eave = top.y + top.height;

  if (b.roof === "flat") {
    add(buckets.roof, cx, b.roofY, cz, w + 0.5, 0.28, d + 0.5);
    // The checkpoint already has a simple roof slab. The extra raised concrete
    // box used by larger service buildings overlaps its parapet and reads as
    // an unintentional black band in the flashlight view.
    if (b.id !== "guard-g0") {
      add(buckets.concrete, cx, b.roofY + 0.35, cz, w + 0.6, 0.5, d + 0.6);
    }
    // Parapet
    add(buckets.exterior, cx, b.roofY + 0.55, z0, w + .35, 0.95, 0.35);
    add(buckets.exterior, cx, b.roofY + 0.55, z1, w + .35, 0.95, 0.35);
    add(buckets.exterior, x0, b.roofY + 0.55, cz, 0.35, 0.95, d + .35);
    add(buckets.exterior, x1, b.roofY + 0.55, cz, 0.35, 0.95, d + .35);
    // The gatehouse roof stays clear. The generic plant/vent blocks read as a
    // floating black cube on this small checkpoint building, so only larger
    // service buildings receive them.
    if (b.id !== "guard-g0") {
      add(buckets.steel, cx + w * 0.24, b.roofY + 1.2, cz - d * 0.2, 1.6, 1.2, 1.6);
      add(buckets.concreteDark, cx - w * 0.26, b.roofY + 1.0, cz + d * 0.1, 1.1, 0.9, 1.1);
    }
  } else {
    const rise = Math.max(0.9, b.roofY - eave);
    const alongX = w >= d;
    const half = (alongX ? d : w) / 2;
    const angle = Math.atan2(rise, half);
    const slope = Math.hypot(half, rise);
    if (alongX) {
      for (const s of [-1, 1]) {
        add(buckets.roof, cx, (b.roofY + eave) / 2, cz + s * half / 2, w + 0.7, 0.24, slope, s * angle, 0, 0);
      }
      add(buckets.timber, cx, b.roofY - 0.1, cz, w + 0.7, 0.24, 0.25);
      // gable ends
      for (const s of [-1, 1]) {
        add(buckets.exterior, x0 + w / 2 + s * (w / 2), eave + rise / 2, cz, 0.1, rise, d * 0.55, 0, 0, 0);
      }
    } else {
      for (const s of [-1, 1]) {
        add(buckets.roof, cx + s * half / 2, (b.roofY + eave) / 2, cz, slope, 0.24, d + 0.7, 0, 0, -s * angle);
      }
      add(buckets.timber, cx, b.roofY - 0.1, cz, 0.25, 0.24, d + 0.7);
    }
    // Eaves gutters and downpipes.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(buckets.steel, cx + sx * (w / 2 - 0.2), eave / 2, cz + sz * (d / 2 - 0.2), 0.12, eave, 0.12);
    }
  }

  // Exposed roof steel in the industrial halls.
  if (b.id === "receiver-r1" || b.id === "signal-s1" || b.id === "generator-u2" || b.id === "workshop-h8") {
    const alongX = w > d;
    const span = alongX ? d : w;
    for (let i = 1; i < (alongX ? w : d) / 3.2; i++) {
      const t = -0.5 + i / ((alongX ? w : d) / 3.2);
      const p = (alongX ? cx : cz) + t * (alongX ? w : d);
      if (alongX) {
        add(buckets.steel, p, eave - 0.5, cz, 0.2, 0.6, span - 0.8);
        add(buckets.steel, p, eave - 0.9, cz, 0.2, 0.2, span - 0.8);
      } else {
        add(buckets.steel, cx, eave - 0.5, p, span - 0.8, 0.6, 0.2);
      }
    }
  }
}

function buildPlinth(b: BuildingSpec, buckets: Buckets) {
  const [x0, z0, x1, z1] = b.rect;
  const thickness = .68;
  const sides = [
    { side: "n", axis: "x", fixed: z0, from: x0, to: x1 },
    { side: "s", axis: "x", fixed: z1, from: x0, to: x1 },
    { side: "w", axis: "z", fixed: x0, from: z0, to: z1 },
    { side: "e", axis: "z", fixed: x1, from: z0, to: z1 },
  ] as const;
  const target = b.id === "guard-g0" ? buckets.concrete : buckets.concreteDark;
  for (const line of sides) {
    const openings = b.doors.filter(d => d.side === line.side)
      .map(d => ({ at: d.at, width: d.width ?? 2, sill: 0, head: .7 }));
    for (const w of wallRun(line.axis, line.fixed,
      line.from - thickness / 2, line.to + thickness / 2,
      0, .7, thickness, openings))
      add(target, w.x, w.y + w.h / 2, w.z, w.w, w.h, w.d);
  }
}

function buildCableHeadHouse(b: Buckets) {
  // Concrete jambs and illuminated lintels make both personnel entrances clear.
  for (const x of [0.68, 3.32]) add(b.concreteDark, x, 1.52, -123.16, 0.24, 2.74, 0.22);
  add(b.concreteDark, 2, 2.91, -123.16, 2.88, 0.18, 0.22);
  for (const z of [-127.54, -125.46]) add(b.concreteDark, 12.16, 1.52, z, 0.22, 2.74, 0.24);
  add(b.concreteDark, 12.16, 2.91, -126.5, 0.22, 0.18, 2.3);
  add(b.emissive, 2, 2.76, -122.96, 0.65, 0.08, 0.12);
  add(b.emissive, 12.28, 2.76, -126.5, 0.12, 0.08, 0.65);

  // Both arrays terminate on insulated banks on the north wall. The centre
  // aisle stays clear from the south entrance to every cabinet face.
  for (const x of [-4.5, 1, 6.5]) {
    add(b.machine, x, 1.22, -132.2, 2.6, 2.15, 0.9);
    add(b.steel, x, 2.42, -132.2, 2.8, 0.1, 1.0);
    for (const dx of [-0.74, 0, 0.74]) {
      add(b.white, x + dx, 2.67, -132.1, 0.14, 0.42, 0.14);
      add(b.copper, x + dx, 2.96, -132.1, 0.08, 0.18, 0.08);
    }
    add(b.paper, x, 1.1, -131.71, 1.5, 0.28, 0.025);
    add(b.steel, x, 0.34, -131.55, 2.8, 0.12, 0.13);
  }
  // Surge arrester and earth bus on the east wall, below the high-band entry.
  add(b.machine, 10.72, 1.2, -130, 0.65, 2.0, 2.1);
  for (const z of [-130.7, -130, -129.3]) {
    add(b.white, 10.33, 1.72, z, 0.18, 0.46, 0.18);
    add(b.steel, 10.18, 0.62, z, 0.06, 0.7, 0.06);
  }
  add(b.copper, 10.05, 0.27, -130, 0.08, 0.08, 3.6);

  // A test bench and chart cabinet occupy the west wall; the door-to-bank
  // circulation strip remains more than two metres wide.
  add(b.timber, -5.8, 0.95, -127.5, 1.6, 0.12, 3.2);
  for (const z of [-128.7, -126.3]) add(b.steel, -5.8, 0.5, z, 1.3, 0.8, 0.08);
  add(b.machine, -6.05, 1.32, -128.1, 0.55, 0.54, 0.85);
  add(b.paper, -5.5, 1.05, -126.6, 0.75, 0.02, 0.65);
  add(b.steel, -6.75, 1.2, -132.05, 0.55, 2.15, 0.6);

  // Recessed cable trench, hatch covers, ceiling fixtures and ventilation.
  add(b.concreteDark, 2, 0.13, -129.7, 9.5, 0.08, 0.72);
  for (const x of [-1.5, 1, 3.5, 6]) add(b.steel, x, 0.18, -129.7, 2.2, 0.045, 0.68);
  for (const x of [-4, 2, 8]) {
    add(b.emissive, x, 4.06, -128.5, 1.1, 0.08, 0.28);
    add(b.steel, x, 4.17, -128.5, 1.2, 0.08, 0.34);
  }
  for (const x of [-4, 7]) add(b.steel, x, 4.92, -128, 1.15, 0.24, 0.95);
  // Cable entry castings are attached to, rather than passing through, walls.
  add(b.steel, 2, 1.17, -134.86, 0.85, 0.55, 0.24);
  add(b.steel, 12.4, 1.15, -129, 0.24, 0.6, 0.9);
  add(b.copper, 12.58, 0.58, -129, 0.08, 0.9, 0.08);
}

export default function VoronBuildings({ materials: m }: { materials: VoronMaterials }) {
  const cableHeadSign = useMemo(cableHeadSignTexture, []);
  useEffect(() => () => cableHeadSign?.dispose(), [cableHeadSign]);
  const buckets = useMemo(() => {
    const all: Buckets[] = [];
    for (const b of VORON_BUILDINGS) {
      const bk = emptyBuckets(b.finish);
      // G-0 is authored as a dedicated architectural shell below. Do not feed
      // it through the generic box/furniture generator.
      if (b.id === "guard-g0") {
        all.push(bk);
        continue;
      }
      b.levels.forEach((lvl, li) => {
        buildShell(b, lvl, li, bk);
        const floorHoles = stairOpeningsAt(lvl.y);
        // Continuous structural floor under the room finishes; the room finish is
        // laid on top so corridor gaps and thresholds never open onto bare terrain.
        const slabRects = b.id === "receiver-r1" && li > 0
          ? lvl.rooms.map(room => room.rect) : [b.rect];
        for (const rect of slabRects) for (const p of slabPieces(rect, floorHoles)) {
          add(bk.concreteDark, (rectX0(p) + rectX1(p)) / 2, lvl.y - 0.2, (rectZ0(p) + rectZ1(p)) / 2,
            rectX1(p) - rectX0(p), 0.22, rectZ1(p) - rectZ0(p));
        }
        for (const room of lvl.rooms) {
          const key = floorMaterial(room.kind);
          const f = (bk as unknown as Record<string, B[]>)[key];
          for (const p of slabPieces(room.rect, floorHoles)) {
            add(f, (rectX0(p) + rectX1(p)) / 2, lvl.y - 0.13, (rectZ0(p) + rectZ1(p)) / 2,
              rectX1(p) - rectX0(p), 0.26, rectZ1(p) - rectZ0(p));
          }
          if (room.id !== "r1-hall" && room.id !== "r1-equip-a" && b.id !== "signal-s1" && b.id !== "cable-head-c1") furnishRoom(room, lvl.y, bk);
        }
        // Interior ceiling for double-height and single-storey rooms under the roof.
        const tops = b.levels[li + 1];
        if (!tops) {
          const ceilingHoles = stairOpeningsAt(lvl.y + lvl.height);
          for (const room of lvl.rooms) {
            if (room.kind === "receiver" || room.id === "s1-hall") continue;
            for (const p of slabPieces(room.rect, ceilingHoles)) {
              const ceilingY = b.id === "signal-s1" ? lvl.y + 4.15 : lvl.y + lvl.height - 0.15;
              add(bk.interior, (rectX0(p) + rectX1(p)) / 2, ceilingY, (rectZ0(p) + rectZ1(p)) / 2,
                rectX1(p) - rectX0(p), 0.2, rectZ1(p) - rectZ0(p));
            }
          }
        }
      });
      if (b.id === "receiver-r1") {
        buildReceiverHall(bk);
        buildReceiverExterior(bk);
        buildReceiverDescent(bk);
        buildReceiverBayA(bk);
      }
      if (b.id === "signal-s1") buildSignalHall(bk);
      if (b.id === "cable-head-c1") buildCableHeadHouse(bk);
      buildPlinth(b, bk);
      buildRoof(b, bk);
      for (const d of b.doors) {
        // The receiver hall's service portal has lost its leaf; its full clear
        // opening is usable from the exterior instead of reading as a blocked slot.
        if (b.id === "receiver-r1" && (d.side === "e" || d.side === "n")) continue;
        // Cable and maintenance portals are full-width industrial openings.
        if (b.id === "signal-s1" && (d.side === "n" || d.at === -32)) continue;
        if (b.id === "cable-head-c1") continue;
        const len = d.width ?? 2.0;
        const y = 0.15 + (d.height ?? 2.35) / 2;
        if (d.side === "s") add(bk.timber, d.at, y, rectZ1(b.rect) - 0.08, len - 0.1, (d.height ?? 2.35) - 0.05, 0.09, 0, 0.45, 0);
        if (d.side === "n") add(bk.timber, d.at, y, rectZ0(b.rect) + 0.08, len - 0.1, (d.height ?? 2.35) - 0.05, 0.09, 0, -0.45, 0);
        if (d.side === "e") add(bk.timber, rectX1(b.rect) - 0.08, y, d.at, 0.09, (d.height ?? 2.35) - 0.05, len - 0.1, 0, 0.45, 0);
        if (d.side === "w") add(bk.timber, rectX0(b.rect) + 0.08, y, d.at, 0.09, (d.height ?? 2.35) - 0.05, len - 0.1, 0, -0.45, 0);
      }
      all.push(bk);
    }
    for (const stair of VORON_STAIRS) {
      if (stair.id === "sh11") continue;
      const bk = emptyBuckets("concrete");
      buildStairs(stair, bk);
      all.push(bk);
    }
    return all;
  }, []);

  const exteriorMat = (b: BuildingSpec) =>
    b.finish === "brick" ? m.brick : b.finish === "render" ? m.render : b.finish === "steel" ? m.galvanized : m.concrete;

  return (
    <group name="voron-architecture">
      <VoronGatehouseShell materials={m} />
      {cableHeadSign && (
        <group name="cable-head-entry-signs">
          <mesh position={[2, 3.48, -123.19]}>
            <planeGeometry args={[3.9, 0.98]} />
            <meshStandardMaterial map={cableHeadSign} roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[12.3, 3.46, -126.5]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[2.75, 0.7]} />
            <meshStandardMaterial map={cableHeadSign} roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
      {VORON_BUILDINGS.map((b, i) => {
        const bk = buckets[i];
        return (
          <group key={b.id} name={`voron-${b.id}`}>
            <VoronBoxes name={`${b.id}-exterior`} boxes={bk.exterior} material={exteriorMat(b)} castShadow receiveShadow />
            <VoronBoxes name={`${b.id}-partitions`} boxes={bk.interior} material={m.plaster} receiveShadow />
            <VoronBoxes name={`${b.id}-glazing`} boxes={bk.glass} material={m.glass} />
            <VoronBoxes name={`${b.id}-lino`} boxes={bk.lino} material={m.linoleum} receiveShadow />
            <VoronBoxes name={`${b.id}-tile`} boxes={bk.tile} material={m.tile} receiveShadow />
            <VoronBoxes name={`${b.id}-concrete-floors`} boxes={bk.concrete} material={b.id === "guard-g0" ? m.crackedConcrete : m.concreteFloor} receiveShadow />
            <VoronBoxes name={`${b.id}-dark-floors`} boxes={bk.concreteDark} material={m.concreteDark} receiveShadow />
            <VoronBoxes name={`${b.id}-roof`} boxes={bk.roof} material={m.roof} receiveShadow />
            <VoronBoxes name={`${b.id}-steel`} boxes={bk.steel} material={m.steelDark} />
            <VoronBoxes name={`${b.id}-timber`} boxes={bk.timber} material={m.timber} />
            <VoronBoxes name={`${b.id}-machinery`} boxes={bk.machine} material={m.machineGreen} />
            <VoronBoxes name={`${b.id}-textiles`} boxes={bk.cloth} material={m.canvasCloth} />
            <VoronBoxes name={`${b.id}-paper`} boxes={bk.paper} material={m.paper} />
            <VoronBoxes name={`${b.id}-porcelain`} boxes={bk.white} material={m.paintWhite} />
            <VoronBoxes name={`${b.id}-copper-bus`} boxes={bk.copper} material={m.copper} />
            <VoronBoxes name={`${b.id}-lamps`} boxes={bk.emissive} material={m.lampWarm} />
          </group>
        );
      })}

      {buckets.slice(VORON_BUILDINGS.length).map((bk, i) => (
        <group key={`stair-${i}`} name={`voron-stair-${i}`}>
          <VoronBoxes name={`stair-${i}-concrete`} boxes={bk.concrete} material={m.concreteFloor} receiveShadow />
          <VoronBoxes name={`stair-${i}-steel`} boxes={bk.steel} material={m.steelDark} />
        </group>
      ))}
    </group>
  );
}
