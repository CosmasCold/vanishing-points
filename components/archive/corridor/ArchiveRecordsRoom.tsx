import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createCorniceGeometry, buildFlowerStyleCeilingLamp } from "./ArchiveCorridorNetwork";
import { applyBrassPatina, applyUnderRackGrime } from "../shaders/ArchiveAgingShaders";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import {
  ARCHIVE_PENDANT_COLOR,
  ARCHIVE_PENDANT_OUTPUT_GAIN,
  ARCHIVE_PENDANT_EMITTER,
  archiveLampIntensity,
  useArchivePendantResponse,
} from "../room/ArchivePendantResponse";
import { registerShadowLight } from "@/hooks/useShadowOptimization";
import {
  createPlasteredWallMaterial,
  getCorridorWainscotMaterial,
} from "./ArchiveCorridorMaterials";
import { ChairAsset, ComputerTerminalAsset, DeskAsset } from "../room/ArchiveCarrelZone";
import { useRegisterInteractable } from "../room/ArchiveInteractionRegistry";

export interface RecordsRoomProps {
  position?: [number, number, number];
  rotationY?: number;
}

export const RECORDS_ROOM_WIDTH = 10.8;
export const RECORDS_ROOM_LENGTH = 28.8;
export const RECORDS_ROOM_HEIGHT = 3.6;

function RecordsRoomCeilingLamp({ position }: { position: [number, number, number] }) {
  const { scene } = useGLTF("/objects/repository/ceiling_lamp_flower_style.glb");

  const lightTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(0, -3.2, 0);
    return target;
  }, []);

  const lamp = useMemo(() => buildFlowerStyleCeilingLamp(scene), [scene]);
  const spotRef = useRef<THREE.SpotLight>(null);
  const spotIntensity =
    ARCHIVE_PENDANT_OUTPUT_GAIN * archiveLampIntensity(2.6, "#ffe5ab", ARCHIVE_PENDANT_COLOR);
  useArchivePendantResponse(lamp, spotRef, spotIntensity, position[2] * 0.41 + 2.7);

  useEffect(() => {
    if (spotRef.current) {
      spotRef.current.shadow.autoUpdate = false;
      spotRef.current.shadow.needsUpdate = false;
      return registerShadowLight(spotRef.current, "records-room");
    }
  }, []);

  return (
    <group position={position} name="records-room-repository-ceiling-lamp">
      <primitive object={lamp} />
      <primitive object={lightTarget} />
      <spotLight
        ref={spotRef}
        position={ARCHIVE_PENDANT_EMITTER}
        target={lightTarget}
        color={ARCHIVE_PENDANT_COLOR}
        intensity={spotIntensity}
        distance={9.5}
        angle={Math.PI / 2.4}
        penumbra={0.78}
        decay={2}
        castShadow={true}
        shadow-autoUpdate={false}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.00012}
        shadow-normalBias={0.006}
        shadow-camera-near={0.05}
        shadow-camera-far={9.5}
        shadow-radius={3}
      />
      <pointLight
        name="records-room-ceiling-lamp-soft-spill"
        position={ARCHIVE_PENDANT_EMITTER}
        color="#f3c58f"
        intensity={spotIntensity * 0.34}
        distance={6.5}
        decay={1.8}
        castShadow={false}
      />
    </group>
  );
}

const BOX_CARDBOARD_TINTS = ["#8e8473", "#837966", "#948a78", "#887e6a", "#8d8371"];
const LEDGER_BINDING_TINTS = ["#4b2323", "#24303c", "#3b3a29", "#583c26"];

// Textures for Archival Document Boxes & Bound Ledgers
const boxClothDiff = getSharedTexture("/textures/Fabric029_1K-JPG_Color.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [4, 4],
  anisotropy: 8,
});
const boxClothRough = getSharedTexture("/textures/Fabric029_1K-JPG_Roughness.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [4, 4],
  anisotropy: 8,
});
const boxClothNor = getSharedTexture("/textures/Fabric029_1K-JPG_NormalGL.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [4, 4],
  anisotropy: 8,
});

// Shared geometries for ArchivalDocumentBox
const boxBodyGeo = new THREE.BoxGeometry(0.32, 0.28, 0.44);
const boxLidGeo = new THREE.BoxGeometry(0.326, 0.058, 0.446);
const boxLabelGeo = new THREE.PlaneGeometry(0.16, 0.08);
const boxGrommetGeo = new THREE.RingGeometry(0.014, 0.024, 16);

// Shared geometries for Bound Ledgers, Folio Stacks, Document Bundles & Aisle Plaques
const ledgerGeo = new THREE.BoxGeometry(0.056, 0.34, 0.26);
const folioStackGeo = new THREE.BoxGeometry(0.36, 0.09, 0.28);
const bundleGeo = new THREE.BoxGeometry(0.34, 0.14, 0.26);
const bundleTieGeo = new THREE.BoxGeometry(0.025, 0.144, 0.264);
const plaqueFrameGeo = new THREE.BoxGeometry(0.16, 0.09, 0.016);
const plaqueCardGeo = new THREE.PlaneGeometry(0.13, 0.064);

