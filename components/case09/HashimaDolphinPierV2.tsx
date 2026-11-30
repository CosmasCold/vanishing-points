import { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";

const PIER_MODEL_PATH = "/objects/hashima_dolphin_pier_v2.glb";

/**
 * Reconstructed Hashima Dolphin Pier (ドルフィン桟橋 · OSM 192465234).
 * Monolithic marine caisson, steel truss gangway bridge, 12 marine PBR materials,
 * rubber compression fenders, cast mooring bitts, and tidal passenger boarding stairs.
 *
 * Coordinates are authored in Hashima world space (X: 89.1-120.6, Y: -6.5-5.4, Z: 44.85-69.91).
 * Renders at scene origin with identity transform.
 */
export function HashimaDolphinPierV2() {
  const { scene } = useGLTF(PIER_MODEL_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.name = "hashima-dolphin-pier-v2-worldspace";
    clone.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.receiveShadow = true;
      // Disable shadow casting for fine mesh grating, stain decals, and thin rust edges
      child.castShadow = !/grating|hardware__rust_edges|wet_grime/.test(child.name);
      if (child.material) {
        const mat = child.material as THREE.MeshStandardMaterial;
        mat.roughness = Math.max(0.2, mat.roughness ?? 0.7);
        if (child.name.includes("wet_grime")) {
          mat.transparent = true;
          mat.opacity = 0.9;
          mat.depthWrite = false;
        }
      }
    });
    return clone;
  }, [scene]);

  return <primitive object={model} dispose={null} />;
}

useGLTF.preload(PIER_MODEL_PATH);
