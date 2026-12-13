"use client";

/**
 * Streamed Borovsko terrain + vegetation (Phase 2).
 *
 * Terrain: one mesh per loaded tile section, built by the original grid
 * expressions (`makeValleyTerrainTileGeometry`) and textured by the
 * original `useValleyTerrainMaterial` — a single material instance shared
 * by every tile, exactly as the one-piece mesh had one material. Tiles
 * unmount and dispose on section unload.
 *
 * Vegetation: the seeded pools are built once (persistent CPU attribute
 * arrays, identical to the original component). One persistent
 * `FloraInstancedMesh` per pool renders only the 60 m cells owned by
 * currently loaded vegetation sections, so section transitions mount and
 * unmount cells without re-running placement and wind phases match the
 * unfiltered pools exactly. Tree colliders are registered once from the
 * full pools and never change — collision is independent of streaming.
 *
 * `SubmergedAbutmentFoundations` renders once, persistently, as in the
 * original. The group names `borovsko-valley-landscape` and
 * `borovsko-woodland-vegetation` are preserved so the precompile warmup's
 * readiness gates behave exactly as before.
 */

import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  FloraInstancedMesh,
  FLORA_MODELS,
  type FloraInstancedMeshProps,
} from "@/components/shared/FloraInstancedSystem";
import {
  makeValleyVegetationInstances,
  registerTreeCollidersExported,
  SubmergedAbutmentFoundations,
  useValleyTerrainMaterial,
} from "./BorovskoValleyTerrain";
import {
  activeVegetationCellKeys,
  borovskoTerrainTileRanges,
  borovskoTerrainSectionId,
  type BorovskoTerrainSectionData,
} from "./BorovskoStreamingData";
import type { BorovskoStreamingHandle } from "./BorovskoStreamingRuntime";

const TILE_RANGES = borovskoTerrainTileRanges();

function TerrainTile({
  world,
  name,
  material,
}: {
  world: WorldManager;
  name: string;
  material: THREE.Material;
}) {
  const content = useStreamingContent<BorovskoTerrainSectionData>(
    world,
    borovskoTerrainSectionId(name),
  );
  if (!content) return null;
  return (
    <mesh
      name={`borovsko-terrain-${name}`}
      geometry={content.data.geometry}
      material={material}
      receiveShadow
      castShadow={false}
    />
  );
}

