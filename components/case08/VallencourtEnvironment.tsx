"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { createVallencourtMaterials } from "./vallencourtMaterials";
import { computeVallencourtVisibility, type SectorVisibility } from "./vallencourtVisibility";
import VallencourtAtmosphere from "./VallencourtAtmosphere";
import VallencourtLighting from "./VallencourtLighting";
import VallencourtGrounds from "./VallencourtGrounds";
import VallencourtFlora from "./VallencourtFlora";
import VallencourtChateauShell from "./VallencourtChateauShell";
import VallencourtInteriors from "./VallencourtInteriors";
import VallencourtPropsAndAnchors from "./VallencourtPropsAndAnchors";
import type { VallencourtSecretId } from "./vallencourtLayout";

export interface VallencourtEnvironmentProps {
  openSecrets: ReadonlySet<VallencourtSecretId>;
  discoveredAnchors: ReadonlySet<string>;
  playerPoseRef: React.MutableRefObject<{ x: number; y: number; z: number; feetY: number; yaw: number }>;
}

export default function VallencourtEnvironment({
  openSecrets,
  discoveredAnchors,
  playerPoseRef,
}: VallencourtEnvironmentProps) {
  const materials = useMemo(() => createVallencourtMaterials(), []);
  const playerYRef = useRef(0);
  const [visibility, setVisibility] = useState<SectorVisibility>(() =>
    computeVallencourtVisibility(0, 0, 98),
  );
  const lastCheckRef = useRef(0);

  useEffect(() => {
    return () => materials.dispose();
  }, [materials]);

  useFrame(() => {
    const p = playerPoseRef.current;
    playerYRef.current = p.feetY;
    const now = performance.now();
    if (now - lastCheckRef.current < 180) return;
    lastCheckRef.current = now;

    const next = computeVallencourtVisibility(p.x, p.feetY, p.z);
    if ((Object.keys(next) as (keyof typeof next)[]).some((k) => next[k] !== visibility[k])) {
      setVisibility(next);
    }
  });

  return (
    <group name="vallencourt-environment">
      <VallencourtAtmosphere />
      <VallencourtLighting playerYRef={playerYRef} />

      {/* Solid architectural colliders root for Shared FlashlightRig obstacle pullback */}
      <group name="vallencourt-gameplay-colliders">
        <VallencourtGrounds materials={materials} openSecrets={openSecrets} visible={visibility.grounds} />
        <VallencourtChateauShell materials={materials} visible={visibility.exteriorShell} />
        <VallencourtInteriors materials={materials} openSecrets={openSecrets} visibility={visibility} />
      </group>

      <VallencourtFlora visible={visibility.grounds} />
      <VallencourtPropsAndAnchors
        visibility={visibility}
        openSecrets={openSecrets}
        discoveredAnchors={discoveredAnchors}
      />
    </group>
  );
}
