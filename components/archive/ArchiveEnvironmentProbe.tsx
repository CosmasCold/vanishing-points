"use client";

import { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { archiveLifecycle } from "./room/ArchiveLifecycleStore";
import { ArchiveProbePacer, renderArchiveProbeFace } from "./room/ArchiveProbeCapture";

interface ArchiveEnvironmentProbeProps {
  position?: [number, number, number];
  intensity?: number;
  triggerKey?: string | number | boolean;
}

const DEFAULT_POSITION: [number, number, number] = [0.0, 1.6, 5.5];
const ARCHIVE_PROBE_SIZE = 128;

const probeState = {
  captured: false,
  capturing: false,
};

/** Every probe face is captured with positional/directional lights muted so the
 * IBL never bakes a lamp hotspot into every room. Muting changes the lights
 * state, which selects a different WebGLProgram variant for every material, so
 * capture warmup and capture must share this exact helper — otherwise the cube
 * warmup links the lit variants and the paced face render has to link the muted
 * ones synchronously. Returns a restore function; call it on every exit path. */
const _probeLightPos = new THREE.Vector3();

function muteProbeLights(scene: THREE.Scene): () => void {
  const muted: Array<{
    light: THREE.Light;
    intensity: number;
    shadowAutoUpdate?: boolean;
    shadowNeedsUpdate?: boolean;
    hadSkipEnsure?: boolean;
  }> = [];
  scene.traverse((object) => {
    const light = object as THREE.Light;
    if (!light.isLight || !light.visible) return;
    if (
      light instanceof THREE.PointLight ||
      light instanceof THREE.SpotLight ||
      light instanceof THREE.DirectionalLight ||
      light instanceof THREE.RectAreaLight
    ) {
      // Zero intensity instead of toggling .visible so Three.js keeps the exact same
      // NUM_*_LIGHTS shader defines and avoids compiling 140+ probe-only programs.
      const entry: (typeof muted)[number] = { light, intensity: light.intensity };
      const shadowLight = !(light instanceof THREE.RectAreaLight) ? (light as THREE.PointLight | THREE.SpotLight | THREE.DirectionalLight) : null;
      if (light.castShadow && shadowLight?.shadow) {
        light.getWorldPosition(_probeLightPos);
        // Distant multi-floor / Stairwell / Records / far-Corridor lights are completely
        // unreferenced by Carrel+Repository probe shaders; skip rendering their shadow maps
        // (and synchronously compiling 28 depth/distance shaders) during the spawn probe capture.
        const isDistantProbeShadow =
          Math.abs(_probeLightPos.x) > 8.5 ||
          _probeLightPos.z < -2.5 ||
          _probeLightPos.z > 15.0 ||
          _probeLightPos.y < -0.5 ||
          _probeLightPos.y > 4.0;
        if (isDistantProbeShadow) {
          entry.shadowAutoUpdate = shadowLight.shadow.autoUpdate;
          entry.shadowNeedsUpdate = shadowLight.shadow.needsUpdate;
          entry.hadSkipEnsure = Boolean(light.userData.archiveSkipShadowEnsure);
          light.userData.archiveSkipShadowEnsure = true;
          shadowLight.shadow.autoUpdate = false;
          shadowLight.shadow.needsUpdate = false;
        }
      }
      muted.push(entry);
      light.intensity = 0;
    }
  });
  return () => {
    for (const { light, intensity, shadowAutoUpdate, shadowNeedsUpdate, hadSkipEnsure } of muted) {
      light.intensity = intensity;
      const shadowLight = !(light instanceof THREE.RectAreaLight) ? (light as THREE.PointLight | THREE.SpotLight | THREE.DirectionalLight) : null;
      if (hadSkipEnsure !== undefined) {
        if (hadSkipEnsure) light.userData.archiveSkipShadowEnsure = true;
        else delete light.userData.archiveSkipShadowEnsure;
      }
      if (shadowAutoUpdate !== undefined && shadowLight?.shadow) {
        shadowLight.shadow.autoUpdate = shadowAutoUpdate;
      }
      if (shadowNeedsUpdate !== undefined && shadowLight?.shadow) {
        shadowLight.shadow.needsUpdate = shadowNeedsUpdate;
      }
    }
  };
}

export default function ArchiveEnvironmentProbe({
  position = DEFAULT_POSITION,
  intensity = 0.18,
  triggerKey,
}: ArchiveEnvironmentProbeProps) {
  const { gl, scene, camera } = useThree();
  const probeGroupRef = useRef<THREE.Group>(null);
  const cubeCameraRef = useRef<THREE.CubeCamera | null>(null);
  const cubeRenderTargetRef = useRef<THREE.WebGLCubeRenderTarget | null>(null);
  const pmremGeneratorRef = useRef<THREE.PMREMGenerator | null>(null);
  const pmremRenderTargetRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const envTextureRef = useRef<THREE.Texture | null>(null);
  // PMREM targets belong to this renderer/entry. Caching only their texture
  // globally reused a disposed final target after an Archive round trip and
  // lost the initial target's framebuffer ownership.
  const initialEnvironmentRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const previousEnvironmentRef = useRef<THREE.Texture | null>(null);
  const capturedRef = useRef(false);
  
  // Progressive capture state
  const progressiveStateRef = useRef<{
    active: boolean;
    initialized: boolean;
    programsReady: boolean;
    faceIndex: number;
    faces: Array<THREE.PerspectiveCamera>;
    cubeCamera: THREE.CubeCamera | null;
    cubeRenderTarget: THREE.WebGLCubeRenderTarget | null;
    pacer: ArchiveProbePacer;
    reversedDepthBuffer: boolean;
    probeInstrumentation: any;
    faceStats: any[];
    shadowStats: any[];
    faceStartTime: number;
  } | null>(null);

  useEffect(() => {
    // Store previous environment to restore on unmount if we own it
    previousEnvironmentRef.current = scene.environment;

    // Immediately provide a lightweight initial warm ambient PMREM environment
    // to establish USE_ENVMAP across all shaders on frame 0 without blocking.
    if (!initialEnvironmentRef.current) {
      const pmrem = new THREE.PMREMGenerator(gl);
      pmremGeneratorRef.current = pmrem;
      try {
        const neutralScene = new THREE.Scene();
        neutralScene.background = new THREE.Color("#2a241e");
        // Match CubeUV layout to the real probe. A uniform-color fallback has
        // no spatial detail, but the old default size=256 changed CubeUV shader
        // defines when the existing 128px capture was published, recompiling
        // every environment-lit material. The final capture quality is unchanged.
        const rt = pmrem.fromScene(neutralScene, 0.04, 0.1, 100, { size: ARCHIVE_PROBE_SIZE });
        initialEnvironmentRef.current = rt;
        // Keep the generator through final conversion; submit its cube shader
        // early so the final fromCubemap call does not first compile it.
        pmrem.compileCubemapShader();
      } catch (err) {
        console.warn("[VP-REFLECT] Initial ambient PMREM fallback failed:", err);
      }
    }

    if (initialEnvironmentRef.current && !scene.environment) {
      scene.environment = initialEnvironmentRef.current.texture;
    }

    // Reset progressive capture state on new mount
    probeState.captured = false;
    probeState.capturing = false;
    capturedRef.current = false;
    progressiveStateRef.current = null;

    let cancelled = false;
    const precomputedUrl = "/textures/archive-env-probe-128.bin";
    void fetch(precomputedUrl)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (cancelled || !buf) return;
        const expectedBytes = 6 * ARCHIVE_PROBE_SIZE * ARCHIVE_PROBE_SIZE * 4 * 2;
        if (buf.byteLength !== expectedBytes) return;
        const pmrem = pmremGeneratorRef.current ?? new THREE.PMREMGenerator(gl);
        pmremGeneratorRef.current = pmrem;
        const faceLen = ARCHIVE_PROBE_SIZE * ARCHIVE_PROBE_SIZE * 4;
        const faceTextures: THREE.DataTexture[] = [];
        for (let f = 0; f < 6; f++) {
          const data = new Uint16Array(buf, f * faceLen * 2, faceLen);
          const dt = new THREE.DataTexture(data, ARCHIVE_PROBE_SIZE, ARCHIVE_PROBE_SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
          dt.colorSpace = THREE.LinearSRGBColorSpace;
          dt.needsUpdate = true;
          faceTextures.push(dt);
        }
        const cubeTex = new THREE.CubeTexture(faceTextures as unknown as HTMLImageElement[]);
        cubeTex.type = THREE.HalfFloatType;
        cubeTex.format = THREE.RGBAFormat;
        cubeTex.colorSpace = THREE.LinearSRGBColorSpace;
        cubeTex.minFilter = THREE.LinearMipmapLinearFilter;
        cubeTex.generateMipmaps = true;
        cubeTex.needsUpdate = true;

        const pmremRT = pmrem.fromCubemap(cubeTex);
        cubeTex.dispose();
        for (const dt of faceTextures) dt.dispose();
        (pmrem as any)._renderer = null;
        pmrem.dispose();
        pmremGeneratorRef.current = null;

        if (cancelled) {
          pmremRT.dispose();
          return;
        }
        if (pmremRenderTargetRef.current && pmremRenderTargetRef.current !== pmremRT) {
          pmremRenderTargetRef.current.dispose();
        }
        pmremRenderTargetRef.current = pmremRT;
        const envMap = pmremRT.texture;
        envTextureRef.current = envMap;
        scene.environment = envMap;
        capturedRef.current = true;
        probeState.captured = true;
        probeState.capturing = false;
        progressiveStateRef.current = null;
        archiveLifecycle.reportComponentReady("environment-probe");
        if (typeof window !== "undefined") {
          (window as unknown as Record<string, unknown>).__archiveEnvironmentProbeInstrumentation = {
            precomputed: true,
            size: ARCHIVE_PROBE_SIZE,
            position,
          };
        }
      })
      .catch(() => {
        // Fallback to progressive capture in useFrame if precomputed probe is unavailable
      });

    return () => {
      cancelled = true;
      // Cleanup on unmount
      if (scene.environment === envTextureRef.current || scene.environment === initialEnvironmentRef.current?.texture) {
        scene.environment = previousEnvironmentRef.current;
      }
      
      if (progressiveStateRef.current && progressiveStateRef.current.active) {
        try {
          const state = progressiveStateRef.current;
          state.active = false;
          state.pacer.dispose();
        } catch {}
      }
      
      if (pmremRenderTargetRef.current) {
        pmremRenderTargetRef.current.dispose();
        pmremRenderTargetRef.current = null;
      }
      if (pmremGeneratorRef.current) {
        pmremGeneratorRef.current.dispose();
        pmremGeneratorRef.current = null;
      }
      if (cubeRenderTargetRef.current) {
        cubeRenderTargetRef.current.dispose();
        cubeRenderTargetRef.current = null;
      }
      initialEnvironmentRef.current?.dispose();
      initialEnvironmentRef.current = null;
      envTextureRef.current = null;
      previousEnvironmentRef.current = null;
      
      cubeCameraRef.current = null;
      probeState.captured = false;
      probeState.capturing = false;
      capturedRef.current = false;
      progressiveStateRef.current = null;
    };
  }, [scene, gl]);

  useFrame(() => {
    if (archiveLifecycle.getSnapshot().stage === 'error') return;
    if (!(scene.userData as Record<string, unknown>).__archiveTier1Compiled) return;
    // Handle progressive capture
    if (progressiveStateRef.current && progressiveStateRef.current.active && !capturedRef.current) {
      const state = progressiveStateRef.current;
      try {
        if (!state.pacer.ready()) return;
      } catch (error) {
        state.active = false; probeState.capturing = false;
        archiveLifecycle.setError('Environment capture synchronization failed', String(error));
        return;
      }
      const faceNames = ['PX', 'NX', 'PY', 'NY', 'PZ', 'NZ'];
      
      if (!state.initialized) {
        // Initialize progressive capture - replicate CubeCamera.update() setup
        try {
          const probePos = new THREE.Vector3(position[0], position[1], position[2]);
          
          // Create cube render target (128x128 HalfFloat for optimal reflection fidelity and lightweight fill rate)
          state.probeInstrumentation.cubeCameraInitStart = performance.now();
          const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(ARCHIVE_PROBE_SIZE, {
            type: THREE.HalfFloatType,
            generateMipmaps: true,
            minFilter: THREE.LinearMipmapLinearFilter,
          });
          state.cubeRenderTarget = cubeRenderTarget;
          cubeRenderTargetRef.current = cubeRenderTarget;
          
          // Create cube camera bounded to the Carrel and Repository room (far = 14m)
          // Excludes distant occluded corridors to prevent rendering millions of offscreen triangles
          const cubeCamera = new THREE.CubeCamera(0.1, 14.0, cubeRenderTarget);
          cubeCamera.position.copy(probePos);
          cubeCamera.updateMatrixWorld(true);
          state.cubeCamera = cubeCamera;
          cubeCameraRef.current = cubeCamera;
          
          // Ensure coordinate system
          if (cubeCamera.coordinateSystem !== (gl as any).coordinateSystem) {
            cubeCamera.coordinateSystem = (gl as any).coordinateSystem;
            cubeCamera.updateCoordinateSystem();
          }
          
          state.faces = cubeCamera.children as Array<THREE.PerspectiveCamera>;
          
          
          // Check reversed depth buffer
          if ((gl as any).isWebGLRenderer === true) {
            state.reversedDepthBuffer = (gl as any).state.buffers.depth.getReversed();
          } else {
            state.reversedDepthBuffer = (gl as any).reversedDepthBuffer || false;
          }
          
          state.probeInstrumentation.cubeCameraInitEnd = performance.now();
          state.probeInstrumentation.cubeCaptureStart = performance.now();
          state.faceIndex = 0;
          state.initialized = true;
          // Probe shaders are prepared by ArchivePrecompileWarmup; proceed directly
          // to paced 128x128 cube face capture.
          state.probeInstrumentation.programsBeforeFaces = (gl as any).info?.programs?.length ?? 0;
          state.programsReady = true;
        } catch (e) {
          console.error("[VP-REFLECT] Progressive init failed:", e);
          progressiveStateRef.current.active = false;
          probeState.capturing = false;
          archiveLifecycle.setError('Environment capture initialization failed', String(e));
          return;
        }
      }
      
      // Render next face
      if (!state.programsReady) return;
      if (state.faceIndex < 6 && state.initialized) {
        try {
          const faceStart = performance.now();
          const infoBefore = {
            calls: (gl as any).info?.render?.calls || 0,
            triangles: (gl as any).info?.render?.triangles || 0,
          };

          // Exclude direct positional/directional light hotspots from the static
          // environment capture. A single cubemap captured at a fixed position
          // bakes those lamps into scene.environment for every room; their
          // view-dependent specular reflections then appear to follow the player
          // across floors/desks. Ambient/hemisphere illumination and scene
          // geometry/emissive surfaces remain captured for legitimate reflections.
          const restoreLights = muteProbeLights(scene);
          // Geometry visibility is already handled by the shared culler. Keep
          // light ancestry identical to compile time during every cube face.
          try {
            renderArchiveProbeFace(gl, scene, state.faces[state.faceIndex], state.cubeRenderTarget!,
              state.faceIndex, state.cubeCamera!.activeMipmapLevel, state.reversedDepthBuffer);
          } finally {
restoreLights();
          }
          state.pacer.submitted();

          const faceEnd = performance.now();
          const infoAfter = {
            calls: (gl as any).info?.render?.calls || 0,
            triangles: (gl as any).info?.render?.triangles || 0,
          };

          state.faceStats.push({
            face: faceNames[state.faceIndex],
            durationMs: +(faceEnd - faceStart).toFixed(3),
            programs: (gl as any).info?.programs?.length ?? 0,
            drawCalls: infoAfter.calls - (gl.info.autoReset ? 0 : infoBefore.calls),
            triangles: infoAfter.triangles - (gl.info.autoReset ? 0 : infoBefore.triangles),
            shadowSampling: gl.shadowMap.enabled,
            shadowRefreshRequested: state.faceIndex === 0,
            note: 'JS timing - GPU completion not measured (progressive)'
          });

          state.faceIndex++;
          archiveLifecycle.setStage(
            "loading-assets",
            `Capturing environmental reflections (${state.faceIndex}/6)...`,
            0.2 + (state.faceIndex / 6) * 0.15,
          );
          return;
        } catch (e) {
          console.error("[VP-REFLECT] Progressive face render failed:", e);
          state.active = false; state.pacer.dispose(); probeState.capturing = false;
          archiveLifecycle.setError('Environment face capture failed', String(e));
          return;
        }
      }
      
      // All faces rendered, finalize
      if (state.faceIndex >= 6 && state.initialized) {
        try {
          const probeInstrumentation = state.probeInstrumentation;
          
          probeInstrumentation.cubeCaptureEnd = performance.now();
          probeInstrumentation.faceStats = state.faceStats;
          probeInstrumentation.shadowStats = state.shadowStats;
          
          // Generate PMREM from cubemap
          probeInstrumentation.pmremStart = performance.now();
          const pmremGenerator = pmremGeneratorRef.current ?? new THREE.PMREMGenerator(gl);
          pmremGeneratorRef.current = pmremGenerator;
          
          const pmremRenderTarget = pmremGenerator.fromCubemap(state.cubeRenderTarget!.texture);

          // Immediately dispose temporary 6-face cube render target to reclaim VRAM
          if (state.cubeRenderTarget) {
            if (cubeRenderTargetRef.current === state.cubeRenderTarget) cubeRenderTargetRef.current = null;
            state.cubeRenderTarget.dispose();
            state.cubeRenderTarget = null;
          }
          if (cubeRenderTargetRef.current) {
            cubeRenderTargetRef.current.dispose();
            cubeRenderTargetRef.current = null;
          }

          // Immediately dispose PMREMGenerator scratch buffers and sever renderer retention
          (pmremGenerator as any)._renderer = null;
          pmremGenerator.dispose();
          pmremGeneratorRef.current = null;

          // Dispose any previous PMREM render target before replacing
          if (pmremRenderTargetRef.current && pmremRenderTargetRef.current !== pmremRenderTarget) {
            pmremRenderTargetRef.current.dispose();
          }
          pmremRenderTargetRef.current = pmremRenderTarget;
          
          const envMap = pmremRenderTarget.texture;
          envTextureRef.current = envMap;
          probeInstrumentation.pmremEnd = performance.now();
          
          // Assign to scene environment immediately; ArchivePrecompileWarmup owns shader preparation.
          scene.environment = envMap;
          probeInstrumentation.finalEnvironmentReadyMs = 0;
          probeInstrumentation.totalReadinessMs = performance.now() - probeInstrumentation.totalStart;
          archiveLifecycle.reportComponentReady("environment-probe");
          
          // All face draws have already relinquished renderer state.
          state.pacer.dispose();
          
          capturedRef.current = true;
          probeState.captured = true;
          probeState.capturing = false;
          progressiveStateRef.current.active = false;
          probeInstrumentation.totalEnd = performance.now();
          
          probeInstrumentation.cubeCameraInitDurationMs = +(probeInstrumentation.cubeCameraInitEnd - probeInstrumentation.cubeCameraInitStart).toFixed(3);
          probeInstrumentation.cubeCaptureDurationMs = +(probeInstrumentation.cubeCaptureEnd - probeInstrumentation.cubeCaptureStart).toFixed(3);
          probeInstrumentation.pmremDurationMs = +(probeInstrumentation.pmremEnd - probeInstrumentation.pmremStart).toFixed(3);
          probeInstrumentation.totalDurationMs = +(probeInstrumentation.totalEnd - probeInstrumentation.totalStart).toFixed(3);
          probeInstrumentation.note = 'JS/API call durations - GPU completion times not measured (progressive)';
          
          (window as unknown as any).__archiveEnvironmentProbeInstrumentation = probeInstrumentation;
          
          console.log("[VP-REFLECT] Environment map captured and PMREM generated at position (progressive):", position);
          console.log('[ArchiveInstrumentation][EnvironmentProbe]', probeInstrumentation);
        } catch (error) {
          console.error("[VP-REFLECT] Failed to finalize progressive capture:", error);
          probeState.capturing = false;
          if (progressiveStateRef.current) progressiveStateRef.current.active = false;
          archiveLifecycle.setError('Environment PMREM conversion failed', String(error));
        }
      }
      return;
    }

    // Begin progressive capture early during the loading phase
    
    if (capturedRef.current || probeState.capturing || probeState.captured) {
      return;
    }

    // Wait for warmup shaders to be compiled so face renders never block on synchronous compilation
    if (!archiveLifecycle.isWarmupComplete()) {
      return;
    }

    // Start progressive capture
    probeState.capturing = true;
    progressiveStateRef.current = {
      active: true,
      initialized: false,
      programsReady: false,
      faceIndex: 0,
      faces: [],
      cubeCamera: null,
      cubeRenderTarget: null,
      pacer: new ArchiveProbePacer(gl.getContext()),
      reversedDepthBuffer: false,
      probeInstrumentation: {
        cubeCameraInitStart: performance.now(),
        cubeCameraInitEnd: 0,
        cubeCaptureStart: 0,
        cubeCaptureEnd: 0,
        pmremStart: 0,
        pmremEnd: 0,
        totalStart: performance.now(),
        totalEnd: 0,
        resolution: 128,
        halfFloat: true,
        progressive: true,
      },
      faceStats: [],
      shadowStats: [],
      faceStartTime: 0,
    };
  });

  return (
    <group ref={probeGroupRef} position={position}>
      {/* Invisible probe marker - no visual representation needed */}
    </group>
  );
}
