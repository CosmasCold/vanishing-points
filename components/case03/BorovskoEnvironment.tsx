"use client";

import { useMemo, useRef, useEffect, useLayoutEffect, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Environment, useGLTF, useTexture } from "@react-three/drei";
import BorovskoVictorianLamp from "./BorovskoVictorianLamp";
import FlashlightRig, { DEFAULT_FLASHLIGHT_CONFIG } from "../shared/FlashlightRig";
import BorovskoReservoirWater from "./BorovskoReservoirWater";
import BorovskoColdBreath from "./BorovskoColdBreath";
import BorovskoSubmergedFish from "./BorovskoSubmergedFish";
import BorovskoSuspendedSediment from "./BorovskoSuspendedSediment";
import BorovskoDistantBirds from "./BorovskoDistantBirds";
import BorovskoFallingLeaves from "./BorovskoFallingLeaves";
import BorovskoMidges from "./BorovskoMidges";
import BorovskoVolumetricMist from "./BorovskoVolumetricMist";
import BorovskoWaterFlotsam from "./BorovskoWaterFlotsam";
import { BRIDGE_APPROACH_GLSL } from "./BorovskoBridgeApproach";
import { useGlobalWind } from "@/hooks/useGlobalWind";
import BorovskoValleyTerrain, {
  nearShorelineZ,
  nearShoreHeight,
  getValleyElevation,
  BRIDGE_Y_OFFSET,
} from "./BorovskoValleyTerrain";
import { applyWorldSpaceSurfaceCoupler } from "@/components/shared/WorldSpaceSurfaceCoupler";
import {
  registerBorovskoShader,
  updateBorovskoSharedUniforms,
} from "./BorovskoSharedUniforms";

export { nearShorelineZ, nearShoreHeight, getValleyElevation, BRIDGE_Y_OFFSET };

const BRIDGE_LENGTH = 213.2;
const BRIDGE_START_Z = 50;
const BRIDGE_END_Z = BRIDGE_START_Z - BRIDGE_LENGTH;
const BRIDGE_CENTER_Z = (BRIDGE_START_Z + BRIDGE_END_Z) * 0.5;

const CARRIAGEWAY_WIDTH = 10.6;
const CARRIAGEWAY_HALF = CARRIAGEWAY_WIDTH * 0.5;
const CARRIAGEWAY_CENTERS = [-5.7, 5.7] as const;

const SLAB_TOP_Y = 0.03;
const SLAB_BOTTOM_Y = -0.37;
const GIRDER_BOTTOM_Y = -1.47;
const ROAD_LEVEL_Y = 0.11;
const GIRDER_OFFSETS = [-2.75, 0, 2.75] as const;
const GIRDER_WIDTH = 0.9;
const PARAPET_WALL_TOP_Y = 1.02;
const PARAPET_TOP_Y = 1.22;
const PARAPET_THICKNESS = 0.35;
const PARAPET_BASE_TOP_Y = 0.44;
const BALUSTER_RADIUS = 0.075;
const BALUSTER_PITCH = 0.44;
const MEDIAN_HALF_WIDTH = 0.5;

const ARCH_SPAN = 100;
const ARCH_HALF_SPAN = ARCH_SPAN * 0.5;
const ARCH_RISE = 18.5;
const ARCH_CROWN_TOP_Y = -1.45;
const ARCH_RIB_WIDTH = 3.6;
const ARCH_RIB_OFFSETS = [-2.75, 2.75] as const;
const ARCH_CROWN_THICKNESS = 0.7;
const ARCH_SPRING_THICKNESS = 1.3;

const NEAR_APPROACH_BAYS = 2;
const FAR_APPROACH_BAYS = 5;
const APPROACH_BAY = (BRIDGE_LENGTH - ARCH_SPAN) / (NEAR_APPROACH_BAYS + FAR_APPROACH_BAYS);
const ARCH_NEAR_Z = BRIDGE_START_Z - NEAR_APPROACH_BAYS * APPROACH_BAY;
const ARCH_FAR_Z = ARCH_NEAR_Z - ARCH_SPAN;
const ARCH_CENTER_Z = (ARCH_NEAR_Z + ARCH_FAR_Z) * 0.5;

export const WATER_LEVEL = -6.5;

