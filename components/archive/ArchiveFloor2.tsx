"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getSharedTexture, releaseSharedTexture } from "@/lib/sharedTextureCache";
import { registerShadowLight } from "@/hooks/useShadowOptimization";

import {
  ARCHIVE_FLOOR2_DOORS,
  ARCHIVE_FLOOR2_FRONT_DOORS,
  ARCHIVE_FLOOR2_ORIGIN,
  ARCHIVE_FLOOR2_REAR_DOOR_Z,
  ARCHIVE_FLOOR2_REAR_WALL_Z,
  ARCHIVE_FLOOR2_SHELF_PAIRS,
  ARCHIVE_FLOOR2_SHELF_ROWS,
  ARCHIVE_FLOOR2_SHELF_SEGMENTS,
  ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH,
  ARCHIVE_FLOOR2_WORLD_BOUNDS,
} from "@/lib/archive/archiveFloor2Layout";
import { batchStaticArchiveMeshes } from "./room/ArchiveMaterialBatch";
type InstancedGltfPlacement = { position: readonly [number, number, number]; height: number; rotationY?: number };
import { getCachedGltfBounds } from "./room/ArchiveRoomShared";
import { ArchiveDoubleHungWindow } from "./room/ArchiveWindowAssembly";
import {
  HALLWAY_DOOR_HEIGHT,
  HALLWAY_DOOR_WIDTH,
  InstitutionalHallwayDoor,
} from "./corridor/ArchiveCorridorNetwork";

type Point3 = readonly [number, number, number];

/** Raised storey: the original 3.2 m ceiling clipped the shelving runs and made
 * the repository read as a corridor. Keep below the 4.0 m stairwell storey
 * rise so Floor 2's north wall and lintel never jut into Floor 3's doorway. */
const WALL_HEIGHT = 3.96;
const WALL_THICKNESS = 0.24;
/** Lintels start just above the 2.45 m door leaf and run to the ceiling. */
const DOOR_LINTEL_BOTTOM = HALLWAY_DOOR_HEIGHT + 0.03;
const DOOR_LINTEL_HEIGHT = WALL_HEIGHT - DOOR_LINTEL_BOTTOM;
const DOOR_LINTEL_Y = DOOR_LINTEL_BOTTOM + DOOR_LINTEL_HEIGHT / 2;
const CEILING_BEAM_Y = WALL_HEIGHT - 0.08;
const CEILING_FIXTURE_Y = WALL_HEIGHT - 0.18;
const WORK_LIGHT_Y = WALL_HEIGHT - 0.25;
const POINT_LIGHT_Y = WALL_HEIGHT - 0.48;
const FLOOR2_BOOKSHELF = "/objects/archive/victorian_bookshelf.glb";
const FLOOR2_CABINET = "/objects/archive/victorian_cabinet.glb";
const FLOOR2_DESK = "/objects/archive/victorian_style_tabledesk.glb";
const FLOOR2_DOC_BOX = "/objects/archive/box_for_documents_or_other_papers..glb";
const FLOOR2_DOC_FOLDER = "/objects/archive/free_low_poly_document_file_folder.glb";
const FLOOR2_OLD_BOOKS = "/objects/archive/old_books_props.glb";

const FLOOR2_DESK_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [0, 0, -8.2], height: 1.12, rotationY: Math.PI / 2 },
  { position: [-8.3, 0, -16.25], height: 1.17 },
  { position: [-2.6, 0, -16.55], height: 1.15, rotationY: Math.PI },
  { position: [2.65, 0, -16.1], height: 1.16, rotationY: Math.PI },
  { position: [8.2, 0, -14.85], height: 1.18, rotationY: Math.PI },
  { position: [-7.4, 0, -3.6], height: 1.18, rotationY: Math.PI / 2 },
  { position: [-4.4, 0, -4.4], height: 1.18, rotationY: Math.PI / 2 },
];

const FLOOR2_CABINET_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-10.0, 0, -9.2], height: 2.36 },
  { position: [10.0, 0, -9.2], height: 2.36, rotationY: Math.PI },
  { position: [-2.65, 0, -14.55], height: 2.3, rotationY: Math.PI },
  { position: [4.75, 0, -14.9], height: 2.3, rotationY: Math.PI },
  { position: [10.0, 0, -16.5], height: 2.3, rotationY: Math.PI / 2 },
  { position: [-10.0, 0, -3.5], height: 2.34 },
];

const FLOOR2_DOC_BOX_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-7.55, 0.96, -16.15], height: 0.34 },
  { position: [-1.6, 0, -14.85], height: 0.42 },
  { position: [8.0, 1.18, -14.8], height: 0.36 },
];

const FLOOR2_DOC_FOLDER_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-1.35, 0.96, -16.3], height: 0.28, rotationY: 0.24 },
  { position: [8.85, 1.18, -14.78], height: 0.28, rotationY: -0.18 },
];

const FLOOR2_OLD_BOOKS_PLACEMENTS: readonly InstancedGltfPlacement[] = [
  { position: [-8.35, 1.18, -3.6], height: 0.42 },
  { position: [-4.35, 1.18, -4.3], height: 0.36, rotationY: 0.5 },
];

