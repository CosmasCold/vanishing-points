"use client";

import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useTimingCalibratorStore } from "@/lib/equipment/timingCalibratorStore";
import { inputManager } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";

/**
 * Production VP-T04 Signal Timing Calibrator (Blender 5.3 master).
 * glTF axes: X width, Y up, +Z front panel; origin bottom centre.
 * Dimensions: body 320 x 244 x 142 mm; complete assembly 355.5 x 316.8 x 189.8 mm
 * including rubber corner bumpers, carry handle and connectors.
 */
export const TIMING_CALIBRATOR_URL = "/objects/tools/timing_calibrator.glb";
/** Local Draco decoder (copied from three) so the compressed GLB loads offline. */
export const TIMING_CALIBRATOR_DRACO_PATH = "/draco/";

const camPosScratch = new THREE.Vector3();
const camQuatScratch = new THREE.Quaternion();

interface LedMaterials {
  green: THREE.MeshStandardMaterial[];
  amber: THREE.MeshStandardMaterial[];
  blue: THREE.MeshStandardMaterial[];
  dark: THREE.MeshStandardMaterial[];
  lcd: THREE.MeshStandardMaterial | null;
}

/**
 * First-person carry model. Clone materials (shared geometry and textures) so
 * live instrument state can drive LEDs and LCD brightness without mutating the
 * cached glTF asset used elsewhere.
 */
