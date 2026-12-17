"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import { inputManager } from "@/lib/input/InputManager";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";
import {
  evaluateSurfacePlacement,
  evaluateWaterDeployment,
} from "@/lib/equipment/hydrophonePlacement";
import { hydrophoneAudio } from "@/lib/equipment/hydrophoneAudio";

const FIELD_KIT_GLB_URL = "/objects/tools/hydrophone_field_kit.glb";

// Exact sockets verified from hydrophone_field_kit.glb node bounds
const H28_REST_POS = new THREE.Vector3(-0.18, 0.046, 0.12);
const WEIGHT_REST_CENTER = new THREE.Vector3(-0.148, 0.049, 0.12);
const REEL_AXLE_LOCAL = new THREE.Vector3(-0.27, 0.16, -0.1);
const INLINE_SOCKET_LOCAL = new THREE.Vector3(-0.048, 0.012, 0.008);
const REEL_GUIDE_EXIT_LOCAL = new THREE.Vector3(-0.156, 0.124, -0.002);
const GLAND_BOOT_EXIT_LOCAL = new THREE.Vector3(0.09, 0, 0);

const CARRIED_ONLY_VISIBLE = new Set([
  "Assembly_Recorder",
  "Recorder_Body",
  "Recorder_Connectors",
  "Recorder_Controls",
  "Recorder_Display",
  "Recorder_Labels",
  "Assembly_Hydrophone",
  "Hydrophone_H28",
  "Assembly_DeploymentWeight",
  "Weight_Body",
  "Weight_Hardware",
  "Weight_Labels",
]);

const H28_DEPLOY_PART_ROOTS = new Set(["Hydrophone_H28", "Assembly_DeploymentWeight"]);

function setSubtreeVisible(root: THREE.Object3D, visible: boolean): void {
  root.visible = visible;
  root.traverse((obj) => {
    obj.visible = visible;
  });
}

function resolveMaterialByName(root: THREE.Object3D, matName: string): THREE.Material | null {
  let found: THREE.Material | null = null;
  root.traverse((obj) => {
    if (found) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && m.name === matName) {
        found = m;
        return;
      }
    }
  });
  return found;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose?.();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        m?.dispose?.();
      }
    }
  });
}

const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _camDir = new THREE.Vector3();
const _toKit = new THREE.Vector3();
const _kitWorldPos = new THREE.Vector3();
const _dockPos = new THREE.Vector3();
const _dockQuat = new THREE.Quaternion();
const _deployedQuat = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0, 0, 1),
  Math.PI * 0.5,
);
const _swayQuat = new THREE.Quaternion();
const _targetWorldPos = new THREE.Vector3();
const _pInline = new THREE.Vector3();
const _pGuide = new THREE.Vector3();
const _pBoot = new THREE.Vector3();
const _wpVec = new THREE.Vector3();
const _tempEuler = new THREE.Euler();

/**
 * First-person carried, world-placed, and underwater-deployed 3D renderer
 * for the portable H-28 / VP-FR4 hydrophone field kit.
 */
