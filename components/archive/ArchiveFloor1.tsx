"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getSharedTexture, releaseSharedTexture } from "@/lib/sharedTextureCache";

import { invalidateMovingShadowCaster, registerShadowLight } from "@/hooks/useShadowOptimization";
import {
  ARCHIVE_FLOOR1_DOORS,
  ARCHIVE_FLOOR1_ORIGIN,
  ARCHIVE_FLOOR1_WORLD_BOUNDS,
} from "@/lib/archive/archiveFloor1Layout";
import { useRegisterInteractable } from "./room/ArchiveInteractionRegistry";
import { batchStaticArchiveMeshes } from "./room/ArchiveMaterialBatch";
type InstancedGltfPlacement = { position: readonly [number, number, number]; height: number; rotationY?: number };
import { getCachedGltfBounds } from "./room/ArchiveRoomShared";
import { ArchiveDoubleHungWindow } from "./room/ArchiveWindowAssembly";
import { InstitutionalHallwayDoor } from "./corridor/ArchiveCorridorNetwork";

type Point3 = readonly [number, number, number];
type WallBox = readonly [x: number, y: number, z: number, width: number, height: number, depth: number];

const WALL_HEIGHT = 3.2;
const WALL_THICKNESS = 0.24;
const DESK_PATH = "/objects/archive/victorian_style_tabledesk.glb";
const CHAIR_PATH = "/objects/archive/victorian_chair.glb";
const CABINET_PATH = "/objects/archive/victorian_cabinet.glb";
const BOOKSHELF_PATH = "/objects/archive/victorian_bookshelf.glb";
const CEILING_LAMP_A_PATH = "/objects/archive/late_1800s_ceiling_lamps_type_a.glb";
const INKWELL_PATH = "/objects/archive/inkwell_and_nibpen.glb";
const DESK_LAMP_PATH = "/objects/archive/desk_lamp.glb";
const OLD_DESK_LAMP_PATH = "/objects/archive/old_desk_lamp.glb";
const OLD_TABLE_LAMP_PATH = "/objects/archive/old_table_lamp_v02.glb";
const DOC_BOX_PATH = "/objects/archive/box_for_documents_or_other_papers..glb";

const FLOOR1_DESK_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [7.2, 0, -12.4], height: 1.24, rotationY: Math.PI },
  { position: [-5.0, 0, -6.0], height: 1.12, rotationY: Math.PI },
  { position: [-5.0, 0, -1.7], height: 1.12, rotationY: Math.PI },
  { position: [-9.0, 0, -5.95], height: 1.12, rotationY: Math.PI },
  { position: [-9.0, 0, -1.72], height: 1.12, rotationY: Math.PI },
  { position: [9.0, 0, -6.55], height: 1.12 },
];

const FLOOR1_CABINET_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [10.2, 0, -9.1], height: 2.35, rotationY: Math.PI / 2 },
  { position: [-6.2, 0, -0.85], height: 2.32, rotationY: Math.PI / 2 },
  { position: [-10.15, 0, -4.45], height: 2.28, rotationY: Math.PI / 2 },
  { position: [-10.15, 0, -0.82], height: 2.3, rotationY: Math.PI / 2 },
  { position: [3.55, 0, -0.82], height: 2.28, rotationY: Math.PI / 2 },
  { position: [10.2, 0, -1.9], height: 2.4, rotationY: Math.PI / 2 },
];

const FLOOR1_BOOKSHELF_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [10.05, 0, -13.7], height: 2.56, rotationY: Math.PI / 2 },
  ...[-3.25, -2.2, -1.15, -0.1].map((z): InstancedGltfPlacement => ({
    position: [8.08, 0, z],
    height: 2.58,
    rotationY: Math.PI / 2,
  })),
];

const FLOOR1_CHAIR_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-2.35, 0, -13.6], height: 1.08, rotationY: Math.PI / 2 },
  { position: [2.35, 0, -13.6], height: 1.08, rotationY: -Math.PI / 2 },
  { position: [-2.35, 0, -15.0], height: 1.08, rotationY: Math.PI / 2 },
  { position: [2.35, 0, -15.0], height: 1.08, rotationY: -Math.PI / 2 },
  ...[-9.1, -7.4, -5.7].map((x): InstancedGltfPlacement => ({
    position: [x, 0, -10.12],
    height: 1.06,
    rotationY: Math.PI,
  })),
  ...[-9.1, -7.4, -5.7].map((x): InstancedGltfPlacement => ({
    position: [x, 0, -12.68],
    height: 1.06,
  })),
  { position: [-7.4, 0, -13.52], height: 1.06, rotationY: Math.PI / 2 },
  { position: [-7.4, 0, -9.25], height: 1.06, rotationY: -Math.PI / 2 },
  { position: [7.2, 0, -13.55], height: 1.13 },
  { position: [5.5, 0, -11.35], height: 1.08, rotationY: Math.PI / 2 },
  { position: [8.8, 0, -11.35], height: 1.08, rotationY: -Math.PI / 2 },
  { position: [-5.0, 0, -6.95], height: 1.05 },
  { position: [-5.0, 0, -2.65], height: 1.05 },
  { position: [-9.0, 0, -6.9], height: 1.05 },
  { position: [-9.0, 0, -2.65], height: 1.05 },
  { position: [5.0, 0, -4.68], height: 1.05, rotationY: Math.PI },
];

const FLOOR1_CEILING_LAMP_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-5.4, 1.7, -17.5], height: 1.0 },
  { position: [5.4, 1.7, -12.0], height: 1.0 },
];

const FLOOR1_INKWELL_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [0.38, 1.13, -10.5], height: 0.24 },
  { position: [-6.3, 0.85, -11.4], height: 0.2 },
  { position: [-5.2, 1.12, -6.0], height: 0.2 },
  { position: [-9.75, 1.12, -5.9], height: 0.2 },
];

const FLOOR1_DESK_LAMP_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-0.88, 1.13, -10.52], height: 0.42 },
  { position: [-9.82, 1.12, -1.72], height: 0.42 },
];

const FLOOR1_OLD_DESK_LAMP_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-4.4, 1.12, -5.9], height: 0.44 },
  { position: [5.72, 0.96, -3.45], height: 0.45 },
];

const FLOOR1_OLD_TABLE_LAMP_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [8.0, 1.24, -12.15], height: 0.52 },
  { position: [9.85, 1.12, -6.2], height: 0.48 },
];

