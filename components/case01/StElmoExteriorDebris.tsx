
"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { stElmoTerrainHeight, evalTrailAt } from "./StElmoLocationTerrain";
import { windUniforms } from "./StElmoExteriorWeathering";

function seededPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * ST. ELMO PROCEDURAL EXTERIOR GROUND DEBRIS & UNDERSTORY SCATTERS
 *
 * 1. Wind-swayed pine needle & twig carpet:
 *    - Thousands of instanced planes shifting dynamically in vertex shader with sin(uTime)
 * 2. Jagged wet barnacles & coastal pebbles:
 *    - Concentrated near the water line / rocky shoreline (Z: 18 - 38m, Y: -6.0 to -1.0m)
 *    - Highly specular (roughness: 0.06)
 * 3. Fallen rotting leaves & soggy debris:
 *    - Clustered densely around the base of the keeper's house walls
 *    - Ultra-wet specular glint (roughness: 0.05) when illuminated by flashlight
 *    - Safe grounding & trail avoidance (evalTrailAt(x, z).inPath).
 */

export default function StElmoExteriorDebrisScatter() {

  const { pineMatrices, twigMatrices, barnacleMatrices, houseLeafMatrices } = useMemo(() => {
    const prng = seededPRNG(19420314);

    const pineMatList: THREE.Matrix4[] = [];
    const twigMatList: THREE.Matrix4[] = [];
    const barnacleMatList: THREE.Matrix4[] = [];
    const houseLeafMatList: THREE.Matrix4[] = [];

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);

    // 1. PINE NEEDLES & TWIGS: Forest floor coverage
    const candidates = 6000;
    for (let i = 0; i < candidates; i++) {
      const x = -55 + prng() * 100;
      const z = -80 + prng() * 95;

      const trail = evalTrailAt(x, z);
      if (trail.inPath) {
        if (trail.normalizedDist < 0.88 || prng() > 0.06) continue;
      }

      // Avoid inside house footprint
      if (x > -10.5 && x < 3.5 && z > -8.5 && z < 7.5) continue;
      // Avoid lighthouse base
      if (Math.hypot(x - 13.156, z - 9.99) < 4.2) continue;

      const y = stElmoTerrainHeight(x, z);
      if (y < -3.5) continue;

      const delta = 0.35;
      const hL = stElmoTerrainHeight(x - delta, z);
      const hR = stElmoTerrainHeight(x + delta, z);
      const hD = stElmoTerrainHeight(x, z - delta);
      const hU = stElmoTerrainHeight(x, z + delta);
      const norm = new THREE.Vector3(hL - hR, 2 * delta, hD - hU).normalize();
      if (norm.y < 0.65) continue;

      const quat = new THREE.Quaternion().setFromUnitVectors(up, norm);
      const yawQuat = new THREE.Quaternion().setFromAxisAngle(norm, prng() * Math.PI * 2);
      quat.multiply(yawQuat);

      dummy.position.set(x, y + 0.012, z);
      dummy.quaternion.copy(quat);

      const roll = prng();
      if (roll < 0.68) {
        // Pine needle fan plane
        const scale = 0.75 + prng() * 0.55;
        dummy.scale.set(scale, scale * 0.45, scale);
        dummy.updateMatrix();
        pineMatList.push(dummy.matrix.clone());
      } else {
        // Fallen twig
        const scaleX = 0.8 + prng() * 0.7;
        const scaleZ = 0.4 + prng() * 0.5;
        dummy.scale.set(scaleX, 0.4, scaleZ);
        dummy.updateMatrix();
        twigMatList.push(dummy.matrix.clone());
      }
    }

    // 2. JAGGED WET BARNACLES & PEBBLES: Shoreline water line zone
    for (let i = 0; i < 900; i++) {
      const x = -35 + prng() * 65;
      const z = 18.0 + prng() * 20.0; // Coastal cliff & boulder waterline
      const y = stElmoTerrainHeight(x, z);
      if (y < -6.5 || y > 1.2) continue; // water line band

      const delta = 0.35;
      const hL = stElmoTerrainHeight(x - delta, z);
      const hR = stElmoTerrainHeight(x + delta, z);
      const hD = stElmoTerrainHeight(x, z - delta);
      const hU = stElmoTerrainHeight(x, z + delta);
      const norm = new THREE.Vector3(hL - hR, 2 * delta, hD - hU).normalize();

      dummy.position.set(x, y + 0.015, z);
      dummy.quaternion.setFromUnitVectors(up, norm);
      const scale = 0.6 + prng() * 0.8;
      dummy.scale.set(scale, scale * (0.8 + prng() * 0.5), scale);
      dummy.updateMatrix();
      barnacleMatList.push(dummy.matrix.clone());
    }

    // 3. ROTTING FOLIAGE & SOGGY DEBRIS: Around Keeper's House walls
    // House perimeter: x in [-11.0, 3.8], z in [-9.0, 8.0]
    for (let i = 0; i < 650; i++) {
      let x = 0;
      let z = 0;
      const wallSide = Math.floor(prng() * 4);
      if (wallSide === 0) {
        // South wall
        x = -10.5 + prng() * 14.0;
        z = -8.2 + (prng() - 0.5) * 1.5;
      } else if (wallSide === 1) {
        // North wall
        x = -10.5 + prng() * 14.0;
        z = 7.4 + (prng() - 0.5) * 1.5;
      } else if (wallSide === 2) {
        // West wall
        x = -10.8 + (prng() - 0.5) * 1.5;
        z = -8.0 + prng() * 15.5;
      } else {
        // East wall (around porch)
        x = 3.4 + (prng() - 0.5) * 1.5;
        z = -7.5 + prng() * 15.0;
      }

      const y = stElmoTerrainHeight(x, z);
      dummy.position.set(x, y + 0.010, z);
      dummy.rotation.set((prng() - 0.5) * 0.2, prng() * Math.PI * 2, (prng() - 0.5) * 0.2);
      const scale = 0.55 + prng() * 0.65;
      dummy.scale.set(scale, scale * 0.35, scale);
      dummy.updateMatrix();
      houseLeafMatList.push(dummy.matrix.clone());
    }

    return {
      pineMatrices: pineMatList,
      twigMatrices: twigMatList,
      barnacleMatrices: barnacleMatList,
      houseLeafMatrices: houseLeafMatList,
    };
  }, []);

  // Geometry: Pine needle fan
  const pineGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const colors: number[] = [];
    const colorA = new THREE.Color(0x351f0f);
    const colorB = new THREE.Color(0x4c2f14);
    const pineRng = seededPRNG(0x5e1a7);

    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI + (pineRng() - 0.5) * 0.3;
      const len = 0.09 + pineRng() * 0.04;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const nx = -sin * 0.005;
      const nz = cos * 0.005;

      positions.push(
        -cos * len * 0.5 - nx, 0.002, -sin * len * 0.5 - nz,
        cos * len * 0.5 - nx, 0.002, sin * len * 0.5 - nz,
        cos * len * 0.5 + nx, 0.002, sin * len * 0.5 + nz,

        -cos * len * 0.5 - nx, 0.002, -sin * len * 0.5 - nz,
        cos * len * 0.5 + nx, 0.002, sin * len * 0.5 + nz,
        -cos * len * 0.5 + nx, 0.002, -sin * len * 0.5 + nz
      );

      const col = (i % 2 === 0) ? colorA : colorB;
      for (let v = 0; v < 6; v++) {
        colors.push(col.r, col.g, col.b);
      }
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Geometry: Twig
  const twigGeometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.007, 0.012, 0.22, 5);
    geo.rotateZ(Math.PI / 2);
    return geo;
  }, []);

  // Geometry: Barnacle / coastal pebble cluster
  const barnacleGeometry = useMemo(() => {
    const geo = new THREE.ConeGeometry(0.024, 0.038, 5);
    geo.scale(1.2, 0.7, 1.1);
    return geo;
  }, []);

  // Geometry: Decaying leaf quad
  const leafGeometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.075, 0.048, 2, 2);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, (Math.sin(x * 35) + Math.cos(z * 45)) * 0.006);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Materials with wind sway shader
  const pineMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.08,
      depthWrite: true,
    });
    mat.customProgramCacheKey = () => "pine-needle-sway-v2";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uExteriorWindTime;
      shader.vertexShader = shader.vertexShader.replace(
        "void main() {",
        `
        uniform float uTime;
        void main() {
        `
      ).replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        // Subtle wind-swayed needle vibration
        float needleSway = sin(uTime * 3.2 + position.x * 12.0 + position.z * 10.0) * 0.008;
        transformed.x += needleSway;
        transformed.z += needleSway * 0.6;
        `
      );
    };
    return mat;
  }, []);

  const twigMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: 0x221810,
      roughness: 0.30,
      metalness: 0.05,
      depthWrite: true,
    });
  }, []);

  // Barnacles & pebbles: highly specular wet basalt
  const barnacleMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: 0x1b1e22,
      roughness: 0.06, // High specular wet reflections
      metalness: 0.18,
      depthWrite: true,
    });
  }, []);

  // Soggy rotting leaves: ultra-wet glint under flashlight (roughness: 0.05)
  const houseLeafMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: 0x362012, // Dark rotting humus
      roughness: 0.05, // Glints like soggy, decaying matter
      metalness: 0.16,
      side: THREE.DoubleSide,
      depthWrite: true,
    });
  }, []);

  return (
    <group name="st-elmo-exterior-debris-scatter">
      {pineMatrices.length > 0 && (
        <instancedMesh
          args={[pineGeometry, pineMaterial, pineMatrices.length]}
          receiveShadow
          onUpdate={(self) => {
            for (let i = 0; i < pineMatrices.length; i++) {
              self.setMatrixAt(i, pineMatrices[i]);
            }
            self.instanceMatrix.needsUpdate = true;
            self.computeBoundingSphere();
          }}
        />
      )}

      {twigMatrices.length > 0 && (
        <instancedMesh
          args={[twigGeometry, twigMaterial, twigMatrices.length]}
          receiveShadow
          onUpdate={(self) => {
            for (let i = 0; i < twigMatrices.length; i++) {
              self.setMatrixAt(i, twigMatrices[i]);
            }
            self.instanceMatrix.needsUpdate = true;
            self.computeBoundingSphere();
          }}
        />
      )}

      {barnacleMatrices.length > 0 && (
        <instancedMesh
          args={[barnacleGeometry, barnacleMaterial, barnacleMatrices.length]}
          receiveShadow
          onUpdate={(self) => {
            for (let i = 0; i < barnacleMatrices.length; i++) {
              self.setMatrixAt(i, barnacleMatrices[i]);
            }
            self.instanceMatrix.needsUpdate = true;
            self.computeBoundingSphere();
          }}
        />
      )}

      {houseLeafMatrices.length > 0 && (
        <instancedMesh
          args={[leafGeometry, houseLeafMaterial, houseLeafMatrices.length]}
          receiveShadow
          onUpdate={(self) => {
            for (let i = 0; i < houseLeafMatrices.length; i++) {
              self.setMatrixAt(i, houseLeafMatrices[i]);
            }
            self.instanceMatrix.needsUpdate = true;
            self.computeBoundingSphere();
          }}
        />
      )}
    </group>
  );
}



