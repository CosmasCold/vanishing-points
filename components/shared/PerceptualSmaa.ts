import type { EdgeDetectionMaterial } from "postprocessing";

/** SMAA's published color thresholds expect gamma-corrected contrast. The
 * composer keeps its tone-mapped image linear until final output, so encode
 * only edge-detection taps. Neighborhood blending remains in linear light.
 * https://github.com/iryoku/smaa/blob/master/SMAA.hlsl */
export function installPerceptualSmaa(material: EdgeDetectionMaterial) {
  const original = material.fragmentShader;
  if (original.includes('vec3 smaaPerceptualEdge(')) return () => {};
  const corrected = `
vec3 smaaPerceptualEdge(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
    step(vec3(0.0031308), c));
}
` + original.replace(/texture2D\(inputBuffer,\s*[^)]+\)\.rgb/g,
    tap => `smaaPerceptualEdge(${tap})`);
  material.fragmentShader = corrected;
  material.needsUpdate = true;
  return () => {
    if (material.fragmentShader === corrected) {
      material.fragmentShader = original;
      material.needsUpdate = true;
    }
  };
}
