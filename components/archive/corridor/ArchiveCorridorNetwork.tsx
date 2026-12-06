import React, { useMemo, useState, useRef, useEffect, useCallback, Suspense } from "react";
import { useArchiveInteractionState } from "../subscenes/ArchiveInteractionState";
import { archiveMaterialSource } from "../room/ArchiveMaterialSource";
import { springObjectAxis } from "@/lib/cinematics/physicalMotion";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import ArchiveRecordsRoom, { RECORDS_ROOM_LENGTH, RECORDS_ROOM_WIDTH } from "./ArchiveRecordsRoom";
import ArchiveStairwellSubscene, {
  applyStairConcreteWorldUVs,
  SHAFT_CLEAR_WIDTH,
  STAIR_CONCRETE_TILE_METRES,
  STOREY_RISE,
  WALL_THICKNESS,
} from "./ArchiveStairwellSubscene";
import { ArchiveCorridorPainting, CORRIDOR_PAINTING_GLB_PATH } from "./ArchiveCorridorPainting";
import { ArchiveCorridorTable } from "./ArchiveCorridorTable";
import { applyCeilingSootHalos } from "../shaders/ArchiveAgingShaders";
import { getArchiveLampCookieTexture } from "../shaders/archiveLightCookies";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import { inputManager } from "@/lib/input/InputManager";
import { applyCorridorWalnut, createDirtyCarpetMaterial, createPlasteredWallMaterial, getCorridorWainscotMaterial, getStairwellConcreteMaterial, neutralWoodSample } from "./ArchiveCorridorMaterials";
import { archiveLifecycle } from "../room/ArchiveLifecycleStore";
import { useRegisterInteractable } from "../room/ArchiveInteractionRegistry";
import { archiveInitScheduler } from "../room/ArchiveInitScheduler";
// Corridor/stairwell/records subscene mesh-hiding culling was removed: the whole
// corridor network is zone-culled at the blockout level, and per-subscene frustum
// hiding of non-caster meshes caused visible interior geometry (walls, lamp shades)
// to disappear inside the Records Room. Three's built-in per-object frustum culling
// remains sufficient without introducing aggressive popping.
import { triggerShadowUpdate, registerShadowLight, invalidateMovingShadowCaster } from "@/hooks/useShadowOptimization";
import { ARCHIVE_PENDANT_COLOR, ARCHIVE_PENDANT_OUTPUT_GAIN, ARCHIVE_PENDANT_EMITTER, archiveLampIntensity, useArchivePendantResponse } from "../room/ArchivePendantResponse";
import ArchiveDepartmentRooms from "./ArchiveDepartmentRooms";
import { ARCHIVE_DEPARTMENT_ROOMS } from "@/lib/archive/archiveDepartmentLayout";

const DOOR_OPENING_WALL_GEO_CACHE = new Map<string, THREE.ExtrudeGeometry>();

/** Add restrained settling, waviness, and occasional edge lift without lifting the floor contact. */
function addRunnerSurfaceIrregularity(
  geometry: THREE.BufferGeometry,
  length: number,
  width: number,
  phase: number,
) {
  const positions = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    // Keep the lower face flat so the runner remains seated on the finished floor.
    if (positions.getY(i) <= 0) continue;

    const edgeX = Math.pow(Math.min(1, Math.abs(x) / (length / 2)), 8);
    const edgeZ = Math.pow(Math.min(1, Math.abs(z) / (width / 2)), 8);
    const edgeMask = Math.max(edgeX, edgeZ);
    const ripple = 0.00065 * (0.5 + 0.5 * Math.sin((x + phase) * 1.15 + Math.sin((z - phase) * 1.8)));
    const settledFold = Math.exp(-Math.pow((x - length * 0.21 + phase * 0.1) / 0.24, 2)) * 0.0012;
    const edgeLift = edgeMask * (0.00025 + 0.0013 * Math.pow(0.5 + 0.5 * Math.sin((x + phase) * 2.1), 6));
    positions.setY(i, positions.getY(i) + ripple + settledFold + edgeLift);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** Build a single solid wall panel with a real doorway cutout. Geometry is centered in depth. */
function createDoorOpeningWallGeometry(
  width: number,
  height: number,
  openingWidth: number,
  openingHeight: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const key = `${width.toFixed(2)}_${height.toFixed(2)}_${openingWidth.toFixed(2)}_${openingHeight.toFixed(2)}_${depth.toFixed(2)}`;
  const cached = DOOR_OPENING_WALL_GEO_CACHE.get(key);
  if (cached) return cached;

  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();
  const opening = new THREE.Path();
  opening.moveTo(-openingWidth / 2, 0);
  opening.lineTo(-openingWidth / 2, openingHeight);
  opening.lineTo(openingWidth / 2, openingHeight);
  opening.lineTo(openingWidth / 2, 0);
  opening.closePath();
  shape.holes.push(opening);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  DOOR_OPENING_WALL_GEO_CACHE.set(key, geometry);
  return geometry;
}

const CORNICE_GEO_CACHE = new Map<string, THREE.ExtrudeGeometry>();

export function createCorniceGeometry(
  length: number,
  depth = 0.15,
  height = 0.16
): THREE.ExtrudeGeometry {
  const key = `${length.toFixed(3)}_${depth.toFixed(3)}_${height.toFixed(3)}`;
  const cached = CORNICE_GEO_CACHE.get(key);
  if (cached) return cached;

  const shape = new THREE.Shape();
  // Classical Ogee / Cyma Recta Moulding Profile:
  // Back wall at x = 0, ceiling at y = 0.
  // Profile projects into +x (into room), hangs down into -y (down from ceiling).
  shape.moveTo(0, 0);
  shape.lineTo(depth, 0); // Flat top shelf against ceiling
  shape.lineTo(depth, -0.024); // Top fascia vertical drop
  shape.lineTo(depth * 0.90, -0.034); // Fillet step
  // Smooth classical ogee curve (cyma recta)
  shape.quadraticCurveTo(depth * 0.65, -0.060, depth * 0.48, -0.090);
  shape.quadraticCurveTo(depth * 0.35, -0.115, depth * 0.35, -0.130);
  shape.lineTo(depth * 0.22, -0.136); // Lower bead / quirk
  shape.lineTo(depth * 0.22, -height); // Lower cavetto drop to wall
  shape.lineTo(0, -height); // Bottom back corner flush against wall
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 8,
    steps: 1,
  });
  geom.translate(0, 0, -length / 2);
  geom.computeVertexNormals();
  CORNICE_GEO_CACHE.set(key, geom);
  return geom;
}
export interface CorridorNetworkProps {
position?: [number, number, number];
rotationY?: number;
doorwayOpen?: boolean;
wing?: "east" | "west";
/** Isolated connected lighting prototype: retain corridor/portal shells only. */
connectionsOnly?: boolean;
includeStairwell?: boolean;
preserveSharedCaches?: boolean;
}
export const MAIN_CORRIDOR_WIDTH = 2.85; // Wall-to-wall width aligned to the double-door body, not its projecting header
export const MAIN_CORRIDOR_FLOOR_WIDTH = MAIN_CORRIDOR_WIDTH; // Main hallway floor stays at the original width
export const MAIN_CORRIDOR_LENGTH = 16.0;
// Corridor floor geometry stops at the outer face of the Repository east wall
// (local X = 0.11m, world X = 4.55m). The Repository floor runs right up to that
// same plane, so the two slabs only ever meet edge to edge at the doorway
// threshold: the corridor slab never reaches into the Repository and no coplanar
// overlap exists in any door state.
export const MAIN_CORRIDOR_FLOOR_START_X = 0.11;
export const MAIN_CORRIDOR_FLOOR_END_X = 16.0;
export const MAIN_CORRIDOR_FLOOR_LENGTH = MAIN_CORRIDOR_FLOOR_END_X - MAIN_CORRIDOR_FLOOR_START_X; // 16.35m
export const MAIN_CORRIDOR_FLOOR_CENTER_X = (MAIN_CORRIDOR_FLOOR_START_X + MAIN_CORRIDOR_FLOOR_END_X) / 2; // 7.825m
// Keep the T-junction floor clear of the adjoining room/subscene floors. The 0.20m
// threshold saddles bridge the final 0.10m at each end without coplanar floor overlap.
export const TJUNCTION_FLOOR_START_Z = -8.9;
export const TJUNCTION_FLOOR_END_Z = 8.9;
export const TJUNCTION_FLOOR_LENGTH = TJUNCTION_FLOOR_END_Z - TJUNCTION_FLOOR_START_Z; // 17.80m
export const TJUNCTION_FLOOR_CENTER_Z = 0.0;
export const CORRIDOR_HEIGHT = 3.6;
export const TJUNCTION_WIDTH = 18.0; // Branch A (Records Room: -Z) to Branch B (Closed Threshold: +Z)
export const TJUNCTION_DEPTH = 2.4; // along X axis
export const HALLWAY_DOOR_HEIGHT = 2.45;
export const HALLWAY_DOOR_WIDTH = 1.26; // Scaled width of door_wooden_old_-9mb.glb at 2.45m height
export const WAINSCOT_TILE_WIDTH = 1.0;
export const WAINSCOT_TILE_HEIGHT = 1.2;
// Door timber sits only a step above the wainscot: dark antique walnut, satin.
const CORRIDOR_DOOR_WALNUT = "#47342A";
const CORRIDOR_DOOR_ROUGHNESS = 0.32;
const CORRIDOR_DOOR_ROUGHNESS_FLOOR = 0.30;
const CORRIDOR_MATERIAL_CACHE = new WeakMap<THREE.Material, THREE.Material>();
const ownedCorridorMaterials = new Set<THREE.Material>();
function simplifyCorridorMaterial(material: THREE.Material): THREE.Material {
material = archiveMaterialSource(material);
const cached = CORRIDOR_MATERIAL_CACHE.get(material);
if (cached) { ownedCorridorMaterials.add(cached); return cached; }
const simplified = material.clone();
simplified.onBeforeCompile = material.onBeforeCompile;
if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) simplified.customProgramCacheKey = material.customProgramCacheKey;
if (simplified instanceof THREE.MeshStandardMaterial) {
  simplified.roughness = Math.max(0.28, (simplified.roughness || 0.7) * 0.72);
}
CORRIDOR_MATERIAL_CACHE.set(material, simplified);
ownedCorridorMaterials.add(simplified);
return simplified;
}
const HALLWAY_DOOR_CACHE = new Map<string, THREE.Object3D>();
// Handles, knobs and hinges share the leaf's glTF material, so walnut-recolouring
// them turned the brass into brown wood. Hardware keeps its authored brass look.
const HALLWAY_HARDWARE_PATTERN = /handel|handle|knob|hinge|latch/i;
const HALLWAY_HARDWARE_MATERIAL_CACHE = new WeakMap<THREE.Material, THREE.Material>();
function getHallwayHardwareMaterial(material: THREE.Material): THREE.Material {
material = archiveMaterialSource(material);
const cached = HALLWAY_HARDWARE_MATERIAL_CACHE.get(material);
if (cached) return cached;
const hardware = material.clone();
HALLWAY_HARDWARE_MATERIAL_CACHE.set(material, hardware);
ownedCorridorMaterials.add(hardware);
return hardware;
}
function isHallwayDoorHardware(child: THREE.Object3D): boolean {
return HALLWAY_HARDWARE_PATTERN.test(child.name) ||
  (child.parent ? HALLWAY_HARDWARE_PATTERN.test(child.parent.name) : false);
}
function getHallwayDoorTemplate(scene: THREE.Group, targetHeight: number): THREE.Object3D {
const cacheKey = `hallway_door:${targetHeight}`;
const cached = HALLWAY_DOOR_CACHE.get(cacheKey);
if (cached) return cached;
const source = scene.getObjectByName("01") || scene;
const template = source.clone(true);
template.traverse((child) => {
if (child instanceof THREE.Mesh) {
child.castShadow = true;
child.receiveShadow = true;
if (child.material) {
const hardware = isHallwayDoorHardware(child);
const finish = (m: THREE.Material) => {
  if (hardware) return getHallwayHardwareMaterial(m);
  const material = simplifyCorridorMaterial(m);
  applyCorridorWalnut(material, CORRIDOR_DOOR_WALNUT, CORRIDOR_DOOR_ROUGHNESS, CORRIDOR_DOOR_ROUGHNESS_FLOOR);
  if (material instanceof THREE.MeshStandardMaterial) {
    material.roughness = CORRIDOR_DOOR_ROUGHNESS;
  }
  return material;
};
if (Array.isArray(child.material)) {
          child.material = child.material.map(finish);
} else {
          child.material = finish(child.material);
}
}
}
});
template.updateMatrixWorld(true);
const bounds = new THREE.Box3().setFromObject(template);
const size = new THREE.Vector3();
bounds.getSize(size);
if (size.y > 0.0001) {
template.scale.setScalar(targetHeight / size.y);
}
template.updateMatrixWorld(true);
const fittedBounds = new THREE.Box3().setFromObject(template);
const fittedCenter = new THREE.Vector3();
fittedBounds.getCenter(fittedCenter);
// Center horizontally (X) and depth-wise (Z); align base to Y = 0
template.position.x -= fittedCenter.x;
template.position.y -= fittedBounds.min.y;
template.position.z -= fittedCenter.z;
template.updateMatrixWorld(true);
HALLWAY_DOOR_CACHE.set(cacheKey, template);
return template;
}
let cachedPlaqueWearMaps: { brass: THREE.DataTexture; enamel: THREE.DataTexture } | null = null;
function getPlaqueWearMaps() {
  if (cachedPlaqueWearMaps) return cachedPlaqueWearMaps;
  const makeWearMap = (kind: "brass" | "enamel") => {
    const width = 256;
    const height = 64;
    const data = new Uint8Array(width * height * 4);
    let seed = kind === "brass" ? 41827 : 93017;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const scratches = Array.from({ length: kind === "brass" ? 90 : 48 }, () => ({
      x: Math.floor(random() * width),
      y: Math.floor(random() * height),
      length: 2 + Math.floor(random() * (kind === "brass" ? 24 : 13)),
      shade: random() > 0.5 ? 1 : -1,
    }));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const edge = Math.min(x / 16, (width - 1 - x) / 16, y / 10, (height - 1 - y) / 10);
        const edgeWear = 1 - Math.max(0, 1 - edge) * (kind === "brass" ? 0.20 : 0.12);
        const mottling = 0.78 + random() * 0.20;
        let value = mottling * edgeWear;
        for (const scratch of scratches) {
          const dx = x - scratch.x;
          if (Math.abs(y - scratch.y) <= 1 && dx >= 0 && dx < scratch.length) {
            value *= scratch.shade > 0 ? 0.68 : 1.12;
          }
        }
        if (random() > (kind === "brass" ? 0.997 : 0.994)) value *= 0.58;
        const v = Math.max(0, Math.min(255, Math.round(value * 255)));
        const i = (y * width + x) * 4;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  };
  cachedPlaqueWearMaps = { brass: makeWearMap("brass"), enamel: makeWearMap("enamel") };
  return cachedPlaqueWearMaps;
}

