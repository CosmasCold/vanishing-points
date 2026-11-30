"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { WATER_LEVEL } from "./BorovskoReservoirWater";
import { getValleyElevation, getLandSignedDistance } from "./BorovskoValleyTerrain";
import { playerWaterState } from "@/components/shared/PlayerWaterState";

const PARTICLE_COUNT = 1400;
const BOX_X = 16.0;
const BOX_Y = 7.5;
const BOX_Z = 16.0;

const SEDIMENT_VERTEX_SHADER = /* glsl */ `
attribute vec3 aSeed;
attribute float aScale;

uniform float uTime;
uniform vec3 uCameraPos;
uniform float uWaterLevel;
uniform float uSubmersionBlend;
uniform vec3 uLightPos;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform float uLightStrength;
uniform vec2 uLightCone;
uniform float uViewportHeight;

varying float vAlpha;
varying float vWarmth;
varying float vElongation;
varying vec3 vIllumination;

void main() {
  // Wrap particles seamlessly in a 16x7.5x16m volume around the camera
  vec3 boxSize = vec3(${BOX_X.toFixed(1)}, ${BOX_Y.toFixed(1)}, ${BOX_Z.toFixed(1)});
  vec3 halfBox = boxSize * 0.5;

  vec3 drift = vec3(
    sin(uTime * 0.22 + aSeed.x * 6.283) * 0.45 + uTime * 0.04,
    -uTime * (0.025 + aSeed.y * 0.03) + sin(uTime * 0.35 + aSeed.z * 6.283) * 0.18,
    cos(uTime * 0.19 + aSeed.z * 6.283) * 0.45 - uTime * 0.06
  );

  vec3 worldPos = position + drift;
  vec3 rel = mod(worldPos - uCameraPos + halfBox, boxSize) - halfBox;
  worldPos = uCameraPos + rel;

  // Keep all particles strictly below the water surface
  float maxY = uWaterLevel - 0.06;
  if (worldPos.y > maxY) {
    worldPos.y -= boxSize.y;
  }

  vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
  float dist = length(mvPosition.xyz);

  // Distance fade (prevent near-plane popping and fade into murky fog at 7.5m)
  float nearFade = smoothstep(0.18, 0.85, dist);
  float farFade = 1.0 - smoothstep(3.2, 7.5, dist);

  vec3 lightDelta = worldPos - uLightPos;
  float lightDistance = max(length(lightDelta), 0.05);
  float beam = smoothstep(uLightCone.x, uLightCone.y, dot(lightDelta / lightDistance, uLightDir));
  vec3 attenuation = exp(-vec3(0.34, 0.15, 0.19) * (dist + lightDistance));
  vIllumination = vec3(0.018) + uLightColor * attenuation
    * (beam * uLightStrength * 6.0 / (1.0 + lightDistance * lightDistance));

  // Visible when underwater or wading and looking down into the shallows
  float visibilityContext = mix(0.38, 1.0, uSubmersionBlend);

  vec3 edge = 1.0 - smoothstep(halfBox - vec3(1.0), halfBox, abs(rel));
  vAlpha = nearFade * farFade * visibilityContext * edge.x * edge.y * edge.z;
  vWarmth = aSeed.x;
  vElongation = aSeed.y;

  gl_PointSize = clamp(aScale * uViewportHeight * projectionMatrix[1][1] * 0.5 / max(0.35, -mvPosition.z), 0.8, 7.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const SEDIMENT_FRAGMENT_SHADER = /* glsl */ `
varying float vAlpha;
varying float vWarmth;
varying float vElongation;
varying vec3 vIllumination;