export function applyBridgeWetness(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  waterLevel: number = WATER_LEVEL,
) {
  const previousOnBeforeCompile = material.onBeforeCompile?.bind(material);
  const previousCacheKey = material.customProgramCacheKey?.bind(material);

  material.onBeforeCompile = (shader, renderer) => {
    if (previousOnBeforeCompile) {
      previousOnBeforeCompile(shader, renderer);
    }

    shader.uniforms.uBridgeWetWaterLevel = { value: waterLevel };

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vBridgeWetWorldPosition;
      varying vec3 vBridgeWetWorldNormal;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vec4 bridgeWetLocalPos = vec4(transformed, 1.0);
      vec3 bridgeWetLocalNorm = normal;
      #ifdef USE_INSTANCING
        bridgeWetLocalPos = instanceMatrix * bridgeWetLocalPos;
        vec3 invScale = 1.0 / vec3(
          max(length(instanceMatrix[0].xyz), 0.0001),
          max(length(instanceMatrix[1].xyz), 0.0001),
          max(length(instanceMatrix[2].xyz), 0.0001)
        );
        bridgeWetLocalNorm = mat3(instanceMatrix) * (normal * invScale);
      #endif
      vBridgeWetWorldPosition = (modelMatrix * bridgeWetLocalPos).xyz;
      vBridgeWetWorldNormal = normalize((modelMatrix * vec4(bridgeWetLocalNorm, 0.0)).xyz);`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vBridgeWetWorldPosition;
      varying vec3 vBridgeWetWorldNormal;
      uniform float uBridgeWetWaterLevel;

      vec4 bwPermute(vec4 x) {
        return mod(((x * 34.0) + 1.0) * x, 289.0);
      }
      vec4 bwTaylorInvSqrt(vec4 r) {
        return 1.79284291400159 - 0.85373472095314 * r;
      }

      float bridgeWetSimplex3D(vec3 v) {
        const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

        vec3 i  = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);

        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);

        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;

        i = mod(i, 289.0);
        vec4 p = bwPermute(bwPermute(bwPermute(
                  i.z + vec4(0.0, i1.z, i2.z, 1.0))
                + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                + i.x + vec4(0.0, i1.x, i2.x, 1.0));

        float n_ = 1.0 / 7.0;
        vec3 ns = n_ * D.wyz - D.xzx;

        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);

        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);

        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);

        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));

        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);

        vec4 norm = bwTaylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
        p0 *= norm.x;
        p1 *= norm.y;
        p2 *= norm.z;
        p3 *= norm.w;

        vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
        m = m * m;
        float raw = 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
        return clamp(0.5 + 0.5 * raw, 0.0, 1.0);
      }

      float bridgeWetTriplanarNoise(vec3 p, vec3 n) {
        vec3 weights = abs(normalize(n));
        weights = pow(weights, vec3(3.0));
        weights /= max(dot(weights, vec3(1.0)), 0.0001);
        float xSample = bridgeWetSimplex3D(vec3(p.z * 1.8, p.y * 0.35, p.x * 1.8));
        float ySample = bridgeWetSimplex3D(vec3(p.x * 1.8, p.z * 1.8, p.y * 0.35));
        float zSample = bridgeWetSimplex3D(vec3(p.x * 1.8, p.y * 0.35, p.z * 1.8));
        return xSample * weights.x + ySample * weights.y + zSample * weights.z;
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      {
        vec3 bwp = vBridgeWetWorldPosition;
        vec3 bwn = normalize(vBridgeWetWorldNormal);
        float hAboveWater = bwp.y - uBridgeWetWaterLevel;

        float capWave = bridgeWetSimplex3D(vec3(bwp.xz * 1.8, bwp.y * 3.5));
        float capLimit = 1.8 + (capWave - 0.5) * 0.45;
        float capSoak = 0.0;
        if (hAboveWater <= 0.0) {
          capSoak = 1.0;
        } else if (hAboveWater <= capLimit) {
          capSoak = smoothstep(capLimit, 0.0, hAboveWater);
        }

        float dampNoiseVal = bridgeWetTriplanarNoise(bwp, bwn);
        float dampMask = smoothstep(0.35, 0.75, dampNoiseVal);
        vec3 dampenedColor = pow(max(diffuseColor.rgb, vec3(0.001)), vec3(1.15)) * (1.0 - 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, dampenedColor, dampMask * (1.0 - capSoak));

        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.42, capSoak);
      }`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      {
        vec3 bwp = vBridgeWetWorldPosition;
        vec3 bwn = normalize(vBridgeWetWorldNormal);
        float hAboveWater = bwp.y - uBridgeWetWaterLevel;

        float dampNoiseVal = bridgeWetTriplanarNoise(bwp, bwn);
        float dampMask = smoothstep(0.35, 0.75, dampNoiseVal);
        roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor, 0.32, 0.78), dampMask);

        if (abs(bwn.y) < 0.70) {
          roughnessFactor = max(roughnessFactor, 0.30);
        }

        float capWave = bridgeWetSimplex3D(vec3(bwp.xz * 1.8, bwp.y * 3.5));
        float capLimit = 1.8 + (capWave - 0.5) * 0.45;
        float capSoak = (hAboveWater <= 0.0) ? 1.0 : ((hAboveWater <= capLimit) ? smoothstep(capLimit, 0.0, hAboveWater) : 0.0);
        roughnessFactor = mix(roughnessFactor, 0.22, capSoak);

        float puddleNoise = bridgeWetSimplex3D(vec3(bwp.xz * 0.22, 19.4));
        if (bwn.y > 0.92 && puddleNoise > 0.68) {
          float puddleMask = smoothstep(0.68, 0.82, puddleNoise) * smoothstep(0.92, 0.96, bwn.y);
          roughnessFactor = mix(roughnessFactor, 0.08, puddleMask);
        }
      }`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      {
        vec3 bwp = vBridgeWetWorldPosition;
        vec3 bwn = normalize(vBridgeWetWorldNormal);
        float puddleNoise = bridgeWetSimplex3D(vec3(bwp.xz * 0.22, 19.4));
        if (bwn.y > 0.92 && puddleNoise > 0.68) {
          float puddleMask = smoothstep(0.68, 0.82, puddleNoise) * smoothstep(0.92, 0.96, bwn.y);
          vec3 viewUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          normal = normalize(mix(normal, viewUp, 0.75 * puddleMask));
        }
      }`,
    );
  };

  material.customProgramCacheKey = () =>
    `${previousCacheKey ? previousCacheKey() : material.type}-bridge-wetness-v3`;
  material.needsUpdate = true;
  return material;
}

function archExtradosY(z: number) {
  const t = THREE.MathUtils.clamp((z - ARCH_CENTER_Z) / ARCH_HALF_SPAN, -1, 1);
  return ARCH_CROWN_TOP_Y - ARCH_RISE * t * t;
}

function archIntradosY(z: number) {
  const t = Math.abs((z - ARCH_CENTER_Z) / ARCH_HALF_SPAN);
  const thickness =
    ARCH_CROWN_THICKNESS +
    (ARCH_SPRING_THICKNESS - ARCH_CROWN_THICKNESS) * Math.pow(t, 1.6);
  return archExtradosY(z) - thickness;
}

function createParapetCopingGeometry(
  width = 0.46,
  height = 0.23,
  length = BRIDGE_LENGTH,
  chamferTop = 0.035,
  chamferBot = 0.018,
) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + chamferTop, hh);
  shape.lineTo(hw - chamferTop, hh);
  shape.lineTo(hw, hh - chamferTop);
  shape.lineTo(hw, -hh + chamferBot);
  shape.lineTo(hw - chamferBot, -hh);
  shape.lineTo(-hw + chamferBot, -hh);
  shape.lineTo(-hw, -hh + chamferBot);
  shape.lineTo(-hw, hh - chamferTop);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -length * 0.5);
  geom.computeVertexNormals();
  return geom;
}

function createParapetCurbGeometry(
  width = 0.35,
  height = 0.42,
  length = BRIDGE_LENGTH,
  chamferTop = 0.035,
  chamferBot = 0.015,
) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + chamferTop, hh);
  shape.lineTo(hw - chamferTop, hh);
  shape.lineTo(hw, hh - chamferTop);
  shape.lineTo(hw, -hh + chamferBot);
  shape.lineTo(hw - chamferBot, -hh);
  shape.lineTo(-hw + chamferBot, -hh);
  shape.lineTo(-hw, -hh + chamferBot);
  shape.lineTo(-hw, hh - chamferTop);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -length * 0.5);
  geom.computeVertexNormals();
  return geom;
}

function createVerticalMemberGeometry(c = 0.045) {
  const hw = 0.5;
  const hd = 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -0.5);
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

