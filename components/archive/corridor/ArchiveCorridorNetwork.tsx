

import React, { useMemo, useState, useRef, useEffect, Suspense } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import ArchiveRecordsRoom, { RECORDS_ROOM_LENGTH, RECORDS_ROOM_WIDTH } from "./ArchiveRecordsRoom";
import ArchiveStairwellSubscene from "./ArchiveStairwellSubscene";
import { applyCeilingSootHalos } from "../shaders/ArchiveAgingShaders";
import { getArchiveLampCookieTexture } from "../shaders/archiveLightCookies";
import { getSharedTexture } from "@/lib/sharedTextureCache";
/** Build a single solid wall panel with a real doorway cutout. Geometry is centered in depth. */
function createDoorOpeningWallGeometry(
  width: number,
  height: number,
  openingWidth: number,
  openingHeight: number,
  depth: number,
): THREE.ExtrudeGeometry {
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
  return geometry;
}
export function createCorniceGeometry(
  length: number,
  depth = 0.15,
  height = 0.16
): THREE.ExtrudeGeometry {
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
  return geom;
}
export interface CorridorNetworkProps {
position?: [number, number, number];
rotationY?: number;
doorwayOpen?: boolean;
}
export const MAIN_CORRIDOR_WIDTH = 2.85; // Wall-to-wall width aligned to the double-door body, not its projecting header
export const MAIN_CORRIDOR_FLOOR_WIDTH = MAIN_CORRIDOR_WIDTH; // Main hallway floor stays at the original width
export const MAIN_CORRIDOR_LENGTH = 16.0;
// Extended main corridor floor geometry: starts at X = -0.35m to bridge flush beneath the Repository double doors
// and ends seamlessly at X = 16.0m where it meets the T-junction floor slab at X = 16.0m.
export const MAIN_CORRIDOR_FLOOR_START_X = -0.35;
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
const CORRIDOR_MATERIAL_CACHE = new WeakMap<THREE.Material, THREE.Material>();
function simplifyCorridorMaterial(material: THREE.Material): THREE.Material {
const cached = CORRIDOR_MATERIAL_CACHE.get(material);
if (cached) return cached;
const simplified = material.clone();
const physical = simplified as THREE.MeshPhysicalMaterial;
if (physical.isMeshPhysicalMaterial) {
physical.clearcoat = 0;
physical.sheen = 0;
physical.transmission = 0;
physical.metalness = 0.1;
physical.roughness = 0.75;
}
CORRIDOR_MATERIAL_CACHE.set(material, simplified);
return simplified;
}
const HALLWAY_DOOR_CACHE = new Map<string, THREE.Object3D>();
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
if (Array.isArray(child.material)) {
child.material = child.material.map((m) => simplifyCorridorMaterial(m));
} else {
child.material = simplifyCorridorMaterial(child.material);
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
function InstitutionalHallwayDoor({
position,
rotationY = 0,
label,
}: {
position: [number, number, number];
rotationY?: number;
label?: string;
}) {
const { scene } = useGLTF("/objects/archive/door_wooden_old_-9mb.glb");
const object = useMemo(() => {
scene.updateMatrixWorld(true);
const template = getHallwayDoorTemplate(scene, HALLWAY_DOOR_HEIGHT);
return template.clone(true);
}, [scene]);
const [doorOpen, setDoorOpen] = useState(false);
// Restore the Archive-style independent hinge animation for every hallway door.
useFrame((_, delta) => {
  const leaf = object.getObjectByName("door");
  if (!leaf) return;
  const target = doorOpen ? -Math.PI * 0.48 : 0;
  const blend = 1 - Math.exp(-1.4 * delta);
  leaf.rotation.y = THREE.MathUtils.lerp(leaf.rotation.y, target, blend);
});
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
      color: new THREE.Color("#494333"),
      map: maps.brass,
      roughness: 0.32,
      metalness: 0.55,
    }),
    face: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#29271f"),
      map: maps.enamel,
      roughness: 0.46,
      metalness: 0.12,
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
    frame: roundedPlate(0.58, 0.12, 0.018, 0.012),
    face: roundedPlate(0.548, 0.088, 0.013, 0.003),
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
  ctx.font = "600 66px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "rgba(129, 119, 91, 0.82)";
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

// Generate small, deterministic surface maps in memory so the plaques have
// actual mottling, rubbed edges, fine scratches, and uneven oxidation without
// adding external assets or changing any architectural geometry.
const materials = useMemo(() => getPlaqueMaterials(), []);
const plaqueGeometries = useMemo(() => getPlaqueGeometries(), []);
const plaqueLetteringTexture = useMemo(() => (label ? getPlaqueLetteringTexture(label) : null), [label]);
const brassPlaqueMaterial = materials.brass;
const plaqueFaceMaterial = materials.face;
return (
  <group
    position={position}
    rotation={[0, rotationY, 0]}
    userData={{ interactable: "hallway-door", doorLabel: label }}
    onClick={(event) => {
      event.stopPropagation();
      setDoorOpen((open) => !open);
    }}
  >
    <primitive object={object} />
    {label && (
      <group
        // Keep the plaque tight to the corridor-side wall plane. The Records Room
        // entrance has a thinner wall assembly, so its offset is slightly different.
        position={[0, HALLWAY_DOOR_HEIGHT + 0.085, label === "RECORDS ROOM" ? -0.087 : -0.13]}
      >
        {/* Small, rounded, aged institutional plaque; matte surfaces avoid a game-marker look. */}
        <mesh geometry={plaqueGeometries.frame} material={brassPlaqueMaterial} castShadow receiveShadow />
        <mesh geometry={plaqueGeometries.face} material={plaqueFaceMaterial} position={[0, 0, -0.008]} receiveShadow />
        {plaqueLetteringTexture && (
          <mesh position={[0, 0, -0.0125]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.51, 0.052]} />
            <meshBasicMaterial
              map={plaqueLetteringTexture}
              transparent
              opacity={0.9}
              depthWrite={false}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>
    )}
  </group>
);
}

