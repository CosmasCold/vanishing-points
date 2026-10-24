"use client";

import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stElmoTerrainHeight, evalTrailAt, applyStElmoMossShader, type StElmoMossMaps } from "./StElmoLocationTerrain";
import {
  applyExteriorWindToMaterial,
  applyWindAndShadowDepthToMesh,
  sharedStaticDepthMaterial,
  releaseSharedDepthMaterial,
} from "./StElmoExteriorWeathering";

const COASTAL_TREE_GLB = "/objects/case01/tree_douglas_fir.glb";
const SPRUCE_TREE_GLB = "/objects/case01/tree_norway_spruce.glb";

const MOSS_TEXTURE_PATHS = {
  color: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Color_1K.png",
  normal: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _NM_1K.png",
  roughness: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Roughness_1K.png",
  height: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _Height_1K.png",
  ao: "/objects/case01/moss_01a/Moss01A_1K/Moss01A _AO_1K.png",
};

function seededPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Organic PNW coastal conifer canopy color variations.
 * Tonal multipliers over the authentic needle cluster textures.
 */
function getCoastalCanopyColor(seed: number, s2: number): THREE.Color {
  let r = 0.90;
  let g = 1.06;
  let b = 0.88;

  if (seed < 0.25) {
    // Deep rain-darkened coastal hemlock/fir
    r = 0.82; g = 0.98; b = 0.84;
  } else if (seed < 0.55) {
    // Rich mature Sitka/Douglas emerald
    r = 0.88; g = 1.08; b = 0.88;
  } else if (seed < 0.80) {
    // Golden-olive woodland needle tone
    r = 0.96; g = 1.06; b = 0.80;
  } else {
    // Marine coastal needle tone
    r = 0.84; g = 1.02; b = 0.92;
  }

  const jitter = 0.95 + s2 * 0.10;
  return new THREE.Color(r * jitter, g * jitter, b * jitter);
}

/**
 * St. Elmo Conifer Forest
 * Populates authentic Douglas Fir (~65%) and Norway Spruce (~35%) instances across the island,
 * with heavy concentration on the back hill (opposite the ocean, z < -85),
 * as well as the east and west ridges.
 *
 * Equipped with authentic native bark and normal maps, dry porous roughness (0.78),
 * zero clearcoat, deep peat charcoal tint (#181410), crisp needle clusters, and wind sway.
 */