function createHorizontalMemberGeometry(c = 0.045) {
  const hh = 0.5;
  const hd = 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hh + c, -hd);
  shape.lineTo(hh - c, -hd);
  shape.lineTo(hh, -hd + c);
  shape.lineTo(hh, hd - c);
  shape.lineTo(hh - c, hd);
  shape.lineTo(-hh + c, hd);
  shape.lineTo(-hh, hd - c);
  shape.lineTo(-hh, -hd + c);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -0.5);
  geom.rotateY(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

function makeMatrixAttribute(
  entries: Array<{ position: THREE.Vector3; scale?: THREE.Vector3; rotation?: THREE.Quaternion }>
) {
  const values = new Float32Array(entries.length * 16);
  const matrix = new THREE.Matrix4();
  const identityRotation = new THREE.Quaternion();
  const unitScale = new THREE.Vector3(1, 1, 1);

  entries.forEach((entry, index) => {
    matrix.compose(
      entry.position,
      entry.rotation ?? identityRotation,
      entry.scale ?? unitScale,
    );
    matrix.toArray(values, index * 16);
  });

  return new THREE.InstancedBufferAttribute(values, 16);
}

function BridgeGeometry() {
  // Same cached source as the bank; never mutate its texture transform here.
  const approachSoil = useTexture("/objects/case03/textures/forest_leaves_02_diffuse_2k.jpg");
  const [
    concreteColor,
    concreteNormal,
    concreteRoughness,
    concreteDisplacement,
    mossColor,
    mossNormal,
    mossRoughness,
  ] = useTexture([
    "/textures/case03/concrete_floor_damaged_01_diff_2k.jpg",
    "/textures/case03/concrete_floor_damaged_01_nor_gl_2k.jpg",
    "/textures/case03/concrete_floor_damaged_01_arm_2k.jpg",
    "/textures/case03/Concrete012_2K-JPG_Displacement.jpg",
    "/textures/case01/mixedmoss/mixedmoss-albedo2.png",
    "/textures/case01/mixedmoss/mixedmoss-normal2.png",
    "/textures/case01/mixedmoss/mixedmoss-roughness.png",
  ]);

  const configureConcreteTexture = (tex: THREE.Texture, srgb = false, repeat = 1) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 16;
    tex.needsUpdate = true;
    return tex;
  };

  useMemo(() => {
    configureConcreteTexture(concreteColor, true, 1);
    configureConcreteTexture(concreteNormal, false, 1);
    configureConcreteTexture(concreteRoughness, false, 1);
    configureConcreteTexture(concreteDisplacement, false, 1);
    configureConcreteTexture(mossColor, true, 4);
    configureConcreteTexture(mossNormal, false, 4);
    configureConcreteTexture(mossRoughness, false, 4);
  }, [
    concreteColor,
    concreteNormal,
    concreteRoughness,
    concreteDisplacement,
    mossColor,
    mossNormal,
    mossRoughness,
  ]);

  const applyBridgeShader = (mat: THREE.MeshPhysicalMaterial, isDeck = false, isFascia = false, isRailing = false) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCameraUnderwater = { value: 0 };
      shader.uniforms.uCameraPosition = { value: new THREE.Vector3() };
      shader.uniforms.uDisplacementMap = { value: concreteDisplacement };
      shader.uniforms.uMossMap = { value: mossColor };
      shader.uniforms.uMossNormalMap = { value: mossNormal };
      shader.uniforms.uMossRoughnessMap = { value: mossRoughness };
      shader.uniforms.uRoughnessMap = { value: concreteRoughness };
      shader.uniforms.uBridgeTime = { value: 0 };
      shader.uniforms.uBridgeGrimeStrength = { value: 1 };
      shader.uniforms.uApproachSoil = { value: approachSoil };
      registerBorovskoShader(shader);
      mat.userData.shader = shader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;`
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 bridgeLocalPos = vec4(transformed, 1.0);
        vec3 bridgeLocalNormal = normal;
        #ifdef USE_INSTANCING
          bridgeLocalPos = instanceMatrix * bridgeLocalPos;
          vec3 invScale = 1.0 / vec3(
            max(length(instanceMatrix[0].xyz), 0.0001),
            max(length(instanceMatrix[1].xyz), 0.0001),
            max(length(instanceMatrix[2].xyz), 0.0001)
          );
          bridgeLocalNormal = mat3(instanceMatrix) * (normal * invScale * invScale);
        #endif
        vWorldPos = (modelMatrix * bridgeLocalPos).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * bridgeLocalNormal);`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        uniform float uCameraUnderwater;
        uniform vec3 uCameraPosition;
        uniform sampler2D uDisplacementMap;
        uniform sampler2D uMossMap;
        uniform sampler2D uMossNormalMap;
        uniform sampler2D uMossRoughnessMap;
        uniform sampler2D uRoughnessMap;
        uniform float uBridgeTime;
        uniform float uBridgeGrimeStrength;
        ${BRIDGE_APPROACH_GLSL}

        float bHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float bNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(bHash(i), bHash(i + vec2(1.0, 0.0)), f.x),
            mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float bFbm(vec2 p) {
          return bNoise(p) * 0.52 + bNoise(p * 2.15 + 3.14) * 0.28 + bNoise(p * 4.65 + 7.82) * 0.14 + bNoise(p * 9.8 + 1.2) * 0.06;
        }`
      );

      // FULL 3-AXIS TRIPLANAR MAPPING FOR ALL SURFACES (DECK, GIRDERS, PIERS, ARCH RIBS, PARAPETS)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 geoNorm = cross(dFdx(vWorldPos), dFdy(vWorldPos));
          vec3 N_diff = length(geoNorm) > 1e-6 ? normalize(geoNorm) : normalize(vWorldNormal);
          if (dot(N_diff, vWorldNormal) < 0.0) N_diff = -N_diff;

          vec3 blendWeight = abs(N_diff);
          blendWeight = max(vec3(0.0), blendWeight - 0.12);
          blendWeight = pow(blendWeight, vec3(3.5));
          blendWeight /= max(dot(blendWeight, vec3(1.0)), 0.0001);

          float texScale = 0.25;
          vec2 uvTop = vWorldPos.xz * texScale;
          vec2 uvSideX = vec2(vWorldPos.z * sign(N_diff.x), vWorldPos.y) * texScale;
          vec2 uvSideZ = vec2(vWorldPos.x * -sign(N_diff.z), vWorldPos.y) * texScale;

          vec4 texTop = texture2D(map, uvTop);
          vec4 texSideX = texture2D(map, uvSideX);
          vec4 texSideZ = texture2D(map, uvSideZ);
          vec4 baseConcrete = texSideX * blendWeight.x + texTop * blendWeight.y + texSideZ * blendWeight.z;

          float dispTop = texture2D(uDisplacementMap, uvTop).r;
          float dispSideX = texture2D(uDisplacementMap, uvSideX).r;
          float dispSideZ = texture2D(uDisplacementMap, uvSideZ).r;
          float baseDisp = dispSideX * blendWeight.x + dispTop * blendWeight.y + dispSideZ * blendWeight.z;

          vec4 blendedTex = baseConcrete;
          blendedTex.rgb *= (0.92 + baseDisp * 0.16);
          diffuseColor *= blendedTex;
        #endif`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wp = vWorldPos;
        vec3 wn = normalize(vWorldNormal);
        float isTop = smoothstep(0.55, 0.90, wn.y);
        float isVertical = 1.0 - abs(wn.y);
        float underside = 1.0 - smoothstep(-0.90, -0.30, wn.y);
        float edgeDist = min(abs(abs(wp.x) - 0.5), abs(abs(wp.x) - 10.65));
        float uSide = abs(wn.x) > abs(wn.z) ? wp.z : wp.x;

        float boardSpacing = 0.62;
        float boardLine = smoothstep(0.012, 0.002, abs(fract(wp.y / boardSpacing + bNoise(vec2(uSide * 0.12, wp.y * 0.08)) * 0.05) * boardSpacing - boardSpacing * 0.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.92, boardLine * isVertical * 0.20);

        float jointNear = smoothstep(0.08, 0.005, abs(wp.z - 50.0));
        float jointArchNear = smoothstep(0.10, 0.01, abs(wp.z - (${ARCH_NEAR_Z.toFixed(2)})));
        float jointArchFar = smoothstep(0.10, 0.01, abs(wp.z - (${ARCH_FAR_Z.toFixed(2)})));
        float structuralJoint = max(jointNear, max(jointArchNear, jointArchFar));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, structuralJoint * 0.60);

        float crackNoise = bFbm(vec2(uSide * 0.85, wp.y * 0.85));
        float crackField = abs(bNoise(vec2(uSide * 1.5, wp.y * 1.5)) - bNoise(vec2(uSide * 1.5 + 4.7, wp.y * 1.5 + 2.3)));
        float rawCracks = smoothstep(0.045, 0.005, crackField);
        float crackMask = rawCracks * smoothstep(0.40, 0.70, crackNoise) * isVertical;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.75, crackMask * 0.50);

        float uMeander = uSide + bNoise(vec2(uSide * 0.22, wp.y * 0.18)) * 0.38;
        float dripOrigin = smoothstep(0.36, 0.76, bNoise(vec2(uMeander * 0.48, 3.4))) * (0.45 + 0.55 * bFbm(vec2(uMeander * 0.18, wp.y * 0.12)));
        float narrowStreak = pow(max(0.0, 1.0 - abs(fract(uMeander * 0.42) * 2.0 - 1.0)), 7.0);
        float runoffCombined = narrowStreak * dripOrigin * isVertical;
        float runoffIntensity = clamp(runoffCombined * 0.60, 0.0, 0.50);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.65, runoffIntensity);

        float dWater = wp.y - (-6.50);
        float capRise = smoothstep(1.6, 0.0, dWater);

        float grimeNoise = mix(bFbm(vec2(uSide * 0.22, wp.y * 0.22)), bFbm(wp.xz * 0.22), isTop);
        float recessGrime = underside * 0.50 * (0.6 + 0.4 * grimeNoise);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.70, clamp(recessGrime * 0.50, 0.0, 0.60));

        // PRESERVED PUDDLES
        float puddleMask = 0.0;
        ${isDeck ? `
          if (isTop > 0.4) {
            float jointDist = abs(fract((wp.z - 50.0) / 6.0 + 0.5) * 6.0 - 3.0);
            float jointGroove = smoothstep(0.06, 0.005, jointDist);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.40, jointGroove * 0.70);

            if (abs(wp.x) > 0.5 && abs(wp.x) < 10.65) {
              float uLane = (abs(wp.x) - 0.5) / 10.15;
              float track1 = smoothstep(0.15, 0.0, abs(uLane - 0.28));
              float track2 = smoothstep(0.15, 0.0, abs(uLane - 0.72));
              float wheelTrack = max(track1, track2);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.82, wheelTrack * 0.40);
            }

            float pMacro = bNoise(wp.xz * 0.18) * 0.62 + bNoise(wp.xz * 0.42 + vec2(8.3, -4.7)) * 0.38;
            float pMicro = bNoise(wp.xz * 1.55 + vec2(2.4, 6.1));
            float pThreshold = 0.62 + (pMicro - 0.5) * 0.08;
            puddleMask = smoothstep(pThreshold, pThreshold + 0.09, pMacro) * isTop;

            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62, puddleMask);
          }
        ` : ''}

        float capNoise = bNoise(vec2(uSide * 1.8, wp.y * 3.5));
        float capLimit = 1.8 + (capNoise - 0.5) * 0.45;
        float capSoak = 0.0;
        if (dWater <= 0.0) {
          capSoak = 1.0;
        } else if (dWater <= capLimit) {
          capSoak = smoothstep(capLimit, 0.0, dWater);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.76, capSoak);

        float dampTop = bNoise(wp.xz * 1.8);
        float dampSideX = bNoise(vec2(wp.z * 1.8, wp.y * 1.8));
        float dampSideZ = bNoise(vec2(wp.x * 1.8, wp.y * 1.8));
        vec3 dWeights = abs(wn);
        dWeights = pow(dWeights, vec3(3.0));
        dWeights /= max(dot(dWeights, vec3(1.0)), 0.0001);
        float dampVal = dampSideX * dWeights.x + dampTop * dWeights.y + dampSideZ * dWeights.z;
        float dampMask = smoothstep(0.35, 0.75, dampVal);
        vec3 dampColor = diffuseColor.rgb * 0.82;
        diffuseColor.rgb = mix(diffuseColor.rgb, dampColor, dampMask * (1.0 - capSoak * 0.6));

        float wetnessFactor = clamp(
          max(
            max(capSoak, capRise * 0.72),
            max(dampMask * (1.0 - capSoak * 0.6), max(runoffIntensity, puddleMask))
          ),
          0.0,
          1.0
        );

        // Deposits collect in the source concrete's height-map recesses, actual
        // structural joints and sheltered deck/parapet feet. Open slab faces
        // retain their authored variation rather than acquiring uniform dirt.
        float concretePit = 0.0;
        #ifdef USE_MAP
          concretePit = 1.0 - smoothstep(0.18, 0.48, baseDisp);
        #endif
        float roadCornerHeight = exp(-abs(wp.y - ${(ROAD_LEVEL_Y + BRIDGE_Y_OFFSET).toFixed(3)}) * 5.5);
        float parapetFoot = exp(-abs(abs(wp.x) - 10.65) * 7.0);
        float medianFoot = exp(-abs(abs(wp.x) - 0.50) * 8.0);
        float contactDirt = max(parapetFoot, medianFoot) * roadCornerHeight;
        float shelteredSoil = underside * smoothstep(0.22, 0.68, grimeNoise);
        float seamDirt = max(structuralJoint, crackMask) * (0.45 + concretePit * 0.55);
        float pitDirt = concretePit * (0.10 + underside * 0.35 + isVertical * 0.12);
        float deposit = clamp(max(contactDirt * 0.88, max(shelteredSoil * 0.76,
          max(seamDirt * 0.85, pitDirt))), 0.0, 0.90);
        // Puddle coverage is authoritative: preserve its albedo, specular lobe,
        // flattened normals and ripple animation. Moisture still coats deposits.
        deposit *= (1.0 - puddleMask) * clamp(uBridgeGrimeStrength, 0.0, 1.0);
        vec3 depositTint = mix(vec3(0.27, 0.25, 0.20), vec3(0.43, 0.44, 0.33),
          clamp(capSoak * 0.55 + grimeNoise * 0.30, 0.0, 1.0));
        diffuseColor.rgb *= mix(vec3(1.0), depositTint, deposit);
        float approachDeposit = bridgeApproachCoverage(wp.xz) * isTop *
          (1.0 - smoothstep(0.08, 0.30, abs(wp.y - ${(ROAD_LEVEL_Y + BRIDGE_Y_OFFSET).toFixed(3)}))) * (1.0 - puddleMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, bridgeApproachSoil(wp.xz), approachDeposit);`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec3 rGeo = cross(dFdx(vWorldPos), dFdy(vWorldPos));
          vec3 rNorm = length(rGeo) > 1e-6 ? normalize(rGeo) : wn;
          if (dot(rNorm, wn) < 0.0) rNorm = -rNorm;
          vec3 rWeight = abs(rNorm);
          rWeight = pow(rWeight, vec3(3.5));
          rWeight /= max(dot(rWeight, vec3(1.0)), 0.0001);

          float rTop = texture2D(uRoughnessMap, wp.xz * 0.25).g;
          float rSideX = texture2D(uRoughnessMap, vec2(wp.z * sign(rNorm.x), wp.y) * 0.25).g;
          float rSideZ = texture2D(uRoughnessMap, vec2(wp.x * -sign(rNorm.z), wp.y) * 0.25).g;
          float texRoughness = rSideX * rWeight.x + rTop * rWeight.y + rSideZ * rWeight.z;
          roughnessFactor = roughness * (0.70 + texRoughness * 0.30);
        #endif

        roughnessFactor = mix(roughnessFactor, 0.22, capSoak);
        roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor, 0.35, 0.75), dampMask);

        if (isVertical > 0.40) {
          roughnessFactor = max(roughnessFactor, 0.32);
        }

        if (wn.y > 0.85 && puddleMask > 0.0) {
          roughnessFactor = mix(roughnessFactor, 0.04, puddleMask);
        }`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP
          vec3 nGeo = cross(dFdx(vWorldPos), dFdy(vWorldPos));
          vec3 N_norm = length(nGeo) > 1e-6 ? normalize(nGeo) : wn;
          if (dot(N_norm, wn) < 0.0) N_norm = -N_norm;
          vec3 normWeight = abs(N_norm);
          normWeight = max(vec3(0.0), normWeight - 0.12);
          normWeight = pow(normWeight, vec3(3.5));
          normWeight /= max(dot(normWeight, vec3(1.0)), 0.0001);

          vec3 tNormY = texture2D(normalMap, wp.xz * 0.25).xyz * 2.0 - 1.0;
          tNormY.xy *= 0.80;
          vec3 wNormY = vec3(tNormY.x, tNormY.z * sign(N_norm.y), tNormY.y);

          vec3 tNormX = texture2D(normalMap, vec2(wp.z * sign(N_norm.x), wp.y) * 0.25).xyz * 2.0 - 1.0;
          tNormX.xy *= 0.80;
          vec3 wNormX = vec3(tNormX.z * sign(N_norm.x), tNormX.y, tNormX.x * sign(N_norm.x));

          vec3 tNormZ = texture2D(normalMap, vec2(wp.x * -sign(N_norm.z), wp.y) * 0.25).xyz * 2.0 - 1.0;
          tNormZ.xy *= 0.80;
          vec3 wNormZ = vec3(-tNormZ.x * sign(N_norm.z), tNormZ.y, tNormZ.z * sign(N_norm.z));

          vec3 worldPerturbedNormal = normalize(wNormX * normWeight.x + wNormY * normWeight.y + wNormZ * normWeight.z);
          vec3 wPerturb = worldPerturbedNormal - N_norm;
          vec3 vPerturb = mat3(viewMatrix) * wPerturb;
          normal = normalize(normal + vPerturb * 0.50);

          if (wn.y > 0.85 && puddleMask > 0.0) {
            vec3 viewUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            normal = normalize(mix(normal, viewUp, 0.88 * puddleMask));

            float wr = uBridgeTime * 0.45;
            vec2 rp = vWorldPos.xz * 1.25;
            float cap = sin(rp.x * 14.0 + wr) * 0.5 + 0.5;
            float ring = sin(length(rp - vec2(wr * 0.5)) * 22.0) * 0.5 + 0.5;
            ring *= 0.35 * exp(-length(rp) * 0.04);
            float streak = sin(rp.x * 2.4 + rp.y * 0.6 + wr * 1.2) * 0.5 + 0.5;
            float ripple = (cap + ring + streak * 0.5) * 0.012;
            vec3 rippleDir = normalize(vec3(
              sin(rp.x * 1.2 + wp.y * 0.4 + wr * 0.6) * 0.8 + cos(wr * 0.4),
              0.0,
              cos(rp.y * 1.2 + wp.x * 0.4 + wr * 0.5) * 0.8 + sin(wr * 0.5)
            ));
            vec3 rippleView = mat3(viewMatrix) * rippleDir * ripple;
            normal = normalize(normal + rippleView);
          }
        #endif
        // Specular AA via normal derivative variance (Toksvig)
        {
          vec3 nAA = normal;
          vec3 dndu_aa = dFdx(nAA);
          vec3 dndv_aa = dFdy(nAA);
          float normalVariance_aa = dot(dndu_aa, dndu_aa) + dot(dndv_aa, dndv_aa);
          float kernelRoughness2_aa = min(2.0 * normalVariance_aa, 0.18);
          roughnessFactor = clamp(sqrt(max(roughnessFactor * roughnessFactor + kernelRoughness2_aa, 0.0016)), 0.04, 1.0);
        }`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        // Micro-crevice self-shadowing
        vec3 gN = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition)));
        if (dot(gN, normal) < 0.0) gN = -gN;
        float nDev = 1.0 - clamp(dot(gN, normal), 0.0, 1.0);
        float vGr = 1.0 - clamp(dot(gN, normalize(-vViewPosition)), 0.0, 1.0);
        float mss = 1.0 - clamp(nDev * (1.35 + vGr * 1.25), 0.0, 0.48);
        #ifdef USE_CLEARCOAT
          float baseWetSheen = mix(0.40, 0.55, isTop);
          material.clearcoat = mix(material.clearcoat * baseWetSheen * wetnessFactor, 1.0, puddleMask * isTop);
          material.clearcoatRoughness = mix(
            mix(material.clearcoatRoughness, 0.30, wetnessFactor),
            0.02,
            puddleMask * isTop
          );
        #endif`
      );

      // The depth-aware water pass owns absorption for every material.
      // Applying a second camera-wide fog here made the bridge pop on entry.
    };
    (mat as any).customProgramCacheKey = () => `bridge-mat-${isDeck ? 'deck' : isFascia ? 'fascia' : isRailing ? 'railing' : 'concrete'}-v25-water-path`;
  };

  const concreteMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: concreteColor,
      normalMap: concreteNormal,
      roughnessMap: concreteRoughness,
      color: new THREE.Color("#b8b6ad"),
      roughness: 0.58,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.36,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    applyBridgeShader(mat, false, false);
    (mat as any).userData = (mat as any).userData || {};
    (mat as any).userData.skipSurfaceCoupler = true;
    return mat;
  }, [concreteColor, concreteNormal, concreteRoughness, concreteDisplacement, mossColor, mossNormal, mossRoughness, approachSoil]);

  const deckMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: concreteColor,
      normalMap: concreteNormal,
      roughnessMap: concreteRoughness,
      color: new THREE.Color("#c7c4ba"),
      roughness: 0.56,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.26,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    applyBridgeShader(mat, true, false);
    (mat as any).userData = (mat as any).userData || {};
    (mat as any).userData.skipSurfaceCoupler = true;
    return mat;
  }, [concreteColor, concreteNormal, concreteRoughness, concreteDisplacement, mossColor, mossNormal, mossRoughness, approachSoil]);

  const fasciaMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: concreteColor,
      normalMap: concreteNormal,
      roughnessMap: concreteRoughness,
      color: new THREE.Color("#aaa99f"),
      roughness: 0.62,
      metalness: 0.03,
      clearcoat: 0.18,
      clearcoatRoughness: 0.34,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    applyBridgeShader(mat, false, true);
    (mat as any).userData = (mat as any).userData || {};
    (mat as any).userData.skipSurfaceCoupler = true;
    return mat;
  }, [concreteColor, concreteNormal, concreteRoughness, concreteDisplacement, mossColor, mossNormal, mossRoughness, approachSoil]);

  const railingMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: concreteColor,
      normalMap: concreteNormal,
      roughnessMap: concreteRoughness,
      color: new THREE.Color("#b8b5aa"),
      roughness: 0.58,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.34,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    applyBridgeShader(mat, false, false, true);
    (mat as any).userData = (mat as any).userData || {};
    (mat as any).userData.skipSurfaceCoupler = true;
    return mat;
  }, [concreteColor, concreteNormal, concreteRoughness, concreteDisplacement, mossColor, mossNormal, mossRoughness, approachSoil]);

  const roadMat = deckMat;

  const archRibGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const segments = 84;

    for (let i = 0; i <= segments; i++) {
      const s = -ARCH_HALF_SPAN + (ARCH_SPAN * i) / segments;
      const y = ARCH_CROWN_TOP_Y - ARCH_RISE * Math.pow(s / ARCH_HALF_SPAN, 2);
      if (i === 0) shape.moveTo(s, y);
      else shape.lineTo(s, y);
    }
    for (let i = segments; i >= 0; i--) {
      const s = -ARCH_HALF_SPAN + (ARCH_SPAN * i) / segments;
      shape.lineTo(s, archIntradosY(ARCH_CENTER_Z + s));
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: ARCH_RIB_WIDTH,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 2,
      steps: 1,
      curveSegments: 24,
    });
    geometry.translate(0, 0, -ARCH_RIB_WIDTH / 2);
    geometry.rotateY(-Math.PI / 2);
    geometry.computeVertexNormals();
    return geometry;
  }, []);

  const deckSectionGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const halfGirder = GIRDER_WIDTH / 2;

    shape.moveTo(-CARRIAGEWAY_HALF, SLAB_TOP_Y);
    shape.lineTo(CARRIAGEWAY_HALF, SLAB_TOP_Y);
    shape.lineTo(CARRIAGEWAY_HALF, SLAB_BOTTOM_Y);
    for (const offset of [...GIRDER_OFFSETS].reverse()) {
      shape.lineTo(offset + halfGirder, SLAB_BOTTOM_Y);
      shape.lineTo(offset + halfGirder, GIRDER_BOTTOM_Y);
      shape.lineTo(offset - halfGirder, GIRDER_BOTTOM_Y);
      shape.lineTo(offset - halfGirder, SLAB_BOTTOM_Y);
    }
    shape.lineTo(-CARRIAGEWAY_HALF, SLAB_BOTTOM_Y);
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: BRIDGE_LENGTH,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
      steps: 1,
      curveSegments: 1,
    });
    geometry.translate(0, 0, BRIDGE_END_Z);
    geometry.computeVertexNormals();
    return geometry;
  }, []);

  const balusters = useMemo(() => {
    const entries: Array<{ position: THREE.Vector3 }> = [];
    const margin = 0.6;
    const count = Math.floor((BRIDGE_LENGTH - 2 * margin) / BALUSTER_PITCH);
    const y = (PARAPET_BASE_TOP_Y + PARAPET_WALL_TOP_Y) * 0.5;

    for (const x of [-10.825, 10.825]) {
      for (let i = 0; i < count; i++) {
        if (i % 7 === 6) continue;
        const u = margin + i * BALUSTER_PITCH + BALUSTER_PITCH * 0.5;
        entries.push({ position: new THREE.Vector3(x, y, BRIDGE_END_Z + u) });
      }
    }

    return { count: entries.length, attributes: makeMatrixAttribute(entries) };
  }, []);

  const parapetCopingGeometry = useMemo(() => {
    return createParapetCopingGeometry(
      0.46,
      PARAPET_TOP_Y - PARAPET_WALL_TOP_Y + 0.03,
      BRIDGE_LENGTH,
      0.035,
      0.018,
    );
  }, []);

  const parapetCurbGeometry = useMemo(() => {
    return createParapetCurbGeometry(
      PARAPET_THICKNESS,
      PARAPET_BASE_TOP_Y - 0.02,
      BRIDGE_LENGTH,
      0.035,
      0.015,
    );
  }, []);

  const medianCurbGeometry = useMemo(() => {
    return createParapetCurbGeometry(
      MEDIAN_HALF_WIDTH * 2,
      0.65,
      BRIDGE_LENGTH,
      0.040,
      0.015,
    );
  }, []);

  const verticalMemberGeometry = useMemo(() => {
    return createVerticalMemberGeometry(0.045);
  }, []);

  const horizontalMemberGeometry = useMemo(() => {
    return createHorizontalMemberGeometry(0.045);
  }, []);

  const { verticalMembers, horizontalMembers, railingPosts } = useMemo(() => {
    const vertBoxes: Array<{ position: THREE.Vector3; scale: THREE.Vector3 }> = [];
    const horizBoxes: Array<{ position: THREE.Vector3; scale: THREE.Vector3 }> = [];
    const postBoxes: Array<{ position: THREE.Vector3; scale: THREE.Vector3 }> = [];
    const addVertBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      vertBoxes.push({
        position: new THREE.Vector3(x, y, z),
        scale: new THREE.Vector3(sx, sy, sz),
      });
    };
    const addHorizBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      horizBoxes.push({
        position: new THREE.Vector3(x, y, z),
        scale: new THREE.Vector3(sx, sy, sz),
      });
    };
    const addPostBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      postBoxes.push({
        position: new THREE.Vector3(x, y, z),
        scale: new THREE.Vector3(sx, sy, sz),
      });
    };

    const frameLines: Array<{ z: number; pylon: boolean }> = [];
    for (let i = 0; i <= NEAR_APPROACH_BAYS; i++) {
      frameLines.push({ z: BRIDGE_START_Z - i * APPROACH_BAY, pylon: i === NEAR_APPROACH_BAYS });
    }
    for (let i = 0; i <= FAR_APPROACH_BAYS; i++) {
      frameLines.push({ z: ARCH_FAR_Z - i * APPROACH_BAY, pylon: i === 0 });
    }

    const frameFootY = -13.5;

    for (const { z, pylon } of frameLines) {
      const columnWidth = pylon ? 1.9 : 1.3;
      const columnDepth = pylon ? 2.1 : 1.35;
      const capHeight = pylon ? 1.15 : 0.85;
      const columnHeight = GIRDER_BOTTOM_Y - frameFootY;

      for (const centerX of CARRIAGEWAY_CENTERS) {
        for (const offset of ARCH_RIB_OFFSETS) {
          addVertBox(
            centerX + offset,
            (GIRDER_BOTTOM_Y + frameFootY) * 0.5,
            z,
            columnWidth,
            columnHeight,
            columnDepth,
          );
        }
        addHorizBox(
          centerX,
          GIRDER_BOTTOM_Y - capHeight * 0.5 + 0.08,
          z,
          (ARCH_RIB_OFFSETS[1] - ARCH_RIB_OFFSETS[0]) + 4.7,
          capHeight,
          columnDepth * 0.85,
        );
      }
    }

    const spandrelSpacing = 8.6;
    for (let z = ARCH_FAR_Z + spandrelSpacing * 0.5; z < ARCH_NEAR_Z; z += spandrelSpacing) {
      const extrados = archExtradosY(z);
      if (GIRDER_BOTTOM_Y - extrados < 1.1) continue;
      const bottom = extrados - 0.65;
      const top = GIRDER_BOTTOM_Y + 0.08;
      const height = top - bottom;
      for (const centerX of CARRIAGEWAY_CENTERS) {
        for (const offset of ARCH_RIB_OFFSETS) {
          addVertBox(centerX + offset, (top + bottom) * 0.5, z, 1.5, height, 1.1);
        }
      }
    }

    const diaphragmSpacing = APPROACH_BAY * 0.5;
    for (let z = BRIDGE_END_Z + diaphragmSpacing * 0.5; z < BRIDGE_START_Z; z += diaphragmSpacing) {
      for (const centerX of CARRIAGEWAY_CENTERS) {
        addHorizBox(centerX, SLAB_BOTTOM_Y - 0.25, z, 4.6, 0.5, 0.4);
      }
    }

    const slotPitch = 0.44;
    const slotMargin = 0.6;
    const slotsPerPanel = 6;
    const panelBays = slotsPerPanel + 1;
    const panelCount = Math.floor((BRIDGE_LENGTH - 2 * slotMargin) / (slotPitch * panelBays));
    for (let p = 0; p <= panelCount; p++) {
      const u = slotMargin + (p * panelBays + slotsPerPanel) * slotPitch + slotPitch * 0.5;
      if (u > BRIDGE_LENGTH - 0.2) continue;
      const z = BRIDGE_END_Z + u;
      for (const side of [-1, 1]) {
        addPostBox(side * 10.825, (PARAPET_TOP_Y + 0.02) * 0.5, z, 0.46, PARAPET_TOP_Y - 0.02, 0.52);
      }
    }

    return {
      verticalMembers: { count: vertBoxes.length, attributes: makeMatrixAttribute(vertBoxes) },
      horizontalMembers: { count: horizBoxes.length, attributes: makeMatrixAttribute(horizBoxes) },
      railingPosts: { count: postBoxes.length, attributes: makeMatrixAttribute(postBoxes) },
    };
  }, []);

  const jointZ = [ARCH_NEAR_Z, ARCH_FAR_Z];

  return (
    <group name="borovsko-bridge" dispose={null}>
      {CARRIAGEWAY_CENTERS.map((centerX, index) => {
        const side = Math.sign(centerX);
        const roadOuter = Math.abs(centerX) + CARRIAGEWAY_HALF - PARAPET_THICKNESS;
        const roadWidth = roadOuter - MEDIAN_HALF_WIDTH;
        const roadCenter = side * (MEDIAN_HALF_WIDTH + roadWidth * 0.5);
        return (
          <group key={`carriageway-${index}`}>
            <mesh
              geometry={deckSectionGeometry}
              material={deckMat}
              position={[centerX, 0, 0]}
              castShadow
              receiveShadow
            />
            <mesh position={[roadCenter, ROAD_LEVEL_Y - 0.045, BRIDGE_CENTER_Z]} receiveShadow>
              <boxGeometry args={[roadWidth, 0.09, BRIDGE_LENGTH]} />
              <primitive object={roadMat} attach="material" />
            </mesh>
          </group>
        );
      })}

      <mesh
        geometry={medianCurbGeometry}
        material={concreteMat}
        position={[0, -0.025, BRIDGE_CENTER_Z]}
        castShadow
        receiveShadow
      />
      <mesh position={[0, 0.303, BRIDGE_CENTER_Z]} receiveShadow>
        <boxGeometry args={[0.06, 0.02, BRIDGE_LENGTH]} />
        <primitive object={fasciaMat} attach="material" />
      </mesh>

      {CARRIAGEWAY_CENTERS.flatMap((centerX, deckIndex) =>
        ARCH_RIB_OFFSETS.map((offset) => (
          <mesh
            key={`arch-rib-${deckIndex}-${offset}`}
            geometry={archRibGeometry}
            material={concreteMat}
            position={[centerX + offset, 0, ARCH_CENTER_Z]}
            castShadow
            receiveShadow
          />
        )),
      )}

      {[-1, 1].map((side) => (
        <group key={`parapet-${side}`}>
          <mesh
            geometry={parapetCurbGeometry}
            material={railingMat}
            position={[side * 10.825, (0.02 + PARAPET_BASE_TOP_Y) * 0.5, BRIDGE_CENTER_Z]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={parapetCopingGeometry}
            material={railingMat}
            position={[side * 10.825, (PARAPET_TOP_Y + PARAPET_WALL_TOP_Y) * 0.5, BRIDGE_CENTER_Z]}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      <instancedMesh
        args={[undefined, undefined, balusters.count]}
        castShadow
        receiveShadow>
        <cylinderGeometry
          args={[BALUSTER_RADIUS, BALUSTER_RADIUS, PARAPET_WALL_TOP_Y - PARAPET_BASE_TOP_Y + 0.06, 12, 1]} />
        <primitive object={railingMat} attach="material" />
        <primitive object={balusters.attributes} attach="instanceMatrix" />
      </instancedMesh>

      <instancedMesh
        args={[undefined, undefined, railingPosts.count]}
        castShadow
        receiveShadow>
        <primitive object={verticalMemberGeometry} attach="geometry" />
        <primitive object={railingMat} attach="material" />
        <primitive object={railingPosts.attributes} attach="instanceMatrix" />
      </instancedMesh>

      <instancedMesh
        args={[undefined, undefined, verticalMembers.count]}
        castShadow
        receiveShadow>
        <primitive object={verticalMemberGeometry} attach="geometry" />
        <primitive object={concreteMat} attach="material" />
        <primitive object={verticalMembers.attributes} attach="instanceMatrix" />
      </instancedMesh>

      <instancedMesh
        args={[undefined, undefined, horizontalMembers.count]}
        castShadow
        receiveShadow>
        <primitive object={horizontalMemberGeometry} attach="geometry" />
        <primitive object={concreteMat} attach="material" />
        <primitive object={horizontalMembers.attributes} attach="instanceMatrix" />
      </instancedMesh>

      {jointZ.flatMap((z) =>
        CARRIAGEWAY_CENTERS.map((centerX, index) => (
          <mesh
            key={`joint-${z}-${index}`}
            position={[centerX, ROAD_LEVEL_Y + 0.004, z]}
            receiveShadow>
            <boxGeometry args={[10.1, 0.012, 0.09]} />
            <primitive object={fasciaMat} attach="material" />
          </mesh>
        )),
      )}
    </group>
  );
}

const SUNFLOWERS_HDRI_PATH = "/hdri/sunflowers_puresky_2k.hdr";

function BorovskoAutumnSky() {
  const rawHdr = useLoader(HDRLoader, SUNFLOWERS_HDRI_PATH);

  const autumnHdr = useMemo(() => {
    if (!rawHdr || !rawHdr.image || !rawHdr.image.data) {
      return rawHdr;
    }
    const width = rawHdr.image.width;
    const height = rawHdr.image.height;
    const srcData = rawHdr.image.data as Uint16Array;
    const data = new Uint16Array(srcData);

    for (let y = 0; y < height; y++) {
      const normY = y / height;
      const horizonWeight = Math.exp(-Math.pow((normY - 0.47) / 0.12, 2));
      const zenithWeight = Math.max(0, 1 - normY / 0.42);
      const groundWeight = Math.max(0, (normY - 0.50) / 0.50);
      const remaining = Math.max(0, 1 - horizonWeight - zenithWeight - groundWeight);

      // Neutral night radiance: the previous grading amplified blue almost
      // twice as much as red, making the unlit horizon brighter than the scene.
      const tintR = (0.10 * horizonWeight) + (0.10 * zenithWeight) + (0.045 * groundWeight) + (0.11 * remaining);
      const tintG = (0.11 * horizonWeight) + (0.11 * zenithWeight) + (0.047 * groundWeight) + (0.12 * remaining);
      const tintB = (0.12 * horizonWeight) + (0.125 * zenithWeight) + (0.049 * groundWeight) + (0.13 * remaining);

      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        let r = THREE.DataUtils.fromHalfFloat(data[idx]);
        let g = THREE.DataUtils.fromHalfFloat(data[idx + 1]);
        let b = THREE.DataUtils.fromHalfFloat(data[idx + 2]);

        const dx = Math.min(Math.abs(x - 1229), width - Math.abs(x - 1229)) / width;
        const dyMidday = (y - 267) / height;
        const distMiddaySun = Math.sqrt(dx * dx * 4 + dyMidday * dyMidday);
        if (distMiddaySun < 0.18) {
          const middayLuma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (middayLuma > 0.45) {
            const blend = Math.min(1.0, (0.18 - distMiddaySun) / 0.18);
            const factor = (0.45 / middayLuma) * blend + (1 - blend);
            r *= factor;
            g *= factor;
            b *= factor;
          }
        }

        const dyDawn = (y - 481) / height;
        const distDawn = Math.sqrt(dx * dx * 16 + dyDawn * dyDawn * 36);
        const dawnGlow = Math.exp(-distDawn * 5.0);

        const finalR = r * tintR + dawnGlow * 0.025;
        const finalG = g * tintG + dawnGlow * 0.022;
        const finalB = b * tintB + dawnGlow * 0.018;

        data[idx] = THREE.DataUtils.toHalfFloat(finalR);
        data[idx + 1] = THREE.DataUtils.toHalfFloat(finalG);
        data[idx + 2] = THREE.DataUtils.toHalfFloat(finalB);
      }
    }

    const gradedTex = new THREE.DataTexture(
      data,
      width,
      height,
      THREE.RGBAFormat,
      THREE.HalfFloatType
    );
    gradedTex.mapping = THREE.EquirectangularReflectionMapping;
    gradedTex.needsUpdate = true;
    return gradedTex;
  }, [rawHdr]);

  return (
    <Environment
      map={autumnHdr}
      background
      backgroundIntensity={0.09}
      backgroundBlurriness={0.0}
      environmentIntensity={0.22}
      environmentRotation={[0, 2.724, 0]}
      backgroundRotation={[0, 2.724, 0]}
    />
  );
}

function BorovskoSunLight() {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const targetRef = useRef<THREE.Object3D>(new THREE.Object3D());

  // Calibrated orthographic shadow frustum bounds (tightened to active shadow-casting radius)
  const FRUSTUM_WIDTH = 64; // left: -32, right: 32
  const FRUSTUM_HEIGHT = 52; // top: 26, bottom: -26
  const MAP_SIZE = 4096;

  useFrame(({ camera }) => {
    if (!lightRef.current || !targetRef.current) return;

    // Directional light delta offset: target at Y = -4.8 (deck level), light at delta [-49.65, +7.85, -85.93]
    // Normalized light-to-target forward direction: [0.49873, -0.07885, 0.86315]
    // Shadow camera right basis vector: normalize(forward x [0, 1, 0]) = [-0.86588, 0, 0.50025]
    // Shadow camera up basis vector: right x forward = [0.03945, 0.99689, 0.06828]
    const rightX = -0.86588;
    const rightZ = 0.50025;
    const upX = 0.03945;
    const upY = 0.99689;
    const upZ = 0.06828;

    const camX = camera.position.x;
    const camZ = camera.position.z;
    const targetY = -4.8;

    // Project camera center into shadow camera view space (2D orthographic plane)
    const projRight = camX * rightX + camZ * rightZ;
    const projUp = camX * upX + targetY * upY + camZ * upZ;

    // Snap to exact integer shadow-map texels
    const texelSizeX = FRUSTUM_WIDTH / MAP_SIZE;
    const texelSizeY = FRUSTUM_HEIGHT / MAP_SIZE;

    const snappedProjRight = Math.round(projRight / texelSizeX) * texelSizeX;
    const snappedProjUp = Math.round(projUp / texelSizeY) * texelSizeY;

    const diffRight = snappedProjRight - projRight;
    const diffUp = snappedProjUp - projUp;

    // Reconstruct world-space target with exact texel grid alignment
    const targetX = camX + diffRight * rightX + diffUp * upX;
    const targetZ = camZ + diffRight * rightZ + diffUp * upZ;

    targetRef.current.position.set(targetX, targetY, targetZ);
    lightRef.current.position.set(targetX - 49.65, targetY + 7.85, targetZ - 85.93);
    targetRef.current.updateMatrixWorld();
    lightRef.current.updateMatrixWorld();
  });

  return (
    <>
      <primitive object={targetRef.current} />
      <directionalLight
        name="borovsko-moonlight"
        ref={lightRef}
        target={targetRef.current}
        position={[-49.65, 3.05, -85.93]}
        color="#b4b8b0"
        intensity={0.10}
        castShadow
        shadow-mapSize={[MAP_SIZE, MAP_SIZE]}
        shadow-camera-left={-FRUSTUM_WIDTH / 2}
        shadow-camera-right={FRUSTUM_WIDTH / 2}
        shadow-camera-top={FRUSTUM_HEIGHT / 2}
        shadow-camera-bottom={-FRUSTUM_HEIGHT / 2}
        shadow-camera-near={0.5}
        shadow-camera-far={160}
        shadow-bias={-0.00008}
        shadow-normalBias={0.032}
        shadow-radius={1.4}
      />
    </>
  );
}

function UnderwaterAtmosphereController() {
  const { scene } = useThree();
  const fog = useMemo(() => new THREE.FogExp2("#111514", 0.0040), []);

  useLayoutEffect(() => {
    const previousFog = scene.fog;
    scene.fog = fog;
    return () => {
      if (scene.fog === fog) scene.fog = previousFog;
    };
  }, [scene, fog]);

  // Keep atmospheric haze in the source capture stable. Water attenuation
  // is per ray; changing the entire scene fog at the eye creates a seam.

  return null;
}

export default function BorovskoEnvironment({
  terrain,
}: {
  /**
   * Streamed terrain/vegetation override (Phase 2). When omitted the
   * original one-piece `BorovskoValleyTerrain` renders, unchanged.
   */
  terrain?: ReactNode;
} = {}) {
  const { gl, scene } = useThree();
  useGlobalWind();
  useEffect(() => {
    const previous = scene.userData.dynamicShadowCasters;
    scene.userData.dynamicShadowCasters = true;
    return () => { scene.userData.dynamicShadowCasters = previous; };
  }, [scene]);
  useEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
  }, [gl]);

  useFrame(({ camera }) => {
    const isUnderwater = camera.position.y < WATER_LEVEL;
    const t = isUnderwater ? 0 : performance.now() * 0.001;
    updateBorovskoSharedUniforms(isUnderwater, camera.position, t);
  });

  return (
    <group name="case03-borovsko-environment">
      <UnderwaterAtmosphereController />

      <BorovskoAutumnSky />

      <ambientLight color="#151715" intensity={0.16} />
      <hemisphereLight args={["#434741", "#11120f", 0.14]} />

      <BorovskoSunLight />
      {/* Depth-terminated flashlight backscatter is integrated by the water lens. */}
      <directionalLight position={[48, 22, 75]} color="#171b18" intensity={0.04} />

      <group position={[0, BRIDGE_Y_OFFSET, 0]}>
        <BridgeGeometry />
      </group>
      <BorovskoReservoirWater />
      <BorovskoWaterFlotsam />
      <BorovskoVolumetricMist />
      <BorovskoColdBreath />
      {terrain ?? <BorovskoValleyTerrain />}

      <BorovskoSubmergedFish />
      <BorovskoSuspendedSediment />
      <BorovskoDistantBirds />
      <BorovskoFallingLeaves />
      <BorovskoMidges />

      <BorovskoVictorianLamp position={[-8, nearShoreHeight(-8, 58), 58]} />

      <FlashlightRig
        {...DEFAULT_FLASHLIGHT_CONFIG}
        intensity={430}
        distance={DEFAULT_FLASHLIGHT_CONFIG.distance}
        color={0xfff4e8}
        angle={THREE.MathUtils.degToRad(43)}
        penumbra={0.90}
        beamProfile="flood"
        gripOffset={[0.175, -0.155, -0.48]}
          bounceFloor={WATER_LEVEL + 0.1}
          bounceColor="#82745c"
          bounceDistance={6}
          underwaterIntensityFactor={1}
        decay={2}
        thermalDrift
      />
    </group>
  );
}
