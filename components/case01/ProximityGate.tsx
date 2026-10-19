"use client";

import { useState, useMemo, useRef, Suspense } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

interface ProximityGateProps {
  name?: string;
  position: [number, number, number] | { x: number; z: number };
  range?: number;
  hysteresis?: number;
  children: React.ReactNode;
}

/**
 * Proximity-based lazy loading gate for heavy subscenes and distant outbuildings.
 * Prevents mounting expensive 3D models and their associated texture sets until
 * the player physically approaches the target vicinity.
 */
export default function ProximityGate({
  name = "unnamed",
  position,
  range = 30,
  hysteresis = 8,
  children,
}: ProximityGateProps) {
  const { camera } = useThree();
  const posX = Array.isArray(position) ? position[0] : position.x;
  const posY = Array.isArray(position) ? position[1] : 0;
  const posZ = Array.isArray(position) ? position[2] : position.z;

  const target = useMemo(() => {
    return new THREE.Vector3(posX, posY, posZ);
  }, [posX, posY, posZ]);

  const [inRange, setInRange] = useState(false);
  const lastCheck = useRef(0);

  useFrame((state) => {
    const now = state.clock.getElapsedTime();
    if (now - lastCheck.current < 0.25) return;
    lastCheck.current = now;

    const dx = camera.position.x - target.x;
    const dz = camera.position.z - target.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    if (!inRange && dist <= range) {
      console.log(`[PROXIMITY GATE: MOUNT] ${name}`, { dist: dist.toFixed(1), range, camZ: camera.position.z.toFixed(1) });
      setInRange(true);
    } else if (inRange && dist > range + hysteresis) {
      console.log(`[PROXIMITY GATE: UNMOUNT] ${name}`, { dist: dist.toFixed(1), unmountDist: range + hysteresis });
      setInRange(false);
    }
  });

  if (!inRange) return null;

  return <Suspense fallback={null}>{children}</Suspense>;
}