let masterFlowerLampTemplate: THREE.Group | null = null;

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
  const canopyPlateMat = new THREE.MeshStandardMaterial({
    name: "CeilingLamp_CanopyRosettePlate",
    color: new THREE.Color("#2d2924"),
    roughness: 0.58,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  const canopyPlate = new THREE.Mesh(canopyPlateGeo, canopyPlateMat);
  canopyPlate.position.set(0, -0.011, 0); // Flush with ceiling at y = 0
  canopyPlate.castShadow = false;
  canopyPlate.receiveShadow = false;
  rosetteGroup.add(canopyPlate);

  // Stepped rosette molded rim
  const steppedRimGeo = new THREE.CylinderGeometry(0.084, 0.090, 0.008, 24);
  const steppedRim = new THREE.Mesh(steppedRimGeo, canopyPlateMat);
  steppedRim.position.set(0, -0.004, 0);
  steppedRim.castShadow = false;
  steppedRim.receiveShadow = false;
  rosetteGroup.add(steppedRim);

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
  bushing.receiveShadow = false;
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

          // A. Opaque amber brown smoked glass shade
          const shadeGeom = geom.clone();
          shadeGeom.setIndex(shadeIndices);
          const shadeMat = new THREE.MeshPhysicalMaterial({
            name: "CeilingLamp_BrownGlass_Shade",
            color: new THREE.Color("#4a2d18"), // Rich warm amber-brown smoked glass
            roughness: 0.22,
            metalness: 0.0,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
            reflectivity: 0.65,
            transparent: false,
            opacity: 1.0,
            transmission: 0.0,
            depthWrite: true,
            side: THREE.DoubleSide,
            emissive: new THREE.Color("#000000"),
            emissiveIntensity: 0.0,
          });
          if (origMat.normalMap) {
            shadeMat.normalMap = origMat.normalMap;
            shadeMat.normalScale = new THREE.Vector2(0.9, 0.9);
          }
          if (origMat.roughnessMap) {
            shadeMat.roughnessMap = origMat.roughnessMap;
          }
          child.geometry = shadeGeom;
          child.material = shadeMat;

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

function InstitutionalCeilingLamp({
  position,
  flicker = false,
  castShadow = false,
}: {
  position: [number, number, number];
  flicker?: boolean;
  castShadow?: boolean;
}) {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");
  const pointLightRef = useRef<THREE.PointLight>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const lightTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(0, -3.2, 0);
    return target;
  }, []);

  useFrame((state) => {
    if (!flicker || !pointLightRef.current) return;
    const t = state.clock.getElapsedTime();
    // Subtle, irregular, infrequent voltage sag (less than 4% dip, happening rarely)
    const cycle = Math.sin(t * 0.28) * Math.cos(t * 0.65);
    const dip = cycle > 0.94 ? (0.025 + 0.015 * Math.sin(t * 35.0)) : 0.0;
    const factor = 1.0 - dip;
    pointLightRef.current.intensity = 1.6 * factor;
    if (spotLightRef.current) {
      spotLightRef.current.intensity = 3.8 * factor;
    }
  });

  const lampCookie = useMemo(() => getArchiveLampCookieTexture(), []);

  const lamp = useMemo(() => buildFlowerStyleCeilingLamp(scene), [scene]);

  return (
    <group position={position} name="archive-style-corridor-ceiling-lamp">
      <primitive object={lamp} />
      <primitive object={lightTarget} />
      {/* Broad non-shadowing warm practical fill directly below fixture bulb (bulb center is at y = -1.05) */}
      <pointLight
        ref={pointLightRef}
        position={[0, -1.05, 0]}
        intensity={1.6}
        distance={4.6}
        decay={2.0}
        color="#ffd28a"
        castShadow={false}
      />
      {/* Rhythmic downward spotlight pool creating directional contrast on floorboards without shadow cost */}
      <spotLight
        ref={spotLightRef}
        position={[0, -1.05, 0]}
        target={lightTarget}
        color="#ffe0b2"
        intensity={3.8}
        distance={5.0}
        angle={Math.PI / 4.2}
        penumbra={0.85}
        decay={2.0}
        castShadow={false}
      />
    </group>
  );
}
export default function ArchiveCorridorNetwork({ position = [0, 0, 0], rotationY = 0 }: CorridorNetworkProps) {
  // Proximity-based light disabling removed: all rooms and their practical lights remain permanently active

const floorMaterial = useMemo(() => {
  const diff = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const nor = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const arm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });

  const repeatX = MAIN_CORRIDOR_FLOOR_LENGTH / 1.75;
  const repeatY = MAIN_CORRIDOR_FLOOR_WIDTH / 1.75;

  diff.repeat.set(repeatX, repeatY);
  nor.repeat.set(repeatX, repeatY);
  arm.repeat.set(repeatX, repeatY);

  const material = new THREE.MeshPhysicalMaterial({
    map: diff,
    normalMap: nor,
    roughnessMap: arm,
    metalnessMap: arm,
    roughness: 0.45,
    metalness: 0.02,
    clearcoat: 0.50,
    clearcoatRoughness: 0.16,
    normalScale: new THREE.Vector2(0.42, 0.42),
    color: new THREE.Color("#c8baa2"),
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "material.roughness += geometryRoughness;",
      `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
      vec3 dNxy = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) );
      float normalRoughness = max( max( dNxy.x, dNxy.y ), dNxy.z );
      geometryRoughness = max( geometryRoughness, clamp( normalRoughness * 0.75, 0.0, 0.22 ) );
      #endif
      material.roughness += geometryRoughness;`
    );
  };
  material.customProgramCacheKey = () => "archive-corridor-floor-spec-aa-varnish";

  return material;
}, []);

