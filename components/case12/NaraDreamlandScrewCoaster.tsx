"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { naraTerrainHeight } from "./naraLayout";
import { createSignTexture, createWeatheredPlasterTexture } from "./naraMaterials";

/**
 * Georeferenced Arrow Development / Dynamics Double Corkscrew: SCREW COASTER (スクリューコースター)
 * Verified RCDB #4979 / #1243 specs: 382.0 m continuous steel track, ~21 m height, 2 consecutive
 * 360° helical corkscrew inversions, weathered pale seafoam/white tubular rails & Arrow A-frame pylons,
 * blue-and-white Arrow train, located at GSI 2008 coordinates: Center (146, -2), Station (126, +19).
 */
export function NaraDreamlandScrewCoaster() {
  const data = useMemo(() => {
    const plasterTex = createWeatheredPlasterTexture("#d0d5d4", "#555852", 802, 2, 2);
    const signTex = createSignTexture(
      "スクリューコースター",
      "ARROW DOUBLE CORKSCREW",
      "#214156",
      "#e8edf0",
      "#8cb0c2",
    );

    const railWhiteMat = new THREE.MeshStandardMaterial({
      color: "#cfd7d4", // Weathered faded pale seafoam-white steel track
      roughness: 0.64,
      metalness: 0.42,
    });
    const spineTealMat = new THREE.MeshStandardMaterial({
      color: "#8aa49e", // Faded Arrow mint-grey spine & crossties
      roughness: 0.72,
      metalness: 0.46,
    });
    const pylonSteelMat = new THREE.MeshStandardMaterial({
      color: "#8b9296",
      roughness: 0.74,
      metalness: 0.52,
    });
    const rustSteelMat = new THREE.MeshStandardMaterial({
      color: "#5b4436",
      roughness: 0.86,
      metalness: 0.42,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: "#77746c",
      roughness: 0.92,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      map: plasterTex,
      roughness: 0.82,
      metalness: 0.08,
    });
    const trainBlueMat = new THREE.MeshStandardMaterial({
      color: "#366891",
      roughness: 0.62,
      metalness: 0.25,
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.76,
    });

    // =========================================================================
    // 1. CONTINUOUS CLOSED-LOOP 382 m ARROW CORKSCREW TRACK CURVE
    //    Station at (129.5, 2.85, 11..27), Lift climbs NNW, drops into 2 helical corkscrews!
    // =========================================================================
    const pts: THREE.Vector3[] = [
      // Station straight (heading -Z)
      new THREE.Vector3(129.5, 2.9, 25.0),
      new THREE.Vector3(129.5, 2.9, 13.0),
      // Straight Chain Lift Hill ascending to 21.5 m peak
      new THREE.Vector3(132.5, 5.2, 4.0),
      new THREE.Vector3(138.0, 11.2, -5.0),
      new THREE.Vector3(143.5, 17.4, -14.0),
      new THREE.Vector3(149.0, 21.8, -23.0), // 21.8m Lift Peak!
      // Elevated 180-deg Turnaround
      new THREE.Vector3(156.5, 21.4, -28.0),
      new THREE.Vector3(164.0, 19.6, -24.5),
      new THREE.Vector3(166.0, 14.5, -16.0),
      // Sweeping Curved First Drop into Corkscrew Entry
      new THREE.Vector3(163.5, 7.6, -6.0),
      new THREE.Vector3(158.0, 5.8, 3.0),
    ];

    // Two True Consecutive 360-deg Helical Corkscrew Inversions advancing along (-0.72, 0, -0.69)!
    // Center line runs from (154, 10.6, 4) -> (134, 10.6, -16) over the midway!
    const corkSteps = 32;
    const cStart = new THREE.Vector3(155.0, 10.2, 4.5);
    const cDir = new THREE.Vector3(-0.68, 0, -0.73).normalize();
    const cRight = new THREE.Vector3(-cDir.z, 0, cDir.x);
    const cRadius = 4.1;
    for (let i = 1; i <= corkSteps; i++) {
      const u = i / corkSteps;
      const ang = -Math.PI * 0.5 + u * Math.PI * 4.0; // Two full 360 inversions starting at bottom!
      const along = u * 27.0;
      const p = cStart
        .clone()
        .addScaledVector(cDir, along)
        .addScaledVector(cRight, Math.cos(ang) * cRadius);
      p.y = 10.2 + Math.sin(ang) * cRadius;
      pts.push(p);
    }

    // Exit Corkscrew -> Elevated Banked Return Helix -> Brake Run back to Station!
    pts.push(
      new THREE.Vector3(132.5, 6.4, -18.5),
      new THREE.Vector3(124.5, 9.8, -21.0),
      new THREE.Vector3(119.0, 10.6, -13.0),
      new THREE.Vector3(120.5, 7.8, -2.0),
      new THREE.Vector3(124.0, 4.8, 9.5),
      new THREE.Vector3(127.0, 3.4, 21.5),
      new THREE.Vector3(129.5, 3.0, 29.0),
    );

    const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5);

    // Compute continuous Frenet-smoothed up vectors (so rails twist smoothly through the 2 corkscrews!)
    const segs = 280;
    const leftPts: THREE.Vector3[] = [];
    const rightPts: THREE.Vector3[] = [];
    const spinePts: THREE.Vector3[] = [];
    const tieMatrices: THREE.Matrix4[] = [];
    const pylonMatrices: THREE.Matrix4[] = [];
    const footingMatrices: THREE.Matrix4[] = [];
    const catwalkMatrices: THREE.Matrix4[] = [];

    const basisMat = new THREE.Matrix4();
    const dummy = new THREE.Object3D();

    // Estimate corkscrew parameter window by index proportion
    const corkStartT = 10 / pts.length;
    const corkEndT = (10 + corkSteps) / pts.length;

    const getFrame = (t: number) => {
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      let up: THREE.Vector3;

      if (t >= corkStartT && t <= corkEndT) {
        // Inside double corkscrew: point track "up" inward toward corkscrew helix axis!
        const u = (t - corkStartT) / (corkEndT - corkStartT);
        const axisPt = cStart.clone().addScaledVector(cDir, u * 27.0);
        axisPt.y = 10.2;
        up = axisPt.sub(p).normalize();
      } else {
        // Upright with smooth corner banking
        const tPrev = (t - 0.005 + 1) % 1;
        const tNext = (t + 0.005) % 1;
        const p0 = curve.getTangentAt(tPrev);
        const p1 = curve.getTangentAt(tNext);
        const bank = THREE.MathUtils.clamp((p0.x * p1.z - p0.z * p1.x) * 7.0, -0.55, 0.55);
        const fr = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
        const fu = new THREE.Vector3().crossVectors(fr, tan).normalize();
        up = fu.multiplyScalar(Math.cos(bank)).addScaledVector(fr, -Math.sin(bank)).normalize();
      }
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      up = new THREE.Vector3().crossVectors(right, tan).normalize();
      return { p, tan, right, up };
    };

    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const { p, tan, right, up } = getFrame(t);
      const railHalf = 0.55;
      leftPts.push(p.clone().addScaledVector(right, -railHalf));
      rightPts.push(p.clone().addScaledVector(right, railHalf));
      spinePts.push(p.clone().addScaledVector(up, -0.45));

      // Arrow tubular steel crossties every step
      basisMat.makeBasis(right, up, tan);
      const tiePos = p.clone().addScaledVector(up, -0.22);
      basisMat.setPosition(tiePos.x, tiePos.y, tiePos.z);
      tieMatrices.push(
        basisMat.clone().multiply(new THREE.Matrix4().makeScale(1.22, 0.32, 0.1)),
      );

      // Lift-hill maintenance catwalk & handrail (t ∈ [0.04..0.16])
      if (t >= 0.035 && t <= 0.165) {
        const cw = p.clone().addScaledVector(right, 1.05).addScaledVector(up, -0.15);
        basisMat.makeBasis(right, up, tan);
        basisMat.setPosition(cw.x, cw.y, cw.z);
        catwalkMatrices.push(
          basisMat.clone().multiply(new THREE.Matrix4().makeScale(0.75, 0.08, 1.55)),
        );
      }

      // Grounded Arrow A-Frame & Tubular Support Columns (every 7 steps, strictly attached to spine!)
      if (i % 7 === 0) {
        const spine = p.clone().addScaledVector(up, -0.45);
        // Skip columns directly inside station building (station deck supports track)
        if (spine.x > 125 && spine.x < 133 && spine.z > 10 && spine.z < 28) continue;

        const gY = naraTerrainHeight(spine.x, spine.z);
        const h = spine.y - gY;
        if (h < 1.0) continue;

        // If inside upper half of corkscrew, angle twin A-frame legs outward to clear the corkscrew envelope!
        const spread = h > 10 ? 1.85 : 1.05;
        const flatR = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        for (const side of [-1, 1]) {
          const bx = spine.x + flatR.x * spread * side;
          const bz = spine.z + flatR.z * spread * side;
          const bgY = naraTerrainHeight(bx, bz);
          const dx = spine.x - bx;
          const dy = spine.y - bgY;
          const dz = spine.z - bz;
          const len = Math.hypot(dx, dy, dz);
          const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(dx, dy, dz).normalize(),
          );
          dummy.position.set((bx + spine.x) * 0.5, (bgY + spine.y) * 0.5, (bz + spine.z) * 0.5);
          dummy.quaternion.copy(q);
          dummy.scale.set(0.28, len, 0.28);
          dummy.updateMatrix();
          pylonMatrices.push(dummy.matrix.clone());

          // Concrete footing grounded at bgY
          dummy.position.set(bx, bgY + 0.05, bz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.95, 0.65, 0.95);
          dummy.updateMatrix();
          footingMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const leftRailGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(leftPts, true),
      260,
      0.08,
      6,
      true,
    );
    const rightRailGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(rightPts, true),
      260,
      0.08,
      6,
      true,
    );
    const spineGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(spinePts, true),
      260,
      0.16,
      7,
      true,
    );

    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    return {
      plasterTex,
      signTex,
      railWhiteMat,
      spineTealMat,
      pylonSteelMat,
      rustSteelMat,
      concreteMat,
      canopyMat,
      trainBlueMat,
      signMat,
      leftRailGeo,
      rightRailGeo,
      spineGeo,
      cylGeo,
      boxGeo,
      tieMatrices,
      pylonMatrices,
      footingMatrices,
      catwalkMatrices,
    };
  }, []);

  const tieRef = useRef<THREE.InstancedMesh>(null);
  const pylonRef = useRef<THREE.InstancedMesh>(null);
  const footRef = useRef<THREE.InstancedMesh>(null);
  const cwRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const apply = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh) return;
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(tieRef.current, data.tieMatrices);
    apply(pylonRef.current, data.pylonMatrices);
    apply(footRef.current, data.footingMatrices);
    apply(cwRef.current, data.catwalkMatrices);
  }, [data]);

  useEffect(
    () => () => {
      data.plasterTex.dispose();
      data.signTex.dispose();
      data.railWhiteMat.dispose();
      data.spineTealMat.dispose();
      data.pylonSteelMat.dispose();
      data.rustSteelMat.dispose();
      data.concreteMat.dispose();
      data.canopyMat.dispose();
      data.trainBlueMat.dispose();
      data.signMat.dispose();
      data.leftRailGeo.dispose();
      data.rightRailGeo.dispose();
      data.spineGeo.dispose();
      data.cylGeo.dispose();
      data.boxGeo.dispose();
    },
    [data],
  );

  const stY = 1.95;
  const gY = naraTerrainHeight(126, 19);

  return (
    <group name="nara-dreamland-screw-coaster">
      {/* 1. Complete Closed-Loop Arrow Double Corkscrew Track (Spine + Twin Tubular Rails) */}
      <mesh geometry={data.leftRailGeo} material={data.railWhiteMat} castShadow receiveShadow />
      <mesh geometry={data.rightRailGeo} material={data.railWhiteMat} castShadow receiveShadow />
      <mesh geometry={data.spineGeo} material={data.spineTealMat} castShadow receiveShadow />

      {/* 2. Instanced Arrow Steel Crossties, Grounded A-Frame Pylons, Footings & Lift Catwalk */}
      <instancedMesh
        ref={tieRef}
        name="screw-crossties"
        args={[data.boxGeo, data.spineTealMat, data.tieMatrices.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={pylonRef}
        name="screw-steel-pylons"
        args={[data.cylGeo, data.pylonSteelMat, data.pylonMatrices.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={footRef}
        name="screw-footings"
        args={[data.boxGeo, data.concreteMat, data.footingMatrices.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={cwRef}
        name="screw-lift-catwalk"
        args={[data.boxGeo, data.rustSteelMat, data.catwalkMatrices.length]}
        frustumCulled={false}
      />

      {/* 3. Accessible Screw Coaster Station & Operator Booth (126.4, 1.95, 19.0) */}
      <group position={[126.4, 0, 19.0]} name="screw-coaster-station">
        {/* Concrete Substructure Grounded Flush into Terrain */}
        <mesh
          position={[0, (gY + stY) * 0.5 - 0.1, 0]}
          material={data.concreteMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[12.4, stY - gY + 0.25, 17.5]} />
        </mesh>

        {/* Accessible Concrete Entry Stairs (x = 114.5..121 -> local -11.9..-5.4) */}
        <group position={[-8.6, 0, -0.2]}>
          <mesh
            position={[0, 1.0, 0]}
            rotation={[0, 0, Math.atan2(1.83, 6.5)]}
            material={data.concreteMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[6.9, 0.28, 5.2]} />
          </mesh>
          {[-2.5, 2.5].map((rz) => (
            <mesh key={`sc-st-w-${rz}`} position={[0, 0.72, rz]} material={data.concreteMat}>
              <boxGeometry args={[6.6, 1.65, 0.26]} />
            </mesh>
          ))}
        </group>

        {/* Steel-Truss Pitched Station Canopy */}
        {[-5.6, 5.6].map((cx) =>
          [-7.5, 0, 7.5].map((cz) => (
            <mesh
              key={`sc-col-${cx}-${cz}`}
              position={[cx, stY + 2.25, cz]}
              material={data.pylonSteelMat}
              castShadow
            >
              <cylinderGeometry args={[0.16, 0.18, 4.5, 8]} />
            </mesh>
          )),
        )}
        <mesh
          position={[-3.2, stY + 4.85, 0]}
          rotation={[0, 0, 0.16]}
          material={data.canopyMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[7.2, 0.22, 18.6]} />
        </mesh>
        <mesh
          position={[3.2, stY + 4.85, 0]}
          rotation={[0, 0, -0.16]}
          material={data.canopyMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[7.2, 0.22, 18.6]} />
        </mesh>

        {/* Weathered Japanese Signboard ("スクリューコースター") */}
        <mesh
          position={[-5.9, stY + 3.6, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          material={data.signMat}
          castShadow
        >
          <boxGeometry args={[6.0, 1.65, 0.14]} />
        </mesh>

        {/* Accessible Hollow Operator Control Booth on South End of Platform (open north doorway!) */}
        <group position={[-3.2, stY, 5.8]} name="screw-operator-booth">
          <mesh position={[-1.9, 1.35, 0]} material={data.canopyMat} castShadow receiveShadow>
            <boxGeometry args={[0.25, 2.7, 3.6]} />
          </mesh>
          <mesh position={[0, 1.35, 1.75]} material={data.canopyMat} castShadow receiveShadow>
            <boxGeometry args={[3.9, 2.7, 0.25]} />
          </mesh>
          <mesh position={[1.9, 0.55, 0]} material={data.canopyMat} castShadow receiveShadow>
            <boxGeometry args={[0.25, 1.1, 3.6]} />
          </mesh>
          <mesh position={[1.9, 2.35, 0]} material={data.canopyMat} castShadow>
            <boxGeometry args={[0.25, 0.7, 3.6]} />
          </mesh>
          <mesh position={[0, 2.75, 0]} material={data.canopyMat}>
            <boxGeometry args={[4.0, 0.16, 3.7]} />
          </mesh>
          {/* Dispatch Console Table facing coaster track */}
          <mesh position={[1.15, 0.52, 0.2]} material={data.rustSteelMat} castShadow>
            <boxGeometry args={[0.75, 1.02, 2.2]} />
          </mesh>
        </group>

        {/* Track Guardrail */}
        <mesh position={[1.7, stY + 0.55, 0]} material={data.rustSteelMat}>
          <boxGeometry args={[0.12, 1.05, 16.0]} />
        </mesh>

        {/* Abandoned Blue-and-White Arrow Corkscrew Train on Station Track (x = +3.1 local = 129.5 world) */}
        {[-4.2, -1.4, 1.4, 4.2].map((cz, ci) => (
          <group key={`arrow-car-${ci}`} position={[3.1, stY + 1.0, cz]}>
            <mesh position={[0, 0.36, 0]} material={data.trainBlueMat} castShadow receiveShadow>
              <boxGeometry args={[1.25, 0.72, 2.45]} />
            </mesh>
            <mesh position={[0, 0.52, 0]} material={data.railWhiteMat}>
              <boxGeometry args={[1.28, 0.14, 2.48]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
