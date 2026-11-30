"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { naraFloorHeight, naraTerrainHeight } from "./naraLayout";
import {
  createBrickPromenadeTexture,
  createStoneAshlarTexture,
} from "./naraMaterials";

export { naraFloorHeight, naraTerrainHeight };

const GLSL_NOISE = `
float nHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float nVal(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(nHash(i),nHash(i+vec2(1,0)),f.x),mix(nHash(i+vec2(0,1)),nHash(i+vec2(1,1)),f.x),f.y);}
float nFbm(vec2 p){return nVal(p)*0.52+nVal(p*2.12+vec2(4.1,1.7))*0.30+nVal(p*4.55+vec2(8.3,5.2))*0.18;}
`;

/**
 * Georeferenced GSI DEM5A continuous terrain & engineered amusement-park grading
 * for Nara Dreamland (c. 2013–2014). Zero vertical roadbed artifacts or void holes!
 */
export function NaraDreamlandTerrain() {
  const data = useMemo(() => {
    // 1. Continuous Indexed Terrain Grid matching naraTerrainHeight(x, z) 1:1 (full Horen hillside coverage!)
    const minX = -340;
    const maxX = 370;
    const minZ = -330;
    const maxZ = 370;
    const step = 3.0;
    const nx = Math.ceil((maxX - minX) / step) + 1;
    const nz = Math.ceil((maxZ - minZ) / step) + 1;

    const positions = new Float32Array(nx * nz * 3);
    for (let ix = 0; ix < nx; ix++) {
      const x = minX + ix * step;
      for (let iz = 0; iz < nz; iz++) {
        const z = minZ + iz * step;
        const idx = ix * nz + iz;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = naraTerrainHeight(x, z);
        positions[idx * 3 + 2] = z;
      }
    }
    const indices: number[] = [];
    for (let ix = 0; ix < nx - 1; ix++) {
      for (let iz = 0; iz < nz - 1; iz++) {
        const i00 = ix * nz + iz;
        const i10 = (ix + 1) * nz + iz;
        const i11 = (ix + 1) * nz + (iz + 1);
        const i01 = ix * nz + (iz + 1);
        indices.push(i00, i11, i10, i00, i01, i11);
      }
    }
    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();

    // World-space multi-zone ground shader (TRUE LINEAR RGB for Three.js r170+!)
    const terrainMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.94,
      metalness: 0.03,
    });
    terrainMat.onBeforeCompile = (s) => {
      s.vertexShader = "varying vec3 tW;\nvarying vec3 tN;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        tW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        tN = normalize(mat3(modelMatrix) * objectNormal);`,
      );
      s.fragmentShader =
        "varying vec3 tW;\nvarying vec3 tN;\n" + GLSL_NOISE + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 p = tW.xz;
        float grain = nFbm(p * 0.18);
        float micro = nVal(p * 1.45);
        float crack = smoothstep(0.02, 0.08, abs(nFbm(p * 0.42) - 0.5));

        // Base Horen-cho forested hillside grass/earth (natural muted late-summer olive & soil)
        vec3 forestFloor = mix(vec3(0.055, 0.072, 0.038), vec3(0.095, 0.105, 0.058), grain);
        vec3 leafLitter = vec3(0.088, 0.068, 0.044);
        vec3 col = mix(forestFloor, leafLitter, smoothstep(0.58, 0.82, nFbm(p * 0.09 + 3.1)));

        // Engineered amusement-park paved asphalt midways & plazas
        float hubRing = 1.0 - smoothstep(18.5, 22.0, length(p * vec2(1.0, 1.2)));
        float entranceOval = 1.0 - smoothstep(19.5, 24.0, length((p - vec2(0.0, 164.0)) * vec2(0.85, 1.0)));
        float mainRoad = (1.0 - smoothstep(7.6, 8.2, abs(p.x))) * smoothstep(14.0, 18.0, p.y) * (1.0 - smoothstep(146.0, 152.0, p.y));
        float mainSidewalk = smoothstep(7.6, 8.1, abs(p.x)) * (1.0 - smoothstep(14.2, 15.0, abs(p.x))) * smoothstep(38.0, 41.0, p.y) * (1.0 - smoothstep(138.0, 141.0, p.y));
        float stationFore = (1.0 - smoothstep(26.0, 32.0, abs(p.x))) * smoothstep(172.0, 178.0, p.y) * (1.0 - smoothstep(203.0, 207.0, p.y));
        // Radiating midways: North-East toward Aska/Screw/Bobsleigh, West toward Fantasyland/Carousel, South toward Fantasy Coaster & Capri
        float toAska = (1.0 - smoothstep(6.0, 8.5, abs((p.y - 28.0) - (p.x - 18.0) * 0.72))) * smoothstep(12.0, 18.0, p.x) * (1.0 - smoothstep(126.0, 134.0, p.x));
        float toScrew = (1.0 - smoothstep(5.5, 8.0, abs(p.y - 18.0))) * smoothstep(15.0, 22.0, p.x) * (1.0 - smoothstep(124.0, 132.0, p.x));
        float toBobs = (1.0 - smoothstep(5.0, 7.5, abs((p.y + 8.0) + (p.x - 16.0) * 0.65))) * smoothstep(10.0, 16.0, p.x) * (1.0 - smoothstep(54.0, 62.0, p.x));
        float toFantasy = (1.0 - smoothstep(6.0, 8.5, abs(p.y + 46.0))) * smoothstep(-66.0, -58.0, p.x) * (1.0 - smoothstep(-14.0, -8.0, p.x));
        float toCapri = (1.0 - smoothstep(6.0, 8.5, abs(p.y - 14.0))) * smoothstep(-74.0, -66.0, p.x) * (1.0 - smoothstep(-12.0, -6.0, p.x));
        float fantasyPlaza = 1.0 - smoothstep(26.0, 34.0, length((p - vec2(12.0, -94.0)) * vec2(0.75, 1.0)));
        float arcadeFore = (1.0 - smoothstep(14.0, 18.0, abs(p.x - 72.0))) * smoothstep(-118.0, -112.0, p.y) * (1.0 - smoothstep(-84.0, -78.0, p.y));
        float castleIsland = 1.0 - smoothstep(18.5, 20.5, length((p - vec2(0.0, -50.0)) * vec2(1.0, 1.42)));

        float paved = clamp(max(max(mainRoad, stationFore), max(max(toAska, toScrew), max(max(toBobs, toFantasy), max(toCapri, max(fantasyPlaza, arcadeFore))))), 0.0, 1.0);
        vec3 asphalt = mix(vec3(0.088, 0.086, 0.082), vec3(0.135, 0.132, 0.125), grain) * (0.88 + 0.12 * crack);
        // Overgrown moss/weeds along asphalt cracks
        float crackMoss = (1.0 - crack) * smoothstep(0.45, 0.72, micro);
        asphalt = mix(asphalt, vec3(0.072, 0.095, 0.048), crackMoss * 0.65);
        col = mix(col, asphalt, paved);

        // Weathered concrete sidewalks & Castle flagstone courtyard
        vec3 concrete = mix(vec3(0.18, 0.175, 0.165), vec3(0.24, 0.232, 0.215), micro * 0.6 + grain * 0.4);
        float flagGrid = smoothstep(0.02, 0.06, abs(fract(p.x * 0.5) - 0.5)) * smoothstep(0.02, 0.06, abs(fract(p.y * 0.5) - 0.5));
        concrete *= (0.86 + 0.14 * flagGrid);
        col = mix(col, concrete, clamp(max(mainSidewalk, castleIsland), 0.0, 1.0));

        // Red-brick promenade at Central Hub & Entrance Oval
        float brickMask = clamp(max(hubRing, entranceOval), 0.0, 1.0);
        vec3 brick = mix(vec3(0.17, 0.095, 0.078), vec3(0.23, 0.135, 0.105), micro);
        brick = mix(brick, vec3(0.075, 0.092, 0.052), (1.0 - crack) * 0.45);
        col = mix(col, brick, brickMask);

        // Aqua Parco Capri drained turquoise concrete pool basin
        float capriPool = smoothstep(-152.0, -148.0, p.x) * (1.0 - smoothstep(-92.0, -88.0, p.x)) * smoothstep(-10.0, -6.0, p.y) * (1.0 - smoothstep(46.0, 50.0, p.y));
        vec3 poolBlue = mix(vec3(0.12, 0.24, 0.28), vec3(0.08, 0.11, 0.08), smoothstep(0.42, 0.72, grain));
        col = mix(col, poolBlue, capriPool);

        // Castle Moat concrete/sediment bed & Jungle Cruise murky shore
        float moatR = length((p - vec2(0.0, -50.0)) * vec2(1.0 / 28.5, 1.0 / 22.0));
        float moatIn = length((p - vec2(0.0, -50.0)) * vec2(1.0 / 20.8, 1.0 / 14.8));
        float inMoat = smoothstep(0.95, 1.04, moatIn) * (1.0 - smoothstep(0.94, 1.03, moatR));
        col = mix(col, vec3(0.048, 0.062, 0.052), inMoat);

        // Go-Kart dark asphalt track oval in far north (x ∈ [172, 232], z ∈ [2, 62])
        float gkDist = length((p - vec2(202.0, 32.0)) * vec2(1.0, 1.1));
        float gkTrack = smoothstep(14.0, 16.0, gkDist) * (1.0 - smoothstep(26.0, 28.5, gkDist));
        col = mix(col, vec3(0.072, 0.072, 0.070), gkTrack);

        diffuseColor.rgb = col;
        `,
      );
    };
    terrainMat.customProgramCacheKey = () => "nara-terrain-georef-v1";

    // Materials for 3D hardscape accents (fountains, curbs, moat walls, water)
    const stoneTex = createStoneAshlarTexture("#c8c1b4", "#5c5850", 4, 2);
    const brickTex = createBrickPromenadeTexture(8, 8);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.9,
      metalness: 0.03,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: "#7c776e",
      roughness: 0.88,
      metalness: 0.04,
    });
    const murkyWaterMat = new THREE.MeshStandardMaterial({
      color: "#223430",
      roughness: 0.22,
      metalness: 0.18,
      transparent: true,
      opacity: 0.86,
    });
    const lagoonWaterMat = new THREE.MeshStandardMaterial({
      color: "#1b2a22",
      roughness: 0.26,
      metalness: 0.14,
      transparent: true,
      opacity: 0.92,
    });

    // Instanced Main Street stone curb blocks & cast-iron tree grates
    const curbMatrices: THREE.Matrix4[] = [];
    const o = new THREE.Object3D();
    for (const side of [-1, 1]) {
      for (let z = 42; z <= 136; z += 4) {
        o.position.set(side * 7.85, 0.08, z);
        o.rotation.set(0, 0, 0);
        o.scale.set(0.28, 0.22, 3.92);
        o.updateMatrix();
        curbMatrices.push(o.matrix.clone());
      }
    }

    // Castle moat elliptical retaining wall segments (inner island edge + outer bank edge)
    const moatWallMatrices: THREE.Matrix4[] = [];
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const am = (a0 + a1) * 0.5;
      // Inner island wall (rx=20.4, rz=14.4)
      const ix0 = Math.cos(a0) * 20.4;
      const iz0 = -50 + Math.sin(a0) * 14.4;
      const ix1 = Math.cos(a1) * 20.4;
      const iz1 = -50 + Math.sin(a1) * 14.4;
      const ilen = Math.hypot(ix1 - ix0, iz1 - iz0) + 0.15;
      const iang = -Math.atan2(iz1 - iz0, ix1 - ix0);
      o.position.set((ix0 + ix1) * 0.5, -0.18, (iz0 + iz1) * 0.5);
      o.rotation.set(0, iang, 0);
      o.scale.set(ilen, 1.55, 0.65);
      o.updateMatrix();
      moatWallMatrices.push(o.matrix.clone());

      // Outer moat bank wall (rx=28.8, rz=22.2) — leave clean gaps at East & West Castle Bridges
      const ox = Math.cos(am) * 28.8;
      const oz = -50 + Math.sin(am) * 22.2;
      if (Math.abs(ox) < 4.5 && (oz > -31 || oz < -69)) continue;
      const ox0 = Math.cos(a0) * 28.8;
      const oz0 = -50 + Math.sin(a0) * 22.2;
      const ox1 = Math.cos(a1) * 28.8;
      const oz1 = -50 + Math.sin(a1) * 22.2;
      const olen = Math.hypot(ox1 - ox0, oz1 - oz0) + 0.15;
      const oang = -Math.atan2(oz1 - oz0, ox1 - ox0);
      o.position.set((ox0 + ox1) * 0.5, -0.45, (oz0 + oz1) * 0.5);
      o.rotation.set(0, oang, 0);
      o.scale.set(olen, 1.25, 0.65);
      o.updateMatrix();
      moatWallMatrices.push(o.matrix.clone());
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    return {
      terrainGeo,
      terrainMat,
      stoneTex,
      brickTex,
      stoneMat,
      brickMat,
      curbMat,
      murkyWaterMat,
      lagoonWaterMat,
      curbMatrices,
      moatWallMatrices,
      boxGeo,
    };
  }, []);

  const curbRef = React.useRef<THREE.InstancedMesh>(null);
  const moatWallRef = React.useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (curbRef.current) {
      data.curbMatrices.forEach((m, i) => curbRef.current!.setMatrixAt(i, m));
      curbRef.current.instanceMatrix.needsUpdate = true;
    }
    if (moatWallRef.current) {
      data.moatWallMatrices.forEach((m, i) => moatWallRef.current!.setMatrixAt(i, m));
      moatWallRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [data]);

  useEffect(
    () => () => {
      data.terrainGeo.dispose();
      data.terrainMat.dispose();
      data.stoneTex.dispose();
      data.brickTex.dispose();
      data.stoneMat.dispose();
      data.brickMat.dispose();
      data.curbMat.dispose();
      data.murkyWaterMat.dispose();
      data.lagoonWaterMat.dispose();
      data.boxGeo.dispose();
    },
    [data],
  );

  return (
    <group name="nara-dreamland-terrain">
      {/* 1. Continuous Georeferenced GSI DEM5A Park Terrain */}
      <mesh
        name="nara-dem-terrain"
        geometry={data.terrainGeo}
        material={data.terrainMat}
        receiveShadow
      />

      {/* 2. Main Street Stone Curbs */}
      <instancedMesh
        ref={curbRef}
        name="nara-main-street-curbs"
        args={[data.boxGeo, data.curbMat, data.curbMatrices.length]}
        receiveShadow
        castShadow
      />

      {/* 3. Castle Moat Elliptical Retaining Stone Walls */}
      <instancedMesh
        ref={moatWallRef}
        name="nara-moat-retaining-walls"
        args={[data.boxGeo, data.stoneMat, data.moatWallMatrices.length]}
        receiveShadow
        castShadow
      />

      {/* 4. Central Hub Oval Fountain Basin (Origin 0, 0) */}
      <group position={[0, 0, 0]} name="nara-central-hub-fountain">
        {/* Outer Stone Coping Rim (oval 18m x 12.6m) */}
        <mesh position={[0, 0.34, 0]} scale={[1.38, 1, 0.98]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[6.4, 6.7, 0.68, 32]} />
        </mesh>
        {/* Stagnant Rainwater inside Fountain Basin */}
        <mesh position={[0, 0.48, 0]} scale={[1.32, 1, 0.92]} material={data.murkyWaterMat} receiveShadow>
          <cylinderGeometry args={[6.0, 6.0, 0.08, 28]} />
        </mesh>
        {/* Tiered Sculptural Center Fountain Pedestal */}
        <mesh position={[0, 1.05, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[2.1, 2.5, 1.35, 20]} />
        </mesh>
        <mesh position={[0, 1.82, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[2.8, 1.4, 0.36, 20]} />
        </mesh>
        <mesh position={[0, 2.55, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[0.95, 1.25, 1.25, 16]} />
        </mesh>
        <mesh position={[0, 3.25, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[1.45, 0.75, 0.28, 16]} />
        </mesh>
        <mesh position={[0, 3.85, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[0.22, 0.48, 1.05, 12]} />
        </mesh>
      </group>

      {/* 5. Entrance Oval Plaza Planter & Welcome Basin (0, 164) */}
      <group position={[0, 0, 164]} name="nara-entrance-oval-planter">
        <mesh position={[0, 0.28, 0]} scale={[1.42, 1, 0.92]} material={data.brickMat} receiveShadow castShadow>
          <cylinderGeometry args={[4.5, 4.7, 0.56, 28]} />
        </mesh>
        <mesh position={[0, 0.58, 0]} scale={[1.44, 1, 0.94]} material={data.stoneMat} receiveShadow>
          <cylinderGeometry args={[4.55, 4.55, 0.1, 28]} />
        </mesh>
        {/* Central Floral Clock / Emblem Pedestal */}
        <mesh position={[0, 1.02, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[1.35, 1.65, 0.92, 16]} />
        </mesh>
        <mesh position={[0, 1.68, 0]} material={data.stoneMat} receiveShadow castShadow>
          <cylinderGeometry args={[0.35, 0.55, 0.55, 12]} />
        </mesh>
      </group>

      {/* 6. Castle Crescent Moat Stagnant Water Surface (y = -0.78m) */}
      <mesh
        position={[0, -0.78, -50]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1.0, 0.77, 1.0]}
        material={data.murkyWaterMat}
        receiveShadow
      >
        <ringGeometry args={[20.1, 28.9, 44]} />
      </mesh>

      {/* 7. Jungle Cruise Forested Lagoon Water Surface (x = -96, z = -148) */}
      <mesh
        position={[-96, -1.22, -148]}
        rotation={[-Math.PI / 2, 0, 0.22]}
        material={data.lagoonWaterMat}
        receiveShadow
      >
        <circleGeometry args={[34, 32]} />
      </mesh>
    </group>
  );
}
