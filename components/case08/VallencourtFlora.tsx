"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { globalWindUniform, useGlobalWind } from "@/hooks/useGlobalWind";
import { rectContains, rectDist, vallencourtTerrainHeight, type Rect } from "./vallencourtLayout";

const DRY_GRASS_GLB = "/objects/case14/forest/dry_grass.glb";
const DEAD_TREE_GLB = "/objects/archive/dead_tree.glb";
const LOW_POLY_TREES_GLB = "/objects/case14/forest/low_poly_trees_free.glb";
const BUSH_GLB = "/objects/case01/forest/bush_01_optimized.glb";

const CLEAR_STRUCTURES: readonly Rect[] = [
  [-36.5, -35.0, 36.0, 9.5], // Main Château + Conservatory + Terrace steps
  [-75.5, -29.0, -51.0, 11.0], // Stables
  [55.0, -11.5, 77.0, 11.5], // Orangery
  [55.0, -50.0, 69.0, -33.0], // Family Mausoleum
  [-16.0, 57.0, -4.5, 68.5], // Gatehouse Lodge
  [-4.6, 8.0, 4.6, 126.0], // South Gravel Avenue clear of trunks/tall shrubs
  [-31.0, 8.0, 31.0, 57.0], // Forecourt gravel clear of trunks (tall shrubs stay at margins)
  [-6.0, -11.0, 6.0, 125.0], // Clear avenue center ribbon for grass
];

const NO_GRASS_ZONES: readonly Rect[] = [
  [-36.2, -34.8, 35.8, 8.5], // Interior Château
  [-74.8, -28.6, -51.4, 10.6], // Interior Stables
  [55.4, -11.0, 76.6, 11.0], // Interior Orangery
  [55.4, -49.6, 68.6, -33.4], // Interior Mausoleum
  [-15.4, 57.4, -5.0, 68.0], // Gatehouse Lodge interior
  [-3.8, 9.0, 3.8, 124.0], // Gravel Avenue center wheel ruts
  [-24.0, 12.0, 24.0, 54.0], // Open center of Forecourt
  [-51.0, -24.0, -38.0, 6.0], // Cobbled Stables yard core
];

function rngFor(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry && m.material) out.push(m);
  });
  return out;
}

/**
 * Strips inconsistent secondary attributes (tangents, vertex colors, extra UVs)
 * and unifies indexed vs non-indexed buffers so BufferGeometryUtils.mergeGeometries
 * never fails when sub-meshes inside an imported GLB differ in attribute schema.
 */
function mergeNormalizedMeshes(meshes: readonly THREE.Mesh[]): THREE.BufferGeometry {
  const geoms: THREE.BufferGeometry[] = [];
  for (const m of meshes) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);

    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv") {
        g.deleteAttribute(key);
      }
    }
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (!g.getAttribute("uv")) {
      const count = g.getAttribute("position").count;
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    g.deleteAttribute("normal");
    g.computeVertexNormals();
    g.normalizeNormals();
    geoms.push(g);
  }
  if (geoms.length === 0) return new THREE.BoxGeometry(0.4, 0.4, 0.4).toNonIndexed();
  const merged = BufferGeometryUtils.mergeGeometries(geoms, false);
  for (const g of geoms) g.dispose();
  if (!merged) return new THREE.BoxGeometry(0.4, 0.4, 0.4).toNonIndexed();
  return merged;
}

