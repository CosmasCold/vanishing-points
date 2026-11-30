"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import {
  CANFRANC_LEVELS,
  GROUND_PARTITIONS,
  UPPER_PARTITIONS,
  partitionLintels,
  partitionSolids,
  type DoorOpening,
  type PartitionSpec,
} from "./canfrancSpatialPlan";

/**
 * Ground-floor room divisions generated from the authoritative plan.
 * Doors are real voids: the wall solids stop either side of the opening, a
 * lintel spans it, stone casings frame it and a timber leaf stands open
 * against the reveal. Nothing here is a decal on a sealed wall.
 */
export function CanfrancGroundFloorPlan() {
  const scene = useMemo(() => {
    const materials = {
      plaster: new THREE.MeshStandardMaterial({ color: "#b7ae9d", roughness: 0.95, name: "canfranc-room-plaster" }),
      trim: new THREE.MeshStandardMaterial({ color: "#cfc1a8", roughness: 0.9, name: "canfranc-door-casings" }),
      oak: new THREE.MeshStandardMaterial({ color: "#4b3927", roughness: 0.87, name: "canfranc-room-doors" }),
      brass: new THREE.MeshStandardMaterial({ color: "#9d8248", roughness: 0.55, metalness: 0.55, name: "canfranc-door-hardware" }),
      enamel: new THREE.MeshStandardMaterial({ color: "#ddd6bf", roughness: 0.5, name: "canfranc-room-enamel-signs" }),
      floor: new THREE.MeshStandardMaterial({ color: "#8c8577", roughness: 0.95, name: "canfranc-door-thresholds" }),
    };
    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(materials.plaster, surfaceAtlas, "plaster");
    applyCanfrancSurfaceWeathering(materials.trim, surfaceAtlas, "cutstone");
    applyCanfrancSurfaceWeathering(materials.oak, surfaceAtlas, "timber");
    applyCanfrancSurfaceWeathering(materials.floor, surfaceAtlas, "terrazzo");

    const boxes: Record<string, CanfrancBox[]> = {
      plaster: [], trim: [], oak: [], brass: [], enamel: [], floor: [],
    };
    const add = (k: string, b: CanfrancBox) => boxes[k].push(b);

    const doorLeaf = (p: PartitionSpec, d: DoorOpening, index: number) => {
      const openWidth = Math.min(d.width * 0.96, 1.0);
      const y = p.base + (d.height - 0.03) / 2;
      const hingeOffset = d.width / 2 - 0.03;
      const swing = index % 2 === 0 ? 1 : -1;
      if (p.axis === "z") {
        // Wall at constant X: leaf swings along X into the room.
        const side = d.at > 0 ? -1 : 1;
        add("oak", [p.at + side * (0.08 + openWidth / 2), y, d.at - hingeOffset, openWidth, d.height - 0.03, 0.05]);
        add("brass", [p.at + side * (0.08 + openWidth * 0.78), p.base + 1.02, d.at - hingeOffset, 0.05, 0.05, 0.14]);
        add("brass", [p.at + side * (0.08 + openWidth - 0.06), p.base + 1.02, d.at - hingeOffset + 0.03, 0.05, 0.05, 0.12]);
      } else {
        // Wall at constant Z: leaf swings along Z into the room.
        const side = d.at > 0 ? -1 : 1;
        add("oak", [d.at - hingeOffset, y, p.at + side * (0.08 + openWidth / 2), 0.05, d.height - 0.03, openWidth]);
        add("brass", [d.at - hingeOffset, p.base + 1.02, p.at + side * (0.08 + openWidth * 0.78), 0.14, 0.05, 0.05]);
      }
      void swing;
    };

    for (const p of [...GROUND_PARTITIONS, ...UPPER_PARTITIONS]) {
      const solids = partitionSolids(p);
      const wallMaterial = p.material === "oak" ? "oak" : "plaster";
      for (const s of solids) add(wallMaterial, [s.x, s.y + s.h / 2, s.z, s.sx, s.h, s.sz]);
      for (const l of partitionLintels(p)) add("plaster", [l.x, l.y + l.h / 2, l.z, l.sx, l.h, l.sz]);

      p.doors.forEach((d, i) => {
        // Stone casing jambs and head around the true void.
        if (p.axis === "z") {
          for (const flank of [-1, 1]) {
            add("trim", [p.at, p.base + d.height / 2, d.at + flank * (d.width / 2 + 0.055), p.thickness + 0.08, d.height, 0.11]);
          }
          add("trim", [p.at, p.base + d.height + 0.055, d.at, p.thickness + 0.08, 0.11, d.width + 0.22]);
          add("floor", [p.at, p.base + 0.012, d.at, p.thickness + 0.06, 0.024, d.width]);
          doorLeaf(p, d, i);
        } else {
          for (const flank of [-1, 1]) {
            add("trim", [d.at + flank * (d.width / 2 + 0.055), p.base + d.height / 2, p.at, 0.11, d.height, p.thickness + 0.08]);
          }
          add("trim", [d.at, p.base + d.height + 0.055, p.at, d.width + 0.22, 0.11, p.thickness + 0.08]);
          add("floor", [d.at, p.base + 0.012, p.at, d.width, 0.024, p.thickness + 0.06]);
          doorLeaf(p, d, i);
        }
        // Enamelled room-number plate beside the opening.
        if (p.axis === "z") {
          add("enamel", [p.at + (p.at < 0 ? -1 : 1) * (p.thickness / 2 + 0.012), p.base + 2.55, d.at + d.width / 2 + 0.34, 0.02, 0.16, 0.30]);
        } else {
          add("enamel", [d.at + d.width / 2 + 0.34, p.base + 2.55, p.at + (p.at < 0 ? -1 : 1) * (p.thickness / 2 + 0.012), 0.30, 0.16, 0.02]);
        }
      });

      // Skirting and dado rail give the partitions a proper architectural base.
      if (p.base === CANFRANC_LEVELS.ground) {
        for (const s of solids) {
          if (p.axis === "z") {
            add("trim", [s.x + (s.x < 0 ? 0.1 : -0.1), p.base + 0.11, s.z, 0.05, 0.22, s.sz]);
          } else {
            add("trim", [s.x, p.base + 0.11, s.z + (s.z < 0 ? 0.1 : -0.1), s.sx, 0.22, 0.05]);
          }
        }
      }
    }

    return { materials, surfaceAtlas, boxes };
  }, []);

  useEffect(() => () => {
    Object.values(scene.materials).forEach((m) => m.dispose());
    scene.surfaceAtlas.dispose();
  }, [scene]);

  const b = scene.boxes;
  return (
    <group name="canfranc-interior-room-plan">
      <CanfrancBatchedBoxes name="ground-floor-room-partitions" boxes={b.plaster} material={scene.materials.plaster} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="stone-door-casings-and-skirting" boxes={b.trim} material={scene.materials.trim} castShadow />
      <CanfrancBatchedBoxes name="open-timber-room-doors" boxes={b.oak} material={scene.materials.oak} castShadow />
      <CanfrancBatchedBoxes name="door-brassware" boxes={b.brass} material={scene.materials.brass} />
      <CanfrancBatchedBoxes name="enamelled-room-number-plates" boxes={b.enamel} material={scene.materials.enamel} />
      <CanfrancBatchedBoxes name="worn-threshold-stones" boxes={b.floor} material={scene.materials.floor} receiveShadow />
    </group>
  );
}
