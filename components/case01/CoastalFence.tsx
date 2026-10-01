import * as THREE from "three";
import { useFBX, useTexture, Clone } from "@react-three/drei";
import { useEffect, useMemo } from "react";

const FENCE_PATH = "/objects/case01/coastal_fence/cgtrader_optimized_fence.fbx";

const TEXTURES = {
  color: "/objects/case01/coastal_fence/textures/fence_color.png",
  normal: "/objects/case01/coastal_fence/textures/fence_normal.png",
  roughness: "/objects/case01/coastal_fence/textures/fence_roughness.png",
  metalness: "/objects/case01/coastal_fence/textures/fence_metalness.png",
};

useFBX.preload(FENCE_PATH);

type FenceProps = {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
};

/**
 * One coastal-fence section.
 *
 * The FBX geometry is kept intact. We only replace its material with a
 * lightweight 1K PBR material so the original 4K maps do not consume
 * unnecessary runtime memory.
 */
export function CoastalFenceSection({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  castShadow = true,
  receiveShadow = true,
}: FenceProps) {
  const source = useFBX(FENCE_PATH);
  const textures = useTexture(TEXTURES);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: textures.color,
      normalMap: textures.normal,
      roughnessMap: textures.roughness,
      metalnessMap: textures.metalness,
      metalness: 0,
      roughness: 0.82,
    });

    mat.name = "st-elmo-coastal-fence-1k";
    return mat;
  }, [textures]);

  const clone = useMemo(() => source.clone(true), [source]);

  useEffect(() => {
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      object.material = material;
      object.castShadow = castShadow;
      object.receiveShadow = receiveShadow;
    });
  }, [clone, material, castShadow, receiveShadow]);

  return (
    <primitive
      object={clone}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}

/**
 * Convenience wrapper for laying out multiple fence sections.
 * Positions/rotations are deliberately supplied by the scene so the fence
 * can follow the existing coastal terrain instead of imposing a new layout.
 */
export function CoastalFenceRun({
  sections,
  castShadow = true,
  receiveShadow = true,
}: {
  sections: Array<{
    position: [number, number, number];
    rotation?: [number, number, number];
    scale?: number | [number, number, number];
  }>;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  return (
    <group name="st-elmo-coastal-fence">
      {sections.map((section, index) => (
        <CoastalFenceSection
          key={`coastal-fence-${index}`}
          {...section}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      ))}
    </group>
  );
}
