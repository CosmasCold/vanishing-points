import { Effect, BlendFunction } from "postprocessing";
import * as THREE from "three";
import { wrapEffect } from "@react-three/postprocessing";

const ArchivalShader = `
uniform float uTime;
uniform float uGrainIntensity;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;

float hashFilm(vec2 p, float t) {
  vec2 p2 = p + vec2(t * 17.13, t * 29.47);
  return fract(sin(dot(p2, vec2(127.1, 311.7))) * 43758.5453) - 0.5;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 col = inputColor.rgb;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

  // 1. Archival Color Grading:
  // Shadows lean subtly toward rich chocolate umber (#14110D)
  float shadowWeight = smoothstep(0.24, 0.01, lum) * 0.30;
  col = mix(col, max(col, uShadowTint), shadowWeight);

  // Warm ivory / subdued tungsten amber rolloff in highlights (#FFF0D4)
  float highlightWeight = smoothstep(0.68, 0.98, lum) * 0.16;
  col = mix(col, col * uHighlightTint, highlightWeight);

  // 2. Luminance-Responsive Film Grain:
  // Clean highlights, organic clustering in toe and mid-shadows
  // Animated at 24 FPS cadence
  float luma = dot(inputColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float grainWeight = smoothstep(0.0, 0.08, luma) * (1.0 - smoothstep(0.25, 0.85, luma));
  float grain = hashFilm(uv * vec2(1920.0, 1080.0), floor(uTime * 24.0) / 24.0);
  col += vec3(grain * uGrainIntensity * grainWeight);

  outputColor = vec4(col, inputColor.a);
}
`;

export class ArchivalCinematicEffectImpl extends Effect {
  constructor({
    grainIntensity = 0.034,
    shadowTint = "#14110d",
    highlightTint = "#fff0d4",
  }: {
    grainIntensity?: number;
    shadowTint?: string;
    highlightTint?: string;
  } = {}) {
    const sTint = new THREE.Color(shadowTint);
    const hTint = new THREE.Color(highlightTint);
    super("ArchivalCinematicEffect", ArchivalShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uTime", new THREE.Uniform(0)],
        ["uGrainIntensity", new THREE.Uniform(grainIntensity)],
        ["uShadowTint", new THREE.Uniform(new THREE.Vector3(sTint.r, sTint.g, sTint.b))],
        ["uHighlightTint", new THREE.Uniform(new THREE.Vector3(hTint.r, hTint.g, hTint.b))],
      ]),
    });
  }

  update(_renderer: THREE.WebGLRenderer, _inputBuffer: THREE.WebGLRenderTarget, deltaTime: number) {
    const uTime = this.uniforms.get("uTime");
    if (uTime) {
      uTime.value += deltaTime;
    }
  }
}

export const ArchivalCinematicEffect = wrapEffect(ArchivalCinematicEffectImpl);

