"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { VoronMaterials } from "./voronMaterials";
import { VoronBoxes, B } from "./VoronBatched";
import { VORON_UNDERGROUND, VORON_STAIR_LINING, interiorWalls, rectX0, rectX1, rectZ0, rectZ1, LevelSpec, slabPieces, stairOpeningsAt, RoomSpec } from "./voronLayout";
import { emptyBuckets, furnishRoom, floorMaterial, Buckets } from "./VoronBuildings";

function detailCirculation(room: RoomSpec, y: number, height: number, bk: Buckets) {
  const x0 = rectX0(room.rect);
  const x1 = rectX1(room.rect);
  const z0 = rectZ0(room.rect);
  const z1 = rectZ1(room.rect);
  const w = x1 - x0;
  const d = z1 - z0;
  if (room.kind !== "corridor") return;
  if (w > d) {
    // Keep the continuous service tray high on the south wall. The north
    // wall carries wayfinding and doors; nothing may run across those faces.
    bk.steel.push([(x0 + x1) / 2, y + height - .42, z1 - .46, w - 1, .16, .24]);
    for (let x = x0 + 4; x < x1 - 2; x += 8) {
      bk.emissive.push([x, y + height - .31, (z0 + z1) / 2, .82, .12, .26]);
    }
  } else {
    bk.steel.push([x1 - .46, y + height - .42, (z0 + z1) / 2, .24, .16, d - 1]);
    for (let z = z0 + 3; z < z1 - 2; z += 6) {
      bk.emissive.push([(x0 + x1) / 2, y + height - .3, z, .7, .12, .3]);
    }
  }
}

