"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { getCameraViewDirection } from "./ArchitecturalKeystoneProjection";

/**
 * ============================================================================
 * NEAR-FIELD FLASHLIGHT TYNDALL MOTES (Stage 6)
 * ============================================================================
 * A single 64-point cloud that rides immediately in front of the lens. Points
 * are only visible inside the 3D flashlight cone (analytic Mie forward
 * scattering), with inverse-square near-bulb boost and soft bokeh discs.
 *
 * 64 points total. No lights, no shadows, no extra render passes.
 */

export type TyndallMotePreset = "st-elmo" | "bodie" | "borovsko";

interface PresetConfig {
  tint: string;
  /** Downward drift in metres/second (rain spray falls faster than dust). */
  fall: number;
  /** Lateral / curl drift multiplier. */
  swirl: number;
  /** Overall mote alpha. */
  density: number;
  size: number;
}

const PRESETS: Record<TyndallMotePreset, PresetConfig> = {
  "st-elmo": {
    // Cool silver-blue wind-driven micro-spray.
    tint: "#b8d0e8",
    fall: 0.34,
    swirl: 0.55,
    density: 0.9,
    size: 1.0,
  },
  bodie: {
    // Warm golden alkali dust motes, lazy Brownian drift.
    tint: "#d8c39e",
    fall: 0.05,
    swirl: 0.16,
    density: 0.78,
    size: 1.15,
  },
  borovsko: {
    // Cold teal-white reservoir vapour, slow thermal curl.
    tint: "#c2d8dc",
    fall: 0.09,
    swirl: 0.7,
    density: 0.95,
    size: 1.05,
  },
};

const MOTE_COUNT = 64;
const MOTES_BOX = { halfX: 2.0, halfY: 1.5, halfZ: 2.0 };

const vertexShader = `
uniform float uTime;
uniform vec3 uFlashlightPos;
uniform vec3 uFlashlightDir;
uniform float uFlashlightOn;
uniform float uFall;
uniform float uSwirl;
uniform float uSize;
uniform float uConeInner;
uniform float uConeOuter;

attribute float aSeed;

varying float vAlpha;

void main() {
  vec3 lp = position;
  float seed = aSeed;

  // Local wrap inside a 4.0 x 3.0 x 4.0 m volume immediately ahead of the lens.
  lp.y = mod(lp.y - uTime * uFall + 1.5, 3.0) - 1.5;
  lp.x = mod(lp.x + sin(uTime * 0.21 + seed * 6.2831853) * 0.22 * uSwirl + 2.0, 4.0) - 2.0;
  lp.z = clamp(lp.z + sin(uTime * 0.17 + seed * 12.5663706) * 0.12 * uSwirl, -3.95, -0.35);

  vec4 world = modelMatrix * vec4(lp, 1.0);
  vec3 toMote = world.xyz - uFlashlightPos;
  float dist = max(length(toMote), 0.001);
  vec3 dir = toMote / dist;

  float cosAngle = dot(dir, uFlashlightDir);
  float angle = acos(clamp(cosAngle, -1.0, 1.0));

  // Hard containment: nothing renders outside the beam.
  float cone = 1.0 - smoothstep(uConeInner, uConeOuter, angle);

  // Mie forward scattering + inverse-square near-bulb boost.
  float mie = pow(max(cosAngle, 0.0), 18.0) * 1.7 + 0.22;
  float inverseSquare = 1.0 / (1.0 + dist * dist * 0.85);
  float nearFade = smoothstep(0.25, 0.65, dist);
  float farFade = 1.0 - smoothstep(2.2, 4.0, dist);

  vAlpha = clamp(cone * mie * inverseSquare * nearFade * farFade * uFlashlightOn, 0.0, 1.0);

  gl_PointSize = clamp((uSize * 46.0) / dist, 1.5, 18.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = `
uniform vec3 uTint;
uniform float uDensity;

varying float vAlpha;

void main() {
  // Soft, slightly defocused circular bokeh disc.
  float radius = length(gl_PointCoord - vec2(0.5));
  float disc = smoothstep(0.0, 0.5, 0.5 - radius);
  float alpha = vAlpha * disc * uDensity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uTint, alpha * 0.55);
}
`;

export interface FlashlightTyndallMotesProps {
  preset: TyndallMotePreset;
  /** Override the preset density (0..1+). */
  density?: number;
  /** Override the preset tint. */
  tint?: string;
  /** Hide the field when the camera is below this world height (Borovsko water). */
  underwaterCutoffY?: number;
}

export default function FlashlightTyndallMotes({
  preset,
  density,
  tint,
  underwaterCutoffY,
}: FlashlightTyndallMotesProps) {
  const { camera, scene } = useThree();
  const pointsRef = useRef<THREE.Points>(null);
  const timeRef = useRef(0);
  const origin = useMemo(() => new THREE.Vector3(), []);
  const forward = useMemo(() => new THREE.Vector3(), []);
  const config = PRESETS[preset];

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(MOTE_COUNT * 3);
    const seeds = new Float32Array(MOTE_COUNT);
    for (let i = 0; i < MOTE_COUNT; i += 1) {
      positions[i * 3 + 0] = (Math.random() * 2 - 1) * MOTES_BOX.halfX;
      positions[i * 3 + 1] = (Math.random() * 2 - 1) * MOTES_BOX.halfY;
      positions[i * 3 + 2] = -0.35 - Math.random() * (MOTES_BOX.halfZ * 1.9);
      seeds[i] = Math.random();
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -2), 4.2);
    return geo;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFlashlightPos: { value: new THREE.Vector3() },
      uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
      uFlashlightOn: { value: 0 },
      uFall: { value: config.fall },
      uSwirl: { value: config.swirl },
      uSize: { value: config.size },
      // St. Elmo/Bodie use a 35 deg half-angle beam, Borovsko pi/6. The mote
      // volume stays strictly inside those cones.
      uConeInner: { value: 0.28 },
      uConeOuter: { value: 0.55 },
      uTint: { value: new THREE.Color(tint ?? config.tint) },
      uDensity: { value: density ?? config.density },
    }),
    // Preset props intentionally rebuild the uniform block on change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preset, tint, density],
  );

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  );

  useFrame((_state, delta) => {
    const points = pointsRef.current;
    if (!points) return;

    const frameDelta = Math.min(delta, 0.05);
    timeRef.current += frameDelta;
    uniforms.uTime.value = timeRef.current;

    const light = scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
    const flashlightOn = !!light && light.visible && light.intensity > 0;

    if (underwaterCutoffY !== undefined && camera.position.y < underwaterCutoffY) {
      points.visible = false;
      return;
    }

    points.visible = flashlightOn;
    uniforms.uFlashlightOn.value = flashlightOn ? 1 : 0;
    if (!flashlightOn) return;

    camera.getWorldPosition(origin);
    getCameraViewDirection(camera, forward);

    // Ride the volume just ahead of the lens, aligned with the view.
    points.position.copy(origin);
    points.quaternion.copy(camera.quaternion);

    light!.getWorldPosition(uniforms.uFlashlightPos.value);
    light!.target.getWorldPosition(uniforms.uFlashlightDir.value);
    uniforms.uFlashlightDir.value.sub(uniforms.uFlashlightPos.value).normalize();
    uniforms.uConeOuter.value = light!.angle;
    uniforms.uConeInner.value = light!.angle * (1 - light!.penumbra);
  });

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      castShadow={false}
      receiveShadow={false}
      renderOrder={4}
      userData={{ skipSurfaceCoupler: true }}
    />
  );
}
