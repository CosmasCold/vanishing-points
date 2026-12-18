// components/boot/RainLayer.tsx
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

type RainLayerProps = {
  className?: string;
  exiting?: boolean;
  onReady?: () => void;
  "aria-hidden"?: boolean | "true" | "false";
};

function drawTitleCanvas(canvas: HTMLCanvasElement, cssW: number, cssH: number, dpr: number) {
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.scale(dpr, dpr);

  const leftPad = Math.max(32, Math.min(96, cssW * 0.065));
  const baseY = Math.max(150, Math.min(cssH * 0.44, cssH - 320));
  const size1 = Math.max(54, Math.min(118, cssW * 0.078));
  const size2 = Math.max(44, Math.min(96, cssW * 0.063));

  // Eyebrow micro-label
  ctx.font = `400 10px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillStyle = "rgba(218, 174, 92, 0.92)";
  drawTrackedText(ctx, "MERIDIAN TRUST · ARCHIVAL FIELD SURVEY", leftPad, baseY - size1 * 0.98, 3.4);

  // Subtle converging perspective sightlines behind the title
  const focalX = leftPad + Math.min(cssW * 0.16, 210);
  const focalY = baseY + 14;
  ctx.strokeStyle = "rgba(234, 228, 215, 0.14)";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(leftPad - 12, focalY - 14);
  ctx.lineTo(focalX, focalY);
  ctx.lineTo(leftPad + Math.min(cssW * 0.48, 560), focalY - 18);
  ctx.moveTo(leftPad - 12, focalY + 14);
  ctx.lineTo(focalX, focalY);
  ctx.lineTo(leftPad + Math.min(cssW * 0.48, 560), focalY + 18);
  ctx.stroke();

  // Primary word: VANISHING
  const grad1 = ctx.createLinearGradient(0, baseY - size1, 0, baseY);
  grad1.addColorStop(0, "#fdf9ef");
  grad1.addColorStop(0.55, "#ede5d2");
  grad1.addColorStop(1, "#c4baa4");
  ctx.font = `300 ${size1}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillStyle = grad1;
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawTrackedText(ctx, "VANISHING", leftPad, baseY - 6, size1 * 0.11);

  // Brass meridian axis + vanishing point reticle
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const lineGradL = ctx.createLinearGradient(leftPad, 0, focalX - 10, 0);
  lineGradL.addColorStop(0, "rgba(201, 154, 69, 0.08)");
  lineGradL.addColorStop(1, "rgba(232, 188, 104, 0.92)");
  ctx.strokeStyle = lineGradL;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftPad, focalY);
  ctx.lineTo(focalX - 10, focalY);
  ctx.stroke();

  const lineGradR = ctx.createLinearGradient(focalX + 10, 0, leftPad + Math.min(cssW * 0.46, 540), 0);
  lineGradR.addColorStop(0, "rgba(232, 188, 104, 0.92)");
  lineGradR.addColorStop(0.7, "rgba(201, 154, 69, 0.22)");
  lineGradR.addColorStop(1, "rgba(201, 154, 69, 0)");
  ctx.strokeStyle = lineGradR;
  ctx.beginPath();
  ctx.moveTo(focalX + 10, focalY);
  ctx.lineTo(leftPad + Math.min(cssW * 0.46, 540), focalY);
  ctx.stroke();

  // Reticle rings + focal brass point
  ctx.strokeStyle = "rgba(223, 180, 98, 0.55)";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(focalX, focalY, 9.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#f2cb7e";
  ctx.beginPath();
  ctx.arc(focalX, focalY, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Secondary word: POINTS
  const grad2 = ctx.createLinearGradient(0, focalY + 12, 0, focalY + size2 + 12);
  grad2.addColorStop(0, "#f2ead9");
  grad2.addColorStop(1, "#b8ae99");
  ctx.font = `italic 300 ${size2}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillStyle = grad2;
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  drawTrackedText(ctx, "POINTS", leftPad + Math.min(cssW * 0.055, 84), focalY + size2 * 0.92, size2 * 0.28);

  ctx.restore();
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
) {
  let cursor = x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + tracking;
  }
}

export default function RainLayer({
  className = "",
  exiting = false,
  onReady,
  "aria-hidden": ariaHidden = true,
}: RainLayerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const exitingRef = useRef(exiting);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    exitingRef.current = exiting;
  }, [exiting]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let notifiedReady = false;
    const notifyReady = () => {
      if (notifiedReady) return;
      notifiedReady = true;
      onReadyRef.current?.();
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      notifyReady();
      return;
    }

    const safetyTimer = window.setTimeout(notifyReady, 700);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      window.clearTimeout(safetyTimer);
      notifyReady();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const titleCanvas = document.createElement("canvas");
    drawTitleCanvas(titleCanvas, container.clientWidth, container.clientHeight, dpr);
    const titleTexture = new THREE.CanvasTexture(titleCanvas);
    titleTexture.colorSpace = THREE.SRGBColorSpace;
    titleTexture.minFilter = THREE.LinearFilter;
    titleTexture.magFilter = THREE.LinearFilter;
    titleTexture.generateMipmaps = false;

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!container) return;
        drawTitleCanvas(titleCanvas, container.clientWidth, container.clientHeight, dpr);
        titleTexture.needsUpdate = true;
      });
    }

    const textureLoader = new THREE.TextureLoader();
    const bgTexture = textureLoader.load(
      "/assets/boot/archive-night.png",
      () => {
        renderer.render(scene, camera);
        window.clearTimeout(safetyTimer);
        requestAnimationFrame(notifyReady);
      },
      undefined,
      () => {
        window.clearTimeout(safetyTimer);
        notifyReady();
      },
    );
    bgTexture.colorSpace = THREE.SRGBColorSpace;
    bgTexture.minFilter = THREE.LinearMipmapLinearFilter;
    bgTexture.magFilter = THREE.LinearFilter;
    bgTexture.generateMipmaps = true;
    bgTexture.wrapS = THREE.ClampToEdgeWrapping;
    bgTexture.wrapT = THREE.ClampToEdgeWrapping;

    const MAX_POINTER_TRAIL = 16;
    const pointerHistory = new Float32Array(MAX_POINTER_TRAIL * 3);

    const uniforms = {
      uTime: { value: 0 },
      uResolution: {
        value: new THREE.Vector2(container.clientWidth, container.clientHeight),
      },
      uTexture: { value: bgTexture },
      uTitleTex: { value: titleTexture },
      uPointerTrail: { value: pointerHistory },
      uPointerCount: { value: 0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uReveal: { value: 0 },
      uExit: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uResolution;
        uniform sampler2D uTexture;
        uniform sampler2D uTitleTex;
        uniform vec3 uPointerTrail[16];
        uniform int uPointerCount;
        uniform vec2 uParallax;
        uniform float uReveal;
        uniform float uExit;
        varying vec2 vUv;

        float hash11(float p) {
          p = fract(p * 0.1031);
          p *= p + 33.33;
          p *= p + p;
          return fract(p);
        }

        vec2 hash22(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.xx + p3.yz) * p3.zy);
        }

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
            mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          v += 0.52 * noise(p); p *= 2.02;
          v += 0.26 * noise(p); p *= 2.04;
          v += 0.13 * noise(p); p *= 2.01;
          v += 0.065 * noise(p); p *= 2.03;
          v += 0.0325 * noise(p);
          return v;
        }

        float getCondensationFog(vec2 uv, vec2 aspect, float t) {
          vec2 centered = uv - 0.5;
          float dCenter = length(centered * vec2(aspect.x * 0.85, 1.0));
          float edgeVignette = smoothstep(0.16, 0.76, dCenter);
          edgeVignette = pow(edgeVignette, 1.5);

          vec2 driftUv = uv * aspect;
          driftUv.y += t * 0.0003;
          float macroStructure = fbm(driftUv * 4.2);
          float microMottle = noise(uv * aspect * 140.0) * 0.14 + noise(uv * aspect * 320.0) * 0.08;

          float condensation = (edgeVignette * 0.52) + (macroStructure * 0.16 * edgeVignette) + microMottle * 0.45;
          return clamp(condensation * 0.65, 0.0, 0.46);
        }

        float trackPathX(float y, float baseTrackX, float seed) {
          return baseTrackX
            + sin(y * 8.5 + seed * 23.0) * 0.0018
            + sin(y * 27.0 + seed * 47.0) * 0.00055
            + sin(y * 58.0 + seed * 11.0) * 0.00018;
        }

        // Realistic falling raindrop: clears a persistent condensation channel and
        // leaves detached two-tier micro-beads behind (zero tadpole tail).
        vec4 computeRivulet(vec2 uv, vec2 aspect, float t, float trackX, float seed, float delay, float speedMult) {
          float localTime = max(0.0, t - delay) + hash11(seed * 31.7) * 8.0;
          float cyclePeriod = mix(2.8, 6.0, hash11(seed * 43.1));
          float rawCycle = localTime / cyclePeriod;
          float cycleIdx = floor(rawCycle);
          float cycleFrac = fract(rawCycle);

          float slip = mix(cycleFrac, smoothstep(0.12, 0.88, cycleFrac), 0.72);
          float fallDistance = (cycleIdx + slip) * mix(0.18, 0.32, hash11(seed * 27.9)) * speedMult;

          float yHead = 1.06 - mod(fallDistance, 1.35);
          float headActive = step(-0.15, yHead) * step(yHead, 1.08);
          float passIdx = floor(fallDistance / 1.35);

          float baseTrackX = trackX + (hash11(seed * 92.3 + passIdx) - 0.5) * 0.045;
          float headRadius = mix(0.0058, 0.0102, hash11(seed * 11.3 + passIdx * 3.7));
          float headX = trackPathX(yHead, baseTrackX, seed);

          vec2 headDelta = vec2((uv.x - headX) * aspect.x, (uv.y - yHead) * aspect.y);
          // Slightly gravity-flattened droplet (rounded top & bottom, no pointed tail)
          float shapeY = headDelta.y * 0.72;
          float headDist = length(vec2(headDelta.x, shapeY));
          float headMask = (1.0 - smoothstep(headRadius * 0.64, headRadius, headDist)) * headActive;

          // Persistent cleared condensation channel behind the drop
          float trailAge = uv.y - yHead;
          float trailCenter = trackPathX(uv.y, baseTrackX, seed);
          float trailDist = abs(uv.x - trailCenter) * aspect.x;

          float edgeWobble = (noise(vec2(uv.y * 42.0, seed * 17.3 + passIdx)) - 0.5) * headRadius * 0.28;
          float clearWidth = headRadius * 0.82 + edgeWobble;
          float channelAgeFade = smoothstep(-headRadius * 0.2, headRadius * 0.6, trailAge)
                               * (1.0 - smoothstep(0.42, 0.98, trailAge));
          float clearChannel = (1.0 - smoothstep(clearWidth * 0.55, clearWidth, trailDist))
                             * channelAgeFade * headActive;

          // Tier 1: Detached pinch-off beads left along the cleared track
          float cellH1 = mix(0.020, 0.036, hash11(seed * 61.4));
          float cellIdx1 = floor(uv.y / cellH1);
          float cellSeed1 = hash11(cellIdx1 * 19.3 + seed * 53.0 + passIdx * 7.1);
          float beadY1 = (cellIdx1 + 0.22 + cellSeed1 * 0.56) * cellH1;
          float beadAge1 = beadY1 - yHead;
          // Clean surface-tension gap behind the head so beads never fuse into a tadpole tail
          float beadEligible1 = smoothstep(headRadius * 2.2, headRadius * 3.4, beadAge1)
                              * (1.0 - smoothstep(0.48, 0.95, beadAge1))
                              * step(0.30, cellSeed1) * headActive;

          float beadX1 = trackPathX(beadY1, baseTrackX, seed)
                       + (hash11(cellSeed1 * 81.7) - 0.5) * headRadius * 0.72 / aspect.x;
          vec2 beadDelta1 = vec2((uv.x - beadX1) * aspect.x, (uv.y - beadY1) * aspect.y);
          float beadRadius1 = mix(0.0010, 0.0029, hash11(cellSeed1 * 24.8));
          float beadDist1 = length(beadDelta1);
          float beadMask1 = (1.0 - smoothstep(beadRadius1 * 0.5, beadRadius1, beadDist1)) * beadEligible1;

          // Tier 2: Fine micro-droplets scattered inside the cleared channel
          float cellH2 = mix(0.009, 0.015, hash11(seed * 29.1));
          float cellIdx2 = floor(uv.y / cellH2);
          float cellSeed2 = hash11(cellIdx2 * 37.9 + seed * 71.3 + passIdx * 11.3);
          float beadY2 = (cellIdx2 + 0.18 + cellSeed2 * 0.64) * cellH2;
          float beadAge2 = beadY2 - yHead;
          float beadEligible2 = smoothstep(headRadius * 1.9, headRadius * 3.0, beadAge2)
                              * (1.0 - smoothstep(0.38, 0.85, beadAge2))
                              * step(0.56, cellSeed2) * headActive;

          float beadX2 = trackPathX(beadY2, baseTrackX, seed)
                       + (hash11(cellSeed2 * 63.1) - 0.5) * headRadius * 0.95 / aspect.x;
          vec2 beadDelta2 = vec2((uv.x - beadX2) * aspect.x, (uv.y - beadY2) * aspect.y);
          float beadRadius2 = mix(0.0005, 0.00135, hash11(cellSeed2 * 41.2));
          float beadDist2 = length(beadDelta2);
          float beadMask2 = (1.0 - smoothstep(beadRadius2 * 0.45, beadRadius2, beadDist2)) * beadEligible2;

          vec2 norm = vec2(0.0);
          if (headDist < headRadius && headDist > 0.0001) {
            norm += (vec2(headDelta.x, shapeY) / headRadius)
                  * sqrt(clamp(1.0 - headDist / headRadius, 0.0, 1.0)) * headActive;
          }
          if (beadDist1 < beadRadius1 && beadDist1 > 0.0001) {
            norm += (beadDelta1 / beadRadius1)
                  * sqrt(clamp(1.0 - beadDist1 / beadRadius1, 0.0, 1.0)) * beadMask1 * 0.65;
          }
          if (beadDist2 < beadRadius2 && beadDist2 > 0.0001) {
            norm += (beadDelta2 / beadRadius2)
                  * sqrt(clamp(1.0 - beadDist2 / beadRadius2, 0.0, 1.0)) * beadMask2 * 0.48;
          }

          float totalWater = clamp(headMask * 0.88 + beadMask1 * 0.85 + beadMask2 * 0.65, 0.0, 1.0);
          float wipeField = clamp(headMask + clearChannel * 0.92, 0.0, 1.0);

          return vec4(norm, totalWater, wipeField);
        }

        vec3 computeStaticBeads(vec2 uv, vec2 aspect) {
          vec2 grid1 = uv * vec2(16.0 * aspect.x, 16.0 * aspect.y);
          vec2 id1 = floor(grid1);
          vec2 p1 = fract(grid1) - 0.5;
          vec2 rnd1 = hash22(id1);
          p1 += (rnd1 - 0.5) * 0.65;

          vec2 p1Screen = vec2(p1.x / (16.0 * aspect.x), p1.y / (16.0 * aspect.y)) * aspect;
          p1Screen.y += abs(p1Screen.x) * 0.12;
          p1Screen.x *= mix(0.88, 1.16, rnd1.y);
          float r1 = mix(0.0025, 0.009, rnd1.x * rnd1.x);
          float d1 = length(p1Screen);
          float h1 = clamp(1.0 - d1 / r1, 0.0, 1.0);
          float mask1 = smoothstep(0.0, 0.22, h1) * step(rnd1.y, 0.56);
          vec2 norm1 = (d1 > 0.0001) ? (p1Screen / r1) * sqrt(h1) * mask1 : vec2(0.0);

          vec2 grid2 = uv * vec2(32.0 * aspect.x, 32.0 * aspect.y) + vec2(0.43, 0.57);
          vec2 id2 = floor(grid2);
          vec2 p2 = fract(grid2) - 0.5;
          vec2 rnd2 = hash22(id2);
          p2 += (rnd2 - 0.5) * 0.75;

          vec2 p2Screen = vec2(p2.x / (32.0 * aspect.x), p2.y / (32.0 * aspect.y)) * aspect;
          p2Screen.y *= mix(0.85, 1.18, rnd2.y);
          float r2 = mix(0.0012, 0.0042, rnd2.x * rnd2.x);
          float d2 = length(p2Screen);
          float h2 = clamp(1.0 - d2 / r2, 0.0, 1.0);
          float mask2 = smoothstep(0.0, 0.3, h2) * step(rnd2.y, 0.58);
          vec2 norm2 = (d2 > 0.0001) ? (p2Screen / r2) * sqrt(h2) * mask2 : vec2(0.0);

          return vec3(norm1 * 0.85 + norm2 * 0.6, clamp(mask1 + mask2, 0.0, 1.0));
        }

        vec2 computePointerWipe(vec2 uv, vec2 aspect) {
          float wipe = 0.0;
          vec2 pushNorm = vec2(0.0);
          for (int i = 0; i < 16; i++) {
            if (i >= uPointerCount) break;
            vec3 pt = uPointerTrail[i];
            if (pt.z <= 0.005) continue;
            vec2 delta = (uv - pt.xy) * aspect;
            float dist = length(delta);
            float radius = 0.082;
            float w = smoothstep(radius, 0.005, dist) * pt.z;
            wipe = max(wipe, w);
            float ridge = smoothstep(0.02, 0.0, abs(dist - radius * 0.9)) * pt.z;
            if (dist > 0.001) pushNorm += (delta / dist) * ridge * 0.32;
          }
          return vec2(wipe, length(pushNorm) > 0.0 ? pushNorm.x : 0.0);
        }

        vec4 sampleOpticalTitle(vec2 uv, float blurRadius) {
          if (blurRadius < 0.0004) {
            return texture2D(uTitleTex, uv);
          }
          vec4 acc = texture2D(uTitleTex, uv) * 0.24;
          acc += texture2D(uTitleTex, uv + vec2(blurRadius, 0.0)) * 0.11;
          acc += texture2D(uTitleTex, uv - vec2(blurRadius, 0.0)) * 0.11;
          acc += texture2D(uTitleTex, uv + vec2(0.0, blurRadius * 1.4)) * 0.11;
          acc += texture2D(uTitleTex, uv - vec2(0.0, blurRadius * 1.4)) * 0.11;
          acc += texture2D(uTitleTex, uv + vec2(blurRadius * 0.7, blurRadius * 0.9)) * 0.08;
          acc += texture2D(uTitleTex, uv + vec2(-blurRadius * 0.7, blurRadius * 0.9)) * 0.08;
          acc += texture2D(uTitleTex, uv + vec2(blurRadius * 0.7, -blurRadius * 0.9)) * 0.08;
          acc += texture2D(uTitleTex, uv + vec2(-blurRadius * 0.7, -blurRadius * 0.9)) * 0.08;
          return acc;
        }

        void main() {
          vec2 uv = vUv;
          float aspectVal = uResolution.x / uResolution.y;
          vec2 aspect = vec2(aspectVal, 1.0);
          float t = uTime;

          float zoom = 1.025 + uExit * 0.095;
          vec2 bgUv = (uv - 0.5) / zoom + 0.5 + uParallax * 0.012;

          // 12 Streaking Rivulets
          vec4 r1  = computeRivulet(uv, aspect, t, 0.06, 0.12, 0.2, 1.15);
          vec4 r2  = computeRivulet(uv, aspect, t, 0.14, 0.78, 1.8, 0.95);
          vec4 r3  = computeRivulet(uv, aspect, t, 0.22, 0.34, 0.5, 1.25);
          vec4 r4  = computeRivulet(uv, aspect, t, 0.31, 0.91, 2.7, 0.88);
          vec4 r5  = computeRivulet(uv, aspect, t, 0.40, 0.45, 1.1, 1.35);
          vec4 r6  = computeRivulet(uv, aspect, t, 0.49, 0.19, 3.4, 1.05);
          vec4 r7  = computeRivulet(uv, aspect, t, 0.58, 0.63, 0.8, 1.20);
          vec4 r8  = computeRivulet(uv, aspect, t, 0.67, 0.82, 2.1, 0.92);
          vec4 r9  = computeRivulet(uv, aspect, t, 0.75, 0.27, 0.3, 1.40);
          vec4 r10 = computeRivulet(uv, aspect, t, 0.83, 0.54, 1.6, 1.10);
          vec4 r11 = computeRivulet(uv, aspect, t, 0.90, 0.39, 2.9, 0.85);
          vec4 r12 = computeRivulet(uv, aspect, t, 0.97, 0.71, 0.6, 1.30);

          vec2 rivNorm = r1.xy + r2.xy + r3.xy + r4.xy + r5.xy + r6.xy
                       + r7.xy + r8.xy + r9.xy + r10.xy + r11.xy + r12.xy;
          float rivWater = clamp(
            r1.z + r2.z + r3.z + r4.z + r5.z + r6.z +
            r7.z + r8.z + r9.z + r10.z + r11.z + r12.z, 0.0, 1.0
          );
          float rivWipe = clamp(
            r1.w + r2.w + r3.w + r4.w + r5.w + r6.w +
            r7.w + r8.w + r9.w + r10.w + r11.w + r12.w, 0.0, 1.0
          );

          vec2 pointerData = computePointerWipe(uv, aspect);
          float totalWipe = clamp(rivWipe + pointerData.x, 0.0, 1.0);

          vec3 beads = computeStaticBeads(uv, aspect);
          vec2 waterNorm = rivNorm + beads.xy * (1.0 - totalWipe * 0.92);
          float totalWater = clamp(rivWater + beads.z * (1.0 - totalWipe * 0.92), 0.0, 1.0);

          // Background Archive scene with edge CA + rain refraction
          vec2 centered = uv - 0.5;
          float radial = dot(centered, centered);
          vec2 refractOffset = waterNorm * 0.013;
          vec2 caOffset = centered * radial * 0.006;

          vec2 uvR = clamp(bgUv - refractOffset + caOffset, vec2(0.002), vec2(0.998));
          vec2 uvG = clamp(bgUv - refractOffset, vec2(0.002), vec2(0.998));
          vec2 uvB = clamp(bgUv - refractOffset - caOffset, vec2(0.002), vec2(0.998));

          vec3 sceneColor = vec3(
            texture2D(uTexture, uvR).r,
            texture2D(uTexture, uvG).g,
            texture2D(uTexture, uvB).b
          );

          // Asymmetric dark editorial scrim baked beneath the wet glass
          float leftScrim = smoothstep(0.68, 0.04, uv.x) * 0.62;
          sceneColor *= (1.0 - leftScrim);

          // === IN-GLASS OPTICAL TITLE COMPOSITE ===
          float titleZoom = 1.0 + uExit * 0.16;
          vec2 titleUv = (uv - 0.5) / titleZoom + 0.5 + uParallax * 0.0045 - waterNorm * 0.014;

          // Occasional restrained idle optical glitch (fires briefly every ~6-10s)
          float idleBucket = floor(t / 6.2);
          float bucketPhase = fract(t / 6.2);
          float bucketTrigger = step(0.36, hash11(idleBucket * 19.7 + 3.1));
          float burstStart = 0.22 + hash11(idleBucket * 41.3) * 0.55;
          float burstDur = 0.032 + hash11(idleBucket * 7.9) * 0.024;
          float inBurst = step(burstStart, bucketPhase) * step(bucketPhase, burstStart + burstDur);
          float burstFlicker = step(0.30, hash11(floor(t * 32.0) + idleBucket * 5.7));
          float idleGlitch = bucketTrigger * inBurst * burstFlicker
                           * smoothstep(0.96, 1.0, uReveal)
                           * (1.0 - smoothstep(0.0, 0.08, uExit));

          // Sparse horizontal slice tear during idle glitch, full fracture on exit
          float idleSlice = step(0.76, hash11(floor(uv.y * 28.0) + floor(t * 24.0)));
          float idleShift = (hash11(floor(uv.y * 28.0) + floor(t * 30.0)) - 0.5) * 0.026 * idleGlitch * idleSlice;

          float exitBand = step(0.62, hash11(floor(uv.y * 42.0) + floor(t * 28.0)));
          float exitShift = (hash11(floor(uv.y * 24.0) + floor(t * 36.0)) - 0.5) * 0.065 * uExit * (0.4 + exitBand);
          titleUv.x += idleShift + exitShift;

          float focusBlur = pow(1.0 - clamp(uReveal, 0.0, 1.0), 2.2) * 0.011 + uExit * 0.006;
          float split = uExit * 0.014 + idleGlitch * (0.0028 + 0.0042 * idleSlice);

          vec4 tR = sampleOpticalTitle(clamp(titleUv + vec2(split, 0.0), 0.0, 1.0), focusBlur);
          vec4 tG = sampleOpticalTitle(clamp(titleUv, 0.0, 1.0), focusBlur);
          vec4 tB = sampleOpticalTitle(clamp(titleUv - vec2(split, 0.0), 0.0, 1.0), focusBlur);

          vec3 titleRgb = vec3(tR.r, tG.g, tB.b);
          float titleAlpha = clamp(max(tG.a, max(tR.a, tB.a) * 0.8), 0.0, 1.0);

          // Subtle signal flash on the glitched slice
          titleRgb += vec3(0.95, 0.78, 0.45) * idleGlitch * idleSlice * 0.16;

          // Anamorphic brass light sweep across the wordmark during reveal
          float sweepPos = mix(-0.15, 0.85, clamp(uReveal * 1.15, 0.0, 1.0));
          float sweepBand = exp(-pow((uv.x - sweepPos) * 7.5, 2.0)) * sin(clamp(uReveal, 0.0, 1.0) * 3.14159);
          titleRgb += vec3(1.0, 0.82, 0.48) * sweepBand * 0.65;

          // Subtle wet-glass magnification shimmer where rain crosses the letters
          titleRgb += vec3(0.98, 0.94, 0.86) * totalWater * 0.22;

          float revealAlpha = smoothstep(0.04, 0.72, uReveal) * (1.0 - smoothstep(0.55, 0.98, uExit));
          sceneColor = mix(sceneColor, titleRgb, titleAlpha * revealAlpha);

          // Condensation fog sits *in front* of both Archive and title (rain tracks & cursor wipe it clear)
          float baseFog = getCondensationFog(uv, aspect, t);
          float activeFog = baseFog * (1.0 - smoothstep(0.04, 0.92, totalWipe));
          vec3 directView = texture2D(uTexture, clamp(bgUv, vec2(0.002), vec2(0.998))).rgb;
          vec3 fogScattering = mix(vec3(0.50, 0.62, 0.78), directView * 1.6, 0.45);
          sceneColor = mix(sceneColor, sceneColor * 0.66 + fogScattering * 0.38, activeFog * 0.85);

          // Specular moonlight & streetlamp glints on the rain droplets and trail beads
          vec3 moonLight = normalize(vec3(-0.4, 0.85, 0.7));
          vec3 streetLight = normalize(vec3(0.5, -0.4, 0.6));
          vec3 surfaceN = normalize(vec3(-waterNorm * 5.2, 1.0));

          float spec1 = pow(max(dot(surfaceN, moonLight), 0.0), 110.0);
          float spec2 = pow(max(dot(surfaceN, streetLight), 0.0), 45.0) * 0.6;
          float highlight = (spec1 + spec2) * totalWater * 0.30;
          float hotspot = pow(max(dot(surfaceN, moonLight), 0.0), 260.0) * totalWater * 0.34;
          float meniscusShadow = smoothstep(0.05, 0.6, length(waterNorm)) * totalWater * 0.14;

          vec3 finalColor = sceneColor * (1.0 - meniscusShadow)
                          + vec3(0.92, 0.96, 1.0) * highlight
                          + vec3(1.0) * hotspot;

          float grain = (hash12(uv * uResolution + fract(t) * 100.0) - 0.5) * 0.018;
          finalColor += grain;
          finalColor *= (1.0 - uExit * 0.65);

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);

    const points: Array<{ x: number; y: number; life: number }> = [];
    const targetParallax = new THREE.Vector2(0, 0);

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
      const rect = container.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width;
      const y = 1.0 - (clientY - rect.top) / rect.height;

      targetParallax.set((x - 0.5) * 2.0, (y - 0.5) * 2.0);

      if (points.length >= MAX_POINTER_TRAIL) {
        points.shift();
      }
      points.push({ x, y, life: 1.0 });
    };

    window.addEventListener("mousemove", handlePointerMove, { passive: true });
    window.addEventListener("touchmove", handlePointerMove, { passive: true });

    let animId = 0;
    let lastTime = performance.now();
    let revealElapsed = 0;

    const render = (time: number) => {
      const delta = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      uniforms.uTime.value += delta;

      if (notifiedReady && revealElapsed < 2.6) {
        revealElapsed += delta;
        const p = Math.min(revealElapsed / 2.4, 1.0);
        uniforms.uReveal.value = 1.0 - Math.pow(1.0 - p, 3.0);
      }

      uniforms.uParallax.value.lerp(targetParallax, 1.0 - Math.exp(-delta * 4.0));
      const exitTarget = exitingRef.current ? 1.0 : 0.0;
      uniforms.uExit.value += (exitTarget - uniforms.uExit.value) * (1.0 - Math.exp(-delta * 3.4));

      for (let i = points.length - 1; i >= 0; i--) {
        points[i].life -= delta * 0.26;
        if (points[i].life <= 0) {
          points.splice(i, 1);
        }
      }

      const count = Math.min(points.length, MAX_POINTER_TRAIL);
      for (let i = 0; i < count; i++) {
        pointerHistory[i * 3 + 0] = points[i].x;
        pointerHistory[i * 3 + 1] = points[i].y;
        pointerHistory[i * 3 + 2] = points[i].life;
      }
      uniforms.uPointerCount.value = count;

      renderer.render(scene, camera);
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
      drawTitleCanvas(titleCanvas, w, h, dpr);
      titleTexture.needsUpdate = true;
    };

    window.addEventListener("resize", onResize);

    return () => {
      window.clearTimeout(safetyTimer);
      cancelAnimationFrame(animId);
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("touchmove", handlePointerMove);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      mesh.geometry.dispose();
      material.dispose();
      bgTexture.dispose();
      titleTexture.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={className}
      aria-hidden={ariaHidden}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: 1,
      }}
    />
  );
}