import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Shared uniform representing the global wind time.
 * All shaders that need wind should reference this uniform.
 */
export const globalWindUniform = new THREE.Uniform(0);

/** Hook that updates the global wind uniform each frame. */
export function useGlobalWind(): void {
  useFrame((state) => {
    globalWindUniform.value = state.clock.getElapsedTime();
  });
}