const FLOOR1_DOC_BOX_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [9.7, 1.12, -6.52], height: 0.35 },
  { position: [8.3, 0.84, -3.0], height: 0.36 },
];

function createMarbleTexture(): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the Floor 1 marble texture.");

  context.fillStyle = "#cfc8b9";
  context.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 17381;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let vein = 0; vein < 15; vein += 1) {
    const startX = random() * canvas.width;
    const startY = random() * canvas.height;
    const endX = Math.min(canvas.width, startX + 180 + random() * 480);
    const endY = Math.min(canvas.height, startY + 120 + random() * 400);
    context.beginPath();
    context.moveTo(startX, startY);
    context.bezierCurveTo(
      startX + (random() - 0.5) * 260,
      startY + 60 + random() * 180,
      endX - 80 + (random() - 0.5) * 240,
      endY - 40 + (random() - 0.5) * 180,
      endX,
      endY,
    );
    context.strokeStyle = `rgba(94, 88, 79, ${0.08 + random() * 0.12})`;
    context.lineWidth = 1.5 + random() * 4;
    context.stroke();
    context.strokeStyle = "rgba(244, 239, 226, 0.22)";
    context.lineWidth = 1;
    context.stroke();
  }
  for (let fleck = 0; fleck < 1700; fleck += 1) {
    const tone = random() > 0.5 ? "255, 249, 235" : "83, 78, 70";
    context.fillStyle = `rgba(${tone}, ${random() * 0.055})`;
    context.fillRect(random() * canvas.width, random() * canvas.height, 1 + random() * 2, 1 + random() * 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 4);
  texture.anisotropy = 8;
  return texture;
}

function createNightTexture(): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the Floor 1 exterior window texture.");

  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#0b1722");
  sky.addColorStop(0.55, "#233340");
  sky.addColorStop(1, "#111a22");
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const skyline = [
    [0, 340, 112, 172], [101, 304, 143, 208], [224, 365, 108, 147],
    [318, 291, 161, 221], [462, 340, 119, 172], [561, 312, 169, 200],
    [690, 352, 88, 160],
  ] as const;
  skyline.forEach(([x, y, width, height], index) => {
    context.fillStyle = index % 2 ? "#111923" : "#18232c";
    context.fillRect(x, y, width, height);
    for (let wx = x + 12; wx < x + width - 8; wx += 24) {
      for (let wy = y + 15; wy < y + height - 12; wy += 29) {
        context.fillStyle = (wx + wy) % 3 === 0 ? "rgba(209, 175, 117, 0.33)" : "rgba(131, 167, 187, 0.2)";
        context.fillRect(wx, wy, 6, 9);
      }
    }
  });

  let seed = 44107;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  context.lineWidth = 1;
  for (let index = 0; index < 620; index += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const length = 9 + random() * 27;
    context.strokeStyle = `rgba(185, 210, 221, ${0.08 + random() * 0.17})`;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x - 2, y + length);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(`Unable to create the Floor 1 ${title} sign texture.`);
  context.fillStyle = "#28231b";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#a4824d";
  context.lineWidth = 6;
  context.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
  context.fillStyle = "#e2d4b1";
  context.textAlign = "center";
  context.font = "600 38px Georgia, serif";
  context.fillText(title.toUpperCase(), canvas.width / 2, 82);
  context.fillStyle = "#b9a783";
  context.font = "20px Georgia, serif";
  context.fillText(subtitle.toUpperCase(), canvas.width / 2, 138);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createMonitorTexture(index: number): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the Floor 1 security monitor texture.");
  context.fillStyle = "#101711";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#7fa895";
  context.lineWidth = 2;
  context.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
  context.strokeStyle = "rgba(138, 187, 157, 0.25)";
  for (let y = 31; y < canvas.height - 18; y += 5) {
    context.beginPath();
    context.moveTo(20, y);
    context.lineTo(canvas.width - 20, y);
    context.stroke();
  }
  context.strokeStyle = "rgba(167, 205, 178, 0.5)";
  context.lineWidth = 3;
  const shift = index * 33;
  context.beginPath();
  context.moveTo(46 + shift, 298);
  context.lineTo(140 + shift, 238);
  context.lineTo(218 + shift, 266);
  context.lineTo(319 + shift, 174);
  context.lineTo(459, 211 + index * 16);
  context.stroke();
  context.fillStyle = "#9cb79c";
  context.font = "20px monospace";
  context.fillText(`CAM ${String(index + 1).padStart(2, "0")}  23:17:42`, 34, 54);
  context.fillStyle = "rgba(192, 215, 187, 0.65)";
  context.fillRect(canvas.width - 57, 34, 11, 11);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function mergedBoxes(boxes: readonly WallBox[]): THREE.BufferGeometry {
  const geometries = boxes.map(([x, y, z, width, height, depth]) => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    geometry.translate(x, y, z);
    return geometry;
  });
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error("Unable to batch the Floor 1 architectural walls.");
  merged.computeBoundingSphere();
  return merged;
}

function wallAlongX(z: number, startX: number, endX: number): WallBox {
  return [(startX + endX) / 2, WALL_HEIGHT / 2, z, endX - startX, WALL_HEIGHT, WALL_THICKNESS];
}

function wallAlongZ(x: number, startZ: number, endZ: number): WallBox {
  return [x, WALL_HEIGHT / 2, (startZ + endZ) / 2, WALL_THICKNESS, WALL_HEIGHT, endZ - startZ];
}

