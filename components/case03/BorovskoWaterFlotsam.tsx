"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { WATER_LEVEL, sampleSurfaceWaveOffset } from "./BorovskoReservoirWater";
import { playerWaterState } from "@/components/shared/PlayerWaterState";

interface FlotsamParticle {
  baseX: number;
  baseZ: number;
  driftSpeedZ: number;
  swayAmpX: number;
  swayFreq: number;
  phase: number;
  rotY: number;
  rotSpeed: number;
  tiltX: number;
  tiltZ: number;
  scale: THREE.Vector3;
}

// Build a curled, tapered organic leaf mesh (not a flat rectangle)
function createCurledLeafGeometry(): THREE.BufferGeometry {
  const segX = 4;
  const segY = 7;
  const geo = new THREE.PlaneGeometry(0.11, 0.24, segX, segY);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const normY = (y + 0.12) / 0.24; // 0 at stem, 1 at tip

    // Taper width into a natural pointed willow/alder leaf profile
    const profile = Math.sin(Math.pow(normY, 0.75) * Math.PI);
    const curvedX = x * (0.18 + 0.82 * profile);

    // Curl edges upward slightly + arch along midrib so it cups the water meniscus
    const edgeCurl = (curvedX * curvedX) * 1.8;
    const lengthArch = Math.sin(normY * Math.PI) * -0.008 + Math.pow(normY, 2.2) * 0.012;

    pos.setXYZ(i, curvedX, edgeCurl + lengthArch, y);
  }

  geo.computeVertexNormals();
  return geo;
}

// Build a crooked, gnarled twig with a side knot (not a straight cylinder)
function createGnarledTwigGeometry(): THREE.BufferGeometry {
  const segRadial = 6;
  const segHeight = 8;
  const geo = new THREE.CylinderGeometry(0.007, 0.015, 0.38, segRadial, segHeight);
  geo.rotateX(Math.PI * 0.5); // Lay flat along Z
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const normZ = (z + 0.19) / 0.38;

    // Crooked organic bend along length
    const bendX = Math.sin(normZ * Math.PI * 1.3) * 0.018 + Math.cos(normZ * 5.0) * 0.004;
    const bendY = Math.cos(normZ * Math.PI) * 0.006;

    pos.setXYZ(i, x + bendX, y + bendY, z);
  }

  geo.computeVertexNormals();
  return geo;
}

