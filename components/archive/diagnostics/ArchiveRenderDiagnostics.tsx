"use client";

import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { archiveLifecycle } from "../room/ArchiveLifecycleStore";
import { getArchivePerfSnapshot } from "./ArchivePerfCollector";

/**
 * Development-only render capture on F9.
 *
 * This is deliberately passive: it reads the telemetry the renderer already
 * publishes (perf frame, lifecycle, culling decisions, local-shadow layout) and
 * never wraps, replaces or re-enters the render path. Renderer instrumentation
 * belongs to the proven integration in ArchivePerfCollector /
 * ArchiveInitialRenderGate; a second observer between the composer and the
 * driver was measurable on its own and could abort a frame mid-submission.
 *
 * F10 remains the steady-state recorder, which samples the same published
 * values from addAfterEffect and downloads a JSON report.
 */

const ENABLED = process.env.NODE_ENV !== "production";
const EVENT_LIMIT = 64;

type AnyRecord = Record<string, unknown>;

interface CaptureEvent {
  t: number;
  kind: string;
}

interface ComposerTargetLike {
  width?: number;
  height?: number;
  samples?: number;
  texture?: THREE.Texture;
  depthBuffer?: boolean;
  stencilBuffer?: boolean;
}

interface ComposerLike {
  passes: Array<{ name?: string; enabled: boolean; constructor: { name: string }; renderTarget?: ComposerTargetLike; renderTarget1?: ComposerTargetLike; renderTarget2?: ComposerTargetLike }>;
  renderTarget1?: ComposerTargetLike;
  renderTarget2?: ComposerTargetLike;
}

function getThreeTextureCacheKey(t: THREE.Texture): string {
  const tex = t as THREE.Texture & { wrapR?: number; internalFormat?: string | null };
  return [
    tex.wrapS,
    tex.wrapT,
    tex.wrapR || 0,
    tex.magFilter,
    tex.minFilter,
    tex.anisotropy,
    tex.internalFormat ?? "",
    tex.format,
    tex.type,
    tex.generateMipmaps,
    tex.premultiplyAlpha,
    tex.flipY,
    tex.unpackAlignment,
    tex.colorSpace,
  ].join(",");
}