let cachedPlaqueMaterials: { brass: THREE.MeshStandardMaterial; face: THREE.MeshStandardMaterial } | null = null;
function getPlaqueMaterials() {
  if (cachedPlaqueMaterials) return cachedPlaqueMaterials;
  const maps = getPlaqueWearMaps();
  cachedPlaqueMaterials = {
    brass: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#7a5236"),
      map: maps.brass,
      roughness: 0.52,
      metalness: 0.38,
    }),
    face: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#3b2224"),
      map: maps.enamel,
      roughness: 0.56,
      metalness: 0.08,
    }),
  };
  return cachedPlaqueMaterials;
}

let cachedPlaqueGeometries: { frame: THREE.BufferGeometry; face: THREE.BufferGeometry } | null = null;
function getPlaqueGeometries() {
  if (cachedPlaqueGeometries) return cachedPlaqueGeometries;
  const roundedPlate = (width: number, height: number, radius: number, depth: number) => {
    const shape = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.0015,
      bevelThickness: 0.0015,
      curveSegments: 4,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  };
  cachedPlaqueGeometries = {
    frame: roundedPlate(0.66, 0.14, 0.022, 0.014),
    face: roundedPlate(0.62, 0.098, 0.016, 0.0035),
  };
  return cachedPlaqueGeometries;
}

const PLAQUE_LETTERING_CACHE = new Map<string, THREE.CanvasTexture>();
function getPlaqueLetteringTexture(label: string) {
  if (PLAQUE_LETTERING_CACHE.has(label)) return PLAQUE_LETTERING_CACHE.get(label)!;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const text = label ?? "";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 62px Georgia, 'Times New Roman', serif";
  ctx.strokeStyle = "rgba(157, 124, 82, 0.58)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(74, 58);
  ctx.lineTo(252, 58);
  ctx.moveTo(772, 58);
  ctx.lineTo(950, 58);
  ctx.moveTo(74, 198);
  ctx.lineTo(252, 198);
  ctx.moveTo(772, 198);
  ctx.lineTo(950, 198);
  ctx.stroke();
  ctx.fillStyle = "rgba(184, 155, 111, 0.88)";
  ctx.shadowColor = "rgba(20, 18, 13, 0.22)";
  ctx.shadowBlur = 1.2;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2, 930);
  ctx.shadowBlur = 0;
  const seed = Array.from(text).reduce((sum, char) => sum + char.charCodeAt(0), 731);
  const textWidth = Math.min(930, ctx.measureText(text).width);
  const left = (canvas.width - textWidth) / 2 - 8;
  const wearCount = Math.max(24, text.length * 5);
  const wearNoise = Array.from({ length: wearCount * 9 }, (_, index) => {
    const value = (seed + Math.imul(index + 1, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < wearCount; i++) {
    const n = i * 9;
    const x = left + wearNoise[n] * (textWidth + 16);
    const y = 78 + wearNoise[n + 1] * 100;
    if (wearNoise[n + 2] < 0.72) {
      ctx.beginPath();
      ctx.ellipse(x, y, 1 + wearNoise[n + 3] * 3.8, 0.5 + wearNoise[n + 4] * 1.2, (wearNoise[n + 5] - 0.5) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 0.7 + wearNoise[n + 6] * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5 + wearNoise[n + 7] * 20, y + (wearNoise[n + 8] - 0.5) * 3);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  PLAQUE_LETTERING_CACHE.set(label, texture);
  return texture;
}

function InstancedCorridorDoorStatics({
  doors,
}: {
  doors: ReadonlyArray<{ position: [number, number, number]; rotationY: number; label: string }>;
}) {
  const { scene } = useGLTF("/objects/archive/door_wooden_old_-9mb.glb");
  const { frameInstanced, plaqueFrameInstanced, plaqueFaceInstanced } = useMemo(() => {
    scene.updateMatrixWorld(true);
    const doorTemplate = getHallwayDoorTemplate(scene, HALLWAY_DOOR_HEIGHT);
    doorTemplate.updateMatrixWorld(true);

    let frameMeshSrc: THREE.Mesh | null = null;
    doorTemplate.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name === "F_f_0") {
        frameMeshSrc = child;
      }
    });

    const plaqueGeos = getPlaqueGeometries();
    const plaqueMats = getPlaqueMaterials();
    const doorMatrix = new THREE.Matrix4();
    const itemMatrix = new THREE.Matrix4();
    const localOffset = new THREE.Matrix4();

    let fInst: THREE.InstancedMesh | null = null;
    if (frameMeshSrc) {
      const fm = frameMeshSrc as THREE.Mesh;
      fInst = new THREE.InstancedMesh(fm.geometry, fm.material, doors.length);
      fInst.name = "corridor-instanced-door-frames";
      fInst.castShadow = fm.castShadow;
      fInst.receiveShadow = fm.receiveShadow;
      doors.forEach((d, idx) => {
        doorMatrix.makeRotationY(d.rotationY).setPosition(...d.position);
        itemMatrix.multiplyMatrices(doorMatrix, fm.matrixWorld);
        fInst!.setMatrixAt(idx, itemMatrix);
      });
      fInst.instanceMatrix.needsUpdate = true;
      fInst.computeBoundingBox();
      fInst.computeBoundingSphere();
    }

    const pfInst = new THREE.InstancedMesh(plaqueGeos.frame, plaqueMats.brass, doors.length);
    pfInst.name = "corridor-instanced-plaque-frames";
    pfInst.castShadow = true;
    pfInst.receiveShadow = true;

    const pFaceInst = new THREE.InstancedMesh(plaqueGeos.face, plaqueMats.face, doors.length);
    pFaceInst.name = "corridor-instanced-plaque-faces";
    pFaceInst.castShadow = false;
    pFaceInst.receiveShadow = true;

    doors.forEach((d, idx) => {
      doorMatrix.makeRotationY(d.rotationY).setPosition(...d.position);
      const zOff = d.label === "RECORDS ROOM" ? -0.087 : -0.13;
      localOffset.makeTranslation(0, HALLWAY_DOOR_HEIGHT + 0.11, zOff);
      itemMatrix.multiplyMatrices(doorMatrix, localOffset);
      pfInst.setMatrixAt(idx, itemMatrix);

      localOffset.makeTranslation(0, HALLWAY_DOOR_HEIGHT + 0.11, zOff - 0.008);
      itemMatrix.multiplyMatrices(doorMatrix, localOffset);
      pFaceInst.setMatrixAt(idx, itemMatrix);
    });
    pfInst.instanceMatrix.needsUpdate = true;
    pfInst.computeBoundingBox();
    pfInst.computeBoundingSphere();
    pFaceInst.instanceMatrix.needsUpdate = true;
    pFaceInst.computeBoundingBox();
    pFaceInst.computeBoundingSphere();

    return { frameInstanced: fInst, plaqueFrameInstanced: pfInst, plaqueFaceInstanced: pFaceInst };
  }, [scene, doors]);

  useEffect(() => () => {
    frameInstanced?.dispose();
    plaqueFrameInstanced.dispose();
    plaqueFaceInstanced.dispose();
  }, [frameInstanced, plaqueFrameInstanced, plaqueFaceInstanced]);

  return (
    <group name="corridor-instanced-door-statics">
      {frameInstanced && <primitive object={frameInstanced} />}
      <primitive object={plaqueFrameInstanced} />
      <primitive object={plaqueFaceInstanced} />
    </group>
  );
}

export function ArchiveDoorPlaque({
  label,
  letteringOnly = false,
}: {
  label: string;
  letteringOnly?: boolean;
}) {
  const materials = useMemo(() => getPlaqueMaterials(), []);
  const geometries = useMemo(() => getPlaqueGeometries(), []);
  const lettering = useMemo(() => getPlaqueLetteringTexture(label), [label]);
  return (
    <group name="archive-door-nameplate">
      {!letteringOnly && (
        <>
          <mesh geometry={geometries.frame} material={materials.brass} castShadow receiveShadow />
          <mesh geometry={geometries.face} material={materials.face} position={[0, 0, -0.008]} receiveShadow />
        </>
      )}
      {lettering && <mesh position={[0, 0, -0.0125]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.58, 0.058]} />
        <meshBasicMaterial map={lettering} transparent opacity={0.9} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>}
    </group>
  );
}

