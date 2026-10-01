"use client";

import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { useMemo } from "react";
import {
  evalTrailAt,
  stElmoTerrainHeight,
} from "./StElmoLocationTerrain";

const PINE_TREE_PATH =
  "/objects/case01/vegetation/pine_tree_low-poly.glb";

const MOSS_TEXTURE_PATH =
  "/objects/case01/vegetation/moss_trunk.png";

const TREE_SCALE_MIN = 0.02375;
const TREE_SCALE_MAX = 0.03375;

const PINE_TARGET_REMOVALS = [
  { x: 7.17, z: 5.46 },
  { x: 8.92, z: 4.73 },
];

const ROCK_PINE_POSITION = {
  x: 16.8,
  z: -37.78,
  radius: 3.5,
};

const LIGHTHOUSE_POSITION = {
  x: 13.1564,
  z: 3.8986,
  radius: 15.24,
};

const SHED_POSITION = {
  x: 30,
  z: -31,
  radius: 10,
};

type Placement = {
  x: number;
  z: number;
  scale: number;
  rotation: number;
  yOffset?: number;
};

type PineMossBounds = {
  minY: number;
  maxY: number;
  centerX: number;
  centerZ: number;
  trunkRadius: number;
};

function seededRandom(seed: number) {
  let s = seed >>> 0;

  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;

    return (s >>> 0) / 4294967296;
  };
}

function isValidLandPlacement(
  x: number,
  z: number,
): boolean {
  if (x < -58 || x > 58) return false;
  if (z < -130 || z > 16) return false;

  {
    const dx = x - ROCK_PINE_POSITION.x;
    const dz = z - ROCK_PINE_POSITION.z;

    if (
      dx * dx + dz * dz <
      ROCK_PINE_POSITION.radius *
        ROCK_PINE_POSITION.radius
    ) {
      return false;
    }
  }

  {
    const dx = x - LIGHTHOUSE_POSITION.x;
    const dz = z - LIGHTHOUSE_POSITION.z;

    if (
      dx * dx + dz * dz <
      LIGHTHOUSE_POSITION.radius *
        LIGHTHOUSE_POSITION.radius
    ) {
      return false;
    }
  }

  {
    const dx = x - SHED_POSITION.x;
    const dz = z - SHED_POSITION.z;

    if (
      dx * dx + dz * dz <
      SHED_POSITION.radius *
        SHED_POSITION.radius
    ) {
      return false;
    }
  }

  if (z >= -144 && z <= 6) {
    const trail = evalTrailAt(x, z);

    if (trail.inPath) return false;
  }

  return true;
}

function makePlacements(
  count: number,
  seed: number,
  scaleMin: number,
  scaleMax: number,
  yOffset = 0,
): Placement[] {
  const random = seededRandom(seed);
  const result: Placement[] = [];

  let attempts = 0;
  const maxAttempts = count * 80;

  while (
    result.length < count &&
    attempts < maxAttempts
  ) {
    attempts += 1;

    const x = THREE.MathUtils.lerp(
      -58,
      58,
      random(),
    );

    const z = THREE.MathUtils.lerp(
      -130,
      16,
      random(),
    );

    if (!isValidLandPlacement(x, z)) {
      continue;
    }

    const scaleRandom = Math.pow(
      random(),
      0.75,
    );

    result.push({
      x,
      z,
      scale: THREE.MathUtils.lerp(
        scaleMin,
        scaleMax,
        scaleRandom,
      ),
      rotation: random() * Math.PI * 2,
      yOffset,
    });
  }

  return result;
}

function removeNearestPines(
  placements: Placement[],
): Placement[] {
  const remaining = [...placements];

  for (const target of PINE_TARGET_REMOVALS) {
    if (remaining.length === 0) break;

    let nearestIndex = -1;
    let nearestDistanceSquared =
      Infinity;

    for (
      let i = 0;
      i < remaining.length;
      i += 1
    ) {
      const placement =
        remaining[i];

      const dx =
        placement.x - target.x;

      const dz =
        placement.z - target.z;

      const distanceSquared =
        dx * dx + dz * dz;

      if (
        distanceSquared <
        nearestDistanceSquared
      ) {
        nearestDistanceSquared =
          distanceSquared;

        nearestIndex = i;
      }
    }

    if (nearestIndex >= 0) {
      remaining.splice(
        nearestIndex,
        1,
      );
    }
  }

  return remaining;
}