export default function StElmoCoastalTreeForest() {
  const firGLTF = useGLTF(COASTAL_TREE_GLB);
  const spruceGLTF = useGLTF(SPRUCE_TREE_GLB);
  const mossTextures = useTexture(MOSS_TEXTURE_PATHS);
  const mossMaps = useMemo<StElmoMossMaps>(() => {
    const maps: StElmoMossMaps = {
      color: mossTextures.color.clone(),
      normal: mossTextures.normal.clone(),
      roughness: mossTextures.roughness.clone(),
      height: mossTextures.height.clone(),
      ao: mossTextures.ao.clone(),
    };
    maps.color.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [maps.color, maps.normal, maps.roughness, maps.height, maps.ao]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    }
    for (const texture of [maps.normal, maps.roughness, maps.height, maps.ao]) {
      texture.colorSpace = THREE.NoColorSpace;
    }
    return maps;
  }, [mossTextures]);

  useEffect(() => {
    return () => {
      Object.values(mossMaps).forEach((texture) => texture.dispose());
    };
  }, [mossMaps]);

  // 1. Extract Douglas Fir geometries & setup native PBR materials
  const { firTrunkGeometry, firTrunkMaterial, firCanopyGeometry, firCanopyMaterial, ownedTextures: firOwnedTextures } = useMemo<{
    firTrunkGeometry: THREE.BufferGeometry | null;
    firTrunkMaterial: THREE.MeshStandardMaterial | null;
    firCanopyGeometry: THREE.BufferGeometry | null;
    firCanopyMaterial: THREE.MeshStandardMaterial | null;
    ownedTextures: THREE.Texture[];
  }>(() => {
    const trunkGeos: THREE.BufferGeometry[] = [];
    const canopyGeos: THREE.BufferGeometry[] = [];
    let origBarkMap: THREE.Texture | null = null;
    let origBarkNormal: THREE.Texture | null = null;
    let origBarkRoughness: THREE.Texture | null = null;
    let origNeedleMap: THREE.Texture | null = null;
    let origNeedleNormal: THREE.Texture | null = null;
    const ownedTextures: THREE.Texture[] = [];

    firGLTF.scene.updateMatrixWorld(true);
    firGLTF.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) {
        const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
        const matName = (mat?.name || "").toLowerCase();
        const meshName = (mesh.name || "").toLowerCase();
        const isBark = matName.includes("bark") || meshName === "object_0" || meshName === "object_1";

        const cleanGeo = new THREE.BufferGeometry();
        if (mesh.geometry.attributes.position) cleanGeo.setAttribute("position", mesh.geometry.attributes.position.clone());
        if (mesh.geometry.attributes.normal) cleanGeo.setAttribute("normal", mesh.geometry.attributes.normal.clone());
        if (mesh.geometry.attributes.uv) cleanGeo.setAttribute("uv", mesh.geometry.attributes.uv.clone());
        if (mesh.geometry.index) cleanGeo.setIndex(mesh.geometry.index.clone());
        cleanGeo.applyMatrix4(mesh.matrixWorld);

        if (isBark) {
          trunkGeos.push(cleanGeo);
          if (!origBarkMap && mat?.map) {
            origBarkMap = mat.map.clone();
            ownedTextures.push(origBarkMap);
            origBarkMap.colorSpace = THREE.SRGBColorSpace;
            origBarkMap.wrapS = THREE.RepeatWrapping;
            origBarkMap.wrapT = THREE.RepeatWrapping;
            origBarkMap.generateMipmaps = true;
            origBarkMap.minFilter = THREE.LinearMipmapLinearFilter;
            origBarkMap.magFilter = THREE.LinearFilter;
            origBarkMap.needsUpdate = true;
          }
          if (!origBarkNormal && mat?.normalMap) {
            origBarkNormal = mat.normalMap.clone();
            ownedTextures.push(origBarkNormal);
            origBarkNormal.colorSpace = THREE.NoColorSpace;
            origBarkNormal.wrapS = THREE.RepeatWrapping;
            origBarkNormal.wrapT = THREE.RepeatWrapping;
            origBarkNormal.generateMipmaps = true;
            origBarkNormal.minFilter = THREE.LinearMipmapLinearFilter;
            origBarkNormal.magFilter = THREE.LinearFilter;
            origBarkNormal.needsUpdate = true;
          }
          if (!origBarkRoughness && mat?.roughnessMap) {
            origBarkRoughness = mat.roughnessMap.clone();
            ownedTextures.push(origBarkRoughness);
            origBarkRoughness.generateMipmaps = true;
            origBarkRoughness.minFilter = THREE.LinearMipmapLinearFilter;
            origBarkRoughness.magFilter = THREE.LinearFilter;
            origBarkRoughness.needsUpdate = true;
          }
        } else {
          canopyGeos.push(cleanGeo);
          if (!origNeedleMap && mat?.map) {
            origNeedleMap = mat.map.clone();
            ownedTextures.push(origNeedleMap);
            origNeedleMap.colorSpace = THREE.SRGBColorSpace;
            origNeedleMap.wrapS = THREE.ClampToEdgeWrapping;
            origNeedleMap.wrapT = THREE.ClampToEdgeWrapping;
            origNeedleMap.generateMipmaps = true;
            origNeedleMap.minFilter = THREE.LinearMipmapLinearFilter;
            origNeedleMap.magFilter = THREE.LinearFilter;
            origNeedleMap.needsUpdate = true;
          }
          if (!origNeedleNormal && mat?.normalMap) {
            origNeedleNormal = mat.normalMap.clone();
            ownedTextures.push(origNeedleNormal);
            origNeedleNormal.colorSpace = THREE.NoColorSpace;
            origNeedleNormal.wrapS = THREE.ClampToEdgeWrapping;
            origNeedleNormal.wrapT = THREE.ClampToEdgeWrapping;
            origNeedleNormal.generateMipmaps = true;
            origNeedleNormal.minFilter = THREE.LinearMipmapLinearFilter;
            origNeedleNormal.magFilter = THREE.LinearFilter;
            origNeedleNormal.needsUpdate = true;
          }
        }
      }
    });

    const tGeo = trunkGeos.length > 1 ? mergeGeometries(trunkGeos) : (trunkGeos[0] ?? null);
    const cGeo = canopyGeos.length > 1 ? mergeGeometries(canopyGeos) : (canopyGeos[0] ?? null);
    if (trunkGeos.length > 1) trunkGeos.forEach((geometry) => geometry.dispose());
    if (canopyGeos.length > 1) canopyGeos.forEach((geometry) => geometry.dispose());

    if (tGeo) {
      tGeo.computeBoundingBox();
      const tBox = tGeo.boundingBox!;
      const centerX = (tBox.min.x + tBox.max.x) * 0.5;
      const centerZ = (tBox.min.z + tBox.max.z) * 0.5;
      const minY = tBox.min.y;

      tGeo.translate(-centerX, -minY, -centerZ);
      tGeo.computeBoundingBox();
      tGeo.computeBoundingSphere();
      if (tGeo.boundingSphere) {
        tGeo.boundingSphere.radius *= 1.6;
      }

      if (cGeo) {
        cGeo.translate(-centerX, -minY, -centerZ);
        cGeo.computeBoundingBox();
        cGeo.computeBoundingSphere();
        if (cGeo.boundingSphere) {
          cGeo.boundingSphere.radius *= 1.6;
        }
      }
    }

    // AUTHENTIC PACIFIC NORTHWEST DOUGLAS FIR BARK
    // Native GLB bark maps, roughness 0.78 (dry, porous, fibrous), clearcoat 0.0, dark peat charcoal #181410
    const tMat = new THREE.MeshStandardMaterial({
      map: origBarkMap,
      normalMap: origBarkNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: origBarkRoughness,
      roughness: 0.78,
      metalness: 0.0,
      color: new THREE.Color("#181410"),
    });
    tMat.userData.stElmoWindApplied = true;
    tMat.userData.isTrunk = true;
    tMat.userData.stElmoCoastalTrunk = true;
    applyStElmoMossShader(tMat, mossMaps, { coverage: 0.48, scale: 0.18, vertical: 0.82 });

    // CRISP PACIFIC NORTHWEST EVERGREEN NEEDLE CANOPY
    const cMat = new THREE.MeshStandardMaterial({
      map: origNeedleMap,
      normalMap: origNeedleNormal,
      transparent: false,
      alphaTest: 0.5,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
      roughness: 0.60,
      metalness: 0.0,
      color: new THREE.Color("#88a088"),
    });
    cMat.userData.isFoliage = true;
    cMat.userData.stElmoCoastalTree = true;
    applyExteriorWindToMaterial(cMat, 0.18);

    return {
      firTrunkGeometry: tGeo,
      firTrunkMaterial: tMat,
      firCanopyGeometry: cGeo,
      firCanopyMaterial: cMat,
      ownedTextures,
    };
  }, [firGLTF, mossMaps]);

  // 2. Extract Norway Spruce geometries & setup native PBR materials
  const { spruceTrunkGeometry, spruceTrunkMaterial, spruceCanopyGeometry, spruceCanopyMaterial, ownedTextures: spruceOwnedTextures } = useMemo<{
    spruceTrunkGeometry: THREE.BufferGeometry | null;
    spruceTrunkMaterial: THREE.MeshStandardMaterial | null;
    spruceCanopyGeometry: THREE.BufferGeometry | null;
    spruceCanopyMaterial: THREE.MeshStandardMaterial | null;
    ownedTextures: THREE.Texture[];
  }>(() => {
    const trunkGeos: THREE.BufferGeometry[] = [];
    const canopyGeos: THREE.BufferGeometry[] = [];
    let spruceBarkMap: THREE.Texture | null = null;
    let spruceBarkNormal: THREE.Texture | null = null;
    let spruceBarkRoughness: THREE.Texture | null = null;
    let spruceNeedleMap: THREE.Texture | null = null;
    let spruceNeedleNormal: THREE.Texture | null = null;
    const ownedTextures: THREE.Texture[] = [];

    spruceGLTF.scene.updateMatrixWorld(true);
    spruceGLTF.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) {
        const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
        const matName = (mat?.name || "").toLowerCase();
        const meshName = (mesh.name || "").toLowerCase();
        const isCanopy = matName.includes("fol") || meshName.includes("fol") || matName.includes("needle") || matName.includes("leaf");

        const cleanGeo = new THREE.BufferGeometry();
        if (mesh.geometry.attributes.position) cleanGeo.setAttribute("position", mesh.geometry.attributes.position.clone());
        if (mesh.geometry.attributes.normal) cleanGeo.setAttribute("normal", mesh.geometry.attributes.normal.clone());
        if (mesh.geometry.attributes.uv) cleanGeo.setAttribute("uv", mesh.geometry.attributes.uv.clone());
        if (mesh.geometry.index) cleanGeo.setIndex(mesh.geometry.index.clone());
        cleanGeo.applyMatrix4(mesh.matrixWorld);

        if (isCanopy) {
          canopyGeos.push(cleanGeo);
          if (!spruceNeedleMap && mat?.map) {
            spruceNeedleMap = mat.map.clone();
            ownedTextures.push(spruceNeedleMap);
            spruceNeedleMap.colorSpace = THREE.SRGBColorSpace;
            spruceNeedleMap.wrapS = THREE.ClampToEdgeWrapping;
            spruceNeedleMap.wrapT = THREE.ClampToEdgeWrapping;
            spruceNeedleMap.generateMipmaps = true;
            spruceNeedleMap.minFilter = THREE.LinearMipmapLinearFilter;
            spruceNeedleMap.magFilter = THREE.LinearFilter;
            spruceNeedleMap.needsUpdate = true;
          }
          if (!spruceNeedleNormal && mat?.normalMap) {
            spruceNeedleNormal = mat.normalMap.clone();
            ownedTextures.push(spruceNeedleNormal);
            spruceNeedleNormal.colorSpace = THREE.NoColorSpace;
            spruceNeedleNormal.wrapS = THREE.ClampToEdgeWrapping;
            spruceNeedleNormal.wrapT = THREE.ClampToEdgeWrapping;
            spruceNeedleNormal.generateMipmaps = true;
            spruceNeedleNormal.minFilter = THREE.LinearMipmapLinearFilter;
            spruceNeedleNormal.magFilter = THREE.LinearFilter;
            spruceNeedleNormal.needsUpdate = true;
          }
        } else {
          trunkGeos.push(cleanGeo);
          if (!spruceBarkMap && mat?.map) {
            spruceBarkMap = mat.map.clone();
            ownedTextures.push(spruceBarkMap);
            spruceBarkMap.colorSpace = THREE.SRGBColorSpace;
            spruceBarkMap.wrapS = THREE.RepeatWrapping;
            spruceBarkMap.wrapT = THREE.RepeatWrapping;
            spruceBarkMap.generateMipmaps = true;
            spruceBarkMap.minFilter = THREE.LinearMipmapLinearFilter;
            spruceBarkMap.magFilter = THREE.LinearFilter;
            spruceBarkMap.needsUpdate = true;
          }
          if (!spruceBarkNormal && mat?.normalMap) {
            spruceBarkNormal = mat.normalMap.clone();
            ownedTextures.push(spruceBarkNormal);
            spruceBarkNormal.colorSpace = THREE.NoColorSpace;
            spruceBarkNormal.wrapS = THREE.RepeatWrapping;
            spruceBarkNormal.wrapT = THREE.RepeatWrapping;
            spruceBarkNormal.generateMipmaps = true;
            spruceBarkNormal.minFilter = THREE.LinearMipmapLinearFilter;
            spruceBarkNormal.magFilter = THREE.LinearFilter;
            spruceBarkNormal.needsUpdate = true;
          }
          if (!spruceBarkRoughness && mat?.roughnessMap) {
            spruceBarkRoughness = mat.roughnessMap.clone();
            ownedTextures.push(spruceBarkRoughness);
            spruceBarkRoughness.generateMipmaps = true;
            spruceBarkRoughness.minFilter = THREE.LinearMipmapLinearFilter;
            spruceBarkRoughness.magFilter = THREE.LinearFilter;
            spruceBarkRoughness.needsUpdate = true;
          }
        }
      }
    });

    const sTrunkGeo = trunkGeos.length > 1 ? mergeGeometries(trunkGeos) : (trunkGeos[0] ?? null);
    const sCanopyGeo = canopyGeos.length > 1 ? mergeGeometries(canopyGeos) : (canopyGeos[0] ?? null);
    if (trunkGeos.length > 1) trunkGeos.forEach((geometry) => geometry.dispose());
    if (canopyGeos.length > 1) canopyGeos.forEach((geometry) => geometry.dispose());

    if (sTrunkGeo) {
      sTrunkGeo.computeBoundingBox();
      const sBox = sTrunkGeo.boundingBox!;
      const sCenterX = (sBox.min.x + sBox.max.x) * 0.5;
      const sCenterZ = (sBox.min.z + sBox.max.z) * 0.5;
      const sMinY = sBox.min.y;

      sTrunkGeo.translate(-sCenterX, -sMinY, -sCenterZ);
      sTrunkGeo.computeBoundingBox();
      sTrunkGeo.computeBoundingSphere();
      if (sTrunkGeo.boundingSphere) {
        sTrunkGeo.boundingSphere.radius *= 1.6;
      }

      if (sCanopyGeo) {
        sCanopyGeo.translate(-sCenterX, -sMinY, -sCenterZ);
        sCanopyGeo.computeBoundingBox();
        sCanopyGeo.computeBoundingSphere();
        if (sCanopyGeo.boundingSphere) {
          sCanopyGeo.boundingSphere.radius *= 1.6;
        }
      }
    }

    // NORWAY SPRUCE BARK & CANOPY MATERIALS
    const sTrunkMat = new THREE.MeshStandardMaterial({
      map: spruceBarkMap,
      normalMap: spruceBarkNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: spruceBarkRoughness,
      roughness: 0.78,
      metalness: 0.0,
      color: new THREE.Color("#181410"),
    });
    sTrunkMat.userData.stElmoWindApplied = true;
    sTrunkMat.userData.isTrunk = true;
    sTrunkMat.userData.stElmoCoastalTrunk = true;
    applyStElmoMossShader(sTrunkMat, mossMaps, { coverage: 0.48, scale: 0.18, vertical: 0.82 });

    const sCanopyMat = new THREE.MeshStandardMaterial({
      map: spruceNeedleMap,
      normalMap: spruceNeedleNormal,
      transparent: false,
      alphaTest: 0.45,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.0,
      color: new THREE.Color("#789078"),
    });
    sCanopyMat.userData.isFoliage = true;
    sCanopyMat.userData.stElmoCoastalTree = true;
    applyExteriorWindToMaterial(sCanopyMat, 0.20);

    return {
      spruceTrunkGeometry: sTrunkGeo,
      spruceTrunkMaterial: sTrunkMat,
      spruceCanopyGeometry: sCanopyGeo,
      spruceCanopyMaterial: sCanopyMat,
      ownedTextures,
    };
  }, [spruceGLTF, mossMaps]);

  // Generate placements across the scene: ~65% Douglas Fir, ~35% Norway Spruce
  const { firMatrices, firCanopyColors, spruceMatrices, spruceCanopyColors } = useMemo(() => {
    const prng = seededPRNG(20261002);
    const firMList: THREE.Matrix4[] = [];
    const firCList: THREE.Color[] = [];
    const spruceMList: THREE.Matrix4[] = [];
    const spruceCList: THREE.Color[] = [];

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const placedPoints: { x: number; z: number }[] = [];

    const tryAddTree = (x: number, z: number, minDistance = 5.2): boolean => {
      // Bounds check
      if (Math.abs(x) > 132 || z < -142 || z > 15) return false;
      // Ocean cliff face check
      if (z > -4 && Math.abs(x) < 115) return false;

      // Trail exclusion
      const trail = evalTrailAt(x, z);
      if (trail.inPath || trail.normalizedDist < 1.4) return false;

      // Keep clear of buildings & landmarks
      if (x > -12.5 && x < 6.0 && z > -11.0 && z < 10.0) return false; // House & porch
      if (Math.hypot(x - 13.156, z - 9.99) < 6.8) return false;        // Lighthouse
      if (Math.hypot(x - 30, z - (-31)) < 7.5) return false;          // Shed
      if (Math.hypot(x - 0.5, z - (-135)) < 4.5) return false;        // Trailhead gate

      // Minimum distance to other newly placed coastal trees
      for (const p of placedPoints) {
        if (Math.hypot(p.x - x, p.z - z) < minDistance) {
          return false;
        }
      }

      const y = stElmoTerrainHeight(x, z);
      if (y < -1.5) return false; // Not in water or beach rocks

      // Avoid sheer vertical cliffs
      const delta = 0.4;
      const hL = stElmoTerrainHeight(x - delta, z);
      const hR = stElmoTerrainHeight(x + delta, z);
      const hD = stElmoTerrainHeight(x, z - delta);
      const hU = stElmoTerrainHeight(x, z + delta);
      const norm = new THREE.Vector3(hL - hR, 2 * delta, hD - hU).normalize();
      if (norm.y < 0.60) return false;

      // Firm grounding: base is at y = 0
      dummy.position.set(x, y - 0.22, z);

      // Strictly vertical upright orientation
      const yaw = prng() * Math.PI * 2;
      dummy.quaternion.setFromAxisAngle(up, yaw);

      // Natural scale: base height is ~18.3m, scaling between 0.76 and 1.20 yields 13.9m - 22.0m
      const s = 0.76 + prng() * 0.44;
      const yStretch = s * (0.94 + prng() * 0.12);
      dummy.scale.set(s, yStretch, s);

      dummy.updateMatrix();
      placedPoints.push({ x, z });

      const colSeed = prng();
      const s2 = prng();
      const canopyColor = getCoastalCanopyColor(colSeed, s2);

      // 35% Norway Spruce, 65% Douglas Fir distribution
      const isSpruce = prng() < 0.35;
      if (isSpruce) {
        spruceMList.push(dummy.matrix.clone());
        spruceCList.push(canopyColor);
      } else {
        firMList.push(dummy.matrix.clone());
        firCList.push(canopyColor);
      }
      return true;
    };

    // 1. BACK HILL CLUSTERS (opposite the ocean: south z from -85 to -140)
    const backHillCandidates = 450;
    for (let i = 0; i < backHillCandidates; i++) {
      const x = -82 + prng() * 164;
      const z = -138 + prng() * 52;
      tryAddTree(x, z, 4.8);
    }

    // 2. WEST RIDGE & FOREST BASIN (x: -115 to -30, z: -85 to 5)
    const westCandidates = 250;
    for (let i = 0; i < westCandidates; i++) {
      const x = -115 + prng() * 85;
      const z = -85 + prng() * 85;
      tryAddTree(x, z, 5.5);
    }

    // 3. EAST RIDGE & INLAND GLADES (x: 30 to 115, z: -85 to 5)
    const eastCandidates = 250;
    for (let i = 0; i < eastCandidates; i++) {
      const x = 30 + prng() * 85;
      const z = -85 + prng() * 85;
      tryAddTree(x, z, 5.5);
    }

    // 4. GENERAL ISLAND SCATTER (inland woods & trail flanks)
    const scatterCandidates = 200;
    for (let i = 0; i < scatterCandidates; i++) {
      const x = -90 + prng() * 180;
      const z = -120 + prng() * 115;
      tryAddTree(x, z, 6.0);
    }

    return {
      firMatrices: firMList,
      firCanopyColors: firCList,
      spruceMatrices: spruceMList,
      spruceCanopyColors: spruceCList,
    };
  }, []);

  // Build the InstancedMeshes for Douglas Fir & Norway Spruce
  const {
    instancedFirTrunk,
    instancedFirCanopy,
    instancedSpruceTrunk,
    instancedSpruceCanopy,
  } = useMemo(() => {
    let firTrunk: THREE.InstancedMesh | null = null;
    let firCanopy: THREE.InstancedMesh | null = null;
    let spruceTrunk: THREE.InstancedMesh | null = null;
    let spruceCanopy: THREE.InstancedMesh | null = null;

    // Douglas Fir InstancedMeshes
    if (firTrunkGeometry && firTrunkMaterial && firCanopyGeometry && firCanopyMaterial && firMatrices.length > 0) {
      const count = firMatrices.length;

      const tMesh = new THREE.InstancedMesh(firTrunkGeometry, firTrunkMaterial, count);
      tMesh.name = "st-elmo-coastal-tree-trunks";
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;

      const cMesh = new THREE.InstancedMesh(firCanopyGeometry, firCanopyMaterial, count);
      cMesh.name = "st-elmo-coastal-tree-canopies";
      cMesh.castShadow = true;
      cMesh.receiveShadow = true;

      for (let i = 0; i < count; i++) {
        tMesh.setMatrixAt(i, firMatrices[i]);
        cMesh.setMatrixAt(i, firMatrices[i]);
        cMesh.setColorAt(i, firCanopyColors[i]);
      }

      tMesh.instanceMatrix.needsUpdate = true;
      cMesh.instanceMatrix.needsUpdate = true;
      if (cMesh.instanceColor) {
        cMesh.instanceColor.needsUpdate = true;
      }

      tMesh.computeBoundingBox();
      tMesh.computeBoundingSphere();
      tMesh.frustumCulled = true;

      cMesh.computeBoundingBox();
      cMesh.computeBoundingSphere();
      cMesh.frustumCulled = true;

      tMesh.customDepthMaterial = sharedStaticDepthMaterial;

      applyWindAndShadowDepthToMesh(cMesh, {
        swayStrength: 0.35,
        isUnderstory: false,
        alphaTest: 0.5,
      });

      firTrunk = tMesh;
      firCanopy = cMesh;
    }

    // Norway Spruce InstancedMeshes
    if (spruceTrunkGeometry && spruceTrunkMaterial && spruceCanopyGeometry && spruceCanopyMaterial && spruceMatrices.length > 0) {
      const count = spruceMatrices.length;

      const tMesh = new THREE.InstancedMesh(spruceTrunkGeometry, spruceTrunkMaterial, count);
      tMesh.name = "st-elmo-spruce-trunks";
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;

      const cMesh = new THREE.InstancedMesh(spruceCanopyGeometry, spruceCanopyMaterial, count);
      cMesh.name = "st-elmo-spruce-canopies";
      cMesh.castShadow = true;
      cMesh.receiveShadow = true;

      for (let i = 0; i < count; i++) {
        tMesh.setMatrixAt(i, spruceMatrices[i]);
        cMesh.setMatrixAt(i, spruceMatrices[i]);
        cMesh.setColorAt(i, spruceCanopyColors[i]);
      }

      tMesh.instanceMatrix.needsUpdate = true;
      cMesh.instanceMatrix.needsUpdate = true;
      if (cMesh.instanceColor) {
        cMesh.instanceColor.needsUpdate = true;
      }

      tMesh.computeBoundingBox();
      tMesh.computeBoundingSphere();
      tMesh.frustumCulled = true;

      cMesh.computeBoundingBox();
      cMesh.computeBoundingSphere();
      cMesh.frustumCulled = true;

      tMesh.customDepthMaterial = sharedStaticDepthMaterial;

      applyWindAndShadowDepthToMesh(cMesh, {
        swayStrength: 0.35,
        isUnderstory: false,
        alphaTest: 0.45,
      });

      spruceTrunk = tMesh;
      spruceCanopy = cMesh;
    }

    return {
      instancedFirTrunk: firTrunk,
      instancedFirCanopy: firCanopy,
      instancedSpruceTrunk: spruceTrunk,
      instancedSpruceCanopy: spruceCanopy,
    };
  }, [
    firTrunkGeometry, firTrunkMaterial, firCanopyGeometry, firCanopyMaterial, firMatrices, firCanopyColors,
    spruceTrunkGeometry, spruceTrunkMaterial, spruceCanopyGeometry, spruceCanopyMaterial, spruceMatrices, spruceCanopyColors
  ]);

  useEffect(() => {
    return () => {
      firTrunkGeometry?.dispose();
      firCanopyGeometry?.dispose();
      firTrunkMaterial?.dispose();
      firCanopyMaterial?.dispose();
      firOwnedTextures.forEach((texture) => texture.dispose());

      spruceTrunkGeometry?.dispose();
      spruceCanopyGeometry?.dispose();
      spruceTrunkMaterial?.dispose();
      spruceCanopyMaterial?.dispose();
      spruceOwnedTextures.forEach((texture) => texture.dispose());

      // The canopy materials are component-owned. Release only the shared
      // custom depth materials keyed by those materials. The depth cache never
      // owns the visual materials themselves.
      const releasedDepthMaterials = new Set<THREE.Material>();
      for (const material of [firCanopyMaterial, spruceCanopyMaterial]) {
        if (!material || releasedDepthMaterials.has(material)) continue;
        releasedDepthMaterials.add(material);
        releaseSharedDepthMaterial(material);
      }
    };
  }, [
    firTrunkGeometry, firCanopyGeometry, firTrunkMaterial, firCanopyMaterial, instancedFirTrunk, instancedFirCanopy,
    spruceTrunkGeometry, spruceCanopyGeometry, spruceTrunkMaterial, spruceCanopyMaterial, instancedSpruceTrunk, instancedSpruceCanopy
  ]);

  return (
    <group name="st-elmo-coastal-tree-forest">
      {instancedFirTrunk && <primitive object={instancedFirTrunk} dispose={null} />}
      {instancedFirCanopy && <primitive object={instancedFirCanopy} dispose={null} />}
      {instancedSpruceTrunk && <primitive object={instancedSpruceTrunk} dispose={null} />}
      {instancedSpruceCanopy && <primitive object={instancedSpruceCanopy} dispose={null} />}
    </group>
  );
}




