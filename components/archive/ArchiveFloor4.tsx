"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getSharedTexture, releaseSharedTexture } from "@/lib/sharedTextureCache";

import { invalidateMovingShadowCaster, registerShadowLight } from "@/hooks/useShadowOptimization";
import { ARCHIVE_FLOOR4_DOORS, ARCHIVE_FLOOR4_ORIGIN, ARCHIVE_FLOOR4_WORLD_BOUNDS } from "@/lib/archive/archiveFloor4Layout";
import { applyBrassPatina } from "./shaders/ArchiveAgingShaders";
import { useRegisterInteractable } from "./room/ArchiveInteractionRegistry";
import { batchStaticArchiveMeshes } from "./room/ArchiveMaterialBatch";
type InstancedGltfPlacement = { position: readonly [number, number, number]; height: number; rotationY?: number };
import { getCachedGltfBounds } from "./room/ArchiveRoomShared";
import { ArchiveDoubleHungWindow } from "./room/ArchiveWindowAssembly";
import { InstitutionalHallwayDoor } from "./corridor/ArchiveCorridorNetwork";
import { useGameStore } from "@/stores/gameStore";
import { NARRATIVE_FLAGS } from "@/data/narrativeTypes";

const TELESCOPE_PATH = "/objects/archive/floor4/brass-refracting-telescope.glb";
const FLOOR4_DESK_PATH = "/objects/archive/victorian_style_tabledesk.glb";
const FLOOR4_CHAIR_PATH = "/objects/archive/victorian_chair.glb";
const FLOOR4_CABINET_PATH = "/objects/archive/victorian_cabinet.glb";
const FLOOR4_BOOKSHELF_PATH = "/objects/archive/victorian_bookshelf.glb";

const FLOOR4_DESK_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-2.65, 0, -2.8], height: 1.2, rotationY: Math.PI / 2 },
  { position: [7.0, 0, -5.1], height: 1.18 },
];

const FLOOR4_CHAIR_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-2.5, 0, -3.75], height: 1.1, rotationY: Math.PI },
  { position: [7.0, 0, -4.15], height: 1.1, rotationY: Math.PI },
];

const FLOOR4_CABINET_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [10.0, 0, -2.3], height: 2.25, rotationY: Math.PI / 2 },
  { position: [-10.0, 0, -2.3], height: 2.2, rotationY: -Math.PI / 2 },
  { position: [3.1, 0, -12.15], height: 2.25, rotationY: Math.PI },
];

const FLOOR4_BOOKSHELF_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [9.9, 0, -7.8], height: 2.45, rotationY: Math.PI / 2 },
  { position: [-9.9, 0, -7.8], height: 2.45, rotationY: -Math.PI / 2 },
  { position: [-3.4, 0, -12.15], height: 2.4 },
];

const OBSERVATORY_CENTER_Z = -5.7;
const OBSERVATORY_RADIUS = 4.5;
const DOME_EAVE_Y = 4.5;
const DOME_RADIUS = 4.56;

type Point3 = readonly [number, number, number];