function makeNonGlowingGrassMaterial(source: THREE.Material | undefined, height: number) {
  const mat =
    source && (source as THREE.MeshStandardMaterial).isMeshStandardMaterial
      ? (source as THREE.MeshStandardMaterial).clone()
      : new THREE.MeshStandardMaterial({ color: 0x8e835e });

  mat.name = "vallencourt-dry-grass";
  mat.transparent = false;
  mat.depthWrite = true;
  mat.alphaTest = Math.max(mat.alphaTest ?? 0, 0.42);
  mat.side = THREE.DoubleSide;
  mat.normalMap = null;
  mat.aoMap = null;
  mat.roughnessMap = null;
  mat.metalnessMap = null;
  mat.flatShading = false;
  mat.metalness = 0;
  mat.roughness = 0.94;
  mat.envMapIntensity = 0.12;
  mat.emissive.setHex(0x000000);
  mat.emissiveMap = null;
  mat.emissiveIntensity = 0;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalWindUniform;
    shader.uniforms.uGrassHeight = { value: Math.max(0.25, height) };
    shader.uniforms.uGrassAmp = { value: Math.max(0.25, height) * 0.14 };

    shader.vertexShader = `
      uniform float uTime;
      uniform float uGrassHeight;
      uniform float uGrassAmp;
      attribute float aGrassPhase;
      attribute vec3 aGrassTint;
      varying vec3 vGrassTint;
      varying float vGrassH;
      varying vec3 vGrassUpView;
      ${shader.vertexShader}
    `
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        objectNormal = normalize(vec3(normal.x * 0.5, abs(normal.y) * 0.45 + 0.85, normal.z * 0.5));`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vGrassTint = aGrassTint;
        vec4 upLocal = vec4(0.0, 1.0, 0.0, 0.0);
        #ifdef USE_INSTANCING
          upLocal = instanceMatrix * upLocal;
        #endif
        vGrassUpView = normalize((modelViewMatrix * upLocal).xyz);
        float bladeH = clamp(position.y / max(0.2, uGrassHeight), 0.0, 1.0);
        vGrassH = bladeH;
        float w = pow(bladeH, 1.85);
        float gust = 0.78 + 0.24 * sin(uTime * 0.23 + aGrassPhase * 0.7) + 0.12 * sin(uTime * 0.08 + position.z * 0.16);
        float sA = sin(uTime * 1.1 + aGrassPhase + position.x * 1.6);
        float sB = cos(uTime * 0.86 + aGrassPhase * 1.3 + position.z * 1.4);
        transformed.x += (sA * 0.72 + sB * 0.28) * w * uGrassAmp * gust;
        transformed.z += (sB * 0.58 - sA * 0.24) * w * uGrassAmp * gust;`,
      );

    shader.fragmentShader = `
      varying vec3 vGrassTint;
      varying float vGrassH;
      varying vec3 vGrassUpView;
      ${shader.fragmentShader}
    `
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 upView = normalize(vGrassUpView);
        normal = normalize(mix(normal, upView, 0.72));
        if (normal.z < 0.22) {
          normal = normalize(vec3(normal.x * 0.65, normal.y, 0.28));
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float rootAO = mix(0.50, 1.0, smoothstep(0.0, 0.52, vGrassH));
        diffuseColor.rgb *= vGrassTint * rootAO;`,
      );
  };
  mat.customProgramCacheKey = () => "vallencourt-dry-grass-v1";
  return mat;
}

export default function VallencourtFlora({ visible = true }: { visible?: boolean }) {
  useGlobalWind();

  const grassGltf = useGLTF(DRY_GRASS_GLB);
  const deadTreeGltf = useGLTF(DEAD_TREE_GLB);
  const woodlandGltf = useGLTF(LOW_POLY_TREES_GLB);
  const bushGltf = useGLTF(BUSH_GLB);

  const grassData = useMemo(() => {
    grassGltf.scene.updateMatrixWorld(true);
    const meshes = collectMeshes(grassGltf.scene);
    const merged = mergeNormalizedMeshes(meshes);
    merged.computeBoundingBox();
    if (merged.boundingBox) merged.translate(0, -merged.boundingBox.min.y, 0);
    merged.computeBoundingBox();
    const height = merged.boundingBox ? merged.boundingBox.max.y - merged.boundingBox.min.y : 0.45;
    const mat = makeNonGlowingGrassMaterial(meshes[0]?.material as THREE.Material | undefined, height);

    const rng = rngFor(0x7a34b1);
    const placements: { x: number; y: number; z: number; s: number; yaw: number; tint: [number, number, number] }[] = [];

    for (let gx = -94; gx <= 94; gx += 1.4) {
      for (let gz = -94; gz <= 118; gz += 1.4) {
        const x = gx + (rng() - 0.5) * 1.25;
        const z = gz + (rng() - 0.5) * 1.25;
        if (NO_GRASS_ZONES.some((r) => rectContains(r, x, z, 0.25))) continue;

        // Concentrate near approach verges, walls, outbuilding feet & parterre edges
        const nearAvenueVerge = Math.abs(Math.abs(x) - 5.2) < 2.8 && z > 10 && z < 120;
        const nearChateauFoot = rectDist([-36, -35, 36, 9], x, z) < 4.5;
        const nearWall = Math.abs(Math.abs(x) - 88) < 4 || Math.abs(z - 62.5) < 4 || Math.abs(z + 86) < 4;
        const p = nearAvenueVerge || nearChateauFoot || nearWall ? 0.78 : 0.26;
        if (rng() > p) continue;

        const lum = 0.54 + rng() * 0.24;
        const warm = (rng() - 0.5) * 0.16;
        placements.push({
          x,
          y: vallencourtTerrainHeight(x, z) - 0.02,
          z,
          s: 0.72 + rng() * 0.72,
          yaw: rng() * Math.PI * 2,
          tint: [lum * (1 + warm), lum * 0.96, lum * (0.78 - warm * 0.4)],
        });
      }
    }

    const count = placements.length;
    const matrices = new Float32Array(count * 16);
    const phases = new Float32Array(count);
    const tints = new Float32Array(count * 3);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();

    placements.forEach((b, i) => {
      q.setFromAxisAngle(up, b.yaw);
      pos.set(b.x, b.y, b.z);
      scl.set(b.s, b.s * 0.92, b.s);
      m4.compose(pos, q, scl);
      m4.toArray(matrices, i * 16);
      phases[i] = rng() * Math.PI * 2;
      tints[i * 3] = b.tint[0];
      tints[i * 3 + 1] = b.tint[1];
      tints[i * 3 + 2] = b.tint[2];
    });

    const instGeo = merged.clone();
    merged.dispose();
    instGeo.setAttribute("aGrassPhase", new THREE.InstancedBufferAttribute(phases, 1));
    instGeo.setAttribute("aGrassTint", new THREE.InstancedBufferAttribute(tints, 3));
    const instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
    return { geom: instGeo, mat, instanceMatrix, count };
  }, [grassGltf]);

  // Bare Chestnut & Oak Trees (hero dead trees framing Avenue, Mausoleum & Woodland Ring)
  const treeData = useMemo(() => {
    deadTreeGltf.scene.updateMatrixWorld(true);
    const deadMeshes = collectMeshes(deadTreeGltf.scene);
    const deadGeo = mergeNormalizedMeshes(deadMeshes);
    deadGeo.computeBoundingBox();
    const minY = deadGeo.boundingBox?.min.y ?? 0;
    const rawH = deadGeo.boundingBox ? deadGeo.boundingBox.max.y - minY : 5;
    deadGeo.translate(0, -minY, 0);
    const normScale = 8.4 / Math.max(1, rawH);
    deadGeo.scale(normScale, normScale, normScale);
    const deadMat = new THREE.MeshStandardMaterial({
      color: 0x3b362f,
      roughness: 0.93,
      metalness: 0.0,
    });

    // Place symmetrical leafless chestnut alley + gnarled estate specimen oaks
    const rng = rngFor(0x1490ee);
    const transforms: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);

    // Avenue chestnut pairs leading up to gatehouse & flanking forecourt margins
    for (const z of [112, 96, 80, 50, 34, 18]) {
      for (const sx of [-1, 1]) {
        const x = sx * (z > 62 ? 8.2 : 29.5);
        const y = vallencourtTerrainHeight(x, z) - 0.1;
        const s = 0.88 + rng() * 0.34;
        q.setFromAxisAngle(up, rng() * Math.PI * 2);
        m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.95 + rng() * 0.2), s));
        transforms.push(m.clone());
      }
    }

    // Estate perimeter & woodland trees
    for (let i = 0; i < 95; i++) {
      const ang = (i / 95) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 52 + rng() * 68;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad - 10;
      if (CLEAR_STRUCTURES.some((r) => rectContains(r, x, z, 3.2))) continue;
      if (Math.abs(x) < 12 && z > 10) continue; // Keep front avenue unobstructed
      const y = vallencourtTerrainHeight(x, z) - 0.1;
      const s = 0.9 + rng() * 0.65;
      q.setFromAxisAngle(up, rng() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.95 + rng() * 0.25), s));
      transforms.push(m.clone());
    }

    // Outer muted late-autumn tree ring for soft forested horizon
    woodlandGltf.scene.updateMatrixWorld(true);
    const wMeshes = collectMeshes(woodlandGltf.scene).slice(0, 2);
    const wGeo = wMeshes.length > 0 ? mergeNormalizedMeshes(wMeshes) : deadGeo.clone();
    wGeo.computeBoundingBox();
    if (wGeo.boundingBox) wGeo.translate(0, -wGeo.boundingBox.min.y, 0);
    wGeo.computeBoundingBox();
    const wh = wGeo.boundingBox ? wGeo.boundingBox.max.y - wGeo.boundingBox.min.y : 2;
    const ws = 11.5 / Math.max(0.5, wh);
    wGeo.scale(ws, ws, ws);
    const wMat = new THREE.MeshStandardMaterial({
      color: 0x3b3529,
      roughness: 0.95,
      metalness: 0.0,
    });

    const outerTransforms: THREE.Matrix4[] = [];
    for (let i = 0; i < 84; i++) {
      const ang = (i / 84) * Math.PI * 2 + rng() * 0.04;
      const rad = 118 + rng() * 48;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad - 10;
      const y = vallencourtTerrainHeight(x, z) - 0.15;
      const s = 0.85 + rng() * 0.65;
      q.setFromAxisAngle(up, rng() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
      outerTransforms.push(m.clone());
    }

    // Wind-swayed shrubs (parterre overgrown edges, mausoleum knoll & wall base)
    bushGltf.scene.updateMatrixWorld(true);
    const bMeshes = collectMeshes(bushGltf.scene);
    const bGeo = mergeNormalizedMeshes(bMeshes);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0x3d432e,
      roughness: 0.92,
      metalness: 0.0,
    });
    bMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = globalWindUniform;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float bw = clamp(position.y * 0.85, 0.0, 1.0);
        transformed.x += sin(uTime * 1.15 + position.z * 2.0) * 0.06 * bw;
        transformed.z += cos(uTime * 0.95 + position.x * 2.0) * 0.05 * bw;`,
      );
    };
    bMat.customProgramCacheKey = () => "vallencourt-shrub-wind-v1";

    const bushTransforms: THREE.Matrix4[] = [];
    for (let i = 0; i < 64; i++) {
      const x = (rng() - 0.5) * 165;
      const z = -78 + rng() * 175;
      if (CLEAR_STRUCTURES.some((r) => rectContains(r, x, z, 1.4))) continue;
      const y = vallencourtTerrainHeight(x, z) - 0.06;
      const s = 0.7 + rng() * 0.85;
      q.setFromAxisAngle(up, rng() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * 0.82, s));
      bushTransforms.push(m.clone());
    }

    return { deadGeo, deadMat, transforms, wGeo, wMat, outerTransforms, bGeo, bMat, bushTransforms };
  }, [deadTreeGltf, woodlandGltf, bushGltf]);

  const grassRef = useRef<THREE.InstancedMesh>(null);
  const deadTreeRef = useRef<THREE.InstancedMesh>(null);
  const outerTreeRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (deadTreeRef.current) {
      treeData.transforms.forEach((m, i) => deadTreeRef.current!.setMatrixAt(i, m));
      deadTreeRef.current.instanceMatrix.needsUpdate = true;
    }
    if (outerTreeRef.current) {
      treeData.outerTransforms.forEach((m, i) => outerTreeRef.current!.setMatrixAt(i, m));
      outerTreeRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bushRef.current) {
      treeData.bushTransforms.forEach((m, i) => bushRef.current!.setMatrixAt(i, m));
      bushRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [treeData]);

  useEffect(() => {
    return () => {
      grassData.geom.dispose();
      grassData.mat.dispose();
      treeData.deadGeo.dispose();
      treeData.deadMat.dispose();
      treeData.wGeo.dispose();
      treeData.wMat.dispose();
      treeData.bGeo.dispose();
      treeData.bMat.dispose();
    };
  }, [grassData, treeData]);

  return (
    <group name="vallencourt-flora" visible={visible}>
      <instancedMesh
        ref={grassRef}
        args={[grassData.geom, grassData.mat, grassData.count]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <primitive object={grassData.instanceMatrix} attach="instanceMatrix" />
      </instancedMesh>

      <instancedMesh
        ref={deadTreeRef}
        args={[treeData.deadGeo, treeData.deadMat, treeData.transforms.length]}
        castShadow
        receiveShadow
      />

      <instancedMesh
        ref={outerTreeRef}
        args={[treeData.wGeo, treeData.wMat, treeData.outerTransforms.length]}
        castShadow={false}
        receiveShadow={false}
      />

      <instancedMesh
        ref={bushRef}
        args={[treeData.bGeo, treeData.bMat, treeData.bushTransforms.length]}
        castShadow={false}
        receiveShadow
      />
    </group>
  );
}

useGLTF.preload(DRY_GRASS_GLB);
useGLTF.preload(DEAD_TREE_GLB);
useGLTF.preload(LOW_POLY_TREES_GLB);
useGLTF.preload(BUSH_GLB);
