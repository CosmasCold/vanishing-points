"use client";

import React, { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const _stElmoRainVecA = new THREE.Vector3();
const _stElmoRainVecB = new THREE.Vector3();
const _stElmoRainColor = new THREE.Color();

export interface StElmoRainOptimizedProps {
  count?: number;
  areaSize?: number;
  speed?: number;
  opacity?: number;
  flashlightOn?: boolean;
  lightPos?: [number, number, number];
  cameraDir?: [number, number, number];
}

const rainVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uAreaSize;
  uniform float uViewportHeight;
  uniform vec3 uCameraPos;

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
    vec2 wind = vec2(-1.8, -0.75);
    vec2 gustTravel = vec2(1.1, 0.45) * sin(uTime * 0.35);
    vec2 velocityXZ = wind + vec2(0.385, 0.1575) * cos(uTime * 0.35);
    float x = uCameraPos.x + mod(rx + wind.x * uTime + gustTravel.x - uCameraPos.x + halfArea, uAreaSize) - halfArea;
    float z = uCameraPos.z + mod(rz + wind.y * uTime + gustTravel.y - uCameraPos.z + halfArea, uAreaSize) - halfArea;

    float heightRange = 24.0;
    float fallSpeed = (6.0 + random(particleId) * 4.0) * uSpeed;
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
    // Front-face normal must point toward the camera; the former cross order
    // back-face culled every streak. Guard the rare view parallel to rainfall.
    vec3 side = cross(normalize(streakDir), viewNormal);
    vec3 sideVector = length(side) > 0.0001 ? normalize(side) : vec3(1.0, 0.0, 0.0);
    
    // A short photographic exposure turns terminal velocity into streak length.
    // Keep subpixel drops visible without giving distant rain a thick white core:
    // widen to a fraction of a pixel and conserve coverage in the fragment alpha.
    float dropWidth = mix(0.0018, 0.0055, random(particleId * 5.7 + 0.4));
    float viewDepth = max(0.1, -(viewMatrix * vec4(basePos, 1.0)).z);
    float pixelWidth = 2.0 * viewDepth / max(projectionMatrix[1][1] * uViewportHeight, 1.0);
    float filteredWidth = max(dropWidth, pixelWidth * 0.8);
    vDropCoverage = dropWidth / filteredWidth;
    float exposure = mix(0.012, 0.022, random(particleId * 7.1 + 0.8));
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
  uniform int uFlashlightOn;
  uniform vec3 uLightPos;
  uniform vec3 uCameraDir;
  uniform float uConeCosOuter;
  uniform float uConeCosInner;
  uniform float uConeRange;
  uniform float uGlintStrength;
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

    float fogFactor = exp(-pow(0.038 * vViewDist, 2.0));
    alpha *= fogFactor * vWrapFade;

    alpha *= smoothstep(0.35, 1.2, vViewDist);
    vec3 col = vec3(0.09, 0.10, 0.10);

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

    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.001) discard;
  }
`;

export const StElmoRainOptimized: React.FC<StElmoRainOptimizedProps> = ({
  count = 1500,
  areaSize = 36,
  speed = 1.0,
  opacity = 0.35,
  flashlightOn = false,
  lightPos = [0, 2, 0],
  cameraDir = [0, 0, -1],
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
      uFlashlightOn: { value: flashlightOn ? 1 : 0 },
      uLightPos: { value: _stElmoRainVecA.set(...lightPos).clone() },
      uCameraDir: { value: _stElmoRainVecB.set(...cameraDir).clone() },
      uCameraPos: { value: new THREE.Vector3() },
      uConeCosOuter: { value: Math.cos(Math.PI / 6) },
      uConeCosInner: { value: Math.cos(Math.PI / 8) },
      uConeRange: { value: 25.0 },
      uGlintStrength: { value: 5.0 },
      uLightStrength: { value: 1 },
      uFlashGlintColor: { value: _stElmoRainColor.set(0xd9f0ff).clone() },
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

      const controls = typeof window !== "undefined" ? (window as unknown as {
        __stElmoSubsceneActive?: boolean;
        __stElmoIsInterior?: boolean;
        __stElmoCameraControls?: { isInterior?: () => boolean };
      }) : undefined;
      const isInterior = Boolean(
        controls?.__stElmoSubsceneActive ||
          controls?.__stElmoIsInterior ||
          controls?.__stElmoCameraControls?.isInterior?.()
      );

      const targetOpacity = isInterior ? 0.0 : opacity;
      currentOpacityRef.current = THREE.MathUtils.damp(
        currentOpacityRef.current,
        targetOpacity,
        6.0,
        Math.min(delta, 0.05)
      );
      u.uOpacity.value = currentOpacityRef.current;
      u.uViewportHeight.value = state.gl.domElement.height;
      const light = state.scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
      u.uFlashlightOn.value = light ? Number(light.visible && light.intensity > 0.01) : Number(flashlightOn);
      if (light) {
        light.getWorldPosition(u.uLightPos.value);
        light.target.getWorldPosition(_stElmoRainVecB);
        u.uCameraDir.value.subVectors(_stElmoRainVecB, u.uLightPos.value).normalize();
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
    <instancedMesh name="st-elmo-rain" ref={meshRef} args={[geom, undefined, count]} frustumCulled={false}>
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

export default StElmoRainOptimized;