const tJunctionFloorMaterial = useMemo(() => {
  const diff = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const nor = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const arm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });

  const repeatX = TJUNCTION_DEPTH / 1.75;
  const repeatY = TJUNCTION_FLOOR_LENGTH / 1.75;

  diff.repeat.set(repeatX, repeatY);
  nor.repeat.set(repeatX, repeatY);
  arm.repeat.set(repeatX, repeatY);

  const material = new THREE.MeshPhysicalMaterial({
    map: diff,
    normalMap: nor,
    roughnessMap: arm,
    metalnessMap: arm,
    roughness: 0.45,
    metalness: 0.02,
    clearcoat: 0.50,
    clearcoatRoughness: 0.16,
    normalScale: new THREE.Vector2(0.42, 0.42),
    color: new THREE.Color("#c8baa2"),
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "material.roughness += geometryRoughness;",
      `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
      vec3 dNxy = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) );
      float normalRoughness = max( max( dNxy.x, dNxy.y ), dNxy.z );
      geometryRoughness = max( geometryRoughness, clamp( normalRoughness * 0.75, 0.0, 0.22 ) );
      #endif
      material.roughness += geometryRoughness;`
    );
  };
  material.customProgramCacheKey = () => "archive-tjunction-floor-spec-aa-varnish";

  return material;
}, []);
  const carpetRunnerMaterial = useMemo(() => {
    const colorMap = getSharedTexture("/textures/corridor/Carpet016_1K-JPG_Color.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const normalMap = getSharedTexture("/textures/corridor/Carpet016_1K-JPG_NormalGL.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const roughnessMap = getSharedTexture("/textures/corridor/Carpet016_1K-JPG_Roughness.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const aoMap = getSharedTexture("/textures/corridor/Carpet016_1K-JPG_AmbientOcclusion.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const material = new THREE.MeshStandardMaterial({
      map: colorMap,
      normalMap: normalMap,
      normalScale: new THREE.Vector2(0.70, 0.70),
      roughnessMap: roughnessMap,
      roughness: 0.86,
      metalness: 0.0,
      aoMap: aoMap,
      aoMapIntensity: 0.85,
      color: new THREE.Color("#2a5235"), // Rich historic institutional forest green
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        attribute float crossDist;
        varying float vRunnerCrossDist;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vRunnerCrossDist = crossDist;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        varying float vRunnerCrossDist;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // Central walking path (crossDist < 0.35m) experiences natural walking traffic wear
        float centerWear = 1.0 - smoothstep(0.18, 0.38, vRunnerCrossDist);
        float footfall = (sin(vMapUv.x * 14.0) * cos(vMapUv.y * 14.0) * 0.035 + sin((vMapUv.x + vMapUv.y) * 24.0) * 0.018);
        centerWear = clamp(centerWear + footfall, 0.0, 1.0);

        // Natural walking traffic wear:
        // Central walking band softens towards a slightly muted, weathered sage/dust-tracked tone
        vec3 grayLuma = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
        vec3 wornColor = mix(diffuseColor.rgb, grayLuma, 0.32);
        wornColor = mix(wornColor, vec3(0.42, 0.44, 0.38), 0.24); // Ground-in corridor limestone dust
        diffuseColor.rgb = mix(diffuseColor.rgb, wornColor, centerWear * 0.78);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        // Outer borders preserve rich woven pile (~0.86); central traffic lane pile reaches matte ~0.97
        float centerWearR = 1.0 - smoothstep(0.18, 0.38, vRunnerCrossDist);
        roughnessFactor = mix(roughnessFactor, 0.97, centerWearR * 0.82);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP
        // Flatten fabric pile normal relief in central compressed walking lane
        float pileFlatten = 1.0 - smoothstep(0.18, 0.38, vRunnerCrossDist);
        normal = normalize(mix(normal, vec3(0.0, 0.0, 1.0), pileFlatten * 0.48));
        #endif`
      );
    };
    material.customProgramCacheKey = () => "archive-corridor-runner-forestgreen-wear-v1";
    return material;
  }, []);
const wallPlasterMaterial = useMemo(() => {
// All wallpaper faces share one world-space coordinate system and origin.
// Each vertical face uses its along-wall world axis plus world Y, so
// separate planes, box headers, door-gap infills, and the T-junction do
// not restart their UVs at each mesh boundary. Floors are not assigned
// this material and are intentionally untouched.
const WALLPAPER_TILE_SIZE = 1.5;
const albedo = getSharedTexture(
  "/textures/archive/forest-wallpaper-bl/forest-wallpaper_albedo.png",
  {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }
);
const normalMap = getSharedTexture(
  "/textures/archive/forest-wallpaper-bl/forest-wallpaper_normal-ogl.png",
  {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }
);
const roughnessMap = getSharedTexture(
  "/textures/archive/forest-wallpaper-bl/forest-wallpaper_roughness.png",
  {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }
);
const aoMap = getSharedTexture(
  "/textures/archive/forest-wallpaper-bl/forest-wallpaper_ao.png",
  {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }
);
const material = new THREE.MeshStandardMaterial({
map: albedo,
normalMap: normalMap,
normalScale: new THREE.Vector2(0.68, 0.68), // Grazing relief to catch directional falloff from ceiling fixtures
roughnessMap: roughnessMap,
roughness: 0.72,
metalness: 0.015,
aoMap: aoMap,
aoMapIntensity: 0.75,
color: new THREE.Color("#c7c0ad"),
side: THREE.FrontSide, // Hallway-facing wall surfaces only; never render through the wall into the Records Room.
});
material.onBeforeCompile = (shader) => {
shader.vertexShader = shader.vertexShader.replace(
"#include <common>",
`#include <common>
varying vec3 vWallpaperWorldPosition;
varying vec3 vWallpaperWorldNormal;`
);
shader.vertexShader = shader.vertexShader.replace(
"#include <beginnormal_vertex>",
`#include <beginnormal_vertex>
vWallpaperWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
);
shader.vertexShader = shader.vertexShader.replace(
"#include <worldpos_vertex>",
`#include <worldpos_vertex>
vWallpaperWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`
);
shader.fragmentShader = shader.fragmentShader.replace(
"#include <common>",
`#include <common>
varying vec3 vWallpaperWorldPosition;
varying vec3 vWallpaperWorldNormal;
vec2 computeWallpaperWorldUv(vec3 worldPos, vec3 worldNorm, float tileSize) {
vec3 absNorm = abs(worldNorm);
float u;
if (absNorm.x >= absNorm.z) {
u = worldNorm.x > 0.0 ? -worldPos.z : worldPos.z;
} else {
u = worldNorm.z > 0.0 ? worldPos.x : -worldPos.x;
}
return vec2(u, worldPos.y) / tileSize;
}`
);
shader.fragmentShader = shader.fragmentShader.replace(
"#include <map_fragment>",
`#ifdef USE_MAP
vec3 wpNorm = normalize(vWallpaperWorldNormal);
vec2 wallpaperUv = computeWallpaperWorldUv(vWallpaperWorldPosition, wpNorm, ${WALLPAPER_TILE_SIZE.toFixed(1)});
vec4 sampledDiffuseColor = texture2D( map, wallpaperUv );
\#ifdef DECODE_VIDEO_TEXTURE
sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
\#endif
// Natural aging: gentle discoloration, subtle wainscot aging, and architectural paper seams
float agingWave1 = sin(wallpaperUv.x * 2.2 + vWallpaperWorldPosition.y * 0.8);
float agingWave2 = cos(wallpaperUv.x * 4.7 - vWallpaperWorldPosition.y * 1.3);
float broadAging = agingWave1 * 0.5 + agingWave2 * 0.5;
vec3 agingTint = mix(vec3(0.96, 0.94, 0.89), vec3(1.02, 1.01, 0.99), broadAging * 0.5 + 0.5);
float wainscotDist = clamp(vWallpaperWorldPosition.y - 1.2, 0.0, 1.0);
float lowerWallAging = mix(0.92, 1.0, smoothstep(0.0, 0.65, wainscotDist));
float panelU = fract(wallpaperUv.x);
float seamDist = min(panelU, 1.0 - panelU);
float seamShadow = smoothstep(0.0, 0.012, seamDist);
float seamDarkening = mix(0.88, 1.0, seamShadow);
sampledDiffuseColor.rgb *= agingTint * lowerWallAging * seamDarkening;
diffuseColor *= sampledDiffuseColor;
\#endif`
);
shader.fragmentShader = shader.fragmentShader.replace(
"#include <normal_fragment_maps>",
`#ifdef USE_NORMALMAP
vec3 wpNormN = normalize(vWallpaperWorldNormal);
vec2 wallpaperNormUv = computeWallpaperWorldUv(vWallpaperWorldPosition, wpNormN, ${WALLPAPER_TILE_SIZE.toFixed(1)});
vec3 mapN = texture2D( normalMap, wallpaperNormUv ).xyz * 2.0 - 1.0;
// Add subtle edge relief at wallpaper sheet seams
float panelUN = fract(wallpaperNormUv.x);
float seamDistN = min(panelUN, 1.0 - panelUN);
if (seamDistN < 0.015) {
float seamEdgeGrad = (panelUN < 0.5 ? 1.0 : -1.0) * (1.0 - seamDistN / 0.015);
mapN.x += seamEdgeGrad * 0.22;
}
mapN.xy *= normalScale;
normal = normalize( tbn * mapN );
\#elif defined( USE_BUMPMAP )
normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
\#endif`
);
shader.fragmentShader = shader.fragmentShader.replace(
"#include <roughnessmap_fragment>",
`float roughnessFactor = roughness;
\#ifdef USE_ROUGHNESSMAP
vec3 wpNormR = normalize(vWallpaperWorldNormal);
vec2 wallpaperRoughUv = computeWallpaperWorldUv(vWallpaperWorldPosition, wpNormR, ${WALLPAPER_TILE_SIZE.toFixed(1)});
vec4 texelRoughness = texture2D( roughnessMap, wallpaperRoughUv );
roughnessFactor *= texelRoughness.g;
float rAgingWave = sin(wallpaperRoughUv.x * 3.1 - vWallpaperWorldPosition.y * 1.7);
float ribHighlight = sin(wallpaperRoughUv.x * 24.0) * 0.5 + 0.5;
roughnessFactor = clamp(roughnessFactor * mix(0.85, 1.05, 1.0 - ribHighlight) + rAgingWave * 0.035, 0.42, 0.74);
\#endif`
);
shader.fragmentShader = shader.fragmentShader.replace(
"#include <aomap_fragment>",
`#ifdef USE_AOMAP
vec3 wpNormAO = normalize(vWallpaperWorldNormal);
vec2 wallpaperAoUv = computeWallpaperWorldUv(vWallpaperWorldPosition, wpNormAO, ${WALLPAPER_TILE_SIZE.toFixed(1)});
float ambientOcclusion = ( texture2D( aoMap, wallpaperAoUv ).r - 1.0 ) * aoMapIntensity + 1.0;
reflectedLight.indirectDiffuse *= ambientOcclusion;
\#if defined( USE_CLEARCOAT )
clearcoatSpecularIndirect *= ambientOcclusion;
\#endif
\#if defined( USE_SHEEN )
sheenSpecularIndirect *= ambientOcclusion;
\#endif
\#if defined( USE_ENVMAP ) && defined( STANDARD )
float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
\#endif
\#endif`
);
};
material.customProgramCacheKey = () => "archive-forest-wallpaper-world-uv-v4-pbr";
return material;
}, []);
const ceilingMaterial = useMemo(() => {
const diff = getSharedTexture("/textures/archive/ceiling/ceiling_interior_diff_1k.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
  repeat: [2.0, 12.0],
});
const arm = getSharedTexture("/textures/archive/ceiling/ceiling_interior_arm_1k.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
  repeat: [2.0, 12.0],
});
const material = new THREE.MeshStandardMaterial({
map: diff,
roughnessMap: arm,
roughness: 0.9,
color: new THREE.Color("#b5af9f"),
});
applyCeilingSootHalos(material, [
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
return material;
}, []);

  const wainscotWoodMaterial = useMemo(() => {
    const diff = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const arm = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const nor = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    const material = new THREE.MeshStandardMaterial({
      map: diff,
      roughnessMap: arm,
      aoMap: arm,
      aoMapIntensity: 1.0,
      normalMap: nor,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 0.68,
      metalness: 0.0,
      color: new THREE.Color("#c8c0b4"), // Calibrated to coordinate with antique walnut door finish
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWainscotWorldPosition;
        varying vec3 vWainscotWorldNormal;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vWainscotWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vWainscotWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWainscotWorldPosition;
        varying vec3 vWainscotWorldNormal;
        vec2 computeWainscotWorldUv(vec3 worldPos, vec3 worldNorm, vec2 tileSize) {
          vec3 absNorm = abs(worldNorm);
          float u;
          float v;
          if (absNorm.y > 0.7) {
            if (worldPos.x < 20.44) {
              u = worldPos.x;
              v = worldPos.z;
            } else {
              u = worldPos.z;
              v = worldPos.x;
            }
          } else if (absNorm.x >= absNorm.z) {
            u = worldNorm.x > 0.0 ? worldPos.z : -worldPos.z;
            v = worldPos.y;
          } else {
            u = worldNorm.z > 0.0 ? -worldPos.x : worldPos.x;
            v = worldPos.y;
          }
          return vec2(u / tileSize.x, v / tileSize.y);
        }`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
        vec3 wNorm = normalize(vWainscotWorldNormal);
        vec2 wainscotUv = computeWainscotWorldUv(vWainscotWorldPosition, wNorm, vec2(${WAINSCOT_TILE_WIDTH.toFixed(2)}, ${WAINSCOT_TILE_HEIGHT.toFixed(2)}));
        vec4 sampledDiffuseColor = texture2D( map, wainscotUv );
        #ifdef DECODE_VIDEO_TEXTURE
        sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
        #endif
        // Authentic baseboard contact scuffing near the floor (bottom 16cm)
        float floorDist = clamp(vWainscotWorldPosition.y, 0.0, 1.0);
        float baseScuffMask = (1.0 - smoothstep(0.02, 0.18, floorDist));
        float baseScuffNoise = sin(vWainscotWorldPosition.x * 14.3 + vWainscotWorldPosition.z * 11.7) * 0.5 + 0.5;
        vec3 scuffTint = mix(vec3(1.0), vec3(0.92, 0.90, 0.85), baseScuffMask * baseScuffNoise * 0.45);
        sampledDiffuseColor.rgb *= scuffTint;
        // Antique walnut umber color calibration matching GLB door frames and doors
        sampledDiffuseColor.rgb *= vec3(0.88, 1.34, 1.30);
        diffuseColor *= sampledDiffuseColor;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 wNormN = normalize(vWainscotWorldNormal);
        vec2 wainscotNormUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormN, vec2(${WAINSCOT_TILE_WIDTH.toFixed(2)}, ${WAINSCOT_TILE_HEIGHT.toFixed(2)}));
        vec3 mapN = texture2D( normalMap, wainscotNormUv ).xyz * 2.0 - 1.0;
        #if defined( USE_PACKED_NORMALMAP )
        mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
        #endif
        mapN.xy *= normalScale;
        #ifndef USE_TANGENT
        tbn = getTangentFrame( - vViewPosition, normal, wainscotNormUv );
        #endif
        normal = normalize( tbn * mapN );
        #elif defined( USE_BUMPMAP )
        normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
        vec3 wNormR = normalize(vWainscotWorldNormal);
        vec2 wainscotRoughUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormR, vec2(${WAINSCOT_TILE_WIDTH.toFixed(2)}, ${WAINSCOT_TILE_HEIGHT.toFixed(2)}));
        vec4 texelRoughness = texture2D( roughnessMap, wainscotRoughUv );
        roughnessFactor *= texelRoughness.g;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <aomap_fragment>",
        `#ifdef USE_AOMAP
        vec3 wNormAO = normalize(vWainscotWorldNormal);
        vec2 wainscotAoUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormAO, vec2(${WAINSCOT_TILE_WIDTH.toFixed(2)}, ${WAINSCOT_TILE_HEIGHT.toFixed(2)}));
        float ambientOcclusion = ( texture2D( aoMap, wainscotAoUv ).r - 1.0 ) * aoMapIntensity + 1.0;
        reflectedLight.indirectDiffuse *= ambientOcclusion;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "material.roughness += geometryRoughness;",
        `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
        vec3 dNxy = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) );
        float normalRoughness = max( max( dNxy.x, dNxy.y ), dNxy.z );
        geometryRoughness = max( geometryRoughness, clamp( normalRoughness * 0.75, 0.0, 0.22 ) );
        #endif
        material.roughness += geometryRoughness;`
      );
    };
    material.customProgramCacheKey = () => "archive-corridor-wainscot-world-uv-v3-spec-aa";
    return material;
  }, []);
const doorThresholdMaterial = useMemo(
  () => new THREE.MeshStandardMaterial({
    color: new THREE.Color("#4a3b2c"),
    roughness: 0.72,
    metalness: 0.05,
  }),
  []
);
const stairwellPlasterMaterial = useMemo(
  () =>
    new THREE.MeshStandardMaterial({
      color: "#6b6456",
      roughness: 0.88,
      metalness: 0.02,
    }),
  []
);
const carpetBindingMaterial = useMemo(
  () =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#1c3e26"), // Matching deep institutional forest green bound edge
      roughness: 0.94,
      metalness: 0.0,
    }),
  []
);

