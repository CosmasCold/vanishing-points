
import React, { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createCorniceGeometry, buildFlowerStyleCeilingLamp } from "./ArchiveCorridorNetwork";
import { applyBrassPatina, applyUnderRackGrime } from "../shaders/ArchiveAgingShaders";
import { getSharedTexture } from "@/lib/sharedTextureCache";

export interface RecordsRoomProps {

position?: [number, number, number];

rotationY?: number;

}

export const RECORDS_ROOM_WIDTH = 7.2;

export const RECORDS_ROOM_LENGTH = 9.0;

export const RECORDS_ROOM_HEIGHT = 3.6;

function RecordsRoomCeilingLamp({
  position,
  castShadow = false,
}: {
  position: [number, number, number];
  castShadow?: boolean;
}) {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");

  const lightTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(0, -3.2, 0);
    return target;
  }, []);

  const lamp = useMemo(() => buildFlowerStyleCeilingLamp(scene), [scene]);

  return (
    <group position={position} name="records-room-repository-ceiling-lamp">
      <primitive object={lamp} />
      <primitive object={lightTarget} />
      {/* Broad non-shadowing warm practical fill directly below fixture bulb (bulb center is at y = -1.05) */}
      <pointLight
        position={[0, -1.05, 0]}
        color="#ffe5ab"
        intensity={2.6}
        distance={5.5}
        decay={2}
        castShadow={false}
      />
      {/* Aimed downward spotlight creating directional cabinet and aisle shadows on key fixture */}
      {castShadow && (
        <spotLight
          position={[0, -1.05, 0]}
          target={lightTarget}
          color="#edc892"
          intensity={3.8}
          distance={6.5}
          angle={Math.PI / 3.6}
          penumbra={0.88}
          decay={2}
          castShadow={true}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.00012}
          shadow-normalBias={0.018}
          shadow-radius={3}
        />
      )}
    </group>
  );
}

const BOX_CARDBOARD_TINTS = ["#8e8473", "#837966", "#948a78", "#887e6a", "#8d8371"];

// Shared geometries for ArchivalDocumentBox
const boxBodyGeo = new THREE.BoxGeometry(0.32, 0.28, 0.44);
const boxLidGeo = new THREE.BoxGeometry(0.326, 0.058, 0.446);
const boxLabelGeo = new THREE.PlaneGeometry(0.16, 0.08);
const boxGrommetGeo = new THREE.RingGeometry(0.014, 0.024, 16);

// Shared materials for ArchivalDocumentBox with oxidized edges and fiber texture
const sharedBoxMaterials = BOX_CARDBOARD_TINTS.map((tint, idx) => {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint),
    roughness: 0.94,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vBoxLocalPos;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vBoxLocalPos = position;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vBoxLocalPos;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      // Edge yellowing, oxidation and corner darkening on archival boxes
      vec3 halfDim = vec3(0.16, 0.14, 0.22);
      vec3 distToEdge = halfDim - abs(vBoxLocalPos);
      float edgeProximity = min(distToEdge.x, min(distToEdge.y, distToEdge.z));
      float edgeOxidation = 1.0 - smoothstep(0.005, 0.045, edgeProximity);
      
      // Paper fiber tooth variation
      float fiberNoise = sin(vBoxLocalPos.x * 120.0 + vBoxLocalPos.z * 110.0) * 0.02;
      vec3 oxidizedEdgeColor = diffuseColor.rgb * vec3(0.82, 0.74, 0.60) + vec3(0.02, 0.015, 0.005);
      diffuseColor.rgb = mix(diffuseColor.rgb, oxidizedEdgeColor, edgeOxidation * 0.65) + fiberNoise;`
    );
  };
  mat.customProgramCacheKey = () => `archive-document-box-aging-${idx}`;
  return mat;
});

const sharedLidMaterials = BOX_CARDBOARD_TINTS.map((tint, idx) => {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint).multiplyScalar(0.96),
    roughness: 0.92,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vLidLocalPos;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vLidLocalPos = position;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vLidLocalPos;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec3 halfDim = vec3(0.163, 0.029, 0.223);
      vec3 distToEdge = halfDim - abs(vLidLocalPos);
      float edgeProximity = min(distToEdge.x, min(distToEdge.y, distToEdge.z));
      float edgeOxidation = 1.0 - smoothstep(0.004, 0.035, edgeProximity);
      vec3 oxidizedEdgeColor = diffuseColor.rgb * vec3(0.80, 0.72, 0.58);
      diffuseColor.rgb = mix(diffuseColor.rgb, oxidizedEdgeColor, edgeOxidation * 0.70);`
    );
  };
  mat.customProgramCacheKey = () => `archive-document-lid-aging-${idx}`;
  return mat;
});

const sharedLabelMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#d4cbba"),
  roughness: 0.92,
  metalness: 0.0,
});
const sharedGrommetMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#655a46"),
  roughness: 0.38,
  metalness: 0.82,
});

// Shared geometries and materials for ArchivalStorageRack
const rackPostGeo = new THREE.BoxGeometry(0.05, 2.8, 0.05);
const rackShelfGeo = new THREE.BoxGeometry(2.28, 0.04, 0.68);
const sharedMetalFrameMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#3a3d38"), // olive-dark institutional painted steel
  roughness: 0.60,
  metalness: 0.35,
});
applyUnderRackGrime(sharedMetalFrameMaterial, { floorY: 0.0, grimeHeight: 0.18, intensity: 0.75 });

const sharedShelfWoodMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#4d3b2c"),
  roughness: 0.74,
  metalness: 0.05,
});
applyUnderRackGrime(sharedShelfWoodMaterial, { floorY: 0.0, grimeHeight: 0.18, intensity: 0.65 });

const SHELF_LEVELS = [0.15, 0.75, 1.35, 1.95, 2.55];
const RACK_POST_OFFSETS: [number, number][] = [
  [-1.1, -0.32],
  [1.1, -0.32],
  [-1.1, 0.32],
  [1.1, 0.32],
];
const RACK_BOX_X_OFFSETS = [-0.8, -0.4, 0.0, 0.4, 0.8];

// Shared geometries and materials for FilingCabinetCluster
const cabinetCarcassGeo = new THREE.BoxGeometry(0.5, 1.7, 0.65);
const cabinetCapGeo = new THREE.BoxGeometry(0.51, 0.02, 0.66);
const drawerFaceGeo = new THREE.BoxGeometry(0.47, 0.375, 0.015);
const brassCardHolderGeo = new THREE.BoxGeometry(0.14, 0.055, 0.006);
const cardLabelInsertGeo = new THREE.PlaneGeometry(0.12, 0.042);
const brassCupHandleGeo = new THREE.BoxGeometry(0.13, 0.035, 0.022);

const sharedCabinetMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#3e423d"), // institutional olive-tinted painted steel
  roughness: 0.50,
  metalness: 0.32,
});

const sharedDrawerFaceMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#363a34"), // recessed drawer panel face
  roughness: 0.48,
  metalness: 0.30,
});
sharedDrawerFaceMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    "#include <common>",
    `#include <common>
    varying vec3 vDrawerFaceLocalPos;`
  );
  shader.vertexShader = shader.vertexShader.replace(
    "#include <begin_vertex>",
    `#include <begin_vertex>
    vDrawerFaceLocalPos = position;`
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <common>",
    `#include <common>
    varying vec3 vDrawerFaceLocalPos;`
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <color_fragment>",
    `#include <color_fragment>
    // Localized paint loss around brass handles and drawer lip exposing bare dark steel
    float distToHandle = length(vDrawerFaceLocalPos.xy - vec2(0.0, 0.04));
    float handleWear = 1.0 - smoothstep(0.05, 0.16, distToHandle);
    float lipWear = smoothstep(0.12, 0.185, vDrawerFaceLocalPos.y);
    float paintLoss = clamp(handleWear * 0.90 + lipWear * 0.75, 0.0, 1.0);
    vec3 bareSteel = vec3(0.13, 0.14, 0.13);
    diffuseColor.rgb = mix(diffuseColor.rgb, bareSteel, paintLoss * 0.85);`
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <roughnessmap_fragment>",
    `#include <roughnessmap_fragment>
    float distToHandleR = length(vDrawerFaceLocalPos.xy - vec2(0.0, 0.04));
    float handleWearR = 1.0 - smoothstep(0.05, 0.16, distToHandleR);
    float lipWearR = smoothstep(0.12, 0.185, vDrawerFaceLocalPos.y);
    float paintLossR = clamp(handleWearR * 0.90 + lipWearR * 0.75, 0.0, 1.0);
    roughnessFactor = mix(roughnessFactor, 0.62, paintLossR * 0.70);`
  );
};
sharedDrawerFaceMaterial.customProgramCacheKey = () => "archive-records-drawer-paint-loss-v1";

const sharedBrassHandleMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#ba9e55"), // aged institutional brass
  roughness: 0.25,
  metalness: 0.90,
});
applyBrassPatina(sharedBrassHandleMaterial, { keySuffix: "records-room-brass-handles" });

const sharedCardMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#dfd6c0"),
  roughness: 0.92,
  metalness: 0.0,
});

const CABINET_X_OFFSETS = [-0.55, 0.0, 0.55];
const DRAWER_Y_OFFSETS = [0.25, 0.65, 1.05, 1.45];

const RACK_CONFIGS: { position: [number, number, number]; rotationY: number }[] = [
  { position: [-2.4, 0, -1.8], rotationY: 0 },
  { position: [-2.4, 0, 1.8], rotationY: 0 },
  { position: [0, 0, -3.8], rotationY: Math.PI / 2 },
];

const CABINET_CLUSTER_CONFIGS: { position: [number, number, number]; rotationY: number }[] = [
  { position: [2.7, 0, -1.8], rotationY: -Math.PI / 2 },
  { position: [2.7, 0, 0.6], rotationY: -Math.PI / 2 },
  { position: [2.7, 0, 3.0], rotationY: -Math.PI / 2 },
];

function InstancedArchivalStorageRacks() {
  const { postsMesh, shelvesMesh, bodyMeshes, lidMeshes, labelMesh, grommetMesh } = useMemo(() => {
    // 1. Merged posts geometry (12 posts)
    const postGeometries: THREE.BufferGeometry[] = [];
    RACK_CONFIGS.forEach((rack) => {
      const rackMat = new THREE.Matrix4().makeRotationY(rack.rotationY).setPosition(...rack.position);
      RACK_POST_OFFSETS.forEach(([x, z]) => {
        const postMat = rackMat.clone().multiply(new THREE.Matrix4().setPosition(x, 1.4, z));
        postGeometries.push(rackPostGeo.clone().applyMatrix4(postMat));
      });
    });
    const mergedPosts = mergeGeometries(postGeometries, false);
    const postsMeshObj = new THREE.Mesh(mergedPosts, sharedMetalFrameMaterial);
    postsMeshObj.castShadow = false;
    postsMeshObj.receiveShadow = true;

    // 2. Merged shelves geometry (15 shelves)
    const shelfGeometries: THREE.BufferGeometry[] = [];
    RACK_CONFIGS.forEach((rack) => {
      const rackMat = new THREE.Matrix4().makeRotationY(rack.rotationY).setPosition(...rack.position);
      SHELF_LEVELS.forEach((y) => {
        const shelfMat = rackMat.clone().multiply(new THREE.Matrix4().setPosition(0, y, 0));
        shelfGeometries.push(rackShelfGeo.clone().applyMatrix4(shelfMat));
      });
    });
    const mergedShelves = mergeGeometries(shelfGeometries, false);
    const shelvesMeshObj = new THREE.Mesh(mergedShelves, sharedShelfWoodMaterial);
    shelvesMeshObj.receiveShadow = true;

    // 3. Document boxes instanced (75 boxes total, 15 per tint)
    const bMeshes = BOX_CARDBOARD_TINTS.map((_, t) => {
      const m = new THREE.InstancedMesh(boxBodyGeo, sharedBoxMaterials[t], 15);
      m.receiveShadow = true;
      return m;
    });
    const lMeshes = BOX_CARDBOARD_TINTS.map((_, t) => {
      const m = new THREE.InstancedMesh(boxLidGeo, sharedLidMaterials[t], 15);
      m.receiveShadow = true;
      return m;
    });
    const lblMesh = new THREE.InstancedMesh(boxLabelGeo, sharedLabelMaterial, 75);
    const grmMesh = new THREE.InstancedMesh(boxGrommetGeo, sharedGrommetMaterial, 75);

    const tintCounters = [0, 0, 0, 0, 0];
    let globalBoxIdx = 0;

    RACK_CONFIGS.forEach((rack) => {
      const rackMat = new THREE.Matrix4().makeRotationY(rack.rotationY).setPosition(...rack.position);
      SHELF_LEVELS.forEach((y, idx) => {
        RACK_BOX_X_OFFSETS.forEach((bx, bIdx) => {
          const boxRotY = (idx + bIdx) % 2 === 0 ? 0 : Math.PI;
          const tint = (idx * 5 + bIdx) % BOX_CARDBOARD_TINTS.length;
          const boxMat = rackMat.clone().multiply(
            new THREE.Matrix4().makeRotationY(boxRotY).setPosition(bx, y + 0.02, 0)
          );

          const bodyMat = boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.14, 0));
          const lidMat = boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.252, 0));
          const labelMat = boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.14, 0.222));
          const grommetMat = boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.08, 0.224));

          const tIdx = tintCounters[tint]++;
          bMeshes[tint].setMatrixAt(tIdx, bodyMat);
          lMeshes[tint].setMatrixAt(tIdx, lidMat);
          lblMesh.setMatrixAt(globalBoxIdx, labelMat);
          grmMesh.setMatrixAt(globalBoxIdx, grommetMat);
          globalBoxIdx++;
        });
      });
    });

    bMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingBox();
      m.computeBoundingSphere();
    });
    lMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingBox();
      m.computeBoundingSphere();
    });
    lblMesh.instanceMatrix.needsUpdate = true;
    lblMesh.computeBoundingBox();
    lblMesh.computeBoundingSphere();
    grmMesh.instanceMatrix.needsUpdate = true;
    grmMesh.computeBoundingBox();
    grmMesh.computeBoundingSphere();

    return {
      postsMesh: postsMeshObj,
      shelvesMesh: shelvesMeshObj,
      bodyMeshes: bMeshes,
      lidMeshes: lMeshes,
      labelMesh: lblMesh,
      grommetMesh: grmMesh,
    };
  }, []);

  return (
    <group name="records-room-racks-instanced">
      <primitive object={postsMesh} />
      <primitive object={shelvesMesh} />
      {bodyMeshes.map((m, i) => (
        <primitive key={`b-${i}`} object={m} />
      ))}
      {lidMeshes.map((m, i) => (
        <primitive key={`l-${i}`} object={m} />
      ))}
      <primitive object={labelMesh} />
      <primitive object={grommetMesh} />
    </group>
  );
}