// Shared materials for ArchivalDocumentBox with oxidized edges and fiber texture
const sharedBoxMaterials = BOX_CARDBOARD_TINTS.map((tint) => {
  const mat = new THREE.MeshStandardMaterial({
    map: boxClothDiff,
    roughnessMap: boxClothRough,
    normalMap: boxClothNor,
    normalScale: new THREE.Vector2(0.25, 0.25),
    color: new THREE.Color(tint),
    roughness: 0.94,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vBoxLocalPos;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vBoxLocalPos = position;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vBoxLocalPos;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec3 halfDim = vec3(0.16, 0.14, 0.22);
      vec3 distToEdge = halfDim - abs(vBoxLocalPos);
      float edgeProximity = min(distToEdge.x, min(distToEdge.y, distToEdge.z));
      float edgeOxidation = 1.0 - smoothstep(0.005, 0.045, edgeProximity);
      float fiberNoise = sin(vBoxLocalPos.x * 120.0 + vBoxLocalPos.z * 110.0) * 0.02;
      vec3 oxidizedEdgeColor = diffuseColor.rgb * vec3(0.82, 0.74, 0.60) + vec3(0.02, 0.015, 0.005);
      diffuseColor.rgb = mix(diffuseColor.rgb, oxidizedEdgeColor, edgeOxidation * 0.65) + fiberNoise;`,
    );
  };
  mat.customProgramCacheKey = () => "archive-document-box-aging";
  return mat;
});

const sharedLidMaterials = BOX_CARDBOARD_TINTS.map((tint) => {
  const mat = new THREE.MeshStandardMaterial({
    map: boxClothDiff,
    roughnessMap: boxClothRough,
    normalMap: boxClothNor,
    normalScale: new THREE.Vector2(0.25, 0.25),
    color: new THREE.Color(tint).multiplyScalar(0.96),
    roughness: 0.92,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vLidLocalPos;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vLidLocalPos = position;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vLidLocalPos;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec3 halfDim = vec3(0.163, 0.029, 0.223);
      vec3 distToEdge = halfDim - abs(vLidLocalPos);
      float edgeProximity = min(distToEdge.x, min(distToEdge.y, distToEdge.z));
      float edgeOxidation = 1.0 - smoothstep(0.004, 0.035, edgeProximity);
      vec3 oxidizedEdgeColor = diffuseColor.rgb * vec3(0.80, 0.72, 0.58);
      diffuseColor.rgb = mix(diffuseColor.rgb, oxidizedEdgeColor, edgeOxidation * 0.70);`,
    );
  };
  mat.customProgramCacheKey = () => "archive-document-lid-aging";
  return mat;
});

const sharedLedgerMaterials = LEDGER_BINDING_TINTS.map(
  (tint) =>
    new THREE.MeshStandardMaterial({
      map: boxClothDiff,
      roughnessMap: boxClothRough,
      normalMap: boxClothNor,
      normalScale: new THREE.Vector2(0.32, 0.32),
      color: new THREE.Color(tint),
      roughness: 0.78,
      metalness: 0.04,
    }),
);

// Textures for Record Labels & Paper Bundles
const cardDiff = getSharedTexture("/textures/Fabric029_1K-JPG_Color.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [1.0, 1.0],
  anisotropy: 8,
});
const cardRough = getSharedTexture("/textures/Fabric029_1K-JPG_Roughness.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [1.0, 1.0],
  anisotropy: 8,
});

const sharedLabelMaterial = new THREE.MeshStandardMaterial({
  map: cardDiff,
  roughnessMap: cardRough,
  color: new THREE.Color("#d4cbba"),
  roughness: 0.92,
  metalness: 0.0,
});
const sharedBundleMaterial = new THREE.MeshStandardMaterial({
  map: cardDiff,
  roughnessMap: cardRough,
  color: new THREE.Color("#bfb296"),
  roughness: 0.93,
  metalness: 0.0,
});
const sharedTwineMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#524535"),
  roughness: 0.88,
  metalness: 0.0,
});
const sharedGrommetMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#655a46"),
  roughness: 0.38,
  metalness: 0.82,
});
const sharedBrassPlaqueMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color("#ba9e55"),
  roughness: 0.28,
  metalness: 0.88,
});
applyBrassPatina(sharedBrassPlaqueMaterial, { keySuffix: "records-room-brass-plaques" });

// PBR Textures for Storage Racks & Shelves
const shelfWoodDiff = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_diff_1k.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [2.0, 1.0],
  anisotropy: 8,
});
const shelfWoodArm = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [2.0, 1.0],
  anisotropy: 8,
});
const shelfWoodNor = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_nor_gl_1k.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [2.0, 1.0],
  anisotropy: 8,
});

const metalPostDiff = getSharedTexture("/textures/archive/ceiling/ceiling_interior_diff_1k.jpg", {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [0.2, 5.0],
  anisotropy: 8,
});
const metalPostArm = getSharedTexture("/textures/archive/wooden-panels/wooden_panels_arm_1k.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [0.2, 5.0],
  anisotropy: 8,
});
const metalPostNor = getSharedTexture("/textures/archive/painted-plaster-015/PaintedPlaster015_1K-JPG_NormalGL.jpg", {
  colorSpace: THREE.NoColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  repeat: [0.5, 8.0],
  anisotropy: 8,
});

const rackPostGeo = new THREE.BoxGeometry(0.05, 2.8, 0.05);
const rackShelfGeo = new THREE.BoxGeometry(2.28, 0.04, 0.68);
const sharedMetalFrameMaterial = new THREE.MeshStandardMaterial({
  map: metalPostDiff,
  color: new THREE.Color("#3a3d38"),
  roughnessMap: metalPostArm,
  normalMap: metalPostNor,
  normalScale: new THREE.Vector2(0.18, 0.18),
  roughness: 0.60,
  metalness: 0.35,
});
applyUnderRackGrime(sharedMetalFrameMaterial, { floorY: 0.0, grimeHeight: 0.18, intensity: 0.75 });

