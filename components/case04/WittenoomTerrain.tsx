"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { groundHeight, roadDistance, ROADS } from "./wittenoomLayout";

function terrainTile(
  x0: number,
  z0: number,
  size: number,
  n: number,
  outer = false,
) {
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const c = new THREE.Color();
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = x0 + (i * size) / n,
        z = z0 + (j * size) / n;
      let y = groundHeight(x, z);
      // Match the coarse ring's 64m boundary edges exactly: no horizon cracks.
      if (!outer && Math.abs(x) === 1024) {
        const a = Math.floor(z / 64) * 64;
        y = THREE.MathUtils.lerp(
          groundHeight(x, a),
          groundHeight(x, a + 64),
          (z - a) / 64,
        );
      }
      if (!outer && Math.abs(z) === 1024) {
        const a = Math.floor(x / 64) * 64;
        y = THREE.MathUtils.lerp(
          groundHeight(a, z),
          groundHeight(a + 64, z),
          (x - a) / 64,
        );
      }
      positions.push(x, y, z);
      uvs.push(x / 12, z / 12);
      const band = 0.5 + 0.5 * Math.sin(y * 0.5);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.021 + Math.sin(z * 0.018) * 2);
      c.set(y > 45 ? "#815340" : "#a36a42");
      c.multiplyScalar(0.84 + 0.16 * patch + (y > 45 ? 0.12 * band : 0));
      colors.push(c.r, c.g, c.b);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * size) / n,
        z = z0 + ((j + 0.5) * size) / n;
      if (outer && Math.abs(x) < 1024 && Math.abs(z) < 1024) continue;
      const a = j * (n + 1) + i,
        b = a + n + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
function gravelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c5b8a5";
  ctx.fillRect(0, 0, 256, 256);
  let seed = 14;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 15000; i++) {
    const v = Math.floor(128 + rand() * 100);
    ctx.fillStyle = `rgba(${v},${v},${v},${0.1 + rand() * 0.3})`;
    ctx.fillRect(
      rand() * 256,
      rand() * 256,
      0.6 + rand() * 2,
      0.5 + rand() * 1.5,
    );
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function roadGeometry() {
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (const road of ROADS)
    for (let k = 1; k < road.points.length; k++) {
      const a = road.points[k - 1],
        b = road.points[k],
        length = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(length / 3),
        nx = -(b[1] - a[1]) / length,
        nz = (b[0] - a[0]) / length,
        start = p.length / 3;
      for (let i = 0; i <= n; i++)
        for (const side of [-1, 1]) {
          const x =
              a[0] + ((b[0] - a[0]) * i) / n + (side * nx * road.width) / 2,
            z = a[1] + ((b[1] - a[1]) * i) / n + (side * nz * road.width) / 2;
          p.push(x, groundHeight(x, z) + 0.065, z);
          uv.push(((side + 1) * road.width) / 4, (i * length) / n / 2);
        }
      for (let i = 0; i < n; i++) {
        const q = start + 2 * i;
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function EarthMaterial({ texture }: { texture: THREE.Texture }) {
  return (
    <meshStandardMaterial
      vertexColors
      map={texture}
      roughness={0.98}
      customProgramCacheKey={() => "wittenoom-earth-v1"}
      onBeforeCompile={(shader) => {
        shader.vertexShader =
          "varying vec3 witPosition;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nwitPosition=position;",
        );
        shader.fragmentShader =
          "varying vec3 witPosition;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float strata=sin(witPosition.y*.64+sin(witPosition.x*.008)*.6);
 float rock=smoothstep(25.,65.,witPosition.y);
 diffuseColor.rgb*=mix(1.,.85+.13*strata+.16*smoothstep(.65,.8,strata),rock);`,
        );
      }}
    />
  );
}
export default function WittenoomTerrain() {
  const data = useMemo(() => {
    const tiles: THREE.BufferGeometry[] = [];
    for (let z = -1024; z < 1024; z += 512)
      for (let x = -1024; x < 1024; x += 512)
        tiles.push(terrainTile(x, z, 512, 64));
    return {
      tiles,
      outer: terrainTile(-8192, -8192, 16384, 256, true),
      road: roadGeometry(),
      texture: gravelTexture(),
    };
  }, []);
  useEffect(() => () => data.texture.dispose(), [data]);
  return (
    <group name="Wittenoom terrain · metres">
      {data.tiles.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow>
          <EarthMaterial texture={data.texture} />
        </mesh>
      ))}
      <mesh geometry={data.outer} receiveShadow>
        <EarthMaterial texture={data.texture} />
      </mesh>
      <mesh geometry={data.road} receiveShadow>
        <meshStandardMaterial
          color="#b39a7b"
          map={data.texture}
          roughness={1}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
}
// Exported for deterministic clearance checks and vegetation exclusion.
export { groundHeight, roadDistance };
