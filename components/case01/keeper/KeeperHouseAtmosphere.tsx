"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useMemo, useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree, useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette, Noise } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { PALETTE, applyKeeperPOMToMaterial } from "./KeeperHouseShared";
import { applyFloorWaterloggingShader, applyWallOrganicDecayShader, applyPacificMoisturePass } from "../KeeperWaterlogging";

type KeeperPassOwnedMaterialState = {
  original: THREE.Material;
  owners: Set<string>;
};

const KEEPER_PASS_OWNERS_KEY = "keeperPassOwnedMaterialState";

function acquireKeeperPassMaterial(
  mesh: THREE.Mesh,
  materialIndex: number,
  owner: string,
): { material: THREE.Material; original: THREE.Material } {
  const currentMaterials = Array.isArray(mesh.material)
    ? mesh.material
    : [mesh.material];
  const current = currentMaterials[materialIndex];

  const existingState = current?.userData?.[KEEPER_PASS_OWNERS_KEY] as
    | KeeperPassOwnedMaterialState
    | undefined;

  if (existingState) {
    existingState.owners.add(owner);
    return { material: current, original: existingState.original };
  }

  const clone = current.clone();
  const state: KeeperPassOwnedMaterialState = {
    original: current,
    owners: new Set([owner]),
  };
  clone.userData[KEEPER_PASS_OWNERS_KEY] = state;

  if (Array.isArray(mesh.material)) {
    const nextMaterials = mesh.material.slice();
    nextMaterials[materialIndex] = clone;
    mesh.material = nextMaterials;
  } else {
    mesh.material = clone;
  }

  return { material: clone, original: current };
}

function releaseKeeperPassMaterial(
  mesh: THREE.Mesh,
  material: THREE.Material,
  owner: string,
  original: THREE.Material,
  materialIndex: number,
): void {
  const state = material.userData?.[KEEPER_PASS_OWNERS_KEY] as
    | KeeperPassOwnedMaterialState
    | undefined;
  if (!state) return;

  state.owners.delete(owner);
  if (state.owners.size > 0) return;

  if (Array.isArray(mesh.material)) {
    const currentMaterials = mesh.material.slice();
    if (currentMaterials[materialIndex] === material) {
      currentMaterials[materialIndex] = original;
      mesh.material = currentMaterials;
    }
  } else if (mesh.material === material) {
    mesh.material = original;
  }

  delete material.userData[KEEPER_PASS_OWNERS_KEY];
  material.dispose();
}

// One idempotent surface wrapper plus separate overlay geometry.
// ========================================================

function isKeeperInteriorObject(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if ((current.name || '').toLowerCase().includes('st-elmo-keeper-house-interior')) return true;
    current = current.parent;
  }
  return false;
}

export function CoastalMoistureSurfacePass() {
  return <fogExp2 attach="fog" args={[0x87949a, 0.018]} />;
}

// ========================================================
// LOCALIZED COASTAL WEATHERING & MOISTURE PASS V3
// Consolidated, idempotent surface pass for architecture-grounded moisture,
// gravity-aligned rivulets from real leaks, and restrained corner decay.
// ========================================================