function getSingleMaterial(
  material:
    | THREE.Material
    | THREE.Material[],
): THREE.Material | null {
  if (Array.isArray(material)) {
    return material[0] ?? null;
  }

  return material;
}

function bakeMeshWorldTransform(
  source: THREE.Mesh,
): THREE.BufferGeometry {
  const geometry =
    source.geometry.clone();

  geometry.applyMatrix4(
    source.matrixWorld,
  );

  return geometry;
}

function calculatePineMossBounds(
  geometry: THREE.BufferGeometry,
): PineMossBounds {
  geometry.computeBoundingBox();

  const box = geometry.boundingBox;

  if (!box) {
    return {
      minY: 0,
      maxY: 1,
      centerX: 0,
      centerZ: 0,
      trunkRadius: 0.1,
    };
  }

  const minY = box.min.y;
  const maxY = box.max.y;

  const centerX =
    (box.min.x + box.max.x) * 0.5;

  const centerZ =
    (box.min.z + box.max.z) * 0.5;

  const height =
    Math.max(
      maxY - minY,
      0.001,
    );

  const position =
    geometry.getAttribute(
      "position",
    );

  const lowerLimit =
    minY + height * 0.25;

  const radii: number[] = [];

  for (
    let i = 0;
    i < position.count;
    i += 1
  ) {
    const y =
      position.getY(i);

    if (y > lowerLimit) {
      continue;
    }

    const x =
      position.getX(i);

    const z =
      position.getZ(i);

    const dx =
      x - centerX;

    const dz =
      z - centerZ;

    radii.push(
      Math.sqrt(
        dx * dx + dz * dz,
      ),
    );
  }

  radii.sort(
    (a, b) => a - b,
  );

  let trunkRadius =
    radii.length > 0
      ? radii[
          Math.floor(
            radii.length * 0.7,
          )
        ]
      : Math.max(
          box.max.x - box.min.x,
          box.max.z - box.min.z,
        ) * 0.04;

  trunkRadius =
    Math.max(
      trunkRadius,
      height * 0.008,
    );

  trunkRadius =
    Math.min(
      trunkRadius,
      height * 0.055,
    );

  return {
    minY,
    maxY,
    centerX,
    centerZ,
    trunkRadius,
  };
}

