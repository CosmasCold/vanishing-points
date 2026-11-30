"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  createCheckeredTileTexture,
  createSignTexture,
  createWeatheredPlasterTexture,
  createWeatheredTimberTexture,
} from "./naraMaterials";

/**
 * Complete Multi-Room, Multi-Floor Constructed Interiors & Architectural Microdetails
 * for Case 12: Nara Dreamland (c. 2013–2014).
 *
 * Uses batched InstancedMesh layers for repetitive architectural fittings (interior partitions,
 * door frames, hanging fluorescent troughs, conduit pipes, shelving racks, gutters & downspouts)
 * so 35+ distinct furnished interior rooms add minimal draw calls while remaining 100% explorable!
 */
export function NaraDreamlandInteriors() {
  const res = useMemo(() => {
    const wallTex = createWeatheredPlasterTexture("#d6cfc2", "#524c44", 1201, 2, 2);
    const tileTex = createCheckeredTileTexture("#c4bfb2", "#475056", 4, 4);
    const timberTex = createWeatheredTimberTexture("#635241", 2, 2);
    const workshopSignTex = createSignTexture(
      "整備工場・電気室",
      "RIDE MAINTENANCE WORKSHOP",
      "#2e3840",
      "#eae4d6",
      "#c99b3c",
    );
    const dangerSignTex = createSignTexture(
      "立入禁止・高圧危険",
      "DANGER · HIGH VOLTAGE",
      "#8c2420",
      "#f7f2dc",
      "#e8c238",
    );

    const partitionMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: "#686660", roughness: 0.93 });
    const tileFloorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85 });
    const timberMat = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.86 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: "#9da4a8", roughness: 0.38, metalness: 0.78 });
    const cabinetGreyMat = new THREE.MeshStandardMaterial({ color: "#50585e", roughness: 0.72, metalness: 0.45 });
    const ironMat = new THREE.MeshStandardMaterial({ color: "#323538", roughness: 0.78, metalness: 0.58 });
    const hoistYellowMat = new THREE.MeshStandardMaterial({ color: "#a88228", roughness: 0.66, metalness: 0.35 });
    const rustRedMat = new THREE.MeshStandardMaterial({ color: "#78322c", roughness: 0.78, metalness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#435660",
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.44,
    });
    const whitePorcelainMat = new THREE.MeshStandardMaterial({ color: "#d4d4cc", roughness: 0.42, metalness: 0.08 });
    const cardboardMat = new THREE.MeshStandardMaterial({ color: "#8a7052", roughness: 0.95 });
    const workshopSignMat = new THREE.MeshStandardMaterial({ map: workshopSignTex, roughness: 0.78 });
    const dangerSignMat = new THREE.MeshStandardMaterial({ map: dangerSignTex, roughness: 0.75 });

    // Instanced batch arrays for architectural microdetails & interior structure
    const partMats: THREE.Matrix4[] = [];
    const ironMats: THREE.Matrix4[] = [];
    const steelMats: THREE.Matrix4[] = [];
    const woodMats: THREE.Matrix4[] = [];
    const cabMats: THREE.Matrix4[] = [];
    const boxMats: THREE.Matrix4[] = [];
    const o = new THREE.Object3D();

    const push = (
      arr: THREE.Matrix4[],
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => {
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      o.scale.set(sx, sy, sz);
      o.updateMatrix();
      arr.push(o.matrix.clone());
    };

    // Helper: framed interior doorway jambs + lintel + ajar door panel!
    const addDoorFrame = (
      x: number,
      yBase: number,
      z: number,
      alongZ: boolean,
      width = 3.2,
      height = 2.65,
      ajarDir = 1,
    ) => {
      if (alongZ) {
        push(woodMats, x, yBase + height * 0.5, z - width * 0.5, 0.34, height, 0.12);
        push(woodMats, x, yBase + height * 0.5, z + width * 0.5, 0.34, height, 0.12);
        push(woodMats, x, yBase + height + 0.08, z, 0.36, 0.16, width + 0.24);
        // Propped-open interior door panel swung cleanly out of walkway
        push(woodMats, x + 0.52 * ajarDir, yBase + height * 0.48, z - width * 0.46, 0.96, height - 0.12, 0.08, 0.22 * ajarDir);
      } else {
        push(woodMats, x - width * 0.5, yBase + height * 0.5, z, 0.12, height, 0.34);
        push(woodMats, x + width * 0.5, yBase + height * 0.5, z, 0.12, height, 0.34);
        push(woodMats, x, yBase + height + 0.08, z, width + 0.24, 0.16, 0.36);
        push(woodMats, x - width * 0.46, yBase + height * 0.48, z + 0.52 * ajarDir, 0.08, height - 0.12, 0.96, 0.22 * ajarDir);
      }
    };

    // =========================================================================
    // 1. DREAM STATION 1F INTERIOR ROOMS (West Ticket/Admin + East Utility)
    // =========================================================================
    // West Wing Interior Partition splitting Ticket Office (-14..-6.8) & Admin Office (-22..-14)
    push(partMats, -14.05, 2.0, 192.65, 0.28, 3.9, 4.3);
    push(partMats, -14.05, 2.0, 199.85, 0.28, 3.9, 3.3);
    push(partMats, -14.05, 3.35, 196.5, 0.28, 1.2, 3.6);
    addDoorFrame(-6.9, 0.08, 195.7, true, 3.4, 2.75, -1);
    addDoorFrame(-14.05, 0.08, 196.5, true, 3.2, 2.65, -1);
    addDoorFrame(6.9, 0.08, 195.7, true, 3.4, 2.75, 1);

    // Ticket Office Counter, Desks & Filing Cabinets
    push(woodMats, -10.2, 0.62, 191.6, 5.4, 1.05, 0.85);
    push(cabMats, -17.5, 0.48, 192.2, 1.8, 0.82, 0.95);
    push(cabMats, -20.6, 0.78, 192.0, 0.62, 1.42, 0.75);
    push(cabMats, -20.6, 0.78, 193.0, 0.62, 1.42, 0.75);
    push(cabMats, -20.6, 0.78, 199.8, 0.62, 1.42, 0.75);
    // East Utility Room Electrical Switchgear Cabinets & Conduit Runs
    push(cabMats, 10.9, 1.15, 192.4, 0.78, 2.15, 1.6);
    push(cabMats, 10.9, 1.15, 194.5, 0.78, 2.15, 1.6);
    push(cabMats, 10.9, 1.15, 199.4, 0.78, 2.15, 1.8);
    push(ironMats, 10.9, 2.85, 196.0, 0.14, 0.14, 9.2); // Overhead conduit trunk

    // =========================================================================
    // 2. MAIN STREET MULTI-ROOM PARTITIONS, STAIRS, FIXTURES & MICRODETAILS
    // =========================================================================
    // --- A. NORTH EMPORIUM (1F Stockroom + 2F Manager Office) ---
    push(partMats, 20.4, 1.95, 101.2, 0.26, 3.6, 4.4);
    push(partMats, 20.4, 1.95, 109.6, 0.26, 3.6, 4.4);
    push(partMats, 20.4, 3.25, 105.4, 0.26, 1.0, 4.0);
    addDoorFrame(20.4, 0.18, 105.4, true, 3.6, 2.6, 1);
    // 1F Stockroom Steel Storage Racks & Stacked Boxes
    for (const rz of [100.4, 103.0, 108.4]) {
      push(ironMats, 25.4, 1.25, rz, 0.9, 2.15, 2.2);
      push(boxMats, 25.3, 0.72, rz - 0.3, 0.6, 0.48, 0.65);
      push(boxMats, 25.3, 1.45, rz + 0.2, 0.55, 0.42, 0.58);
    }
    // 2F Manager's Office Partition & Desk (y = 3.85m)
    push(partMats, 20.4, 6.0, 100.9, 0.26, 4.3, 3.8);
    push(partMats, 20.4, 6.0, 109.3, 0.26, 4.3, 5.0);
    push(partMats, 20.4, 7.35, 104.8, 0.26, 1.6, 4.0);
    addDoorFrame(20.4, 3.85, 104.8, true, 3.4, 2.6, -1);
    push(woodMats, 24.4, 4.26, 102.5, 1.1, 0.82, 2.2);
    push(cabMats, 25.4, 4.58, 100.2, 0.65, 1.45, 0.85);
    push(ironMats, 22.1, 2.2, 111.0, 0.08, 0.08, 11.2, 0, -0.35, 0); // Emporium stair handrail

    // --- B. NORTH CAFE, BAKERY & COMMERCIAL KITCHEN (1F Dining + Kitchen + Pantry + 2F Staff Loft) ---
    // Kitchen Partition Wall (x = 21.4, z = 58.2..85.2, open doorway z ∈ [78..81.8])
    push(partMats, 21.4, 1.95, 68.0, 0.26, 3.6, 19.6);
    push(partMats, 21.4, 1.95, 83.6, 0.26, 3.6, 3.2);
    push(partMats, 21.4, 3.25, 79.9, 0.26, 1.0, 4.0);
    addDoorFrame(21.4, 0.18, 79.9, true, 3.6, 2.6, 1);
    // Pantry / Stair Hall Partition (z = 58.2, open door x ∈ [16.5..20.2])
    push(partMats, 15.25, 1.95, 58.2, 2.1, 3.6, 0.26);
    push(partMats, 21.0, 1.95, 58.2, 1.2, 3.6, 0.26);
    push(partMats, 18.35, 3.25, 58.2, 4.1, 1.0, 0.26);
    addDoorFrame(18.35, 0.18, 58.2, false, 3.6, 2.6, -1);
    // Commercial Stainless-Steel Kitchen Counters, Double Sink, Industrial Stove & Exhaust Hood!
    push(steelMats, 25.4, 0.65, 72.0, 1.05, 0.94, 14.5); // Back stainless prep bench & sink
    push(steelMats, 25.4, 2.65, 72.0, 1.25, 0.68, 8.2);  // Overhead stainless exhaust hood
    push(steelMats, 25.4, 3.35, 72.0, 0.55, 0.85, 0.55); // Exhaust duct to ceiling
    push(ironMats, 25.3, 0.68, 63.0, 1.1, 0.96, 2.4);    // Heavy cast-iron commercial range stove
    push(cabMats, 15.6, 1.12, 51.4, 1.15, 1.92, 1.25);   // Dead upright pantry refrigerator
    push(ironMats, 18.4, 1.12, 50.0, 3.4, 1.9, 0.65);    // Pantry steel storage shelving
    // Cafe 2F Loft Deck & Interior Staircase (x ∈ [22.0..25.6], z=49.5 -> 58.5 climbs 0.18 -> 3.85!)
    push(woodMats, 20.2, 3.76, 63.2, 12.0, 0.18, 13.5);
    push(woodMats, 20.2, 4.38, 69.8, 11.8, 0.96, 0.16);
    for (let si = 0; si < 15; si++) {
      const f = (si + 0.5) / 15;
      push(woodMats, 23.9, 0.18 + f * 3.67 - 0.12, 49.6 + f * 8.8, 3.4, 0.24, 0.65);
    }
    push(woodMats, 17.8, 4.26, 62.5, 2.4, 0.82, 1.1); // Staff breakroom table on 2F loft

    // --- C. SOUTH SOUVENIR ARCADE, PHOTO STUDIO & DARKROOM (1F + 2F Archive Loft) ---
    // Photo Studio Partition (z = 112.0, open door x ∈ [-19.2..-15.5])
    push(partMats, -22.95, 1.95, 112.0, 7.1, 3.6, 0.26);
    push(partMats, -14.75, 1.95, 112.0, 1.1, 3.6, 0.26);
    push(partMats, -17.35, 3.25, 112.0, 4.1, 1.0, 0.26);
    addDoorFrame(-17.35, 0.18, 112.0, false, 3.6, 2.6, -1);
    // Inner Darkroom Partition (x = -21.4, z = 99..112, open door z ∈ [104..107.5])
    push(partMats, -21.4, 1.95, 101.4, 0.26, 3.6, 4.8);
    push(partMats, -21.4, 1.95, 109.85, 0.26, 3.6, 4.3);
    push(partMats, -21.4, 3.25, 105.75, 0.26, 1.0, 3.9);
    addDoorFrame(-21.4, 0.18, 105.75, true, 3.4, 2.6, -1);
    push(steelMats, -25.4, 0.66, 105.5, 0.95, 0.96, 5.2); // Darkroom chemical developing sink
    push(ironMats, -17.5, 1.45, 100.2, 4.4, 2.6, 0.18);   // Photo studio backdrop frame
    // Souvenir 2F Archive Loft & Interior Staircase (x=-23.9, z=119 -> 129 climbs 0.18 -> 3.85!)
    push(woodMats, -20.2, 3.76, 129.6, 12.0, 0.18, 7.2);
    push(woodMats, -18.0, 4.38, 126.0, 7.6, 0.96, 0.16);
    for (let si = 0; si < 16; si++) {
      const f = (si + 0.5) / 16;
      push(woodMats, -23.9, 0.18 + f * 3.67 - 0.12, 119.2 + f * 9.6, 3.4, 0.24, 0.66);
    }
    push(boxMats, -16.8, 4.22, 131.0, 1.4, 0.72, 1.2);
    push(boxMats, -18.4, 4.18, 131.4, 1.1, 0.64, 1.0);

    // --- D. SOUTH ICE CREAM PARLOR, PREP ROOM & PUBLIC RESTROOM ANNEX ---
    // Full separation wall between Parlor and Public Restroom Annex (z = 58.0)
    push(partMats, -20.35, 1.95, 58.05, 12.3, 3.6, 0.28);
    // Prep Room Partition inside Parlor (x = -21.5, z = 58.2..85.2, open door z ∈ [77.5..81.5])
    push(partMats, -21.5, 1.95, 67.75, 0.26, 3.6, 19.1);
    push(partMats, -21.5, 1.95, 83.45, 0.26, 3.6, 3.5);
    push(partMats, -21.5, 3.25, 79.5, 0.26, 1.0, 4.2);
    addDoorFrame(-21.5, 0.18, 79.5, true, 3.6, 2.6, -1);
    push(steelMats, -25.4, 0.64, 71.0, 1.0, 0.92, 9.5); // Cold-storage prep tables & freezers
    // Public Restroom Stall Partitions (z = 49..58, entered via x=-14.15, z=53.2!)
    push(partMats, -23.2, 1.15, 51.2, 3.2, 2.0, 0.14);
    push(partMats, -23.2, 1.15, 53.6, 3.2, 2.0, 0.14);
    push(partMats, -23.2, 1.15, 56.0, 3.2, 2.0, 0.14);
    push(steelMats, -19.2, 0.65, 57.2, 5.4, 0.88, 0.78); // Porcelain washroom sink counter

    // --- E. MAIN STREET EXTERIOR MICRODETAIL (Rain Gutters, Downspouts & Interior Ceiling Fixtures) ---
    for (const side of [-1, 1]) {
      for (const [z0, z1] of [[49, 85], [99, 133]] as [number, number][]) {
        const zMid = (z0 + z1) * 0.5;
        // Horizontal roof eaves rain gutter + corner vertical downspouts
        push(ironMats, side * 13.7, 8.55, zMid, 0.16, 0.14, z1 - z0 + 0.6);
        push(ironMats, side * 13.78, 4.35, z0 + 0.35, 0.12, 8.3, 0.12);
        push(ironMats, side * 13.78, 4.35, z1 - 0.35, 0.12, 8.3, 0.12);
        // Hanging dead fluorescent ceiling fixtures inside each shop
        for (let fz = z0 + 5; fz <= z1 - 5; fz += 7.5) {
          push(ironMats, side * 17.8, 3.55, fz, 0.24, 0.1, 2.2);
          push(ironMats, side * 23.6, 3.55, fz, 0.24, 0.1, 2.2);
        }
      }
    }

    // =========================================================================
    // 3. DREAM CASTLE INTERIOR SPACES (West Pump/Storage Room + 2F Keep Partition)
    // =========================================================================
    // Framed stone archway trims into both West Pump Room & East Stair Hall
    addDoorFrame(-4.15, 0.58, -46.0, true, 3.8, 3.2, -1);
    addDoorFrame(4.15, 0.58, -46.0, true, 3.8, 3.2, 1);
    // West Castle Pump & Parade-Prop Storage Room (x ∈ [-13.5, -4.5], z ∈ [-57, -42])
    push(cabMats, -12.6, 1.35, -49.0, 0.9, 1.55, 2.8);  // Moat pump motor & manifold block
    push(ironMats, -12.2, 1.95, -52.5, 0.22, 0.22, 7.5); // Steel circulation pipe run
    push(cabMats, -12.8, 1.75, -43.5, 0.55, 1.4, 1.1);   // Castle electrical fuse cabinet
    push(boxMats, -8.5, 1.1, -54.8, 1.8, 1.05, 1.4);     // Stored parade prop crates
    push(boxMats, -6.5, 0.95, -55.2, 1.2, 0.78, 1.1);
    // Castle 2F Keep Divider Wall (z = -46.5, wide archway x ∈ [-3.2..+3.2]!)
    push(partMats, -6.85, 6.45, -46.5, 7.3, 3.7, 0.42);
    push(partMats, 6.85, 6.45, -46.5, 7.3, 3.7, 0.42);
    push(partMats, 0, 7.85, -46.5, 6.6, 0.9, 0.42);
    // Locked steel maintenance ladder rising toward hollow central spire inside 2F Keep Chamber
    push(ironMats, -0.4, 6.9, -54.8, 0.08, 4.6, 0.08);
    push(ironMats, 0.4, 6.9, -54.8, 0.08, 4.6, 0.08);
    for (let r = 0; r < 11; r++) {
      push(ironMats, 0, 5.0 + r * 0.38, -54.8, 0.82, 0.05, 0.05);
    }

    // =========================================================================
    // 4. FANTASYLAND ARCADE: TOKEN BOOTH, REPAIR ROOM & 4 UFO CRANE CATCHERS
    // =========================================================================
    // East Partition Wall (x = 78.0, open door z ∈ [-115.8..-112.2])
    push(partMats, 78.0, 2.55, -107.5, 0.26, 4.8, 9.0);
    push(partMats, 78.0, 2.55, -116.5, 0.26, 4.8, 1.0);
    push(partMats, 78.0, 4.05, -114.0, 0.26, 1.8, 4.0);
    addDoorFrame(78.0, 0.15, -114.0, true, 3.5, 2.75, 1);
    // Divider between Token Booth & Machine Repair Room (z = -111.0, open door x ∈ [79..82.5])
    push(partMats, 83.1, 2.55, -111.0, 1.2, 4.8, 0.26);
    push(partMats, 80.5, 4.05, -111.0, 4.4, 1.8, 0.26);
    // Token Booth Counter, Repair Workbench & Breaker Cabinet
    push(woodMats, 79.2, 0.65, -106.5, 1.2, 1.05, 4.6);
    push(steelMats, 82.4, 0.65, -114.2, 1.1, 0.96, 4.2); // Machine repair workbench
    push(cabMats, 82.6, 1.15, -116.1, 0.72, 1.95, 1.1);  // Arcade main electrical breaker
    // Overhead dead fluorescent tubes across Arcade ceiling
    for (const ax of [64.5, 70.5, 75.5]) {
      push(ironMats, ax, 4.92, -110.0, 0.22, 0.1, 10.5);
    }

    // =========================================================================
    // 5. ASKA GROUND-LEVEL BRAKE COMPRESSOR & DRIVE MECHANICAL ROOM (y = 0.85m)
    // =========================================================================
    push(cabMats, 134.5, 1.65, 126.8, 2.8, 1.5, 1.4);   // Lift-hill main drive motor housing
    push(ironMats, 136.5, 1.55, 121.0, 1.2, 1.3, 3.2);  // Pneumatic air-brake receiver tank
    push(cabMats, 130.5, 1.75, 127.4, 1.4, 1.7, 0.65);  // Coaster electrical control cabinet

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    return {
      textures: [wallTex, tileTex, timberTex, workshopSignTex, dangerSignTex],
      materials: [
        partitionMat, concreteMat, tileFloorMat, timberMat, stainlessMat,
        cabinetGreyMat, ironMat, hoistYellowMat, rustRedMat, glassMat,
        whitePorcelainMat, cardboardMat, workshopSignMat, dangerSignMat,
      ],
      partitionMat,
      concreteMat,
      tileFloorMat,
      timberMat,
      stainlessMat,
      cabinetGreyMat,
      ironMat,
      hoistYellowMat,
      rustRedMat,
      glassMat,
      whitePorcelainMat,
      cardboardMat,
      workshopSignMat,
      dangerSignMat,
      boxGeo,
      partMats,
      ironMats,
      steelMats,
      woodMats,
      cabMats,
      boxMats,
    };
  }, []);

  const partRef = useRef<THREE.InstancedMesh>(null);
  const ironRef = useRef<THREE.InstancedMesh>(null);
  const steelRef = useRef<THREE.InstancedMesh>(null);
  const woodRef = useRef<THREE.InstancedMesh>(null);
  const cabRef = useRef<THREE.InstancedMesh>(null);
  const boxRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const apply = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh) return;
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(partRef.current, res.partMats);
    apply(ironRef.current, res.ironMats);
    apply(steelRef.current, res.steelMats);
    apply(woodRef.current, res.woodMats);
    apply(cabRef.current, res.cabMats);
    apply(boxRef.current, res.boxMats);
  }, [res]);

  useEffect(
    () => () => {
      res.textures.forEach((t) => t.dispose());
      res.materials.forEach((m) => m.dispose());
      res.boxGeo.dispose();
    },
    [res],
  );

  return (
    <group name="nara-dreamland-interiors">
      {/* 1. Batched Interior Partitions, Door Frames, Stainless Kitchens, Racks & Microdetails */}
      <instancedMesh ref={partRef} args={[res.boxGeo, res.partitionMat, res.partMats.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={ironRef} args={[res.boxGeo, res.ironMat, res.ironMats.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={steelRef} args={[res.boxGeo, res.stainlessMat, res.steelMats.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={woodRef} args={[res.boxGeo, res.timberMat, res.woodMats.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={cabRef} args={[res.boxGeo, res.cabinetGreyMat, res.cabMats.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={boxRef} args={[res.boxGeo, res.cardboardMat, res.boxMats.length]} castShadow receiveShadow frustumCulled={false} />

      {/* 2. Four Detailed UFO Crane Catcher Prize Machines along Fantasyland Arcade West Wall */}
      {[-114.2, -111.6, -109.0, -106.4].map((uz, ui) => (
        <group key={`ufo-${ui}`} position={[61.6, 0.15, uz]}>
          <mesh position={[0, 0.45, 0]} material={ui % 2 === 0 ? res.rustRedMat : res.hoistYellowMat} castShadow>
            <boxGeometry args={[1.15, 0.9, 1.4]} />
          </mesh>
          <mesh position={[0, 1.38, 0]} material={res.glassMat}>
            <boxGeometry args={[1.08, 0.96, 1.32]} />
          </mesh>
          <mesh position={[0, 1.98, 0]} material={res.whitePorcelainMat}>
            <boxGeometry args={[1.18, 0.24, 1.42]} />
          </mesh>
          {/* Suspended Metal Crane Claw inside Glass Box */}
          <mesh position={[0.1, 1.55, 0]} material={res.stainlessMat}>
            <cylinderGeometry args={[0.04, 0.14, 0.45, 6]} />
          </mesh>
        </group>
      ))}

      {/* ===================================================================== */}
      {/* 3. PARK MAINTENANCE & RIDE ENGINEERING WORKSHOP BUILDING (x ∈ [92, 114], z ∈ [38, 56]) */}
      {/*    3 Connected Rooms: Mechanical Bay + Electrical Substation + Supervisor Office       */}
      {/* ===================================================================== */}
      <group position={[103.0, 0.35, 47.0]} name="nara-maintenance-workshop">
        {/* Oil-Stained Concrete Workshop Floor Slab */}
        <mesh position={[0, -0.35, 0]} material={res.concreteMat} receiveShadow>
          <boxGeometry args={[22.8, 0.72, 18.8]} />
        </mesh>

        {/* Exterior Corrugated/Concrete Walls (Open 8m Roll-Up Garage Bay along z = -9.0 at x ∈ [-7..+1]!) */}
        <mesh position={[-9.0, 2.8, -9.0]} material={res.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[4.2, 5.6, 0.42]} />
        </mesh>
        <mesh position={[6.0, 2.8, -9.0]} material={res.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[10.2, 5.6, 0.42]} />
        </mesh>
        {/* Partially Raised Roll-Up Steel Shutter Header */}
        <mesh position={[-3.0, 4.7, -9.0]} material={res.cabinetGreyMat} castShadow>
          <boxGeometry args={[8.4, 1.8, 0.45]} />
        </mesh>
        {/* Rear, West, East Exterior Walls */}
        <mesh position={[0, 2.8, 9.0]} material={res.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[22.4, 5.6, 0.42]} />
        </mesh>
        <mesh position={[-11.0, 2.8, 0]} material={res.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 5.6, 18.4]} />
        </mesh>
        <mesh position={[11.0, 2.8, 0]} material={res.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 5.6, 18.4]} />
        </mesh>
        {/* Pitched Industrial Steel Roof */}
        <mesh position={[0, 5.85, 0]} material={res.cabinetGreyMat} castShadow receiveShadow>
          <boxGeometry args={[23.2, 0.35, 19.2]} />
        </mesh>
        {/* Workshop Signboard & High-Voltage Warning Plaque */}
        <mesh position={[5.6, 4.3, -9.3]} rotation={[0, Math.PI, 0]} material={res.workshopSignMat} castShadow>
          <boxGeometry args={[6.2, 1.5, 0.14]} />
        </mesh>
        <mesh position={[4.5, 2.1, -1.6]} rotation={[0, -Math.PI / 2, 0]} material={res.dangerSignMat}>
          <boxGeometry args={[1.4, 0.65, 0.06]} />
        </mesh>

        {/* Interior Partition Walls (Workshop Bay vs Electrical Substation & Supervisor Office) */}
        <mesh position={[3.0, 2.6, -6.1]} material={res.partitionMat} castShadow receiveShadow>
          <boxGeometry args={[0.28, 5.2, 5.8]} />
        </mesh>
        <mesh position={[3.0, 2.6, 4.85]} material={res.partitionMat} castShadow receiveShadow>
          <boxGeometry args={[0.28, 5.2, 8.3]} />
        </mesh>
        <mesh position={[3.0, 4.1, -1.25]} material={res.partitionMat}>
          <boxGeometry args={[0.28, 2.2, 4.0]} />
        </mesh>
        {/* Partition between Electrical Room & Supervisor Office (z = +1.2, open doorway x ∈ [4.2..7.5]) */}
        <mesh position={[9.3, 2.6, 1.2]} material={res.partitionMat} castShadow receiveShadow>
          <boxGeometry args={[3.4, 5.2, 0.28]} />
        </mesh>

        {/* Main Workshop Equipment: Overhead Yellow Steel I-Beam Hoist Gantry, Workbenches & Spare Coaster Wheels! */}
        <mesh position={[-4.0, 4.85, 0]} material={res.hoistYellowMat} castShadow>
          <boxGeometry args={[13.6, 0.36, 0.45]} />
        </mesh>
        <mesh position={[-9.7, 0.55, 0.5]} material={res.stainlessMat} castShadow receiveShadow>
          <boxGeometry args={[1.5, 1.1, 10.6]} />
        </mesh>
        <mesh position={[-9.5, 0.65, -6.8]} material={res.rustRedMat} castShadow>
          <boxGeometry args={[1.2, 1.3, 1.6]} />
        </mesh>
        {/* Spare Coaster Wheel Bogies on Workshop Floor */}
        {[-6.2, -4.4].map((wx, wi) => (
          <mesh key={`wheel-${wi}`} position={[wx, 0.32, 6.2]} rotation={[Math.PI / 2, 0, 0]} material={res.ironMat} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.42, 12]} />
          </mesh>
        ))}

        {/* Electrical Substation Switchgear & Transformer Banks */}
        {[-6.8, -4.5, -2.2].map((ez, ei) => (
          <mesh key={`sub-${ei}`} position={[9.6, 1.15, ez]} material={res.cabinetGreyMat} castShadow receiveShadow>
            <boxGeometry args={[1.2, 2.3, 1.8]} />
          </mesh>
        ))}

        {/* Supervisor Office Desk & Filing Cabinets */}
        <mesh position={[8.2, 0.45, 6.4]} material={res.timberMat} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.9, 1.1]} />
        </mesh>
        <mesh position={[10.1, 0.78, 4.2]} material={res.cabinetGreyMat} castShadow>
          <boxGeometry args={[0.7, 1.55, 0.9]} />
        </mesh>
      </group>
    </group>
  );
}
