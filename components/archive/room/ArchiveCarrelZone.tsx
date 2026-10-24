"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import Case01FolderObject from "../Case01FolderObject";
import { getArchiveLampCookieTexture } from "../shaders/archiveLightCookies";
import { applyBrassPatina } from "../shaders/ArchiveAgingShaders";
import { applyArchivalPaperShader } from "../shaders/archiveMaterialEnhancer";
import {
  ROOM_FLOOR_Y,
  ContactShadowDecal,
  optimizeArchivalMaterial,
  liftMeshMaterials,
  seededRandom,
  DESK_DRESSING_TEMPLATE_CACHE,
} from "./ArchiveRoomShared";

useGLTF.preload("/objects/archive/victorian_style_tabledesk.glb");
useGLTF.preload("/objects/archive/victorian_chair.glb");
useGLTF.preload("/objects/archive/persian_tabriz_pictorial_carpet.glb");
useGLTF.preload("/objects/archive/desk_lamp.glb");
useGLTF.preload("/objects/archive/computer_terminal.glb");
useGLTF.preload("/objects/archive/inkwell_and_nibpen.glb");
useGLTF.preload("/objects/archive/vintage_mantel_clock.glb");
useGLTF.preload("/objects/archive/vintage_wooden_drawer_01/vintage_wooden_drawer_01_1k.gltf");
useGLTF.preload("/objects/archive/antique_leather_book_aged_low-poly.glb");
useGLTF.preload("/objects/archive/cc0_newspaper_stack_-_ready_to_unity_hdrp.glb");
useGLTF.preload("/objects/archive/old_books_props.glb");
useGLTF.preload("/objects/archive/stack_of_papers.glb");

/* ============================================================
   DESK LAMP PRACTICAL LIGHT
   Physical lamp stays; only the exaggerated volumetric cone is removed.
   ============================================================ */
export function AnimatedDeskLampPractical({ on: propOn = true }: { on?: boolean }) {
  const lightRef = useRef<THREE.PointLight>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  const coronaMeshRef = useRef<THREE.Mesh>(null);
  const surgeTimeRef = useRef(0);
  const { camera } = useThree();
  const onRef = useRef(propOn);

  useEffect(() => {
    onRef.current = propOn;
    if (propOn) {
      surgeTimeRef.current = 0.06;
      if (spotRef.current) spotRef.current.shadow.needsUpdate = true;
    }
  }, [propOn]);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn = typeof custom.detail?.on === "boolean" ? custom.detail.on : !onRef.current;
      onRef.current = nextOn;
      if (nextOn) {
        surgeTimeRef.current = 0.06;
      }
      if (spotRef.current) {
        spotRef.current.shadow.needsUpdate = true;
      }
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  const deskTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(1.10, -0.42, -0.18);
    return target;
  }, []);

  const halationTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0.0, "rgba(255, 248, 225, 0.65)");
    grad.addColorStop(0.20, "rgba(255, 238, 185, 0.32)");
    grad.addColorStop(0.45, "rgba(255, 218, 130, 0.12)");
    grad.addColorStop(0.70, "rgba(255, 188, 90, 0.02)");
    grad.addColorStop(1.0, "rgba(255, 150, 50, 0.0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    return new THREE.CanvasTexture(canvas);
  }, []);

  const lampCookie = useMemo(() => getArchiveLampCookieTexture(), []);

  useFrame((state, delta) => {
    if (!lightRef.current) return;
    const isLampOn = onRef.current;

    if (!isLampOn) {
      lightRef.current.intensity = 0;
      if (spotRef.current) {
        spotRef.current.intensity = 0.00001; // Imperceptible micro-intensity keeps shadow pipeline active and pre-warmed
        spotRef.current.shadow.autoUpdate = false;
      }
      if (coronaMeshRef.current) {
        coronaMeshRef.current.visible = false;
      }
      return;
    }

    const t = state.clock.getElapsedTime();
    const acHum = 1.0 + Math.sin(t * 120.0 * Math.PI) * 0.014;

    let targetIntensity = 4.25 * acHum;
    if (surgeTimeRef.current > 0) {
      surgeTimeRef.current -= delta;
      targetIntensity *= 0.55;
    }

    lightRef.current.intensity = targetIntensity;
    if (spotRef.current) {
      spotRef.current.intensity = targetIntensity * 0.30;
      spotRef.current.shadow.autoUpdate = false;
    }

    if (coronaMeshRef.current) {
      coronaMeshRef.current.visible = true;
      coronaMeshRef.current.quaternion.copy(camera.quaternion);
      const mat = coronaMeshRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = 0.12 * (targetIntensity / 4.25);
      }
    }
  });

  return (
    <group position={[-1.05, 1.4, -0.16]}>
      <primitive object={deskTarget} />
      <pointLight
        ref={lightRef}
        intensity={0}
        distance={3.35}
        decay={2}
        color="#fae49d"
        castShadow={false}
      />
      <spotLight
        ref={spotRef}
        target={deskTarget}
        map={lampCookie ?? undefined}
        intensity={0.00001}
        visible={true}
        distance={2.9}
        angle={Math.PI / 3.25}
        penumbra={0.82}
        decay={2}
        color="#fae49d"
        castShadow={false}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.00005}
        shadow-normalBias={0.018}
        shadow-camera-near={0.05}
        shadow-camera-far={3.0}
      />
      {halationTexture && (
        <mesh
          ref={coronaMeshRef}
          position={[0, -0.06, -0.46]}
          renderOrder={10}
          visible={false}
        >
          <planeGeometry args={[0.26, 0.26]} />
          <meshBasicMaterial
            map={halationTexture}
            color="#fae8ba"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={true}
          />
        </mesh>
      )}
    </group>
  );
}