export function InstitutionalHallwayDoor({
position,
rotationY = 0,
label,
doorKey,
instancedStaticFrameAndPlaque = false,
}: {
position: [number, number, number];
rotationY?: number;
label?: string;
doorKey?: string;
instancedStaticFrameAndPlaque?: boolean;
}) {
const { scene } = useGLTF("/objects/archive/door_wooden_old_-9mb.glb");
const interactionState = useArchiveInteractionState();
const effectiveKey = doorKey ?? label;
const restoredOpen = useRef(Boolean(interactionState?.independentLifecycle && effectiveKey && interactionState.openDoors.current.has(effectiveKey)));
const object = useMemo(() => {
scene.updateMatrixWorld(true);
const template = getHallwayDoorTemplate(scene, HALLWAY_DOOR_HEIGHT);
const cloned = template.clone(true);
if (restoredOpen.current) {
  const leaf = cloned.getObjectByName("door");
  if (leaf) leaf.rotation.y = -Math.PI * 0.48;
}
if (instancedStaticFrameAndPlaque) {
  cloned.traverse((child) => {
    if (child instanceof THREE.Mesh && child.name === "F_f_0") {
      child.visible = false;
      child.castShadow = false;
    }
  });
}
return cloned;
}, [scene, instancedStaticFrameAndPlaque]);
const [doorOpen, setDoorOpen] = useState(restoredOpen.current);
const isAnimatingRef = useRef(false);
const doorLeafRef = useRef<THREE.Object3D | null>(null);
const interactionRoot = useRef<THREE.Group>(null);
useRegisterInteractable(interactionRoot);

const toggleDoor = useCallback(() => {
  isAnimatingRef.current = true;
  if (effectiveKey) {
    window.dispatchEvent(
      new CustomEvent("archive:toggle-hallway-door", { detail: { label: effectiveKey } })
    );
  } else {
    setDoorOpen((open) => !open);
  }
}, [effectiveKey]);

useEffect(() => {
  const openDoors = (window as unknown as { __archiveOpenDoors?: Set<string> }).__archiveOpenDoors;
  if (effectiveKey && openDoors?.has(effectiveKey)) {
    setDoorOpen(true);
    isAnimatingRef.current = true;
  }

  const handleStateChange = (e: Event) => {
    const custom = e as CustomEvent<{ label?: string; isOpen: boolean }>;
    if (!effectiveKey || custom.detail?.label === effectiveKey) {
      isAnimatingRef.current = true;
      if (typeof custom.detail?.isOpen === "boolean") {
        setDoorOpen(custom.detail.isOpen);
      } else {
        setDoorOpen((open) => !open);
      }
    }
  };
  window.addEventListener("archive:hallway-door-changed", handleStateChange);
  return () => {
    window.removeEventListener("archive:hallway-door-changed", handleStateChange);
  };
}, [effectiveKey]);

useEffect(() => {
  doorLeafRef.current = object.getObjectByName("door") ?? null;
}, [object]);

// Restore the Archive-style independent hinge animation for every hallway door.
// Suspends per-frame calculation once the hinge has reached its target angle.
useFrame((state, delta) => {
  if (!isAnimatingRef.current) return;
  const leaf = doorLeafRef.current;
  if (!leaf) return;
  const target = doorOpen ? -Math.PI * 0.48 : 0;
  if (Math.abs(leaf.rotation.y - target) < 0.0005) {
    leaf.rotation.y = target;
    isAnimatingRef.current = false;
    invalidateMovingShadowCaster(leaf, state.gl);
    return;
  }
  springObjectAxis(leaf, "rotation", "y", target, delta, 6);
  invalidateMovingShadowCaster(leaf, state.gl);
});

// Generate small, deterministic surface maps in memory so the plaques have
// actual mottling, rubbed edges, fine scratches, and uneven oxidation without
// adding external assets or changing any architectural geometry.
return (
  <group
    ref={interactionRoot}
    position={position}
    rotation={[0, rotationY, 0]}
    userData={{
      interactable: effectiveKey ? `hallway-door:${effectiveKey}` : "hallway-door",
      doorLabel: effectiveKey,
      onInteract: toggleDoor,
    }}
    onClick={(event) => {
      // Pointer-lock acquisition gestures never dispatch gameplay interaction.
      if (!inputManager.canDispatchGameplayInteraction()) return;
      event.stopPropagation();
      toggleDoor();
    }}
  >
    <primitive object={object} />
    {label && (
      <group
        // Keep the plaque tight to the corridor-side wall plane. The Records Room
        // entrance has a thinner wall assembly, so its offset is slightly different.
        position={[0, HALLWAY_DOOR_HEIGHT + 0.11, label === "RECORDS ROOM" ? -0.087 : -0.13]}
      >
        {/* Small, rounded, aged institutional plaque; matte surfaces avoid a game-marker look. */}
        <ArchiveDoorPlaque label={label} letteringOnly={instancedStaticFrameAndPlaque} />
      </group>
    )}
  </group>
);
}

let masterFlowerLampTemplate: THREE.Group | null = null;

interface SharedCorridorShellAssets {
  floorMaterial: THREE.MeshPhysicalMaterial;
  tJunctionFloorMaterial: THREE.MeshPhysicalMaterial;
  carpetRunnerMaterial: THREE.Material;
  wallPlasterMaterial: THREE.Material;
  ceilingMaterial: THREE.MeshStandardMaterial;
  wainscotWoodMaterial: THREE.Material;
  doorThresholdMaterial: THREE.MeshStandardMaterial;
  stairwellPlasterMaterial: THREE.MeshStandardMaterial;
  conduitMaterial: THREE.MeshStandardMaterial;
  mergedHallwayPlasterGeo: THREE.BufferGeometry;
  mergedHallwayWainscotGeo: THREE.BufferGeometry;
  mainRunnerGeometry: THREE.BufferGeometry;
  tJunctionRunnerGeometry: THREE.BufferGeometry;
  mergedDoorThresholdsGeo: THREE.BufferGeometry;
  mergedStairwellPortalTrimGeo: THREE.BufferGeometry;
  stairwellSouthWallGeometry: THREE.BufferGeometry;
  mergedRecordsPortalWainscotGeo: THREE.BufferGeometry;
  mergedConduitGeo: THREE.BufferGeometry;
  mergedCorridorCeilingGeo: THREE.BufferGeometry;
  mergedTJunctionPlasterGeo: THREE.BufferGeometry;
  mergedTJunctionTrimAndCornicesGeo: THREE.BufferGeometry;
  corridorShellDoors: readonly { position: [number, number, number]; rotationY: number; label: string }[];
  corridorLampPositions: readonly (readonly [number, number, number])[];
  ownedMaterials: THREE.Material[];
  ownedGeometries: THREE.BufferGeometry[];
}

const RUNNER_TILE_SCALE = 0.60;
const RUNNER_WIDTH = 1.36;
const RUNNER_THICKNESS = 0.008;
const FLOOR_SURFACE_Y = 0.0;
const RUNNER_Y_CENTER = FLOOR_SURFACE_Y + RUNNER_THICKNESS / 2;
const MAIN_RUNNER_START_X = 0.20;
const MAIN_RUNNER_END_X = 16.32;
const MAIN_RUNNER_LEN = MAIN_RUNNER_END_X - MAIN_RUNNER_START_X;
const MAIN_RUNNER_CENTER_X = (MAIN_RUNNER_START_X + MAIN_RUNNER_END_X) / 2;
const TJUNCTION_RUNNER_START_Z = -8.76;
const TJUNCTION_RUNNER_END_Z = 8.52;
const TJUNCTION_RUNNER_LEN = TJUNCTION_RUNNER_END_Z - TJUNCTION_RUNNER_START_Z;
const TJUNCTION_RUNNER_CENTER_Z = (TJUNCTION_RUNNER_START_Z + TJUNCTION_RUNNER_END_Z) / 2;
export const TJUNCTION_CENTER_X = MAIN_CORRIDOR_LENGTH + TJUNCTION_DEPTH / 2;

let sharedCorridorShellAssets: SharedCorridorShellAssets | null = null;

function createSharedCorridorFloorMaterial(repeatX: number, repeatY: number, name: string, cacheKey: string) {
  const diff = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeat: [repeatX, repeatY],
    anisotropy: 8,
  });
  const nor = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeat: [repeatX, repeatY],
    anisotropy: 8,
  });
  const arm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeat: [repeatX, repeatY],
    anisotropy: 8,
  });

  const material = new THREE.MeshPhysicalMaterial({
    map: diff,
    normalMap: nor,
    roughnessMap: arm,
    metalnessMap: arm,
    roughness: 0.43,
    metalness: 0.0,
    clearcoat: 0.16,
    clearcoatRoughness: 0.32,
    normalScale: new THREE.Vector2(0.42, 0.42),
    envMapIntensity: 0.85,
    color: new THREE.Color("#75695a"),
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "material.roughness += geometryRoughness;",
      `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
                vec3 dNdx = dFdx( normal );
                vec3 dNdy = dFdy( normal );
                geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.22 ) );
                #endif
                material.roughness += geometryRoughness;`
    );
  };
  material.name = name;
  material.userData = { isArchitecturalMaterial: true, preventSanitization: true };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}

