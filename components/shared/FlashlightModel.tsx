"use client";

/**
 * FlashlightModel — the investigator's handheld torch viewmodel.
 *
 * Source: authored in Blender (tools/flashlight/build_asset.py), exported as
 * GLB with Draco compression. Materials follow the 5-slot PBR standard:
 * Body_AnodizedMetal, Rubber_Grip_Port, Reflector_Mirror, Lens_Glass, Emitter_LED.
 *
 * The GLB is authored with its beam along +Z. This module normalizes it once
 * per instance onto the shared rig convention (lib/cinematics/flashlightOptics):
 * origin at the grip, -Z facing the beam target, and the lens plane sitting at
 * FLASHLIGHT_LENS_LOCAL.z. The rig solves the spotlight from that same lens
 * point, so the beam always leaves the modeled head.
 */

import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { FLASHLIGHT_LENS_LOCAL } from "@/lib/cinematics/flashlightOptics";

export const FLASHLIGHT_MODEL_URL = "/objects/flashlight.glb";
/** Lens plane to tail cap, in meters. */
export const FLASHLIGHT_BODY_LENGTH = 0.173;

function LoadedFlashlight() {
  const { scene } = useGLTF(FLASHLIGHT_MODEL_URL);

  const prepared = useMemo(() => {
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

      const matName = source.name ?? "";

      if (matName === "Reflector_Mirror") {
        const reflector = material as THREE.MeshStandardMaterial;
        reflector.transparent = false;
        reflector.opacity = 1;
        reflector.depthWrite = true;
        reflector.color.set(0xb8bcc2);
        reflector.metalness = 0.98;
        reflector.roughness = 0.10;
        reflector.envMapIntensity = 1.2;
        reflector.side = THREE.DoubleSide;
        reflector.needsUpdate = true;
      } else if (matName === "Lens_Glass") {
        const glass = material as THREE.MeshPhysicalMaterial;
        glass.transmission = 0;
        glass.transparent = true;
        glass.opacity = 0.34;
        glass.depthWrite = false;
        glass.roughness = 0.05;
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
      } else if (matName === "Rubber_Grip_Port") {
        const rubber = material as THREE.MeshStandardMaterial;
        rubber.color.set(0x141517);
        rubber.metalness = 0.0;
        rubber.roughness = 0.78;
        rubber.envMapIntensity = 0.4;
        rubber.needsUpdate = true;
      } else if (matName === "Emitter_LED") {
        const led = material as THREE.MeshStandardMaterial;
        led.color.set(0x211a10);
        led.metalness = 0.0;
        led.roughness = 0.40;
        led.emissive.set(0x000000);
        led.emissiveIntensity = 0;
        led.needsUpdate = true;
        if (mesh.name !== "flashlight-emitter") mesh.name = "flashlight-emitter";
      } else {
        // Body_AnodizedMetal (default)
        const standard = material as THREE.MeshStandardMaterial;
        standard.color.set(0x191c20);
        standard.metalness = 0.90;
        standard.roughness = 0.38;
        standard.envMapIntensity = 0.9;
        standard.emissive.set(0x0a0c10);
        standard.emissiveIntensity = 1;
        standard.needsUpdate = true;
        if (matName === "Body_AnodizedMetal") mesh.name = "flashlight-body-shell";
      }

      mesh.material = material;
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = FLASHLIGHT_BODY_LENGTH / size.z;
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