const FLOOR1_WALL_BOXES: WallBox[] = [
  wallAlongZ(-10.89, -19.2, 0),
  wallAlongZ(10.89, -19.2, 0),
  ...[[-11, -8.7], [-6.5, -5.1], [-2.9, -1.6], [1.6, 2.9], [5.1, 6.5], [8.7, 11]].map(
    ([start, end]) => wallAlongX(-19.08, start, end),
  ),
  ...[-8.7, -5.1, 2.9, 6.5].flatMap((x) => [
    [x + 1.1, 0.23, -19.08, 2.2, 0.46, WALL_THICKNESS] as WallBox,
    [x + 1.1, 2.94, -19.08, 2.2, 0.52, WALL_THICKNESS] as WallBox,
  ]),
  [0, 2.84, -19.08, 3.2, 0.72, WALL_THICKNESS],
  ...[[-11, -0.63], [0.63, 11]].map(([start, end]) => wallAlongX(-0.08, start, end)),
  [0, 2.84, -0.08, 1.26, 0.72, WALL_THICKNESS],
  ...[[-11, -1.2], [1.2, 11]].map(([start, end]) => wallAlongX(-15.8, start, end)),
  [0, 2.84, -15.8, 2.4, 0.72, WALL_THICKNESS],
  ...[[-11, -3], [3, 11]].map(([start, end]) => wallAlongX(-7.6, start, end)),
  ...[-3.8, 3.8].flatMap((x) => [
    wallAlongZ(x, -15.8, -11.875),
    wallAlongZ(x, -10.525, -7.6),
    [x, 2.84, -11.2, WALL_THICKNESS, 0.72, 1.35] as WallBox,
  ]),
  ...[-3, -6.8].flatMap((x) => [
    wallAlongZ(x, -7.6, -6.3),
    wallAlongZ(x, -5.1, -2.5),
    wallAlongZ(x, -1.3, 0),
    [x, 2.84, -5.7, WALL_THICKNESS, 0.72, 1.2] as WallBox,
    [x, 2.84, -1.9, WALL_THICKNESS, 0.72, 1.2] as WallBox,
  ]),
  wallAlongX(-3.8, -11, -3),
  ...[wallAlongZ(3, -7.6, -4.4), wallAlongZ(3, -3.2, 0), [3, 2.84, -3.8, WALL_THICKNESS, 0.72, 1.2] as WallBox],
  ...[wallAlongZ(7, -7.6, -6.3), wallAlongZ(7, -5.1, -3.8), [7, 2.84, -5.7, WALL_THICKNESS, 0.72, 1.2] as WallBox],
  wallAlongZ(7, -3.8, 0),
  wallAlongX(-3.8, 7, 8.325),
  wallAlongX(-3.8, 9.675, 11),
  [9, 2.84, -3.8, 1.35, 0.72, WALL_THICKNESS],
  ...[-8.8, -4.8, 0, 4.8, 8.8].flatMap((x) => [
    [x, 0.82, -16.35, 0.035, 0.08, 5.95] as WallBox,
    [x, 1.46, -16.35, 0.035, 0.08, 5.95] as WallBox,
  ]),
];

function Floor1Prop({
  path,
  position,
  height,
  rotationY = 0,
  castShadow = false,
  interactable,
}: {
  path: string;
  position: Point3;
  height: number;
  rotationY?: number;
  castShadow?: boolean;
  /** Registers the prop group as this interactable for the Archive raycast. */
  interactable?: string;
}) {
  const { scene } = useGLTF(path);
  const model = useMemo(() => {
    const { sizeY, centerX, minY, centerZ } = getCachedGltfBounds(scene);
    const clone = scene.clone(true);
    const scale = height / Math.max(sizeY, 0.001);
    clone.scale.setScalar(scale);
    clone.position.set(-centerX * scale, -minY * scale, -centerZ * scale);
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = castShadow;
      object.receiveShadow = true;
    });
    return clone;
  }, [castShadow, height, scene]);
  return (
    <group position={position} rotation={[0, rotationY, 0]} userData={interactable ? { interactable } : undefined}>
      <primitive object={model} />
    </group>
  );
}

const SHARED_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const SHARED_KNOB_SPHERE = new THREE.SphereGeometry(0.05, 14, 10);
const SHARED_ESCUTCHEON_CYL = new THREE.CylinderGeometry(0.036, 0.036, 0.026, 12);

function Floor1Door({
  position,
  rotationY = 0,
  keyLabel,
  interactionId,
  open,
  width,
  locked = false,
  materials,
}: {
  position: Point3;
  rotationY?: number;
  keyLabel: string;
  interactionId: string;
  open: boolean;
  width: number;
  locked?: boolean;
  materials: Floor1Materials;
}) {
  const pivot = useRef<THREE.Group>(null);
  const toggleDoor = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent("archive:toggle-hallway-door", { detail: { label: keyLabel } }),
    );
  }, [keyLabel]);
  useRegisterInteractable(pivot, locked ? null : interactionId);

  useEffect(() => {
    if (!pivot.current || locked) return;
    pivot.current.userData.onInteract = toggleDoor;
    return () => {
      if (pivot.current) delete pivot.current.userData.onInteract;
    };
  }, [locked, toggleDoor]);

  useFrame((state, delta) => {
    if (!pivot.current || locked) return;
    const target = open ? -Math.PI * 0.47 : 0;
    if (Math.abs(pivot.current.rotation.y - target) < 0.0005) {
      pivot.current.rotation.y = target;
      return;
    }
    pivot.current.rotation.y = THREE.MathUtils.damp(pivot.current.rotation.y, target, 7, delta);
    invalidateMovingShadowCaster(pivot.current, state.gl);
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[-width / 2 - 0.05, 1.34, 0]} scale={[0.1, 2.78, 0.16]} geometry={SHARED_UNIT_BOX} material={materials.darkWood} castShadow receiveShadow />
      <mesh position={[width / 2 + 0.05, 1.34, 0]} scale={[0.1, 2.78, 0.16]} geometry={SHARED_UNIT_BOX} material={materials.darkWood} castShadow receiveShadow />
      <mesh position={[0, 2.82, 0]} scale={[width + 0.2, 0.14, 0.16]} geometry={SHARED_UNIT_BOX} material={materials.darkWood} castShadow receiveShadow />
      <group ref={pivot} position={[-width / 2, 0, 0]} userData={{ archiveMovingPart: true }}>
        <mesh position={[width / 2, 1.31, 0]} scale={[width, 2.62, 0.09]} geometry={SHARED_UNIT_BOX} material={locked ? materials.iron : materials.wood} castShadow receiveShadow />
        {[0.68, 1.94].map((panelY) =>
          [-width * 0.23, width * 0.23].map((panelX) => (
            <group key={`${panelY}-${panelX}`} position={[width / 2 + panelX, panelY, 0.052]}>
              <mesh scale={[width * 0.34, 0.82, 0.018]} geometry={SHARED_UNIT_BOX} material={materials.darkWood} castShadow />
              <mesh position={[0, 0, 0.012]} scale={[width * 0.29, 0.72, 0.014]} geometry={SHARED_UNIT_BOX} material={materials.wood} />
            </group>
          )),
        )}
        {[0.34, 2.28].map((hingeY) => (
          <mesh key={hingeY} position={[0.04, hingeY, 0]} scale={[0.09, 0.14, 0.11]} geometry={SHARED_UNIT_BOX} material={materials.brass} />
        ))}
        <mesh position={[width - 0.14, 1.04, 0.088]} geometry={SHARED_KNOB_SPHERE} material={materials.brass} castShadow />
        <mesh position={[width - 0.14, 1.04, 0.047]} geometry={SHARED_ESCUTCHEON_CYL} material={materials.darkWood} />
        {locked && (
          <mesh position={[width / 2, 1.08, 0.058]} scale={[0.17, 0.28, 0.035]} geometry={SHARED_UNIT_BOX} material={materials.brass} />
        )}
      </group>
    </group>
  );
}