function createDomePatchGeometry(
  radius: number,
  phiStart: number,
  phiLength: number,
  thetaStart: number,
  thetaLength: number,
  phiSegments: number,
  thetaSegments: number,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const columns = phiSegments + 1;

  for (let row = 0; row <= thetaSegments; row += 1) {
    const theta = thetaStart + (row / thetaSegments) * thetaLength;
    for (let column = 0; column <= phiSegments; column += 1) {
      const phi = phiStart + (column / phiSegments) * phiLength;
      positions.push(
        radius * Math.sin(theta) * Math.sin(phi),
        radius * Math.cos(theta),
        radius * Math.sin(theta) * Math.cos(phi),
      );
      uvs.push(column / phiSegments, row / thetaSegments);
    }
  }

  for (let row = 0; row < thetaSegments; row += 1) {
    for (let column = 0; column < phiSegments; column += 1) {
      const a = row * columns + column;
      const b = (row + 1) * columns + column;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createDomeRibGeometry(phi: number): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  for (let step = 0; step <= 24; step += 1) {
    const theta = 0.08 + (step / 24) * 1.45;
    points.push(
      new THREE.Vector3(
        (DOME_RADIUS + 0.015) * Math.sin(theta) * Math.sin(phi),
        (DOME_RADIUS + 0.015) * Math.cos(theta),
        (DOME_RADIUS + 0.015) * Math.sin(theta) * Math.cos(phi),
      ),
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.065, 8, false);
}

function createStarChartTexture(): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the observatory chart texture.");

  context.fillStyle = "#d8c99e";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(57, 48, 39, 0.12)";
  context.fillRect(24, 24, canvas.width - 48, canvas.height - 48);
  context.strokeStyle = "rgba(66, 54, 41, 0.34)";
  context.lineWidth = 2;
  for (let radius = 70; radius <= 260; radius += 38) {
    context.beginPath();
    context.ellipse(512, 318, radius * 1.45, radius, 0, 0, Math.PI * 2);
    context.stroke();
  }
  for (let bearing = 0; bearing < 360; bearing += 15) {
    const angle = (bearing * Math.PI) / 180;
    const inner = bearing % 45 === 0 ? 245 : 267;
    const outer = 294;
    context.beginPath();
    context.moveTo(512 + Math.sin(angle) * inner, 318 - Math.cos(angle) * inner);
    context.lineTo(512 + Math.sin(angle) * outer, 318 - Math.cos(angle) * outer);
    context.strokeStyle = bearing % 45 === 0 ? "rgba(63, 49, 37, 0.56)" : "rgba(63, 49, 37, 0.26)";
    context.lineWidth = bearing % 45 === 0 ? 2 : 1;
    context.stroke();
  }

  const stars = [
    [288, 256], [339, 180], [402, 292], [441, 120], [490, 227], [532, 147],
    [577, 258], [620, 187], [665, 311], [721, 222], [756, 360], [597, 398],
    [510, 420], [424, 388], [355, 355], [280, 411], [680, 144], [767, 285],
  ] as const;
  context.strokeStyle = "rgba(69, 82, 77, 0.72)";
  context.lineWidth = 2;
  for (let index = 0; index < stars.length - 1; index += 1) {
    const [x0, y0] = stars[index];
    const [x1, y1] = stars[index + 1];
    context.beginPath();
    context.moveTo(x0, y0);
    context.lineTo(x1, y1);
    context.stroke();
  }
  stars.forEach(([x, y], index) => {
    context.beginPath();
    context.arc(x, y, index % 4 === 0 ? 7 : 4, 0, Math.PI * 2);
    context.fillStyle = "#40372e";
    context.fill();
    context.beginPath();
    context.arc(x, y, 13, 0, Math.PI * 2);
    context.strokeStyle = "rgba(87, 67, 45, 0.26)";
    context.lineWidth = 1;
    context.stroke();
  });

  context.fillStyle = "#40372d";
  context.font = "600 29px Georgia, serif";
  context.fillText("OBSERVATION PLATE · NORTHERN QUADRANT", 58, 76);
  context.font = "18px Georgia, serif";
  context.fillText("TRANSIT RECORD   /   14 OCTOBER   /   23:40", 60, 110);
  context.font = "italic 17px Georgia, serif";
  context.fillText("Right ascension and declination reduced to local meridian", 60, 592);
  context.font = "17px Georgia, serif";
  context.fillText("PLATE 04 · INSTRUMENT ROOM", 752, 592);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createCelestialGlobeTexture(): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the celestial globe texture.");

  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#10212a");
  sky.addColorStop(0.5, "#152b35");
  sky.addColorStop(1, "#0b1b25");
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(207, 183, 124, 0.36)";
  context.lineWidth = 2;
  for (let latitude = 64; latitude < canvas.height; latitude += 64) {
    context.beginPath();
    context.moveTo(0, latitude);
    context.lineTo(canvas.width, latitude);
    context.stroke();
  }
  for (let longitude = 64; longitude < canvas.width; longitude += 64) {
    context.beginPath();
    context.moveTo(longitude, 0);
    context.lineTo(longitude, canvas.height);
    context.stroke();
  }

  let seed = 42084;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let index = 0; index < 620; index += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const size = random() > 0.96 ? 3.2 : random() > 0.72 ? 1.7 : 0.9;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fillStyle = `rgba(226, 211, 166, ${0.38 + random() * 0.55})`;
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createRainNightTexture(): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the observatory night window.");

  const sky = context.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#172632");
  sky.addColorStop(0.58, "#273948");
  sky.addColorStop(1, "#111b24");
  context.fillStyle = sky;
  context.fillRect(0, 0, 512, 512);
  context.fillStyle = "#101820";
  context.beginPath();
  context.moveTo(0, 344);
  context.lineTo(68, 318);
  context.lineTo(138, 337);
  context.lineTo(202, 292);
  context.lineTo(280, 326);
  context.lineTo(356, 300);
  context.lineTo(428, 329);
  context.lineTo(512, 294);
  context.lineTo(512, 512);
  context.lineTo(0, 512);
  context.closePath();
  context.fill();

  let seed = 19842;
  const random = () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return seed / 0x100000000;
  };
  for (let index = 0; index < 82; index += 1) {
    const x = random() * 512;
    const y = random() * 512;
    const length = 8 + random() * 29;
    context.strokeStyle = `rgba(159, 191, 207, ${0.12 + random() * 0.2})`;
    context.lineWidth = 1 + random() * 1.3;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x - 3 - random() * 7, y + length);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeFloorMaterial(): {
  floor: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  starChart: THREE.CanvasTexture;
  globe: THREE.CanvasTexture;
  rain: THREE.CanvasTexture;
} {
  const opts = (srgb: boolean) => ({
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeat: [8, 5] as [number, number],
    anisotropy: 8,
    colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
  const color = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", opts(true));
  const normal = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", opts(false));
  const arm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", opts(false));
  const floor = new THREE.MeshStandardMaterial({
    color: "#b2a084",
    map: color,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: arm,
    metalnessMap: arm,
    roughness: 0.8,
    metalness: 0.06,
  });
  const plaster = new THREE.MeshStandardMaterial({
    color: "#8f8371",
    roughness: 0.93,
    metalness: 0.01,
  });
  const timber = new THREE.MeshStandardMaterial({
    color: "#51402d",
    roughness: 0.75,
    metalness: 0.06,
    emissive: "#160d04",
    emissiveIntensity: 0.18,
  });
  const darkTimber = new THREE.MeshStandardMaterial({
    color: "#211811",
    roughness: 0.86,
    metalness: 0.03,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: "#70542e",
    roughness: 0.48,
    metalness: 0.72,
  });
  applyBrassPatina(brass, { keySuffix: "floor4-observatory" });
  const iron = new THREE.MeshStandardMaterial({
    color: "#3b3d3d",
    roughness: 0.64,
    metalness: 0.72,
  });
  const slate = new THREE.MeshStandardMaterial({
    color: "#4a5559",
    roughness: 0.88,
    metalness: 0.12,
    emissive: "#1d272c",
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const door = new THREE.MeshStandardMaterial({
    color: "#302013",
    roughness: 0.78,
    metalness: 0.05,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#698092",
    roughness: 0.24,
    metalness: 0.12,
    transmission: 0,
    ior: 1.5,
    reflectivity: 0.7,
    opacity: 0.72,
    transparent: true,
    side: THREE.DoubleSide,
  });
  return {
    floor,
    plaster,
    timber,
    darkTimber,
    brass,
    iron,
    slate,
    door,
    glass,
    starChart: createStarChartTexture(),
    globe: createCelestialGlobeTexture(),
    rain: createRainNightTexture(),
  };
}

function ArchiveFloor4Prop({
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

function Floor4Door({
  position,
  rotationY,
  label,
  open,
  width = 1.4,
  height = 2.6,
  timber,
  iron,
  brass,
}: {
  position: Point3;
  rotationY: number;
  label: string;
  open: boolean;
  width?: number;
  height?: number;
  timber: THREE.Material;
  iron: THREE.Material;
  brass: THREE.Material;
}) {
  const pivot = useRef<THREE.Group>(null);
  useRegisterInteractable(pivot, `hallway-door:${label}`);
  const toggleDoor = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent("archive:toggle-hallway-door", { detail: { label } }),
    );
  }, [label]);

  useEffect(() => {
    if (pivot.current) pivot.current.userData.onInteract = toggleDoor;
    return () => {
      if (pivot.current) delete pivot.current.userData.onInteract;
    };
  }, [toggleDoor]);

  useFrame((state, delta) => {
    if (!pivot.current) return;
    const target = open ? -Math.PI * 0.48 : 0;
    if (Math.abs(pivot.current.rotation.y - target) < 0.0005) {
      pivot.current.rotation.y = target;
      return;
    }
    pivot.current.rotation.y = THREE.MathUtils.damp(pivot.current.rotation.y, target, 7, delta);
    invalidateMovingShadowCaster(pivot.current, state.gl);
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={pivot} position={[-width / 2, 0, 0]} userData={{ archiveMovingPart: true }}>
        <mesh position={[width / 2, height / 2, 0]} material={timber} castShadow receiveShadow>
          <boxGeometry args={[width, height, 0.075]} />
        </mesh>
        {[0.58, 1.82].map((panelY) =>
          [-width * 0.24, width * 0.24].map((panelX) => (
            <group key={`${panelY}-${panelX}`} position={[width / 2 + panelX, panelY, 0.043]}>
              <mesh material={iron} castShadow>
                <boxGeometry args={[width * 0.34, 0.78, 0.018]} />
              </mesh>
              <mesh position={[0, 0, 0.012]} material={timber}>
                <boxGeometry args={[width * 0.29, 0.70, 0.014]} />
              </mesh>
            </group>
          )),
        )}
        <mesh position={[width - 0.16, 1.05, 0.085]} material={brass} castShadow>
          <sphereGeometry args={[0.045, 12, 8]} />
        </mesh>
        <mesh position={[width - 0.18, 1.05, 0.11]} material={brass}>
          <boxGeometry args={[0.16, 0.022, 0.024]} />
        </mesh>
      </group>
    </group>
  );
}

function TimberBeam({ start, end, size, material }: {
  start: Point3;
  end: Point3;
  size: number;
  material: THREE.Material;
}) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0),
    direction.clone().normalize(),
  );
  return (
    <mesh
      position={a.add(b).multiplyScalar(0.5)}
      quaternion={quaternion}
      material={material}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[direction.length(), size, size]} />
    </mesh>
  );
}

function DomePilasterBatch({ timber, brass }: {
  timber: THREE.Material;
  brass: THREE.Material;
}) {
  const points = useMemo(() => Array.from({ length: 20 }, (_, index) => {
    const angle = (index / 20) * Math.PI * 2;
    const atDoor = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].some(
      (doorAngle) => Math.abs(Math.atan2(Math.sin(angle - doorAngle), Math.cos(angle - doorAngle))) < 0.18,
    );
    return atDoor
      ? null
      : [
          Math.sin(angle) * (OBSERVATORY_RADIUS - 0.04),
          OBSERVATORY_CENTER_Z + Math.cos(angle) * (OBSERVATORY_RADIUS - 0.04),
        ] as const;
  }).filter((point): point is readonly [number, number] => point !== null), []);
  const shaftGeometry = useMemo(
    () => new THREE.CylinderGeometry(0.09, 0.11, DOME_EAVE_Y, 10),
    [],
  );
  const baseGeometry = useMemo(
    () => new THREE.CylinderGeometry(0.14, 0.14, 0.11, 12),
    [],
  );
  const capitalGeometry = useMemo(
    () => new THREE.BoxGeometry(0.3, 0.16, 0.3),
    [],
  );
  const shafts = useRef<THREE.InstancedMesh>(null);
  const bases = useRef<THREE.InstancedMesh>(null);
  const capitals = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const transform = new THREE.Object3D();
    const place = (mesh: THREE.InstancedMesh | null, y: number) => {
      if (!mesh) return;
      points.forEach(([x, z], index) => {
        transform.position.set(x, y, z);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(shafts.current, DOME_EAVE_Y / 2);
    place(bases.current, 0.12);
    place(capitals.current, DOME_EAVE_Y - 0.08);
  }, [points]);

  useEffect(() => () => {
    shaftGeometry.dispose();
    baseGeometry.dispose();
    capitalGeometry.dispose();
  }, [baseGeometry, capitalGeometry, shaftGeometry]);

  return (
    <>
      <instancedMesh ref={shafts} args={[shaftGeometry, timber, points.length]} castShadow receiveShadow />
      <instancedMesh ref={bases} args={[baseGeometry, brass, points.length]} />
      <instancedMesh ref={capitals} args={[capitalGeometry, timber, points.length]} castShadow />
    </>
  );
}

function ArchiveChart({ position, rotationY, texture }: {
  position: Point3;
  rotationY: number;
  texture: THREE.Texture;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, -0.035]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 1.2, 0.08]} />
        <meshStandardMaterial color="#302418" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0, 0.012]}>
        <planeGeometry args={[1.72, 1.04]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function CelestialGlobe({ position, texture, brass }: {
  position: Point3;
  texture: THREE.Texture;
  brass: THREE.Material;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.48, 36, 24]} />
        <meshStandardMaterial map={texture} roughness={0.62} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.76, 0]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
        <torusGeometry args={[0.52, 0.022, 8, 48]} />
      </mesh>
      <mesh position={[0, 0.76, 0]} rotation={[0, 0, Math.PI / 2]} material={brass}>
        <torusGeometry args={[0.54, 0.018, 8, 48]} />
      </mesh>
      <mesh position={[0, 0.28, 0]} material={brass} castShadow>
        <cylinderGeometry args={[0.055, 0.085, 0.64, 16]} />
      </mesh>
      <mesh position={[0, 0.08, 0]} material={brass} castShadow>
        <cylinderGeometry args={[0.28, 0.34, 0.16, 24]} />
      </mesh>
    </group>
  );
}