function TimingCalibratorCarryScene() {
  const gltf = useGLTF(TIMING_CALIBRATOR_URL, TIMING_CALIBRATOR_DRACO_PATH);
  const { camera, scene, gl } = useThree();
  const carryGroupRef = useRef<THREE.Group>(null);
  const modelGroupRef = useRef<THREE.Group>(null);

  const assets = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.name = "vp-timing-calibrator-root";
    const materialBySource = new Map<THREE.Material, THREE.Material>();
    const cloned: THREE.Material[] = [];
    const leds: LedMaterials = { green: [], amber: [], blue: [], dark: [], lcd: null };
    const refs: { screen: THREE.Mesh | null; screenGlass: THREE.Mesh | null; modeKnob: THREE.Object3D | null } = {
      screen: null, screenGlass: null, modeKnob: null,
    };

    const cloneMaterial = (src: THREE.Material): THREE.Material => {
      const existing = materialBySource.get(src);
      if (existing) return existing;
      const copy = src.clone();
      // Desktop instrument viewmodel: no self-shadowing into the panel.
      (copy as THREE.MeshStandardMaterial).envMapIntensity = 1.0;
      materialBySource.set(src, copy);
      cloned.push(copy);
      return copy;
    };

    const cloneMaterialUnique = (src: THREE.Material): THREE.Material => {
      const copy = src.clone();
      (copy as THREE.MeshStandardMaterial).envMapIntensity = 1.0;
      cloned.push(copy);
      return copy;
    };

    root.traverse((obj) => {
      obj.userData.vpEquipmentIgnoreRaycast = true;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const isLed = mesh.name.startsWith("vp_t04_led_");
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((mat) => (isLed ? cloneMaterialUnique(mat) : cloneMaterial(mat)));
      } else if (mesh.material) {
        mesh.material = isLed ? cloneMaterialUnique(mesh.material) : cloneMaterial(mesh.material);
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std.name === "M_T04_LCD_Active") leds.lcd = std;
        if (isLed) {
          if (std.name === "M_T04_LED_Green") leds.green.push(std);
          else if (std.name === "M_T04_LED_Amber") leds.amber.push(std);
          else if (std.name === "M_T04_LED_Blue") leds.blue.push(std);
          else if (std.name === "M_T04_LED_Off") leds.dark.push(std);
        }
      }
      if (mesh.name === "vp_t04_screen") refs.screen = mesh;
      if (mesh.name === "vp_t04_screen_glass") refs.screenGlass = mesh;
      if (mesh.name === "vp_t04_mode_knob") refs.modeKnob = mesh;
    });

    return { root, materials: cloned, leds, refs };
  }, [gltf.scene]);

  // Ensure metals read correctly in environments without a scene environment map
  // (Canfranc, field shells), following the shared SurveyTabletModel pattern.
  useEffect(() => {
    let fallbackTarget: THREE.WebGLRenderTarget | null = null;
    let envTexture = scene.environment as THREE.Texture | null;
    if (!envTexture) {
      const pmrem = new THREE.PMREMGenerator(gl);
      fallbackTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      pmrem.dispose();
      envTexture = fallbackTarget.texture;
    }
    for (const mat of assets.materials) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!("envMap" in std)) continue;
      std.envMap = envTexture;
      const metal = typeof std.metalness === "number" ? std.metalness : 0;
      std.envMapIntensity = metal > 0.5 ? 0.95 : metal > 0.1 ? 0.7 : 0.42;
      if (std.name === "M_T04_LCD_Active" || std.name === "M_T04_LED_Green" ||
          std.name === "M_T04_LED_Amber" || std.name === "M_T04_LED_Blue") {
        std.envMapIntensity = 0.3;
      }
      std.needsUpdate = true;
    }
    return () => {
      if (fallbackTarget) fallbackTarget.dispose();
    };
  }, [assets, gl, scene]);

  // Dispose only cloned materials; cached glTF geometry and textures stay shared.
  useEffect(() => {
    return () => {
      for (const mat of assets.materials) mat.dispose();
    };
  }, [assets]);

  useFrame((state) => {
    const st = useTimingCalibratorStore.getState();
    const ctx = inputManager.getContext();
    const t = state.clock.elapsedTime;
    const carry = carryGroupRef.current;
    const showCarry =
      st.stage === "carried" && (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK");
    if (carry) {
      carry.visible = showCarry;
      if (showCarry) {
        camera.getWorldPosition(camPosScratch);
        camera.getWorldQuaternion(camQuatScratch);
        carry.position.copy(camPosScratch);
        carry.quaternion.copy(camQuatScratch);
        // Held in the left hand, clear of the torch beam origin at lower right,
        // tilted so the LCD and panel face the investigator.
        carry.translateX(-0.12);
        carry.translateY(-0.268);
        carry.translateZ(-0.56);
        carry.rotateX(-0.34);
        carry.rotateY(-0.24);
        carry.rotateZ(0.035);
        if (modelGroupRef.current) {
          // Restrained handheld sway; no gameplay effect.
          modelGroupRef.current.position.y = Math.sin(t * 1.15) * 0.0022;
          modelGroupRef.current.rotation.z = Math.sin(t * 0.85) * 0.006;
        }
      }
    }

    const { leds, refs } = assets;
    const listen = st.mode === "listen";
    if (leds.lcd) {
      const base = listen ? 0.86 : 1.08;
      leds.lcd.emissiveIntensity = base + Math.sin(t * 1.7) * 0.025;
    }
    for (const mat of leds.blue) mat.emissiveIntensity = listen ? 2.0 : 0.03;
    for (const mat of leds.amber) mat.emissiveIntensity = listen ? 0.03 : 2.0;
    for (const mat of leds.green) mat.emissiveIntensity = !listen && st.isLocked ? 2.0 : 0.03;
    for (const mat of leds.dark) mat.emissiveIntensity = 0.03;
    if (refs.modeKnob) {
      refs.modeKnob.rotation.z = listen ? 0 : -0.55;
    }
  });

  return (
    <group
      ref={carryGroupRef}
      name="vp-timing-calibrator-carry"
      visible={false}
      frustumCulled={false}
      userData={{ vpEquipmentIgnoreRaycast: true }}
    >
      <group ref={modelGroupRef} name="vp-timing-calibrator-model">
        <primitive object={assets.root} />
      </group>
    </group>
  );
}

export function TimingCalibratorModel() {
  const stage = useTimingCalibratorStore((s) => s.stage);
  const worldId = useGameStore((s) => {
    if (s.session.phase === "case") return s.session.currentCaseId;
    if (s.session.phase === "archive") return "archive";
    return null;
  });

  useEffect(() => {
    useTimingCalibratorStore.getState().syncWorld(worldId);
  }, [worldId]);

  if (stage === "stowed") return null;
  return (
    <Suspense fallback={null}>
      <TimingCalibratorCarryScene />
    </Suspense>
  );
}
