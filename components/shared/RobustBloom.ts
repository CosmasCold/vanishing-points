import type { BloomEffect } from "postprocessing";

/**
 * Sanitizes BloomEffect's luminance and downsampling passes to prevent NaN / Infinity
 * propagation ("bloom poisoning").
 *
 * In HDR rendering, a single sub-pixel specular highlight or division by zero can produce
 * a NaN or infinite radiance value. When postprocessing's MipmapBlurPass downsamples across
 * its 8-level MIP pyramid, a 13-tap filter quickly spreads that single NaN across the lower
 * mip levels until the entire mip buffer is infected with NaN. Upon upsampling back to level 0,
 * the entire bloom buffer becomes NaN, collapsing tone mapping and resulting in an intermittent
 * full-frame pitch black flash (the "flashing black square" glitch).
 *
 * This installer intercepts the luminance pass and downsampling shader to reject non-finite
 * and negative floats using IEEE 754 failure-on-comparison semantics.
 */
export function installRobustBloom(effect: BloomEffect): () => void {
  const lumMat = (effect as any).luminanceMaterial;
  const mipPass = (effect as any).mipmapBlurPass;

  const originalLumShader: string = lumMat?.fragmentShader || "";
  let originalDownShader: string = "";

  if (lumMat && !originalLumShader.includes("robustBloomLuminanceSanitize")) {
    const sanitizeSnippet = /* glsl */ `
vec4 robustBloomLuminanceSanitize(vec4 color) {
  if (!(color.r >= 0.0 && color.r <= 65504.0)) color.r = 0.0;
  if (!(color.g >= 0.0 && color.g <= 65504.0)) color.g = 0.0;
  if (!(color.b >= 0.0 && color.b <= 65504.0)) color.b = 0.0;
  if (!(color.a >= 0.0 && color.a <= 65504.0)) color.a = 1.0;
  return color;
}
`;
    lumMat.fragmentShader = sanitizeSnippet + originalLumShader.replace(
      /vec4\s+texel\s*=\s*texture2D\s*\(\s*inputBuffer\s*,\s*vUv\s*\)\s*;/g,
      "vec4 texel = robustBloomLuminanceSanitize(texture2D(inputBuffer, vUv));"
    );
    lumMat.needsUpdate = true;
  }

  const downMat = mipPass?.downsamplingMaterial;
  if (downMat) {
    originalDownShader = downMat.fragmentShader || "";
    if (!originalDownShader.includes("robustBloomDownsampleSanitize")) {
      const sanitizeSnippet = /* glsl */ `
vec4 robustBloomDownsampleSanitize(vec4 color) {
  if (!(color.r >= 0.0 && color.r <= 65504.0)) color.r = 0.0;
  if (!(color.g >= 0.0 && color.g <= 65504.0)) color.g = 0.0;
  if (!(color.b >= 0.0 && color.b <= 65504.0)) color.b = 0.0;
  return color;
}
`;
      downMat.fragmentShader = sanitizeSnippet + originalDownShader.replace(
        /texture2D\s*\(\s*inputBuffer\s*,\s*([^)]+)\s*\)/g,
        "robustBloomDownsampleSanitize(texture2D(inputBuffer, $1))"
      );
      downMat.needsUpdate = true;
    }
  }

  return () => {
    if (lumMat && originalLumShader) {
      lumMat.fragmentShader = originalLumShader;
      lumMat.needsUpdate = true;
    }
    if (downMat && originalDownShader) {
      downMat.fragmentShader = originalDownShader;
      downMat.needsUpdate = true;
    }
  };
}
