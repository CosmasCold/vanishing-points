import * as THREE from 'three';
import { useEffect, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { practicalOutput } from '@/lib/cinematics/physicalMotion';
import { archiveMaterialSource } from './ArchiveMaterialSource';

// Camera-balanced tungsten through aged amber glass. Preserve the old photopic
// output when changing chromaticity, rather than making the room brighter.
export const ARCHIVE_PENDANT_COLOR = '#ffddba';
export const ARCHIVE_PENDANT_OUTPUT_GAIN = 1.5;
export const ARCHIVE_PENDANT_EMITTER: [number, number, number] = [
  -0.000146673, -1.075794125, -0.001414608,
];
export function archiveLampIntensity(intensity: number, previous: string, next: string) {
  const luminance = (color: THREE.Color) => .2126 * color.r + .7152 * color.g + .0722 * color.b;
  return intensity * luminance(new THREE.Color(previous)) / luminance(new THREE.Color(next));
}

/** Clone only the animated emissive materials; textures and geometry stay shared.
 * Cleanup restores the template bindings, including during StrictMode replay. */
export function bindArchivePendantEmission(root: THREE.Object3D) {
  const bindings: { mesh: THREE.Mesh; original: THREE.Material | THREE.Material[] }[] = [];
  const owned = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const original = mesh.material;
    const replace = (material: THREE.Material) => {
      material = archiveMaterialSource(material);
      if (material.userData?.archiveFixtureFrame) return material;
      const opalGlobe = material.userData?.archiveOpalGlobe === true;
      const bulb = mesh.name === 'Object_4' && !opalGlobe;
      const sconce = material.userData.archivePracticalShade === true;
      const shade =
        material.name === 'CeilingLamp_BankersGreen_Shade' ||
        material.name === 'CeilingLamp_BrownGlass_Shade' ||
        opalGlobe ||
        sconce;
      if ((!bulb && !shade) || !(material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return material;
      let local = owned.get(material);
      if (!local) {
        const source = material as THREE.MeshStandardMaterial;
        // Runtime userData may hold shader graphs; avoid Material.clone's JSON copy.
        const copySource = Object.create(source); copySource.userData = {};
        local = new (source.constructor as new () => THREE.MeshStandardMaterial)().copy(copySource);
        local.onBeforeCompile = source.onBeforeCompile;
        local.customProgramCacheKey = source.customProgramCacheKey.bind(source);
        local.userData = { ...source.userData, archivePendantEmission: true };
        if (opalGlobe) {
          local.emissive.copy(source.emissive);
          local.emissiveIntensity = source.emissiveIntensity;
        } else {
          local.emissive.set(bulb || sconce ? '#ffe5c7' : '#ad764a');
          local.emissiveIntensity = sconce
            ? archiveLampIntensity(source.emissiveIntensity, '#ffffff', '#ffe5c7')
            : bulb ? 0.6 : 0;
          if (bulb) local.color.set('#fff0dd');
        }
        owned.set(material, local);
      }
      return local;
    };
    const next = Array.isArray(original) ? original.map(replace) : replace(original);
    if (Array.isArray(next) ? next.some((m,i) => m !== (original as THREE.Material[])[i]) : next !== original) {
      bindings.push({mesh,original}); mesh.material = next;
    }
  });
  const entries = [...owned.values()].map(material => ({material, base:material.emissiveIntensity}));
  return {
    update(output: number) { entries.forEach(({material,base}) => {material.emissiveIntensity = base * output;}); },
    dispose() { bindings.forEach(({mesh,original}) => {mesh.material=original;}); owned.forEach(m=>m.dispose()); owned.clear(); },
  };
}

/** Seeded contact faults, evaluated from absolute time rather than random values
 * per frame. Independent fixture phases give irregular, repeatable event times.
 * Smooth short dips approximate filament inertia, without high-frequency strobe. */
export function archivePendantOutput(time: number, phase: number, worn = false) {
  const output = 1 + (practicalOutput(time, phase) - 1) * .25;
  const hash = (value: number) => {
    const n = Math.sin(value * 127.1 + phase * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const window = Math.floor(time / 8);
  if (hash(window + 1.37) > (worn ? .65 : .28)) return output;
  const onset = .6 + hash(window + 5.19) * 6;
  const elapsed = time - window * 8 - onset;
  if (elapsed < -.16 || elapsed > .65) return output;
  const pulse = (center: number, width: number) => {
    const distance = Math.abs((elapsed - center) / width);
    return distance < 1 ? (1 - distance * distance) ** 2 : 0;
  };
  const width = .08 + hash(window + 9.73) * .05;
  const depth = (worn ? .18 : .10) + hash(window + 13.31) * (worn ? .24 : .14);
  const second = hash(window + 17.41) < .42
    ? .55 * pulse(.21 + hash(window + 23.17) * .07, width * .7) : 0;
  return Math.max(worn ? .52 : .68, output * (1 - depth * (pulse(0, width) + second)));
}

export function useArchivePendantResponse(
  lamp: THREE.Object3D,
  spot: RefObject<THREE.SpotLight | null>,
  spotIntensity: number, phase: number, worn = false,
  pairedSpot?: RefObject<THREE.SpotLight | null>,
) {
  const emission = useRef<ReturnType<typeof bindArchivePendantEmission> | null>(null);
  useEffect(() => {
    const binding = bindArchivePendantEmission(lamp); emission.current = binding;
    const lights = [spot.current, pairedSpot?.current].filter((light): light is THREE.SpotLight => !!light);
    const previous = lights.map(light => light.userData.archiveFixtureControlled);
    lights.forEach(light => {light.userData.archiveFixtureControlled = true;});
    return () => {
      emission.current = null; binding.dispose();
      lights.forEach((light,i) => {light.userData.archiveFixtureControlled = previous[i];});
    };
  }, [lamp, spot, pairedSpot]);
  useFrame(({clock}) => {
    const output = archivePendantOutput(clock.elapsedTime, phase, worn);
    if (spot.current) spot.current.intensity = spotIntensity * output;
    if (pairedSpot?.current) pairedSpot.current.intensity = spotIntensity * output;
    emission.current?.update(output);
  });
}