export function CoastalWeatheringSurfacePass() {
  const { scene } = useThree();

  useEffect(() => {
    const wrappedMeshEntries: Array<{
      mesh: THREE.Mesh;
      materialIndex: number;
      original: THREE.Material;
      wrapped: THREE.Material;
    }> = [];

    const materialCache = new Map<THREE.Material, THREE.Material>();

    const isExcludedObject = (obj: THREE.Object3D): boolean => {
      let curr: THREE.Object3D | null = obj;
      while (curr) {
        const name = (curr.name || '').toLowerCase();
        if (
          name.includes('exit-group') ||
          name.includes('collider') ||
          name.includes('trigger') ||
          name.includes('particles') ||
          name.includes('debris') ||
          name.includes('rain') ||
          name.includes('audio') ||
          name.includes('sound')
        ) return true;
        if (curr.userData?.stElmoColliderFloor || curr.userData?.isCollisionOnly) return true;
        curr = curr.parent;
      }
      return false;
    };

    const scan = () => {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        if (!isKeeperInteriorObject(object)) return;
        if (isExcludedObject(object)) return;

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        let materialsChanged = false;
        const nextMaterials = materials.slice();

        for (let materialIndex = 0; materialIndex < materials.length; materialIndex++) {
          const sourceMaterial = materials[materialIndex];
          if (
            !(
              sourceMaterial instanceof THREE.MeshStandardMaterial ||
              sourceMaterial instanceof THREE.MeshPhysicalMaterial
            )
          ) continue;
          if (sourceMaterial.userData.isParlorWallpaper) continue;
          if (sourceMaterial.userData.stElmoFloor) continue;
          if (sourceMaterial.userData.coastalWeatheringWrapped) continue;

          let targetMaterial = materialCache.get(sourceMaterial);
          if (!targetMaterial) {
            targetMaterial = sourceMaterial.clone();
            const originalOnBeforeCompile = targetMaterial.onBeforeCompile;
            const originalCacheKey = targetMaterial.customProgramCacheKey;

            targetMaterial.userData.coastalWeatheringWrapped = true;

            targetMaterial.onBeforeCompile = (shader, renderer) => {
              if (originalOnBeforeCompile) {
                originalOnBeforeCompile.call(targetMaterial, shader, renderer);
              }

              if (!shader.vertexShader.includes('KEEPER_COASTAL_WEATHERING_VARYINGS')) {
                shader.vertexShader = shader.vertexShader.replace(
                  'void main() {',
                  `
                  // KEEPER_COASTAL_WEATHERING_VARYINGS
                  varying vec3 vKeeperCoastalWeatherWorldPos;
                  varying vec3 vKeeperCoastalWeatherWorldNormal;
                  void main() {
                  `,
                );

                shader.vertexShader = shader.vertexShader.replace(
                  '#include <beginnormal_vertex>',
                  `
                  #include <beginnormal_vertex>
                  vKeeperCoastalWeatherWorldNormal =
                    normalize(mat3(modelMatrix) * objectNormal);
                  `,
                );

                shader.vertexShader = shader.vertexShader.replace(
                  '#include <begin_vertex>',
                  `
                  #include <begin_vertex>
                  vKeeperCoastalWeatherWorldPos =
                    (modelMatrix * vec4(transformed, 1.0)).xyz;
                  `,
                );
              }

              if (!shader.fragmentShader.includes('KEEPER_COASTAL_WEATHERING_DECLS')) {
                shader.fragmentShader = shader.fragmentShader.replace(
                  'void main() {',
                  `
                  // KEEPER_COASTAL_WEATHERING_DECLS
                  varying vec3 vKeeperCoastalWeatherWorldPos;
                  varying vec3 vKeeperCoastalWeatherWorldNormal;

                  float keeperWeatherHash(vec3 p) {
                    p = fract(p * 0.1031);
                    p += dot(p, p.yzx + 33.33);
                    return fract((p.x + p.y) * p.z);
                  }

                  float keeperWeatherNoise(vec3 p) {
                    vec3 i = floor(p);
                    vec3 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);

                    float n000 = keeperWeatherHash(i + vec3(0.0, 0.0, 0.0));
                    float n100 = keeperWeatherHash(i + vec3(1.0, 0.0, 0.0));
                    float n010 = keeperWeatherHash(i + vec3(0.0, 1.0, 0.0));
                    float n110 = keeperWeatherHash(i + vec3(1.0, 1.0, 0.0));
                    float n001 = keeperWeatherHash(i + vec3(0.0, 0.0, 1.0));
                    float n101 = keeperWeatherHash(i + vec3(1.0, 0.0, 1.0));
                    float n011 = keeperWeatherHash(i + vec3(0.0, 1.0, 1.0));
                    float n111 = keeperWeatherHash(i + vec3(1.0, 1.0, 1.0));

                    float nx00 = mix(n000, n100, f.x);
                    float nx10 = mix(n010, n110, f.x);
                    float nx01 = mix(n001, n101, f.x);
                    float nx11 = mix(n011, n111, f.x);
                    float nxy0 = mix(nx00, nx10, f.y);
                    float nxy1 = mix(nx01, nx11, f.y);
                    return mix(nxy0, nxy1, f.z);
                  }

                  float keeperWeatherFbm2(vec3 p) {
                    return keeperWeatherNoise(p) * 0.65 + keeperWeatherNoise(p * 2.08 + vec3(11.3, 5.7, 19.1)) * 0.35;
                  }

                  void main() {
                  `,
                );
              }

              if (!shader.fragmentShader.includes('KEEPER_COASTAL_WEATHERING_LAYER')) {
                shader.fragmentShader = shader.fragmentShader.replace(
                  '#include <metalnessmap_fragment>',
                  `
                  #include <metalnessmap_fragment>

                  // KEEPER_COASTAL_WEATHERING_LAYER
                  vec3 kwPos = vKeeperCoastalWeatherWorldPos;
                  vec3 kwNorm = normalize(vKeeperCoastalWeatherWorldNormal);

                  float kwVert = 1.0 - smoothstep(0.18, 0.72, abs(kwNorm.y));
                  float kwUp = smoothstep(0.35, 0.85, kwNorm.y);

                  float kwFloorY = kwPos.y < 3.70 ? 0.60 : (kwPos.y < 6.85 ? 3.75 : 6.90);
                  float kwCeilY = kwPos.y < 3.70 ? 3.65 : (kwPos.y < 6.85 ? 6.90 : 9.50);
                  float kwDistAboveFloor = max(0.0, kwPos.y - kwFloorY);
                  float kwDistBelowCeil = max(0.0, kwCeilY - kwPos.y);

                  float kwDistWest = abs(kwPos.x - (-5.50));
                  float kwDistEast = abs(kwPos.x - 4.60);
                  float kwDistNorth = abs(kwPos.z - (-7.10));
                  float kwDistSouth = abs(kwPos.z - 5.60);
                  float kwDistOuter = min(min(kwDistWest, kwDistEast), min(kwDistNorth, kwDistSouth));

                  float kwOuterEnvelope = 1.0 - smoothstep(0.10, 2.80, kwDistOuter);
                  float kwExposure = clamp(kwOuterEnvelope * 0.85 + 0.15, 0.08, 1.0);

                  float kwSortedDist1 = min(kwDistWest, kwDistEast);
                  float kwSortedDist2 = min(kwDistNorth, kwDistSouth);
                  float kwCornerProx = (1.0 - smoothstep(0.05, 0.60, kwSortedDist1)) * (1.0 - smoothstep(0.05, 0.60, kwSortedDist2));

                  bool alongX = abs(kwNorm.x) > 0.5;
                  float wallT = alongX ? kwPos.z : kwPos.x;

                  float kwBroadNoise = keeperWeatherFbm2(kwPos * vec3(0.45, 0.30, 0.45) + vec3(5.2, 1.8, 9.3));
                  float kwFineNoise = keeperWeatherNoise(kwPos * 2.2 + vec3(14.1, 8.4, 3.2));

                  // 1. ARCHITECTURAL DAMP & CAPILLARY RISE (Darkens porous surfaces, increases specular sheen)
                  float kwRiseHeight = mix(0.20, 0.65, kwBroadNoise);
                  float kwBaseDamp = (1.0 - smoothstep(kwRiseHeight * 0.25, kwRiseHeight, kwDistAboveFloor)) * kwVert;
                  float kwCeilDamp = (1.0 - smoothstep(0.05, 0.40, kwDistBelowCeil)) * (0.35 + 0.65 * kwCornerProx) * kwVert;
                  float kwDampMask = clamp(kwBaseDamp * 0.85 + kwCeilDamp * 0.55, 0.0, 1.0) * mix(0.70, 1.0, kwFineNoise);

                  // Water absorption darkens base albedo
                  diffuseColor.rgb *= mix(1.0, 0.74, kwDampMask * 0.70);
                  // Damp surfaces have higher specular / lower roughness
                  roughnessFactor = mix(roughnessFactor, 0.28, kwDampMask * 0.55);

                  // 2. GRAVITY-ALIGNED RIVULETS FROM ARCHITECTURAL LEAKS (Window sills and ceiling penetrations)
                  float kwLeakRivulet = 0.0;
                  vec3 kwWindows[9];
                  kwWindows[0] = vec3(-3.54, 1.40, 5.55);
                  kwWindows[1] = vec3(-5.45, 1.65, -5.10);
                  kwWindows[2] = vec3(-3.80, 1.65, -7.05);
                  kwWindows[3] = vec3(2.40, 1.65, -7.05);
                  kwWindows[4] = vec3(-5.45, 4.90, -5.87);
                  kwWindows[5] = vec3(-2.49, 4.90, -7.05);
                  kwWindows[6] = vec3(0.89, 4.90, -7.05);
                  kwWindows[7] = vec3(3.40, 4.90, -7.05);
                  kwWindows[8] = vec3(4.55, 4.90, -4.00);

                  for (int j = 0; j < 9; j++) {
                    vec3 w = kwWindows[j];
                    float dy = w.y - kwPos.y;
                    if (dy > -0.05 && dy < 1.40) {
                      float winT = alongX ? w.z : w.x;
                      float wallDist = alongX ? abs(kwPos.x - w.x) : abs(kwPos.z - w.z);
                      if (wallDist < 0.30 && abs(wallT - winT) < 0.65) {
                        float wobble = (keeperWeatherNoise(vec3(kwPos.y * 3.5, winT, 11.2)) - 0.5) * 0.035;
                        float dHoriz = abs(wallT - winT + wobble);
                        float stream = 1.0 - smoothstep(0.012, 0.038, dHoriz);
                        float vFade = smoothstep(1.35, 0.0, dy) * smoothstep(-0.04, 0.04, dy);
                        kwLeakRivulet += stream * vFade * 0.75;
                      }
                    }
                  }

                  vec3 kwCeilLeaks[3];
                  kwCeilLeaks[0] = vec3(-2.85, 3.65, 2.45);
                  kwCeilLeaks[1] = vec3(-3.20, 3.65, -4.50);
                  kwCeilLeaks[2] = vec3(1.25, 3.65, -0.45);

                  for (int k = 0; k < 3; k++) {
                    vec3 cl = kwCeilLeaks[k];
                    float dy = cl.y - kwPos.y;
                    if (dy > 0.0 && dy < 3.0) {
                      float clT = alongX ? cl.z : cl.x;
                      float wallDist = alongX ? abs(kwPos.x - cl.x) : abs(kwPos.z - cl.z);
                      if (wallDist < 0.75) {
                        float wobble = (keeperWeatherNoise(vec3(kwPos.y * 2.8, clT, 42.1)) - 0.5) * 0.04;
                        float dHoriz = abs(wallT - clT + wobble);
                        float stream = 1.0 - smoothstep(0.015, 0.045, dHoriz);
                        float vFade = smoothstep(3.0, 0.0, dy);
                        kwLeakRivulet += stream * vFade * (1.0 - wallDist / 0.75) * 0.65;
                      }
                    }
                  }

                  kwLeakRivulet = clamp(kwLeakRivulet, 0.0, 0.85) * kwVert;
                  diffuseColor.rgb *= mix(1.0, 0.64, kwLeakRivulet);
                  roughnessFactor = mix(roughnessFactor, 0.20, kwLeakRivulet * 0.85);

                  // 3. RESTRAINED CREVICE MOLD IN LOW CORNERS (Muted charcoal green-black, no bright tint)
                  float kwBaseCorner = (1.0 - smoothstep(0.02, 0.20, kwDistAboveFloor)) * smoothstep(0.25, 0.65, kwCornerProx);
                  float kwMoldNoise = keeperWeatherNoise(kwPos * 4.2 + vec3(31.2, 9.4, 18.7));
                  float kwMoldMask = smoothstep(0.48, 0.80, kwMoldNoise) * kwBaseCorner * kwVert * 0.70;
                  vec3 kwMoldColor = vec3(0.055, 0.065, 0.045);
                  diffuseColor.rgb = mix(diffuseColor.rgb, kwMoldColor, kwMoldMask);

                  // 4. MINERAL SALT CRUST ON DRYING BOUNDARIES (Desaturated pale crust)
                  float kwSaltBand = smoothstep(0.20, 0.38, kwDistAboveFloor) * (1.0 - smoothstep(0.40, 0.62, kwDistAboveFloor));
                  float kwSaltNoise = keeperWeatherNoise(kwPos * 3.8 + vec3(7.4, 23.1, 14.8));
                  float kwSaltMask = smoothstep(0.55, 0.82, kwSaltNoise) * kwSaltBand * kwVert * mix(0.3, 0.8, kwExposure) * 0.40;
                  vec3 kwSaltColor = vec3(0.70, 0.68, 0.64);
                  diffuseColor.rgb = mix(diffuseColor.rgb, kwSaltColor, kwSaltMask * 0.50);
                  roughnessFactor = mix(roughnessFactor, 0.88, kwSaltMask * 0.60);

                  // 5. HARDWARE RUST AT MAJOR DOOR/WINDOW HINGE ANCHORS
                  vec3 kwRustAnchors[4];
                  kwRustAnchors[0] = vec3(-5.45, 2.40, -1.20);
                  kwRustAnchors[1] = vec3(-3.50, 3.20, 5.55);
                  kwRustAnchors[2] = vec3(1.80, 3.20, 3.10);
                  kwRustAnchors[3] = vec3(4.55, 3.30, -4.80);

                  float kwRustAccum = 0.0;
                  for (int i = 0; i < 4; i++) {
                    vec3 a = kwRustAnchors[i];
                    float dy = a.y - kwPos.y;
                    if (dy > -0.05 && dy < 1.20) {
                      float anchorT = alongX ? a.z : a.x;
                      float wallDist = alongX ? abs(kwPos.x - a.x) : abs(kwPos.z - a.z);
                      if (wallDist < 0.25) {
                        float lateralDist = abs(wallT - anchorT);
                        float stream = 1.0 - smoothstep(0.015, 0.038, lateralDist);
                        float vertFade = smoothstep(1.20, 0.0, dy) * smoothstep(-0.04, 0.04, dy);
                        float pin = 1.0 - smoothstep(0.01, 0.06, length(kwPos - a));
                        kwRustAccum += stream * vertFade * 0.70 + pin * 1.2;
                      }
                    }
                  }
                  float kwRustMask = clamp(kwRustAccum, 0.0, 0.85) * kwVert;
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.10, 0.05), kwRustMask * 0.75);
                  roughnessFactor = mix(roughnessFactor, 0.85, kwRustMask * 0.50);
                  `,
                );
              }
            };

            targetMaterial.customProgramCacheKey = () =>
              `${originalCacheKey ? originalCacheKey.call(targetMaterial) : ""}|keeper-coastal-weathering-v3`;

            targetMaterial.needsUpdate = true;
            materialCache.set(sourceMaterial, targetMaterial);
          }

          nextMaterials[materialIndex] = targetMaterial;
          materialsChanged = true;

          wrappedMeshEntries.push({
            mesh: object,
            materialIndex,
            original: sourceMaterial,
            wrapped: targetMaterial,
          });
        }

        if (materialsChanged) {
          object.material = Array.isArray(object.material) ? nextMaterials : nextMaterials[0];
        }
      });
    };

    scan();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const handleUpdate = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(scan, 200);
    };

    window.addEventListener("st-elmo:scene-updated", handleUpdate);

    return () => {
      window.removeEventListener("st-elmo:scene-updated", handleUpdate);
      if (debounceTimer) clearTimeout(debounceTimer);

      for (const entry of wrappedMeshEntries) {
        if (Array.isArray(entry.mesh.material)) {
          entry.mesh.material[entry.materialIndex] = entry.original;
        } else {
          entry.mesh.material = entry.original;
        }
      }

      for (const wrapped of materialCache.values()) {
        delete wrapped.userData.coastalWeatheringWrapped;
        wrapped.dispose();
      }
      materialCache.clear();
    };
  }, [scene]);

  return null;
}