function createNightWindowTexture(): THREE.CanvasTexture {
  if (typeof document === "undefined") return new THREE.CanvasTexture();
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the Floor 2 night-window texture.");

  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#101c28");
  sky.addColorStop(0.52, "#263848");
  sky.addColorStop(1, "#131d26");
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const skyline = [
    [0, 388, 95, 124], [83, 356, 122, 156], [194, 395, 91, 117],
    [278, 342, 138, 170], [405, 378, 104, 134], [510, 350, 115, 162],
    [618, 386, 150, 126],
  ] as const;
  skyline.forEach(([x, y, width, height], index) => {
    context.fillStyle = index % 2 ? "#111923" : "#18232c";
    context.fillRect(x, y, width, height);
    for (let wx = x + 12; wx < x + width - 8; wx += 22) {
      for (let wy = y + 15; wy < y + height - 12; wy += 27) {
        context.fillStyle = (wx + wy) % 3 === 0 ? "rgba(201, 168, 111, 0.26)" : "rgba(129, 163, 183, 0.16)";
        context.fillRect(wx, wy, 5, 8);
      }
    }
  });

  let seed = 92116;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  context.lineWidth = 1;
  for (let index = 0; index < 460; index += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const length = 7 + random() * 22;
    context.strokeStyle = `rgba(179, 205, 218, ${0.08 + random() * 0.16})`;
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
  if (!context) throw new Error(`Unable to create the ${title} sign texture.`);

  context.fillStyle = "#29251e";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#927341";
  context.lineWidth = 6;
  context.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
  context.fillStyle = "#d5c7a2";
  context.textAlign = "center";
  context.font = "600 38px Georgia, serif";
  context.fillText(title.toUpperCase(), canvas.width / 2, 82);
  context.fillStyle = "#b3a17b";
  context.font = "20px Georgia, serif";
  context.fillText(subtitle.toUpperCase(), canvas.width / 2, 138);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createFloor2Materials(
  signs: Record<string, THREE.CanvasTexture>,
  night: THREE.CanvasTexture,
) {
  const floorOpts = (srgb: boolean) => ({
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeat: [8, 7] as [number, number],
    anisotropy: 8,
    colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
  const wallOpts = (srgb: boolean) => ({
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeat: [5, 2] as [number, number],
    anisotropy: 8,
    colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
  const floorMap = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", floorOpts(true));
  const floorNormal = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", floorOpts(false));
  const floorArm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", floorOpts(false));
  const wallMap = getSharedTexture("/textures/archive/plastered-wall-03/plastered_wall_03_diff_1k.jpg", wallOpts(true));
  const wallNormal = getSharedTexture("/textures/archive/plastered-wall-03/plastered_wall_03_nor_gl_1k.jpg", wallOpts(false));
  const wallArm = getSharedTexture("/textures/archive/plastered-wall-03/plastered_wall_03_arm_1k.jpg", wallOpts(false));

  const floor = new THREE.MeshStandardMaterial({
    color: "#b1a68e",
    map: floorMap,
    normalMap: floorNormal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: floorArm,
    metalnessMap: floorArm,
    roughness: 0.86,
    metalness: 0.04,
  });
  const wall = new THREE.MeshStandardMaterial({
    color: "#b8b19f",
    map: wallMap,
    normalMap: wallNormal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: wallArm,
    metalnessMap: wallArm,
    roughness: 0.93,
    metalness: 0.01,
  });
  const plaster = new THREE.MeshStandardMaterial({
    color: "#9b9485",
    roughness: 0.9,
    metalness: 0.02,
  });
  const ceiling = new THREE.MeshStandardMaterial({
    color: "#403c34",
    roughness: 0.91,
    metalness: 0.06,
  });
  const timber = new THREE.MeshStandardMaterial({
    color: "#453323",
    roughness: 0.75,
    metalness: 0.05,
  });
  const darkTimber = new THREE.MeshStandardMaterial({
    color: "#241a12",
    roughness: 0.86,
    metalness: 0.03,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: "#34383a",
    roughness: 0.63,
    metalness: 0.74,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: "#a17b3d",
    roughness: 0.39,
    metalness: 0.76,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#9eb2bd",
    roughness: 0.24,
    metalness: 0.08,
    transmission: 0,
    ior: 1.5,
    reflectivity: 0.7,
    opacity: 0.76,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const screen = new THREE.MeshStandardMaterial({
    color: "#9abac1",
    emissive: "#477e87",
    emissiveIntensity: 0.8,
    roughness: 0.34,
    metalness: 0.12,
  });
  const lampGlass = new THREE.MeshStandardMaterial({
    color: "#ffe8b7",
    emissive: "#d39442",
    emissiveIntensity: 1.25,
    roughness: 0.31,
  });
  const windowView = new THREE.MeshBasicMaterial({ map: night, toneMapped: false });
  const signMaterials = Object.fromEntries(
    Object.entries(signs).map(([key, map]) => [
      key,
      new THREE.MeshBasicMaterial({ map, toneMapped: false }),
    ]),
  ) as Record<string, THREE.Material>;

  return {
    floor,
    wall,
    plaster,
    ceiling,
    timber,
    darkTimber,
    iron,
    brass,
    glass,
    screen,
    lampGlass,
    windowView,
    signs: signMaterials,
    textures: [floorMap, floorNormal, floorArm, wallMap, wallNormal, wallArm],
    materials: [floor, wall, plaster, ceiling, timber, darkTimber, iron, brass, glass, screen, lampGlass, windowView, ...Object.values(signMaterials)],
  };
}

/** Reuse the authored corridor GLB and its existing interaction/shadow pipeline.
 * Fit the assembly to each existing aperture without changing collision IDs.
 * RoomSign already supplies the floor's signage, so omit the corridor plaque. */
function Floor2Door({
  position,
  rotationY = 0,
  label,
  width = 1.25,
}: {
  position: Point3;
  rotationY?: number;
  label: string;
  interactionId: string;
  open: boolean;
  width?: number;
  height?: number;
  timber: THREE.Material;
  darkTimber: THREE.Material;
  brass: THREE.Material;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group scale={[width / HALLWAY_DOOR_WIDTH, 1, 1]}>
        <InstitutionalHallwayDoor position={[0, 0, 0]} doorKey={label} />
      </group>
    </group>
  );
}

function ArchiveFloor2Asset({
  path,
  position,
  height,
  rotationY = 0,
  castShadow = false,
}: {
  path: string;
  position: Point3;
  height: number;
  rotationY?: number;
  castShadow?: boolean;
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
    <group position={position} rotation={[0, rotationY, 0]}>
      <primitive object={model} />
    </group>
  );
}

interface ShelfPlacement {
  position: Point3;
  rotationY: number;
  height: number;
}

interface InstancedFurnitureBatch {
  mesh: THREE.InstancedMesh;
  matrices: THREE.Matrix4[];
  localBounds: THREE.Sphere;
  visibleIndices: number[];
  scratchVisibleIndices: number[];
}

function InstancedArchiveFurniture({
  path,
  placements,
  castShadow = false,
}: {
  path: string;
  placements: readonly ShelfPlacement[];
  castShadow?: boolean;
}) {
  const { scene } = useGLTF(path);
  const instances = useMemo(() => {
    scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(scene);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const meshes: THREE.Mesh[] = [];
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh && object.geometry) meshes.push(object);
    });

    const result = new THREE.Group();
    result.name = "floor2-instanced-shelving";
    const batches: InstancedFurnitureBatch[] = [];
    const origin = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const normalize = new THREE.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
    for (const source of meshes) {
      const instanced = new THREE.InstancedMesh(source.geometry, source.material, placements.length);
      instanced.name = `floor2-instanced-${source.name || "shelf-part"}`;
      instanced.castShadow = castShadow;
      instanced.receiveShadow = true;
      instanced.frustumCulled = true;
      if (!source.geometry.boundingSphere) source.geometry.computeBoundingSphere();
      const sourceBounds = source.geometry.boundingSphere;
      if (!sourceBounds) continue;
      const matrices: THREE.Matrix4[] = [];
      for (let index = 0; index < placements.length; index += 1) {
        const placement = placements[index];
        origin.set(...placement.position);
        rotation.setFromEuler(new THREE.Euler(0, placement.rotationY, 0));
        const uniformScale = placement.height / Math.max(size.y, 0.001);
        scale.setScalar(uniformScale);
        const matrix = new THREE.Matrix4()
          .compose(origin, rotation, scale)
          .multiply(normalize)
          .multiply(source.matrixWorld);
        instanced.setMatrixAt(index, matrix);
        matrices.push(matrix.clone());
      }
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingBox();
      instanced.computeBoundingSphere();
      result.add(instanced);
      batches.push({
        mesh: instanced,
        matrices,
        localBounds: sourceBounds.clone(),
        visibleIndices: placements.map((_, index) => index),
        scratchVisibleIndices: [],
      });
    }
    return { root: result, batches };
  }, [castShadow, placements, scene]);

  const frustum = useMemo(() => new THREE.Frustum(), []);
  const projectionScreenMatrix = useMemo(() => new THREE.Matrix4(), []);
  const instanceWorldMatrix = useMemo(() => new THREE.Matrix4(), []);
  const instanceMatrix = useMemo(() => new THREE.Matrix4(), []);
  const worldBounds = useMemo(() => new THREE.Sphere(), []);
  const cameraWorldPosition = useMemo(() => new THREE.Vector3(), []);
  const lastCameraPosition = useMemo(() => new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN), []);
  const lastCameraQuaternion = useMemo(() => new THREE.Quaternion(Number.NaN, Number.NaN, Number.NaN, Number.NaN), []);
  const lastCullAt = useRef(-Infinity);

  useFrame(({ camera, clock }) => {
    // Only update Floor 2 instanced shelf culling when near Floor 2 vertically.
    if (camera.position.y > -0.2 || camera.position.y < -4.6) return;
    // The shared Archive visibility controller already updates portal state at
    // a bounded cadence. Keep this instance-level pass on the same cadence and
    // only redo it when the camera actually moved or turned. The old loop did
    // allocations and N sphere transforms on every render tick, even while
    // standing still, which was especially expensive for the repository racks.
    const cameraMoved = lastCameraPosition.distanceToSquared(camera.position) > 0.0064;
    const cameraTurned = lastCameraQuaternion.angleTo(camera.quaternion) > 0.018;
    if (clock.elapsedTime - lastCullAt.current < 0.033 && !cameraMoved && !cameraTurned) return;
    lastCullAt.current = clock.elapsedTime;
    lastCameraPosition.copy(camera.position);
    lastCameraQuaternion.copy(camera.quaternion);
    projectionScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projectionScreenMatrix);
    camera.getWorldPosition(cameraWorldPosition);

    for (const batch of instances.batches) {
      batch.mesh.updateWorldMatrix(true, false);
      const visibleIndices = batch.scratchVisibleIndices;
      visibleIndices.length = 0;
      for (let index = 0; index < batch.matrices.length; index += 1) {
        instanceWorldMatrix.multiplyMatrices(batch.mesh.matrixWorld, batch.matrices[index]);
        worldBounds.copy(batch.localBounds).applyMatrix4(instanceWorldMatrix);
        if (frustum.intersectsSphere(worldBounds) || cameraWorldPosition.distanceToSquared(worldBounds.center) <= 5.5 ** 2) {
          visibleIndices.push(index);
        }
      }

      const unchanged =
        visibleIndices.length === batch.visibleIndices.length &&
        visibleIndices.every((index, offset) => index === batch.visibleIndices[offset]);
      if (unchanged) continue;

      visibleIndices.forEach((sourceIndex, index) => {
        instanceMatrix.copy(batch.matrices[sourceIndex]);
        batch.mesh.setMatrixAt(index, instanceMatrix);
      });
      batch.mesh.count = visibleIndices.length;
      batch.mesh.visible = visibleIndices.length > 0;
      batch.mesh.instanceMatrix.needsUpdate = true;
      // Keep the comparison snapshot separate from the reusable scratch list;
      // otherwise clearing the scratch list would also erase the prior state.
      batch.visibleIndices = visibleIndices.slice();
    }
  });

  return <primitive object={instances.root} />;
}

function RoomSign({
  position,
  rotationY = 0,
  material,
  width = 1.55,
  height = 0.32,
}: {
  position: Point3;
  rotationY?: number;
  material: THREE.Material;
  width?: number;
  height?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={material}>
        <planeGeometry args={[width, height]} />
      </mesh>
      <mesh position={[0, 0, -0.025]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.08, height + 0.08, 0.045]} />
        <meshStandardMaterial color="#332a1c" roughness={0.72} metalness={0.25} />
      </mesh>
    </group>
  );
}

function StorageCart({ position, iron, timber, brass }: {
  position: Point3;
  iron: THREE.Material;
  timber: THREE.Material;
  brass: THREE.Material;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]} material={iron} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.075, 0.52]} />
      </mesh>
      <mesh position={[0, 0.92, 0]} material={iron} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.065, 0.52]} />
      </mesh>
      {[-0.37, 0.37].map((x) =>
        [-0.2, 0.2].map((z) => (
          <group key={`${x}-${z}`}>
            <mesh position={[x, 0.22, z]} material={iron} castShadow>
              <cylinderGeometry args={[0.027, 0.027, 0.44, 8]} />
            </mesh>
            <mesh position={[x, 0.08, z]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
              <torusGeometry args={[0.075, 0.018, 6, 12]} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 0.56, 0]} material={timber}>
        <boxGeometry args={[0.72, 0.2, 0.38]} />
      </mesh>
      <mesh position={[0, 1.06, 0]} material={timber}>
        <boxGeometry args={[0.72, 0.2, 0.38]} />
      </mesh>
      <mesh position={[0, 1.18, 0]} material={brass}>
        <boxGeometry args={[0.58, 0.025, 0.04]} />
      </mesh>
    </group>
  );
}

function WorkLight({ position, materials }: {
  position: Point3;
  materials: ReturnType<typeof createFloor2Materials>;
}) {
  return (
    <group position={position}>
      <mesh material={materials.iron}>
        <boxGeometry args={[1.05, 0.08, 0.24]} />
      </mesh>
      <mesh position={[0, -0.055, 0]} material={materials.lampGlass}>
        <boxGeometry args={[0.88, 0.035, 0.15]} />
      </mesh>
    </group>
  );
}

/** Insulated archival racking: steel uprights, four shelf runs and lidded
 * record boxes, arranged as a walkable run down one side of the store. */
function PreservationRack({ x, materials }: {
  x: number;
  materials: ReturnType<typeof createFloor2Materials>;
}) {
  const shelving = [0.56, 1.28, 2.02, 2.72];
  const uprights = [-1.25, -5.35];
  const bays = [-1.7, -2.7, -3.7, -4.7];
  return (
    <group position={[x, 0, 0]}>
      {shelving.map((y) => (
        <mesh key={`shelf-${y}`} position={[0, y, -3.3]} material={materials.iron} castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.06, 4.16]} />
        </mesh>
      ))}
      {uprights.map((z) => (
        <React.Fragment key={`upright-${z}`}>
          <mesh position={[-0.24, 1.4, z]} material={materials.iron} castShadow>
            <boxGeometry args={[0.06, 2.8, 0.06]} />
          </mesh>
          <mesh position={[0.24, 1.4, z]} material={materials.iron} castShadow>
            <boxGeometry args={[0.06, 2.8, 0.06]} />
          </mesh>
        </React.Fragment>
      ))}
      {bays.map((z, bay) =>
        [0.72, 1.44, 2.18].map((y, level) => (
          <mesh
            key={`box-${z}-${y}`}
            position={[0, y + ((bay + level) % 2) * 0.02, z]}
            material={(bay + level) % 2 ? materials.plaster : materials.timber}
            castShadow
          >
            <boxGeometry args={[0.46, 0.44, 0.92]} />
          </mesh>
        )),
      )}
    </group>
  );
}

