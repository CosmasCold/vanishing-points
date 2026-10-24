"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import {
  applyArchivalPaperShader,
  archivePaperDraftUniforms,
} from "../shaders/archiveMaterialEnhancer";
import {
  ROOM_FLOOR_Y,
  ROOM_WIDTH,
  ROOM_HEIGHT,
  BACK_WALL_Z,
  FRONT_WALL_Z,
  ROOM_DEPTH,
  SIDE_WALL_X,
  DOOR_OPENING_WIDTH,
  DOOR_OPENING_HEIGHT,
  DOOR_OPENING_CENTER_X,
  WINDOW_CENTER_X,
  WINDOW_WIDTH,
  WINDOW_HEIGHT,
  WINDOW_CENTER_Y,
  WINDOW_DEPTH,
  WINDOW_INNER_WIDTH,
  WINDOW_INNER_HEIGHT,
  REPOSITORY_SEAM_OVERLAP,
  REPOSITORY_WALL_TOP,
  optimizeArchivalMaterial,
  applyArchiveUvTransform,
  ArchiveFloorAgingOverlay,
} from "./ArchiveRoomShared";
import {
  DeskPropAsset,
  ArchiveDeskDressingAsset,
  getDeskDressingTemplate,
} from "./ArchiveCarrelZone";
import { ArchivalCeilingSpotLight } from "./ArchiveRepositoryZone";
import {
  WindowAsset,
  WindowBackdrop,
  WindowExteriorBlackSurround,
  WindowExteriorBottomFog,
  WindowExteriorMovement,
} from "./ArchiveWindowAssembly";

const ROOM_CENTER_Z = (FRONT_WALL_Z + BACK_WALL_Z) / 2;
const CROWN_MOULDING_MODEL_PATH = "/objects/archive/fancy_crown_moulding.glb";
const CORNICE_WOOD_DIFFUSE_PATH =
  "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg";
const CORNICE_WOOD_NORMAL_PATH =
  "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg";

useGLTF.preload(CROWN_MOULDING_MODEL_PATH);
useGLTF.preload("/objects/archive/late_1800s_ceiling_lamps_type_a.glb");
useGLTF.preload("/objects/archive/door_wooden_old_-9mb.glb");
useGLTF.preload("/objects/archive/victorian_bookshelf.glb");
useGLTF.preload("/objects/archive/victorian_cabinet.glb");
useGLTF.preload("/objects/archive/corner_cupboard.glb");
useGLTF.preload("/objects/archive/antique_wall_light.glb");
useGLTF.preload("/objects/archive/wall_lamp_light.glb");
useGLTF.preload("/objects/archive/wall_lamp.glb");
useGLTF.preload("/objects/archive/box_for_documents_or_other_papers..glb");

/* ============================================================
   BOOKSHELF ASSET
   ============================================================ */
export function BookshelfAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_bookshelf.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      mesh.material = Array.isArray(child.material)
        ? child.material.map((m) => m.clone())
        : child.material.clone();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (m.map) {
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.anisotropy = 16;
          }
          if (m.normalMap) m.normalMap.anisotropy = 16;
          if (m.roughnessMap) m.roughnessMap.anisotropy = 16;
          if (m.metalnessMap) m.metalnessMap.anisotropy = 16;
        }
      });
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    flattened.rotation.set(0, -Math.PI / 2, 0);
    flattened.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetWidth = 3.0;
    const targetHeight = 3.05;
    const targetDepth = 0.38;

    flattened.scale.set(
      size.x > 0.0001 ? targetWidth / size.x : 1,
      size.y > 0.0001 ? targetHeight / size.y : 1,
      size.z > 0.0001 ? targetDepth / size.z : 1,
    );
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group position={[-2.05, ROOM_FLOOR_Y, -1.35]}>
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   CORNICE ASSET
   ============================================================ */
export function CorniceAsset() {
  const { scene: crownScene } = useGLTF(CROWN_MOULDING_MODEL_PATH);

  const crownModule = useMemo(() => {
    const woodDiffuse = getSharedTexture(CORNICE_WOOD_DIFFUSE_PATH, {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [3.0, 1.2],
      anisotropy: 8,
    });
    const woodNormal = getSharedTexture(CORNICE_WOOD_NORMAL_PATH, {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      repeat: [3.0, 1.2],
      anisotropy: 8,
    });
    const woodArm = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [3.0, 1.2],
        anisotropy: 8,
      },
    );

    crownScene.updateMatrixWorld(true);
    const object = new THREE.Group();

    crownScene.traverse((child: THREE.Object3D) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.updateWorldMatrix(true, false);

      const geometry = child.geometry.clone();
      geometry.applyMatrix4(child.matrixWorld);
      geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      const fittedMaterials = materials.map((material) => {
        const clone = material.clone() as THREE.MeshStandardMaterial;
        clone.map = woodDiffuse;
        clone.normalMap = woodNormal;
        clone.roughnessMap = woodArm;
        clone.metalnessMap = null;
        clone.color.setRGB(0.78, 0.55, 0.36);
        clone.roughness = 0.72;
        clone.metalness = 0.0;
        clone.emissive.setRGB(0, 0, 0);
        clone.emissiveIntensity = 0;
        clone.normalScale.set(0.58, 0.58);
        return clone;
      });

      const mesh = new THREE.Mesh(
        geometry,
        fittedMaterials.length === 1 ? fittedMaterials[0] : fittedMaterials,
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      object.add(mesh);
    });

    object.updateMatrixWorld(true);
    let bounds = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetLength = 1.05;
    const targetHeight = 0.24;
    const targetDepth = 0.2;

    object.scale.set(
      size.x > 0.0001 ? targetLength / size.x : 1,
      size.y > 0.0001 ? targetHeight / size.y : 1,
      size.z > 0.0001 ? targetDepth / size.z : 1,
    );
    object.updateMatrixWorld(true);

    bounds = new THREE.Box3().setFromObject(object);
    const center = new THREE.Vector3();
    bounds.getCenter(center);
    object.position.set(-center.x, -bounds.min.y, -bounds.min.z);
    object.updateMatrixWorld(true);
    return object;
  }, [crownScene]);

  const crownY = ROOM_HEIGHT - 0.24;
  const wallInset = 0.09;

  const mergedCrown = useMemo(() => {
    const subMeshes: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }[] = [];
    crownModule.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        subMeshes.push({
          geometry: child.geometry.clone().applyMatrix4(child.matrix),
          material: child.material,
        });
      }
    });
    if (subMeshes.length === 0) return null;

    const moduleLength = 1.05;
    const length = ROOM_DEPTH + 0.18;
    const count = Math.max(1, Math.ceil(length / moduleLength));
    const spacing = length / count;

    const runConfigs = [
      { pos: [-SIDE_WALL_X + wallInset, crownY, ROOM_CENTER_Z] as [number, number, number], rotY: Math.PI / 2 },
      { pos: [SIDE_WALL_X - wallInset, crownY, ROOM_CENTER_Z] as [number, number, number], rotY: -Math.PI / 2 },
    ];

    const group = new THREE.Group();

    subMeshes.forEach(({ geometry, material }) => {
      const geos: THREE.BufferGeometry[] = [];
      runConfigs.forEach(({ pos, rotY }) => {
        const runMat = new THREE.Matrix4().makeRotationY(rotY).setPosition(...pos);
        for (let i = 0; i < count; i += 1) {
          const pieceMat = runMat.clone().multiply(
            new THREE.Matrix4().setPosition(-length / 2 + spacing * (i + 0.5), 0, 0)
          );
          geos.push(geometry.clone().applyMatrix4(pieceMat));
        }
      });
      const mergedGeo = mergeGeometries(geos, false);
      if (mergedGeo) {
        const mesh = new THREE.Mesh(mergedGeo, material);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    });

    return group;
  }, [crownModule, crownY, wallInset]);

  if (!mergedCrown) return null;

  return <primitive object={mergedCrown} />;
}

