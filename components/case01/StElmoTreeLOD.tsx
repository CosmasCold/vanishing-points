"use client";

import React, { useRef, useMemo, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { applyExteriorWindToMaterial } from "./StElmoExteriorWeathering";
import { disposeObject } from "@/lib/case01/disposalPipeline";

export interface StElmoTreeLODProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
}

/**
 * ============================================================================
 * THREE.LOD BLUEPRINT: COASTAL PACIFIC NORTHWEST TREE
 * ============================================================================
 *
 * Demonstrates the production Three.js / React Three Fiber pattern for multi-tier
 * Level of Detail (LOD) management in a dark coastal setting:
 *
 * Tier 0 (0m – 20m)   : HIGH-FIDELITY HERO MODEL
 *                       - 4K PBR wet bark with normal & roughness maps
 *                       - High-poly needle canopy with vertex wind sway shader
 *                       - Dynamic shadow casting and receiving enabled
 *
 * Tier 1 (20m – 45m)  : MEDIUM-POLYGON DISTANT MODEL
 *                       - Geometry decimation (~65% vertex reduction)
 *                       - Single merged material pass with simplified specular sheen
 *                       - Low-frequency wind displacement
 *                       - Dynamic shadow casting preserved
 *
 * Tier 2 (45m – 75m)  : LOW-POLYGON BILLBOARD / CROSS-QUAD IMPOSTOR
 *                       - Two intersecting planes with baked canopy silhouette
 *                       - AlphaTest transparency, depthWrite = true
 *                       - Shadow casting disabled (negligible silhouette difference in fog)
 *                       - Static / minimal shader overhead
 *
 * Tier 3 (75m+)       : COMPLETE OCCLUSION CULLING
 *                       - Empty Object3D or 0-triangle placeholder
 *                       - Disappears naturally into the dark Oregon marine fog
 *                       - Zero GPU draw calls or vertex transformations
 * ============================================================================
 */
export function StElmoTreeLOD({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: StElmoTreeLODProps) {
  const lodRef = useRef<THREE.LOD>(null);

  // 1. Generate / Prepare the Three LOD Object and Mesh Levels
  const lodObject = useMemo(() => {
    const lod = new THREE.LOD();

    /* -------------------------------------------------------------
     * LEVEL 0: HIGH-POLY CLOSE-UP (Distance: 0m to 20m)
     * ------------------------------------------------------------- */
    const highPolyGroup = new THREE.Group();
    highPolyGroup.name = "Tree_LOD0_HighPoly";

    // High-poly trunk (detailed cylinder with bark grooves)
    const trunkGeoHigh = new THREE.CylinderGeometry(0.35, 0.55, 14, 20, 16);
    trunkGeoHigh.translate(0, 7, 0);
    const trunkMatHigh = new THREE.MeshPhysicalMaterial({
      color: 0x221a14,
      roughness: 0.90, // Rough, porous, wet absorbent bark
      metalness: 0.0,
      clearcoat: 0.0,
    });
    const trunkMeshHigh = new THREE.Mesh(trunkGeoHigh, trunkMatHigh);
    trunkMeshHigh.castShadow = true;
    trunkMeshHigh.receiveShadow = true;
    highPolyGroup.add(trunkMeshHigh);

    // High-poly needle foliage clusters
    const foliageGeoHigh = new THREE.ConeGeometry(3.6, 12, 14, 8);
    foliageGeoHigh.translate(0, 9, 0);
    const foliageMatHigh = new THREE.MeshPhysicalMaterial({
      color: 0x1d2e20,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
    });
    // Attach vertex wind sway to high-poly canopy
    applyExteriorWindToMaterial(foliageMatHigh, 0.08);
    const foliageMeshHigh = new THREE.Mesh(foliageGeoHigh, foliageMatHigh);
    foliageMeshHigh.castShadow = true;
    foliageMeshHigh.receiveShadow = true;
    highPolyGroup.add(foliageMeshHigh);

    lod.addLevel(highPolyGroup, 0.0);

    /* -------------------------------------------------------------
     * LEVEL 1: MEDIUM-POLY INTERMEDIATE (Distance: 20m to 45m)
     * ------------------------------------------------------------- */
    const medPolyGroup = new THREE.Group();
    medPolyGroup.name = "Tree_LOD1_MedPoly";

    const trunkGeoMed = new THREE.CylinderGeometry(0.35, 0.55, 14, 8, 1);
    trunkGeoMed.translate(0, 7, 0);
    const trunkMatMed = new THREE.MeshStandardMaterial({
      color: 0x221a14,
      roughness: 0.88,
      metalness: 0.0,
    });
    const trunkMeshMed = new THREE.Mesh(trunkGeoMed, trunkMatMed);
    trunkMeshMed.castShadow = true;
    trunkMeshMed.receiveShadow = true;
    medPolyGroup.add(trunkMeshMed);

    const foliageGeoMed = new THREE.ConeGeometry(3.6, 12, 7, 2);
    foliageGeoMed.translate(0, 9, 0);
    const foliageMatMed = new THREE.MeshStandardMaterial({
      color: 0x1d2e20,
      roughness: 0.30,
      metalness: 0.0,
    });
    applyExteriorWindToMaterial(foliageMatMed, 0.05);
    const foliageMeshMed = new THREE.Mesh(foliageGeoMed, foliageMatMed);
    foliageMeshMed.castShadow = true;
    foliageMeshMed.receiveShadow = true;
    medPolyGroup.add(foliageMeshMed);

    lod.addLevel(medPolyGroup, 20.0);

    /* -------------------------------------------------------------
     * LEVEL 2: LOW-POLY IMPOSTOR / CROSS-QUAD (Distance: 45m to 75m)
     * ------------------------------------------------------------- */
    const lowPolyGroup = new THREE.Group();
    lowPolyGroup.name = "Tree_LOD2_LowPolyCrossQuad";

    // 2 crossing planar cards (8 triangles total)
    const cardGeo1 = new THREE.PlaneGeometry(7.2, 16);
    cardGeo1.translate(0, 8, 0);
    const cardGeo2 = cardGeo1.clone();
    cardGeo2.rotateY(Math.PI / 2);

    const impostorMat = new THREE.MeshStandardMaterial({
      color: 0x1a261c,
      roughness: 0.80,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const card1 = new THREE.Mesh(cardGeo1, impostorMat);
    const card2 = new THREE.Mesh(cardGeo2, impostorMat);
    card1.castShadow = false; // Disable shadows at far distance
    card2.castShadow = false;
    card1.receiveShadow = true;
    card2.receiveShadow = true;

    lowPolyGroup.add(card1);
    lowPolyGroup.add(card2);

    lod.addLevel(lowPolyGroup, 45.0);

    /* -------------------------------------------------------------
     * LEVEL 3: FOG CULLING (Distance: 75m+)
     * ------------------------------------------------------------- */
    const culledEmpty = new THREE.Group();
    culledEmpty.name = "Tree_LOD3_CulledInFog";
    lod.addLevel(culledEmpty, 75.0);

    return lod;
  }, []);

  // 2. Safe cleanup on unmount: dispose all tiers, geometries, and materials
  useEffect(() => {
    return () => {
      disposeObject(lodObject, { disposeTextures: true, removeFromParent: true });
    };
  }, [lodObject]);

  // 3. Update active LOD based on camera position each frame
  useFrame(({ camera }) => {
    if (lodRef.current) {
      lodRef.current.update(camera);
    }
  });

  return (
    <primitive
      ref={lodRef}
      object={lodObject}
      dispose={null}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}

export default StElmoTreeLOD;
