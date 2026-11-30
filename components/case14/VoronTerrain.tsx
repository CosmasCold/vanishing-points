"use client";

import React, { useEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { VoronMaterials } from "./voronMaterials";
import { VoronBoxes, VoronInstances, B, InstanceTransform } from "./VoronBatched";
import { VORON_ROADS, VORON_BUILDINGS, rectX0, rectX1, rectZ0, rectZ1, slabPieces, stairOpeningsAt, voronTerrainHeight } from "./voronLayout";

const ASPHALT_ASSET = "/textures/voron/asphalt-02";
const ASPHALT_TILE_METRES = 4.5;
const FOREST_ASSET = "/textures/voron/forest-floor-bl";
const FOREST_TILE_METRES = 2.8;

export default function VoronTerrain({ materials: m }: { materials: VoronMaterials }) {
  const [forestColour, forestNormal, forestRoughness] = useLoader(THREE.TextureLoader, [
    `${FOREST_ASSET}/albedo.webp`,
    `${FOREST_ASSET}/normal.webp`,
    `${FOREST_ASSET}/roughness.webp`,
  ]);
  const forestSurface = useMemo(() => {
    for (const map of [forestColour, forestNormal, forestRoughness]) {
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 8;
      map.needsUpdate = true;
    }
    forestColour.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({
      name: "voron-forest-floor-bl-pbr",
      color: "#ffffff",
      map: forestColour,
      normalMap: forestNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: forestRoughness,
      roughness: 1,
      metalness: 0,
      envMapIntensity: 0.18,
    });

    material.onBeforeCompile = (shader) => {
      // Pass world-space position to the fragment shader
      shader.vertexShader = `
        varying vec3 vVoronWorldPosition;
      ` + shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
         vVoronWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

      const commonSnippet = `#include <common>
        varying vec3 vVoronWorldPosition;
        // Shared dampness mask, written by the albedo block and read by roughness.
        float voronWetMask = 0.0;

        vec2 voronHash22(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.xx + p3.yz) * p3.zy);
        }

        float voronGroundNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = dot(voronHash22(i + vec2(0.0, 0.0)) - 0.5, f - vec2(0.0, 0.0));
          float b = dot(voronHash22(i + vec2(1.0, 0.0)) - 0.5, f - vec2(1.0, 0.0));
          float c = dot(voronHash22(i + vec2(0.0, 1.0)) - 0.5, f - vec2(0.0, 1.0));
          float d = dot(voronHash22(i + vec2(1.0, 1.0)) - 0.5, f - vec2(1.0, 1.0));
          return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        // Stochastic tri-lattice sampling with rotated UV per cell
        vec4 voronStochasticSample(sampler2D tex, vec2 uv) {
          vec2 skew = vec2(uv.x - uv.y * 0.57735027, uv.y * 1.1547005);
          vec2 cell = floor(skew);
          vec2 f = fract(skew);
          vec2 a, b, c;
          vec3 w;
          if (f.x + f.y < 1.0) {
            a = cell;
            b = cell + vec2(1.0, 0.0);
            c = cell + vec2(0.0, 1.0);
            w = vec3(1.0 - f.x - f.y, f.x, f.y);
          } else {
            a = cell + vec2(1.0, 1.0);
            b = cell + vec2(0.0, 1.0);
            c = cell + vec2(1.0, 0.0);
            w = vec3(f.x + f.y - 1.0, 1.0 - f.x, 1.0 - f.y);
          }
          w = w * w * (3.0 - 2.0 * w);
          w /= (w.x + w.y + w.z);

          vec2 rA = voronHash22(a);
          vec2 rB = voronHash22(b);
          vec2 rC = voronHash22(c);

          float angA = rA.x * 6.2831853;
          float angB = rB.x * 6.2831853;
          float angC = rC.x * 6.2831853;

          mat2 rotA = mat2(cos(angA), -sin(angA), sin(angA), cos(angA));
          mat2 rotB = mat2(cos(angB), -sin(angB), sin(angB), cos(angB));
          mat2 rotC = mat2(cos(angC), -sin(angC), sin(angC), cos(angC));

          vec2 uvA = rotA * (uv - a) + rA;
          vec2 uvB = rotB * (uv - b) + rB;
          vec2 uvC = rotC * (uv - c) + rC;

          return texture2D(tex, uvA) * w.x +
                 texture2D(tex, uvB) * w.y +
                 texture2D(tex, uvC) * w.z;
        }

        vec4 voronStochasticNormal(sampler2D tex, vec2 uv) {
          vec2 skew = vec2(uv.x - uv.y * 0.57735027, uv.y * 1.1547005);
          vec2 cell = floor(skew);
          vec2 f = fract(skew);
          vec2 a, b, c;
          vec3 w;
          if (f.x + f.y < 1.0) {
            a = cell;
            b = cell + vec2(1.0, 0.0);
            c = cell + vec2(0.0, 1.0);
            w = vec3(1.0 - f.x - f.y, f.x, f.y);
          } else {
            a = cell + vec2(1.0, 1.0);
            b = cell + vec2(0.0, 1.0);
            c = cell + vec2(1.0, 0.0);
            w = vec3(f.x + f.y - 1.0, 1.0 - f.x, 1.0 - f.y);
          }
          w = w * w * (3.0 - 2.0 * w);
          w /= (w.x + w.y + w.z);

          vec2 rA = voronHash22(a);
          vec2 rB = voronHash22(b);
          vec2 rC = voronHash22(c);

          float angA = rA.x * 6.2831853;
          float angB = rB.x * 6.2831853;
          float angC = rC.x * 6.2831853;

          mat2 rotA = mat2(cos(angA), -sin(angA), sin(angA), cos(angA));
          mat2 rotB = mat2(cos(angB), -sin(angB), sin(angB), cos(angB));
          mat2 rotC = mat2(cos(angC), -sin(angC), sin(angC), cos(angC));

          vec4 nA = texture2D(tex, rotA * (uv - a) + rA);
          vec4 nB = texture2D(tex, rotB * (uv - b) + rB);
          vec4 nC = texture2D(tex, rotC * (uv - c) + rC);

          vec2 nxyA = rotA * (nA.xy * 2.0 - 1.0);
          vec2 nxyB = rotB * (nB.xy * 2.0 - 1.0);
          vec2 nxyC = rotC * (nC.xy * 2.0 - 1.0);

          vec2 nxy = (nxyA * w.x + nxyB * w.y + nxyC * w.z);
          float nz = nA.z * w.x + nB.z * w.y + nC.z * w.z;

          return vec4(nxy * 0.5 + 0.5, nz, 1.0);
        }
      `;
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", commonSnippet);

      const mapReplacement = `
        #ifdef USE_MAP
          // Dual-frequency world-space stochastic sampling (human-scale forest floor detail)
          vec2 voronUvFine = vVoronWorldPosition.xz / 1.85;
          mat2 voronRotMacro = mat2(0.7934, -0.6088, 0.6088, 0.7934);
          vec2 voronUvMacro = (voronRotMacro * vVoronWorldPosition.xz) / 5.4;
          float voronLayerBlend = voronGroundNoise(vVoronWorldPosition.xz / 24.0);

        // Coordinated dampness field: recent rain saturates level ground first,
        // steep banks shed it. Shared by albedo and roughness below.
        float voronWetNoise = voronGroundNoise(vVoronWorldPosition.xz / 17.0 + vec2(5.7, -2.3)) * 0.62
                            + voronGroundNoise(vVoronWorldPosition.xz / 5.3 + vec2(-9.1, 4.4)) * 0.38;
        float voronFlatness = smoothstep(0.55, 0.94, vNormal.y);
        float voronLowGround = smoothstep(0.25, -0.55, vVoronWorldPosition.y);
        voronWetMask = smoothstep(0.52, 0.82, voronWetNoise) * voronFlatness
                     * (0.45 + 0.55 * voronLowGround);

          vec4 sampleFine = voronStochasticSample(map, voronUvFine);
          vec4 sampleMacro = voronStochasticSample(map, voronUvMacro);
          vec4 sampledDiffuseColor = mix(sampleFine, sampleMacro, 0.18 + 0.16 * voronLayerBlend);

          // Macro Environmental Biome Coloration
          // 1. Damp earth / drainage swale darkening
          float dampness = smoothstep(0.12, -0.42, vVoronWorldPosition.y) * 0.65
                         + voronGroundNoise(vVoronWorldPosition.xz / 48.0) * 0.35;
          vec3 dampTint = mix(vec3(1.0), vec3(0.74, 0.70, 0.64), clamp(dampness, 0.0, 1.0));

          // 2. Autumnal needle & leaf litter drifts
          float litterDrift = smoothstep(0.40, 0.72, voronGroundNoise(vVoronWorldPosition.xz / 38.0 + vec2(17.3, -29.1)));
          vec3 litterTint = mix(vec3(1.0), vec3(1.18, 0.98, 0.84), litterDrift * 0.40);

          // 3. Woodland moss & lichen in sheltered spots (richer where damp)
          float mossCover = smoothstep(0.44, 0.74, voronGroundNoise(vVoronWorldPosition.xz / 26.0 - vec2(31.4, 18.7)))
                          * smoothstep(-0.2, 0.8, vNormal.y);
          mossCover = clamp(mossCover + voronWetMask * 0.22, 0.0, 1.0);
          vec3 mossTint = mix(vec3(1.0), vec3(0.86, 1.14, 0.80), mossCover * 0.40);

          // 4. Compacted sandy loam & mineral soil
          float sandyEarth = smoothstep(0.45, 0.75, voronGroundNoise(vVoronWorldPosition.xz / 22.0 + vec2(5.5, 62.1)));
          vec3 sandTint = mix(vec3(1.0), vec3(1.08, 1.06, 0.95), sandyEarth * 0.28);

          sampledDiffuseColor.rgb = sampledDiffuseColor.rgb * dampTint * litterTint * mossTint * sandTint;

          // Damp soil and leaf litter darken without gaining a sheen; the mask
          // is broken by the same field so no uniform wet carpet appears.
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb,
            sampledDiffuseColor.rgb * vec3(0.80, 0.82, 0.85), voronWetMask * 0.5);

          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= sampledDiffuseColor;
        #endif
      `;
      shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", mapReplacement);

      const normalReplacement = `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec4 nFine = voronStochasticNormal(normalMap, voronUvFine);
          vec4 nMacro = voronStochasticNormal(normalMap, voronUvMacro);
          vec3 mapN = mix(nFine.xyz, nMacro.xyz, 0.18 + 0.16 * voronLayerBlend) * 2.0 - 1.0;
          mapN.xy *= normalScale;
          normal = normalize( tbn * mapN );
        #elif defined( USE_NORMALMAP_OBJECTSPACE )
          vec4 nFine = voronStochasticNormal(normalMap, voronUvFine);
          vec4 nMacro = voronStochasticNormal(normalMap, voronUvMacro);
          normal = mix(nFine.xyz, nMacro.xyz, 0.18 + 0.16 * voronLayerBlend) * 2.0 - 1.0;
          #ifdef FLIP_SIDED
            normal = - normal;
          #endif
          #ifdef DOUBLE_SIDED
            normal = normal * faceDirection;
          #endif
          normal = normalize( normalMatrix * normal );
        #endif
      `;
      shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", normalReplacement);

      const roughReplacement = `
        float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec4 rFine = voronStochasticSample(roughnessMap, voronUvFine);
          vec4 rMacro = voronStochasticSample(roughnessMap, voronUvMacro);
          float texelRoughnessG = mix(rFine.g, rMacro.g, 0.18 + 0.16 * voronLayerBlend);
          float dampRough = clamp(smoothstep(0.08, -0.40, vVoronWorldPosition.y) * 0.10, 0.0, 0.08);
          // Water fills the micro-relief: the response tightens modestly. The
          // floor stays earth-rough (never below 0.62) so soil cannot go plastic.
          float wetRough = clamp(voronWetMask * 0.20 + dampRough, 0.0, 0.26);
          roughnessFactor *= clamp(mix(0.86, 0.98, texelRoughnessG) - wetRough, 0.62, 0.98);
        #endif
      `;
      shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", roughReplacement);
    };

    material.customProgramCacheKey = () => "voron-ground-stochastic-v6";
    return material;
  }, [forestColour, forestNormal, forestRoughness]);
  useEffect(() => () => forestSurface.dispose(), [forestSurface]);

  const [asphaltColour, asphaltNormal, asphaltRoughness, markingWearMap] = useLoader(THREE.TextureLoader, [
    `${ASPHALT_ASSET}/asphalt_02_diff_2k.jpg`,
    `${ASPHALT_ASSET}/asphalt_02_nor_gl_2k.jpg`,
    `${ASPHALT_ASSET}/asphalt_02_rough_2k.jpg`,
    "/textures/voron/roads/Texturelabs_Metal_272M.jpg",
  ]);
  const asphaltSurface = useMemo(() => {
    for (const map of [asphaltColour, asphaltNormal, asphaltRoughness]) {
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 8;
      map.needsUpdate = true;
    }
    asphaltColour.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({
      name: "voron-asphalt-02-pbr",
      color: "#b7bab8",
      map: asphaltColour,
      normalMap: asphaltNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: asphaltRoughness,
      roughness: 0.93,
      metalness: 0,
      envMapIntensity: 0.35,
    });

    // Damp asphalt: recent rain darkens the surface and fills the micro-texture
    // just enough to tighten the highlight. Patches are driven by world-space
    // noise with a second, finer field for darker joints and worn lanes. The
    // aggregate map, normal detail and roughness base all stay in place.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        varying vec3 vAsphaltWorld;
        ${shader.vertexShader}
      `.replace(
        "#include <project_vertex>",
        `vec4 asphaltWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          asphaltWorld = instanceMatrix * asphaltWorld;
        #endif
        asphaltWorld = modelMatrix * asphaltWorld;
        vAsphaltWorld = asphaltWorld.xyz;
        #include <project_vertex>`,
      );

      shader.fragmentShader = `
        varying vec3 vAsphaltWorld;
        float asphaltHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float asphaltNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(asphaltHash(i), asphaltHash(i + vec2(1.0, 0.0)), f.x),
                     mix(asphaltHash(i + vec2(0.0, 1.0)), asphaltHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float asphaltWet = 0.0;
        ${shader.fragmentShader}
      `;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float asphaltBroad = asphaltNoise(vAsphaltWorld.xz * 0.045);
          float asphaltMid = asphaltNoise(vAsphaltWorld.xz * 0.13 + vec2(7.3, -3.1));
          float asphaltFine = asphaltNoise(vAsphaltWorld.xz * 0.34 + vec2(-2.6, 9.4));
          float asphaltField = asphaltBroad * 0.48 + asphaltMid * 0.34 + asphaltFine * 0.18;
          asphaltWet = smoothstep(0.46, 0.68, asphaltField);
          // Damp asphalt is darker but keeps every bit of its aggregate.
          diffuseColor.rgb *= mix(1.0, 0.74, asphaltWet * 0.78);
        }`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        // Only the wet patches tighten; dry asphalt keeps its authored 0.93.
        roughnessFactor = mix(roughnessFactor, 0.46, asphaltWet * 0.62);`,
      );
    };
    material.customProgramCacheKey = () => "voron-asphalt-damp-v1";
    return material;
  }, [asphaltColour, asphaltNormal, asphaltRoughness]);
  useEffect(() => () => asphaltSurface.dispose(), [asphaltSurface]);

  const roadMarkingSurface = useMemo(() => {
    markingWearMap.wrapS = THREE.RepeatWrapping;
    markingWearMap.wrapT = THREE.RepeatWrapping;
    markingWearMap.anisotropy = 8;
    markingWearMap.colorSpace = THREE.NoColorSpace;
    markingWearMap.needsUpdate = true;

    const material = new THREE.MeshStandardMaterial({
      name: "voron-weathered-road-marking",
      color: "#b8b3a4",
      map: asphaltColour,
      normalMap: asphaltNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: asphaltRoughness,
      roughness: 0.90,
      metalness: 0,
      envMapIntensity: 0.22,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWearMap = { value: markingWearMap };
      shader.vertexShader = `
        varying vec3 vMarkingWorld;
        varying vec2 vMarkingLocal;
        varying vec2 vStripeUv;
        varying float vInstSeed;
        ${shader.vertexShader}
      `.replace(
        "#include <project_vertex>",
        `vec4 markingWorld = vec4(transformed, 1.0);
        vec3 instOrigin = vec3(0.0);
        float isHoriz = 0.0;
        #ifdef USE_INSTANCING
          markingWorld = instanceMatrix * markingWorld;
          instOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          isHoriz = step(length(instanceMatrix[2].xyz), length(instanceMatrix[0].xyz));
        #else
          instOrigin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        markingWorld = modelMatrix * markingWorld;
        vMarkingWorld = markingWorld.xyz;
        vMarkingLocal = position.xz;
        vInstSeed = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float across = isHoriz > 0.5 ? markingWorld.z : markingWorld.x;
        float along = isHoriz > 0.5 ? markingWorld.x : markingWorld.z;
        vec2 dashOffset = vec2(vInstSeed * 3.71, fract(vInstSeed * 17.31) * 2.93);
        vStripeUv = vec2(across / 0.14, along / 0.55) + dashOffset;
        vec2 asphaltUv = markingWorld.xz / ${ASPHALT_TILE_METRES.toFixed(2)};
        #ifdef USE_MAP
          vMapUv = asphaltUv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = asphaltUv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = asphaltUv;
        #endif
        #include <project_vertex>`,
      );

      shader.fragmentShader = `
        uniform sampler2D uWearMap;
        varying vec3 vMarkingWorld;
        varying vec2 vMarkingLocal;
        varying vec2 vStripeUv;
        varying float vInstSeed;
        float markingHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float markingNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(markingHash(i), markingHash(i + vec2(1.0, 0.0)), f.x),
                     mix(markingHash(i + vec2(0.0, 1.0)), markingHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float markingWet = 0.0;
        ${shader.fragmentShader}
      `.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          // Blend underlying asphalt grain subtly so paint reads as thin layer
          float aggLuma = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          vec3 paintBase = vec3(0.76, 0.74, 0.68) * mix(0.78, 1.14, aggLuma);

          vec3 wearA = texture2D(uWearMap, vStripeUv).rgb;
          vec3 wearB = texture2D(uWearMap, vStripeUv * 2.15 + vec2(0.41, 0.73)).rgb;
          float lumaA = dot(wearA, vec3(0.299, 0.587, 0.114));
          float lumaB = dot(wearB, vec3(0.299, 0.587, 0.114));

          // Extract chipped pits, cracks & peeling streaks from Texturelabs_Metal_272M
          float chips = smoothstep(0.56, 0.40, lumaA) * 0.78 + smoothstep(0.54, 0.38, lumaB) * 0.48;
          float microCrack = smoothstep(0.06, 0.18, abs(lumaA - lumaB)) * 0.35;
          float macroWear = markingNoise(vMarkingWorld.xz * 0.28 + vec2(vInstSeed * 5.1, -vInstSeed * 3.7));
          float dashStrength = mix(0.42, 0.92, fract(vInstSeed * 7.13));
          float wearAmount = clamp(chips + microCrack + (1.0 - macroWear) * 0.30 + (1.0 - dashStrength) * 0.30, 0.0, 1.0);

          // Ragged, abraded stripe borders perturbed by wear texture
          float edgeU = abs(vMarkingLocal.x) * 2.0 + (0.52 - lumaB) * 0.85;
          float edgeV = abs(vMarkingLocal.y) * 2.0 + (0.52 - lumaA) * 0.55;
          float edgeMaskU = 1.0 - smoothstep(0.56 - wearAmount * 0.28, 0.96, edgeU);
          float edgeMaskV = 1.0 - smoothstep(0.72 - wearAmount * 0.24, 0.98, edgeV);

          float bodyCov = smoothstep(0.68, 0.22, wearAmount);
          float paintAlpha = clamp(bodyCov * edgeMaskU * edgeMaskV * 0.82, 0.0, 0.82);

          // Subtle grime/edge staining near damaged areas
          float grime = smoothstep(0.25, 0.75, wearAmount);
          paintBase *= mix(1.0, 0.74, grime * 0.42);

          // Match Voron's world-space damp asphalt field
          float mBroad = markingNoise(vMarkingWorld.xz * 0.045);
          float mMid = markingNoise(vMarkingWorld.xz * 0.13 + vec2(7.3, -3.1));
          float mFine = markingNoise(vMarkingWorld.xz * 0.34 + vec2(-2.6, 9.4));
          float mField = mBroad * 0.48 + mMid * 0.34 + mFine * 0.18;
          markingWet = smoothstep(0.46, 0.68, mField);
          paintBase *= mix(1.0, 0.76, markingWet * 0.72);

          diffuseColor.rgb = paintBase;
          diffuseColor.a = paintAlpha;
        }`,
      ).replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(0.86, 0.96, roughnessFactor) - markingWet * 0.22, 0.64, 0.96);`,
      );
    };
    material.customProgramCacheKey = () => "voron-weathered-road-marking-v1";
    return material;
  }, [asphaltColour, asphaltNormal, asphaltRoughness, markingWearMap]);
  useEffect(() => () => roadMarkingSurface.dispose(), [roadMarkingSurface]);

  const geometry = useMemo(() => {
    // The surface must be open above the stairs that descend below grade.
    // Insert their exact edges into the terrain grid so the openings do not
    // leave a coarse, jagged gap outside the building walls.
    const openings = stairOpeningsAt(0.15);

    // Exact road and shoulder boundary coordinates to guarantee flush seams
    const roadXs: number[] = [];
    const roadZs: number[] = [];
    for (const r of VORON_ROADS) {
      roadXs.push(r.x - r.w / 2, r.x + r.w / 2);
      roadZs.push(r.z - r.d / 2, r.z + r.d / 2);
      if (r.kind !== "path") {
        roadXs.push(r.x - r.w / 2 - 0.70, r.x + r.w / 2 + 0.70);
        roadZs.push(r.z - r.d / 2 - 0.70, r.z + r.d / 2 + 0.70);
      }
    }
    for (const b of VORON_BUILDINGS) {
      roadXs.push(rectX0(b.rect) - 2.2, rectX1(b.rect) + 2.2);
      roadZs.push(rectZ0(b.rect) - 2.2, rectZ1(b.rect) + 2.2);
    }

    const xs = Array.from(new Set([
      ...Array.from({ length: 151 }, (_, i) => -465 + i * (1000 / 150)),
      ...Array.from({ length: 171 }, (_, i) => -228 + i * 2.68),
      ...roadXs,
      -5, -4.6, -4, 0, 4, 4.6, 5,
      ...openings.flatMap((r) => [rectX0(r), rectX1(r)]),
    ])).sort((a, b) => a - b);

    const zs = Array.from(new Set([
      ...Array.from({ length: 141 }, (_, i) => -445 + i * (940 / 140)),
      ...Array.from({ length: 171 }, (_, i) => -205 + i * 2.68),
      ...Array.from({ length: 49 }, (_, i) => 250 + i * 5),
      ...roadZs,
      ...openings.flatMap((r) => [rectZ0(r), rectZ1(r)]),
    ])).sort((a, b) => a - b);

    const vertices: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (const z of zs) for (const x of xs) {
      vertices.push(x, voronTerrainHeight(x, z), z);
      uvs.push(x / FOREST_TILE_METRES, z / FOREST_TILE_METRES);
    }
    for (let zi = 0; zi < zs.length - 1; zi++) for (let xi = 0; xi < xs.length - 1; xi++) {
      const cx = (xs[xi] + xs[xi + 1]) / 2;
      const cz = (zs[zi] + zs[zi + 1]) / 2;
      if (openings.some((r) => cx > rectX0(r) && cx < rectX1(r) && cz > rectZ0(r) && cz < rectZ1(r))) continue;
      const a = zi * xs.length + xi;
      const b = a + 1;
      const c = a + xs.length;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const roads = useMemo(() => {
    const asphalt: B[] = [];
    const asphaltHorizontal: boolean[] = [];
    const concrete: B[] = [];
    const track: B[] = [];
    const paths: B[] = [];
    const shoulders: B[] = [];
    const curbs: InstanceTransform[] = [];
    const markings: B[] = [];
    const laid: [number, number, number, number][] = [];

    // Helper: subtract [a, b] intervals blocked by intersecting roads/walks
    const subtractBlocked = (minT: number, maxT: number, blocked: [number, number][]) => {
      let spans: [number, number][] = [[minT, maxT]];
      for (const [b0, b1] of blocked) {
        const next: [number, number][] = [];
        for (const [s0, s1] of spans) {
          if (b1 <= s0 || b0 >= s1) {
            next.push([s0, s1]);
          } else {
            if (b0 > s0) next.push([s0, b0]);
            if (b1 < s1) next.push([b1, s1]);
          }
        }
        spans = next;
      }
      return spans;
    };

    for (const r of VORON_ROADS) {
      if (r.id === "forest-approach") continue; // Its surface is draped over the graded terrain below.
      const rect: [number, number, number, number] = [r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2];
      // Every vehicle/service road receives the asphalt PBR. Narrow tracks,
      // walks and alley-like passages remain visibly separate as cracked
      // concrete, rather than falling back to the forest/gravel material.
      const pedestrianSurface = r.kind === "track" || r.kind === "path";
      const target = pedestrianSurface ? paths : asphalt;
      const top = pedestrianSurface ? 0.085 : 0.09;
      const depth = pedestrianSurface ? 0.08 : 0.08;
      // Trim later sections against the laid surface. Junctions remain flush
      // without coplanar slabs fighting over the same pixels.
      for (const p of slabPieces(rect, laid)) {
        target.push([(rectX0(p) + rectX1(p)) / 2, top - depth / 2, (rectZ0(p) + rectZ1(p)) / 2,
          rectX1(p) - rectX0(p), depth, rectZ1(p) - rectZ0(p)]);
        if (!pedestrianSurface) asphaltHorizontal.push(r.w > r.d);
      }
      laid.push(rect);
      if (r.kind === "track") {
        const vertical = r.d > r.w;
        for (const side of [-1, 1]) {
          shoulders.push(vertical
            ? [r.x + side * (r.w / 2 + 0.35), 0.022, r.z, 0.7, 0.044, r.d]
            : [r.x, 0.022, r.z + side * (r.d / 2 + 0.35), r.w, 0.044, 0.7]);
        }
      } else if (r.kind === "asphalt" || r.kind === "concrete") {
        const vertical = r.d > r.w;
        const curbW = 0.22;
        for (const side of [-1, 1]) {
          const edgeCoord = vertical
            ? r.x + side * (r.w / 2 + curbW / 2)
            : r.z + side * (r.d / 2 + curbW / 2);
          const spanMin = vertical ? r.z - r.d / 2 : r.x - r.w / 2;
          const spanMax = vertical ? r.z + r.d / 2 : r.x + r.w / 2;
          const blocked: [number, number][] = [];
          for (const other of VORON_ROADS) {
            if (other.id === r.id) continue;
            const ox0 = other.x - other.w / 2 - 0.12;
            const ox1 = other.x + other.w / 2 + 0.12;
            const oz0 = other.z - other.d / 2 - 0.12;
            const oz1 = other.z + other.d / 2 + 0.12;
            if (vertical) {
              if (edgeCoord + curbW / 2 >= ox0 && edgeCoord - curbW / 2 <= ox1) blocked.push([oz0, oz1]);
            } else {
              if (edgeCoord + curbW / 2 >= oz0 && edgeCoord - curbW / 2 <= oz1) blocked.push([ox0, ox1]);
            }
          }
          // Also keep checkpoint gate opening clear at z = 224
          if (vertical && Math.abs(r.x) < 1) blocked.push([223.4, 224.6]);

          for (const [s0, s1] of subtractBlocked(spanMin, spanMax, blocked)) {
            const totalLen = s1 - s0;
            if (totalLen < 0.4) continue;
            const segCount = Math.max(1, Math.round(totalLen / 1.95));
            const step = totalLen / segCount;
            const gap = 0.022;
            for (let i = 0; i < segCount; i++) {
              const segLen = Math.max(0.25, step - gap);
              const centerT = s0 + (i + 0.5) * step;
              const hash = Math.sin(centerT * 12.9898 + edgeCoord * 78.233) * 43758.5453;
              const j = hash - Math.floor(hash);
              const yOff = -0.005 + (j - 0.5) * 0.006;
              curbs.push({
                p: vertical ? [edgeCoord, yOff, centerT] : [centerT, yOff, edgeCoord],
                r: [0, vertical ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? 0 : Math.PI), 0],
                s: [segLen, 1.0, 1.0],
              });
            }
          }
        }
      }
    }
    for (let z = -18; z < 210; z += 8) {
      if (z > 84 && z < 92) continue; // Keep the residential junction clear.
      markings.push([0, 0.0912, z, 0.055, 0.002, 1.8]);
    }
    for (let z = 260; z < 480; z += 12) {
      const y0 = voronTerrainHeight(0, z - 0.75);
      const y1 = voronTerrainHeight(0, z + 0.75);
      const yc = (y0 + y1) / 2 + 0.0912;
      const rx = -Math.atan2(y1 - y0, 1.5);
      markings.push([0, yc, z, 0.055, 0.002, 1.5, rx, 0, 0]);
    }
    for (let x = -175; x < 92; x += 8) {
      if ([-182, -101, -60, -46, 0].some(junction => Math.abs(x - junction) < 7)) continue;
      markings.push([x, 0.0912, -30, 1.8, 0.002, 0.055]);
    }
    return { asphalt, asphaltHorizontal, concrete, track, paths, shoulders, curbs, markings };
  }, []);

  const curbGeometry = useMemo(() => {
    // 3D beveled concrete curb profile (unit 1.0m length along X, 0.22m wide, 0.145m tall)
    const shape = new THREE.Shape();
    shape.moveTo(-0.11, -0.02);
    shape.lineTo(0.11, -0.02);
    shape.lineTo(0.11, 0.105);
    shape.lineTo(0.085, 0.142);
    shape.lineTo(-0.07, 0.142);
    shape.lineTo(-0.11, 0.102);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(-0.5, 0, 0);
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => curbGeometry.dispose(), [curbGeometry]);

  const asphaltGeometry = useMemo(() => {
    const vertices: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (const [pieceIndex, [x, y, z, w, h, d]] of roads.asphalt.entries()) {
      const x0 = x - w / 2, x1 = x + w / 2;
      const z0 = z - d / 2, z1 = z + d / 2;
      const top = y + h / 2;
      const start = vertices.length / 3;
      vertices.push(x0, top, z0, x1, top, z0, x0, top, z1, x1, top, z1);
      const uv = (px: number, pz: number) => roads.asphaltHorizontal[pieceIndex]
        ? [pz / ASPHALT_TILE_METRES, px / ASPHALT_TILE_METRES]
        : [px / ASPHALT_TILE_METRES, pz / ASPHALT_TILE_METRES];
      uvs.push(...uv(x0, z0), ...uv(x1, z0), ...uv(x0, z1), ...uv(x1, z1));
      indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, [roads.asphalt, roads.asphaltHorizontal]);
  useEffect(() => () => asphaltGeometry.dispose(), [asphaltGeometry]);

  const forestRoad = useMemo(() => {
    const widthAt = (z: number) => 4 - 0.8 * ((z - 250) / 240);
    const ribbon = (limits: (z: number) => [number, number], lift: number) => {
      const vertices: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= 48; i++) {
        const z = 250 + i * 5;
        const [left, right] = limits(z);
        vertices.push(left, voronTerrainHeight(left, z) + lift, z,
          right, voronTerrainHeight(right, z) + lift, z);
        uvs.push(left / ASPHALT_TILE_METRES, z / ASPHALT_TILE_METRES,
          right / ASPHALT_TILE_METRES, z / ASPHALT_TILE_METRES);
        if (i < 48) {
          const a = i * 2;
          indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };
    return {
      asphalt: ribbon((z) => [-widthAt(z), widthAt(z)], 0.09),
      leftShoulder: ribbon((z) => [-widthAt(z) - 0.6, -widthAt(z)], 0.045),
      rightShoulder: ribbon((z) => [widthAt(z), widthAt(z) + 0.6], 0.045),
    };
  }, []);
  useEffect(() => () => Object.values(forestRoad).forEach((g) => g.dispose()), [forestRoad]);

  const litter = useMemo(() => {
    const out: B[] = [];
    let seed = 20261122;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 340; i++) {
      const x = -250 + rnd() * 500;
      const z = -210 + rnd() * 470;
      out.push([x, voronTerrainHeight(x, z) + 0.045, z,
        2.4 + rnd() * 4.2, 0.02, 2.4 + rnd() * 4.2, 0, rnd() * Math.PI, 0]);
    }
    return out;
  }, []);

  const { concreteAprons, gatehousePlatform } = useMemo(() => {
    const aprons: B[] = [];
    const platform: B[] = [];
    for (const b of VORON_BUILDINGS) {
      const x0 = rectX0(b.rect) - 2.2;
      const x1 = rectX1(b.rect) + 2.2;
      const z0 = rectZ0(b.rect) - 2.2;
      const z1 = rectZ1(b.rect) + 2.2;
      if (b.id === "guard-g0") {
        // Sectioned concrete platform beneath the gatehouse with 2cm expansion joints
        const cols = 6;
        const rows = 5;
        const dx = (x1 - x0) / cols;
        const dz = (z1 - z0) / rows;
        for (let ix = 0; ix < cols; ix++) {
          for (let iz = 0; iz < rows; iz++) {
            const cx = x0 + (ix + 0.5) * dx;
            const cz = z0 + (iz + 0.5) * dz;
            platform.push([cx, 0.078, cz, dx - 0.022, 0.14, dz - 0.022]);
          }
        }
        // Perimeter concrete edge coping around the platform
        platform.push([(x0 + x1) / 2, 0.095, z0 - 0.09, x1 - x0 + 0.36, 0.16, 0.18]);
        platform.push([(x0 + x1) / 2, 0.095, z1 + 0.09, x1 - x0 + 0.36, 0.16, 0.18]);
        platform.push([x0 - 0.09, 0.095, (z0 + z1) / 2, 0.18, 0.16, z1 - z0]);
        platform.push([x1 + 0.09, 0.095, (z0 + z1) / 2, 0.18, 0.16, z1 - z0]);
        continue;
      }
      for (const p of slabPieces([x0, z0, x1, z1], stairOpeningsAt(0.15))) {
        aprons.push([(rectX0(p) + rectX1(p)) / 2, 0.05, (rectZ0(p) + rectZ1(p)) / 2,
          rectX1(p) - rectX0(p), 0.1, rectZ1(p) - rectZ0(p)]);
      }
    }
    return { concreteAprons: aprons, gatehousePlatform: platform };
  }, []);

  return (
    <group name="voron-terrain-and-forest-floor">
      <mesh geometry={geometry} material={forestSurface} receiveShadow name="voron-forest-ground" />

      <VoronBoxes name="voron-concrete-aprons" boxes={concreteAprons} material={m.gravel} receiveShadow />
      <VoronBoxes name="voron-gatehouse-platform" boxes={gatehousePlatform} material={m.crackedConcrete} castShadow receiveShadow />
      <VoronBoxes name="voron-road-shoulders" boxes={roads.shoulders} material={m.gravel} receiveShadow />
      <VoronInstances name="voron-road-curbs" geometry={curbGeometry} material={m.crackedConcrete} transforms={roads.curbs} castShadow receiveShadow />
      <mesh name="voron-road-asphalt" geometry={asphaltGeometry} material={asphaltSurface} receiveShadow />
      <mesh name="voron-forest-approach" geometry={forestRoad.asphalt} material={asphaltSurface} receiveShadow />
      <mesh name="voron-forest-road-left-shoulder" geometry={forestRoad.leftShoulder} material={m.gravel} receiveShadow />
      <mesh name="voron-forest-road-right-shoulder" geometry={forestRoad.rightShoulder} material={m.gravel} receiveShadow />
      <VoronBoxes name="voron-road-concrete" boxes={roads.concrete} material={m.crackedConcrete} receiveShadow />
      <VoronBoxes name="voron-road-track" boxes={roads.track} material={m.crackedConcrete} receiveShadow />
      <VoronBoxes name="voron-entrance-walks" boxes={roads.paths} material={m.crackedConcrete} receiveShadow />
      <VoronBoxes name="voron-road-markings" boxes={roads.markings} material={roadMarkingSurface} />

      <VoronBoxes name="voron-leaf-litter" boxes={litter} material={m.leafLitter} />

      {/* Overturned concrete slabs and rubble at the compound edges. */}
      <VoronBoxes
        name="voron-collapsed-slabs"
        boxes={[
          [-54, 0.18, -36, 4.2, 0.34, 2.6, 0.04, 0.3, 0.02],
          [12, 0.16, -114, 3.4, 0.3, 2.2, -0.03, 0.6, 0.01],
          [98, 0.17, -14, 3.0, 0.32, 2.8, 0.05, -0.2, 0.03],
          [-108, 0.15, 132, 4.0, 0.3, 2.4, -0.02, 0.9, 0.02],
          [146, 0.16, 36, 3.6, 0.3, 2.0, 0.03, 0.4, 0.01],
          [-18, 0.16, 196, 3.2, 0.28, 2.2, 0.02, -0.5, 0.02],
        ]}
        material={m.concreteDark}
        receiveShadow
      />
    </group>
  );
}
