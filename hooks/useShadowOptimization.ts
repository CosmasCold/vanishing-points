"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

let activeRenderer: THREE.WebGLRenderer | null = null;
let activeScene: THREE.Scene | null = null;
type ShadowLight = THREE.Light & { shadow?: THREE.LightShadow; isPointLight?: boolean; isSpotLight?: boolean; isDirectionalLight?: boolean };
const registeredShadowLights = new Set<THREE.Light>();
const rendererListeners = new WeakMap<THREE.WebGLRenderer, () => void>();
const SHADOW_EVENTS = ["shadows:update", "flashlight:toggle", "scene:loaded", "subscene:changed"] as const;

export function registerShadowLight(light: THREE.Light, _legacyZoneKey?: string): () => void {
  registeredShadowLights.add(light);
  return () => {
    registeredShadowLights.delete(light);
  };
}

/** Discover and register shadow-casting lights in the active scene. Call on
 * scene/zone readiness or when lights may have been added outside registration. */
export function refreshRegisteredShadowLights(scene: THREE.Scene | null = activeScene): void {
  if (!scene) return;
  scene.traverse((obj) => {
    const sl = obj as ShadowLight;
    if ((sl.isPointLight || sl.isSpotLight || sl.isDirectionalLight) && sl.castShadow && sl.shadow) {
      registeredShadowLights.add(sl);
    }
  });
}

export function setActiveShadowScene(scene: THREE.Scene | null): void {
  activeScene = scene;
  if (scene) refreshRegisteredShadowLights(scene);
}

const casterScratchBox = new THREE.Box3();
const lightScratchPos = new THREE.Vector3();

/**
 * Authoritatively invalidates and re-renders shadow maps affected by a moving
 * shadow-casting object (e.g. animated door, drawer, or cabinet hinge).
 * 
 * 1. Synchronizes world matrices recursively down the caster hierarchy so the
 *    shadow camera does NOT render the caster's stale previous-frame transform.
 * 2. Dirties registered shadow-casting lights within illumination range of the caster.
 * 3. Sets renderer.shadowMap.needsUpdate = true.
 */
export function invalidateMovingShadowCaster(
  caster?: THREE.Object3D | null,
  gl?: THREE.WebGLRenderer | null,
  forcedLight?: THREE.Light | null
): void {
  const targetGl = gl ?? activeRenderer;
  if (!targetGl?.shadowMap) return;

  if (caster) {
    // Crucial: ensure new local transform updates world matrices for all children/meshes
    caster.updateWorldMatrix(true, true);
  }

  if (forcedLight) {
    const sl = forcedLight as ShadowLight;
    if (sl.castShadow !== false && sl.shadow) {
      sl.shadow.needsUpdate = true;
    }
  } else if (caster && registeredShadowLights.size > 0) {
    casterScratchBox.setFromObject(caster);
    // Expand slightly to catch grazing light rays
    casterScratchBox.expandByScalar(0.2);

    let anyLightDirtied = false;
    for (const l of registeredShadowLights) {
      const sl = l as ShadowLight;
      if (!sl.castShadow || !sl.shadow) continue;

      if (sl.userData?.archiveDynamicShadow) {
        // Dynamic lights (flashlight) manage their own pacing or are always tracked
        sl.shadow.needsUpdate = true;
        anyLightDirtied = true;
        continue;
      }

      // Check distance if finite light
      if ((sl as THREE.PointLight | THREE.SpotLight).distance > 0) {
        const distLimit = (sl as THREE.PointLight | THREE.SpotLight).distance + 0.3;
        sl.getWorldPosition(lightScratchPos);
        if (casterScratchBox.distanceToPoint(lightScratchPos) <= distLimit) {
          sl.shadow.needsUpdate = true;
          anyLightDirtied = true;
        }
      } else {
        // Infinite distance or unmeasured directional/ambient shadow light
        sl.shadow.needsUpdate = true;
        anyLightDirtied = true;
      }
    }

    // Fallback: if no registered lights matched within range (e.g. unmeasured or box empty), dirty all
    if (!anyLightDirtied) {
      for (const l of registeredShadowLights) {
        const sl = l as ShadowLight;
        if (sl.castShadow && sl.shadow) sl.shadow.needsUpdate = true;
      }
    }
  } else {
    // No caster specified: dirty all registered shadow lights
    for (const l of registeredShadowLights) {
      const sl = l as ShadowLight;
      if (sl.castShadow && sl.shadow) sl.shadow.needsUpdate = true;
    }
  }

  targetGl.shadowMap.needsUpdate = true;
}

