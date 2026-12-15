"use client";

/**
 * Gedi terrain, legacy all-at-once path (?noStream fallback): the same
 * 512 m tiles + outer ring + street ribbons built directly from the
 * streaming builders.
 */

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { coralTexture, streetGeometry, terrainTileGeometry } from "./GediTerrainGeometry";
import { TILE_MAX, TILE_MIN, TILE_SIZE } from "./GediStreamingSections";

export default function GediTerrain() {
  const built = useMemo(() => {
    const tiles: THREE.BufferGeometry[] = [];
    for (let z0 = TILE_MIN; z0 < TILE_MAX; z0 += TILE_SIZE)
      for (let x0 = TILE_MIN; x0 < TILE_MAX; x0 += TILE_SIZE)
        tiles.push(terrainTileGeometry(x0, z0, TILE_SIZE, 64));
    return {
      tiles,
      outer: terrainTileGeometry(-8192, -8192, 16384, 256, true),
      streets: streetGeometry(),
      texture: coralTexture(),
    };
  }, []);
  useEffect(() => {
    return () => {
      for (const g of built.tiles) g.dispose();
      built.outer.dispose();
      built.streets.dispose();
      built.texture.dispose();
    };
  }, [built]);
  return (
    <group name="Gedi terrain · legacy">
      <mesh geometry={built.outer} receiveShadow>
        <meshStandardMaterial vertexColors map={built.texture} roughness={1} />
      </mesh>
      {built.tiles.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow>
          <meshStandardMaterial vertexColors map={built.texture} roughness={1} />
        </mesh>
      ))}
      <mesh geometry={built.streets} receiveShadow>
        <meshStandardMaterial
          color="#bfae8f"
          map={built.texture}
          roughness={1}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
}