function InstancedFilingCabinets() {
  const { cabinetsMesh, drawerFaceMesh, cardHolderMesh, labelMesh, cupHandleMesh } = useMemo(() => {
    // 1. Merged Carcass + Cap for 9 cabinet units (3 clusters * 3 units)
    const carcassPart = cabinetCarcassGeo.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.85, 0));
    const capPart = cabinetCapGeo.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, 1.705, 0));
    const unitFrameGeo = mergeGeometries([carcassPart, capPart], false);

    const cabinetGeometries: THREE.BufferGeometry[] = [];
    CABINET_CLUSTER_CONFIGS.forEach((cluster) => {
      const clusterMat = new THREE.Matrix4().makeRotationY(cluster.rotationY).setPosition(...cluster.position);
      CABINET_X_OFFSETS.forEach((xOffset) => {
        const unitMat = clusterMat.clone().multiply(new THREE.Matrix4().makeTranslation(xOffset, 0, 0));
        cabinetGeometries.push(unitFrameGeo.clone().applyMatrix4(unitMat));
      });
    });
    const mergedCabinets = mergeGeometries(cabinetGeometries, false);
    const cabMesh = new THREE.Mesh(mergedCabinets, sharedCabinetMaterial);
    cabMesh.castShadow = false;
    cabMesh.receiveShadow = true;

    // 2. Instanced Drawers (9 units * 4 drawers = 36)
    const dfMesh = new THREE.InstancedMesh(drawerFaceGeo, sharedDrawerFaceMaterial, 36);
    dfMesh.receiveShadow = true;
    const chMesh = new THREE.InstancedMesh(brassCardHolderGeo, sharedBrassHandleMaterial, 36);
    const lblMesh = new THREE.InstancedMesh(cardLabelInsertGeo, sharedCardMaterial, 36);
    const hdlMesh = new THREE.InstancedMesh(brassCupHandleGeo, sharedBrassHandleMaterial, 36);

    let drawerIdx = 0;
    CABINET_CLUSTER_CONFIGS.forEach((cluster) => {
      const clusterMat = new THREE.Matrix4().makeRotationY(cluster.rotationY).setPosition(...cluster.position);
      CABINET_X_OFFSETS.forEach((xOffset) => {
        const unitMat = clusterMat.clone().multiply(new THREE.Matrix4().makeTranslation(xOffset, 0, 0));
        DRAWER_Y_OFFSETS.forEach((dy) => {
          const drawerBaseMat = unitMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, dy, 0.326));
          dfMesh.setMatrixAt(drawerIdx, drawerBaseMat);
          chMesh.setMatrixAt(drawerIdx, drawerBaseMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.055, 0.01)));
          lblMesh.setMatrixAt(drawerIdx, drawerBaseMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.055, 0.014)));
          hdlMesh.setMatrixAt(drawerIdx, drawerBaseMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.045, 0.016)));
          drawerIdx++;
        });
      });
    });

    dfMesh.instanceMatrix.needsUpdate = true;
    dfMesh.computeBoundingBox();
    dfMesh.computeBoundingSphere();
    chMesh.instanceMatrix.needsUpdate = true;
    chMesh.computeBoundingBox();
    chMesh.computeBoundingSphere();
    lblMesh.instanceMatrix.needsUpdate = true;
    lblMesh.computeBoundingBox();
    lblMesh.computeBoundingSphere();
    hdlMesh.instanceMatrix.needsUpdate = true;
    hdlMesh.computeBoundingBox();
    hdlMesh.computeBoundingSphere();

    return {
      cabinetsMesh: cabMesh,
      drawerFaceMesh: dfMesh,
      cardHolderMesh: chMesh,
      labelMesh: lblMesh,
      cupHandleMesh: hdlMesh,
    };
  }, []);

  return (
    <group name="records-room-cabinets-instanced">
      <primitive object={cabinetsMesh} />
      <primitive object={drawerFaceMesh} />
      <primitive object={cardHolderMesh} />
      <primitive object={labelMesh} />
      <primitive object={cupHandleMesh} />
    </group>
  );
}

