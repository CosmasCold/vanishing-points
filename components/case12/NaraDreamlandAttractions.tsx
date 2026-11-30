"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { naraTerrainHeight } from "./naraLayout";
import {
  createCheckeredTileTexture,
  createRoofShingleTexture,
  createSignTexture,
  createWeatheredPlasterTexture,
  createWeatheredTimberTexture,
} from "./naraMaterials";

/**
 * Additional Verified Surviving 2013–2014 Attractions from GSI 2008 Orthophoto:
 *  1. Fantasy Coaster (ファンタジーコースター — Meisho steel family coaster at (-56, -46))
 *  2. Fantasyland Carousel (メリーゴーランド — walkable pavilion behind Castle at (-1, -87))
 *  3. Accessible Fantasyland Arcade / Game Corner (ゲームコーナー at (72, -110))
 *  4. Aqua Parco Capri Pool Kiosk & Drained Waterpark Slides ((-62, +14) & (-135, +22))
 *  5. Jungle Cruise Lagoon Boathouse & Half-Submerged Launch Boat ((-65, -126))
 *  6. Dreamland Perimeter Railroad Tracks & Abandoned Vintage Train
 */
export function NaraDreamlandAttractions() {
  const data = useMemo(() => {
    const arcadeWallTex = createWeatheredPlasterTexture("#cfd6da", "#4f5456", 951, 3, 2);
    const arcadeFloorTex = createCheckeredTileTexture("#bfb9ac", "#38414a", 7, 5);
    const blueRoofTex = createRoofShingleTexture("#3c6482", "#264054", 5, 3);
    const greenRoofTex = createRoofShingleTexture("#3f6758", "#264237", 4, 3);
    const timberTex = createWeatheredTimberTexture("#7a6955", 2, 2);

    const fantasySignTex = createSignTexture("ファンタジーコースター", "FANTASY COASTER", "#4d385a", "#f2ebd9", "#d4b46a");
    const carouselSignTex = createSignTexture("メリーゴーランド", "MERRY-GO-ROUND", "#8c3c2e", "#f7ecd4", "#d9b468");
    const arcadeSignTex = createSignTexture("ゲームコーナー", "GAME CORNER · ARCADE", "#223b5e", "#f2dc7e", "#76a2c4");
    const capriSignTex = createSignTexture("アクアパルコ カプリ", "AQUA PARCO CAPRI POOL", "#1f5a6e", "#eef7fa", "#7fc4d6");
    const jungleSignTex = createSignTexture("ジャングル巡航船", "JUNGLE CRUISE", "#2f472d", "#e8dfc5", "#8a7248");

    const fantasyRailMat = new THREE.MeshStandardMaterial({ color: "#b6a256", roughness: 0.68, metalness: 0.45 });
    const fantasySupMat = new THREE.MeshStandardMaterial({ color: "#4d7c7a", roughness: 0.78, metalness: 0.4 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: "#79766f", roughness: 0.92 });
    const timberMat = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.88 });
    const carouselOrangeMat = new THREE.MeshStandardMaterial({ color: "#b55d3c", roughness: 0.82 });
    const carouselCreamMat = new THREE.MeshStandardMaterial({ color: "#e0d5be", roughness: 0.84 });
    const brassMat = new THREE.MeshStandardMaterial({ color: "#a88f46", roughness: 0.48, metalness: 0.65 });
    const arcadeWallMat = new THREE.MeshStandardMaterial({ map: arcadeWallTex, roughness: 0.88 });
    const arcadeFloorMat = new THREE.MeshStandardMaterial({ map: arcadeFloorTex, roughness: 0.84 });
    const blueRoofMat = new THREE.MeshStandardMaterial({ map: blueRoofTex, roughness: 0.78 });
    const greenRoofMat = new THREE.MeshStandardMaterial({ map: greenRoofTex, roughness: 0.78 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: "#32373c", roughness: 0.74, metalness: 0.52 });
    const cabBlueMat = new THREE.MeshStandardMaterial({ color: "#2b4d70", roughness: 0.64, metalness: 0.22 });
    const cabMarqueeMat = new THREE.MeshStandardMaterial({ color: "#c9b578", roughness: 0.55 });
    const crtGlassMat = new THREE.MeshStandardMaterial({ color: "#1d2629", roughness: 0.18, metalness: 0.35 });
    const slideFiberglassMat = new THREE.MeshStandardMaterial({ color: "#cfd8da", roughness: 0.56, metalness: 0.08 });
    const rustMat = new THREE.MeshStandardMaterial({ color: "#5c4336", roughness: 0.88, metalness: 0.42 });

    const fantasySignMat = new THREE.MeshStandardMaterial({ map: fantasySignTex, roughness: 0.78 });
    const carouselSignMat = new THREE.MeshStandardMaterial({ map: carouselSignTex, roughness: 0.78 });
    const arcadeSignMat = new THREE.MeshStandardMaterial({ map: arcadeSignTex, roughness: 0.76 });
    const capriSignMat = new THREE.MeshStandardMaterial({ map: capriSignTex, roughness: 0.78 });
    const jungleSignMat = new THREE.MeshStandardMaterial({ map: jungleSignTex, roughness: 0.8 });

    // =========================================================================
    // 1. FANTASY COASTER CLOSED-LOOP MEISHO FAMILY COASTER (center -56, -46; 78m x 24m)
    // =========================================================================
    const fcPts = [
      new THREE.Vector3(-46, 2.2, -35),
      new THREE.Vector3(-46, 2.2, -55),
      new THREE.Vector3(-48, 8.6, -74), // Lift peak
      new THREE.Vector3(-56, 9.2, -82),
      new THREE.Vector3(-66, 6.8, -76),
      new THREE.Vector3(-68, 3.6, -60),
      new THREE.Vector3(-64, 6.4, -44), // Bunny hill
      new THREE.Vector3(-68, 3.8, -28),
      new THREE.Vector3(-62, 5.2, -14),
      new THREE.Vector3(-52, 4.4, -12),
      new THREE.Vector3(-46, 2.8, -22),
    ];
    const fcCurve = new THREE.CatmullRomCurve3(fcPts, true, "centripetal");
    const fcLeftPts: THREE.Vector3[] = [];
    const fcRightPts: THREE.Vector3[] = [];
    const fcSupMats: THREE.Matrix4[] = [];
    const fcTieMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();

    for (let i = 0; i < 150; i++) {
      const t = i / 150;
      const p = fcCurve.getPointAt(t);
      const tan = fcCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, tan).normalize();
      fcLeftPts.push(p.clone().addScaledVector(right, -0.4));
      fcRightPts.push(p.clone().addScaledVector(right, 0.4));
      basis.makeBasis(right, up, tan);
      basis.setPosition(p.x, p.y - 0.12, p.z);
      fcTieMats.push(basis.clone().multiply(new THREE.Matrix4().makeScale(0.96, 0.12, 0.12)));

      if (i % 5 === 0) {
        const gY = naraTerrainHeight(p.x, p.z);
        const h = Math.max(0.5, p.y - 0.15 - gY);
        dummy.position.set(p.x, gY + h * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.24, h, 0.24);
        dummy.updateMatrix();
        fcSupMats.push(dummy.matrix.clone());
      }
    }
    const fcLeftGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fcLeftPts, true), 150, 0.055, 5, true);
    const fcRightGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fcRightPts, true), 150, 0.055, 5, true);

    // =========================================================================
    // 2. AQUA PARCO CAPRI TWISTING FIBERGLASS WATER SLIDE TUBE (-140, +50)
    // =========================================================================
    const slidePts = [
      new THREE.Vector3(-148, 12.5, 48),
      new THREE.Vector3(-154, 10.2, 56),
      new THREE.Vector3(-145, 7.6, 62),
      new THREE.Vector3(-135, 5.2, 56),
      new THREE.Vector3(-138, 2.8, 46),
      new THREE.Vector3(-130, 0.6, 38),
    ];
    const slideGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slidePts), 72, 0.72, 8, false);

    // =========================================================================
    // 3. PERIMETER DREAMLAND RAILROAD TRACKS (West Rear Rim & Entrance Track)
    // =========================================================================
    const rrTieMats: THREE.Matrix4[] = [];
    // Entrance station track (z = 197, x = -48..+48)
    for (let x = -48; x <= 48; x += 0.9) {
      dummy.position.set(x, 4.18, 197.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.22, 0.1, 1.75);
      dummy.updateMatrix();
      rrTieMats.push(dummy.matrix.clone());
    }
    // Western rear perimeter track curving along z ≈ -146..-152
    for (let x = -35; x <= 115; x += 1.4) {
      const rz = -146 - Math.sin((x + 35) * 0.02) * 8;
      const gy = naraTerrainHeight(x, rz);
      dummy.position.set(x, gy + 0.06, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.22, 0.1, 1.65);
      dummy.updateMatrix();
      rrTieMats.push(dummy.matrix.clone());
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

    return {
      arcadeWallTex,
      arcadeFloorTex,
      blueRoofTex,
      greenRoofTex,
      timberTex,
      fantasySignTex,
      carouselSignTex,
      arcadeSignTex,
      capriSignTex,
      jungleSignTex,
      fantasyRailMat,
      fantasySupMat,
      concreteMat,
      timberMat,
      carouselOrangeMat,
      carouselCreamMat,
      brassMat,
      arcadeWallMat,
      arcadeFloorMat,
      blueRoofMat,
      greenRoofMat,
      darkMetalMat,
      cabBlueMat,
      cabMarqueeMat,
      crtGlassMat,
      slideFiberglassMat,
      rustMat,
      fantasySignMat,
      carouselSignMat,
      arcadeSignMat,
      capriSignMat,
      jungleSignMat,
      fcLeftGeo,
      fcRightGeo,
      fcSupMats,
      fcTieMats,
      slideGeo,
      rrTieMats,
      boxGeo,
      cylGeo,
    };
  }, []);

  const fcSupRef = useRef<THREE.InstancedMesh>(null);
  const fcTieRef = useRef<THREE.InstancedMesh>(null);
  const rrTieRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const apply = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh) return;
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(fcSupRef.current, data.fcSupMats);
    apply(fcTieRef.current, data.fcTieMats);
    apply(rrTieRef.current, data.rrTieMats);
  }, [data]);

  useEffect(
    () => () => {
      data.arcadeWallTex.dispose();
      data.arcadeFloorTex.dispose();
      data.blueRoofTex.dispose();
      data.greenRoofTex.dispose();
      data.timberTex.dispose();
      data.fantasySignTex.dispose();
      data.carouselSignTex.dispose();
      data.arcadeSignTex.dispose();
      data.capriSignTex.dispose();
      data.jungleSignTex.dispose();
      data.fantasyRailMat.dispose();
      data.fantasySupMat.dispose();
      data.concreteMat.dispose();
      data.timberMat.dispose();
      data.carouselOrangeMat.dispose();
      data.carouselCreamMat.dispose();
      data.brassMat.dispose();
      data.arcadeWallMat.dispose();
      data.arcadeFloorMat.dispose();
      data.blueRoofMat.dispose();
      data.greenRoofMat.dispose();
      data.darkMetalMat.dispose();
      data.cabBlueMat.dispose();
      data.cabMarqueeMat.dispose();
      data.crtGlassMat.dispose();
      data.slideFiberglassMat.dispose();
      data.rustMat.dispose();
      data.fantasySignMat.dispose();
      data.carouselSignMat.dispose();
      data.arcadeSignMat.dispose();
      data.capriSignMat.dispose();
      data.jungleSignMat.dispose();
      data.fcLeftGeo.dispose();
      data.fcRightGeo.dispose();
      data.slideGeo.dispose();
      data.boxGeo.dispose();
      data.cylGeo.dispose();
    },
    [data],
  );

  const carouselY = -0.22;

  return (
    <group name="nara-dreamland-attractions">
      {/* ===================================================================== */}
      {/* 1. FANTASY COASTER (Meisho Family Coaster SW of Hub, center -56, -46) */}
      {/* ===================================================================== */}
      <group name="nara-fantasy-coaster">
        <mesh geometry={data.fcLeftGeo} material={data.fantasyRailMat} castShadow />
        <mesh geometry={data.fcRightGeo} material={data.fantasyRailMat} castShadow />
        <instancedMesh ref={fcSupRef} args={[data.cylGeo, data.fantasySupMat, data.fcSupMats.length]} castShadow frustumCulled={false} />
        <instancedMesh ref={fcTieRef} args={[data.boxGeo, data.fantasySupMat, data.fcTieMats.length]} frustumCulled={false} />
        {/* Small Covered Loading Canopy & Sign */}
        <group position={[-44.0, naraTerrainHeight(-44, -45), -45.0]}>
          <mesh position={[0, 0.45, 0]} material={data.concreteMat} receiveShadow>
            <boxGeometry args={[7.5, 0.9, 14.0]} />
          </mesh>
          <mesh position={[0, 4.1, 0]} material={data.blueRoofMat} castShadow receiveShadow>
            <boxGeometry args={[8.4, 0.35, 15.0]} />
          </mesh>
          {[-3.4, 3.4].map((cx) =>
            [-6.2, 6.2].map((cz) => (
              <mesh key={`fc-c-${cx}-${cz}`} position={[cx, 2.3, cz]} material={data.fantasySupMat}>
                <cylinderGeometry args={[0.14, 0.14, 3.6, 8]} />
              </mesh>
            )),
          )}
          <mesh position={[3.8, 3.3, 0]} rotation={[0, Math.PI / 2, 0]} material={data.fantasySignMat}>
            <boxGeometry args={[5.2, 1.35, 0.12]} />
          </mesh>
        </group>
      </group>

      {/* ===================================================================== */}
      {/* 2. FANTASYLAND CAROUSEL (メリーゴーランド — directly behind Castle!)   */}
      {/* ===================================================================== */}
      <group position={[-1.0, carouselY, -87.0]} name="nara-fantasyland-carousel">
        {/* Concrete Base Plinth extending below sloped Fantasyland ground */}
        <mesh position={[0, -0.55, 0]} material={data.concreteMat} receiveShadow>
          <cylinderGeometry args={[8.6, 8.9, 1.1, 24]} />
        </mesh>
        {/* Walkable Timber Carousel Deck */}
        <mesh position={[0, 0.0, 0]} material={data.timberMat} receiveShadow>
          <cylinderGeometry args={[8.4, 8.4, 0.16, 24]} />
        </mesh>
        {/* Entry Ramp connecting Fantasyland paving to Carousel Deck */}
        <mesh position={[0, -0.22, 8.8]} rotation={[0.11, 0, 0]} material={data.timberMat} receiveShadow>
          <boxGeometry args={[4.4, 0.18, 4.0]} />
        </mesh>
        {/* Ornate Central Column */}
        <mesh position={[0, 2.6, 0]} material={data.carouselCreamMat} castShadow receiveShadow>
          <cylinderGeometry args={[1.65, 1.85, 5.2, 16]} />
        </mesh>
        {/* Scalloped Faded Orange & Cream Tent Canopy */}
        <mesh position={[0, 5.15, 0]} material={data.carouselCreamMat} castShadow>
          <cylinderGeometry args={[8.8, 8.8, 0.72, 16]} />
        </mesh>
        <mesh position={[0, 7.6, 0]} material={data.carouselOrangeMat} castShadow receiveShadow>
          <coneGeometry args={[9.0, 4.2, 16]} />
        </mesh>
        <mesh position={[0, 10.1, 0]} material={data.brassMat}>
          <cylinderGeometry args={[0.08, 0.18, 1.2, 8]} />
        </mesh>
        {/* Carousel Signboard facing Dream Castle */}
        <mesh position={[0, 5.15, 8.92]} material={data.carouselSignMat}>
          <boxGeometry args={[4.6, 1.2, 0.12]} />
        </mesh>
        {/* 14 Brass Poles & Stylized Weathered Painted Horses */}
        {Array.from({ length: 14 }).map((_, i) => {
          const ang = (i / 14) * Math.PI * 2;
          const r = i % 2 === 0 ? 6.4 : 4.4;
          const hx = Math.cos(ang) * r;
          const hz = Math.sin(ang) * r;
          const lift = i % 2 === 0 ? 1.05 : 1.4;
          return (
            <group key={`horse-${i}`} position={[hx, 0, hz]} rotation={[0, -ang, 0]}>
              <mesh position={[0, 2.55, 0]} material={data.brassMat}>
                <cylinderGeometry args={[0.04, 0.04, 5.1, 6]} />
              </mesh>
              {/* Horse torso, neck & head */}
              <mesh position={[0, lift, 0]} material={i % 3 === 0 ? data.carouselCreamMat : data.carouselOrangeMat} castShadow>
                <boxGeometry args={[0.38, 0.48, 1.25]} />
              </mesh>
              <mesh position={[0, lift + 0.36, 0.54]} rotation={[0.45, 0, 0]} material={data.carouselCreamMat}>
                <boxGeometry args={[0.24, 0.56, 0.28]} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* ===================================================================== */}
      {/* 3. ACCESSIBLE FANTASYLAND ARCADE / GAME CORNER (72, 0.15, -110)       */}
      {/* ===================================================================== */}
      <group position={[72.0, 0.15, -110.0]} name="nara-fantasyland-arcade">
        {/* Checkered Tiled Interior Floor & Sub-Slab */}
        <mesh position={[0, -0.35, 0]} material={data.concreteMat} receiveShadow>
          <boxGeometry args={[24.6, 0.7, 15.2]} />
        </mesh>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={data.arcadeFloorMat} receiveShadow>
          <planeGeometry args={[24.0, 14.6]} />
        </mesh>

        {/* Exterior & Interior Walls (Open 6m Double Entrance along South/Front z = +7.0!) */}
        <mesh position={[-7.6, 2.6, 7.0]} material={data.arcadeWallMat} castShadow receiveShadow>
          <boxGeometry args={[8.8, 5.2, 0.45]} />
        </mesh>
        <mesh position={[7.6, 2.6, 7.0]} material={data.arcadeWallMat} castShadow receiveShadow>
          <boxGeometry args={[8.8, 5.2, 0.45]} />
        </mesh>
        <mesh position={[0, 4.35, 7.0]} material={data.arcadeWallMat} castShadow>
          <boxGeometry args={[6.5, 1.7, 0.48]} />
        </mesh>
        {/* Rear, West, East Walls */}
        <mesh position={[0, 2.6, -7.0]} material={data.arcadeWallMat} castShadow receiveShadow>
          <boxGeometry args={[24.4, 5.2, 0.45]} />
        </mesh>
        <mesh position={[-12.0, 2.6, 0]} material={data.arcadeWallMat} castShadow receiveShadow>
          <boxGeometry args={[0.45, 5.2, 14.4]} />
        </mesh>
        <mesh position={[12.0, 2.6, 0]} material={data.arcadeWallMat} castShadow receiveShadow>
          <boxGeometry args={[0.45, 5.2, 14.4]} />
        </mesh>
        {/* Ceiling & Blue Shingled Pitched Roof (keeps interior realistically dark for Flashlight!) */}
        <mesh position={[0, 5.15, 0]} material={data.arcadeWallMat} receiveShadow>
          <boxGeometry args={[24.2, 0.22, 14.2]} />
        </mesh>
        <mesh position={[0, 5.95, 3.6]} rotation={[0.24, 0, 0]} material={data.blueRoofMat} castShadow receiveShadow>
          <boxGeometry args={[25.4, 0.3, 8.2]} />
        </mesh>
        <mesh position={[0, 5.95, -3.6]} rotation={[-0.24, 0, 0]} material={data.blueRoofMat} castShadow receiveShadow>
          <boxGeometry args={[25.4, 0.3, 8.2]} />
        </mesh>
        {/* Japanese Arcade Signboard */}
        <mesh position={[0, 4.45, 7.35]} material={data.arcadeSignMat} castShadow>
          <boxGeometry args={[7.2, 1.7, 0.14]} />
        </mesh>

        {/* Interior Rows of Dead Retro Japanese CRT Arcade Cabinets (back-to-back center island + side walls) */}
        {[-4.6, -3.2, -1.8, -0.4, 1.0, 2.4, 3.8, 5.2].map((cx, idx) => (
          <React.Fragment key={`cab-${idx}`}>
            {/* Front-facing cabinet */}
            <group position={[cx, 0, 0.45]}>
              <mesh position={[0, 0.88, 0]} material={idx % 2 === 0 ? data.darkMetalMat : data.cabBlueMat} castShadow>
                <boxGeometry args={[0.85, 1.76, 0.82]} />
              </mesh>
              <mesh position={[0, 1.62, 0.42]} material={data.cabMarqueeMat}>
                <boxGeometry args={[0.74, 0.2, 0.06]} />
              </mesh>
              <mesh position={[0, 1.15, 0.42]} rotation={[-0.22, 0, 0]} material={data.crtGlassMat}>
                <boxGeometry args={[0.65, 0.52, 0.06]} />
              </mesh>
              <mesh position={[0, 0.78, 0.48]} material={data.darkMetalMat}>
                <boxGeometry args={[0.82, 0.14, 0.28]} />
              </mesh>
            </group>
            {/* Rear-facing cabinet */}
            <group position={[cx, 0, -0.55]}>
              <mesh position={[0, 0.88, 0]} material={idx % 2 === 0 ? data.carouselOrangeMat : data.darkMetalMat} castShadow>
                <boxGeometry args={[0.85, 1.76, 0.82]} />
              </mesh>
              <mesh position={[0, 1.62, -0.42]} material={data.cabMarqueeMat}>
                <boxGeometry args={[0.74, 0.2, 0.06]} />
              </mesh>
              <mesh position={[0, 1.15, -0.42]} rotation={[0.22, 0, 0]} material={data.crtGlassMat}>
                <boxGeometry args={[0.65, 0.52, 0.06]} />
              </mesh>
              <mesh position={[0, 0.78, -0.48]} material={data.darkMetalMat}>
                <boxGeometry args={[0.82, 0.14, 0.28]} />
              </mesh>
            </group>
          </React.Fragment>
        ))}

        {/* Shuttered Token / Prize Counter along Rear Wall */}
        <mesh position={[0, 0.58, -5.6]} material={data.timberMat} castShadow receiveShadow>
          <boxGeometry args={[11.5, 1.16, 1.2]} />
        </mesh>
        {/* Fallen Ceiling Tile Debris on Arcade Floor */}
        <mesh position={[4.5, 0.06, 3.2]} rotation={[0, 0.42, 0]} material={data.arcadeWallMat}>
          <boxGeometry args={[1.2, 0.06, 0.8]} />
        </mesh>
        <mesh position={[-5.2, 0.06, -3.4]} rotation={[0, -0.35, 0]} material={data.arcadeWallMat}>
          <boxGeometry args={[1.4, 0.06, 0.9]} />
        </mesh>
      </group>

      {/* ===================================================================== */}
      {/* 4. AQUA PARCO CAPRI POOL ENTRANCE KIOSK & WATER SLIDES                */}
      {/* ===================================================================== */}
      <group position={[-62.2, naraTerrainHeight(-62.2, 14.2), 14.2]} name="nara-capri-pool-kiosk">
        {/* Iconic Octagonal Green-Roofed Entrance Pavilion */}
        <mesh position={[0, 2.0, 0]} material={data.arcadeWallMat} castShadow receiveShadow>
          <cylinderGeometry args={[3.8, 4.0, 4.0, 8]} />
        </mesh>
        <mesh position={[0, 5.1, 0]} material={data.greenRoofMat} castShadow receiveShadow>
          <coneGeometry args={[5.2, 2.4, 8]} />
        </mesh>
        <mesh position={[4.1, 3.2, 0]} rotation={[0, Math.PI / 2, 0]} material={data.capriSignMat}>
          <boxGeometry args={[5.2, 1.35, 0.12]} />
        </mesh>
      </group>
      {/* Twisting Fiberglass Water Slide Tower overlooking Capri Pool Basin */}
      <group name="nara-capri-slides">
        <mesh geometry={data.slideGeo} material={data.slideFiberglassMat} castShadow receiveShadow />
        {/* Slide Start Tower */}
        <mesh position={[-148, 6.2, 48]} material={data.rustMat} castShadow>
          <boxGeometry args={[3.2, 12.6, 3.2]} />
        </mesh>
        {/* Rusted Lifeguard Chair at Pool Edge */}
        <group position={[-93, 0.2, 22]}>
          <mesh position={[0, 1.3, 0]} material={data.rustMat} castShadow>
            <boxGeometry args={[0.9, 2.6, 0.9]} />
          </mesh>
        </group>
      </group>

      {/* ===================================================================== */}
      {/* 5. JUNGLE CRUISE LAGOON BOATHOUSE DOCK & ABANDONED LAUNCH BOAT        */}
      {/* ===================================================================== */}
      <group position={[-65.0, -0.55, -126.0]} name="nara-jungle-cruise-dock">
        <mesh position={[0, -0.35, 0]} material={data.timberMat} receiveShadow castShadow>
          <boxGeometry args={[14.0, 0.7, 15.0]} />
        </mesh>
        {[-6.2, 6.2].map((cx) =>
          [-6.5, 6.5].map((cz) => (
            <mesh key={`jc-p-${cx}-${cz}`} position={[cx, 2.1, cz]} material={data.timberMat} castShadow>
              <boxGeometry args={[0.3, 4.2, 0.3]} />
            </mesh>
          )),
        )}
        <mesh position={[0, 4.35, 0]} material={data.greenRoofMat} castShadow receiveShadow>
          <boxGeometry args={[15.0, 0.35, 16.0]} />
        </mesh>
        <mesh position={[7.2, 3.2, 0]} rotation={[0, Math.PI / 2, 0]} material={data.jungleSignMat}>
          <boxGeometry args={[5.0, 1.3, 0.12]} />
        </mesh>
        {/* Half-Submerged Vintage Jungle Cruise Canopy Launch Boat */}
        <group position={[-13.5, -0.6, -6.5]} rotation={[0.08, 0.65, -0.14]}>
          <mesh position={[0, 0.4, 0]} material={data.carouselCreamMat} castShadow>
            <boxGeometry args={[2.4, 0.9, 7.6]} />
          </mesh>
          <mesh position={[0, 2.2, 0]} material={data.carouselOrangeMat} castShadow>
            <boxGeometry args={[2.3, 0.16, 6.2]} />
          </mesh>
        </group>
      </group>

      {/* ===================================================================== */}
      {/* 6. DREAMLAND PERIMETER RAILROAD TIES & ABANDONED VINTAGE TRAIN        */}
      {/* ===================================================================== */}
      <instancedMesh
        ref={rrTieRef}
        name="dreamland-railroad-ties"
        args={[data.boxGeo, data.timberMat, data.rrTieMats.length]}
        receiveShadow
        frustumCulled={false}
      />
      {/* Vintage Steam Locomotive & Passenger Coach parked on Dream Station 2F Track */}
      <group position={[-10.0, 4.3, 197.5]} name="dreamland-express-train">
        {/* Locomotive Boiler & Cab */}
        <mesh position={[0, 1.15, 0]} rotation={[0, 0, Math.PI / 2]} material={data.darkMetalMat} castShadow>
          <cylinderGeometry args={[0.72, 0.72, 4.2, 12]} />
        </mesh>
        <mesh position={[-2.6, 1.55, 0]} material={data.carouselOrangeMat} castShadow>
          <boxGeometry args={[2.2, 2.3, 1.9]} />
        </mesh>
        <mesh position={[1.4, 2.1, 0]} material={data.darkMetalMat}>
          <cylinderGeometry args={[0.24, 0.18, 0.95, 10]} />
        </mesh>
        {/* Passenger Carriage */}
        <mesh position={[-8.4, 1.45, 0]} material={data.greenRoofMat} castShadow receiveShadow>
          <boxGeometry args={[7.8, 2.2, 2.1]} />
        </mesh>
        <mesh position={[-8.4, 2.65, 0]} material={data.carouselCreamMat} castShadow>
          <boxGeometry args={[8.1, 0.26, 2.3]} />
        </mesh>
      </group>
    </group>
  );
}
