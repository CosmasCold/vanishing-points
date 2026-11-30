"use client";

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FLASHLIGHT_GRIP_OFFSET, flashlightGripFraming, solveFlashlightOptics, flashlightCarryDrop, flashlightToggleKey, flashlightViewOrientation } from '@/lib/cinematics/flashlightOptics';
import { FlashlightMotionSolver, FlashlightTurnInertia, ARCHIVE_MOTION_PROFILE } from '@/lib/cinematics/flashlightMotion';
import { locomotionState } from '@/components/shared/UnifiedLocomotion';
import { createArchivePocketFlashlightCookie } from '@/lib/cinematics/flashlightBeamProfile';
import { getArchiveRenderTarget } from './ArchiveShaderWarmup';
import { inputManager } from '@/lib/input/InputManager';

export const ARCHIVE_POCKET_SCALE = .5;

/** Preserve the shared model's front-lens convention at pocket size. */
export function archivePocketOptics(fov: number) {
  const framing = flashlightGripFraming(fov) / flashlightGripFraming(60);
  const grip = FLASHLIGHT_GRIP_OFFSET.clone();
  grip.x *= framing; grip.y *= framing;
  const target = new THREE.Vector3(0, 0, -8);
  const rotation = new THREE.Quaternion(), lens = new THREE.Vector3();
  solveFlashlightOptics(grip, target, rotation, lens);
  lens.sub(grip).multiplyScalar(ARCHIVE_POCKET_SCALE).add(grip);
  return {grip, target, rotation, lens};
}

/** Invalidate the handheld shadow map and nothing else.
 *
 * Three r186 gates shadow rendering twice: globally
 * (`shadowMap.autoUpdate === false && shadowMap.needsUpdate === false` returns)
 * and per light (`shadow.autoUpdate === false && shadow.needsUpdate === false`
 * skips that light). The archive caches every static practical with
 * autoUpdate = false, so opening the global gate for one frame no longer
 * re-renders them — only the torch, whose own shadow.needsUpdate is set here.
 *
 * There is deliberately no scene traversal and no scene.updateMatrixWorld():
 * camera motion updates the flashlight rig and its target, not the world. */
export function refreshArchivePocketShadow(renderer: THREE.WebGLRenderer, scene: THREE.Scene | null, camera: THREE.Camera | null, light: THREE.SpotLight) {
  void scene; void camera;
  light.shadow.needsUpdate = true;
  // Open the global gate so the torch map renders even when the archive runs
  // event-driven (autoUpdate = false). The per-light gate above keeps every
  // cached static practical out of this pass.
  renderer.shadowMap.needsUpdate = true;
}

/** Sub-texel motion budget for the handheld beam. The 1024² map spans about
 * 1.9 mm per texel at a 3 m throw, so a 2 mm translation or ~0.07° of aim
 * change stays inside two texels: refreshing below this is invisible work and
 * above it prevents any visible trail. */
const POCKET_SHADOW_MOVE_EPSILON_SQ = 0.002 * 0.002;
const POCKET_SHADOW_AIM_EPSILON = 0.0012;

export function archivePocketKey(event: Pick<KeyboardEvent, 'code'|'repeat'|'ctrlKey'|'metaKey'|'altKey'>,
  ready: boolean, typing: boolean, modal: boolean, codes: readonly string[] = ['KeyF']) {
  return flashlightToggleKey(event, ready, typing, modal, codes);
}