function getOrCreateSharedCorridorShellAssets(): SharedCorridorShellAssets {
  if (sharedCorridorShellAssets) return sharedCorridorShellAssets;

  const floorMaterial = createSharedCorridorFloorMaterial(
    MAIN_CORRIDOR_FLOOR_LENGTH / 1.75,
    MAIN_CORRIDOR_FLOOR_WIDTH / 1.75,
    "archive-corridor-floor",
    "archive-corridor-floor-spec-aa-strong-strong-varnish",
  );
  const tJunctionFloorMaterial = createSharedCorridorFloorMaterial(
    TJUNCTION_DEPTH / 1.75,
    TJUNCTION_FLOOR_LENGTH / 1.75,
    "archive-tjunction-floor",
    "archive-tjunction-floor-spec-aa-strong-strong-varnish",
  );
  const carpetRunnerMaterial = createDirtyCarpetMaterial();
  const wallPlasterMaterial = createPlasteredWallMaterial({
    name: "archive-corridor-smoky-mushroom-plaster",
    targetHex: "#70695F",
    keySuffix: "corridor",
  });
  const ceilingDiff = getSharedTexture("/textures/archive/ceiling/ceiling_interior_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
    repeat: [2.0, 12.0],
  });
  const ceilingArm = getSharedTexture("/textures/archive/ceiling/ceiling_interior_arm_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
    repeat: [2.0, 12.0],
  });
  const ceilingMaterial = new THREE.MeshStandardMaterial({
    map: ceilingDiff,
    roughnessMap: ceilingArm,
    roughness: 0.9,
    color: new THREE.Color("#b5af9f"),
  });
  ceilingMaterial.name = "archive-corridor-ceiling";
  ceilingMaterial.userData = { isArchitecturalMaterial: true, preventSanitization: true };
  applyCeilingSootHalos(ceilingMaterial, [
    [7.24, 10.20],
    [11.44, 10.20],
    [15.64, 10.20],
    [19.44, 10.20],
    [21.64, 3.20],
    [21.64, 6.70],
    [21.64, 10.20],
    [21.64, 13.70],
    [21.64, 17.20],
  ], 0.45);

  const wainscotWoodMaterial = getCorridorWainscotMaterial(WAINSCOT_TILE_WIDTH, WAINSCOT_TILE_HEIGHT);
  const doorThresholdMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#4a3b2c"),
    roughness: 0.72,
    metalness: 0.05,
  });
  // Same concrete instance the stairwell shaft itself uses, so the separating
  // wall reads as a continuation of the shaft rather than a flat painted panel.
  const stairwellPlasterMaterial = getStairwellConcreteMaterial();

  // The stairwell mouth is one storey tall and exactly as wide as the shaft's
  // enclosing walls, so its edges meet the shaft walls and the storey above
  // without slots. UVs are baked against the same 2.4 m concrete tile, in the
  // stairwell's own frame, so the pattern continues across the corner.
  const stairwellSouthWallGeometry = (() => {
    const geometry = createDoorOpeningWallGeometry(
      SHAFT_CLEAR_WIDTH + WALL_THICKNESS * 2,
      STOREY_RISE,
      HALLWAY_DOOR_WIDTH,
      HALLWAY_DOOR_HEIGHT,
      0.12,
    );
    const uvProbe = new THREE.Mesh(geometry);
    uvProbe.position.set(TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2);
    applyStairConcreteWorldUVs(
      uvProbe,
      STAIR_CONCRETE_TILE_METRES,
      TJUNCTION_CENTER_X,
      TJUNCTION_WIDTH / 2,
    );
    return geometry;
  })();
  const conduitMaterial = new THREE.MeshStandardMaterial({
    name: "archive-corridor-conduit",
    color: "#353733",
    roughness: 0.81,
    metalness: 0.15,
  });

  const mainNorthCorniceGeo = createCorniceGeometry(15.92, 0.15, 0.16);
  const mainSouthCorniceGeo = createCorniceGeometry(15.92, 0.15, 0.16);
  const mainWestCorniceGeo = createCorniceGeometry(MAIN_CORRIDOR_WIDTH, 0.15, 0.16);
  const tJunctionEastCorniceGeo = createCorniceGeometry(TJUNCTION_WIDTH, 0.15, 0.16);
  const tJunctionWestBranchCorniceGeo = createCorniceGeometry(7.335, 0.15, 0.16);
  const tJunctionEndPortalCorniceGeo = createCorniceGeometry(TJUNCTION_DEPTH, 0.15, 0.16);

  const hallwayPlasterParts: THREE.BufferGeometry[] = [];
  for (const seg of [
    { center: 1.45, len: 2.9 },
    { center: 6.0, len: 3.8 },
    { center: 11.0, len: 3.8 },
    { center: 15.05, len: 1.9 },
  ]) {
    const g = new THREE.PlaneGeometry(seg.len, CORRIDOR_HEIGHT);
    g.rotateY(Math.PI);
    g.translate(seg.center, CORRIDOR_HEIGHT / 2, MAIN_CORRIDOR_WIDTH / 2);
    hallwayPlasterParts.push(g);
  }
  for (const xPos of [3.5, 8.5, 13.5]) {
    const g = new THREE.PlaneGeometry(1.2, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT);
    g.rotateY(Math.PI);
    g.translate(xPos, HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2, MAIN_CORRIDOR_WIDTH / 2);
    hallwayPlasterParts.push(g);
  }
  for (const seg of [
    { center: 1.95, len: 3.9 },
    { center: 7.0, len: 3.8 },
    { center: 11.75, len: 3.3 },
    { center: 15.3, len: 1.4 },
  ]) {
    const g = new THREE.PlaneGeometry(seg.len, CORRIDOR_HEIGHT);
    g.translate(seg.center, CORRIDOR_HEIGHT / 2, -MAIN_CORRIDOR_WIDTH / 2);
    hallwayPlasterParts.push(g);
  }
  for (const xPos of [4.5, 9.5, 14.0]) {
    const g = new THREE.PlaneGeometry(1.2, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT);
    g.translate(xPos, HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2, -MAIN_CORRIDOR_WIDTH / 2);
    hallwayPlasterParts.push(g);
  }
  const mergedHallwayPlasterGeo = mergeGeometries(hallwayPlasterParts);
  hallwayPlasterParts.forEach((g) => g.dispose());
  mergedHallwayPlasterGeo.computeBoundingBox();
  mergedHallwayPlasterGeo.computeBoundingSphere();

  const wainscotParts: THREE.BufferGeometry[] = [];
  const trim1 = new THREE.BoxGeometry(0.08, 2.72, 0.08);
  trim1.translate(0.08, 2.72 / 2, MAIN_CORRIDOR_WIDTH / 2 - 0.04);
  wainscotParts.push(trim1);
  const trim2 = new THREE.BoxGeometry(0.08, 2.72, 0.08);
  trim2.translate(0.08, 2.72 / 2, -MAIN_CORRIDOR_WIDTH / 2 + 0.04);
  wainscotParts.push(trim2);
  const trim3 = new THREE.BoxGeometry(0.08, 0.08, MAIN_CORRIDOR_WIDTH);
  trim3.translate(0.08, 2.72 + 0.04, 0);
  wainscotParts.push(trim3);
  const plinth1 = new THREE.BoxGeometry(0.165, 0.165, 0.165);
  plinth1.translate(0.08 + 0.08, CORRIDOR_HEIGHT - 0.0825, MAIN_CORRIDOR_WIDTH / 2 - 0.08);
  wainscotParts.push(plinth1);
  const plinth2 = new THREE.BoxGeometry(0.165, 0.165, 0.165);
  plinth2.translate(0.08 + 0.08, CORRIDOR_HEIGHT - 0.0825, -MAIN_CORRIDOR_WIDTH / 2 + 0.08);
  wainscotParts.push(plinth2);
  for (const x of [2.5, 5.5, 8.5, 11.5, 14.5]) {
    const beam = new THREE.BoxGeometry(0.2, 0.198, MAIN_CORRIDOR_WIDTH);
    beam.translate(x, CORRIDOR_HEIGHT - 0.101, 0);
    wainscotParts.push(beam);
  }
  for (const seg of [
    { center: 1.45, len: 2.9 },
    { center: 6.0, len: 3.8 },
    { center: 11.0, len: 3.8 },
    { center: 15.05, len: 1.9 },
  ]) {
    const panel = new THREE.BoxGeometry(seg.len, 1.2, 0.04);
    panel.translate(seg.center, 0.6, MAIN_CORRIDOR_WIDTH / 2 - 0.0215);
    wainscotParts.push(panel);
    const rail = new THREE.BoxGeometry(seg.len, 0.035, 0.05);
    rail.translate(seg.center, 1.205, MAIN_CORRIDOR_WIDTH / 2 - 0.0265);
    wainscotParts.push(rail);
    const base = new THREE.BoxGeometry(seg.len, 0.12, 0.046);
    base.translate(seg.center, 0.06, MAIN_CORRIDOR_WIDTH / 2 - 0.0245);
    wainscotParts.push(base);
  }
  for (const seg of [
    { center: 1.95, len: 3.9 },
    { center: 7.0, len: 3.8 },
    { center: 11.75, len: 3.3 },
    { center: 15.3, len: 1.4 },
  ]) {
    const panel = new THREE.BoxGeometry(seg.len, 1.2, 0.04);
    panel.translate(seg.center, 0.6, -MAIN_CORRIDOR_WIDTH / 2 + 0.0215);
    wainscotParts.push(panel);
    const rail = new THREE.BoxGeometry(seg.len, 0.035, 0.05);
    rail.translate(seg.center, 1.205, -MAIN_CORRIDOR_WIDTH / 2 + 0.0265);
    wainscotParts.push(rail);
    const base = new THREE.BoxGeometry(seg.len, 0.12, 0.046);
    base.translate(seg.center, 0.06, -MAIN_CORRIDOR_WIDTH / 2 + 0.0245);
    wainscotParts.push(base);
  }
  const mergedHallwayWainscotGeo = mergeGeometries(wainscotParts);
  wainscotParts.forEach((g) => g.dispose());
  mergedHallwayWainscotGeo.computeBoundingBox();
  mergedHallwayWainscotGeo.computeBoundingSphere();

  const mainRunnerGeometry = (() => {
    const geo = new THREE.BoxGeometry(MAIN_RUNNER_LEN, RUNNER_THICKNESS, RUNNER_WIDTH, 48, 1, 8);
    addRunnerSurfaceIrregularity(geo, MAIN_RUNNER_LEN, RUNNER_WIDTH, 0.0);
    const uvs = geo.attributes.uv;
    const positions = geo.attributes.position;
    const crossDists = new Float32Array(uvs.count);
    const endDists = new Float32Array(uvs.count);
    for (let i = 0; i < uvs.count; i++) {
      const worldX = positions.getX(i) + MAIN_RUNNER_CENTER_X;
      const worldZ = positions.getZ(i);
      uvs.setXY(i, worldX / RUNNER_TILE_SCALE, worldZ / RUNNER_TILE_SCALE);
      crossDists[i] = positions.getZ(i);
      endDists[i] = MAIN_RUNNER_LEN / 2 - Math.abs(positions.getX(i));
    }
    geo.setAttribute("crossDist", new THREE.BufferAttribute(crossDists, 1));
    geo.setAttribute("endDist", new THREE.BufferAttribute(endDists, 1));
    geo.setAttribute("uv2", uvs.clone());
    uvs.needsUpdate = true;
    return geo;
  })();

  const tJunctionRunnerGeometry = (() => {
    const geo = new THREE.BoxGeometry(RUNNER_WIDTH, RUNNER_THICKNESS, TJUNCTION_RUNNER_LEN, 8, 1, 48);
    geo.rotateY(Math.PI / 2);
    addRunnerSurfaceIrregularity(geo, TJUNCTION_RUNNER_LEN, RUNNER_WIDTH, 3.7);
    geo.rotateY(-Math.PI / 2);
    const uvs = geo.attributes.uv;
    const positions = geo.attributes.position;
    const crossDists = new Float32Array(uvs.count);
    const endDists = new Float32Array(uvs.count);
    for (let i = 0; i < uvs.count; i++) {
      const worldX = positions.getX(i) + TJUNCTION_CENTER_X;
      const worldZ = positions.getZ(i) + TJUNCTION_RUNNER_CENTER_Z;
      uvs.setXY(i, worldZ / RUNNER_TILE_SCALE, -worldX / RUNNER_TILE_SCALE);
      crossDists[i] = positions.getX(i);
      endDists[i] = TJUNCTION_RUNNER_LEN / 2 - Math.abs(positions.getZ(i));
    }
    geo.setAttribute("crossDist", new THREE.BufferAttribute(crossDists, 1));
    geo.setAttribute("endDist", new THREE.BufferAttribute(endDists, 1));
    geo.setAttribute("uv2", uvs.clone());
    uvs.needsUpdate = true;
    return geo;
  })();

  const thresholdParts: THREE.BufferGeometry[] = [];
  const baseThreshold = new THREE.BoxGeometry(1.36, 0.025, 0.22);
  thresholdParts.push(baseThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(3.5, 0.0125, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04)));
  thresholdParts.push(baseThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(8.5, 0.0125, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04)));
  thresholdParts.push(baseThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(13.5, 0.0125, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04)));
  thresholdParts.push(baseThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(4.5, 0.0125, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04)));
  thresholdParts.push(baseThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(9.5, 0.0125, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04)));
  thresholdParts.push(baseThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(14.0, 0.0125, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04)));
  const sideThreshold = new THREE.BoxGeometry(0.22, 0.025, 1.36);
  thresholdParts.push(sideThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(15.878, 0.0125, 5.0)));
  thresholdParts.push(sideThreshold.clone().applyMatrix4(new THREE.Matrix4().setPosition(15.878, 0.0125, -5.0)));
  const stairDoorThreshold = new THREE.BoxGeometry(1.36, 0.025, 0.24);
  thresholdParts.push(stairDoorThreshold);
  stairDoorThreshold.translate(TJUNCTION_CENTER_X, 0.0125, TJUNCTION_WIDTH / 2 - 0.12);
  const mergedDoorThresholdsGeo = mergeGeometries(thresholdParts, false);
  baseThreshold.dispose();
  sideThreshold.dispose();
  thresholdParts.forEach((g) => g.dispose());

  const mergedStairwellPortalTrimGeo = (() => {
    const geos: THREE.BufferGeometry[] = [];
    const pushNonIdx = (g: THREE.BufferGeometry, disposeSrc = true) => {
      const ng = g.index ? g.toNonIndexed() : g;
      if (ng !== g && disposeSrc) g.dispose();
      if (ng.attributes.tangent) ng.deleteAttribute("tangent");
      geos.push(ng);
    };
    const pushBox = (pos: [number, number, number], size: [number, number, number]) => {
      const b = new THREE.BoxGeometry(size[0], size[1], size[2]);
      b.translate(pos[0], pos[1], pos[2]);
      pushNonIdx(b, true);
    };
    pushBox([TJUNCTION_CENTER_X, HALLWAY_DOOR_HEIGHT - 0.015, TJUNCTION_WIDTH / 2 - 0.12], [HALLWAY_DOOR_WIDTH, 0.03, 0.24]);
    pushBox([TJUNCTION_CENTER_X - HALLWAY_DOOR_WIDTH / 2 + 0.015, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 - 0.12], [0.03, HALLWAY_DOOR_HEIGHT, 0.24]);
    pushBox([TJUNCTION_CENTER_X + HALLWAY_DOOR_WIDTH / 2 - 0.015, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 - 0.12], [0.03, HALLWAY_DOOR_HEIGHT, 0.24]);
    const westW = TJUNCTION_WIDTH / 2 - 0.24;
    pushBox([TJUNCTION_CENTER_X - 1.20 + 0.57 / 2, 0.6, westW - 0.0215], [0.57, 1.2, 0.04]);
    pushBox([TJUNCTION_CENTER_X - 1.20 + 0.57 / 2, 1.205, westW - 0.0265], [0.57, 0.035, 0.05]);
    pushBox([TJUNCTION_CENTER_X - 1.20 + 0.57 / 2, 0.06, westW - 0.0245], [0.57, 0.12, 0.046]);
    pushBox([TJUNCTION_CENTER_X + 1.20 - 0.57 / 2, 0.6, westW - 0.0215], [0.57, 1.2, 0.04]);
    pushBox([TJUNCTION_CENTER_X + 1.20 - 0.57 / 2, 1.205, westW - 0.0265], [0.57, 0.035, 0.05]);
    pushBox([TJUNCTION_CENTER_X + 1.20 - 0.57 / 2, 0.06, westW - 0.0245], [0.57, 0.12, 0.046]);
    const cornice = tJunctionEndPortalCorniceGeo.clone();
    cornice.rotateY(Math.PI / 2);
    // This portal sits directly below the Floor 4 landing at y=3.20.
    cornice.translate(TJUNCTION_CENTER_X, 3.20 - 0.001, westW + 0.001);
    pushNonIdx(cornice, true);
    pushBox([TJUNCTION_CENTER_X - HALLWAY_DOOR_WIDTH / 2 - 0.04, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 + 0.015], [0.08, HALLWAY_DOOR_HEIGHT + 0.08, 0.03]);
    pushBox([TJUNCTION_CENTER_X + HALLWAY_DOOR_WIDTH / 2 + 0.04, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 + 0.015], [0.08, HALLWAY_DOOR_HEIGHT + 0.08, 0.03]);
    pushBox([TJUNCTION_CENTER_X, HALLWAY_DOOR_HEIGHT + 0.04, TJUNCTION_WIDTH / 2 + 0.015], [HALLWAY_DOOR_WIDTH + 0.16, 0.08, 0.03]);
    pushBox([TJUNCTION_CENTER_X - HALLWAY_DOOR_WIDTH / 2 - 0.04, 0.10, TJUNCTION_WIDTH / 2 + 0.02], [0.10, 0.20, 0.04]);
    pushBox([TJUNCTION_CENTER_X + HALLWAY_DOOR_WIDTH / 2 + 0.04, 0.10, TJUNCTION_WIDTH / 2 + 0.02], [0.10, 0.20, 0.04]);
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  })();

  const mergedRecordsPortalWainscotGeo = (() => {
    const halfGap = (RECORDS_ROOM_WIDTH - HALLWAY_DOOR_WIDTH) / 2;
    const xOffset = (RECORDS_ROOM_WIDTH + HALLWAY_DOOR_WIDTH) / 4;
    const zPos = -TJUNCTION_WIDTH / 2 + 0.115;
    const left = new THREE.BoxGeometry(halfGap, 1.18, 0.04);
    left.translate(TJUNCTION_CENTER_X - xOffset, 0.61, zPos);
    const right = new THREE.BoxGeometry(halfGap, 1.18, 0.04);
    right.translate(TJUNCTION_CENTER_X + xOffset, 0.61, zPos);
    const merged = mergeGeometries([left, right], false);
    left.dispose();
    right.dispose();
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  })();

  const corridorShellDoors = [
    { position: [3.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04] as [number, number, number], rotationY: 0, label: "CARREL 8-A" },
    { position: [8.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04] as [number, number, number], rotationY: 0, label: "CATALOGUING" },
    { position: [13.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04] as [number, number, number], rotationY: 0, label: "CONSERVATION" },
    { position: [4.5, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04] as [number, number, number], rotationY: Math.PI, label: "CARREL 8-B" },
    { position: [9.5, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04] as [number, number, number], rotationY: Math.PI, label: "INSPECTION 2" },
    { position: [14.0, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04] as [number, number, number], rotationY: Math.PI, label: "STORAGE WING" },
    { position: [15.878, 0, 5.0] as [number, number, number], rotationY: -Math.PI / 2, label: "RECORDS ANNEX" },
    { position: [15.878, 0, -5.0] as [number, number, number], rotationY: -Math.PI / 2, label: "FILE VAULT" },
  ];

  const corridorLampPositions = [
    ...ARCHIVE_CORRIDOR_MAIN_LAMP_X.map((x) => [x, CORRIDOR_HEIGHT, 0] as const),
    ...ARCHIVE_TJUNCTION_LAMP_Z.map((z) => [TJUNCTION_CENTER_X, CORRIDOR_HEIGHT, z] as const),
  ];

  const mergedConduitGeo = (() => {
    const geos: THREE.BufferGeometry[] = [];
    const mainRun = new THREE.CylinderGeometry(0.014, 0.014, 13.0, 8);
    mainRun.rotateZ(Math.PI / 2);
    mainRun.translate(8.9, CORRIDOR_HEIGHT - 0.02, 0);
    geos.push(mainRun);
    const tjRun = new THREE.CylinderGeometry(0.014, 0.014, 15.0, 8);
    tjRun.rotateX(Math.PI / 2);
    tjRun.translate(TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.02, 0);
    geos.push(tjRun);
    for (const cx of ARCHIVE_CORRIDOR_MAIN_LAMP_X) {
      const box = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12);
      box.translate(cx, CORRIDOR_HEIGHT - 0.025, 0);
      geos.push(box);
    }
    for (const cz of ARCHIVE_TJUNCTION_LAMP_Z) {
      const box = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12);
      box.translate(TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.025, cz);
      geos.push(box);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  })();

  const mergedCorridorCeilingGeo = (() => {
    const mainCeil = new THREE.BoxGeometry(MAIN_CORRIDOR_LENGTH + 0.40, 0.08, MAIN_CORRIDOR_WIDTH + 0.36);
    mainCeil.translate(MAIN_CORRIDOR_LENGTH / 2, CORRIDOR_HEIGHT + 0.04, 0);
    const tjCeil = new THREE.BoxGeometry(TJUNCTION_DEPTH + 0.36, 0.08, TJUNCTION_WIDTH + 0.36);
    tjCeil.translate(TJUNCTION_CENTER_X, CORRIDOR_HEIGHT + 0.04, 0);
    const merged = mergeGeometries([mainCeil, tjCeil], false);
    mainCeil.dispose();
    tjCeil.dispose();
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  })();

  const mergedTJunctionPlasterGeo = (() => {
    const geos: THREE.BufferGeometry[] = [];
    const east = new THREE.PlaneGeometry(TJUNCTION_WIDTH, CORRIDOR_HEIGHT);
    east.rotateY(-Math.PI / 2);
    east.translate(TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2, CORRIDOR_HEIGHT / 2, 0);
    geos.push(east);
    const westPlanes: [number, number, number, number][] = [
      [2.945, CORRIDOR_HEIGHT, CORRIDOR_HEIGHT / 2, 2.8975],
      [3.37, CORRIDOR_HEIGHT, CORRIDOR_HEIGHT / 2, 7.315],
      [HALLWAY_DOOR_WIDTH, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT, HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2, 5.0],
      [2.945, CORRIDOR_HEIGHT, CORRIDOR_HEIGHT / 2, -2.8975],
      [3.37, CORRIDOR_HEIGHT, CORRIDOR_HEIGHT / 2, -7.315],
      [HALLWAY_DOOR_WIDTH, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT, HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2, -5.0],
    ];
    for (const [w, h, y, z] of westPlanes) {
      const p = new THREE.PlaneGeometry(w, h);
      p.rotateY(Math.PI / 2);
      p.translate(TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2, y, z);
      geos.push(p);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  })();

  const mergedTJunctionTrimAndCornicesGeo = (() => {
    const geos: THREE.BufferGeometry[] = [];
    const pushNonIdx = (g: THREE.BufferGeometry, disposeSrc = true) => {
      const ng = g.index ? g.toNonIndexed() : g;
      if (ng !== g && disposeSrc) g.dispose();
      if (ng.attributes.tangent) ng.deleteAttribute("tangent");
      geos.push(ng);
    };
    const pushCornice = (base: THREE.BufferGeometry, pos: [number, number, number], rotY: number) => {
      const g = base.clone();
      if (rotY !== 0) g.rotateY(rotY);
      g.translate(pos[0], pos[1], pos[2]);
      pushNonIdx(g, true);
    };
    const pushBox = (pos: [number, number, number], size: [number, number, number]) => {
      const b = new THREE.BoxGeometry(size[0], size[1], size[2]);
      b.translate(pos[0], pos[1], pos[2]);
      pushNonIdx(b, true);
    };
    pushCornice(mainNorthCorniceGeo, [8.04, CORRIDOR_HEIGHT - 0.001, MAIN_CORRIDOR_WIDTH / 2 - 0.001], Math.PI / 2);
    pushCornice(mainSouthCorniceGeo, [8.04, CORRIDOR_HEIGHT - 0.001, -MAIN_CORRIDOR_WIDTH / 2 + 0.001], -Math.PI / 2);
    pushCornice(mainWestCorniceGeo, [0.08 + 0.001, CORRIDOR_HEIGHT - 0.001, 0], 0);
    pushCornice(tJunctionEastCorniceGeo, [TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.001, CORRIDOR_HEIGHT - 0.001, 0], Math.PI);
    pushCornice(tJunctionWestBranchCorniceGeo, [16.00 + 0.001, CORRIDOR_HEIGHT - 0.001, 5.0925], 0);
    pushCornice(tJunctionWestBranchCorniceGeo, [16.00 + 0.001, CORRIDOR_HEIGHT - 0.001, -5.0925], 0);
    pushCornice(tJunctionEndPortalCorniceGeo, [TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.001, -TJUNCTION_WIDTH / 2 + 0.24 - 0.001], -Math.PI / 2);

    pushBox([16.00, CORRIDOR_HEIGHT - 0.0825, MAIN_CORRIDOR_WIDTH / 2], [0.165, 0.165, 0.165]);
    pushBox([16.00, CORRIDOR_HEIGHT - 0.0825, -MAIN_CORRIDOR_WIDTH / 2], [0.165, 0.165, 0.165]);
    pushBox([18.40 - 0.08, CORRIDOR_HEIGHT - 0.0825, TJUNCTION_WIDTH / 2 - 0.08], [0.165, 0.165, 0.165]);
    pushBox([18.40 - 0.08, CORRIDOR_HEIGHT - 0.0825, -TJUNCTION_WIDTH / 2 + 0.08], [0.165, 0.165, 0.165]);
    pushBox([16.00 + 0.08, CORRIDOR_HEIGHT - 0.0825, TJUNCTION_WIDTH / 2 - 0.24 + 0.08], [0.165, 0.165, 0.165]);
    pushBox([16.00 + 0.08, CORRIDOR_HEIGHT - 0.0825, -TJUNCTION_WIDTH / 2 + 0.24 - 0.08], [0.165, 0.165, 0.165]);

    const eastWainscotX = TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2;
    pushBox([eastWainscotX - 0.0215, 0.6, 0], [0.04, 1.2, TJUNCTION_WIDTH]);
    pushBox([eastWainscotX - 0.0265, 1.205, 0], [0.05, 0.035, TJUNCTION_WIDTH]);
    pushBox([eastWainscotX - 0.0245, 0.06, 0], [0.046, 0.12, TJUNCTION_WIDTH]);

    const westWainscotX = TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2;
    for (const [cz, len] of [[2.8875, 2.925], [7.205, 3.11], [-2.8875, 2.925], [-7.205, 3.11]] as const) {
      pushBox([westWainscotX + 0.0215, 0.6, cz], [0.04, 1.2, len]);
      pushBox([westWainscotX + 0.0265, 1.205, cz], [0.05, 0.035, len]);
      pushBox([westWainscotX + 0.0245, 0.06, cz], [0.046, 0.12, len]);
    }

    for (const [pz, pSign] of [[MAIN_CORRIDOR_WIDTH / 2, -1], [-MAIN_CORRIDOR_WIDTH / 2, 1]] as const) {
      pushBox([16.00 - 0.002, 0.6, pz + pSign * 0.002], [0.054, 1.2, 0.054]);
      pushBox([16.00, 1.205, pz], [0.065, 0.038, 0.065]);
      pushBox([16.00, 0.06, pz], [0.062, 0.122, 0.062]);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  })();

  const ownedMaterials = [
    floorMaterial,
    tJunctionFloorMaterial,
    carpetRunnerMaterial,
    wallPlasterMaterial,
    ceilingMaterial,
    doorThresholdMaterial,
    conduitMaterial,
  ];
  const ownedGeometries = [
    mergedHallwayPlasterGeo,
    mergedHallwayWainscotGeo,
    mainRunnerGeometry,
    tJunctionRunnerGeometry,
    mergedDoorThresholdsGeo,
    mergedStairwellPortalTrimGeo,
    mergedRecordsPortalWainscotGeo,
    mergedConduitGeo,
    mergedCorridorCeilingGeo,
    mergedTJunctionPlasterGeo,
    mergedTJunctionTrimAndCornicesGeo,
  ];

  sharedCorridorShellAssets = {
    floorMaterial,
    tJunctionFloorMaterial,
    carpetRunnerMaterial,
    wallPlasterMaterial,
    ceilingMaterial,
    wainscotWoodMaterial,
    doorThresholdMaterial,
    stairwellPlasterMaterial,
    conduitMaterial,
    mergedHallwayPlasterGeo,
    mergedHallwayWainscotGeo,
    mainRunnerGeometry,
    tJunctionRunnerGeometry,
    mergedDoorThresholdsGeo,
    mergedStairwellPortalTrimGeo,
    stairwellSouthWallGeometry,
    mergedRecordsPortalWainscotGeo,
    mergedConduitGeo,
    mergedCorridorCeilingGeo,
    mergedTJunctionPlasterGeo,
    mergedTJunctionTrimAndCornicesGeo,
    corridorShellDoors,
    corridorLampPositions,
    ownedMaterials,
    ownedGeometries,
  };
  return sharedCorridorShellAssets;
}

/** Release GPU associations of persistent Archive-only caches on scene exit. */
export function clearArchiveCorridorCaches(): void {
  if (sharedCorridorShellAssets) {
    sharedCorridorShellAssets.ownedMaterials.forEach((m) => m.dispose());
    sharedCorridorShellAssets.ownedGeometries.forEach((g) => g.dispose());
    sharedCorridorShellAssets = null;
  }
  ownedCorridorMaterials.forEach(material => material.dispose());
  ownedCorridorMaterials.clear();
  if (cachedPlaqueMaterials) Object.values(cachedPlaqueMaterials).forEach(material => material.dispose());
  if (cachedPlaqueWearMaps) Object.values(cachedPlaqueWearMaps).forEach(texture => texture.dispose());
  if (cachedPlaqueGeometries) Object.values(cachedPlaqueGeometries).forEach(geometry => geometry.dispose());
  cachedPlaqueMaterials = null;
  cachedPlaqueWearMaps = null;
  cachedPlaqueGeometries = null;
  PLAQUE_LETTERING_CACHE.forEach(texture => texture.dispose());
  PLAQUE_LETTERING_CACHE.clear();
  DOOR_OPENING_WALL_GEO_CACHE.forEach(geometry => geometry.dispose());
  DOOR_OPENING_WALL_GEO_CACHE.clear();
  CORNICE_GEO_CACHE.forEach(geometry => geometry.dispose());
  CORNICE_GEO_CACHE.clear();
  HALLWAY_DOOR_CACHE.forEach(root => root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(material => material.dispose());
  }));
  HALLWAY_DOOR_CACHE.clear();
  clearFlowerLampTemplate();
}

