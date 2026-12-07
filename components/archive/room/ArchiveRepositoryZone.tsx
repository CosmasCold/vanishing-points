"use client";
import { springObjectAxis } from "@/lib/cinematics/physicalMotion";
import { useArchiveInteractionState } from "../subscenes/ArchiveInteractionState";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SimplifyModifier } from "three/examples/jsm/modifiers/SimplifyModifier.js";
import { useFrame, useThree } from "@react-three/fiber";
import { triggerShadowUpdate, registerShadowLight, invalidateMovingShadowCaster } from "@/hooks/useShadowOptimization";
import { useGLTF } from "@react-three/drei";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import { applyCorridorWalnut } from "../corridor/ArchiveCorridorMaterials";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import { buildFlowerStyleCeilingLamp } from "../corridor/ArchiveCorridorNetwork";
import {
  ROOM_FLOOR_Y,
  ROOM_WIDTH,
  ROOM_HEIGHT,
  DOOR_OPENING_WIDTH,
  DOOR_OPENING_HEIGHT,
  DOOR_OPENING_CENTER_X,
  REPOSITORY_WIDTH,
  REPOSITORY_DEPTH,
  REPOSITORY_SIDE_WALL_INSET,
  REPOSITORY_FRONT_Z,
  REPOSITORY_BACK_Z,
  REPOSITORY_CENTER_Z,
  REPOSITORY_WALL_HEIGHT,
  REPOSITORY_SEAM_OVERLAP,
  REPOSITORY_WALL_TOP,
  REPOSITORY_RETURN_WIDTH,
  REPOSITORY_RETURN_CENTER_X,
  REPOSITORY_CEILING_LAMP_POSITION,
  REPOSITORY_DOOR_TARGET_HEIGHT,
  REPOSITORY_DOOR_OPENING_WIDTH,
  REPOSITORY_DOOR_OPENING_HEIGHT,
  REPOSITORY_LEFT_DOOR_CENTER_Z,
  REPOSITORY_RIGHT_DOOR_CENTER_Z,
  STATIC_ASSET_BAKE_CACHE,
  REPOSITORY_SHELF_PROP_TEMPLATE_CACHE,
  clearRepositoryShelfPropCache,
  optimizeArchivalMaterial,
  ArchiveFloorAgingOverlay,
} from "./ArchiveRoomShared";
import { ChairAsset } from "./ArchiveCarrelZone";
import { WallSconceAsset } from "./ArchiveArchitecture";
import ArchiveDeskLampLight, { REPOSITORY_DESK_EMITTER, REPOSITORY_DESK_TARGET, archiveDeskLampOptics } from './ArchiveDeskLampLight';
import { ARCHIVE_PENDANT_COLOR, ARCHIVE_PENDANT_OUTPUT_GAIN, ARCHIVE_PENDANT_EMITTER, archiveLampIntensity, useArchivePendantResponse } from "./ArchivePendantResponse";

if (typeof window !== "undefined") {
  const repoPreloads = [
    "/objects/repository/circular_wooden_bookshelf.glb",
    "/objects/repository/artifactbookshelf.glb",
    "/objects/repository/game_ready_pbr_microscope.glb",
    "/objects/repository/pestle_and_mortar.glb",
    "/objects/repository/reel-to-reel_tape_recorder.glb",
    "/objects/repository/vintage_radio.glb",
    "/objects/repository/camera.glb",
    "/objects/repository/latex_gloves_fallen.glb",
    "/objects/repository/electronic_scale.glb",
    "/objects/repository/digital_measuring_caliper_preciva.glb",
    "/objects/repository/1920s_gooseneck_desk_lamp.glb",
    "/objects/repository/vintage_wooden_table_with_lower_shelf.glb",
    "/objects/repository/ceiling_lamp_flower_style.glb",
    "/objects/repository/classic_wooden_double_door_-_4096px2.glb",
  ];
  const defer = (fn: () => void) => {
    if (typeof (window as any).requestIdleCallback === "function") {
      (window as any).requestIdleCallback(fn, { timeout: 3000 });
    } else {
      setTimeout(fn, 50);
    }
  };
  repoPreloads.forEach((p, i) => defer(() => { try { useGLTF.preload(p); } catch {} }));
}

/* ============================================================
   ARCHIVAL CEILING SPOTLIGHT COMPONENT
   ============================================================ */
export function ArchivalCeilingSpotLight({
  position,
  targetPosition,
  intensity,
  distance,
  angle,
  penumbra,
  color,
  corridorDoorOpen,
  cookieTexture,
  castShadow = false,
  lightRef,
}: {
  position: [number, number, number] | readonly [number, number, number];
  targetPosition: [number, number, number] | readonly [number, number, number];
  intensity: number;
  distance: number;
  angle: number;
  penumbra: number;
  color: string;
  corridorDoorOpen?: boolean;
  deskLampOn?: boolean;
  cookieTexture?: THREE.CanvasTexture | null;
  castShadow?: boolean;
  lightRef?: React.RefObject<THREE.SpotLight | null>;
}) {
  const ownSpotRef = useRef<THREE.SpotLight>(null);
  const spotRef = lightRef ?? ownSpotRef;
  const target = useMemo(() => {
    const object = new THREE.Object3D();
    object.position.set(targetPosition[0], targetPosition[1], targetPosition[2]);
    return object;
  }, [targetPosition[0], targetPosition[1], targetPosition[2]]);
  const gl = useThree(state => state.gl);
  const shadowPosition = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const positionScratch = useRef(new THREE.Vector3());
  const doorState = useRef(corridorDoorOpen);
  const movingUntil = useRef(0);

  useEffect(() => {
    if (!castShadow) return;
    const cleanup = spotRef.current ? registerShadowLight(spotRef.current) : undefined;
    const timer = setTimeout(() => {
      if (spotRef.current) {
        // Renderer-level caching is authoritative. Per-light autoUpdate is disabled
        // so practicals only update when explicitly dirtied (moving or door swing).
        spotRef.current.shadow.autoUpdate = false;
        spotRef.current.shadow.needsUpdate = true;
        triggerShadowUpdate(gl, spotRef.current);
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      cleanup?.();
    };
  }, [castShadow, gl]);

  useEffect(() => {
    if (!castShadow) return;
    if (spotRef.current) {
      spotRef.current.shadow.needsUpdate = true;
      triggerShadowUpdate(gl, spotRef.current);
      doorState.current = corridorDoorOpen;
    }
  }, [corridorDoorOpen, castShadow, gl]);

  useFrame(() => {
    const light = spotRef.current;
    if (!castShadow || !light) return;
    light.getWorldPosition(positionScratch.current);
    if (positionScratch.current.distanceToSquared(shadowPosition.current) > 0.0004) {
      shadowPosition.current.copy(positionScratch.current);
      light.shadow.needsUpdate = true;
      triggerShadowUpdate(gl, light);
    }
  });

  return (
    <>
    <primitive object={target} />
    <spotLight
      ref={spotRef}
      map={cookieTexture ?? undefined}
      position={position}
      target={target}
      intensity={intensity}
      distance={distance}
      angle={angle}
      penumbra={penumbra}
      decay={2}
      color={color}
      castShadow={castShadow}
      shadow-autoUpdate={false}
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-bias={-0.00005}
      shadow-normalBias={0.006}
      shadow-camera-near={0.05}
      shadow-camera-far={distance}
    />
    </>
  );
}

/* ============================================================
   REPOSITORY BOOKSHELVES
   ============================================================ */
export function RepositoryNewBookshelfAsset({
  path,
  position,
  targetHeight,
  rotationY = 0,
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotationY?: number;
}) {
  const { scene } = useGLTF(path);

  const object = useMemo(() => {
    const cacheKey = `${path}:deflected:${targetHeight}:artifact-wood-v1`;
    let template = STATIC_ASSET_BAKE_CACHE.get(cacheKey);
    if (!template) {
      scene.updateMatrixWorld(true);
      template = new THREE.Group();

      scene.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.updateMatrixWorld(true);
        let geo = child.geometry;
        if (geo && geo.attributes.position) {
          geo = geo.clone();
          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            if (y > 0.35 && y < 2.2) {
              const spanDist = Math.abs(x);
              if (spanDist < 0.65) {
                const deflection = 0.0075 * Math.cos((spanDist / 0.65) * (Math.PI / 2));
                pos.setY(i, y - deflection);
              }
            }
          }
          geo.computeVertexNormals();
        }

        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const upgraded = mats.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const clonedMat = m.clone();
            // The artifact shelf separates its joinery from books and handles.
            // Keep the original albedo and normal maps so the grain remains visible.
            if (path === "/objects/repository/artifactbookshelf.glb" &&
                ["Book_shelf", "Centre_shelves", "Shelves", "Drawers"].includes(m.name)) {
              clonedMat.color.multiplyScalar(0.58);
            }
            if (clonedMat.map) clonedMat.map.anisotropy = 16;
            if (clonedMat.normalMap) clonedMat.normalMap.anisotropy = 16;
            return clonedMat;
          }
          return m;
        });

        const mesh = new THREE.Mesh(geo, Array.isArray(child.material) ? upgraded : upgraded[0]);
        mesh.matrix.copy(child.matrixWorld);
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        template!.add(mesh);
      });

      template.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(template, true);
      const size = bounds.getSize(new THREE.Vector3());
      const uniformScale = size.y > 0.0001 ? targetHeight / size.y : 1;

      template.scale.setScalar(uniformScale);
      template.updateMatrixWorld(true);

      const fitted = new THREE.Box3().setFromObject(template, true);
      const center = fitted.getCenter(new THREE.Vector3());
      template.position.set(-center.x, -fitted.min.y, -center.z);
      template.updateMatrixWorld(true);

      STATIC_ASSET_BAKE_CACHE.set(cacheKey, template);
    }

    return template.clone(true);
  }, [path, scene, targetHeight]);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name={`repository-bookshelf-${path}`}
    >
      <primitive object={object} />
    </group>
  );
}