export default function BorovskoWaterFlotsam() {
  const { camera } = useThree();
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const twigRef = useRef<THREE.InstancedMesh>(null);

  const { leaves, twigs, leafColors, twigColors } = useMemo(() => {
    const leafList: FlotsamParticle[] = [];
    const twigList: FlotsamParticle[] = [];
    let seed = 19371;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const leafPalette = [
      new THREE.Color("#3b2816"),
      new THREE.Color("#4f381f"),
      new THREE.Color("#2f331d"),
      new THREE.Color("#594124"),
      new THREE.Color("#291d12"),
    ];
    const twigPalette = [
      new THREE.Color("#1f1710"),
      new THREE.Color("#2b2118"),
      new THREE.Color("#18130e"),
      new THREE.Color("#33281e"),
    ];

    const spawnClusterPosition = (idx: number) => {
      const zone = idx % 3;
      if (zone === 0) {
        // Near bridge piers & pilings eddies
        const side = random() > 0.5 ? 1 : -1;
        return {
          x: side * (7.8 + random() * 4.2),
          z: 45 - random() * 195,
        };
      } else if (zone === 1) {
        // Near-shoreline shallow mats
        return {
          x: -24 + random() * 48,
          z: 42 - random() * 22,
        };
      } else {
        // Far shoreline & mid-channel drift
        return {
          x: -22 + random() * 44,
          z: -135 - random() * 28,
        };
      }
    };

    const leafCount = 96;
    const lColors = new Float32Array(leafCount * 3);
    for (let i = 0; i < leafCount; i++) {
      const pos = spawnClusterPosition(i);
      const s = 0.65 + random() * 0.85;
      leafList.push({
        baseX: pos.x,
        baseZ: pos.z,
        driftSpeedZ: 0.035 + random() * 0.055,
        swayAmpX: 0.18 + random() * 0.35,
        swayFreq: 0.18 + random() * 0.22,
        phase: random() * Math.PI * 2,
        rotY: random() * Math.PI * 2,
        rotSpeed: (random() - 0.5) * 0.08,
        tiltX: (random() - 0.5) * 0.12,
        tiltZ: (random() - 0.5) * 0.12,
        scale: new THREE.Vector3(s * (0.85 + random() * 0.3), 1, s * (0.85 + random() * 0.3)),
      });
      const col = leafPalette[Math.floor(random() * leafPalette.length)];
      lColors[i * 3] = col.r;
      lColors[i * 3 + 1] = col.g;
      lColors[i * 3 + 2] = col.b;
    }

    const twigCount = 42;
    const tColors = new Float32Array(twigCount * 3);
    for (let i = 0; i < twigCount; i++) {
      const pos = spawnClusterPosition(i + 7);
      const s = 0.7 + random() * 0.9;
      twigList.push({
        baseX: pos.x,
        baseZ: pos.z,
        driftSpeedZ: 0.025 + random() * 0.045,
        swayAmpX: 0.12 + random() * 0.25,
        swayFreq: 0.14 + random() * 0.18,
        phase: random() * Math.PI * 2,
        rotY: random() * Math.PI * 2,
        rotSpeed: (random() - 0.5) * 0.05,
        tiltX: (random() - 0.5) * 0.08,
        tiltZ: (random() - 0.5) * 0.08,
        scale: new THREE.Vector3(
          0.75 + random() * 0.5,
          0.75 + random() * 0.5,
          s,
        ),
      });
      const col = twigPalette[Math.floor(random() * twigPalette.length)];
      tColors[i * 3] = col.r;
      tColors[i * 3 + 1] = col.g;
      tColors[i * 3 + 2] = col.b;
    }

    return { leaves: leafList, twigs: twigList, leafColors: lColors, twigColors: tColors };
  }, []);

  const leafGeometry = useMemo(() => createCurledLeafGeometry(), []);
  const twigGeometry = useMemo(() => createGnarledTwigGeometry(), []);

  const leafMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ffffff"),
        roughness: 0.32, // Wet sheen on waterlogged leaves
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const twigMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ffffff"),
        roughness: 0.38, // Waterlogged dark bark
        metalness: 0.02,
      }),
    [],
  );

  useEffect(() => {
    if (leafRef.current) {
      leafRef.current.instanceColor = new THREE.InstancedBufferAttribute(leafColors, 3);
      leafRef.current.instanceColor.needsUpdate = true;
    }
    if (twigRef.current) {
      twigRef.current.instanceColor = new THREE.InstancedBufferAttribute(twigColors, 3);
      twigRef.current.instanceColor.needsUpdate = true;
    }
    return () => {
      leafGeometry.dispose();
      twigGeometry.dispose();
      leafMaterial.dispose();
      twigMaterial.dispose();
    };
  }, [leafGeometry, twigGeometry, leafMaterial, twigMaterial, leafColors, twigColors]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const isUnderwater =
      camera.position.y < -6.20 ||
      playerWaterState.underwater ||
      playerWaterState.swimming;
    if (leafRef.current) leafRef.current.visible = !isUnderwater;
    if (twigRef.current) twigRef.current.visible = !isUnderwater;
    if (isUnderwater) return;
    const time = clock.getElapsedTime();

    // Update curled leaves (riding exact surface wave height + wave slope tilt)
    for (let i = 0; i < leaves.length; i++) {
      const entry = leaves[i];
      const x = entry.baseX + Math.sin(time * entry.swayFreq + entry.phase) * entry.swayAmpX;
      const driftOffset = ((time * entry.driftSpeedZ) % 16.0) - 8.0;
      const z = entry.baseZ - driftOffset;

      const waveY = sampleSurfaceWaveOffset(x, z, time);
      const waveYRight = sampleSurfaceWaveOffset(x + 0.15, z, time);
      const waveYForward = sampleSurfaceWaveOffset(x, z + 0.15, time);
      const pitchSlope = (waveYForward - waveY) / 0.15;
      const rollSlope = (waveY - waveYRight) / 0.15;

      dummy.position.set(x, WATER_LEVEL + waveY + 0.003, z);
      dummy.rotation.set(
        entry.tiltX + pitchSlope * 0.65,
        entry.rotY + time * entry.rotSpeed,
        entry.tiltZ + rollSlope * 0.65,
      );
      dummy.scale.copy(entry.scale);
      dummy.updateMatrix();
      leafRef.current?.setMatrixAt(i, dummy.matrix);
    }

    // Update gnarled twigs (partially submerged in the surface film)
    for (let i = 0; i < twigs.length; i++) {
      const entry = twigs[i];
      const x = entry.baseX + Math.cos(time * entry.swayFreq + entry.phase) * entry.swayAmpX;
      const driftOffset = ((time * entry.driftSpeedZ) % 16.0) - 8.0;
      const z = entry.baseZ - driftOffset;

      const waveY = sampleSurfaceWaveOffset(x, z, time);
      const waveYForward = sampleSurfaceWaveOffset(x, z + 0.2, time);
      const pitchSlope = (waveYForward - waveY) / 0.2;

      dummy.position.set(x, WATER_LEVEL + waveY - 0.002, z);
      dummy.rotation.set(
        entry.tiltX + pitchSlope * 0.5,
        entry.rotY + time * entry.rotSpeed,
        entry.tiltZ + Math.sin(time * 0.9 + entry.phase) * 0.06,
      );
      dummy.scale.copy(entry.scale);
      dummy.updateMatrix();
      twigRef.current?.setMatrixAt(i, dummy.matrix);
    }

    if (leafRef.current) leafRef.current.instanceMatrix.needsUpdate = true;
    if (twigRef.current) twigRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={leafRef}
        args={[leafGeometry, leafMaterial, leaves.length]}
        frustumCulled={false}
        renderOrder={4}
      />
      <instancedMesh
        ref={twigRef}
        args={[twigGeometry, twigMaterial, twigs.length]}
        frustumCulled={false}
        renderOrder={4}
      />
    </>
  );
}