export function clearFlowerLampTemplate(): void {
  if (masterFlowerLampTemplate) {
    masterFlowerLampTemplate.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else if (child.material) child.material.dispose();
      }
    });
    masterFlowerLampTemplate = null;
  }
}

export function buildFlowerStyleCeilingLamp(scene: THREE.Group): THREE.Group {
  if (masterFlowerLampTemplate) {
    return masterFlowerLampTemplate.clone(true);
  }

  scene.updateMatrixWorld(true);
  const source = scene.clone(true);
  source.updateMatrixWorld(true);
  source.scale.setScalar(0.01);
  source.updateMatrixWorld(true);

  // Hide the flat 80cm decal polygon Object_2
  const o2 = source.getObjectByName("Object_2");
  if (o2) {
    o2.visible = false;
  }

  // Find the top of Object_3 (canopy rosette collar) and anchor the lamp assembly to y = 0
  const o3 = source.getObjectByName("Object_3");
  if (o3) {
    o3.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(o3, true);
    const topY = b3.max.y;

    // The cord collar center at topY is at local (X: 0.0103, Z: -0.0158)
    const anchorX = 0.0103;
    const anchorZ = -0.0158;

    // Anchor the top of the lamp fixture cleanly to y = 0, with cord center exactly at (0, 0)
    source.position.set(-anchorX, -topY, -anchorZ);
    source.updateMatrixWorld(true);
  }

  // Create authoritative root assembly at scale 1.0
  const root = new THREE.Group();
  root.name = "CeilingLamp_FlowerStyle_Root";

  // Create an authentic architectural cast-brass ceiling canopy rosette at 1:1 scale
  const rosetteGroup = new THREE.Group();
  rosetteGroup.name = "CeilingLamp_CanopyRosette";

  // Heavy architectural ceiling mounting plate (flush with ceiling at y = 0)
  const canopyPlateGeo = new THREE.CylinderGeometry(0.078, 0.084, 0.022, 24);
  canopyPlateGeo.translate(0, -0.011, 0);
  const canopyPlateMat = new THREE.MeshStandardMaterial({
    name: "CeilingLamp_CanopyRosettePlate",
    color: new THREE.Color("#2d2924"),
    roughness: 0.58,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  // Stepped rosette molded rim merged into mounting plate (flush against ceiling)
  const steppedRimGeo = new THREE.CylinderGeometry(0.084, 0.090, 0.008, 24);
  steppedRimGeo.translate(0, -0.004, 0);
  const mergedCanopyGeo = mergeGeometries([canopyPlateGeo, steppedRimGeo], false);
  canopyPlateGeo.dispose();
  steppedRimGeo.dispose();
  const canopyPlate = new THREE.Mesh(mergedCanopyGeo, canopyPlateMat);
  canopyPlate.castShadow = false;
  canopyPlate.receiveShadow = true;
  rosetteGroup.add(canopyPlate);

  // Cord strain relief brass hex compression bushing
  const bushingGeo = new THREE.CylinderGeometry(0.016, 0.020, 0.026, 16);
  const bushingMat = new THREE.MeshStandardMaterial({
    name: "CeilingLamp_CordBushing",
    color: new THREE.Color("#3a342c"),
    roughness: 0.52,
    metalness: 0.85,
  });
  const bushing = new THREE.Mesh(bushingGeo, bushingMat);
  bushing.position.set(0, -0.024, 0);
  bushing.castShadow = false;
  bushing.receiveShadow = true;
  rosetteGroup.add(bushing);

  // Solid cord bridging sleeve to ensure zero seam gap between bushing and fixture cord
  const bridgeSleeveGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.040, 16);
  const bridgeSleeveMat = new THREE.MeshStandardMaterial({
    name: "CeilingLamp_CordBridgeSleeve",
    color: new THREE.Color("#181614"),
    roughness: 0.75,
    metalness: 0.25,
  });
  const bridgeSleeve = new THREE.Mesh(bridgeSleeveGeo, bridgeSleeveMat);
  bridgeSleeve.position.set(0, -0.020, 0);
  bridgeSleeve.castShadow = false;
  bridgeSleeve.receiveShadow = true;
  rosetteGroup.add(bridgeSleeve);

  const meshesToAdd: THREE.Object3D[] = [];

  source.traverse((child) => {
    if (child instanceof THREE.Light) {
      child.visible = false;
      child.intensity = 0;
      return;
    }
    if (child instanceof THREE.Mesh) {
      child.castShadow = false;
      child.receiveShadow = false;

      // Object_2 handled above (hidden)
      if (child.name === "Object_2" || /lambert2SG/i.test(child.material?.name || "")) {
        child.visible = false;
        return;
      }

      // 2. Object_4: Interior bulb (phong2SG)
      if (child.name === "Object_4" || /phong2SG|bulb/i.test(child.material?.name || "")) {
        const bulbMat = (child.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
        if (bulbMat.isMeshStandardMaterial) {
          bulbMat.color = new THREE.Color("#fff2d6");
          bulbMat.emissive = new THREE.Color("#ffb330");
          bulbMat.emissiveIntensity = 0.8;
        }
        child.material = bulbMat;
        return;
      }

      // 3. Object_3: The flower shade + cord + socket fitting (phong1SG)
      if (child.name === "Object_3" || /phong1SG|shade/i.test(child.material?.name || "")) {
        const origMat = (Array.isArray(child.material) ? child.material[0] : child.material) as THREE.MeshStandardMaterial;
        const geom = child.geometry as THREE.BufferGeometry;
        const pos = geom.attributes.position;
        const indices = geom.index ? geom.index.array : null;

        if (indices && pos) {
          const shadeIndices: number[] = [];
          const cordIndices: number[] = [];

          for (let i = 0; i < indices.length; i += 3) {
            const i0 = indices[i], i1 = indices[i + 1], i2 = indices[i + 2];
            const z0 = pos.getZ(i0), z1 = pos.getZ(i1), z2 = pos.getZ(i2);
            // Glass shade neck is at Z <= 75.8; socket fitting and cord are at Z >= 75.8
            const avgZ = (z0 + z1 + z2) / 3;
            if (avgZ <= 76.5) {
              shadeIndices.push(i0, i1, i2);
            } else {
              cordIndices.push(i0, i1, i2);
            }
          }

          // A. Flower glass shade, re-enamelled banker's-lamp green. The authored
          // brown glass tint is dropped in favour of the cased-green colour; the
          // tooling and micro-surface stay in the normal/roughness maps. No
          // emission, so the practical lights are untouched.
          const shadeGeom = geom.clone();
          shadeGeom.setIndex(shadeIndices);
          const shadeMat = new THREE.MeshPhysicalMaterial({
            name: "CeilingLamp_BankersGreen_Shade",
            color: new THREE.Color("#2f5a45"),
            roughness: 0.42,
            metalness: 0.04,
            clearcoat: 0.22,
            clearcoatRoughness: 0.3,
            reflectivity: 0.45,
            transparent: false,
            opacity: 1.0,
            transmission: 0.0,
            depthWrite: true,
            side: THREE.DoubleSide, // Ensure shade petals are fully visible from both underside and exterior
            emissive: new THREE.Color("#000000"),
            emissiveIntensity: 0,
          });
          if (origMat.normalMap) {
            shadeMat.normalMap = origMat.normalMap;
            shadeMat.normalScale = new THREE.Vector2(0.35, 0.35);
          }
          if (origMat.roughnessMap) {
            shadeMat.roughnessMap = origMat.roughnessMap;
          }
          child.geometry = shadeGeom;
          child.material = shadeMat;
          child.castShadow = true;
          child.receiveShadow = true;

          // B. Cord & socket/hardware: authentic GLB material with original cord texture
          const cordGeom = geom.clone();
          cordGeom.setIndex(cordIndices);
          const cordMat = origMat.clone();
          cordMat.transparent = false;
          cordMat.opacity = 1.0;
          cordMat.depthWrite = true;
          cordMat.side = THREE.DoubleSide;
          if ((cordMat as THREE.MeshPhysicalMaterial).transmission !== undefined) {
            (cordMat as THREE.MeshPhysicalMaterial).transmission = 0.0;
          }
          cordMat.color = new THREE.Color("#ffffff"); // Preserve original texture tint
          cordMat.emissive = new THREE.Color("#000000");
          cordMat.roughness = 0.68;
          cordMat.metalness = 0.35;

          const cordMesh = new THREE.Mesh(cordGeom, cordMat);
          cordMesh.name = "CeilingLamp_CordAndFitting";
          cordMesh.castShadow = true;
          cordMesh.receiveShadow = true;
          if (child.parent) {
            child.parent.add(cordMesh);
          } else {
            meshesToAdd.push(cordMesh);
          }
        }
      }
    }
  });

  for (const m of meshesToAdd) {
    source.add(m);
  }

  root.add(source);
  root.add(rosetteGroup);

  masterFlowerLampTemplate = root;
  return masterFlowerLampTemplate.clone(true);
}

const ARCHIVE_CORRIDOR_MAIN_LAMP_X = [2.8, 7.0, 11.2, 15.0] as const;
const ARCHIVE_TJUNCTION_LAMP_Z = [-7.0, -3.5, 0, 3.5, 7.0] as const;

function InstancedCorridorLampShells({
  positions,
}: {
  positions: ReadonlyArray<readonly [number, number, number]>;
}) {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");
  const instancedMeshes = useMemo(() => {
    const lampTemplate = buildFlowerStyleCeilingLamp(scene);
    lampTemplate.updateMatrixWorld(true);
    const meshes: THREE.InstancedMesh[] = [];
    const instanceTranslation = new THREE.Matrix4();
    const finalMatrix = new THREE.Matrix4();

    lampTemplate.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || !child.visible) return;
      if (child.name === "Object_4" || /phong2SG|bulb/i.test((child.material as THREE.Material)?.name || "")) {
        return;
      }
      const inst = new THREE.InstancedMesh(child.geometry, child.material, positions.length);
      inst.name = child.name || "corridor-lamp-instanced";
      inst.castShadow = child.castShadow;
      inst.receiveShadow = child.receiveShadow;
      positions.forEach(([px, py, pz], idx) => {
        instanceTranslation.makeTranslation(px, py, pz);
        finalMatrix.multiplyMatrices(instanceTranslation, child.matrixWorld);
        inst.setMatrixAt(idx, finalMatrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingBox();
      inst.computeBoundingSphere();
      meshes.push(inst);
    });
    return meshes;
  }, [scene, positions]);

  useEffect(() => () => {
    instancedMeshes.forEach((m) => m.dispose());
  }, [instancedMeshes]);

  return (
    <group name="corridor-instanced-lamp-shells">
      {instancedMeshes.map((mesh, i) => (
        <primitive key={i} object={mesh} />
      ))}
    </group>
  );
}

function InstitutionalCeilingLamp({
  position,
  flicker = false,
  castShadow = true,
  hideStaticShell = false,
  spillScale = 0.2,
  zoneKey = "corridor-shell",
}: {
  position: [number, number, number];
  flicker?: boolean;
  castShadow?: boolean;
  hideStaticShell?: boolean;
  /** Shade-transmission spill as a fraction of fixture output. */
  spillScale?: number;
  zoneKey?: string;
}) {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const lightTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(0, -3.2, 0);
    return target;
  }, []);

  const lamp = useMemo(() => {
    const root = buildFlowerStyleCeilingLamp(scene);
    if (hideStaticShell) {
      root.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const isBulb = child.name === "Object_4" || /phong2SG|bulb/i.test((child.material as THREE.Material)?.name || "");
        if (!isBulb) {
          child.visible = false;
          child.castShadow = false;
        }
      });
    }
    return root;
  }, [scene, hideStaticShell]);
  const spotIntensity = ARCHIVE_PENDANT_OUTPUT_GAIN * (
    archiveLampIntensity(3.8, '#ffe2ba', ARCHIVE_PENDANT_COLOR)
    + archiveLampIntensity(1.8, '#fae4ba', ARCHIVE_PENDANT_COLOR));
  useArchivePendantResponse(lamp, spotLightRef, spotIntensity,
    position[0] * .73 + position[2] * .41, flicker);

  useEffect(() => {
    if (spotLightRef.current && castShadow) {
      spotLightRef.current.shadow.autoUpdate = false;
      spotLightRef.current.shadow.needsUpdate = false;
      return registerShadowLight(spotLightRef.current, zoneKey);
    }
  }, [castShadow, zoneKey]);

  return (
    <group position={position} name="archive-style-corridor-ceiling-lamp">
      <primitive object={lamp} />
      <primitive object={lightTarget} />
      {/* Opaque shade directs the bulb output into one shadowed downward cone. */}
      <spotLight
        ref={spotLightRef}
        position={ARCHIVE_PENDANT_EMITTER}
        target={lightTarget}
        color={ARCHIVE_PENDANT_COLOR}
        intensity={spotIntensity}
        distance={7.2}
        angle={Math.PI / 2.75}
        penumbra={0.68}
        decay={2.0}
        castShadow={castShadow}
        shadow-autoUpdate={false}
        shadow-bias={-0.00015}
        shadow-normalBias={0.006}
        shadow-camera-near={0.05}
        shadow-camera-far={7.2}
        shadow-mapSize={castShadow ? [512, 512] : undefined}
      />
      {/* Soft local spill keeps the shade believable without adding another shadow map. */}
      <pointLight
        name="archive-ceiling-lamp-soft-spill"
        position={ARCHIVE_PENDANT_EMITTER}
        color="#f3c58f"
        intensity={spotIntensity * spillScale}
        distance={3.6}
        decay={2.0}
        castShadow={false}
      />
    </group>
  );
}
export default function ArchiveCorridorNetwork({ position = [0, 0, 0], rotationY = 0, wing = "east", connectionsOnly = false, includeStairwell = true, preserveSharedCaches = false }: CorridorNetworkProps) {
  const isWest = wing === "west";
  const doorKeyFor = (label: string) => (isWest ? `west/${label}` : label);
  const departmentDoorLabel = (key: string) =>
    ARCHIVE_DEPARTMENT_ROOMS[wing].find((room) => room.doorKey === key)?.label ?? key;
  const { camera } = useThree();
  useEffect(() => {
    if (!isWest) {
      archiveLifecycle.reportComponentReady("corridor");
    }
    return () => {
      if (!isWest && !preserveSharedCaches) {
        clearArchiveCorridorCaches();
      }
    };
  }, [isWest, preserveSharedCaches]);

  const stairwellGroupRef = useRef<THREE.Group>(null);
  const recordsGroupRef = useRef<THREE.Group>(null);

  const {
    floorMaterial,
    tJunctionFloorMaterial,
    carpetRunnerMaterial,
    wallPlasterMaterial,
    ceilingMaterial,
    wainscotWoodMaterial,
    doorThresholdMaterial,
    stairwellPlasterMaterial,
    conduitMaterial,
    mergedHallwayPlasterGeo,
    mergedHallwayWainscotGeo,
    mainRunnerGeometry,
    tJunctionRunnerGeometry,
    mergedDoorThresholdsGeo,
    mergedStairwellPortalTrimGeo,
    stairwellSouthWallGeometry,
    mergedRecordsPortalWainscotGeo,
    mergedConduitGeo,
    mergedCorridorCeilingGeo,
    mergedTJunctionPlasterGeo,
    mergedTJunctionTrimAndCornicesGeo,
    corridorShellDoors,
    corridorLampPositions,
  } = useMemo(() => getOrCreateSharedCorridorShellAssets(), []);

return (
<group position={position} rotation={[0, rotationY, 0]} name={isWest ? "archive-west-corridor-network" : "archive-corridor-network"}>
<group name={isWest ? "west-corridor-shell-subscene-group" : "corridor-shell-subscene-group"}>
{/* ============================================================
0\\. THRESHOLD AT REPOSITORY DOUBLE DOORS (X = 0)
Corridor width (2.85m) matches double door body width (2.85m)
so side walls connect 100% flush with zero side gaps.
\\============================================================ */}
{/* Header Wall above Double Doors (from Y = 2.72 to 3.60, spanning full width) */}
<mesh
position={[0.08, 2.72 + (CORRIDOR_HEIGHT - 2.72) / 2, 0]}
material={wallPlasterMaterial}
receiveShadow
>
<boxGeometry args={[0.16, CORRIDOR_HEIGHT - 2.72, MAIN_CORRIDOR_WIDTH]} />
</mesh>

{/* ============================================================
1\\. MAIN HALLWAY (X: 0 to 16.0, Z: -MAIN_CORRIDOR_WIDTH / 2 to +MAIN_CORRIDOR_WIDTH / 2)
\\============================================================ */}
{/* Main Hallway Floor (Extended from X = -0.35 to X = 16.0 to bridge flush under Repository doors) */}
<mesh
  position={[MAIN_CORRIDOR_FLOOR_CENTER_X, -0.02, 0]}
  material={floorMaterial}
  receiveShadow
>
  <boxGeometry args={[MAIN_CORRIDOR_FLOOR_LENGTH, 0.04, MAIN_CORRIDOR_FLOOR_WIDTH]} />
</mesh>
{/* Central Carpet Runner along Hallway (Physical 5mm Depth and Bound Edge Binding) */}
<group name="main-corridor-carpet-runner">
  <mesh
    position={[MAIN_RUNNER_CENTER_X, RUNNER_Y_CENTER, 0]}
    geometry={mainRunnerGeometry}
    material={carpetRunnerMaterial}
    receiveShadow
  />
</group>
{/* Unified Main Hallway + T-Junction Ceiling Slab */}
<mesh
  geometry={mergedCorridorCeilingGeo}
  material={ceilingMaterial}
  receiveShadow
/>
{/* Unified T-Junction Plaster Walls */}
<mesh
  geometry={mergedTJunctionPlasterGeo}
  material={wallPlasterMaterial}
  receiveShadow
/>
{/* Unified Main Cornices, T-Junction Cornices, Plinths, Wainscot & Corner Returns */}
<mesh
  geometry={mergedTJunctionTrimAndCornicesGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* Hallway Unified Plaster Walls (North & South segments + headers merged into 1 draw call) */}
<mesh
  geometry={mergedHallwayPlasterGeo}
  material={wallPlasterMaterial}
  receiveShadow
/>
{/* Hallway Unified Wainscot & Architectural Trim (Plinths, Beams, Wainscot, Chair Rails, Baseboards merged into 1 draw call) */}
<mesh
  geometry={mergedHallwayWainscotGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* --- Hallway Doors: Exact Single Door Asset (door_wooden_old_-9mb.glb) Set Flush with Walls --- */}
<InstancedCorridorDoorStatics doors={corridorShellDoors} />
{/* North Wall Doors (facing into hallway towards -Z) */}
<InstitutionalHallwayDoor position={[3.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} rotationY={0} label={departmentDoorLabel("CARREL 8-A")} doorKey={doorKeyFor("CARREL 8-A")} instancedStaticFrameAndPlaque />
<InstitutionalHallwayDoor position={[8.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} rotationY={0} label={departmentDoorLabel("CATALOGUING")} doorKey={doorKeyFor("CATALOGUING")} instancedStaticFrameAndPlaque />
<InstitutionalHallwayDoor position={[13.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} rotationY={0} label={departmentDoorLabel("CONSERVATION")} doorKey={doorKeyFor("CONSERVATION")} instancedStaticFrameAndPlaque />
{/* South Wall Doors (facing into hallway towards +Z) */}
<InstitutionalHallwayDoor position={[4.5, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} rotationY={Math.PI} label={departmentDoorLabel("CARREL 8-B")} doorKey={doorKeyFor("CARREL 8-B")} instancedStaticFrameAndPlaque />
<InstitutionalHallwayDoor position={[9.5, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} rotationY={Math.PI} label={departmentDoorLabel("INSPECTION 2")} doorKey={doorKeyFor("INSPECTION 2")} instancedStaticFrameAndPlaque />
<InstitutionalHallwayDoor position={[14.0, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} rotationY={Math.PI} label={departmentDoorLabel("STORAGE WING")} doorKey={doorKeyFor("STORAGE WING")} instancedStaticFrameAndPlaque />
{/* Merged Door Thresholds across all corridor and branch doors (1 Draw Call) */}
{mergedDoorThresholdsGeo && (
  <mesh geometry={mergedDoorThresholdsGeo} material={doorThresholdMaterial} receiveShadow castShadow />
)}
{/* Instanced static shells (glass shades, cords, ceiling canopies) across all 9 corridor ceiling lamps */}
<InstancedCorridorLampShells positions={corridorLampPositions} />
{/* Institutional Ceiling Lamps along Main Hallway */}
{ARCHIVE_CORRIDOR_MAIN_LAMP_X.map((x, i) => (
<InstitutionalCeilingLamp key={i} position={[x, CORRIDOR_HEIGHT, 0]} flicker={i === 2} castShadow hideStaticShell spillScale={isWest ? 0.1 : 0.2} zoneKey={isWest ? "west-corridor-shell" : "corridor-shell"} />
))}
{/* Merged Surface-Mounted Industrial Electrical Conduit & Junction Boxes (1 Draw Call) */}
<mesh geometry={mergedConduitGeo} material={conduitMaterial} />
{/* ============================================================
2\\. T-JUNCTION TRANSVERSE CORRIDOR (At X = 16 to 18.4, Z: -9.0 to +9.0)
\\============================================================ */}
{/* T-Junction Floor: extended from Z = -9.45 to Z = +9.45 to cover door thresholds at both ends.
Walls and doorway cutouts remain unchanged. Uses tJunctionFloorMaterial with matched 1.75m physical scale. */}
<mesh
  position={[TJUNCTION_CENTER_X, -0.02, TJUNCTION_FLOOR_CENTER_Z]}
  material={tJunctionFloorMaterial}
  receiveShadow
>
  <boxGeometry args={[TJUNCTION_DEPTH, 0.04, TJUNCTION_FLOOR_LENGTH]} />
</mesh>
{/* T-Junction Carpet Runner (Physical 5mm Depth and Bound Edge Binding) */}
<group name="tjunction-carpet-runner">
  <mesh
    position={[TJUNCTION_CENTER_X, RUNNER_Y_CENTER, TJUNCTION_RUNNER_CENTER_Z]}
    geometry={tJunctionRunnerGeometry}
    material={carpetRunnerMaterial}
    receiveShadow
  />
</group>
{/* T-Junction Framed Painting on East Wall */}
<ArchiveCorridorPainting
  position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.002, 1.80, 0]}
  rotation={[0, -Math.PI / 2, 0]}
/>
{/* T-Junction Demi-lune Console Table (positioned freestanding and flush in front of the wainscot baseboard and panel molding without sinking) */}
<ArchiveCorridorTable
  position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.060, 0, 0]}
  rotation={[0, -Math.PI / 2, 0]}
/>
{/* T-Junction side doors: retain the existing wall openings and fit the same
supplied vintage double-door model to each opening. */}
<InstitutionalHallwayDoor
  position={[15.878, 0, 5.0]}
  rotationY={-Math.PI / 2}
  label="RECORDS ANNEX"
  doorKey={doorKeyFor("RECORDS ANNEX")}
  instancedStaticFrameAndPlaque
/>
<InstitutionalHallwayDoor
  position={[15.878, 0, -5.0]}
  rotationY={-Math.PI / 2}
  label="FILE VAULT"
  doorKey={doorKeyFor("FILE VAULT")}
  instancedStaticFrameAndPlaque
/>
{/* Lamps along T-Junction */}
{ARCHIVE_TJUNCTION_LAMP_Z.map((zOffset) => (
  <InstitutionalCeilingLamp key={zOffset} position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT, zOffset]} castShadow hideStaticShell spillScale={isWest ? 0.1 : 0.2} zoneKey={isWest ? "west-corridor-shell" : "corridor-shell"} />
))}
{/* Restrained warm bounce at the junction, consistent with the tungsten practicals. */}
<pointLight
  position={[TJUNCTION_CENTER_X, 2.6, 0]}
  color="#e3c99a"
  intensity={0.18}
  distance={5.0}
  decay={2.0}
  castShadow={false}
/>
{/* Gentle archival picture illumination on the East Wall hero painting & console table */}
<pointLight
  position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.45, 2.15, 0]}
  color="#fbe3b5"
  intensity={0.38}
  distance={2.8}
  decay={2.0}
  castShadow={false}