export function RepositoryNewBookshelves() {
  const shelfZ = REPOSITORY_BACK_Z - 0.42;

  return (
    <group name="repository-new-bookshelves">
      <RepositoryNewBookshelfAsset
        path="/objects/repository/circular_wooden_bookshelf.glb"
        position={[-3.05, ROOM_FLOOR_Y, shelfZ - 0.35]}
        targetHeight={2.2}
        rotationY={0.1}
      />
      <RepositoryNewBookshelfAsset
        path="/objects/repository/artifactbookshelf.glb"
        position={[0, ROOM_FLOOR_Y, shelfZ - 0.06]}
        targetHeight={2.645}
        rotationY={Math.PI}
      />
      <RepositoryNewBookshelfAsset
        path="/objects/repository/circular_wooden_bookshelf.glb"
        position={[3.05, ROOM_FLOOR_Y, shelfZ - 0.35]}
        targetHeight={2.2}
        rotationY={-0.1}
      />
    </group>
  );
}

/* ============================================================
   REPOSITORY SHELF PROPS
   ============================================================ */
export let REPOSITORY_PROP_BATCHING_ENABLED = true;
let batchingVersion = 0;
const batchingListeners = new Set<() => void>();

export function setRepositoryPropBatching(enabled: boolean) {
  if (REPOSITORY_PROP_BATCHING_ENABLED === enabled) return;
  REPOSITORY_PROP_BATCHING_ENABLED = enabled;
  clearRepositoryShelfPropCache();
  batchingVersion++;
  batchingListeners.forEach((l) => l());
}

export function getRepositoryShelfPropTemplate(
  scene: THREE.Group,
  path: string,
  targetSize: number,
  keepPositiveXOnly: boolean,
): THREE.Group {
  const cacheKey = `${path}:${targetSize}:${keepPositiveXOnly}:${REPOSITORY_PROP_BATCHING_ENABLED}`;
  const existing = REPOSITORY_SHELF_PROP_TEMPLATE_CACHE.get(cacheKey);
  if (existing) {
    return existing;
  }

  scene.updateMatrixWorld(true);
  const baked = new THREE.Group();

  if (!REPOSITORY_PROP_BATCHING_ENABLED) {
    // Unmerged baseline implementation
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (keepPositiveXOnly) {
        const worldBox = new THREE.Box3().setFromObject(node, true);
        if (worldBox.getCenter(new THREE.Vector3()).x <= 0) return;
      }

      const mesh = new THREE.Mesh(node.geometry, node.material);
      node.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      baked.add(mesh);
    });
  } else {
    // Group static candidate meshes by material to merge geometries
    const groupsByMaterial = new Map<
      THREE.Material,
      { geometries: THREE.BufferGeometry[]; matrices: THREE.Matrix4[] }
    >();

    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (keepPositiveXOnly) {
        const worldBox = new THREE.Box3().setFromObject(node, true);
        if (worldBox.getCenter(new THREE.Vector3()).x <= 0) return;
      }

      // If mesh has multiple materials or geometry has multiple groups, preserve as-is
      if (
        Array.isArray(node.material) ||
        (node.geometry.groups && node.geometry.groups.length > 1)
      ) {
        const mesh = new THREE.Mesh(node.geometry, node.material);
        node.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        baked.add(mesh);
        return;
      }

      const mat = node.material;
      if (!mat) return;

      let entry = groupsByMaterial.get(mat);
      if (!entry) {
        entry = { geometries: [], matrices: [] };
        groupsByMaterial.set(mat, entry);
      }
      entry.geometries.push(node.geometry);
      entry.matrices.push(node.matrixWorld);
    });

    groupsByMaterial.forEach(({ geometries, matrices }, mat) => {
      if (geometries.length === 1) {
        const mesh = new THREE.Mesh(geometries[0], mat);
        matrices[0].decompose(mesh.position, mesh.quaternion, mesh.scale);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        baked.add(mesh);
      } else if (geometries.length > 1) {
        const transformedGeometries: THREE.BufferGeometry[] = [];
        for (let i = 0; i < geometries.length; i++) {
          const cloned = geometries[i].clone();
          cloned.applyMatrix4(matrices[i]);
          transformedGeometries.push(cloned);
        }

        let merged: THREE.BufferGeometry | null = null;
        try {
          merged = mergeGeometries(transformedGeometries, false);
        } catch (err) {
          console.warn("mergeGeometries failed, falling back to unmerged meshes", err);
        }

        for (const g of transformedGeometries) {
          g.dispose();
        }

        if (merged) {
          merged.userData.isOwnedMergedGeometry = true;
          const mesh = new THREE.Mesh(merged, mat);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          baked.add(mesh);
        } else {
          // Safe fallback: never silently discard geometry
          for (let i = 0; i < geometries.length; i++) {
            const fallbackMesh = new THREE.Mesh(geometries[i], mat);
            matrices[i].decompose(
              fallbackMesh.position,
              fallbackMesh.quaternion,
              fallbackMesh.scale,
            );
            fallbackMesh.castShadow = true;
            fallbackMesh.receiveShadow = true;
            baked.add(fallbackMesh);
          }
        }
      }
    });
  }

  baked.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(baked, true);
  const size = bounds.getSize(new THREE.Vector3());
  const largestAxis = Math.max(size.x, size.y, size.z);
  const uniformScale = largestAxis > 0.0001 ? targetSize / largestAxis : 1;
  baked.scale.setScalar(uniformScale);
  baked.updateMatrixWorld(true);

  const fitted = new THREE.Box3().setFromObject(baked, true);
  const center = fitted.getCenter(new THREE.Vector3());
  baked.position.set(-center.x, -fitted.min.y, -center.z);
  baked.updateMatrixWorld(true);

  REPOSITORY_SHELF_PROP_TEMPLATE_CACHE.set(cacheKey, baked);
  return baked;
}

export function RepositoryShelfPropAsset({
  path,
  position,
  targetSize,
  rotationY = 0,
  keepPositiveXOnly = false,
}: {
  path: string;
  position: [number, number, number];
  targetSize: number;
  rotationY?: number;
  keepPositiveXOnly?: boolean;
}) {
  const { scene } = useGLTF(path);
  const [version, setVersion] = useState(batchingVersion);

  useEffect(() => {
    const onUpdate = () => setVersion(batchingVersion);
    batchingListeners.add(onUpdate);
    return () => {
      batchingListeners.delete(onUpdate);
    };
  }, []);

  const object = useMemo(() => {
    const template = getRepositoryShelfPropTemplate(
      scene,
      path,
      targetSize,
      keepPositiveXOnly,
    );
    return template.clone(true);
  }, [scene, path, targetSize, keepPositiveXOnly, version]);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name={`repository-shelf-prop-${path}`}
    >
      <primitive object={object} />
    </group>
  );
}

export function RepositoryCircularShelfContents() {
  const shelfZ = REPOSITORY_BACK_Z - 0.42 - 0.35;
  const leftShelfTopY = ROOM_FLOOR_Y + 2.2;

  return (
    <group name="repository-circular-shelf-contents">
      <RepositoryShelfPropAsset
        path="/objects/repository/game_ready_pbr_microscope.glb"
        position={[-3.22, leftShelfTopY, shelfZ - 0.48]}
        targetSize={0.68}
        rotationY={-0.18}
      />
      <RepositoryShelfPropAsset
        path="/objects/repository/pestle_and_mortar.glb"
        position={[-2.72, leftShelfTopY, shelfZ - 0.42]}
        targetSize={0.4}
        rotationY={0.16}
      />
    </group>
  );
}

/* ============================================================
   REPOSITORY ARCHIVE DESK HELPER
   ============================================================ */
