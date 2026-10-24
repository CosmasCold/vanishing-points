"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import {
  ROOM_HEIGHT,
  BACK_WALL_Z,
  WINDOW_CENTER_Y,
  WINDOW_HEIGHT,
} from "./ArchiveRoomShared";

/* ============================================================
   WINDOW EXTERIOR BLACK SURROUND
   ============================================================ */
export function WindowExteriorBlackSurround() {
  return (
    <mesh
      position={[0, WINDOW_CENTER_Y, BACK_WALL_Z - 3.2]}
      castShadow={false}
      receiveShadow={false}
    >
      <planeGeometry args={[18, 12]} />
      <meshBasicMaterial
        color="#020305"
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/* ============================================================
   MULTI-LAYERED PARALLAX WINDOW BACKDROP
   ============================================================ */
export function WindowBackdrop({ deskLampOn = false }: { deskLampOn?: boolean }) {
  const midTexture = useMemo(() => {
    return getSharedTexture("/images/window-view.png", {
      colorSpace: THREE.SRGBColorSpace,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      maxDimension: 1024,
    });
  }, []);

  const farTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Atmospheric night sky gradient with cold slate overcast horizon
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
    skyGrad.addColorStop(0.0, "#0e1622");
    skyGrad.addColorStop(0.45, "#182636");
    skyGrad.addColorStop(0.72, "#203042");
    skyGrad.addColorStop(1.0, "#162230");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle distant roofline silhouettes across the deep background
    ctx.fillStyle = "rgba(14, 20, 28, 0.80)";
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.lineTo(80, 310);
    ctx.lineTo(120, 290);
    ctx.lineTo(170, 290);
    ctx.lineTo(210, 325);
    ctx.lineTo(260, 310);
    ctx.lineTo(310, 275);
    ctx.lineTo(350, 275);
    ctx.lineTo(390, 320);
    ctx.lineTo(440, 305);
    ctx.lineTo(480, 295);
    ctx.lineTo(512, 315);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    // Sparse distant institutional warm amber window pin-pricks in silhouettes
    const seedRandom = (seed: number) => {
      const s = Math.sin(seed++) * 10000;
      return s - Math.floor(s);
    };

    let rnd = 42;
    ctx.fillStyle = "rgba(235, 175, 95, 0.45)";
    for (let i = 0; i < 34; i++) {
      const wx = 30 + seedRandom(rnd++) * 450;
      const wy = 330 + seedRandom(rnd++) * 140;
      ctx.fillRect(wx, wy, 2.5, 3.5);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, []);

  const nearTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Atmospheric coastal fog veil
    const veilGrad = ctx.createLinearGradient(0, 0, 0, 512);
    veilGrad.addColorStop(0.0, "rgba(12, 18, 25, 0.0)");
    veilGrad.addColorStop(0.35, "rgba(14, 20, 30, 0.08)");
    veilGrad.addColorStop(0.65, "rgba(18, 26, 38, 0.22)");
    veilGrad.addColorStop(1.0, "rgba(22, 32, 45, 0.40)");
    ctx.fillStyle = veilGrad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, []);

  const rainStreakTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.clearRect(0, 0, 256, 512);
    const seedRandom = (seed: number) => {
      const s = Math.sin(seed++) * 10000;
      return s - Math.floor(s);
    };

    let rnd = 77;
    for (let i = 0; i < 160; i++) {
      const rx = seedRandom(rnd++) * 256;
      const ry = seedRandom(rnd++) * 512;
      const len = 18 + seedRandom(rnd++) * 28;
      const alpha = 0.08 + seedRandom(rnd++) * 0.16;

      ctx.strokeStyle = `rgba(185, 205, 225, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      // Slight atmospheric wind slant to match Pacific Northwest drizzle
      ctx.lineTo(rx - 2.5, ry + len);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }, []);

  const midMaterial = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      map: midTexture,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  }, [midTexture]);

  return (
    <group name="archive-window-backdrop-assembly">
      {/* 1. Deep background sky & city silhouette layer */}
      {farTexture && (
        <mesh
          position={[0, WINDOW_CENTER_Y + 0.15, BACK_WALL_Z - 2.8]}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[14, 8.5]} />
          <meshBasicMaterial
            map={farTexture}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* 2. Midground hero building photogrammetry layer */}
      <mesh
        position={[0, WINDOW_CENTER_Y - 0.05, BACK_WALL_Z - 1.95]}
        material={midMaterial}
        castShadow={false}
        receiveShadow={false}
      >
        <planeGeometry args={[7.2, 4.3]} />
      </mesh>

      {/* 3. Soft foreground atmospheric depth veil */}
      {nearTexture && (
        <mesh
          position={[0, WINDOW_CENTER_Y - 0.10, BACK_WALL_Z - 1.25]}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[5.8, 3.6]} />
          <meshBasicMaterial
            map={nearTexture}
            transparent
            opacity={0.35}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* 4. Exterior vertical rain precipitation streaks */}
      {rainStreakTexture && (
        <mesh
          position={[0, WINDOW_CENTER_Y, BACK_WALL_Z - 0.65]}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[4.2, 3.2]} />
          <meshBasicMaterial
            map={rainStreakTexture}
            transparent
            opacity={0.28}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

/* ============================================================
   WINDOW EXTERIOR BOTTOM FOG
   ============================================================ */
export function WindowExteriorBottomFog() {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0.0, "rgba(14, 20, 28, 0)");
    gradient.addColorStop(0.50, "rgba(16, 22, 32, 0.08)");
    gradient.addColorStop(0.82, "rgba(18, 25, 36, 0.22)");
    gradient.addColorStop(1.0, "rgba(14, 20, 30, 0.35)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, []);

  if (!texture) return null;

  return (
    <mesh
      position={[0, WINDOW_CENTER_Y - 0.95, BACK_WALL_Z - 1.48]}
      castShadow={false}
      receiveShadow={false}
    >
      <planeGeometry args={[6.5, 2.2]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

export function WindowExteriorMovement() {
  return null;
}

/* ============================================================
   VINTAGE DRAWN GLASS NORMAL & CONDENSATION TEXTURES
   ============================================================ */
let cachedWindowTextures: {
  normalTex: THREE.CanvasTexture | null;
  roughnessTex: THREE.CanvasTexture | null;
} | null = null;

function getWindowTextures() {
  if (typeof document === "undefined") {
    return { normalTex: null, roughnessTex: null };
  }
  if (cachedWindowTextures) {
    return cachedWindowTextures;
  }
  const size = 512;

  const normCanvas = document.createElement("canvas");
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext("2d");

  if (!normCtx || !roughCtx) {
    cachedWindowTextures = { normalTex: null, roughnessTex: null };
    return cachedWindowTextures;
  }

  const normImgData = normCtx.createImageData(size, size);
  const roughImgData = roughCtx.createImageData(size, size);
  const nData = normImgData.data;
  const rData = roughImgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      const waveX = Math.sin(x * 0.045) * 5.0 + Math.cos(y * 0.032) * 3.5;
      const waveY = Math.cos(y * 0.040) * 4.5 + Math.sin(x * 0.028) * 3.0;

      const nx = THREE.MathUtils.clamp(128 + Math.round(waveX), 0, 255);
      const ny = THREE.MathUtils.clamp(128 + Math.round(waveY), 0, 255);

      nData[idx] = nx;
      nData[idx + 1] = ny;
      nData[idx + 2] = 255;
      nData[idx + 3] = 255;

      const edgeDistX = Math.min(x, size - 1 - x);
      const edgeDistY = Math.min(y, size - 1 - y);
      const edgeDist = Math.min(edgeDistX, edgeDistY);

      const bottomDist = size - 1 - y;
      const bottomCondensation = Math.pow(1.0 - THREE.MathUtils.clamp(bottomDist / 85.0, 0, 1), 1.5);
      const perimeterFog = Math.pow(1.0 - THREE.MathUtils.clamp(edgeDist / 38.0, 0, 1), 2.0);
      const totalFog = Math.max(perimeterFog, bottomCondensation * 0.92);

      const roughVal = Math.round(20 + totalFog * 155);
      rData[idx] = roughVal;
      rData[idx + 1] = roughVal;
      rData[idx + 2] = roughVal;
      rData[idx + 3] = 255;
    }
  }

  const seedRandom = (seed: number) => {
    const s = Math.sin(seed++) * 10000;
    return s - Math.floor(s);
  };

  let rnd = 101;
  for (let i = 0; i < 220; i++) {
    const dropX = Math.floor(seedRandom(rnd++) * size);
    const dropY = Math.floor(seedRandom(rnd++) * size);
    const radius = 1.4 + seedRandom(rnd++) * 2.0;
    const iRadius = Math.ceil(radius);

    for (let dy = -iRadius; dy <= iRadius; dy++) {
      for (let dx = -iRadius; dx <= iRadius; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 <= radius * radius) {
          const px = dropX + dx;
          const py = dropY + dy;
          if (px >= 0 && px < size && py >= 0 && py < size) {
            const idx = (py * size + px) * 4;
            const dist = Math.sqrt(d2);
            const falloff = 1.0 - dist / radius;

            const dnx = 128 + Math.round((dx / radius) * 65 * falloff);
            const dny = 128 + Math.round((dy / radius) * 65 * falloff);

            nData[idx] = THREE.MathUtils.clamp(dnx, 0, 255);
            nData[idx + 1] = THREE.MathUtils.clamp(dny, 0, 255);
            nData[idx + 2] = 240;
            rData[idx] = 28;
            rData[idx + 1] = 28;
            rData[idx + 2] = 28;
          }
        }
      }
    }
  }

  for (let i = 0; i < 480; i++) {
    const dropX = Math.floor(seedRandom(rnd++) * size);
    const dropY = size - 1 - Math.floor(Math.pow(seedRandom(rnd++), 2.2) * 80);
    const rx = 1.1 + seedRandom(rnd++) * 1.5;
    const ry = rx * (1.2 + seedRandom(rnd++) * 1.8);
    const iRx = Math.ceil(rx);
    const iRy = Math.ceil(ry);

    for (let dy = -iRy; dy <= iRy; dy++) {
      for (let dx = -iRx; dx <= iRx; dx++) {
        const d2 = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d2 <= 1.0) {
          const px = dropX + dx;
          const py = dropY + dy;
          if (px >= 0 && px < size && py >= 0 && py < size) {
            const idx = (py * size + px) * 4;
            const dist = Math.sqrt(d2);
            const falloff = 1.0 - dist;

            const dnx = 128 + Math.round((dx / rx) * 70 * falloff);
            const dny = 128 + Math.round((dy / ry) * 70 * falloff);

            nData[idx] = THREE.MathUtils.clamp(dnx, 0, 255);
            nData[idx + 1] = THREE.MathUtils.clamp(dny, 0, 255);
            nData[idx + 2] = 230;
            rData[idx] = 24;
            rData[idx + 1] = 24;
            rData[idx + 2] = 24;
          }
        }
      }
    }
  }

  normCtx.putImageData(normImgData, 0, 0);
  roughCtx.putImageData(roughImgData, 0, 0);

  const normalTex = new THREE.CanvasTexture(normCanvas);
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(1 / 0.372, 1 / 0.237);

  const roughnessTex = new THREE.CanvasTexture(roughCanvas);
  roughnessTex.wrapS = THREE.RepeatWrapping;
  roughnessTex.wrapT = THREE.RepeatWrapping;
  roughnessTex.repeat.set(1 / 0.372, 1 / 0.237);

  cachedWindowTextures = { normalTex, roughnessTex };
  return cachedWindowTextures;
}

/* ============================================================
   HISTORIC WOODEN DOUBLE HUNG WINDOW ASSET
   ============================================================ */
export function WindowAsset() {
  const { scene } = useGLTF("/objects/archive/wooden_double_hung_window.glb");

  const object = useMemo(() => {
    const { normalTex, roughnessTex } = getWindowTextures();
    const root = scene.clone(true);

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.visible = true;
      child.castShadow = true;
      child.receiveShadow = true;

      if (child.name === "Object_3") {
        child.castShadow = false;
        child.receiveShadow = false;
        const geom = child.geometry.clone();
        const posAttr = geom.attributes.position;
        const indexAttr = geom.index;

        if (posAttr && indexAttr) {
          const newIndices: number[] = [];
          for (let i = 0; i < indexAttr.count; i += 3) {
            const i0 = indexAttr.getX(i);
            const z0 = posAttr.getZ(i0);
            const quadIndex = Math.floor(i / 6);
            const isOpenLeafLowerPane =
              quadIndex === 10 ||
              quadIndex === 11 ||
              quadIndex === 14 ||
              quadIndex === 15;

            if (isOpenLeafLowerPane || z0 >= 3.7) {
              newIndices.push(
                indexAttr.getX(i),
                indexAttr.getX(i + 1),
                indexAttr.getX(i + 2),
              );
            }
          }
          geom.setIndex(newIndices);
        }

        child.geometry = geom;

        // Vintage architectural glass with optical waviness, micro-droplets, and edge condensation
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#eaf2f5"),
          transparent: true,
          opacity: 0.16,
          roughness: 0.06,
          metalness: 0.0,
          normalMap: normalTex || null,
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughnessMap: roughnessTex || null,
          clearcoat: 0.85,
          clearcoatRoughness: 0.04,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
      } else {
        // Wooden window frame and bottom sill: localized rot, water staining, and peeling finish
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const upgraded = mats.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const frameMat = m.clone();
            frameMat.roughness = 0.78;
            frameMat.metalness = 0.02;
            const prevCompile = frameMat.onBeforeCompile;
            frameMat.onBeforeCompile = (shader, renderer) => {
              prevCompile?.(shader, renderer);
              shader.vertexShader = shader.vertexShader.replace(
                "#include <common>",
                `#include <common>
                varying vec3 vFrameWorldPos;`
              );
              shader.vertexShader = shader.vertexShader.replace(
                "#include <worldpos_vertex>",
                `#include <worldpos_vertex>
                vFrameWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <common>",
                `#include <common>
                varying vec3 vFrameWorldPos;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <color_fragment>",
                `#include <color_fragment>
                {
                  float sillZone = smoothstep(1.45, 1.12, vFrameWorldPos.y);
                  vec3 waterStain = diffuseColor.rgb * vec3(0.58, 0.50, 0.42);
                  diffuseColor.rgb = mix(diffuseColor.rgb, waterStain, sillZone * 0.65);
                }
                `
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                {
                  float sillZone = smoothstep(1.45, 1.12, vFrameWorldPos.y);
                  roughnessFactor = mix(roughnessFactor, 0.94, sillZone * 0.85);
                }
                `
              );
            };
            frameMat.customProgramCacheKey = () => "window-sill-rot-v1";
            return frameMat;
          }
          return m;
        });
        child.material = Array.isArray(child.material) ? upgraded : upgraded[0];
      }
    });

    root.scale.setScalar(WINDOW_HEIGHT / 6.93259106);
    root.position.y = -((0.013801 * WINDOW_HEIGHT) / 6.93259106);
    root.updateMatrixWorld(true);
    return root;
  }, [scene]);

  return (
    <group
      position={[0, ROOM_HEIGHT / 2 - WINDOW_HEIGHT / 2, BACK_WALL_Z + 0.105]}
      rotation={[0, Math.PI, 0]}
    >
      <primitive object={object} />
    </group>
  );
}

useGLTF.preload("/objects/archive/wooden_double_hung_window.glb");

/* ============================================================
   ARCHIVE WINDOW ASSEMBLY ORCHESTRATOR
   ============================================================ */
export default function ArchiveWindowAssembly({ deskLampOn = false }: { deskLampOn?: boolean }) {
  return (
    <group name="archive-window-assembly">
      <WindowExteriorBlackSurround />
      <WindowBackdrop deskLampOn={deskLampOn} />
      <WindowExteriorBottomFog />
      <WindowExteriorMovement />
      <WindowAsset />
    </group>
  );
}

