'use client';

/**
 * Replacement Hizen Hashima lighthouse visual, plus historically characteristic
 * Fl W 3s optical source. GLB is already authored in HASHIMA WORLD COORDINATES.
 *
 * Install under the EXISTING Hashima scene R3F canvas: <HashimaLighthouseV3 />
 * Remove the previous lighthouse visual (including old beacon glow) at that site.
 * Do not position this at LIGHTHOUSE_BASE again: double translation is a bug.
 *
 * Does not change character climbing, terrain, or collision on its own.
 * Integrate accompanying plan/collision reference with the existing controller.
 */
import * as React from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { BEACON_WORLD, FLASH_PERIOD_SECONDS } from './hashimaLighthousePlan';

export function navigationFlashEnvelope(elapsedSeconds: number, period = FLASH_PERIOD_SECONDS): number {
  // Fl W 3s: ONE white pulse each cycle. The precisely published flash duration
  // could not be verified; the short 0.24 s optical pulse is an adjustable artistic
  // interpretation, not a claimed official duration.
  const p = ((elapsedSeconds % period) + period) % period;
  const rise = 0.028;
  const hold = 0.095;
  const tail = 0.245;
  if (p >= tail) return 0;
  if (p < rise) {
    const x = p / rise;
    return x * x * (3 - 2 * x);
  }
  if (p < hold) return 1;
  const x = (p - hold) / (tail - hold);
  return (1 - x) * (1 - x);
}

const glowVertexShader = `
  uniform float uViewportHeight;
  uniform float uPulse;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(0.01, -mv.z);
    gl_Position = projectionMatrix * mv;
    // Small and persistent across the island, but never enormous up close.
    gl_PointSize = clamp(uViewportHeight * 0.20 / d, 2.25, 16.0);
    // The actual GLB glass/emitter handles the close-range appearance.
    vAlpha = uPulse * smoothstep(3.0, 9.0, d);
  }
`;
const glowFragmentShader = `
  varying float vAlpha;
  void main() {
    vec2 xy = gl_PointCoord - vec2(0.5);
    float rr = dot(xy, xy);
    if (rr > 0.25) discard;
    float airy = exp(-17.5 * rr);
    float core = exp(-100.0 * rr);
    float a = vAlpha * (0.35 * airy + 0.65 * core);
    if (a < 0.002) discard;
    vec3 col = mix(vec3(0.91, 0.955, 1.0), vec3(1.0, 0.995, 0.97), core);
    gl_FragColor = vec4(col, a);
  }
`;

export type HashimaLighthouseV3Props = {
  assetUrl?: string;
  beaconEnabled?: boolean;
  /** The original period is 3 seconds. Keep default for 2013 historical setting. */
  flashPeriodSeconds?: number;
};

export function HashimaLighthouseV3({
  assetUrl = '/objects/hashima_lighthouse_v3.glb',
  beaconEnabled = true,
  flashPeriodSeconds = FLASH_PERIOD_SECONDS,
}: HashimaLighthouseV3Props) {
  const { scene } = useGLTF(assetUrl);
  // GLTF loader caches shared materials. Clone them so animating this beacon
  // cannot accidentally change other objects using the same source material.
  const model = React.useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.length > 1 ? mats.map(m => m.clone()) : mats[0].clone();
      o.castShadow = !o.name.includes('lens_glass') && !o.name.includes('beacon_emitter');
      o.receiveShadow = true;
    });
    return clone;
  }, [scene]);
  const emitters = React.useMemo(() => {
    const found: THREE.MeshStandardMaterial[] = [];
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
        if (mat.name === 'beacon_emitter' || o.name.includes('beacon_emitter')) {
          mat.emissive.setRGB(1, 0.985, 0.90);
          mat.emissiveIntensity = 0.0;
          // Avoid making the entire tower glow. Only the small emitter glows.
          mat.toneMapped = false;
          found.push(mat);
        }
      }
    });
    return found;
  }, [model]);

  const dotGeometry = React.useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([
      BEACON_WORLD.x, BEACON_WORLD.y, BEACON_WORLD.z,
    ], 3));
    geom.computeBoundingSphere();
    return geom;
  }, []);
  const dotMaterial = React.useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uViewportHeight: { value: 1080 }, uPulse: { value: 0 } },
    vertexShader: glowVertexShader,
    fragmentShader: glowFragmentShader,
    depthTest: true,       // geometry must occlude the light
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }), []);

  React.useEffect(() => () => {
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      // Clone-owned materials only. Cached GLB geometry/textures remain shared.
      for (const m of mats) m.dispose();
    });
    dotGeometry.dispose();
    dotMaterial.dispose();
  }, [model, dotGeometry, dotMaterial]);

  useFrame(({ clock, size, gl }) => {
    const pulse = beaconEnabled
      ? navigationFlashEnvelope(clock.getElapsedTime(), flashPeriodSeconds)
      : 0;
    if (typeof window !== "undefined") (window as any).__beaconPulse = pulse;
    for (const material of emitters) material.emissiveIntensity = 18.0 * pulse;
    dotMaterial.uniforms.uPulse.value = pulse;
    dotMaterial.uniforms.uViewportHeight.value = size.height * gl.getPixelRatio();
  });

  return (
    <group name="hashima-hizen-lighthouse-v3">
      <primitive object={model} />
      <points geometry={dotGeometry} material={dotMaterial} frustumCulled={false} />
    </group>
  );
}

useGLTF.preload('/objects/hashima_lighthouse_v3.glb');
export default HashimaLighthouseV3;