export default function ArchiveRecordsRoom({ position = [0, 0, 0], rotationY = 0 }: RecordsRoomProps) {

const floorMaterial = useMemo(() => {
  const diff = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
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
  const nor = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", {
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const material = new THREE.MeshStandardMaterial({
    map: diff,
    roughnessMap: arm,
    normalMap: nor,
    normalScale: new THREE.Vector2(0.42, 0.42),
    color: new THREE.Color("#c8baa2"),
    roughness: 0.80,
    metalness: 0.02,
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
  material.customProgramCacheKey = () => "archive-records-floor-spec-aa";
  return material;
}, []);

const wallPlasterMaterial = useMemo(() => {
const diff = getSharedTexture("/textures/archive/painted-plaster-015/PaintedPlaster015_1K-JPG_Color.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
});
const nor = getSharedTexture("/textures/archive/painted-plaster-015/PaintedPlaster015_1K-JPG_NormalGL.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
});
const rough = getSharedTexture("/textures/archive/painted-plaster-015/PaintedPlaster015_1K-JPG_Roughness.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
});
return new THREE.MeshStandardMaterial({
map: diff,
normalMap: nor,
normalScale: new THREE.Vector2(0.35, 0.35),
roughnessMap: rough,
color: new THREE.Color("#d2cfc4"), // institutional cream plaster
roughness: 0.88,
metalness: 0.02,
});
}, []);

