"use client";

import React, { useCallback } from "react";
import { useThree } from "@react-three/fiber";
import ColdBreath from "../shared/ColdBreath";
import { vallencourtIsExterior } from "./vallencourtLayout";

export default function VallencourtColdBreath() {
  const camera = useThree((s) => s.camera);
  const breathable = useCallback(
    () => vallencourtIsExterior(camera.position.x, camera.position.y - 1.65, camera.position.z),
    [camera],
  );

  return (
    <ColdBreath
      enabled={breathable}
      intensity={1.08}
      ambientColor={[0.13, 0.15, 0.17]}
    />
  );
}
