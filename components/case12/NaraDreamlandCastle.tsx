"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  createRoofShingleTexture,
  createStoneAshlarTexture,
  createWeatheredPlasterTexture,
  createWeatheredTimberTexture,
} from "./naraMaterials";

/**
 * Georeferenced Dream Castle (夢のお城 / Nara Dreamland Sleeping Beauty Castle Replica)
 * Center: (0, 0, -50) facing +Z toward Central Hub & Main Street.
 * Historical 2013–2014 palette verified from Wikimedia Commons & Abandoned Kansai:
 *  - Lower dressed cream-grey stone ashlar bastions & arched bridges
 *  - Faded blush-ivory upper plaster walls with weathering streaks
 *  - Authentic faded slate-blue / violet-blue shingled steep conical spires with gold finials
 *  - Accessible Gothic vaulted central walkthrough tunnel -> Fantasyland Carousel
 *  - Accessible East Side Gallery & Interior Stone Staircase -> 2F Lookout Balcony (y = 4.60 m)!
 */
export function NaraDreamlandCastle() {
  const res = useMemo(() => {
    const stoneTex = createStoneAshlarTexture("#d2cbc0", "#656058", 4, 3);
    const plasterTex = createWeatheredPlasterTexture("#e2cfc4", "#5c534c", 314, 3, 2);
    const roofTex = createRoofShingleTexture("#445e7e", "#28394f", 5, 4);
    const woodTex = createWeatheredTimberTexture("#625242", 2, 2);

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.88, metalness: 0.04 });
    const plasterMat = new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.86, metalness: 0.04 });
    const roofBlueMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.72, metalness: 0.12 });
    const goldMat = new THREE.MeshStandardMaterial({ color: "#b79948", roughness: 0.44, metalness: 0.62 });
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
    const ironMat = new THREE.MeshStandardMaterial({ color: "#322d2a", roughness: 0.76, metalness: 0.58 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#2a3846",
      roughness: 0.22,
      metalness: 0.28,
      transparent: true,
      opacity: 0.62,
    });
    const bannerMat = new THREE.MeshStandardMaterial({ color: "#763640", roughness: 0.92, side: THREE.DoubleSide });

    return {
      stoneTex,
      plasterTex,
      roofTex,
      woodTex,
      stoneMat,
      plasterMat,
      roofBlueMat,
      goldMat,
      woodMat,
      ironMat,
      glassMat,
      bannerMat,
    };
  }, []);

  useEffect(
    () => () => {
      res.stoneTex.dispose();
      res.plasterTex.dispose();
      res.roofTex.dispose();
      res.woodTex.dispose();
      res.stoneMat.dispose();
      res.plasterMat.dispose();
      res.roofBlueMat.dispose();
      res.goldMat.dispose();
      res.woodMat.dispose();
      res.ironMat.dispose();
      res.glassMat.dispose();
      res.bannerMat.dispose();
    },
    [res],
  );

  // Reusable architectural spire turret with corbel ring, recessed lancet windows & finial
  const renderTurret = (
    key: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    shaftH: number,
    coneH: number,
    hasWindows = true,
  ) => (
    <group key={key} position={[x, y, z]}>
      {/* Lower Stone Plinth Ring */}
      <mesh position={[0, Math.min(2.2, shaftH * 0.28), 0]} material={res.stoneMat} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 1.04, radius * 1.12, Math.min(4.4, shaftH * 0.55), 16]} />
      </mesh>
      {/* Main Weathered Plaster Turret Shaft */}
      <mesh position={[0, shaftH * 0.5, 0]} material={res.plasterMat} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.04, shaftH, 16]} />
      </mesh>
      {/* Corbelled Stone Machicolation Cornice */}
      <mesh position={[0, shaftH + 0.3, 0]} material={res.stoneMat} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 1.16, radius * 0.98, 0.7, 16]} />
      </mesh>
      {/* Recessed Lancet Windows around upper turret shaft */}
      {hasWindows &&
        [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, wi) => (
          <group
            key={`${key}-w-${wi}`}
            position={[Math.sin(ang) * (radius + 0.04), shaftH * 0.68, Math.cos(ang) * (radius + 0.04)]}
            rotation={[0, ang, 0]}
          >
            <mesh material={res.stoneMat}>
              <boxGeometry args={[0.88, 1.85, 0.14]} />
            </mesh>
            <mesh position={[0, 0, 0.05]} material={res.glassMat}>
              <boxGeometry args={[0.62, 1.55, 0.08]} />
            </mesh>
          </group>
        ))}
      {/* Steep Slate-Blue / Violet-Blue Conical Shingled Roof */}
      <mesh position={[0, shaftH + 0.6 + coneH * 0.5, 0]} material={res.roofBlueMat} castShadow receiveShadow>
        <coneGeometry args={[radius * 1.18, coneH, 16]} />
      </mesh>
      {/* Weathered Gold Finial Spire */}
      <mesh position={[0, shaftH + 0.6 + coneH + 0.65, 0]} material={res.goldMat} castShadow>
        <cylinderGeometry args={[0.04, 0.09, 1.35, 8]} />
      </mesh>
      <mesh position={[0, shaftH + 0.6 + coneH + 1.4, 0]} material={res.goldMat}>
        <sphereGeometry args={[0.18, 8, 8]} />
      </mesh>
    </group>
  );

  return (
    <group position={[0, 0, -50]} name="nara-dreamland-castle">
      {/* ===================================================================== */}
      {/* 1. FRONT DRAWBRIDGE (z local = +13..+26 -> world -37..-24)            */}
      {/* ===================================================================== */}
      <group position={[0, 0, 19.2]} name="castle-front-drawbridge">
        {/* Stone Bridge Piers seated into moat floor */}
        {[-3.4, 3.4].map((px) => (
          <React.Fragment key={`bp-${px}`}>
            <mesh position={[px, -0.35, -3.0]} material={res.stoneMat} castShadow receiveShadow>
              <boxGeometry args={[1.0, 2.2, 1.4]} />
            </mesh>
            <mesh position={[px, -0.35, 3.0]} material={res.stoneMat} castShadow receiveShadow>
              <boxGeometry args={[1.0, 2.2, 1.4]} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Gently Sloped Timber Drawbridge Deck (0.55m at castle -> 0.02m at Hub) */}
        <mesh position={[0, 0.22, 0]} rotation={[0.04, 0, 0]} material={res.woodMat} receiveShadow castShadow>
          <boxGeometry args={[7.8, 0.24, 13.6]} />
        </mesh>
        {/* Stone Parapet Balustrades & Lamp Pedestals */}
        {[-3.95, 3.95].map((bx) => (
          <group key={`bal-${bx}`} position={[bx, 0.72, 0]}>
            <mesh rotation={[0.04, 0, 0]} material={res.stoneMat} castShadow receiveShadow>
              <boxGeometry args={[0.48, 0.92, 13.4]} />
            </mesh>
            <mesh position={[0, 0.35, 6.4]} material={res.stoneMat} castShadow>
              <boxGeometry args={[0.85, 1.45, 0.85]} />
            </mesh>
          </group>
        ))}
        {/* Diagonal Rusted Drawbridge Chains rising to Gatehouse */}
        {[-3.1, 3.1].map((cx) => (
          <mesh key={`chain-${cx}`} position={[cx, 3.1, -3.8]} rotation={[-0.65, 0, 0]} material={res.ironMat}>
            <cylinderGeometry args={[0.05, 0.05, 7.6, 6]} />
          </mesh>
        ))}
      </group>

      {/* Rear Fantasyland Stone Bridge (z local = -13..-24 -> world -63..-74) */}
      <group position={[0, 0, -18.5]} name="castle-rear-bridge">
        <mesh position={[0, 0.02, 0]} rotation={[-0.075, 0, 0]} material={res.stoneMat} receiveShadow castShadow>
          <boxGeometry args={[7.4, 0.3, 12.2]} />
        </mesh>
        {[-3.75, 3.75].map((bx) => (
          <mesh key={`rb-${bx}`} position={[bx, 0.55, 0]} rotation={[-0.075, 0, 0]} material={res.stoneMat} castShadow>
            <boxGeometry args={[0.45, 0.85, 12.0]} />
          </mesh>
        ))}
      </group>

      {/* ===================================================================== */}
      {/* 2. CASTLE COURTYARD FLOOR & ACCESSIBLE 1F/2F INTERIOR STRUCTURE       */}
      {/* ===================================================================== */}
      {/* 1F Flagstone Base Slab (y = 0.58m) */}
      <mesh position={[0, 0.12, 0]} material={res.stoneMat} receiveShadow>
        <boxGeometry args={[30.5, 0.92, 21.5]} />
      </mesh>

      {/* Front Gatehouse Wall (local z = +9.2, leaving x ∈ [-3.6, +3.6] WIDE OPEN!) */}
      <mesh position={[-9.2, 4.6, 9.2]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[11.2, 8.2, 2.2]} />
      </mesh>
      <mesh position={[9.2, 4.6, 9.2]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[11.2, 8.2, 2.2]} />
      </mesh>
      {/* Gatehouse Archway Header & Open 2F Overlook Parapet above Central Portal */}
      <mesh position={[0, 5.55, 9.2]} material={res.plasterMat} castShadow receiveShadow>
        <boxGeometry args={[7.8, 1.15, 2.2]} />
      </mesh>
      {/* Stone Gothic Arch Frame + Half-Lifted Rusted Iron Portcullis */}
      <mesh position={[-3.7, 2.9, 10.35]} material={res.stoneMat} castShadow>
        <boxGeometry args={[0.75, 5.2, 0.35]} />
      </mesh>
      <mesh position={[3.7, 2.9, 10.35]} material={res.stoneMat} castShadow>
        <boxGeometry args={[0.75, 5.2, 0.35]} />
      </mesh>
      <mesh position={[0, 5.25, 10.35]} material={res.stoneMat} castShadow>
        <boxGeometry args={[8.2, 0.55, 0.42]} />
      </mesh>
      {/* Rusted Portcullis Bars (lifted to y = 3.8..5.1 so player walks cleanly underneath!) */}
      {[-2.8, -1.8, -0.9, 0, 0.9, 1.8, 2.8].map((gx) => (
        <mesh key={`port-${gx}`} position={[gx, 4.45, 9.6]} material={res.ironMat}>
          <cylinderGeometry args={[0.055, 0.055, 1.35, 6]} />
        </mesh>
      ))}
      <mesh position={[0, 4.05, 9.6]} material={res.ironMat}>
        <boxGeometry args={[6.8, 0.12, 0.12]} />
      </mesh>
      {/* Royal Crest Medallion (flat-mounted vertically!) & Faded Hanging Banners on Front Facade */}
      <mesh position={[0, 5.65, 10.42]} rotation={[Math.PI / 2, 0, 0]} material={res.goldMat} castShadow>
        <cylinderGeometry args={[0.72, 0.72, 0.14, 14]} />
      </mesh>
      {[-5.6, 5.6].map((bx) => (
        <mesh key={`ban-${bx}`} position={[bx, 5.8, 10.38]} material={res.bannerMat}>
          <planeGeometry args={[1.2, 3.4]} />
        </mesh>
      ))}
      {/* Front Crenellated Battlement Parapet */}
      {[-12.5, -10.5, -8.5, -6.5, -4.5, 4.5, 6.5, 8.5, 10.5, 12.5].map((mx) => (
        <mesh key={`fm-${mx}`} position={[mx, 9.05, 10.1]} material={res.stoneMat} castShadow>
          <boxGeometry args={[1.1, 0.9, 0.48]} />
        </mesh>
      ))}

      {/* Rear Fantasyland Gatehouse Wall (local z = -9.2, open x ∈ [-3.6, +3.6]!) */}
      <mesh position={[-9.2, 4.6, -9.2]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[11.2, 8.2, 2.2]} />
      </mesh>
      <mesh position={[9.2, 4.6, -9.2]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[11.2, 8.2, 2.2]} />
      </mesh>
      <mesh position={[0, 7.1, -9.2]} material={res.plasterMat} castShadow receiveShadow>
        <boxGeometry args={[7.8, 3.6, 2.4]} />
      </mesh>

      {/* Outer West & East Curtain Walls with Recessed Gothic Windows */}
      <mesh position={[-14.6, 5.2, 0]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[1.6, 9.4, 20.4]} />
      </mesh>
      <mesh position={[14.6, 5.2, 0]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[1.6, 9.4, 20.4]} />
      </mesh>

      {/* Inner Central Walkthrough Vault Walls: BOTH West Pump Room & East Stair Hall have open archways at z ∈ [+2..+6]! */}
      <mesh position={[-4.15, 2.55, -3.2]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[0.85, 4.0, 10.2]} />
      </mesh>
      <mesh position={[4.15, 2.55, -3.2]} material={res.stoneMat} castShadow receiveShadow>
        <boxGeometry args={[0.85, 4.0, 10.2]} />
      </mesh>
      {/* Stone Ribbed Vault Arches overhead inside Walkthrough Passage */}
      {[-6.5, -2.2, 2.2, 6.5].map((rz) => (
        <mesh key={`rib-${rz}`} position={[0, 4.35, rz]} material={res.stoneMat}>
          <boxGeometry args={[8.2, 0.42, 0.55]} />
        </mesh>
      ))}

      {/* 2F Lookout Gallery Slab & Front Overlook Balcony (y = 4.60 m!) */}
      <mesh position={[0, 4.5, 0]} material={res.stoneMat} receiveShadow castShadow>
        <boxGeometry args={[28.0, 0.28, 17.6]} />
      </mesh>
      {/* Safety Stone Parapet along 2F Lookout Front & Rear Edges */}
      <mesh position={[0, 5.25, 8.6]} material={res.stoneMat} castShadow>
        <boxGeometry args={[18.8, 1.15, 0.45]} />
      </mesh>
      <mesh position={[0, 5.25, -8.6]} material={res.stoneMat} castShadow>
        <boxGeometry args={[18.8, 1.15, 0.45]} />
      </mesh>

      {/* Accessible Interior Stone Staircase in East Gallery (x ∈ [5.4, 9.2], z local +5.2 -> -5.2 climbs 0.58 -> 4.60m!) */}
      <group position={[7.3, 0, 0]} name="castle-interior-stair">
        {Array.from({ length: 18 }).map((_, si) => {
          const frac = (si + 0.5) / 18;
          const sz = 5.0 - frac * 10.0;
          const sy = 0.58 + frac * 4.02;
          return (
            <mesh key={`cst-${si}`} position={[0, sy - 0.14, sz]} material={res.stoneMat} receiveShadow castShadow>
              <boxGeometry args={[3.6, 0.28, 0.62]} />
            </mesh>
          );
        })}
        {/* Stair Solid Under-Support & Iron Handrail */}
        <mesh position={[0, 1.5, -1.6]} rotation={[0.38, 0, 0]} material={res.stoneMat}>
          <boxGeometry args={[3.5, 1.8, 10.2]} />
        </mesh>
        <mesh position={[-1.75, 3.35, 0]} rotation={[0.38, 0, 0]} material={res.ironMat}>
          <boxGeometry args={[0.08, 0.08, 10.8]} />
        </mesh>
      </group>

      {/* ===================================================================== */}
      {/* 3. UPPER GREAT KEEP & ICONIC ASYMMETRICAL SLEEPING BEAUTY SPIRES      */}
      {/*    Height ~25.5m — recognizable immediately from 2013 archival photos */}
      {/* ===================================================================== */}
      {/* Upper Keep Hall above 2F Gallery (raised on piers at y = 8.4..14.6 so 2F Gallery stays walkable!) */}
      <mesh position={[0, 11.4, -1.2]} material={res.plasterMat} castShadow receiveShadow>
        <boxGeometry args={[13.2, 6.2, 10.8]} />
      </mesh>
      {/* Steep Pitched Slate-Blue Main Keep Gable Roof */}
      <mesh position={[0, 15.8, 1.4]} rotation={[0.48, 0, 0]} material={res.roofBlueMat} castShadow receiveShadow>
        <boxGeometry args={[13.8, 0.35, 6.8]} />
      </mesh>
      <mesh position={[0, 15.8, -3.8]} rotation={[-0.48, 0, 0]} material={res.roofBlueMat} castShadow receiveShadow>
        <boxGeometry args={[13.8, 0.35, 6.8]} />
      </mesh>
      {/* Ornate Gold Roof Ridge Cresting */}
      <mesh position={[0, 17.45, -1.2]} material={res.goldMat}>
        <boxGeometry args={[13.6, 0.36, 0.24]} />
      </mesh>

      {/* Iconic Off-Center Tall Main Sleeping Beauty Spire (x = +1.8, z = -2.2, apex ~26.2m!) */}
      {renderTurret("spire-main", 1.8, 13.0, -2.2, 2.55, 5.2, 7.6, true)}
      {/* Asymmetric Secondary High Spire (x = -4.2, z = -3.8, apex ~22.8m) */}
      {renderTurret("spire-secondary", -4.2, 11.4, -3.8, 1.85, 4.6, 6.0, true)}

      {/* Four Corner Watchtowers Framing the Curtain Walls */}
      {renderTurret("tower-front-w", -13.2, 0.5, 9.0, 2.5, 11.5, 6.2, true)}
      {renderTurret("tower-front-e", 13.2, 0.5, 9.0, 2.5, 12.8, 6.6, true)}
      {renderTurret("tower-rear-w", -13.8, 0.5, -9.2, 2.8, 14.5, 7.2, true)}
      {renderTurret("tower-rear-e", 13.8, 0.5, -9.2, 2.6, 13.4, 6.6, true)}

      {/* Slim Flanking Needle Bartizans Framing the Front Entrance Arch */}
      {renderTurret("bartizan-fl", -5.2, 7.8, 9.6, 0.95, 3.6, 3.8, false)}
      {renderTurret("bartizan-fr", 5.2, 7.8, 9.6, 0.95, 4.2, 4.0, false)}
    </group>
  );
}
