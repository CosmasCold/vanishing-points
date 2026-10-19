"use client";

import React, { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import {
  EffectComposer,
  Bloom,
  ToneMapping,
  Vignette,
  SMAA,
  wrapEffect,
} from "@react-three/postprocessing";
import {
  ToneMappingMode,
  Effect,
  BlendFunction,
} from "postprocessing";
import * as THREE from "three";

export interface PostProcessStackProps {
  enableDroplets?: boolean;
  dropletIntensity?: number;
  bloomThreshold?: number;
  bloomIntensity?: number;
  bloomSmoothing?: number;
  bloomRadius?: number;
}

const fragmentShader = `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uWetLensAccum;
  uniform vec2 uResolution;

  // ------------------------------------------------------------
  // HASH & NOISE UTILITIES (matching RainLayer)
  // ------------------------------------------------------------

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


  // Thermodynamic condensation mist (subtle corner vignette, clean center)
  float getCondensationFog(vec2 uv, vec2 aspect, float t) {
    vec2 centered = uv - 0.5;
    float dCenter = length(centered * vec2(aspect.x * 0.85, 1.0));
    float edgeVignette = smoothstep(0.40, 0.88, dCenter);
    edgeVignette = pow(edgeVignette, 2.0);

    float grain = hash12(floor(uv * vec2(36.0 * aspect.x, 36.0))) * 0.018;
    float condensation = edgeVignette * (0.85 + grain);
    return clamp(condensation * 0.14, 0.0, 0.12);
  }

  // Continuous rivulet simulation with stick-slip pauses (direct port of RainLayer)
  vec4 computeRivulet(vec2 uv, vec2 aspect, float t, float trackX, float seed, float delay, float speedMult) {
    // Natural phase offset so rivulets are active across the screen from load
    float localTime = t + seed * 19.31 + delay;
    
    float cyclePeriod = mix(2.4, 4.2, hash11(seed * 43.1));
    float rawCycle = localTime / cyclePeriod;
    float cycleIdx = floor(rawCycle);
    float cycleFrac = fract(rawCycle);
    
    // Stick-slip hesitation: pauses then slips down rapidly
    float slip = smoothstep(0.48, 0.94, cycleFrac);
    float fallDistance = (cycleIdx + slip) * mix(0.20, 0.34, hash11(seed * 27.9)) * speedMult;
    
    // Continuous looping down the window
    float yHead = 1.06 - mod(fallDistance, 1.35);
    float headActive = step(-0.15, yHead) * step(yHead, 1.08);

    // Meandering sinusoidal path
    float meander = sin(uv.y * 6.5 + seed * 23.0 + t * 0.12) * 0.0022
                  + sin(uv.y * 16.0 + seed * 37.0 - t * 0.06) * 0.0009;

    float headRadius = mix(0.009, 0.016, hash11(seed * 11.3));
    float headX = trackX + sin(yHead * 6.5 + seed * 23.0 + t * 0.12) * 0.0022;
    vec2 headDelta = vec2((uv.x - headX) * aspect.x, (uv.y - yHead) * aspect.y);

    // Teardrop falling head (flattened bottom meniscus, tapered upper neck)
    float shapeY = headDelta.y > 0.0 ? headDelta.y * 2.0 : headDelta.y * 0.95;
    float headDist = length(vec2(headDelta.x, shapeY));
    float headMask = smoothstep(headRadius, headRadius * 0.22, headDist) * headActive;

    // Fading wake trail
    float trailAge = uv.y - yHead;
    float maxTrail = mix(0.22, 0.45, hash11(seed * 9.7));
    float trailCenter = trackX + meander;
    float trailDist = abs(uv.x - trailCenter) * aspect.x;

    float trailWidth = headRadius * 0.40 * mix(0.3, 1.0, clamp(1.0 - (trailAge / maxTrail), 0.0, 1.0));
    float trailMask = smoothstep(trailWidth, trailWidth * 0.20, trailDist)
                    * smoothstep(0.0, 0.02, trailAge)
                    * (1.0 - smoothstep(maxTrail * 0.70, maxTrail, trailAge))
                    * headActive;

    // Satellite micro-beads deposited along the wet wake track
    float cellH = 0.065 + seed * 0.025;
    float cellIdx = floor(uv.y / cellH);
    float cellSeed = hash11(cellIdx * 19.3 + seed * 53.0);
    float beadY = (cellIdx + 0.3 + cellSeed * 0.4) * cellH;
    float beadAge = beadY - yHead;
    float beadEligible = step(0.025, beadAge) * (1.0 - smoothstep(maxTrail * 0.82, maxTrail, beadAge)) * step(0.50, cellSeed) * headActive;

    float beadX = trackX + sin(beadY * 6.5 + seed * 23.0 + t * 0.12) * 0.0022;
    vec2 beadDelta = vec2((uv.x - beadX) * aspect.x, (uv.y - beadY) * aspect.y);
    float beadRadius = mix(0.0035, 0.0075, cellSeed);
    float beadDist = length(beadDelta);
    float beadMask = smoothstep(beadRadius, beadRadius * 0.25, beadDist) * beadEligible;

    // Surface normals (dome profile with square root falloff)
    vec2 norm = vec2(0.0);
    if (headDist < headRadius && headDist > 0.0001) {
      norm += (vec2(headDelta.x, shapeY) / headRadius) * sqrt(clamp(1.0 - headDist / headRadius, 0.0, 1.0)) * headActive;
    }
    if (trailDist < trailWidth && trailDist > 0.0001) {
      float normTrailX = clamp((uv.x - trailCenter) * aspect.x / max(trailWidth, 0.0001), -1.0, 1.0);
      norm.x += normTrailX * trailMask * 0.28;
    }
    if (beadDist < beadRadius && beadDist > 0.0001) {
      norm += (beadDelta / beadRadius) * sqrt(clamp(1.0 - beadDist / beadRadius, 0.0, 1.0)) * beadMask * 0.65;
    }

    float totalWater = clamp(headMask + trailMask * 0.35 + beadMask, 0.0, 1.0);
    float wipeField = clamp(headMask * 1.5 + trailMask * 1.25, 0.0, 1.0);

    return vec4(norm, totalWater, wipeField);
  }

  // Sparse static beaded droplets (significantly reduced population as requested)
  vec3 computeSparseStaticBeads(vec2 uv, vec2 aspect) {
    // Single sparse grid: only ~12% of cells have a bead (rnd1.y > 0.88)
    vec2 grid1 = uv * vec2(11.0 * aspect.x, 11.0 * aspect.y);
    vec2 id1 = floor(grid1);
    vec2 p1 = fract(grid1) - 0.5;
    vec2 rnd1 = hash22(id1);
    p1 += (rnd1 - 0.5) * 0.50;

    vec2 p1Screen = vec2(p1.x / (11.0 * aspect.x), p1.y / (11.0 * aspect.y)) * aspect;
    p1Screen.y += abs(p1Screen.x) * 0.08;
    float r1 = mix(0.004, 0.008, rnd1.x);
    float d1 = length(p1Screen);
    float h1 = clamp(1.0 - d1 / r1, 0.0, 1.0);
    float mask1 = smoothstep(0.0, 0.25, h1) * step(0.88, rnd1.y);
    vec2 norm1 = (d1 > 0.0001) ? (p1Screen / r1) * sqrt(h1) * mask1 : vec2(0.0);

    // Occasional tiny secondary micro-droplet (only 7% chance)
    vec2 grid2 = uv * vec2(22.0 * aspect.x, 22.0 * aspect.y) + vec2(0.37, 0.63);
    vec2 id2 = floor(grid2);
    vec2 p2 = fract(grid2) - 0.5;
    vec2 rnd2 = hash22(id2);
    p2 += (rnd2 - 0.5) * 0.60;

    vec2 p2Screen = vec2(p2.x / (22.0 * aspect.x), p2.y / (22.0 * aspect.y)) * aspect;
    float r2 = mix(0.0025, 0.005, rnd2.x);
    float d2 = length(p2Screen);
    float h2 = clamp(1.0 - d2 / r2, 0.0, 1.0);
    float mask2 = smoothstep(0.0, 0.30, h2) * step(0.93, rnd2.y);
    vec2 norm2 = (d2 > 0.0001) ? (p2Screen / r2) * sqrt(h2) * mask2 : vec2(0.0);

    return vec3(norm1 * 0.85 + norm2 * 0.55, clamp(mask1 + mask2, 0.0, 1.0));
  }

  void mainImage(
    const in vec4 inputColor,
    const in vec2 uv,
    out vec4 outputColor
  ) {
    if (uIntensity <= 0.001) {
      outputColor = inputColor;
      return;
    }

    float aspectVal = uResolution.x / max(uResolution.y, 1.0);
    vec2 aspect = vec2(aspectVal, 1.0);
    float t = uTime;

    // 8 Staggered Rivulets spanning across the screen (matching RainLayer)
    vec4 r1 = computeRivulet(uv, aspect, t, 0.08, 0.12, 0.2, 1.15);
    vec4 r2 = computeRivulet(uv, aspect, t, 0.20, 0.78, 1.8, 0.95);
    vec4 r3 = computeRivulet(uv, aspect, t, 0.34, 0.34, 0.5, 1.25);
    vec4 r4 = computeRivulet(uv, aspect, t, 0.48, 0.91, 2.7, 0.88);
    vec4 r5 = computeRivulet(uv, aspect, t, 0.62, 0.45, 1.1, 1.35);
    vec4 r6 = computeRivulet(uv, aspect, t, 0.76, 0.19, 3.4, 1.05);
    vec4 r7 = computeRivulet(uv, aspect, t, 0.88, 0.63, 0.8, 1.20);
    vec4 r8 = computeRivulet(uv, aspect, t, 0.96, 0.82, 2.1, 0.92);

    vec2 rivNorm = r1.xy + r2.xy + r3.xy + r4.xy + r5.xy + r6.xy + r7.xy + r8.xy;
    float rivWater = clamp(
      r1.z + r2.z + r3.z + r4.z + r5.z + r6.z + r7.z + r8.z, 0.0, 1.0
    );
    float rivWipe = clamp(
      r1.w + r2.w + r3.w + r4.w + r5.w + r6.w + r7.w + r8.w, 0.0, 1.0
    );

    // Sparse static beads, wiped by rivulets
    vec3 beads = computeSparseStaticBeads(uv, aspect);
    float wipeFactor = 1.0 - rivWipe * 0.92;
    vec2 waterNorm = rivNorm + beads.xy * wipeFactor;
    float totalWater = clamp(rivWater + beads.z * wipeFactor, 0.0, 1.0);

    // Dynamic upward-pitch lens water droplets (accumulates when looking up in exterior rain)
    vec2 wetDropNorm = vec2(0.0);
    float wetDropWater = 0.0;
    if (uWetLensAccum > 0.001) {
      // 3 procedural normal-mapped water droplets sliding downward
      for (int d = 0; d < 3; d++) {
        float dSeed = float(d) * 19.37 + 3.14;
        float dSpeed = mix(0.18, 0.28, hash11(dSeed));
        float dCycle = (t * dSpeed + dSeed * 2.3);
        float dFall = fract(dCycle);
        float dX = mix(0.22, 0.78, hash11(dSeed * 7.9));
        float dY = 1.06 - dFall * 1.30;
        vec2 dDelta = vec2((uv.x - dX) * aspect.x, (uv.y - dY) * aspect.y);
        float dDist = length(dDelta);
        float dRadius = mix(0.016, 0.026, hash11(dSeed * 13.5));
        if (dDist < dRadius) {
          float dProf = sqrt(max(0.0, 1.0 - pow(dDist / dRadius, 2.0)));
          vec2 dN = (dDist > 0.0001 ? (dDelta / dDist) : vec2(0.0)) * dProf;
          wetDropNorm += dN * uWetLensAccum;
          wetDropWater += dProf * uWetLensAccum;
        }
      }
    }

    waterNorm += wetDropNorm;
    totalWater = clamp(totalWater + wetDropWater, 0.0, 1.0);

    float normLen = length(waterNorm);
    float mask = clamp(normLen * 3.0 + totalWater * 0.85, 0.0, 1.0) * uIntensity;

    // ------------------------------------------------------------
    // CHROMATIC ABERRATION REFRACTION
    // Water has physical chromatic dispersion (n_red < n_blue)
    // ------------------------------------------------------------
    vec2 baseDistortion = waterNorm * (0.026 * uIntensity) + wetDropNorm * (0.016 * uWetLensAccum);
    
    // Spectral dispersion along the droplet gradient normal
    // Strongest at the curved meniscus / droplet boundary
    float dispersionStrength = (0.007 + 0.005 * normLen) * uIntensity;
    vec2 chromOffset = waterNorm * dispersionStrength;
    
    // Peripheral lens chromatic aberration towards frame edges
    vec2 radialDir = (uv - 0.5) * aspect;
    vec2 radialDispersion = radialDir * (0.004 * normLen * uIntensity);
    
    vec2 totalDispersion = chromOffset + radialDispersion;

    // Disperse RGB channels: Red refracts least, Green median, Blue refracts most
    vec2 uvR = clamp(uv - baseDistortion - totalDispersion * 1.5, vec2(0.001), vec2(0.999));
    vec2 uvG = clamp(uv - baseDistortion, vec2(0.001), vec2(0.999));
    vec2 uvB = clamp(uv - baseDistortion + totalDispersion * 1.5, vec2(0.001), vec2(0.999));

    vec3 refracted;
    refracted.r = texture2D(inputBuffer, uvR).r;
    refracted.g = texture2D(inputBuffer, uvG).g;
    refracted.b = texture2D(inputBuffer, uvB).b;

    // Specular lighting from moon & lantern ambiance
    vec3 moonLight = normalize(vec3(-0.35, 0.75, 0.65));
    vec3 streetLight = normalize(vec3(0.35, -0.25, 0.70));
    vec3 surfaceN = normalize(vec3(-waterNorm * 4.2, 1.0));

    float spec1 = pow(max(dot(surfaceN, moonLight), 0.0), 48.0);
    float spec2 = pow(max(dot(surfaceN, streetLight), 0.0), 24.0) * 0.5;
    float hotspot = pow(max(dot(surfaceN, moonLight), 0.0), 140.0) * 1.4;

    // Internal Fresnel perimeter glow
    float fresnelRim = pow(clamp(normLen * 1.1, 0.0, 1.0), 1.8) * totalWater;

    // Scene luminance modulation so water reflects surrounding light
    float sceneLum = dot(inputColor.rgb, vec3(0.299, 0.587, 0.114));
    float lightVisibility = clamp(sceneLum * 2.5 + 0.18, 0.12, 1.0);

    float highlight = (spec1 + spec2) * totalWater * lightVisibility;
    hotspot = hotspot * totalWater * lightVisibility;
    
    // Meniscus shadow only darkens when there is actual incident light (prevents black cuts in dark night)
    float meniscusShadow = smoothstep(0.06, 0.60, normLen) * totalWater * 0.22 * clamp(sceneLum * 2.5, 0.0, 1.0);

    // Prismatic chromatic fringing on specular highlight edges
    vec3 specColor = vec3(
      highlight * 0.90 + hotspot + fresnelRim * 0.12 * (1.0 + totalDispersion.x * 15.0),
      highlight * 0.95 + hotspot + fresnelRim * 0.14,
      highlight * 1.10 + hotspot + fresnelRim * 0.18 * (1.0 - totalDispersion.x * 15.0)
    ) * lightVisibility;

    vec3 composite = mix(inputColor.rgb, refracted, clamp(mask * 0.82, 0.0, 0.92));
    composite = composite * (1.0 - meniscusShadow) + specColor;

    // Subtle edge condensation vignette (restrained, no center milky veil)
    float baseFog = getCondensationFog(uv, aspect, t);
    float activeFog = baseFog * (1.0 - smoothstep(0.04, 0.88, rivWipe)) * uIntensity;
    vec3 fogScattering = mix(vec3(0.38, 0.44, 0.52), inputColor.rgb * 1.3, 0.30);
    composite = mix(composite, composite * 0.78 + fogScattering * 0.32, activeFog);

    outputColor = vec4(composite, inputColor.a);
  }
`;

// ============================================================
// EFFECT IMPLEMENTATION CLASS
// ============================================================

class CameraRainDropletEffectImpl extends Effect {
  constructor({ intensity = 1.0 }: { intensity?: number } = {}) {
    super("CameraRainDropletEffect", fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uTime", new THREE.Uniform(0)],
        ["uIntensity", new THREE.Uniform(intensity)],
        ["uWetLensAccum", new THREE.Uniform(0)],
        ["uResolution", new THREE.Uniform(new THREE.Vector2(1920, 1080))],
      ]),
    });
  }

  update(
    renderer: THREE.WebGLRenderer,
    _inputBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
  ) {
    const uTime = this.uniforms.get("uTime");
    const uResolution = this.uniforms.get("uResolution");
    const uWetLens = this.uniforms.get("uWetLensAccum");

    if (uTime) {
      uTime.value += deltaTime;
    }

    if (uResolution) {
      renderer.getSize(uResolution.value);
    }

    if (uWetLens) {
      const controls = (window as unknown as {
        __stElmoCameraControls?: {
          getPitch?: () => number;
          isInterior?: () => boolean;
        };
        __stElmoSubsceneActive?: boolean;
        __stElmoIsInterior?: boolean;
      });
      const isInterior = Boolean(
        controls.__stElmoSubsceneActive ||
        controls.__stElmoIsInterior ||
        controls.__stElmoCameraControls?.isInterior?.()
      );
      const pitch = controls.__stElmoCameraControls?.getPitch?.() ?? 0;
      // Camera pitch > +12 deg (0.2094 rad) facing upward into rain
      const lookingUp = !isInterior && pitch > 0.2094;
      if (lookingUp) {
        // Accumulate smoothly
        uWetLens.value = Math.min(1.0, uWetLens.value + deltaTime * 0.95);
      } else {
        // Fade out smoothly over 3.5s
        uWetLens.value = Math.max(0.0, uWetLens.value - deltaTime / 3.5);
      }
    }
  }
}