/>
{/* Restored Institutional Hallway Door with authentic aged brass plaque */}
</group>
<group name={isWest ? "west-stairwell-portal-group" : "stairwell-portal-group"}>
  {/* ============================================================
  3\. BRANCH B: UNIFIED CORRIDOR-TO-STAIRWELL SEPARATING WALL (+Z = +9.0)
  One storey-tall structural piece: 0.24m deep, exactly the shaft's outer width,
  running from the landing to the storey slab above so no slot opens over the
  door. Wallpaper and wainscoting on the corridor side, concrete and timber door
  casing architrave on the stairwell side, timber jamb lining in the opening.
  \============================================================ */}
  <group name="corridor-to-stairwell-separating-wall-assembly">
    {/* Corridor-facing Wall Slab with Doorway Cutout (facing South / -Z) */}
    <mesh
      position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2 - 0.18]}
      geometry={stairwellSouthWallGeometry}
      material={wallPlasterMaterial}
      receiveShadow
      castShadow
    />
    {/* Stairwell-facing Wall Slab with Doorway Cutout (facing North / +Z) */}
    <mesh
      position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2 - 0.06]}
      geometry={stairwellSouthWallGeometry}
      material={stairwellPlasterMaterial}
      receiveShadow
      castShadow
    />

    {/* Merged Doorway Jamb, Wainscot, Cornice & Stairwell Architrave Trim */}
    <mesh
      geometry={mergedStairwellPortalTrimGeo}
      material={wainscotWoodMaterial}
      castShadow
      receiveShadow
    />

    <InstitutionalHallwayDoor
      position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2 - 0.12]}
      rotationY={0}
      label="STAIRWELL"
      doorKey={doorKeyFor("STAIRWELL")}
    />
  </group>