const particleFlashlightPosScratch = new THREE.Vector3();
const particleFlashlightDirScratch = new THREE.Vector3();

export function CoastalAtmosphereParticles() {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    // Fewer, finer motes keep the atmosphere quiet instead of snowy.
    const count = 280;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);
    const drifts = new Float32Array(count);

    const random01 = (n: number) => {
      const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };

    for (let i = 0; i < count; i += 1) {
      const x = random01(i * 4 + 1);
      const y = random01(i * 4 + 2);
      const z = random01(i * 4 + 3);
      const seed = random01(i * 4 + 4);

      positions[i * 3] = -5.35 + x * 9.80;
      positions[i * 3 + 1] = 0.72 + y * 6.00;
      positions[i * 3 + 2] = -7.00 + z * 12.48;

      sizes[i] = THREE.MathUtils.lerp(0.018, 0.045, seed);
      phases[i] = random01(i + 91) * Math.PI * 2;
      seeds[i] = seed;
      drifts[i] = THREE.MathUtils.lerp(0.035, 0.10, y);
    }

    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    buffer.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    buffer.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    buffer.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
    return buffer;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uFlashlightPos: { value: new THREE.Vector3(0.25, -0.35, 0.0) },
          uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        },
        vertexShader: `
          uniform float uTime;
          attribute float aSize;
          attribute float aPhase;
          attribute float aSeed;
          attribute float aDrift;
          varying float vDustSeed;
          varying vec3 vDustWorldPos;

          void main() {
            vec3 p = position;
            float t = uTime * aDrift;

            p.x += sin(t + aPhase * 1.7) * 0.12;
            p.y += sin(t * 0.72 + aPhase * 0.9) * 0.075;
            p.z += cos(t * 0.83 + aPhase * 1.3) * 0.12;

            if (p.x > 4.45) p.x = -5.35;
            if (p.x < -5.35) p.x = 4.45;
            if (p.y > 6.72) p.y = 0.72;
            if (p.y < 0.72) p.y = 6.72;
            if (p.z > 5.48) p.z = -7.00;
            if (p.z < -7.00) p.z = 5.48;

            vDustWorldPos = p;
            vDustSeed = aSeed;

            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            gl_PointSize = clamp(
              aSize * (180.0 / max(0.5, -mvPosition.z)),
              1.0,
              3.5
            );
          }
        `,
        fragmentShader: `
          uniform vec3 uFlashlightPos;
          uniform vec3 uFlashlightDir;
          varying float vDustSeed;
          varying vec3 vDustWorldPos;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);
            float r = length(uv);
            if (r > 0.5) discard;

            // A soft, faint body with a tiny central glint.
            float body = 1.0 - smoothstep(0.08, 0.5, r);
            vec3 toDust = vDustWorldPos - uFlashlightPos;
            float distanceToLight = length(toDust);
            vec3 dustDirection = normalize(toDust);
            float cone = dot(dustDirection, normalize(uFlashlightDir));

            float coneFade = smoothstep(
              cos(radians(24.0)),
              cos(radians(13.0)),
              cone
            );
            float distanceFade = 1.0 - smoothstep(1.0, 7.0, distanceToLight);
            float beam = coneFade * distanceFade;

            float core = 1.0 - smoothstep(0.015, 0.15, r);
            float glint = core * beam * mix(0.30, 1.0, vDustSeed);
            float bodyAlpha = body * mix(0.025, 0.065, vDustSeed);
            float glintAlpha = glint * 0.58;

            vec3 dustColor = vec3(0.58, 0.64, 0.64);
            vec3 glintColor = vec3(0.94, 0.91, 0.78);
            vec3 color = mix(dustColor, glintColor, glint);
            float alpha = clamp(bodyAlpha + glintAlpha, 0.0, 0.72);
            gl_FragColor = vec4(color, alpha);
          }
        `,
        toneMapped: false,
      }),
    [],
  );

  useFrame(({ clock, camera }) => {
    const points = pointsRef.current;
    if (!points) return;

    const pointsMaterial = points.material;
    if (!(pointsMaterial instanceof THREE.ShaderMaterial)) return;

    pointsMaterial.uniforms.uTime.value = clock.elapsedTime;
    camera.getWorldPosition(particleFlashlightPosScratch);
    camera.getWorldDirection(particleFlashlightDirScratch);
    pointsMaterial.uniforms.uFlashlightPos.value.copy(particleFlashlightPosScratch);
    pointsMaterial.uniforms.uFlashlightDir.value.copy(particleFlashlightDirScratch);
    points.frustumCulled = false;
  });

  return (
    <points ref={pointsRef} geometry={geometry} material={material} renderOrder={3} />
  );
}

