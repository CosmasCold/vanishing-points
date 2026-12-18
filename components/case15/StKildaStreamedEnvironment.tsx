"use client";

/**
 * St Kilda (case-15) streamed environment: exposed Atlantic twilight,
 * Village Bay and Hirta's cliff-bound coasts, the village street and cleit
 * fields, North Atlantic sea, and Soay/Boreray with their stacks as distant
 * silhouettes outside the playable perimeter.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import CoastalRain from "@/components/shared/CoastalRain";
import { registerTabletWeatherProvider } from "@/components/shared/survey/tablet/TabletGlassRain";
import { VILLAGE_PADS, groundHeight } from "./stKildaLayout";
import StKildaStreamedTerrain from "./StKildaStreamedTerrain";
import StKildaStreamedStructures from "./StKildaStructures";
import StKildaStreamedVegetation from "./StKildaStreamedVegetation";
import StKildaStreamedCleits from "./StKildaStreamedCleits";
import StKildaSeaWater, { sampleSurfaceWaveOffset } from "./StKildaSeaWater";

/** Prevailing storm wind (shared by rain, camera droplets and swell direction). */
const STORM_WIND: [number, number] = [-3.6, -1.6];
const STORM_GUST = 1.8;

function AtlanticTwilightRig() {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 30) * 30;
    const z = Math.round(camera.position.z / 30) * 30;
    if (!l.shadow.map || l.target.position.x !== x || l.target.position.z !== z) {
      l.position.set(x - 150, 62, z - 70);
      l.target.position.set(x, 0, z);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
  });
  return (
    <>
      <directionalLight
        name="stkilda-twilight-light"
        ref={light}
        args={["#7d9ec0", 0.55]}
        position={[-150, 62, -70]}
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
      <hemisphereLight args={["#2a3e52", "#0c1014", 0.32]} />
    </>
  );
}

