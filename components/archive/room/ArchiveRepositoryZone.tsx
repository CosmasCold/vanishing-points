"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import { buildFlowerStyleCeilingLamp } from "../corridor/ArchiveCorridorNetwork";
import {
  ROOM_FLOOR_Y,
  ROOM_WIDTH,
  ROOM_HEIGHT,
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
  REPOSITORY_CEILING_LIGHT_POSITION,
  REPOSITORY_DOOR_TARGET_HEIGHT,
  REPOSITORY_DOOR_OPENING_WIDTH,
  REPOSITORY_DOOR_OPENING_HEIGHT,
  REPOSITORY_LEFT_DOOR_CENTER_Z,
  REPOSITORY_RIGHT_DOOR_CENTER_Z,
  STATIC_ASSET_BAKE_CACHE,
  REPOSITORY_SHELF_PROP_TEMPLATE_CACHE,
  optimizeArchivalMaterial,
  applyArchiveUvTransform,
  HalationCorona,
  ArchiveFloorAgingOverlay,
} from "./ArchiveRoomShared";
import { ChairAsset } from "./ArchiveCarrelZone";

useGLTF.preload("/objects/repository/circular_wooden_bookshelf.glb");
useGLTF.preload("/objects/repository/artifactbookshelf.glb");
useGLTF.preload("/objects/repository/game_ready_pbr_microscope.glb");
useGLTF.preload("/objects/repository/pestle_and_mortar.glb");
useGLTF.preload("/objects/repository/reel-to-reel_tape_recorder.glb");
useGLTF.preload("/objects/repository/vintage_radio.glb");
useGLTF.preload("/objects/repository/camera.glb");
useGLTF.preload("/objects/repository/latex_gloves_fallen.glb");
useGLTF.preload("/objects/repository/electronic_scale.glb");
useGLTF.preload("/objects/repository/digital_measuring_caliper_preciva.glb");
useGLTF.preload("/objects/repository/1920s_gooseneck_desk_lamp.glb");
useGLTF.preload("/objects/repository/vintage_wooden_table_with_lower_shelf.glb");
useGLTF.preload("/objects/repository/ceiling_lamp_flower_style.glb");
useGLTF.preload("/objects/repository/sci-fi_wall_light.glb");
useGLTF.preload("/objects/repository/classic_wooden_double_door_-_4096px2.glb");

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
}) {
  const spotRef = useRef<THREE.SpotLight>(null);

  useEffect(() => {
    if (!castShadow) return;
    const timer = setTimeout(() => {
      if (spotRef.current) {
        spotRef.current.shadow.autoUpdate = false;
        spotRef.current.shadow.needsUpdate = true;
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [castShadow]);

  useEffect(() => {
    if (!castShadow) return;
    if (spotRef.current) {
      spotRef.current.shadow.needsUpdate = true;
    }
  }, [corridorDoorOpen, castShadow]);

  return (
    <spotLight
      ref={spotRef}
      map={cookieTexture ?? undefined}
      position={position}
      target-position={targetPosition}
      intensity={intensity}
      distance={distance}
      angle={angle}
      penumbra={penumbra}
      decay={2}
      color={color}
      castShadow={castShadow}
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-bias={-0.00005}
      shadow-normalBias={0.022}
      shadow-camera-near={0.1}
      shadow-camera-far={distance}
    />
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
    const cacheKey = `${path}:deflected:${targetHeight}`;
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
export function getRepositoryShelfPropTemplate(
  scene: THREE.Group,
  path: string,
  targetSize: number,
  keepPositiveXOnly: boolean,
): THREE.Group {
  const cacheKey = `${path}:${targetSize}:${keepPositiveXOnly}`;
  const existing = REPOSITORY_SHELF_PROP_TEMPLATE_CACHE.get(cacheKey);
  if (existing) {
    return existing;
  }

  scene.updateMatrixWorld(true);
  const baked = new THREE.Group();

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

  const object = useMemo(() => {
    const template = getRepositoryShelfPropTemplate(
      scene,
      path,
      targetSize,
      keepPositiveXOnly,
    );
    return template.clone(true);
  }, [scene, path, targetSize, keepPositiveXOnly]);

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
            roughness: isTableMesh ? 0.34 : 0.38,
            roughnessMap: m.roughnessMap,
            metalness: 0.0,
            metalnessMap: m.metalnessMap,
            normalMap: m.normalMap,
            normalScale: new THREE.Vector2(0.55, 0.55),
            clearcoat: 0.42,
            clearcoatRoughness: 0.20,
            aoMap: m.aoMap,
            aoMapIntensity: 0.25,
          });
          optimizeArchivalMaterial(tablePhys, {
            anisotropy: 16,
            clearcoat: 0.42,
            clearcoatRoughness: 0.20,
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
    return makeProp(variant, 0.62);
  }, [lampScene, makeProp]);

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
      >
        <primitive object={lamp} />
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

export function RepositoryCeilingLamp() {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");

  const lamp = useMemo(() => buildFlowerStyleCeilingLamp(scene), [scene]);

  return (
    <group
      position={REPOSITORY_CEILING_LAMP_POSITION}
      name="repository-ceiling-lamp"
    >
      <primitive object={lamp} />
      <HalationCorona
        position={[0, -1.05, 0]}
        scale={[1.15, 1.15]}
        color="#ffcc77"
        intensity={0.22}
        visible={true}
      />
    </group>
  );
}

export function RepositoryUVWallLamp() {
  const { scene } = useGLTF("/objects/repository/sci-fi_wall_light.glb");
  const [uvOn, setUvOn] = useState(false);
  const target = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const toggle = () => setUvOn((on) => !on);
    window.addEventListener("repository:toggle-uv", toggle);
    return () => window.removeEventListener("repository:toggle-uv", toggle);
  }, []);

  const lamp = useMemo(() => {
    const source = scene.clone(true);
    source.updateMatrixWorld(true);

    source.traverse((child) => {
      if (child instanceof THREE.Light) {
        child.visible = false;
        child.intensity = 0;
        return;
      }

      if (!(child instanceof THREE.Mesh)) return;

      child.castShadow = true;
      child.receiveShadow = true;

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      const nextMaterials = materials.map((material) => {
        const next = material.clone();
        if ("emissiveIntensity" in next) {
          next.emissiveIntensity = 0;
        }
        if ("emissiveMap" in next) {
          next.emissiveMap = null;
        }
        return next;
      });

      child.material = Array.isArray(child.material)
        ? nextMaterials
        : nextMaterials[0];
    });

    return source;
  }, [scene]);

  const stationX = REPOSITORY_WIDTH / 2 - 2.75;
  const wallY = ROOM_FLOOR_Y + 1.6548;
  const wallZ = REPOSITORY_FRONT_Z + 0.159;

  return (
    <group
      position={[stationX, wallY, wallZ]}
      rotation={[0, Math.PI, 0]}
      scale={0.5}
      name="repository-uv-wall-lamp"
      userData={{ interactable: "repository-uv-lamp" }}
    >
      <primitive object={lamp} />
      <primitive object={target} position={[0, -0.95, -0.95]} />
      <spotLight
        position={[0, 0, -0.12]}
        target={target}
        color="#756cff"
        intensity={uvOn ? 24 : 0}
        distance={4.0}
        angle={0.72}
        penumbra={0.62}
        decay={2}
        castShadow={false}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.01}
        shadow-camera-far={3.5}
        shadow-bias={-0.00015}
        shadow-normalBias={0.015}
      />
      <HalationCorona
        position={[0, 0, -0.22]}
        scale={[0.85, 0.85]}
        color="#8855ff"
        intensity={uvOn ? 0.42 : 0}
        visible={uvOn}
      />
    </group>
  );
}

/* ============================================================
   REPOSITORY ENVELOPE (WALLS, FLOOR, CEILING)
   ============================================================ */
export function ArchiveRepositoryEnvelope() {
  const materials = useMemo(() => {
    const floorDiffuse = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
      {
        colorSpace: THREE.SRGBColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [REPOSITORY_DEPTH / 1.75, REPOSITORY_WIDTH / 1.75],
        anisotropy: 8,
      },
    );
    const floorNormal = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [REPOSITORY_DEPTH / 1.75, REPOSITORY_WIDTH / 1.75],
        anisotropy: 8,
      },
    );
    const floorArm = getSharedTexture(
      "/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg",
      {
        colorSpace: THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        repeat: [REPOSITORY_DEPTH / 1.75, REPOSITORY_WIDTH / 1.75],
        anisotropy: 8,
      },
    );

    const floor = new THREE.MeshPhysicalMaterial({
      map: floorDiffuse,
      normalMap: floorNormal,
      roughnessMap: floorArm,
      metalnessMap: floorArm,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.50,
      clearcoatRoughness: 0.16,
      normalScale: new THREE.Vector2(0.42, 0.42),
    });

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

    const makeRepositoryWoodMaterial = (
      worldWidth: number,
      worldHeight: number,
      worldOffsetU = 0,
      worldOffsetV = 0,
    ) => {
      const material = new THREE.MeshStandardMaterial({
        map: repositoryWoodBaseColor,
        normalMap: repositoryWoodNormal,
        roughnessMap: repositoryWoodMetallicRoughness,
        color: "#6b3f25",
        roughness: 0.82,
        metalness: 0,
        normalScale: new THREE.Vector2(0.55, 0.55),
      });

      applyArchiveUvTransform(
        material,
        worldWidth / 1.1,
        worldHeight / 1.1,
        worldOffsetU / 1.1,
        worldOffsetV / 1.1,
        "archive-repository-wood-uv-v1",
      );

      material.onBeforeCompile = (shader) => {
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

      material.customProgramCacheKey = () =>
        "archive-repository-aged-wood-v2";

      return material;
    };

    const ceiling = new THREE.MeshStandardMaterial({
      color: "#5a4a3c",
      roughness: 0.88,
      metalness: 0,
    });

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

    return { floor, makeRepositoryWoodMaterial, ceiling };
  }, []);

  return (
    <group>
      <mesh
        position={[0, -0.08, REPOSITORY_CENTER_Z]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[REPOSITORY_WIDTH, 0.16, REPOSITORY_DEPTH]} />
      </mesh>

      <ArchiveFloorAgingOverlay
        width={REPOSITORY_WIDTH}
        backZ={REPOSITORY_FRONT_Z}
        frontZ={REPOSITORY_BACK_Z}
        centerZ={REPOSITORY_CENTER_Z}
        opacityMultiplier={0.15}
      />

      <mesh
        position={[
          -REPOSITORY_RETURN_CENTER_X,
          -0.08,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_RETURN_WIDTH, 0.16, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          REPOSITORY_RETURN_CENTER_X,
          -0.08,
          REPOSITORY_FRONT_Z,
        ]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_RETURN_WIDTH, 0.16, 0.18]}
        />
      </mesh>

      <mesh
        position={[
          -REPOSITORY_RETURN_CENTER_X,
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_FRONT_Z + 0.03,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_RETURN_WIDTH,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          -REPOSITORY_WIDTH / 2,
          0,
        )}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_RETURN_WIDTH,
            REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
            0.22,
          ]}
        />
      </mesh>

      <mesh
        position={[
          REPOSITORY_RETURN_CENTER_X,
          REPOSITORY_WALL_HEIGHT / 2,
          REPOSITORY_FRONT_Z + 0.03,
        ]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_RETURN_WIDTH,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          ROOM_WIDTH / 2,
          0,
        )}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            REPOSITORY_RETURN_WIDTH,
            REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
            0.22,
          ]}
        />
      </mesh>

      {[
        {
          wallX: -REPOSITORY_WIDTH / 2 + REPOSITORY_SIDE_WALL_INSET,
          openingCenterZ: REPOSITORY_LEFT_DOOR_CENTER_Z,
        },
        {
          wallX: REPOSITORY_WIDTH / 2 - REPOSITORY_SIDE_WALL_INSET,
          openingCenterZ: REPOSITORY_RIGHT_DOOR_CENTER_Z,
        },
      ].map(({ wallX, openingCenterZ }) => {
        const openingMinZ =
          openingCenterZ - REPOSITORY_DOOR_OPENING_WIDTH / 2;
        const openingMaxZ =
          openingCenterZ + REPOSITORY_DOOR_OPENING_WIDTH / 2;
        const frontSectionDepth = openingMinZ - REPOSITORY_FRONT_Z;
        const rearSectionDepth = REPOSITORY_BACK_Z - openingMaxZ;

        return (
          <group key={wallX}>
            {frontSectionDepth > 0 && (
              <mesh
                position={[
                  wallX,
                  REPOSITORY_WALL_HEIGHT / 2,
                  REPOSITORY_FRONT_Z + frontSectionDepth / 2,
                ]}
                material={materials.makeRepositoryWoodMaterial(
                  frontSectionDepth,
                  REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
                  REPOSITORY_FRONT_Z,
                  0,
                )}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[0.18, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, frontSectionDepth]}
                />
              </mesh>
            )}

            {rearSectionDepth > 0 && (
              <mesh
                position={[
                  wallX,
                  REPOSITORY_WALL_HEIGHT / 2,
                  openingMaxZ + rearSectionDepth / 2,
                ]}
                material={materials.makeRepositoryWoodMaterial(
                  rearSectionDepth,
                  REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
                  openingMaxZ,
                  0,
                )}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[0.18, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, rearSectionDepth]}
                />
              </mesh>
            )}

            <mesh
              position={[
                wallX,
                REPOSITORY_DOOR_OPENING_HEIGHT +
                  (REPOSITORY_WALL_TOP -
                    REPOSITORY_DOOR_OPENING_HEIGHT) /
                    2,
                openingCenterZ,
              ]}
              material={materials.makeRepositoryWoodMaterial(
                REPOSITORY_DOOR_OPENING_WIDTH,
                REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT,
                openingMinZ,
                REPOSITORY_DOOR_OPENING_HEIGHT,
              )}
              castShadow
              receiveShadow
            >
              <boxGeometry
                args={[
                  0.18,
                  REPOSITORY_WALL_TOP - REPOSITORY_DOOR_OPENING_HEIGHT,
                  REPOSITORY_DOOR_OPENING_WIDTH,
                ]}
              />
            </mesh>
          </group>
        );
      })}

      <mesh
        position={[0, REPOSITORY_WALL_HEIGHT / 2, REPOSITORY_BACK_Z + 0.09]}
        material={materials.makeRepositoryWoodMaterial(
          REPOSITORY_WIDTH,
          REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP,
          -REPOSITORY_WIDTH / 2,
          0,
        )}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[REPOSITORY_WIDTH, REPOSITORY_WALL_HEIGHT + REPOSITORY_SEAM_OVERLAP, 0.18]}
        />
      </mesh>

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

      <mesh
        position={[0, 0.01, REPOSITORY_BACK_Z - 0.12]}
        material={materials.floor}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[REPOSITORY_WIDTH - 0.3, 0.03, 0.24]} />
      </mesh>
    </group>
  );
}