function detailPlant(room: RoomSpec, y: number, bk: Buckets) {
  const x0 = rectX0(room.rect);
  const x1 = rectX1(room.rect);
  const z0 = rectZ0(room.rect);
  const z1 = rectZ1(room.rect);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  if (room.kind === "stairs") {
    // A floor-level threshold and guard posts identify each landing without
    // placing furniture in the walking line.
    bk.steel.push([cx, y + .025, z1 - .35, Math.min(x1 - x0 - .6, 3.2), .035, .12]);
    bk.emissive.push([cx, y + 2.78, z1 - .18, .72, .13, .16]);
  }
  if (room.id === "b1-switchgear") {
    for (const x of [x0 + 2.2, x0 + 4.3, x1 - 4.3, x1 - 2.2]) {
      bk.concreteDark.push([x, y + .025, cz, 1.4, .05, z1 - z0 - 5]);
      for (let z = z0 + 3.2; z < z1 - 2.5; z += 2.25) {
        bk.machine.push([x, y + 1.12, z, 1.3, 2.22, 1.7]);
        bk.white.push([x + (x < cx ? .66 : -.66), y + 1.52, z, .06, .18, .75]);
        bk.emissive.push([x + (x < cx ? .69 : -.69), y + 1.88, z - .45, .04, .09, .09]);
      }
    }
    bk.steel.push([cx, y + 2.66, z0 + 1.0, x1 - x0 - 2, .22, .34]);
  } else if (room.id === "b1-vent" || room.id === "b2-plant") {
    bk.steel.push([cx, y + 2.66, cz, x1 - x0 - 1.4, .55, .62]);
    for (let x = x0 + 2; x < x1 - 1; x += 3) {
      bk.machine.push([x, y + .95, z1 - .75, .68, 1.5, .7]);
      bk.emissive.push([x, y + 1.4, z1 - .37, .24, .08, .04]);
    }
  } else if (room.id === "b1-feeder-head") {
    for (let x = x0 + 1.5; x < x1 - 1; x += 2.4) {
      bk.steel.push([x, y + 1.75, z0 + .8, .18, 2.5, .18]);
      bk.white.push([x, y + 2.4, z0 + .8, .36, .55, .36]);
    }
  } else if (room.id === "b2-ops") {
    // Paired console banks face the plotting wall. The central 6 m approach
    // from the corridor stays open all the way to the raised map dais.
    bk.concreteDark.push([cx, y + .13, z0 + 4.1, 15.5, .26, 3.7]);
    bk.paper.push([cx, y + 1.73, z0 + .25, 20, 1.85, .08]);
    bk.steel.push([cx, y + 2.74, z0 + .24, 20.4, .12, .14]);
    for (const x of [x0 + 7, x0 + 11, x1 - 11, x1 - 7]) {
      for (const z of [z1 - 9, z1 - 13, z1 - 17]) {
        bk.machine.push([x, y + .78, z, 2.4, 1.4, 1.15]);
        bk.emissive.push([x, y + 1.32, z + .58, .8, .16, .05]);
        bk.steel.push([x, y + .48, z + 1.35, .52, .95, .52]);
      }
    }
    for (const x of [x0 + 3, x1 - 3]) {
      bk.machine.push([x, y + 1.03, cz - 2, 1.05, 2.05, 4.0]);
      bk.steel.push([x, y + 2.53, cz - 2, 1.2, .2, 4.15]);
    }
    for (let x = x0 + 4; x < x1 - 3; x += 5) bk.emissive.push([x, y + 2.78, cz, 1.35, .12, .28]);
  } else if (room.id === "b2-generator") {
    for (const x of [x0 + 4.2, x1 - 4.2]) {
      bk.concrete.push([x, y + .18, cz, 3.6, .36, 2.7]);
      bk.machine.push([x, y + 1.16, cz, 3.0, 1.65, 1.9]);
      bk.steel.push([x, y + 2.25, cz, .34, .55, .34]);
      bk.steel.push([x, y + 2.65, cz, .2, .8, .2]);
    }
    bk.concreteDark.push([cx, y + .025, cz, 3.2, .05, z1 - z0 - .7]);
    bk.emissive.push([cx, y + 2.8, cz, 1.25, .12, .32]);
  } else if (room.id === "b2-decon") {
    for (let x = x0 + 3; x < x1 - 2; x += 4) {
      bk.steel.push([x, y + 1.3, z1 - 1.1, .08, 2.35, 1.6]);
      bk.tile.push([x, y + .03, z1 - 1.1, 2.6, .06, 1.6]);
    }
  } else if (room.id === "b3-documents" || room.id === "b3-recording" || room.id === "b3-equipment") {
    const rackDepth = room.id === "b3-equipment" ? .95 : .72;
    const rackXs = [x0 + 1.6, x0 + 4.1, x1 - 4.1, x1 - 1.6];
    for (const x of rackXs) {
      for (let z = z0 + 2; z <= z1 - 3.6; z += 2.4) {
        for (const side of [-1, 1]) bk.steel.push([x + side * rackDepth * .45, y + 1.24, z, .07, 2.42, .08]);
      }
      for (const shelfY of [.48, 1.05, 1.68, 2.3]) {
        bk.machine.push([x, y + shelfY, cz - 1.2, rackDepth + .1, .075, z1 - z0 - 5.8]);
      }
      for (let z = z0 + 2.3; z < z1 - 4; z += 1.4) {
        const key = room.id === "b3-recording" ? "machine" : room.id === "b3-documents" ? "paper" : "white";
        bk[key].push([x, y + 1.5, z, rackDepth - .12, .58, .82]);
      }
    }
    if (room.id === "b3-recording") {
      for (const x of [cx - 2.2, cx + 2.2]) {
        bk.machine.push([x, y + .84, z0 + 2, 1.35, 1.65, 1.1]);
        bk.emissive.push([x, y + 1.3, z0 + 2.56, .5, .12, .04]);
      }
    } else if (room.id === "b3-equipment") {
      bk.machine.push([cx, y + .75, z0 + 2.4, 4.5, 1.5, 1.25]);
    }
    bk.steel.push([cx, y + 2.72, cz, x1 - x0 - 2, .13, .35]);
    bk.emissive.push([cx, y + 2.79, cz, 1.3, .09, .27]);
    bk.concreteDark.push([cx, y + .02, z1 - 1.4, x1 - x0 - 2, .04, .18]);
  }
}

