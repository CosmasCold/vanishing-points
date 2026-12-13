"use client";

/**
 * FlashlightModel — the investigator's handheld torch viewmodel.
 *
 * One authored model for the whole game: every case mounts this through the
 * shared `FlashlightRig`, and the Archive pocket torch mounts it directly.
 *
 * Source: "Flashlight Swiss Arms" by TheSolomon, licensed CC-BY-4.0
 * (https://sketchfab.com/3d-models/flashlight-swiss-arms-d996eb16f53f47df9b13ddbf8fd279bb).
 *
 * The GLB is authored tiny (about 8 mm long) with its beam along +Z. This
 * module normalizes it once per instance onto the shared rig convention
 * (`lib/cinematics/flashlightOptics`): origin at the grip, -Z facing the beam
 * target, and the lens plane sitting at `FLASHLIGHT_LENS_LOCAL.z`. The rig
 * solves the spotlight from that same lens point, so the beam always leaves
 * the modeled head.
 */

import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { FLASHLIGHT_LENS_LOCAL } from "@/lib/cinematics/flashlightOptics";

export const FLASHLIGHT_MODEL_URL = "/objects/flashlight_swiss_arms.glb";
/** Lens plane to tail cap, in meters (the procedural predecessor's length). */
export const FLASHLIGHT_BODY_LENGTH = 0.173;

function LoadedFlashlight() {
  const { scene } = useGLTF(FLASHLIGHT_MODEL_URL);

  const prepared = useMemo(() => {
    // Clone per rig instance: the Archive and a case can both hold a torch,
    // and each needs its own emitter/lens materials. Geometries and textures
    // stay shared with the loader cache.
    const model = scene.clone(true);
    const materials: THREE.Material[] = [];

    model.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;

      const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const material = source.clone();
      materials.push(material);

      if (source.name === "refletor") {
        // The source ships the reflector fully transparent; it must read as a
        // machined bowl behind the glass.
        const reflector = material as THREE.MeshStandardMaterial;
        reflector.transparent = false;
        reflector.opacity = 1;
        reflector.depthWrite = true;
        reflector.color.set(0x9aa3ad);
        reflector.metalness = 0.45;
        reflector.roughness = 0.38;
        reflector.envMapIntensity = 1;
        reflector.side = THREE.DoubleSide;
        reflector.needsUpdate = true;
      } else if (source.name === "vidro") {
        // Thin viewmodel glass: no transmission pass (three re-renders the
        // scene for it), a faint warm emissive that the rig lifts when lit.
        const glass = material as THREE.MeshPhysicalMaterial;
        glass.transmission = 0;
        glass.transparent = true;
        glass.opacity = 0.34;
        glass.depthWrite = false;
        glass.roughness = 0.06;
        glass.metalness = 0;
        glass.envMapIntensity = 1;
        glass.clearcoat = 1;
        glass.clearcoatRoughness = 0.05;
        glass.emissive.set(0xffdfae);
        glass.emissiveIntensity = 0;
        glass.side = THREE.DoubleSide;
        glass.needsUpdate = true;
        mesh.name = "flashlight-lens-glass";
        mesh.renderOrder = 3;
      } else {
        // Hard anodizing is a dielectric oxide over the metal: keep most of
        // the response diffuse. The source metalness map would otherwise turn
        // the whole torch into a black silhouette in cases with no local
        // environment to reflect (the same reason the previous viewmodel was
        // dielectric-dominant). The low emissive is a legibility floor only.
        const standard = material as THREE.MeshStandardMaterial;
        standard.metalness = 0.15;
        standard.metalnessMap = null;
        standard.envMapIntensity = 0.8;
        standard.emissive.set(0x0a0c10);
        standard.emissiveIntensity = 1;
        standard.needsUpdate = true;
        if (source.name === "lanterna") mesh.name = "flashlight-body-shell";
      }

      mesh.material = material;
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = FLASHLIGHT_BODY_LENGTH / size.z;
    // After the 180-degree yaw the authored lens plane (+Z) becomes -Z.
    const lensPlacement = FLASHLIGHT_LENS_LOCAL.z + box.max.z * scale;

    const emitterGeometry = new THREE.CircleGeometry(size.x * scale * 0.26, 32);
    const emitterMaterial = new THREE.MeshBasicMaterial({
      color: 0x211a10,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    return {
      model,
      materials,
      scale,
      lensPlacement,
      centerX: center.x,
      centerY: center.y,
      emitterGeometry,
      emitterMaterial,
    };
  }, [scene]);

  useEffect(() => {
    const { materials, emitterGeometry, emitterMaterial } = prepared;
    return () => {
      for (const material of materials) material.dispose();
      emitterGeometry.dispose();
      emitterMaterial.dispose();
    };
  }, [prepared]);

  return (
    <group name="flashlight-model">
      {/* Authored beam axis (+Z) yawed onto the rig's -Z, scaled so the lens
          plane lands exactly at FLASHLIGHT_LENS_LOCAL and the barrel axis on
          the grip origin. */}
      <group
        name="flashlight-assembly"
        rotation={[0, Math.PI, 0]}
        scale={prepared.scale}
        position={[0, 0, prepared.lensPlacement]}
      >
        <primitive
          object={prepared.model}
          position={[-prepared.centerX, -prepared.centerY, 0]}
        />
      </group>
      {/* Emitter disc just behind the glass. The rig drives its color from the
          real beam output, so it stays dark when the torch is off. */}
      <mesh
        name="flashlight-emitter"
        geometry={prepared.emitterGeometry}
        material={prepared.emitterMaterial}
        position={[0, 0, FLASHLIGHT_LENS_LOCAL.z + 0.0045]}
        renderOrder={2}
      />
    </group>
  );
}

export function FlashlightModel() {
  return (
    <Suspense fallback={null}>
      <LoadedFlashlight />
    </Suspense>
  );
}

useGLTF.preload(FLASHLIGHT_MODEL_URL);

export default FlashlightModel;