</group>

{/* Ground-Level Stairwell Subscene connected at +TJUNCTION_WIDTH / 2 (+Z) */}
{!isWest && !connectionsOnly && includeStairwell && (
  <Suspense fallback={null}>
    <group ref={stairwellGroupRef} name="stairwell-subscene-group">
      <ArchiveStairwellSubscene
        position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2]}
        rotationY={0}
      />
    </group>
  </Suspense>
)}
{/* ============================================================
4\\. BRANCH A: RECORDS ROOM ENTRANCE (-Z = -9.0)
\============================================================ */}
{/* The Records Room owns the wall behind this portal. Do not add a second
    coplanar header here: its duplicate surface caused the horizontal z-fighting seam. */}
{/* Hallway-facing wallpaper finish on the Records Room entrance wall.
    These planes cover only the corridor side of the existing wall pieces:
    two side fields above the wainscoting and the header above the door.
    The doorway stays open, and the room-facing plaster is untouched. */}
<group name={isWest ? "west-records-portal-group" : "records-portal-group"}>
<mesh
  position={[TJUNCTION_CENTER_X - (RECORDS_ROOM_WIDTH + HALLWAY_DOOR_WIDTH) / 4, 2.4, -TJUNCTION_WIDTH / 2 + 0.096]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[(RECORDS_ROOM_WIDTH - HALLWAY_DOOR_WIDTH) / 2, CORRIDOR_HEIGHT - 1.2]} />