const mainNorthCorniceGeo = useMemo(() => createCorniceGeometry(15.92, 0.15, 0.16), []);
const mainSouthCorniceGeo = useMemo(() => createCorniceGeometry(15.92, 0.15, 0.16), []);
const mainWestCorniceGeo = useMemo(() => createCorniceGeometry(MAIN_CORRIDOR_WIDTH, 0.15, 0.16), []);
const tJunctionEastCorniceGeo = useMemo(() => createCorniceGeometry(TJUNCTION_WIDTH, 0.15, 0.16), []);
const tJunctionWestBranchCorniceGeo = useMemo(() => createCorniceGeometry(7.335, 0.15, 0.16), []);
const tJunctionEndPortalCorniceGeo = useMemo(() => createCorniceGeometry(TJUNCTION_DEPTH, 0.15, 0.16), []);
const TJUNCTION_CENTER_X = MAIN_CORRIDOR_LENGTH + TJUNCTION_DEPTH / 2; // 17.2m

// Natural runner separation and physical 5mm depth:
// Main corridor runner: X = 0.20m to 16.32m (length 16.12m, width 1.36m, thickness 5mm)
// T-junction runner: X = 16.52m to 17.88m (width 1.36m, length 17.28m, thickness 5mm)
// Leaving an authentic 0.20m exposed dark oak floor gap between the two runners.
const RUNNER_TILE_SCALE = 0.55;
const RUNNER_WIDTH = 1.36;
const RUNNER_THICKNESS = 0.005;
const FLOOR_SURFACE_Y = 0.010; // Floor slab is at y = -0.01 with height 0.04, so top surface is y = +0.010
const RUNNER_Y_CENTER = FLOOR_SURFACE_Y + RUNNER_THICKNESS / 2;
const BINDING_Y_CENTER = RUNNER_Y_CENTER + 0.0004;

const MAIN_RUNNER_START_X = 0.20;
const MAIN_RUNNER_END_X = 16.32;
const MAIN_RUNNER_LEN = MAIN_RUNNER_END_X - MAIN_RUNNER_START_X; // 16.12m
const MAIN_RUNNER_CENTER_X = (MAIN_RUNNER_START_X + MAIN_RUNNER_END_X) / 2; // 8.26m

const TJUNCTION_RUNNER_START_Z = -8.76;
const TJUNCTION_RUNNER_END_Z = 8.52;
const TJUNCTION_RUNNER_LEN = TJUNCTION_RUNNER_END_Z - TJUNCTION_RUNNER_START_Z; // 17.28m
const TJUNCTION_RUNNER_CENTER_Z = (TJUNCTION_RUNNER_START_Z + TJUNCTION_RUNNER_END_Z) / 2; // -0.12m

const mainRunnerGeometry = useMemo(() => {
  const geo = new THREE.BoxGeometry(MAIN_RUNNER_LEN, RUNNER_THICKNESS, RUNNER_WIDTH);
  const uvs = geo.attributes.uv;
  const positions = geo.attributes.position;
  const crossDists = new Float32Array(uvs.count);
  for (let i = 0; i < uvs.count; i++) {
    const worldX = positions.getX(i) + MAIN_RUNNER_CENTER_X;
    const worldZ = positions.getZ(i);
    uvs.setXY(i, worldX / RUNNER_TILE_SCALE, worldZ / RUNNER_TILE_SCALE);
    crossDists[i] = Math.abs(positions.getZ(i));
  }
  geo.setAttribute("crossDist", new THREE.BufferAttribute(crossDists, 1));
  geo.setAttribute("uv2", uvs.clone());
  uvs.needsUpdate = true;
  return geo;
}, [MAIN_RUNNER_LEN, MAIN_RUNNER_CENTER_X]);

const tJunctionRunnerGeometry = useMemo(() => {
  const geo = new THREE.BoxGeometry(RUNNER_WIDTH, RUNNER_THICKNESS, TJUNCTION_RUNNER_LEN);
  const uvs = geo.attributes.uv;
  const positions = geo.attributes.position;
  const crossDists = new Float32Array(uvs.count);
  for (let i = 0; i < uvs.count; i++) {
    const worldX = positions.getX(i) + TJUNCTION_CENTER_X;
    const worldZ = positions.getZ(i) + TJUNCTION_RUNNER_CENTER_Z;
    uvs.setXY(i, worldX / RUNNER_TILE_SCALE, worldZ / RUNNER_TILE_SCALE);
    crossDists[i] = Math.abs(positions.getX(i));
  }
  geo.setAttribute("crossDist", new THREE.BufferAttribute(crossDists, 1));
  geo.setAttribute("uv2", uvs.clone());
  uvs.needsUpdate = true;
  return geo;
}, [TJUNCTION_CENTER_X, TJUNCTION_RUNNER_CENTER_Z, TJUNCTION_RUNNER_LEN]);