void main() {
  if (vAlpha <= 0.005) discard;

  // Soft organic flocculent mote (slightly oval, out-of-focus bokeh falloff)
  vec2 uv = gl_PointCoord - 0.5;
  float angle = vWarmth * 6.28318;
  float c = cos(angle);
  float s = sin(angle);
  vec2 rotUV = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
  rotUV.x *= 1.0 + vElongation * 0.65;

  float r = length(rotUV) * 2.0;
  if (r > 1.0) discard;

  float core = exp(-r * r * 3.8);
  float shapeAlpha = core * (1.0 - smoothstep(0.65, 1.0, r));

  vec3 siltA = vec3(0.20, 0.19, 0.16);
  vec3 siltB = vec3(0.36, 0.32, 0.24);
  vec3 color = mix(siltA, siltB, vWarmth) * vIllumination;

  gl_FragColor = vec4(color, vAlpha * shapeAlpha * 0.72);
}
`;

export default function BorovskoSuspendedSediment() {
  const { camera } = useThree();
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, seeds, scales } = useMemo(() => {
    const posArr = new Float32Array(PARTICLE_COUNT * 3);
    const seedArr = new Float32Array(PARTICLE_COUNT * 3);
    const scaleArr = new Float32Array(PARTICLE_COUNT);

    let seed = 48271;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      posArr[i * 3] = (random() - 0.5) * BOX_X;
      posArr[i * 3 + 1] = WATER_LEVEL - random() * BOX_Y;
      posArr[i * 3 + 2] = (random() - 0.5) * BOX_Z;

      seedArr[i * 3] = random();
      seedArr[i * 3 + 1] = random();
      seedArr[i * 3 + 2] = random();

      // Power distribution: lots of fine silt, occasional larger organic flakes
      scaleArr[i] = 0.0015 + Math.pow(random(), 2.6) * 0.010;
    }

    return { positions: posArr, seeds: seedArr, scales: scaleArr };
  }, []);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: SEDIMENT_VERTEX_SHADER,
      fragmentShader: SEDIMENT_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uCameraPos: { value: new THREE.Vector3() },
        uWaterLevel: { value: WATER_LEVEL },
        uSubmersionBlend: { value: 0 },
        uLightPos: { value: new THREE.Vector3() },
        uLightDir: { value: new THREE.Vector3() },
        uLightColor: { value: new THREE.Color() },
        uLightStrength: { value: 0 },
        uLightCone: { value: new THREE.Vector2(0.97, 1) },
        uViewportHeight: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
    });
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame(({ clock, scene, gl }) => {
    const points = pointsRef.current;
    if (!points) return;

    const isNearOrInWater =
      getLandSignedDistance(camera.position.x, camera.position.z).bank === "water" ||
      camera.position.y < WATER_LEVEL + 2.5;

    points.visible = isNearOrInWater;
    if (!isNearOrInWater) return;

    const floorY = getValleyElevation(camera.position.x, camera.position.z);
    const localDepth = Math.max(0, WATER_LEVEL - floorY);
    if (localDepth < 0.12 && camera.position.y > WATER_LEVEL) {
      points.visible = false;
      return;
    }

    material.uniforms.uTime.value = clock.getElapsedTime();
    material.uniforms.uCameraPos.value.copy(camera.position);
    material.uniforms.uViewportHeight.value = gl.domElement.height;
    const light = scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
    material.uniforms.uLightStrength.value = light?.visible ? light.intensity / 650 : 0;
    if (light) {
      light.getWorldPosition(material.uniforms.uLightPos.value);
      light.target.getWorldPosition(material.uniforms.uLightDir.value);
      material.uniforms.uLightDir.value.sub(material.uniforms.uLightPos.value).normalize();
      material.uniforms.uLightColor.value.copy(light.color);
      material.uniforms.uLightCone.value.set(Math.cos(light.angle), Math.cos(light.angle * (1 - light.penumbra)));
    }
    material.uniforms.uSubmersionBlend.value = Math.max(
      playerWaterState.underwaterBlend,
      THREE.MathUtils.smoothstep(WATER_LEVEL + 1.4 - camera.position.y, 0.0, 1.4) * 0.65,
    );
  });

  return (
    <points name="borovsko-suspended-sediment" ref={pointsRef} material={material} frustumCulled={false} renderOrder={110}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[seeds, 3]} />
        <bufferAttribute attach="attributes-aScale" args={[scales, 1]} />
      </bufferGeometry>
    </points>
  );
}
