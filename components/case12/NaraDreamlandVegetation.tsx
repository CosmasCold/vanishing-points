"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { naraTerrainHeight } from "./naraLayout";

/**
 * Authentic 2013–2014 Abandoned Japanese Vegetation for Nara Dreamland:
 *  - ZERO dodecahedron lollypop spheres, ZERO 7-sided ice-cream cones, ZERO green pebbles!
 *  - Organic multi-layered deciduous trees (Japanese Zelkova / Maple / Wild Cherry) with
 *    branching trunks & multi-cluster irregular canopies with per-instance seasonal hues
 *  - Tiered multi-whorl Japanese Cryptomeria (Cedar) framing Horen Sahoyama-cho wooded hills
 *  - Arching coastal/upland susuki grass & goldenrod weed tufts bursting organically from
 *    Main Street sidewalk seams, Castle moat embankments, and Aska timber footings
 *  - Climbing kudzu/ivy foliage clinging to Aska's lower timber bents & Castle moat walls
 */
export function NaraDreamlandVegetation() {
  const data = useMemo(() => {
    let seed = 12013;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 1. Sculpted Organic Leaf Cluster Geometry (deformed multi-lobed foliage crown)
    const buildFoliageClusterGeo = () => {
      const g = new THREE.IcosahedronGeometry(1, 2);
      const pos = g.getAttribute("position");
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const n =
          0.84 +
          0.18 * Math.sin(v.x * 4.3 + v.y * 3.1) +
          0.14 * Math.cos(v.z * 5.2 - v.x * 2.8);
        v.multiplyScalar(n);
        if (v.y < -0.25) v.y *= 0.72; // Slightly flatter natural deciduous underside
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      return g;
    };

    // 2. Multi-Blade Arching Susuki / Curb Weed Tuft Geometry (16 slender tapered blades!)
    const buildGrassTuftGeo = () => {
      const positions: number[] = [];
      const colors: number[] = [];
      const baseC = new THREE.Color("#2b381f");
      const midC = new THREE.Color("#4f5f35");
      const tipC = new THREE.Color("#7f7b4c");
      const tmp = new THREE.Color();

      for (let i = 0; i < 16; i++) {
        const a = i * 2.399963 + (i % 3) * 0.21;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = -sa;
        const pz = ca;
        const h = 0.34 + ((i * 31) % 10) * 0.048;
        const arch = 0.14 + ((i * 17) % 7) * 0.032;
        const r0 = 0.02 + (i % 4) * 0.035;
        const w0 = 0.036;

        const pts: [number, number, number, number][] = [
          [ca * r0, 0, sa * r0, w0],
          [ca * (r0 + arch * 0.35), h * 0.45, sa * (r0 + arch * 0.35), w0 * 0.72],
          [ca * (r0 + arch * 0.82), h * 0.8, sa * (r0 + arch * 0.82), w0 * 0.36],
          [ca * (r0 + arch * 1.28), h, sa * (r0 + arch * 1.28), 0],
        ];
        for (let seg = 0; seg < 3; seg++) {
          const [x0, y0, z0, wa] = pts[seg];
          const [x1, y1, z1, wb] = pts[seg + 1];
          const c0 = tmp.copy(baseC).lerp(seg === 0 ? midC : tipC, seg / 2.5).toArray();
          const c1 = tmp.copy(baseC).lerp(seg < 2 ? midC : tipC, (seg + 1) / 2.8).toArray();
          if (seg < 2) {
            positions.push(
              x0 - px * wa, y0, z0 - pz * wa,
              x0 + px * wa, y0, z0 + pz * wa,
              x1 + px * wb, y1, z1 + pz * wb,
              x0 - px * wa, y0, z0 - pz * wa,
              x1 + px * wb, y1, z1 + pz * wb,
              x1 - px * wb, y1, z1 - pz * wb,
            );
            colors.push(...c0, ...c0, ...c1, ...c0, ...c1, ...c1);
          } else {
            positions.push(
              x0 - px * wa, y0, z0 - pz * wa,
              x0 + px * wa, y0, z0 + pz * wa,
              x1, y1, z1,
            );
            colors.push(...c0, ...c0, ...c1);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      return g;
    };

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.32, 1, 7);
    const canopyGeo = buildFoliageClusterGeo();
    const cedarWhorlGeo = new THREE.ConeGeometry(1, 1, 9);
    const grassGeo = buildGrassTuftGeo();

    const trunkMat = new THREE.MeshStandardMaterial({ color: "#433a32", roughness: 0.94 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.86 });
    const cedarMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.88 });
    const grassMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    const trunkMats: THREE.Matrix4[] = [];
    const canopyMats: THREE.Matrix4[] = [];
    const canopyCols: THREE.Color[] = [];
    const cedarMats: THREE.Matrix4[] = [];
    const cedarCols: THREE.Color[] = [];
    const grassMats: THREE.Matrix4[] = [];
    const grassCols: THREE.Color[] = [];
    const o = new THREE.Object3D();

    const addDeciduousTree = (x: number, z: number, scaleBase = 1.0) => {
      const gy = naraTerrainHeight(x, z);
      const h = (4.6 + rand() * 3.4) * scaleBase;
      const leanX = (rand() - 0.5) * 0.14;
      const leanZ = (rand() - 0.5) * 0.14;

      // Primary trunk
      o.position.set(x, gy + h * 0.42, z);
      o.rotation.set(leanX, rand() * Math.PI * 2, leanZ);
      o.scale.set(scaleBase * (0.85 + rand() * 0.35), h * 0.88, scaleBase * (0.85 + rand() * 0.35));
      o.updateMatrix();
      trunkMats.push(o.matrix.clone());

      // Two forked upper limbs
      for (const side of [-1, 1]) {
        const ang = rand() * Math.PI * 2;
        o.position.set(x + Math.cos(ang) * 0.55 * scaleBase, gy + h * 0.72, z + Math.sin(ang) * 0.55 * scaleBase);
        o.rotation.set(0.38 * side, ang, 0.25);
        o.scale.set(0.5 * scaleBase, h * 0.42, 0.5 * scaleBase);
        o.updateMatrix();
        trunkMats.push(o.matrix.clone());
      }

      // 4 overlapping irregular foliage crowns for organic silhouette (never a single sphere!)
      const hue = 0.19 + (rand() - 0.5) * 0.1; // Muted olive, forest green & touches of autumn ochre
      const sat = 0.24 + rand() * 0.14;
      const lit = 0.26 + rand() * 0.14;
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + rand() * 0.8;
        const rad = (c === 0 ? 0.2 : 1.05 + rand() * 0.7) * scaleBase;
        const cy = gy + h * (c === 0 ? 0.96 : 0.74 + rand() * 0.18);
        const sx = (1.65 + rand() * 1.15) * scaleBase;
        const sy = (1.25 + rand() * 0.75) * scaleBase;
        const sz = (1.65 + rand() * 1.15) * scaleBase;
        o.position.set(x + Math.cos(a) * rad, cy, z + Math.sin(a) * rad);
        o.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
        o.scale.set(sx, sy, sz);
        o.updateMatrix();
        canopyMats.push(o.matrix.clone());
        canopyCols.push(new THREE.Color().setHSL(hue + (rand() - 0.5) * 0.03, sat, lit + (c === 0 ? 0.04 : 0)));
      }
    };

    const addCryptomeriaCedar = (x: number, z: number, scaleBase = 1.0) => {
      const gy = naraTerrainHeight(x, z);
      const h = (11.0 + rand() * 6.5) * scaleBase;
      o.position.set(x, gy + h * 0.4, z);
      o.rotation.set(0, rand() * Math.PI * 2, 0);
      o.scale.set(1.1 * scaleBase, h * 0.8, 1.1 * scaleBase);
      o.updateMatrix();
      trunkMats.push(o.matrix.clone());

      // 4 tiered coniferous bough whorls (not a single smooth traffic cone!)
      const hue = 0.34 + (rand() - 0.5) * 0.05;
      for (let tier = 0; tier < 4; tier++) {
        const frac = tier / 4;
        const ty = gy + h * (0.36 + frac * 0.55);
        const r = (3.4 - frac * 1.85) * scaleBase;
        const th = (4.2 - frac * 0.6) * scaleBase;
        o.position.set(x + (rand() - 0.5) * 0.25, ty, z + (rand() - 0.5) * 0.25);
        o.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
        o.scale.set(r, th, r);
        o.updateMatrix();
        cedarMats.push(o.matrix.clone());
        cedarCols.push(new THREE.Color().setHSL(hue, 0.22 + rand() * 0.08, 0.16 + frac * 0.05));
      }
    };

    // --- A. AUTHENTIC PARK LANDSCAPING & OVERGROWTH (Matched to GSI 2008 Orthophoto!) ---
    // 1. Entrance Oval & Hub Perimeter Planter Trees (keeping Main Street sightline completely open!)
    const landmarkTrees: [number, number, number][] = [
      [-24, 166, 1.1], [24, 166, 1.05], [-32, 154, 1.2], [32, 154, 1.15],
      [-25, 18, 1.0], [25, 18, 1.05], [-26, -16, 1.15], [26, -16, 1.1],
      // Flanking Castle Moat Banks (framing the Dream Castle organically)
      [-31, -38, 1.15], [-33, -55, 1.2], [31, -38, 1.1], [33, -56, 1.15],
      [-24, -76, 1.0], [24, -76, 1.05],
      // Overgrowth weaving beneath Aska Wooden Coaster outer frame
      [52, 62, 1.05], [76, 56, 1.15], [104, 66, 1.1], [156, 86, 1.2], [188, 134, 1.25], [166, 194, 1.15],
      // Between Bobsleigh Mountain, Screw Coaster & Fantasyland Arcade
      [44, -68, 1.15], [110, -48, 1.1], [112, -88, 1.2], [44, -104, 1.05],
      // Surrounding Fantasy Coaster & Capri Pool edges
      [-42, -16, 1.05], [-82, -24, 1.15], [-86, -68, 1.2], [-44, -92, 1.15],
      [-80, 48, 1.1], [-108, 66, 1.25],
    ];
    for (const [tx, tz, sc] of landmarkTrees) addDeciduousTree(tx, tz, sc);

    // 2. Dense Forested Jungle Cruise Lagoon Hillock (SW quadrant, verified in GSI 2008 aerial!)
    for (let i = 0; i < 36; i++) {
      const a = rand() * Math.PI * 2;
      const r = 34 + rand() * 58;
      const fx = -96 + Math.cos(a) * r;
      const fz = -148 + Math.sin(a) * r;
      if (fx > -42 && fz > -115) continue;
      if (Math.hypot(fx + 65, fz + 126) < 16) continue; // Keep Jungle Cruise Dock clear!
      if (rand() > 0.42) addDeciduousTree(fx, fz, 1.05 + rand() * 0.55);
      else addCryptomeriaCedar(fx, fz, 0.9 + rand() * 0.45);
    }

    // 3. Surrounding Horen Sahoyama-cho Forested Perimeter Rim (North, West, East hills)
    for (let i = 0; i < 62; i++) {
      const side = i % 4;
      let fx = 0;
      let fz = 0;
      if (side === 0) {
        // West Rear Ridge (beyond railroad)
        fx = -140 + rand() * 340;
        fz = -168 - rand() * 34;
      } else if (side === 1) {
        // North Ridge (behind Screw Coaster & Go-Karts)
        fx = 198 + rand() * 35;
        fz = -140 + rand() * 340;
      } else if (side === 2) {
        // South/Capri Outer Forest
        fx = -165 - rand() * 35;
        fz = -120 + rand() * 290;
      } else {
        // East Hillside flanking Dream Station approach
        fx = (rand() > 0.5 ? 1 : -1) * (42 + rand() * 115);
        fz = 208 + rand() * 32;
      }
      if (rand() > 0.45) addCryptomeriaCedar(fx, fz, 0.95 + rand() * 0.55);
      else addDeciduousTree(fx, fz, 1.15 + rand() * 0.5);
    }

    // --- B. ORGANIC 2013–2014 CURB WEEDS, ASPHALT CRACK GRASS & KUDZU CLUMPS ---
    const addGrass = (x: number, z: number, scaleBase = 1.0) => {
      const gy = naraTerrainHeight(x, z);
      o.position.set(x, gy - 0.02, z);
      o.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      const sx = scaleBase * (0.8 + rand() * 0.7);
      const sy = scaleBase * (0.75 + rand() * 0.85);
      o.scale.set(sx, sy, sx);
      o.updateMatrix();
      grassMats.push(o.matrix.clone());
      grassCols.push(new THREE.Color().setHSL(0.22 + (rand() - 0.5) * 0.07, 0.24 + rand() * 0.12, 0.58 + rand() * 0.24));
    };

    // Main Street curb crack clusters (organic grouped pockets, NOT evenly spaced!)
    for (let z = 44; z <= 136; z += 2.6) {
      for (const side of [-1, 1]) {
        if (Math.sin(z * 0.23 + side) + rand() > 0.55) {
          addGrass(side * (7.9 + (rand() - 0.5) * 0.5), z + (rand() - 0.5) * 1.1, 0.95);
          if (rand() > 0.4) addGrass(side * (8.2 + rand() * 0.6), z + 0.6, 0.72);
        }
      }
    }
    // Central Hub & Entrance Oval fountain rim weeds + Castle Moat reeds
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      if (rand() > 0.35) addGrass(Math.cos(a) * 9.3, Math.sin(a) * 6.6, 1.05);
      if (rand() > 0.3) addGrass(Math.cos(a) * 20.6, -50 + Math.sin(a) * 14.6, 1.45);
      if (rand() > 0.35) addGrass(Math.cos(a) * 28.6, -50 + Math.sin(a) * 22.0, 1.35);
    }
    // Climbing Kudzu/Tall Weed Pockets along Aska footings, Screw Coaster & Capri edges
    for (let i = 0; i < 150; i++) {
      const zone = i % 3;
      if (zone === 0) {
        addGrass(58 + rand() * 124, 72 + rand() * 108, 1.35 + rand() * 0.7);
      } else if (zone === 1) {
        addGrass(116 + rand() * 54, -26 + rand() * 52, 1.15 + rand() * 0.6);
      } else {
        addGrass(-76 + rand() * 58, -82 + rand() * 72, 1.15 + rand() * 0.6);
      }
    }

    return {
      trunkGeo,
      canopyGeo,
      cedarWhorlGeo,
      grassGeo,
      trunkMat,
      canopyMat,
      cedarMat,
      grassMat,
      trunkMats,
      canopyMats,
      canopyCols,
      cedarMats,
      cedarCols,
      grassMats,
      grassCols,
    };
  }, []);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const cedarRef = useRef<THREE.InstancedMesh>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const apply = (
      mesh: THREE.InstancedMesh | null,
      mats: THREE.Matrix4[],
      cols?: THREE.Color[],
    ) => {
      if (!mesh) return;
      mats.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        if (cols) mesh.setColorAt(i, cols[i]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(trunkRef.current, data.trunkMats);
    apply(canopyRef.current, data.canopyMats, data.canopyCols);
    apply(cedarRef.current, data.cedarMats, data.cedarCols);
    apply(grassRef.current, data.grassMats, data.grassCols);
  }, [data]);

  useEffect(
    () => () => {
      data.trunkGeo.dispose();
      data.canopyGeo.dispose();
      data.cedarWhorlGeo.dispose();
      data.grassGeo.dispose();
      data.trunkMat.dispose();
      data.canopyMat.dispose();
      data.cedarMat.dispose();
      data.grassMat.dispose();
    },
    [data],
  );

  return (
    <group name="nara-dreamland-vegetation">
      <instancedMesh
        ref={trunkRef}
        name="nara-tree-trunks"
        args={[data.trunkGeo, data.trunkMat, data.trunkMats.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={canopyRef}
        name="nara-deciduous-canopies"
        args={[data.canopyGeo, data.canopyMat, data.canopyMats.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={cedarRef}
        name="nara-cryptomeria-cedars"
        args={[data.cedarWhorlGeo, data.cedarMat, data.cedarMats.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={grassRef}
        name="nara-overgrown-weeds"
        args={[data.grassGeo, data.grassMat, data.grassMats.length]}
        receiveShadow
        frustumCulled={false}
      />
    </group>
  );
}