const sharedShelfWoodMaterial = new THREE.MeshStandardMaterial({
  map: shelfWoodDiff,
  roughnessMap: shelfWoodArm,
  normalMap: shelfWoodNor,
  normalScale: new THREE.Vector2(0.45, 0.45),
  color: new THREE.Color("#6e553f"),
  roughness: 0.72,
  metalness: 0.04,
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

const recordsRoomResources = [
  ...sharedBoxMaterials,
  ...sharedLidMaterials,
  ...sharedLedgerMaterials,
  sharedLabelMaterial,
  sharedBundleMaterial,
  sharedTwineMaterial,
  sharedGrommetMaterial,
  sharedBrassPlaqueMaterial,
  sharedMetalFrameMaterial,
  sharedShelfWoodMaterial,
  boxBodyGeo,
  boxLidGeo,
  boxLabelGeo,
  boxGrommetGeo,
  ledgerGeo,
  folioStackGeo,
  bundleGeo,
  bundleTieGeo,
  plaqueFrameGeo,
  plaqueCardGeo,
  rackPostGeo,
  rackShelfGeo,
];
let recordsRoomOwners = 0;
export function retainArchiveRecordsResources() {
  recordsRoomOwners++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--recordsRoomOwners === 0) recordsRoomResources.forEach((resource) => resource.dispose());
  };
}

// 43 archival shelving units (perimeter + 3 navigable double-faced central blocks)
// leaving 2.18m central nave, 2.12m side aisles, 1.92m cross-aisles, and an open
// south workstation bay.
const RACK_CONFIGS: { position: [number, number, number]; rotationY: number; aisleEnd?: "south" | "north" }[] = [
  // West Perimeter (8 units facing +X)
  { position: [-4.95, 0, -12.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, -9.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, -6.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, -3.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, -0.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, 2.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, 5.5], rotationY: Math.PI / 2 },
  { position: [-4.95, 0, 8.5], rotationY: Math.PI / 2 },
  // East Perimeter (8 units facing -X)
  { position: [4.95, 0, -12.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, -9.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, -6.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, -3.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, -0.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, 2.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, 5.5], rotationY: -Math.PI / 2 },
  { position: [4.95, 0, 8.5], rotationY: -Math.PI / 2 },
  // North Back Wall (3 units facing +Z)
  { position: [-3.0, 0, -13.95], rotationY: 0 },
  { position: [0.0, 0, -13.95], rotationY: 0 },
  { position: [3.0, 0, -13.95], rotationY: 0 },
  // West-Central Double-Row (3 blocks x 2 bays = 12 units)
  { position: [-2.15, 0, -11.4], rotationY: -Math.PI / 2, aisleEnd: "north" },
  { position: [-1.43, 0, -11.4], rotationY: Math.PI / 2 },
  { position: [-2.15, 0, -8.8], rotationY: -Math.PI / 2, aisleEnd: "south" },
  { position: [-1.43, 0, -8.8], rotationY: Math.PI / 2 },
  { position: [-2.15, 0, -4.6], rotationY: -Math.PI / 2, aisleEnd: "north" },
  { position: [-1.43, 0, -4.6], rotationY: Math.PI / 2 },
  { position: [-2.15, 0, -2.0], rotationY: -Math.PI / 2, aisleEnd: "south" },
  { position: [-1.43, 0, -2.0], rotationY: Math.PI / 2 },
  { position: [-2.15, 0, 2.2], rotationY: -Math.PI / 2, aisleEnd: "north" },
  { position: [-1.43, 0, 2.2], rotationY: Math.PI / 2 },
  { position: [-2.15, 0, 4.8], rotationY: -Math.PI / 2, aisleEnd: "south" },
  { position: [-1.43, 0, 4.8], rotationY: Math.PI / 2 },
  // East-Central Double-Row (3 blocks x 2 bays = 12 units)
  { position: [1.43, 0, -11.4], rotationY: -Math.PI / 2 },
  { position: [2.15, 0, -11.4], rotationY: Math.PI / 2, aisleEnd: "north" },
  { position: [1.43, 0, -8.8], rotationY: -Math.PI / 2 },
  { position: [2.15, 0, -8.8], rotationY: Math.PI / 2, aisleEnd: "south" },
  { position: [1.43, 0, -4.6], rotationY: -Math.PI / 2 },
  { position: [2.15, 0, -4.6], rotationY: Math.PI / 2, aisleEnd: "north" },
  { position: [1.43, 0, -2.0], rotationY: -Math.PI / 2 },
  { position: [2.15, 0, -2.0], rotationY: Math.PI / 2, aisleEnd: "south" },
  { position: [1.43, 0, 2.2], rotationY: -Math.PI / 2 },
  { position: [2.15, 0, 2.2], rotationY: Math.PI / 2, aisleEnd: "north" },
  { position: [1.43, 0, 4.8], rotationY: -Math.PI / 2 },
  { position: [2.15, 0, 4.8], rotationY: Math.PI / 2, aisleEnd: "south" },
];

