"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { createExteriorFlashlightCookie, createPhotometricFlashlightCookie } from "@/lib/cinematics/flashlightBeamProfile";

export { createPhotometricFlashlightCookie, createExteriorFlashlightCookie, createArchivePocketFlashlightCookie } from "@/lib/cinematics/flashlightBeamProfile";

/**
 * Backward-compatible helper that delegates to the shared AAA photometric reflector cookie.
 */
export function createFlashlightCookieTexture(size: number = 512): THREE.CanvasTexture {
  return createExteriorFlashlightCookie(size);
}

export function useFlashlightCookieTexture(size: number = 512) {
  return useMemo(() => createFlashlightCookieTexture(size), [size]);
}

export default createFlashlightCookieTexture;
