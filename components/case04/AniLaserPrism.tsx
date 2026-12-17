"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { useLaserPrismStore } from "@/lib/equipment/laserPrismStore";
import type { SurfacePlacementCandidate } from "@/lib/equipment/hydrophonePlacement";
import { evaluateSurfacePlacement } from "@/lib/equipment/hydrophonePlacement";
import { inputManager } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";
import { getTraversalManager } from "@/lib/framework/TraversalManager";

const INST_URL = "/objects/tools/laser_prism_instrument.glb";
const TGT_URL = "/objects/tools/laser_prism_target.glb";

const INST_OPTIC_HEIGHT = 1.55;
const TGT_REFLECTOR_HEIGHT = 1.915;

function cloneWithMaterials(root: THREE.Object3D) {
  const r = root.clone(true);
  r.userData.vpEquipmentIgnoreRaycast = true;
  const mats = new Map<THREE.Material, THREE.Material>();
  r.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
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
    const mesh = o as THREE.Mesh;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
    if (mat) {
      // Keep PBR textures and reflections. Neutralise emissive guide lights so
      // the station does not glow or bloom; displays keep their internal look.
      if (/guide light/i.test(mat.name || "")) {
        mat.emissive = new THREE.Color(0, 0, 0);
        mat.emissiveIntensity = 0;
        if (mat.emissiveMap) mat.emissiveMap = null;
      }
      (mat as THREE.MeshStandardMaterial & { envMapIntensity?: number }).envMapIntensity = Math.max(
        (mat as THREE.MeshStandardMaterial & { envMapIntensity?: number }).envMapIntensity ?? 1,
        1.0,
      );
      mat.needsUpdate = true;
    }
  });
  r.traverse((o) => { o.userData.vpEquipmentIgnoreRaycast = true; });
  return r;
}

function isIgnored(o: THREE.Object3D): boolean {
  let c: THREE.Object3D | null = o;
  while (c) {
    const n = c.name || "";
    if (n.startsWith("vp-laser-") || n.startsWith("vp-equipment-")) return true;
    if (n === "player-character-body" || n.startsWith("investigator-")) return true;
    if (c.userData?.vpEquipmentIgnoreRaycast) return true;
    c = c.parent;
  }
  return false;
}