export function releaseShadowOptimization(gl: THREE.WebGLRenderer): void {
  rendererListeners.get(gl)?.();
  rendererListeners.delete(gl);
  if (activeRenderer === gl) {
    activeRenderer = null;
    activeScene = null;
    registeredShadowLights.clear();
  }
}

/**
 * Triggers an authoritative single-frame shadow map re-render.
 * Use when lights change, flashlights toggle, or new assets load into the scene.
 */
export function triggerShadowUpdate(gl?: THREE.WebGLRenderer | null, light?: THREE.Light | null): void {
  const targetGl = gl ?? activeRenderer;
  if (!targetGl?.shadowMap) return;
  if (light) {
    const castShadow = (light as THREE.Light & { castShadow?: boolean }).castShadow;
    if (castShadow !== false) {
      const shadowAny = light as ShadowLight;
      if (shadowAny.shadow) shadowAny.shadow.needsUpdate = true;
    }
  } else {
    // Mark known shadow-casting lights dirty. Avoid traversing the full scene on
    // every trigger (door/drawer animations call this while moving); lights are
    // registered explicitly or discovered via refreshRegisteredShadowLights().
    for (const l of registeredShadowLights) {
      const sl = l as ShadowLight;
      if (sl.castShadow && sl.shadow) sl.shadow.needsUpdate = true;
    }
  }
  targetGl.shadowMap.needsUpdate = true;
}

/**
 * Configures WebGLRenderer for high-performance static shadow map caching.
 * Disables continuous per-frame shadow re-rendering (autoUpdate = false)
 * and switches to event-driven manual updates, saving 40-70% shadow draw calls.
 */
export function applyShadowOptimization(gl: THREE.WebGLRenderer, scene?: THREE.Scene): void {
  activeRenderer = gl;
  if (scene) setActiveShadowScene(scene);
  if (!gl.shadowMap) return;

  gl.shadowMap.enabled = true;
  // Three r186 converts the removed PCFSoft type to PCF on the first draw.
  // Choose that identical effective filter before compileAsync builds its keys.
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  refreshRegisteredShadowLights(scene ?? activeScene);

  // Listen to cross-scene light state events
  if (typeof window !== "undefined" && !rendererListeners.has(gl)) {
    const handleUpdate = () => {
      // Lights/objects may have appeared; refresh registrations then invalidate.
      refreshRegisteredShadowLights(activeScene);
      triggerShadowUpdate(gl);
    };

    for (const event of SHADOW_EVENTS) window.addEventListener(event, handleUpdate);
    rendererListeners.set(gl, () => {
      for (const event of SHADOW_EVENTS) window.removeEventListener(event, handleUpdate);
    });
  }
}

/**
 * React hook that monitors moving dynamic lights (e.g. flashlight) and selectively
 * flags shadowMap.needsUpdate only when the light moves significantly, preventing
 * constant wasteful recalculation when the player is idle.
 */
export function useDynamicShadowPacer(
  dynamicLightRef?: React.RefObject<THREE.Light | null>,
  threshold = 0.02,
) {
  const { gl } = useThree();
  const prevPosRef = useRef(new THREE.Vector3());
  const prevRotRef = useRef(new THREE.Quaternion());

  useEffect(() => {
    applyShadowOptimization(gl);
    return () => releaseShadowOptimization(gl);
  }, [gl]);

  useFrame(() => {
    if (!gl.shadowMap || !gl.shadowMap.enabled) return;

    if (dynamicLightRef?.current) {
      const light = dynamicLightRef.current;
      const posDist = light.position.distanceTo(prevPosRef.current);
      const rotAngle = light.quaternion.angleTo(prevRotRef.current);

      if (posDist > threshold || rotAngle > threshold * 1.5) {
        gl.shadowMap.needsUpdate = true;
        prevPosRef.current.copy(light.position);
        prevRotRef.current.copy(light.quaternion);
      }
    }
  });
}

export default useDynamicShadowPacer;