const RainDroplets = wrapEffect(CameraRainDropletEffectImpl);

// ============================================================
// POST PROCESSING COMPONENT
// ============================================================

class PostProcessBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[ST ELMO POSTFX] Post-processing was disabled after a React/render error. Check the error below; this boundary otherwise hides every camera effect.", error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function rendererContextIsHealthy(renderer: THREE.WebGLRenderer): boolean {
  try {
    const context = renderer.getContext();
    if (!context || context.isContextLost?.()) return false;
    return context.getContextAttributes() !== null;
  } catch {
    return false;
  }
}

export default function PostProcessStack({
  enableDroplets = true,
  dropletIntensity = 1.55,
  bloomThreshold = 0.32,
  bloomIntensity = 0.14,
  bloomSmoothing = 0.40,
  bloomRadius = 0.85,
}: PostProcessStackProps) {
  const { gl } = useThree();
  const [contextHealthy, setContextHealthy] = useState(() => rendererContextIsHealthy(gl));
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = gl.domElement;

    const refreshContextState = () => {
      if (!cancelled) {
        setContextHealthy(rendererContextIsHealthy(gl));
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!cancelled) setContextHealthy(false);
    };

    const handleContextRestored = () => {
      window.requestAnimationFrame(() => {
        if (!cancelled) refreshContextState();
      });
    };

    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", handleContextRestored, false);

    const frame = window.requestAnimationFrame(() => {
      if (!cancelled) {
        setArmed(true);
        refreshContextState();
      }
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored, false);
    };
  }, [gl]);

  if (!armed || !contextHealthy) return null;

  return (
    <PostProcessBoundary>
      <EffectComposer multisampling={0}>
        <SMAA />

        {enableDroplets && (
          <RainDroplets intensity={dropletIntensity} />
        )}

        <Bloom
          luminanceThreshold={bloomThreshold}
          luminanceSmoothing={bloomSmoothing}
          intensity={bloomIntensity}
          radius={bloomRadius}
          mipmapBlur
        />

        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />

        <Vignette
          eskil={false}
          offset={0.28}
          darkness={0.65}
        />
      </EffectComposer>
    </PostProcessBoundary>
  );
}

export const HorrorPostProcessing = PostProcessStack;