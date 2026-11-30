"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, CanfrancBatchedShapes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { createCanfrancStoneBaluster } from "./canfrancRealismGeometry";
import { VESTIBULE_STAIR } from "./canfrancSpatialPlan";

/**
 * CANFRANC — MONUMENTAL VESTIBULE STAIR (V10)
 *
 * Reconstructed from the 1990 and 2013 archival interiors of the vestíbulo and
 * the 2017 Aragón Pliego de Prescripciones Técnicas:
 *  - an 8.0 x 3.4 m rectangular well centred on the hall axis, hard against the
 *    north end wall, with a single straight 7.0 m marble flight descending
 *    down the north end of the hall into the north underpass;
 *  - pale polished marble treads with worn nosings;
 *  - a continuous marble balustrade of turned balusters, square piers, plinth
 *    and moulded handrail on the north, south and west edges, open on the east
 *    where the flight begins;
 *  - white glazed tile lining with a dark plinth, and the original enamelled
 *    "SALIDA" plate at the bottom landing.
 *
 * All dimensions come from canfrancSpatialPlan, so the treads, the walkable
 * ramp and the collision edges cannot drift apart.
 */
export function CanfrancVestibuleStair() {
  const scene = useMemo(() => {
    const marble = new THREE.MeshStandardMaterial({
      color: "#d9cfba",
      roughness: 0.42,
      metalness: 0.02,
      name: "canfranc-vestibule-stair-polished-marble",
    });
    const marbleWorn = new THREE.MeshStandardMaterial({
      color: "#c3b7a0",
      roughness: 0.58,
      name: "canfranc-vestibule-stair-worn-nosing-marble",
    });
    const tile = new THREE.MeshStandardMaterial({
      color: "#e7ece4",
      roughness: 0.3,
      name: "canfranc-vestibule-stair-glazed-tile",
    });
    const tileDark = new THREE.MeshStandardMaterial({
      color: "#2b3531",
      roughness: 0.48,
      name: "canfranc-vestibule-stair-dark-plinth-tile",
    });
    const iron = new THREE.MeshStandardMaterial({
      color: "#232a27",
      roughness: 0.7,
      metalness: 0.6,
      name: "canfranc-vestibule-stair-cast-iron",
    });
    const enamel = new THREE.MeshStandardMaterial({
      color: "#173a63",
      roughness: 0.34,
      name: "canfranc-vestibule-stair-enamel-sign",
    });
    const enamelWhite = new THREE.MeshStandardMaterial({
      color: "#eef1e6",
      roughness: 0.4,
      name: "canfranc-vestibule-stair-sign-lettering",
    });
    const lamp = new THREE.MeshStandardMaterial({
      color: "#fdf4de",
      emissive: "#ffdda2",
      emissiveIntensity: 0.7,
      roughness: 0.3,
      name: "canfranc-vestibule-stair-bulkhead-lamp",
    });
    // Enamelled "SALIDA" plate: real lettering drawn on a canvas, so it
    // reads at player distance instead of resolving into white bars.
    const signCanvas = typeof document === "undefined" ? null : document.createElement("canvas");
    if (signCanvas) {
      signCanvas.width = 512;
      signCanvas.height = 152;
    }
    const ctx = signCanvas?.getContext("2d") ?? null;
    if (ctx && signCanvas) {
      ctx.fillStyle = "#173a63";
      ctx.fillRect(0, 0, 512, 152);
      ctx.strokeStyle = "#eef1e6";
      ctx.lineWidth = 7;
      ctx.strokeRect(9, 9, 494, 134);
      ctx.fillStyle = "#eef1e6";
      ctx.font = 'bold 72px "Arial Narrow", Arial, Helvetica, sans-serif';
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText("SALIDA", 34, 82);
      // Arrow pointing up the flight, toward the hall.
      ctx.beginPath();
      ctx.moveTo(490, 82);
      ctx.lineTo(414, 40);
      ctx.lineTo(414, 66);
      ctx.lineTo(360, 66);
      ctx.lineTo(360, 98);
      ctx.lineTo(414, 98);
      ctx.lineTo(414, 124);
      ctx.closePath();
      ctx.fill();
    }
    const signTexture = signCanvas ? new THREE.CanvasTexture(signCanvas) : null;
    if (signTexture) {
      signTexture.colorSpace = THREE.SRGBColorSpace;
      signTexture.anisotropy = 4;
      signTexture.needsUpdate = true;
    }
    const signFace = new THREE.MeshStandardMaterial({
      map: signTexture ?? undefined,
      color: "#ffffff",
      roughness: 0.34,
      metalness: 0.02,
      name: "canfranc-vestibule-stair-enamel-sign-face",
    });
    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(marble, surfaceAtlas, "cutstone");
    applyCanfrancSurfaceWeathering(marbleWorn, surfaceAtlas, "cutstone");
    applyCanfrancSurfaceWeathering(tile, surfaceAtlas, "plaster");
    applyCanfrancSurfaceWeathering(tileDark, surfaceAtlas, "foundation");

    const boxes: Record<string, CanfrancBox[]> = {
      marble: [], marbleWorn: [], tile: [], tileDark: [], iron: [], enamel: [], enamelWhite: [], lamp: [],
    };
    const add = (k: string, b: CanfrancBox) => boxes[k].push(b);

    const vs = VESTIBULE_STAIR;
    const wellWidth = vs.x1 - vs.x0;
    const depth = vs.z1 - vs.z0;
    const midX = (vs.x0 + vs.x1) / 2;
    const midZ = (vs.z0 + vs.z1) / 2;
    const run = (vs.topZ - vs.bottomZ) / vs.steps;
    const rise = (vs.yTop - vs.yBottom) / vs.steps;

    // ---------------------------------------------------------------------
    // Flight: 24 marble treads with worn nosings, descending south to north.
    // Each tread is a solid block seated on the well floor, not a plane.
    // ---------------------------------------------------------------------
    for (let i = 0; i < vs.steps; i++) {
      const zFront = vs.topZ - run * i;
      const yTop = vs.yTop - rise * (i + 1);
      add("marble", [midX, yTop - 0.28, zFront - run / 2, wellWidth - 0.04, 0.56, run + 0.012]);
      add("marbleWorn", [midX, yTop - 0.009, zFront - 0.031, wellWidth - 0.1, 0.022, 0.062]);
      add("tileDark", [midX, yTop - 0.075, zFront + 0.008, wellWidth - 0.16, 0.026, 0.012]);
    }
    // Solid mass under the flight, seen from the underpass below.
    add("tileDark", [midX, vs.yBottom - 0.12, midZ, wellWidth, 0.24, depth]);
    // Bottom landing, continuous with the underpass floor.
    add("marble", [(vs.landing.x0 + vs.landing.x1) / 2, vs.yBottom - 0.1, (vs.landing.z0 + vs.landing.z1) / 2, vs.landing.x1 - vs.landing.x0, 0.2, vs.landing.z1 - vs.landing.z0]);
    // Damp drainage channel and inspection grate against the west wall.
    add("tileDark", [vs.x0 + 0.24, vs.yBottom + 0.002, midZ, 0.34, 0.014, depth - 0.16]);
    for (let z = vs.z0 + 0.1; z < vs.z1 - 0.06; z += 0.16) {
      add("iron", [vs.x0 + 0.24, vs.yBottom + 0.014, z, 0.3, 0.012, 0.028]);
    }

    // ---------------------------------------------------------------------
    // Well lining: glazed tile on the two long sides and the north end wall,
    // dark plinth, tile course joints and a marble coping at floor level.
    // ---------------------------------------------------------------------
    for (const x of [vs.x0 - 0.11, vs.x1 + 0.11]) {
      add("tile", [x, -2.1, midZ, 0.22, 4.2, depth]);
      add("tileDark", [x, -3.78, midZ, 0.24, 0.86, depth]);
      for (let y = -3.3; y < -0.2; y += 0.3) {
        add("tileDark", [x + (x < midX ? 0.115 : -0.115), y, midZ, 0.012, 0.014, depth]);
      }
      add("marble", [x + (x < midX ? -0.04 : 0.04), 0.035, midZ, 0.34, 0.07, depth + 0.8]);
      // Bulkhead lamps lighting the descent.
      for (const z of [-15.8, -12.4]) {
        add("iron", [x + (x < midX ? 0.12 : -0.12), -1.6, z, 0.1, 0.2, 0.3]);
        add("lamp", [x + (x < midX ? 0.19 : -0.19), -1.61, z, 0.1, 0.13, 0.22]);
      }
    }
    // North end wall carries the exit sign; the south edge stays open to the
    // hall so the entry is legible and does not consume the central aisle.
    add("marble", [midX, 0.035, vs.z0 - 0.04, wellWidth + 0.8, 0.07, 0.34]);
    add("tile", [midX, -1.15, vs.z0 - 0.1, wellWidth + 0.44, 2.3, 0.2]);
    add("tileDark", [midX, -3.78, vs.z0 - 0.1, wellWidth + 0.44, 0.86, 0.22]);

    // ---------------------------------------------------------------------
    // Marble balustrade: two long side rails and a north return; the south
    // edge remains open as the hall entry.
    // ---------------------------------------------------------------------
    const plinthH = 0.2;
    const railY = 1.02;
    add("marble", [vs.x0 - 0.18, plinthH / 2, midZ, 0.4, plinthH, depth]);
    add("marble", [vs.x1 + 0.18, plinthH / 2, midZ, 0.4, plinthH, depth]);
    add("marble", [midX, plinthH / 2, vs.z0 - 0.18, wellWidth + 0.76, plinthH, 0.4]);

    const piers: [number, number][] = [
      [vs.x0 - 0.18, vs.z0 - 0.18],
      [vs.x1 + 0.18, vs.z0 - 0.18],
      [vs.x0 - 0.18, vs.z1 + 0.18],
      [vs.x1 + 0.18, vs.z1 + 0.18],
      [midX, vs.z0 - 0.18],
      [midX, vs.z1 + 0.18],
      [vs.x0 - 0.18, midZ],
    ];
    for (const [px, pz] of piers) {
      add("marble", [px, 0.08, pz, 0.54, 0.16, 0.54]);
      add("marble", [px, 0.2, pz, 0.46, 0.08, 0.46]);
      add("marbleWorn", [px, 0.62, pz, 0.4, 0.78, 0.4]);
      add("marble", [px, 1.05, pz, 0.46, 0.08, 0.46]);
      add("marble", [px, 1.13, pz, 0.54, 0.08, 0.54]);
    }

    const balusters: CanfrancBox[] = [];
    const clear = 0.62;
    const spacing = 0.3;
    const runBalusters = (from: number, to: number, place: (t: number) => [number, number]) => {
      const lo = Math.min(from, to) + clear;
      const hi = Math.max(from, to) - clear;
      const count = Math.max(1, Math.floor((hi - lo) / spacing));
      const step = (hi - lo) / count;
      for (let i = 0; i <= count; i++) {
        const [x, z] = place(lo + i * step);
        balusters.push([x, plinthH, z, 1, 1, 1]);
      }
    };
    runBalusters(vs.z0, vs.z1, (t) => [vs.x0 - 0.18, t]);
    runBalusters(vs.z0, vs.z1, (t) => [vs.x1 + 0.18, t]);
    runBalusters(vs.x0, vs.x1, (t) => [t, vs.z0 - 0.18]);

    // Moulded handrail extruded from a classical ovolo/cavetto section.
    const railProfile = () => {
      const s = new THREE.Shape();
      s.moveTo(-0.17, 0);
      s.lineTo(0.17, 0);
      s.lineTo(0.17, 0.03);
      s.quadraticCurveTo(0.17, 0.055, 0.142, 0.072);
      s.lineTo(0.058, 0.132);
      s.quadraticCurveTo(0.042, 0.15, 0.022, 0.15);
      s.lineTo(-0.022, 0.15);
      s.quadraticCurveTo(-0.042, 0.15, -0.058, 0.132);
      s.lineTo(-0.142, 0.072);
      s.quadraticCurveTo(-0.17, 0.055, -0.17, 0.03);
      s.closePath();
      return s;
    };
    const railGeometry = (length: number) => {
      const g = new THREE.ExtrudeGeometry(railProfile(), {
        depth: length,
        steps: 1,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
        curveSegments: 6,
      });
      g.translate(0, 0, -length / 2);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      return g;
    };
    const longRail = railGeometry(depth + 0.36);
    const shortRail = railGeometry(wellWidth);

    // ---------------------------------------------------------------------
    // Enamelled "SALIDA" plate on the north end wall at the bottom landing,
    // matching the 1990 photograph: navy ground, white border, arrow and
    // lettering in relief.
    // ---------------------------------------------------------------------
    // Mounted on the north lining at the foot of the flight, facing the stair.
    const signX = 0;
    const signY = -3.3;
    const signZ = vs.z0 + 0.02;
    // Enamelled backing plate with a cast lip, and the printed face on top.
    add("enamel", [signX, signY, signZ, 1.02, 0.3, 0.03]);
    add("enamelWhite", [signX, signY, signZ + 0.017, 0.965, 0.255, 0.008]);

    return {
      materials: { marble, marbleWorn, tile, tileDark, iron, enamel, enamelWhite, lamp, signFace },
      surfaceAtlas,
      boxes,
      balusters,
      balusterGeo: createCanfrancStoneBaluster(),
      longRail,
      shortRail,
      railY,
      signTexture,
      signX,
      signY,
      signZ,
    };
  }, []);

  useEffect(() => () => {
    Object.values(scene.materials).forEach((m) => m.dispose());
    scene.surfaceAtlas.dispose();
    scene.balusterGeo.dispose();
    scene.signTexture?.dispose();
    scene.materials.signFace.dispose();
    scene.longRail.dispose();
    scene.shortRail.dispose();
  }, [scene]);

  const b = scene.boxes;
  const m = scene.materials;
  const vs = VESTIBULE_STAIR;
  const midZ = (vs.z0 + vs.z1) / 2;
  const midX = (vs.x0 + vs.x1) / 2;

  return (
    <group name="canfranc-vestibule-monumental-stair-v10">
      <CanfrancBatchedBoxes name="vestibule-stair-marble-treads-landing-coping" boxes={b.marble} material={m.marble} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="vestibule-stair-worn-nosings-pier-shafts" boxes={b.marbleWorn} material={m.marbleWorn} receiveShadow />
      <CanfrancBatchedBoxes name="vestibule-stair-glazed-tile-lining" boxes={b.tile} material={m.tile} receiveShadow />
      <CanfrancBatchedBoxes name="vestibule-stair-dark-plinth-and-joints" boxes={b.tileDark} material={m.tileDark} receiveShadow />
      <CanfrancBatchedBoxes name="vestibule-stair-cast-iron-grates-fittings" boxes={b.iron} material={m.iron} castShadow />
      <CanfrancBatchedBoxes name="vestibule-stair-enamel-sign" boxes={b.enamel} material={m.enamel} />
      <CanfrancBatchedBoxes name="vestibule-stair-sign-lettering-and-arrow" boxes={b.enamelWhite} material={m.enamelWhite} />
      <mesh
        name="vestibule-stair-salida-enamel-face"
        position={[scene.signX, scene.signY, scene.signZ + 0.023]}
        material={m.signFace}
      >
        <planeGeometry args={[0.97, 0.288]} />
      </mesh>
      <CanfrancBatchedBoxes name="vestibule-stair-bulkhead-lamps" boxes={b.lamp} material={m.lamp} />
      <CanfrancBatchedShapes
        name="vestibule-stair-turned-marble-balusters"
        geometry={scene.balusterGeo}
        transforms={scene.balusters}
        material={m.marble}
        castShadow
        receiveShadow
      />
      {/* Moulded handrails: north, south and west runs. */}
      <mesh
        name="vestibule-stair-north-moulded-handrail"
        geometry={scene.longRail}
        material={m.marble}
        position={[vs.x0 - 0.18, scene.railY, midZ]}
        castShadow
      />
      <mesh
        name="vestibule-stair-south-moulded-handrail"
        geometry={scene.longRail}
        material={m.marble}
        position={[vs.x1 + 0.18, scene.railY, midZ]}
        castShadow
      />
      <mesh
        name="vestibule-stair-west-moulded-handrail"
        geometry={scene.shortRail}
        material={m.marble}
        position={[midX, scene.railY, vs.z0 - 0.18]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
      />
      {/* Warm low light at the foot of the flight, as photographed in 1990. */}
      <pointLight
        name="vestibule-stair-landing-lamp-light"
        position={[vs.x0 + 0.4, -3.0, midZ]}
        color="#ffdda8"
        intensity={7}
        distance={7}
        decay={2}
      />
    </group>
  );
}
