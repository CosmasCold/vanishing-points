"use client";

import React, { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const _coastalRainVecA = new THREE.Vector3();
const _coastalRainVecB = new THREE.Vector3();
const _coastalRainColor = new THREE.Color();

export interface CoastalRainProps {
  count?: number;
  areaSize?: number;
  speed?: number;
  opacity?: number;
  wind?: [number, number];
  gustStrength?: number;
  /** 0 (default) = legacy uniform drops; >0 widens per-drop size variation. */
  sizeVariation?: number;
  /** 0 (default) = legacy uniform streak length; >0 varies streak length. */
  lengthVariation?: number;
  /** Flashlight glint gain. Default 5.0 = legacy. */
  glintStrength?: number;
  /** Clear-rain mode: streaks stay near-transparent except where they catch
   * the flashlight (glint-gated alpha), like real rain at night. */
  clearRain?: boolean;
  fogDensity?: number;
  rainColor?: [number, number, number];
  flashlightOn?: boolean;
  lightPos?: [number, number, number];
  cameraDir?: [number, number, number];
  interiorCheck?: () => boolean;
  meshName?: string;
}

const rainVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uAreaSize;
  uniform float uViewportHeight;
  uniform vec3 uCameraPos;
  uniform vec2 uWind;
  uniform float uGustStrength;
  uniform float uSizeVariation;
  uniform float uLengthVariation;

  varying vec2 vUv;
  varying vec3 vRainWorldPos;
  varying vec3 vRainStreakDir;
  varying float vViewDist;
  varying float vWrapFade;
  varying float vDropCoverage;

  float random(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  void main() {
    vUv = uv;

    float particleId = float(gl_InstanceID);

    float halfArea = uAreaSize * 0.5;
    float rx = (random(particleId * 1.3) - 0.5) * uAreaSize;
    float rz = (random(particleId * 2.7) - 0.5) * uAreaSize;

    // Integrate the same slow gust for every drop, preserving a coherent gale.
    vec2 wind = uWind;
    vec2 gustAmp = vec2(1.1, 0.45) * uGustStrength;
    vec2 gustTravel = gustAmp * sin(uTime * 0.35);
    vec2 velocityXZ = wind + gustAmp * 0.35 * cos(uTime * 0.35);
    if (uSizeVariation > 0.001) {
      // Secondary faster gust octave with per-drop phase: breaks lockstep sheets.
      float gustPhase = random(particleId * 11.3 + 2.9) * 6.2831;
      float gust2 = sin(uTime * 0.93 + gustPhase) * uSizeVariation;
      gustTravel += gustAmp * 0.35 * gust2;
      velocityXZ += gustAmp * 0.32 * cos(uTime * 0.93 + gustPhase) * uSizeVariation;
    }
    float x = uCameraPos.x + mod(rx + wind.x * uTime + gustTravel.x - uCameraPos.x + halfArea, uAreaSize) - halfArea;
    float z = uCameraPos.z + mod(rz + wind.y * uTime + gustTravel.y - uCameraPos.z + halfArea, uAreaSize) - halfArea;

    float heightRange = 24.0;
    float fallSpeed = (6.0 + random(particleId) * 4.0) * uSpeed;
    // Optional per-drop variation (0 = legacy uniform behaviour, St Elmo-safe):
    // jitter fall speed so neighbouring drops do not move in lockstep.
    float dropJitter = random(particleId * 11.3 + 2.9);
    fallSpeed *= 1.0 + uSizeVariation * (dropJitter - 0.5) * 0.7;
    float phase = random(particleId * 3.1) * heightRange;
    float y = uCameraPos.y + mod(phase - uTime * fallSpeed - uCameraPos.y + 12.0, heightRange) - 12.0;

    vec3 basePos = vec3(x, y, z);
    vec3 relativePosition = abs(basePos - uCameraPos);
    vWrapFade = (1.0 - smoothstep(halfArea - 4.0, halfArea, max(relativePosition.x, relativePosition.z)))
      * (1.0 - smoothstep(9.0, 12.0, relativePosition.y));

    vec3 streakDir = vec3(velocityXZ.x, -fallSpeed, velocityXZ.y);
    vRainStreakDir = streakDir;

    vec3 toCamera = cameraPosition - basePos;
    vec3 viewNormal = toCamera / max(length(toCamera), 0.001);
    vec3 side = cross(normalize(streakDir), viewNormal);
    vec3 sideVector = length(side) > 0.0001 ? normalize(side) : vec3(1.0, 0.0, 0.0);

    float dropWidth = mix(0.0018, 0.0055, random(particleId * 5.7 + 0.4));
    if (uSizeVariation > 0.001) {
      // Wide size distribution: many fine drops, a few large ones (pow curve).
      float sizeR = random(particleId * 13.7 + 5.1);
      float variedWidth = mix(0.0015, 0.011, pow(sizeR, 1.6));
      dropWidth = mix(dropWidth, variedWidth, clamp(uSizeVariation, 0.0, 1.0));
    }
    float viewDepth = max(0.1, -(viewMatrix * vec4(basePos, 1.0)).z);
    float pixelWidth = 2.0 * viewDepth / max(projectionMatrix[1][1] * uViewportHeight, 1.0);
    float filteredWidth = max(dropWidth, pixelWidth * 0.8);
    vDropCoverage = dropWidth / filteredWidth;
    float exposure = mix(0.012, 0.022, random(particleId * 7.1 + 0.8));
    if (uLengthVariation > 0.001) {
      float lenR = random(particleId * 17.9 + 1.3);
      exposure *= mix(1.0, 0.45 + pow(lenR, 1.6) * 2.1, clamp(uLengthVariation, 0.0, 1.0));
    }
    vec3 localVertPos = sideVector * (position.x * filteredWidth)
      + streakDir * (position.y * exposure);
    vec3 finalWorldPos = basePos + localVertPos;

    vRainWorldPos = finalWorldPos;

    vec4 mvPosition = modelViewMatrix * vec4(finalWorldPos, 1.0);
    vViewDist = -mvPosition.z;

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const rainFragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform float uFogDensity;
  uniform vec3 uRainColor;
  uniform int uFlashlightOn;
  uniform vec3 uLightPos;
  uniform vec3 uCameraDir;
  uniform float uConeCosOuter;
  uniform float uConeCosInner;
  uniform float uConeRange;
  uniform float uGlintStrength;
  uniform float uClearMode;
  uniform vec3 uFlashGlintColor;
  uniform float uLightStrength;

  varying vec2 vUv;
  varying vec3 vRainWorldPos;
  varying vec3 vRainStreakDir;
  varying float vViewDist;
  varying float vWrapFade;
  varying float vDropCoverage;

  void main() {
    float centerDist = abs(vUv.x - 0.5) * 2.0;
    float edgeFade = exp(-centerDist * centerDist * 4.5) * (1.0 - smoothstep(0.65, 1.0, centerDist));
    float verticalFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
    float alpha = edgeFade * verticalFade * uOpacity * vDropCoverage;

    float fogFactor = exp(-pow(uFogDensity * vViewDist, 2.0));
    alpha *= fogFactor * vWrapFade;

    alpha *= smoothstep(0.35, 1.2, vViewDist);
    vec3 col = uRainColor;

    if (uFlashlightOn == 1) {
      vec3 toParticle = vRainWorldPos - uLightPos;
      float dist = length(toParticle);
      if (dist < uConeRange) {
        vec3 dirToParticle = toParticle / max(dist, 0.001);

        float cosTheta = dot(dirToParticle, uCameraDir);
        float spotlightFactor = smoothstep(0.0, 1.0, clamp((cosTheta - uConeCosOuter) / max(uConeCosInner - uConeCosOuter, 0.0001), 0.0, 1.0));

        float glint = (0.35 + 0.65 * pow(abs(dot(normalize(vRainStreakDir), -uCameraDir)), 2.0)) * uGlintStrength;
        float attenuation = 1.0 / (1.0 + dist * dist * 0.035);
        float rangeFade = 1.0 - smoothstep(uConeRange * 0.75, uConeRange, dist);
        col += uFlashGlintColor * glint * spotlightFactor * attenuation * rangeFade * uLightStrength;
      }
    }

    if (uClearMode > 0.5) {
      // Gate visibility on the flashlight glint term: clear streaks that
      // only materialise where light catches them.
      float glintVis = 0.0;
      if (uFlashlightOn == 1) {
        vec3 toParticle2 = vRainWorldPos - uLightPos;
        float dist2 = length(toParticle2);
        if (dist2 < uConeRange) {
          vec3 dir2 = toParticle2 / max(dist2, 0.001);
          float cosT2 = dot(dir2, uCameraDir);
          float spot2 = smoothstep(0.0, 1.0, clamp((cosT2 - uConeCosOuter) / max(uConeCosInner - uConeCosOuter, 0.0001), 0.0, 1.0));
          float glint2 = (0.35 + 0.65 * pow(abs(dot(normalize(vRainStreakDir), -uCameraDir)), 2.0));
          float atten2 = 1.0 / (1.0 + dist2 * dist2 * 0.035);
          float range2 = 1.0 - smoothstep(uConeRange * 0.75, uConeRange, dist2);
          glintVis = spot2 * atten2 * range2 * glint2 * uLightStrength;
        }
      }
      float clearGate = clamp(glintVis * 2.4, 0.0, 1.0);
      alpha *= 0.08 + 0.62 * clearGate;
      // Clear mode: never blow out to white; the streak is only as bright
      // as the light catching it, and stays faint away from the beam.
      col *= 0.30 + 0.70 * clearGate;
    }
    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.001) discard;
  }
`;

export const CoastalRain: React.FC<CoastalRainProps> = ({
  count = 1500,
  areaSize = 36,
  speed = 1.0,
  opacity = 0.35,
  wind = [-1.8, -0.75],
  gustStrength = 1.0,
  sizeVariation = 0,
  lengthVariation = 0,
  glintStrength = 5.0,
  clearRain = false,
  fogDensity = 0.038,
  rainColor = [0.09, 0.1, 0.1],
  flashlightOn = false,
  lightPos = [0, 2, 0],
  cameraDir = [0, 0, -1],
  interiorCheck,
  meshName = "coastal-rain",
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.frustumCulled = false;
      meshRef.current.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    }
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uAreaSize: { value: areaSize },
      uViewportHeight: { value: 1 },
      uOpacity: { value: opacity },
      uWind: { value: new THREE.Vector2(wind[0], wind[1]) },
      uGustStrength: { value: gustStrength },
      uSizeVariation: { value: sizeVariation },
      uLengthVariation: { value: lengthVariation },
      uFogDensity: { value: fogDensity },
      uRainColor: { value: new THREE.Vector3(rainColor[0], rainColor[1], rainColor[2]) },
      uFlashlightOn: { value: flashlightOn ? 1 : 0 },
      uLightPos: { value: _coastalRainVecA.set(...lightPos).clone() },
      uCameraDir: { value: _coastalRainVecB.set(...cameraDir).clone() },
      uCameraPos: { value: new THREE.Vector3() },
      uConeCosOuter: { value: Math.cos(Math.PI / 6) },
      uConeCosInner: { value: Math.cos(Math.PI / 8) },
      uConeRange: { value: 25.0 },
      uGlintStrength: { value: glintStrength },
      uClearMode: { value: clearRain ? 1 : 0 },
      uLightStrength: { value: 1 },
      uFlashGlintColor: { value: _coastalRainColor.set(0xd9f0ff).clone() },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const geom = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const currentOpacityRef = useRef(opacity);

  useFrame((state, delta) => {
    if (materialRef.current) {
      const u = materialRef.current.uniforms;
      u.uTime.value = state.clock.getElapsedTime();
      u.uSpeed.value = speed;
      u.uAreaSize.value = areaSize;
      u.uWind.value.set(wind[0], wind[1]);
      u.uGustStrength.value = gustStrength;
      u.uSizeVariation.value = sizeVariation;
      u.uLengthVariation.value = lengthVariation;
      u.uGlintStrength.value = glintStrength;
      u.uClearMode.value = clearRain ? 1 : 0;
      u.uFogDensity.value = fogDensity;
      u.uRainColor.value.set(rainColor[0], rainColor[1], rainColor[2]);

      const isInterior = interiorCheck ? interiorCheck() : false;
      const targetOpacity = isInterior ? 0.0 : opacity;
      currentOpacityRef.current = THREE.MathUtils.damp(
        currentOpacityRef.current,
        targetOpacity,
        6.0,
        Math.min(delta, 0.05),
      );
      u.uOpacity.value = currentOpacityRef.current;
      u.uViewportHeight.value = state.gl.domElement.height;
      const light = state.scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
      u.uFlashlightOn.value = light
        ? Number(light.visible && light.intensity > 0.01)
        : Number(flashlightOn);
      if (light) {
        light.getWorldPosition(u.uLightPos.value);
        light.target.getWorldPosition(_coastalRainVecB);
        u.uCameraDir.value.subVectors(_coastalRainVecB, u.uLightPos.value).normalize();
        u.uConeCosOuter.value = Math.cos(light.angle);
        u.uConeCosInner.value = Math.cos(light.angle * (1.0 - light.penumbra));
        u.uConeRange.value = light.distance;
        u.uFlashGlintColor.value.copy(light.color);
        u.uLightStrength.value = Math.min(2, Math.max(0, light.intensity / 650));
      } else {
        u.uLightPos.value.set(...lightPos);
        u.uCameraDir.value.set(...cameraDir);
      }
      u.uCameraPos.value.copy(state.camera.position);
    }
  });

  useEffect(() => {
    return () => {
      geom.dispose();
      materialRef.current?.dispose();
    };
  }, [geom]);

  return (
    <instancedMesh name={meshName} ref={meshRef} args={[geom, undefined, count]} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={rainVertexShader}
        fragmentShader={rainFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.NormalBlending}
      />
    </instancedMesh>
  );
};

export default CoastalRain;