/* ============================================================
   CEILING LIGHT ASSET
   ============================================================ */
export function CeilingLightAsset() {
  const { scene } = useGLTF("/objects/archive/late_1800s_ceiling_lamps_type_a.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.name !== "Object_4") return;
      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.78;
    if (size.y > 0.0001) {
      flattened.scale.setScalar(targetHeight / size.y);
    }

    flattened.updateMatrixWorld(true);
    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.max.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);

    const root = new THREE.Group();
    root.name = "Carrel7B_CeilingFixture_Root";

    const rosetteGroup = new THREE.Group();
    rosetteGroup.name = "Carrel7B_CanopyRosette";

    const plateGeo = new THREE.CylinderGeometry(0.082, 0.090, 0.020, 24);
    const plateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#2a2622"),
      roughness: 0.55,
      metalness: 0.82,
      side: THREE.DoubleSide,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, -0.010, 0);
    plate.castShadow = false;
    plate.receiveShadow = false;
    rosetteGroup.add(plate);

    const bushingGeo = new THREE.CylinderGeometry(0.016, 0.020, 0.024, 16);
    const bushing = new THREE.Mesh(bushingGeo, plateMat);
    bushing.position.set(0, -0.022, 0);
    bushing.castShadow = false;
    bushing.receiveShadow = false;
    rosetteGroup.add(bushing);

    const upperSleeveGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.060, 16);
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#181614"),
      roughness: 0.75,
      metalness: 0.25,
    });
    const upperSleeve = new THREE.Mesh(upperSleeveGeo, sleeveMat);
    upperSleeve.position.set(0, -0.035, 0);
    rosetteGroup.add(upperSleeve);

    const cordGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.280, 16);
    const cordMat = new THREE.MeshStandardMaterial({
      name: "Carrel7B_BraidedCord",
      color: new THREE.Color("#181614"),
      roughness: 0.82,
      metalness: 0.18,
    });
    const cordMesh = new THREE.Mesh(cordGeo, cordMat);
    cordMesh.position.set(0, -0.270, 0);
    cordMesh.castShadow = true;
    cordMesh.receiveShadow = true;
    rosetteGroup.add(cordMesh);

    const upperClampGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.018, 16);
    const upperClamp = new THREE.Mesh(upperClampGeo, plateMat);
    upperClamp.position.set(0, -0.165, 0);
    upperClamp.castShadow = true;
    rosetteGroup.add(upperClamp);

    const lowerClampGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.020, 16);
    const lowerClamp = new THREE.Mesh(lowerClampGeo, plateMat);
    lowerClamp.position.set(0, -0.370, 0);
    lowerClamp.castShadow = true;
    rosetteGroup.add(lowerClamp);

    root.add(flattened);
    root.add(rosetteGroup);
    return root;
  }, [scene]);

  const fixtureGroupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!fixtureGroupRef.current) return;
    const t = state.clock.getElapsedTime();
    fixtureGroupRef.current.rotation.z = 0.003 * Math.sin(t * 1.4);
    fixtureGroupRef.current.rotation.x = 0.002 * Math.cos(t * 1.1);
  });

  return (
    <group
      ref={fixtureGroupRef}
      position={[0.0, ROOM_HEIGHT, 0.65]}
      name="archive-ceiling-fixture-practical"
    >
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   REAR DOOR ASSET
   ============================================================ */
export function RearDoorAsset({ doorOpen: propDoorOpen }: { doorOpen?: boolean } = {}) {
  const { scene } = useGLTF("/objects/archive/door_wooden_old_-9mb.glb");
  const [internalDoorOpen, setInternalDoorOpen] = useState(false);
  const doorLeafRef = useRef<THREE.Object3D | null>(null);

  const doorOpen = propDoorOpen !== undefined ? propDoorOpen : internalDoorOpen;

  useEffect(() => {
    const toggle = () => setInternalDoorOpen((open) => !open);
    window.addEventListener("archive:toggle-door", toggle);
    return () => window.removeEventListener("archive:toggle-door", toggle);
  }, []);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const source = scene.getObjectByName("01");
    if (!source) {
      throw new Error(
        'door_wooden_old_-9mb.glb is missing the expected "01" door assembly.',
      );
    }

    const obj = source.clone(true);
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.visible = true;
    });

    obj.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = DOOR_OPENING_HEIGHT;
    if (size.y > 0.0001) {
      obj.scale.setScalar(targetHeight / size.y);
    }

    obj.updateMatrixWorld(true);
    const fittedBounds = new THREE.Box3().setFromObject(obj);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    obj.position.x -= fittedCenter.x;
    obj.position.y -= fittedBounds.min.y;
    obj.position.z -= fittedCenter.z;
    obj.updateMatrixWorld(true);

    const doorLeaf = obj.getObjectByName("door");
    if (!doorLeaf) {
      throw new Error(
        'door_wooden_old_-9mb.glb is missing the expected "door" hinge child.',
      );
    }
    return obj;
  }, [scene]);

  useEffect(() => {
    doorLeafRef.current = object.getObjectByName("door") ?? null;
    return () => {
      doorLeafRef.current = null;
    };
  }, [object]);

  useFrame((_, delta) => {
    const targetLeaf = doorLeafRef.current;
    if (!targetLeaf) return;

    const target = doorOpen ? -Math.PI * 0.48 : 0;
    const blend = 1 - Math.exp(-2.2 * delta);
    targetLeaf.rotation.y = THREE.MathUtils.lerp(
      targetLeaf.rotation.y,
      target,
      blend,
    );
  });

  return (
    <group
      position={[DOOR_OPENING_CENTER_X, ROOM_FLOOR_Y, FRONT_WALL_Z]}
      userData={{ interactable: "archive-door" }}
    >
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   CURIO CABINET ASSET
   ============================================================ */
export function CurioCabinetAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);
  const [open, setOpen] = useState(false);
  const leftDoorRef = useRef<THREE.Object3D | null>(null);
  const rightDoorRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];

      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(material, {
            roughness: 0.52,
            metalness: 0.0,
            normalScale: 0.85,
            anisotropy: 8,
          });
        }
        if (material.name === "lambert8" && "color" in material) {
          material.color.setHSL(0.075, 0.22, 0.24);
          if ("roughness" in material) {
            material.roughness = 0.82;
          }
        }
        if (material.name === "CPB0003_Textures" && "color" in material) {
          material.color.setRGB(0.3, 0.2, 0.17);
          if ("roughness" in material) {
            material.roughness = 0.8;
          }
        }
      });

      const isLeftDoor =
        mesh.name.startsWith("Cube.019") ||
        mesh.name.startsWith("Cube.019_cabinet_0");
      const isRightDoor =
        mesh.name.startsWith("Cube.005") ||
        mesh.name.startsWith("Cube.005_cabinet_0");

      if (isLeftDoor || isRightDoor) {
        const originalMatrix = mesh.matrix.clone();
        const geometryBounds = new THREE.Box3().setFromBufferAttribute(
          mesh.geometry.attributes.position as THREE.BufferAttribute,
        );
        geometryBounds.applyMatrix4(originalMatrix);

        const hingeX = isLeftDoor
          ? geometryBounds.max.x
          : geometryBounds.min.x;
        const hinge = new THREE.Vector3(
          hingeX,
          (geometryBounds.min.y + geometryBounds.max.y) * 0.5,
          (geometryBounds.min.z + geometryBounds.max.z) * 0.5,
        );

        const pivot = new THREE.Group();
        pivot.name = isLeftDoor
          ? "curio-left-door-pivot"
          : "curio-right-door-pivot";
        pivot.position.copy(hinge);

        const inversePivot = new THREE.Matrix4().makeTranslation(
          -hinge.x,
          -hinge.y,
          -hinge.z,
        );
        mesh.matrix.copy(inversePivot.multiply(originalMatrix));

        pivot.add(mesh);
        flattened.add(pivot);
        return;
      }

      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    return flattened;
  }, [scene, targetHeight]);

  useEffect(() => {
    leftDoorRef.current = object.getObjectByName("curio-left-door-pivot") ?? null;
    rightDoorRef.current = object.getObjectByName("curio-right-door-pivot") ?? null;
  }, [object]);

  useFrame((_, delta) => {
    const targetLeft = open ? -Math.PI * 0.58 : 0;
    const targetRight = open ? Math.PI * 0.58 : 0;

    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;

    if (leftDoor) {
      leftDoor.rotation.y = THREE.MathUtils.damp(
        leftDoor.rotation.y,
        targetLeft,
        6,
        delta,
      );
    }
    if (rightDoor) {
      rightDoor.rotation.y = THREE.MathUtils.damp(
        rightDoor.rotation.y,
        targetRight,
        6,
        delta,
      );
    }
  });

  const toggleDoors = () => setOpen((value) => !value);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
      <mesh
        position={[0, 1.075, 0.31]}
        onClick={toggleDoors}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[1.76, 2.22, 0.04]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
    </group>
  );
}

