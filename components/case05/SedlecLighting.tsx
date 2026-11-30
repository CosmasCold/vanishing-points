"use client";
import { useMemo } from "react";
import * as T from "three";
function WindowLight({
  position,
  target,
  intensity = 42,
  shadow = false,
}: {
  position: [number, number, number];
  target: [number, number, number];
  intensity?: number;
  shadow?: boolean;
}) {
  const [tx,ty,tz]=target;
  const object = useMemo(() => {
    const o = new T.Object3D();
    o.position.set(tx,ty,tz);
    return o;
  }, [tx,ty,tz]);
  return (
    <>
      <primitive object={object} />
      <spotLight
        position={position}
        target={object}
        color="#b9c3cd"
        intensity={intensity}
        distance={19}
        angle={0.92}
        penumbra={0.75}
        decay={2}
        castShadow={shadow}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.2}
        shadow-camera-far={19}
        shadow-normalBias={0.015}
        shadow-bias={-0.00005}
        shadow-autoUpdate={false}
        shadow-needsUpdate={true}
      />
    </>
  );
}
export function SedlecLighting() {
  const inspection = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('sedlecInspection');
  return (
    <>
      <color attach="background" args={[inspection ? '#9ab5cb' : '#080d13']} />
      <fogExp2 attach="fog" args={[inspection ? '#9ab5cb' : '#080d13', inspection ? 0.001 : 0.004]} />
      <hemisphereLight args={[inspection ? '#fff5df' : '#a8b4c1', '#3c352b', inspection ? 1.25 : 0.17]} />
      <directionalLight
        position={[-15, 30, 18]}
        intensity={inspection ? 2.6 : 0.26}
        color={inspection ? '#f6f4eb' : '#b7c2cf'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-far={85}
        shadow-normalBias={0.025}
        shadow-autoUpdate={false}
        shadow-needsUpdate={true}
      />
      <WindowLight
        position={[0, 3.8, -10.1]}
        target={[0, 1.2, 1.2]}
        intensity={7}
        shadow
      />
      <WindowLight
        position={[0, 3.8, 10.1]}
        target={[0, 1.2, -1.2]}
        intensity={3}
      />
      <WindowLight
        position={[10.5, 3.7, 0]}
        target={[3, 1.5, 0]}
        intensity={4}
      />
      <WindowLight
        position={[-19.4, 5, 0]}
        target={[-3.7, 0.6, 0]}
        intensity={5}
      />
      {/* Low-frequency reflected light from the nave/chancel windows. Local
          range preserves the night exterior and existing candle highlights. */}
      <pointLight position={[-1.35,10.5,0]} color='#c3c3b4' intensity={inspection?22:2.2} distance={13} decay={2}/>
      <pointLight position={[8.4,9.2,0]} color='#c7c4b7' intensity={inspection?12:1.1} distance={8} decay={2}/>
      {[-1.25, 1.25].flatMap((x) =>
        [-1.25, 1.25].map((z) => (
          <pointLight
            key={`${x}-${z}`}
            position={[x, 2.9, z]}
            color="#e6b16c"
            intensity={1.1}
            distance={5}
            decay={2}
          />
        )),
      )}
    </>
  );
}
