"use client";

/**
 * Gedi environment with streaming terrain, walls and vegetation.
 * Sky, fog and the twilight rig are mounted exactly as in the legacy
 * twin (GediEnvironment); only terrain tiles, wall sections, pads and
 * vegetation chunks are streamed.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import GediStreamedTerrain from "./GediStreamedTerrain";
import GediStreamedVegetation from "./GediStreamedVegetation";
import GediStreamedStructures from "./GediStreamedStructures";
import GediEvidenceMarkers from "./GediEvidenceMarkers";
import GediWellCoverAndSubterranean from "./GediWellCoverAndSubterranean";

// Deep-twilight rig (shared values with GediEnvironment).
function TwilightLight() {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 30) * 30,
      z = Math.round(camera.position.z / 30) * 30;
    if (l.target.position.x !== x || l.target.position.z !== z) {
      l.position.set(x - 140, 48, z - 70);
      l.target.position.set(x, 0, z);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  });
  return (
    <>
      <directionalLight
        name="gedi-twilight-light"
        ref={light}
        args={["#cbb59a", 1.05]}
        position={[-140, 48, -70]}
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
      <hemisphereLight args={["#4a5a44", "#332f28", 1.15]} />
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
          zenith: { value: new THREE.Color("#1d2833") },
          horizon: { value: new THREE.Color("#5d5a4c") },
          glowColor: { value: new THREE.Color("#7d6248") },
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

export default function GediStreamedEnvironment({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <>
      <color attach="background" args={["#232b30"]} />
      <fogExp2 attach="fog" args={["#474c42", 0.0011]} />
      <TwilightSky />
      <TwilightLight />
      <GediStreamedTerrain world={world} />
      <GediStreamedStructures world={world} />
      <GediStreamedVegetation world={world} />
      <GediEvidenceMarkers />
      <GediWellCoverAndSubterranean />
    </>
  );
}