function InstancedArchivalStorageRacks() {
  const registerRef = useRef<THREE.Mesh>(null);
  useRegisterInteractable(registerRef, "archive-expedition-register");
  const {
    postsMesh,
    shelvesMesh,
    bodyMeshes,
    lidMeshes,
    labelMesh,
    grommetMesh,
    ledgerMeshes,
    expeditionRegister,
    bundleMesh,
    bundleTieMesh,
    plaqueFrameMesh,
    plaqueCardMesh,
  } = useMemo(() => {
    const postGeometries: THREE.BufferGeometry[] = [];
    const shelfGeometries: THREE.BufferGeometry[] = [];
    RACK_CONFIGS.forEach((rack) => {
      const rackMat = new THREE.Matrix4().makeRotationY(rack.rotationY).setPosition(...rack.position);
      RACK_POST_OFFSETS.forEach(([x, z]) => {
        const postMat = rackMat.clone().multiply(new THREE.Matrix4().setPosition(x, 1.4, z));
        postGeometries.push(rackPostGeo.clone().applyMatrix4(postMat));
      });
      SHELF_LEVELS.forEach((y) => {
        const shelfMat = rackMat.clone().multiply(new THREE.Matrix4().setPosition(0, y, 0));
        shelfGeometries.push(rackShelfGeo.clone().applyMatrix4(shelfMat));
      });
    });

    const postsMeshObj = new THREE.Mesh(mergeGeometries(postGeometries, false), sharedMetalFrameMaterial);
    postsMeshObj.castShadow = true;
    postsMeshObj.receiveShadow = true;
    postGeometries.forEach((g) => g.dispose());

    const shelvesMeshObj = new THREE.Mesh(mergeGeometries(shelfGeometries, false), sharedShelfWoodMaterial);
    shelvesMeshObj.receiveShadow = true;
    shelvesMeshObj.castShadow = true;
    shelfGeometries.forEach((g) => g.dispose());

    // Collect transforms deterministically per item type so every shelf is richly populated
    const boxTransforms: { tint: number; body: THREE.Matrix4; lid: THREE.Matrix4; label: THREE.Matrix4; grommet: THREE.Matrix4 }[] = [];
    const ledgerTransforms: { tint: number; mat: THREE.Matrix4 }[] = [];
    let registerTransform: { tint: number; mat: THREE.Matrix4 } | undefined;
    const bundleTransforms: { body: THREE.Matrix4; tie: THREE.Matrix4 }[] = [];
    const plaqueTransforms: { frame: THREE.Matrix4; card: THREE.Matrix4 }[] = [];

    RACK_CONFIGS.forEach((rack, rIdx) => {
      const rackMat = new THREE.Matrix4().makeRotationY(rack.rotationY).setPosition(...rack.position);

      if (rack.aisleEnd) {
        // Brass section plaque mounted on the center aisle end-post at eye height
        const endZ = rack.aisleEnd === "south" ? 1.125 : -1.125;
        const rotY = rack.aisleEnd === "south" ? 0 : Math.PI;
        const plaqueBase = new THREE.Matrix4()
          .makeRotationY(rotY)
          .setPosition(
            rack.position[0] + (rack.position[0] < 0 ? 0.36 : -0.36),
            1.68,
            rack.position[2] + endZ,
          );
        plaqueTransforms.push({
          frame: plaqueBase,
          card: plaqueBase.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.009)),
        });
      }

      SHELF_LEVELS.forEach((y, sIdx) => {
        const mode = (rIdx * 5 + sIdx) % 4;
        if (mode === 0 || mode === 1) {
          // Archival document boxes (leave occasional slot empty on upper shelf for realism)
          RACK_BOX_X_OFFSETS.forEach((bx, bIdx) => {
            if (sIdx === 4 && (rIdx + bIdx) % 6 === 0) return;
            const boxRotY = (sIdx + bIdx) % 2 === 0 ? 0 : Math.PI;
            const jitterX = ((rIdx + bIdx) % 3 - 1) * 0.012;
            const tint = (rIdx + sIdx * 3 + bIdx) % BOX_CARDBOARD_TINTS.length;
            const boxMat = rackMat.clone().multiply(
              new THREE.Matrix4().makeRotationY(boxRotY).setPosition(bx + jitterX, y + 0.02, 0),
            );
            boxTransforms.push({
              tint,
              body: boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.14, 0)),
              lid: boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.252, 0)),
              label: boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.14, 0.222)),
              grommet: boxMat.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.08, 0.224)),
            });
          });
        } else if (mode === 2) {
          // Standing bound ledgers & record books along the shelf
          for (let lx = -0.92; lx <= 0.92; lx += 0.068) {
            if (Math.abs(lx - 0.14) < 0.05 && rIdx % 2 === 0) continue; // subtle break
            const tint = Math.abs(Math.round(lx * 13 + rIdx + sIdx)) % LEDGER_BINDING_TINTS.length;
            const hScale = 0.88 + ((Math.abs(Math.round(lx * 17)) + sIdx) % 4) * 0.05;
            const m = rackMat
              .clone()
              .multiply(new THREE.Matrix4().makeTranslation(lx, y + 0.02 + 0.17 * hScale, 0))
              .multiply(new THREE.Matrix4().makeScale(1, hScale, 1));
            // Give one existing volume its own interaction root, keeping its
            // original transform/material and every other ledger instanced.
            if (rIdx === 41 && sIdx === 1 && lx === -0.92) {
              registerTransform = { tint, mat: m };
            } else {
              ledgerTransforms.push({ tint, mat: m });
            }
          }
        } else {
          // Mixed horizontal folio stacks & tied archival paper bundles
          RACK_BOX_X_OFFSETS.forEach((bx, bIdx) => {
            if (bIdx % 2 === 0) {
              // Stack of 2 oversized ledgers lying flat
              for (let k = 0; k < 2; k++) {
                const tint = (rIdx + sIdx + bIdx + k) % LEDGER_BINDING_TINTS.length;
                const yaw = k === 1 ? 0.05 : -0.03;
                const m = rackMat
                  .clone()
                  .multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(bx, y + 0.065 + k * 0.09, 0))
                  .multiply(new THREE.Matrix4().makeScale(0.95, 1.0, 0.95));
                ledgerTransforms.push({ tint, mat: m });
              }
              // Wait: use folio-proportioned scale (0.36 wide, 0.09 tall, 0.28 deep) via bundle/folio
            } else {
              const yaw = (bIdx % 3 - 1) * 0.06;
              const bMat = rackMat
                .clone()
                .multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(bx, y + 0.09, 0));
              bundleTransforms.push({
                body: bMat,
                tie: bMat,
              });
            }
          });
        }
      });
    });

    const finalize = (m: THREE.InstancedMesh) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingBox();
      m.computeBoundingSphere();
      return m;
    };

    const boxByTint = BOX_CARDBOARD_TINTS.map((_, t) => boxTransforms.filter((b) => b.tint === t));
    const bMeshes = boxByTint.map((items, t) => {
      const m = new THREE.InstancedMesh(boxBodyGeo, sharedBoxMaterials[t], Math.max(1, items.length));
      m.count = items.length;
      m.receiveShadow = true;
      m.castShadow = true;
      items.forEach((it, i) => m.setMatrixAt(i, it.body));
      return finalize(m);
    });
    const lMeshes = boxByTint.map((items, t) => {
      const m = new THREE.InstancedMesh(boxLidGeo, sharedLidMaterials[t], Math.max(1, items.length));
      m.count = items.length;
      m.receiveShadow = true;
      m.castShadow = true;
      items.forEach((it, i) => m.setMatrixAt(i, it.lid));
      return finalize(m);
    });

    const lblMesh = new THREE.InstancedMesh(boxLabelGeo, sharedLabelMaterial, Math.max(1, boxTransforms.length));
    lblMesh.count = boxTransforms.length;
    boxTransforms.forEach((it, i) => lblMesh.setMatrixAt(i, it.label));
    finalize(lblMesh);

    const grmMesh = new THREE.InstancedMesh(boxGrommetGeo, sharedGrommetMaterial, Math.max(1, boxTransforms.length));
    grmMesh.count = boxTransforms.length;
    boxTransforms.forEach((it, i) => grmMesh.setMatrixAt(i, it.grommet));
    finalize(grmMesh);

    const ledByTint = LEDGER_BINDING_TINTS.map((_, t) => ledgerTransforms.filter((l) => l.tint === t));
    const ledMeshes = ledByTint.map((items, t) => {
      const m = new THREE.InstancedMesh(ledgerGeo, sharedLedgerMaterials[t], Math.max(1, items.length));
      m.count = items.length;
      m.receiveShadow = true;
      m.castShadow = true;
      items.forEach((it, i) => m.setMatrixAt(i, it.mat));
      return finalize(m);
    });

    const register = new THREE.Mesh(ledgerGeo, sharedLedgerMaterials[registerTransform!.tint]);
    register.name = "records-room-expedition-register";
    register.matrix.copy(registerTransform!.mat);
    register.matrixAutoUpdate = false;
    register.castShadow = true;
    register.receiveShadow = true;
    register.userData.onInteract = () => {
      window.dispatchEvent(new CustomEvent("archive:expedition-register-open"));
    };

    const bunMesh = new THREE.InstancedMesh(bundleGeo, sharedBundleMaterial, Math.max(1, bundleTransforms.length));
    bunMesh.count = bundleTransforms.length;
    bunMesh.receiveShadow = true;
    bunMesh.castShadow = true;
    bundleTransforms.forEach((it, i) => bunMesh.setMatrixAt(i, it.body));
    finalize(bunMesh);

    const tieMesh = new THREE.InstancedMesh(bundleTieGeo, sharedTwineMaterial, Math.max(1, bundleTransforms.length));
    tieMesh.count = bundleTransforms.length;
    bundleTransforms.forEach((it, i) => tieMesh.setMatrixAt(i, it.tie));
    finalize(tieMesh);

    const pFrameMesh = new THREE.InstancedMesh(plaqueFrameGeo, sharedBrassPlaqueMaterial, Math.max(1, plaqueTransforms.length));
    pFrameMesh.count = plaqueTransforms.length;
    plaqueTransforms.forEach((it, i) => pFrameMesh.setMatrixAt(i, it.frame));
    finalize(pFrameMesh);

    const pCardMesh = new THREE.InstancedMesh(plaqueCardGeo, sharedLabelMaterial, Math.max(1, plaqueTransforms.length));
    pCardMesh.count = plaqueTransforms.length;
    plaqueTransforms.forEach((it, i) => pCardMesh.setMatrixAt(i, it.card));
    finalize(pCardMesh);

    return {
      postsMesh: postsMeshObj,
      shelvesMesh: shelvesMeshObj,
      bodyMeshes: bMeshes,
      lidMeshes: lMeshes,
      labelMesh: lblMesh,
      grommetMesh: grmMesh,
      ledgerMeshes: ledMeshes,
      expeditionRegister: register,
      bundleMesh: bunMesh,
      bundleTieMesh: tieMesh,
      plaqueFrameMesh: pFrameMesh,
      plaqueCardMesh: pCardMesh,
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
      {ledgerMeshes.map((m, i) => (
        <primitive key={`ld-${i}`} object={m} />
      ))}
      <primitive ref={registerRef} object={expeditionRegister} />
      <primitive object={bundleMesh} />
      <primitive object={bundleTieMesh} />
      <primitive object={plaqueFrameMesh} />
      <primitive object={plaqueCardMesh} />
    </group>
  );
}