interface Floor1Materials {
  marble: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  windowView: THREE.MeshBasicMaterial;
  lampGlass: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  signs: Record<string, THREE.MeshBasicMaterial>;
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

function RoomSign({
  position,
  width,
  material,
  rotationY = 0,
}: {
  position: Point3;
  width: number;
  material: THREE.Material;
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={material}>
        <planeGeometry args={[width, 0.3]} />
      </mesh>
      <mesh position={[0, 0, -0.012]}>
        <boxGeometry args={[width + 0.16, 0.42, 0.035]} />
        <meshStandardMaterial color="#493a29" metalness={0.42} roughness={0.48} />
      </mesh>
    </group>
  );
}

function SecurityMonitor({
  position,
  texture,
}: {
  position: Point3;
  texture: THREE.Texture;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.66, 0.48, 0.46]} />
        <meshStandardMaterial color="#272722" roughness={0.54} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.2, 0.237]}>
        <planeGeometry args={[0.54, 0.34]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.09, 0.03]} castShadow>
        <boxGeometry args={[0.18, 0.12, 0.2]} />
        <meshStandardMaterial color="#36352f" roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.15, 0.03]}>
        <boxGeometry args={[0.44, 0.05, 0.28]} />
        <meshStandardMaterial color="#272722" roughness={0.6} />
      </mesh>
    </group>
  );
}

function AccessControlPanel({
  position,
  materials,
}: {
  position: Point3;
  materials: Floor1Materials;
}) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.32, 0.48, 0.09]} />
        <meshStandardMaterial color="#302d28" roughness={0.44} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.14, 0.051]} material={materials.iron}>
        <boxGeometry args={[0.22, 0.09, 0.02]} />
      </mesh>
      {[-0.06, 0, 0.06].flatMap((x) =>
        [-0.02, -0.1, -0.18].map((y) => (
          <mesh key={`${x}-${y}`} position={[x, y, 0.052]} material={materials.brass}>
            <cylinderGeometry args={[0.018, 0.018, 0.018, 10]} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.22, 0.055]}>
        <sphereGeometry args={[0.022, 10, 8]} />
        <meshStandardMaterial color="#bb563d" emissive="#6d241a" emissiveIntensity={0.65} />
      </mesh>
    </group>
  );
}