function Floor4RoofHatch({ iron, brass }: { iron: THREE.Material; brass: THREE.Material }) {
  const target = useRef<THREE.Group>(null);
  useRegisterInteractable(target, "floor4-roof-hatch");
  return (
    <group ref={target} userData={{ archiveSkipBatch: true }} position={[10.72, 1.42, -11.85]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh material={iron} castShadow receiveShadow>
        <boxGeometry args={[1.35, 1.95, 0.12]} />
      </mesh>
      {[0.35, 1.0, 1.65].map((y) => (
        <mesh key={y} position={[0, y - 0.98, 0.075]} material={brass}>
          <boxGeometry args={[1.18, 0.035, 0.035]} />
        </mesh>
      ))}
      {[-0.48, 0.48].map((x) =>
        [0.25, 1.7].map((y) => (
          <mesh key={`${x}-${y}`} position={[x, y - 0.98, 0.095]} material={brass}>
            <cylinderGeometry args={[0.045, 0.045, 0.035, 12]} />
          </mesh>
        )),
      )}
    </group>
  );
}

/**
 * Ascending into the Observatory dome (reaching the telescope) is the
 * narrative beat behind FN-02. Floor 4 stays mounted for shader warm-up,
 * so the trigger is proximity to the instrument, not mount.
 */
function ObservatoryAscensionTrigger() {
  const triggered = useRef(false);
  useFrame(({ camera }) => {
    if (triggered.current) return;
    const dx = camera.position.x - ARCHIVE_FLOOR4_ORIGIN.x;
    const dz = camera.position.z - (ARCHIVE_FLOOR4_ORIGIN.z + OBSERVATORY_CENTER_Z);
    const dy = camera.position.y - ARCHIVE_FLOOR4_ORIGIN.elevation;
    if (Math.hypot(dx, dz) < 3.2 && dy > 0 && dy < 4) {
      triggered.current = true;
      useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.observatoryAscended);
    }
  });
  return null;
}