function RecordsCarrelWorkstation({ woodMaterial }: { woodMaterial: THREE.Material }) {
  const stoolGeo = useMemo(() => {
    const addBox = (list: THREE.BufferGeometry[], x: number, y: number, z: number, w: number, h: number, d: number) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      list.push(g);
    };
    const sParts: THREE.BufferGeometry[] = [];
    const addStoolAt = (sx: number, sz: number, rotY: number) => {
      const local: THREE.BufferGeometry[] = [];
      addBox(local, 0, 0.48, -0.06, 0.42, 0.03, 0.26);
      addBox(local, 0, 0.24, 0.12, 0.42, 0.03, 0.20);
      addBox(local, -0.19, 0.24, 0.02, 0.03, 0.48, 0.40);
      addBox(local, 0.19, 0.24, 0.02, 0.03, 0.48, 0.40);
      const rot = new THREE.Matrix4().makeRotationY(rotY).setPosition(sx, 0, sz);
      local.forEach((g) => {
        g.applyMatrix4(rot);
        sParts.push(g);
      });
    };
    addStoolAt(-1.02, -3.3, Math.PI / 2);
    addStoolAt(3.35, 3.5, -Math.PI / 2);
    const mergedStools = mergeGeometries(sParts, false);
    sParts.forEach((g) => g.dispose());
    return mergedStools;
  }, []);

  return (
    <group name="records-room-workstation-group">
      {/* Carrel-style archive workstation centered in the south intake bay */}
      <group position={[0, 0, 11.4]}>
        <DeskAsset />
        <ChairAsset />
        <ComputerTerminalAsset
          position={[0.05, 1.01, -0.36]}
          targetHeight={0.48}
          rotation={[0, 0, 0]}
          interactableId="archive-records-terminal"
        />
        {/* Modest brass task lamp on the desk corner */}
        <group position={[-0.95, 1.04, -0.58]}>
          <mesh position={[0, 0.015, 0]} material={sharedBrassPlaqueMaterial} castShadow>
            <cylinderGeometry args={[0.085, 0.095, 0.03, 16]} />
          </mesh>
          <mesh position={[0, 0.19, 0]} material={sharedBrassPlaqueMaterial} castShadow>
            <cylinderGeometry args={[0.014, 0.016, 0.34, 12]} />
          </mesh>
          <mesh position={[0.04, 0.35, 0.02]} rotation={[0.25, 0, -0.35]} material={sharedBrassPlaqueMaterial} castShadow>
            <coneGeometry args={[0.10, 0.11, 16, 1, true]} />
          </mesh>
          <pointLight
            position={[0.05, 0.30, 0.03]}
            color="#ffdba0"
            intensity={0.75}
            distance={4.5}
            decay={2}
            castShadow={false}
          />
        </group>
      </group>

      {/* Library step stools */}
      <mesh geometry={stoolGeo} material={woodMaterial} castShadow receiveShadow />
    </group>
  );
}

