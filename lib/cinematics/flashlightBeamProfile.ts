"use client";

import * as THREE from "three";

export interface FlashlightPhotometricOptions {
  size?: number;
  hotspotRadius?: number;      // Fraction of radius for central core (0.15 - 0.25)
  hotspotPeak?: number;        // Hotspot relative brightness (0.95 - 1.0)
  spillLevel?: number;         // Peripheral spill brightness (0.15 - 0.28)
  spillRadius?: number;        // Outer spill extent (0.75 - 0.88)
  featherWidth?: number;       // Bezel cutoff softening
  asymmetryAmount?: number;    // Subtle filament offset (0.02 - 0.08)
  coreWarmth?: string;         // Hex or rgba for central core
  spillWarmth?: string;        // Hex or rgba for outer spill
  edgeColor?: string;          // Hex or rgba for penumbra border
}

/**
 * Creates a photometric flashlight beam cookie based on real reflector physics:
 * - Parabolic reflector core with smooth, non-flat Gaussian-like crest
 * - Wide peripheral spill simulating direct bulb emissions + outer reflector reflection
 * - Soft physical bezel feathering ensuring zero harsh circular boundary lines
 * - Subtle filament / reflector asymmetry for organic optical realism
 * - Fully color-managed (sRGB) with smooth bilinear filtering
 */
export function createPhotometricFlashlightCookie(
  options: FlashlightPhotometricOptions = {}
): THREE.CanvasTexture {
  const {
    size = 512,
    hotspotRadius = 0.22,
    hotspotPeak = 0.92,
    spillLevel = 0.24,
    spillRadius = 0.82,
    featherWidth = 0.16,
    asymmetryAmount = 0.035,
    coreWarmth = "rgba(255, 248, 238, 1.0)",
    spillWarmth = "rgba(242, 218, 182, 0.45)",
    edgeColor = "rgba(180, 140, 95, 0.08)",
  } = options;

  if (typeof document === "undefined") {
    // SSR fallback: empty 1x1 texture
    const emptyCanvas = { width: 1, height: 1 } as unknown as HTMLCanvasElement;
    return new THREE.CanvasTexture(emptyCanvas);
  }

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.485;

  // Clear background to pure black
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, size, size);

  // 1. Primary parabolic beam distribution: Hotspot -> Transition -> Wide Spill -> Bezel Cutoff
  const beamGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  // Hotspot center
  beamGrad.addColorStop(0.0, coreWarmth);
  beamGrad.addColorStop(hotspotRadius * 0.45, "rgba(255, 245, 230, 0.96)");
  beamGrad.addColorStop(hotspotRadius * 0.85, "rgba(252, 236, 212, 0.82)");
  beamGrad.addColorStop(hotspotRadius, "rgba(248, 226, 195, 0.65)");

  // Hotspot-to-spill transitional shoulder
  const shoulder = (hotspotRadius + spillRadius) * 0.5;
  beamGrad.addColorStop(hotspotRadius * 1.35, "rgba(245, 218, 180, 0.48)");
  beamGrad.addColorStop(shoulder, spillWarmth);
  beamGrad.addColorStop(spillRadius * 0.90, "rgba(225, 192, 148, 0.26)");
  beamGrad.addColorStop(spillRadius, "rgba(210, 172, 126, 0.18)");

  // Outer bezel feathering
  const featherStart = spillRadius;
  const featherEnd = Math.min(0.99, spillRadius + featherWidth);
  beamGrad.addColorStop(featherStart + (featherEnd - featherStart) * 0.5, edgeColor);
  beamGrad.addColorStop(featherEnd, "rgba(60, 40, 20, 0.015)");
  beamGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Subtle filament & reflector asymmetry (slight off-center secondary reflection)
  if (asymmetryAmount > 0.001) {
    const offsetX = maxR * asymmetryAmount * 1.8;
    const offsetY = -maxR * asymmetryAmount * 2.2;
    const lobeGrad = ctx.createRadialGradient(
      cx + offsetX,
      cy + offsetY,
      0,
      cx,
      cy,
      maxR * 0.75
    );
    lobeGrad.addColorStop(0.0, "rgba(255, 240, 215, 0.08)");
    lobeGrad.addColorStop(0.45, "rgba(235, 205, 165, 0.035)");
    lobeGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");

    ctx.fillStyle = lobeGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Clean radial vignette envelope to guarantee absolute black outside max radius
  const maskGrad = ctx.createRadialGradient(cx, cy, maxR * 0.88, cx, cy, maxR);
  maskGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.0)");
  maskGrad.addColorStop(1.0, "rgba(0, 0, 0, 1.0)");
  ctx.fillStyle = maskGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = "flashlight-photometric-cookie";
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Exterior handheld flashlight profile (St. Elmo, Bodie, Borovsko).
 * High-power halogen/incandescent torch:
 * - Broad parabolic beam (angle ~0.42 rad)
 * - Powerful, piercing hotspot with wide surrounding spill
 * - Effective range: 30-34m
 */
export function createExteriorFlashlightCookie(size = 512): THREE.CanvasTexture {
  return createPhotometricFlashlightCookie({
    size,
    hotspotRadius: 0.22,
    hotspotPeak: 1.0,
    spillLevel: 0.26,
    spillRadius: 0.84,
    featherWidth: 0.15,
    asymmetryAmount: 0.032,
    coreWarmth: "rgba(255, 248, 236, 0.98)",
    spillWarmth: "rgba(246, 218, 178, 0.42)",
    edgeColor: "rgba(175, 132, 85, 0.06)",
  });
}

/**
 * Greater Archive pocket flashlight profile.
 * Compact vintage pocket torch:
 * - Narrower beam angle (angle ~0.28 rad)
 * - Concentrated hotspot with intimate, soft, low-intensity spill
 * - Effective range: 8-10m
 * - Warmer incandescent amber color temperature
 */
export function createArchivePocketFlashlightCookie(size = 512): THREE.CanvasTexture {
  return createPhotometricFlashlightCookie({
    size,
    hotspotRadius: 0.26,
    hotspotPeak: 1.0,
    spillLevel: 0.28,
    spillRadius: 0.76,
    featherWidth: 0.16,
    asymmetryAmount: 0.0,
    coreWarmth: "rgba(255, 245, 230, 0.98)",
    spillWarmth: "rgba(240, 214, 172, 0.40)",
    edgeColor: "rgba(160, 118, 70, 0.04)",
  });
}
