"use client";

import * as THREE from "three";

export interface BorovskoSharedUniforms {
  uCameraUnderwater: THREE.IUniform<number>;
  uCameraPosition: THREE.IUniform<THREE.Vector3>;
  uBridgeTime: THREE.IUniform<number>;
}

export const borovskoSharedUniforms: BorovskoSharedUniforms = {
  uCameraUnderwater: { value: 0 },
  uCameraPosition: { value: new THREE.Vector3() },
  uBridgeTime: { value: 0 },
};

const registeredShaders = new Set<{ uniforms: Record<string, THREE.IUniform> }>();

export function registerBorovskoShader(shader: { uniforms: Record<string, THREE.IUniform> }) {
  registeredShaders.add(shader);
  if (shader.uniforms) {
    if ("uCameraUnderwater" in shader.uniforms) {
      shader.uniforms.uCameraUnderwater = borovskoSharedUniforms.uCameraUnderwater;
    }
    if ("uCameraPosition" in shader.uniforms) {
      shader.uniforms.uCameraPosition = borovskoSharedUniforms.uCameraPosition;
    }
    if ("uBridgeTime" in shader.uniforms) {
      shader.uniforms.uBridgeTime = borovskoSharedUniforms.uBridgeTime;
    }
  }
}

export function unregisterBorovskoShader(shader: { uniforms: Record<string, THREE.IUniform> }) {
  registeredShaders.delete(shader);
}

export function updateBorovskoSharedUniforms(
  isUnderwater: boolean,
  cameraPosition: THREE.Vector3,
  time: number
) {
  borovskoSharedUniforms.uCameraUnderwater.value = isUnderwater ? 1 : 0;
  borovskoSharedUniforms.uCameraPosition.value.copy(cameraPosition);
  borovskoSharedUniforms.uBridgeTime.value = isUnderwater ? 0 : time;
}