/** Environmental console: the store's temperature and humidity controller,
 * mounted beside the door where staff can read it on entry. */
function ClimateConsole({ materials }: {
  materials: ReturnType<typeof createFloor2Materials>;
}) {
  return (
    <group position={[ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH + 0.16, 1.62, -1.4]} rotation={[0, Math.PI / 2, 0]}>
      <mesh material={materials.plaster} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.64, 0.07]} />
      </mesh>
      <mesh position={[0, 0.09, 0.045]} material={materials.darkTimber}>
        <boxGeometry args={[0.62, 0.34, 0.03]} />
      </mesh>
      <mesh position={[0, 0.09, 0.065]} material={materials.screen}>
        <planeGeometry args={[0.52, 0.25]} />
      </mesh>
      {[-0.24, -0.08, 0.08, 0.24].map((x) => (
        <mesh key={`button-${x}`} position={[x, -0.19, 0.05]} material={materials.brass}>
          <cylinderGeometry args={[0.024, 0.024, 0.02, 10]} />
        </mesh>
      ))}
      {[-0.28, 0.28].map((x) => (
        <group key={`dial-${x}`} position={[x, 0.19, 0.05]}>
          <mesh material={materials.brass}>
            <cylinderGeometry args={[0.075, 0.075, 0.025, 16]} />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.iron}>
            <boxGeometry args={[0.012, 0.012, 0.1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Brass hygrothermograph on the store's end wall. */
function Hygrothermograph({ materials }: {
  materials: ReturnType<typeof createFloor2Materials>;
}) {
  return (
    <group position={[5.2, 1.96, -6.24]}>
      <mesh material={materials.plaster} castShadow receiveShadow>
        <boxGeometry args={[0.66, 0.5, 0.06]} />
      </mesh>
      <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
        <cylinderGeometry args={[0.16, 0.16, 0.13, 20]} />
      </mesh>
      <mesh position={[0, 0, 0.115]} material={materials.plaster}>
        <circleGeometry args={[0.14, 20]} />
      </mesh>
      {[-0.035, 0.02].map((x) => (
        <mesh key={`needle-${x}`} position={[x, 0.005, 0.13]} rotation={[0, 0, x * 8]} material={materials.iron}>
          <boxGeometry args={[0.008, 0.11, 0.004]} />
        </mesh>
      ))}
      <mesh position={[0, 0.03, 0.13]} material={materials.brass}>
        <cylinderGeometry args={[0.016, 0.016, 0.008, 10]} />
      </mesh>
    </group>
  );
}

function ArchiveFloor2Content({
  openDoors,
}: {
  openDoors: ReadonlySet<string>;
}) {
  const night = useMemo(() => createNightWindowTexture(), []);
  const signTextures = useMemo(() => {
    const signEntries: [string, string, string][] = [
      ["entrance", "GENERAL ARCHIVES", "Floor 2 · Records & Preservation"],
      ["repository", "CENTRAL REPOSITORY", "Catalogued holdings · Aisles A–F"],
      ["conservation", "DOCUMENT CONSERVATION", "Paper & binding laboratory"],
      ["photographic", "PHOTOGRAPHIC ARCHIVE", "Plate · negative · print"],
      ["microfilm", "MICROFILM DEPARTMENT", "Reader stations · reel index"],
      ["intake", "DOCUMENT INTAKE", "Receiving · sorting · accession"],
      ["research", "RESEARCH OFFICE", "Reference services"],
      ["preservation", "PRESERVATION STORE", "Climate monitored collections"],
      ["aisle-a", "AISLE A", "Maps & field surveys"],
      ["aisle-b", "AISLE B", "Geological records"],
      ["aisle-c", "AISLE C", "Institutional ledgers"],
      ["aisle-d", "AISLE D", "Photographic registers"],
      ["aisle-e", "AISLE E", "Expedition files"],
      ["aisle-f", "AISLE F", "Unclassified holdings"],
    ];
    return Object.fromEntries(
      signEntries.map(([key, title, subtitle]) => [key, createSignTexture(title, subtitle)]),
    );
  }, []);
  const materials = useMemo(
    () => createFloor2Materials(signTextures, night),
    [night, signTextures],
  );
  const shelfPlacements = useMemo(
    () =>
      ARCHIVE_FLOOR2_SHELF_ROWS.flatMap((x) =>
        ARCHIVE_FLOOR2_SHELF_SEGMENTS.map((z) => ({
          position: [x, 0, z] as const,
          rotationY: Math.PI / 2,
          height: 2.6,
        })),
      ),
    [],
  );

  useEffect(
    () => () => {
      night.dispose();
      Object.values(signTextures).forEach((texture) => texture.dispose());
      materials.textures.forEach((texture) => releaseSharedTexture(texture));
      materials.materials.forEach((material) => material.dispose());
    },
    [materials, night, signTextures],
  );

  const frontDoorCenters = ARCHIVE_FLOOR2_FRONT_DOORS;
  const floor2Ref = useRef<THREE.Group>(null);

  useEffect(() => {
    const cleanup: (() => void)[] = [];
    floor2Ref.current?.traverse(object => {
      if (object instanceof THREE.Light && object.castShadow) cleanup.push(registerShadowLight(object, "floor2"));
    });
    return () => cleanup.forEach(dispose => dispose());
  }, []);

  useLayoutEffect(() => {
    const root = floor2Ref.current;
    if (!root) return;
    const shell = root.getObjectByName("archive-floor2-shell-root");
    if (shell instanceof THREE.Group) {
      batchStaticArchiveMeshes(shell, "archive-floor2-shell-batch");
    }
    const partitions = root.getObjectByName("archive-floor2-shell-partitions");
    if (partitions instanceof THREE.Group) {
      batchStaticArchiveMeshes(partitions, "archive-floor2-partitions-batch");
    }
    for (const child of root.children) {
      if (child instanceof THREE.Group && child.userData?.archiveZoneIndependent) {
        batchStaticArchiveMeshes(child, `${child.name}-batch`);
      }
    }
  }, []);

  return (
    <group
      ref={floor2Ref}
      name="archive-floor2-general-archives"
      position={[ARCHIVE_FLOOR2_ORIGIN.x, ARCHIVE_FLOOR2_ORIGIN.elevation, ARCHIVE_FLOOR2_ORIGIN.z]}
    >
      <group name="archive-floor2-shell-root">
        <mesh position={[0, -0.13, -9.6]} material={materials.floor} receiveShadow>
          <boxGeometry args={[22, 0.26, 19.2]} />
        </mesh>
        <mesh position={[0, WALL_HEIGHT - 0.12, -9.6]} material={materials.ceiling} receiveShadow>
          <boxGeometry args={[22, 0.24, 19.2]} />
        </mesh>

        <mesh position={[-10.89, WALL_HEIGHT / 2, -9.6]} material={materials.wall} castShadow receiveShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, 19.2]} />
        </mesh>
        <mesh position={[10.89, WALL_HEIGHT / 2, -9.6]} material={materials.wall} castShadow receiveShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, 19.2]} />
        </mesh>
        <mesh position={[-5.5, WALL_HEIGHT / 2, -16.2]} material={materials.wall} castShadow receiveShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, 6.0]} />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2, -16.2]} material={materials.wall} castShadow receiveShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, 6.0]} />
        </mesh>
        <mesh position={[5.5, WALL_HEIGHT / 2, -16.2]} material={materials.wall} castShadow receiveShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, 6.0]} />
        </mesh>
      </group>
      <group name="archive-floor2-stair-entrance" userData={{ archiveZoneIndependent: true }}>
        <InstitutionalHallwayDoor position={[0, 0, 0]} label={ARCHIVE_FLOOR2_DOORS.entrance} />
        <RoomSign position={[0, 2.72, 0.12]} material={materials.signs.entrance} width={1.65} />
        {[
          [-11, -0.63],
          [0.63, 11],
        ].map(([start, end]) => (
          <mesh key={`north-wall-${start}`} position={[(start + end) / 2, WALL_HEIGHT / 2, -WALL_THICKNESS / 2]} material={materials.wall} castShadow receiveShadow>
            <boxGeometry args={[end - start, WALL_HEIGHT, WALL_THICKNESS]} />
          </mesh>
        ))}
        <mesh position={[0, DOOR_LINTEL_Y, -WALL_THICKNESS / 2]} material={materials.wall} castShadow receiveShadow>
          <boxGeometry args={[1.26, DOOR_LINTEL_HEIGHT, WALL_THICKNESS]} />
        </mesh>
      </group>
      <group name="archive-floor2-shell-partitions">
        {[-ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH].map((x) => (
          <React.Fragment key={`rear-wall-${x}`}>
            <mesh
              position={[x, WALL_HEIGHT / 2, (ARCHIVE_FLOOR2_REAR_WALL_Z + ARCHIVE_FLOOR2_REAR_DOOR_Z - 0.6) / 2]}
              material={materials.wall}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, Math.abs(ARCHIVE_FLOOR2_REAR_DOOR_Z - 0.6 - ARCHIVE_FLOOR2_REAR_WALL_Z)]} />
            </mesh>
            <mesh
              position={[x, WALL_HEIGHT / 2, (ARCHIVE_FLOOR2_REAR_DOOR_Z + 0.6) / 2]}
              material={materials.wall}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, Math.abs(ARCHIVE_FLOOR2_REAR_DOOR_Z + 0.6)]} />
            </mesh>
            <mesh position={[x, DOOR_LINTEL_Y, ARCHIVE_FLOOR2_REAR_DOOR_Z]} material={materials.wall} castShadow receiveShadow>
              <boxGeometry args={[WALL_THICKNESS, DOOR_LINTEL_HEIGHT, 1.2]} />
            </mesh>
          </React.Fragment>
        ))}

        {[
          { z: ARCHIVE_FLOOR2_REAR_WALL_Z, centers: [0], width: 1.6 },
          { z: -13.2, centers: [-7.5, -2.5, 2.5, 7.5], width: 1.3 },
        ].map(({ z, centers, width }) => {
          const openings = centers.map((center) => [center - width / 2, center + width / 2] as const);
          const segments: [number, number][] = [];
          let cursor = -11;
          for (const [start, end] of openings) {
            if (start > cursor) segments.push([cursor, start]);
            cursor = end;
          }
          if (cursor < 11) segments.push([cursor, 11]);
          return (
            <React.Fragment key={`cross-wall-${z}`}>
              {segments.map(([start, end]) => (
                <mesh
                  key={`${start}-${end}`}
                  position={[(start + end) / 2, WALL_HEIGHT / 2, z]}
                  material={materials.wall}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[end - start, WALL_HEIGHT, WALL_THICKNESS]} />
                </mesh>
              ))}
              {centers.map((center) => (
                <mesh
                  key={`lintel-${center}`}
                  position={[center, DOOR_LINTEL_Y, z]}
                  material={materials.wall}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[width, DOOR_LINTEL_HEIGHT, WALL_THICKNESS]} />
                </mesh>
              ))}
            </React.Fragment>
          );
        })}

        {[
          [-11, -9.275],
          [-7.225, -3.775],
          [-1.725, 1.725],
          [3.775, 7.225],
          [9.275, 11],
        ].map(([start, end]) => (
          <mesh key={`south-wall-${start}`} position={[(start + end) / 2, WALL_HEIGHT / 2, -19.08]} material={materials.wall} castShadow receiveShadow>
            <boxGeometry args={[end - start, WALL_HEIGHT, WALL_THICKNESS]} />
          </mesh>
        ))}
        {[-8.25, -2.75, 2.75, 8.25].map((x) => (
          <React.Fragment key={`window-opening-${x}`}>
            <mesh position={[x, 0.48, -19.08]} material={materials.wall} castShadow receiveShadow>
              <boxGeometry args={[2.05, 0.96, WALL_THICKNESS]} />
            </mesh>
            <mesh position={[x, (2.32 + WALL_HEIGHT) / 2, -19.08]} material={materials.wall} castShadow receiveShadow>
              <boxGeometry args={[2.05, WALL_HEIGHT - 2.32, WALL_THICKNESS]} />
            </mesh>
          </React.Fragment>
        ))}

        {[-8.25, -2.75, 2.75, 8.25].map((x) => (
          <group key={`night-window-${x}`} position={[x, 0.96, -19.04]}>
            <mesh position={[0, 0.68, -0.16]} material={materials.windowView}>
              <planeGeometry args={[1.92, 1.32]} />
            </mesh>
            <ArchiveDoubleHungWindow
              position={[0, 0, 0]}
              rotationY={Math.PI}
              width={2.05}
              height={1.36}
            />
          </group>
        ))}

        {[-9.5, -4.75, 0, 4.75, 9.5].map((x) => (
          <mesh key={`ceiling-beam-${x}`} position={[x, CEILING_BEAM_Y, -9.6]} material={materials.darkTimber} castShadow>
            <boxGeometry args={[0.16, 0.16, 19.0]} />
          </mesh>
        ))}
        {[-2.2, -7.2, -12.2, -17.2].map((z) => (
          <mesh key={`transverse-beam-${z}`} position={[0, CEILING_BEAM_Y, z]} material={materials.iron} castShadow>
            <boxGeometry args={[21.7, 0.1, 0.12]} />
          </mesh>
        ))}
        {[-10.1, -6.75, -3.4, 0, 3.4, 6.75, 10.1].map((x) => (
          <React.Fragment key={`wainscot-${x}`}>
            <mesh position={[x, 0.78, -16.2]} material={materials.timber}>
              <boxGeometry args={[0.025, 0.68, 5.85]} />
            </mesh>
            <mesh position={[x, 0.16, -16.2]} material={materials.darkTimber}>
              <boxGeometry args={[0.035, 0.08, 5.95]} />
            </mesh>
          </React.Fragment>
        ))}

        <Floor2Door
          position={[0, 0, ARCHIVE_FLOOR2_REAR_WALL_Z]}
          label={ARCHIVE_FLOOR2_DOORS.repository}
          interactionId={`hallway-door:${ARCHIVE_FLOOR2_DOORS.repository}`}
          open={openDoors.has(ARCHIVE_FLOOR2_DOORS.repository)}
          width={1.6}
          timber={materials.timber}
          darkTimber={materials.darkTimber}
          brass={materials.brass}
        />
        {frontDoorCenters.map((door) => (
          <Floor2Door
            key={door.key}
            position={[door.centerX, 0, -13.2]}
            label={door.key}
            interactionId={`hallway-door:${door.key}`}
            open={openDoors.has(door.key)}
            width={1.3}
            timber={materials.timber}
            darkTimber={materials.darkTimber}
            brass={materials.brass}
          />
        ))}
        <Floor2Door
          position={[-ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, 0, ARCHIVE_FLOOR2_REAR_DOOR_Z]}
          rotationY={Math.PI / 2}
          label={ARCHIVE_FLOOR2_DOORS.research}
          interactionId={`hallway-door:${ARCHIVE_FLOOR2_DOORS.research}`}
          open={openDoors.has(ARCHIVE_FLOOR2_DOORS.research)}
          width={1.2}
          timber={materials.timber}
          darkTimber={materials.darkTimber}
          brass={materials.brass}
        />
        <Floor2Door
          position={[ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, 0, ARCHIVE_FLOOR2_REAR_DOOR_Z]}
          rotationY={Math.PI / 2}
          label={ARCHIVE_FLOOR2_DOORS.preservation}
          interactionId={`hallway-door:${ARCHIVE_FLOOR2_DOORS.preservation}`}
          open={openDoors.has(ARCHIVE_FLOOR2_DOORS.preservation)}
          width={1.2}
          timber={materials.timber}
          darkTimber={materials.darkTimber}
          brass={materials.brass}
        />

        <RoomSign position={[0, 2.66, ARCHIVE_FLOOR2_REAR_WALL_Z + 0.2]} material={materials.signs.repository} width={2.2} />
        {frontDoorCenters.map((door, index) => {
          const signId = ["conservation", "photographic", "microfilm", "intake"][index];
          return (
            <RoomSign
              key={signId}
              position={[door.centerX, 2.65, -12.97]}
              material={materials.signs[signId]}
              width={1.7}
              height={0.28}
            />
          );
        })}
        <RoomSign
          position={[-ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH + 0.17, 2.62, ARCHIVE_FLOOR2_REAR_DOOR_Z]}
          rotationY={Math.PI / 2}
          material={materials.signs.research}
          width={1.5}
          height={0.28}
        />
        <RoomSign
          position={[ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH - 0.17, 2.62, ARCHIVE_FLOOR2_REAR_DOOR_Z]}
          rotationY={-Math.PI / 2}
          material={materials.signs.preservation}
          width={1.55}
          height={0.28}
        />
      </group>

      <group name="archive-floor2-repository-root" userData={{ archiveZoneIndependent: true }}>
        <InstancedArchiveFurniture path={FLOOR2_BOOKSHELF} placements={shelfPlacements} castShadow />
        {ARCHIVE_FLOOR2_SHELF_PAIRS.map((x, index) => (
          <React.Fragment key={`aisle-marker-${x}`}>
            <mesh position={[x, 2.72, ARCHIVE_FLOOR2_REAR_WALL_Z - 0.16]} material={materials.iron} castShadow>
              <boxGeometry args={[0.82, 0.2, 0.05]} />
            </mesh>
            <RoomSign
              position={[x, 2.74, ARCHIVE_FLOOR2_REAR_WALL_Z - 0.12]}
              material={materials.signs[`aisle-${String.fromCharCode(97 + index)}`]}
              width={0.78}
              height={0.16}
            />
          </React.Fragment>
        ))}
        <StorageCart position={[-2.2, 0, -12.25]} iron={materials.iron} timber={materials.timber} brass={materials.brass} />
        <StorageCart position={[2.9, 0, -9.7]} iron={materials.iron} timber={materials.timber} brass={materials.brass} />
        <WorkLight position={[-2.6, WORK_LIGHT_Y, -9.4]} materials={materials} />
        <WorkLight position={[2.6, WORK_LIGHT_Y, -9.4]} materials={materials} />
        <pointLight position={[0, POINT_LIGHT_Y, -9.6]} color="#ead7b2" intensity={12} distance={14} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      {FLOOR2_DESK_PLACEMENTS.map((placement, index) => <ArchiveFloor2Asset key={`desk-${index}`} path={FLOOR2_DESK} {...placement} castShadow />)}
      {FLOOR2_CABINET_PLACEMENTS.map((placement, index) => <ArchiveFloor2Asset key={`cabinet-${index}`} path={FLOOR2_CABINET} {...placement} castShadow />)}
      {FLOOR2_DOC_BOX_PLACEMENTS.map((placement, index) => <ArchiveFloor2Asset key={`doc-box-${index}`} path={FLOOR2_DOC_BOX} {...placement} />)}
      {FLOOR2_DOC_FOLDER_PLACEMENTS.map((placement, index) => <ArchiveFloor2Asset key={`doc-folder-${index}`} path={FLOOR2_DOC_FOLDER} {...placement} />)}
      {FLOOR2_OLD_BOOKS_PLACEMENTS.map((placement, index) => <ArchiveFloor2Asset key={`old-books-${index}`} path={FLOOR2_OLD_BOOKS} {...placement} />)}

      <group name="archive-floor2-conservation-root" userData={{ archiveZoneIndependent: true }}>
        <ArchiveFloor2Asset path="/objects/repository/game_ready_pbr_microscope.glb" position={[-8.9, 0.96, -16.25]} height={0.48} />
        <group position={[-8.15, 0, -14.85]}>
          <mesh position={[0, 1.12, 0]} material={materials.darkTimber} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.12, 0.88]} />
          </mesh>
          {[-0.74, 0.74].map((x) =>
            [-0.32, 0.32].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.56, z]} material={materials.iron}>
                <boxGeometry args={[0.07, 1.08, 0.07]} />
              </mesh>
            )),
          )}
          <mesh position={[0, 1.48, 0]} material={materials.brass}>
            <cylinderGeometry args={[0.055, 0.055, 0.58, 12]} />
          </mesh>
          <mesh position={[0, 1.78, 0]} material={materials.iron}>
            <cylinderGeometry args={[0.16, 0.16, 0.06, 16]} />
          </mesh>
          <mesh position={[0.23, 1.78, 0]} material={materials.brass}>
            <torusGeometry args={[0.17, 0.026, 8, 20]} />
          </mesh>
        </group>
        <ArchiveFloor2Asset path="/objects/archive/victorian_cabinet.glb" position={[-10.0, 0, -14.9]} height={2.28} rotationY={Math.PI / 2} />
        <WorkLight position={[-8.1, WORK_LIGHT_Y, -16.0]} materials={materials} />
        <pointLight position={[-8.25, POINT_LIGHT_Y, -16.0]} color="#f2d5a4" intensity={8} distance={6.5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor2-photographic-root" userData={{ archiveZoneIndependent: true }}>
        <group position={[-2.6, 0.96, -16.45]}>
          <mesh position={[0, 0, 0]} material={materials.darkTimber} castShadow>
            <boxGeometry args={[1.18, 0.12, 0.84]} />
          </mesh>
          <mesh position={[0, 0.075, 0]} material={materials.lampGlass}>
            <boxGeometry args={[1.03, 0.025, 0.68]} />
          </mesh>
          <mesh position={[0, 0.14, 0]} material={materials.glass}>
            <boxGeometry args={[0.94, 0.025, 0.58]} />
          </mesh>
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} position={[x, 0.28, 0]} material={materials.iron}>
              <cylinderGeometry args={[0.035, 0.035, 0.2, 10]} />
            </mesh>
          ))}
          <pointLight color="#dce8df" intensity={2.2} distance={1.8} decay={2} position={[0, 0.4, 0]} />
        </group>
        <WorkLight position={[-2.7, WORK_LIGHT_Y, -16.3]} materials={materials} />
        <pointLight position={[-2.75, POINT_LIGHT_Y, -16.1]} color="#eee0bf" intensity={7} distance={6.5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor2-microfilm-root" userData={{ archiveZoneIndependent: true }}>
        <group position={[2.65, 1.0, -16.05]}>
          <mesh position={[0, 0.04, 0]} material={materials.iron} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.2, 0.62]} />
          </mesh>
          <mesh position={[0, 0.36, -0.1]} rotation={[-0.22, 0, 0]} material={materials.darkTimber} castShadow>
            <boxGeometry args={[0.67, 0.48, 0.08]} />
          </mesh>
          <mesh position={[0, 0.36, -0.052]} rotation={[-0.22, 0, 0]} material={materials.screen}>
            <planeGeometry args={[0.52, 0.33]} />
          </mesh>
          {[-0.38, 0.38].map((x) => (
            <group key={x} position={[x, 0.22, 0.2]}>
              <mesh material={materials.iron}>
                <cylinderGeometry args={[0.08, 0.08, 0.06, 18]} />
              </mesh>
              <mesh position={[0, 0, 0.04]} material={materials.brass}>
                <torusGeometry args={[0.18, 0.025, 8, 24]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.58, 0.24]} rotation={[0.12, 0, 0]} material={materials.iron}>
            <cylinderGeometry args={[0.045, 0.045, 0.42, 12]} />
          </mesh>
        </group>
        <WorkLight position={[2.65, WORK_LIGHT_Y, -16.15]} materials={materials} />
        <pointLight position={[2.6, POINT_LIGHT_Y, -16.0]} color="#ead6ad" intensity={7} distance={6.5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor2-intake-root" userData={{ archiveZoneIndependent: true }}>
        <StorageCart position={[7.1, 0, -16.65]} iron={materials.iron} timber={materials.timber} brass={materials.brass} />
        <StorageCart position={[9.45, 0, -14.6]} iron={materials.iron} timber={materials.timber} brass={materials.brass} />
        <WorkLight position={[8.1, WORK_LIGHT_Y, -15.1]} materials={materials} />
        <pointLight position={[8.15, POINT_LIGHT_Y, -16.0]} color="#ead6ad" intensity={7} distance={6.5} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor2-research-root" userData={{ archiveZoneIndependent: true }}>
        <ArchiveFloor2Asset path="/objects/archive/antique_leather_book_aged_low-poly.glb" position={[-7.35, 1.18, -3.5]} height={0.28} />
        <group position={[-8.9, 0, -1.6]}>
          <mesh position={[0, 0.9, 0]} material={materials.darkTimber} castShadow receiveShadow>
            <boxGeometry args={[1.9, 0.08, 0.92]} />
          </mesh>
          {[-0.8, 0.8].map((x) =>
            [-0.35, 0.35].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.44, z]} material={materials.iron}>
                <boxGeometry args={[0.07, 0.84, 0.07]} />
              </mesh>
            )),
          )}
          <mesh position={[0.25, 0.96, 0.05]} rotation={[0, 0.3, 0]} material={materials.plaster} castShadow>
            <boxGeometry args={[0.6, 0.03, 0.5]} />
          </mesh>
        </group>
        <WorkLight position={[-7.4, WORK_LIGHT_Y, -3.6]} materials={materials} />
        <pointLight position={[-7.4, POINT_LIGHT_Y, -2.4]} color="#ecd6aa" intensity={7} distance={7} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor2-preservation-root" userData={{ archiveZoneIndependent: true }}>
        {[4.2, 8.6].map((x) => (
          <PreservationRack key={`preservation-rack-${x}`} x={x} materials={materials} />
        ))}

        {/* Air-handling trunk along the ceiling with supply grilles. */}
        <mesh position={[6.6, WALL_HEIGHT - 0.36, -3.3]} material={materials.iron} castShadow receiveShadow>
          <boxGeometry args={[7.4, 0.36, 0.62]} />
        </mesh>
        {[4.6, 6.6, 8.6].map((x) => (
          <mesh key={`duct-grille-${x}`} position={[x, WALL_HEIGHT - 0.57, -3.3]} material={materials.darkTimber}>
            <boxGeometry args={[0.96, 0.05, 0.5]} />
          </mesh>
        ))}
        <mesh position={[5.2, WALL_HEIGHT - 0.75, -3.3]} material={materials.iron}>
          <cylinderGeometry args={[0.07, 0.07, 1.0, 10]} />
        </mesh>

        {/* Wall-mounted air handler against the end wall. */}
        <mesh position={[9.4, 0.82, -6.02]} material={materials.plaster} castShadow receiveShadow>
          <boxGeometry args={[1.16, 1.62, 0.5]} />
        </mesh>
        <mesh position={[9.4, 0.9, -5.75]} material={materials.darkTimber}>
          <boxGeometry args={[0.94, 1.1, 0.05]} />
        </mesh>
        {[0.55, 0.9, 1.25].map((y) => (
          <mesh key={`handler-grille-${y}`} position={[9.4, y, -5.72]} material={materials.iron}>
            <boxGeometry args={[0.86, 0.05, 0.03]} />
          </mesh>
        ))}
        <mesh position={[9.4, 1.98, -6.02]} material={materials.brass}>
          <cylinderGeometry args={[0.09, 0.09, 0.16, 14]} />
        </mesh>

        <ClimateConsole materials={materials} />
        <Hygrothermograph materials={materials} />
        <pointLight position={[7.2, POINT_LIGHT_Y, -3.1]} color="#dfd5bb" intensity={7} distance={7} decay={2} castShadow shadow-mapSize={[512, 512]} />
      </group>

      <group name="archive-floor2-structural-lights">
        {[-8.1, -3.2, 2.0, 7.6].map((z) => (
          <React.Fragment key={`main-light-${z}`}>
            {[-7.8, 0, 7.8].map((x) => (
              <group key={`fixture-${x}-${z}`} position={[x, CEILING_FIXTURE_Y, z]}>
                <mesh material={materials.iron}>
                  <boxGeometry args={[1.2, 0.09, 0.28]} />
                </mesh>
                <mesh position={[0, -0.06, 0]} material={materials.lampGlass}>
                  <boxGeometry args={[1.02, 0.035, 0.18]} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        ))}
      </group>
    </group>
  );
}

export default function ArchiveFloor2({ openDoors }: { openDoors: ReadonlySet<string> }) {
  return (
    <group name="archive-floor2-activated-content">
      <ArchiveFloor2Content openDoors={openDoors} />
    </group>
  );
}