export function useRepositoryArchiveDesk(targetWidth: number) {
  const { scene } = useGLTF("/objects/archive/victorian_style_tabledesk.glb");

  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const isTableMesh =
        Array.isArray(child.material)
          ? child.material.some((m) => m.name === "Table")
          : (child.material as THREE.Material)?.name === "Table";

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const upgradedMats = mats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const woodTint = new THREE.Color("#c49268");
          const tablePhys = new THREE.MeshPhysicalMaterial({
            color: woodTint,
            map: m.map,
            roughness: isTableMesh ? 0.46 : 0.5,
            roughnessMap: m.roughnessMap,
            metalness: 0.0,
            metalnessMap: m.metalnessMap,
            normalMap: m.normalMap,
            normalScale: new THREE.Vector2(0.55, 0.55),
            clearcoat: isTableMesh ? 0.17 : 0.12,
            clearcoatRoughness: isTableMesh ? 0.33 : 0.4,
            envMapIntensity: isTableMesh ? 0.92 : 0.78,
            aoMap: m.aoMap,
            aoMapIntensity: 0.25,
          });
          optimizeArchivalMaterial(tablePhys, {
            anisotropy: 16,
            clearcoat: isTableMesh ? 0.17 : 0.12,
            clearcoatRoughness: isTableMesh ? 0.33 : 0.4,
            specularAntiAliasing: true,
          });
          return tablePhys;
        }
        return m;
      });
      mesh.material = Array.isArray(child.material) ? upgradedMats : upgradedMats[0];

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

    const bounds = new THREE.Box3().setFromObject(flattened, true);
    const size = bounds.getSize(new THREE.Vector3());
    const fitScale = size.x > 0.0001 ? targetWidth / size.x : 1;

    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(flattened, true);
    const center = fitted.getCenter(new THREE.Vector3());
    const deskHeight = fitted.max.y - fitted.min.y;

    flattened.position.set(-center.x, -fitted.min.y, -center.z);
    flattened.updateMatrixWorld(true);

    return { object: flattened, deskHeight };
  }, [scene, targetWidth]);
}

export function RepositoryArchiveDeskModel({
  name,
  position,
  targetWidth = 2.3,
  rotationY = 0,
}: {
  name: string;
  position: [number, number, number];
  targetWidth?: number;
  rotationY?: number;
}) {
  const deskData = useRepositoryArchiveDesk(targetWidth);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name={name}>
      <primitive object={deskData.object} />
    </group>
  );
}

/* ============================================================
   REPOSITORY WORK STATIONS
   ============================================================ */
export function RepositoryReelStation({
  isSeated = false,
  seatedChairId = null,
}: {
  isSeated?: boolean;
  seatedChairId?: string | null;
}) {
  const { scene: recorderScene } = useGLTF(
    "/objects/repository/reel-to-reel_tape_recorder.glb",
  );
  const wheelsRef = useRef<{ a: THREE.Object3D | null; b: THREE.Object3D | null }>({ a: null, b: null });

  const recorder = useMemo(() => {
    recorderScene.updateMatrixWorld(true);
    const source = recorderScene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const targetWidth = 0.84;
    const uniformScale = size.x > 0.0001 ? targetWidth / size.x : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.add(
      new THREE.Vector3(-center.x, -fitted.min.y, -center.z),
    );
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            optimizeArchivalMaterial(m, {
              anisotropy: 8,
              normalScale: 0.75,
            });
          }
        });
      }
    });

    wheelsRef.current.a = source.getObjectByName("PI_REC_WHEEL_A") ?? null;
    wheelsRef.current.b = source.getObjectByName("PI_REC_WHEEL_B") ?? null;

    return source;
  }, [recorderScene]);

  useFrame((_, delta) => {
    if (isSeated && seatedChairId === "archive-chair-reel") {
      const step = delta * 2.4;
      if (wheelsRef.current.a) wheelsRef.current.a.rotateZ(-step);
      if (wheelsRef.current.b) wheelsRef.current.b.rotateZ(-step);
    }
  });

  const deskX = -2.0;
  const deskZ = REPOSITORY_FRONT_Z + 0.92;
  const deskWidth = 2.3;
  const deskHeight = useRepositoryArchiveDesk(deskWidth).deskHeight;
  const recorderX = deskX - 0.30;
  const recorderZ = deskZ - 0.18;
  const radioX = deskX + 0.48;
  const radioZ = deskZ + 0.06;

  return (
    <group name="repository-reel-station">
      <RepositoryArchiveDeskModel
        name="repository-reel-desk"
        position={[deskX, ROOM_FLOOR_Y, deskZ]}
        targetWidth={deskWidth}
      />
      <group
        position={[deskX - 0.05, ROOM_FLOOR_Y, deskZ + 0.16]}
        userData={{ interactable: "archive-chair-reel" }}
        name="reel-chair-group"
      >
        <ChairAsset />
        <mesh
          position={[0.05, 0.45, 0.78]}
          userData={{ interactable: "archive-chair-reel" }}
        >
          <boxGeometry args={[0.55, 0.35, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh
          position={[0.05, 0.95, 1.03]}
          userData={{ interactable: "archive-chair-reel" }}
        >
          <boxGeometry args={[0.52, 0.65, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <group
        position={[recorderX, ROOM_FLOOR_Y + deskHeight, recorderZ]}
        name="repository-reel-recorder"
      >
        <primitive object={recorder} />
      </group>
      <RepositoryShelfPropAsset
        path="/objects/repository/vintage_radio.glb"
        position={[radioX, ROOM_FLOOR_Y + deskHeight, radioZ]}
        targetSize={0.63}
        rotationY={Math.PI}
        keepPositiveXOnly
      />
      <pointLight
        position={[radioX + 0.02, ROOM_FLOOR_Y + deskHeight + 0.18, radioZ + 0.14]}
        color="#ff9d3b"
        intensity={0.35}
        distance={0.6}
        decay={2}
        castShadow={false}
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={0.01}
        shadow-normalBias={0.003}
      />
    </group>
  );
}

export function RepositoryExaminationDeskStation() {
  const { scene: cameraScene } = useGLTF("/objects/repository/camera.glb");
  const { scene: glovesScene } = useGLTF("/objects/repository/latex_gloves_fallen.glb");
  const { scene: scaleScene } = useGLTF("/objects/repository/electronic_scale.glb");
  const { scene: caliperScene } = useGLTF(
    "/objects/repository/digital_measuring_caliper_preciva.glb",
  );
  const { scene: lampScene } = useGLTF(
    "/objects/repository/1920s_gooseneck_desk_lamp.glb",
  );

  const makeProp = useCallback((scene: THREE.Object3D, targetLargestAxis: number) => {
    scene.updateMatrixWorld(true);
    const source = scene.clone(true);
    source.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const largestAxis = Math.max(size.x, size.y, size.z);
    const uniformScale =
      largestAxis > 0.0001 ? targetLargestAxis / largestAxis : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.set(-center.x, -fitted.min.y, -center.z);
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            optimizeArchivalMaterial(m, {
              anisotropy: 8,
              normalScale: 0.75,
            });
          }
        });
      }
    });

    return source;
  }, []);

  const camera = useMemo(() => makeProp(cameraScene, 0.22), [cameraScene, makeProp]);
  const gloves = useMemo(() => makeProp(glovesScene, 0.34), [glovesScene, makeProp]);
  const scale = useMemo(() => makeProp(scaleScene, 0.38), [scaleScene, makeProp]);
  const caliper = useMemo(() => makeProp(caliperScene, 0.34), [caliperScene, makeProp]);
  const lamp = useMemo(() => {
    const variant = lampScene.getObjectByName(
      "1920s_Gooseneck_Desk_Lamp_Type_A_TallPose02_0",
    );
    if (!variant) {
      throw new Error(
        "1920s_gooseneck_desk_lamp.glb is missing the selected lamp variant.",
      );
    }
    const object=makeProp(variant, 0.62);
    object.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const clone = (material: THREE.Material) => {
        const copy = material.clone() as THREE.MeshStandardMaterial;
        if (copy.isMeshStandardMaterial) {copy.emissive.set(0);copy.emissiveIntensity=0;}
        return copy;
      };
      child.material=Array.isArray(child.material)?child.material.map(clone):clone(child.material);
    });
    return object;
  }, [lampScene, makeProp]);
  const lampOptics=useMemo(()=>archiveDeskLampOptics(lamp,REPOSITORY_DESK_EMITTER,REPOSITORY_DESK_TARGET),[lamp]);
  useEffect(()=>()=>{
    lamp.traverse(child=>{
      if(child instanceof THREE.Mesh)for(const material of [child.material].flat())material.dispose();
    });
  },[lamp]);

  const deskX = 0.0;
  const deskZ = REPOSITORY_BACK_Z - 3.0;
  const deskWidth = 2.3;
  const deskHeight = useRepositoryArchiveDesk(deskWidth).deskHeight;
  const topY = ROOM_FLOOR_Y + deskHeight;

  return (
    <group name="repository-examination-desk-station">
      <RepositoryArchiveDeskModel
        name="repository-examination-desk"
        position={[deskX, ROOM_FLOOR_Y, deskZ]}
        targetWidth={deskWidth}
        rotationY={Math.PI}
      />
      <group
        position={[deskX - 0.05, ROOM_FLOOR_Y, deskZ - 0.16]}
        rotation={[0, Math.PI, 0]}
        userData={{ interactable: "archive-chair-exam" }}
        name="exam-chair-group"
      >
        <ChairAsset />
        <mesh
          position={[0.05, 0.45, 0.78]}
          userData={{ interactable: "archive-chair-exam" }}
        >
          <boxGeometry args={[0.55, 0.35, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh
          position={[0.05, 0.95, 1.03]}
          userData={{ interactable: "archive-chair-exam" }}
        >
          <boxGeometry args={[0.52, 0.65, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      <group position={[0.82, topY, deskZ + 0.2]} name="repository-camera">
        <primitive object={camera} />
      </group>

      <group
        position={[0.78, topY, deskZ - 0.22]}
        rotation={[0, Math.PI / 2, 0]}
        name="repository-gloves"
      >
        <primitive object={gloves} />
      </group>

      <group
        position={[-0.62, topY, deskZ - 0.18]}
        rotation={[0, 0.14, 0]}
        name="repository-electronic-scale"
      >
        <primitive object={scale} />
      </group>

      <group
        position={[0.48, topY, deskZ + 0.12]}
        rotation={[0, 0.22, 0]}
        name="repository-caliper"
      >
        <primitive object={caliper} />
      </group>

      <group
        position={[-1.52, topY, deskZ + 0.52]}
        rotation={[0, 0.28, 0]}
        name="repository-examination-lamp"
        userData={{ interactable: 'repository-desk-lamp' }}
      >
        <primitive object={lamp} />
        <ArchiveDeskLampLight on eventName="repository:toggle-desk-lamp"
          emitter={lampOptics.emitter} targetPosition={lampOptics.target}
          intensity={6.5} phase={2.1} />
      </group>
    </group>
  );
}

export function RepositoryUVStation() {
  const { scene } = useGLTF(
    "/objects/repository/vintage_wooden_table_with_lower_shelf.glb",
  );

  const table = useMemo(() => {
    scene.updateMatrixWorld(true);
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source, true);
    const size = bounds.getSize(new THREE.Vector3());
    const targetHeight = 1.288;
    const uniformScale = size.y > 0.0001 ? targetHeight / size.y : 1;

    source.scale.setScalar(uniformScale);
    source.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(source, true);
    const center = fitted.getCenter(new THREE.Vector3());
    source.position.add(
      new THREE.Vector3(-center.x, -fitted.min.y, -center.z),
    );
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;

        const brightenMaterial = (material: THREE.Material) => {
          const cloned = material.clone();
          const candidate = cloned as THREE.Material & {
            color?: THREE.Color;
          };
          if (candidate.color instanceof THREE.Color) {
            candidate.color.multiplyScalar(1.55);
          }
          return cloned;
        };

        child.material = Array.isArray(child.material)
          ? child.material.map(brightenMaterial)
          : brightenMaterial(child.material);
      }
    });

    return source;
  }, [scene]);

  const stationX = REPOSITORY_WIDTH / 2 - 2.75;
  const stationZ = REPOSITORY_FRONT_Z + 0.59;

  return (
    <group
      position={[stationX, ROOM_FLOOR_Y, stationZ]}
      rotation={[0, -Math.PI / 2, 0]}
      name="repository-uv-station"
    >
      <primitive object={table} />
    </group>
  );
}