return (
<group position={position} rotation={[0, rotationY, 0]} name="archive-corridor-network">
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
{/* Architrave Casing Trim Framing Double Doors on Corridor Side */}
<mesh position={[0.08, 2.72 / 2, MAIN_CORRIDOR_WIDTH / 2 - 0.04]} material={wainscotWoodMaterial}>
<boxGeometry args={[0.08, 2.72, 0.08]} />
</mesh>
<mesh position={[0.08, 2.72 / 2, -MAIN_CORRIDOR_WIDTH / 2 + 0.04]} material={wainscotWoodMaterial}>
<boxGeometry args={[0.08, 2.72, 0.08]} />
</mesh>
<mesh position={[0.08, 2.72 + 0.04, 0]} material={wainscotWoodMaterial}>
<boxGeometry args={[0.08, 0.08, MAIN_CORRIDOR_WIDTH]} />
</mesh>
{/* ============================================================
1\\. MAIN HALLWAY (X: 0 to 16.0, Z: -MAIN_CORRIDOR_WIDTH / 2 to +MAIN_CORRIDOR_WIDTH / 2)
\\============================================================ */}
{/* Main Hallway Floor (Extended from X = -0.35 to X = 16.0 to bridge flush under Repository doors) */}
<mesh
  position={[MAIN_CORRIDOR_FLOOR_CENTER_X, -0.01, 0]}
  material={floorMaterial}
  receiveShadow
  castShadow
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
    castShadow
  />
  {/* Bound Wool Edge Binding along North Edge */}
  <mesh
    position={[MAIN_RUNNER_CENTER_X, BINDING_Y_CENTER, RUNNER_WIDTH / 2 - 0.012]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[MAIN_RUNNER_LEN, RUNNER_THICKNESS + 0.0008, 0.024]} />
  </mesh>
  {/* Bound Wool Edge Binding along South Edge */}
  <mesh
    position={[MAIN_RUNNER_CENTER_X, BINDING_Y_CENTER, -RUNNER_WIDTH / 2 + 0.012]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[MAIN_RUNNER_LEN, RUNNER_THICKNESS + 0.0008, 0.024]} />
  </mesh>
  {/* Bound End Hem near Repository Doors */}
  <mesh
    position={[MAIN_RUNNER_START_X + 0.012, BINDING_Y_CENTER, 0]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.024, RUNNER_THICKNESS + 0.0008, RUNNER_WIDTH]} />
  </mesh>
  {/* Bound End Hem at T-Junction Transition */}
  <mesh
    position={[MAIN_RUNNER_END_X - 0.012, BINDING_Y_CENTER, 0]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.024, RUNNER_THICKNESS + 0.0008, RUNNER_WIDTH]} />
  </mesh>
</group>
{/* Main Hallway Ceiling - Solid overlapping slab preventing upward/downward seam leaks */}
<mesh
  position={[MAIN_CORRIDOR_LENGTH / 2, CORRIDOR_HEIGHT + 0.04, 0]}
  material={ceilingMaterial}
  castShadow
  receiveShadow
>
  <boxGeometry args={[MAIN_CORRIDOR_LENGTH + 0.40, 0.08, MAIN_CORRIDOR_WIDTH + 0.36]} />
</mesh>
{/* Main Hallway Restrained Institutional Cornices */}
{/* North Wall Cornice (Projecting into hallway towards -Z) */}
<mesh
  position={[8.04, CORRIDOR_HEIGHT - 0.001, MAIN_CORRIDOR_WIDTH / 2 - 0.001]}
  rotation={[0, Math.PI / 2, 0]}
  geometry={mainNorthCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* South Wall Cornice (Projecting into hallway towards +Z) */}
<mesh
  position={[8.04, CORRIDOR_HEIGHT - 0.001, -MAIN_CORRIDOR_WIDTH / 2 + 0.001]}
  rotation={[0, -Math.PI / 2, 0]}
  geometry={mainSouthCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* West Wall Cornice (above Repository Double Doors, projecting into hallway towards +X) */}
<mesh
  position={[0.08 + 0.001, CORRIDOR_HEIGHT - 0.001, 0]}
  rotation={[0, 0, 0]}
  geometry={mainWestCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* West Wall Cornice Miter Corner Plinths */}
