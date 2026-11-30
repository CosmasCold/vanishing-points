import { Effect, BlendFunction } from "postprocessing";
import * as THREE from "three";
import { wrapEffect } from "@react-three/postprocessing";

const ArchivalShader = `
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 col = inputColor.rgb;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

  // 1. Archival Color Grading:
  // Shadows lean subtly toward rich chocolate umber (#14110D) without lifting the black point
  float shadowWeight = smoothstep(0.24, 0.002, lum) * 0.22;
  vec3 shadowUmberTint = vec3(1.04, 0.98, 0.92);
  col = mix(col, col * shadowUmberTint, shadowWeight);

  // Warm ivory / subdued tungsten amber rolloff in highlights (#FFF0D4)
  float highlightWeight = smoothstep(0.68, 0.98, lum) * 0.16;
  col = mix(col, col * uHighlightTint, highlightWeight);

  outputColor = vec4(col, inputColor.a);
}
`;

export class ArchivalCinematicEffectImpl extends Effect {
  constructor({
    grainIntensity,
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
        ["uShadowTint", new THREE.Uniform(new THREE.Vector3(sTint.r, sTint.g, sTint.b))],
        ["uHighlightTint", new THREE.Uniform(new THREE.Vector3(hTint.r, hTint.g, hTint.b))],
      ]),
    });
  }
}

export const ArchivalCinematicEffect = wrapEffect(ArchivalCinematicEffectImpl);