export function RepositoryCeilingLamp({corridorDoorOpen}: {corridorDoorOpen?: boolean}) {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");

  const lamp = useMemo(() => buildFlowerStyleCeilingLamp(scene), [scene]);
  const spotRef = useRef<THREE.SpotLight>(null);
  const spotIntensity = ARCHIVE_PENDANT_OUTPUT_GAIN * (
    archiveLampIntensity(5.8, '#edc892', ARCHIVE_PENDANT_COLOR)
    + archiveLampIntensity(4.8, '#ffe5ab', ARCHIVE_PENDANT_COLOR));
  useArchivePendantResponse(lamp, spotRef, spotIntensity, 1.9);

  return (
    <group
      position={REPOSITORY_CEILING_LAMP_POSITION}
      name="repository-ceiling-lamp"
    >
      <primitive object={lamp} />
      <ArchivalCeilingSpotLight lightRef={spotRef}
        position={ARCHIVE_PENDANT_EMITTER}
        targetPosition={[ARCHIVE_PENDANT_EMITTER[0], 0.15 - ROOM_HEIGHT, ARCHIVE_PENDANT_EMITTER[2]]}
        intensity={spotIntensity} distance={9.0} angle={Math.PI / 2.8}
        penumbra={0.72} color={ARCHIVE_PENDANT_COLOR}
        corridorDoorOpen={corridorDoorOpen} castShadow />
      {/* Repository-only ambient fill: a wide, shadowless pool beneath the
          pendant that lifts the room's base level (and reaches the outer walls)
          without touching the carrel, the corridor or the authored global
          hemisphere/ambient balance. */}
      <pointLight
        name="repository-ceiling-lamp-soft-spill"
        position={ARCHIVE_PENDANT_EMITTER}
        color="#f3c58f"
        intensity={spotIntensity * 0.1}
        distance={7.0}
        decay={2}
        castShadow={false}
      />
    </group>
  );
}

export function RepositoryUVWallLamp() {
  const interactionState = useArchiveInteractionState();
  const [uvOn, setUvOn] = useState(() => interactionState?.uvLampOn.current ?? false);
  // Receiver specialization can run as soon as the mesh attaches. Construct
  // the authored emissive surface atomically, before that first observation;
  // incremental JSX property assignment briefly presents a plain dark tube.
  const tubeParameters = useMemo(() => ({
    color: "#171028", roughness: .26, metalness: 0, emissive: "#6b36ce",
  }), []);
  const targets = useMemo(() => [-0.09, 0.09].map((x) => {
    const target = new THREE.Object3D();
    target.position.set(x, -0.63, -0.43);
    return target;
  }), []);
  const housing = useMemo(() => {
    // Rounded, folded-enamel rear plate; a downward-open hood shields the
    // discharge tube rather than presenting an exposed glowing rectangle.
    const shape = new THREE.Shape();
    const w = .25, h = .065, r = .014;
    shape.moveTo(-w + r, -h);
    shape.lineTo(w-r, -h); shape.quadraticCurveTo(w,-h,w,-h+r);
    shape.lineTo(w,h-r); shape.quadraticCurveTo(w,h,w-r,h);
    shape.lineTo(-w+r,h); shape.quadraticCurveTo(-w,h,-w,h-r);
    shape.lineTo(-w,-h+r); shape.quadraticCurveTo(-w,-h,-w+r,-h);
    return new THREE.ExtrudeGeometry(shape, {depth:.018, bevelEnabled:true, bevelSize:.003, bevelThickness:.003, bevelSegments:2, curveSegments:4});
  }, []);
  useEffect(() => () => housing.dispose(), [housing]);

  useEffect(() => {
    const toggle = () => setUvOn((on) => !on);
    window.addEventListener("repository:toggle-uv", toggle);
    return () => window.removeEventListener("repository:toggle-uv", toggle);
  }, []);

  const uvLampMaterials = useMemo(() => ({
    darkMetal: new THREE.MeshStandardMaterial({ color: "#282b2c", roughness: 0.48, metalness: 0.6 }),
    topMetal: new THREE.MeshStandardMaterial({ color: "#343739", roughness: 0.42, metalness: 0.55 }),
    silverMetal: new THREE.MeshStandardMaterial({ color: "#a9a7b2", roughness: 0.5, metalness: 0.3 }),
    trimStone: new THREE.MeshStandardMaterial({ color: "#9d988b", roughness: 0.72, metalness: 0 }),
    rivet: new THREE.MeshStandardMaterial({ color: "#787b7d", roughness: 0.36, metalness: 0.8 }),
  }), []);
  useEffect(() => () => {
    uvLampMaterials.darkMetal.dispose();
    uvLampMaterials.topMetal.dispose();
    uvLampMaterials.silverMetal.dispose();
    uvLampMaterials.trimStone.dispose();
    uvLampMaterials.rivet.dispose();
  }, [uvLampMaterials]);

  const stationX = REPOSITORY_WIDTH / 2 - 2.75;
  const wallY = ROOM_FLOOR_Y + 1.92;
  const wallZ = REPOSITORY_FRONT_Z + 0.159;

  return (
    <group
      position={[stationX, wallY, wallZ]}
      rotation={[0, Math.PI, 0]}
      name="repository-uv-wall-lamp"
      userData={{ interactable: "repository-uv-lamp" }}
    >
      <mesh geometry={housing} material={uvLampMaterials.darkMetal} castShadow receiveShadow />
      <mesh position={[0,.045,-.095]} material={uvLampMaterials.topMetal} castShadow receiveShadow>
        <boxGeometry args={[.49,.022,.20]} />
      </mesh>
      <mesh position={[0,.026,-.10]} material={uvLampMaterials.silverMetal}>
        <boxGeometry args={[.41,.01,.15]} />
      </mesh>
      <mesh position={[0,.018,-.194]} material={uvLampMaterials.darkMetal} castShadow>
        <boxGeometry args={[.49,.054,.012]} />
      </mesh>
      {[-1,1].map((side) => <group key={side}>
        <mesh position={[side*.236,.006,-.10]} material={uvLampMaterials.darkMetal} castShadow>
          <boxGeometry args={[.018,.075,.18]} />
        </mesh>
        <mesh position={[side*.191,-.014,-.11]} rotation={[0,0,Math.PI/2]} material={uvLampMaterials.trimStone}>
          <cylinderGeometry args={[.021,.021,.037,16]} />
        </mesh>
        <mesh position={[side*.223,0,-.004]} rotation={[Math.PI/2,0,0]} material={uvLampMaterials.rivet}>
          <cylinderGeometry args={[.006,.006,.006,12]} />
        </mesh>
      </group>)}
      {/* Wood's-glass tube: modest violet emission, not a white neon source.
          Visible spill approximates the lamp's small visible-light leakage;
          UV itself is invisible, so no atmospheric beam or halo is drawn. */}
      <mesh position={[0,-.014,-.11]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[.012,.012,.35,24]} />
        <meshStandardMaterial args={[tubeParameters]} emissiveIntensity={uvOn ? .35 : 0} />
      </mesh>
      {targets.map((target,index) => <group key={target.uuid}>
        <primitive object={target} />
        <spotLight name={`repository-uv-inspection-${index+1}`}
          position={[index === 0 ? -.09 : .09,-.03,-.11]} target={target}
          color="#8962ef" intensity={uvOn ? 2.2 : 0} distance={1.3}
          angle={.62} penumbra={.95} decay={2} castShadow={false} />
      </group>)}
    </group>
  );
}