/* ============================================================
   CORNER CUPBOARD ASSET
   ============================================================ */
export function CornerCupboardAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);
  const [open, setOpen] = useState(false);
  const doorRef = useRef<THREE.Object3D | null>(null);
  const windowMeshRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.material = Array.isArray(child.material)
        ? child.material.map((mat) => mat.clone())
        : child.material.clone();

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        if (material.name === "CPB0003_Textures" && "color" in material) {
          material.color.setRGB(0.20, 0.12, 0.075);
          if ("roughness" in material) {
            material.roughness = 0.88;
          }
          if ("emissive" in material && material.emissive instanceof THREE.Color) {
            material.emissive.setRGB(0, 0, 0);
            if ("emissiveIntensity" in material) material.emissiveIntensity = 0;
          }
        }
      });
    });

    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    root.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    return root;
  }, [scene, targetHeight]);

  useEffect(() => {
    doorRef.current = object.getObjectByName("#CPB0003_Door") ?? null;
    windowMeshRef.current = object.getObjectByName("#CPB0003_Door_Window") ?? null;
  }, [object]);

  useFrame((_, delta) => {
    const door = doorRef.current;
    const windowMesh = windowMeshRef.current;
    const target = open ? Math.PI * 0.62 : 0;

    if (door) {
      door.rotation.z = THREE.MathUtils.damp(door.rotation.z, target, 7, delta);
    }
    if (windowMesh) {
      windowMesh.rotation.z = THREE.MathUtils.damp(
        windowMesh.rotation.z,
        target,
        7,
        delta,
      );
    }
  });

  const toggleDoor = () => setOpen((value) => !value);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
      <mesh
        position={[-0.22, 1.12, 0.34]}
        onClick={toggleDoor}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[0.42, 1.6, 0.06]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
      <mesh
        position={[0.22, 1.12, 0.34]}
        onClick={toggleDoor}
        visible
        renderOrder={100}
      >
        <boxGeometry args={[0.42, 1.6, 0.06]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
    </group>
  );
}

/* ============================================================
   ARCHIVE WALL LAMP ASSET
   ============================================================ */
export function ArchiveWallLampAsset({
  path,
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = false;
      child.material = Array.isArray(child.material)
        ? child.material.map((mat) => mat.clone())
        : child.material.clone();
    });

    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    root.position.set(
      -fittedCenter.x,
      -fittedCenter.y,
      -fittedCenter.z,
    );
    root.updateMatrixWorld(true);
    return root;
  }, [scene, targetHeight]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   ARCHIVE WALL LAMP LIGHT (ABOVE PAINTING)
   ============================================================ */
export function ArchiveWallLampLight({
  position,
}: {
  position: [number, number, number];
}) {
  const { scene } = useGLTF("/objects/archive/wall_lamp_light.glb");

  const lamp = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = true;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((mat) => mat.clone());
      } else {
        child.material = child.material.clone();
      }
    });
    return root;
  }, [scene]);

  return (
    <group
      name="archive-painting-wall-lamp"
      position={position}
      rotation={[0, Math.PI / 2, 0]}
    >
      <primitive object={lamp} scale={0.55} position={[0, 0, 0.055]} />
      <pointLight
        position={[0.09, -0.22, 0.075]}
        intensity={0.76}
        distance={2.8}
        decay={2}
        color="#fae7b8"
        castShadow={false}
      />
    </group>
  );
}

/* ============================================================
   WORLD MAP WALL ASSET
   ============================================================ */
