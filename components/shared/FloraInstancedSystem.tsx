"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGLTF } from "@react-three/drei";
import { COHERENT_WIND_GLSL } from "@/lib/cinematics/windField";
import { globalWindUniform } from "@/hooks/useGlobalWind";
import { floraInstancesOccupyOneCell, partitionFloraInstances } from "./floraSpatialPartition";

export const FLORA_MODELS = {
  spruceNorway: {
    high: "/objects/case03/realistic_hd_norway_spruce_343.glb",
    mid: "/objects/case03/lod/spruce_norway_medium.glb",
    far: "/objects/case03/lod/spruce_norway_far.glb",
  },
  spruceBlack: {
    high: "/objects/case03/realistic_hd_black_spruce_238.glb",
    mid: "/objects/case03/lod/spruce_black_medium.glb",
    far: "/objects/case03/lod/spruce_black_far.glb",
  },
  bush: {
    high: "/objects/case03/bush-01.glb",
    mid: "/objects/case03/lod/bush_medium.glb",
    far: "/objects/case03/lod/bush_far.glb",
  },
  furGrass: {
    high: "/objects/case03/fur_grass.glb",
    mid: "/objects/case03/lod/fur_grass_medium.glb",
    far: "/objects/case03/lod/fur_grass_far.glb",
  },
  elm: {
    high: "/objects/case03/lod/tree_small_02_clean.glb",
    mid: "/objects/case03/lod/tree_small_02_medium.glb",
    far: "/objects/case03/lod/tree_small_02_far.glb",
  },
} as const;

export interface FloraTransformEntry {
  position: THREE.Vector3;
  scale: THREE.Vector3;
  rotation: THREE.Quaternion;
  tint?: THREE.Vector3;
}

export function makeMatrixAttribute(
  entries: Array<{ position: THREE.Vector3; scale: THREE.Vector3; rotation: THREE.Quaternion }>,
): THREE.InstancedBufferAttribute {
  const values = new Float32Array(entries.length * 16);
  const matrix = new THREE.Matrix4();
  const identityRotation = new THREE.Quaternion();
  const unitScale = new THREE.Vector3(1, 1, 1);

  entries.forEach((entry, index) => {
    matrix.compose(entry.position, entry.rotation ?? identityRotation, entry.scale ?? unitScale);
    matrix.toArray(values, index * 16);
  });

  return new THREE.InstancedBufferAttribute(values, 16);
}

export function makeTintAttribute(entries: Array<{ tint?: THREE.Vector3 }>): THREE.InstancedBufferAttribute {
  const values = new Float32Array(entries.length * 3);
  entries.forEach((entry, index) => {
    const t = entry.tint ?? new THREE.Vector3(1, 1, 1);
    values[index * 3 + 0] = t.x;
    values[index * 3 + 1] = t.y;
    values[index * 3 + 2] = t.z;
  });
  return new THREE.InstancedBufferAttribute(values, 3);
}

export interface FloraShaderOptions {
  geomMinY: number;
  geomHeight: number;
  geomRadius: number;
  speciesType: "conifer" | "elm" | "bush" | "grass";
  isLeaf: boolean;
  hasTint: boolean;
}

