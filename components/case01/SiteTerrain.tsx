 "use client";

import { useMemo } from "react";
import * as THREE from "three";
import {
  createCoastalGrassTexture,
  createBasaltCliffTexture,
  createWeatheredTimberTexture,
} from "@/lib/case01/textures";

/**
 * ST. ELMO TERRAIN BLOCKOUT
 *
 * Deliberately simple site-level terrain.
 *
 * Current pass:
 * - 360m x 480m physical ground blockout
 * - ocean on the north (+Z) side
 * - one readable cliff edge and timber safety rail
 * - gentle southern (-Z) slope with a trail
 *
 * IMPORTANT:
 * This component intentionally contains NO giant multi-tier cliff system,
 * sea stacks, headland walls, terrain discs, or lighthouse geometry.
 */
export default function SiteTerrain() {
  const materials = useMemo(() => {
    const grassTex = createCoastalGrassTexture();
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(36, 48);

    return {
      grass: new THREE.MeshStandardMaterial({
        map: grassTex,
        color: "#56634f",
        roughness: 0.96,
        metalness: 0,
      }),
      slope: new THREE.MeshStandardMaterial({
        map: grassTex,
        color: "#4c5848",
        roughness: 0.97,
        metalness: 0,
      }),
      soil: new THREE.MeshStandardMaterial({
        color: "#514334",
        roughness: 0.99,
        metalness: 0,
      }),
      cliff: new THREE.MeshStandardMaterial({
        map: createBasaltCliffTexture(),
        color: "#50534e",
        roughness: 0.94,
        metalness: 0.02,
      }),
      timber: new THREE.MeshStandardMaterial({
        map: createWeatheredTimberTexture(),
        color: "#73563a",
        roughness: 0.9,
        metalness: 0,
      }),
      water: new THREE.MeshStandardMaterial({
        color: "#29485a",
        roughness: 0.3,
        metalness: 0.15,
      }),
    };
  }, []);

  // The rail follows the ocean cliff within the camera's existing playable width.
  const railPosts = useMemo(() => {
    const posts: [number, number, number][] = [];
    for (let x = -30; x <= 30; x += 5) {
      posts.push([x, 0.62, 19.2]);
    }
    return posts;
  }, []);

  return (
    <group name="st-elmo-site-terrain-blockout">

      {/* ===================================================================== */}
      {/* 1. PRIMARY PHYSICAL GROUND                                            */}
      {/* ===================================================================== */}

      <mesh
        name="st-elmo-ground-360x480"
        position={[0, -0.02, -1]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[360, 480]} />
        <primitive object={materials.grass} attach="material" />
      </mesh>

      {/* ===================================================================== */}
      {/* 2. OCEAN-SIDE CLIFF                                                   */}
      {/* ===================================================================== */}
      {/*
        A low, deliberate cliff block rather than the previous giant stacked
        cliff system. The plateau remains walkable; the ocean is visibly below.
      */}

      <mesh
        name="st-elmo-ocean-cliff-face"
        position={[0, -3.0, 21.8]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[72, 6, 3.0]} />
        <primitive object={materials.cliff} attach="material" />
      </mesh>

      <mesh
        name="st-elmo-ocean-cliff-lip"
        position={[0, -0.38, 20.15]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[72, 0.7, 2.4]} />
        <primitive object={materials.cliff} attach="material" />
      </mesh>

      {/* Narrow shoreline shelf at the foot of the cliff. */}
      <mesh
        name="st-elmo-ocean-shore-shelf"
        position={[0, -6.15, 24.0]}
        receiveShadow
      >
        <boxGeometry args={[72, 0.5, 2.8]} />
        <primitive object={materials.soil} attach="material" />
      </mesh>

      {/* ===================================================================== */}
      {/* 3. WOODEN CLIFF RAIL                                                  */}
      {/* ===================================================================== */}

      <group name="st-elmo-ocean-cliff-rail">
        {railPosts.map(([x, y, z], index) => (
          <group key={`rail-post-${index}`} position={[x, y, z]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.16, 1.24, 0.16]} />
              <primitive object={materials.timber} attach="material" />
            </mesh>
          </group>
        ))}

        {railPosts.slice(0, -1).map(([x, y, z], index) => {
          const [nx, ny, nz] = railPosts[index + 1];
          const dx = nx - x;
          const dz = nz - z;
          const length = Math.hypot(dx, dz);

          return (
            <group
              key={`rail-span-${index}`}
              position={[(x + nx) / 2, y + 0.35, (z + nz) / 2]}
            >
              <mesh castShadow receiveShadow>
                <boxGeometry args={[length, 0.11, 0.12]} />
                <primitive object={materials.timber} attach="material" />
              </mesh>
              <mesh position={[0, -0.42, 0]} castShadow receiveShadow>
                <boxGeometry args={[length, 0.10, 0.11]} />
                <primitive object={materials.timber} attach="material" />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* ===================================================================== */}
      {/* 4. SOUTHERN GENTLE SLOPE                                             */}
      {/* ===================================================================== */}

      {/*
        The southern side drops only slightly. This is intentionally a broad,
        quiet transition, not another cliff.
      */}
      <mesh
        name="st-elmo-southern-gentle-slope"
        position={[0, -0.34, -32]}
        rotation={[-0.045, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[120, 55]} />
        <primitive object={materials.slope} attach="material" />
      </mesh>

      {/* ===================================================================== */}
      {/* 5. SOUTHERN TRAIL                                                    */}
      {/* ===================================================================== */}

      <mesh
        name="st-elmo-southern-trail"
        position={[0, -0.16, -32]}
        rotation={[-Math.PI / 2 - 0.045, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[4.2, 42]} />
        <primitive object={materials.soil} attach="material" />
      </mesh>

      {/* Small irregular shoulders where the trail meets the grass. */}
      <mesh
        name="st-elmo-trail-shoulder-west"
        position={[-2.45, -0.10, -32]}
        rotation={[-Math.PI / 2 - 0.045, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[0.65, 40]} />
        <primitive object={materials.soil} attach="material" />
      </mesh>

      <mesh
        name="st-elmo-trail-shoulder-east"
        position={[2.45, -0.10, -32]}
        rotation={[-Math.PI / 2 - 0.045, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[0.65, 40]} />
        <primitive object={materials.soil} attach="material" />
      </mesh>

      {/* ===================================================================== */}
      {/* 6. OCEAN                                                             */}
      {/* ===================================================================== */}

      <mesh
        name="st-elmo-pacific-ocean"
        position={[0, -6.45, 150]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[800, 700]} />
        <primitive object={materials.water} attach="material" />
      </mesh>

    </group>
  );
}