export function WorldMapWallAsset() {
  const mapTexture = useMemo(() => {
    return getSharedTexture("/images/archive/maps/archive-field-atlas.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 2048,
    });
  }, []);


  const astroTexture = useMemo(() => {
    return getSharedTexture("/objects/archive/astro.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 1024,
    });
  }, []);

  const astroMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: astroTexture,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0,
      side: THREE.FrontSide,
    });
    applyArchivalPaperShader(mat);
    return mat;
  }, [astroTexture]);

  const botanyTexture = useMemo(() => {
    return getSharedTexture("/objects/archive/botany.png", {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy: 4,
      maxDimension: 1024,
    });
  }, []);

  const botanyMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: botanyTexture,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0,
      side: THREE.FrontSide,
    });
    applyArchivalPaperShader(mat);
    return mat;
  }, [botanyTexture]);

  const mapMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: mapTexture,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    // Ensure correct encoding and update flag for texture
    if (mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.map.needsUpdate = true;
    }

    // Disabled archival paper shader for map to preserve texture visibility
    // applyArchivalPaperShader(mat);
    return mat;
  }, [mapTexture]);

  const backingMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x17130f,
        roughness: 0.96,
        metalness: 0,
      }),
    [],
  );

  const frameWoodTexture = useMemo(() => {
    return getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [2.8, 1.0],
        anisotropy: 4,
      },
    );
  }, []);

  const frameWoodNormal = useMemo(() => {
    return getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg",
      {
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [2.8, 1.0],
        anisotropy: 4,
      },
    );
  }, []);

  const frameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: frameWoodTexture,
        normalMap: frameWoodNormal,
        color: new THREE.Color(1.58, 1.18, 0.88),
        roughness: 0.5,
        emissive: new THREE.Color(0.03, 0.014, 0.006),
        emissiveIntensity: 0.08,
        metalness: 0.0,
        normalScale: new THREE.Vector2(0.55, 0.55),
      }),
    [frameWoodTexture, frameWoodNormal],
  );

  const frameLipMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: frameWoodTexture,
        normalMap: frameWoodNormal,
        color: new THREE.Color(1.18, 0.82, 0.56),
        roughness: 0.52,
        emissive: new THREE.Color(0.018, 0.008, 0.003),
        emissiveIntensity: 0.05,
        metalness: 0.0,
        normalScale: new THREE.Vector2(0.4, 0.4),
      }),
    [frameWoodTexture, frameWoodNormal],
  );

  const brassMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x8a6a38,
        roughness: 0.48,
        metalness: 0.62,
      }),
    [],
  );

  const paperMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xb9ab8e,
        roughness: 0.97,
        metalness: 0,
      }),
    [],
  );

  const inkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x393128,
        roughness: 0.98,
        metalness: 0,
      }),
    [],
  );

  const { scene: mapLightScene } = useGLTF(
    "/objects/archive/wall_lamp_light.glb",
  );

  const mapLight = useMemo(() => {
    const root = mapLightScene.clone(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = false;
      child.receiveShadow = true;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((mat) => mat.clone());
      } else {
        child.material = child.material.clone();
      }
    });
    return root;
  }, [mapLightScene]);

  useEffect(() => {
    return () => {
      mapMaterial.dispose();
      astroMaterial.dispose();
      botanyMaterial.dispose();
      backingMaterial.dispose();
      frameMaterial.dispose();
      frameLipMaterial.dispose();
      brassMaterial.dispose();
      paperMaterial.dispose();
      inkMaterial.dispose();
    };
  }, [
    mapMaterial,
    astroMaterial,
    botanyMaterial,
    backingMaterial,
    frameMaterial,
    frameLipMaterial,
    brassMaterial,
    paperMaterial,
    inkMaterial,
  ]);

  const mapWidth = 2.9;
  const mapHeight = mapWidth * (1024 / 1536);
  const frameWidth = 0.075;
  const outerWidth = mapWidth + frameWidth * 2;
  const outerHeight = mapHeight + frameWidth * 2;

  return (
    <group
      position={[3.3, 1.85, 2.05]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      <mesh position={[0, 0, -0.014]} material={backingMaterial}>
        <boxGeometry args={[outerWidth + 0.035, outerHeight + 0.035, 0.028]} />
      </mesh>

      {(() => {
        const outerFrameWidth = outerWidth;
        const outerFrameHeight = outerHeight;
        const innerFrameWidth = mapWidth - 0.018;
        const innerFrameHeight = mapHeight - 0.018;

        const shape = new THREE.Shape();
        shape.moveTo(-outerFrameWidth / 2, -outerFrameHeight / 2);
        shape.lineTo(outerFrameWidth / 2, -outerFrameHeight / 2);
        shape.lineTo(outerFrameWidth / 2, outerFrameHeight / 2);
        shape.lineTo(-outerFrameWidth / 2, outerFrameHeight / 2);
        shape.closePath();

        const hole = new THREE.Path();
        hole.moveTo(-innerFrameWidth / 2, -innerFrameHeight / 2);
        hole.lineTo(innerFrameWidth / 2, -innerFrameHeight / 2);
        hole.lineTo(innerFrameWidth / 2, innerFrameHeight / 2);
        hole.lineTo(-innerFrameWidth / 2, innerFrameHeight / 2);
        hole.closePath();
        shape.holes = [hole];

        return (
          <mesh material={frameMaterial} position={[0, 0, 0.014]} castShadow receiveShadow>
            <shapeGeometry args={[shape]} />
          </mesh>
        );
      })()}

      <mesh material={frameLipMaterial} position={[0, 0, 0.02]}>
        <boxGeometry args={[outerWidth - 0.02, outerHeight - 0.02, 0.008]} />
      </mesh>

      <mesh material={mapMaterial} position={[0, 0, 0.022]} receiveShadow renderOrder={5}>
        <planeGeometry args={[mapWidth, mapHeight]} />
      </mesh>
      {/* Invisible raycast surface restores the archive map's physical interaction. */}
      <mesh
        name="archive-map-interaction-hitbox"
        userData={{ interactable: "archive-map" }}
        position={[0, 0, 0.036]}
        renderOrder={6}
      >
        <planeGeometry args={[mapWidth, mapHeight]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {[
        [-mapWidth / 2 + 0.055, mapHeight / 2 - 0.055],
        [mapWidth / 2 - 0.055, mapHeight / 2 - 0.055],
        [-mapWidth / 2 + 0.055, -mapHeight / 2 + 0.055],
        [mapWidth / 2 - 0.055, -mapHeight / 2 + 0.055],
      ].map(([x, y], index) => (
        <mesh
          key={`map-retainer-${index}`}
          position={[x, y, 0.022]}
          rotation={[Math.PI / 2, 0, 0]}
          material={brassMaterial}
        >
          <cylinderGeometry args={[0.014, 0.014, 0.012, 16]} />
        </mesh>
      ))}

      <mesh
        position={[0, -(outerHeight / 2 + 0.115), 0.026]}
        material={brassMaterial}
      >
        <boxGeometry args={[0.72, 0.075, 0.018]} />
      </mesh>
      <mesh
        position={[0, -(outerHeight / 2 + 0.115), 0.037]}
        material={inkMaterial}
      >
        <boxGeometry args={[0.56, 0.012, 0.004]} />
      </mesh>

      <group position={[-outerWidth / 2 - 0.24, 0.16, 0.012]} rotation={[0, 0, -0.035]}>
        <mesh material={paperMaterial} position={[0, 0, 0]}>
          <boxGeometry args={[0.34, 0.48, 0.012]} />
        </mesh>
        <mesh material={astroMaterial} position={[0, 0, 0.009]}>
          <planeGeometry args={[0.326, 0.466]} />
        </mesh>
        {[
          [-0.135, 0.205],
          [0.135, 0.205],
          [-0.135, -0.205],
          [0.135, -0.205],
        ].map(([x, y], index) => (
          <group key={`astro-tack-${index}`} position={[x, y, 0.019]}>
            <mesh material={brassMaterial}>
              <sphereGeometry args={[0.017, 16, 8]} />
            </mesh>
            <mesh position={[0, 0, 0.014]} material={inkMaterial}>
              <sphereGeometry args={[0.006, 12, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      <group position={[outerWidth / 2 + 0.2, -0.08, 0.012]} rotation={[0, 0, 0.025]}>
        <mesh material={paperMaterial}>
          <boxGeometry args={[0.3, 0.4, 0.012]} />
        </mesh>
        <mesh material={botanyMaterial} position={[0, 0, 0.009]}>
          <planeGeometry args={[0.286, 0.386]} />
        </mesh>
        {[
          [-0.115, 0.165],
          [0.115, 0.165],
          [-0.115, -0.165],
          [0.115, -0.165],
        ].map(([x, y], index) => (
          <group key={`botany-tack-${index}`} position={[x, y, 0.019]}>
            <mesh material={brassMaterial}>
              <sphereGeometry args={[0.015, 16, 8]} />
            </mesh>
            <mesh position={[0, 0, 0.013]} material={inkMaterial}>
              <sphereGeometry args={[0.0055, 12, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      <group
        position={[0, outerHeight / 2 + 0.28, 0.055]}
        rotation={[0, Math.PI / 2 + Math.PI, 0]}
      >
        <primitive object={mapLight} scale={0.55} />
        <pointLight
          position={[0.09, -0.22, 0.02]}
          intensity={1.2}
          distance={3.2}
          decay={2}
          color="#fae8ba"
          castShadow={false}
        />
      </group>
    </group>
  );
}

/* ============================================================
   WALL SCONCE ASSET
   ============================================================ */
export function WallSconceAsset({
  position,
  rotation,
  hasPracticalLight = false,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  hasPracticalLight?: boolean;
}) {
  const { scene } = useGLTF("/objects/archive/antique_wall_light.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        const standard = material as THREE.MeshStandardMaterial;
        if ("emissiveIntensity" in standard) {
          standard.emissiveIntensity *= 0.45;
        }
      });

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.58;
    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    flattened.position.set(
      -fittedCenter.x,
      -fittedCenter.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
      {hasPracticalLight && (
        <pointLight
          position={[0, 0.12, -0.1]}
          intensity={0.82}
          distance={2.45}
          decay={2}
          color="#fae6b2"
          castShadow={false}
        />
      )}
    </group>
  );
}

/* ============================================================
   INSTANCED DOCUMENT STORAGE BOXES (1 Draw Call instead of 3x)
   ============================================================ */
export function InstancedDocumentStorageBoxes() {
  const { scene } = useGLTF("/objects/archive/box_for_documents_or_other_papers..glb");
  const template = useMemo(() => {
    return getDeskDressingTemplate(scene, "/objects/archive/box_for_documents_or_other_papers..glb", 1.45);
  }, [scene]);

  const instancedGroup = useMemo(() => {
    const boxPositions: [number, number, number][] = [
      [1.55, ROOM_FLOOR_Y, 5.58],
      [2.1, ROOM_FLOOR_Y, 5.58],
      [2.65, ROOM_FLOOR_Y, 5.58],
    ];
    const rot = new THREE.Euler(0, Math.PI / 2, 0);

    const group = new THREE.Group();
    template.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const instMesh = new THREE.InstancedMesh(child.geometry, child.material, boxPositions.length);
        instMesh.castShadow = false;
        instMesh.receiveShadow = true;
        boxPositions.forEach((pos, i) => {
          const mat = new THREE.Matrix4().compose(
            new THREE.Vector3(...pos),
            new THREE.Quaternion().setFromEuler(rot),
            new THREE.Vector3(1, 1, 1)
          );
          instMesh.setMatrixAt(i, mat);
        });
        instMesh.instanceMatrix.needsUpdate = true;
        instMesh.computeBoundingBox();
        instMesh.computeBoundingSphere();
        group.add(instMesh);
      }
    });
    return group;
  }, [template]);

  return <primitive object={instancedGroup} />;
}

/* ============================================================
   DRYING WET FOOTPRINT DECALS
   ============================================================ */
export function DryingWetFootprintDecals() {
  const footprintTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, 128, 256);

    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.beginPath();
    ctx.ellipse(64, 75, 42, 60, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(64, 195, 34, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }, []);

  const footprintMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: 0x060504,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.20,
      alphaMap: footprintTexture ?? undefined,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }, [footprintTexture]);

  useFrame(({ clock }) => {
    const cycle = clock.elapsedTime % 14.0;
    const drying = Math.min(1.0, cycle / 12.0);
    footprintMaterial.roughness = THREE.MathUtils.lerp(0.18, 0.75, drying);
    footprintMaterial.opacity = THREE.MathUtils.lerp(0.48, 0.06, drying);
    footprintMaterial.clearcoat = THREE.MathUtils.lerp(0.65, 0.05, drying);
  });

  useEffect(() => {
    return () => {
      footprintMaterial.dispose();
      footprintTexture?.dispose();
    };
  }, [footprintMaterial, footprintTexture]);

  const footprints = useMemo(
    () => [
      { x: -0.11, z: FRONT_WALL_Z + 0.40, rot: 0.05 },
      { x: 0.10, z: FRONT_WALL_Z + 0.15, rot: -0.04 },
      { x: -0.09, z: FRONT_WALL_Z - 0.12, rot: 0.03 },
      { x: 0.08, z: FRONT_WALL_Z - 0.38, rot: -0.05 },
      { x: -0.07, z: FRONT_WALL_Z - 0.65, rot: 0.02 },
    ],
    [],
  );

  return (
    <group position={[DOOR_OPENING_CENTER_X, 0.014, 0]}>
      {footprints.map((fp, i) => (
        <mesh
          key={i}
          position={[fp.x, 0, fp.z]}
          rotation={[-Math.PI / 2, 0, fp.rot]}
          material={footprintMaterial}
          renderOrder={22}
        >
          <planeGeometry args={[0.13, 0.29]} />
        </mesh>
      ))}
    </group>
  );
}

/* ============================================================
   ARCHIVE ARCHITECTURE ORCHESTRATION
   ============================================================ */
export interface ArchiveArchitectureProps {
  doorOpen?: boolean;
  corridorDoorOpen?: boolean;
}

export default function ArchiveArchitecture({
  doorOpen = false,
  corridorDoorOpen = true,
}: ArchiveArchitectureProps) {
  const doorOpeningWidth = DOOR_OPENING_WIDTH;

  useFrame(({ clock }, delta) => {
    archivePaperDraftUniforms.uTime.value = clock.elapsedTime;
    const targetDraft = (doorOpen ? 0.75 : 0.0) + (corridorDoorOpen ? 0.35 : 0.0);
    archivePaperDraftUniforms.uDraftIntensity.value = THREE.MathUtils.damp(
      archivePaperDraftUniforms.uDraftIntensity.value,
      targetDraft,
      3.5,
      delta,
    );
  });

  const floorMaterial = useMemo(() => {
    const repeatX = ROOM_DEPTH / 1.75;
    const repeatY = ROOM_WIDTH / 1.75;

    const diffuse = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );
    const normal = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );
    const arm = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );

    const material = new THREE.MeshPhysicalMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.50,
      clearcoatRoughness: 0.16,
      normalScale: new THREE.Vector2(0.42, 0.42),
    });

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vArchiveFloorWorldPosition;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vArchiveFloorWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vArchiveFloorWorldPosition;

float archiveFloorHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float archiveFloorNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = archiveFloorHash(i);
  float b = archiveFloorHash(i + vec2(1.0, 0.0));
  float c = archiveFloorHash(i + vec2(0.0, 1.0));
  float d = archiveFloorHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 floorXZ = vArchiveFloorWorldPosition.xz;
float broadFloorAge = archiveFloorNoise(floorXZ * 0.24);
float mediumFloorAge = archiveFloorNoise(floorXZ * 0.82 + 17.0);
float fineFloorAge = archiveFloorNoise(floorXZ * 4.5 + 39.0);

float trafficWear = 1.0 - smoothstep(0.55, 0.92, broadFloorAge);
float agePatch = smoothstep(0.58, 0.84, archiveFloorNoise(floorXZ * 0.48 + 71.0));
float edgeGrime = max(
  1.0 - smoothstep(0.18, 1.05, abs(floorXZ.x - ${(-ROOM_WIDTH / 2).toFixed(2)})),
  1.0 - smoothstep(0.18, 1.05, abs(floorXZ.x - ${(ROOM_WIDTH / 2).toFixed(2)}))
);
edgeGrime = max(edgeGrime,
  max(
    1.0 - smoothstep(0.18, 1.05, abs(floorXZ.y - ${BACK_WALL_Z.toFixed(2)})),
    1.0 - smoothstep(0.18, 1.05, abs(floorXZ.y - ${FRONT_WALL_Z.toFixed(2)}))
  )
);

vec3 agedFloor = diffuseColor.rgb;
agedFloor *= 1.0 - trafficWear * 0.20;
agedFloor *= 1.0 - agePatch * 0.10;
agedFloor *= 1.0 - edgeGrime * 0.24;
agedFloor = mix(
  agedFloor,
  agedFloor * vec3(0.72, 0.68, 0.60),
  agePatch * 0.18
);
agedFloor *= 0.94 + mediumFloorAge * 0.10;
agedFloor *= 1.0 - smoothstep(0.76, 0.94, fineFloorAge) * 0.045;

diffuseColor.rgb = agedFloor;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor +
  0.035 * agePatch +
  0.07 * edgeGrime +
  0.035 * fineFloorAge,
  0.0,
  1.0
);`,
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
    material.customProgramCacheKey = () => "archive-main-floor-aged-v4-spec-aa";

    return material;
  }, []);

  const wallMaterials = useMemo(() => {
    const diffuseSource = getSharedTexture(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Color.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
      },
    );
    const normalSource = getSharedTexture(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_NormalGL.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
      },
    );
    const roughnessSource = getSharedTexture(
      "/textures/archive/plaster-005/Plaster005_1K-JPG_Roughness.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
      },
    );

    const tileSize = 1.1;

    const makeMaterial = (width: number, height: number) => {
      const repeatX = Math.max(1, width / tileSize);
      const repeatY = Math.max(1, height / tileSize);

      const material = new THREE.MeshStandardMaterial({
        map: diffuseSource,
        normalMap: normalSource,
        roughnessMap: roughnessSource,
        color: "#e6dac5",
        roughness: 0.9,
        metalness: 0,
        normalScale: new THREE.Vector2(0.32, 0.32),
      });

      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          "void main() {",
          `
          varying vec3 vAgedPlasterWorldPosition;
          void main() {
          `,
        );

        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          vAgedPlasterWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "void main() {",
          `
          varying vec3 vAgedPlasterWorldPosition;

          float agedHash(vec3 p) {
            p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }

          float agedNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);

            float n000 = agedHash(i);
            float n100 = agedHash(i + vec3(1.0, 0.0, 0.0));
            float n010 = agedHash(i + vec3(0.0, 1.0, 0.0));
            float n110 = agedHash(i + vec3(1.0, 1.0, 0.0));
            float n001 = agedHash(i + vec3(0.0, 0.0, 1.0));
            float n101 = agedHash(i + vec3(1.0, 0.0, 1.0));
            float n011 = agedHash(i + vec3(0.0, 1.0, 1.0));
            float n111 = agedHash(i + vec3(1.0, 1.0, 1.0));

            float nx00 = mix(n000, n100, f.x);
            float nx10 = mix(n010, n110, f.x);
            float nx01 = mix(n001, n101, f.x);
            float nx11 = mix(n011, n111, f.x);
            float nxy0 = mix(nx00, nx10, f.y);
            float nxy1 = mix(nx01, nx11, f.y);

            return mix(nxy0, nxy1, f.z);
          }

          void main() {
          `,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
          #include <map_fragment>

          vec3 agePosition = vAgedPlasterWorldPosition;

          float broadMottle = agedNoise(agePosition * 0.42);
          float mediumMottle = agedNoise(
            agePosition * vec3(1.25, 0.58, 1.25) + 19.3
          );

          float verticalFlow = agedNoise(
            agePosition * vec3(0.55, 2.8, 0.55) + 41.7
          );

          float darkBloom = smoothstep(
            0.54,
            0.82,
            agedNoise(agePosition * 0.78 + 63.1)
          );

          float lowerWear =
            1.0 - smoothstep(0.10, 0.85, agePosition.y);

          float ceilingAge =
            smoothstep(2.65, 3.48, agePosition.y);

          float wallSideVariation =
            agedNoise(vec3(agePosition.x * 0.22, agePosition.y * 1.7, agePosition.z * 0.22) + 91.0);

          float ageFactor =
            0.88
            + (broadMottle - 0.5) * 0.42
            + (mediumMottle - 0.5) * 0.24
            - darkBloom * 0.16
            - lowerWear * 0.07
            - ceilingAge * 0.04
            + (verticalFlow - 0.5) * 0.22
            + (wallSideVariation - 0.5) * 0.12;

          vec3 agedTint = vec3(0.92, 0.88, 0.79);

          diffuseColor.rgb *= agedTint;
          diffuseColor.rgb *= clamp(ageFactor, 0.40, 1.12);

          float runoff =
            smoothstep(0.58, 0.80, verticalFlow) *
            smoothstep(0.12, 0.82, agePosition.y);

          diffuseColor.rgb *= 1.0 - runoff * 0.22;

          float visibleAge =
            smoothstep(0.52, 0.78, broadMottle) *
            (0.35 + 0.65 * mediumMottle);

          diffuseColor.rgb = mix(
            diffuseColor.rgb,
            diffuseColor.rgb * vec3(0.76, 0.72, 0.65),
            visibleAge * 0.12
          );
          `,
        );
      };

      return applyArchiveUvTransform(material, repeatX, repeatY);
    };

    const sideWallHeight = ROOM_HEIGHT;
    const sideWallDepth = ROOM_DEPTH;
    const rearSideWidth =
      WINDOW_CENTER_X - WINDOW_WIDTH / 2 + ROOM_WIDTH / 2;
    const rearRightWidth =
      ROOM_WIDTH / 2 - WINDOW_CENTER_X - WINDOW_WIDTH / 2;
    const rearTopHeight =
      ROOM_HEIGHT - (WINDOW_CENTER_Y + WINDOW_HEIGHT / 2);
    const rearBottomHeight = WINDOW_CENTER_Y - WINDOW_HEIGHT / 2;
    const frontSideWidth = (ROOM_WIDTH - doorOpeningWidth) / 2;
    const frontHeaderHeight = ROOM_HEIGHT - DOOR_OPENING_HEIGHT;

    return {
      backLeft: makeMaterial(rearSideWidth, ROOM_HEIGHT),
      backRight: makeMaterial(rearRightWidth, ROOM_HEIGHT),
      backTop: makeMaterial(WINDOW_WIDTH, rearTopHeight),
      backBottom: makeMaterial(WINDOW_WIDTH, rearBottomHeight),
      side: makeMaterial(sideWallDepth, sideWallHeight),
      frontLeft: makeMaterial(frontSideWidth, ROOM_HEIGHT),
      frontRight: makeMaterial(frontSideWidth, ROOM_HEIGHT),
      frontHeader: makeMaterial(doorOpeningWidth, frontHeaderHeight),
    };
  }, [doorOpeningWidth]);

  const ceilingWoodMaterial = useMemo(() => {
    const tileSize = 1.35;
    const repeatX = ROOM_WIDTH / tileSize;
    const repeatY = ROOM_DEPTH / tileSize;

    const diffuse = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 4,
      },
    );
    const normal = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 4,
      },
    );
    const arm = getSharedTexture(
      "/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 4,
      },
    );

    const material = new THREE.MeshStandardMaterial({
      map: diffuse,
      normalMap: normal,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 0.84,
      metalness: 0,
      normalScale: new THREE.Vector2(0.30, 0.30),
    });

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "void main() {",
        `
        varying vec3 vArchiveCeilingWorldPosition;
        void main() {
        `,
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vArchiveCeilingWorldPosition =
          (modelMatrix * vec4(transformed, 1.0)).xyz;
        `,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "void main() {",
        `
        varying vec3 vArchiveCeilingWorldPosition;

        float ceilingHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.17, 0.31, 0.47));
          p *= 19.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float ceilingNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);

          float a = ceilingHash(i);
          float b = ceilingHash(i + vec3(1.0, 0.0, 0.0));
          float c = ceilingHash(i + vec3(0.0, 0.0, 1.0));
          float d = ceilingHash(i + vec3(1.0, 0.0, 1.0));

          float x0 = mix(a, b, f.x);
          float x1 = mix(c, d, f.x);

          return mix(x0, x1, f.z);
        }

        void main() {
        `,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>

        vec3 ceilingXZ = vArchiveCeilingWorldPosition;

        float broadAge = ceilingNoise(ceilingXZ * 0.52);
        float mediumAge = ceilingNoise(
          ceilingXZ * vec3(1.35, 1.0, 1.35) + 17.4
        );

        float fineAge = ceilingNoise(
          ceilingXZ * 4.2 + 51.8
        );

        float ceilingStain = smoothstep(
          0.52,
          0.82,
          ceilingNoise(ceilingXZ * 0.88 + 33.6)
        );

        float beamStain =
          smoothstep(0.58, 0.90, ceilingNoise(
            vec3(ceilingXZ.x * 0.30, 0.0, ceilingXZ.z * 1.15) + 74.0
          ));

        float rearPerimeter =
          1.0 - smoothstep(0.10, 0.95, abs(ceilingXZ.z - ${BACK_WALL_Z.toFixed(2)}));

        float frontPerimeter =
          1.0 - smoothstep(0.10, 0.95, abs(ceilingXZ.z - ${FRONT_WALL_Z.toFixed(2)}));

        float leftPerimeter =
          1.0 - smoothstep(0.10, 0.72, abs(ceilingXZ.x + ${(
            ROOM_WIDTH / 2
          ).toFixed(2)}));

        float rightPerimeter =
          1.0 - smoothstep(0.10, 0.72, abs(ceilingXZ.x - ${(
            ROOM_WIDTH / 2
          ).toFixed(2)}));

        float perimeterGrime = max(
          max(rearPerimeter, frontPerimeter),
          max(leftPerimeter, rightPerimeter)
        );

        float ageFactor =
          0.84
          + (broadAge - 0.5) * 0.42
          + (mediumAge - 0.5) * 0.24
          - ceilingStain * 0.30
          - beamStain * 0.16
          - perimeterGrime * 0.28
          + (fineAge - 0.5) * 0.08;

        vec3 oldWoodTint = vec3(0.80, 0.74, 0.61);

        diffuseColor.rgb *= oldWoodTint;
        diffuseColor.rgb *= clamp(ageFactor, 0.42, 1.0);

        float grimeMask =
          smoothstep(0.48, 0.82, ceilingStain) *
          smoothstep(0.35, 0.85, broadAge);

        diffuseColor.rgb = mix(
          diffuseColor.rgb,
          diffuseColor.rgb * vec3(0.50, 0.45, 0.36),
          grimeMask * 0.52
        );
        `,
      );
    };

    return material;
  }, []);

  return (
    <group name="archive-architecture">
      {/* Baseline ambient illumination — subtle warm glow throughout the Archive,
          equivalent to moonlight filtered through frosted glass. Keeps dark corners
          readable without overriding the character of the practical lamps. */}
      <ambientLight intensity={0.07} color="#4a3825" />

      {/* Floor */}
      <mesh
        position={[0, -0.08, ROOM_CENTER_Z]}
        material={floorMaterial}
        receiveShadow
      >
        <boxGeometry args={[ROOM_WIDTH, 0.16, ROOM_DEPTH]} />
      </mesh>

      <ArchiveFloorAgingOverlay
        width={ROOM_WIDTH}
        backZ={BACK_WALL_Z}
        frontZ={FRONT_WALL_Z}
        centerZ={ROOM_CENTER_Z}
        opacityMultiplier={0.12}
      />

      <DryingWetFootprintDecals />

      {/* Back Wall (Window Cutout) */}
      <mesh
        position={[
          -(ROOM_WIDTH + WINDOW_INNER_WIDTH) / 4,
          ROOM_HEIGHT / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            (ROOM_WIDTH - WINDOW_INNER_WIDTH) / 2,
            ROOM_HEIGHT,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          (ROOM_WIDTH + WINDOW_INNER_WIDTH) / 4,
          ROOM_HEIGHT / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            (ROOM_WIDTH - WINDOW_INNER_WIDTH) / 2,
            ROOM_HEIGHT,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          0,
          WINDOW_CENTER_Y +
            WINDOW_INNER_HEIGHT / 2 +
            (ROOM_HEIGHT -
              WINDOW_CENTER_Y -
              WINDOW_INNER_HEIGHT / 2) /
              2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            WINDOW_INNER_WIDTH,
            ROOM_HEIGHT - (WINDOW_CENTER_Y + WINDOW_INNER_HEIGHT / 2),
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      <mesh
        position={[
          0,
          (WINDOW_CENTER_Y - WINDOW_INNER_HEIGHT / 2) / 2,
          BACK_WALL_Z,
        ]}
        material={wallMaterials.backLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            WINDOW_INNER_WIDTH,
            WINDOW_CENTER_Y - WINDOW_INNER_HEIGHT / 2,
            WINDOW_DEPTH,
          ]}
        />
      </mesh>

      {/* Side Walls */}
      <mesh
        position={[-SIDE_WALL_X + 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z]}
        material={wallMaterials.side}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.18, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, ROOM_DEPTH]} />
      </mesh>

      <mesh
        position={[SIDE_WALL_X - 0.09, ROOM_HEIGHT / 2, ROOM_CENTER_Z]}
        material={wallMaterials.side}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.18, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, ROOM_DEPTH]} />
      </mesh>

      {/* Ceiling */}
      <mesh
        position={[0, ROOM_HEIGHT + 0.04, ROOM_CENTER_Z]}
        material={ceilingWoodMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[ROOM_WIDTH, 0.08, ROOM_DEPTH]} />
      </mesh>

      {/* Window Assembly */}
      <WindowExteriorBlackSurround />
      <WindowBackdrop />
      <WindowExteriorBottomFog />
      <WindowExteriorMovement />
      <WindowAsset />

      {/* Front Divider Wall */}
      <mesh
        position={[
          -(ROOM_WIDTH + doorOpeningWidth) / 4,
          ROOM_HEIGHT / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontLeft}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[(ROOM_WIDTH - doorOpeningWidth) / 2, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          (ROOM_WIDTH + doorOpeningWidth) / 4,
          ROOM_HEIGHT / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontRight}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[(ROOM_WIDTH - doorOpeningWidth) / 2, ROOM_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          DOOR_OPENING_CENTER_X,
          DOOR_OPENING_HEIGHT + (REPOSITORY_WALL_TOP - DOOR_OPENING_HEIGHT) / 2,
          FRONT_WALL_Z,
        ]}
        material={wallMaterials.frontHeader}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            doorOpeningWidth,
            REPOSITORY_WALL_TOP - DOOR_OPENING_HEIGHT,
            0.18,
          ]}
        />
      </mesh>

      {/* Hidden repository-side baffle */}
      <group name="repository-divider-light-baffle">
        <mesh
          position={[
            -(ROOM_WIDTH + doorOpeningWidth) / 4 - 0.06,
            ROOM_HEIGHT / 2,
            FRONT_WALL_Z + 0.11,
          ]}
          material={wallMaterials.frontLeft}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              (ROOM_WIDTH - doorOpeningWidth) / 2 + 0.12,
              ROOM_HEIGHT + 0.20,
              0.14,
            ]}
          />
        </mesh>
        <mesh
          position={[
            (ROOM_WIDTH + doorOpeningWidth) / 4 + 0.06,
            ROOM_HEIGHT / 2,
            FRONT_WALL_Z + 0.11,
          ]}
          material={wallMaterials.frontRight}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              (ROOM_WIDTH - doorOpeningWidth) / 2 + 0.12,
              ROOM_HEIGHT + 0.20,
              0.14,
            ]}
          />
        </mesh>
        <mesh
          position={[
            DOOR_OPENING_CENTER_X,
            DOOR_OPENING_HEIGHT +
              (ROOM_HEIGHT + 0.20 - DOOR_OPENING_HEIGHT) / 2,
            FRONT_WALL_Z + 0.11,
          ]}
          material={wallMaterials.frontHeader}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              doorOpeningWidth + 0.12,
              ROOM_HEIGHT + 0.20 - DOOR_OPENING_HEIGHT,
              0.14,
            ]}
          />
        </mesh>
      </group>

      {/* Architecture Props */}
      <BookshelfAsset />
      <CorniceAsset />
      <CeilingLightAsset />
      <RearDoorAsset doorOpen={doorOpen} />

      <WallSconceAsset
        position={[2.45, 1.55, -1.48]}
        rotation={[0, Math.PI, 0]}
        hasPracticalLight
      />

      <WallSconceAsset
        position={[-3.14, 1.55, -0.25]}
        rotation={[0, -Math.PI / 2, 0]}
        hasPracticalLight
      />

      <CornerCupboardAsset
        path="/objects/archive/corner_cupboard.glb"
        position={[-3.06, 0.02, 5.68]}
        targetHeight={2.25}
        rotation={[0, (3 * Math.PI) / 4, 0]}
      />

      <CurioCabinetAsset
        path="/objects/archive/victorian_cabinet.glb"
        position={[-3.0, 0.02, 3.6]}
        targetHeight={2.15}
        rotation={[0, Math.PI / 2, 0]}
      />

      {[1.78].map((y) => (
        <pointLight
          key={`curio-light-${y}`}
          position={[-3.0, y, 3.6]}
          intensity={0.35}
          distance={0.92}
          decay={2}
          color="#fae8b4"
          castShadow={false}
        />
      ))}

      {/* West Wall Investigation Corkboard */}
      <DeskPropAsset
        path="/objects/archive/ps1_investigation_board.glb"
        position={[-3.27, 1.37, 1.5]}
        targetHeight={1.15}
        rotation={[0, Math.PI / 2, 0]}
      />

      {/* Cabinet Run Warm Practical */}
      <group position={[2.1, 2.22, 5.84]} rotation={[0, 0, 0]}>
        <ArchiveWallLampAsset
          path="/objects/archive/wall_lamp.glb"
          position={[0, 0, 0]}
          targetHeight={0.58}
          rotation={[0, 0, 0]}
        />
        <pointLight
          position={[0, -0.08, -0.10]}
          intensity={0.33}
          distance={2.45}
          decay={2}
          color="#f8e5b0"
          castShadow={false}
        />
      </group>

      <InstancedDocumentStorageBoxes />

      <WorldMapWallAsset />

      <ArchiveWallLampLight
        position={[
          -1.85,
          1.67 + 1.05 + 0.28,
          FRONT_WALL_Z - 0.115,
        ]}
      />

      <ArchiveDeskDressingAsset
        path="/objects/archive/victorian_framed_painting_-_pbr_game_ready.glb"
        position={[-1.85, 1.67, FRONT_WALL_Z - 0.115]}
        targetHeight={1.05}
        rotation={[0, Math.PI, 0]}
      />

      {/* Main archive ceiling practical */}
      <ArchivalCeilingSpotLight
        position={[0.0, ROOM_HEIGHT - 0.72, 0.65]}
        targetPosition={[0.0, 0.0, 0.65]}
        intensity={4.2}
        distance={7.0}
        angle={Math.PI / 3.4}
        penumbra={0.88}
        color="#fae8b4"
        corridorDoorOpen={corridorDoorOpen}
        cookieTexture={undefined}
        castShadow={false}
      />
    </group>
  );
}