interface VegetationPoolSpec {
  key: string;
  gltfPath: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export default function BorovskoStreamedTerrainVegetation({
  streaming,
}: {
  streaming: BorovskoStreamingHandle;
}) {
  const world = streaming.runtime.world;
  const terrainMaterial = useValleyTerrainMaterial();
  const vegetation = useMemo(() => makeValleyVegetationInstances(), []);

  // Tree colliders: registered once from the full (unsplit) pools, exactly
  // as the original component does; they stay for the whole session so
  // collision continuity never depends on visual streaming state.
  useEffect(() => {
    registerTreeCollidersExported(vegetation.norwayNear.matrices, 0.42);
    registerTreeCollidersExported(vegetation.norwayMid.matrices, 0.42);
    registerTreeCollidersExported(vegetation.pineNear.matrices, 0.42);
    registerTreeCollidersExported(vegetation.pineMid.matrices, 0.42);
    registerTreeCollidersExported(vegetation.elmNear.matrices, 0.30);
    registerTreeCollidersExported(vegetation.elmMid.matrices, 0.30);
  }, [vegetation]);

  // Visible flora cells follow the streaming snapshot. In `?streamAll`
  // mode every section is loaded and the filter is disabled (null).
  const [activeCellKeys, setActiveCellKeys] = useState<ReadonlySet<string> | null>(
    streaming.mode === "all" ? null : new Set<string>(),
  );
  useEffect(() => {
    if (streaming.mode === "all") {
      setActiveCellKeys(null);
      return;
    }
    let cancelled = false;
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      const next = activeVegetationCellKeys(world.getSnapshot());
      setActiveCellKeys((prev) => {
        if (prev && next && prev.size === next.size) {
          let same = true;
          for (const k of next) if (!prev.has(k)) { same = false; break; }
          if (same) return prev;
        }
        return next;
      });
      timer = window.setTimeout(tick, 300);
    };
    timer = window.setTimeout(tick, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [streaming, world]);

  const pools: Array<VegetationPoolSpec & FloraInstancedMeshProps> = [
    { key: "norwayNear", gltfPath: FLORA_MODELS.spruceNorway.high, matrices: vegetation.norwayNear.matrices, foliageTints: vegetation.norwayNear.tints, castShadow: true, receiveShadow: true },
    { key: "norwayMid", gltfPath: FLORA_MODELS.spruceNorway.mid, matrices: vegetation.norwayMid.matrices, foliageTints: vegetation.norwayMid.tints, castShadow: true, receiveShadow: true },
    { key: "pineNear", gltfPath: FLORA_MODELS.spruceBlack.high, matrices: vegetation.pineNear.matrices, foliageTints: vegetation.pineNear.tints, castShadow: true, receiveShadow: true },
    { key: "pineMid", gltfPath: FLORA_MODELS.spruceBlack.mid, matrices: vegetation.pineMid.matrices, foliageTints: vegetation.pineMid.tints, castShadow: true, receiveShadow: true },
    { key: "bushNear", gltfPath: FLORA_MODELS.bush.high, matrices: vegetation.bushNear, castShadow: true, receiveShadow: true },
    { key: "bushMid", gltfPath: FLORA_MODELS.bush.mid, matrices: vegetation.bushMid, castShadow: false, receiveShadow: true },
    { key: "elmNear", gltfPath: FLORA_MODELS.elm.high, matrices: vegetation.elmNear.matrices, foliageTints: vegetation.elmNear.tints, castShadow: true, receiveShadow: true },
    { key: "elmMid", gltfPath: FLORA_MODELS.elm.mid, matrices: vegetation.elmMid.matrices, foliageTints: vegetation.elmMid.tints, castShadow: true, receiveShadow: true },
  ];
  const farPools: Array<VegetationPoolSpec & FloraInstancedMeshProps> = [
    { key: "norwayFar", gltfPath: FLORA_MODELS.spruceNorway.far, matrices: vegetation.norwayFar.matrices, foliageTints: vegetation.norwayFar.tints, castShadow: false, receiveShadow: false },
    { key: "pineFar", gltfPath: FLORA_MODELS.spruceBlack.far, matrices: vegetation.pineFar.matrices, foliageTints: vegetation.pineFar.tints, castShadow: false, receiveShadow: false },
    { key: "bushFar", gltfPath: FLORA_MODELS.bush.far, matrices: vegetation.bushFar, castShadow: false, receiveShadow: false },
    { key: "elmFar", gltfPath: FLORA_MODELS.elm.far, matrices: vegetation.elmFar.matrices, foliageTints: vegetation.elmFar.tints, castShadow: false, receiveShadow: false },
  ];
  const grassPools: Array<VegetationPoolSpec & FloraInstancedMeshProps> = [
    { key: "grassNear", gltfPath: FLORA_MODELS.furGrass.high, matrices: vegetation.grassNear, castShadow: false, receiveShadow: true },
    { key: "grassMid", gltfPath: FLORA_MODELS.furGrass.mid, matrices: vegetation.grassMid, castShadow: false, receiveShadow: true },
    { key: "grassFar", gltfPath: FLORA_MODELS.furGrass.far, matrices: vegetation.grassFar, castShadow: false, receiveShadow: false },
  ];

  const renderPool = (pool: VegetationPoolSpec & FloraInstancedMeshProps) =>
    pool.matrices && pool.matrices.count > 0 ? (
      <FloraInstancedMesh
        key={pool.key}
        gltfPath={pool.gltfPath}
        matrices={pool.matrices}
        foliageTints={pool.foliageTints}
        castShadow={pool.castShadow}
        receiveShadow={pool.receiveShadow}
        activeChunkKeys={activeCellKeys}
      />
    ) : null;

  return (
    <group name="borovsko-valley-landscape">
      <group name="borovsko-streamed-terrain">
        {TILE_RANGES.map((tile) => (
          <TerrainTile
            key={tile.name}
            world={world}
            name={tile.name}
            material={terrainMaterial}
          />
        ))}
      </group>
      <SubmergedAbutmentFoundations />
      <group name="borovsko-woodland-vegetation">
        <Suspense fallback={null}>
          {pools.map(renderPool)}
          <group name="borovsko-far-vegetation">
            {farPools.map(renderPool)}
          </group>
          <group name="borovsko-grass-cover">
            {grassPools.map(renderPool)}
          </group>
        </Suspense>
      </group>
    </group>
  );
}
