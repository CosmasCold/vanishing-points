"use client";

import * as THREE from "three";

let sharedLampCookieTexture: THREE.CanvasTexture | null = null;

/**
 * Returns a shared, low-cost procedural spotlight cookie texture (256x256)
 * inspired by antique 1940s pressed glass, lampshades, and dusty fixtures.
 *
 * Characteristics:
 * - Subtle concentric pressed-glass ripple rings
 * - Soft radial filament striation variation
 * - Very low contrast (0.82 to 1.0) to prevent distracting dark spots
 * - Soft Gaussian envelope for seamless penumbra blending
 * - Single shared GPU texture allocation across all archive fixtures
 */
export function getArchiveLampCookieTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (sharedLampCookieTexture) return sharedLampCookieTexture;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  const center = size / 2;
  const maxRadius = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - center;
      const dy = y - center;
      const r = Math.sqrt(dx * dx + dy * dy);
      const normR = r / maxRadius;

      if (normR >= 1.0) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 255;
        continue;
      }

      const angle = Math.atan2(dy, dx);

      // 1. Smooth circular falloff envelope
      const envelope = Math.pow(Math.cos(normR * Math.PI * 0.5), 1.4);

      // 2. Subtle pressed-glass concentric mold rings
      const rings = Math.sin(normR * 26.0) * 0.045 + Math.sin(normR * 52.0) * 0.025;

      // 3. Radial striations from antique bulb filament & pressed glass facets
      const striations = Math.sin(angle * 12.0 + normR * 4.0) * 0.035 +
                         Math.cos(angle * 24.0) * 0.02;

      // 4. Subtle dust / lens glass mottling
      const dust = (Math.sin(x * 12.5 + y * 7.8) * Math.cos(x * 3.4 - y * 14.2)) * 0.025;

      // Restrained contrast: base value between 0.85 and 1.0
      const pattern = 0.92 + rings + striations + dust;
      const finalIntensity = Math.min(1.0, Math.max(0.0, pattern * envelope));

      const val = Math.floor(finalIntensity * 255);
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  sharedLampCookieTexture = new THREE.CanvasTexture(canvas);
  sharedLampCookieTexture.wrapS = THREE.ClampToEdgeWrapping;
  sharedLampCookieTexture.wrapT = THREE.ClampToEdgeWrapping;
  sharedLampCookieTexture.magFilter = THREE.LinearFilter;
  sharedLampCookieTexture.minFilter = THREE.LinearMipmapLinearFilter;
  sharedLampCookieTexture.generateMipmaps = true;

  return sharedLampCookieTexture;
}

