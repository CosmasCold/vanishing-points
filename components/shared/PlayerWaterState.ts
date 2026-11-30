import * as THREE from "three";

export const playerWaterState = {
  position: new THREE.Vector3(),
  depth: 0,
  underwater: false,
  surfaceDistance: 0,
  submersionDepth: 0,
  underwaterBlend: 0,
  swimming: false,
  oxygen: 45,
  oxygenDuration: 45,
  drowning: false,
  drowningElapsed: 0,
  runoff: 0,
  submersionDuration: 0,
};