function addPineMossShader(
  material: THREE.MeshStandardMaterial,
  mossTexture: THREE.Texture,
  mossBounds: PineMossBounds,
) {
  mossTexture.colorSpace =
    THREE.SRGBColorSpace;

  mossTexture.wrapS =
    THREE.RepeatWrapping;

  mossTexture.wrapT =
    THREE.RepeatWrapping;

  mossTexture.minFilter =
    THREE.LinearMipmapLinearFilter;

  mossTexture.magFilter =
    THREE.LinearFilter;

  mossTexture.needsUpdate = true;

  material.onBeforeCompile = (
    shader,
  ) => {
    shader.uniforms.mossTexture = {
      value: mossTexture,
    };

    shader.uniforms.mossMinY = {
      value: mossBounds.minY,
    };

    shader.uniforms.mossMaxY = {
      value: mossBounds.maxY,
    };

    shader.uniforms.mossCenterX = {
      value: mossBounds.centerX,
    };

    shader.uniforms.mossCenterZ = {
      value: mossBounds.centerZ,
    };

    shader.uniforms.mossTrunkRadius = {
      value: mossBounds.trunkRadius,
    };

    shader.vertexShader =
      shader.vertexShader.replace(
        "#include <common>",
        `
          #include <common>

          varying vec3 vMossLocalPosition;
        `,
      );

    shader.vertexShader =
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
          #include <begin_vertex>

          vMossLocalPosition =
            transformed;
        `,
      );

    shader.fragmentShader =
      shader.fragmentShader.replace(
        "#include <common>",
        `
          #include <common>

          uniform sampler2D mossTexture;

          uniform float mossMinY;
          uniform float mossMaxY;

          uniform float mossCenterX;
          uniform float mossCenterZ;

          uniform float mossTrunkRadius;

          varying vec3 vMossLocalPosition;
        `,
      );

    shader.fragmentShader =
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
          #include <color_fragment>

          {
            vec3 mossPosition =
              vMossLocalPosition;

            float mossHeight =
              max(
                mossMaxY - mossMinY,
                0.001
              );

            float mossHeight01 =
              clamp(
                (
                  mossPosition.y -
                  mossMinY
                ) / mossHeight,
                0.0,
                1.0
              );

            float verticalMask =
              1.0 -
              smoothstep(
                0.12,
                0.48,
                mossHeight01
              );

            float radialDistance =
              distance(
                mossPosition.xz,
                vec2(
                  mossCenterX,
                  mossCenterZ
                )
              );

            float trunkMask =
              1.0 -
              smoothstep(
                mossTrunkRadius * 0.55,
                mossTrunkRadius * 1.25,
                radialDistance
              );

            float angle =
              atan(
                mossPosition.z -
                  mossCenterZ,
                mossPosition.x -
                  mossCenterX
              );

            float mossU =
              angle /
                6.28318530718 +
              0.5;

            float mossV =
              mossHeight01 * 2.75;

            vec2 mossUV =
              vec2(
                mossU,
                mossV
              );

            vec3 mossSample =
              texture2D(
                mossTexture,
                mossUV
              ).rgb;

            float mossLuminance =
              dot(
                mossSample,
                vec3(
                  0.299,
                  0.587,
                  0.114
                )
              );

            float textureMask =
              smoothstep(
                0.28,
                0.60,
                mossLuminance
              );

            float mossAmount =
              verticalMask *
              trunkMask *
              textureMask *
              0.82;

            vec3 mossColor =
              mossSample *
              vec3(
                0.72,
                0.86,
                0.58
              );

            mossColor =
              clamp(
                mossColor,
                0.0,
                1.0
              );

            diffuseColor.rgb =
              mix(
                diffuseColor.rgb,
                mossColor,
                mossAmount
              );
          }
        `,
      );
  };

  material.customProgramCacheKey =
    () =>
      "st-elmo-pine-moss-v2";

  material.needsUpdate = true;
}

function createPineMaterial(
  source: THREE.Material,
  mossTexture: THREE.Texture,
  mossBounds: PineMossBounds,
): THREE.Material {
  const material =
    source.clone();

  if (
    material instanceof
    THREE.MeshStandardMaterial
  ) {
    material.metalness = 0;
    material.roughness = 0.95;

    material.side =
      THREE.DoubleSide;

    material.transparent = false;
    material.opacity = 1;

    material.alphaTest = 0.95;

    material.blending =
      THREE.NormalBlending;

    material.depthTest = true;
    material.depthWrite = true;

    material.shadowSide =
      THREE.DoubleSide;

    addPineMossShader(
      material,
      mossTexture,
      mossBounds,
    );

    material.needsUpdate = true;
  }

  return material;
}

function createRoseMaterial(
  source: THREE.Material,
): THREE.Material {
  const material =
    source.clone();

  if (
    material instanceof
    THREE.MeshStandardMaterial
  ) {
    material.metalness = 0;
    material.roughness = 0.94;

    material.side =
      THREE.DoubleSide;

    material.transparent = false;
    material.opacity = 1;

    material.alphaTest = 0.95;

    material.blending =
      THREE.NormalBlending;

    material.depthTest = true;
    material.depthWrite = true;

    material.shadowSide =
      THREE.DoubleSide;

    material.needsUpdate = true;
  }

  return material;
}