<mesh position={[0.08 + 0.08, CORRIDOR_HEIGHT - 0.0825, MAIN_CORRIDOR_WIDTH / 2 - 0.08]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
<mesh position={[0.08 + 0.08, CORRIDOR_HEIGHT - 0.0825, -MAIN_CORRIDOR_WIDTH / 2 + 0.08]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
{/* Ceiling Beams along Main Hallway (top eased 2mm below ceiling slab to prevent z-fighting) */}
{[2.5, 5.5, 8.5, 11.5, 14.5].map((x, i) => (
<mesh key={i} position={[x, CORRIDOR_HEIGHT - 0.101, 0]} material={wainscotWoodMaterial}>
<boxGeometry args={[0.2, 0.198, MAIN_CORRIDOR_WIDTH]} />
</mesh>
))}
{/* --- North Wall: Segments with Framed Door Openings (Z = +MAIN_CORRIDOR_WIDTH / 2) --- */}
{/* Wall Plaster Segments */}
{[
{ center: 1.45, len: 2.9 },
{ center: 6.0, len: 3.8 },
{ center: 11.0, len: 3.8 },
{ center: 15.05, len: 1.9 },
].map((seg, i) => (
<mesh
key={`n-wall-${i}`}
position={[seg.center, CORRIDOR_HEIGHT / 2, MAIN_CORRIDOR_WIDTH / 2]}
rotation={[0, Math.PI, 0]}
material={wallPlasterMaterial}
receiveShadow
>
<planeGeometry args={[seg.len, CORRIDOR_HEIGHT]} />
</mesh>
))}
{/* North Wall Headers above Doors */}
{[3.5, 8.5, 13.5].map((xPos) => (
<mesh
key={`n-header-${xPos}`}
position={[xPos, HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2, MAIN_CORRIDOR_WIDTH / 2]}
rotation={[0, Math.PI, 0]}
material={wallPlasterMaterial}
receiveShadow
>
<planeGeometry args={[1.2, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT]} />
</mesh>
))}
{/* North Wall Wainscoting Segments (1.5mm wall clearance preventing coplanar z-fighting with plaster) */}
        {[
          { center: 1.45, len: 2.9 },
          { center: 6.0, len: 3.8 },
          { center: 11.0, len: 3.8 },
          { center: 15.05, len: 1.9 },
        ].map((seg, i) => (
          <group key={`n-wainscot-group-${i}`}>
            <mesh
              key={`n-wainscot-${i}`}
              position={[seg.center, 0.6, MAIN_CORRIDOR_WIDTH / 2 - 0.0215]}
              material={wainscotWoodMaterial}
              receiveShadow
            >
              <boxGeometry args={[seg.len, 1.2, 0.04]} />
            </mesh>
            {/* Chair Rail Cap Molding */}
            <mesh
              position={[seg.center, 1.205, MAIN_CORRIDOR_WIDTH / 2 - 0.0265]}
              material={wainscotWoodMaterial}
              receiveShadow
              castShadow
            >
              <boxGeometry args={[seg.len, 0.035, 0.05]} />
            </mesh>
            {/* Baseboard Molding */}
            <mesh
              position={[seg.center, 0.06, MAIN_CORRIDOR_WIDTH / 2 - 0.0245]}
              material={wainscotWoodMaterial}
              receiveShadow
            >
              <boxGeometry args={[seg.len, 0.12, 0.046]} />
            </mesh>
          </group>
        ))}
        {/* --- South Wall: Segments with Framed Door Openings (Z = -MAIN_CORRIDOR_WIDTH / 2) --- */}
        {/* Wall Plaster Segments */}
        {[
          { center: 1.95, len: 3.9 },
          { center: 7.0, len: 3.8 },
          { center: 11.75, len: 3.3 },
          { center: 15.3, len: 1.4 },
        ].map((seg, i) => (
          <mesh
            key={`s-wall-${i}`}
            position={[seg.center, CORRIDOR_HEIGHT / 2, -MAIN_CORRIDOR_WIDTH / 2]}
            rotation={[0, 0, 0]}
            material={wallPlasterMaterial}
            receiveShadow
          >
            <planeGeometry args={[seg.len, CORRIDOR_HEIGHT]} />
          </mesh>
        ))}
        {/* South Wall Headers above Doors */}
        {[4.5, 9.5, 14.0].map((xPos) => (
          <mesh
            key={`s-header-${xPos}`}
            position={[xPos, HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2, -MAIN_CORRIDOR_WIDTH / 2]}
            rotation={[0, 0, 0]}
            material={wallPlasterMaterial}
            receiveShadow
          >
            <planeGeometry args={[1.2, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT]} />
          </mesh>
        ))}
        {/* South Wall Wainscoting Segments (1.5mm wall clearance preventing coplanar z-fighting with plaster) */}
        {[
          { center: 1.95, len: 3.9 },
          { center: 7.0, len: 3.8 },
          { center: 11.75, len: 3.3 },
          { center: 15.3, len: 1.4 },
        ].map((seg, i) => (
          <group key={`s-wainscot-group-${i}`}>
            <mesh
              key={`s-wainscot-${i}`}
              position={[seg.center, 0.6, -MAIN_CORRIDOR_WIDTH / 2 + 0.0215]}
              material={wainscotWoodMaterial}
              receiveShadow
            >
              <boxGeometry args={[seg.len, 1.2, 0.04]} />
            </mesh>
            {/* Chair Rail Cap Molding */}
            <mesh
              position={[seg.center, 1.205, -MAIN_CORRIDOR_WIDTH / 2 + 0.0265]}
              material={wainscotWoodMaterial}
              receiveShadow
              castShadow
            >
              <boxGeometry args={[seg.len, 0.035, 0.05]} />
            </mesh>
            {/* Baseboard Molding */}
            <mesh
              position={[seg.center, 0.06, -MAIN_CORRIDOR_WIDTH / 2 + 0.0245]}
              material={wainscotWoodMaterial}
              receiveShadow
            >
              <boxGeometry args={[seg.len, 0.12, 0.046]} />
            </mesh>
          </group>
        ))}
{/* --- Hallway Doors: Exact Single Door Asset (door_wooden_old_-9mb.glb) Set Flush with Walls --- */}
{/* North Wall Doors (facing into hallway towards -Z) */}
<InstitutionalHallwayDoor position={[3.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} rotationY={0} label="CARREL 8-A" />
<mesh position={[3.5, 0.0125, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[1.36, 0.025, 0.22]} />
</mesh>
<InstitutionalHallwayDoor position={[8.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} rotationY={0} label="CATALOGUING" />
<mesh position={[8.5, 0.0125, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[1.36, 0.025, 0.22]} />
</mesh>
<InstitutionalHallwayDoor position={[13.5, 0, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} rotationY={0} label="CONSERVATION" />
<mesh position={[13.5, 0.0125, MAIN_CORRIDOR_WIDTH / 2 + 0.162 - 0.04]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[1.36, 0.025, 0.22]} />
</mesh>
{/* South Wall Doors (facing into hallway towards +Z) */}
<InstitutionalHallwayDoor position={[4.5, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} rotationY={Math.PI} label="CARREL 8-B" />
<mesh position={[4.5, 0.0125, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[1.36, 0.025, 0.22]} />
</mesh>
<InstitutionalHallwayDoor position={[9.5, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} rotationY={Math.PI} label="INSPECTION 2" />
<mesh position={[9.5, 0.0125, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[1.36, 0.025, 0.22]} />
</mesh>
<InstitutionalHallwayDoor position={[14.0, 0, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} rotationY={Math.PI} label="STORAGE WING" />
<mesh position={[14.0, 0.0125, -MAIN_CORRIDOR_WIDTH / 2 - 0.162 + 0.04]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[1.36, 0.025, 0.22]} />
</mesh>
{/* Institutional Ceiling Lamps along Main Hallway */}
{[2.8, 7.0, 11.2, 15.0].map((x, i) => (
<InstitutionalCeilingLamp key={i} position={[x, CORRIDOR_HEIGHT, 0]} flicker={i === 2} castShadow={i === 1} />
))}
{/* Surface-Mounted Industrial Electrical Conduit & Junction Boxes */}
<mesh position={[8.9, CORRIDOR_HEIGHT - 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
  <cylinderGeometry args={[0.014, 0.014, 13.0, 8]} />
  <meshStandardMaterial color="#353733" roughness={0.82} metalness={0.15} />
</mesh>
{[2.8, 7.0, 11.2, 15.0].map((cx) => (
  <mesh key={`junction-box-${cx}`} position={[cx, CORRIDOR_HEIGHT - 0.025, 0]}>
    <cylinderGeometry args={[0.05, 0.05, 0.035, 12]} />
    <meshStandardMaterial color="#353733" roughness={0.80} metalness={0.15} />
  </mesh>
))}
{/* ============================================================
2\\. T-JUNCTION TRANSVERSE CORRIDOR (At X = 16 to 18.4, Z: -9.0 to +9.0)
\\============================================================ */}
{/* T-Junction Floor: extended from Z = -9.45 to Z = +9.45 to cover door thresholds at both ends.
Walls and doorway cutouts remain unchanged. Uses tJunctionFloorMaterial with matched 1.75m physical scale. */}
<mesh
  position={[TJUNCTION_CENTER_X, -0.01, TJUNCTION_FLOOR_CENTER_Z]}
  material={tJunctionFloorMaterial}
  receiveShadow
  castShadow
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
    castShadow
  />
  {/* Bound Wool Edge Binding along West Edge */}
  <mesh
    position={[TJUNCTION_CENTER_X - RUNNER_WIDTH / 2 + 0.012, BINDING_Y_CENTER, TJUNCTION_RUNNER_CENTER_Z]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.024, RUNNER_THICKNESS + 0.0008, TJUNCTION_RUNNER_LEN]} />
  </mesh>
  {/* Bound Wool Edge Binding along East Edge */}
  <mesh
    position={[TJUNCTION_CENTER_X + RUNNER_WIDTH / 2 - 0.012, BINDING_Y_CENTER, TJUNCTION_RUNNER_CENTER_Z]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.024, RUNNER_THICKNESS + 0.0008, TJUNCTION_RUNNER_LEN]} />
  </mesh>
  {/* Bound End Hem near Stairwell Entrance */}
  <mesh
    position={[TJUNCTION_CENTER_X, BINDING_Y_CENTER, TJUNCTION_RUNNER_END_Z - 0.012]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[RUNNER_WIDTH, RUNNER_THICKNESS + 0.0008, 0.024]} />
  </mesh>
  {/* Bound End Hem near Records Room Entrance */}
  <mesh
    position={[TJUNCTION_CENTER_X, BINDING_Y_CENTER, TJUNCTION_RUNNER_START_Z + 0.012]}
    material={carpetBindingMaterial}
    receiveShadow
  >
    <boxGeometry args={[RUNNER_WIDTH, RUNNER_THICKNESS + 0.0008, 0.024]} />
  </mesh>
</group>
{/* T-Junction Ceiling - Solid overlapping slab preventing upward/downward seam leaks */}
<mesh
  position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT + 0.04, 0]}
  material={ceilingMaterial}
  castShadow
  receiveShadow
>
  <boxGeometry args={[TJUNCTION_DEPTH + 0.36, 0.08, TJUNCTION_WIDTH + 0.36]} />
</mesh>
{/* T-Junction Restrained Institutional Cornices */}
{/* Far East Wall Cornice (Projecting into corridor towards -X) */}
<mesh
  position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.001, CORRIDOR_HEIGHT - 0.001, 0]}
  rotation={[0, Math.PI, 0]}
  geometry={tJunctionEastCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* North Branch West Wall Cornice (Projecting into branch towards +X) */}
<mesh
  position={[16.00 + 0.001, CORRIDOR_HEIGHT - 0.001, 5.0925]}
  rotation={[0, 0, 0]}
  geometry={tJunctionWestBranchCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* South Branch West Wall Cornice (Projecting into branch towards +X) */}
<mesh
  position={[16.00 + 0.001, CORRIDOR_HEIGHT - 0.001, -5.0925]}
  rotation={[0, 0, 0]}
  geometry={tJunctionWestBranchCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* South End Wall Cornice at Records Room Entrance (Projecting towards +Z) */}
<mesh
  position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.001, -TJUNCTION_WIDTH / 2 + 0.24 - 0.001]}
  rotation={[0, -Math.PI / 2, 0]}
  geometry={tJunctionEndPortalCorniceGeo}
  material={wainscotWoodMaterial}
  castShadow
  receiveShadow
/>
{/* T-Junction External Corner Cornice Returns (meeting Main Hallway cornices) */}
<mesh position={[16.00, CORRIDOR_HEIGHT - 0.0825, MAIN_CORRIDOR_WIDTH / 2]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
<mesh position={[16.00, CORRIDOR_HEIGHT - 0.0825, -MAIN_CORRIDOR_WIDTH / 2]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
{/* T-Junction Outer Corner Cornice Plinths */}
<mesh position={[18.40 - 0.08, CORRIDOR_HEIGHT - 0.0825, TJUNCTION_WIDTH / 2 - 0.08]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
<mesh position={[18.40 - 0.08, CORRIDOR_HEIGHT - 0.0825, -TJUNCTION_WIDTH / 2 + 0.08]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
<mesh position={[16.00 + 0.08, CORRIDOR_HEIGHT - 0.0825, TJUNCTION_WIDTH / 2 - 0.24 + 0.08]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
<mesh position={[16.00 + 0.08, CORRIDOR_HEIGHT - 0.0825, -TJUNCTION_WIDTH / 2 + 0.24 - 0.08]} material={wainscotWoodMaterial} castShadow receiveShadow>
  <boxGeometry args={[0.165, 0.165, 0.165]} />
</mesh>
{/* T-Junction East Wall (Far Wall facing player coming down hallway) */}
<mesh
  position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2, CORRIDOR_HEIGHT / 2, 0]}
  rotation={[0, -Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[TJUNCTION_WIDTH, CORRIDOR_HEIGHT]} />
</mesh>
<group name="tjunction-east-wainscot">
  <mesh
    position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.0215, 0.6, 0]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.04, 1.2, TJUNCTION_WIDTH]} />
  </mesh>
  {/* Chair Rail along East Wall */}
  <mesh
    position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.0265, 1.205, 0]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.05, 0.035, TJUNCTION_WIDTH]} />
  </mesh>
  {/* Baseboard along East Wall */}
  <mesh
    position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.0245, 0.06, 0]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.046, 0.12, TJUNCTION_WIDTH]} />
  </mesh>
</group>
{/* Directional Institutional Wayfinding Plaque on Far Wall */}
<mesh position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.04, 1.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
  <planeGeometry args={[1.4, 0.45]} />
  <meshStandardMaterial color="#2d2924" roughness={0.6} metalness={0.2} />
</mesh>
<mesh position={[TJUNCTION_CENTER_X + TJUNCTION_DEPTH / 2 - 0.042, 1.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
  <planeGeometry args={[1.34, 0.39]} />
  <meshStandardMaterial color="#e5dec9" roughness={0.9} />
</mesh>
{/* T-Junction West Walls (on either side of incoming hallway) */}
{/* North Branch West Wall Segments */}
<mesh
  position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2, CORRIDOR_HEIGHT / 2, 2.8975]}
  rotation={[0, Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[2.945, CORRIDOR_HEIGHT]} />
</mesh>
<mesh
  position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2, CORRIDOR_HEIGHT / 2, 7.315]}
  rotation={[0, Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[3.37, CORRIDOR_HEIGHT]} />
</mesh>
<mesh
  position={[
    TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2,
    HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2,
    5.0,
  ]}
  rotation={[0, Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[HALLWAY_DOOR_WIDTH, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT]} />
</mesh>
{/* North Branch West Wainscot with Chair Rails and Baseboards */}
<group name="tjunction-north-branch-west-wainscot">
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0215, 0.6, 2.8875]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.04, 1.2, 2.925]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0265, 1.205, 2.8875]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.05, 0.035, 2.925]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0245, 0.06, 2.8875]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.046, 0.12, 2.925]} />
  </mesh>

  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0215, 0.6, 7.205]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.04, 1.2, 3.11]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0265, 1.205, 7.205]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.05, 0.035, 3.11]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0245, 0.06, 7.205]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.046, 0.12, 3.11]} />
  </mesh>
