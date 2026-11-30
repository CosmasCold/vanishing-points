"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  ELEV,
  ESTATE_WALL_SPECS,
  VALLENCOURT_LAMP_POSITION,
  VALLENCOURT_SLABS,
  vallencourtTerrainHeight,
  type VallencourtSecretId,
} from "./vallencourtLayout";
import { VallencourtBatchGroup, type BatchedBoxSpec } from "./VallencourtBatchBuilder";
import type { VallencourtMaterialSet } from "./vallencourtMaterials";
import { box, slabBoxes } from "./vallencourtGeometry";

export interface VallencourtGroundsProps {
  materials: VallencourtMaterialSet;
  openSecrets: ReadonlySet<VallencourtSecretId>;
  visible?: boolean;
}

export default function VallencourtGrounds({ materials, openSecrets, visible = true }: VallencourtGroundsProps) {
  const terrainGeom = useMemo(() => {
    const geom = new THREE.PlaneGeometry(300, 300, 150, 150);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    const uv = geom.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // The house occupies its own excavation: drop the parkland under the footprint to the
      // bottom of B2 so no grass plane ever rises through an interior floor slab.
      const inHouse = x > -59 && x < 71 && z > -27 && z < 27;
      pos.setY(i, inHouse ? -12.2 : vallencourtTerrainHeight(x, z) - 0.015);
      uv.setXY(i, x * 0.16, z * 0.16);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => () => terrainGeom.dispose(), [terrainGeom]);

  const boxes = useMemo<BatchedBoxSpec[]>(() => {
    const b: BatchedBoxSpec[] = [];

    // Drives, forecourt and parterre walks
    b.push(
      box([4, 0.0, 95], [12.0, 0.05, 74], "wetGravel", { uv: 0.32 }),
      box([4, 0.0, 39], [104, 0.05, 42], "wetGravel", { uv: 0.32 }),
      box([-80, 0.0, -8], [24, 0.05, 40], "cobbleStone", { uv: 0.4 }),
      box([80, 0.0, 0], [26, 0.05, 26], "wetGravel", { uv: 0.34 }),
      box([79, 0.09, -24], [5.0, 0.06, 30], "wetGravel", { uv: 0.36 }),
      box([63.5, 0.16, 2], [13, 0.06, 16], "cobbleStone", { uv: 0.4 }),
    );

    // Gate piers and the ironwork spilling open across the avenue
    for (const sx of [-2.2, 10.2]) {
      b.push(
        box([sx, 2.3, 62.5], [1.6, 4.6, 1.6], "limestoneExterior", { uv: 0.36 }),
        box([sx, 4.8, 62.5], [1.9, 0.36, 1.9], "limestoneExterior", { uv: 0.36 }),
        box([sx, 5.3, 62.5], [0.7, 0.8, 0.7], "limestoneExterior", { uv: 0.36 }),
      );
    }
    b.push(
      box([-1.2, 1.8, 60.6], [0.09, 3.4, 3.4], "wroughtIron", { rotY: 0.22, uv: 0.5 }),
      box([9.2, 1.8, 60.6], [0.09, 3.4, 3.4], "wroughtIron", { rotY: -0.22, uv: 0.5 }),
    );

    // Estate walls, lodge, stables, orangery and mausoleum
    for (const w of ESTATE_WALL_SPECS) {
      const ops = [...(w.openings ?? [])].sort((a, c) => a.at - c.at);
      let cursor = w.from;
      const push = (a: number, c: number) => {
        if (c - a < 0.02) return;
        b.push(
          w.axis === "x"
            ? box([(a + c) / 2, (w.minY + w.maxY) / 2, w.pos], [c - a, w.maxY - w.minY, w.thickness], "limestoneExterior", { uv: 0.3 })
            : box([w.pos, (w.minY + w.maxY) / 2, (a + c) / 2], [w.thickness, w.maxY - w.minY, c - a], "limestoneExterior", { uv: 0.3 }),
        );
      };
      for (const op of ops) {
        const o0 = Math.max(w.from, op.at - op.width / 2);
        const o1 = Math.min(w.to, op.at + op.width / 2);
        push(cursor, o0);
        const lintelFrom = op.at - op.width / 2;
        const lintelTo = op.at + op.width / 2;
        if (w.maxY - w.minY > 3.2) {
          b.push(
            w.axis === "x"
              ? box([op.at, w.maxY - 0.9, w.pos], [lintelTo - lintelFrom, 1.8, w.thickness], "limestoneExterior", { uv: 0.3 })
              : box([w.pos, w.maxY - 0.9, op.at], [w.thickness, 1.8, lintelTo - lintelFrom], "limestoneExterior", { uv: 0.3 }),
          );
        }
        cursor = Math.max(cursor, o1);
      }
      push(cursor, w.to);
    }

    for (const s of VALLENCOURT_SLABS) {
      if (s.level !== "grounds") continue;
      const mat = s.id === "slab_carriage_barn" || s.id === "slab_gatehouse_floor" ? "cobbleStone" : "limestoneExterior";
      b.push(...slabBoxes(s.rect, s.y, 0.35, mat, s.holes ?? []));
    }

    // Keeper's lodge roof and counter
    b.push(
      box([-10.25, 4.7, 62.75], [10.6, 0.3, 10.6], "slateRoof", { uv: 0.28 }),
      box([-10.25, 5.7, 62.75], [7.8, 1.6, 7.8], "slateRoof", { uv: 0.28 }),
      box([-13.5, 6.4, 65.5], [1.0, 2.8, 1.0], "brickChimney", { uv: 0.4 }),
      box([-12.0, 1.05, 63.0], [2.4, 0.8, 1.1], "oakPanel", { uv: 0.4 }),
    );

    // Stables: trusses, stalls, hay loft
    b.push(
      box([-81, 5.8, -9], [26, 0.3, 44], "slateRoof", { uv: 0.24 }),
      box([-81, 7.0, -9], [19, 2.4, 42], "slateRoof", { uv: 0.24 }),
    );
    for (const sz of [-24, -16, -8, 0, 8]) {
      b.push(
        box([-84, 1.5, sz], [14, 2.6, 0.2], "oakPanel", { uv: 0.4 }),
        box([-80, 2.9, sz], [0.26, 5.4, 0.26], "oakPanel", { uv: 0.4 }),
      );
    }

    // Orangery: brick plinth, cast-iron ribs, glass
    b.push(
      box([81, 0.9, -11], [22, 1.3, 0.4], "brickChimney", { uv: 0.4 }),
      box([81, 0.9, 11], [22, 1.3, 0.4], "brickChimney", { uv: 0.4 }),
      box([92, 0.9, 0], [0.4, 1.3, 22], "brickChimney", { uv: 0.4 }),
      box([70, 0.9, 0], [0.4, 1.3, 22], "brickChimney", { uv: 0.4 }),
    );
    for (let z = -10; z <= 10; z += 4) {
      b.push(
        box([70, 3.7, z], [0.16, 4.4, 0.16], "wroughtIron", { uv: 0.5 }),
        box([92, 3.7, z], [0.16, 4.4, 0.16], "wroughtIron", { uv: 0.5 }),
        box([81, 6.0, z], [22.4, 0.16, 0.16], "wroughtIron", { uv: 0.5 }),
      );
    }
    b.push(
      box([75.5, 6.4, 0], [11.2, 0.08, 22.4], "glassPane", { rotZ: 0.16, uv: 0.4 }),
      box([86.5, 6.4, 0], [11.2, 0.08, 22.4], "glassPane", { rotZ: -0.16, uv: 0.4 }),
      box([81, 3.7, 11], [22, 4.4, 0.06], "glassPane", { uv: 0.4 }),
      box([92, 3.7, 0], [0.06, 4.4, 22], "glassPane", { uv: 0.4 }),
      box([87, 1.0, 2], [2.4, 0.16, 14], "brickChimney", { uv: 0.5 }),
      box([77, 1.0, -8], [10, 0.16, 2.0], "brickChimney", { uv: 0.5 }),
    );

    // Mausoleum: pedimented chapel with columns and cenotaph
    b.push(
      box([79, 5.5, -45], [14.5, 0.4, 18.5], "limestoneExterior", { uv: 0.34 }),
      box([74.5, 6.5, -45], [7.0, 0.35, 18.0], "slateRoof", { rotZ: 0.34, uv: 0.34 }),
      box([83.5, 6.5, -45], [7.0, 0.35, 18.0], "slateRoof", { rotZ: -0.34, uv: 0.34 }),
      box([75.6, 2.9, -35.6], [0.7, 5.4, 0.7], "limestoneExterior", { uv: 0.4 }),
      box([82.4, 2.9, -35.6], [0.7, 5.4, 0.7], "limestoneExterior", { uv: 0.4 }),
      box([73.6, 1.2, -47], [2.4, 1.9, 4.4], "limestoneExterior", { uv: 0.4 }),
      box([84.4, 1.2, -47], [2.4, 1.9, 4.4], "limestoneExterior", { uv: 0.4 }),
    );
    // Cenotaph slab: slides aside once the mausoleum secret is opened
    if (!openSecrets.has("secret_mausoleum_slab")) {
      b.push(box([77.25, 0.75, -38.2], [3.5, 0.95, 3.8], "limestoneExterior", { uv: 0.34 }));
    } else {
      b.push(box([80.2, 0.7, -41.5], [2.2, 0.9, 3.2], "limestoneExterior", { uv: 0.34 }));
    }

    // Parterre hedges and gravel borders framing the approach
    for (let i = 0; i < 6; i++) {
      b.push(
        box([-40 + i * 2.6, 0.45, 51], [2.0, 0.9, 5.0], "dampGrassEarth", { uv: 0.5 }),
        box([42 + i * 2.6, 0.45, 51], [2.0, 0.9, 5.0], "dampGrassEarth", { uv: 0.5 }),
      );
    }

    return b;
  }, [openSecrets]);

  return (
    <group name="vallencourt-grounds" visible={visible}>
      <mesh geometry={terrainGeom} material={materials.materials.dampGrassEarth} receiveShadow />
      <VallencourtBatchGroup name="grounds-architecture" boxes={boxes} materials={materials} />

      {[
        { pos: [-2.0, 0.03, 88], s: [1.4, 1, 2.2], rot: 0.25 },
        { pos: [2.4, 0.03, 74], s: [1.6, 1, 2.4], rot: -0.4 },
        { pos: [-12.0, 0.03, 45], s: [2.2, 1, 1.5], rot: 0.65 },
        { pos: [13.0, 0.03, 30], s: [1.8, 1, 2.3], rot: -0.3 },
        { pos: [-62.0, 0.03, 8], s: [2.0, 1, 1.6], rot: 0.5 },
      ].map((p, i) => (
        <mesh
          key={`puddle-${i}`}
          position={p.pos as [number, number, number]}
          rotation={[-Math.PI / 2, 0, p.rot]}
          scale={[p.s[0], p.s[2], 1]}
          material={materials.materials.waterPuddle}
          receiveShadow
        >
          <circleGeometry args={[1, 20]} />
        </mesh>
      ))}

      {/* Forecourt fountain on the approach axis */}
      <group name="forecourt-fountain" position={[4, 0, 40]}>
        <mesh position={[0, 0.34, 0]} material={materials.materials.limestoneExterior} castShadow receiveShadow>
          <cylinderGeometry args={[3.6, 3.9, 0.68, 14]} />
        </mesh>
        <mesh position={[0, 0.46, 0]} material={materials.materials.cellarVaultStone} receiveShadow>
          <cylinderGeometry args={[3.0, 3.0, 0.48, 14]} />
        </mesh>
        <mesh position={[0, 1.05, 0]} material={materials.materials.limestoneExterior} castShadow receiveShadow>
          <cylinderGeometry args={[0.46, 0.7, 1.5, 10]} />
        </mesh>
        <mesh position={[0, 1.78, 0]} material={materials.materials.limestoneExterior} castShadow receiveShadow>
          <cylinderGeometry args={[1.55, 0.66, 0.38, 12]} />
        </mesh>
        <mesh position={[0, 2.2, 0]} material={materials.materials.limestoneExterior} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.38, 0.6, 8]} />
        </mesh>
      </group>

      <group name="vallencourt-return-lamp" position={[VALLENCOURT_LAMP_POSITION[0], 2.75, VALLENCOURT_LAMP_POSITION[2]]}>
        <mesh material={materials.materials.wroughtIron} position={[0.5, 0.15, 0]}>
          <boxGeometry args={[1.0, 0.09, 0.09]} />
        </mesh>
        <mesh material={materials.materials.tarnishedBrass} position={[0, -0.05, 0]}>
          <cylinderGeometry args={[0.18, 0.24, 0.14, 6]} />
        </mesh>
        <mesh position={[0, -0.36, 0]}>
          <cylinderGeometry args={[0.18, 0.12, 0.46, 6]} />
          <meshStandardMaterial color="#ffca7a" emissive="#ffa644" emissiveIntensity={2.6} roughness={0.2} />
        </mesh>
      </group>
      <group name="grounds-datum" userData={{ ground: ELEV.GROUND }} />
    </group>
  );
}