function createMapleMaterial(
  source: THREE.Material,
  isLeafMaterial: boolean,
): THREE.Material {
  const material = source.clone();

  if (
    material instanceof
    THREE.MeshStandardMaterial
  ) {
    material.metalness = 0;
    material.roughness = isLeafMaterial ? 0.94 : 0.98;
    material.side = THREE.DoubleSide;

    // The source maple texture is authored very brightly. St. Elmo is an
    // overcast coastal scene, so multiply the albedo down to a muted autumn
    // red/orange rather than letting the foliage read as neon foliage under
    // the flashlight. The texture itself is preserved.
    material.color.multiplyScalar(
      isLeafMaterial ? 0.10 : 0.42,
    );

    // The supplied foliage is masked alpha-card geometry. Keep it opaque to
    // the renderer except for the cutout, avoiding the glowing/fringed look
    // produced by translucent leaf materials.
    material.transparent = false;
    material.opacity = 1;
    material.alphaTest = isLeafMaterial ? 0.5 : 0;
    material.blending = THREE.NormalBlending;
    material.depthTest = true;
    material.depthWrite = true;
    material.shadowSide = THREE.DoubleSide;
    material.needsUpdate = true;
  }

  return material;
}


function buildPineTreePopulation(
  source: THREE.Object3D,
  placements: Placement[],
  mossTexture: THREE.Texture,
): THREE.Group {
  const group =
    new THREE.Group();
  group.name = "st-elmo-medium-tree-forest";

  source.updateMatrixWorld(true);

  const sourceMeshes: THREE.Mesh[] =
    [];

  source.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.geometry &&
      object.material
    ) {
      sourceMeshes.push(object);
    }
  });

  if (
    sourceMeshes.length === 0
  ) {
    return group;
  }

  const sourceMesh =
    sourceMeshes[0];

  const sourceMaterial =
    getSingleMaterial(
      sourceMesh.material,
    );

  if (!sourceMaterial) {
    return group;
  }

  const bakedGeometry =
    bakeMeshWorldTransform(
      sourceMesh,
    );

  const mossBounds =
    calculatePineMossBounds(
      bakedGeometry,
    );

  const material =
    createPineMaterial(
      sourceMaterial,
      mossTexture,
      mossBounds,
    );

  const CHUNK_SIZE = 40;
  const chunkMap = new Map<string, Placement[]>();
  for (const p of placements) {
    const cx = Math.floor(p.x / CHUNK_SIZE);
    const cz = Math.floor(p.z / CHUNK_SIZE);
    const key = `${cx}_${cz}`;
    let list = chunkMap.get(key);
    if (!list) {
      list = [];
      chunkMap.set(key, list);
    }
    list.push(p);
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);

  for (const [chunkKey, chunkPlacements] of chunkMap.entries()) {
    const mesh = new THREE.InstancedMesh(
      bakedGeometry,
      material,
      chunkPlacements.length,
    );
    mesh.name = `st-elmo-medium-tree-instances-c${chunkKey}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;

    for (let i = 0; i < chunkPlacements.length; i += 1) {
      const placement = chunkPlacements[i];
      const terrainY =
        stElmoTerrainHeight(
          placement.x,
          placement.z,
        ) -
        0.05 +
        (placement.yOffset ?? 0);

      position.set(
        placement.x,
        terrainY,
        placement.z,
      );

      quaternion.setFromAxisAngle(
        yAxis,
        placement.rotation,
      );

      scale.setScalar(
        placement.scale,
      );

      matrix.compose(
        position,
        quaternion,
        scale,
      );

      mesh.setMatrixAt(
        i,
        matrix,
      );
    }

    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  return group;
}

export default function StElmoMediumVegetation() {
  const pineTree =
    useGLTF(PINE_TREE_PATH);

  const mossTexture =
    useTexture(
      MOSS_TEXTURE_PATH,
    );

  const generatedTreePlacements =
    useMemo(
      () =>
        makePlacements(
          600,
          0x51e17a91,
          TREE_SCALE_MIN,
          TREE_SCALE_MAX,
          0,
        ),
      [],
    );

  const treePlacements =
    useMemo(
      () =>
        removeNearestPines(
          generatedTreePlacements,
        ),
      [generatedTreePlacements],
    );

  const vegetation =
    useMemo(() => {
      const group =
        new THREE.Group();

      group.add(
        buildPineTreePopulation(
          pineTree.scene,
          treePlacements,
          mossTexture,
        ),
      );

      return group;
    }, [
      pineTree.scene,
      treePlacements,
      mossTexture,
    ]);

  return (
    <primitive
      object={vegetation}
    />
  );
}

useGLTF.preload(
  PINE_TREE_PATH,
);