function ArchiveFloor4Content({
  openDoors,
}: {
  openDoors: ReadonlySet<string>;
}) {
  const materials = useMemo(() => makeFloorMaterial(), []);
  const domeShells = useMemo(() => {
    const halfSlot = 0.16;
    return [
      new THREE.SphereGeometry(DOME_RADIUS, 64, 36, halfSlot, Math.PI * 2 - 2 * halfSlot, 0, Math.PI / 2),
      createDomePatchGeometry(DOME_RADIUS + 0.035, -halfSlot, 2 * halfSlot, 0.08, 1.45, 8, 32),
      createDomePatchGeometry(DOME_RADIUS - 0.028, -halfSlot * 0.94, 1.88 * halfSlot, 0.10, 1.40, 8, 32),
    ];
  }, []);
  const domeRibs = useMemo(() => {
    const groups: THREE.BufferGeometry[][] = [[], []];
    for (let index = 0; index < 16; index += 1) {
      groups[index % 2].push(createDomeRibGeometry((index / 16) * Math.PI * 2));
    }
    return groups.map((group) => {
      const merged = mergeGeometries(group, true);
      group.forEach((geometry) => geometry.dispose());
      if (!merged) throw new Error("Unable to batch the observatory dome ribs.");
      return merged;
    });
  }, []);
  const shutterGuides = useMemo(
    () => [-0.16, 0.16].map((phi) => {
      const points: THREE.Vector3[] = [];
      for (let step = 0; step <= 24; step += 1) {
        const theta = 0.08 + (step / 24) * 1.45;
        points.push(new THREE.Vector3(
          (DOME_RADIUS + 0.055) * Math.sin(theta) * Math.sin(phi),
          (DOME_RADIUS + 0.055) * Math.cos(theta),
          (DOME_RADIUS + 0.055) * Math.sin(theta) * Math.cos(phi),
        ));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.055, 8, false);
    }),
    [],
  );
  const chartTexture = materials.starChart;
  const windowTexture = materials.rain;

  useEffect(() => () => {
    domeShells.forEach((geometry) => geometry.dispose());
    domeRibs.forEach((geometry) => geometry.dispose());
    shutterGuides.forEach((geometry) => geometry.dispose());
    if (materials.floor.map) releaseSharedTexture(materials.floor.map);
    if (materials.floor.normalMap) releaseSharedTexture(materials.floor.normalMap);
    if (materials.floor.roughnessMap) releaseSharedTexture(materials.floor.roughnessMap);
    materials.floor.dispose();
    materials.plaster.dispose();
    materials.timber.dispose();
    materials.darkTimber.dispose();
    materials.brass.dispose();
    materials.iron.dispose();
    materials.slate.dispose();
    materials.door.dispose();
    materials.glass.dispose();
    chartTexture.dispose();
    materials.globe.dispose();
    windowTexture.dispose();
  }, [chartTexture, domeRibs, domeShells, materials, shutterGuides, windowTexture]);

  const floor4Ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const cleanup: (() => void)[] = [];
    floor4Ref.current?.traverse(object => {
      if (object instanceof THREE.Light && object.castShadow) cleanup.push(registerShadowLight(object, "floor4"));
    });
    return () => cleanup.forEach(dispose => dispose());
  }, []);
  useLayoutEffect(() => {
    if (!floor4Ref.current) return;
    batchStaticArchiveMeshes(floor4Ref.current, "archive-floor4-batch");
  }, []);

  return (
    <group
      ref={floor4Ref}
      name="archive-floor4-interior"
      position={[ARCHIVE_FLOOR4_ORIGIN.x, ARCHIVE_FLOOR4_ORIGIN.elevation, ARCHIVE_FLOOR4_ORIGIN.z]}
    >
      <mesh position={[0, -0.12, -6.75]} receiveShadow>
        <boxGeometry args={[22, 0.24, 13.5]} />
        <primitive object={materials.floor} attach="material" />
      </mesh>
      <mesh position={[0, 0.012, OBSERVATORY_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[OBSERVATORY_RADIUS - 0.12, 72]} />
        <meshStandardMaterial color="#4d3924" roughness={0.68} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.035, OBSERVATORY_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} material={materials.brass}>
        <torusGeometry args={[3.5, 0.032, 8, 96]} />
      </mesh>
      <mesh position={[0, 0.033, OBSERVATORY_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} material={materials.brass}>
        <torusGeometry args={[1.3, 0.02, 8, 64]} />
      </mesh>

      <group name="floor4-perimeter-architecture">
        <mesh position={[-10.91, 2.15, -6.75]} material={materials.plaster} castShadow receiveShadow>
          <boxGeometry args={[0.18, 4.3, 13.5]} />
        </mesh>
        <mesh position={[10.91, 2.15, -6.75]} material={materials.plaster} castShadow receiveShadow>
          <boxGeometry args={[0.18, 4.3, 13.5]} />
        </mesh>
        <mesh position={[0, 2.15, -13.41]} material={materials.plaster} castShadow receiveShadow>
          <boxGeometry args={[22, 4.3, 0.18]} />
        </mesh>
        {[-1, 1].map((side) => (
          <React.Fragment key={side}>
            <mesh position={[side * 4.5, 2.25, -2.5]} material={materials.plaster} castShadow receiveShadow>
              <boxGeometry args={[0.18, 4.5, 5.0]} />
            </mesh>
            <mesh position={[side * 4.5, 2.25, -9.95]} material={materials.plaster} castShadow receiveShadow>
              <boxGeometry args={[0.18, 4.5, 7.1]} />
            </mesh>
            <mesh position={[side * 4.5, 3.55, OBSERVATORY_CENTER_Z]} material={materials.timber} castShadow>
              <boxGeometry args={[0.22, 1.3, 0.2]} />
            </mesh>
          </React.Fragment>
        ))}
        {[
          [-9.85, 2.3],
          [-4, 6.6],
          [4, 6.6],
          [9.85, 2.3],
        ].map(([x, width]) => (
          <mesh key={x} position={[x, 2.25, -10.2]} material={materials.plaster} castShadow receiveShadow>
            <boxGeometry args={[width, 4.5, 0.18]} />
          </mesh>
        ))}
        {[-8, 0, 8].map((x) => (
          <mesh key={`lintel-${x}`} position={[x, 3.6, -10.2]} material={materials.timber} castShadow>
            <boxGeometry args={[1.4, 1.2, 0.2]} />
          </mesh>
        ))}
      </group>
      <group name="archive-floor4-stair-entrance" userData={{ archiveZoneIndependent: true }}>
        <InstitutionalHallwayDoor position={[0, 0, 0]} label={ARCHIVE_FLOOR4_DOORS.upper} />
        <mesh position={[0, 3.375, -0.11]} material={materials.timber} castShadow>
          <boxGeometry args={[1.26, 1.85, 0.22]} />
        </mesh>
        {[-5.815, 5.815].map((x) => (
          <mesh key={`north-wall-${x}`} position={[x, 2.15, -0.09]} material={materials.plaster} castShadow receiveShadow>
            <boxGeometry args={[10.37, 4.3, 0.18]} />
          </mesh>
        ))}
      </group>
      <group name="floor4-rear-partitions">
        <mesh position={[-5.75, 2.25, -11.85]} material={materials.plaster} castShadow receiveShadow>
          <boxGeometry args={[0.16, 4.5, 3.3]} />
        </mesh>
        <mesh position={[5.75, 2.25, -11.85]} material={materials.plaster} castShadow receiveShadow>
          <boxGeometry args={[0.16, 4.5, 3.3]} />
        </mesh>
      </group>

      <group name="floor4-inner-dome-wall">
        {[
          [0.16, Math.PI / 2 - 0.32],
          [Math.PI / 2 + 0.16, Math.PI / 2 - 0.32],
          [Math.PI + 0.16, Math.PI / 2 - 0.32],
          [Math.PI * 1.5 + 0.16, Math.PI / 2 - 0.32],
        ].map(([start, length], index) => (
          <mesh
            key={`groups-${index}`}
            position={[0, DOME_EAVE_Y / 2, OBSERVATORY_CENTER_Z]}
            material={materials.plaster}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[OBSERVATORY_RADIUS, OBSERVATORY_RADIUS, DOME_EAVE_Y, 48, 1, true, start, length]} />
          </mesh>
        ))}
        <DomePilasterBatch timber={materials.timber} brass={materials.brass} />
      </group>

      <group name="floor4-observatory-dome" position={[0, DOME_EAVE_Y, OBSERVATORY_CENTER_Z]}>
        <mesh geometry={domeShells[0]} material={materials.slate} castShadow receiveShadow />
        <mesh geometry={domeShells[1]} material={materials.iron} castShadow receiveShadow />
        <mesh geometry={domeShells[2]} material={materials.glass} />
        {domeRibs.map((geometry, index) => (
          <mesh key={`domeribs-${index}`} geometry={geometry} material={index === 0 ? materials.timber : materials.brass} castShadow receiveShadow />
        ))}
        {[0.46, 0.85, 1.22].map((theta) => {
          const ringRadius = DOME_RADIUS * Math.sin(theta);
          const y = DOME_RADIUS * Math.cos(theta);
          return (
            <mesh
              key={theta}
              position={[0, y, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.iron}
              castShadow
            >
              <torusGeometry args={[ringRadius, 0.045, 8, 64]} />
            </mesh>
          );
        })}
        {shutterGuides.map((geometry, index) => (
          <mesh key={`shutterguide-${index}`} geometry={geometry} material={materials.brass} castShadow />
        ))}
        {Array.from({ length: 13 }, (_, index) => {
          const theta = 0.22 + index * 0.095;
          const radius = (DOME_RADIUS + 0.075) * Math.sin(theta);
          return (
            <mesh
              key={`arr-${index}`}
              position={[0, (DOME_RADIUS + 0.075) * Math.cos(theta), 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.iron}
            >
              <torusGeometry args={[radius, 0.018, 6, 64]} />
            </mesh>
          );
        })}
        <mesh position={[0, DOME_RADIUS - 0.05, 0]} material={materials.brass} castShadow>
          <sphereGeometry args={[0.18, 18, 12]} />
        </mesh>
        <mesh position={[0, DOME_RADIUS + 0.12, 0]} material={materials.iron} castShadow>
          <cylinderGeometry args={[0.08, 0.13, 0.36, 12]} />
        </mesh>
      </group>

      <group name="floor4-door-leaves">
        <Floor4Door
          position={[OBSERVATORY_RADIUS, 0, OBSERVATORY_CENTER_Z]}
          rotationY={Math.PI / 2}
          label={ARCHIVE_FLOOR4_DOORS.research}
          open={openDoors.has(ARCHIVE_FLOOR4_DOORS.research)}
          timber={materials.door}
          iron={materials.iron}
          brass={materials.brass}
        />
        <Floor4Door
          position={[-OBSERVATORY_RADIUS, 0, OBSERVATORY_CENTER_Z]}
          rotationY={Math.PI / 2}
          label={ARCHIVE_FLOOR4_DOORS.workshop}
          open={openDoors.has(ARCHIVE_FLOOR4_DOORS.workshop)}
          timber={materials.door}
          iron={materials.iron}
          brass={materials.brass}
        />
        <Floor4Door
          position={[0, 0, -10.2]}
          rotationY={0}
          label={ARCHIVE_FLOOR4_DOORS.records}
          open={openDoors.has(ARCHIVE_FLOOR4_DOORS.records)}
          width={1.4}
          timber={materials.door}
          iron={materials.iron}
          brass={materials.brass}
        />
        <Floor4Door
          position={[8, 0, -10.2]}
          rotationY={0}
          label={ARCHIVE_FLOOR4_DOORS.eastService}
          open={openDoors.has(ARCHIVE_FLOOR4_DOORS.eastService)}
          width={1.4}
          timber={materials.door}
          iron={materials.iron}
          brass={materials.brass}
        />
        <Floor4Door
          position={[-8, 0, -10.2]}
          rotationY={0}
          label={ARCHIVE_FLOOR4_DOORS.westService}
          open={openDoors.has(ARCHIVE_FLOOR4_DOORS.westService)}
          width={1.4}
          timber={materials.door}
          iron={materials.iron}
          brass={materials.brass}
        />
      </group>

      <group name="floor4-trussed-attic">
        {[-12.6, -10.0, -7.4, -4.8, -2.2].map((z) => (
          <React.Fragment key={z}>
            <TimberBeam start={[-11, 2.25, z]} end={[-4.5, 4.55, z]} size={0.2} material={materials.darkTimber} />
            <TimberBeam start={[4.5, 4.55, z]} end={[11, 2.25, z]} size={0.2} material={materials.darkTimber} />
            <TimberBeam start={[-11, 2.35, z]} end={[-11, 2.85, z]} size={0.11} material={materials.timber} />
            <TimberBeam start={[11, 2.35, z]} end={[11, 2.85, z]} size={0.11} material={materials.timber} />
            <TimberBeam start={[-10.7, 2.7, z]} end={[-4.8, 4.55, z]} size={0.08} material={materials.iron} />
            <TimberBeam start={[4.8, 4.55, z]} end={[10.7, 2.7, z]} size={0.08} material={materials.iron} />
          </React.Fragment>
        ))}
        <mesh position={[-7.6, 3.25, -6.7]} rotation={[0, 0, 0.32]} material={materials.slate} castShadow receiveShadow>
          <boxGeometry args={[7.0, 0.14, 13.3]} />
        </mesh>
        <mesh position={[7.6, 3.25, -6.7]} rotation={[0, 0, -0.32]} material={materials.slate} castShadow receiveShadow>
          <boxGeometry args={[7.0, 0.14, 13.3]} />
        </mesh>
        {[-11, 11].map((x) => (
          <mesh key={x} position={[x, 2.6, -6.75]} material={materials.timber} castShadow>
            <boxGeometry args={[0.28, 0.28, 13.7]} />
          </mesh>
        ))}
      </group>

      <group name="floor4-window-assemblies">
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 10.77, 2.15, -5.8]} rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            <mesh position={[0, 0, -0.09]}>
              <planeGeometry args={[1.74, 1.7]} />
              <meshBasicMaterial map={windowTexture} toneMapped={false} />
            </mesh>
            <ArchiveDoubleHungWindow
              position={[0, -0.9, 0.02]}
              rotationY={Math.PI}
              width={1.85}
              height={1.8}
            />
          </group>
        ))}
      </group>

      <ObservatoryAscensionTrigger />
      <group name="floor4-observatory-instruments">
        <mesh position={[0, 0.07, OBSERVATORY_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} material={materials.iron} receiveShadow>
          <torusGeometry args={[1.18, 0.055, 10, 64]} />
        </mesh>
        <mesh position={[0, 0.11, OBSERVATORY_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} material={materials.brass}>
          <torusGeometry args={[1.08, 0.022, 8, 64]} />
        </mesh>
        <ArchiveFloor4Prop
          path={TELESCOPE_PATH}
          position={[0, 0.14, OBSERVATORY_CENTER_Z]}
          height={1.9}
          castShadow
          interactable="floor4-telescope"
        />
        <CelestialGlobe position={[-2.7, 0.82, -2.76]} texture={materials.globe} brass={materials.brass} />
        <ArchiveChart position={[-2.25, 2.7, -1.02]} rotationY={0} texture={chartTexture} />
        <mesh position={[3.2, 1.4, -2.4]} rotation={[0, -0.32, 0]} material={materials.brass} castShadow>
          <cylinderGeometry args={[0.065, 0.085, 0.56, 12]} />
        </mesh>
        <mesh position={[3.2, 1.78, -2.4]} rotation={[0, 0, -0.26]} material={materials.iron} castShadow>
          <torusGeometry args={[0.3, 0.035, 8, 24]} />
        </mesh>
        <mesh position={[3.2, 1.78, -2.4]} rotation={[0, 0, -0.26]} material={materials.brass}>
          <cylinderGeometry args={[0.2, 0.24, 0.08, 24]} />
        </mesh>
      </group>

      {FLOOR4_DESK_PLACEMENTS.map((placement, index) => <ArchiveFloor4Prop key={`floor4-desk--${index}`} path={FLOOR4_DESK_PATH} {...placement} />)}
      {FLOOR4_CHAIR_PLACEMENTS.map((placement, index) => <ArchiveFloor4Prop key={`floor4-chair-${index}`} path={FLOOR4_CHAIR_PATH} {...placement} />)}
      {FLOOR4_CABINET_PLACEMENTS.map((placement, index) => <ArchiveFloor4Prop key={`floor4-cabin-${index}`} path={FLOOR4_CABINET_PATH} {...placement} />)}
      {FLOOR4_BOOKSHELF_PLACEMENTS.map((placement, index) => <ArchiveFloor4Prop key={`floor4-books-${index}`} path={FLOOR4_BOOKSHELF_PATH} {...placement} />)}

      <group name="floor4-research-office">
        <CelestialGlobe position={[7.1, 0.82, -5.05]} texture={materials.globe} brass={materials.brass} />
        <ArchiveChart position={[10.65, 2.4, -5.7]} rotationY={-Math.PI / 2} texture={chartTexture} />
        <mesh position={[7.0, 0.78, -7.75]} rotation={[0, 0, 0.2]} material={materials.timber} castShadow>
          <boxGeometry args={[2.1, 0.09, 1.25]} />
        </mesh>
        <mesh position={[7.0, 0.84, -7.75]} rotation={[0, 0, 0.2]}>
          <planeGeometry args={[1.82, 1.05]} />
          <meshBasicMaterial map={chartTexture} toneMapped={false} />
        </mesh>
      </group>

      <group name="floor4-optical-workshop">
        <group position={[-7.1, 0, -5.0]}>
          <mesh position={[0, 0.82, 0]} material={materials.darkTimber} castShadow receiveShadow>
            <boxGeometry args={[2.45, 0.12, 1.28]} />
          </mesh>
          <mesh position={[0, 0.71, 0]} material={materials.timber}>
            <boxGeometry args={[2.26, 0.11, 1.1]} />
          </mesh>
          {[-1.05, 1.05].map((x) =>
            [-0.5, 0.5].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.38, z]} material={materials.darkTimber} castShadow>
                <boxGeometry args={[0.14, 0.76, 0.14]} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.88, 0]} material={materials.iron}>
            <boxGeometry args={[0.78, 0.04, 0.62]} />
          </mesh>
          <mesh position={[0.82, 0.9, 0.02]} rotation={[0.1, 0.25, 0]} material={materials.brass} castShadow>
            <cylinderGeometry args={[0.045, 0.06, 0.42, 12]} />
          </mesh>
          <mesh position={[-0.74, 0.9, -0.08]} rotation={[0, 0, Math.PI / 2]} material={materials.iron}>
            <torusGeometry args={[0.18, 0.025, 8, 24]} />
          </mesh>
        </group>
        <ArchiveChart position={[-10.65, 2.4, -5.6]} rotationY={Math.PI / 2} texture={chartTexture} />
        <mesh position={[-7.1, 1.0, -5.05]} material={materials.iron} castShadow receiveShadow>
          <cylinderGeometry args={[0.05, 0.07, 1.1, 12]} />
        </mesh>
        <mesh position={[-7.1, 1.56, -5.05]} material={materials.brass} castShadow>
          <cylinderGeometry args={[0.23, 0.23, 0.08, 20]} />
        </mesh>
        <mesh position={[-7.1, 1.7, -5.05]} rotation={[0.1, 0, Math.PI / 2]} material={materials.brass} castShadow>
          <cylinderGeometry args={[0.13, 0.17, 0.74, 16]} />
        </mesh>
        <mesh position={[-7.1, 1.7, -5.44]} material={materials.iron} castShadow>
          <torusGeometry args={[0.18, 0.035, 8, 24]} />
        </mesh>
        <mesh position={[-7.1, 1.7, -5.44]} material={materials.glass}>
          <circleGeometry args={[0.145, 24]} />
        </mesh>
      </group>

      <group name="floor4-observation-records">
        <ArchiveChart position={[0, 2.2, -13.28]} rotationY={0} texture={chartTexture} />
        <group position={[0, 0, -12.0]}>
          <mesh position={[0, 0.82, 0]} rotation={[0, 0, -0.06]} material={materials.timber} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.09, 1.0]} />
          </mesh>
          {[-0.78, 0.78].map((x) =>
            [-0.4, 0.4].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.4, z]} material={materials.darkTimber}>
                <boxGeometry args={[0.1, 0.8, 0.1]} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.87, 0]} rotation={[0, 0, -0.06]}>
            <planeGeometry args={[1.48, 0.84]} />
            <meshBasicMaterial map={chartTexture} toneMapped={false} />
          </mesh>
        </group>
      </group>

      <group name="floor4-attic-storage">
        {[-10.0, -8.3, -6.6].map((x, index) => (
          <group key={x} position={[x, 0, -11.9 + (index % 2) * 0.75]} rotation={[0, index % 2 ? Math.PI / 2 : 0, 0]}>
            <mesh position={[0, 0.38, 0]} material={materials.darkTimber} castShadow receiveShadow>
              <boxGeometry args={[1.05, 0.76, 1.3]} />
            </mesh>
            <mesh position={[0, 0.4, 0.67]} material={materials.timber}>
              <boxGeometry args={[0.95, 0.58, 0.035]} />
            </mesh>
            <mesh position={[0, 0.4, 0.70]} material={materials.iron}>
              <boxGeometry args={[0.68, 0.035, 0.025]} />
            </mesh>
          </group>
        ))}
        <ArchiveFloor4Prop
          path="/objects/archive/old_map_3d_model.glb"
          position={[-8.3, 0, -8.8]}
          height={1.7}
          rotationY={Math.PI / 2}
        />
      </group>

      <group name="floor4-mechanical-bay">
        <mesh position={[8.4, 0.85, -12.2]} material={materials.iron} castShadow receiveShadow>
          <cylinderGeometry args={[0.56, 0.62, 1.6, 28]} />
        </mesh>
        <mesh position={[8.4, 1.68, -12.2]} material={materials.brass} castShadow>
          <cylinderGeometry args={[0.48, 0.5, 0.12, 28]} />
        </mesh>
        <mesh position={[8.4, 1.9, -12.2]} rotation={[Math.PI / 2, 0, 0]} material={materials.iron} castShadow>
          <torusGeometry args={[0.55, 0.055, 8, 36]} />
        </mesh>
        {Array.from({ length: 12 }, (_, index) => {
          const angle = (index / 12) * Math.PI * 2;
          return (
            <mesh
              key={`arr-${index}`}
              position={[8.4 + Math.cos(angle) * 0.55, 1.9 + Math.sin(angle) * 0.55, -12.2]}
              material={materials.brass}
              castShadow
            >
              <boxGeometry args={[0.13, 0.09, 0.1]} />
            </mesh>
          );
        })}
        <mesh position={[8.4, 1.9, -12.2]} rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
          <torusGeometry args={[0.17, 0.022, 8, 24]} />
        </mesh>
        {[0, 1, 2].map((index) => (
          <mesh key={`arr-${index}`} position={[8.4, 1.9, -12.2]} rotation={[0, 0, (index * Math.PI) / 3]} material={materials.brass}>
            <boxGeometry args={[0.95, 0.045, 0.045]} />
          </mesh>
        ))}
        <Floor4RoofHatch iron={materials.iron} brass={materials.brass} />
      </group>

      <group name="floor4-weather-sealed-shutter-control" position={[3.55, 1.65, -1.75]}>
        <mesh material={materials.iron} castShadow>
          <boxGeometry args={[0.36, 0.56, 0.1]} />
        </mesh>
        <mesh position={[0, 0, 0.08]} material={materials.brass} castShadow>
          <torusGeometry args={[0.15, 0.025, 8, 20]} />
        </mesh>
        <mesh position={[0, 0, 0.1]} material={materials.brass}>
          <cylinderGeometry args={[0.035, 0.035, 0.24, 10]} />
        </mesh>
      </group>

      <group name="floor4-architectural-signage">
        <mesh position={[0, 2.55, -0.24]} material={materials.iron} castShadow>
          <boxGeometry args={[1.3, 0.32, 0.055]} />
        </mesh>
        <mesh position={[0, 2.55, -0.205]}>
          <planeGeometry args={[1.15, 0.22]} />
          <meshBasicMaterial color="#d2bd8e" toneMapped={false} />
        </mesh>
        <mesh position={[0, 2.55, -0.19]}>
          <planeGeometry args={[1.1, 0.16]} />
          <meshBasicMaterial map={chartTexture} toneMapped={false} />
        </mesh>
      </group>

      <pointLight
        position={[0, 3.8, OBSERVATORY_CENTER_Z]}
        color="#e5b778"
        intensity={5.8}
        distance={12}
        decay={2}
        castShadow shadow-mapSize={[512, 512]}
      />
      <pointLight
        position={[10.45, 2.65, -5.8]}
        color="#9ab6cf"
        intensity={1.3}
        distance={9.5}
        decay={2}
        castShadow shadow-mapSize={[512, 512]}
      />
      <pointLight
        position={[7.0, 2.5, -5.4]}
        color="#dfb47a"
        intensity={2.2}
        distance={8}
        decay={2}
        castShadow shadow-mapSize={[512, 512]}
      />
      <pointLight
        position={[-7.0, 2.45, -5.2]}
        color="#d5aa70"
        intensity={2.0}
        distance={8}
        decay={2}
        castShadow shadow-mapSize={[512, 512]}
      />
      <pointLight
        position={[0, 2.4, -11.8]}
        color="#d6b17c"
        intensity={2.0}
        distance={7}
        decay={2}
        castShadow shadow-mapSize={[512, 512]}
      />
      <mesh name="floor4-warm-observation-lamp" position={[-2.35, 2.1, -2.8]}>
        <sphereGeometry args={[0.07, 12, 8]} />
        <meshStandardMaterial color="#e7b974" emissive="#d27a2a" emissiveIntensity={1.3} />
      </mesh>
      <mesh name="floor4-office-lamp" position={[7.0, 1.3, -5.1]}>
        <sphereGeometry args={[0.06, 12, 8]} />
        <meshStandardMaterial color="#edc989" emissive="#d08238" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

/**
 * Floor 4 is a real environment, but it is not part of the initial Archive
 * frame. Keep its authored scene dormant until the investigator reaches the
 * upper landing. The old implementation mounted this complete floor at boot,
 * which also loaded every prop, material and local light before it could be
 * seen.
 */
export default function ArchiveFloor4(props: { openDoors: ReadonlySet<string> }) {
  return <ArchiveFloor4Content {...props} />;
}