export function setupFloraShader(mat: THREE.Material, opts: FloraShaderOptions, depthOnly = false) {
  mat.userData.floraOptions = opts;
  if (mat instanceof THREE.MeshStandardMaterial) mat.emissive.setRGB(0, 0, 0);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalWindUniform;
    shader.uniforms.uGeomMinY = { value: opts.geomMinY };
    shader.uniforms.uGeomHeight = { value: opts.geomHeight };
    shader.uniforms.uGeomRadius = { value: opts.geomRadius };

    let trunkFreq = 0.85;
    let trunkAmp = 0.32;
    let leafFreq = 3.6;
    let leafAmp = 0.052;

    if (opts.speciesType === "elm") {
      trunkFreq = 0.72;
      trunkAmp = 0.38;
      leafFreq = 2.8;
      leafAmp = 0.078;
    } else if (opts.speciesType === "bush") {
      trunkFreq = 2.2;
      trunkAmp = 0.075;
      leafFreq = 4.2;
      leafAmp = 0.048;
    } else if (opts.speciesType === "grass") {
      trunkFreq = 4.5;
      trunkAmp = 0.032;
      leafFreq = 6.2;
      leafAmp = 0.022;
    }

    shader.uniforms.uTrunkFreq = { value: trunkFreq };
    shader.uniforms.uTrunkAmp = { value: trunkAmp };
    shader.uniforms.uLeafFreq = { value: leafFreq };
    shader.uniforms.uLeafAmp = { value: leafAmp };

    shader.vertexShader = `
      uniform float uTime;
      uniform float uGeomMinY;
      uniform float uGeomHeight;
      uniform float uGeomRadius;
      uniform float uTrunkFreq;
      uniform float uTrunkAmp;
      uniform float uLeafFreq;
      uniform float uLeafAmp;
      attribute float aWindPhase;
      attribute float aWindAmp;
      varying float vFloraHeightNorm;
      varying float vFloraRadialNorm;
      varying vec3 vFloraWorldPos;
      ${COHERENT_WIND_GLSL}
      ${opts.hasTint ? "attribute vec3 aFoliageTint; varying vec3 vFoliageTint;" : ""}
      ${shader.vertexShader}
    `;

    if (opts.isLeaf) {
      const sphericalBlend = opts.speciesType === "grass" ? "0.55" : opts.speciesType === "conifer" ? "0.52" : "0.68";
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vec3 crownCenter = vec3(0.0, uGeomMinY + uGeomHeight * ${opts.speciesType === "grass" ? "0.0" : "0.58"}, 0.0);
        vec3 sphericalDir = normalize(position - crownCenter + vec3(0.0, 0.15, 0.0));
        objectNormal = normalize(mix(objectNormal, sphericalDir, ${sphericalBlend}));`,
      );
    }

    if (opts.hasTint) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFoliageTint = aFoliageTint;`,
      );
    }

    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      vec4 mvPosition = vec4( transformed, 1.0 );
      float localH = clamp((transformed.y - uGeomMinY) / max(0.1, uGeomHeight), 0.0, 1.0);
      float localR = clamp(length(transformed.xz) / max(0.1, uGeomRadius), 0.0, 1.0);
      vFloraHeightNorm = localH;
      vFloraRadialNorm = localR;

      #ifdef USE_BATCHING
        mvPosition = batchingMatrix * mvPosition;
      #endif
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;

        vec3 worldOrigin = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float instScaleY = max(0.1, length(vec3(instanceMatrix[0][1], instanceMatrix[1][1], instanceMatrix[2][1])));
        float worldHeight = max(0.2, uGeomHeight * instScaleY);

        float h = clamp((mvPosition.y - (worldOrigin.y + uGeomMinY * instScaleY)) / worldHeight, 0.0, 1.0);
        vFloraHeightNorm = h;

        vec2 windDir = vec2(-0.906, 0.423);
        vec2 windPerp = vec2(-0.423, -0.906);

        float gustCoord = dot(worldOrigin.xz, windDir) - uTime * 3.2;
        float gustWave = sin(gustCoord * 0.016) * 0.5 + sin(gustCoord * 0.038 + 1.5) * 0.28 + 0.18;
        float gustPulse = smoothstep(0.62, 0.94, gustWave);
        float gustFactor = (1.0 + gustPulse * 0.35) * photographicWindGust((modelMatrix * vec4(worldOrigin, 1.0)).xz, uTime);

        float treePhase = aWindPhase + dot(worldOrigin.xz, vec2(0.08, 0.12));
        float treeAmp = aWindAmp;

        float swayInLine = (sin(uTime * uTrunkFreq + treePhase) * 0.70 + sin(uTime * uTrunkFreq * 1.74 + treePhase * 1.3) * 0.30) * gustFactor;
        float swayCross = sin(uTime * uTrunkFreq * 0.85 + treePhase * 1.6 + 0.7) * 0.32 * gustFactor;
        float trunkBend = pow(h, 2.50);

        vec3 trunkOffset = vec3(
          windDir.x * swayInLine + windPerp.x * swayCross,
          -abs(swayInLine) * 0.025,
          windDir.y * swayInLine + windPerp.y * swayCross
        ) * (uTrunkAmp * trunkBend * treeAmp);

        mvPosition.xyz += trunkOffset;

        ${opts.isLeaf ? `
          float rNorm = localR;
          float branchPhase = treePhase * 2.1 + transformed.x * 3.5 + transformed.z * 3.1;
          float branchFlutter = sin(uTime * uLeafFreq + branchPhase) * uLeafAmp * rNorm * (0.25 + 0.75 * h);
          float branchDip = -abs(swayInLine) * 0.045 * rNorm * h * gustFactor;
          vec3 leafOffset = vec3(
            windDir.x * branchFlutter + windPerp.x * (branchFlutter * 0.5),
            branchDip + sin(uTime * uLeafFreq * 1.3 + branchPhase) * (uLeafAmp * 0.35) * rNorm,
            windDir.y * branchFlutter + windPerp.y * (branchFlutter * 0.5)
          ) * treeAmp;
          mvPosition.xyz += leafOffset;
        ` : ""}
      #endif

      vFloraWorldPos = (modelMatrix * mvPosition).xyz;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
      `,
    );

    if (depthOnly) return;
    shader.fragmentShader = `
      varying float vFloraHeightNorm;
      varying float vFloraRadialNorm;
      varying vec3 vFloraWorldPos;
      ${opts.hasTint ? "varying vec3 vFoliageTint;" : ""}
      ${shader.fragmentShader}
    `;

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      ${opts.hasTint ? `
        if (abs(vFoliageTint.r - 1.0) > 0.02 || abs(vFoliageTint.g - 1.0) > 0.02 || abs(vFoliageTint.b - 1.0) > 0.02) {
          ${opts.speciesType === "elm" ? `
            float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            vec3 autumnLeaf = vFoliageTint * (lum * 1.72 + 0.06);
            diffuseColor.rgb = mix(diffuseColor.rgb * (vFoliageTint * 1.12), autumnLeaf, 0.70);
          ` : `
            diffuseColor.rgb *= vFoliageTint;
          `}
        }
      ` : ""}

      float rootContactAO = smoothstep(0.0, ${opts.speciesType === "grass" ? "0.38" : "0.14"}, vFloraHeightNorm);
      diffuseColor.rgb *= mix(0.28, 1.0, rootContactAO);

      ${opts.isLeaf ? `
        float shellOcclusion = mix(0.46, 1.08, clamp(vFloraRadialNorm * 0.65 + vFloraHeightNorm * 0.45, 0.0, 1.0));
        diffuseColor.rgb *= shellOcclusion;

        // Thin-leaf subsurface translucency / back-light transmission
        vec3 viewDirF = normalize(vViewPosition);
        float edgeGrazing = pow(1.0 - abs(dot(normalize(vNormal), viewDirF)), 2.0);
        float backTrans = edgeGrazing * (max(0.0, 1.0 - vFloraHeightNorm) * 0.6 + 0.4);
        diffuseColor.rgb += diffuseColor.rgb * vec3(1.12, 1.18, 0.72) * backTrans * 0.16;

        // Subtle inner-canopy ambient occlusion (max 15% darkening)
        float canopyDepth = smoothstep(0.0, 0.8, vFloraHeightNorm) * (1.0 - smoothstep(0.6, 1.0, vFloraRadialNorm));
        diffuseColor.rgb *= clamp(1.0 - canopyDepth * 0.15, 0.85, 1.0);
      ` : ""}
      `,
    );

    const wetSheen = opts.speciesType === "grass" ? "0.24" : opts.isLeaf ? "0.38" : "0.34";
    const wetTargetRoughness = opts.isLeaf ? (opts.speciesType === "grass" ? "0.42" : "0.30") : "0.24";
    const wetDarkening = opts.isLeaf ? (opts.speciesType === "grass" ? "0.13" : "0.10") : "0.20";

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `#include <alphatest_fragment>
      float surfaceWetVariation = 0.72 + 0.28 * sin(vFloraWorldPos.x * 0.45 + vFloraWorldPos.y * 0.85 + vFloraWorldPos.z * 0.45);
      diffuseColor.rgb *= 1.0 - ${wetDarkening} * surfaceWetVariation;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      float foliageWetMask = ${wetSheen} * (0.72 + 0.28 * sin(vFloraWorldPos.x * 0.37 + vFloraWorldPos.z * 0.41));
      float basalWetSlickness = 1.0 - smoothstep(0.0, 0.16, vFloraHeightNorm);
      roughnessFactor = mix(roughnessFactor, ${wetTargetRoughness}, max(foliageWetMask, basalWetSlickness * 0.65));`,
    );

    (mat as THREE.Material & { userData: { shader?: unknown } }).userData.shader = shader;
  };

  mat.customProgramCacheKey = () =>
    `flora-wet-v4-${depthOnly}-${opts.speciesType}-${opts.isLeaf ? "foliage" : "bark"}-${opts.hasTint ? "tint" : "plain"}`;
}