const ceilingMaterial = useMemo(() => {
const diff = getSharedTexture("/textures/archive/ceiling/ceiling_interior_diff_1k.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
});
const arm = getSharedTexture("/textures/archive/ceiling/ceiling_interior_arm_1k.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  anisotropy: 8,
});
return new THREE.MeshStandardMaterial({
map: diff,
roughnessMap: arm,
roughness: 0.9,
color: new THREE.Color("#aba596"),
});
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
            u = worldPos.x;
            v = worldPos.z;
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
        vec2 wainscotUv = computeWainscotWorldUv(vWainscotWorldPosition, wNorm, vec2(1.0, 1.2));
        vec4 sampledDiffuseColor = texture2D( map, wainscotUv );
        #ifdef DECODE_VIDEO_TEXTURE
        sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
        #endif
        // Antique walnut umber color calibration matching GLB door frames and doors
        sampledDiffuseColor.rgb *= vec3(0.88, 1.34, 1.30);
        diffuseColor *= sampledDiffuseColor;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 wNormN = normalize(vWainscotWorldNormal);
        vec2 wainscotNormUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormN, vec2(1.0, 1.2));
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
        vec2 wainscotRoughUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormR, vec2(1.0, 1.2));
        vec4 texelRoughness = texture2D( roughnessMap, wainscotRoughUv );
        roughnessFactor *= texelRoughness.g;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <aomap_fragment>",
        `#ifdef USE_AOMAP
        vec3 wNormAO = normalize(vWainscotWorldNormal);
        vec2 wainscotAoUv = computeWainscotWorldUv(vWainscotWorldPosition, wNormAO, vec2(1.0, 1.2));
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
    material.customProgramCacheKey = () => "archive-records-wainscot-v3-spec-aa";
    return material;
  }, []);

const DOORWAY_WIDTH = 1.26;

const DOORWAY_HEIGHT = 2.45;

const recordsWidthCorniceGeo = useMemo(() => createCorniceGeometry(RECORDS_ROOM_WIDTH), []);
const recordsLengthCorniceGeo = useMemo(() => createCorniceGeometry(RECORDS_ROOM_LENGTH), []);

const mergedCornicesAndPlinthsGeo = useMemo(() => {
  const geos: THREE.BufferGeometry[] = [];
  // North Wall Cornice
  geos.push(
    recordsWidthCorniceGeo.clone().applyMatrix4(
      new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, RECORDS_ROOM_HEIGHT - 0.001, RECORDS_ROOM_LENGTH / 2 - 0.001)
    )
  );
  // South Wall Cornice
  geos.push(
    recordsWidthCorniceGeo.clone().applyMatrix4(
      new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, RECORDS_ROOM_HEIGHT - 0.001, -RECORDS_ROOM_LENGTH / 2 + 0.001)
    )
  );
  // East Wall Cornice
  geos.push(
    recordsLengthCorniceGeo.clone().applyMatrix4(
      new THREE.Matrix4().makeRotationY(Math.PI).setPosition(RECORDS_ROOM_WIDTH / 2 - 0.001, RECORDS_ROOM_HEIGHT - 0.001, 0)
    )
  );
  // West Wall Cornice
  geos.push(
    recordsLengthCorniceGeo.clone().applyMatrix4(
      new THREE.Matrix4().setPosition(-RECORDS_ROOM_WIDTH / 2 + 0.001, RECORDS_ROOM_HEIGHT - 0.001, 0)
    )
  );

  // 4 Internal Miter Corner Plinths
  const plinthGeo = new THREE.BoxGeometry(0.162, 0.165, 0.162).toNonIndexed();
  const py = RECORDS_ROOM_HEIGHT - 0.0825;
  const px = RECORDS_ROOM_WIDTH / 2 - 0.081;
  const pz = RECORDS_ROOM_LENGTH / 2 - 0.081;
  geos.push(plinthGeo.clone().applyMatrix4(new THREE.Matrix4().setPosition(px, py, pz)));
  geos.push(plinthGeo.clone().applyMatrix4(new THREE.Matrix4().setPosition(-px, py, pz)));
  geos.push(plinthGeo.clone().applyMatrix4(new THREE.Matrix4().setPosition(px, py, -pz)));
  geos.push(plinthGeo.clone().applyMatrix4(new THREE.Matrix4().setPosition(-px, py, -pz)));

  return mergeGeometries(geos, false);
}, [recordsWidthCorniceGeo, recordsLengthCorniceGeo]);

const mergedCeilingBeamsGeo = useMemo(() => {
  const geos = [-2.5, 0, 2.5].map((z) => {
    const geo = new THREE.BoxGeometry(RECORDS_ROOM_WIDTH, 0.24, 0.32);
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, RECORDS_ROOM_HEIGHT - 0.12, z));
    return geo;
  });
  return mergeGeometries(geos, false);
}, []);

return (

<group position={position} rotation={[0, rotationY, 0]} name="archive-records-room">

      {/* Floor - Solid overlapping slab preventing boundary light leaks */}
      <mesh position={[0, -0.08, 0]} material={floorMaterial} receiveShadow castShadow>
        <boxGeometry args={[RECORDS_ROOM_WIDTH + 0.36, 0.16, RECORDS_ROOM_LENGTH + 0.36]} />
      </mesh>

      {/* Ceiling - Solid overlapping slab preventing upward/downward seam leaks */}
      <mesh
        position={[0, RECORDS_ROOM_HEIGHT + 0.08, 0]}
        material={ceilingMaterial}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[RECORDS_ROOM_WIDTH + 0.36, 0.16, RECORDS_ROOM_LENGTH + 0.36]} />
      </mesh>

      {/* Merged Records Room Restrained Institutional Cornice Mouldings & Plinths (1 Draw Call) */}
      {mergedCornicesAndPlinthsGeo && (
        <mesh
          geometry={mergedCornicesAndPlinthsGeo}
          material={wainscotWoodMaterial}
          castShadow={false}
          receiveShadow
        />
      )}

      {/* Merged Ceiling Beams (1 Draw Call) */}
      {mergedCeilingBeamsGeo && (
        <mesh
          geometry={mergedCeilingBeamsGeo}
          material={wainscotWoodMaterial}
          castShadow={false}
          receiveShadow
        />
      )}

{/* Repository-style ceiling fixtures along the Records Room */}
{[-3.0, 0, 3.0].map((z) => (
  <RecordsRoomCeilingLamp
    key={z}
    position={[0, RECORDS_ROOM_HEIGHT, z]}
    castShadow={false}
  />
))}
{/* Surface-Mounted Electrical Conduit along Ceiling Centerline */}
<mesh position={[0, RECORDS_ROOM_HEIGHT - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
  <cylinderGeometry args={[0.014, 0.014, 6.4, 8]} />
  <meshStandardMaterial color="#353733" roughness={0.82} metalness={0.15} />
</mesh>
{[-3.0, 0, 3.0].map((cz) => (
  <mesh key={`records-junction-${cz}`} position={[0, RECORDS_ROOM_HEIGHT - 0.025, cz]}>
    <cylinderGeometry args={[0.05, 0.05, 0.035, 12]} />
    <meshStandardMaterial color="#353733" roughness={0.80} metalness={0.15} />
  </mesh>
))}

{/* South Wall (Far Deep End) */}

<mesh

position={[0, RECORDS_ROOM_HEIGHT / 2, -RECORDS_ROOM_LENGTH / 2]}

rotation={[0, 0, 0]}

material={wallPlasterMaterial}

receiveShadow

>

<planeGeometry args={[RECORDS_ROOM_WIDTH, RECORDS_ROOM_HEIGHT]} />

</mesh>

{/* South Wall Wainscot (fitted between East and West wainscots with 1.5mm wall clearance to eliminate z-fighting) */}

<mesh

position={[0, 0.6, -RECORDS_ROOM_LENGTH / 2 + 0.0215]}

material={wainscotWoodMaterial}

receiveShadow

>

<boxGeometry args={[RECORDS_ROOM_WIDTH - 0.08, 1.2, 0.04]} />

</mesh>

{/* North Wall (Entrance from T-Junction with Doorway Opening) */}

{/* North Wall Left of Door */}

<mesh

position={[

-(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4,

RECORDS_ROOM_HEIGHT / 2,

RECORDS_ROOM_LENGTH / 2,

]}

material={wallPlasterMaterial}

receiveShadow

>

<boxGeometry args={[(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, RECORDS_ROOM_HEIGHT, 0.18]} />

</mesh>

{/* North Wall Right of Door */}

<mesh

position={[

(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4,

RECORDS_ROOM_HEIGHT / 2,

RECORDS_ROOM_LENGTH / 2,

]}

material={wallPlasterMaterial}

receiveShadow

>

<boxGeometry args={[(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, RECORDS_ROOM_HEIGHT, 0.18]} />

</mesh>

{/* North Wall Header above Door */}

<mesh

position={[

0,

DOORWAY_HEIGHT + (RECORDS_ROOM_HEIGHT - DOORWAY_HEIGHT) / 2,

RECORDS_ROOM_LENGTH / 2,

]}

material={wallPlasterMaterial}

receiveShadow

>

<boxGeometry args={[DOORWAY_WIDTH, RECORDS_ROOM_HEIGHT - DOORWAY_HEIGHT, 0.18]} />

</mesh>

{/* North-wall wainscoting: two continuous side panels, ending exactly at the

    doorway edges. They sit just proud of the corridor-facing wall face and start

    2cm above the floor to prevent coplanar floor/wall z-fighting. */}

<mesh

  position={[-(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, 0.61, RECORDS_ROOM_LENGTH / 2 - 0.13]}

  material={wainscotWoodMaterial}

  castShadow

  receiveShadow

>

  <boxGeometry args={[(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, 1.18, 0.04]} />

</mesh>

<mesh

  position={[(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, 0.61, RECORDS_ROOM_LENGTH / 2 - 0.13]}

  material={wainscotWoodMaterial}

  castShadow

  receiveShadow

>

  <boxGeometry args={[(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, 1.18, 0.04]} />

</mesh>

{/* Hallway-facing wainscoting: preserve the corridor-side finish as well.

    These matching panels stop at the same door-opening edges. */}

<mesh

  position={[-(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, 0.61, RECORDS_ROOM_LENGTH / 2 + 0.115]}

  material={wainscotWoodMaterial}

  castShadow

  receiveShadow

>

  <boxGeometry args={[(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, 1.18, 0.04]} />

</mesh>

<mesh

  position={[(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, 0.61, RECORDS_ROOM_LENGTH / 2 + 0.115]}

  material={wainscotWoodMaterial}

  castShadow

  receiveShadow

>

  <boxGeometry args={[(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, 1.18, 0.04]} />

</mesh>

{/* The GLB door includes its own casing. Do not add a second, overlapping trim frame. */}

{/* East Wall (Right) */}

<mesh

position={[RECORDS_ROOM_WIDTH / 2, RECORDS_ROOM_HEIGHT / 2, 0]}

rotation={[0, -Math.PI / 2, 0]}

material={wallPlasterMaterial}

receiveShadow

>

<planeGeometry args={[RECORDS_ROOM_LENGTH, RECORDS_ROOM_HEIGHT]} />

</mesh>

<mesh

position={[RECORDS_ROOM_WIDTH / 2 - 0.0215, 0.6, 0]}

material={wainscotWoodMaterial}

receiveShadow

>

<boxGeometry args={[0.04, 1.2, RECORDS_ROOM_LENGTH]} />

</mesh>

{/* West Wall (Left) */}

<mesh

position={[-RECORDS_ROOM_WIDTH / 2, RECORDS_ROOM_HEIGHT / 2, 0]}

rotation={[0, Math.PI / 2, 0]}

material={wallPlasterMaterial}

receiveShadow

>

<planeGeometry args={[RECORDS_ROOM_LENGTH, RECORDS_ROOM_HEIGHT]} />

</mesh>

<mesh

position={[-RECORDS_ROOM_WIDTH / 2 + 0.0215, 0.6, 0]}

material={wainscotWoodMaterial}

receiveShadow

>

<boxGeometry args={[0.04, 1.2, RECORDS_ROOM_LENGTH]} />

</mesh>

      {/* Instanced Archival Storage Racks & Boxes (14 Draw Calls Total instead of 327) */}
      <InstancedArchivalStorageRacks />

      {/* Instanced Filing Cabinets & Brass Hardware (5 Draw Calls Total instead of 162) */}
      <InstancedFilingCabinets />

      {/* Top-of-Cabinet Stacked Archival Folders & Records Storytelling */}
      <group position={[2.7, 1.72, 0.6]}>
        <mesh castShadow={false} receiveShadow position={[0, 0.015, -0.12]}>
          <boxGeometry args={[0.34, 0.03, 0.44]} />
          <meshStandardMaterial color="#c2b69d" roughness={0.92} />
        </mesh>
        <mesh castShadow={false} receiveShadow position={[0.01, 0.035, -0.10]} rotation={[0, 0.06, 0]}>
          <boxGeometry args={[0.33, 0.02, 0.42]} />
          <meshStandardMaterial color="#b8ab90" roughness={0.94} />
        </mesh>
      </group>
    </group>

);

}

useGLTF.preload("/objects/repository/ceiling_lamp_flower_style.glb");