function ActiveHydrophoneKitScene({ worldId }: { worldId: string | null }) {
  const gltf = useGLTF(FIELD_KIT_GLB_URL);
  const { camera, scene } = useThree();

  const stationGroupRef = useRef<THREE.Group>(null);
  const carryGroupRef = useRef<THREE.Group>(null);
  const sensorGroupRef = useRef<THREE.Group>(null);
  const placementRingRef = useRef<THREE.Mesh>(null);
  const waterRingRef = useRef<THREE.Mesh>(null);
  const cableMeshRef = useRef<THREE.Mesh>(null);

  const probeAccRef = useRef(0);
  const oledAccRef = useRef(0);
  const deployProgressRef = useRef(0);
  const lastCableKeyRef = useRef("");
  const lastModeRef = useRef<string>("");
  const lastSubmergedRef = useRef<boolean | null>(null);

  // Build isolated cloned kit + live OLED canvas texture + fallback cable material
  const kitAssets = useMemo(() => {
    const stationRoot = gltf.scene.clone(true);
    stationRoot.name = "vp-equipment-hydrophone-station";

    // Clone materials on our kit instance so world mutations / disposal never touch useGLTF cache
    const clonedMats = new Map<THREE.Material, THREE.Material>();
    stationRoot.traverse((obj) => {
      obj.userData.vpEquipmentIgnoreRaycast = true;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          let copy = clonedMats.get(m);
          if (!copy) {
            copy = m.clone();
            clonedMats.set(m, copy);
          }
          return copy;
        });
      } else if (mesh.material) {
        let copy = clonedMats.get(mesh.material);
        if (!copy) {
          copy = mesh.material.clone();
          clonedMats.set(mesh.material, copy);
        }
        mesh.material = copy;
      }
    });

    const nodeMap = new Map<string, THREE.Object3D>();
    stationRoot.traverse((obj) => {
      if (obj.name) nodeMap.set(obj.name, obj);
    });

    // Reparent Reel_Drum & Reel_Crank around their shared cylindrical axle for smooth winding
    const assemblyReel = nodeMap.get("Assembly_Reel");
    const reelDrum = nodeMap.get("Reel_Drum");
    const reelCrank = nodeMap.get("Reel_Crank");
    let reelPivot: THREE.Group | null = null;
    if (assemblyReel && reelDrum && reelCrank) {
      reelPivot = new THREE.Group();
      reelPivot.name = "vp-equipment-reel-pivot";
      reelPivot.position.copy(REEL_AXLE_LOCAL);
      assemblyReel.add(reelPivot);
      reelPivot.add(reelDrum);
      reelPivot.add(reelCrank);
      reelDrum.position.sub(REEL_AXLE_LOCAL);
      reelCrank.position.sub(REEL_AXLE_LOCAL);
    }

    // Build an extracted sensor probe tree (real H28 + 0.4kg weight) moved independently during deploy
    const sensorRoot = new THREE.Group();
    sensorRoot.name = "vp-equipment-hydrophone-sensor";
    const h28Node = nodeMap.get("Hydrophone_H28");
    const weightAsm = nodeMap.get("Assembly_DeploymentWeight");
    if (h28Node && weightAsm) {
      // Shift both so H28 rests at (0,0,0) in sensorRoot
      h28Node.position.set(0, 0, 0);
      weightAsm.position.set(-H28_REST_POS.x, -H28_REST_POS.y, -H28_REST_POS.z);
      sensorRoot.add(h28Node);
      sensorRoot.add(weightAsm);
    }

    // Live 3D OLED screen overlay flush over Recorder_Display [0.104..0.184, 0.08..0.13]
    const oledCanvas = document.createElement("canvas");
    oledCanvas.width = 256;
    oledCanvas.height = 160;
    const oledCtx = oledCanvas.getContext("2d");
    const oledTex = new THREE.CanvasTexture(oledCanvas);
    oledTex.colorSpace = THREE.SRGBColorSpace;
    oledTex.anisotropy = 4;

    const oledMat = new THREE.MeshStandardMaterial({
      map: oledTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: oledTex,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.04,
    });
    const oledGeo = new THREE.PlaneGeometry(0.078, 0.048);
    const oledMesh = new THREE.Mesh(oledGeo, oledMat);
    oledMesh.name = "vp-equipment-oled-screen";
    oledMesh.userData.vpEquipmentIgnoreRaycast = true;
    oledMesh.rotation.x = -Math.PI * 0.5;
    oledMesh.position.set(0.144, 0.0511, 0.105);
    const asmRecorder = nodeMap.get("Assembly_Recorder");
    if (asmRecorder) {
      asmRecorder.add(oledMesh);
    } else {
      stationRoot.add(oledMesh);
    }

    // Dynamic marine cable material reusing authored M_FieldKit_Cable
    const baseCableMat = resolveMaterialByName(stationRoot, "M_FieldKit_Cable");
    const dynamicCableMat = baseCableMat
      ? baseCableMat.clone()
      : new THREE.MeshStandardMaterial({
          color: 0x161a1e,
          roughness: 0.62,
          metalness: 0.08,
        });

    return {
      stationRoot,
      sensorRoot,
      nodeMap,
      reelPivot,
      oledCanvas,
      oledCtx,
      oledTex,
      oledMat,
      oledGeo,
      dynamicCableMat,
      weightOffsetRest: WEIGHT_REST_CENTER.clone().sub(H28_REST_POS),
    };
  }, [gltf.scene]);

  // Cleanup GPU objects when unmounted / stowed
  useEffect(() => {
    return () => {
      if (cableMeshRef.current?.geometry) {
        cableMeshRef.current.geometry.dispose();
      }
      kitAssets.oledGeo.dispose();
      kitAssets.oledMat.dispose();
      kitAssets.oledTex.dispose();
      kitAssets.dynamicCableMat.dispose();
      disposeObjectTree(kitAssets.stationRoot);
      disposeObjectTree(kitAssets.sensorRoot);
    };
  }, [kitAssets]);

  // Handle KeyE interaction dispatch for placing, opening monitor, and deploying sensor
  useEffect(() => {
    const unsubInteract = inputManager.subscribeAction("interact", () => {
      if (inputManager.getContext() !== "EXPLORATION") return;
      const eq = useEquipmentStore.getState();
      if (eq.stage === "carried") {
        if (eq.aimPlacement) {
          eq.placeKit(eq.aimPlacement, worldId);
        }
        return;
      }
      if (eq.stage === "placed") {
        if (eq.kitFocused) {
          eq.openMonitor();
          return;
        }
        if (eq.aimWater?.valid) {
          eq.deploySensor(eq.aimWater, worldId);
          return;
        }
        if (eq.playerNearKit && eq.aimWater && !eq.aimWater.valid) {
          useEquipmentStore.setState({ lastStatus: eq.aimWater.reason });
          return;
        }
      }
      if (eq.stage === "deployed") {
        if (eq.kitFocused || eq.playerNearKit) {
          eq.openMonitor();
        }
      }
    });
    return () => unsubInteract();
  }, [worldId]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const eq = useEquipmentStore.getState();
    const ctx = inputManager.getContext();
    const t = state.clock.elapsedTime;

    if (eq.recording) {
      eq.tickRecordingTimer();
    }

    const stationGroup = stationGroupRef.current;
    const carryGroup = carryGroupRef.current;
    const sensorGroup = sensorGroupRef.current;
    const placementRing = placementRingRef.current;
    const waterRing = waterRingRef.current;
    const cableMesh = cableMeshRef.current;

    // 1. Visibility & mounting mode updates
    const isCarried = eq.stage === "carried";
    const isPlacedOrDeployed =
      (eq.stage === "placed" || eq.stage === "deployed") && eq.placedTransform !== null;

    if (lastModeRef.current !== eq.stage) {
      lastModeRef.current = eq.stage;
      if (isCarried) {
        // Attach compact carried units to camera carry group
        if (carryGroup && kitAssets.stationRoot.parent !== carryGroup) {
          carryGroup.add(kitAssets.stationRoot);
        }
        if (carryGroup && kitAssets.sensorRoot.parent !== carryGroup) {
          carryGroup.add(kitAssets.sensorRoot);
        }
        kitAssets.stationRoot.traverse((obj) => {
          obj.visible = obj === kitAssets.stationRoot || CARRIED_ONLY_VISIBLE.has(obj.name);
        });
        // Re-ensure Recorder & H28 subtrees are fully visible in carried dock
        const rec = kitAssets.nodeMap.get("Assembly_Recorder");
        if (rec) setSubtreeVisible(rec, true);
        const h28 = kitAssets.nodeMap.get("Hydrophone_H28");
        if (h28) {
          setSubtreeVisible(h28, true);
          const cg = kitAssets.nodeMap.get("Cable_MarineGrade");
          if (cg) cg.visible = false;
        }
        const wt = kitAssets.nodeMap.get("Assembly_DeploymentWeight");
        if (wt) setSubtreeVisible(wt, true);

        kitAssets.stationRoot.position.set(-0.18, -0.02, -0.1);
        kitAssets.stationRoot.rotation.set(0, 0, 0);
        // Tuck H28 + ballast neatly beside recorder in hand
        kitAssets.sensorRoot.position.set(-0.01, 0.025, -0.105);
        kitAssets.sensorRoot.rotation.set(0, 0, 0);
      } else if (isPlacedOrDeployed && stationGroup && sensorGroup) {
        if (kitAssets.stationRoot.parent !== stationGroup) {
          stationGroup.add(kitAssets.stationRoot);
        }
        kitAssets.stationRoot.traverse((obj) => {
          if (!H28_DEPLOY_PART_ROOTS.has(obj.name)) {
            obj.visible = true;
          }
        });
        if (kitAssets.sensorRoot.parent !== sensorGroup) {
          sensorGroup.add(kitAssets.sensorRoot);
        }
        setSubtreeVisible(kitAssets.sensorRoot, true);
        kitAssets.stationRoot.position.set(0, 0, 0);
        kitAssets.stationRoot.rotation.set(0, 0, 0);
        kitAssets.sensorRoot.position.set(0, 0, 0);
        kitAssets.sensorRoot.rotation.set(0, 0, 0);
      }
    }

    // 2. Carried pose + dry surface placement probing
    camera.getWorldPosition(_camPos);
    camera.getWorldQuaternion(_camQuat);
    camera.getWorldDirection(_camDir);

    if (carryGroup) {
      const showCarry =
        isCarried &&
        (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK");
      carryGroup.visible = showCarry;
      if (showCarry) {
        const snap = getTraversalManager().getPlayerSnapshot();
        const speed = Math.hypot(snap.velocity.x, snap.velocity.z);
        const bobX = Math.sin(t * 7.5) * 0.004 * Math.min(1, speed / 3.2);
        const bobY = Math.abs(Math.cos(t * 7.5)) * 0.005 * Math.min(1, speed / 3.2);

        carryGroup.position.copy(_camPos);
        carryGroup.quaternion.copy(_camQuat);
        carryGroup.translateX(-0.23 + bobX);
        carryGroup.translateY(-0.2 - bobY);
        carryGroup.translateZ(-0.42);
        carryGroup.rotateX(0.46);
        carryGroup.rotateY(0.48);
        carryGroup.rotateZ(-0.18);
      }
    }

    if (isCarried && placementRing) {
      probeAccRef.current += dt;
      if (probeAccRef.current >= 0.075 || !eq.aimPlacement) {
        probeAccRef.current = 0;
        const feetY = getTraversalManager().getPlayerSnapshot().pose.y;
        const cand = evaluateSurfacePlacement(camera, scene, worldId, feetY);
        eq.setLiveProbes({ aimPlacement: cand, aimWater: null, kitFocused: false, playerNearKit: false });
      }
      const cand = useEquipmentStore.getState().aimPlacement;
      if (cand) {
        placementRing.visible = ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK";
        placementRing.position.set(cand.x, cand.y + 0.008, cand.z);
        placementRing.rotation.set(-Math.PI * 0.5, 0, -cand.yaw);
        const mat = placementRing.material as THREE.MeshBasicMaterial;
        mat.color.set(cand.valid ? "#7bd4c4" : "#d9725c");
        mat.opacity = cand.valid ? 0.65 : 0.52;
      } else {
        placementRing.visible = false;
      }
    } else if (placementRing) {
      placementRing.visible = false;
    }

    // 3. Placed / Deployed station positioning, water probe, sensor motion & dynamic cable
    if (isPlacedOrDeployed && eq.placedTransform && stationGroup && sensorGroup) {
      stationGroup.visible = true;
      stationGroup.position.set(eq.placedTransform.x, eq.placedTransform.y, eq.placedTransform.z);
      stationGroup.rotation.set(0, eq.placedTransform.yaw, 0);
      stationGroup.updateMatrixWorld(true);

      // Evaluate player proximity, crosshair focus & water deployment target
      _kitWorldPos.set(eq.placedTransform.x, eq.placedTransform.y + 0.08, eq.placedTransform.z);
      const distToKit = _camPos.distanceTo(_kitWorldPos);
      const playerNearKit = distToKit <= 4.5;
      _toKit.subVectors(_kitWorldPos, _camPos).normalize();
      const kitFocused = distToKit <= 3.6 && _camDir.dot(_toKit) >= 0.91;

      probeAccRef.current += dt;
      if (probeAccRef.current >= 0.09) {
        probeAccRef.current = 0;
        if (eq.stage === "placed" && playerNearKit) {
          const waterCand = evaluateWaterDeployment(
            camera,
            worldId,
            eq.placedTransform,
            12.0,
            0.25,
          );
          eq.setLiveProbes({
            aimPlacement: null,
            aimWater: waterCand,
            kitFocused,
            playerNearKit,
          });
        } else {
          eq.setLiveProbes({
            aimPlacement: null,
            aimWater: null,
            kitFocused,
            playerNearKit,
          });
        }
      }

      // Water target reticle when aiming at water with station placed nearby
      const curWater = useEquipmentStore.getState().aimWater;
      if (waterRing && eq.stage === "placed" && playerNearKit && !kitFocused && curWater?.valid) {
        waterRing.visible = ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK";
        waterRing.position.set(curWater.x, curWater.waterSurfaceY + 0.014, curWater.z);
        const pulse = 1 + Math.sin(t * 3.2) * 0.06;
        waterRing.scale.set(pulse, pulse, 1);
      } else if (waterRing) {
        waterRing.visible = false;
      }

      // Smooth deploy / retrieve progress
      const targetProgress = eq.stage === "deployed" && eq.sensorTarget ? 1.0 : 0.0;
      const prevProg = deployProgressRef.current;
      if (Math.abs(targetProgress - prevProg) > 1e-4) {
        const rate = eq.stage === "deployed" ? 0.65 : 0.9;
        deployProgressRef.current =
          targetProgress > prevProg
            ? Math.min(targetProgress, prevProg + dt * rate)
            : Math.max(targetProgress, prevProg - dt * rate);
        eq.setLiveProbes({ deployProgress: deployProgressRef.current });
      }
      const prog = deployProgressRef.current;

      // Rotate concentric reel drum & crank as cable feeds out/in
      if (kitAssets.reelPivot) {
        const turns = (eq.sensorTarget?.cableLengthM ?? 4.0) * 1.4;
        kitAssets.reelPivot.rotation.z = prog * turns * Math.PI * 2;
      }

      // Docked world pose vs submerged world pose
      _dockPos.copy(H28_REST_POS);
      stationGroup.localToWorld(_dockPos);
      _dockQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), eq.placedTransform.yaw);

      const activeTarget = eq.sensorTarget;
      const cgNode = kitAssets.nodeMap.get("Cable_MarineGrade");

      if (prog <= 0.005 || !activeTarget) {
        if (cgNode) cgNode.visible = true;
        sensorGroup.position.copy(_dockPos);
        sensorGroup.quaternion.copy(_dockQuat);
        if (cableMesh) cableMesh.visible = false;
      } else {
        if (cgNode) cgNode.visible = false;
        const smoothT = THREE.MathUtils.smoothstep(prog, 0, 1);
        _targetWorldPos.set(activeTarget.x, activeTarget.y, activeTarget.z);
        // Intermediate arc over water entry so sensor clears bank cleanly
        const midX = THREE.MathUtils.lerp(_dockPos.x, _targetWorldPos.x, smoothT);
        const midZ = THREE.MathUtils.lerp(_dockPos.z, _targetWorldPos.z, smoothT);
        let midY: number;
        if (smoothT < 0.45) {
          const arcT = smoothT / 0.45;
          midY = THREE.MathUtils.lerp(_dockPos.y, activeTarget.waterSurfaceY + 0.35, arcT);
        } else {
          const sinkT = (smoothT - 0.45) / 0.55;
          midY = THREE.MathUtils.lerp(activeTarget.waterSurfaceY + 0.35, _targetWorldPos.y, sinkT);
        }
        sensorGroup.position.set(midX, midY, midZ);

        const orientBlend = Math.min(1, smoothT * 2.2);
        sensorGroup.quaternion.slerpQuaternions(_dockQuat, _deployedQuat, orientBlend);
        if (smoothT > 0.7) {
          _tempEuler.set(Math.sin(t * 1.35) * 0.035, 0, Math.cos(t * 1.1) * 0.03);
          _swayQuat.setFromEuler(_tempEuler);
          sensorGroup.quaternion.multiply(_swayQuat);
        }
        sensorGroup.updateMatrixWorld(true);

        // Rebuild seamless 5mm marine cable curve from Inline_Connector -> Reel_CableGuide -> waypoints -> Gland_StrainReliefBoot
        if (cableMesh) {
          _pInline.copy(INLINE_SOCKET_LOCAL);
          stationGroup.localToWorld(_pInline);
          _pGuide.copy(REEL_GUIDE_EXIT_LOCAL);
          stationGroup.localToWorld(_pGuide);
          _pBoot.copy(GLAND_BOOT_EXIT_LOCAL);
          kitAssets.sensorRoot.localToWorld(_pBoot);

          const cableKey = `${_pBoot.x.toFixed(3)}_${_pBoot.y.toFixed(3)}_${_pBoot.z.toFixed(3)}_${prog.toFixed(2)}`;
          if (cableKey !== lastCableKeyRef.current) {
            lastCableKeyRef.current = cableKey;
            const pts: THREE.Vector3[] = [_pInline.clone(), _pGuide.clone()];
            if (activeTarget.waypoints.length > 0 && smoothT > 0.25) {
              const wpCount = Math.max(
                1,
                Math.floor(activeTarget.waypoints.length * Math.min(1, smoothT * 0.9)),
              );
              for (let i = 0; i < wpCount; i++) {
                const wp = activeTarget.waypoints[i];
                _wpVec.set(wp[0], wp[1], wp[2]);
                if (_wpVec.distanceTo(pts[pts.length - 1]) > 0.08 && _wpVec.distanceTo(_pBoot) > 0.14) {
                  pts.push(_wpVec.clone());
                }
              }
            }
            pts.push(_pBoot.clone());
            const curve = new THREE.CatmullRomCurve3(pts);
            const nextGeo = new THREE.TubeGeometry(curve, 52, 0.0025, 8, false);
            cableMesh.geometry?.dispose();
            cableMesh.geometry = nextGeo;
          }
          cableMesh.visible = true;
        }
      }

      // Sync audio engine underwater/depth state cleanly
      const params = eq.getMonitorParams();
      if (
        (eq.monitoring || eq.recording) &&
        (lastSubmergedRef.current !== params.submerged || prog < 1.0)
      ) {
        lastSubmergedRef.current = params.submerged;
        hydrophoneAudio.setMonitoring(eq.monitoring, params);
      }
    } else {
      if (stationGroup) stationGroup.visible = false;
      if (sensorGroup) sensorGroup.visible = false;
      if (waterRing) waterRing.visible = false;
      if (cableMesh) cableMesh.visible = false;
    }

    // 4. Refresh live 3D VP-FR4 OLED display (~12 Hz)
    oledAccRef.current += dt;
    if (oledAccRef.current >= 0.08 && kitAssets.oledCtx) {
      oledAccRef.current = 0;
      const params = eq.getMonitorParams();
      const telem = hydrophoneAudio.sampleTelemetry(params);
      const octx = kitAssets.oledCtx;
      const w = kitAssets.oledCanvas.width;
      const h = kitAssets.oledCanvas.height;

      octx.fillStyle = "#081112";
      octx.fillRect(0, 0, w, h);

      // Header bar
      octx.fillStyle = eq.recording ? "#541919" : "#0e2426";
      octx.fillRect(0, 0, w, 28);
      octx.font = "bold 14px monospace";
      octx.fillStyle = eq.recording ? "#ff8278" : "#89e0d2";
      const badge = eq.recording ? "● REC" : eq.monitoring ? "▶ MON" : "■ STBY";
      octx.fillText(badge, 8, 19);
      octx.fillStyle = "#b7d1cf";
      octx.font = "12px monospace";
      octx.fillText(params.submerged ? `D ${params.depthM.toFixed(2)}m` : "DRY", 172, 19);

      // Waveform
      octx.strokeStyle = "#163538";
      octx.lineWidth = 1;
      octx.beginPath();
      octx.moveTo(8, 76);
      octx.lineTo(w - 8, 76);
      octx.stroke();

      octx.strokeStyle = eq.recording ? "#ff988c" : "#6ee2d0";
      octx.lineWidth = 2;
      octx.beginPath();
      const wf = telem.waveform;
      for (let i = 0; i < wf.length; i++) {
        const px = 8 + (i / Math.max(1, wf.length - 1)) * (w - 16);
        const py = 76 - Math.max(-1, Math.min(1, wf[i] * 3.5)) * 34;
        if (i === 0) octx.moveTo(px, py);
        else octx.lineTo(px, py);
      }
      octx.stroke();

      // Footer readouts
      octx.fillStyle = "#9ab8b6";
      octx.font = "12px monospace";
      const el = eq.recordElapsedSec;
      const mins = String(Math.floor(el / 60)).padStart(2, "0");
      const secs = String(Math.floor(el % 60)).padStart(2, "0");
      octx.fillText(`T ${mins}:${secs}`, 8, 134);
      octx.fillText(`${telem.peakDbfs.toFixed(0)} dBFS`, 96, 134);
      octx.fillText(`G${eq.gainDb >= 0 ? "+" : ""}${eq.gainDb} HP${eq.highPassHz}`, 8, 151);

      kitAssets.oledTex.needsUpdate = true;
    }
  });

  return (
    <group name="vp-equipment-root">
      <group ref={carryGroupRef} name="vp-equipment-carry" visible={false} />
      <group ref={stationGroupRef} name="vp-equipment-station" visible={false} />
      <group ref={sensorGroupRef} name="vp-equipment-sensor" visible={false} />
      <mesh ref={cableMeshRef} name="vp-equipment-dynamic-cable" visible={false} castShadow>
        <bufferGeometry />
        <primitive object={kitAssets.dynamicCableMat} attach="material" />
      </mesh>
      <mesh ref={placementRingRef} name="vp-equipment-placement-ring" visible={false}>
        <ringGeometry args={[0.18, 0.21, 32]} />
        <meshBasicMaterial color="#7bd4c4" transparent opacity={0.62} side={THREE.DoubleSide} />
      </mesh>
      <mesh
        ref={waterRingRef}
        name="vp-equipment-water-ring"
        rotation={[-Math.PI * 0.5, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.14, 0.175, 28]} />
        <meshBasicMaterial color="#7bd4c4" transparent opacity={0.68} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Lightweight mount hook embedded inside FlashlightRig so every environment
 * supports portable equipment while only loading kit GPU assets when active.
 */
export function FieldEquipment3D() {
  const stage = useEquipmentStore((s) => s.stage);
  const worldId = useGameStore((s) => {
    if (s.session.phase === "case") return s.session.currentCaseId;
    if (s.session.phase === "archive") return "archive";
    return null;
  });

  useEffect(() => {
    useEquipmentStore.getState().syncWorld(worldId);
  }, [worldId]);

  if (stage === "stowed") return null;
  return <ActiveHydrophoneKitScene worldId={worldId} />;
}