export default function ArchiveRecordsRoom({ position = [0, 0, 0], rotationY = 0 }: RecordsRoomProps) {
  useEffect(retainArchiveRecordsResources, []);

  const floorMaterial = useMemo(() => {
    const repeatX = (RECORDS_ROOM_WIDTH + 0.36) / 1.75;
    const repeatY = (RECORDS_ROOM_LENGTH + 0.36) / 1.75;
    const diff = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      repeat: [repeatX, repeatY],
    });
    const nor = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      repeat: [repeatX, repeatY],
    });
    const arm = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_arm_1k.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      repeat: [repeatX, repeatY],
    });
    const mat = new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: nor,
      roughnessMap: arm,
      aoMap: arm,
      color: new THREE.Color("#ffffff"),
      roughness: 0.44,
      metalness: 0.0,
      envMapIntensity: 1.25,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    mat.name = "archive-records-floor-oak";
    mat.userData = { isArchitecturalMaterial: true, preventSanitization: true };
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = max(roughnessFactor, 0.28);`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "material.roughness += geometryRoughness;",
        `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
        vec3 dNdx = dFdx( normal );
        vec3 dNdy = dFdy( normal );
        geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.22 ) );
        #endif
        material.roughness += geometryRoughness;`,
      );
    };
    mat.customProgramCacheKey = () => "archive-records-floor-spec-aa-v2";
    return mat;
  }, []);

  const wallPlasterMaterial = useMemo(
    () =>
      createPlasteredWallMaterial({
        name: "archive-records-slate-plaster",
        targetHex: "#626B70",
        doubleSide: true,
        keySuffix: "records",
      }),
    [],
  );

  const ceilingMaterial = useMemo(() => {
    const diff = getSharedTexture("/textures/archive/ceiling/ceiling_interior_diff_1k.jpg", {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      repeat: [4, 5],
    });
    const arm = getSharedTexture("/textures/archive/ceiling/ceiling_interior_arm_1k.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      repeat: [4, 5],
    });
    const mat = new THREE.MeshStandardMaterial({
      map: diff,
      roughnessMap: arm,
      color: new THREE.Color("#b5af9f"),
      roughness: 0.9,
      metalness: 0.0,
    });
    mat.name = "archive-records-ceiling";
    mat.userData = { isArchitecturalMaterial: true, preventSanitization: true };
    return mat;
  }, []);

  const wainscotWoodMaterial = useMemo(() => getCorridorWainscotMaterial(1.0, 1.2), []);

  const conduitMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#2b2926"),
      roughness: 0.6,
      metalness: 0.85,
    });
    mat.name = "archive-records-conduit";
    return mat;
  }, []);

  const recordsWidthCorniceGeo = useMemo(() => createCorniceGeometry(RECORDS_ROOM_WIDTH), []);
  const recordsLengthCorniceGeo = useMemo(() => createCorniceGeometry(RECORDS_ROOM_LENGTH), []);

  const mergedCornicesAndPlinthsGeo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const addGeo = (geo: THREE.BufferGeometry, mat4: THREE.Matrix4) => {
      const cloned = geo.clone().applyMatrix4(mat4);
      geos.push(cloned.index ? cloned.toNonIndexed() : cloned);
    };

    addGeo(
      recordsWidthCorniceGeo,
      new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, RECORDS_ROOM_HEIGHT - 0.001, RECORDS_ROOM_LENGTH / 2 - 0.001),
    );
    addGeo(
      recordsWidthCorniceGeo,
      new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, RECORDS_ROOM_HEIGHT - 0.001, -RECORDS_ROOM_LENGTH / 2 + 0.001),
    );
    addGeo(
      recordsLengthCorniceGeo,
      new THREE.Matrix4().makeRotationY(Math.PI).setPosition(RECORDS_ROOM_WIDTH / 2 - 0.001, RECORDS_ROOM_HEIGHT - 0.001, 0),
    );
    addGeo(
      recordsLengthCorniceGeo,
      new THREE.Matrix4().setPosition(-RECORDS_ROOM_WIDTH / 2 + 0.001, RECORDS_ROOM_HEIGHT - 0.001, 0),
    );

    const plinthGeo = new THREE.BoxGeometry(0.162, 0.165, 0.162);
    const py = RECORDS_ROOM_HEIGHT - 0.0825;
    const px = RECORDS_ROOM_WIDTH / 2 - 0.081;
    const pz = RECORDS_ROOM_LENGTH / 2 - 0.081;
    for (const cx of [-px, px]) {
      for (const cz of [-pz, pz]) {
        addGeo(plinthGeo, new THREE.Matrix4().setPosition(cx, py, cz));
      }
    }
    plinthGeo.dispose();

    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return merged;
  }, [recordsWidthCorniceGeo, recordsLengthCorniceGeo]);

  const DOORWAY_WIDTH = 1.26;
  const DOORWAY_HEIGHT = 2.45;

  const mergedRecordsArchitectureGeo = useMemo(() => {
    const plasterGeos: THREE.BufferGeometry[] = [];
    const wainscotGeos: THREE.BufferGeometry[] = [];
    const conduitGeos: THREE.BufferGeometry[] = [];

    const pushBox = (
      list: THREE.BufferGeometry[],
      pos: [number, number, number],
      size: [number, number, number],
      stripTangent = false,
    ) => {
      const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
      const ng = g.index ? g.toNonIndexed() : g;
      if (ng !== g) g.dispose();
      if (stripTangent && ng.attributes.tangent) ng.deleteAttribute("tangent");
      ng.translate(pos[0], pos[1], pos[2]);
      list.push(ng);
    };

    const addNonIdx = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry) => {
      const ng = g.index ? g.toNonIndexed() : g;
      if (ng !== g) g.dispose();
      if (ng.attributes.tangent) ng.deleteAttribute("tangent");
      list.push(ng);
    };

    const sWall = new THREE.PlaneGeometry(RECORDS_ROOM_WIDTH, RECORDS_ROOM_HEIGHT);
    sWall.translate(0, RECORDS_ROOM_HEIGHT / 2, -RECORDS_ROOM_LENGTH / 2);
    addNonIdx(plasterGeos, sWall);

    const eWall = new THREE.PlaneGeometry(RECORDS_ROOM_LENGTH, RECORDS_ROOM_HEIGHT);
    eWall.rotateY(-Math.PI / 2);
    eWall.translate(RECORDS_ROOM_WIDTH / 2, RECORDS_ROOM_HEIGHT / 2, 0);
    addNonIdx(plasterGeos, eWall);

    const wWall = new THREE.PlaneGeometry(RECORDS_ROOM_LENGTH, RECORDS_ROOM_HEIGHT);
    wWall.rotateY(Math.PI / 2);
    wWall.translate(-RECORDS_ROOM_WIDTH / 2, RECORDS_ROOM_HEIGHT / 2, 0);
    addNonIdx(plasterGeos, wWall);

    pushBox(
      plasterGeos,
      [-(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, RECORDS_ROOM_HEIGHT / 2, RECORDS_ROOM_LENGTH / 2],
      [(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, RECORDS_ROOM_HEIGHT, 0.18],
      true,
    );
    pushBox(
      plasterGeos,
      [(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, RECORDS_ROOM_HEIGHT / 2, RECORDS_ROOM_LENGTH / 2],
      [(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, RECORDS_ROOM_HEIGHT, 0.18],
      true,
    );
    pushBox(
      plasterGeos,
      [0, DOORWAY_HEIGHT + (RECORDS_ROOM_HEIGHT - DOORWAY_HEIGHT) / 2, RECORDS_ROOM_LENGTH / 2],
      [DOORWAY_WIDTH, RECORDS_ROOM_HEIGHT - DOORWAY_HEIGHT, 0.18],
      true,
    );

    // Wainscot panels
    pushBox(wainscotGeos, [0, 0.6, -RECORDS_ROOM_LENGTH / 2 + 0.0215], [RECORDS_ROOM_WIDTH - 0.08, 1.2, 0.04]);
    pushBox(wainscotGeos, [-(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, 0.61, RECORDS_ROOM_LENGTH / 2 - 0.13], [(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, 1.18, 0.04]);
    pushBox(wainscotGeos, [(RECORDS_ROOM_WIDTH + DOORWAY_WIDTH) / 4, 0.61, RECORDS_ROOM_LENGTH / 2 - 0.13], [(RECORDS_ROOM_WIDTH - DOORWAY_WIDTH) / 2, 1.18, 0.04]);
    pushBox(wainscotGeos, [RECORDS_ROOM_WIDTH / 2 - 0.0215, 0.6, 0], [0.04, 1.2, RECORDS_ROOM_LENGTH]);
    pushBox(wainscotGeos, [-RECORDS_ROOM_WIDTH / 2 + 0.0215, 0.6, 0], [0.04, 1.2, RECORDS_ROOM_LENGTH]);

    // Conduit run & junction boxes along expanded 28.8m central nave
    const cRun = new THREE.CylinderGeometry(0.014, 0.014, 24.8, 8);
    cRun.rotateX(Math.PI / 2);
    cRun.translate(0, RECORDS_ROOM_HEIGHT - 0.02, 0);
    conduitGeos.push(cRun);
    for (const cz of [-12.0, -8.0, -4.0, 0.0, 4.0, 8.0, 12.0]) {
      const jb = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12);
      jb.translate(0, RECORDS_ROOM_HEIGHT - 0.025, cz);
      conduitGeos.push(jb);
    }

    const plaster = mergeGeometries(plasterGeos, false);
    const wainscot = mergeGeometries(wainscotGeos, false);
    const conduit = mergeGeometries(conduitGeos, false);
    plasterGeos.forEach((g) => g.dispose());
    wainscotGeos.forEach((g) => g.dispose());
    conduitGeos.forEach((g) => g.dispose());
    plaster.computeBoundingBox();
    plaster.computeBoundingSphere();
    wainscot.computeBoundingBox();
    wainscot.computeBoundingSphere();
    conduit.computeBoundingBox();
    conduit.computeBoundingSphere();
    return { plaster, wainscot, conduit };
  }, []);

  const mergedCeilingBeamsGeo = useMemo(() => {
    const geos = [-12.5, -10.0, -7.5, -5.0, -2.5, 0, 2.5, 5.0, 7.5, 10.0, 12.5].map((z) => {
      const geo = new THREE.BoxGeometry(RECORDS_ROOM_WIDTH, 0.24, 0.32);
      geo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, RECORDS_ROOM_HEIGHT - 0.12, z));
      return geo;
    });
    return mergeGeometries(geos, false);
  }, []);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="archive-records-room">
      <mesh position={[0, -0.08, 0]} material={floorMaterial} receiveShadow>
        <boxGeometry args={[RECORDS_ROOM_WIDTH + 0.36, 0.16, RECORDS_ROOM_LENGTH + 0.36]} />
      </mesh>

      <mesh position={[0, RECORDS_ROOM_HEIGHT + 0.08, 0]} material={ceilingMaterial} receiveShadow>
        <boxGeometry args={[RECORDS_ROOM_WIDTH + 0.36, 0.16, RECORDS_ROOM_LENGTH + 0.36]} />
      </mesh>

      {mergedCornicesAndPlinthsGeo && (
        <mesh geometry={mergedCornicesAndPlinthsGeo} material={wainscotWoodMaterial} castShadow receiveShadow />
      )}

      {mergedCeilingBeamsGeo && (
        <mesh geometry={mergedCeilingBeamsGeo} material={wainscotWoodMaterial} castShadow receiveShadow />
      )}

      {[-12.0, -8.0, -4.0, 0.0, 4.0, 8.0, 12.0].map((z) => (
        <RecordsRoomCeilingLamp key={z} position={[0, RECORDS_ROOM_HEIGHT, z]} />
      ))}

      {/* Subtle warm aisle fill lights so the oak floor remains readable down both side aisles */}
      {[-10.0, -3.3, 3.5].flatMap((z) =>
        [-3.55, 3.55].map((x) => (
          <pointLight
            key={`aisle-fill-${x}-${z}`}
            position={[x, 2.8, z]}
            color="#e8c088"
            intensity={0.45}
            distance={6.5}
            decay={1.8}
            castShadow={false}
          />
        )),
      )}

      <mesh geometry={mergedRecordsArchitectureGeo.conduit} material={conduitMaterial} />

      <mesh geometry={mergedRecordsArchitectureGeo.plaster} material={wallPlasterMaterial} receiveShadow />

      <mesh
        geometry={mergedRecordsArchitectureGeo.wainscot}
        material={wainscotWoodMaterial}
        castShadow
        receiveShadow
      />

      <InstancedArchivalStorageRacks />

      <RecordsCarrelWorkstation woodMaterial={wainscotWoodMaterial} />
    </group>
  );
}

useGLTF.preload("/objects/repository/ceiling_lamp_flower_style.glb");
