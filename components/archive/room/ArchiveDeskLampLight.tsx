"use client";

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { triggerShadowUpdate } from '@/hooks/useShadowOptimization';
import { ARCHIVE_PENDANT_COLOR, archivePendantOutput } from './ArchivePendantResponse';
import { useArchiveInteractionState } from '../subscenes/ArchiveInteractionState';

/** Locations measured against the fitted shipped assets, before parent rotation. */
export const CARREL_DESK_EMITTER: [number, number, number] = [0, .435, .07];
export const CARREL_DESK_TARGET: [number, number, number] = [0, 0, .07];
export const REPOSITORY_DESK_EMITTER: [number, number, number] = [.15, .56, -.035];
export const REPOSITORY_DESK_TARGET: [number, number, number] = [-.08, 0, .025];

/** The fitted GLB root may retain an authored translation. Anchor optics to the
 * actual fitted bounds without moving the approved model or its parent group. */
export function archiveDeskLampOptics(object: THREE.Object3D, emitter: [number,number,number], target: [number,number,number]) {
  object.updateWorldMatrix(true,true);
  const bounds = new THREE.Box3().setFromObject(object,true);
  const center = bounds.getCenter(new THREE.Vector3());
  const locate = (point: [number,number,number]): [number,number,number] =>
    [center.x + point[0], bounds.min.y + point[1], center.z + point[2]];
  return {emitter:locate(emitter),target:locate(target)};
}

export default function ArchiveDeskLampLight({
  on = false, eventName, emitter, targetPosition, intensity, phase = 0,
  angle = Math.PI / 3.4, penumbra = .72, shadowRadius = 1, spillIntensity = 0,
}: {
  on?: boolean;
  eventName: string;
  emitter: [number, number, number];
  targetPosition: [number, number, number];
  intensity: number;
  phase?: number;
  angle?: number;
  penumbra?: number;
  shadowRadius?: number;
  /** Small shade-aperture spill; shares the task light's switch/filament response. */
  spillIntensity?: number;
}) {
  const interactionState = useArchiveInteractionState();
  const effectiveOn = eventName === 'repository:toggle-desk-lamp' ? (interactionState?.repositoryLampOn.current ?? on) : on;
  const light = useRef<THREE.SpotLight>(null);
  const spill = useRef<THREE.PointLight>(null);
  const requested = useRef(effectiveOn), power = useRef(effectiveOn ? 1 : 0);
  const { gl } = useThree();
  const target = useMemo(() => {
    const object = new THREE.Object3D(); object.position.fromArray(targetPosition); return object;
  }, [targetPosition[0], targetPosition[1], targetPosition[2]]);
  useEffect(() => {
    requested.current = effectiveOn;
    if (light.current) {
      light.current.shadow.needsUpdate = true;
      triggerShadowUpdate(gl, light.current);
    }
  }, [effectiveOn, gl]);
  useEffect(() => {
    const toggle = (event: Event) => {
      const value = (event as CustomEvent<{on?: boolean}>).detail?.on;
      requested.current = typeof value === 'boolean' ? value : !requested.current;
      if (light.current) {
        light.current.shadow.needsUpdate = true;
        triggerShadowUpdate(gl, light.current);
      }
    };
    window.addEventListener(eventName, toggle);
    return () => window.removeEventListener(eventName, toggle);
  }, [eventName, gl]);
  useFrame(({clock}, delta) => {
    const spot = light.current; if (!spot) return;
    // Filament thermal response, independent of refresh rate. No mains-frequency
    // modulation that aliases against the display and looks like shimmer.
    const goal = requested.current ? 1 : 0;
    power.current += (goal - power.current) * (1 - Math.exp(-Math.min(delta, .1) * 30));
    if (Math.abs(power.current - goal) < .0001) power.current = goal;
    const output = power.current * archivePendantOutput(clock.elapsedTime, phase);
    spot.intensity = intensity * output;
    if (spill.current) spill.current.intensity = spillIntensity * output;
    spot.userData.lampOn = requested.current;
  });
  return <>
    <primitive object={target} />
    <spotLight ref={light} name={`${eventName}:task-light`} position={emitter}
      target={target} color={ARCHIVE_PENDANT_COLOR} intensity={effectiveOn ? intensity : 0}
      distance={2.9} decay={2} angle={angle} penumbra={penumbra}
      visible castShadow userData={{archiveDeskLamp: true}}
      shadow-autoUpdate={false}
      shadow-mapSize-width={1024} shadow-mapSize-height={1024}
      shadow-camera-near={.06} shadow-camera-far={2.9}
      shadow-radius={shadowRadius}
      shadow-normalBias={.003} shadow-bias={-.00005} />
    {spillIntensity > 0 && <pointLight ref={spill} name={`${eventName}:shade-spill`}
      position={[emitter[0], emitter[1] - .035, emitter[2]]}
      color={ARCHIVE_PENDANT_COLOR} intensity={effectiveOn ? spillIntensity : 0}
      distance={.85} decay={2} castShadow={false} />}
  </>;
}
