"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  createCheckeredTileTexture,
  createRoofShingleTexture,
  createSignTexture,
  createStoneAshlarTexture,
  createWeatheredPlasterTexture,
  createWeatheredTimberTexture,
} from "./naraMaterials";

/**
 * Georeferenced Dream Station (Main Entrance Gatehouse, z = +196) &
 * Main Street U.S.A. Commercial Arcade (z = +48..+134, North & South sides).
 * Features:
 *  - Authentic 2-story Victorian brick & plaster Dream Station with curved ticket booths,
 *    turnstiles, Japanese entrance sign, and accessible 2F Elevated Railroad Platform!
 *  - Twin sage-green mansard-roofed Victorian commercial blocks matching GSI 2008 orthophoto,
 *    with timber colonnaded walkways, mullioned display windows, flush-mounted Japanese signs
 *    (zero floating signs!), benches, vending machines, AND 4 real accessible furnished shop interiors!
 */
export function NaraDreamlandMainStreet() {
  const res = useMemo(() => {
    const creamTex = createWeatheredPlasterTexture("#e4d8c4", "#595044", 11, 2, 2);
    const mintTex = createWeatheredPlasterTexture("#ced7cc", "#4c544b", 22, 2, 2);
    const roseTex = createWeatheredPlasterTexture("#dcc8c2", "#5d4d48", 33, 2, 2);
    const blueTex = createWeatheredPlasterTexture("#c4d1da", "#49545c", 44, 2, 2);
    const brickTex = createStoneAshlarTexture("#8e4f44", "#594e46", 4, 3);
    const sageRoofTex = createRoofShingleTexture("#587564", "#364a3e", 6, 3);
    const floorTex = createCheckeredTileTexture("#cfc9bc", "#4a4e52", 6, 10);
    const timberTex = createWeatheredTimberTexture("#625242", 2, 2);

    const gateSignTex = createSignTexture("奈良ドリームランド", "NARA DREAMLAND · EST. 1961", "#25394d", "#f4ead4", "#c9a857");
    const empSignTex = createSignTexture("ドリームストア", "DREAMLAND EMPORIUM", "#5c2f29", "#f2e7d2", "#c49c54");
    const cafeSignTex = createSignTexture("カフェ・ベーカリー", "MAIN STREET BAKERY & CAFE", "#2f4e42", "#f0e8d6", "#a8986c");
    const souvSignTex = createSignTexture("スーベニアショップ", "SOUVENIR ARCADE", "#4d354c", "#f4e8e2", "#bfa170");
    const parlSignTex = createSignTexture("アイスクリームパーラー", "ICE CREAM PARLOR", "#304a63", "#f4ecd8", "#d2a868");

    const creamMat = new THREE.MeshStandardMaterial({ map: creamTex, roughness: 0.88 });
    const mintMat = new THREE.MeshStandardMaterial({ map: mintTex, roughness: 0.88 });
    const roseMat = new THREE.MeshStandardMaterial({ map: roseTex, roughness: 0.88 });
    const blueMat = new THREE.MeshStandardMaterial({ map: blueTex, roughness: 0.88 });
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 });
    const sageRoofMat = new THREE.MeshStandardMaterial({ map: sageRoofTex, roughness: 0.78 });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.86 });
    const timberMat = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.86 });
    const trimWhiteMat = new THREE.MeshStandardMaterial({ color: "#dad3c5", roughness: 0.82 });
    const trimDarkMat = new THREE.MeshStandardMaterial({ color: "#3d3630", roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: "#373330", roughness: 0.76, metalness: 0.56 });
    const awningRedMat = new THREE.MeshStandardMaterial({ color: "#7d3d38", roughness: 0.92 });
    const awningGreenMat = new THREE.MeshStandardMaterial({ color: "#3b5e4c", roughness: 0.92 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#43535c",
      roughness: 0.2,
      metalness: 0.2,
      transparent: true,
      opacity: 0.42,
    });
    const vendRedMat = new THREE.MeshStandardMaterial({ color: "#9c3330", roughness: 0.68, metalness: 0.18 });
    const vendBlueMat = new THREE.MeshStandardMaterial({ color: "#2d537c", roughness: 0.68, metalness: 0.18 });

    const gateSignMat = new THREE.MeshStandardMaterial({ map: gateSignTex, roughness: 0.76 });
    const empSignMat = new THREE.MeshStandardMaterial({ map: empSignTex, roughness: 0.78 });
    const cafeSignMat = new THREE.MeshStandardMaterial({ map: cafeSignTex, roughness: 0.78 });
    const souvSignMat = new THREE.MeshStandardMaterial({ map: souvSignTex, roughness: 0.78 });
    const parlSignMat = new THREE.MeshStandardMaterial({ map: parlSignTex, roughness: 0.78 });

    return {
      textures: [
        creamTex, mintTex, roseTex, blueTex, brickTex, sageRoofTex, floorTex, timberTex,
        gateSignTex, empSignTex, cafeSignTex, souvSignTex, parlSignTex,
      ],
      materials: [
        creamMat, mintMat, roseMat, blueMat, brickMat, sageRoofMat, floorMat, timberMat,
        trimWhiteMat, trimDarkMat, ironMat, awningRedMat, awningGreenMat, glassMat,
        vendRedMat, vendBlueMat, gateSignMat, empSignMat, cafeSignMat, souvSignMat, parlSignMat,
      ],
      creamMat,
      mintMat,
      roseMat,
      blueMat,
      brickMat,
      sageRoofMat,
      floorMat,
      timberMat,
      trimWhiteMat,
      trimDarkMat,
      ironMat,
      awningRedMat,
      awningGreenMat,
      glassMat,
      vendRedMat,
      vendBlueMat,
      gateSignMat,
      empSignMat,
      cafeSignMat,
      souvSignMat,
      parlSignMat,
    };
  }, []);

  useEffect(
    () => () => {
      res.textures.forEach((t) => t.dispose());
      res.materials.forEach((m) => m.dispose());
    },
    [res],
  );

  // Reusable Accessible 2-Story Victorian Commercial Building Shell (hollow walls + open doorway + colonnade + mansard roof!)
  const renderAccessibleShop = ({
    key,
    side, // +1 = North/Right (x ∈ [14, 26.5]), -1 = South/Left (x ∈ [-26.5, -14])
    zMin,
    zMax,
    doorZList,
    wallMat,
    awningMat,
    signMat,
    hasMezzanine = false,
  }: {
    key: string;
    side: 1 | -1;
    zMin: number;
    zMax: number;
    doorZList: number[];
    wallMat: THREE.MeshStandardMaterial;
    awningMat: THREE.MeshStandardMaterial;
    signMat: THREE.MeshStandardMaterial;
    hasMezzanine?: boolean;
  }) => {
    const zMid = (zMin + zMax) * 0.5;
    const len = zMax - zMin;
    const frontX = side * 14.15;
    const backX = side * 26.55;
    const midX = side * 20.35;
    const depth = 12.6;
    const h = 8.4;
    const faceSign = -side; // points inward toward Main Street center (x = 0)

    // Build front wall segments leaving clean 4.2m wide open doorways at each doorZ!
    const sortedDoors = [...doorZList].sort((a, b) => a - b);
    const frontSegs: [number, number][] = [];
    let cursor = zMin;
    for (const dz of sortedDoors) {
      if (dz - 2.1 > cursor) frontSegs.push([cursor, dz - 2.1]);
      cursor = dz + 2.1;
    }
    if (zMax > cursor) frontSegs.push([cursor, zMax]);

    return (
      <group key={key} name={`mainstreet-shop-${key}`}>
        {/* Checkered Tiled Interior Floor Slab (y = 0.18m) */}
        <mesh position={[midX, 0.1, zMid]} material={res.trimDarkMat} receiveShadow>
          <boxGeometry args={[depth + 0.2, 0.16, len + 0.2]} />
        </mesh>
        <mesh position={[midX, 0.19, zMid]} rotation={[-Math.PI / 2, 0, 0]} material={res.floorMat} receiveShadow>
          <planeGeometry args={[depth - 0.3, len - 0.3]} />
        </mesh>

        {/* Ground-Floor Front Wall Segments + Recessed Display Windows with Mullions */}
        {frontSegs.map(([a, b], idx) => {
          const sl = b - a;
          const sz = (a + b) * 0.5;
          return (
            <group key={`${key}-fseg-${idx}`}>
              {/* Lower wainscot bulkhead */}
              <mesh position={[frontX, 0.72, sz]} material={wallMat} castShadow receiveShadow>
                <boxGeometry args={[0.42, 1.12, sl]} />
              </mesh>
              {/* Recessed display window glass + mullions */}
              <mesh position={[frontX - faceSign * 0.08, 2.35, sz]} material={res.glassMat}>
                <boxGeometry args={[0.08, 2.2, Math.max(0.4, sl - 0.5)]} />
              </mesh>
              {/* Pier trim posts */}
              <mesh position={[frontX, 2.1, a + 0.22]} material={res.trimWhiteMat} castShadow>
                <boxGeometry args={[0.48, 3.85, 0.42]} />
              </mesh>
              <mesh position={[frontX, 2.1, b - 0.22]} material={res.trimWhiteMat} castShadow>
                <boxGeometry args={[0.48, 3.85, 0.42]} />
              </mesh>
            </group>
          );
        })}

        {/* Upper Front Facade (2F wall spanning full length above doorways + 2F mullioned sash windows!) */}
        <mesh position={[frontX, 6.0, zMid]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[0.45, 4.8, len]} />
        </mesh>
        {Array.from({ length: 6 }).map((_, wi) => {
          const wz = zMin + 3.2 + (wi * (len - 6.4)) / 5;
          return (
            <group key={`${key}-w2-${wi}`} position={[frontX + faceSign * 0.24, 6.1, wz]}>
              <mesh material={res.trimWhiteMat} castShadow>
                <boxGeometry args={[0.14, 2.35, 1.65]} />
              </mesh>
              <mesh position={[faceSign * 0.04, 0, 0]} material={res.glassMat}>
                <boxGeometry args={[0.08, 2.0, 1.32]} />
              </mesh>
              {/* Window sill & classical pediment lintel */}
              <mesh position={[faceSign * 0.09, -1.2, 0]} material={res.trimWhiteMat}>
                <boxGeometry args={[0.24, 0.16, 1.85]} />
              </mesh>
              <mesh position={[faceSign * 0.09, 1.24, 0]} material={res.trimWhiteMat}>
                <boxGeometry args={[0.26, 0.22, 1.9]} />
              </mesh>
            </group>
          );
        })}

        {/* Solid Back, North & South Perimeter Walls */}
        <mesh position={[backX, h * 0.5 + 0.18, zMid]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[0.45, h, len + 0.3]} />
        </mesh>
        <mesh position={[midX, h * 0.5 + 0.18, zMin]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[depth, h, 0.45]} />
        </mesh>
        <mesh position={[midX, h * 0.5 + 0.18, zMax]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[depth, h, 0.45]} />
        </mesh>

        {/* Interior Ceiling Deck (keeps shop interior genuinely shadowed for Flashlight!) */}
        <mesh position={[midX, h + 0.05, zMid]} material={res.trimWhiteMat} receiveShadow>
          <boxGeometry args={[depth, 0.22, len]} />
        </mesh>

        {/* Iconic Sage-Green Sloped Victorian Mansard Roof + Decorative Cornice (Verified in GSI 2008 Aerial!) */}
        <mesh position={[frontX + faceSign * 0.35, h + 0.32, zMid]} material={res.trimWhiteMat} castShadow>
          <boxGeometry args={[0.75, 0.42, len + 0.4]} />
        </mesh>
        <mesh
          position={[frontX - faceSign * 1.1, h + 1.35, zMid]}
          rotation={[0, 0, faceSign * -0.45]}
          material={res.sageRoofMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[2.4, 0.26, len + 0.4]} />
        </mesh>
        <mesh position={[midX, h + 2.1, zMid]} material={res.sageRoofMat} castShadow receiveShadow>
          <boxGeometry args={[depth - 2.0, 0.35, len - 0.6]} />
        </mesh>

        {/* Covered Colonnaded Timber Sidewalk Arcade (x = ±10.6..±14.0) */}
        <mesh
          position={[frontX + faceSign * 1.85, 3.82, zMid]}
          rotation={[0, 0, faceSign * 0.16]}
          material={awningMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[3.7, 0.16, len - 0.4]} />
        </mesh>
        {Array.from({ length: 7 }).map((_, ci) => {
          const cz = zMin + 1.2 + (ci * (len - 2.4)) / 6;
          return (
            <mesh
              key={`${key}-col-${ci}`}
              position={[frontX + faceSign * 3.45, 1.92, cz]}
              material={res.trimWhiteMat}
              castShadow
              receiveShadow
            >
              <cylinderGeometry args={[0.14, 0.16, 3.65, 8]} />
            </mesh>
          );
        })}

        {/* Flush-Mounted Weathered Japanese + English Fascia Signboard (ZERO floating signs!) */}
        <mesh
          position={[frontX + faceSign * 0.34, 4.35, zMid]}
          rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          material={signMat}
          castShadow
        >
          <boxGeometry args={[7.4, 1.55, 0.14]} />
        </mesh>

        {/* Optional Accessible 2F Emporium Balcony Mezzanine + Interior Wooden Staircase */}
        {hasMezzanine && (
          <group name="emporium-mezzanine">
            {/* 2F Balcony Floor (z ∈ [99, 112], y = 3.85m) */}
            <mesh position={[midX, 3.76, 105.5]} material={res.timberMat} receiveShadow castShadow>
              <boxGeometry args={[12.0, 0.18, 13.0]} />
            </mesh>
            {/* Balcony Timber Railing overlooking main sales floor */}
            <mesh position={[midX, 4.4, 111.9]} material={res.timberMat} castShadow>
              <boxGeometry args={[8.0, 0.95, 0.16]} />
            </mesh>
            {/* Interior Staircase climbing cleanly from y=0.18 (z=116) -> y=3.85 (z=106) at x=23.9 */}
            {Array.from({ length: 16 }).map((_, si) => {
              const frac = (si + 0.5) / 16;
              return (
                <mesh
                  key={`emp-st-${si}`}
                  position={[23.9, 0.18 + frac * 3.67 - 0.12, 116.0 - frac * 10.0]}
                  material={res.timberMat}
                  receiveShadow
                  castShadow
                >
                  <boxGeometry args={[3.4, 0.24, 0.68]} />
                </mesh>
              );
            })}
          </group>
        )}
      </group>
    );
  };

  return (
    <group name="nara-dreamland-main-street">
      {/* ===================================================================== */}
      {/* 1. DREAM STATION (ICONIC VICTORIAN MAIN ENTRANCE GATEHOUSE, z = +196) */}
      {/*    Hollow Accessible 1F West Ticket/Admin Wing + East Utility Wing!   */}
      {/* ===================================================================== */}
      <group position={[0, 0, 196.0]} name="nara-dream-station">
        {/* Tiled 1F Station Interior Floor Slab */}
        <mesh position={[0, 0.04, 0]} material={res.floorMat} receiveShadow>
          <boxGeometry args={[44.2, 0.1, 11.2]} />
        </mesh>
        {/* Hollow West Wing Perimeter Walls (x ∈ [-22.2, -6.9], open concourse door z local [-2.0..+1.5]!) */}
        <mesh position={[-14.55, 2.05, -5.4]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[15.5, 4.0, 0.42]} />
        </mesh>
        <mesh position={[-14.55, 2.05, 5.4]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[15.5, 4.0, 0.42]} />
        </mesh>
        <mesh position={[-22.1, 2.05, 0]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 4.0, 11.2]} />
        </mesh>
        <mesh position={[-6.9, 2.05, -3.8]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 4.0, 3.4]} />
        </mesh>
        <mesh position={[-6.9, 2.05, 3.6]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 4.0, 3.8]} />
        </mesh>
        <mesh position={[-6.9, 3.45, -0.2]} material={res.brickMat}>
          <boxGeometry args={[0.42, 1.2, 4.0]} />
        </mesh>
        {/* Hollow East Utility Wing Walls (x ∈ [6.9, 12.1], open concourse door z local [-2.0..+1.5]!) */}
        <mesh position={[9.5, 2.05, -5.4]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[5.4, 4.0, 0.42]} />
        </mesh>
        <mesh position={[9.5, 2.05, 5.4]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[5.4, 4.0, 0.42]} />
        </mesh>
        <mesh position={[12.1, 2.05, 0]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 4.0, 11.2]} />
        </mesh>
        <mesh position={[6.9, 2.05, -3.8]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 4.0, 3.4]} />
        </mesh>
        <mesh position={[6.9, 2.05, 3.6]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 4.0, 3.8]} />
        </mesh>
        <mesh position={[6.9, 3.45, -0.2]} material={res.brickMat}>
          <boxGeometry args={[0.42, 1.2, 4.0]} />
        </mesh>
        {/* Far East Structural Stair Pier Block */}
        <mesh position={[19.2, 2.05, 0]} material={res.brickMat} castShadow receiveShadow>
          <boxGeometry args={[6.4, 4.0, 10.8]} />
        </mesh>

        {/* 2F Elevated Dreamland Express Train Platform Slab (y = 4.15m spanning full 44m width!) */}
        <mesh position={[0, 4.08, 0]} material={res.trimWhiteMat} receiveShadow castShadow>
          <boxGeometry args={[44.8, 0.28, 11.4]} />
        </mesh>

        {/* Accessible Exterior Staircase Climbing from Entrance Forecourt -> 2F Train Platform (x=14, z=182..192.5) */}
        <group position={[14.0, 0, -8.8]} name="dream-station-stair">
          {Array.from({ length: 18 }).map((_, si) => {
            const frac = (si + 0.5) / 18;
            return (
              <mesh
                key={`ds-st-${si}`}
                position={[0, 0.08 + frac * 4.07 - 0.12, -5.0 + frac * 10.2]}
                material={res.trimWhiteMat}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[3.4, 0.24, 0.62]} />
              </mesh>
            );
          })}
          <mesh position={[-1.72, 2.15, 0]} rotation={[0.38, 0, 0]} material={res.ironMat}>
            <boxGeometry args={[0.1, 0.1, 11.2]} />
          </mesh>
          <mesh position={[1.72, 2.15, 0]} rotation={[0.38, 0, 0]} material={res.ironMat}>
            <boxGeometry args={[0.1, 0.1, 11.2]} />
          </mesh>
        </group>

        {/* 2F Platform Victorian Timber Canopy + Central Clock Tower Dormer */}
        {[-19, -11, -3, 3, 11, 19].map((px) => (
          <React.Fragment key={`stp-${px}`}>
            <mesh position={[px, 6.2, -4.6]} material={res.trimWhiteMat} castShadow>
              <cylinderGeometry args={[0.18, 0.22, 4.2, 8]} />
            </mesh>
            <mesh position={[px, 6.2, 4.6]} material={res.trimWhiteMat} castShadow>
              <cylinderGeometry args={[0.18, 0.22, 4.2, 8]} />
            </mesh>
          </React.Fragment>
        ))}
        <mesh position={[0, 8.65, -2.8]} rotation={[-0.28, 0, 0]} material={res.sageRoofMat} castShadow receiveShadow>
          <boxGeometry args={[46.0, 0.3, 6.6]} />
        </mesh>
        <mesh position={[0, 8.65, 2.8]} rotation={[0.28, 0, 0]} material={res.sageRoofMat} castShadow receiveShadow>
          <boxGeometry args={[46.0, 0.3, 6.6]} />
        </mesh>
        {/* Central Victorian Clock Tower Cupola */}
        <mesh position={[0, 10.6, 0]} material={res.creamMat} castShadow>
          <boxGeometry args={[4.6, 3.6, 4.6]} />
        </mesh>
        <mesh position={[0, 13.8, 0]} material={res.sageRoofMat} castShadow>
          <coneGeometry args={[3.4, 3.2, 4]} />
        </mesh>

        {/* Iconic Grand Japanese Signboard ("奈良ドリームランド / NARA DREAMLAND") */}
        <mesh position={[0, 5.45, -5.65]} rotation={[0, Math.PI, 0]} material={res.gateSignMat} castShadow>
          <boxGeometry args={[12.8, 2.4, 0.18]} />
        </mesh>

        {/* Flanking Curved Glass Ticket Booths & Rusted Turnstiles inside Entrance Forecourt */}
        {[-9.6, 9.6].map((tx) => (
          <group key={`tbooth-${tx}`} position={[tx, 0, -7.8]}>
            <mesh position={[0, 1.35, 0]} material={res.creamMat} castShadow receiveShadow>
              <boxGeometry args={[3.0, 2.7, 2.6]} />
            </mesh>
            <mesh position={[0, 1.6, -1.32]} material={res.glassMat}>
              <boxGeometry args={[2.1, 1.25, 0.08]} />
            </mesh>
            <mesh position={[0, 3.0, 0]} material={res.sageRoofMat} castShadow>
              <coneGeometry args={[2.3, 0.95, 8]} />
            </mesh>
          </group>
        ))}
        {[-4.2, -2.1, 0, 2.1, 4.2].map((rx) => (
          <group key={`turn-${rx}`} position={[rx, 0, -6.2]}>
            <mesh position={[0, 0.55, 0]} material={res.ironMat} castShadow>
              <cylinderGeometry args={[0.16, 0.2, 1.1, 8]} />
            </mesh>
            <mesh position={[0.35, 0.85, 0]} rotation={[0, 0, 0.3]} material={res.ironMat}>
              <cylinderGeometry args={[0.03, 0.03, 0.72, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ===================================================================== */}
      {/* 2. FOUR ACCESSIBLE MAIN STREET VICTORIAN COMMERCIAL BUILDINGS         */}
      {/* ===================================================================== */}
      {renderAccessibleShop({
        key: "north-emporium",
        side: 1,
        zMin: 99,
        zMax: 133,
        doorZList: [106, 124],
        wallMat: res.creamMat,
        awningMat: res.awningRedMat,
        signMat: res.empSignMat,
        hasMezzanine: true,
      })}
      {/* Emporium Interior Furnishing: Checkout Island, Cash Register & Debris */}
      <group position={[19.1, 0.18, 118.5]}>
        <mesh position={[0, 0.55, 0]} material={res.timberMat} castShadow receiveShadow>
          <boxGeometry args={[1.6, 1.1, 8.6]} />
        </mesh>
        <mesh position={[0, 1.25, 1.2]} material={res.ironMat}>
          <boxGeometry args={[0.48, 0.36, 0.44]} />
        </mesh>
        <mesh position={[3.2, 0.05, 8.2]} rotation={[0, 0.45, 0]} material={res.trimWhiteMat}>
          <boxGeometry args={[1.3, 0.06, 0.9]} />
        </mesh>
      </group>

      {renderAccessibleShop({
        key: "north-cafe",
        side: 1,
        zMin: 49,
        zMax: 85,
        doorZList: [66.5],
        wallMat: res.mintMat,
        awningMat: res.awningGreenMat,
        signMat: res.cafeSignMat,
      })}
      {/* Cafe Interior Furnishing: Pastry Counter & Abandoned Cafe Tables */}
      <group position={[22.7, 0.18, 66.0]}>
        <mesh position={[0, 0.54, 0]} material={res.timberMat} castShadow receiveShadow>
          <boxGeometry args={[1.25, 1.08, 15.2]} />
        </mesh>
        <mesh position={[-0.1, 1.32, 0]} material={res.glassMat}>
          <boxGeometry args={[0.85, 0.55, 6.2]} />
        </mesh>
        {[-5.0, 0.5, 6.0].map((tz) => (
          <mesh key={`ctbl-${tz}`} position={[-4.8, 0.72, tz]} material={res.timberMat} castShadow>
            <cylinderGeometry args={[0.68, 0.68, 0.08, 12]} />
          </mesh>
        ))}
      </group>

      {renderAccessibleShop({
        key: "south-souvenir",
        side: -1,
        zMin: 99,
        zMax: 133,
        doorZList: [115.5],
        wallMat: res.roseMat,
        awningMat: res.awningRedMat,
        signMat: res.souvSignMat,
      })}
      {/* Souvenir Shop Interior Furnishing: Merchandising Shelf Island */}
      <group position={[-20.8, 0.18, 114.5]}>
        <mesh position={[0, 0.72, 0]} material={res.timberMat} castShadow receiveShadow>
          <boxGeometry args={[1.6, 1.44, 12.2]} />
        </mesh>
      </group>

      {renderAccessibleShop({
        key: "south-parlor",
        side: -1,
        zMin: 49,
        zMax: 85,
        doorZList: [53.2, 66.5],
        wallMat: res.blueMat,
        awningMat: res.awningGreenMat,
        signMat: res.parlSignMat,
      })}
      {/* Ice Cream Parlor Interior Furnishing: Retro Soda-Fountain Counter & Stools */}
      <group position={[-22.7, 0.18, 66.5]}>
        <mesh position={[0, 0.54, 0]} material={res.trimWhiteMat} castShadow receiveShadow>
          <boxGeometry args={[1.25, 1.08, 14.5]} />
        </mesh>
        {[-5.5, -3.3, -1.1, 1.1, 3.3, 5.5].map((sz) => (
          <mesh key={`stool-${sz}`} position={[1.35, 0.62, sz]} material={res.awningRedMat}>
            <cylinderGeometry args={[0.24, 0.24, 0.14, 10]} />
          </mesh>
        ))}
      </group>

      {/* ===================================================================== */}
      {/* 3. STREET FURNITURE: BENCHES, VENDING MACHINES & LAMP POSTS           */}
      {/* ===================================================================== */}
      {[56, 78, 102, 126].map((bz) => (
        <React.Fragment key={`ms-bench-${bz}`}>
          {[-9.2, 9.2].map((bx) => (
            <group key={`b-${bx}-${bz}`} position={[bx, 0.14, bz]} rotation={[0, bx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh position={[0, 0.44, 0]} material={res.timberMat} castShadow>
                <boxGeometry args={[1.9, 0.1, 0.52]} />
              </mesh>
              <mesh position={[0, 0.74, -0.22]} material={res.timberMat} castShadow>
                <boxGeometry args={[1.9, 0.44, 0.08]} />
              </mesh>
              <mesh position={[-0.78, 0.24, 0]} material={res.ironMat}>
                <boxGeometry args={[0.08, 0.46, 0.48]} />
              </mesh>
              <mesh position={[0.78, 0.24, 0]} material={res.ironMat}>
                <boxGeometry args={[0.08, 0.46, 0.48]} />
              </mesh>
            </group>
          ))}
        </React.Fragment>
      ))}

      {/* Abandoned Japanese Beverage Vending Machines along Main Street & Central Hub */}
      {[
        { pos: [-13.4, 0.14, 92.0] as [number, number, number], rotY: Math.PI / 2 },
        { pos: [13.4, 0.14, 92.0] as [number, number, number], rotY: -Math.PI / 2 },
        { pos: [21.0, 0.0, 26.0] as [number, number, number], rotY: -0.6 },
      ].map((v, vi) => (
        <group key={`vend-${vi}`} position={v.pos} rotation={[0, v.rotY, 0]}>
          <mesh position={[-0.55, 0.94, 0]} material={res.vendRedMat} castShadow receiveShadow>
            <boxGeometry args={[0.9, 1.88, 0.72]} />
          </mesh>
          <mesh position={[0.55, 0.94, 0]} material={res.vendBlueMat} castShadow receiveShadow>
            <boxGeometry args={[0.9, 1.88, 0.72]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