/* ============================================================
   DESK ASSET
   ============================================================ */
export function DeskAsset() {
  const { scene } = useGLTF("/objects/archive/victorian_style_tabledesk.glb");

  const object = useMemo(() => {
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

    flattened.position.set(
      -fittedCenter.x,
      -fittedBounds.min.y,
      -fittedCenter.z,
    );
    flattened.updateMatrixWorld(true);
    return flattened;
  }, [scene]);

  return (
    <group
      position={[0.05, ROOM_FLOOR_Y, -0.34]}
      scale={[0.78, 0.6, 0.78]}
    >
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   CARREL PLAQUE
   ============================================================ */
export function CarrelPlaque() {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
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
    return tex;
  }, []);

  const plaqueMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: texture ?? undefined,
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

  return (
    <group position={[0.24, 1.047, 0.22]} rotation={[-Math.PI / 2, 0, 0]} name="carrel-7b-plaque">
      <mesh castShadow receiveShadow material={plaqueMaterial}>
        <boxGeometry args={[0.16, 0.042, 0.005]} />
      </mesh>
      <mesh position={[-0.07, 0, 0.003]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.003, 12]} />
        <meshStandardMaterial roughness={0.28} metalness={0.92} color="#d4af37" />
      </mesh>
      <mesh position={[0.07, 0, 0.003]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.003, 12]} />
        <meshStandardMaterial roughness={0.28} metalness={0.92} color="#d4af37" />
      </mesh>
    </group>
  );
}

