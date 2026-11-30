"use client";

/**
 * Deprecated: BorovskoVignetteBlur was a legacy camera-edge darkening and blur pass.
 * Its uncorrected non-square UV distance calculation (length(uv * 2.0 - 1.0)) caused an oversized
 * elliptical darkening and blur artifact across the camera on widescreen displays.
 * Post-processing is now unified in SharedPostProcessing with the shared cinematic vignette.
 */
export default function BorovskoVignetteBlur() {
  return null;
}
