// components/boot/RainLayer.tsx
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

type RainLayerProps = {
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

export default function RainLayer({
  className = "",
  "aria-hidden": ariaHidden = true,
}: RainLayerProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const textureLoader = new THREE.TextureLoader();
    const bgTexture = textureLoader.load("/assets/boot/archive-night.png");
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
      uPointerTrail: { value: pointerHistory },
      uPointerCount: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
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
        uniform vec3 uPointerTrail[16];
        uniform int uPointerCount;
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

        // Thermodynamic condensation mist with organic edge dissipation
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

        // Continuous rivulet simulation with stick-slip pauses
        vec4 computeRivulet(vec2 uv, vec2 aspect, float t, float trackX, float seed, float delay, float speedMult) {
          float localTime = max(0.0, t - delay) + hash11(seed * 31.7) * 8.0;
          
          float cyclePeriod = mix(2.8, 6.0, hash11(seed * 43.1));
          float rawCycle = localTime / cyclePeriod;
          float cycleIdx = floor(rawCycle);
          float cycleFrac = fract(rawCycle);
          
          float slip = mix(cycleFrac, smoothstep(0.12, 0.88, cycleFrac), 0.72);
          float fallDistance = (cycleIdx + slip) * mix(0.18, 0.32, hash11(seed * 27.9)) * speedMult;
          
          // Continuous looping down the window
          float yHead = 1.06 - mod(fallDistance, 1.35);
          float headActive = step(-0.15, yHead) * step(yHead, 1.08);

          // Track changes on each pass; a fixed, gravity-aligned path remains
          // behind each moving bead instead of waving sideways with time.
          trackX += (hash11(seed * 92.3 + floor(fallDistance / 1.35)) - 0.5) * 0.045;

          float headRadius = mix(0.006, 0.0105, hash11(seed * 11.3));
          float headX = trackX + sin(yHead * 9.0 + seed * 23.0) * 0.0014
                      + sin(yHead * 31.0 + seed * 47.0) * 0.00035;
          vec2 headDelta = vec2((uv.x - headX) * aspect.x,
                                (uv.y - yHead) * aspect.y);

          // A sliding film of water stretches along gravity, not into a round
          // bulb with a pointed tail. Keep the two ends softly rounded.
          float shapeY = headDelta.y * 0.55;
          float headDist = length(vec2(headDelta.x, shapeY));
          float headMask = (1.0 - smoothstep(headRadius * 0.62, headRadius, headDist)) * headActive;

          // Water wake trail
          float trailAge = uv.y - yHead;
          float maxTrail = mix(0.10, 0.24, hash11(seed * 9.7));
          float trailCenter = trackX + sin(uv.y * 9.0 + seed * 23.0) * 0.0014
                            + sin(uv.y * 31.0 + seed * 47.0) * 0.00035;
          float trailDist = abs(uv.x - trailCenter) * aspect.x;

          float trailVariation = noise(vec2(uv.y * 65.0, seed * 13.7));
          // Residual film is thin and broken, not a solid tapered appendage.
          float trailWidth = mix(0.00035, 0.00075, trailVariation);
          float filmBreakup = smoothstep(0.42, 0.72, noise(vec2(uv.y * 185.0, seed * 39.1)));
          float trailMask = (1.0 - smoothstep(trailWidth * 0.45, trailWidth, trailDist))
                          * smoothstep(headRadius * 1.8, headRadius * 3.2, trailAge)
                          * (1.0 - smoothstep(maxTrail * 0.4, maxTrail, trailAge))
                          * filmBreakup * 0.22
                          * headActive;

          // Droplets left behind in track
          float cellH = mix(0.018, 0.032, hash11(seed * 61.4));
          float cellIdx = floor(uv.y / cellH);
          float cellSeed = hash11(cellIdx * 19.3 + seed * 53.0);
          float beadY = (cellIdx + 0.3 + cellSeed * 0.4) * cellH;
          float beadAge = beadY - yHead;
          // Deposited beads stay fixed on the glass well after the drop passes.
          // Their spacing and size vary independently of the moving drop.
          float beadEligible = smoothstep(headRadius * 2.0, headRadius * 3.0, beadAge)
                             * (1.0 - smoothstep(0.55, 1.1, beadAge))
                             * step(0.25, cellSeed) * headActive;

          float beadX = trackX + sin(beadY * 9.0 + seed * 23.0) * 0.0014
                      + sin(beadY * 31.0 + seed * 47.0) * 0.00035
                      + (hash11(cellSeed * 81.7) - 0.5) * headRadius * 0.6 / aspect.x;
          vec2 beadDelta = vec2((uv.x - beadX) * aspect.x, (uv.y - beadY) * aspect.y);
          float beadRadius = mix(0.0009, 0.0028, hash11(cellSeed * 24.8));
          float beadDist = length(beadDelta);
          float beadMask = (1.0 - smoothstep(beadRadius * 0.5, beadRadius, beadDist)) * beadEligible;

          vec2 norm = vec2(0.0);
          if (headDist < headRadius && headDist > 0.0001) {
            norm += (vec2(headDelta.x, shapeY) / headRadius) * sqrt(clamp(1.0 - headDist / headRadius, 0.0, 1.0)) * headActive;
          }
          if (trailDist < trailWidth) {
            norm.x += ((uv.x - trailCenter) * aspect.x / max(trailWidth, 0.0001)) * trailMask * 0.18;
          }
          if (beadDist < beadRadius && beadDist > 0.0001) {
            norm += (beadDelta / beadRadius) * sqrt(clamp(1.0 - beadDist / beadRadius, 0.0, 1.0)) * beadMask * 0.55;
          }

          float totalWater = clamp(headMask * 0.8 + trailMask * 0.15 + beadMask, 0.0, 1.0);
          float wipeField = clamp(headMask + trailMask * 0.3, 0.0, 1.0);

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
            if (dist > 0.001) {
              pushNorm += (delta / dist) * ridge * 0.32;
            }
          }

          return vec2(wipe, length(pushNorm) > 0.0 ? pushNorm.x : 0.0);
        }

        void main() {
          vec2 uv = vUv;
          float aspectVal = uResolution.x / uResolution.y;
          vec2 aspect = vec2(aspectVal, 1.0);
          float t = uTime;

          // 12 Dense Streaking Rivulets spanning across the whole glass pane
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
          vec2 waterNorm = rivNorm + beads.xy * (1.0 - totalWipe * 0.9);
          float totalWater = clamp(rivWater + beads.z * (1.0 - totalWipe * 0.9), 0.0, 1.0);

          vec2 refractOffset = waterNorm * 0.012;
          vec2 refractedUv = clamp(uv - refractOffset, vec2(0.002), vec2(0.998));
          vec3 sceneColor = texture2D(uTexture, refractedUv).rgb;

          float baseFog = getCondensationFog(uv, aspect, t);
          float activeFog = baseFog * (1.0 - smoothstep(0.04, 0.92, totalWipe));

          vec3 directView = texture2D(uTexture, uv).rgb;
          vec3 fogScattering = mix(vec3(0.50, 0.62, 0.78), directView * 1.6, 0.45);
          sceneColor = mix(sceneColor, sceneColor * 0.62 + fogScattering * 0.44, activeFog);

          vec3 moonLight = normalize(vec3(-0.4, 0.85, 0.7));
          vec3 streetLight = normalize(vec3(0.5, -0.4, 0.6));
          vec3 surfaceN = normalize(vec3(-waterNorm * 5.2, 1.0));

          float spec1 = pow(max(dot(surfaceN, moonLight), 0.0), 110.0);
          float spec2 = pow(max(dot(surfaceN, streetLight), 0.0), 45.0) * 0.6;
          float highlight = (spec1 + spec2) * totalWater * 0.28;
          float hotspot = pow(max(dot(surfaceN, moonLight), 0.0), 260.0) * totalWater * 0.32;
          float meniscusShadow = smoothstep(0.05, 0.6, length(waterNorm)) * totalWater * 0.14;

          vec3 finalColor = sceneColor * (1.0 - meniscusShadow)
                          + vec3(0.92, 0.96, 1.0) * highlight
                          + vec3(1.0) * hotspot;

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);

    const points: Array<{ x: number; y: number; life: number }> = [];

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
      const rect = container.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width;
      const y = 1.0 - (clientY - rect.top) / rect.height;

      if (points.length >= MAX_POINTER_TRAIL) {
        points.shift();
      }
      points.push({ x, y, life: 1.0 });
    };

    window.addEventListener("mousemove", handlePointerMove, { passive: true });
    window.addEventListener("touchmove", handlePointerMove, { passive: true });

    let animId = 0;
    let lastTime = performance.now();

    const render = (time: number) => {
      const delta = (time - lastTime) / 1000;
      lastTime = time;
      uniforms.uTime.value += delta;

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
    };

    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("touchmove", handlePointerMove);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      mesh.geometry.dispose();
      material.dispose();
      bgTexture.dispose();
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