function AtlanticTwilightSky() {
  return (
    <mesh renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[10000, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={{
          zenith: { value: new THREE.Color("#0f1822") },
          horizon: { value: new THREE.Color("#182636") },
          glowColor: { value: new THREE.Color("#121d29") },
        }}
        vertexShader={`varying float altitude;varying vec3 skyDir;void main(){altitude=normalize(position).y;skyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform vec3 zenith;uniform vec3 horizon;uniform vec3 glowColor;varying vec3 skyDir;void main(){vec3 dir=normalize(skyDir);float alt=clamp(dir.y,0.,1.);vec3 col=mix(horizon,zenith,pow(alt,.46));float west=pow(max(dot(dir,normalize(vec3(-.9,0.,-.2))),0.),3.2);col+=glowColor*west*pow(1.-alt,3.);gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}

/**
 * Irregular ridge silhouette for a distant landmass (case-10 pattern):
 * a jittered low-segment cone, flat-shaded.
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

function DistantStKildaLandmarks() {
  const geos = useMemo(
    () => ({
      soay: ridgeGeometry(520, 330, 12, 5),
      boreray: ridgeGeometry(720, 250, 11, 9),
      armin: ridgeGeometry(95, 190, 7, 13),
      lee: ridgeGeometry(78, 150, 8, 17),
      levenish: ridgeGeometry(62, 92, 7, 21),
    }),
    [],
  );
  return (
    <group name="stkilda-distant-scenery">
      {/* Soay across the western sea (342 m real, scaled). */}
      <mesh position={[-1950, 153, -520]} geometry={geos.soay}>
        <meshStandardMaterial color="#4f594e" roughness={0.97} flatShading />
      </mesh>
      {/* Boreray and its stacks to the north-east, beyond the playable bounds. */}
      <mesh position={[2650, 113, -1950]} geometry={geos.boreray}>
        <meshStandardMaterial color="#555e57" roughness={0.97} flatShading />
      </mesh>
      <mesh position={[2980, 83, -1780]} geometry={geos.armin}>
        <meshStandardMaterial color="#5d655c" roughness={0.97} flatShading />
      </mesh>
      <mesh position={[1980, 63, -1280]} geometry={geos.lee}>
        <meshStandardMaterial color="#596158" roughness={0.97} flatShading />
      </mesh>
      <mesh position={[2280, 34, -1520]} geometry={geos.levenish}>
        <meshStandardMaterial color="#525a52" roughness={0.97} flatShading />
      </mesh>
    </group>
  );
}





function padOutside(x: number, z: number, p: (typeof VILLAGE_PADS)[number]): number {
  return Math.hypot(
    Math.max(p.x - p.w / 2 - x, 0, x - (p.x + p.w / 2)),
    Math.max(p.z - p.d / 2 - z, 0, z - (p.z + p.d / 2)),
  );
}

/** True when the camera is indoors (inside a village pad under its roofline) or underwater. */
export function isStKildaCameraSheltered(pos: THREE.Vector3, time: number): boolean {
  if (pos.y < sampleSurfaceWaveOffset(pos.x, pos.z, time)) return true;
  for (const pad of VILLAGE_PADS) {
    if (padOutside(pos.x, pos.z, pad) < 0.25 && pos.y < pad.datum + 3.4 && pos.y > pad.datum - 1.2) {
      return true;
    }
  }
  return false;
}

/**
 * Storm systems that need the live camera: the two rain layers, with a
 * shared shelter test so rain stops indoors and underwater.
 */
function StKildaStormSystems() {
  const camera = useThree((s) => s.camera);
  const timeRef = useRef(0);
  useFrame(({ clock }) => {
    timeRef.current = clock.elapsedTime;
  });
  useEffect(() => {
    return registerTabletWeatherProvider("case-15", () => ({
      intensity: 1.0,
      windWorld: [STORM_WIND[0], 0, STORM_WIND[1]],
      isSheltered: isStKildaCameraSheltered(camera.position, timeRef.current),
    }));
  }, [camera]);
  const isSheltered = useMemo(
    () => () => isStKildaCameraSheltered(camera.position, timeRef.current),
    [camera],
  );
  return (
    <>
      <CoastalRain
        count={4200}
        areaSize={30}
        speed={1.35}
        opacity={0.325}
        wind={STORM_WIND}
        gustStrength={STORM_GUST}
        sizeVariation={0.9}
        lengthVariation={0.9}
        glintStrength={2.2}
        clearRain
        rainColor={[0.561, 0.643, 0.722]}
        interiorCheck={isSheltered}
        meshName="stkilda-rain-near"
      />
      <CoastalRain
        count={2600}
        areaSize={80}
        speed={1.15}
        opacity={0.195}
        wind={STORM_WIND}
        gustStrength={STORM_GUST}
        sizeVariation={0.8}
        lengthVariation={0.7}
        glintStrength={2.2}
        clearRain
        rainColor={[0.561, 0.643, 0.722]}
        interiorCheck={isSheltered}
        meshName="stkilda-rain-far"
      />
    </>
  );
}

export default function StKildaStreamedEnvironment({ world }: { world: WorldManager }) {
  return (
    <>
      <color attach="background" args={["#0f1822"]} />
      <fogExp2 attach="fog" args={["#121d29", 0.010]} />
      <Environment
        files="/objects/case01/EveningSkyHDRI045B_1K_HDR.exr"
        environmentIntensity={0.0035}
        environmentRotation={[0, 0.85, 0]}
      />
      <AtlanticTwilightRig />
      <AtlanticTwilightSky />
      <DistantStKildaLandmarks />
      <StKildaSeaWater />
      <StKildaStreamedTerrain world={world} />
      <StKildaStreamedStructures world={world} />
      <StKildaStreamedVegetation world={world} />
      <StKildaStreamedCleits world={world} />
      <StKildaStormSystems />
    </>
  );
}