function FloraInstancedMeshChunk({
  geometry,
  material,
  depthMaterial,
  matrices,
  foliageTints,
  windIndices,
  isLeaf,
  castShadow,
  receiveShadow,
  legacyBounds,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  depthMaterial: THREE.MeshDepthMaterial;
  matrices: THREE.InstancedBufferAttribute;
  foliageTints?: THREE.InstancedBufferAttribute | null;
  windIndices?: number[];
  isLeaf: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  legacyBounds: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  const chunkGeo = useMemo(() => {
    // Lightweight geometry wrapper: share underlying vertex buffers, normal buffers,
    // and indices with the base geometry rather than duplicating megabytes of VRAM.
    const geo = new THREE.BufferGeometry();
    for (const key in geometry.attributes) {
      geo.setAttribute(key, geometry.attributes[key]);
    }
    if (geometry.index) {
      geo.setIndex(geometry.index);
    }
    if (geometry.boundingBox) {
      geo.boundingBox = geometry.boundingBox.clone();
    }
    if (geometry.boundingSphere) {
      geo.boundingSphere = geometry.boundingSphere.clone();
    }

    const count = matrices.count;
    const phases = new Float32Array(count);
    const amps = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const seed = ((windIndices?.[i] ?? i) * 127.1 + 311.7) % 32.123;
      phases[i] = Math.sin(seed * 43758.5453) * Math.PI * 2;
      amps[i] = 0.78 + Math.abs(Math.sin(seed * 23421.631)) * 0.32;
    }
    geo.setAttribute("aWindPhase", new THREE.InstancedBufferAttribute(phases, 1));
    geo.setAttribute("aWindAmp", new THREE.InstancedBufferAttribute(amps, 1));
    if (foliageTints && isLeaf) {
      geo.setAttribute("aFoliageTint", foliageTints);
    }
    return geo;
  }, [geometry, matrices, foliageTints, windIndices, isLeaf]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    mesh.computeBoundingSphere();
    if (mesh.boundingSphere) {
      // The shader adds its displacement after instance scaling. Its maximum
      // trunk bend (<0.60 m) plus leaf flutter (<0.18 m) fits in 1 m, even at
      // peak gust; use an absolute margin instead of inflating the entire
      // cluster radius by 30% (which makes large chunks visible too early).
      mesh.boundingSphere.radius = legacyBounds
        ? mesh.boundingSphere.radius * 1.30 + 1.0
        : mesh.boundingSphere.radius + 1.0;
    }
    if (legacyBounds && mesh.geometry.boundingSphere) {
      mesh.geometry.boundingSphere.radius *= 1.30;
    }
    mesh.layers.set(0);
    // Static Matrix Freeze: Eliminate per-frame CPU matrix update calculations
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (mesh.instanceMatrix) {
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      mesh.instanceMatrix.needsUpdate = false;
    }
  }, [chunkGeo, legacyBounds]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[chunkGeo, material, matrices.count]}
      castShadow={castShadow}
      customDepthMaterial={depthMaterial}
      receiveShadow={receiveShadow}
      frustumCulled={true}
    >
      <primitive object={matrices} attach="instanceMatrix" />
    </instancedMesh>
  );
}