function estimateArchiveGpuMemory(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const seenGeos = new Set<string>();
  const seenSources = new Set<string>();
  const seenWebGLTextures = new Set<string>();
  const seenTextures = new Set<string>();
  const seenTargets = new Set<object>();
  let attributeBytes = 0;
  let indexBytes = 0;
  let instanceBufferBytes = 0;
  let textureBytes = 0;
  let mipmapBytes = 0;
  let envMapBytes = 0;
  let shadowMapBytes = 0;
  let renderTargetBytes = 0;

  const computeTextureBreakdown = (t: THREE.Texture) => {
    const img = t.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number } | undefined;
    const w = img?.width || img?.videoWidth || 0;
    const h = img?.height || img?.videoHeight || 0;
    if (w <= 0 || h <= 0) return { base: 0, mip: 0 };
    const bpp = t.type === THREE.HalfFloatType ? 8 : t.type === THREE.FloatType ? 16 : 4;
    const base = w * h * bpp;
    const mip = t.generateMipmaps ? Math.round(base * 0.333) : 0;
    return { base, mip };
  };

  const trackTexture = (tex: unknown, isEnv = false) => {
    const t = tex as THREE.Texture | null | undefined;
    if (!t || !t.isTexture) return;
    seenTextures.add(t.uuid);
    const sourceKey = t.source?.uuid ?? t.uuid;
    seenSources.add(sourceKey);
    const webglKey = `${sourceKey}|${getThreeTextureCacheKey(t)}`;
    if (seenWebGLTextures.has(webglKey)) return;
    seenWebGLTextures.add(webglKey);
    const { base, mip } = computeTextureBreakdown(t);
    if (isEnv) {
      envMapBytes += base + mip;
    } else {
      textureBytes += base;
      mipmapBytes += mip;
    }
  };

  const trackRenderTarget = (rt: ComposerTargetLike | null | undefined) => {
    if (!rt || seenTargets.has(rt)) return;
    seenTargets.add(rt);
    const w = rt.width || 0;
    const h = rt.height || 0;
    if (w <= 0 || h <= 0) return;
    const samples = Math.max(1, rt.samples ?? 1);
    const texType = rt.texture?.type;
    const colorBpp = texType === THREE.HalfFloatType ? 8 : texType === THREE.FloatType ? 16 : 4;
    const depthBpp = rt.depthBuffer !== false ? 4 : 0;
    renderTargetBytes += w * h * (colorBpp + depthBpp) * samples;
  };

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !seenGeos.has(mesh.geometry.uuid)) {
      seenGeos.add(mesh.geometry.uuid);
      const attrs = mesh.geometry.attributes;
      for (const key in attrs) {
        const attr = attrs[key];
        const bytes = attr?.array?.byteLength ?? 0;
        if (!bytes) continue;
        if ((attr as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) {
          instanceBufferBytes += bytes;
        } else {
          attributeBytes += bytes;
        }
      }
      if (mesh.geometry.index?.array?.byteLength) {
        indexBytes += mesh.geometry.index.array.byteLength;
      }
    }
    const inst = obj as THREE.InstancedMesh;
    if (inst.isInstancedMesh && inst.instanceMatrix?.array?.byteLength) {
      instanceBufferBytes += inst.instanceMatrix.array.byteLength;
    }
    const batched = obj as THREE.BatchedMesh & { _matricesTexture?: THREE.DataTexture };
    if (batched.isBatchedMesh && batched._matricesTexture?.image) {
      const img = batched._matricesTexture.image as { width?: number; height?: number; data?: ArrayBufferView };
      instanceBufferBytes += img.data?.byteLength ?? ((img.width ?? 0) * (img.height ?? 0) * 16);
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as unknown as Record<string, unknown>;
        for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "bumpMap", "alphaMap", "displacementMap"]) {
          trackTexture(std[key], false);
        }
        trackTexture(std.envMap, true);
      }
    }
    const light = obj as THREE.Light & { shadow?: THREE.LightShadow; isPointLight?: boolean };
    if (light.isLight && light.castShadow && light.shadow?.map) {
      const { width, height } = light.shadow.map;
      shadowMapBytes += width * height * 4 * (light.isPointLight ? 6 : 1);
    }
  });

  if (scene.environment) trackTexture(scene.environment, true);

  const composer = (window as unknown as { __archiveEffectComposer?: ComposerLike }).__archiveEffectComposer;
  if (composer) {
    trackRenderTarget(composer.renderTarget1);
    trackRenderTarget(composer.renderTarget2);
    for (const pass of composer.passes) {
      trackRenderTarget(pass.renderTarget);
      trackRenderTarget(pass.renderTarget1);
      trackRenderTarget(pass.renderTarget2);
    }
  }
  const drawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  const framebufferBytes = drawSize.x * drawSize.y * 8; // default RGBA8 color + D24S8 depth/stencil

  const glCtx = renderer.getContext();
  const debugInfo = glCtx.getExtension("WEBGL_debug_renderer_info");
  const gpuRenderer = debugInfo ? String(glCtx.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "") : null;
  const perfMem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;

  const geometryBytes = attributeBytes + indexBytes + instanceBufferBytes;
  const totalTexBytes = textureBytes + mipmapBytes;
  const totalEstimatedBytes = geometryBytes + totalTexBytes + envMapBytes + shadowMapBytes + renderTargetBytes + framebufferBytes;
  const toMb = (b: number) => +(b / (1024 * 1024)).toFixed(2);
  return {
    uniqueGeometries: seenGeos.size,
    uniqueTextures: seenTextures.size,
    uniqueTextureSources: seenSources.size,
    uniqueWebGLTextures: seenWebGLTextures.size,
    geometryMb: toMb(geometryBytes),
    attributeMb: toMb(attributeBytes),
    indexMb: toMb(indexBytes),
    instanceBufferMb: toMb(instanceBufferBytes),
    textureMb: toMb(totalTexBytes),
    textureBaseMb: toMb(textureBytes),
    mipmapMb: toMb(mipmapBytes),
    envMapMb: toMb(envMapBytes),
    shadowMapMb: toMb(shadowMapBytes),
    renderTargetMb: toMb(renderTargetBytes),
    framebufferMb: toMb(framebufferBytes),
    totalEstimatedMb: toMb(totalEstimatedBytes),
    measuredHardwareVramMb: null as number | null,
    hardwareVramNote: "Estimated from scene/renderer resources; WebGL2 does not expose hardware VRAM counters.",
    gpuRenderer,
    jsHeapMb: perfMem?.usedJSHeapSize ? toMb(perfMem.usedJSHeapSize) : null,
  };
}

