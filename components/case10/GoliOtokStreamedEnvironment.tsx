"use client";

/**
 * Goli Otok (case-10) streamed environment:
 * Austere Adriatic coastal twilight, pale karst terrain tiles, Tatinja Cove
 * harbour & road spine, sparse wind-pruned macchia, and distant Glavina /
 * Sveti Grgur silhouettes outside the playable perimeter.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import GoliOtokStreamedTerrain from "./GoliOtokStreamedTerrain";
import GoliOtokStreamedStructures from "./GoliOtokStreamedStructures";
import GoliOtokStreamedVegetation from "./GoliOtokStreamedVegetation";
import GoliOtokSeaWater from "./GoliOtokSeaWater";

function AustereTwilightRig() {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 30) * 30;
    const z = Math.round(camera.position.z / 30) * 30;
    if (!l.shadow.map || l.target.position.x !== x || l.target.position.z !== z) {
      l.position.set(x - 140, 58, z - 60);
      l.target.position.set(x, 0, z);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  });
  return (
    <>
      <directionalLight
        name="goli-twilight-light"
        ref={light}
        args={["#cfd6dc", 1.15]}
        position={[-140, 58, -60]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-camera-near={1}
        shadow-camera-far={450}
        shadow-normalBias={0.045}
        shadow-bias={-0.00015}
        onUpdate={(l) => {
          scene.add(l.target);
          l.shadow.autoUpdate = false;
          l.shadow.needsUpdate = true;
        }}
      />
      <hemisphereLight args={["#556673", "#32302b", 0.95]} />
    </>
  );
}

function AdriaticTwilightSky() {
  return (
    <mesh renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[10000, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={{
          zenith: { value: new THREE.Color("#162029") },
          horizon: { value: new THREE.Color("#444f57") },
          glowColor: { value: new THREE.Color("#736555") },
        }}
        vertexShader={`varying float altitude;varying vec3 skyDir;void main(){altitude=normalize(position).y;skyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform vec3 zenith;uniform vec3 horizon;uniform vec3 glowColor;varying float altitude;varying vec3 skyDir;void main(){vec3 d=normalize(skyDir);float alt=max(d.y,0.);vec3 col=mix(horizon,zenith,pow(alt,.46));float west=pow(max(dot(d,normalize(vec3(-.9,0.,-.2))),0.),3.2);col+=glowColor*west*pow(1.-alt,3.);gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}

/**
 * Irregular ridge silhouette for a distant landmass: a low-segment cone
 * whose ring vertices are displaced by a deterministic position hash,
 * so the horizon reads as karst massif rather than a primitive cone.
 * Duplicate vertices (non-indexed cones) share the hash of their
 * position and therefore stay welded.
 */
function ridgeGeometry(radius: number, height: number, segments: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, segments, 3);
  const pos = geo.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const atBase = Math.abs(v.y + height / 2) < 0.01;
    const atApex = Math.abs(v.y - height / 2) < 0.01;
    if (!atApex) {
      const key = `${v.x.toFixed(1)}:${v.y.toFixed(1)}:${v.z.toFixed(1)}:${seed}`;
      let h = 0;
      for (let c = 0; c < key.length; c++) h = (h * 31 + key.charCodeAt(c)) >>> 0;
      const jitter = ((h % 1000) / 1000 - 0.5) * 0.42;
      const radial = 1 + jitter * (atBase ? 0.6 : 1);
      v.x *= radial;
      v.z *= radial;
      if (!atBase) v.y += jitter * height * 0.06;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function DistantAdriaticLandmarks() {
  const { massif, ridge, grgur } = useMemo(
    () => ({
      massif: ridgeGeometry(420, 225, 11, 11),
      ridge: ridgeGeometry(340, 195, 10, 23),
      grgur: ridgeGeometry(360, 110, 12, 37),
    }),
    [],
  );
  return (
    <group name="goli-distant-scenery">
      {/* The sea itself is GoliOtokSeaWater (planar reflection/refraction);
          these are only the distant landmasses beyond the playable shore. */}

      {/* Distant ~200 m NE cliff massif & Glavina ridge (outside playable bounds) */}
      <mesh position={[980, 95, -420]} geometry={massif}>
        <meshStandardMaterial color="#7d786d" roughness={0.96} flatShading />
      </mesh>
      <mesh position={[920, 85, -140]} geometry={ridge}>
        <meshStandardMaterial color="#787368" roughness={0.96} flatShading />
      </mesh>

      {/* Distant neighbouring Sveti Grgur island across western channel (greener) */}
      <mesh position={[-980, 42, -210]} geometry={grgur}>
        <meshStandardMaterial color="#4c5a46" roughness={0.95} flatShading />
      </mesh>
    </group>
  );
}

function RestrainedInteriorBounceLights() {
  return (
    <group name="goli-p4-interior-bounce">
      {/* Subtle twilight sky-bounce inside deepest enclosed Phase 4 interiors */}
      <pointLight position={[112, 24.8, -48]} color="#9ca6ad" intensity={0.45} distance={11} decay={2} />
      <pointLight position={[268, 43.8, -62]} color="#9aa4ab" intensity={0.55} distance={14} decay={2} />
      <pointLight position={[244, 41.0, 62]} color="#a3abb0" intensity={0.65} distance={14} decay={2} />
      <pointLight position={[265, 41.0, 72]} color="#9ea5aa" intensity={0.55} distance={12} decay={2} />
    </group>
  );
}

export default function GoliOtokStreamedEnvironment({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <>
      <color attach="background" args={["#1c262e"]} />
      <fogExp2 attach="fog" args={["#3c464d", 0.0012]} />
      <AustereTwilightRig />
      <AdriaticTwilightSky />
      <DistantAdriaticLandmarks />
      <GoliOtokSeaWater />
      <RestrainedInteriorBounceLights />
      <GoliOtokStreamedTerrain world={world} />
      <GoliOtokStreamedStructures world={world} />
      <GoliOtokStreamedVegetation world={world} />
    </>
  );
}
