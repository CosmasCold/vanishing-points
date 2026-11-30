import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const LAMP_ASSET_URL = "/objects/case01/victorian_street_lamp.glb";

const MOTH_VERTEX_SHADER = `
  uniform float uTime;
  attribute float aSeed;
  varying float vAlpha;

  void main() {
    float phase = aSeed * 2.39996;
    float t = uTime * 2.2 + aSeed * 1.5;
    // Lissajous 3D orbit around the warm lantern bulb
    float rx = 0.22 + 0.08 * sin(t * 1.7 + phase);
    float ry = 0.16 + 0.06 * cos(t * 2.3 + phase);
    float rz = 0.22 + 0.08 * cos(t * 1.9 + phase);
    vec3 orbitOffset = vec3(
      sin(uTime * 7.3 + aSeed) * rx,
      sin(t * 5.1 + phase * 1.4) * ry,
      cos(t * 6.7 + phase) * rz
    );
    // Micro flutter jitter
    orbitOffset += vec3(
      sin(t * 31.0 + phase),
      cos(t * 27.0 + phase),
      sin(t * 29.0)
    ) * 0.012;

    vec3 worldPos = position + vec3(0.0, 2.92, 0.0) + orbitOffset;
    vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
    gl_PointSize = clamp((22.0 / -mvPosition.z) * (0.8 + 0.4 * sin(t * 23.0)), 1.5, 8.0);
    gl_Position = projectionMatrix * mvPosition;
    // Fades out smoothly with distance
    vAlpha = smoothstep(22.0, 10.0, -mvPosition.z);
  }
`;

const MOTH_FRAGMENT_SHADER = `
  varying float vAlpha;

  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float distSq = dot(coord, coord);
    if (distSq > 0.25) discard;
    float mothShape = smoothstep(0.25, 0.04, distSq);
    gl_FragColor = vec4(vec3(0.96, 0.92, 0.76), mothShape * vAlpha * 0.82);
  }
`;

function LampMoths() {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const COUNT = 6;
    const positions = new Float32Array(COUNT * 3);
    const seeds = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3 + 0] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
      seeds[i] = i;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: MOTH_VERTEX_SHADER,
      fragmentShader: MOTH_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, material: mat };
  }, []);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  const pointsObject = useMemo(() => new THREE.Points(geometry, material), [geometry, material]);

  return <primitive object={pointsObject} ref={pointsRef} />;
}

// Verified against the supplied Sketchfab GLB. The source asset is authored
// at a very large unit scale, so this brings it to approximately 3.5 m tall.
const DEFAULT_SCALE = 0.0013;

type LampPosition = [number, number, number];

export interface StElmoRecurringVictorianLampProps {
  position?: LampPosition;
  rotationY?: number;
  scale?: number;
}

export default function StElmoRecurringVictorianLamp({
  position = [0, 0, 0],
  rotationY = 0,
  scale = DEFAULT_SCALE,
}: StElmoRecurringVictorianLampProps) {
  const { scene } = useGLTF(LAMP_ASSET_URL);

  // Clone the cached GLTF so each future case can place the canonical lamp
  // independently without duplicating the underlying GPU geometry/textures.
  const lampScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.userData.isSharedAsset = true;
    clone.userData.sharedAssetPath = LAMP_ASSET_URL;
    clone.traverse((node) => {
      node.userData.isSharedAsset = true;
      node.userData.sharedAssetPath = LAMP_ASSET_URL;
    });
    return clone;
  }, [scene]);

  useEffect(() => {
    if (scene) {
      scene.userData.isSharedAsset = true;
      scene.userData.sharedAssetPath = LAMP_ASSET_URL;
      scene.traverse((node) => {
        node.userData.isSharedAsset = true;
        node.userData.sharedAssetPath = LAMP_ASSET_URL;
      });
    }
  }, [scene]);

  // Normalize the supplied Sketchfab export to sit on the ground without
  // relying on Drei's Center helper. That avoids transform-order ambiguity
  // on a GLB whose original Y bounds run well below its origin.
  const localBounds = useMemo(() => {
    lampScene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(lampScene);
    return {
      minY: Number.isFinite(bounds.min.y) ? bounds.min.y : 0,
      centerX: Number.isFinite(bounds.getCenter(new THREE.Vector3()).x)
        ? bounds.getCenter(new THREE.Vector3()).x
        : 0,
      centerZ: Number.isFinite(bounds.getCenter(new THREE.Vector3()).z)
        ? bounds.getCenter(new THREE.Vector3()).z
        : 0,
    };
  }, [lampScene]);

  useEffect(() => {
    lampScene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const mat = object.material as THREE.MeshStandardMaterial | undefined;
      const matName = mat?.name || "";
      const nodeName = object.name.toLowerCase();

      // Transparent lantern glass:
      // Authoring in the original Sketchfab GLB specifies doubleSided: true with alphaMode: BLEND.
      // Front and back faces rendering simultaneously without depth write causes internal duplicate
      // overlapping planes. Furthermore, casting binary shadow maps from transparent glass produces
      // dark geometric occlusions on the wall and post.
      if (nodeName.includes("glass") || matName === "Material") {
        object.castShadow = false;
        object.receiveShadow = false;
        if (mat) {
          mat.side = THREE.FrontSide;
          mat.depthWrite = false;
          // Soft glass transmission tint: prevents the entire glass enclosure from blazing as an opaque emitter
          mat.emissiveIntensity = 0.20;
          mat.needsUpdate = true;
        }
      } else if (nodeName.includes("bulb") || matName === "Material_002") {
        // The warm lantern filament / bulb inside
        object.castShadow = false;
        object.receiveShadow = false;
        if (mat) {
          mat.side = THREE.FrontSide;
          mat.emissiveIntensity = 1.2;
          mat.needsUpdate = true;
        }
      } else {
        // Solid iron framework, post, and lantern cap
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, [lampScene]);

  return (
    <group
      name="recurring-victorian-street-lamp"
      position={position}
      rotation={[0, rotationY, 0]}
      userData={{ stElmoReusableAsset: "victorian-street-lamp" }}
    >
      <group
        position={[
          -localBounds.centerX * scale,
          -localBounds.minY * scale,
          -localBounds.centerZ * scale,
        ]}
        scale={scale}
      >
        <primitive object={lampScene} dispose={null} />
      </group>
      <LampMoths />
    </group>
  );
}

useGLTF.preload(LAMP_ASSET_URL);
