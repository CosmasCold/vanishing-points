import React, { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Effect } from "postprocessing";
import { Uniform } from "three";
import { DropletState } from "./DropletState";

class DropletEffect extends Effect {
  constructor() {
    super("DropletEffect", `
      uniform float uTime;
      uniform float uStart;
      uniform float uDuration;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        float age = uTime - uStart;
        if (age < 0.0 || age > uDuration) {
          outputColor = inputColor;
          return;
        }
        // simple radial droplet at center
        vec2 center = vec2(0.5, 0.5);
        float dist = length(uv - center);
        float radius = 0.2 * (1.0 - age / uDuration);
        float alpha = smoothstep(radius, radius - 0.02, dist) * (1.0 - age / uDuration);
        vec3 splashColor = vec3(0.92, 0.96, 1.0);
        outputColor = mix(inputColor, vec4(splashColor, inputColor.a), alpha * 0.45);
      }
    `, {
      uniforms: new Map<string, Uniform<any>>([
        ["uTime", new Uniform(0)],
        ["uStart", new Uniform(0)],
        ["uDuration", new Uniform(0.8)],
      ]),
    });
  }

  update(renderer: any, inputBuffer: any, deltaTime: number) {
    (this.uniforms.get("uTime") as any).value = performance.now() / 1000;
    if (DropletState.active) {
      (this.uniforms.get("uStart") as any).value = DropletState.startTime;
    }
    super.update(renderer, inputBuffer, deltaTime);
    // deactivate after duration
    if (DropletState.active && performance.now() / 1000 - DropletState.startTime > 0.8) {
      DropletState.active = false;
    }
  }
}

export default function DropletPass() {
  const effect = React.useMemo(() => new DropletEffect(), []);
  return <primitive object={effect} />;
}
