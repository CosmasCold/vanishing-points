"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { naraTerrainHeight } from "./naraLayout";
import {
  createRoofShingleTexture,
  createSignTexture,
  createWeatheredPlasterTexture,
  createWeatheredTimberTexture,
} from "./naraMaterials";

/**
 * Georeferenced Bobsleigh & Artificial Alpine Mountain ("Dreamhorn" / ボブスレー)
 * Opened July 1, 1961 (Sansei Yusoki Matterhorn replica).
 * Exact GSI 2008 location: Peak (87, -64), Swiss-Chalet Station (55, -43) — Park Right-Rear (True NW of Hub)!
 * Features sculpted 32 m craggy shotcrete Alpine ridge geometry (NOT a 7-sided cone/umbrella!),
 * weathered faux-snow peak, dark open cavern tunnels with internal steel ribs, closed-loop tubular
 * steel bobsleigh track with grounded supports, splash trough, accessible station & Skyway pylon.
 */
export function NaraDreamlandDreamhorn() {
  const data = useMemo(() => {
    const chaletWallTex = createWeatheredPlasterTexture("#dfd6c6", "#585046", 905, 2, 2);
    const chaletRoofTex = createRoofShingleTexture("#58382c", "#32201a", 4, 3);
    const timberTex = createWeatheredTimberTexture("#6b5848", 2, 2);
    const signTex = createSignTexture(
      "ボブスレー",
      "ALPINE BOBSLEIGH",
      "#293d4a",
      "#f0ebe1",
      "#9fb5c2",
    );

    // Sculpted Matterhorn Artificial Mountain Geometry (Vertex-Colored Craggy Rock -> Weathered Snowcap!)
    const buildAlpinePeak = (
      radius: number,
      height: number,
      seed: number,
      snowStart: number,
    ) => {
      const geo = new THREE.ConeGeometry(radius, height, 36, 18, false);
      const pos = geo.getAttribute("position");
      const colors = new Float32Array(pos.count * 3);
      const rockDark = new THREE.Color("#4a4945");
      const rockOchre = new THREE.Color("#736b5e");
      const snowCol = new THREE.Color("#d8dde0");
      const tmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const ny = (y + height * 0.5) / height; // 0 at base -> 1 at apex
        const ang = Math.atan2(z, x);

        // Sharp Matterhorn 4-arête ridgelines + rough sculpted shotcrete rock facets
        const arete =
          Math.pow(Math.abs(Math.cos(ang * 2.0 + seed)), 1.6) * 0.25 +
          Math.sin(ang * 5.0 - seed * 1.7) * 0.12 +
          Math.cos(ang * 11.0 + ny * 9.5) * 0.065 +
          Math.sin(ang * 17.0 - ny * 14.0) * 0.032;
        const ledgeStep = Math.sin(ny * 26.0 + ang * 3.0) * 0.042;
        const rScale = 1.0 + (arete + ledgeStep) * (1.0 - ny * 0.32);

        // Slight iconic Matterhorn hooked peak lean toward east/south
        const hookX = Math.pow(ny, 2.2) * 3.2;
        const hookZ = Math.pow(ny, 2.0) * -1.8;
        x = x * rScale + hookX;
        z = z * rScale + hookZ;
        pos.setXYZ(i, x, y + height * 0.5, z);

        // Vertex color transition: craggy dark grey-ochre concrete rockwork lower -> streaked snow-white upper ridges
        const rockMix = 0.5 + 0.5 * Math.sin(ang * 6.0 + ny * 11.0) * Math.cos(ang * 3.0 - ny * 7.0);
        const fissure = Math.abs(Math.sin(ang * 13.0 + ny * 8.0)) < 0.22 ? 0.72 : 1.0;
        tmp.copy(rockDark).lerp(rockOchre, rockMix).multiplyScalar(fissure);
        const snowLine = snowStart + Math.sin(ang * 3.0 + seed) * 0.11 + Math.cos(ang * 7.0) * 0.05;
        if (ny > snowLine) {
          const sf = Math.min(1, (ny - snowLine) / 0.14);
          tmp.lerp(snowCol, sf * 0.9);
        }
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }
      const nonIdx = geo.toNonIndexed();
      nonIdx.setAttribute("color", new THREE.BufferAttribute(
        (() => {
          // Copy vertex colors matching non-indexed vertices
          const idx = geo.getIndex();
          if (!idx) return colors;
          const out = new Float32Array(idx.count * 3);
          for (let k = 0; k < idx.count; k++) {
            const vi = idx.getX(k);
            out[k * 3] = colors[vi * 3];
            out[k * 3 + 1] = colors[vi * 3 + 1];
            out[k * 3 + 2] = colors[vi * 3 + 2];
          }
          return out;
        })(),
        3,
      ));
      geo.dispose();
      nonIdx.computeVertexNormals();
      return nonIdx;
    };

    const mainPeakGeo = buildAlpinePeak(23.5, 32.5, 0.45, 0.54);
    const northCragGeo = buildAlpinePeak(14.5, 20.5, 2.1, 0.68);
    const southCragGeo = buildAlpinePeak(13.0, 17.5, 4.3, 0.72);

    const mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.03,
      flatShading: true,
    });
    const cavernMat = new THREE.MeshStandardMaterial({
      color: "#111316",
      roughness: 0.98,
    });
    const steelTrackMat = new THREE.MeshStandardMaterial({
      color: "#4d5963",
      roughness: 0.6,
      metalness: 0.65,
    });
    const rustSteelMat = new THREE.MeshStandardMaterial({
      color: "#5b483c",
      roughness: 0.82,
      metalness: 0.48,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: "#79766f",
      roughness: 0.92,
    });
    const chaletWallMat = new THREE.MeshStandardMaterial({
      map: chaletWallTex,
      roughness: 0.86,
    });
    const chaletRoofMat = new THREE.MeshStandardMaterial({
      map: chaletRoofTex,
      roughness: 0.78,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      map: timberTex,
      roughness: 0.88,
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.76,
    });
    const splashWaterMat = new THREE.MeshStandardMaterial({
      color: "#293c3a",
      roughness: 0.25,
      metalness: 0.16,
      transparent: true,
      opacity: 0.85,
    });

    // =========================================================================
    // COMPLETE CLOSED-LOOP BOBSLEIGH TRACK (World Coords: Station 55,-43 -> Peak 87,-64)
    // =========================================================================
    const trackPts = [
      // Station Boarding Track (x=55.5, z=-43.3, y=2.1m)
      new THREE.Vector3(54.5, 2.1, -40.5),
      new THREE.Vector3(59.0, 2.3, -44.5),
      // Enter Mountain Lower Cavern Lift
      new THREE.Vector3(69.5, 7.5, -52.5),
      new THREE.Vector3(82.0, 14.5, -60.5),
      // Emerge from Upper Alpine Tunnel Portal & Bank Around Exterior Crag!
      new THREE.Vector3(96.0, 18.8, -56.0),
      new THREE.Vector3(105.5, 16.5, -66.5),
      new THREE.Vector3(99.5, 13.0, -79.5),
      // Dive back through North Cavern Tunnel -> Spiral Descent
      new THREE.Vector3(85.0, 11.2, -77.5),
      new THREE.Vector3(73.0, 9.6, -79.0),
      new THREE.Vector3(65.5, 7.2, -70.5),
      new THREE.Vector3(68.0, 4.6, -57.5),
      // Exterior Splash-Down Brake Trough returning to Swiss-Chalet Station!
      new THREE.Vector3(61.5, 2.4, -48.5),
      new THREE.Vector3(53.5, 1.9, -46.0),
      new THREE.Vector3(51.5, 2.0, -42.5),
    ];
    const curve = new THREE.CatmullRomCurve3(trackPts, true, "centripetal");
    const segs = 180;
    const leftPts: THREE.Vector3[] = [];
    const rightPts: THREE.Vector3[] = [];
    const tieMatrices: THREE.Matrix4[] = [];
    const supportMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const basisMat = new THREE.Matrix4();

    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, tan).normalize();

      leftPts.push(p.clone().addScaledVector(right, -0.46));
      rightPts.push(p.clone().addScaledVector(right, 0.46));

      basisMat.makeBasis(right, up, tan);
      basisMat.setPosition(p.x, p.y - 0.14, p.z);
      tieMatrices.push(
        basisMat.clone().multiply(new THREE.Matrix4().makeScale(1.12, 0.14, 0.12)),
      );

      // Grounded tubular supports wherever track runs outside the mountain core
      const distPeak = Math.hypot(p.x - 87, p.z + 64);
      if (i % 6 === 0 && distPeak > 14.5 && !(p.x < 61 && p.z > -48)) {
        const gY = naraTerrainHeight(p.x, p.z);
        const h = Math.max(0.5, p.y - 0.15 - gY);
        dummy.position.set(p.x, gY + h * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.24, h, 0.24);
        dummy.updateMatrix();
        supportMatrices.push(dummy.matrix.clone());
      }
    }

    const leftRailGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(leftPts, true),
      180,
      0.065,
      6,
      true,
    );
    const rightRailGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(rightPts, true),
      180,
      0.065,
      6,
      true,
    );
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

    return {
      chaletWallTex,
      chaletRoofTex,
      timberTex,
      signTex,
      mainPeakGeo,
      northCragGeo,
      southCragGeo,
      mountainMat,
      cavernMat,
      steelTrackMat,
      rustSteelMat,
      concreteMat,
      chaletWallMat,
      chaletRoofMat,
      timberMat,
      signMat,
      splashWaterMat,
      leftRailGeo,
      rightRailGeo,
      boxGeo,
      cylGeo,
      tieMatrices,
      supportMatrices,
    };
  }, []);

  const tieRef = useRef<THREE.InstancedMesh>(null);
  const supRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (tieRef.current) {
      data.tieMatrices.forEach((m, i) => tieRef.current!.setMatrixAt(i, m));
      tieRef.current.instanceMatrix.needsUpdate = true;
    }
    if (supRef.current) {
      data.supportMatrices.forEach((m, i) => supRef.current!.setMatrixAt(i, m));
      supRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [data]);

  useEffect(
    () => () => {
      data.chaletWallTex.dispose();
      data.chaletRoofTex.dispose();
      data.timberTex.dispose();
      data.signTex.dispose();
      data.mainPeakGeo.dispose();
      data.northCragGeo.dispose();
      data.southCragGeo.dispose();
      data.mountainMat.dispose();
      data.cavernMat.dispose();
      data.steelTrackMat.dispose();
      data.rustSteelMat.dispose();
      data.concreteMat.dispose();
      data.chaletWallMat.dispose();
      data.chaletRoofMat.dispose();
      data.timberMat.dispose();
      data.signMat.dispose();
      data.splashWaterMat.dispose();
      data.leftRailGeo.dispose();
      data.rightRailGeo.dispose();
      data.boxGeo.dispose();
      data.cylGeo.dispose();
    },
    [data],
  );

  const mBaseY = naraTerrainHeight(87, -64) - 0.5;
  const stY = 1.45;
  const stGroundY = naraTerrainHeight(55.5, -43.5);

  return (
    <group name="nara-dreamland-dreamhorn">
      {/* 1. Sculpted 32 m Hollow Alpine Artificial Mountain (Peak at X=87, Z=-64) */}
      <group position={[87, mBaseY, -64]} name="dreamhorn-alpine-mountain">
        <mesh geometry={data.mainPeakGeo} material={data.mountainMat} castShadow receiveShadow />
        <mesh
          position={[11, -0.5, -9]}
          geometry={data.northCragGeo}
          material={data.mountainMat}
          castShadow
          receiveShadow
        />
        <mesh
          position={[-10, -0.5, 9]}
          geometry={data.southCragGeo}
          material={data.mountainMat}
          castShadow
          receiveShadow
        />

        {/* Dark Open Cavern Tunnel Portals Framed with Exposed Steel Arches */}
        {[
          { pos: [-14.2, 6.2, 9.5] as [number, number, number], rotY: -0.68 },
          { pos: [9.5, 16.5, 7.2] as [number, number, number], rotY: 0.72 },
          { pos: [-11.5, 8.2, -13.5] as [number, number, number], rotY: -2.35 },
        ].map((portal, idx) => (
          <group key={`cavern-${idx}`} position={portal.pos} rotation={[0, portal.rotY, 0]}>
            <mesh material={data.cavernMat}>
              <cylinderGeometry args={[2.3, 2.5, 5.2, 10, 1, false, 0, Math.PI]} />
            </mesh>
            {/* Internal steel rib arch frame visible at portal rim */}
            <mesh position={[0, 0, 2.4]} material={data.rustSteelMat}>
              <torusGeometry args={[2.35, 0.22, 6, 12, Math.PI]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2. Continuous Closed-Loop Bobsleigh Tubular Steel Track & Supports */}
      <mesh geometry={data.leftRailGeo} material={data.steelTrackMat} castShadow receiveShadow />
      <mesh geometry={data.rightRailGeo} material={data.steelTrackMat} castShadow receiveShadow />
      <instancedMesh
        ref={tieRef}
        name="bobsleigh-crossties"
        args={[data.boxGeo, data.steelTrackMat, data.tieMatrices.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={supRef}
        name="bobsleigh-supports"
        args={[data.cylGeo, data.rustSteelMat, data.supportMatrices.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

      {/* 3. Concrete Splash-Down Brake Trough between Mountain & Station */}
      <group position={[64.5, 0.15, -51.0]} rotation={[0, 0.75, 0]}>
        <mesh position={[0, 0.35, 0]} material={data.concreteMat} receiveShadow castShadow>
          <boxGeometry args={[5.2, 0.85, 13.5]} />
        </mesh>
        <mesh position={[0, 0.8, 0]} rotation={[-Math.PI / 2, 0, 0]} material={data.splashWaterMat}>
          <planeGeometry args={[4.0, 12.2]} />
        </mesh>
      </group>

      {/* 4. Accessible Swiss-Chalet Bobsleigh Station (55.5, 1.45, -43.5) */}
      <group position={[55.5, 0, -43.5]} name="bobsleigh-station">
        {/* Concrete Substructure */}
        <mesh
          position={[0, (stGroundY + stY) * 0.5 - 0.1, 0]}
          material={data.concreteMat}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[14.0, stY - stGroundY + 0.2, 16.0]} />
        </mesh>
        {/* Accessible Entry Ramp (x = 43..49 -> local -12.5..-6.5) */}
        <mesh
          position={[-9.5, 0.75, 0.2]}
          rotation={[0, 0, Math.atan2(1.37, 6.0)]}
          material={data.timberMat}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[6.4, 0.24, 5.4]} />
        </mesh>
        {/* Timber Deck */}
        <mesh position={[0, stY - 0.06, 0]} material={data.timberMat} receiveShadow>
          <boxGeometry args={[13.8, 0.14, 15.8]} />
        </mesh>
        {/* Half-Timbered Alpine Chalet Columns & Steep Pitched Roof */}
        {[-6.2, 6.2].map((cx) =>
          [-7.0, 0, 7.0].map((cz) => (
            <mesh key={`bs-c-${cx}-${cz}`} position={[cx, stY + 2.35, cz]} material={data.timberMat} castShadow>
              <boxGeometry args={[0.36, 4.7, 0.36]} />
            </mesh>
          )),
        )}
        <mesh
          position={[-4.0, stY + 5.6, 0]}
          rotation={[0, 0, 0.48]}
          material={data.chaletRoofMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[9.2, 0.28, 17.6]} />
        </mesh>
        <mesh
          position={[4.0, stY + 5.6, 0]}
          rotation={[0, 0, -0.48]}
          material={data.chaletRoofMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[9.2, 0.28, 17.6]} />
        </mesh>
        {/* Accessible Hollow Alpine Operator Cabin (open north doorway + dispatch desk!) */}
        <group position={[-3.8, stY, 4.8]} name="bobsleigh-operator-cabin">
          <mesh position={[-1.95, 1.35, 0]} material={data.chaletWallMat} castShadow receiveShadow>
            <boxGeometry args={[0.26, 2.7, 3.8]} />
          </mesh>
          <mesh position={[0, 1.35, 1.85]} material={data.chaletWallMat} castShadow receiveShadow>
            <boxGeometry args={[4.1, 2.7, 0.26]} />
          </mesh>
          <mesh position={[1.95, 0.55, 0]} material={data.chaletWallMat} castShadow receiveShadow>
            <boxGeometry args={[0.26, 1.1, 3.8]} />
          </mesh>
          <mesh position={[1.95, 2.35, 0]} material={data.chaletWallMat}>
            <boxGeometry args={[0.26, 0.7, 3.8]} />
          </mesh>
          <mesh position={[0, 2.76, 0]} material={data.timberMat}>
            <boxGeometry args={[4.2, 0.16, 3.9]} />
          </mesh>
          <mesh position={[1.1, 0.52, 0.2]} material={data.rustSteelMat} castShadow>
            <boxGeometry args={[0.8, 1.02, 2.2]} />
          </mesh>
        </group>
        {/* Japanese Signboard ("ボブスレー / ALPINE BOBSLEIGH") */}
        <mesh
          position={[-6.55, stY + 3.4, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          material={data.signMat}
          castShadow
        >
          <boxGeometry args={[5.4, 1.5, 0.14]} />
        </mesh>
      </group>

      {/* 5. Historic Skyway Cable-Car Steel Lattice Pylon passing beside the Mountain */}
      <group position={[66.0, naraTerrainHeight(66, -24), -24.0]} name="nara-skyway-pylon">
        <mesh position={[0, 9.5, 0]} material={data.rustSteelMat} castShadow>
          <cylinderGeometry args={[0.28, 0.65, 19.0, 4]} />
        </mesh>
        <mesh position={[0, 18.8, 0]} material={data.rustSteelMat} castShadow>
          <boxGeometry args={[6.4, 0.42, 0.42]} />
        </mesh>
      </group>
    </group>
  );
}