/* ============================================================
   CHAIR ASSET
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

      mesh.material = liftMeshMaterials(mesh.material, isCloth ? 0.08 : 0.18);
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
            m.onBeforeCompile = () => {};
            m.customProgramCacheKey = () => "archive-chair-default";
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
    return flattened;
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

  const rug = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = false;
        child.receiveShadow = true;
      }
    });
    return root;
  }, [scene]);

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

  const { object, lampMaterials } = useMemo(() => {
    scene.updateMatrixWorld(true);
    const flattened = new THREE.Group();
    const matsList: THREE.MeshPhysicalMaterial[] = [];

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
            emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
            emissiveMap: m.emissiveMap,
            emissiveIntensity: m.emissiveIntensity,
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
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
              #ifdef USE_MAP
                vec4 diffSample = texture2D( map, vMapUv );
                float isEmeraldGlass = step(0.05, diffSample.g - diffSample.r);
                totalEmissiveRadiance *= isEmeraldGlass;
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
          phys.customProgramCacheKey = () => "archive-bankers-lamp-emerald-pbr-v2";

          matsList.push(phys);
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
    return { object: flattened, lampMaterials: matsList };
  }, [scene]);

  useEffect(() => {
    const updateEmissive = (isOn: boolean) => {
      lampMaterials.forEach((m) => {
        if (isOn) {
          m.emissive.set("#154828");
          m.emissiveIntensity = 0.65;
        } else {
          m.emissive.set("#000000");
          m.emissiveIntensity = 0;
        }
      });
    };

    updateEmissive(deskLampOn);

    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      if (typeof custom.detail?.on === "boolean") {
        updateEmissive(custom.detail.on);
      } else {
        const currentlyOn = lampMaterials.some((m) => m.emissiveIntensity > 0);
        updateEmissive(!currentlyOn);
      }
    };

    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, [lampMaterials, deskLampOn]);

  return (
    <group
      position={[-1.05, 0.98, -0.62]}
      rotation={[0, 0.32, 0]}
      userData={{ interactable: "desk-lamp" }}
      name="archive-desk-lamp"
    >
      <primitive object={object} />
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

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();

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
    return flattened;
  }, [scene, targetHeight]);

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
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = () => {};
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((mat) => {
          if (mat instanceof THREE.MeshStandardMaterial) {
            optimizeArchivalMaterial(mat, {
              roughness: 0.38,
              metalness: 0.85,
              normalScale: 0.65,
              anisotropy: 8,
              aoMapIntensity: 1.25,
            });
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
    const mesh = new THREE.Mesh(child.geometry, child.material);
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
            roughness: 0.22,
            metalness: 0.92,
            anisotropy: 8,
          });
        } else if (matName.includes("steel") || matName.includes("black_metal")) {
          optimizeArchivalMaterial(mat, {
            roughness: 0.32,
            metalness: 0.88,
            anisotropy: 8,
          });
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
            roughness: 0.55,
            metalness: 0.0,
            anisotropy: 8,
          });
        } else {
          optimizeArchivalMaterial(mat, {
            roughness: 0.44,
            metalness: 0.0,
            anisotropy: 8,
          });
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
}: {
  position: [number, number, number];
  targetHeight: number;
  rotation?: [number, number, number];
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
      const rawMaterials = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : [mesh.material.clone()];
      rawMaterials.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(m, { anisotropy: 8 });
        }
      });
      mesh.material = Array.isArray(mesh.material) ? rawMaterials : rawMaterials[0];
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
      userData={{ interactable: "archive-terminal" }}
      name="archive-terminal"
    >
      <primitive object={object} />
      <mesh visible={false} position={[0, targetHeight / 2, 0]} userData={{ interactable: "archive-terminal" }}>
        <boxGeometry args={[0.5, targetHeight, 0.5]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

/* ============================================================
   ARCHIVE SPEAKER ASSET
   ============================================================ */