type Wayfinding = { text: string; sub: string; x: number; y: number; z: number; faceSouth?: boolean };
const WAYFINDING: Wayfinding[] = [
  { text: "B1  /  TECHNICAL SERVICE", sub: "CABLE GALLERY   ·   B2 →", x: -37, y: -1.85, z: -79.82 },
  { text: "B2  /  PROTECTED OPERATIONS", sub: "DESCEND HERE  ↓", x: 78, y: -1.13, z: -79.82 },
  { text: "FEEDER TERMINATIONS", sub: "ANTENNA FIELD  ↑", x: -15, y: -1.85, z: -79.82 },
  { text: "B3  /  RESTRICTED ARCHIVE", sub: "STAIR AT WEST END  ←", x: 33, y: -6.35, z: -95.82 },
  { text: "OPERATIONS / POWER", sub: "COMMAND STAIR  →", x: 70, y: -6.35, z: -95.82 },
  { text: "B3  /  ARCHIVE SPINE", sub: "DOCUMENTS  ←   RECORDINGS  →", x: 5, y: -10.85, z: -103.82 },
  { text: "B3  /  ARCHIVE LANDING", sub: "TURN LEFT  ←", x: 24, y: -10.8, z: -103.82 },
  { text: "PROTECTED DESCENT", sub: "B1 TECHNICAL  ↓", x: -46, y: 3.15, z: -100.38, faceSouth: true },
];

function UndergroundSign({ text, sub, x, y, z, faceSouth }: Wayfinding) {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#132b2d";
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = "#97b6ae";
    ctx.lineWidth = 7;
    ctx.strokeRect(8, 8, 752, 176);
    ctx.fillStyle = "#f1e7c8";
    ctx.font = "bold 35px Arial";
    ctx.fillText(text, 28, 78);
    ctx.fillStyle = "#adcac3";
    ctx.font = "27px Arial";
    ctx.fillText(sub, 28, 140);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [text, sub]);
  useEffect(() => () => texture?.dispose(), [texture]);
  if (!texture) return null;
  return <mesh position={[x, y, z]} rotation={[0, faceSouth ? Math.PI : 0, 0]}>
    <planeGeometry args={[2.8, .7]} />
    <meshBasicMaterial map={texture} toneMapped={false} />
  </mesh>;
}