function Floor1Content({ openDoors }: { openDoors: ReadonlySet<string> }) {
  const marbleTexture = useMemo(createMarbleTexture, []);
  const nightTexture = useMemo(createNightTexture, []);
  const signTextures = useMemo(() => {
    const entries: [string, string, string][] = [
      ["vestibule", "Principal Entrance", "Visitor Registration"],
      ["reception", "Reception", "Visitor Services"],
      ["boardroom", "Boardroom", "Institutional Meetings"],
      ["director", "Director's Office", "Executive Administration"],
      ["secretariat", "Secretariat", "Office of Correspondence"],
      ["personnel", "Personnel Records", "Staff Administration"],
      ["correspondence", "Correspondence", "Institutional Mail"],
      ["administration", "Administration", "Staff Workroom"],
      ["security", "Security Office", "Watch & Access Control"],
      ["examination", "Document Examination", "Controlled Consultation"],
      ["repository", "Restricted Records", "Authorized Staff Only"],
    ];
    const textures: Record<string, THREE.CanvasTexture> = {};
    for (const [key, title, subtitle] of entries) textures[key] = createSignTexture(title, subtitle);
    return textures;
  }, []);
  const monitorTextures = useMemo(() => [0, 1, 2].map(createMonitorTexture), []);
  const materials = useMemo<Floor1Materials>(() => {
    const wallOpts = (srgb: boolean) => ({
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [7, 6] as [number, number],
      anisotropy: 8,
      colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    const woodOpts = (srgb: boolean) => ({
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [3, 3] as [number, number],
      anisotropy: 8,
      colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    const wallMap = getSharedTexture("/textures/archive/plastered-wall-03/plastered_wall_03_diff_1k.jpg", wallOpts(true));
    const normalMap = getSharedTexture("/textures/archive/plastered-wall-03/plastered_wall_03_nor_gl_1k.jpg", wallOpts(false));
    const armMap = getSharedTexture("/textures/archive/plastered-wall-03/plastered_wall_03_arm_1k.jpg", wallOpts(false));
    const woodMap = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", woodOpts(true));
    const woodNrm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", woodOpts(false));
    const woodArmMap = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", woodOpts(false));

    const marble = new THREE.MeshStandardMaterial({
      map: marbleTexture,
      bumpMap: marbleTexture,
      bumpScale: 0.018,
      color: "#e5dfd1",
      roughness: 0.27,
      metalness: 0.025,
    });
    const stone = new THREE.MeshStandardMaterial({
      map: wallMap,
      normalMap,
      aoMap: armMap,
      color: "#a89f8d",
      roughness: 0.82,
    });
    const plaster = new THREE.MeshStandardMaterial({
      map: wallMap,
      normalMap,
      aoMap: armMap,
      color: "#b7ad9a",
      roughness: 0.91,
    });
    const wood = new THREE.MeshStandardMaterial({
      map: woodMap,
      normalMap: woodNrm,
      aoMap: woodArmMap,
      color: "#b29467",
      roughness: 0.44,
      metalness: 0.04,
    });
    const darkWood = wood.clone();
    darkWood.color.set("#59432e");
    darkWood.roughness = 0.38;
    const iron = new THREE.MeshStandardMaterial({ color: "#373a38", roughness: 0.48, metalness: 0.76 });
    const brass = new THREE.MeshStandardMaterial({ color: "#a17c43", roughness: 0.34, metalness: 0.86 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: "#d8e1de",
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.08,
      transmission: 0,
      ior: 1.5,
      reflectivity: 0.72,
      thickness: 0.025,
      side: THREE.DoubleSide,
    });
    const windowView = new THREE.MeshBasicMaterial({ map: nightTexture, toneMapped: false });
    const lampGlass = new THREE.MeshStandardMaterial({
      color: "#ffe9bd",
      emissive: "#d99945",
      emissiveIntensity: 1.1,
      roughness: 0.32,
    });
    const rug = new THREE.MeshStandardMaterial({ color: "#493b2d", roughness: 0.96 });
    const signs = Object.fromEntries(
      Object.entries(signTextures).map(([key, texture]) => [
        key,
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
      ]),
    ) as Record<string, THREE.MeshBasicMaterial>;
    const materialList: THREE.Material[] = [
      marble, stone, plaster, wood, darkWood, iron, brass, glass, windowView, lampGlass, rug,
      ...Object.values(signs),
    ];
    const textures = [wallMap, normalMap, armMap, woodMap, woodNrm, woodArmMap];
    return { marble, stone, plaster, wood, darkWood, iron, brass, glass, windowView, lampGlass, rug, signs, materials: materialList, textures };
  }, [marbleTexture, nightTexture, signTextures]);

  useEffect(
    () => () => {
      marbleTexture.dispose();
      nightTexture.dispose();
      monitorTextures.forEach((texture) => texture.dispose());
      Object.values(signTextures).forEach((texture) => texture.dispose());
      materials.textures.forEach((texture) => releaseSharedTexture(texture));
      materials.materials.forEach((material) => material.dispose());
    },
    [marbleTexture, materials, monitorTextures, nightTexture, signTextures],
  );

  const wallGeometry = useMemo(() => mergedBoxes(FLOOR1_WALL_BOXES), []);
  useEffect(() => () => wallGeometry.dispose(), [wallGeometry]);

  const open = (key: string) => openDoors.has(key);
  const floor1Ref = useRef<THREE.Group>(null);

  useEffect(() => {
    const cleanup: (() => void)[] = [];
    floor1Ref.current?.traverse(object => {
      if (object instanceof THREE.Light && object.castShadow) cleanup.push(registerShadowLight(object, "floor1"));
    });
    return () => cleanup.forEach(dispose => dispose());
  }, []);

  useLayoutEffect(() => {
    const root = floor1Ref.current;
    if (!root) return;
    const shell = root.getObjectByName("archive-floor1-shell-root");
    if (shell instanceof THREE.Group) {
      batchStaticArchiveMeshes(shell, "archive-floor1-shell-batch");
    }
    for (const child of root.children) {
      if (child instanceof THREE.Group && child.userData?.archiveZoneIndependent) {
        batchStaticArchiveMeshes(child, `${child.name}-batch`);
      }
    }
  }, []);

  return (
    <group
      ref={floor1Ref}
      name="archive-floor1-ground-storey"
      position={[ARCHIVE_FLOOR1_ORIGIN.x, ARCHIVE_FLOOR1_ORIGIN.elevation, ARCHIVE_FLOOR1_ORIGIN.z]}
    >
      <group name="archive-floor1-shell-root">
        <mesh position={[0, -0.13, -9.6]} material={materials.marble} receiveShadow>
          <boxGeometry args={[22, 0.26, 19.2]} />
        </mesh>
        <mesh position={[0, 3.06, -9.6]} material={materials.plaster} receiveShadow>
          <boxGeometry args={[22, 0.28, 19.2]} />
        </mesh>
        <mesh geometry={wallGeometry} material={materials.stone} castShadow receiveShadow />

        {[-8.7, -5.1, 2.9, 6.5].map((x) => (
          <group key={`rain-window-${x}`} position={[x + 1.1, 1.64, -19.0]}>
            <mesh position={[0, 0, -0.11]} material={materials.windowView}>
              <planeGeometry args={[2.04, 2.22]} />
            </mesh>
            <ArchiveDoubleHungWindow
              position={[0, 0.46 - 1.64, -0.02]}
              rotationY={Math.PI}
              width={2.2}
              height={2.22}
            />
            <pointLight position={[0, 0, -0.3]} color="#9ab4c3" intensity={0.45} distance={4.5} decay={2} />
          </group>
        ))}

        <group name="floor1-locked-principal-doors" position={[0, 0, -19.04]}>
          {[-0.81, 0.81].map((x) => (
            <mesh key={x} position={[x, 1.32, 0]} material={materials.darkWood} castShadow receiveShadow>
              <boxGeometry args={[1.58, 2.64, 0.13]} />
            </mesh>
          ))}
          {[-0.81, 0.81].map((x) => (
            <React.Fragment key={`door-panels-${x}`}>
              {[0.67, 1.93].map((y) => (
                <mesh key={y} position={[x, y, 0.076]} material={materials.wood}>
                  <boxGeometry args={[1.27, 0.78, 0.035]} />
                </mesh>
              ))}
              <mesh position={[x + (x < 0 ? 0.62 : -0.62), 1.06, 0.105]} material={materials.brass}>
                <sphereGeometry args={[0.06, 14, 10]} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[0, 1.34, 0.14]} material={materials.iron}>
            <boxGeometry args={[0.28, 0.18, 0.06]} />
          </mesh>
          <mesh position={[0, 2.83, 0]} material={materials.brass}>
            <boxGeometry args={[3.5, 0.12, 0.18]} />
          </mesh>
        </group>
        <RoomSign position={[0, 2.93, -18.84]} width={2.2} material={materials.signs.vestibule} />

        {[-8.8, -4.8, 4.8, 8.8].map((x) => (
          <React.Fragment key={`front-pilaster-${x}`}>
            <mesh position={[x, 1.58, -18.72]} material={materials.stone} castShadow receiveShadow>
              <boxGeometry args={[0.42, 3.08, 0.46]} />
            </mesh>
            <mesh position={[x, 0.22, -18.68]} material={materials.brass}>
              <boxGeometry args={[0.49, 0.07, 0.5]} />
            </mesh>
            <mesh position={[x, 2.93, -18.68]} material={materials.brass}>
              <boxGeometry args={[0.52, 0.08, 0.52]} />
            </mesh>
          </React.Fragment>
        ))}

        <InstitutionalHallwayDoor
          position={[0, 0, 0]}
          label={ARCHIVE_FLOOR1_DOORS.stair}
        />
        <Floor1Door
          position={[0, 0, -15.8]}
          keyLabel={ARCHIVE_FLOOR1_DOORS.vestibule}
          interactionId={`hallway-door:${ARCHIVE_FLOOR1_DOORS.vestibule}`}
          open={open(ARCHIVE_FLOOR1_DOORS.vestibule)}
          width={2.4}
          materials={materials}
        />
        <Floor1Door
          position={[-3.8, 0, -11.2]}
          rotationY={Math.PI / 2}
          keyLabel={ARCHIVE_FLOOR1_DOORS.boardroom}
          interactionId={`hallway-door:${ARCHIVE_FLOOR1_DOORS.boardroom}`}
          open={open(ARCHIVE_FLOOR1_DOORS.boardroom)}
          width={1.35}
          materials={materials}
        />
        <Floor1Door
          position={[3.8, 0, -11.2]}
          rotationY={Math.PI / 2}
          keyLabel={ARCHIVE_FLOOR1_DOORS.director}
          interactionId={`hallway-door:${ARCHIVE_FLOOR1_DOORS.director}`}
          open={open(ARCHIVE_FLOOR1_DOORS.director)}
          width={1.35}
          materials={materials}
        />
        {([
          { position: [-3, 0, -5.7] as Point3, key: ARCHIVE_FLOOR1_DOORS.secretariat },
          { position: [-3, 0, -1.9] as Point3, key: ARCHIVE_FLOOR1_DOORS.personnel },
          { position: [-6.8, 0, -5.7] as Point3, key: ARCHIVE_FLOOR1_DOORS.correspondence },
          { position: [-6.8, 0, -1.9] as Point3, key: ARCHIVE_FLOOR1_DOORS.administration },
          { position: [3, 0, -3.8] as Point3, key: ARCHIVE_FLOOR1_DOORS.security },
          { position: [7, 0, -5.7] as Point3, key: ARCHIVE_FLOOR1_DOORS.examination },
        ]).map(({ position, key }) => (
          <Floor1Door
            key={key}
            position={position}
            rotationY={Math.PI / 2}
            keyLabel={key}
            interactionId={`hallway-door:${key}`}
            open={open(key)}
            width={1.2}
            materials={materials}
          />
        ))}
        <Floor1Door
          position={[9, 0, -3.8]}
          keyLabel={ARCHIVE_FLOOR1_DOORS.restrictedRepository}
          interactionId={`hallway-door:${ARCHIVE_FLOOR1_DOORS.restrictedRepository}`}
          open={false}
          width={1.35}
          locked
          materials={materials}
        />

        <RoomSign position={[0, 2.92, -15.58]} width={1.9} material={materials.signs.reception} />
        <RoomSign position={[-3.62, 2.91, -11.2]} width={1.7} rotationY={Math.PI / 2} material={materials.signs.boardroom} />
        <RoomSign position={[3.62, 2.91, -11.2]} width={1.7} rotationY={-Math.PI / 2} material={materials.signs.director} />
        <RoomSign position={[-2.84, 2.9, -5.7]} width={1.55} rotationY={Math.PI / 2} material={materials.signs.secretariat} />
        <RoomSign position={[-2.84, 2.9, -1.9]} width={1.7} rotationY={Math.PI / 2} material={materials.signs.personnel} />
        <RoomSign position={[2.84, 2.9, -3.8]} width={1.65} rotationY={-Math.PI / 2} material={materials.signs.security} />
        <RoomSign position={[7.16, 2.9, -5.7]} width={1.9} rotationY={-Math.PI / 2} material={materials.signs.examination} />
      {FLOOR1_DESK_PLACEMENTS.map((placement, index) => <Floor1Prop key={`desk-${index}`} path={DESK_PATH} {...placement} castShadow interactable={index === 0 ? "floor1-director-desk" : undefined} />)}
      {FLOOR1_CABINET_PLACEMENTS.map((placement, index) => <Floor1Prop key={`cabinet-${index}`} path={CABINET_PATH} {...placement} castShadow />)}
      {FLOOR1_BOOKSHELF_PLACEMENTS.map((placement, index) => <Floor1Prop key={`bookshelf-${index}`} path={BOOKSHELF_PATH} {...placement} castShadow />)}
      {FLOOR1_CHAIR_PLACEMENTS.map((placement, index) => <Floor1Prop key={`chair-${index}`} path={CHAIR_PATH} {...placement} />)}
      {FLOOR1_CEILING_LAMP_PLACEMENTS.map((placement, index) => <Floor1Prop key={`ceiling-lamp-${index}`} path={CEILING_LAMP_A_PATH} {...placement} />)}
      {FLOOR1_INKWELL_PLACEMENTS.map((placement, index) => <Floor1Prop key={`inkwell-${index}`} path={INKWELL_PATH} {...placement} />)}
      {FLOOR1_DESK_LAMP_PLACEMENTS.map((placement, index) => <Floor1Prop key={`desk-lamp-${index}`} path={DESK_LAMP_PATH} {...placement} />)}
      {FLOOR1_OLD_DESK_LAMP_PLACEMENTS.map((placement, index) => <Floor1Prop key={`old-desk-lamp-${index}`} path={OLD_DESK_LAMP_PATH} {...placement} />)}
      {FLOOR1_OLD_TABLE_LAMP_PLACEMENTS.map((placement, index) => <Floor1Prop key={`old-table-lamp-${index}`} path={OLD_TABLE_LAMP_PATH} {...placement} />)}
      {FLOOR1_DOC_BOX_PLACEMENTS.map((placement, index) => <Floor1Prop key={`doc-box-${index}`} path={DOC_BOX_PATH} {...placement} />)}

        <RoomSign position={[9, 2.9, -3.58]} width={1.9} material={materials.signs.repository} />

        {[
          [-8.8, -17.5], [8.8, -17.5], [-8.8, -8.3], [8.8, -8.3],
        ].map(([x, z]) => (
          <group key={`column-${x}-${z}`} position={[x, 0, z]}>
            <mesh position={[0, 1.53, 0]} material={materials.stone} castShadow receiveShadow>
              <cylinderGeometry args={[0.22, 0.28, 2.94, 18]} />
            </mesh>
            <mesh position={[0, 0.14, 0]} material={materials.brass} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.15, 18]} />
            </mesh>
            <mesh position={[0, 2.98, 0]} material={materials.stone} castShadow>
              <cylinderGeometry args={[0.34, 0.29, 0.18, 18]} />
            </mesh>
          </group>
        ))}
        {[-7.6, -4.0, 4.0, 7.6].map((x) => (
          <mesh key={`window-sill-${x}`} position={[x, 0.5, -18.84]} material={materials.brass}>
            <boxGeometry args={[2.22, 0.06, 0.24]} />
          </mesh>
        ))}
        <mesh position={[0, 1.15, -10.65]} material={materials.darkWood} castShadow receiveShadow>
          <boxGeometry args={[3.05, 0.78, 0.86]} />
        </mesh>
        <mesh position={[0, 1.56, -10.65]} material={materials.wood} castShadow receiveShadow>
          <boxGeometry args={[3.28, 0.09, 0.98]} />
        </mesh>
        <mesh position={[0, 1.1, -10.202]} material={materials.brass}>
          <boxGeometry args={[0.88, 0.15, 0.025]} />
        </mesh>
        <mesh position={[0, 0.93, -10.18]} material={materials.darkWood} castShadow>
          <boxGeometry args={[2.68, 0.38, 0.06]} />
        </mesh>
        <mesh position={[0, 1.62, -10.64]} material={materials.brass}>
          <sphereGeometry args={[0.055, 14, 10]} />
        </mesh>
        <mesh position={[0, 1.64, -8.12]} material={materials.iron} castShadow>
          <boxGeometry args={[1.65, 2.22, 0.12]} />
        </mesh>
        <mesh position={[0, 1.64, -8.045]} material={materials.brass}>
          <boxGeometry args={[1.47, 2.04, 0.045]} />
        </mesh>
        <mesh position={[0, 1.64, -8.012]} material={materials.darkWood}>
          <boxGeometry args={[1.22, 1.76, 0.022]} />
        </mesh>
        <mesh position={[0, 1.64, -7.995]} material={materials.wood}>
          <boxGeometry args={[1.14, 1.64, 0.018]} />
        </mesh>
        <RoomSign position={[0, 1.66, -7.97]} width={1.12} material={materials.signs.reception} />

        {[-2.9, 2.9].map((x) => (
          <React.Fragment key={`wainscot-${x}`}>
            <mesh position={[x, 0.78, -11.7]} material={materials.wood}>
              <boxGeometry args={[0.035, 0.68, 7.7]} />
            </mesh>
            <mesh position={[x, 0.17, -11.7]} material={materials.brass}>
              <boxGeometry args={[0.045, 0.06, 7.7]} />
            </mesh>
          </React.Fragment>
        ))}
        <pointLight position={[0, 2.62, -17.5]} color="#f0d7ab" intensity={7} distance={9} decay={2} castShadow shadow-mapSize={[512, 512]} />
        <pointLight position={[0, 2.62, -12.0]} color="#f0d7ab" intensity={8} distance={10} decay={2} castShadow shadow-mapSize={[512, 512]} />
        <pointLight position={[0, 2.45, -4.8]} color="#dfc18e" intensity={5} distance={8} decay={2} />
        <pointLight position={[0, 2.4, -1.7]} color="#dfc18e" intensity={4} distance={7} decay={2} />
      </group>

      <group name="archive-floor1-room-floor1-reception-hall-root" userData={{ archiveZoneIndependent: true }}>
        <pointLight position={[-0.85, 1.55, -10.5]} color="#f4d8a4" intensity={1.7} distance={2.8} decay={2} />
        <mesh position={[-2.4, 0, -13.1]} material={materials.rug}>
          <boxGeometry args={[2.15, 0.025, 3.0]} />
        </mesh>
        <mesh position={[2.4, 0, -13.1]} material={materials.rug}>
          <boxGeometry args={[2.15, 0.025, 3.0]} />
        </mesh>
      </group>

      <group name="archive-floor1-room-floor1-boardroom-root" userData={{ archiveZoneIndependent: true }}>
        <mesh position={[-7.4, 0.025, -11.6]} material={materials.rug} receiveShadow>
          <boxGeometry args={[6.6, 0.035, 5.6]} />
        </mesh>
        <mesh position={[-7.4, 0.78, -11.4]} material={materials.darkWood} castShadow receiveShadow>
          <boxGeometry args={[4.5, 0.12, 1.45]} />
        </mesh>
        <mesh position={[-7.4, 0.43, -11.4]} material={materials.wood} castShadow receiveShadow>
          <boxGeometry args={[4.22, 0.62, 1.25]} />
        </mesh>
        <RoomSign position={[-7.4, 2.78, -7.78]} width={2.0} material={materials.signs.boardroom} />
        <pointLight position={[-7.4, 2.5, -11.5]} color="#e8c994" intensity={4.2} distance={6.5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor1-room-floor1-director-office-root" userData={{ archiveZoneIndependent: true }}>
        <mesh position={[7.4, 0.025, -11.6]} material={materials.rug} receiveShadow>
          <boxGeometry args={[6.6, 0.035, 5.6]} />
        </mesh>
        <Floor1Prop path="/objects/archive/antique_leather_book_aged_low-poly.glb" position={[6.55, 1.24, -12.22]} height={0.28} />
        <Floor1Prop path="/objects/archive/vintage_mantel_clock.glb" position={[9.9, 1.55, -8.55]} height={0.55} />
        <mesh position={[7.45, 1.92, -7.73]} material={materials.darkWood} castShadow>
          <boxGeometry args={[2.1, 1.3, 0.12]} />
        </mesh>
        <mesh position={[7.45, 1.92, -7.65]} material={materials.brass}>
          <boxGeometry args={[1.92, 1.13, 0.04]} />
        </mesh>
        <mesh position={[7.45, 1.92, -7.62]} material={materials.rug}>
          <planeGeometry args={[1.75, 0.98]} />
        </mesh>
        <RoomSign position={[7.4, 2.78, -7.78]} width={2.15} material={materials.signs.director} />
        <pointLight position={[7.3, 2.58, -11.7]} color="#efd19b" intensity={5.5} distance={7} decay={2} castShadow shadow-mapSize={[512, 512]} />
        <pointLight position={[9.8, 2.48, -5.7]} color="#e8c994" intensity={3.5} distance={5} decay={2} />
      </group>

      <group name="archive-floor1-room-floor1-secretariat-root" userData={{ archiveZoneIndependent: true }}>
        <Floor1Prop path={CABINET_PATH} position={[-6.25, 0, -4.5]} height={2.18} rotationY={Math.PI / 2} />
        <pointLight position={[-5.0, 2.48, -5.7]} color="#efcf98" intensity={3.6} distance={5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor1-room-floor1-personnel-records-root" userData={{ archiveZoneIndependent: true }}>
        <Floor1Prop path="/objects/archive/vintage_wooden_drawer_01/vintage_wooden_drawer_01_1k.gltf" position={[-4.0, 0, -0.78]} height={1.55} castShadow />
        <pointLight position={[-5.0, 2.48, -1.8]} color="#e8c994" intensity={3.0} distance={4.8} decay={2} />
      </group>

      <group name="archive-floor1-room-floor1-correspondence-root" userData={{ archiveZoneIndependent: true }}>
        <Floor1Prop path="/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb" position={[-8.05, 1.12, -5.82]} height={0.25} />
        <mesh position={[-10.12, 1.58, -0.2]} material={materials.iron} castShadow>
          <boxGeometry args={[0.95, 1.38, 0.1]} />
        </mesh>
        {[-0.43, 0, 0.43].map((x) => (
          <mesh key={x} position={[-10.12 + x, 1.6, -0.12]} material={materials.brass}>
            <boxGeometry args={[0.045, 1.2, 0.05]} />
          </mesh>
        ))}
        <pointLight position={[-8.9, 2.45, -5.7]} color="#e8c994" intensity={3.2} distance={5} decay={2} />
      </group>

      <group name="archive-floor1-room-floor1-administration-root" userData={{ archiveZoneIndependent: true }}>
        <pointLight position={[-9.0, 2.4, -1.8]} color="#e8c994" intensity={2.8} distance={4.5} decay={2} />
      </group>

      <group name="archive-floor1-room-floor1-security-office-root" userData={{ archiveZoneIndependent: true }}>
        <Floor1Prop path="/objects/repository/vintage_radio.glb" position={[4.0, 0.98, -3.42]} height={0.36} />
        <mesh position={[5.0, 0.62, -3.55]} material={materials.darkWood} castShadow receiveShadow>
          <boxGeometry args={[3.2, 0.14, 1.45]} />
        </mesh>
        <mesh position={[5.0, 0.35, -3.55]} material={materials.wood} castShadow receiveShadow>
          <boxGeometry args={[2.95, 0.46, 1.18]} />
        </mesh>
        {[4.25, 5.0, 5.75].map((x, index) => (
          <SecurityMonitor key={x} position={[x, 0.77, -2.95]} texture={monitorTextures[index]} />
        ))}
        <mesh position={[6.62, 1.83, -0.18]} material={materials.iron} castShadow>
          <boxGeometry args={[0.68, 1.24, 0.1]} />
        </mesh>
        {[-0.18, 0, 0.18].map((x) => (
          <mesh key={x} position={[6.62 + x, 1.86, -0.11]} material={materials.brass}>
            <boxGeometry args={[0.045, 1.0, 0.035]} />
          </mesh>
        ))}
        {[0, 1, 2, 3, 4].map((index) => (
          <mesh key={`key-${index}`} position={[6.42 + (index % 2) * 0.19, 1.35 + Math.floor(index / 2) * 0.13, -0.09]} material={materials.brass}>
            <torusGeometry args={[0.045, 0.008, 6, 10]} />
          </mesh>
        ))}
        <mesh position={[5.0, 1.75, -0.18]} material={materials.darkWood} castShadow>
          <boxGeometry args={[2.3, 1.25, 0.12]} />
        </mesh>
        <mesh position={[5.0, 1.75, -0.105]} material={materials.wood}>
          <boxGeometry args={[2.12, 1.08, 0.045]} />
        </mesh>
        <mesh position={[5.0, 1.75, -0.075]} material={materials.rug}>
          <planeGeometry args={[1.9, 0.85]} />
        </mesh>
        <AccessControlPanel position={[6.8, 1.48, -6.42]} materials={materials} />
        <pointLight position={[5.0, 2.42, -3.3]} color="#d1c49b" intensity={3.2} distance={5.2} decay={2} />
      </group>

      <group name="archive-floor1-room-floor1-document-examination-root" userData={{ archiveZoneIndependent: true }}>
        <Floor1Prop path="/objects/repository/game_ready_pbr_microscope.glb" position={[8.5, 1.12, -6.52]} height={0.5} />
        <mesh position={[10.36, 1.65, -4.1]} material={materials.iron} castShadow>
          <boxGeometry args={[0.12, 1.5, 0.8]} />
        </mesh>
        <pointLight position={[9.0, 2.44, -6.2]} color="#f0d7ab" intensity={4.8} distance={5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor1-room-floor1-restricted-repository-root" userData={{ archiveZoneIndependent: true }}>
        <pointLight position={[9.0, 2.35, -1.8]} color="#d7bd88" intensity={2.2} distance={4} decay={2} />
      </group>

      <group name="archive-floor1-structural-lights">
        {[
          [0, 2.55, -17.5], [0, 2.55, -12.0], [-4.7, 2.35, -5.7], [-4.7, 2.35, -1.9],
          [5.0, 2.35, -3.8], [9.0, 2.35, -5.7],
        ].map(([x, y, z], index) => (
          <React.Fragment key={`fixture-${index}`}>
            <mesh position={[x, 3.04, z]} material={materials.brass}>
              <cylinderGeometry args={[0.16, 0.2, 0.12, 14]} />
            </mesh>
            <mesh position={[x, 2.82, z]} material={materials.lampGlass}>
              <sphereGeometry args={[0.2, 14, 10]} />
            </mesh>
          </React.Fragment>
        ))}
      </group>

    </group>
  );
}

export default function ArchiveFloor1({ openDoors }: { openDoors: ReadonlySet<string> }) {
  return (
    <group name="archive-floor1-activated-content">
      <Floor1Content openDoors={openDoors} />
    </group>
  );
}
