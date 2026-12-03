"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { getSharedTexture } from "@/lib/sharedTextureCache";
import { neutralWoodSample } from "../corridor/ArchiveCorridorMaterials";
import {
  ROOM_HEIGHT,
  BACK_WALL_Z,
  WINDOW_CENTER_Y,
  WINDOW_INNER_WIDTH,
  WINDOW_HEIGHT,
} from "./ArchiveRoomShared";

/* ============================================================
   WINDOW EXTERIOR BLACK SURROUND
   ============================================================ */
export function WindowExteriorBlackSurround() {
  return (
    <mesh
      position={[0, WINDOW_CENTER_Y, BACK_WALL_Z - 22.5]}
      castShadow={false}
      receiveShadow={false}
    >
      <planeGeometry args={[60, 35]} />
      <meshBasicMaterial
        color="#000000"
        fog={false}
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
    gradient.addColorStop(0.0, "rgba(15, 15, 15, 0)");
    gradient.addColorStop(0.50, "rgba(18, 18, 18, 0.08)");
    gradient.addColorStop(0.82, "rgba(21, 21, 21, 0.22)");
    gradient.addColorStop(1.0, "rgba(16, 16, 16, 0.30)");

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
        fog={false}
        transparent
        depthWrite={false}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}


const RAIN_PARTICLE_COUNT = 4500;
const BOX_SIZE = new THREE.Vector3(20.0, 16.0, 7.5);
const WIND_TILT = new THREE.Vector3(2.5, -24.5, 1.5);
const BASE_WIDTH = 0.0035;

function createPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function ArchiveRainOptimized() {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const geometry = useMemo(() => {
    const rng = createPRNG(19420815);
    const halfW = BASE_WIDTH * 0.5;
    const instGeo = new THREE.InstancedBufferGeometry();

    instGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([
          -halfW, 0, 0,
           halfW, 0, 0,
          -halfW, 1, 0,
           halfW, 1, 0,
        ]),
        3,
      ),
    );
    instGeo.setAttribute(
      "uv",
      new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2),
    );
    instGeo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1));
    instGeo.instanceCount = RAIN_PARTICLE_COUNT;

    const offsets = new Float32Array(RAIN_PARTICLE_COUNT * 3);
    const speeds = new Float32Array(RAIN_PARTICLE_COUNT);
    const scales = new Float32Array(RAIN_PARTICLE_COUNT);
    const wander = new Float32Array(RAIN_PARTICLE_COUNT * 2);

    for (let i = 0; i < RAIN_PARTICLE_COUNT; i++) {
      offsets[i * 3] = (rng() - 0.5) * BOX_SIZE.x;
      offsets[i * 3 + 1] = (rng() - 0.5) * BOX_SIZE.y;
      offsets[i * 3 + 2] = (rng() - 0.5) * BOX_SIZE.z;
      speeds[i] = 0.8 + rng() * 0.4;
      scales[i] = 0.65 + rng() * 0.45;
      wander[i * 2] = (rng() - 0.5) * 0.35;
      wander[i * 2 + 1] = (rng() - 0.5) * 0.35;
    }

    instGeo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3));
    instGeo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speeds, 1));
    instGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    instGeo.setAttribute("aWander", new THREE.InstancedBufferAttribute(wander, 2));
    // Shader motion must be included in the CPU frustum bounds.
    instGeo.boundingBox = new THREE.Box3(new THREE.Vector3(-10.5, -8.5, -8), new THREE.Vector3(10.5, 8.5, -.05));
    instGeo.boundingSphere = instGeo.boundingBox.getBoundingSphere(new THREE.Sphere());
    return instGeo;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uBoxSize: { value: BOX_SIZE },
          uWindTilt: { value: WIND_TILT },
          uStreakLength: { value: 0.24 },
          uRainColor: { value: new THREE.Color("#9b9b92") },
          uBaseAlpha: { value: 0.24 },
        },
        vertexShader: `
          attribute vec3 aOffset;
          attribute float aSpeed;
          attribute float aScale;
          attribute vec2 aWander;

          uniform float uTime;
          uniform vec3 uBoxSize;
          uniform vec3 uWindTilt;
          uniform float uStreakLength;

          varying vec2 vUv;
          varying float vDepthFade;

          void main() {
            vUv = uv;
            vec3 velocity = (uWindTilt + vec3(aWander.x, 0.0, aWander.y)) * aSpeed;
            vec3 p = aOffset + velocity * uTime;

            // Wrap each drop into a fixed volume just outside the window
            vec3 wrappedRel = mod(p + 0.5 * uBoxSize, uBoxSize) - 0.5 * uBoxSize;
            
            // Entire volume is outside the glass, in front of the distant view.
            vec3 dropCenter = wrappedRel + vec3(0.0, 0.0, -3.93);

            vec3 tangent = normalize(velocity);
            
            vec3 viewToDrop = normalize((modelMatrix * vec4(dropCenter, 1.0)).xyz - cameraPosition);
            vec3 ribbonRight = normalize(cross(tangent, viewToDrop));

            float streakLen = uStreakLength * aSpeed * aScale;
            vec3 worldVertexPos = dropCenter + ribbonRight * (position.x * aScale)
              - tangent * (position.y * streakLen);

            // Fade drops that are further away in Z to create atmospheric depth
            float boundaryFade = 1.0 - smoothstep(0.85, 1.0, abs(wrappedRel.y) / (uBoxSize.y * 0.5));
            vDepthFade = mix(0.25, 1.0, smoothstep(-7.68, -0.18, dropCenter.z)) * boundaryFade;

            gl_Position = projectionMatrix * modelViewMatrix * vec4(worldVertexPos, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uRainColor;
          uniform float uBaseAlpha;

          varying vec2 vUv;
          varying float vDepthFade;

          void main() {
            float along = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
            float across = 1.0 - smoothstep(0.18, 0.5, abs(vUv.x - 0.5));
            float alpha = uBaseAlpha * along * across * vDepthFade;
            if (alpha < 0.004) discard;

            gl_FragColor = vec4(uRainColor, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );

  useEffect(() => {
    materialRef.current = material;
    return () => {
      if (materialRef.current === material) materialRef.current = null;
      window.setTimeout(() => {
        if (materialRef.current === material) return;
        geometry.dispose();
        material.dispose();
      }, 0);
    };
  }, [geometry, material]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.getElapsedTime();
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      name="archive-window-rain"
      renderOrder={950}
    />
  );
}


export function WindowExteriorMovement() {
  // Rain outside the archive window removed per user request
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
      const bottomCondensation = Math.pow(1.0 - THREE.MathUtils.clamp(bottomDist / 120.0, 0, 1), 1.6);
      const perimeterFog = Math.pow(1.0 - THREE.MathUtils.clamp(edgeDist / 58.0, 0, 1), 1.8);
      // Enhanced corner accumulation
      const cornerFactor = Math.pow(
        (1.0 - THREE.MathUtils.clamp(edgeDistX / 70.0, 0, 1)) * 
        (1.0 - THREE.MathUtils.clamp(edgeDistY / 70.0, 0, 1)),
        1.2
      );
      const totalFog = Math.max(perimeterFog, Math.max(bottomCondensation * 0.95, cornerFactor * 1.15));

      // Fine micro-fogging roughness variation
      const fineFog = (Math.sin(x * 0.28) * Math.cos(y * 0.26) + 1.0) * 0.5;
      const roughVal = Math.round(18 + totalFog * (185 + fineFog * 35));
      rData[idx] = THREE.MathUtils.clamp(roughVal, 0, 255);
      rData[idx + 1] = THREE.MathUtils.clamp(roughVal, 0, 255);
      rData[idx + 2] = THREE.MathUtils.clamp(roughVal, 0, 255);
      // Store condensation opacity mask in Alpha channel for the glass shader!
      const fogAlpha = Math.round(THREE.MathUtils.clamp(totalFog * 180 + fineFog * 25 * totalFog, 0, 255));
      rData[idx + 3] = fogAlpha;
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

let cachedSharedWindowTemplate: THREE.Group | null = null;

function prepareDoubleHungWindowGeometry(scene: THREE.Group, useLocalSillPos: boolean): THREE.Group {
  const { normalTex, roughnessTex } = getWindowTextures();
  const root = scene.clone(true);

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.visible = true;
    child.castShadow = true;
    child.receiveShadow = true;

    if (child.name === "Object_2") {
      // Manipulate lower wooden sash down by 1.803 units so it sits flush on the bottom sill (closed window)
      const geom = child.geometry.clone();
      const posAttr = geom.attributes.position;
      const indexAttr = geom.index;
      if (posAttr && indexAttr) {
        const numVerts = posAttr.count;
        const numTris = indexAttr.count / 3;
        const adj: number[][] = Array.from({ length: numVerts }, () => []);
        for (let t = 0; t < numTris; t++) {
          const a = indexAttr.getX(t * 3);
          const b = indexAttr.getX(t * 3 + 1);
          const c = indexAttr.getX(t * 3 + 2);
          adj[a].push(b, c);
          adj[b].push(a, c);
          adj[c].push(a, b);
        }
        const visited = new Uint8Array(numVerts);
        const lowerSashVerts = new Set<number>();
        for (let v = 0; v < numVerts; v++) {
          if (visited[v]) continue;
          const comp: number[] = [];
          const q = [v];
          visited[v] = 1;
          let sumX = 0, sumY = 0, sumZ = 0;
          while (q.length > 0) {
            const curr = q.pop()!;
            comp.push(curr);
            sumX += posAttr.getX(curr);
            sumY += posAttr.getY(curr);
            sumZ += posAttr.getZ(curr);
            for (const n of adj[curr]) {
              if (!visited[n]) {
                visited[n] = 1;
                q.push(n);
              }
            }
          }
          const avgX = sumX / comp.length;
          const avgY = sumY / comp.length;
          const avgZ = sumZ / comp.length;
          if (Math.abs(avgX) < 2.3 && avgY >= 0.05 && avgY <= 0.25 && avgZ >= 2.0 && avgZ <= 5.5) {
            comp.forEach((vert) => lowerSashVerts.add(vert));
          }
        }
        for (const v of lowerSashVerts) {
          posAttr.setZ(v, posAttr.getZ(v) - 1.803);
        }
        posAttr.needsUpdate = true;
        geom.computeBoundingBox();
        geom.computeBoundingSphere();
      }
      child.geometry = geom;
    }

    if (child.name === "Object_3") {
      child.castShadow = false;
      child.receiveShadow = false;
      const geom = child.geometry.clone();
      const posAttr = geom.attributes.position;

      if (posAttr) {
        // Translate lower sash glass panes (Y > 0.05) down by 1.803 units into closed position
        for (let v = 0; v < posAttr.count; v++) {
          if (posAttr.getY(v) > 0.05) {
            posAttr.setZ(v, posAttr.getZ(v) - 1.803);
          }
        }
        posAttr.needsUpdate = true;
        geom.computeBoundingBox();
        geom.computeBoundingSphere();
      }

      child.geometry = geom;

      const glassMat = new THREE.MeshPhysicalMaterial({
        name: "archive-carrel-aged-clear-glass",
        color: new THREE.Color("#eef2ee"),
        transparent: true,
        opacity: 0.055,
        roughness: 0.06,
        metalness: 0.0,
        normalMap: normalTex || null,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: roughnessTex || null,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        ior: 1.5,
        specularIntensity: 1.0,
        envMapIntensity: 1.7,
        userData: { archiveGlass: true },
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      glassMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          #ifdef USE_ROUGHNESSMAP
          vec2 paneUv = vRoughnessMapUv;
          float edgeDistance = min(min(paneUv.x, 1.0 - paneUv.x), min(paneUv.y, 1.0 - paneUv.y));
          float edgeCondensationMask = 1.0 - smoothstep(0.0, 0.085, edgeDistance);
          vec3 mistColor = vec3(0.30, 0.28, 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb, mistColor, edgeCondensationMask * 0.16);
          diffuseColor.a = clamp(diffuseColor.a + edgeCondensationMask * 0.10, 0.0, 1.0);
          #endif`
        );
      };
      glassMat.customProgramCacheKey = () => "archive-window-aged-clear-glass-v4";

      child.material = glassMat;
    } else {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const upgraded = mats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const frameMat = m.clone();
          frameMat.color.set(frameMat.map ? "#ffffff" : "#423026");
          frameMat.roughness = 0.78;
          frameMat.metalness = 0.02;
          const prevCompile = frameMat.onBeforeCompile;
          frameMat.onBeforeCompile = (shader, renderer) => {
            prevCompile?.(shader, renderer);
            if (useLocalSillPos) {
              shader.vertexShader = shader.vertexShader.replace(
                "#include <common>",
                `#include <common>
                varying float vFrameSillZ;`
              );
              shader.vertexShader = shader.vertexShader.replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                vFrameSillZ = position.z;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <common>",
                `#include <common>
                varying float vFrameSillZ;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <color_fragment>",
                `#include <color_fragment>
                {
                  ${neutralWoodSample("diffuseColor", "#423026", 0.20, 0.58, 0.12)}
                  float sillZone = smoothstep(1.25, 0.25, vFrameSillZ);
                  vec3 waterStain = diffuseColor.rgb * vec3(0.58, 0.50, 0.42);
                  diffuseColor.rgb = mix(diffuseColor.rgb, waterStain, sillZone * 0.65);
                }`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                {
                  float sillZone = smoothstep(1.25, 0.25, vFrameSillZ);
                  roughnessFactor = mix(roughnessFactor, 0.94, sillZone * 0.85);
                }`
              );
            } else {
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
                  ${neutralWoodSample("diffuseColor", "#423026", 0.20, 0.58, 0.12)}
                  float sillZone = smoothstep(1.45, 1.12, vFrameWorldPos.y);
                  vec3 waterStain = diffuseColor.rgb * vec3(0.58, 0.50, 0.42);
                  diffuseColor.rgb = mix(diffuseColor.rgb, waterStain, sillZone * 0.65);
                }`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                {
                  float sillZone = smoothstep(1.45, 1.12, vFrameWorldPos.y);
                  roughnessFactor = mix(roughnessFactor, 0.94, sillZone * 0.85);
                }`
              );
            }
            shader.fragmentShader = shader.fragmentShader.replace(
              "material.roughness += geometryRoughness;",
              `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
              vec3 dNdx = dFdx( normal );
              vec3 dNdy = dFdy( normal );
              geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.22 ) );
              #endif
              material.roughness += geometryRoughness;`
            );
          };
          frameMat.customProgramCacheKey = () =>
            useLocalSillPos ? "window-sill-rot-walnut-v3-local-aa" : "window-sill-rot-walnut-v3-spec-aa";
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
}

export function ArchiveDoubleHungWindow({
  position = [0, 0, 0],
  rotationY = Math.PI,
  width = WINDOW_INNER_WIDTH,
  height = WINDOW_HEIGHT,
  depthScale = 1,
}: {
  position?: readonly [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  depthScale?: number;
}) {
  const { scene } = useGLTF("/objects/archive/wooden_double_hung_window.glb");

  const object = useMemo(() => {
    if (!cachedSharedWindowTemplate) {
      cachedSharedWindowTemplate = prepareDoubleHungWindowGeometry(scene, true);
    }
    return cachedSharedWindowTemplate.clone(true);
  }, [scene]);

  return (
    <group
      position={[position[0], position[1], position[2]]}
      rotation={[0, rotationY, 0]}
      scale={[width / WINDOW_INNER_WIDTH, height / WINDOW_HEIGHT, depthScale]}
    >
      <primitive object={object} />
    </group>
  );
}

/* ============================================================
   HISTORIC WOODEN DOUBLE HUNG WINDOW ASSET
   ============================================================ */
export function WindowAsset() {
  const { scene } = useGLTF("/objects/archive/wooden_double_hung_window.glb");

  const object = useMemo(() => prepareDoubleHungWindowGeometry(scene, false), [scene]);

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