export default function ArchivePocketFlashlight() {
  const {camera, scene, gl} = useThree();
  const rig = useRef<THREE.Group>(null), model = useRef<THREE.Group>(null);
  const light = useRef<THREE.SpotLight>(null), enabled = useRef(false);
  const carryDrop = useRef(1);
  const aim = useMemo(() => new THREE.Quaternion(), []);
  const turnInertia = useMemo(() => new FlashlightTurnInertia(), []);
  const optics = useMemo(() => archivePocketOptics((camera as THREE.PerspectiveCamera).fov ?? 60), [camera]);
  const aimLens = useMemo(() => new THREE.Vector3(), []);
  const aimTarget = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => {
    const object = new THREE.Object3D(); object.position.copy(optics.target); return object;
  }, [optics]);
  const lastShadowLens = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const lastShadowAim = useRef(new THREE.Vector3());
  const filamentMaterials = useRef<THREE.MeshBasicMaterial[] | null>(null);
  const shadowWarmed = useRef(false);
  const motionSolver = useMemo(() => new FlashlightMotionSolver(ARCHIVE_MOTION_PROFILE), []);
  const cookieTexture = useMemo(() => createArchivePocketFlashlightCookie(512), []);
  useEffect(() => {
    return () => {
      cookieTexture.dispose();
    };
  }, [cookieTexture]);
  const tempOffsetVec = useMemo(() => new THREE.Vector3(), []);
  const aimOffsetQuat = useMemo(() => new THREE.Quaternion(), []);
  useEffect(() => {
    // Diagnostic handle for the shared motion tests.
    const w = window as unknown as { __archiveFlashlight?: THREE.SpotLight | null };
    w.__archiveFlashlight = light.current;
    return () => { if (w.__archiveFlashlight === light.current) w.__archiveFlashlight = null; };
  }, []);
  useEffect(() => {
    const set = (on: boolean) => {
      const was = enabled.current;
      enabled.current = on;
      if (on) {
        carryDrop.current = 0;
      }
      if (light.current) {
        // Illumination is applied immediately; the hand's carry animation only
        // moves the model and never delays the beam.
        light.current.intensity = on ? 26 : 0;
        // Only a switch-on needs a new shadow. Clearing it re-renders nothing:
        // the light contributes no radiance at zero intensity.
        if (on) refreshArchivePocketShadow(gl, scene, camera, light.current);
      }
      if (model.current && on) model.current.visible = true;
      if (was !== on) {
        if (!filamentMaterials.current) {
          const found: THREE.MeshBasicMaterial[] = [];
          model.current?.traverse(object => {
            const mesh = object as THREE.Mesh;
            if (!mesh.isMesh) return;
            for (const material of [mesh.material].flat()) {
              // Only the shared model's unlit filament changes; maps/lens stay intact.
              if ((material as THREE.MeshBasicMaterial).isMeshBasicMaterial) found.push(material as THREE.MeshBasicMaterial);
            }
          });
          filamentMaterials.current = found;
        }
        for (const material of filamentMaterials.current) material.color.set(on ? '#fff0c0' : '#211d17');
      }
    };
    set(false);
    const toggle = (event: Event) => {
      const on = (event as CustomEvent<{on?: boolean}>).detail?.on;
      set(typeof on === 'boolean' ? on : !enabled.current);
    };
    const key = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      const typing = !!element?.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(element?.tagName ?? '');
      const modal = !!document.querySelector('.archiveInspectionModal,.archiveInspectionRoot,[role="dialog"]');
      const ready =
        !!(window as unknown as {__archiveReady?:boolean}).__archiveReady &&
        inputManager.getContext() === 'EXPLORATION';
      if (archivePocketKey(event, ready, typing, modal, inputManager.settings.bindings.flashlight)) {
        event.preventDefault();set(!enabled.current);
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('archive:toggle-flashlight', toggle);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('archive:toggle-flashlight', toggle);
    };
  }, []);
  useFrame((_, delta) => {
    const group = rig.current, spot = light.current;
    if (!group || !spot) return;
    // Prepare the torch's shadow target, depth programs and lit variants once
    // the zones and textures exist. Tier-1 warmup publishes textureUploadEnd once
    // every zone and texture is live — the only moment the full caster set, the
    // beam and the hand model all exist together.
    if (!shadowWarmed.current) {
      const warm = (window as unknown as {__archiveWarmupInstrumentation?: {phases?: Record<string, number>}}).__archiveWarmupInstrumentation;
      if (warm?.phases?.textureUploadEnd !== undefined) {
        shadowWarmed.current = true;
        // A real draw is required. renderer.compile() creates nothing here: the
        // archive patches compile() with its own variant pass, and the beam-on
        // program of investigator-flashlight-mesh is still first linked at the
        // first F press (measured: one program, one 461-528 ms
        // getProgramParameter). Draw the true scene — real casters, real lights,
        // beam at full power and hand model visible — into the composer's
        // offscreen buffer, then restore. Nothing reaches the presented frame.
        const offscreen = getArchiveRenderTarget();
        if (offscreen) {
          const previousTarget = gl.getRenderTarget();
          const previousIntensity = spot.intensity;
          const previousVisible = model.current?.visible ?? false;
          try {
            spot.intensity = 26;
            if (model.current) model.current.visible = true;
            refreshArchivePocketShadow(gl, scene, camera, spot);
            gl.setRenderTarget(offscreen);
            gl.render(scene, camera);
          } finally {
            gl.setRenderTarget(previousTarget);
            spot.intensity = previousIntensity;
            if (model.current) model.current.visible = previousVisible;
          }
        } else {
          refreshArchivePocketShadow(gl, scene, camera, spot);
        }
      }
    }
    carryDrop.current = enabled.current ? 0 : flashlightCarryDrop(carryDrop.current, false, delta);

    // Retrieve movement inputs from archive controls
    const cameraControls = (window as unknown as {
      __archiveCameraControls?: {
        getVelocity?: () => { x: number; y: number };
        isMoving?: () => boolean;
        isSprinting?: () => boolean;
        isCrouched?: () => boolean;
      };
    }).__archiveCameraControls;

    const vel = cameraControls?.getVelocity?.();
    const speed = vel ? Math.hypot(vel.x, vel.y) : 0;
    const isMoving = cameraControls?.isMoving?.() ?? speed > 0.05;
    const isSprinting = cameraControls?.isSprinting?.() ?? false;
    const isCrouched = cameraControls?.isCrouched?.() ?? false;

    // Update physical flashlight motion solver
    motionSolver.update({
      delta,
      speed,
      isMoving,
      isSprinting,
      isCrouched,
      isSwimming: false,
      underwaterBlend: 0,
      stepCount: locomotionState.stepCount,
      stepInterval: locomotionState.lastStepInterval,
      stepPhase: locomotionState.gaitPhase,
      enabled: enabled.current,
    });

    if (model.current) {
      model.current.position.copy(optics.grip);
      model.current.position.add(motionSolver.positionOffset);
      model.current.position.y -= carryDrop.current * .42;
      model.current.position.z += carryDrop.current * .12;

      // Combine base optics rotation with micro-rotational breathing offsets
      model.current.quaternion.copy(optics.rotation).multiply(motionSolver.rotationOffsetQuat);

      // Keep the hand in the render list at every moment. Hiding it (visible =
      // false) meant its MeshStandardMaterial program was first linked on the
      // first F press — measured as the entire 500 ms activation freeze, one new
      // program and one blocking getProgramParameter. Collapsing the scale
      // instead keeps the mesh logically invisible while its program, uniforms
      // and light-variant selection stay warm.
      model.current.visible = true;
      model.current.scale.setScalar(enabled.current ? ARCHIVE_POCKET_SCALE : 1e-4);
      // The torch pivots about the grip: the wrist's micro-rotation has to turn
      // the lens and the aim point together, or the beam would only translate.
      aimOffsetQuat.copy(optics.rotation).multiply(motionSolver.rotationOffsetQuat);
      spot.position
        .copy(optics.lens).sub(optics.grip).applyQuaternion(aimOffsetQuat)
        .add(optics.grip).add(motionSolver.positionOffset);
      target.position
        .copy(optics.target).sub(optics.grip).applyQuaternion(aimOffsetQuat)
        .add(optics.grip).add(motionSolver.positionOffset).add(motionSolver.targetOffset);
    }
    camera.getWorldPosition(group.position);
    flashlightViewOrientation(camera, aim);
    group.quaternion.copy(aim).multiply(turnInertia.update(aim, delta));
    group.updateWorldMatrix(true,true);
    spot.userData.enabled = enabled.current;
    if (!enabled.current) return;
    spot.getWorldPosition(aimLens);
    target.getWorldPosition(aimTarget);
    const moved = aimLens.distanceToSquared(lastShadowLens.current) > POCKET_SHADOW_MOVE_EPSILON_SQ;
    // Target sits ~8 m down the beam, so this lever arm turns the angular
    // epsilon into a sub-texel world-space displacement.
    const turned = aimTarget.distanceToSquared(lastShadowAim.current) > (POCKET_SHADOW_AIM_EPSILON * 8) ** 2;
    // Genuine world changes (doors, drawers, moving props) mark the torch dirty
    // explicitly; camera motion alone never touches world matrices.
    const worldChanged = Boolean(spot.userData.shadowDirty ?? scene.userData.dynamicShadowCasters);
    if (moved || turned || worldChanged || spot.shadow.needsUpdate) {
      refreshArchivePocketShadow(gl, scene, camera, spot);
      lastShadowLens.current.copy(aimLens);
      lastShadowAim.current.copy(aimTarget);
      spot.userData.shadowDirty = false;
    }
  });
  return <group ref={rig} name="archive-pocket-flashlight">
    {/* Invisible anchor tracking physical grip position and inertia */}
    <group ref={model} position={optics.grip} quaternion={optics.rotation} scale={ARCHIVE_POCKET_SCALE} />
    <primitive object={target} />
    <spotLight ref={light} name="archive-pocket-flashlight-beam" position={optics.lens}
      target={target} color="#ffe9cf" intensity={0.0001} distance={10} decay={2}
      angle={.34} penumbra={.65} map={cookieTexture} visible castShadow
      userData={{archiveDynamicShadow: true, enabled: false}}
      shadow-autoUpdate={false} shadow-needsUpdate
      shadow-mapSize-width={1024} shadow-mapSize-height={1024}
      shadow-camera-near={.04} shadow-camera-far={10}
      shadow-bias={-.00005} shadow-normalBias={.003} />
  </group>;
}
