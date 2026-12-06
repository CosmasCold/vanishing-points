"use client";
import { springObjectAxis } from "@/lib/cinematics/physicalMotion";
import { triggerShadowUpdate, invalidateMovingShadowCaster } from "@/hooks/useShadowOptimization";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useArchiveInteractionState } from "../subscenes/ArchiveInteractionState";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { createMaterialBatches, batchStaticArchiveMeshes, type MaterialBatchEntry } from "./ArchiveMaterialBatch";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import Case01FolderObject from "../Case01FolderObject";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import ArchiveDeskLampLight, { CARREL_DESK_EMITTER, CARREL_DESK_TARGET } from './ArchiveDeskLampLight';
import ArchiveCrtTerminal from './ArchiveCrtTerminal';
import { ARCHIVE_PENDANT_COLOR, archiveLampIntensity } from './ArchivePendantResponse';
import { neutralWoodSample } from "../corridor/ArchiveCorridorMaterials";
import { applyBrassPatina } from "../shaders/ArchiveAgingShaders";
import { applyArchivalPaperShader } from "../shaders/archiveMaterialEnhancer";
import {
  ROOM_FLOOR_Y,
  ContactShadowDecal,
  optimizeArchivalMaterial,
  liftMeshMaterials,
  seededRandom,
  DESK_DRESSING_TEMPLATE_CACHE,
  getSharedArchiveMaterial,
  getSharedArchivalPaperMaterial,
  getSharedArchivalBrassMaterial,
  deduplicateGLTFMaterial,
  cloneArchiveMaterial,
  ArchiveDistanceCull,
} from "./ArchiveRoomShared";

if (typeof window !== "undefined") {
  const carrelPreloads = [
    "/objects/archive/victorian_style_tabledesk.glb",
    "/objects/archive/victorian_chair.glb",
    "/objects/archive/persian_tabriz_pictorial_carpet.glb",
    "/objects/archive/desk_lamp.glb",
    "/objects/archive/computer_terminal.glb",
    "/objects/archive/inkwell_and_nibpen.glb",
    "/objects/archive/vintage_mantel_clock.glb",
    "/objects/archive/vintage_wooden_drawer_01/vintage_wooden_drawer_01_1k.gltf",
    "/objects/archive/antique_leather_book_aged_low-poly.glb",
    "/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb",
    "/objects/archive/old_books_props.glb",
    "/objects/archive/stack_of_papers.glb",
  ];
  const defer = (fn: () => void) => {
    if (typeof (window as any).requestIdleCallback === "function") {
      (window as any).requestIdleCallback(fn, { timeout: 2000 });
    } else {
      setTimeout(fn, 0);
    }
  };
  carrelPreloads.forEach((p, i) => defer(() => { try { useGLTF.preload(p); } catch {} }));
}

/* ============================================================
   DESK ASSET
   BatchedMesh consolidation: 7 draw calls collapsed into 1 single dispatch
   ============================================================ */
export function DeskAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_style_tabledesk.glb");

  const batchedDesk = useMemo(() => {
    scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child);
    });

    const flattened = new THREE.Group();
    meshes.forEach((child) => {
      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    flattened.rotation.set(0, -Math.PI / 2, 0);
    flattened.updateMatrixWorld(true);

    const rotatedBounds = new THREE.Box3().setFromObject(flattened);
    const rotatedSize = new THREE.Vector3();
    rotatedBounds.getSize(rotatedSize);

    const targetWidth = 3.6;
    const fitScale =
      rotatedSize.x > 0.0001 ? targetWidth / rotatedSize.x : 0.006;
    flattened.scale.setScalar(fitScale);
    flattened.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(flattened);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    const groupM = new THREE.Matrix4()
      .makeTranslation(-fittedCenter.x, -fittedBounds.min.y, -fittedCenter.z)
      .multiply(new THREE.Matrix4().makeScale(fitScale, fitScale, fitScale))
      .multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));

    const deskMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    meshes.forEach(child => {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const upgradedMats = mats.map((m) => {
        const authored = cloneArchiveMaterial(m, "carrel-desk-authored");
        if (m instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(authored, {
            anisotropy: 16,
            specularAntiAliasing: true,
          });
          // Hand-polished desk: the most reflective joinery in the room, but
          // still a dry film over grain rather than fresh lacquer.
          if (authored instanceof THREE.MeshStandardMaterial) {
            authored.roughness = 0.46;
            authored.metalness = 0;
            authored.envMapIntensity = 0.92;
          }
        }
        return authored;
      });
      deskMaterials.set(child, Array.isArray(child.material) ? upgradedMats : upgradedMats[0]);

    });
    const entries: MaterialBatchEntry[] = meshes.map((m) => {
      const geom = m.geometry.clone();
      geom.computeBoundingBox();
      geom.computeBoundingSphere();
      return {
        geometry: geom,
        material: deskMaterials.get(m)!,
        matrix: groupM.clone().multiply(m.matrixWorld),
      };
    });

    return createMaterialBatches(entries, "Carrel7B_BatchedDesk");
  }, [scene]);

  return (
    <group
      position={[0.05, ROOM_FLOOR_Y, -0.34]}
      scale={[0.78, 0.6, 0.78]}
      name="carrel7b-desk-group"
    >
      <primitive object={batchedDesk} />
    </group>
  );
}

