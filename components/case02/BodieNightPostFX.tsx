"use client";

import React from "react";
import { wrapEffect } from "@react-three/postprocessing";
import { BlendFunction, Effect } from "postprocessing";
import { Uniform } from "three";
import SharedPostProcessing from "@/components/shared/SharedPostProcessing";

const lensDirtFragmentShader = /* glsl */ `
  uniform float opacity;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float dirt(vec2 uv) {
    vec2 grid = uv * vec2(38.0, 22.0);
    vec2 cell = floor(grid);
    vec2 local = fract(grid) - 0.5;

    float n = hash(cell);
    float radius = mix(0.035, 0.20, hash(cell + 13.7));

    float spot = 1.0 - smoothstep(
      radius * 0.45,
      radius,
      length(local)
    );

    float speckle = step(
      0.985,
      hash(floor(uv * 360.0))
    );

    float smudge = smoothstep(
      0.75,
      0.05,
      abs(uv.y - 0.5)
    );

    return max(
      spot * step(0.82, n),
      speckle * 0.32
    ) * smudge;
  }

  void mainImage(
    const in vec4 inputColor,
    const in vec2 uv,
    out vec4 outputColor
  ) {
    vec2 centered = uv - 0.5;
    float edge = smoothstep(0.20, 0.68, length(centered));
    float grime = dirt(uv);

    float luminance = dot(
      inputColor.rgb,
      vec3(0.299, 0.587, 0.114)
    );

    float lightCatch = smoothstep(0.08, 0.65, luminance);
    float visibility = 0.12 + lightCatch * 0.88;

    vec3 tint = vec3(0.48, 0.43, 0.34);

    float amount =
      grime * edge * opacity * visibility * 1.8;

    vec3 color = inputColor.rgb + tint * amount;

    outputColor = vec4(color, inputColor.a);
  }
`;

class LensDirtEffectImpl extends Effect {
  constructor(props: { opacity?: number } = {}) {
    super("LensDirtEffect", lensDirtFragmentShader, {
      uniforms: new Map([["opacity", new Uniform(props.opacity ?? 0.22)]]),
      blendFunction: BlendFunction.NORMAL,
    });
  }
}

const LensDirtEffect = wrapEffect(LensDirtEffectImpl);

function LensDirt() {
  return <LensDirtEffect opacity={0.22} />;
}

export default function BodieNightPostFX() {
  return (
    <SharedPostProcessing
      preset="bodie"
      prePasses={<LensDirt />}
    />
  );
}