"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

let activeRenderer: THREE.WebGLRenderer | null = null;
let activeScene: THREE.Scene | null = null;
type ShadowLight = THREE.Light & { shadow?: THREE.LightShadow; isPointLight?: boolean; isSpotLight?: boolean; isDirectionalLight?: boolean };
const registeredShadowLights = new Set<THREE.Light>();
const staticShadowBakeQueue = new Set<THREE.Light>();
const rendererListeners = new WeakMap<THREE.WebGLRenderer, () => void>();
const SHADOW_EVENTS = ["shadows:update", "scene:loaded", "subscene:changed"] as const;

function isLightHierarchyVisible(light: THREE.Object3D): boolean {
  if (light.userData.archiveSubsceneRetainedLight) return false;
  let cur: THREE.Object3D | null = light;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

const lightZonePosScratch = new THREE.Vector3();

function isStaticLightZoneActive(light: THREE.Light): boolean {
  if (!light.visible || !isLightHierarchyVisible(light)) return false;
  const activeRooms: string[] | undefined =
    typeof window !== "undefined"
      ? (window as unknown as { __archiveVisibilityState?: { activeRooms?: string[] } })
          .__archiveVisibilityState?.activeRooms
      : undefined;
  if (!activeRooms || activeRooms.length === 0) return true;

  const explicitZone = light.userData?.archiveShadowZone as string | undefined;
  if (explicitZone) return activeRooms.includes(explicitZone);

  light.getWorldPosition(lightZonePosScratch);
  const { x, y, z } = lightZonePosScratch;
  if (x >= 19.5 && z > 19.15) return activeRooms.includes("stairwell");
  if (y < -9.8) return activeRooms.includes("basement");
  if (y < -5.8) return activeRooms.includes("floor1");
  if (y < -1.8) return activeRooms.includes("floor2");
  if (y >= 2.2) return activeRooms.includes("floor4");
  if (x >= 15.5 && z < 1.5) return activeRooms.includes("records-room");
  if (x <= -4.4) return activeRooms.includes("west-corridor-shell");
  if (x >= 4.4) return activeRooms.includes("corridor-shell");
  if (z >= 5.5) return activeRooms.includes("repo-zone");
  return activeRooms.includes("carrel-zone");
}

export function registerShadowLight(light: THREE.Light, zoneKey?: string): () => void {
  registeredShadowLights.add(light);
  if (zoneKey) light.userData.archiveShadowZone = zoneKey;
  const sl = light as ShadowLight;
  if (sl.shadow && !sl.userData?.archiveDynamicShadow) {
    sl.shadow.autoUpdate = false;
    // Defer baking until the light's zone geometry is actually visible so closed rooms
    // don't bake empty shadow maps or cause a multi-floor spike on Frame 1.
    sl.shadow.needsUpdate = false;
    // A returning subscene may have adopted the exact native shadow map before
    // this registration effect runs. Do not discard that readiness on mount.
    if (!sl.userData.__archiveShadowBaked || !sl.shadow.map) {
      sl.userData.__archiveShadowBaked = false;
      staticShadowBakeQueue.add(light);
    }
  }
  return () => unregisterShadowLight(light);
}

export function unregisterShadowLight(light: THREE.Light): void {
  registeredShadowLights.delete(light);
  staticShadowBakeQueue.delete(light);
}

/** Discover and register shadow-casting lights in the active scene. Call on
 * scene/zone readiness or when lights may have been added outside registration. */
export function refreshRegisteredShadowLights(scene: THREE.Scene | null = activeScene): void {
  if (!scene) return;
  scene.traverse((obj) => {
    const sl = obj as ShadowLight;
    if ((sl.isPointLight || sl.isSpotLight || sl.isDirectionalLight) && sl.castShadow && sl.shadow) {
      registeredShadowLights.add(sl);
      if (!sl.userData?.archiveDynamicShadow) {
        sl.shadow.autoUpdate = false;
        if (!sl.userData.__archiveShadowBaked) {
          staticShadowBakeQueue.add(sl);
        }
      }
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
const lastCasterInvalidationAt = new WeakMap<THREE.Object3D, number>();
const CASTER_INVALIDATION_MIN_INTERVAL_MS = 75;

export function invalidateMovingShadowCaster(
  caster?: THREE.Object3D | null,
  gl?: THREE.WebGLRenderer | null,
  forcedLight?: THREE.Light | null
): void {
  const targetGl = gl ?? activeRenderer;
  if (!targetGl?.shadowMap) return;

  if (caster && !forcedLight) {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const prev = lastCasterInvalidationAt.get(caster) ?? -Infinity;
    if (now - prev < CASTER_INVALIDATION_MIN_INTERVAL_MS) return;
    lastCasterInvalidationAt.set(caster, now);
  }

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
      if (!sl.visible || !isLightHierarchyVisible(sl)) continue;

      if (sl.userData?.archiveDynamicShadow) {
        // Dynamic light (flashlight): only invalidate when enabled and caster is within range.
        if ((sl.intensity ?? 0) <= 0.001) continue;
        const maxDist = ((sl as THREE.SpotLight).distance || 30) + 0.3;
        sl.getWorldPosition(lightScratchPos);
        if (casterScratchBox.distanceToPoint(lightScratchPos) <= maxDist) {
          sl.shadow.needsUpdate = true;
          anyLightDirtied = true;
        }
        continue;
      }

      // Check 3D distance + SpotLight frustum intersection so unrelated corridors/floors stay cached.
      if ((sl as THREE.PointLight | THREE.SpotLight).distance > 0) {
        const distLimit = (sl as THREE.PointLight | THREE.SpotLight).distance + 0.3;
        sl.getWorldPosition(lightScratchPos);
        if (casterScratchBox.distanceToPoint(lightScratchPos) <= distLimit) {
          if (sl.isSpotLight) {
            sl.shadow.updateMatrices(sl as THREE.SpotLight);
            if (!sl.shadow.getFrustum().intersectsBox(casterScratchBox)) {
              continue;
            }
          }
          if (!isStaticLightZoneActive(sl)) {
            sl.userData.__archiveShadowBaked = false;
            staticShadowBakeQueue.add(sl);
            continue;
          }
          sl.shadow.needsUpdate = true;
          sl.userData.__archiveShadowBaked = true;
          anyLightDirtied = true;
        }
      } else {
        if (!isStaticLightZoneActive(sl)) {
          sl.userData.__archiveShadowBaked = false;
          staticShadowBakeQueue.add(sl);
          continue;
        }
        sl.shadow.needsUpdate = true;
        sl.userData.__archiveShadowBaked = true;
        anyLightDirtied = true;
      }
    }

    // Never fall back to dirtying every shadow light in the entire building when a closed/distant
    // door or drawer outside all shadow radii animates.
    if (!anyLightDirtied) return;
  } else {
    // No caster specified: dirty only currently visible active lights
    for (const l of registeredShadowLights) {
      const sl = l as ShadowLight;
      if (sl.castShadow && sl.shadow && isLightHierarchyVisible(sl) && (sl.intensity ?? 0) > 0.001) {
        sl.shadow.needsUpdate = true;
      }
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
    if (light.userData.archiveSubsceneRetainedLight) return;
    const castShadow = (light as THREE.Light & { castShadow?: boolean }).castShadow;
    if (castShadow !== false) {
      const shadowAny = light as ShadowLight;
      if (shadowAny.shadow) {
        shadowAny.shadow.needsUpdate = true;
        if (!shadowAny.userData?.archiveDynamicShadow) {
          shadowAny.userData.__archiveShadowBaked = true;
        }
      }
    }
    targetGl.shadowMap.needsUpdate = true;
  } else {
    // Queue currently unbaked / active static lights for staggered baking rather than
    // forcing every floor, corridor, and stairwell cubemap to re-render on a single frame.
    let updatedImmediate = false;
    for (const l of registeredShadowLights) {
      const sl = l as ShadowLight;
      if (!sl.castShadow || !sl.shadow) continue;
      if (sl.userData?.archiveDynamicShadow) {
        if (isLightHierarchyVisible(sl) && (sl.intensity ?? 0) > 0.001) {
          sl.shadow.needsUpdate = true;
          updatedImmediate = true;
        }
        continue;
      }
      if (isStaticLightZoneActive(sl) && !sl.userData.__archiveShadowBaked) {
        staticShadowBakeQueue.add(sl);
      }
    }
    if (updatedImmediate) targetGl.shadowMap.needsUpdate = true;
  }
}

const pacerCamPosScratch = new THREE.Vector3();

/**
 * Staggers static shadow map baking across frames (`maxSpotLights` or 1 PointLight cubemap
 * per frame) ONLY for lights whose spatial zone has visible geometry. Eliminates Frame-1
 * empty shadow bakes and 22M-triangle whole-building shadow invalidation storms.
 */
export function stepArchiveStaticShadows(
  gl: THREE.WebGLRenderer | null | undefined,
  camera?: THREE.Camera | null,
  maxCostPerFrame = 2,
): void {
  const targetGl = gl ?? activeRenderer;
  if (!targetGl?.shadowMap?.enabled || staticShadowBakeQueue.size === 0) return;

  if (camera) camera.getWorldPosition(pacerCamPosScratch);

  // Sort eligible lights closest to camera first cleanly without allocations for fast cases
  const candidates: Array<{ light: ShadowLight; distSq: number; cost: number }> = [];
  for (const l of staticShadowBakeQueue) {
    const sl = l as ShadowLight;
    if (!sl.castShadow || !sl.shadow) {
      staticShadowBakeQueue.delete(l);
      continue;
    }
    if (sl.userData?.__archiveShadowBaked && sl.shadow.map) {
      staticShadowBakeQueue.delete(l);
      continue;
    }
    if (!isStaticLightZoneActive(sl) || (sl.intensity ?? 0) <= 0.001) {
      continue;
    }
    sl.getWorldPosition(lightScratchPos);
    const distSq = camera ? lightScratchPos.distanceToSquared(pacerCamPosScratch) : 0;
    const cost = sl.isPointLight ? 2 : 1; // 6-face cubemap costs more than a 2D spot shadow map
    candidates.push({ light: sl, distSq, cost });
  }

  if (candidates.length === 0) return;
  candidates.sort((a, b) => a.distSq - b.distSq);

  let spent = 0;
  let bakedAny = false;
  for (let i = 0; i < candidates.length; i++) {
    const { light, cost } = candidates[i];
    if (!light.shadow) continue;
    if (bakedAny && spent + cost > maxCostPerFrame) break;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    light.userData.__archiveShadowBaked = true;
    staticShadowBakeQueue.delete(light);
    spent += cost;
    bakedAny = true;
    if (spent >= maxCostPerFrame) break;
  }

  if (bakedAny) {
    targetGl.shadowMap.needsUpdate = true;
  }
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
