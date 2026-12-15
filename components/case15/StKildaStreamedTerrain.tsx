"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  STKILDA_WORLD_ID,
  stKildaTerrainSections,
  terrainSectionId,
  type StKildaCriticalTerrainData,
  type StKildaTerrainSectionData,
} from "./StKildaStreamingSections";

const ST_ELMO_TERRAIN_TEXTURES = [
  "/objects/case01/mat0_c.jpg",
  "/objects/case01/mat0_n.jpg",
  "/objects/case01/mat0_g.comb.png",
  "/objects/case01/seaside_rock/textures/seaside_rock_diff_1k.jpg",
  "/objects/case01/seaside_rock/textures/seaside_rock_nor_gl_1k.jpg",
  "/objects/case01/textures/burned_ground_01_diff_1k.jpg",
  "/objects/case01/textures/burned_ground_01_nor_gl_1k.jpg",
  "/objects/case01/textures/burned_ground_01_rough_1k.jpg",
] as const;

const WORLD_ANTI_TILE_GLSL = /* glsl */ `
varying vec3 vStKildaWorldPos;
varying vec3 vStKildaWorldNormal;

float stKildaHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float stKildaNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = stKildaHash21(i);
  float b = stKildaHash21(i + vec2(1.0, 0.0));
  float c = stKildaHash21(i + vec2(0.0, 1.0));
  float d = stKildaHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec2 stKildaAltUv(vec2 uv) {
  // 37-degree rotation + non-harmonic scale breaks up long-range grid repetition.
  mat2 rot = mat2(0.7986, -0.6018, 0.6018, 0.7986);
  return (rot * uv) * 0.53 + vec2(0.37, 0.71);
}
`;

function configureRepeatTexture(tex: THREE.Texture, colorSpace: THREE.ColorSpace) {
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
}