</mesh>
<mesh
  position={[TJUNCTION_CENTER_X + (RECORDS_ROOM_WIDTH + HALLWAY_DOOR_WIDTH) / 4, 2.4, -TJUNCTION_WIDTH / 2 + 0.096]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[(RECORDS_ROOM_WIDTH - HALLWAY_DOOR_WIDTH) / 2, CORRIDOR_HEIGHT - 1.2]} />
</mesh>
<mesh
  position={[TJUNCTION_CENTER_X, (HALLWAY_DOOR_HEIGHT + CORRIDOR_HEIGHT) / 2, -TJUNCTION_WIDTH / 2 + 0.096]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[HALLWAY_DOOR_WIDTH, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT]} />
</mesh>
<mesh
  geometry={mergedRecordsPortalWainscotGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
<InstitutionalHallwayDoor
  position={[TJUNCTION_CENTER_X, 0, -TJUNCTION_WIDTH / 2]}
  rotationY={Math.PI}
  label="RECORDS ROOM"
  doorKey={doorKeyFor("RECORDS ROOM")}
/>
{/* Threshold bridges the 0.10m floor setback without overlapping wall faces. */}
<mesh position={[TJUNCTION_CENTER_X, 0.006, -TJUNCTION_WIDTH / 2]} material={doorThresholdMaterial}>
  <boxGeometry args={[1.5, 0.012, 0.2]} />
</mesh>
</group>
{/* The Records Room is situated beyond -TJUNCTION_WIDTH/2 along Z */}
{!isWest && !connectionsOnly && (
  <Suspense fallback={null}>
    <group ref={recordsGroupRef} name="records-room-subscene-group">
      <ArchiveRecordsRoom
        position={[TJUNCTION_CENTER_X, 0, -TJUNCTION_WIDTH / 2 - RECORDS_ROOM_LENGTH / 2]}
        rotationY={0}
      />
    </group>
  </Suspense>
)}
<Suspense fallback={null}>
  {!connectionsOnly && <ArchiveDepartmentRooms wing={wing} prepareIncrementally={preserveSharedCaches} />}
</Suspense>
</group>
);
}
if (typeof window !== "undefined") {
  const corrPreloads = [
    "/objects/repository/ceiling_lamp_flower_style.glb",
    "/objects/archive/door_wooden_old_-9mb.glb",
    "/objects/archive/radiator_-_11mb.glb",
    "/objects/corridor/console_table.glb",
    CORRIDOR_PAINTING_GLB_PATH,
  ];
  const defer = (fn: () => void) => {
    if (typeof (window as any).requestIdleCallback === "function") {
      (window as any).requestIdleCallback(fn, { timeout: 4000 });
    } else {
      setTimeout(fn, 200);
    }
  };
  corrPreloads.forEach((p, i) => defer(() => { try { useGLTF.preload(p); } catch {} }));
}