// ========================================================
// KEEPER HOUSE REALISM PASS: MICRO-GEOMETRY / POM LAYER
// ========================================================
export function KeeperMicroGeometryPass() {
  const { scene } = useThree();

  useEffect(() => {
    const pomEntries: Array<{
      mesh: THREE.Mesh;
      materialIndex: number;
      material: THREE.Material;
      original: THREE.Material;
      originalOnBeforeCompile: NonNullable<THREE.Material["onBeforeCompile"]>;
      originalCacheKey: THREE.Material["customProgramCacheKey"];
    }> = [];

    const scan = () => {
      scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let materialIndex = 0; materialIndex < materials.length; materialIndex++) {
          const sourceMaterial = materials[materialIndex];
          if (
            !(
              sourceMaterial instanceof THREE.MeshStandardMaterial ||
              sourceMaterial instanceof THREE.MeshPhysicalMaterial
            ) ||
            !sourceMaterial.userData.useKeeperPOM ||
            sourceMaterial.userData.isParlorWallpaper ||
            sourceMaterial.userData.keeperPOMWrapped
          ) {
            continue;
          }

          const { material, original } = acquireKeeperPassMaterial(
            obj,
            materialIndex,
            "keeperPOM",
          );
          if (
            !(
              material instanceof THREE.MeshStandardMaterial ||
              material instanceof THREE.MeshPhysicalMaterial
            ) ||
            material.userData.keeperPOMWrapped
          ) {
            continue;
          }

          const originalOnBeforeCompile = material.onBeforeCompile;
          const originalCacheKey = material.customProgramCacheKey;
          applyKeeperPOMToMaterial(material);

          pomEntries.push({
            mesh: obj,
            materialIndex,
            material,
            original,
            originalOnBeforeCompile,
            originalCacheKey,
          });
        }
      });
    };

    scan();
    const timer = setTimeout(scan, 250);
    return () => {
      clearTimeout(timer);
      for (const entry of pomEntries) {
        if (entry.material.userData.keeperPOMWrapped) {
          entry.material.onBeforeCompile = entry.originalOnBeforeCompile;
          entry.material.customProgramCacheKey = entry.originalCacheKey;
          delete entry.material.userData.keeperPOMWrapped;
          entry.material.needsUpdate = true;
        }
        releaseKeeperPassMaterial(
          entry.mesh,
          entry.material,
          "keeperPOM",
          entry.original,
          entry.materialIndex,
        );
      }
    };
  }, [scene]);

  return null;
}

