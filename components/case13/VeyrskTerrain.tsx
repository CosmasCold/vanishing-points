"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBox } from "./VeyrskBatchedGeometry";

export default function VeyrskTerrain({ materials: m }: { materials: VeyrskMaterials }) {
  // 1. Mount Veyrsk: a real massif behind the mine terrace, vertex-painted with
  //    snowfields, exposed shale and coal seams. The previous heightfield sat
  //    almost entirely below the town and read as a low dark ridge.
  const mountainGeometry = useMemo(() => {
    const width = 440;
    const depth = 280;
    const segX = 96;
    const segZ = 64;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    // Centre the plane on the massif: world Z from -310 to -30.
    geo.translate(0, 0, -170);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rock = new THREE.Color("#414850");
    const darkRock = new THREE.Color("#2b3238");
    const coal = new THREE.Color("#121517");
    const snow = new THREE.Color("#c6d6e2");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);

      // Two shoulders and a summit ridge, all leaning back from the fjord.
      const dx = (x - 6) / 150;
      const dz = (z + 190) / 98;
      const dist = Math.hypot(dx, dz);
      let elev = Math.pow(Math.max(0, 1 - dist), 1.35) * 132;

      // Secondary western shoulder
      const dx2 = (x + 105) / 80;
      const dz2 = (z + 215) / 62;
      elev += Math.pow(Math.max(0, 1 - Math.hypot(dx2, dz2)), 1.5) * 52;

      // Ridge/gully modulation and horizontal strata.
      elev *= 1 + 0.05 * Math.sin(x * 0.06) + 0.04 * Math.cos(z * 0.09);
      const strata = Math.sin(elev * 0.42) * 1.4 + Math.sin(elev * 0.95) * 0.55;
      elev = Math.max(0, elev + strata + Math.cos(x * 0.14) * Math.sin(z * 0.1) * 2.2);

      pos.setY(i, elev);

      const snowLine = 46 + Math.sin(x * 0.05 + z * 0.03) * 7;
      if (elev > snowLine) {
        tmp.copy(snow).lerp(rock, THREE.MathUtils.clamp((72 - elev) / 26, 0, 0.25));
      } else {
        tmp.copy(rock).lerp(darkRock, THREE.MathUtils.clamp((snowLine - elev) / 40, 0, 1));
        // Exposed coal and shale partings
        const seam = Math.abs(Math.sin(elev * 0.34 + z * 0.02));
        if (seam < 0.08) tmp.lerp(coal, 0.75);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  const mountainMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: true }),
    [],
  );

  // 2. Coastal Tundra Plateau & Shoreline
  const tundraGeometry = useMemo(() => {
    // Spanning X in [-160, 160], Z in [-70, 142]
    const width = 320;
    const depth = 212;
    const segX = 64;
    const segZ = 48;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);

      let y = 0.0;
      // Gentle slope down from mountain base to fjord
      if (z <= 20.0) {
        const t = (20.0 - z) / 90.0;
        y = THREE.MathUtils.lerp(0.5, 4.2, t);
      } else if (z <= 125.0) {
        const t = (z - 20.0) / 105.0;
        y = THREE.MathUtils.lerp(0.5, 0.2, t);
      } else {
        // Coastal bluff dropping to water
        const t = (z - 125.0) / 17.0;
        y = THREE.MathUtils.lerp(0.2, -1.2, Math.pow(t, 2.0));
      }

      // Permafrost patterned ground & hummocks microrelief
      const hummock = (Math.sin(x * 0.35) * Math.cos(z * 0.35) + Math.sin(x * 0.7 + z * 0.5) * 0.5) * 0.18;
      pos.setY(i, y + hummock);
    }

    geo.computeVertexNormals();
    return geo;
  }, []);

  // 3. Batched Industrial Roads, Coal Strata Bands & Sea Ice Floes
  const data = useMemo(() => {
    const roads: VeyrskBox[] = [];
    const iceFloes: VeyrskBox[] = [];
    const snowDrifts: VeyrskBox[] = [];
    const coalBands: VeyrskBox[] = [];

    // Main Central Boulevard slab segments (X in [-7, 7], Z in [10, 115])
    for (let z = 15; z <= 112; z += 6) {
      // Ploughed asphalt sits above the snow crust, not buried beneath it.
      roads.push([0, 0.48, z, 10.5, 0.09, 5.8]);
      // Compacted wheel ruts and a snow centre ridge
      roads.push([-2.4, 0.53, z, 0.5, 0.03, 5.8]);
      roads.push([2.4, 0.53, z, 0.5, 0.03, 5.8]);
      // Wind-packed snow banks along the kerbs
      snowDrifts.push([-6.1, 0.62, z, 1.6, 0.55, 5.8]);
      snowDrifts.push([6.1, 0.62, z, 1.6, 0.55, 5.8]);
    }

    // Transverse road to Residential & School (Z = 50, X in [-75, -7])
    roads.push([-42, 0.5, 50, 68, 0.09, 6.4]);

    // Transverse road to Power Plant & Sports Complex (Z = 25, X in [7, 75])
    roads.push([42, 0.5, 25, 68, 0.09, 6.4]);

    // Mountain Mine Access Road (winding switchback to mountain base)
    roads.push([0, 0.85, -5, 12, 0.14, 28]);
    roads.push([-10, 1.8, -38, 10, 0.14, 38, -0.06, 0, 0]);
    roads.push([0, 3.4, -62, 10, 0.14, 22, -0.08, 0, 0]);

    // Horizontal dark coal seam bands exposed on Mount Veyrsk cliffs
    for (let y of [18, 28, 42, 56]) {
      coalBands.push([0, y, -145, 120, 1.6, 8, 0.45, 0, 0]);
      coalBands.push([-45, y + 4, -165, 80, 1.4, 8, 0.52, 0, 0]);
      coalBands.push([45, y + 2, -160, 80, 1.4, 8, 0.48, 0, 0]);
    }

    // Floating Sea Ice Floes in the fjord (Z in [145, 230])
    const floeSeeds = [
      [-35, 155, 14, 18], [25, 160, 18, 12], [65, 175, 22, 24],
      [-75, 180, 26, 20], [0, 185, 16, 16], [-40, 205, 30, 26],
      [45, 210, 32, 28], [-95, 215, 35, 30], [15, 225, 28, 24]
    ];
    for (const [fx, fz, fw, fd] of floeSeeds) {
      iceFloes.push([fx, -1.05, fz, fw, 0.35, fd, 0, 0.12, 0]);
      // Small snow accumulation on top of each ice floe
      snowDrifts.push([fx, -0.85, fz, fw * 0.85, 0.15, fd * 0.85]);
    }

    // Heavy snow drifts against building foundations & along shoreline
    snowDrifts.push([-12, 0.35, 136, 18, 0.65, 4]); // Pier approach
    snowDrifts.push([-25, 0.55, 60, 4, 0.75, 28]);  // Gorispolkom flank
    snowDrifts.push([26, 0.65, 32, 4, 0.85, 32]);   // Sports center flank
    snowDrifts.push([0, 1.25, 22, 38, 0.85, 5]);    // Cultural palace steps verge

    return { roads, iceFloes, snowDrifts, coalBands };
  }, []);

  return (
    <group name="veyrsk-terrain-and-arctic-landscape">
      {/* 1. Mount Veyrsk Stratified Mountain Range */}
      <mesh
        name="mount-veyrsk-mountain-mesh"
        geometry={mountainGeometry}
        material={mountainMaterial}
        castShadow
        receiveShadow
      />

      {/* 2. Coastal Tundra Plateau */}
      <mesh
        name="veyrsk-coastal-tundra-mesh"
        geometry={tundraGeometry}
        material={m.snow}
        position={[0, 0, 36]}
        receiveShadow
      />

      {/* 3. Dark Frozen Fjord Water Surface */}
      <mesh
        name="veyrsk-frozen-fjord-water"
        position={[0, -1.2, 195]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[380, 110]} />
        <primitive object={m.fjordWater} attach="material" />
      </mesh>

      {/* 4. Distant Arctic Mountain Silhouettes across the Fjord */}
      <mesh
        name="distant-arctic-mountain-horizon"
        position={[0, 28, 250]}
        rotation={[0, Math.PI, 0]}
      >
        <coneGeometry args={[180, 68, 5]} />
        <primitive object={m.tundraRock} attach="material" />
      </mesh>

      {/* 5. Batched Precast Concrete Roads */}
      <VeyrskBatchedBoxes
        name="veyrsk-batched-roads"
        boxes={data.roads}
        material={m.asphaltRoad}
        receiveShadow
      />

      {/* 6. Batched Coal Seam Strata */}
      <VeyrskBatchedBoxes
        name="veyrsk-batched-coal-strata"
        boxes={data.coalBands}
        material={m.coalSeam}
      />

      {/* 7. Batched Floating Sea Ice Floes */}
      <VeyrskBatchedBoxes
        name="veyrsk-batched-sea-ice-floes"
        boxes={data.iceFloes}
        material={m.seaIce}
      />

      {/* 8. Batched Wind-Carved Snow Drifts */}
      <VeyrskBatchedBoxes
        name="veyrsk-batched-snow-drifts"
        boxes={data.snowDrifts}
        material={m.snowDrift}
        receiveShadow
      />
    </group>
  );
}