function composerSummary(): AnyRecord[] | null {
  const composer = (window as unknown as { __archiveEffectComposer?: ComposerLike }).__archiveEffectComposer;
  if (!composer) return null;
  return composer.passes.map((pass, index) => ({
    index,
    name: pass.name || pass.constructor?.name || "Pass",
    enabled: pass.enabled,
  }));
}

export default function ArchiveRenderDiagnostics() {
  const { gl, scene, camera } = useThree();

  useLayoutEffect(() => {
    if (!ENABLED) return;
    const renderer = gl as THREE.WebGLRenderer;
    const context = renderer.getContext();
    const origin = performance.now();
    const events: CaptureEvent[] = [];
    const pushEvent = (kind: string) => {
      events.push({ t: +(performance.now() - origin).toFixed(2), kind });
      if (events.length > EVENT_LIMIT) events.shift();
    };

    const capture = () => {
      const perf = getArchivePerfSnapshot();
      const lifecycle = archiveLifecycle.getSnapshot();
      const visibility = (window as unknown as { __archiveVisibilityState?: AnyRecord }).__archiveVisibilityState ?? null;
      const shadows = (window as unknown as { __archiveLocalShadowStats?: AnyRecord }).__archiveLocalShadowStats ?? null;
      const payload = {
        capturedAt: new Date().toISOString(),
        perf,
        lifecycle,
        visibility,
        shadows,
        passes: composerSummary(),
        events: events.slice(),
        renderer: {
          autoClear: renderer.autoClear,
          autoResetInfo: renderer.info.autoReset,
          pixelRatio: renderer.getPixelRatio(),
          size: renderer.getSize(new THREE.Vector2()),
          bufferSize: renderer.getDrawingBufferSize(new THREE.Vector2()),
          contextLost: context.isContextLost(),
          toneMapping: renderer.toneMapping,
          toneMappingExposure: renderer.toneMappingExposure,
          programs: renderer.info.programs?.length ?? 0,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          gpuMemory: estimateArchiveGpuMemory(scene, renderer),
        },
        scene: {
          environment: Boolean(scene.environment),
          fog: Boolean(scene.fog),
          children: scene.children.length,
        },
        camera: {
          position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
          fov: (camera as THREE.PerspectiveCamera).fov ?? null,
          near: (camera as THREE.PerspectiveCamera).near ?? null,
          far: (camera as THREE.PerspectiveCamera).far ?? null,
        },
      };
      (window as unknown as { __archiveRenderDiagCapture?: unknown }).__archiveRenderDiagCapture = payload;
      console.warn(
        `[ArchiveDiag] ${perf.drawCalls} calls / ${perf.triangles} tris · ${perf.programs} programs · ${perf.fps.toFixed(1)} fps · stage ${lifecycle.stage}`,
        "Full record: copy(JSON.stringify(window.__archiveRenderDiagCapture))",
      );
      return payload;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "F9" && !event.repeat) {
        event.preventDefault();
        capture();
        return;
      }
      if (["KeyM", "KeyF", "KeyJ", "KeyI", "Escape"].includes(event.code)) {
        pushEvent(`key:${event.code}`);
      }
    };
    const onVisibility = () => pushEvent(`visibility:${document.visibilityState}`);
    const onPointerLock = () => pushEvent(document.pointerLockElement ? "pointerlock:on" : "pointerlock:off");
    const onContextLost = (event: Event) => {
      event.preventDefault();
      pushEvent("webglcontextlost");
    };
    const onContextRestored = () => pushEvent("webglcontextrestored");

    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerlockchange", onPointerLock);
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

    (window as unknown as { __archiveRenderDiag?: unknown }).__archiveRenderDiag = {
      capture,
      events,
      toJSON: () => JSON.stringify(capture(), null, 2),
    };

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerlockchange", onPointerLock);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost, false);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored, false);
      delete (window as unknown as { __archiveRenderDiag?: unknown }).__archiveRenderDiag;
    };
  }, [gl, scene, camera]);

  return null;
}