/* ============================================================
   REPOSITORY DOORS & THRESHOLDS
   ============================================================ */
const SIMPLIFIED_REPOSITORY_MATERIAL_CACHE = new WeakMap<
  THREE.Material,
  THREE.Material
>();

function simplifyRepositoryMaterial(material: THREE.Material): THREE.Material {
  const cached = SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.get(material);
  if (cached) return cached;

  const simplified = material.clone();
  const physical = simplified as THREE.MeshPhysicalMaterial;

  if (physical.isMeshPhysicalMaterial) {
    physical.clearcoat = 0;
    physical.clearcoatMap = null;
    physical.clearcoatNormalMap = null;
    physical.clearcoatRoughnessMap = null;

    physical.sheen = 0;
    physical.sheenColorMap = null;
    physical.sheenRoughnessMap = null;

    physical.iridescence = 0;
    physical.iridescenceMap = null;
    physical.iridescenceThicknessMap = null;

    physical.transmission = 0;
    physical.transmissionMap = null;
    physical.thickness = 0;
    physical.thicknessMap = null;

    physical.anisotropy = 0;
    physical.anisotropyMap = null;

    physical.specularIntensityMap = null;
    physical.specularColorMap = null;

    physical.metalness = 0;
    physical.metalnessMap = null;

    physical.emissiveMap = null;
    physical.emissiveIntensity = 0;
  }

  SIMPLIFIED_REPOSITORY_MATERIAL_CACHE.set(material, simplified);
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

function getRepositoryDoorTemplate(
  scene: THREE.Group,
  path: string,
  targetHeight: number,
): THREE.Group {
  const cacheKey = `${path}:${targetHeight}`;
  const existing = REPOSITORY_DOOR_TEMPLATE_CACHE.get(cacheKey);
  if (existing) return existing;

  const template = scene.clone(true);
  template.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.material = simplifyRepositoryMeshMaterials(child.material);
  });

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

