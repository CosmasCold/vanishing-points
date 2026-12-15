"use client";

/**
 * Villa Epecuén (case-11) — night sky from the shared sunflowers HDRIs.
 *
 * Reuses `/hdri/sunflowers_puresky_2k.hdr` (the same file Borovsko and Voron
 * grade) and tints it to a cold pre-dawn: the daylight and the sun are
 * compressed, the sky is pulled toward a blue night, and a faint warm glow is
 * kept low on the horizon to the west, over the lagoon.
 *
 * The tint is banded by sky height so the ground half of the panorama stays
 * darker than the sky, and the sun is scaled down rather than clipped, so no
 * hard white disc sits in the background.
 */

import { useEffect, useMemo } from "react";
import { Environment } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

const SUNFLOWERS_HDRI = "/hdri/sunflowers_puresky_2k.hdr";

export default function VillaEpecuenNightHdri() {
  const rawHdr = useLoader(HDRLoader, SUNFLOWERS_HDRI);

  const nightHdr = useMemo(() => {
    if (!rawHdr || !rawHdr.image || !rawHdr.image.data) return rawHdr;
    const width = rawHdr.image.width;
    const height = rawHdr.image.height;
    const srcData = rawHdr.image.data as Uint16Array;
    const data = new Uint16Array(srcData);

    for (let y = 0; y < height; y++) {
      const normY = y / height;
      const horizon = Math.exp(-Math.pow((normY - 0.47) / 0.12, 2));
      const zenith = Math.max(0, 1 - normY / 0.42);
      const ground = Math.max(0, (normY - 0.5) / 0.5);
      const rest = Math.max(0, 1 - horizon - zenith - ground);

      // Cold night radiance, banded by sky height.
      const tintR = 0.33 * horizon + 0.15 * zenith + 0.05 * ground + 0.26 * rest;
      const tintG = 0.4 * horizon + 0.21 * zenith + 0.058 * ground + 0.32 * rest;
      const tintB = 0.54 * horizon + 0.35 * zenith + 0.075 * ground + 0.47 * rest;

      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        let r = THREE.DataUtils.fromHalfFloat(data[idx]);
        let g = THREE.DataUtils.fromHalfFloat(data[idx + 1]);
        let b = THREE.DataUtils.fromHalfFloat(data[idx + 2]);

        // Flatten the midday sun so the background has no visible disc.
        const dx = Math.min(Math.abs(x - 1229), width - Math.abs(x - 1229)) / width;
        const dySun = (y - 267) / height;
        const distSun = Math.sqrt(dx * dx * 4 + dySun * dySun);
        if (distSun < 0.2) {
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (luma > 0.4) {
            const blend = Math.min(1, (0.2 - distSun) / 0.2);
            const factor = (0.4 / luma) * blend + (1 - blend);
            r *= factor;
            g *= factor;
            b *= factor;
          }
        }

        // Faint western glow low over the lagoon.
        const dyGlow = (y - 481) / height;
        const distGlow = Math.sqrt(dx * dx * 16 + dyGlow * dyGlow * 36);
        const glow = Math.exp(-distGlow * 5);

        data[idx] = THREE.DataUtils.toHalfFloat(r * tintR + glow * 0.09);
        data[idx + 1] = THREE.DataUtils.toHalfFloat(g * tintG + glow * 0.07);
        data[idx + 2] = THREE.DataUtils.toHalfFloat(b * tintB + glow * 0.045);
      }
    }

    const texture = new THREE.DataTexture(
      data,
      width,
      height,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.needsUpdate = true;
    return texture;
  }, [rawHdr]);

  const graded = nightHdr !== rawHdr;

  useEffect(() => {
    if (!graded) return;
    return () => (nightHdr as THREE.DataTexture).dispose();
  }, [graded, nightHdr]);

  return (
    <Environment
      map={nightHdr}
      background
      backgroundIntensity={0.44}
      backgroundBlurriness={0}
      // A small sky fill only: the pre-dawn mood still comes from the low
      // directional light and the flashlight.
      environmentIntensity={0.12}
      environmentRotation={[0, 2.724, 0]}
      backgroundRotation={[0, 2.724, 0]}
    />
  );
}