</group>

{/* External 90-Degree Corner Wainscot Returns (Smooth transitions at Main Hallway junction) */}
<group name="tjunction-external-corner-wainscot-returns">
  {/* North Corner Return Pilaster Post */}
  <mesh
    position={[16.00 - 0.002, 0.6, MAIN_CORRIDOR_WIDTH / 2 - 0.002]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.054, 1.2, 0.054]} />
  </mesh>
  <mesh
    position={[16.00, 1.205, MAIN_CORRIDOR_WIDTH / 2]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.065, 0.038, 0.065]} />
  </mesh>
  <mesh
    position={[16.00, 0.06, MAIN_CORRIDOR_WIDTH / 2]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.062, 0.122, 0.062]} />
  </mesh>

  {/* South Corner Return Pilaster Post */}
  <mesh
    position={[16.00 - 0.002, 0.6, -MAIN_CORRIDOR_WIDTH / 2 + 0.002]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.054, 1.2, 0.054]} />
  </mesh>
  <mesh
    position={[16.00, 1.205, -MAIN_CORRIDOR_WIDTH / 2]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.065, 0.038, 0.065]} />
  </mesh>
  <mesh
    position={[16.00, 0.06, -MAIN_CORRIDOR_WIDTH / 2]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.062, 0.122, 0.062]} />
  </mesh>
</group>

{/* South Branch West Wall Segments */}
<mesh
  position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2, CORRIDOR_HEIGHT / 2, -2.8975]}
  rotation={[0, Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[2.945, CORRIDOR_HEIGHT]} />
</mesh>
<mesh
  position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2, CORRIDOR_HEIGHT / 2, -7.315]}
  rotation={[0, Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[3.37, CORRIDOR_HEIGHT]} />
</mesh>
<mesh
  position={[
    TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2,
    HALLWAY_DOOR_HEIGHT + (CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT) / 2,
    -5.0,
  ]}
  rotation={[0, Math.PI / 2, 0]}
  material={wallPlasterMaterial}
  receiveShadow
>
  <planeGeometry args={[HALLWAY_DOOR_WIDTH, CORRIDOR_HEIGHT - HALLWAY_DOOR_HEIGHT]} />
</mesh>
{/* South Branch West Wainscot with Chair Rails and Baseboards */}
<group name="tjunction-south-branch-west-wainscot">
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0215, 0.6, -2.8875]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.04, 1.2, 2.925]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0265, 1.205, -2.8875]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.05, 0.035, 2.925]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0245, 0.06, -2.8875]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.046, 0.12, 2.925]} />
  </mesh>

  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0215, 0.6, -7.205]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.04, 1.2, 3.11]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0265, 1.205, -7.205]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.05, 0.035, 3.11]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - TJUNCTION_DEPTH / 2 + 0.0245, 0.06, -7.205]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.046, 0.12, 3.11]} />
  </mesh>
</group>
{/* T-Junction side doors: retain the existing wall openings and fit the same
supplied vintage double-door model to each opening. */}
<InstitutionalHallwayDoor
  position={[15.878, 0, 5.0]}
  rotationY={-Math.PI / 2}
  label="RECORDS ANNEX"
/>
<mesh position={[15.878, 0.0125, 5.0]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[0.22, 0.025, 1.36]} />
</mesh>
<InstitutionalHallwayDoor
  position={[15.878, 0, -5.0]}
  rotationY={-Math.PI / 2}
  label="FILE VAULT"
/>
<mesh position={[15.878, 0.0125, -5.0]} material={doorThresholdMaterial} receiveShadow castShadow>
  <boxGeometry args={[0.22, 0.025, 1.36]} />
</mesh>
{/* T-Junction Surface-Mounted Industrial Electrical Conduit & Junction Boxes */}
<mesh position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
  <cylinderGeometry args={[0.014, 0.014, 15.0, 8]} />
  <meshStandardMaterial color="#353733" roughness={0.82} metalness={0.15} />
</mesh>
{[-7.0, -3.5, 0, 3.5, 7.0].map((cz) => (
  <mesh key={`tjunction-box-${cz}`} position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.025, cz]}>
    <cylinderGeometry args={[0.05, 0.05, 0.035, 12]} />
    <meshStandardMaterial color="#353733" roughness={0.80} metalness={0.15} />
  </mesh>
))}
{/* Lamps along T-Junction */}
{[-7.0, -3.5, 0, 3.5, 7.0].map((zOffset) => (
  <InstitutionalCeilingLamp key={zOffset} position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT, zOffset]} castShadow={false} />
))}
{/* Cold, low-intensity modern utility accent at far junction threshold for mixed-temperature depth */}
<pointLight
  position={[TJUNCTION_CENTER_X, 2.6, 0]}
  color="#8faec5"
  intensity={0.8}
  distance={5.0}
  decay={2.0}
  castShadow={false}
