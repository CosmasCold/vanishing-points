"use client";

import React, { useEffect, useMemo } from "react";
import { Environment } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

const SUNFLOWERS_HDRI = "/hdri/sunflowers_puresky_2k.hdr";

export default function VoronNightHdri() {
  const source = useLoader(HDRLoader, SUNFLOWERS_HDRI);
  const nightHdri = useMemo(() => {
    const { width, height, data: pixels } = source.image;
    const data = new Uint16Array(pixels as Uint16Array);

    for (let i = 0; i < data.length; i += 4) {
      const r = THREE.DataUtils.fromHalfFloat(data[i]);
      const g = THREE.DataUtils.fromHalfFloat(data[i + 1]);
      const b = THREE.DataUtils.fromHalfFloat(data[i + 2]);
      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // Compress daylight and the sun while retaining faint nocturnal cloud detail.
      const exposure = 0.065 / (1 + 2.4 * luminance);
      data[i] = THREE.DataUtils.toHalfFloat(r * exposure * 0.55);
      data[i + 1] = THREE.DataUtils.toHalfFloat(g * exposure * 0.72);
      data[i + 2] = THREE.DataUtils.toHalfFloat(b * exposure);
    }

    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.needsUpdate = true;
    return texture;
  }, [source]);

  useEffect(() => () => nightHdri.dispose(), [nightHdri]);

  return (
    <Environment
      map={nightHdri}
      background
      backgroundIntensity={1}
      // Environment lighting is off: the sky is still drawn, but it no longer
      // fills the scene. Only the flashlight lights Voron.
      environmentIntensity={0}
      backgroundBlurriness={0}
      environmentRotation={[0, 2.724, 0]}
      backgroundRotation={[0, 2.724, 0]}
    />
  );
}
