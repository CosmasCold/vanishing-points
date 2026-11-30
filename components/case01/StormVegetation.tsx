"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface CustomShaderUniforms {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uWindIntensity: { value: number };
  uTreeBaseY: { value: number };
}

interface StormVegetationProps {
  windIntensity?: number;
  windSpeed?: number;
}

const STORM_TREE_URL = "/objects/case01/vegetation/pine_tree_low-poly.glb";
const TARGET_TREE_HEIGHT = 2.8;

export default function StormVegetation({
  windIntensity = 1.0,
  windSpeed = 1.0,
}: StormVegetationProps) {
  const uniformsRef = useRef<CustomShaderUniforms | null>(null);
  const rootRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(STORM_TREE_URL);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#2a382b"),
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
      alphaTest: 0.45,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWindIntensity = { value: windIntensity };
      shader.uniforms.uTreeBaseY = { value: 0 };
      uniformsRef.current = shader.uniforms as CustomShaderUniforms;

      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform float uWindIntensity;
        uniform float uTreeBaseY;
        vec3 computeStormWind(vec3 position, vec3 worldPos, float heightFactor) {
          float verticalMask = smoothstep(0.02, 0.30, heightFactor);
          float gustWave = sin(uTime * 0.72 + worldPos.x * 0.10 + worldPos.z * 0.07);
          float gust = 0.5 + 0.5 * gustWave;
          float windStrength = 0.035 + gust * 0.11;
          float primaryWave = sin(uTime * 1.15 + worldPos.x * 0.24 + worldPos.z * 0.20) * verticalMask * windStrength;
          float secondaryWave = cos(uTime * 2.4 + position.y * 2.2 + worldPos.x * 0.3) * verticalMask * (windStrength * 0.22);
          float microFlutter = sin(uTime * 5.5 + worldPos.x * 5.0 + worldPos.z * 5.0) * verticalMask * 0.004;
          vec3 windDir = normalize(vec3(1.0, -0.08, 0.75));
          return windDir * (primaryWave + secondaryWave) + vec3(0.0, microFlutter, 0.0);
        }`
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 vStormWorldVertex = (modelMatrix * vec4(transformed, 1.0)).xyz;
        float stormHeightRatio = clamp((vStormWorldVertex.y - uTreeBaseY) / ${TARGET_TREE_HEIGHT.toFixed(1)}, 0.0, 1.0);
        transformed += computeStormWind(transformed, vStormWorldVertex, stormHeightRatio) * uWindIntensity;`
      );
    };

    mat.customProgramCacheKey = () => "storm-vegetation-world-height-wind-v3";
    return mat;
  }, []);

  const object = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    if (Number.isFinite(size.y) && size.y > 0.001) {
      clone.scale.multiplyScalar(TARGET_TREE_HEIGHT / size.y);
      clone.updateMatrixWorld(true);
      const normalizedBounds = new THREE.Box3().setFromObject(clone);
      const normalizedCenter = new THREE.Vector3();
      normalizedBounds.getCenter(normalizedCenter);
      clone.position.x -= normalizedCenter.x;
      clone.position.z -= normalizedCenter.z;
      clone.position.y -= normalizedBounds.min.y;
      clone.updateMatrixWorld(true);
    } else {
      console.warn(`[StormVegetation] Invalid bounds for ${STORM_TREE_URL}; hiding malformed asset.`);
      clone.visible = false;
    }

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = material;
      }
    });
    return clone;
  }, [scene, material]);

const tempTreeBasePos = new THREE.Vector3();
  const baseYSetRef = useRef(false);
  const lastWindIntensityRef = useRef<number | null>(null);

  useEffect(() => {
    baseYSetRef.current = false;
  }, [object]);

  useFrame((state) => {
    const uniforms = uniformsRef.current;
    if (!uniforms) return;
    uniforms.uTime.value = state.clock.getElapsedTime() * windSpeed;
    if (lastWindIntensityRef.current !== windIntensity) {
      uniforms.uWindIntensity.value = windIntensity;
      lastWindIntensityRef.current = windIntensity;
    }

    // The normalized tree's base is the root group's world-space Y. Using a
    // world-space height mask avoids relying on each GLB mesh's local origin.
    if (rootRef.current && !baseYSetRef.current) {
      rootRef.current.updateWorldMatrix(true, false);
      rootRef.current.getWorldPosition(tempTreeBasePos);
      uniforms.uTreeBaseY.value = tempTreeBasePos.y;
      baseYSetRef.current = true;
    }
  });

  return (
    <group ref={rootRef} name="storm-vegetation-root" userData={{ windIntensity, windSpeed }}>
      <primitive object={object} />
    </group>
  );
}

useGLTF.preload(STORM_TREE_URL);
