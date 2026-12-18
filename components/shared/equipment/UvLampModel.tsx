"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useUvLampStore } from "@/lib/equipment/uvLampStore";
import { inputManager } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";

const LAMP_URL = "/objects/tools/uv_examination_lamp.glb";

const camPosScratch = new THREE.Vector3();
const camQuatScratch = new THREE.Quaternion();

function cloneWithMaterials(root: THREE.Object3D) {
  const r = root.clone(true);
  const mats = new Map<THREE.Material, THREE.Material>();
  r.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // Held viewmodel should not cast shadows onto its own beam
    m.castShadow = false;
    m.receiveShadow = true;
    if (Array.isArray(m.material)) {
      m.material = m.material.map((mat) => {
        let c = mats.get(mat);
        if (!c) { c = mat.clone(); mats.set(mat, c); }
        return c;
      });
    } else if (m.material) {
      let c = mats.get(m.material);
      if (!c) { c = m.material.clone(); mats.set(m.material, c); }
      m.material = c;
    }
  });
  r.traverse((o) => { o.userData.vpEquipmentIgnoreRaycast = true; });
  return r;
}

export function UvLampModel() {
  const gltf = useGLTF(LAMP_URL);
  const { camera } = useThree();

  const stage = useUvLampStore((s) => s.stage);

  const carryGroupRef = useRef<THREE.Group>(null);
  const lampRef = useRef<THREE.Group>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  const spotTargetRef = useRef<THREE.Object3D>(null);

  const assets = useMemo(() => {
    const lamp = cloneWithMaterials(gltf.scene);
    lamp.name = "vp-uv-lamp";
    const box = new THREE.Box3().setFromObject(lamp);
    const size = box.getSize(new THREE.Vector3());
    // Normalize to ~18cm length (real-world handheld UV lamp)
    const targetLength = 0.18;
    const scale = targetLength / Math.max(size.x, size.y, size.z);
    const yOffset = -box.min.y * scale;
    // Front emitter sits at the forward-most (-Z) face of the lamp + 3cm clearance
    const emitterZ = box.min.z * scale - 0.03;
    const emitterY = (size.y * 0.65) * scale;
    return { lamp, yOffset, scale, box, emitterZ, emitterY };
  }, [gltf.scene]);

  // Equip, mode toggle and world sync are owned by EquipmentSwitchingHost.
  // World sync
  useEffect(() => {
    const worldId = useGameStore.getState().session.phase === "case"
      ? useGameStore.getState().session.currentCaseId
      : useGameStore.getState().session.phase === "archive"
        ? "archive"
        : null;
    useUvLampStore.getState().syncWorld(worldId);
  }, []);

  // Attach spot light target whenever the lamp mounts/equips
  useEffect(() => {
    const spot = spotRef.current;
    const target = spotTargetRef.current;
    if (spot && target) {
      spot.target = target;
    }
  }, [stage]);

  useFrame((state) => {
    const st = useUvLampStore.getState();
    const ctx = inputManager.getContext();
    const t = state.clock.elapsedTime;

    const carryGroup = carryGroupRef.current;
    const showCarry = st.stage === "carried" && (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK");
    if (carryGroup) {
      carryGroup.visible = showCarry;
      if (showCarry) {
        camera.getWorldPosition(camPosScratch);
        camera.getWorldQuaternion(camQuatScratch);
        carryGroup.position.copy(camPosScratch);
        carryGroup.quaternion.copy(camQuatScratch);
        // Lower-right carry framing
        carryGroup.translateX(0.14);
        carryGroup.translateY(-0.15);
        carryGroup.translateZ(-0.30);
        carryGroup.rotateX(0.10);
        carryGroup.rotateY(-0.08);
      }
    }

    // Update spot light based on mode
    const spot = spotRef.current;
    const target = spotTargetRef.current;
    if (spot) {
      if (target && spot.target !== target) {
        spot.target = target;
      }
      const isUv = st.mode === "uv";
      spot.color.set(isUv ? 0x7c4dff : 0xfff6e8);
      spot.intensity = showCarry ? (isUv ? 4.5 : 3.2) : 0;
      // Subtle flicker for realism
      spot.intensity *= 0.97 + Math.sin(t * 20) * 0.03;
    }
  });

  if (stage === "stowed") return null;

  return (
    <group name="vp-uv-lamp-root" frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
      <group ref={carryGroupRef} name="vp-uv-lamp-carry" visible={false} frustumCulled={false}>
        <group ref={lampRef} position={[0, assets.yOffset, 0]} scale={assets.scale}>
          <primitive object={assets.lamp} />
        </group>
        {/* SpotLight anchored ahead of the front (-Z) emitter face, aimed forward (-Z) */}
        <spotLight
          ref={spotRef}
          position={[0.0, assets.emitterY, assets.emitterZ]}
          angle={0.48}
          penumbra={0.65}
          distance={8}
          decay={1.0}
          intensity={0}
          color={0x7c4dff}
        />
        <object3D ref={spotTargetRef} position={[0, assets.emitterY, -8.0]} />
      </group>
    </group>
  );
}

export function UvLampHUD() {
  const stage = useUvLampStore((s) => s.stage);
  const mode = useUvLampStore((s) => s.mode);
  const lastStatus = useUvLampStore((s) => s.lastStatus);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!lastStatus) { setToast(null); return; }
    setToast(lastStatus);
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [lastStatus]);

  if (stage === "stowed") return null;
  return (
    <>
      {/* Persistent control hints — bottom-center, above locomotion bar */}
      <div style={{
        position: "fixed", bottom: 96, left: "50%", transform: "translateX(-50%)",
        zIndex: 42, pointerEvents: "none", padding: "8px 14px", borderRadius: 6,
        background: "rgba(9,14,16,.88)", color: "#cad8d6",
        fontFamily: "monospace", fontSize: 12, lineHeight: 1.5, textAlign: "center",
      }}>
        <div>[Tab] Equip / Stow UV Lamp</div>
        <div>[N] Toggle UV-A / White Light</div>
        <div style={{ marginTop: 4, color: mode === "uv" ? "#7c4dff" : "#ffffff" }}>
          Mode: {mode === "uv" ? "UV-A (365 nm)" : "White Light"}
        </div>
      </div>
      {/* Transient toast — bottom-right, no overlap with hints */}
      {toast && (
        <div style={{
          position: "fixed", bottom: 96, right: 24,
          zIndex: 43, pointerEvents: "none", padding: "7px 14px", borderRadius: 6,
          background: "rgba(9,14,16,.84)", color: "#cad8d6",
          fontFamily: "monospace", fontSize: 12, whiteSpace: "nowrap",
        }}>
          {toast}
        </div>
      )}
    </>
  );
}