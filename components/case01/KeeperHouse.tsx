
"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

const KEEPER_HOUSE_PATH = "/objects/case01/OldHouse.glb";
const KEEPER_HOUSE_POSITION: [number, number, number] = [0, 0, -1];
const TARGET_WIDTH = 13.2;
const FOUNDATION_LIFT = 0.03;
const HOUSE_Y_OFFSET = FOUNDATION_LIFT + 8.9916;
const TERRAIN_CONTACT_Y = 9.02;

useGLTF.preload(KEEPER_HOUSE_PATH);

function installHouseWeatheringShader(
  material: THREE.MeshStandardMaterial
) {
  const previousCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    previousCompile.call(material, shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vHouseWorldPos;
varying vec3 vHouseWorldNorm;`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vHouseWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vHouseWorldNorm = normalize(mat3(modelMatrix) * normal);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vHouseWorldPos;
varying vec3 vHouseWorldNorm;

float stElmoPeelingMask = 0.0;
float stElmoMoldMask = 0.0;
float stElmoRainMask = 0.0;

float houseHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float houseNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = houseHash(i);
  float b = houseHash(i + vec2(1.0, 0.0));
  float c = houseHash(i + vec2(0.0, 1.0));
  float d = houseHash(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float houseFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;

  for (int i = 0; i < 5; i++) {
    v += a * houseNoise(p);
    p = p * 2.0 + vec2(17.3, 31.1);
    a *= 0.5;
  }

  return v;
}`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>

vec3 houseAbsN = abs(normalize(vHouseWorldNorm));

vec2 houseUv;
if (houseAbsN.y > 0.65) {
  houseUv = vHouseWorldPos.xz;
} else if (houseAbsN.z > houseAbsN.x) {
  houseUv = vHouseWorldPos.xy;
} else {
  houseUv = vHouseWorldPos.zy;
}

float houseY = vHouseWorldPos.y - ${TERRAIN_CONTACT_Y.toFixed(2)};

// Large damp areas blend with fine organic breakup.
float broadNoise = houseFbm(vHouseWorldPos.xz * 0.72);
float mediumNoise = houseFbm(houseUv * vec2(2.8, 4.5));
float fineNoise = houseFbm(houseUv * vec2(12.0, 17.0));
float microNoise = houseNoise(houseUv * vec2(37.0, 43.0));

// Irregular ground-contact mold. The varying upper edge prevents
// a continuous, perfectly horizontal black band.
float heightVariation =
  (broadNoise - 0.5) * 1.25 +
  (mediumNoise - 0.5) * 0.65;

float contactHeight = 0.72 + heightVariation;

float contactBand = 1.0 - smoothstep(
  contactHeight - 0.24,
  contactHeight + 0.42,
  houseY
);

float groundPattern =
  broadNoise * 0.34 +
  mediumNoise * 0.34 +
  fineNoise * 0.22 +
  microNoise * 0.10;

float groundGrowth = smoothstep(0.36, 0.63, groundPattern);

// Narrow upward incursions into the siding, broken by several
// scales of noise to avoid circular blobs and repeated streaks.
float filamentField = houseFbm(vec2(
  houseUv.x * 19.0 + mediumNoise * 2.8,
  houseUv.y * 2.0
));

float filaments = smoothstep(0.53, 0.75, filamentField);
filaments *= 1.0 - smoothstep(0.35, 3.1, houseY);
filaments *= smoothstep(-0.35, 0.12, houseY);

float groundMold = contactBand * groundGrowth;

groundMold = clamp(
  groundMold * 1.12 +
  filaments * 0.38 * contactBand,
  0.0,
  1.0
);

// Rainwater staining with warped, irregular vertical tracks.
float rainWarp = houseNoise(vec2(
  houseUv.x * 3.4 + broadNoise * 2.2,
  houseUv.y * 0.7
));

float rainField = houseFbm(vec2(
  houseUv.x * 7.5 + rainWarp * 1.6,
  houseUv.y * 1.05
));

float rainTracks = smoothstep(0.48, 0.78, rainField);
rainTracks *= 1.0 - smoothstep(0.2, 5.0, houseY);
rainTracks *= smoothstep(-0.45, 0.35, houseY);

float upperDamp = smoothstep(
  0.24,
  0.68,
  mediumNoise * 0.65 + broadNoise * 0.35
);

float wallStain = rainTracks *
  smoothstep(0.12, 0.58, upperDamp) *
  (0.45 + 0.55 * fineNoise);

// Additional dark growth above the foundation, distributed
// unevenly instead of tinting the entire wall.
float lowerDamp = 1.0 - smoothstep(0.25, 1.85, houseY);

float generalMold = smoothstep(
  0.53,
  0.81,
  mediumNoise * 0.58 + fineNoise * 0.27 + broadNoise * 0.15
) * lowerDamp;

// Extensive paint failure with a mixture of larger flakes and
// smaller worn edges. The original material maps remain underneath.
float peelNoise =
  houseFbm(houseUv * vec2(5.0, 8.0)) * 0.76 +
  houseNoise(houseUv * vec2(23.0, 29.0)) * 0.24;

float peelThreshold = mix(
  0.65,
  0.43,
  1.0 - smoothstep(-0.1, 3.6, houseY)
);

float peeling = smoothstep(
  peelThreshold - 0.075,
  peelThreshold + 0.075,
  peelNoise
);

float exposureWear = mix(
  0.55,
  0.98,
  1.0 - smoothstep(0.5, 4.2, houseY)
);

float verticalSurface =
  1.0 - smoothstep(0.55, 0.85, houseAbsN.y);

stElmoPeelingMask =
  peeling * exposureWear * verticalSurface * 0.90;

stElmoMoldMask = clamp(
  groundMold * 1.0 +
  generalMold * 0.42 +
  wallStain * 0.48,
  0.0,
  0.98
) * verticalSurface;

stElmoRainMask = wallStain * verticalSurface;

// Exposed, waterlogged timber. Its subtle color variation prevents
// the surface from looking like uniformly gray paint.
vec3 weatheredWood = vec3(0.135, 0.145, 0.132);

float exposedTimber = stElmoPeelingMask *
  (0.78 + 0.22 * fineNoise);

diffuseColor.rgb = mix(
  diffuseColor.rgb,
  weatheredWood,
  exposedTimber
);

// Almost-black charcoal mold with restrained olive undertones.
vec3 moldDeep = vec3(0.008, 0.010, 0.008);
vec3 moldSurface = vec3(0.040, 0.046, 0.030);

vec3 moldVariation = mix(
  moldDeep,
  moldSurface,
  smoothstep(0.28, 0.76, fineNoise)
);

diffuseColor.rgb = mix(
  diffuseColor.rgb,
  moldVariation,
  stElmoMoldMask * 0.97
);

// Rain staining darkens existing paint instead of drawing solid lines.
diffuseColor.rgb *= 1.0 - clamp(
  stElmoRainMask * 0.32,
  0.0,
  0.32
);
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>

// Dead, peeling paint and exposed timber remain very rough.
roughnessFactor = mix(
  roughnessFactor,
  0.96,
  stElmoPeelingMask * 0.92
);

// Damp mold is darker and slightly smoother, but not plastic-looking.
float dampness = clamp(stElmoMoldMask * 0.55, 0.0, 0.55);

roughnessFactor = mix(
  roughnessFactor,
  0.70,
  dampness
);

roughnessFactor = clamp(roughnessFactor, 0.12, 1.0);
`
    );
  };

  material.customProgramCacheKey = () =>
    "st-elmo-house-heavy-weathering-v10";

  material.needsUpdate = true;
}

export default function KeeperHouse() {
  const { scene } = useGLTF(KEEPER_HOUSE_PATH);

  const preparedScene = useMemo(() => {
    const clone = scene.clone(true);

    const unwanted: THREE.Object3D[] = [];

    clone.traverse((node) => {
      if (node instanceof THREE.Light || node instanceof THREE.Camera) {
        unwanted.push(node);
      }
    });

    unwanted.forEach((node) => node.parent?.remove(node));

    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.setScalar(1);
    clone.updateWorldMatrix(true, true);

    const sourceBounds = new THREE.Box3().setFromObject(clone, true);
    const sourceSize = sourceBounds.getSize(new THREE.Vector3());

    if (
      sourceSize.x <= 0 ||
      sourceSize.y <= 0 ||
      sourceSize.z <= 0
    ) {
      throw new Error(
        "St. Elmo Keeper's House GLB has invalid geometry bounds."
      );
    }

    const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());
    const scale = TARGET_WIDTH / sourceSize.x;

    clone.position.set(
      -sourceCenter.x,
      -sourceBounds.min.y,
      -sourceCenter.z
    );

    clone.scale.setScalar(scale);
    clone.updateWorldMatrix(true, true);

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;

      const meshName = (node.name || "").toLowerCase();

      const originalMaterials = Array.isArray(node.material)
        ? node.material
        : [node.material];

      const firstMaterialName = (
        originalMaterials[0]?.name || ""
      ).toLowerCase();

      const isTrimOrGlass =
        /glass|glazing|window|pane|door|metal|iron|brass|hinge|handle|knob|shelf|stair/.test(
          firstMaterialName
        );

      node.castShadow = !isTrimOrGlass;
      node.receiveShadow = true;
      node.userData.stElmoAssetKind = "house";
      node.userData.stElmoCollision = true;

      // Keep upper floors, attic, and roof from becoming walkable surfaces.
      const meshBounds = new THREE.Box3().setFromObject(node);

      const isGroundLevel =
        meshBounds.min.y <= 2.2 &&
        meshBounds.max.y <= 3.2;

      if (isGroundLevel) {
        node.userData.stElmoFloor = true;
        node.userData.stElmoColliderFloor = true;
      }

      const clonedMaterials = originalMaterials.map((originalMaterial) => {
        if (!originalMaterial) return originalMaterial;

        const mat = originalMaterial.clone();
        mat.side = THREE.DoubleSide;

        const materialName = (mat.name || "").toLowerCase();

        const isGlassPane =
          /glass|glazing|windowpane|window_pane|pane/.test(materialName);

        const isHardware =
          /metal|iron|brass|hinge|handle|hardware/.test(materialName);

        const isExcluded = isGlassPane || isHardware;

        if (isGlassPane) {
          if (mat.color) {
            mat.color.multiplyScalar(0.25);
          }

          mat.userData.stElmoExteriorWindowGlass = true;
          mat.userData.stElmoSkipGlobalWeathering = true;
          mat.userData.stElmoSkipGlobalWetPass = true;
        }

        if (
          mat instanceof THREE.MeshStandardMaterial &&
          !isExcluded
        ) {
          const combinedName = `${materialName} ${meshName}`;
          const isShingle = /shingle|roof/.test(combinedName);

          if (mat.color) {
            mat.color.multiplyScalar(isShingle ? 0.65 : 0.75);
          }

          installHouseWeatheringShader(mat);

          mat.userData.stElmoSkipGlobalWeathering = true;
          mat.userData.stElmoSkipGlobalWetPass = true;
        }

        mat.needsUpdate = true;
        return mat;
      });

      node.material = Array.isArray(node.material)
        ? clonedMaterials
        : clonedMaterials[0];
    });

    return clone;
  }, [scene]);

  return (
    <group
      name="st-elmo-keeper-house-exterior"
      position={[
        KEEPER_HOUSE_POSITION[0],
        HOUSE_Y_OFFSET,
        KEEPER_HOUSE_POSITION[2],
      ]}
      rotation={[0, 0, 0]}
    >
      <primitive
        name="st-elmo-keeper-house"
        object={preparedScene}
      />
    </group>
  );
}