export function AniLaserPrism3D() {
  const gltfI = useGLTF(INST_URL);
  const gltfT = useGLTF(TGT_URL);
  const { camera, scene, gl } = useThree();
  useEffect(() => {
    (window as unknown as { __aniScene?: THREE.Scene }).__aniScene = scene;
    (window as unknown as { __aniCamera?: THREE.Camera }).__aniCamera = camera;
  }, [scene, camera]);

  const instRef = useRef<THREE.Group>(null);
  const tgtRef = useRef<THREE.Group>(null);
  const previewRef = useRef<THREE.Group>(null);
  const beamRef = useRef<Line2>(null);
  const glintRef = useRef<THREE.Mesh>(null);
  const placementRingRef = useRef<THREE.Mesh>(null);
  const instYOffset = useRef(0);
  const tgtYOffset = useRef(0);

  const assets = useMemo(() => {
    const instPreview = cloneWithMaterials(gltfI.scene);
    instPreview.name = "vp-laser-instrument-preview";
    const instPlaced = cloneWithMaterials(gltfI.scene);
    instPlaced.name = "vp-laser-instrument";
    const tgt = cloneWithMaterials(gltfT.scene);
    tgt.name = "vp-laser-target";

    const ibox = new THREE.Box3().setFromObject(instPlaced);
    instYOffset.current = -ibox.min.y;
    const tbox = new THREE.Box3().setFromObject(tgt);
    tgtYOffset.current = -tbox.min.y;

    return { instPreview, instPlaced, tgt };
  }, [gltfI.scene, gltfT.scene]);

  const beamGeometry = useMemo(() => new LineGeometry(), []);
  const beamMaterial = useMemo(
    () =>
      new LineMaterial({
        color: 0x9fd6cf,
        linewidth: 1.0,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        toneMapped: true,
      }),
    [],
  );
  const beamLine = useMemo(() => {
    const l = new Line2(beamGeometry, beamMaterial);
    l.name = "vp-equipment-laser-beam";
    l.userData.vpEquipmentIgnoreRaycast = true;
    l.raycast = () => {};
    return l;
  }, [beamGeometry, beamMaterial]);

  const stage = useLaserPrismStore((s) => s.stage);
  const instrumentTransform = useLaserPrismStore((s) => s.instrumentTransform);
  const targetTransform = useLaserPrismStore((s) => s.targetTransform);
  const aimInstrument = useLaserPrismStore((s) => s.aimInstrument);

  const aimYawRef = useRef(0);
  const aimPitchRef = useRef(0);
  const autoAttemptRef = useRef<string | null>(null);

  useEffect(() => {
    if (!instrumentTransform || !targetTransform) return;
    const dx = targetTransform.x - instrumentTransform.x;
    const dy = targetTransform.y + TGT_REFLECTOR_HEIGHT - (instrumentTransform.y + INST_OPTIC_HEIGHT);
    const dz = targetTransform.z - instrumentTransform.z;
    const horiz = Math.hypot(dx, dz);
    const len = Math.hypot(horiz, dy);
    if (len < 1e-4) return;
    aimYawRef.current = Math.atan2(dx, dz);
    aimPitchRef.current = Math.asin(THREE.MathUtils.clamp(dy / len, -0.95, 0.95));
  }, [instrumentTransform, targetTransform]);

  const aimDir = () => {
    return new THREE.Vector3(
      Math.sin(aimYawRef.current) * Math.cos(aimPitchRef.current),
      Math.sin(aimPitchRef.current),
      Math.cos(aimYawRef.current) * Math.cos(aimPitchRef.current),
    );
  };

  const measureNow = () => {
    const st = useLaserPrismStore.getState();
    if (!st.instrumentTransform || !st.targetTransform) return { ok: false, reason: "not ready" };
    const sceneNow = (window as unknown as { __aniScene?: THREE.Scene }).__aniScene;
    if (!sceneNow) return { ok: false, reason: "no scene" };

    const inst = st.instrumentTransform;
    const tgt = st.targetTransform;
    const origin = new THREE.Vector3(inst.x, inst.y + INST_OPTIC_HEIGHT + instYOffset.current, inst.z);
    const target = new THREE.Vector3(tgt.x, tgt.y + TGT_REFLECTOR_HEIGHT + tgtYOffset.current, tgt.z);
    const toTarget = target.clone().sub(origin);
    const toTargetDir = toTarget.clone().normalize();
    const aDir = aimDir();
    if (aDir.dot(toTargetDir) < 0.92) {
      useLaserPrismStore.setState({ lastStatus: "Adjust instrument to target before measuring" });
      return { ok: false, reason: "not aligned" };
    }

    const ray = new THREE.Raycaster(origin, aDir);
    ray.near = 0.1;
    const targetDistance = origin.distanceTo(target);
    ray.far = targetDistance + 0.5;
    const hits = ray.intersectObjects(sceneNow.children, true);
    let blocked = false;
    let hitDistance = targetDistance;
    let hitLabel = "target";
    for (const h of hits) {
      if (isIgnored(h.object)) continue;
      const mesh = h.object as THREE.Mesh;
      if (!mesh.isMesh) continue;
      if (h.distance < targetDistance - 0.05) {
        blocked = true;
        hitDistance = h.distance;
        hitLabel = mesh.name || "obstruction";
        break;
      }
    }
    st.measure("case-04", blocked, hitDistance, hitLabel);
    return { ok: true, blocked, hitDistance, hitLabel };
  };

  // Auto-position prism after station is placed.
  useEffect(() => {
    if (stage !== "placed") return;
    if (targetTransform) return;
    if (!instrumentTransform) return;
    const key = `${instrumentTransform.x.toFixed(3)},${instrumentTransform.y.toFixed(3)},${instrumentTransform.z.toFixed(3)},${instrumentTransform.yaw.toFixed(3)}`;
    if (autoAttemptRef.current === key) return;
    autoAttemptRef.current = key;

    const adapter = getTraversalManager().getEnvironment("case-04");
    if (!adapter) {
      useLaserPrismStore.setState({ lastStatus: "Terrain unavailable; cannot position prism" });
      return;
    }
    const sx = instrumentTransform.x;
    const sy = instrumentTransform.y;
    const sz = instrumentTransform.z;
    const stationYaw = instrumentTransform.yaw + aimYawRef.current;
    const forward = new THREE.Vector3(Math.sin(stationYaw), 0, Math.cos(stationYaw));
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const optic = new THREE.Vector3(sx, sy + INST_OPTIC_HEIGHT + instYOffset.current, sz);

    const candidates: { d: number; lat: number }[] = [];
    for (const d of [10, 8, 12, 6, 14]) {
      for (const lat of [0, 2, -2, 4, -4]) {
        candidates.push({ d, lat });
      }
    }

    let chosen: { x: number; y: number; z: number; yaw: number } | null = null;
    for (const c of candidates) {
      const cx = sx + forward.x * c.d + right.x * c.lat;
      const cz = sz + forward.z * c.d + right.z * c.lat;
      const cy = adapter.ground(cx, cz);
      if (!Number.isFinite(cy)) continue;
      const b = adapter.bounds;
      if (cx < b.minX + 0.5 || cx > b.maxX - 0.5 || cz < b.minZ + 0.5 || cz > b.maxZ - 0.5) continue;
      const wDepth = adapter.water ? adapter.water.depthAt(cx, cz) : 0;
      const wSurface = adapter.water ? adapter.water.surfaceY : 0;
      if (wDepth > 0.01 && cy <= wSurface + 0.03) continue;
      if (adapter.blocked) {
        if (adapter.blocked(cx, cz, cy)) continue;
        if (
          adapter.blocked(cx + 0.3, cz, cy) ||
          adapter.blocked(cx - 0.3, cz, cy) ||
          adapter.blocked(cx, cz + 0.3, cy) ||
          adapter.blocked(cx, cz - 0.3, cy)
        )
          continue;
      }
      const samples = [
        adapter.ground(cx + 0.25, cz),
        adapter.ground(cx - 0.25, cz),
        adapter.ground(cx, cz + 0.25),
        adapter.ground(cx, cz - 0.25),
      ];
      const maxDiff = Math.max(...samples.map((h) => Math.abs(h - cy)));
      if (maxDiff > 0.12) continue;
      const horiz = Math.hypot(cx - sx, cz - sz);
      if (horiz < 3.5) continue;

      const targetVec = new THREE.Vector3(cx, cy + TGT_REFLECTOR_HEIGHT + tgtYOffset.current, cz);
      const toTarget = targetVec.clone().sub(optic);
      const dist = toTarget.length();
      const dir = toTarget.clone().normalize();
      const ray = new THREE.Raycaster(optic, dir);
      ray.near = 0.1;
      ray.far = dist - 0.05;
      const hits = ray.intersectObjects(scene.children, true);
      let blocked = false;
      for (const h of hits) {
        if (isIgnored(h.object)) continue;
        const mesh = h.object as THREE.Mesh;
        if (!mesh.isMesh) continue;
        if (h.distance < dist - 0.1) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const yaw = Math.atan2(sx - cx, sz - cz);
      chosen = { x: cx, y: cy, z: cz, yaw };
      break;
    }

    if (!chosen) {
      useLaserPrismStore.setState({ lastStatus: "No valid prism position; reposition the station" });
      return;
    }
    const cand: SurfacePlacementCandidate = {
      valid: true,
      x: chosen.x,
      y: chosen.y,
      z: chosen.z,
      yaw: chosen.yaw,
      surfaceLabel: "Auto-positioned prism",
      reason: "ok",
    };
    useLaserPrismStore.getState().placeTarget(cand);
    useLaserPrismStore.setState({ lastStatus: "Prism positioned automatically" });
  }, [stage, instrumentTransform, targetTransform, scene]);

  // interaction
  useEffect(() => {
    const unsub = inputManager.subscribeAction("interact", () => {
      if (inputManager.getContext() !== "EXPLORATION") return;
      const st = useLaserPrismStore.getState();
      if (st.stage === "carried") {
        if (st.aimInstrument?.valid) st.placeInstrument(st.aimInstrument);
        return;
      }
      if (st.stage === "targeted" && st.instrumentTransform && st.targetTransform) {
        measureNow();
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if (inputManager.getContext() !== "EXPLORATION") return;
      const st = useLaserPrismStore.getState();
      if (st.stage !== "targeted") return;
      if (e.code === "ArrowLeft") { aimYawRef.current -= 0.03; e.preventDefault(); }
      if (e.code === "ArrowRight") { aimYawRef.current += 0.03; e.preventDefault(); }
      if (e.code === "ArrowUp") { aimPitchRef.current = Math.min(0.6, aimPitchRef.current + 0.03); e.preventDefault(); }
      if (e.code === "ArrowDown") { aimPitchRef.current = Math.max(-0.6, aimPitchRef.current - 0.03); e.preventDefault(); }
    };
    const onPickup = (e: KeyboardEvent) => {
      if (inputManager.getContext() !== "EXPLORATION") return;
      if (e.code !== "KeyR") return;
      const st = useLaserPrismStore.getState();
      if (st.stage !== "placed" && st.stage !== "targeted") return;
      useLaserPrismStore.setState({
        stage: "stowed",
        instrumentTransform: null,
        targetTransform: null,
        aimInstrument: null,
        aimTarget: null,
        lastStatus: "Laser prism picked up",
      });
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onPickup);
    return () => { unsub(); window.removeEventListener("keydown", onKey); window.removeEventListener("keydown", onPickup); };
  }, [scene]);

  // toggle equip
  useEffect(() => {
    const unsub = inputManager.subscribeAction("equipment", () => {
      const ctx = inputManager.getContext();
      if (ctx !== "EXPLORATION" && ctx !== "AWAITING_POINTER_LOCK") return;
      if (useGameStore.getState().session.currentCaseId !== "case-04") return;
      useLaserPrismStore.getState().toggle("case-04");
    });
    return () => unsub();
  }, []);

  // world sync
  useEffect(() => {
    useLaserPrismStore.getState().syncWorld("case-04");
    const api = {
      getState: () => useLaserPrismStore.getState(),
      equip: () => useLaserPrismStore.getState().toggle("case-04"),
      placeInstrument: () => {
        const s = useLaserPrismStore.getState();
        if (!s.aimInstrument) return { ok: false, reason: "no aim" };
        s.placeInstrument(s.aimInstrument);
        return { ok: true };
      },
      measure: () => measureNow(),
    };
    (window as unknown as { __aniLaserPrism?: typeof api }).__aniLaserPrism = api;
    (window as unknown as { __laserPrismStore?: typeof useLaserPrismStore }).__laserPrismStore = useLaserPrismStore;
    return () => {
      useLaserPrismStore.getState().syncWorld(null);
      delete (window as unknown as { __aniLaserPrism?: typeof api }).__aniLaserPrism;
    };
  }, []);

  // probes
  const probeAcc = useRef(0);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const st = useLaserPrismStore.getState();
    const ctx = inputManager.getContext();
    const snap = getTraversalManager().getPlayerSnapshot();
    const feetY = snap.pose.y;

    if (st.stage === "carried") {
      probeAcc.current += dt;
      if (probeAcc.current >= 0.08 || !st.aimInstrument) {
        probeAcc.current = 0;
        const cand = evaluateSurfacePlacement(camera, scene, "case-04", feetY);
        useLaserPrismStore.getState().setLiveProbes({ aimInstrument: cand, aimTarget: null });
      }
    }

    // placement preview
    if (previewRef.current) {
      const showPreview = st.stage === "carried" && !!st.aimInstrument && (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK");
      previewRef.current.visible = showPreview;
      if (showPreview && st.aimInstrument) {
        const c = st.aimInstrument;
        previewRef.current.position.set(c.x, c.y + instYOffset.current, c.z);
        previewRef.current.rotation.set(0, c.yaw, 0);
      }
    }

    // placement ring
    if (placementRingRef.current) {
      const showRing = st.stage === "carried" && !!st.aimInstrument && (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK");
      placementRingRef.current.visible = showRing;
      if (showRing && st.aimInstrument) {
        const c = st.aimInstrument;
        placementRingRef.current.position.set(c.x, c.y + 0.01, c.z);
        const mat = placementRingRef.current.material as THREE.MeshBasicMaterial;
        mat.color.set(c.valid ? "#7bd4c4" : "#d9725c");
        mat.opacity = c.valid ? 0.55 : 0.45;
      }
    }

    // instrument placement
    if (instRef.current) {
      if (st.stage === "carried") {
        instRef.current.visible = false;
      } else if (st.instrumentTransform) {
        instRef.current.visible = true;
        instRef.current.position.set(
          st.instrumentTransform.x,
          st.instrumentTransform.y + instYOffset.current,
          st.instrumentTransform.z,
        );
        instRef.current.rotation.set(0, st.instrumentTransform.yaw + aimYawRef.current, 0);
      } else {
        instRef.current.visible = false;
      }
    }
    // target
    if (tgtRef.current) {
      if (st.targetTransform) {
        tgtRef.current.visible = true;
        tgtRef.current.position.set(
          st.targetTransform.x,
          st.targetTransform.y + tgtYOffset.current,
          st.targetTransform.z,
        );
        tgtRef.current.rotation.set(0, st.targetTransform.yaw, 0);
      } else {
        tgtRef.current.visible = false;
      }
    }

    // beam
    if (beamRef.current) {
      beamMaterial.resolution.set(state.size.width, state.size.height);
      let visible = false;
      if (st.stage === "targeted" && st.instrumentTransform && st.targetTransform) {
        const inst = st.instrumentTransform;
        const tgt = st.targetTransform;
        const origin = new THREE.Vector3(inst.x, inst.y + INST_OPTIC_HEIGHT + instYOffset.current, inst.z);
        const target = new THREE.Vector3(tgt.x, tgt.y + TGT_REFLECTOR_HEIGHT + tgtYOffset.current, tgt.z);
        const toTarget = target.clone().sub(origin);
        const dist = origin.distanceTo(target);
        const toTargetDir = toTarget.clone().normalize();
        const aDir = aimDir();
        const aligned = aDir.dot(toTargetDir) >= 0.9;
        if (aligned) {
          const ray = new THREE.Raycaster(origin, toTargetDir);
          ray.near = 0.1;
          ray.far = dist + 0.1;
          const hits = ray.intersectObjects(scene.children, true);
          let blocked = false;
          for (const h of hits) {
            if (isIgnored(h.object)) continue;
            const mesh = h.object as THREE.Mesh;
            if (!mesh.isMesh) continue;
            if (h.distance < dist - 0.05) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            visible = true;
            beamRef.current.geometry.setPositions([
              origin.x, origin.y, origin.z,
              target.x, target.y, target.z,
            ]);
            beamRef.current.computeLineDistances();
            if (glintRef.current) glintRef.current.position.copy(target);
          }
        }
      }
      beamRef.current.visible = visible;
      if (glintRef.current) glintRef.current.visible = visible;
    }
  });

  return (
    <group name="vp-laser-root" frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
      <group ref={previewRef} visible={false} frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
        <primitive object={assets.instPreview} />
      </group>
      <group ref={instRef} visible={false} frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
        <primitive object={assets.instPlaced} />
      </group>
      <group ref={tgtRef} visible={false} frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
        <primitive object={assets.tgt} />
      </group>
      <primitive object={beamLine} ref={beamRef} visible={false} />
      <mesh ref={glintRef} visible={false} frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
        <sphereGeometry args={[0.004, 8, 8]} />
        <meshBasicMaterial color="#9fd6cf" transparent opacity={0.6} depthWrite={false} />
      </mesh>
      <mesh ref={placementRingRef} visible={false} frustumCulled={false} userData={{ vpEquipmentIgnoreRaycast: true }}>
        <ringGeometry args={[0.25, 0.28, 48]} />
        <meshBasicMaterial color="#7bd4c4" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function AniLaserPrismHUD() {
  const stage = useLaserPrismStore((s) => s.stage);
  const aimInstrument = useLaserPrismStore((s) => s.aimInstrument);
  const measurement = useLaserPrismStore((s) => s.measurement);
  const lastStatus = useLaserPrismStore((s) => s.lastStatus);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!lastStatus) { setToast(null); return; }
    setToast(lastStatus);
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [lastStatus]);
  if (stage === "stowed") return null;
  let status: string | null = null;
  if (stage === "carried") {
    status = aimInstrument?.valid ? `[E] Place station (${aimInstrument.surfaceLabel})` : (aimInstrument?.reason ?? "Find level ground");
  } else if (stage === "placed") {
    status = "Positioning prism...";
  } else if (stage === "targeted") {
    status = "Arrows adjust aim · [E] Measure sightline";
  }
  return (
    <>
      <div style={{ position: "fixed", bottom: 64, left: "50%", transform: "translateX(-50%)", zIndex: 42, pointerEvents: "none", padding: "8px 14px", borderRadius: 6, background: "rgba(9,14,16,.88)", color: "#cad8d6", fontFamily: "monospace", fontSize: 12, lineHeight: 1.5 }}>
        <div>[Tab] Equip / Stow Laser Prism</div>
        <div>[E] Place Station on Ground (aim at valid ground)</div>
        <div>[E] Fire Sightline Measurement (once placed and aimed)</div>
        <div>[R] Pick Up Instrument</div>
        {status && <div style={{ marginTop: 4, color: "#9fd6cf" }}>{status}</div>}
      </div>
      {toast && (
        <div style={{ position: "fixed", bottom: 96, left: "50%", transform: "translateX(-50%)", zIndex: 43, pointerEvents: "none", padding: "7px 14px", borderRadius: 6, background: "rgba(9,14,16,.84)", color: "#cad8d6", fontFamily: "monospace", fontSize: 12, whiteSpace: "nowrap" }}>
          {toast}
        </div>
      )}
      {measurement && (
        <div style={{ position: "fixed", top: 80, right: 24, zIndex: 43, pointerEvents: "none", padding: 12, borderRadius: 6, background: "rgba(9,14,16,.84)", color: "#cad8d6", fontFamily: "monospace", fontSize: 12 }}>
          <div>VP-T02 SIGHTLINE</div>
          <div>Horizontal: {measurement.horizontalM.toFixed(2)} m</div>
          <div>Vertical: {measurement.verticalM.toFixed(2)} m</div>
          <div>{measurement.blocked ? `Blocked at ${measurement.distanceM.toFixed(2)} m` : "Clear to target"}</div>
        </div>
      )}
    </>
  );
}