/>
{/* ============================================================
3\. BRANCH B: UNIFIED CORRIDOR-TO-STAIRWELL SEPARATING WALL (+Z = +9.0)
Refactored into one coherent structural piece with correct depth (0.24m),
wallpaper and continuous wainscoting/cornice on the corridor side,
stairwell plaster and timber door casing architrave on the stairwell side,
and timber door jamb lining inside the opening.
\============================================================ */}
<group name="corridor-to-stairwell-separating-wall-assembly">
  {/* Corridor-facing Wall Slab with Doorway Cutout (facing South / -Z) */}
  <mesh
    position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2 - 0.18]}
    geometry={createDoorOpeningWallGeometry(TJUNCTION_DEPTH, CORRIDOR_HEIGHT, HALLWAY_DOOR_WIDTH, HALLWAY_DOOR_HEIGHT, 0.12)}
    material={wallPlasterMaterial}
    receiveShadow
    castShadow
  />
  {/* Stairwell-facing Wall Slab with Doorway Cutout (facing North / +Z) */}
  <mesh
    position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2 - 0.06]}
    geometry={createDoorOpeningWallGeometry(TJUNCTION_DEPTH, CORRIDOR_HEIGHT, HALLWAY_DOOR_WIDTH, HALLWAY_DOOR_HEIGHT, 0.12)}
    material={stairwellPlasterMaterial}
    receiveShadow
    castShadow
  />

  {/* Doorway Jamb Lining (Timber reveal spanning the full 0.24m wall thickness) */}
  <mesh position={[TJUNCTION_CENTER_X, HALLWAY_DOOR_HEIGHT - 0.015, TJUNCTION_WIDTH / 2 - 0.12]} material={wainscotWoodMaterial}>
    <boxGeometry args={[HALLWAY_DOOR_WIDTH, 0.03, 0.24]} />
  </mesh>
  <mesh position={[TJUNCTION_CENTER_X - HALLWAY_DOOR_WIDTH / 2 + 0.015, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 - 0.12]} material={wainscotWoodMaterial}>
    <boxGeometry args={[0.03, HALLWAY_DOOR_HEIGHT, 0.24]} />
  </mesh>
  <mesh position={[TJUNCTION_CENTER_X + HALLWAY_DOOR_WIDTH / 2 - 0.015, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 - 0.12]} material={wainscotWoodMaterial}>
    <boxGeometry args={[0.03, HALLWAY_DOOR_HEIGHT, 0.24]} />
  </mesh>

  {/* Corridor Side: Flanking Wainscot Panels, Chair Rails, and Baseboards */}
  {/* Left Panel (West of Door) */}
  <mesh
    position={[TJUNCTION_CENTER_X - 1.20 + 0.57 / 2, 0.6, TJUNCTION_WIDTH / 2 - 0.24 + 0.0215]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.57, 1.2, 0.04]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - 1.20 + 0.57 / 2, 1.205, TJUNCTION_WIDTH / 2 - 0.24 + 0.0265]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.57, 0.035, 0.05]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - 1.20 + 0.57 / 2, 0.06, TJUNCTION_WIDTH / 2 - 0.24 + 0.0245]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.57, 0.12, 0.046]} />
  </mesh>

  {/* Right Panel (East of Door) */}
  <mesh
    position={[TJUNCTION_CENTER_X + 1.20 - 0.57 / 2, 0.6, TJUNCTION_WIDTH / 2 - 0.24 + 0.0215]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.57, 1.2, 0.04]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X + 1.20 - 0.57 / 2, 1.205, TJUNCTION_WIDTH / 2 - 0.24 + 0.0265]}
    material={wainscotWoodMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[0.57, 0.035, 0.05]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X + 1.20 - 0.57 / 2, 0.06, TJUNCTION_WIDTH / 2 - 0.24 + 0.0245]}
    material={wainscotWoodMaterial}
    receiveShadow
  >
    <boxGeometry args={[0.57, 0.12, 0.046]} />
  </mesh>

  {/* Corridor Side: Top Cornice spanning wall width and projecting into corridor towards -Z */}
  <mesh
    position={[TJUNCTION_CENTER_X, CORRIDOR_HEIGHT - 0.001, TJUNCTION_WIDTH / 2 - 0.24 + 0.001]}
    rotation={[0, Math.PI / 2, 0]}
    geometry={tJunctionEndPortalCorniceGeo}
    material={wainscotWoodMaterial}
    castShadow
    receiveShadow
  />

  {/* Stairwell Side: Timber Architrave Casing framing doorway */}
  <mesh
    position={[TJUNCTION_CENTER_X - HALLWAY_DOOR_WIDTH / 2 - 0.04, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 + 0.015]}
    material={wainscotWoodMaterial}
    castShadow
    receiveShadow
  >
    <boxGeometry args={[0.08, HALLWAY_DOOR_HEIGHT + 0.08, 0.03]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X + HALLWAY_DOOR_WIDTH / 2 + 0.04, HALLWAY_DOOR_HEIGHT / 2, TJUNCTION_WIDTH / 2 + 0.015]}
    material={wainscotWoodMaterial}
    castShadow
    receiveShadow
  >
    <boxGeometry args={[0.08, HALLWAY_DOOR_HEIGHT + 0.08, 0.03]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X, HALLWAY_DOOR_HEIGHT + 0.04, TJUNCTION_WIDTH / 2 + 0.015]}
    material={wainscotWoodMaterial}
    castShadow
    receiveShadow
  >
    <boxGeometry args={[HALLWAY_DOOR_WIDTH + 0.16, 0.08, 0.03]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X - HALLWAY_DOOR_WIDTH / 2 - 0.04, 0.10, TJUNCTION_WIDTH / 2 + 0.02]}
    material={wainscotWoodMaterial}
    castShadow
    receiveShadow
  >
    <boxGeometry args={[0.10, 0.20, 0.04]} />
  </mesh>
  <mesh
    position={[TJUNCTION_CENTER_X + HALLWAY_DOOR_WIDTH / 2 + 0.04, 0.10, TJUNCTION_WIDTH / 2 + 0.02]}
    material={wainscotWoodMaterial}
    castShadow
    receiveShadow
  >
    <boxGeometry args={[0.10, 0.20, 0.04]} />
  </mesh>

  {/* Restored Institutional Hallway Door with authentic aged brass plaque */}
  <InstitutionalHallwayDoor
    position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2 - 0.12]}
    rotationY={0}
    label="STAIRWELL"
  />
  {/* Dark timber threshold, bridging between corridor and stairwell */}
  <mesh
    position={[TJUNCTION_CENTER_X, 0.0125, TJUNCTION_WIDTH / 2 - 0.12]}
    material={doorThresholdMaterial}
    receiveShadow
    castShadow
  >
    <boxGeometry args={[1.36, 0.025, 0.24]} />
  </mesh>
</group>

{/* Ground-Level Stairwell Subscene connected at +TJUNCTION_WIDTH / 2 (+Z) */}
<Suspense fallback={null}>
  <group name="stairwell-subscene-group">
    <ArchiveStairwellSubscene
      position={[TJUNCTION_CENTER_X, 0, TJUNCTION_WIDTH / 2]}
      rotationY={0}
    />
  </group>
</Suspense>
{/* ============================================================
4\\. BRANCH A: RECORDS ROOM ENTRANCE (-Z = -9.0)
\============================================================ */}
{/* The Records Room owns the wall behind this portal. Do not add a second
    coplanar header here: its duplicate surface caused the horizontal z-fighting seam. */}
{/* Hallway-facing wallpaper finish on the Records Room entrance wall.
    These planes cover only the corridor side of the existing wall pieces:
    two side fields above the wainscoting and the header above the door.
    The doorway stays open, and the room-facing plaster is untouched. */}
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
<InstitutionalHallwayDoor
  position={[TJUNCTION_CENTER_X, 0, -TJUNCTION_WIDTH / 2]}
  rotationY={Math.PI}
  label="RECORDS ROOM"
/>
{/* Threshold bridges the 0.10m floor setback without overlapping wall faces. */}
<mesh position={[TJUNCTION_CENTER_X, 0.006, -TJUNCTION_WIDTH / 2]}>
  <boxGeometry args={[1.5, 0.012, 0.2]} />
  <meshStandardMaterial color="#4a3b2c" roughness={0.6} metalness={0.3} />
</mesh>
{/* The Records Room is situated beyond -TJUNCTION_WIDTH/2 along Z */}
<Suspense fallback={null}>
  <group name="records-room-subscene-group">
    <ArchiveRecordsRoom
      position={[TJUNCTION_CENTER_X, 0, -TJUNCTION_WIDTH / 2 - RECORDS_ROOM_LENGTH / 2]}
      rotationY={0}
    />
  </group>
</Suspense>
</group>
);
}
useGLTF.preload("/objects/repository/ceiling_lamp_flower_style.glb");
useGLTF.preload("/objects/archive/door_wooden_old_-9mb.glb");