/* ============================================================
   CARREL PLAQUE
   ============================================================ */
const carrelPlaqueTextureCache = { current: null as THREE.CanvasTexture | null };

function createCarrelPlaqueTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (carrelPlaqueTextureCache.current) return carrelPlaqueTextureCache.current;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#a88540";
  ctx.fillRect(0, 0, 512, 128);

  const rand = seededRandom(42);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(225, 195, 115, 0.15)" : "rgba(80, 55, 20, 0.12)";
    ctx.fillRect(0, rand() * 128, 512, 1 + rand() * 2);
  }

  ctx.strokeStyle = "#4a3512";
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.strokeStyle = "rgba(255, 235, 175, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 492, 108);

  ctx.fillStyle = "#1e160a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 44px 'Georgia', serif";
  ctx.shadowColor = "rgba(255, 235, 175, 0.45)";
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
  ctx.shadowBlur = 1;
  ctx.fillText("CARREL 7-B", 256, 50);

  ctx.font = "500 20px 'Georgia', serif";
  ctx.fillText("HISTORICAL INQUIRY DEPT", 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  carrelPlaqueTextureCache.current = tex;
  return tex;
}

export function CarrelPlaque() {
  const [texture, setTexture] = React.useState<THREE.CanvasTexture | null>(carrelPlaqueTextureCache.current);

  React.useEffect(() => {
    if (texture) return;
    const defer = (fn: () => void) => {
      if (typeof (window as any).requestIdleCallback === "function") {
        (window as any).requestIdleCallback(fn, { timeout: 100 });
      } else {
        setTimeout(fn, 0);
      }
    };
    defer(() => {
      const tex = createCarrelPlaqueTexture();
      if (tex) setTexture(tex);
    });
  }, [texture]);

  const plaqueMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.22,
      metalness: 0.90,
      color: "#ffffff",
    });
    applyBrassPatina(mat, {
      polishedColor: "#d8b248",
      patinaColor: "#3a3e26",
      creviceStrength: 2.2,
      keySuffix: "carrel-plaque",
    });
    return mat;
  }, [texture]);

  const brassScrewMat = useMemo(() => getSharedArchivalBrassMaterial(), []);

  return (
    <group position={[0.24, 1.047, 0.22]} rotation={[-Math.PI / 2, 0, 0]} name="carrel-7b-plaque">
      <mesh castShadow receiveShadow material={plaqueMaterial}>
        <boxGeometry args={[0.16, 0.042, 0.005]} />
      </mesh>
      <mesh position={[-0.07, 0, 0.003]} rotation={[Math.PI / 2, 0, 0]} material={brassScrewMat}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.003, 12]} />
      </mesh>
      <mesh position={[0.07, 0, 0.003]} rotation={[Math.PI / 2, 0, 0]} material={brassScrewMat}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.003, 12]} />
      </mesh>
    </group>
  );
}

/* ============================================================
   CHAIR ASSET
   Unified PBR Materials & Pre-computed Bounding Volumes
   ============================================================ */
