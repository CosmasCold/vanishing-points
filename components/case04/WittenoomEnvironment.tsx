"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import WittenoomTerrain from "./WittenoomTerrain";
import WittenoomBlockout from "./WittenoomBlockout";
import WittenoomVegetation from "./WittenoomVegetation";
function Moonlight() {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 30) * 30,
      z = Math.round(camera.position.z / 30) * 30;
    if (l.target.position.x !== x || l.target.position.z !== z) {
      l.position.set(x - 110, 160, z - 95);
      l.target.position.set(x, 0, z);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  });
  return (
    <>
      <directionalLight
        ref={light}
        args={["#b8c5d0", 0.18]}
        position={[-110, 160, -95]}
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
      <hemisphereLight args={["#657180", "#30281e", 0.12]} />
    </>
  );
}
function NightSky() {
  return (
    <mesh renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[11000, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={{
          zenith: { value: new THREE.Color("#070b13") },
          horizon: { value: new THREE.Color("#171b20") },
        }}
        vertexShader={`varying float altitude;void main(){altitude=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform vec3 zenith;uniform vec3 horizon;varying float altitude;void main(){gl_FragColor=vec4(mix(horizon,zenith,pow(max(altitude,0.),.42)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}
export default function WittenoomEnvironment() {
  return (
    <>
      <color attach="background" args={["#070b13"]} />
      <fogExp2 attach="fog" args={["#11161b", 0.000065]} />
      <NightSky />
      <Moonlight />
      <WittenoomTerrain />
      <WittenoomBlockout />
      <WittenoomVegetation />
    </>
  );
}