/* ============================================================
   REPOSITORY ENVELOPE (WALLS, FLOOR, CEILING)
   ============================================================ */
export function ArchiveRepositoryEnvelope() {
  const materials = useMemo(() => {
    const repeatX = REPOSITORY_WIDTH / 1.75;
    const repeatY = REPOSITORY_DEPTH / 1.75;

    const floorDiffuse = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );
    const floorNormal = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );
    const floorArm = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [repeatX, repeatY],
        anisotropy: 8,
      },
    );

    const floor = new THREE.MeshPhysicalMaterial({
      map: floorDiffuse,
      normalMap: floorNormal,
      roughnessMap: floorArm,
      metalnessMap: floorArm,
      roughness: 0.43,
      metalness: 0.0,
      clearcoat: 0.17,
      clearcoatRoughness: 0.3,
      normalScale: new THREE.Vector2(0.42, 0.42),
      envMapIntensity: 0.85,
    });
    floor.name = "archive-repository-floor";
    floor.userData = { isArchitecturalMaterial: true, preventSanitization: true, archiveWoodRole: "floor" };

    floor.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryFloorWorldPosition;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRepositoryFloorWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryFloorWorldPosition;

float repositoryFloorHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float repositoryFloorNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = repositoryFloorHash(i);
  float b = repositoryFloorHash(i + vec2(1.0, 0.0));
  float c = repositoryFloorHash(i + vec2(0.0, 1.0));
  float d = repositoryFloorHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 repositoryFloorXZ = vRepositoryFloorWorldPosition.xz;
float floorBroad = repositoryFloorNoise(repositoryFloorXZ * 0.28);
float floorMedium = repositoryFloorNoise(repositoryFloorXZ * 0.92 + 13.0);
float floorFine = repositoryFloorNoise(repositoryFloorXZ * 4.8 + 37.0);

float floorAgePatch = smoothstep(0.56, 0.82, repositoryFloorNoise(repositoryFloorXZ * 0.50 + 61.0));
float floorPerimeter = 1.0 - smoothstep(
  0.22,
  1.20,
  min(
    min(
      abs(repositoryFloorXZ.x - ${(-REPOSITORY_WIDTH / 2).toFixed(2)}),
      abs(repositoryFloorXZ.x - ${(REPOSITORY_WIDTH / 2).toFixed(2)})
    ),
    min(
      abs(repositoryFloorXZ.y - ${REPOSITORY_FRONT_Z.toFixed(2)}),
      abs(repositoryFloorXZ.y - ${REPOSITORY_BACK_Z.toFixed(2)})
    )
  )
);

vec3 agedRepositoryFloor = diffuseColor.rgb;
agedRepositoryFloor *= 0.88 + floorBroad * 0.18;
agedRepositoryFloor *= 1.0 - floorAgePatch * 0.10;
agedRepositoryFloor *= 1.0 - floorPerimeter * 0.27;
agedRepositoryFloor = mix(
  agedRepositoryFloor,
  agedRepositoryFloor * vec3(0.68, 0.64, 0.57),
  floorAgePatch * 0.16
);
agedRepositoryFloor *= 1.0 - smoothstep(0.72, 0.94, floorFine) * 0.085;

diffuseColor.rgb = agedRepositoryFloor;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor +
  0.035 * floorAgePatch +
  0.07 * floorPerimeter +
  0.03 * floorMedium,
  0.0,
  1.0
);`,
      );
    };
    floor.customProgramCacheKey = () => "archive-repository-floor-aged-v3";

    const repositoryWoodBaseColor = getSharedTexture(
      "/objects/repository/wood_basecolor_lifted.png",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
        maxDimension: 1024,
      },
    );
    const repositoryWoodMetallicRoughness = getSharedTexture(
      "/objects/repository/wood_metallic_roughness.png",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
        maxDimension: 1024,
      },
    );
    const repositoryWoodNormal = getSharedTexture(
      "/objects/repository/wood_normal.png",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 4,
        maxDimension: 1024,
      },
    );

    const wood = new THREE.MeshStandardMaterial({
      map: repositoryWoodBaseColor,
      normalMap: repositoryWoodNormal,
      roughnessMap: repositoryWoodMetallicRoughness,
      color: "#6b3f25",
      roughness: 0.63,
      metalness: 0,
      normalScale: new THREE.Vector2(0.55, 0.55),
      envMapIntensity: 0.6,
    });
    wood.name = "archive-repository-wood";
    wood.userData = { isArchitecturalMaterial: true, preventSanitization: true, archiveWoodRole: "panel" };

    wood.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryAgingWorldPosition;`,
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRepositoryAgingWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryAgingWorldPosition;

float repositoryHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float repositoryNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = repositoryHash(i);
  float b = repositoryHash(i + vec2(1.0, 0.0));
  float c = repositoryHash(i + vec2(0.0, 1.0));
  float d = repositoryHash(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 repositoryXZ = vRepositoryAgingWorldPosition.xz;
float broadAge = repositoryNoise(repositoryXZ * 0.42);
float mediumAge = repositoryNoise(repositoryXZ * 1.35);
float fineAge = repositoryNoise(repositoryXZ * 5.5);

float lowerWear = 1.0 - smoothstep(0.25, 1.20, vRepositoryAgingWorldPosition.y);
float verticalFlow = repositoryNoise(vec2(
  repositoryXZ.x * 2.8,
  vRepositoryAgingWorldPosition.y * 0.72
));
float stainMask = smoothstep(0.56, 0.78, broadAge);
stainMask *= 0.58 + 0.42 * mediumAge;

float darkAge = stainMask * 0.62;
darkAge += lowerWear * (0.14 + 0.10 * verticalFlow);

vec3 agedWood = diffuseColor.rgb;
agedWood *= 1.0 - darkAge;
agedWood = mix(
  agedWood,
  agedWood * vec3(0.70, 0.64, 0.55),
  smoothstep(0.42, 0.82, broadAge) * 0.58
);

float desaturation = smoothstep(0.36, 0.86, broadAge) * 0.24;
float woodLuminance = dot(agedWood, vec3(0.299, 0.587, 0.114));
agedWood = mix(agedWood, vec3(woodLuminance), desaturation);

float ageSpeckle = smoothstep(0.68, 0.90, fineAge) * 0.07;
agedWood *= 1.0 - ageSpeckle;

diffuseColor.rgb = agedWood;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
float repositoryRoughnessAge =
  0.08 * smoothstep(0.48, 0.86, broadAge) +
  0.035 * lowerWear +
  0.025 * fineAge;
roughnessFactor = clamp(roughnessFactor + repositoryRoughnessAge, 0.0, 1.0);`,
      );
    };

    wood.customProgramCacheKey = () => "archive-repository-aged-wood-v2";

    const ceiling = new THREE.MeshStandardMaterial({
      color: "#5a4a3c",
      roughness: 0.88,
      metalness: 0,
    });
    ceiling.name = "archive-repository-ceiling";
    ceiling.userData = { isArchitecturalMaterial: true, preventSanitization: true };

    ceiling.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryCeilingWorldPosition;`,
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRepositoryCeilingWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
varying vec3 vRepositoryCeilingWorldPosition;

float repositoryCeilingHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float repositoryCeilingNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = repositoryCeilingHash(i);
  float b = repositoryCeilingHash(i + vec2(1.0, 0.0));
  float c = repositoryCeilingHash(i + vec2(0.0, 1.0));
  float d = repositoryCeilingHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>

vec2 repositoryCeilingXZ = vRepositoryCeilingWorldPosition.xz;
float broad = repositoryCeilingNoise(repositoryCeilingXZ * 0.34);
float medium = repositoryCeilingNoise(repositoryCeilingXZ * 1.15);
float fine = repositoryCeilingNoise(repositoryCeilingXZ * 4.8);

float wallEdgeX = min(
  abs(repositoryCeilingXZ.x - ${(-REPOSITORY_WIDTH / 2).toFixed(2)}),
  abs(repositoryCeilingXZ.x - ${(REPOSITORY_WIDTH / 2).toFixed(2)})
);
float wallEdgeZ = min(
  abs(repositoryCeilingXZ.y - ${REPOSITORY_FRONT_Z.toFixed(2)}),
  abs(repositoryCeilingXZ.y - ${REPOSITORY_BACK_Z.toFixed(2)})
);

float perimeter = 1.0 - smoothstep(0.45, 1.35, min(wallEdgeX, wallEdgeZ));
float stain = smoothstep(0.48, 0.78, broad);
stain *= 0.55 + 0.45 * medium;

vec3 agedCeiling = diffuseColor.rgb;
agedCeiling *= 1.0 - stain * 0.28;
agedCeiling *= 1.0 - perimeter * (0.16 + 0.10 * medium);

vec3 agedTone = vec3(0.72, 0.67, 0.58);
agedCeiling = mix(
  agedCeiling,
  agedCeiling * agedTone,
  stain * 0.18
);

float fineBreakup = smoothstep(0.64, 0.94, fine) * 0.075;
agedCeiling *= 1.0 - fineBreakup;

diffuseColor.rgb = agedCeiling;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor +
  0.10 * smoothstep(0.48, 0.86, broad) +
  0.08 * perimeter,
  0.0,
  1.0
);`,
      );
    };

    ceiling.customProgramCacheKey = () =>
      "archive-repository-aged-ceiling-v2";

    return { floor, wood, ceiling };
  }, []);

  const mergedEnvelope = useMemo(() => {
    const floorGeos: THREE.BufferGeometry[] = [];
    const addFloorBox = (pos: [number, number, number], size: [number, number, number]) => {
      const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
      g.translate(pos[0], pos[1], pos[2]);
      floorGeos.push(g);
    };
    // Carries the finished floor through both door openings to the outer wall faces
    // (X = +/-4.55) so the corridor slabs butt against it edge to edge, with no gap
    // under the leaves and no shared coplanar surface.
    addFloorBox([0, -0.08, REPOSITORY_CENTER_Z], [REPOSITORY_WIDTH + 0.10, 0.16, REPOSITORY_DEPTH]);
    addFloorBox([-REPOSITORY_RETURN_CENTER_X, -0.08, REPOSITORY_FRONT_Z], [REPOSITORY_RETURN_WIDTH, 0.16, 0.18]);
    addFloorBox([REPOSITORY_RETURN_CENTER_X, -0.08, REPOSITORY_FRONT_Z], [REPOSITORY_RETURN_WIDTH, 0.16, 0.18]);
    addFloorBox([0, 0.01, REPOSITORY_BACK_Z - 0.12], [REPOSITORY_WIDTH - 0.3, 0.03, 0.24]);
    const floorGeo = mergeGeometries(floorGeos, false);
    floorGeos.forEach((g) => g.dispose());
    floorGeo.computeBoundingBox();
    floorGeo.computeBoundingSphere();

    const wallGeos: THREE.BufferGeometry[] = [];
    const addWoodWall = (
      pos: [number, number, number],
      size: [number, number, number],
      worldW: number,
      worldH: number,
      offU: number,
      offV: number,
    ) => {
      const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
      const sx = worldW / 1.1;
      const sy = worldH / 1.1;
      const ox = offU / 1.1;
      const oy = offV / 1.1;
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * sx + ox, uv.getY(i) * sy + oy);
      }
      uv.needsUpdate = true;
      g.translate(pos[0], pos[1], pos[2]);
      wallGeos.push(g);
    };

    // Unify the entire Repository front wall from corner to corner (-REPOSITORY_WIDTH/2
    // to +REPOSITORY_WIDTH/2) on a single flush plane (Z = 6.09..6.19) so it cleanly
    // covers Carrel's front baffle (+6.18, including its ±0.12m side wings) with zero
    // exposed plaster strips, step seams, or UV shifts.
    const frontSideWidth = (REPOSITORY_WIDTH - DOOR_OPENING_WIDTH) / 2;
    const frontWallZ = REPOSITORY_FRONT_Z + 0.14;
    const frontWallDepth = 0.10;
    const frontHeaderHeight = REPOSITORY_WALL_TOP - DOOR_OPENING_HEIGHT;
    const frontHeaderOffV = DOOR_OPENING_HEIGHT + REPOSITORY_SEAM_OVERLAP / 2;
    addWoodWall(
      [
        DOOR_OPENING_CENTER_X - DOOR_OPENING_WIDTH / 2 - frontSideWidth / 2,
        REPOSITORY_WALL_HEIGHT / 2,
        frontWallZ,
      ],
      [frontSideWidth, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, frontWallDepth],
      frontSideWidth,
      REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
      -REPOSITORY_WIDTH / 2,
      0,
    );
    addWoodWall(
      [
        DOOR_OPENING_CENTER_X + DOOR_OPENING_WIDTH / 2 + frontSideWidth / 2,
        REPOSITORY_WALL_HEIGHT / 2,
        frontWallZ,
      ],
      [frontSideWidth, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, frontWallDepth],
      frontSideWidth,
      REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
      DOOR_OPENING_WIDTH / 2,
      0,
    );
    addWoodWall(
      [
        DOOR_OPENING_CENTER_X,
        DOOR_OPENING_HEIGHT + frontHeaderHeight / 2,
        frontWallZ,
      ],
      [DOOR_OPENING_WIDTH, frontHeaderHeight, frontWallDepth],
      DOOR_OPENING_WIDTH,
      frontHeaderHeight,
      -DOOR_OPENING_WIDTH / 2,
      frontHeaderOffV,
    );

    const sideWalls = [
      { wallX: -REPOSITORY_WIDTH / 2 + REPOSITORY_SIDE_WALL_INSET, openingCenterZ: REPOSITORY_LEFT_DOOR_CENTER_Z },
      { wallX: REPOSITORY_WIDTH / 2 - REPOSITORY_SIDE_WALL_INSET, openingCenterZ: REPOSITORY_RIGHT_DOOR_CENTER_Z },
    ];
    for (const { wallX, openingCenterZ } of sideWalls) {
      const openingMinZ = openingCenterZ - REPOSITORY_DOOR_OPENING_WIDTH / 2;
      const openingMaxZ = openingCenterZ + REPOSITORY_DOOR_OPENING_WIDTH / 2;
      const frontSectionDepth = openingMinZ - REPOSITORY_FRONT_Z;
      const rearSectionDepth = REPOSITORY_BACK_Z - openingMaxZ;
      if (frontSectionDepth > 0) {
        addWoodWall(
          [wallX, REPOSITORY_WALL_HEIGHT / 2, REPOSITORY_FRONT_Z + frontSectionDepth / 2],
          [0.18, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, frontSectionDepth],
          frontSectionDepth,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          REPOSITORY_FRONT_Z,
          0,
        );
      }
      if (rearSectionDepth > 0) {
        addWoodWall(
          [wallX, REPOSITORY_WALL_HEIGHT / 2, openingMaxZ + rearSectionDepth / 2],
          [0.18, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, rearSectionDepth],
          rearSectionDepth,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          openingMaxZ,
          0,
        );
      }
      addWoodWall(
        [
          wallX,
          REPOSITORY_DOOR_OPENING_HEIGHT + (REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT) / 2,
          openingCenterZ,
        ],
        [0.18, REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT, REPOSITORY_DOOR_OPENING_WIDTH],
        REPOSITORY_DOOR_OPENING_WIDTH,
        REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT,
        openingMinZ,
        REPOSITORY_DOOR_OPENING_HEIGHT + REPOSITORY_SEAM_OVERLAP / 2,
      );
    }

    addWoodWall(
      [0, REPOSITORY_WALL_HEIGHT / 2, REPOSITORY_BACK_Z + 0.09],
      [REPOSITORY_WIDTH, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18],
      REPOSITORY_WIDTH,
      REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
      -REPOSITORY_WIDTH / 2,
      0,
    );

    // Each wall panel is already authored as a spatially coherent box. Keep
    // those boxes separate so Three can cull the rear and side walls on their
    // own instead of submitting the entire room-sized merged envelope.
    for (const geometry of wallGeos) {
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    return { floorGeo, wallGeos };
  }, []);

  useEffect(() => () => {
    mergedEnvelope.floorGeo.dispose();
    mergedEnvelope.wallGeos.forEach(geometry => geometry.dispose());
    materials.floor.dispose();
    materials.wood.dispose();
    materials.ceiling.dispose();
  }, [mergedEnvelope, materials]);

  return (
    <group>
      <mesh
        geometry={mergedEnvelope.floorGeo}
        material={materials.floor}
        castShadow
        receiveShadow
      />

      <ArchiveFloorAgingOverlay
        width={REPOSITORY_WIDTH}
        backZ={REPOSITORY_FRONT_Z}
        frontZ={REPOSITORY_BACK_Z}
        centerZ={REPOSITORY_CENTER_Z}
        opacityMultiplier={0.15}
      />

      {mergedEnvelope.wallGeos.map((geometry, index) => (
        <mesh key={index} name={`repository-wall-partition-${index}`}
          geometry={geometry} material={materials.wood} castShadow receiveShadow />
      ))}

      <mesh
        position={[0, ROOM_HEIGHT + 0.04, REPOSITORY_CENTER_Z]}
        material={materials.ceiling}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_WIDTH, 0.08, REPOSITORY_DEPTH]}
        />
      </mesh>
    </group>
  );
}

/* ============================================================
   REPOSITORY DOORS & THRESHOLDS
   ============================================================ */
const REPOSITORY_DOOR_WALNUT = "#352116";
const REPOSITORY_DOOR_ROUGHNESS = 0.34;
const REPOSITORY_DOOR_LUMA_REF = 0.24;

const SIMPLIFIED_REPOSITORY_MATERIAL_CACHE = new WeakMap<
  THREE.Material,
  THREE.Material
>();
const ownedRepositoryMaterials = new Set<THREE.Material>();

function simplifyRepositoryMaterial(material: THREE.Material): THREE.Material {
  const cached = SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.get(material);
  if (cached) { ownedRepositoryMaterials.add(cached); return cached; }

  const matName = (material.name || "").toLowerCase();
  const origPhys = material as THREE.MeshPhysicalMaterial;
  const isGlass =
    matName.includes("glass") ||
    origPhys.transparent ||
    origPhys.opacity < 0.99 ||
    (origPhys.isMeshPhysicalMaterial && origPhys.transmission > 0);

  let simplified: THREE.Material;

  if (isGlass) {
    // Clear, restrained architectural glass: zero diffuse albedo eliminates milky/frosted
    // haze under pendant and flashlight illumination, while clearcoat + IOR 1.5 + envMap
    // provide crisp Fresnel reflections without obscuring visibility through the panes.
    const glass = new THREE.MeshPhysicalMaterial({
      name: (origPhys.name || "door_glass") + "_clear_glazing",
      color: new THREE.Color("#000000"),
      map: null,
      alphaMap: null,
      normalMap: null,
      roughness: 0.035,
      metalness: 0.0,
      reflectivity: 0.9,
      ior: 1.5,
      transmission: 0,
      thickness: 0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      specularIntensity: 1.0,
      specularColor: new THREE.Color("#ffffff"),
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    glass.userData = { isArchitecturalMaterial: true, preventSanitization: true };
    SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.set(material, glass);
    ownedRepositoryMaterials.add(glass);
    return glass;
  }

  if ((material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
    const orig = material as THREE.MeshPhysicalMaterial;
    const std = new THREE.MeshStandardMaterial({
      color: orig.color ? orig.color.clone() : new THREE.Color(1, 1, 1),
      map: orig.map,
      normalMap: orig.normalMap,
      normalScale: orig.normalScale ? orig.normalScale.clone() : new THREE.Vector2(1, 1),
      roughnessMap: orig.roughnessMap,
      roughness: orig.roughness ?? 0.7,
      metalness: 0,
      aoMap: orig.aoMap,
      aoMapIntensity: orig.aoMapIntensity ?? 1.0,
      transparent: false,
      opacity: 1.0,
      side: orig.side ?? THREE.FrontSide,
    });
    std.name = (orig.name || "simplified") + "_standard";
    simplified = std;
  } else {
    simplified = material.clone();
  }

  // Repository double doors: harmonize the bright oak scan with the deep
  // mahogany-walnut Repository paneling while keeping carved relief and sheen.
  applyCorridorWalnut(
    simplified,
    REPOSITORY_DOOR_WALNUT,
    REPOSITORY_DOOR_ROUGHNESS,
    0.24,
    REPOSITORY_DOOR_LUMA_REF,
  );
  if (simplified instanceof THREE.MeshStandardMaterial) {
    simplified.roughness = REPOSITORY_DOOR_ROUGHNESS;
    simplified.envMapIntensity = 1.1;
  }
  SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.set(material, simplified);
  ownedRepositoryMaterials.add(simplified);
  return simplified;
}

function simplifyRepositoryMeshMaterials(
  material: THREE.Material | THREE.Material[],
): THREE.Material | THREE.Material[] {
  return Array.isArray(material)
    ? material.map(simplifyRepositoryMaterial)
    : simplifyRepositoryMaterial(material);
}

const REPOSITORY_DOOR_TEMPLATE_CACHE = new Map<string, THREE.Group>();
const doorFrameSimplifier = new SimplifyModifier();
const DOOR_FRAME_LOD_CACHE = new WeakMap<THREE.BufferGeometry, Promise<THREE.BufferGeometry>>();

function getSimplifiedDoorFrameGeometry(sourceGeometry: THREE.BufferGeometry, removeCount: number) {
  let cached = DOOR_FRAME_LOD_CACHE.get(sourceGeometry);
  if (!cached) {
    cached = Promise.resolve(
      doorFrameSimplifier.modify(sourceGeometry, removeCount) as unknown as
        | Promise<THREE.BufferGeometry>
        | THREE.BufferGeometry,
    );
    DOOR_FRAME_LOD_CACHE.set(sourceGeometry, cached);
  }
  return cached;
}

function attachRepositoryDoorFrameLod(frameMesh: THREE.Mesh, distanceThreshold = 7.0) {
  const parent = frameMesh.parent;
  if (!parent || parent instanceof THREE.LOD) return;
  const posAttr = frameMesh.geometry?.getAttribute("position");
  const idx = frameMesh.geometry?.getIndex();
  const triCount = idx ? idx.count / 3 : (posAttr ? posAttr.count / 3 : 0);
  if (!posAttr || triCount < 20_000) return;

  const lod = new THREE.LOD();
  lod.name = `${frameMesh.name || "EntranceDoorsFrame"}_LOD`;
  lod.position.copy(frameMesh.position);
  lod.rotation.copy(frameMesh.rotation);
  lod.scale.copy(frameMesh.scale);
  lod.matrixAutoUpdate = frameMesh.matrixAutoUpdate;

  frameMesh.position.set(0, 0, 0);
  frameMesh.rotation.set(0, 0, 0);
  frameMesh.scale.set(1, 1, 1);
  frameMesh.matrixAutoUpdate = true;

  parent.add(lod);
  lod.addLevel(frameMesh, 0);

  const removeCount = Math.floor(posAttr.count * 0.85);
  void getSimplifiedDoorFrameGeometry(frameMesh.geometry, removeCount)
    .then((simplifiedTemplate) => {
      if (!lod.parent) return;
      const farMesh = new THREE.Mesh(simplifiedTemplate.clone(), frameMesh.material);
      farMesh.name = `${frameMesh.name || "EntranceDoorsFrame"}_Far`;
      farMesh.castShadow = frameMesh.castShadow;
      farMesh.receiveShadow = frameMesh.receiveShadow;
      farMesh.userData = { ...frameMesh.userData };
      lod.addLevel(farMesh, distanceThreshold);
    })
    .catch(() => {
      // Keep full-detail frame if WASM simplifier is unavailable.
    });
}

function getRepositoryDoorTemplate(
  scene: THREE.Group,
  path: string,
  targetHeight: number,
): THREE.Group {
  const cacheKey = `${path}:${targetHeight}`;
  const existing = REPOSITORY_DOOR_TEMPLATE_CACHE.get(cacheKey);
  if (existing) return existing;

  const template = scene.clone(true);
  const denseFrames: THREE.Mesh[] = [];
  template.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    // The source asset ships a second, frame-mounted glazing sheet that spans the whole
    // aperture behind the leaves. It is not part of the door joinery: stacked in front of
    // the leaf panes it doubled the haze, and it left a film across the opening when the
    // doors were open. The leaves carry their own glazing, so the sheet is removed.
    if (child.name.includes("Glass") && (child.parent?.name || "").includes("Frame")) {
      child.visible = false;
      child.castShadow = false;
      child.receiveShadow = false;
      return;
    }
    const isFrame = child.name.includes("Frame") || (child.parent?.name || "").includes("Frame");
    child.material = simplifyRepositoryMeshMaterials(child.material);
    const hasGlass = (Array.isArray(child.material) ? child.material : [child.material]).some((m) => m.transparent);
    child.castShadow = !isFrame && !hasGlass;
    child.receiveShadow = true;
    if (isFrame && !hasGlass) denseFrames.push(child);
  });
  for (const frame of denseFrames) attachRepositoryDoorFrameLod(frame);

  const bounds = new THREE.Box3().setFromObject(template);
  const size = new THREE.Vector3();
  bounds.getSize(size);

  if (size.y > 0.0001) {
    template.scale.setScalar(targetHeight / size.y);
  }

  REPOSITORY_DOOR_TEMPLATE_CACHE.set(cacheKey, template);
  return template;
}

export function RepositoryDoorAsset({
  path,
  position,
  targetHeight,
  rotation,
  userData,
  children,
}: {
  path: string;
  position: [number, number, number];
  targetHeight: number;
  rotation: [number, number, number];
  userData?: Record<string, unknown>;
  children?: React.ReactNode;
}) {
  const { scene } = useGLTF(path);
  const object = useMemo(() => {
    const template = getRepositoryDoorTemplate(scene, path, targetHeight);
    return template.clone(true);
  }, [scene, path, targetHeight]);

  return (
    <group position={position} rotation={rotation} userData={userData}>
      <primitive object={object} />
      {children}
    </group>
  );
}

export function RepositoryDoubleDoorAsset({
  corridorDoorOpen = true,
  position,
  rotation,
  interactableId,
}: {
  corridorDoorOpen?: boolean;
  position: [number, number, number];
  rotation: [number, number, number];
  interactableId: string;
}) {
  const { scene } = useGLTF("/objects/repository/classic_wooden_double_door_-_4096px2.glb");
  const leftDoorRef = useRef<THREE.Object3D | null>(null);
  const rightDoorRef = useRef<THREE.Object3D | null>(null);
  const isMovingRef = useRef(false);
  const restoreMount = useArchiveInteractionState()?.independentLifecycle;
  const mountOpen = useRef(corridorDoorOpen);

  const object = useMemo(() => {
    const cloned = scene.clone(true);
    const denseFrames: THREE.Mesh[] = [];
    cloned.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        // Remove the redundant frame-mounted glazing sheet (see getRepositoryDoorTemplate).
        if (child.name.includes("Glass") && (child.parent?.name || "").includes("Frame")) {
          child.visible = false;
          child.castShadow = false;
          child.receiveShadow = false;
          return;
        }
        const isFrame = child.name.includes("Frame") || (child.parent?.name || "").includes("Frame");
        child.material = simplifyRepositoryMeshMaterials(child.material);
        const hasGlass = (Array.isArray(child.material) ? child.material : [child.material]).some((m) => m.transparent);
        child.castShadow = !isFrame && !hasGlass;
        child.receiveShadow = true;
        if (isFrame && !hasGlass) denseFrames.push(child);
      }
    });
    for (const frame of denseFrames) attachRepositoryDoorFrameLod(frame);

    const bounds = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const targetHeight = REPOSITORY_DOOR_TARGET_HEIGHT;
    const scale = size.y > 0.0001 ? targetHeight / size.y : 1;
    cloned.scale.setScalar(scale);

    return cloned;
  }, [scene]);

  useEffect(() => {
    leftDoorRef.current = object.getObjectByName("EntranceDoorLeft") ?? null;
    rightDoorRef.current = object.getObjectByName("EntranceDoorRight") ?? null;
    if (restoreMount) {
      if (leftDoorRef.current) leftDoorRef.current.rotation.z = mountOpen.current ? -Math.PI * 0.48 : 0;
      if (rightDoorRef.current) rightDoorRef.current.rotation.z = mountOpen.current ? Math.PI * 0.48 : 0;
    }
    return () => {
      leftDoorRef.current = null;
      rightDoorRef.current = null;
    };
  }, [object, restoreMount]);

  useFrame((state, delta) => {
    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;
    if (!leftDoor || !rightDoor) return;

    const targetLeft = corridorDoorOpen ? -Math.PI * 0.48 : 0;
    const targetRight = corridorDoorOpen ? Math.PI * 0.48 : 0;

    const prevLeft = leftDoor.rotation.z;
    const prevRight = rightDoor.rotation.z;
    springObjectAxis(leftDoor, "rotation", "z", targetLeft, delta, 7);
    springObjectAxis(rightDoor, "rotation", "z", targetRight, delta, 7);
    const moved = Math.abs(leftDoor.rotation.z - prevLeft) > 0.0001 || Math.abs(rightDoor.rotation.z - prevRight) > 0.0001;

    if (moved) {
      isMovingRef.current = true;
      leftDoor.updateWorldMatrix(true, true);
      rightDoor.updateWorldMatrix(true, true);
      invalidateMovingShadowCaster(object, state.gl);
    } else if (isMovingRef.current) {
      // Authoritative settle frame
      isMovingRef.current = false;
      leftDoor.updateWorldMatrix(true, true);
      rightDoor.updateWorldMatrix(true, true);
      invalidateMovingShadowCaster(object, state.gl);
    }
  });

  return (
    <group
      position={position}
      rotation={rotation}
    >
      <primitive object={object} />
      <mesh
        position={[0, REPOSITORY_DOOR_TARGET_HEIGHT / 2, 0]}
        userData={{ interactable: interactableId }}
      >
        <boxGeometry args={[0.3, REPOSITORY_DOOR_TARGET_HEIGHT, REPOSITORY_DOOR_OPENING_WIDTH]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function RepositoryEastDoubleDoorAsset({
  corridorDoorOpen = true,
}: {
  corridorDoorOpen?: boolean;
}) {
  return (
    <RepositoryDoubleDoorAsset
      corridorDoorOpen={corridorDoorOpen}
      position={[
        REPOSITORY_WIDTH / 2 - 0.06,
        ROOM_FLOOR_Y,
        REPOSITORY_CENTER_Z + 0.2,
      ]}
      rotation={[0, -Math.PI / 2, 0]}
      interactableId="repository-corridor-door"
    />
  );
}

export function RepositorySideDoors({
  corridorDoorOpen = true,
  westCorridorDoorOpen = true,
}: {
  corridorDoorOpen?: boolean;
  westCorridorDoorOpen?: boolean;
} = {}) {
  return (
    <group>
      <RepositoryDoubleDoorAsset
        corridorDoorOpen={westCorridorDoorOpen}
        position={[
          -REPOSITORY_WIDTH / 2 + 0.06,
          ROOM_FLOOR_Y,
          REPOSITORY_CENTER_Z - 0.2,
        ]}
        rotation={[0, Math.PI / 2, 0]}
        interactableId="repository-west-corridor-door"
      />
      <RepositoryEastDoubleDoorAsset corridorDoorOpen={corridorDoorOpen} />
    </group>
  );
}

/* ============================================================
   ARCHIVE REPOSITORY ZONE ORCHESTRATION
   ============================================================ */
export interface ArchiveRepositoryZoneProps {
  isSeated?: boolean;
  seatedChairId?: string | null;
  corridorDoorOpen?: boolean;
  westCorridorDoorOpen?: boolean;
}

/* ============================================================
   DOUBLE-DOOR SCONCES
   The carrel's antique wall light — authored model, cloned materials and
   its paired up/down practical spotlights — repeated symmetrically on the
   Repository's east and west paneling either side of each double-door
   surround. Mounted at the carrel's 1.55 m centre height, flush to the wall
   face and 0.44 m clear of the architraves (east z 8.48 .. 11.92, west
   z 8.08 .. 11.52).
   ============================================================ */
const REPOSITORY_DOOR_SCONCE_WALL_FACE =
  REPOSITORY_WIDTH / 2 - REPOSITORY_SIDE_WALL_INSET - 0.09; // 4.37
const REPOSITORY_DOOR_SCONCE_MOUNT_OFFSET =
  0.18; // half the fixture depth, so the back plate sits on the paneling
const REPOSITORY_DOOR_SCONCE_MOUNT_Y = 1.55; // matches both carrel sconces
const REPOSITORY_DOOR_SCONCE_OFFSET_Z = 2.3; // 0.44 m beyond the door casing, mirrored about its centre

function RepositoryDoorSconcePair({
  side,
  centerZ,
}: {
  side: 1 | -1;
  centerZ: number;
}) {
  const x = side * (REPOSITORY_DOOR_SCONCE_WALL_FACE - REPOSITORY_DOOR_SCONCE_MOUNT_OFFSET);
  const rotation: [number, number, number] = [0, (side * Math.PI) / 2, 0];
  return (
    <>
      <WallSconceAsset
        position={[x, REPOSITORY_DOOR_SCONCE_MOUNT_Y, centerZ - REPOSITORY_DOOR_SCONCE_OFFSET_Z]}
        rotation={rotation}
        hasPracticalLight
      />
      <WallSconceAsset
        position={[x, REPOSITORY_DOOR_SCONCE_MOUNT_Y, centerZ + REPOSITORY_DOOR_SCONCE_OFFSET_Z]}
        rotation={rotation}
        hasPracticalLight
      />
    </>
  );
}

export function RepositoryDoorSconces() {
  return (
    <group name="repository-door-sconces">
      <group name="repository-corridor-door-sconces">
        <RepositoryDoorSconcePair side={1} centerZ={REPOSITORY_RIGHT_DOOR_CENTER_Z} />
      </group>
      <group name="repository-west-door-sconces">
        <RepositoryDoorSconcePair side={-1} centerZ={REPOSITORY_LEFT_DOOR_CENTER_Z} />
      </group>
    </group>
  );
}

export default function ArchiveRepositoryZone({
  isSeated = false,
  seatedChairId = null,
  corridorDoorOpen = true,
  westCorridorDoorOpen = true,
}: ArchiveRepositoryZoneProps) {
  useEffect(() => {
    archiveLifecycle.reportComponentReady("repository");
    if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
      (window as unknown as { __setRepositoryPropBatching?: typeof setRepositoryPropBatching }).__setRepositoryPropBatching = setRepositoryPropBatching;
    }
    return () => {
      ownedRepositoryMaterials.forEach(material => material.dispose());
      ownedRepositoryMaterials.clear();
      if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
        delete (window as unknown as { __setRepositoryPropBatching?: typeof setRepositoryPropBatching }).__setRepositoryPropBatching;
      }
    };
  }, []);

  return (
    <group name="archive-repository-zone">
      <group name="repository-room">
        <ArchiveRepositoryEnvelope />
        <RepositoryNewBookshelves />
        <RepositoryCircularShelfContents />
        <RepositoryExaminationDeskStation />
        <RepositoryReelStation isSeated={isSeated} seatedChairId={seatedChairId} />
        <RepositoryCeilingLamp corridorDoorOpen={corridorDoorOpen} />
        <RepositoryUVStation />
        <RepositoryUVWallLamp />
        <RepositorySideDoors corridorDoorOpen={corridorDoorOpen} westCorridorDoorOpen={westCorridorDoorOpen} />
        <RepositoryDoorSconces />
      </group>

    </group>
  );
}