export function ChairAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_chair.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const isCloth =
        child.name.includes("cloth") ||
        (Array.isArray(child.material)
          ? child.material.some((m) => m.name === "cloth")
          : (child.material as THREE.Material)?.name === "cloth");

      mesh.material = (Array.isArray(child.material) ? child.material : [child.material]).map(source => getSharedArchiveMaterial(`chair-lift:${isCloth}:${source.uuid}`, () => liftMeshMaterials(source, isCloth ? 0.08 : 0.18))); if (!Array.isArray(child.material)) mesh.material = mesh.material[0];
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (isCloth) {
            optimizeArchivalMaterial(m, {
              roughness: 0.90,
              metalness: 0.0,
              anisotropy: 8,
            });
            m.emissive.setRGB(0, 0, 0);
            m.emissiveIntensity = 0;
            m.onBeforeCompile = THREE.Material.prototype.onBeforeCompile;
            m.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
          } else {
            optimizeArchivalMaterial(m, {
              roughness: 0.44,
              metalness: 0.0,
              normalScale: 0.75,
              anisotropy: 8,
            });
            m.emissive.setRGB(0, 0, 0);
            m.emissiveIntensity = 0;
          }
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
    flattened.rotation.set(0, Math.PI, 0);
    flattened.updateMatrixWorld(true);

    flattened.scale.setScalar(0.98);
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
    return batchStaticArchiveMeshes(flattened, "Carrel7B_BatchedChair");
  }, [scene]);

  return (
    <group position={[0.05, ROOM_FLOOR_Y, 0.82]}>
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   PERSIAN RUG ASSET
   ============================================================ */
export function PersianRugAsset() {
  const { scene } = useGLTF("/objects/archive/persian_tabriz_pictorial_carpet.glb");

  const rugNormalMap = useMemo(() => {
    return getSharedTexture("/textures/corridor/Carpet016_1K-JPG_NormalGL.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
  }, []);

  const rugRoughnessMap = useMemo(() => {
    return getSharedTexture("/textures/corridor/Carpet016_1K-JPG_Roughness.jpg", {
      colorSpace: THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
  }, []);

  const rug = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = false;
        child.receiveShadow = true;

        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              // Ensure color map is properly clamped and filtered
              if (m.map) {
                m.map.colorSpace = THREE.SRGBColorSpace;
                m.map.anisotropy = 8;
                m.map.needsUpdate = true;
              }

              // Subtle warm antique tone lift to blend with Archive warm interior
              m.color.setRGB(0.96, 0.94, 0.92);

              // Aged wool/silk textile roughness response
              m.roughness = 0.92;
              m.metalness = 0.0;
              m.userData.archiveTextile = true;

              // Assign micro-weave normal and roughness maps
              m.normalMap = rugNormalMap;
              m.normalScale.set(0.40, 0.40);
              m.roughnessMap = rugRoughnessMap;

              // Add uv2 attribute if missing for tiled micro-surface texture
              if (child.geometry && !child.geometry.attributes.uv2 && child.geometry.attributes.uv) {
                child.geometry.setAttribute("uv2", child.geometry.attributes.uv);
              }

              // Shader customization:
              // 1. Tiled micro-normal and micro-roughness across the textile weave
              // 2. Analytical contact shadow & motivated ambient occlusion beneath desk & chair
              // 3. Natural perimeter edge falloff so rug rests organically on wooden floorboards
              m.onBeforeCompile = (shader) => {
                shader.vertexShader = shader.vertexShader.replace(
                  "#include <uv_pars_vertex>",
                  `#include <uv_pars_vertex>
                   varying vec3 vRugWorldPos;`
                );
                shader.vertexShader = shader.vertexShader.replace(
                  "#include <worldpos_vertex>",
                  `#include <worldpos_vertex>
                   vRugWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
                );

                shader.fragmentShader = shader.fragmentShader.replace(
                  "#include <uv_pars_fragment>",
                  `#include <uv_pars_fragment>
                   varying vec3 vRugWorldPos;`
                );

                // Modify diffuseColor with motivated contact occlusion and edge falloff
                shader.fragmentShader = shader.fragmentShader.replace(
                  "#include <roughnessmap_fragment>",
                  `#include <roughnessmap_fragment>
                   // World coordinate based contact occlusion & shadowing
                   // Desk footprint: X [-1.45, 1.45], Z [-0.85, 0.15]
                   vec2 deskDist = max(abs(vRugWorldPos.xz - vec2(0.05, -0.34)) - vec2(1.25, 0.42), vec2(0.0));
                   float deskOcc = smoothstep(0.45, 0.0, length(deskDist));

                   // Chair footprint: X [-0.35, 0.45], Z [0.55, 1.10]
                   vec2 chairDist = max(abs(vRugWorldPos.xz - vec2(0.05, 0.82)) - vec2(0.32, 0.32), vec2(0.0));
                   float chairOcc = smoothstep(0.35, 0.0, length(chairDist));

                   // Outer perimeter contact edge falloff against floorboards (Rug bounds: X [-1.80, 1.81], Z [-1.15, 1.47])
                   float edgeX = 1.0 - smoothstep(1.68, 1.80, abs(vRugWorldPos.x));
                   float edgeZ = 1.0 - smoothstep(1.15, 1.35, abs(vRugWorldPos.z - 0.16));
                   float perimeterEdge = clamp(edgeX * edgeZ, 0.0, 1.0);

                   // Contact occlusion darkening under heavy oak desk and chair
                   float totalOcc = clamp(deskOcc * 0.45 + chairOcc * 0.28 + (1.0 - perimeterEdge) * 0.18, 0.0, 0.65);
                   diffuseColor.rgb *= (1.0 - totalOcc);

                   // Micro textile roughness increase in shadowed and high-traffic pile areas
                   roughnessFactor = clamp(roughnessFactor + 0.05 * totalOcc, 0.82, 1.0);`
                );
              };

              m.customProgramCacheKey = () => "archive-persian-rug-matte-v2";
              optimizeArchivalMaterial(m, {
                roughness: 0.92,
                metalness: 0.0,
                normalScale: 0.40,
                anisotropy: 8,
              });
            }
          });
        }
      }
    });
    return root;
  }, [scene, rugNormalMap, rugRoughnessMap]);

  return (
    <primitive
      object={rug}
      position={[0, 0.014, 0.15]}
      scale={[1, 1, 1]}
    />
  );
}

/* ============================================================
   DESK LAMP ASSET
   ============================================================ */
export function DeskLampAsset({ deskLampOn = false }: { deskLampOn?: boolean }) {
  const { scene } = useGLTF("/objects/archive/desk_lamp.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      const originalMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const upgradedMats = originalMats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const phys = new THREE.MeshPhysicalMaterial({
            color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
            map: m.map,
            roughness: Math.min(m.roughness, 0.24),
            roughnessMap: m.roughnessMap,
            metalness: m.metalness,
            metalnessMap: m.metalnessMap,
            normalMap: m.normalMap,
            normalScale: m.normalScale ? m.normalScale.clone().multiplyScalar(0.67) : new THREE.Vector2(0.50, 0.50),
            aoMap: m.aoMap,
            aoMapIntensity: m.aoMapIntensity,
            emissive: new THREE.Color(0x000000),
            emissiveMap: m.emissiveMap,
            emissiveIntensity: 0,
            transparent: m.transparent,
            opacity: m.opacity,
            clearcoat: 0.88,
            clearcoatRoughness: 0.12,
          });
          optimizeArchivalMaterial(phys, {
            normalScale: 0.50,
            anisotropy: 16,
            clearcoat: 0.88,
            clearcoatRoughness: 0.12,
          });

          phys.onBeforeCompile = (shader) => {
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
          phys.customProgramCacheKey = () => "archive-bankers-lamp-task-pbr-v3";

          return phys;
        }
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? upgradedMats : upgradedMats[0];

      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 0.5;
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
    flattened.updateMatrixWorld(true);
    return batchStaticArchiveMeshes(flattened, "Carrel7B_BatchedDeskLamp");
  }, [scene]);

  return (
    <group
      position={[-1.05, 0.98, -0.62]}
      rotation={[0, 0.32, 0]}
      userData={{ interactable: "desk-lamp" }}
      name="archive-desk-lamp"
    >
      <primitive object={object} />
      <ArchiveDeskLampLight on={deskLampOn} eventName="archive:toggle-lamp"
        emitter={CARREL_DESK_EMITTER} targetPosition={CARREL_DESK_TARGET}
        intensity={archiveLampIntensity(2.8, '#fae49d', ARCHIVE_PENDANT_COLOR)} phase={.7}
        angle={Math.PI / 2.7} penumbra={.92} shadowRadius={3}
        spillIntensity={0} />
      <mesh position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.52, 10]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ============================================================
   DESK PROPS & CLOCK
   Canonical Materials & Pre-computed Bounding Volumes
   ============================================================ */
export function DeskPropAsset({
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
      mesh.raycast = () => {};
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : cloneArchiveMaterial(mesh.material, path);

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          if (material.name === "Brass__-_Brushed") {
            optimizeArchivalMaterial(material, {
              roughness: 0.36,
              metalness: 0.88,
              normalScale: 0.70,
              anisotropy: 8,
              aoMapIntensity: 1.25,
            });
          } else if (material.name === "gold_pattern") {
            optimizeArchivalMaterial(material, {
              roughness: 0.42,
              metalness: 0.82,
              normalScale: 0.65,
              anisotropy: 8,
            });
          } else if (material.name === "black_metal") {
            optimizeArchivalMaterial(material, {
              roughness: 0.55,
              metalness: 0.70,
              normalScale: 0.60,
              anisotropy: 8,
            });
          } else if (material.name === "wood") {
            optimizeArchivalMaterial(material, {
              roughness: 0.48,
              metalness: 0.02,
              normalScale: 0.75,
              anisotropy: 8,
            });
          }
        }
        if (material.name === "lambert8" && "color" in material) {
          material.color.setHSL(0.075, 0.22, 0.24);
          if ("roughness" in material) {
            material.roughness = 0.82;
          }
        }
      });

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
    flattened.updateMatrixWorld(true);
    return batchStaticArchiveMeshes(flattened, "Carrel7B_BatchedDeskProp_" + path);
  }, [scene, targetHeight, path]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

export function WorkingMantelClock({
  position,
  targetHeight,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF("/objects/archive/vintage_mantel_clock.glb");
  const secHandRef = useRef<THREE.Object3D | null>(null);
  const minHandRef = useRef<THREE.Object3D | null>(null);
  const hourHandRef = useRef<THREE.Object3D | null>(null);

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const root = scene.clone(true);
    root.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(root, true);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const fitScale = size.y > 0.0001 ? targetHeight / size.y : 1;
    root.scale.setScalar(fitScale);
    root.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(root, true);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);
    root.position.set(-fittedCenter.x, -fittedBounds.min.y, -fittedCenter.z);
    root.updateMatrixWorld(true);


    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const isGlass = child.name === "Object_19" || child.name.toLowerCase().includes("glass");
        if (isGlass) {
          child.visible = false;
          child.castShadow = false;
          child.receiveShadow = false;
          return;
        }
        child.visible = true;
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = () => {};
        child.material = Array.isArray(child.material)
          ? child.material.map(m => cloneArchiveMaterial(m, "working-clock"))
          : cloneArchiveMaterial(child.material, "working-clock");
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((mat) => {
          if (mat instanceof THREE.MeshStandardMaterial) {
            const matName = mat.name.toLowerCase();
            if (matName.includes("brass") || matName.includes("gold")) {
              optimizeArchivalMaterial(mat, {
                roughness: 0.15,
                metalness: 0.94,
                normalScale: 0.65,
                anisotropy: 8,
              });
              mat.envMapIntensity = 1.45;
            } else if (matName.includes("steel") || matName.includes("black_metal")) {
              optimizeArchivalMaterial(mat, {
                roughness: 0.20,
                metalness: 0.88,
                normalScale: 0.65,
                anisotropy: 8,
              });
              mat.envMapIntensity = 1.35;
            } else if (matName.includes("nmber") || matName.includes("dial")) {
              optimizeArchivalMaterial(mat, {
                roughness: 0.42,
                metalness: 0.0,
                anisotropy: 8,
              });
            } else if (matName.includes("wood")) {
              optimizeArchivalMaterial(mat, {
                roughness: 0.26,
                metalness: 0.0,
                normalScale: 0.75,
                anisotropy: 8,
              });
              mat.envMapIntensity = 1.4;
            } else {
              optimizeArchivalMaterial(mat, {
                roughness: 0.26,
                metalness: 0.05,
                anisotropy: 8,
              });
              mat.envMapIntensity = 1.4;
            }
          }
        });
      }
    });

    secHandRef.current = root.getObjectByName("sec_hand_11") ?? null;
    minHandRef.current = root.getObjectByName("min_hand_9") ?? null;
    hourHandRef.current = root.getObjectByName("hour_hand_8") ?? null;

    return root;
  }, [scene, targetHeight]);

  useFrame(() => {
    const now = typeof performance !== "undefined" ? performance.now() * 0.001 : Date.now() * 0.001;
    const secNow = now % 60;
    const tickStep = Math.floor(secNow * 2);
    const tickFrac = (secNow * 2) - tickStep;
    const bounce = Math.sin(tickFrac * Math.PI * 3.3) * Math.exp(-tickFrac * 14.0) * 0.006;
    const baseSecAngle = (tickStep / 120) * Math.PI * 2;
    const secAngle = baseSecAngle + bounce;

    if (secHandRef.current) {
      secHandRef.current.rotation.z = -secAngle;
    }
    if (minHandRef.current) {
      const minAngle = ((now / 60) % 60) * (Math.PI * 2 / 60);
      minHandRef.current.rotation.z = -minAngle;
    }
    if (hourHandRef.current) {
      const hourAngle = ((now / 3600) % 12) * (Math.PI * 2 / 12);
      hourHandRef.current.rotation.z = -hourAngle;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

export function getDeskDressingTemplate(
  scene: THREE.Group,
  path: string,
  targetHeight: number,
): THREE.Group {
  const cacheKey = `${path}:${targetHeight}`;
  const existing = DESK_DRESSING_TEMPLATE_CACHE.get(cacheKey);
  if (existing) {
    return existing;
  }

  scene.updateMatrixWorld(true);
  const flattened = new THREE.Group();

  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.updateMatrixWorld(true);
    const material = Array.isArray(child.material)
      ? child.material.map(m => cloneArchiveMaterial(m, `dressing:${path}`))
      : cloneArchiveMaterial(child.material, `dressing:${path}`);
    const mesh = new THREE.Mesh(child.geometry, material);
    mesh.matrix.copy(child.matrixWorld);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = true;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      if (!mat) return;
      if (path.includes("old_books_props")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.88,
          metalness: 0.0,
          normalScale: 0.65,
          anisotropy: 4,
        });
      } else if (path.includes("stack_of_papers") || path.includes("newspaper")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.94,
          metalness: 0.0,
          normalScale: 0.45,
          anisotropy: 4,
        });
        if (mat instanceof THREE.MeshStandardMaterial) {
          applyArchivalPaperShader(mat);
          if (!mat.userData?.paperTinted) {
            mat.color.multiply(new THREE.Color("#b4a488"));
            mat.userData = { ...mat.userData, paperTinted: true };
          }
        }
      } else if (path.includes("box_for_documents")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.94,
          metalness: 0.0,
          normalScale: 0.30,
          anisotropy: 4,
        });
        const cabinetMaterial = mat as THREE.MeshStandardMaterial;
        if (cabinetMaterial.isMeshStandardMaterial && !cabinetMaterial.userData?.tinted) {
          cabinetMaterial.color.multiply(new THREE.Color("#d0b894"));
          cabinetMaterial.metalness = 0;
          cabinetMaterial.roughness = 0.94;
          cabinetMaterial.emissive.set("#000000");
          cabinetMaterial.emissiveIntensity = 0;
          cabinetMaterial.userData = { ...cabinetMaterial.userData, tinted: true };
        }
      } else if (path.includes("victorian_framed_painting")) {
        optimizeArchivalMaterial(mat, {
          roughness: 0.68,
          metalness: 0.22,
          anisotropy: 8,
        });
      } else if (path.includes("vintage_mantel_clock")) {
        const matName = mat.name.toLowerCase();
        if (matName.includes("brass") || matName.includes("gold")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.15,
            metalness: 0.94,
            anisotropy: 8,
          });
          mat.envMapIntensity = 1.45;
        } else if (matName.includes("steel") || matName.includes("black_metal")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.20,
            metalness: 0.88,
            anisotropy: 8,
          });
          mat.envMapIntensity = 1.35;
        } else if (matName.includes("glass")) {
          mat.transparent = true;
          mat.opacity = 0.72;
          optimizeArchivalMaterial(mat, {
            roughness: 0.08,
            metalness: 0.0,
            anisotropy: 8,
          });
        } else if (matName.includes("nmber") || matName.includes("dial")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.42,
            metalness: 0.0,
            anisotropy: 8,
          });
        } else {
          optimizeArchivalMaterial(mat, {
            roughness: 0.26,
            metalness: 0.0,
            anisotropy: 8,
          });
          mat.envMapIntensity = 1.4;
        }
      }
    });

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
  flattened.updateMatrixWorld(true);

  DESK_DRESSING_TEMPLATE_CACHE.set(cacheKey, flattened);
  return flattened;
}

export function ArchiveDeskDressingAsset({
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
    const template = getDeskDressingTemplate(scene, path, targetHeight);
    return template.clone(true);
  }, [scene, targetHeight, path]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   COMPUTER TERMINAL ASSET
   ============================================================ */
export function ComputerTerminalAsset({
  position,
  targetHeight,
  rotation = [0, 0, 0],
  interactableId = "archive-terminal",
}: {
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
  /** Which physical terminal this casing is; resolves its own application. */
  interactableId?: string;
}) {
  const { scene } = useGLTF("/objects/archive/computer_terminal.glb");

  const object = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (
        child.name === "Plane_BackgroundMaterial_0" ||
        child.name === "Plane_ShadowMaterial_0"
      ) {
        return;
      }

      const mesh = child.clone(true);
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();

      const rawMat = Array.isArray(child.material) ? child.material[0] : child.material;
      mesh.material = deduplicateGLTFMaterial(rawMat, "computer_terminal", (std) => {
        std.roughness = 0.55;
        std.metalness = 0.65;
      });
      flattened.add(mesh);
    });

    flattened.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(flattened);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    if (size.y > 0.0001) {
      flattened.scale.setScalar(targetHeight / size.y);
    }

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
  }, [scene, targetHeight]);

  return (
    <group
      position={position}
      rotation={rotation}
      userData={{ interactable: interactableId }}
      name={interactableId}
    >
      <primitive object={object} />
      <ArchiveCrtTerminal object={object} interactableId={interactableId} />
      <mesh visible={false} position={[0, targetHeight / 2, 0]} userData={{ interactable: interactableId }}>
        <boxGeometry args={[0.5, targetHeight, 0.5]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

/* ============================================================
   RIGHT STORAGE
   ============================================================ */
/* ============================================================
   RIGHT STORAGE ASSET (DRAWER & DOSSIER)
   ============================================================ */
export function RightStorageAsset({
  drawerOpen = false,
  caseRetrieved = false,
}: {
  drawerOpen?: boolean;
  caseRetrieved?: boolean;
}) {
  const { scene } = useGLTF(
    "/objects/archive/vintage_wooden_drawer_01/vintage_wooden_drawer_01_1k.gltf",
  );
  const drawerRef = useRef<THREE.Group>(null);
  const drawerZRef = useRef(0);
  const isMovingRef = useRef(false);
  const restoreMount = useArchiveInteractionState()?.independentLifecycle;
  const initialDrawerOpen = useRef(drawerOpen);

  const { bodyBatched, drawerObject, fitScale, offset } = useMemo(() => {
    scene.updateMatrixWorld(true);

    const bodyEntries: MaterialBatchEntry[] = [];
    const drawerGroup = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.updateMatrixWorld(true);

      const material = (Array.isArray(child.material) ? child.material : [child.material]).map(m =>
        deduplicateGLTFMaterial(m, "right-storage", std => {
          optimizeArchivalMaterial(std, { roughness: 0.50, metalness: 0.0, normalScale: 0.85, anisotropy: 8 });
          if (std instanceof THREE.MeshStandardMaterial && !std.userData?.walnutCabinetTinted) {
            std.userData = { ...std.userData, walnutCabinetTinted: true, preventSanitization: true };
            const prevCompile = std.onBeforeCompile;
            std.onBeforeCompile = (shader, renderer) => {
              prevCompile?.call(std, shader, renderer);
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <metalnessmap_fragment>",
                `#include <metalnessmap_fragment>
                #ifdef USE_MAP
                float woodMask = 1.0;
                #ifdef USE_METALNESSMAP
                woodMask = 1.0 - smoothstep(0.05, 0.18, texture2D(metalnessMap, vMetalnessMapUv).b);
                #endif
                vec4 walnutSample = sampledDiffuseColor;
                ${neutralWoodSample("walnutSample", "#423026", 0.10)}
                diffuseColor.rgb = mix(diffuseColor.rgb, walnutSample.rgb, woodMask);
                #endif`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                #ifdef USE_METALNESSMAP
                float woodRoughMask = 1.0 - smoothstep(0.05, 0.18, texture2D(metalnessMap, vMetalnessMapUv).b);
                roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.40), woodRoughMask);
                #endif`
              );
            };
            std.customProgramCacheKey = () => "carrel-right-storage-walnut-v1";
            std.needsUpdate = true;
          }
        })
      );
      const materials = Array.isArray(child.material) ? material : material[0];
      const isDrawer02 =
        child.name.includes("drawer02") ||
        child.name === "Cube.129" ||
        (child.parent && child.parent.name.includes("drawer02"));

      if (isDrawer02) {
        const mesh = new THREE.Mesh(child.geometry, materials);
        mesh.matrix.copy(child.matrixWorld);
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.geometry.computeBoundingBox();
        mesh.geometry.computeBoundingSphere();
        drawerGroup.add(mesh);
      } else {
        const geom = child.geometry.clone();
        geom.computeBoundingBox();
        geom.computeBoundingSphere();
        bodyEntries.push({
          geometry: geom,
          material: materials,
          matrix: child.matrixWorld.clone(),
        });
      }
    });

    const bodyBatchedMesh = createMaterialBatches(
      bodyEntries,
      "Carrel7B_BatchedRightStorageBody",
    );

    const fullGroup = new THREE.Group();
    fullGroup.add(bodyBatchedMesh.clone(true), drawerGroup.clone(true));
    fullGroup.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(fullGroup);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 1.08;
    const s = size.y > 0.0001 ? targetHeight / size.y : 1;

    fullGroup.scale.setScalar(s);
    fullGroup.updateMatrixWorld(true);

    const fittedBounds = new THREE.Box3().setFromObject(fullGroup);
    const fittedCenter = new THREE.Vector3();
    fittedBounds.getCenter(fittedCenter);

    const ox = -fittedCenter.x;
    const oy = -fittedBounds.min.y;
    const oz = -fittedCenter.z;

    if (restoreMount) drawerGroup.position.z = initialDrawerOpen.current ? 0.32 : 0;
    return {
      bodyBatched: bodyBatchedMesh,
      drawerObject: drawerGroup,
      fitScale: s,
      offset: [ox, oy, oz] as [number, number, number],
    };
  }, [scene]);

  useFrame((state, delta) => {
    if (!drawerRef.current) return;
    const targetZ = drawerOpen ? 0.32 : 0;
    const prevZ = drawerRef.current.position.z;
    springObjectAxis(drawerRef.current, "position", "z", targetZ, delta, 12);
    drawerZRef.current = drawerRef.current.position.z;
    const moved = Math.abs(drawerRef.current.position.z - prevZ) > 0.0001;

    if (moved) {
      isMovingRef.current = true;
      invalidateMovingShadowCaster(drawerRef.current, state.gl);
    } else if (isMovingRef.current) {
      // Authoritative settle frame
      isMovingRef.current = false;
      invalidateMovingShadowCaster(drawerRef.current, state.gl);
    }
  });

  return (
    <group
      position={[2.45, ROOM_FLOOR_Y, -1.45]}
      userData={{ interactable: "field-case-storage" }}
      name="field-case-storage"
    >
      <group position={offset} scale={fitScale}>
        <primitive object={bodyBatched} />
        <group ref={drawerRef}>
          <primitive object={drawerObject} />
          {!caseRetrieved && (
            <Case01FolderObject
              position={[0.0, 0.4, 0.05]}
              rotation={[-0.15, 0.04, 0]}
              scale={0.28}
              interactable={drawerOpen}
            />
          )}
        </group>
      </group>
      <mesh position={[0, 0.54, 0]}>
        <boxGeometry args={[1.75, 1.15, 0.95]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ============================================================
   ARCHIVE CARREL ZONE ORCHESTRATION
   ============================================================ */
export interface ArchiveCarrelZoneProps {
  deskLampOn?: boolean;
  drawerOpen?: boolean;
  caseRetrieved?: boolean;
}

export default function ArchiveCarrelZone({
  deskLampOn = false,
  drawerOpen = false,
  caseRetrieved = false,
}: ArchiveCarrelZoneProps) {
  useEffect(() => {
    archiveLifecycle.reportComponentReady("carrel");
  }, []);

  const paper = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c1b69b",
        roughness: 0.96,
        metalness: 0,
      }),
    [],
  );

  return (
    <group name="archive-carrel-zone">
      <DeskAsset />
      <group
        userData={{ interactable: "archive-chair-7b" }}
        name="carrel-7b-chair-group"
      >
        <ChairAsset />
        <mesh
          position={[0.05, 0.45, 0.78]}
          userData={{ interactable: "archive-chair-7b" }}
        >
          <boxGeometry args={[0.55, 0.35, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh
          position={[0.05, 0.95, 1.03]}
          userData={{ interactable: "archive-chair-7b" }}
        >
          <boxGeometry args={[0.52, 0.65, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* Desk Lamp Practical & Lighting */}
      <PersianRugAsset />
      <DeskLampAsset deskLampOn={deskLampOn} />
      <ContactShadowDecal
        position={[-1.05, 1.041, -0.62]}
        scale={[0.32, 0.32]}
        opacity={0.82}
      />

      {/* Desk props */}
      <ArchiveDistanceCull
        name="carrel-book-cull"
      >
        <DeskPropAsset
          path="/objects/archive/antique_leather_book_aged_low-poly.glb"
          position={[-0.95, 1.04, -0.25]}
          targetHeight={0.085}
          rotation={[0, 0.18, 0]}
        />
        <ContactShadowDecal
          position={[-0.95, 1.042, -0.25]}
          scale={[0.42, 0.32]}
          opacity={0.78}
        />
      </ArchiveDistanceCull>

      <ComputerTerminalAsset
        position={[0.78, 1.01, -0.3]}
        targetHeight={0.48}
        rotation={[0, -0.2, 0]}
      />
      <ContactShadowDecal
        position={[0.78, 1.036, -0.3]}
        scale={[0.54, 0.44]}
        opacity={0.82}
      />

      <ArchiveDistanceCull
        name="carrel-inkwell-cull"
      >
        <DeskPropAsset
          path="/objects/archive/inkwell_and_nibpen.glb"
          position={[-0.72, 1.02, -0.5]}
          targetHeight={0.2}
          rotation={[0, 0.18, 0]}
        />
        <ContactShadowDecal
          position={[-0.72, 1.038, -0.5]}
          scale={[0.26, 0.26]}
          opacity={0.72}
        />
      </ArchiveDistanceCull>

      <ArchiveDistanceCull
        name="carrel-clock-cull"
      >
        <WorkingMantelClock
          position={[0.0, 1.035, -0.62]}
          targetHeight={0.3}
          rotation={[0, -0.06, 0]}
        />
        <ContactShadowDecal
          position={[0.0, 1.036, -0.62]}
          scale={[0.46, 0.28]}
          opacity={0.75}
        />
      </ArchiveDistanceCull>

      <ArchiveDistanceCull
        name="carrel-newspaper-cull"
      >
        <ArchiveDeskDressingAsset
          path="/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb"
          position={[-1.5, ROOM_FLOOR_Y, -0.62]}
          targetHeight={0.17}
          rotation={[0, 0.28, -0.045]}
        />
        <ContactShadowDecal
          position={[-1.5, ROOM_FLOOR_Y, -0.62]}
          scale={[0.55, 0.45]}
          opacity={0.5}
        />
      </ArchiveDistanceCull>

      {/* Right storage cabinet & desk dressing */}
      <RightStorageAsset drawerOpen={drawerOpen} caseRetrieved={caseRetrieved} />
      <ArchiveDistanceCull
        name="carrel-storage-dressing-cull"
      >
        <ArchiveDeskDressingAsset
          path="/objects/archive/old_books_props.glb"
          position={[2.78, 1.08, -1.33]}
          targetHeight={0.18}
          rotation={[0, -0.06, 0]}
        />
        <ArchiveDeskDressingAsset
          path="/objects/archive/stack_of_papers.glb"
          position={[2.2, 1.08, -1.32]}
          targetHeight={0.012}
          rotation={[0, -0.18, 0]}
        />
      </ArchiveDistanceCull>

      {caseRetrieved && (
        <group name="case-01-dossier-assembly">
          <Case01FolderObject scale={0.5} />
          <mesh
            position={[-0.295, 0.92, -0.10]}
            rotation={[-0.025, 0.03, 0.015]}
            material={getSharedArchivalPaperMaterial()}
            receiveShadow
          >
            <boxGeometry args={[0.675, 0.009, 0.41]} />
          </mesh>
          <mesh
            position={[0.09, 0.925, -0.17]}
            rotation={[-0.02, -0.05, -0.025]}
            material={getSharedArchivalPaperMaterial()}
            receiveShadow
          >
            <boxGeometry args={[0.525, 0.0095, 0.24]} />
          </mesh>
        </group>
      )}

    </group>
  );
}