export function ArchiveSpeakerAsset() {
  return (
    <group
      position={[-3.18, 2.25, -0.42]}
      rotation={[0, -Math.PI / 2, 0]}
      userData={{ interactable: "archive-speaker" }}
      name="archive-speaker"
    >
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[0.32, 0.4, 0.16]} />
        <meshStandardMaterial color="#302418" roughness={0.78} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.02, 0.082]}>
        <planeGeometry args={[0.25, 0.28]} />
        <meshStandardMaterial color="#161412" roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh position={[0, -0.15, 0.083]}>
        <planeGeometry args={[0.16, 0.03]} />
        <meshStandardMaterial color="#8e7344" roughness={0.45} metalness={0.75} />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.4, 0.48, 0.26]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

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

  const { bodyObject, drawerObject, fitScale, offset } = useMemo(() => {
    scene.updateMatrixWorld(true);
    const bodyGroup = new THREE.Group();
    const drawerGroup = new THREE.Group();

    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child.clone(true);
      mesh.material = Array.isArray(child.material)
        ? child.material.map((m) => m.clone())
        : child.material.clone();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          optimizeArchivalMaterial(m, {
            roughness: 0.50,
            metalness: 0.0,
            normalScale: 0.85,
            anisotropy: 8,
          });
        }
      });
      child.updateMatrixWorld(true);
      mesh.matrix.copy(child.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = true;

      const isDrawer02 =
        child.name.includes("drawer02") ||
        child.name === "Cube.129" ||
        (child.parent && child.parent.name.includes("drawer02"));

      if (isDrawer02) {
        drawerGroup.add(mesh);
      } else {
        bodyGroup.add(mesh);
      }
    });

    const fullGroup = new THREE.Group();
    fullGroup.add(bodyGroup.clone(true), drawerGroup.clone(true));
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

    return {
      bodyObject: bodyGroup,
      drawerObject: drawerGroup,
      fitScale: s,
      offset: [ox, oy, oz] as [number, number, number],
    };
  }, [scene]);

  useFrame((_, delta) => {
    if (!drawerRef.current) return;
    const targetZ = drawerOpen ? 0.32 : 0;
    drawerZRef.current = THREE.MathUtils.damp(
      drawerZRef.current,
      targetZ,
      8,
      delta,
    );
    drawerRef.current.position.z = drawerZRef.current;
  });

  return (
    <group
      position={[2.45, ROOM_FLOOR_Y, -1.45]}
      userData={{ interactable: "field-case-storage" }}
      name="field-case-storage"
    >
      <group position={offset} scale={fitScale}>
        <primitive object={bodyObject} />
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
      <ArchiveSpeakerAsset />
      <DeskAsset />
      <CarrelPlaque />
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

      <WorkingMantelClock
        position={[0.0, 1.02, -0.62]}
        targetHeight={0.3}
        rotation={[0, -0.06, 0]}
      />
      <ContactShadowDecal
        position={[0.0, 1.036, -0.62]}
        scale={[0.46, 0.28]}
        opacity={0.75}
      />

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

      {/* Right storage cabinet & desk dressing */}
      <RightStorageAsset drawerOpen={drawerOpen} caseRetrieved={caseRetrieved} />
      <ArchiveDeskDressingAsset
        path="/objects/archive/old_books_props.glb"
        position={[2.78, 1.08, -1.45]}
        targetHeight={0.18}
        rotation={[0, -0.06, 0]}
      />
      <ArchiveDeskDressingAsset
        path="/objects/archive/stack_of_papers.glb"
        position={[2.2, 1.08, -1.32]}
        targetHeight={0.012}
        rotation={[0, -0.18, 0]}
      />

      {caseRetrieved && (
        <group name="case-01-dossier-assembly">
          <Case01FolderObject scale={0.5} />
          <mesh
            position={[-0.295, 0.92, -0.10]}
            rotation={[-0.025, 0.03, 0.015]}
            material={paper}
            receiveShadow
          >
            <boxGeometry args={[0.675, 0.009, 0.41]} />
          </mesh>
          <mesh
            position={[0.09, 0.925, -0.17]}
            rotation={[-0.02, -0.05, -0.025]}
            material={paper}
            receiveShadow
          >
            <boxGeometry args={[0.525, 0.0095, 0.24]} />
          </mesh>
        </group>
      )}

      <AnimatedDeskLampPractical on={deskLampOn} />
    </group>
  );
}