export function RepositoryEastDoubleDoorAsset({
  corridorDoorOpen = true,
}: {
  corridorDoorOpen?: boolean;
}) {
  const { scene } = useGLTF("/objects/repository/classic_wooden_double_door_-_4096px2.glb");
  const leftDoorRef = useRef<THREE.Object3D | null>(null);
  const rightDoorRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = simplifyRepositoryMeshMaterials(child.material);
      }
    });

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
    return () => {
      leftDoorRef.current = null;
      rightDoorRef.current = null;
    };
  }, [object]);

  useFrame((_, delta) => {
    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;
    if (!leftDoor || !rightDoor) return;

    const blend = 1 - Math.exp(-3.5 * delta);
    const targetLeft = corridorDoorOpen ? -Math.PI * 0.48 : 0;
    const targetRight = corridorDoorOpen ? Math.PI * 0.48 : 0;

    leftDoor.rotation.z = THREE.MathUtils.lerp(leftDoor.rotation.z, targetLeft, blend);
    rightDoor.rotation.z = THREE.MathUtils.lerp(rightDoor.rotation.z, targetRight, blend);
  });

  return (
    <group
      position={[
        REPOSITORY_WIDTH / 2 - 0.06,
        ROOM_FLOOR_Y,
        REPOSITORY_CENTER_Z + 0.2,
      ]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      <primitive object={object} />
      <mesh
        position={[0, REPOSITORY_DOOR_TARGET_HEIGHT / 2, 0]}
        userData={{ interactable: "repository-corridor-door" }}
      >
        <boxGeometry args={[0.3, REPOSITORY_DOOR_TARGET_HEIGHT, REPOSITORY_DOOR_OPENING_WIDTH]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function RepositorySideDoors({
  corridorDoorOpen = true,
}: {
  corridorDoorOpen?: boolean;
} = {}) {
  return (
    <group>
      <RepositoryDoorAsset
        path="/objects/repository/classic_wooden_double_door_-_4096px2.glb"
        position={[
          -REPOSITORY_WIDTH / 2 + 0.06,
          ROOM_FLOOR_Y,
          REPOSITORY_CENTER_Z - 0.2,
        ]}
        targetHeight={REPOSITORY_DOOR_TARGET_HEIGHT}
        rotation={[0, Math.PI / 2, 0]}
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
}

export default function ArchiveRepositoryZone({
  isSeated = false,
  seatedChairId = null,
  corridorDoorOpen = true,
}: ArchiveRepositoryZoneProps) {
  return (
    <group name="archive-repository-zone">
      <group name="repository-room">
        <ArchiveRepositoryEnvelope />
        <RepositoryNewBookshelves />
        <RepositoryCircularShelfContents />
        <RepositoryExaminationDeskStation />
        <RepositoryReelStation isSeated={isSeated} seatedChairId={seatedChairId} />
        <RepositoryCeilingLamp />
        <RepositoryUVStation />
        <RepositoryUVWallLamp />
        <RepositorySideDoors corridorDoorOpen={corridorDoorOpen} />
      </group>

      <pointLight
        position={REPOSITORY_CEILING_LIGHT_POSITION}
        intensity={4.8}
        distance={6.8}
        decay={2}
        color="#ffe5ab"
        castShadow={false}
      />

      <ArchivalCeilingSpotLight
        position={REPOSITORY_CEILING_LIGHT_POSITION}
        targetPosition={[0, 0.15, REPOSITORY_CENTER_Z]}
        intensity={5.8}
        distance={9.0}
        angle={Math.PI / 3.5}
        penumbra={0.90}
        color="#edc892"
        corridorDoorOpen={corridorDoorOpen}
        cookieTexture={undefined}
        castShadow={false}
      />
    </group>
  );
}