// ========================================================
// KEEPER HOUSE REALISM PASS: DETERMINISTIC ENVIRONMENTAL DEBRIS SCATTER
// ========================================================
function createKeeperLCG(seed: number) {
  let s = seed >>> 0;
  return function() {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function KeeperHouseDebrisScatter() {
  const woodMeshRef = useRef<THREE.InstancedMesh>(null);
  const pebbleMeshRef = useRef<THREE.InstancedMesh>(null);
  const organicMeshRef = useRef<THREE.InstancedMesh>(null);
  const mortarMeshRef = useRef<THREE.InstancedMesh>(null);

  const debrisData = useMemo(() => {
    const rng = createKeeperLCG(1888042);
    const randRange = (min: number, max: number) => min + rng() * (max - min);

    interface Item {
      type: 0 | 1 | 2 | 3;
      pos: [number, number, number];
      rot: [number, number, number];
      scale: [number, number, number];
      isDamp: boolean;
    }

    const items: Item[] = [];

    const checkDamp = (x: number, y: number, z: number) => {
      if (y > 2.0) return false;
      const d1 = Math.hypot(x - (-5.45), z - (-5.10));
      const d2 = Math.hypot(x - (-1.0), z - (-7.05));
      const d3 = Math.hypot(x - 0.0, z - 3.4);
      return d1 < 1.4 || d2 < 1.3 || d3 < 1.2;
    };

    // 1. Kitchen Zone (Floor Y = 0.603)
    for (let i = 0; i < 48; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.35) {
        x = randRange(-5.2, -1.0);
        z = randRange(-7.0, -6.55);
      } else if (pick < 0.65) {
        x = randRange(-5.35, -4.85);
        z = randRange(-6.8, -3.0);
      } else if (pick < 0.85) {
        x = randRange(-2.2, -1.0);
        z = randRange(-3.8, -2.8);
      } else {
        x = randRange(-4.9, -4.4);
        z = randRange(-3.6, -3.0);
      }

      const y = 0.603;
      const isDamp = checkDamp(x, y, z);
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.04, 0.04), randRange(0, Math.PI * 2), randRange(-0.04, 0.04)],
        scale: [randRange(0.7, 1.3), randRange(0.7, 1.2), randRange(0.7, 1.3)],
        isDamp,
      });
    }

    // 2. Parlor Zone (Floor Y = 0.603)
    for (let i = 0; i < 22; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.45) {
        x = randRange(-5.2, -1.2);
        z = randRange(4.95, 5.35);
      } else if (pick < 0.75) {
        x = randRange(-5.35, -4.95);
        z = randRange(0.5, 4.5);
      } else {
        x = randRange(-1.4, -1.0);
        z = randRange(-2.3, -1.2);
      }

      const y = 0.603;
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.02, 0.02), randRange(0, Math.PI * 2), randRange(-0.02, 0.02)],
        scale: [randRange(0.6, 1.0), randRange(0.6, 1.0), randRange(0.6, 1.0)],
        isDamp: false,
      });
    }

    // 3. Foyer / Hallway Zone (Floor Y = 0.603)
    for (let i = 0; i < 36; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.40) {
        x = randRange(3.95, 4.35);
        z = randRange(-6.8, 3.0);
      } else if (pick < 0.70) {
        x = randRange(-0.55, 0.55);
        z = randRange(2.8, 3.25);
      } else {
        x = randRange(-0.65, -0.35);
        z = randRange(0.5, 2.2);
      }

      const y = 0.603;
      const isDamp = checkDamp(x, y, z);
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.03, 0.03), randRange(0, Math.PI * 2), randRange(-0.03, 0.03)],
        scale: [randRange(0.7, 1.2), randRange(0.7, 1.1), randRange(0.7, 1.2)],
        isDamp,
      });
    }

    // 4. Stairs: Treads clear, only stringer nook
    for (let i = 0; i < 4; i++) {
      items.push({
        type: 0,
        pos: [-0.08 + randRange(-0.05, 0.05), 0.603, 0.72 + randRange(-0.05, 0.05)],
        rot: [0, randRange(0, Math.PI), 0],
        scale: [0.6, 0.6, 0.6],
        isDamp: false,
      });
    }

    // 5. Upper Floor Rooms & Gallery (Floor Y = 3.803)
    for (let i = 0; i < 52; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.35) {
        x = randRange(-5.2, -3.2);
        z = randRange(-2.4, 2.5);
      } else if (pick < 0.70) {
        x = randRange(-5.2, -1.2);
        z = randRange(-6.8, -3.2);
      } else {
        x = randRange(2.4, 4.2);
        z = randRange(-6.8, -2.8);
      }

      const y = 3.803;
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.03, 0.03), randRange(0, Math.PI * 2), randRange(-0.03, 0.03)],
        scale: [randRange(0.7, 1.25), randRange(0.7, 1.1), randRange(0.7, 1.25)],
        isDamp: false,
      });
    }

    // 6. Attic & Belvedere (Floor Y = 6.903)
    for (let i = 0; i < 80; i++) {
      let x = 0, z = 0;
      const pick = rng();
      if (pick < 0.35) {
        x = randRange(-5.15, -4.5);
        z = randRange(-6.7, 2.8);
      } else if (pick < 0.65) {
        x = randRange(-5.2, -4.7);
        z = randRange(-4.2, -3.2);
      } else {
        x = randRange(3.4, 4.15);
        z = randRange(-6.7, 2.8);
      }

      const y = 6.903;
      const type = (i % 4) as 0 | 1 | 2 | 3;
      items.push({
        type,
        pos: [x, y, z],
        rot: [randRange(-0.05, 0.05), randRange(0, Math.PI * 2), randRange(-0.05, 0.05)],
        scale: [randRange(0.8, 1.4), randRange(0.8, 1.2), randRange(0.8, 1.4)],
        isDamp: false,
      });
    }

    return items;
  }, []);

  const woodItems = useMemo(() => debrisData.filter((d) => d.type === 0), [debrisData]);
  const pebbleItems = useMemo(() => debrisData.filter((d) => d.type === 1), [debrisData]);
  const organicItems = useMemo(() => debrisData.filter((d) => d.type === 2), [debrisData]);
  const mortarItems = useMemo(() => debrisData.filter((d) => d.type === 3), [debrisData]);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Euler();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const color = new THREE.Color();

    const setupInstances = (
      mesh: THREE.InstancedMesh | null,
      items: typeof debrisData,
      baseColorHex: string,
      dampColorHex: string
    ) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        position.set(...item.pos);
        rotation.set(...item.rot);
        quaternion.setFromEuler(rotation);
        scale.set(...item.scale);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);

        color.set(item.isDamp ? dampColorHex : baseColorHex);
        mesh.setColorAt(i, color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    setupInstances(woodMeshRef.current, woodItems, "#463626", "#261c14");
    setupInstances(pebbleMeshRef.current, pebbleItems, "#4c4842", "#2d2a26");
    setupInstances(organicMeshRef.current, organicItems, "#2e3422", "#191e12");
    setupInstances(mortarMeshRef.current, mortarItems, "#8a8477", "#524e46");
  }, [woodItems, pebbleItems, organicItems, mortarItems, debrisData]);

  const woodGeom = useMemo(() => new THREE.BoxGeometry(0.08, 0.007, 0.022), []);
  const pebbleGeom = useMemo(() => new THREE.IcosahedronGeometry(0.016, 0), []);
  const organicGeom = useMemo(() => new THREE.BoxGeometry(0.05, 0.003, 0.016), []);
  const mortarGeom = useMemo(() => new THREE.BoxGeometry(0.022, 0.012, 0.018), []);

  const woodMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 }), []);
  const pebbleMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.04 }), []);
  const organicMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.80, metalness: 0.0 }), []);
  const mortarMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0.0 }), []);

  return (
    <group name="keeper-house-environmental-debris" userData={{ noCollision: true, stElmoDebris: true }}>
      {/* Contact AO Darkening Planes beneath furniture feet & leak debris so nothing floats */}
      {/* Sofa Feet Contact AO */}
      <mesh position={[-4.50, 0.603, 4.70]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh position={[-2.58, 0.603, 4.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh position={[-4.40, 0.603, 3.90]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.14, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.60} depthWrite={false} />
      </mesh>
      <mesh position={[-2.65, 0.603, 3.65]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.14, 16]} />
        <meshBasicMaterial color="#040404" transparent opacity={0.60} depthWrite={false} />
      </mesh>
      <instancedMesh ref={woodMeshRef} args={[woodGeom, woodMat, woodItems.length]} receiveShadow />
      <instancedMesh ref={pebbleMeshRef} args={[pebbleGeom, pebbleMat, pebbleItems.length]} receiveShadow />
      <instancedMesh ref={organicMeshRef} args={[organicGeom, organicMat, organicItems.length]} receiveShadow />
      <instancedMesh ref={mortarMeshRef} args={[mortarGeom, mortarMat, mortarItems.length]} receiveShadow />
    </group>
  );
}

// ========================================================
// KEEPER HOUSE REALISM PASS: SCREEN-SPACE POST-PROCESSING
// ========================================================
export function KeeperHousePostProcessing({
  vignetteIntensity = 0.28,
  chromaticAberration = 0.0016,
  grainIntensity = 0.022,
}: {
  vignetteIntensity?: number;
  chromaticAberration?: number;
  grainIntensity?: number;
}) {
  const { size } = useThree();
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const material = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uVignetteIntensity: { value: vignetteIntensity },
        uChromaticAberration: { value: chromaticAberration },
        uGrainIntensity: { value: grainIntensity },
        uTime: { value: 0.0 },
        uAspect: { value: size.width / Math.max(1, size.height) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uVignetteIntensity;
        uniform float uChromaticAberration;
        uniform float uGrainIntensity;
        uniform float uTime;
        uniform float uAspect;
        varying vec2 vUv;

        float keeperPostHash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        void main() {
          vec2 uv = vUv;
          vec2 centered = (uv - 0.5) * vec2(1.0, 1.0 / max(0.1, uAspect));
          float dist = length(centered) * 1.4142;

          // 1. Photographic Vignette (corner darkening)
          float vig = smoothstep(0.48, 1.25, dist) * uVignetteIntensity;

          // 2. Optical Edge Dispersion / Chromatic fringe
          float edgeDispersion = smoothstep(0.65, 1.35, dist);
          float angle = atan(centered.y, centered.x);
          vec3 fringe = mix(
            vec3(0.015, 0.035, 0.08), // cool blue/cyan tint at edge
            vec3(0.08, 0.025, 0.01),  // warm red/amber tint opposite
            sin(angle * 2.0) * 0.5 + 0.5
          ) * edgeDispersion * (uChromaticAberration * 40.0);

          // 3. Fine Animated Film Grain
          vec2 grainCoord = gl_FragCoord.xy * 0.5 + vec2(fract(uTime * 43.123), fract(uTime * 89.456));
          float grain = keeperPostHash(grainCoord);
          float grainDither = (grain - 0.5) * uGrainIntensity;

          // Base overlay: vignette darkens to black, fringe tints edges, grain breaks up banding
          vec3 overlayColor = clamp(fringe + vec3(grainDither), 0.0, 1.0);
          float overlayAlpha = clamp(vig + abs(grainDither) * 0.85 + edgeDispersion * 0.05, 0.0, 0.95);

          gl_FragColor = vec4(overlayColor, overlayAlpha);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    return mat;
  }, [vignetteIntensity, chromaticAberration, grainIntensity, size.width, size.height]);

  useEffect(() => {
    materialRef.current = material;
    const activeMaterial = materialRef.current;
    activeMaterial.uniforms.uVignetteIntensity.value = vignetteIntensity;
    activeMaterial.uniforms.uChromaticAberration.value = chromaticAberration;
    activeMaterial.uniforms.uGrainIntensity.value = grainIntensity;
    activeMaterial.uniforms.uAspect.value = size.width / Math.max(1, size.height);
  }, [vignetteIntensity, chromaticAberration, grainIntensity, size.width, size.height, material]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <mesh
      renderOrder={99999}
      frustumCulled={false}
      material={material}
    >
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}


export default function KeeperHouseAtmosphere() {
  return (
    <group name="keeper-house-atmosphere">
      <CoastalMoistureSurfacePass />
      <CoastalWeatheringSurfacePass />
      <CoastalAtmosphereParticles />
      <KeeperHouseDebrisScatter />
    </group>
  );
}
