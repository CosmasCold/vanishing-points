"use client";

/**
 * Wittenoom environment with streaming terrain and vegetation.
 *
 * Sky, fog, twilight rig, buildings and signs are mounted exactly as before —
 * they are the critical core. Only the terrain tiles and vegetation chunks
 * are streamed. With `?streamAll` every section loads immediately, which
 * reproduces the original all-at-once scene for comparison.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import WittenoomBlockout from "./WittenoomBlockout";
import WittenoomStreamedTerrain from "./WittenoomStreamedTerrain";
import WittenoomStreamedVegetation from "./WittenoomStreamedVegetation";

// Phase 10.7 deep-twilight rig (shared values with WittenoomEnvironment):
// low warm residual light from the west-northwest, cool sky bounce,
// long architectural shadows.
function TwilightLight() {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 30) * 30,
      z = Math.round(camera.position.z / 30) * 30;
    if (l.target.position.x !== x || l.target.position.z !== z) {
      l.position.set(x - 150, 55, z - 60);
      l.target.position.set(x, 0, z);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  });
  return (
    <>
      <directionalLight
        name="ani-twilight-light"
        ref={light}
        args={["#d3ba9c", 1.25]}
        position={[-150, 55, -60]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={1}
        shadow-camera-far={400}
        shadow-normalBias={0.045}
        shadow-bias={-0.00015}
        onUpdate={(l) => {
          scene.add(l.target);
          l.shadow.autoUpdate = false;
        }}
      />
      <hemisphereLight args={["#55637a", "#3e3a32", 1.35]} />
    </>
  );
}

function TwilightSky() {
  return (
    <mesh renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[11000, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={{
          zenith: { value: new THREE.Color("#26303f") },
          horizon: { value: new THREE.Color("#6a6255") },
          glowColor: { value: new THREE.Color("#8a7057") },
        }}
        vertexShader={`varying float altitude;varying vec3 skyDir;void main(){altitude=normalize(position).y;skyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform vec3 zenith;uniform vec3 horizon;uniform vec3 glowColor;varying float altitude;varying vec3 skyDir;void main(){vec3 d=normalize(skyDir);float alt=max(d.y,0.);vec3 col=mix(horizon,zenith,pow(alt,.42));float west=pow(max(dot(d,normalize(vec3(-.85,0.,-.35))),0.),3.);col+=glowColor*west*pow(1.-alt,3.);gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}

export default function WittenoomStreamedEnvironment({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <>
      <color attach="background" args={["#222a36"]} />
      <fogExp2 attach="fog" args={["#4e4c47", 0.00032]} />
      <TwilightSky />
      <TwilightLight />
      <WittenoomStreamedTerrain world={world} />
      <WittenoomBlockout />
      <WittenoomStreamedVegetation world={world} />
    </>
  );
}
