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
 * Georeferenced Intamin / Cyclone Wooden Roller Coaster: ASKA (飛鳥)
 * Verified RCDB #1244 specs: ~1,081 m track length, 30.0 m lift peak, 50° first drop,
 * opened 1998, abandoned 2006 (circa 2013–2014 weathered unpainted timber lattice).
 * Exact GSI 2008 footprint: X ∈ [+55, +185], Z ∈ [+68, +182], Station at (137, +116).
 */
export function NaraDreamlandAskaCoaster() {
  const data = useMemo(() => {
    const timberTex = createWeatheredTimberTexture("#8a7d6b", 1, 3);
    const kawaraTex = createRoofShingleTexture("#2f353b", "#1c2024", 5, 3);
    const plasterTex = createWeatheredPlasterTexture("#d6cdc0", "#554e44", 711, 2, 2);
    const signTex = createSignTexture(
      "木製コースター 飛鳥",
      "WOODEN COASTER ASKA",
      "#362b22",
      "#ebe2cf",
      "#9d7e52",
    );

    const timberMat = new THREE.MeshStandardMaterial({
      map: timberTex,
      roughness: 0.9,
      metalness: 0.03,
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: "#584f44",
      roughness: 0.92,
      metalness: 0.03,
    });
    const steelRailMat = new THREE.MeshStandardMaterial({
      color: "#5f493c",
      roughness: 0.62,
      metalness: 0.72,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: "#76726a",
      roughness: 0.94,
      metalness: 0.02,
    });
    const kawaraMat = new THREE.MeshStandardMaterial({
      map: kawaraTex,
      roughness: 0.76,
      metalness: 0.08,
    });
    const plasterMat = new THREE.MeshStandardMaterial({
      map: plasterTex,
      roughness: 0.88,
      metalness: 0.03,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#3f4d55",
      roughness: 0.25,
      metalness: 0.15,
      transparent: true,
      opacity: 0.48,
    });
    const carCreamMat = new THREE.MeshStandardMaterial({
      color: "#d4cbb8",
      roughness: 0.72,
      metalness: 0.12,
    });
    const carRedMat = new THREE.MeshStandardMaterial({
      color: "#7c2d2a",
      roughness: 0.75,
      metalness: 0.15,
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.78,
    });
    const estopMat = new THREE.MeshStandardMaterial({
      color: "#c92420",
      roughness: 0.35,
    });

    // =========================================================================
    // 1. CONTINUOUS ~1,081 m CYCLONE DOUBLE OUT-AND-BACK TRACK CURVE
    //    Station tangent at X=141.5, Z=105..128 (y=3.85m), climbing NE to 30.8m!
    // =========================================================================
    const wp: THREE.Vector3[] = [
      // Station Boarding & Dispatch Tangent (heading +Z / NE)
      new THREE.Vector3(141.5, 3.85, 108.0),
      new THREE.Vector3(141.5, 3.85, 126.0),
      // Turn into Straight Chain Lift Hill (climbing NE toward X=178, Z=174, peak 30.8m)
      new THREE.Vector3(146.0, 4.2, 136.0),
      new THREE.Vector3(153.5, 9.8, 145.5),
      new THREE.Vector3(161.5, 16.5, 155.5),
      new THREE.Vector3(169.5, 23.8, 165.5),
      new THREE.Vector3(176.5, 30.8, 174.5), // 30m Lift Peak!
      // NE Crest Turnaround -> 50-deg First Drop heading SW!
      new THREE.Vector3(183.5, 29.8, 178.5),
      new THREE.Vector3(187.0, 23.5, 171.0),
      new THREE.Vector3(179.0, 12.0, 158.0),
      new THREE.Vector3(169.0, 6.2, 144.0), // First Drop Valley
      // First Massive Camelback Airtime Hill (sweeps cleanly east of Aska Station roof!)
      new THREE.Vector3(163.0, 15.8, 132.0),
      new THREE.Vector3(154.0, 24.2, 114.0), // Airtime Crest 1 (clear of station roof!)
      new THREE.Vector3(136.0, 14.5, 96.0),
      new THREE.Vector3(114.0, 6.8, 86.0), // Valley 2
      // Second Camelback Hill toward South Turnaround
      new THREE.Vector3(94.0, 18.5, 81.0), // Crest 2
      new THREE.Vector3(77.0, 11.2, 74.0),
      // Famous SW Banked Fan Turnaround right behind Main Street!
      new THREE.Vector3(62.5, 9.5, 72.5),
      new THREE.Vector3(56.5, 13.8, 79.5),
      new THREE.Vector3(62.0, 15.6, 89.5),
      new THREE.Vector3(74.5, 11.5, 96.5),
      // Return Outbound Speed Hills heading back NE
      new THREE.Vector3(90.0, 7.2, 105.0),
      new THREE.Vector3(106.0, 19.2, 117.0), // Return Crest 1
      new THREE.Vector3(122.0, 8.5, 130.0),
      new THREE.Vector3(138.0, 17.5, 144.0), // Return Crest 2
      new THREE.Vector3(154.0, 9.5, 159.0),
      // Second NE Banked Turnaround (nested inside lift peak!)
      new THREE.Vector3(168.0, 15.8, 175.0),
      new THREE.Vector3(176.0, 18.2, 182.5),
      new THREE.Vector3(169.0, 15.2, 185.5),
      new THREE.Vector3(156.0, 10.8, 176.0),
      // Inner Return Bunny-Hop Spine heading SW
      new THREE.Vector3(140.0, 15.2, 160.0),
      new THREE.Vector3(124.0, 7.8, 144.0),
      new THREE.Vector3(107.0, 14.4, 128.0),
      new THREE.Vector3(91.0, 7.5, 114.0),
      // Final SW Banked Curve into Brake Run & Station
      new THREE.Vector3(78.0, 11.2, 102.0),
      new THREE.Vector3(76.0, 9.2, 91.0),
      new THREE.Vector3(88.0, 6.8, 86.0),
      new THREE.Vector3(106.0, 8.2, 92.0),
      new THREE.Vector3(125.0, 5.4, 96.5),
      new THREE.Vector3(138.5, 4.1, 100.5),
    ];
    const curve = new THREE.CatmullRomCurve3(wp, true, "centripetal", 0.45);
    const totalLength = curve.getLength();

    // Sample track frames with natural lateral banking on curved turnarounds
    const trackSteps = 420;
    const leftRailPts: THREE.Vector3[] = [];
    const rightRailPts: THREE.Vector3[] = [];
    const leftStackPts: THREE.Vector3[] = [];
    const rightStackPts: THREE.Vector3[] = [];
    const catwalkPts: THREE.Vector3[] = [];
    const railHalf = 0.56;

    const getBankedFrame = (t: number) => {
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const tPrev = (t - 0.004 + 1) % 1;
      const tNext = (t + 0.004) % 1;
      const tanPrev = curve.getTangentAt(tPrev);
      const tanNext = curve.getTangentAt(tNext);
      const horizCurv =
        tanPrev.x * tanNext.z - tanPrev.z * tanNext.x;
      // Bank gently into corners (up to ~28 deg) and zero on lift/station
      const bank = THREE.MathUtils.clamp(horizCurv * 6.5, -0.48, 0.48);
      const worldUp = new THREE.Vector3(0, 1, 0);
      const flatRight = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const flatUp = new THREE.Vector3().crossVectors(flatRight, tan).normalize();
      const cosB = Math.cos(bank);
      const sinB = Math.sin(bank);
      const right = flatRight
        .clone()
        .multiplyScalar(cosB)
        .addScaledVector(flatUp, sinB)
        .normalize();
      const up = new THREE.Vector3().crossVectors(right, tan).normalize();
      return { p, tan, right, up, flatRight };
    };

    const tieMatrices: THREE.Matrix4[] = [];
    const catwalkMatrices: THREE.Matrix4[] = [];
    const handrailMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const basisMat = new THREE.Matrix4();

    for (let i = 0; i < trackSteps; i++) {
      const t = i / trackSteps;
      const { p, tan, right, up } = getBankedFrame(t);

      leftRailPts.push(p.clone().addScaledVector(right, -railHalf).addScaledVector(up, 0.14));
      rightRailPts.push(p.clone().addScaledVector(right, railHalf).addScaledVector(up, 0.14));
      leftStackPts.push(p.clone().addScaledVector(right, -railHalf));
      rightStackPts.push(p.clone().addScaledVector(right, railHalf));

      // Instanced wooden cross-ties every step (~2.5 m)
      basisMat.makeBasis(right, up, tan);
      basisMat.setPosition(p.x - up.x * 0.12, p.y - up.y * 0.12, p.z - up.z * 0.12);
      const sMat = new THREE.Matrix4().makeScale(1.65, 0.14, 0.22);
      tieMatrices.push(basisMat.clone().multiply(sMat));

      // Continuous lift-hill & brake-run maintenance catwalk + safety handrails (t ∈ [0.02..0.19] & [0.92..0.99])
      const onLiftOrBrake = (t >= 0.03 && t <= 0.175) || t >= 0.91 || t <= 0.03;
      if (onLiftOrBrake) {
        const cwCenter = p
          .clone()
          .addScaledVector(right, 1.25)
          .addScaledVector(up, -0.04);
        catwalkPts.push(cwCenter);
        const segLen = totalLength / trackSteps + 0.18;
        basisMat.makeBasis(right, up, tan);
        basisMat.setPosition(cwCenter.x, cwCenter.y, cwCenter.z);
        catwalkMatrices.push(
          basisMat.clone().multiply(new THREE.Matrix4().makeScale(0.95, 0.09, segLen)),
        );
        // Outer guardrail top rail + vertical stanchion every 2 steps
        const hrPos = cwCenter
          .clone()
          .addScaledVector(right, 0.44)
          .addScaledVector(up, 0.95);
        basisMat.makeBasis(right, up, tan);
        basisMat.setPosition(hrPos.x, hrPos.y, hrPos.z);
        handrailMatrices.push(
          basisMat.clone().multiply(new THREE.Matrix4().makeScale(0.07, 0.07, segLen)),
        );
        if (i % 2 === 0) {
          const postPos = cwCenter
            .clone()
            .addScaledVector(right, 0.44)
            .addScaledVector(up, 0.48);
          basisMat.makeBasis(right, up, tan);
          basisMat.setPosition(postPos.x, postPos.y, postPos.z);
          handrailMatrices.push(
            basisMat.clone().multiply(new THREE.Matrix4().makeScale(0.06, 0.98, 0.06)),
          );
        }
      }
    }

    const leftRailGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(leftRailPts, true),
      320,
      0.06,
      5,
      true,
    );
    const rightRailGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(rightRailPts, true),
      320,
      0.06,
      5,
      true,
    );
    const leftStackGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(leftStackPts, true),
      320,
      0.13,
      4,
      true,
    );
    const rightStackGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(rightStackPts, true),
      320,
      0.13,
      4,
      true,
    );

    // =========================================================================
    // 2. DENSE ENGINEERED INSTANCED TIMBER BENTS (225 Bents along full 1,081 m!)
    //    Grounded 100% flush to naraTerrainHeight(x, z) via concrete pier footings.
    // =========================================================================
    const bentCount = 225;
    const postMatrices: THREE.Matrix4[] = [];
    const ledgerMatrices: THREE.Matrix4[] = [];
    const braceMatrices: THREE.Matrix4[] = [];
    const footingMatrices: THREE.Matrix4[] = [];

    const prevLeftTop: THREE.Vector3[] = [];
    const prevRightTop: THREE.Vector3[] = [];

    for (let i = 0; i < bentCount; i++) {
      const t = i / bentCount;
      const { p, flatRight } = getBankedFrame(t);
      const topY = p.y - 0.16;
      const bentAngleY = -Math.atan2(flatRight.z, flatRight.x);

      // Skip bents directly inside station building footprint (station piers support track)
      if (p.x > 127.5 && p.x < 146.5 && p.z > 102.5 && p.z < 130.5) {
        prevLeftTop.push(p.clone());
        prevRightTop.push(p.clone());
        continue;
      }

      const groundCenter = naraTerrainHeight(p.x, p.z);
      const totalH = Math.max(1.2, topY - groundCenter);
      // Authentic wooden-coaster battered A-frame spread widens with height!
      const topHalf = 1.05;
      const botHalf = topHalf + Math.min(2.6, totalH * 0.085);

      for (const side of [-1, 1]) {
        const tx = p.x + flatRight.x * topHalf * side;
        const tz = p.z + flatRight.z * topHalf * side;
        const bx = p.x + flatRight.x * botHalf * side;
        const bz = p.z + flatRight.z * botHalf * side;
        const gY = naraTerrainHeight(bx, bz);
        const h = Math.max(0.8, topY - gY);

        // Battered outer timber column connecting footing -> track ledger
        const dx = tx - bx;
        const dy = topY - gY;
        const dz = tz - bz;
        const len = Math.hypot(dx, dy, dz);
        const dir = new THREE.Vector3(dx, dy, dz).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          dir,
        );
        dummy.position.set((bx + tx) * 0.5, (gY + topY) * 0.5, (bz + tz) * 0.5);
        dummy.quaternion.copy(q);
        dummy.scale.set(0.22, len, 0.22);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());

        // Concrete footing pier grounded below grade (-0.35m .. +0.35m)
        dummy.position.set(bx, gY + 0.02, bz);
        dummy.rotation.set(0, bentAngleY, 0);
        dummy.scale.set(0.58, 0.72, 0.58);
        dummy.updateMatrix();
        footingMatrices.push(dummy.matrix.clone());

        if (side === -1) prevLeftTop.push(new THREE.Vector3(tx, topY, tz));
        else prevRightTop.push(new THREE.Vector3(tx, topY, tz));
      }

      // Center vertical king-post on tall bents (> 13m)
      if (totalH > 13.0) {
        const gC = naraTerrainHeight(p.x, p.z);
        const hc = topY - gC;
        dummy.position.set(p.x, gC + hc * 0.5, p.z);
        dummy.rotation.set(0, bentAngleY, 0);
        dummy.scale.set(0.2, hc, 0.2);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());

        dummy.position.set(p.x, gC + 0.02, p.z);
        dummy.scale.set(0.52, 0.72, 0.52);
        dummy.updateMatrix();
        footingMatrices.push(dummy.matrix.clone());
      }

      // Horizontal Ledgers & Diagonal X-Bracing tiers every 2.8 m
      const tiers = Math.max(1, Math.floor(totalH / 2.85));
      for (let k = 1; k <= tiers; k++) {
        const frac = k / (tiers + 0.15);
        const yTier = groundCenter + totalH * frac;
        const spanHalf = botHalf + (topHalf - botHalf) * frac;
        dummy.position.set(p.x, yTier, p.z);
        dummy.rotation.set(0, bentAngleY, 0);
        dummy.scale.set(spanHalf * 2.08, 0.16, 0.16);
        dummy.updateMatrix();
        ledgerMatrices.push(dummy.matrix.clone());

        // X-Brace diagonals inside each bay
        if (k < tiers && totalH > 4.2) {
          const bayY = yTier + (totalH / tiers) * 0.5;
          const diagLen = Math.hypot(spanHalf * 1.9, totalH / tiers);
          const diagAng = Math.atan2(totalH / tiers, spanHalf * 1.9);
          for (const sgn of [-1, 1]) {
            dummy.position.set(p.x, bayY, p.z);
            dummy.rotation.set(0, bentAngleY, sgn * diagAng);
            dummy.scale.set(diagLen, 0.12, 0.12);
            dummy.updateMatrix();
            braceMatrices.push(dummy.matrix.clone());
          }
        }
      }
    }

    // Longitudinal horizontal stringers linking adjacent bents at mid-height (authentic Cyclone lattice!)
    for (let i = 1; i < bentCount; i++) {
      const t0 = (i - 1) / bentCount;
      const t1 = i / bentCount;
      const p0 = curve.getPointAt(t0);
      const p1 = curve.getPointAt(t1);
      if (p0.x > 138 && p0.x < 145 && p0.z > 104 && p0.z < 129) continue;
      if (p1.x > 138 && p1.x < 145 && p1.z > 104 && p1.z < 129) continue;
      const g0 = naraTerrainHeight(p0.x, p0.z);
      const h0 = p0.y - g0;
      if (h0 < 4.5) continue;
      const tiers = Math.min(5, Math.floor(h0 / 4.8));
      for (let k = 1; k <= tiers; k++) {
        const y0 = g0 + k * 4.5;
        const y1 = naraTerrainHeight(p1.x, p1.z) + k * 4.5;
        if (y0 > p0.y - 1.2 || y1 > p1.y - 1.2) continue;
        const dx = p1.x - p0.x;
        const dy = y1 - y0;
        const dz = p1.z - p0.z;
        const dLen = Math.hypot(dx, dy, dz);
        if (dLen > 8.5 || dLen < 0.5) continue;
        const q = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(dx, dy, dz).normalize(),
        );
        dummy.position.set((p0.x + p1.x) * 0.5, (y0 + y1) * 0.5, (p0.z + p1.z) * 0.5);
        dummy.quaternion.copy(q);
        dummy.scale.set(dLen + 0.1, 0.14, 0.14);
        dummy.updateMatrix();
        ledgerMatrices.push(dummy.matrix.clone());
      }
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    return {
      timberTex,
      kawaraTex,
      plasterTex,
      signTex,
      timberMat,
      darkTimberMat,
      steelRailMat,
      concreteMat,
      kawaraMat,
      plasterMat,
      glassMat,
      carCreamMat,
      carRedMat,
      signMat,
      estopMat,
      boxGeo,
      leftRailGeo,
      rightRailGeo,
      leftStackGeo,
      rightStackGeo,
      tieMatrices,
      catwalkMatrices,
      handrailMatrices,
      postMatrices,
      ledgerMatrices,
      braceMatrices,
      footingMatrices,
      totalLength,
    };
  }, []);

  const postRef = useRef<THREE.InstancedMesh>(null);
  const ledgerRef = useRef<THREE.InstancedMesh>(null);
  const braceRef = useRef<THREE.InstancedMesh>(null);
  const footingRef = useRef<THREE.InstancedMesh>(null);
  const tieRef = useRef<THREE.InstancedMesh>(null);
  const catwalkRef = useRef<THREE.InstancedMesh>(null);
  const handrailRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const apply = (
      mesh: THREE.InstancedMesh | null,
      mats: THREE.Matrix4[],
    ) => {
      if (!mesh) return;
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(postRef.current, data.postMatrices);
    apply(ledgerRef.current, data.ledgerMatrices);
    apply(braceRef.current, data.braceMatrices);
    apply(footingRef.current, data.footingMatrices);
    apply(tieRef.current, data.tieMatrices);
    apply(catwalkRef.current, data.catwalkMatrices);
    apply(handrailRef.current, data.handrailMatrices);
  }, [data]);

  useEffect(
    () => () => {
      data.timberTex.dispose();
      data.kawaraTex.dispose();
      data.plasterTex.dispose();
      data.signTex.dispose();
      data.timberMat.dispose();
      data.darkTimberMat.dispose();
      data.steelRailMat.dispose();
      data.concreteMat.dispose();
      data.kawaraMat.dispose();
      data.plasterMat.dispose();
      data.glassMat.dispose();
      data.carCreamMat.dispose();
      data.carRedMat.dispose();
      data.signMat.dispose();
      data.estopMat.dispose();
      data.boxGeo.dispose();
      data.leftRailGeo.dispose();
      data.rightRailGeo.dispose();
      data.leftStackGeo.dispose();
      data.rightStackGeo.dispose();
    },
    [data],
  );

  const stationBaseY = 2.85;
  const stationGroundY = naraTerrainHeight(137, 116);

  return (
    <group name="nara-dreamland-aska-coaster">
      {/* 1. Laminated Wooden Track Stack & Oxidized Steel Running Rails */}
      <mesh geometry={data.leftStackGeo} material={data.darkTimberMat} castShadow receiveShadow />
      <mesh geometry={data.rightStackGeo} material={data.darkTimberMat} castShadow receiveShadow />
      <mesh geometry={data.leftRailGeo} material={data.steelRailMat} />
      <mesh geometry={data.rightRailGeo} material={data.steelRailMat} />

      {/* 2. Batched Instanced Structural Timber Lattice (~225 Bents + Cross-Ties + Catwalk) */}
      <instancedMesh
        ref={postRef}
        name="aska-timber-posts"
        args={[data.boxGeo, data.timberMat, data.postMatrices.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={ledgerRef}
        name="aska-timber-ledgers"
        args={[data.boxGeo, data.timberMat, data.ledgerMatrices.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={braceRef}
        name="aska-timber-braces"
        args={[data.boxGeo, data.darkTimberMat, data.braceMatrices.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={footingRef}
        name="aska-concrete-footings"
        args={[data.boxGeo, data.concreteMat, data.footingMatrices.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={tieRef}
        name="aska-track-ties"
        args={[data.boxGeo, data.darkTimberMat, data.tieMatrices.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={catwalkRef}
        name="aska-lift-catwalk"
        args={[data.boxGeo, data.timberMat, data.catwalkMatrices.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={handrailRef}
        name="aska-lift-handrails"
        args={[data.boxGeo, data.steelRailMat, data.handrailMatrices.length]}
        frustumCulled={false}
      />

      {/* 3. ASKA TRADITIONAL JAPANESE STATION PAVILION (Accessible Platform + Ramp + Operator Room!) */}
      <group position={[136.8, 0, 116.5]} name="aska-station-building">
        {/* Concrete Substructure Plinth: Solid north half + Hollow South Mechanical Room (open west doorway z local +4.5..+9.5!) */}
        <mesh
          position={[0, (stationGroundY + stationBaseY) * 0.5 - 0.15, -5.8]}
          material={data.concreteMat}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[17.8, stationBaseY - stationGroundY + 0.3, 14.8]} />
        </mesh>
        {/* Hollow South Mechanical Room Floor & Retaining Walls (y = 0.85m, open doorway on west face!) */}
        <mesh position={[0, 0.72, 7.2]} material={data.concreteMat} receiveShadow>
          <boxGeometry args={[17.8, 0.28, 11.8]} />
        </mesh>
        <mesh position={[0, 1.8, 12.8]} material={data.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[17.8, 2.2, 0.45]} />
        </mesh>
        <mesh position={[5.6, 1.8, 7.2]} material={data.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[6.6, 2.2, 11.4]} />
        </mesh>
        <mesh position={[-8.7, 1.8, 2.7]} material={data.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 2.2, 2.4]} />
        </mesh>
        <mesh position={[-8.7, 1.8, 11.5]} material={data.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, 2.2, 2.8]} />
        </mesh>

        {/* Walkable Timber Boarding Platform Deck (y = 2.85m) */}
        <mesh position={[0, stationBaseY - 0.08, 0]} material={data.timberMat} receiveShadow>
          <boxGeometry args={[17.6, 0.16, 26.2]} />
        </mesh>

        {/* Accessible Covered Queue Access Ramp (x = 118..129 in world -> -18.8..-7.8 local, z = 110..115 -> -6.5..-1.5) */}
        <group position={[-13.3, 0, -4.0]}>
          {/* Sloped Ramp Deck rising from y = 0.72 -> 2.85 over 11.0m */}
          <mesh
            position={[0, 1.72, 0]}
            rotation={[0, 0, Math.atan2(2.13, 11.0)]}
            material={data.timberMat}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[11.4, 0.24, 5.8]} />
          </mesh>
          {/* Solid Concrete Ramp Side Support Walls */}
          {[-2.85, 2.85].map((rz) => (
            <mesh
              key={`ramp-wall-${rz}`}
              position={[0, 0.9, rz]}
              material={data.concreteMat}
              receiveShadow
              castShadow
            >
              <boxGeometry args={[11.2, 2.2, 0.26]} />
            </mesh>
          ))}
          {/* Ramp Timber Guardrails */}
          {[-2.8, 2.8].map((rz) => (
            <mesh
              key={`ramp-rail-${rz}`}
              position={[0, 2.65, rz]}
              rotation={[0, 0, Math.atan2(2.13, 11.0)]}
              material={data.darkTimberMat}
              castShadow
            >
              <boxGeometry args={[11.4, 0.14, 0.14]} />
            </mesh>
          ))}
        </group>

        {/* Heavy Cypress Station Columns supporting the Irimoya Tile Roof */}
        {[-8.2, 0.4, 8.2].map((cx) =>
          [-12.0, -4.0, 4.0, 12.0].map((cz) => (
            <mesh
              key={`st-col-${cx}-${cz}`}
              position={[cx, stationBaseY + 2.65, cz]}
              material={data.darkTimberMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.42, 5.3, 0.42]} />
            </mesh>
          )),
        )}

        {/* Exposed Timber Eave Beams & Roof Trusses */}
        {[-12.0, -4.0, 4.0, 12.0].map((cz) => (
          <mesh
            key={`st-tie-${cz}`}
            position={[0, stationBaseY + 5.1, cz]}
            material={data.darkTimberMat}
            castShadow
          >
            <boxGeometry args={[17.2, 0.36, 0.34]} />
          </mesh>
        ))}

        {/* Pitched Japanese Irimoya-Zukuri Kawara Tile Roof (Sloped East & West Roof Planes + Gable Ridge!) */}
        <mesh
          position={[-4.9, stationBaseY + 6.35, 0]}
          rotation={[0, 0, 0.34]}
          material={data.kawaraMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[11.4, 0.32, 28.6]} />
        </mesh>
        <mesh
          position={[4.9, stationBaseY + 6.35, 0]}
          rotation={[0, 0, -0.34]}
          material={data.kawaraMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[11.4, 0.32, 28.6]} />
        </mesh>
        {/* Ornamental Ceramic Main Ridge Beam (O-mune) */}
        <mesh position={[0, stationBaseY + 8.35, 0]} material={data.kawaraMat} castShadow>
          <boxGeometry args={[0.75, 0.72, 27.4]} />
        </mesh>
        {/* Front & Rear Plaster Gable Pediments */}
        {[-12.6, 12.6].map((gz) => (
          <mesh
            key={`gable-${gz}`}
            position={[0, stationBaseY + 6.45, gz]}
            material={data.plasterMat}
            castShadow
          >
            <boxGeometry args={[12.5, 2.3, 0.35]} />
          </mesh>
        ))}

        {/* Authentic Weathered Japanese Entrance Signboard ("木製コースター 飛鳥 / ASKA") */}
        <mesh
          position={[-8.72, stationBaseY + 4.35, -4.0]}
          rotation={[0, -Math.PI / 2, 0]}
          material={data.signMat}
          castShadow
        >
          <boxGeometry args={[6.4, 1.8, 0.14]} />
        </mesh>

        {/* Accessible Operator Control Room (local x ∈ [-7.8, -2.2], z ∈ [4.5, 11.8], open doorway on north side!) */}
        <group position={[-5.0, stationBaseY, 8.2]} name="aska-operator-booth">
          {/* West Wall */}
          <mesh position={[-2.6, 1.5, 0]} material={data.plasterMat} castShadow receiveShadow>
            <boxGeometry args={[0.25, 3.0, 7.2]} />
          </mesh>
          {/* South End Wall */}
          <mesh position={[0, 1.5, 3.6]} material={data.plasterMat} castShadow receiveShadow>
            <boxGeometry args={[5.4, 3.0, 0.25]} />
          </mesh>
          {/* East Observation Wall facing coaster track (waist wall + glass window + header) */}
          <mesh position={[2.6, 0.55, 0.8]} material={data.plasterMat} castShadow receiveShadow>
            <boxGeometry args={[0.25, 1.1, 5.4]} />
          </mesh>
          <mesh position={[2.6, 1.75, 0.8]} material={data.glassMat}>
            <boxGeometry args={[0.08, 1.35, 5.2]} />
          </mesh>
          <mesh position={[2.6, 2.72, 0]} material={data.plasterMat} castShadow>
            <boxGeometry args={[0.28, 0.58, 7.2]} />
          </mesh>
          {/* Booth Ceiling */}
          <mesh position={[0, 3.02, 0]} material={data.darkTimberMat} receiveShadow>
            <boxGeometry args={[5.5, 0.16, 7.4]} />
          </mesh>
          {/* Dispatch Control Console & Red E-Stop Mushroom Button */}
          <mesh position={[1.55, 0.52, 0.6]} material={data.steelRailMat} castShadow receiveShadow>
            <boxGeometry args={[0.95, 1.04, 3.4]} />
          </mesh>
          <mesh position={[1.55, 1.1, 0.2]} material={data.estopMat}>
            <cylinderGeometry args={[0.09, 0.09, 0.12, 12]} />
          </mesh>
        </group>

        {/* Rusted Track-Side Air Gates & Safety Guardrail (separates platform from track trough) */}
        <mesh position={[2.8, stationBaseY + 0.55, 0]} material={data.steelRailMat} castShadow>
          <boxGeometry args={[0.12, 1.05, 24.0]} />
        </mesh>
        {[-10, -7, -4, -1, 2, 5, 8].map((gz) => (
          <mesh
            key={`gate-post-${gz}`}
            position={[2.8, stationBaseY + 0.6, gz]}
            material={data.steelRailMat}
          >
            <boxGeometry args={[0.16, 1.2, 0.16]} />
          </mesh>
        ))}

        {/* Abandoned 4-Car Wooden Cyclone Coaster Train Parked on Station Track (x = +4.7 local = 141.5 world!) */}
        {[-6.5, -2.5, 1.5, 5.5].map((cz, ci) => (
          <group key={`aska-car-${ci}`} position={[4.7, stationBaseY + 1.05, cz]}>
            <mesh position={[0, 0.42, 0]} material={data.carCreamMat} castShadow receiveShadow>
              <boxGeometry args={[1.38, 0.78, 3.25]} />
            </mesh>
            <mesh position={[0, 0.72, 0]} material={data.carRedMat}>
              <boxGeometry args={[1.42, 0.2, 3.28]} />
            </mesh>
            {/* Dark padded seats & rusted lap bars */}
            <mesh position={[0, 0.65, -0.7]} material={data.darkTimberMat}>
              <boxGeometry args={[1.1, 0.45, 0.65]} />
            </mesh>
            <mesh position={[0, 0.65, 0.7]} material={data.darkTimberMat}>
              <boxGeometry args={[1.1, 0.45, 0.65]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