function buildLevel(rooms: LevelSpec["rooms"], y: number, height: number): Buckets {
  const bk = emptyBuckets("concrete");
  const level: LevelSpec = { label: "underground", y, height, rooms };

  for (const w of interiorWalls(level)) {
    bk.concreteDark.push([w.x, w.y + w.h / 2, w.z, w.w, w.h, w.d]);
  }

  const floorHoles = stairOpeningsAt(y);
  const ceilingHoles = stairOpeningsAt(y + height);
  for (const room of rooms) {
    const cx = (rectX0(room.rect) + rectX1(room.rect)) / 2;
    const cz = (rectZ0(room.rect) + rectZ1(room.rect)) / 2;
    const w = rectX1(room.rect) - rectX0(room.rect);
    const d = rectZ1(room.rect) - rectZ0(room.rect);
    const key = floorMaterial(room.kind);
    for (const p of slabPieces(room.rect, floorHoles)) {
      (bk as unknown as Record<string, B[]>)[key].push([
        (rectX0(p) + rectX1(p)) / 2, y - 0.16, (rectZ0(p) + rectZ1(p)) / 2,
        rectX1(p) - rectX0(p), 0.32, rectZ1(p) - rectZ0(p),
      ]);
    }
    // Structural ceiling slab, opened over stair shafts.
    for (const p of slabPieces(room.rect, ceilingHoles)) {
      bk.concrete.push([
        (rectX0(p) + rectX1(p)) / 2, y + height - 0.16, (rectZ0(p) + rectZ1(p)) / 2,
        rectX1(p) - rectX0(p) + 0.3, 0.32, rectZ1(p) - rectZ0(p) + 0.3,
      ]);
    }
    // Floor drainage belongs to level rooms, never the sloping open shaft.
    if (room.kind !== "stairs") {
      if (w > d) bk.concreteDark.push([cx, y + 0.015, cz, w - 1.4, 0.03, 0.34]);
      else bk.concreteDark.push([cx, y + 0.015, cz, 0.34, 0.03, d - 1.4]);
    }
    // Wall-mounted lamps.
    for (let t = -0.32; t <= 0.32; t += 0.32) {
      bk.emissive.push([cx + t * w, y + height - 0.42, cz - d * 0.42, 0.7, 0.1, 0.22]);
    }
    if (room.kind !== "corridor" && room.kind !== "stairs" &&
      !["b1-switchgear", "b2-ops", "b2-generator"].includes(room.id) &&
      !["b3-documents", "b3-recording", "b3-equipment"].includes(room.id)) furnishRoom(room, y, bk);
    detailCirculation(room, y, height, bk);
    detailPlant(room, y, bk);
  }

  // Heavy door frames mark the protected transitions. Their leaves are parked
  // in wall recesses so the circulation path stays at full clear width.
  if (y === -9) {
    for (const z of [-90.75, -88.25]) bk.steel.push([26.1, y + 1.5, z, .26, 3.0, .22]);
    bk.steel.push([26.1, y + 3.08, -89.5, .28, .16, 2.8]);
    bk.steel.push([26.35, y + 1.5, -91.2, .17, 3.0, 1.1]);
    for (const x of [100.75, 103.25]) bk.steel.push([x, y + 1.5, -88.1, .22, 3.0, .26]);
    bk.steel.push([102, y + 3.08, -88.1, 2.8, .16, .28]);
  }
  // Pump sump and standing water in B1.
  if (y > -5) {
    bk.concreteDark.push([-9, y + 0.04, -100, 8, 0.06, 3.4]);
    bk.lino.push([-9, y + 0.07, -100, 7.6, 0.02, 3.0]);
  }
  return bk;
}

export default function VoronUnderground({ materials: m }: { materials: VoronMaterials }) {
  const levels = useMemo(
    () => VORON_UNDERGROUND.map((lvl) => buildLevel(lvl.rooms, lvl.depth, lvl.height)),
    [],
  );

  return (
    <group name="voron-underground-complex">
      <VoronBoxes name="protected-stair-shaft-lining" boxes={VORON_STAIR_LINING.map((w) =>
        [w.x, w.y + w.h / 2, w.z, w.w, w.h, w.d])} material={m.concreteDark} receiveShadow />
      {WAYFINDING.map((sign) => <UndergroundSign key={sign.text} {...sign} />)}
      {VORON_UNDERGROUND.map((lvl, i) => {
        const bk = levels[i];
        return (
          <group key={lvl.id} name={`voron-${lvl.id}`}>
            <VoronBoxes name={`${lvl.id}-walls`} boxes={bk.concreteDark} material={m.concreteDark} receiveShadow />
            <VoronBoxes name={`${lvl.id}-slabs`} boxes={bk.concrete} material={m.concreteFloor} receiveShadow />
            <VoronBoxes name={`${lvl.id}-finishes`} boxes={bk.lino} material={m.linoleum} receiveShadow />
            <VoronBoxes name={`${lvl.id}-tiles`} boxes={bk.tile} material={m.tile} receiveShadow />
            <VoronBoxes name={`${lvl.id}-steel`} boxes={bk.steel} material={m.steelDark} />
            <VoronBoxes name={`${lvl.id}-plant`} boxes={bk.machine} material={m.machineGrey} />
            <VoronBoxes name={`${lvl.id}-timber`} boxes={bk.timber} material={m.timber} />
            <VoronBoxes name={`${lvl.id}-paper`} boxes={bk.paper} material={m.paper} />
            <VoronBoxes name={`${lvl.id}-lamps`} boxes={bk.emissive} material={m.lampWarm} />
            <VoronBoxes name={`${lvl.id}-white`} boxes={bk.white} material={m.paintWhite} />
          </group>
        );
      })}
    </group>
  );
}