function useStKildaGroundMaterials() {
  const [
    mat0Color,
    mat0Normal,
    mat0Rough,
    rockDiff,
    rockNormal,
    pathDiff,
    pathNormal,
    pathRough,
  ] = useTexture([...ST_ELMO_TERRAIN_TEXTURES], (textures) => {
    const [mC, mN, mR, rD, rN, pD, pN, pR] = textures as THREE.Texture[];
    configureRepeatTexture(mC, THREE.SRGBColorSpace);
    configureRepeatTexture(mN, THREE.NoColorSpace);
    configureRepeatTexture(mR, THREE.NoColorSpace);
    configureRepeatTexture(rD, THREE.SRGBColorSpace);
    configureRepeatTexture(rN, THREE.NoColorSpace);
    configureRepeatTexture(pD, THREE.SRGBColorSpace);
    configureRepeatTexture(pN, THREE.NoColorSpace);
    configureRepeatTexture(pR, THREE.NoColorSpace);
  });

  const terrainMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: mat0Color,
      normalMap: mat0Normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: mat0Rough,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.22,
    });
    mat.customProgramCacheKey = () => "stkilda-st-elmo-terrain-v4";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRockMap = { value: rockDiff };
      shader.uniforms.uRockNormal = { value: rockNormal };

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vStKildaWorldPos;
          varying vec3 vStKildaWorldNormal;`,
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
          vStKildaWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vStKildaWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform sampler2D uRockMap;
          uniform sampler2D uRockNormal;
          ${WORLD_ANTI_TILE_GLSL}`,
        )
        .replace(
          "#include <map_fragment>",
          `#ifdef USE_MAP
            vec2 stUv1 = vStKildaWorldPos.xz * 0.42;
            vec2 stUv2 = stKildaAltUv(stUv1);
            float tileBlend = smoothstep(0.25, 0.75, stKildaNoise2D(vStKildaWorldPos.xz * 0.055));
            vec4 grassA = texture2D(map, stUv1);
            vec4 grassB = texture2D(map, stUv2);
            vec4 grassTex = mix(grassA, grassB, tileBlend);

            vec2 rkUv1 = vStKildaWorldPos.xz * 0.34;
            vec2 rkUv2 = stKildaAltUv(rkUv1);
            vec4 rockTex = mix(texture2D(uRockMap, rkUv1), texture2D(uRockMap, rkUv2), tileBlend);

            float slope = 1.0 - clamp(abs(vStKildaWorldNormal.y), 0.0, 1.0);
            float slopeMask = smoothstep(0.16, 0.38, slope);
            float highMask = smoothstep(105.0, 195.0, vStKildaWorldPos.y) * 0.72;
            float shoreMask = (1.0 - smoothstep(0.6, 3.0, vStKildaWorldPos.y)) * 0.85;
            float rockMask = clamp(max(max(slopeMask, highMask), shoreMask), 0.0, 1.0);

            vec4 sampledDiffuseColor = mix(grassTex, rockTex, rockMask);
            float macroShade = 0.86 + 0.24 * stKildaNoise2D(vStKildaWorldPos.xz * 0.018);
            // Wet ground: irregular saturation mask (two noise octaves) biased
            // to flat ground, plus low-frequency basins that hold puddles.
            float stFlat = 1.0 - smoothstep(0.05, 0.45, slope);
            float stWetN = stKildaNoise2D(vStKildaWorldPos.xz * 0.045) * 0.6
              + stKildaNoise2D(vStKildaWorldPos.xz * 0.35) * 0.4;
            float stWet = clamp(smoothstep(0.30, 0.72, stWetN) * (0.45 + 0.55 * stFlat), 0.0, 1.0);
            float stBasin = stKildaNoise2D(vStKildaWorldPos.xz * 0.016 + vec2(7.3, 2.1));
            float stPuddle = smoothstep(0.58, 0.74, stBasin) * stFlat
              * (1.0 - smoothstep(60.0, 160.0, vStKildaWorldPos.y) * 0.7);
            stWet = clamp(stWet + stPuddle * 0.7, 0.0, 1.0);
            float stWetDarken = 1.0 - 0.42 * stWet - 0.25 * stPuddle;
            diffuseColor *= sampledDiffuseColor * macroShade * stWetDarken;
          #endif`,
        )
        .replace(
          "#include <color_fragment>",
          `#if defined( USE_COLOR_ALPHA )
            diffuseColor *= vColor;
          #elif defined( USE_COLOR )
            diffuseColor.rgb *= mix(vec3(1.0), vColor.rgb * 1.55, 0.74);
          #endif`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `float roughnessFactor = roughness;
          #ifdef USE_ROUGHNESSMAP
            vec2 stRUv1 = vStKildaWorldPos.xz * 0.42;
            vec2 stRUv2 = stKildaAltUv(stRUv1);
            float rBlend = smoothstep(0.25, 0.75, stKildaNoise2D(vStKildaWorldPos.xz * 0.055));
            vec4 texelRoughness = mix(texture2D(roughnessMap, stRUv1), texture2D(roughnessMap, stRUv2), rBlend);
            roughnessFactor *= mix(0.88, 1.0, texelRoughness.g);
            float wetShore = 1.0 - smoothstep(0.2, 2.6, vStKildaWorldPos.y);
            roughnessFactor = mix(roughnessFactor, max(0.86, roughnessFactor * 0.92), wetShore);
            // Saturated patches and puddles respond more sharply; rock wets
            // deeper than grass. Floors stay well above mirror values.
            float stWetRough = mix(roughnessFactor, 0.58, stWet * 0.7);
            stWetRough = mix(stWetRough, 0.48, rockMask * stWet * 0.5);
            stWetRough = mix(stWetRough, 0.30, stPuddle);
            roughnessFactor = clamp(stWetRough, 0.28, 0.99);
          #endif`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 stNUv1 = vStKildaWorldPos.xz * 0.42;
            vec2 stNUv2 = stKildaAltUv(stNUv1);
            float nBlend = smoothstep(0.25, 0.75, stKildaNoise2D(vStKildaWorldPos.xz * 0.055));
            vec3 grassN = mix(texture2D(normalMap, stNUv1).xyz, texture2D(normalMap, stNUv2).xyz, nBlend);
            vec2 rkNUv1 = vStKildaWorldPos.xz * 0.34;
            vec2 rkNUv2 = stKildaAltUv(rkNUv1);
            vec3 rockN = mix(texture2D(uRockNormal, rkNUv1).xyz, texture2D(uRockNormal, rkNUv2).xyz, nBlend);
            float nSlope = 1.0 - clamp(abs(vStKildaWorldNormal.y), 0.0, 1.0);
            float nRockMask = clamp(max(smoothstep(0.16, 0.38, nSlope), max(smoothstep(105.0, 195.0, vStKildaWorldPos.y) * 0.72, (1.0 - smoothstep(0.6, 3.0, vStKildaWorldPos.y)) * 0.85)), 0.0, 1.0);
            vec3 mapN = mix(grassN, rockN, nRockMask) * 2.0 - 1.0;
            mapN.xy *= normalScale;
            normal = normalize(tbn * mapN);
          #endif`,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
          reflectedLight.indirectSpecular = vec3(0.0);
          // Wet patches/puddles catch the flashlight (and faint dir light);
          // dry ground keeps the Phase 2.2 matte response. Still no HDRI
          // indirect specular, so no moon/sky patch can appear.
          reflectedLight.directSpecular *= mix(0.10, 0.80, stWet) * (1.0 + stPuddle * 0.7);`,
        );
    };
    return mat;
  }, [mat0Color, mat0Normal, mat0Rough, rockDiff, rockNormal]);

  const pathMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: "#a89f90",
      map: pathDiff,
      normalMap: pathNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: pathRough,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    mat.customProgramCacheKey = () => "stkilda-st-elmo-path-v4";
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vStKildaWorldPos;
          varying vec3 vStKildaWorldNormal;`,
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
          vStKildaWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vStKildaWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          ${WORLD_ANTI_TILE_GLSL}`,
        )
        .replace(
          "#include <map_fragment>",
          `#ifdef USE_MAP
            vec2 pUv1 = vStKildaWorldPos.xz * 0.52;
            vec2 pUv2 = stKildaAltUv(pUv1);
            float pBlend = smoothstep(0.25, 0.75, stKildaNoise2D(vStKildaWorldPos.xz * 0.08));
            vec4 sampledDiffuseColor = mix(texture2D(map, pUv1), texture2D(map, pUv2), pBlend);
            // Village street / paths: saturated beaten earth, puddled hollows.
            float pWetN = stKildaNoise2D(vStKildaWorldPos.xz * 0.06) * 0.6
              + stKildaNoise2D(vStKildaWorldPos.xz * 0.42) * 0.4;
            float stWet = clamp(smoothstep(0.26, 0.68, pWetN), 0.0, 1.0);
            float stBasin = stKildaNoise2D(vStKildaWorldPos.xz * 0.02 + vec2(3.7, 9.1));
            float stPuddle = smoothstep(0.55, 0.72, stBasin);
            stWet = clamp(stWet + stPuddle * 0.6, 0.0, 1.0);
            diffuseColor *= sampledDiffuseColor * (1.0 - 0.40 * stWet - 0.20 * stPuddle);
          #endif`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `float roughnessFactor = roughness;
          #ifdef USE_ROUGHNESSMAP
            vec2 pRUv1 = vStKildaWorldPos.xz * 0.52;
            vec2 pRUv2 = stKildaAltUv(pRUv1);
            float pRBlend = smoothstep(0.25, 0.75, stKildaNoise2D(vStKildaWorldPos.xz * 0.08));
            vec4 texelRoughness = mix(texture2D(roughnessMap, pRUv1), texture2D(roughnessMap, pRUv2), pRBlend);
            roughnessFactor *= mix(0.88, 1.0, texelRoughness.g);
            float pWetRough = mix(roughnessFactor, 0.52, stWet * 0.6);
            pWetRough = mix(pWetRough, 0.32, stPuddle);
            roughnessFactor = clamp(pWetRough, 0.30, 0.99);
          #endif`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 pNUv1 = vStKildaWorldPos.xz * 0.52;
            vec2 pNUv2 = stKildaAltUv(pNUv1);
            float pNBlend = smoothstep(0.25, 0.75, stKildaNoise2D(vStKildaWorldPos.xz * 0.08));
            vec3 mapN = mix(texture2D(normalMap, pNUv1).xyz, texture2D(normalMap, pNUv2).xyz, pNBlend) * 2.0 - 1.0;
            mapN.xy *= normalScale;
            normal = normalize(tbn * mapN);
          #endif`,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
          reflectedLight.indirectSpecular = vec3(0.0);
          // Wet patches/puddles catch the flashlight (and faint dir light);
          // dry ground keeps the Phase 2.2 matte response. Still no HDRI
          // indirect specular, so no moon/sky patch can appear.
          reflectedLight.directSpecular *= mix(0.10, 0.80, stWet) * (1.0 + stPuddle * 0.7);`,
        );
    };
    return mat;
  }, [pathDiff, pathNormal, pathRough]);

  useEffect(() => {
    return () => {
      terrainMaterial.dispose();
      pathMaterial.dispose();
    };
  }, [terrainMaterial, pathMaterial]);

  return { terrainMaterial, pathMaterial };
}

function TerrainTile({
  world,
  x0,
  z0,
  material,
}: {
  world: WorldManager;
  x0: number;
  z0: number;
  material: THREE.MeshStandardMaterial;
}) {
  const content = useStreamingContent<StKildaTerrainSectionData>(
    world,
    terrainSectionId(x0, z0),
  );
  if (!content) return null;
  return <mesh geometry={content.data.geometry} material={material} receiveShadow />;
}

const TILE_COORDS = stKildaTerrainSections().map((s) => {
  const [, , x, z] = s.id.split(":");
  return { x0: Number(x), z0: Number(z) };
});

export default function StKildaStreamedTerrain({ world }: { world: WorldManager }) {
  const critical = useStreamingContent<StKildaCriticalTerrainData>(
    world,
    sectionId(STKILDA_WORLD_ID, "terrain:critical"),
  );
  const { terrainMaterial, pathMaterial } = useStKildaGroundMaterials();

  return (
    <group name="stkilda-streamed-terrain">
      {critical && (
        <>
          <mesh geometry={critical.data.outerGeometry} material={terrainMaterial} receiveShadow />
          <mesh geometry={critical.data.roadGeometry} material={pathMaterial} receiveShadow />
        </>
      )}
      {TILE_COORDS.map((t) => (
        <TerrainTile
          key={`${t.x0}:${t.z0}`}
          world={world}
          x0={t.x0}
          z0={t.z0}
          material={terrainMaterial}
        />
      ))}
    </group>
  );
}