export function FloraInstancedMesh({
  gltfPath,
  matrices,
  foliageTints,
  castShadow = false,
  receiveShadow = false,
  chunkSize = 60.0,
  windCellSize = chunkSize,
}: {
  gltfPath: string;
  matrices: THREE.InstancedBufferAttribute | null;
  foliageTints?: THREE.InstancedBufferAttribute | null;
  castShadow?: boolean;
  receiveShadow?: boolean;
  layer?: number;
  chunkSize?: number;
  /** Preserve wind phase indices when a render cell width changes. */
  windCellSize?: number;
}) {
  const gltf = useGLTF(gltfPath);

  const meshData = useMemo(() => {
    const data: {
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
      depthMaterial: THREE.MeshDepthMaterial;
      isLeaf: boolean;
    }[] = [];
    gltf.scene.updateMatrixWorld(true);

    const isElm = gltfPath.includes("tree_elm") || gltfPath.includes("elm") || gltfPath.includes("tree_small");
    const isGrass = gltfPath.includes("grass");
    const isBush = gltfPath.includes("bush");
    const speciesType: "conifer" | "elm" | "bush" | "grass" =
      isGrass ? "grass" : isElm ? "elm" : isBush ? "bush" : "conifer";

    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse((child: THREE.Object3D) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry && mesh.material) meshes.push(mesh);
    });

    if (isElm && !gltfPath.includes("tree_small") && meshes.length > 2) {
      const barkGeoms: THREE.BufferGeometry[] = [];
      const leafGeoms: THREE.BufferGeometry[] = [];
      let barkMat: THREE.Material | null = null;
      let leafMat: THREE.Material | null = null;

      for (const mesh of meshes) {
        const geom = mesh.geometry.clone();
        geom.applyMatrix4(mesh.matrixWorld);
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const matName = (mat.name || "").toLowerCase();
        if (/leaf|leaves/.test(matName)) {
          leafGeoms.push(geom);
          if (!leafMat) leafMat = mat.clone();
        } else {
          barkGeoms.push(geom);
          if (!barkMat) barkMat = mat.clone();
        }
      }

      if (barkGeoms.length > 0 && barkMat) {
        const mergedBark = BufferGeometryUtils.mergeGeometries(barkGeoms, false);
        if (mergedBark) {
          if (barkMat instanceof THREE.MeshStandardMaterial && barkMat.color) {
            barkMat.color.multiplyScalar(0.72);
          }
          mergedBark.computeBoundingBox();
          const bb = mergedBark.boundingBox || new THREE.Box3();
          const geomMinY = bb.min.y;
          const geomHeight = Math.max(0.1, bb.max.y - bb.min.y);
          const geomRadius = Math.max(0.1, Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x), Math.abs(bb.min.z), Math.abs(bb.max.z)));

          setupFloraShader(barkMat, { geomMinY, geomHeight, geomRadius, speciesType, isLeaf: false, hasTint: false });
          const barkStd = barkMat as THREE.MeshStandardMaterial;
          const barkDepth = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking,
            map: barkStd.map,
            alphaMap: barkStd.alphaMap,
            alphaTest: barkStd.alphaTest,
            side: barkStd.side,
          });
          setupFloraShader(barkDepth, { geomMinY, geomHeight, geomRadius, speciesType, isLeaf: false, hasTint: false }, true);
          data.push({ geometry: mergedBark, material: barkMat, depthMaterial: barkDepth, isLeaf: false });
        }
      }

      if (leafGeoms.length > 0 && leafMat) {
        const mergedLeaf = BufferGeometryUtils.mergeGeometries(leafGeoms, false);
        if (mergedLeaf) {
          leafMat.transparent = false;
          leafMat.alphaTest = 0.15;
          leafMat.depthWrite = true;
          leafMat.alphaToCoverage = true;
          if (leafMat instanceof THREE.MeshStandardMaterial) {
            leafMat.side = THREE.DoubleSide;
            leafMat.roughness = 0.65;
          }
          mergedLeaf.computeBoundingBox();
          const bb = mergedLeaf.boundingBox || new THREE.Box3();
          const geomMinY = bb.min.y;
          const geomHeight = Math.max(0.1, bb.max.y - bb.min.y);
          const geomRadius = Math.max(0.1, Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x), Math.abs(bb.min.z), Math.abs(bb.max.z)));

          setupFloraShader(leafMat, { geomMinY, geomHeight, geomRadius, speciesType, isLeaf: true, hasTint: !!foliageTints });
          const leafStd = leafMat as THREE.MeshStandardMaterial;
          const leafDepth = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking,
            map: leafStd.map,
            alphaMap: leafStd.alphaMap,
            alphaTest: leafStd.alphaTest,
            side: leafStd.side,
          });
          setupFloraShader(leafDepth, { geomMinY, geomHeight, geomRadius, speciesType, isLeaf: true, hasTint: false }, true);
          data.push({ geometry: mergedLeaf, material: leafMat, depthMaterial: leafDepth, isLeaf: true });
        }
      }
    } else {
      meshes.forEach((mesh) => {
        const geometry = mesh.geometry.clone();
        geometry.applyMatrix4(mesh.matrixWorld);
        geometry.computeBoundingBox();
        const bb = geometry.boundingBox || new THREE.Box3();
        const geomMinY = bb.min.y;
        const geomHeight = Math.max(0.1, bb.max.y - bb.min.y);
        const geomRadius = Math.max(0.1, Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x), Math.abs(bb.min.z), Math.abs(bb.max.z)));

        let material: THREE.Material | THREE.Material[];
        if (Array.isArray(mesh.material)) {
          material = mesh.material.map((src) => src.clone());
        } else {
          material = mesh.material.clone();
        }

        let isLeafMesh = false;
        const handleFloraMaterial = (mat: THREE.Material) => {
          const matName = (mat.name || "").toLowerCase();
          const isGrassMat = /grass|fur|rumput/.test(matName) || gltfPath.includes("grass");
          const isBark = /bark|trunk|wood|cut|branch/.test(matName);
          const isLeaf = (/leaf|leaves|foliage/.test(matName) || (isElm && /leaf|leaves/.test(mesh.name.toLowerCase()))) && !isBark;
          const isConiferFoliage =
            (/needle|fol_|fol1|fol2|spruce.?leaf|fir|pine|conifer|picea/.test(matName) ||
              (gltfPath.includes("spruce") && /fol|branch/.test(matName))) && !isBark;
          const isBushMat = /bush|shrub|twig|leaves|leaf|foliage|plant/i.test(matName) || gltfPath.includes("bush");
          const isFoliage =
            (isGrassMat || isLeaf || isConiferFoliage || isBushMat || /canopy|leaves|branch|bush|twig/.test(matName)) && !isBark;

          if (isFoliage) {
            isLeafMesh = true;
            mat.transparent = false;
            mat.alphaTest = 0.15;
            mat.depthWrite = true;
            mat.alphaToCoverage = true;

            if (mat instanceof THREE.MeshStandardMaterial) {
              mat.side = THREE.DoubleSide;
              if (isGrassMat) {
                if (mat.color) {
                  mat.color.setRGB(mat.color.r * 0.52 + 0.14, mat.color.g * 0.58 + 0.12, mat.color.b * 0.34 + 0.05);
                  mat.color.multiplyScalar(0.84);
                }
                if (mat.emissive) mat.emissive.setRGB(0.04, 0.05, 0.02);
                mat.roughness = 0.68;
              } else if (isElm) {
                mat.roughness = 0.65;
              } else if (isConiferFoliage) {
                if (mat.color) {
                  mat.color.setRGB(mat.color.r * 0.40 + 0.04, mat.color.g * 0.54 + 0.06, mat.color.b * 0.38 + 0.04);
                  mat.color.multiplyScalar(0.85);
                }
                if (mat.emissive) mat.emissive.setRGB(0.002, 0.003, 0.002);
                mat.roughness = 0.84;
              } else {
                if (mat.color) {
                  mat.color.setRGB(mat.color.r * 0.44 + 0.05, mat.color.g * 0.54 + 0.08, mat.color.b * 0.36 + 0.04);
                  mat.color.multiplyScalar(0.75);
                }
                if (mat.emissive) mat.emissive.multiplyScalar(0.30);
              }
            }

            setupFloraShader(mat, { geomMinY, geomHeight, geomRadius, speciesType, isLeaf: true, hasTint: !!foliageTints });
          } else {
            if (mat instanceof THREE.MeshStandardMaterial && mat.color && isBark) {
              mat.color.multiplyScalar(0.70);
            }
            setupFloraShader(mat, { geomMinY, geomHeight, geomRadius, speciesType, isLeaf: false, hasTint: false });
          }
        };

        if (Array.isArray(material)) material.forEach(handleFloraMaterial);
        else handleFloraMaterial(material);

        const source = (Array.isArray(material) ? material[0] : material) as THREE.MeshStandardMaterial;
        const depthMaterial = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: source.map,
          alphaMap: source.alphaMap,
          alphaTest: source.alphaTest,
          side: source.side,
        });
        if (source.userData.floraOptions) {
          setupFloraShader(depthMaterial, { ...source.userData.floraOptions, hasTint: false }, true);
        }
        data.push({ geometry, material, depthMaterial, isLeaf: isLeafMesh });
      });
    }
    return data;
  }, [gltf, gltfPath, foliageTints]);

  useEffect(() => {
    return () => {
      for (const item of meshData) {
        item.geometry.dispose();
        item.depthMaterial.dispose();
        if (Array.isArray(item.material)) item.material.forEach((m) => m.dispose());
        else item.material.dispose();
      }
    };
  }, [meshData]);

  // Spatial Partitioning: Split massive instance pools into discrete, localized grid chunks
  // This allows Three.js to frustum-cull entire vegetation chunks outside the camera's view frustum.
  const chunks = useMemo(() => {
    if (!matrices || matrices.count === 0) return [];

    const CHUNK_SIZE = chunkSize;
    const count = matrices.count;
    const array = matrices.array as Float32Array;
    const tintArray = foliageTints?.array as Float32Array | undefined;
    // Diagnostic modes allow A/B/C comparisons on one production build.
    // Ordinary gameplay uses the measured V2 grouping. The sparse merge is
    // retained only for production A/B diagnostics because it was slower.
    const query = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const diagnostic = query?.get("voronPerf") === "1" ? query.get("floraGrouping") : null;
    const grouping = diagnostic === "v1" || diagnostic === "adaptive" ? diagnostic : "v2";
    const legacyBounds = query?.get("voronPerf") === "1" && query.get("floraBounds") === "legacy";

    // A small pool may still be spread across the entire world. Keep the
    // single-draw fast path only when every instance belongs to one cell.
    if (count <= 48 && (grouping === "v1" ||
      (floraInstancesOccupyOneCell(array, count, CHUNK_SIZE)
        && floraInstancesOccupyOneCell(array, count, windCellSize)))) {
      return [{
        key: "single",
        matrices,
        foliageTints,
        count,
        legacyBounds,
      }];
    }

    const trianglesPerInstance = meshData.reduce((sum, part) => sum +
      (part.geometry.index?.count ?? part.geometry.attributes.position?.count ?? 0) / 3, 0);
    const sparseLimit = grouping === "adaptive"
      ? Math.max(4, Math.min(16, Math.ceil(meshData.length * 120_000 / Math.max(1, trianglesPerInstance))))
      : 0;
    const buckets = partitionFloraInstances(array, count, CHUNK_SIZE, sparseLimit, windCellSize);

    const result: Array<{
      key: string;
      matrices: THREE.InstancedBufferAttribute;
      foliageTints?: THREE.InstancedBufferAttribute | null;
      windIndices?: number[];
      count: number;
      legacyBounds: boolean;
    }> = [];

    for (const { key, indices, windIndices } of buckets) {
      const chunkCount = indices.length;
      if (chunkCount === 0) continue;

      const chunkMatValues = new Float32Array(chunkCount * 16);
      let chunkTintValues: Float32Array | null = null;
      if (tintArray) {
        chunkTintValues = new Float32Array(chunkCount * 3);
      }

      for (let j = 0; j < chunkCount; j++) {
        const srcIdx = indices[j];
        chunkMatValues.set(array.subarray(srcIdx * 16, (srcIdx + 1) * 16), j * 16);
        if (tintArray && chunkTintValues) {
          chunkTintValues.set(tintArray.subarray(srcIdx * 3, (srcIdx + 1) * 3), j * 3);
        }
      }

      result.push({
        key,
        matrices: new THREE.InstancedBufferAttribute(chunkMatValues, 16),
        foliageTints: chunkTintValues ? new THREE.InstancedBufferAttribute(chunkTintValues, 3) : null,
        windIndices,
        count: chunkCount,
        legacyBounds,
      });
    }

    return result;
  }, [matrices, foliageTints, chunkSize, windCellSize, meshData]);

  if (!matrices || matrices.count === 0 || chunks.length === 0) return null;

  return (
    <group>
      {chunks.map((chunk) => (
        <group key={chunk.key}>
          {meshData.map((data, i) => (
            <FloraInstancedMeshChunk
              key={`${chunk.key}-${i}`}
              geometry={data.geometry}
              material={data.material}
              depthMaterial={data.depthMaterial}
              matrices={chunk.matrices}
              foliageTints={chunk.foliageTints}
              windIndices={chunk.windIndices}
              isLeaf={data.isLeaf}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
              legacyBounds={chunk.legacyBounds}
            />
          ))}
        </group>
      ))}
    </group>
  );
}

let preloaded = false;
export function preloadBorovskoFlora() {
  if (preloaded) return;
  preloaded = true;
  Object.values(FLORA_MODELS).forEach((lods) => {
    useGLTF.preload(lods.high);
    useGLTF.preload(lods.mid);
    useGLTF.preload(lods.far);
  });
}
