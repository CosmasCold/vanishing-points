"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PERIMETER, TERRACES, COLLIDERS, insideIsland } from "./hashimaLayout";
import HashimaArchitecture from "./HashimaArchitecture";
import HashimaIndustrialAndLandmarks from "./HashimaIndustrialAndLandmarks";
import HashimaVegetation from "./HashimaVegetation";
import { PIER, COAST, SOURCE_GEOGRAPHY } from "./hashimaSurvey";
import { createFracturedRockGeometry } from "./hashimaDetailGeometry";
import { HashimaDolphinPierV2 } from "./HashimaDolphinPierV2";
import { createHashimaIslandBaseGeometry } from "./hashimaIslandBaseGeometry";

/** Spatially batched, invisible flashlight pull-back proxies. Gameplay uses
 * the identical AABBs through its case-local broad phase, not these meshes. */
function ColliderProxies() {
  const data = useMemo(() => {
    const groups = new Map<string, typeof COLLIDERS>();
    for (const c of COLLIDERS) {
      const key = `${Math.floor((c.minX + c.maxX) / 24)},${Math.floor((c.minZ + c.maxZ) / 24)},${Math.floor(((c.minY ?? 4) + (c.maxY ?? 30)) / 12)}`;
      const group = groups.get(key) ?? [];
      group.push(c);
      groups.set(key, group);
    }
    const template = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const positions = template.getAttribute("position");
    const geometries = [...groups.entries()].map(([key, boxes]) => {
      const values = new Float32Array(boxes.length * positions.count * 3);
      boxes.forEach((c, i) => {
        const sx = c.maxX - c.minX,
          sy = (c.maxY ?? 30) - (c.minY ?? 4),
          sz = c.maxZ - c.minZ;
        const x = (c.minX + c.maxX) / 2,
          y = ((c.minY ?? 4) + (c.maxY ?? 30)) / 2,
          z = (c.minZ + c.maxZ) / 2;
        for (let j = 0; j < positions.count; j++)
          values.set(
            [
              x + positions.getX(j) * sx,
              y + positions.getY(j) * sy,
              z + positions.getZ(j) * sz,
            ],
            (i * positions.count + j) * 3,
          );
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(values, 3));
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      return { key, geometry };
    });
    template.dispose();
    return { geometries, material: new THREE.MeshBasicMaterial() };
  }, []);
  useEffect(
    () => () => {
      data.geometries.forEach((g) => g.geometry.dispose());
      data.material.dispose();
    },
    [data],
  );
  return (
    <group name="hashima-gameplay-colliders" visible={false}>
      {data.geometries.map(({ key, geometry }) => (
        <mesh
          key={key}
          geometry={geometry}
          material={data.material}
          userData={{ stElmoCollider: true }}
        />
      ))}
    </group>
  );
}

function Island() {
  const resources = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#b0b2a5";
    c.fillRect(0, 0, 512, 512);
    let seed = 93;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 32000; i++) {
      c.fillStyle =
        random() > 0.3
          ? `rgba(46,50,44,${random() * 0.19})`
          : `rgba(210,214,204,${random() * 0.1})`;
      c.fillRect(
        random() * 512,
        random() * 512,
        random() * 3.2 + 0.4,
        random() * 2.4 + 0.4,
      );
    }
    // Weathered concrete expansion joints & surface cracks
    c.strokeStyle = "rgba(52,55,48,0.22)";
    c.lineWidth = 1.1;
    for (let g = 64; g < 512; g += 128) {
      c.beginPath();
      c.moveTo(g, 0);
      c.lineTo(g, 512);
      c.moveTo(0, g);
      c.lineTo(512, g);
      c.stroke();
    }
    for (let i = 0; i < 32; i++) {
      c.strokeStyle = "#484d4260";
      c.lineWidth = 0.5 + random();
      c.beginPath();
      let x = random() * 512;
      let y = random() * 512;
      c.moveTo(x, y);
      for (let j = 0; j < 9; j++) {
        x += (random() - 0.5) * 34;
        y += (random() - 0.3) * 28;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(0.18, 0.18);
    map.anisotropy = 4;

    // Survey-registered engineered platform: physically rounded upper apron
    // edge and matching drainage shoulder. Collision elevation remains y=4.
    const { deck: deckGeo, shoulder: apronShoulderGeo } = createHashimaIslandBaseGeometry();

    // Coastal sandstone and sedimentary foreshore beneath the retaining walls
    const shoreShape = new THREE.Shape(
      COAST.map(([x, z]) => new THREE.Vector2(x, -z)),
    );
    const shoreGeo = new THREE.ExtrudeGeometry(shoreShape, {
      depth: 2.1,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.35,
      bevelSegments: 2,
    });
    shoreGeo.rotateX(-Math.PI / 2);
    // Reef shelf sits fully below the waterline (bevel included) so the sea
    // covers it; the visible foreshore is the wet sedimentary outcrop belt instead
    // of a flat table.
    shoreGeo.translate(0, -2.62, 0);

    // Public observation walkway (OSM 163051375), clamped strictly inside PERIMETER
    // to prevent any floating overhang past the seawall near Dolphin Pier!
    const pubRecord = SOURCE_GEOGRAPHY.records.find(
      (r) => r.id === "163051375",
    )!;
    const clampedPub = pubRecord.points.map(([px, pz]) => {
      let x = px;
      let z = pz;
      if (!insideIsland(x, z)) {
        // Pull protruding edge points gently inward toward the seawall interior
        for (let step = 0; step < 12 && !insideIsland(x, z); step++) {
          x += (0 - x) * 0.04;
          z += (58 - z) * 0.02;
        }
      }
      if (x > 91.6 && z > 44 && z < 68) x = 91.6;
      return new THREE.Vector2(x, -z);
    });
    const pubShape = new THREE.Shape(clampedPub);
    const publicPavingGeo = new THREE.ExtrudeGeometry(pubShape, {
      depth: 0.03,
      bevelEnabled: false,
    });
    publicPavingGeo.rotateX(-Math.PI / 2);
    publicPavingGeo.translate(0, 4.028, 0);

    // Materials with rich world-space coastal concrete & sedimentary weathering
    const deckMat = new THREE.MeshStandardMaterial({
      map,
      color: "#898b83",
      roughness: 0.96,
      bumpMap: map,
      bumpScale: 0.015,
    });
    deckMat.onBeforeCompile = (s) => {
      s.vertexShader = "varying vec3 dWorld;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ndWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
      s.fragmentShader = "varying vec3 dWorld;\n" + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float slabX = smoothstep(0.015, 0.05, abs(fract(dWorld.x / 6.0) - 0.5));
        float slabZ = smoothstep(0.015, 0.05, abs(fract(dWorld.z / 6.0) - 0.5));
        float coalDust = smoothstep(16.0, 54.0, dWorld.x) * (1.0 - smoothstep(130.0, 180.0, abs(dWorld.z)));
        float patchN = 0.88 + 0.14 * sin(dWorld.x * 0.08 + dWorld.z * 0.06) * cos(dWorld.z * 0.11 - dWorld.x * 0.05);
        float damp = smoothstep(0.55, 0.92, sin(dWorld.x * 0.19) * sin(dWorld.z * 0.17 + 0.7));
        diffuseColor.rgb *= patchN * (0.91 + 0.09 * slabX * slabZ);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.33, 0.31), coalDust * 0.34);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.78, 0.70), damp * 0.25);
        `,
      );
    };
    deckMat.customProgramCacheKey = () => "hashima-island-deck-v5";

    const pavingMat = new THREE.MeshStandardMaterial({
      map,
      color: "#8b8e85",
      roughness: 0.94,
      bumpMap: map,
      bumpScale: 0.012,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // Narrow, continuous inboard apron shoulder. Its shallow gutter and
    // longitudinal construction joints are grounded in seawall arc distance,
    // not a repeated world-axis grid. All height differences are < 1 cm.
    const shoulderMat = new THREE.MeshStandardMaterial({
      map, color: "#858b83", roughness: 0.91, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    shoulderMat.onBeforeCompile = (s) => {
      s.vertexShader = "attribute vec2 shoulderArc;varying vec2 hsArc;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nhsArc = shoulderArc;");
      s.fragmentShader = "varying vec2 hsArc;\n" + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float drain = 1.0 - smoothstep(0.07, 0.21, abs(hsArc.y - 1.42));
        float slabSeam = 1.0 - smoothstep(0.015, 0.045, abs(fract(hsArc.x / 4.9) - 0.5));
        float coastalDamp = 0.5 + 0.5 * sin(hsArc.x * 0.085 + sin(hsArc.x * 0.017));
        diffuseColor.rgb *= 0.89 - drain * 0.17 - slabSeam * 0.08 - coastalDamp * 0.05;
      `);
    };
    shoulderMat.customProgramCacheKey = () => "hashima-engineered-apron-shoulder-v1";

    const shoreMat = new THREE.MeshStandardMaterial({
      color: "#434a43",
      roughness: 0.88,
      metalness: 0.06,
    });
    shoreMat.onBeforeCompile = (s) => {
      s.vertexShader = "varying vec3 shWorld;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nshWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
      s.fragmentShader =
        `varying vec3 shWorld;
float sHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float sNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(sHash(i),sHash(i+vec2(1,0)),f.x),mix(sHash(i+vec2(0,1)),sHash(i+vec2(1,1)),f.x),f.y);}
` + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float crag = 0.64 + 0.40 * (sNoise(shWorld.xz * 0.25) * 0.65 + sNoise(shWorld.xz * 0.85) * 0.35);
        float wet = 1.0 - smoothstep(-0.35, 0.85, shWorld.y);
        diffuseColor.rgb *= crag * (1.0 - wet * 0.48);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.098, 0.096), wet * 0.45);
        `,
      );
      // Storm-spray zone: exposed reef and seawall foot stay wet and glossier just above the waterline.
      s.fragmentShader = s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float shWetSheen = 1.0 - smoothstep(-0.30, 0.95, shWorld.y);
        roughnessFactor = mix(roughnessFactor, 0.44, shWetSheen * 0.62);
        `,
      );
    };
    shoreMat.customProgramCacheKey = () => "hashima-shore-reef-v7";

    const terraceMat = new THREE.MeshStandardMaterial({
      map,
      color: "#7e8076",
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const puddleMat = new THREE.MeshPhysicalMaterial({
      color: "#3f504e",
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });

    const puddleGeo = new THREE.CircleGeometry(1, 24);
    const terraceGeos = TERRACES.map(
      (t) => new THREE.PlaneGeometry(t.maxX - t.minX, t.maxZ - t.minZ),
    );

    return {
      map,
      deckGeo,
      apronShoulderGeo,
      shoreGeo,
      publicPavingGeo,
      deckMat,
      pavingMat,
      shoulderMat,
      shoreMat,
      terraceMat,
      puddleMat,
      puddleGeo,
      terraceGeos,
    };
  }, []);

  useEffect(
    () => () => {
      resources.map.dispose();
      resources.deckGeo.dispose();
      resources.apronShoulderGeo.dispose();
      resources.shoreGeo.dispose();
      resources.publicPavingGeo.dispose();
      resources.deckMat.dispose();
      resources.shoulderMat.dispose();
      resources.pavingMat.dispose();
      resources.shoreMat.dispose();
      resources.terraceMat.dispose();
      resources.puddleMat.dispose();
      resources.puddleGeo.dispose();
      resources.terraceGeos.forEach((g) => g.dispose());
    },
    [resources],
  );

  return (
    <group name="hashima-island-ground-and-pier">
      <mesh
        geometry={resources.shoreGeo}
        material={resources.shoreMat}
        receiveShadow
      />
      <mesh
        geometry={resources.deckGeo}
        material={resources.deckMat}
        receiveShadow
      />
      <mesh
        name="hashima-inboard-concrete-apron-and-drainage"
        geometry={resources.apronShoulderGeo}
        material={resources.shoulderMat}
        receiveShadow
      />
      <mesh
        geometry={resources.publicPavingGeo}
        material={resources.pavingMat}
        receiveShadow
      />

      {TERRACES.map((t, i) => (
        <mesh
          key={i}
          position={[(t.minX + t.maxX) / 2, t.y + 0.02, (t.minZ + t.maxZ) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={resources.terraceGeos[i]}
          material={resources.terraceMat}
          receiveShadow
        />
      ))}

      {/* ========================================================================= */}
      {/* DOLPHIN PIER (ドルフィン桟橋): Reconstructed 1962 PARI & 2013 Visitor Pier (V2 PBR) */}
      {/* Authored in Hashima world space coordinates; rendered at scene origin. */}
      {/* ========================================================================= */}
      <HashimaDolphinPierV2 />

      {/* Subtle reflective rainwater puddles in courtyards & lightwell */}
      {[
        [-4.2, 127.6, 1.45, 0.55],
        [-22.5, -153.2, 2.3, 0.85],
        [-27.5, -146.5, 1.3, 0.65],
      ].map(([x, z, sx, sz]) => (
        <mesh
          key={`puddle-${x}:${z}`}
          position={[x, 4.035, z]}
          rotation={[-Math.PI / 2, 0, 0.35]}
          scale={[sx, sz, 1]}
          geometry={resources.puddleGeo}
          material={resources.puddleMat}
        />
      ))}
    </group>
  );
}

/** Half-tide sedimentary foreshore. The extruded reef shelf is submerged, so the
 * coastline is defined by these irregular wet outcrops: the sea breaks on rock
 * and foam rather than meeting a straight, flat slab edge. */
function CoastalRocks() {
  const resources = useMemo(() => {
    const geometry = createFracturedRockGeometry(7);
    const material = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.55,
      metalness: 0.08,
    });
    const count = 320;
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.receiveShadow = true;
    let seed = 8219;
    const rand = () =>
      (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const lengths = COAST.map((point, i) => {
      const next = COAST[(i + 1) % COAST.length];
      return Math.hypot(next[0] - point[0], next[1] - point[1]);
    });
    const total = lengths.reduce((a, b) => a + b, 0);
    // The survey coastline is clockwise in world X/Z. Determine its winding
    // rather than assuming (0, 0) is on the landward side of every segment;
    // origin-based tests flip the outward normal in deeply concave coves.
    const signedCoastArea2 = COAST.reduce((area, [x, z], i) => {
      const [nx, nz] = COAST[(i + 1) % COAST.length];
      return area + x * nz - nx * z;
    }, 0);
    const outwardSign = signedCoastArea2 < 0 ? 1 : -1;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let distance = ((i + rand() * 0.8) / count) * total;
      let segment = 0;
      while (segment < lengths.length - 1 && distance > lengths[segment]) {
        distance -= lengths[segment];
        segment++;
      }
      const a = COAST[segment];
      const b = COAST[(segment + 1) % COAST.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = Math.max(0.001, Math.hypot(dx, dz));
      const t = distance / length;
      const nx = (-dz / length) * outwardSign;
      const nz = (dx / length) * outwardSign;
      const px = a[0] + dx * t;
      const pz = a[1] + dz * t;
      const off = 0.2 + rand() * 3.8;
      position.set(px + nx * off, -0.85 + rand() * 0.7, pz + nz * off);
      euler.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      quaternion.setFromEuler(euler);
      scale.set(1.0 + rand() * 2.0, 0.66 + rand() * 1.0, 1.0 + rand() * 2.0);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
      const shade = 0.75 + rand() * 0.5;
      color.setRGB(0.048 * shade, 0.054 * shade, 0.055 * shade);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return { mesh, geometry, material };
  }, []);
  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
      resources.mesh.dispose();
    },
    [resources],
  );
  return <primitive object={resources.mesh} />;
}

function CoastalWater({ daylightInspect }: { daylightInspect: boolean }) {
  // Radial-concentrated ocean grid: packs dense vertex resolution near Hashima's
  // seawalls & Dolphin Pier for crisp 3D pitching storm swells while reaching ±6000m horizon!
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 2, 320, 320);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i);
      const uz = pos.getZ(i);
      const sx = Math.sign(ux) * Math.pow(Math.abs(ux), 2.0) * 6000;
      const sz = Math.sign(uz) * Math.pow(Math.abs(uz), 2.0) * 6000;
      pos.setXYZ(i, sx, 0, sz);
    }
    pos.needsUpdate = true;
    // Bake exact distance to Hashima's coastline (metres offshore, negative inland)
    // so the swell can shoal, break and flatten against the seawalls instead of
    // sliding through them as one coherent sheet.
    const shore = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let best = Infinity;
      for (let s = 0; s < PERIMETER.length; s++) {
        const a = PERIMETER[s];
        const b = PERIMETER[(s + 1) % PERIMETER.length];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const lenSq = dx * dx + dz * dz;
        if (lenSq < 1e-10) continue;
        const t = THREE.MathUtils.clamp(
          ((x - a[0]) * dx + (z - a[1]) * dz) / lenSq,
          0,
          1,
        );
        const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
        if (d < best) best = d;
      }
      const distance = Number.isFinite(best) ? best : 6000;
      shore[i] = insideIsland(x, z) ? -distance : distance;
    }
    g.setAttribute("shoreDist", new THREE.BufferAttribute(shore, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            time: { value: 0 },
            isDaylight: { value: daylightInspect ? 1.0 : 0.0 },
          },
        ]),
        fog: true,
        vertexShader: `uniform float time;
attribute float shoreDist;
varying vec3 wp;
varying vec3 wn;
varying float crest;
varying float vShore;
#include <fog_pars_vertex>

float hash21(vec2 p){
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y);
}

// Steepened directional Gerstner-style storm swell component. warp bends the
// crest phase so trains arrive as broken, irregular lumps instead of parallel
// sheets sliding across the surface.
void addSwell(vec2 pos, vec2 dir, float freq, float baseAmp, float attenuation,
              float steep, float speed, float warp,
              inout vec3 disp, inout vec3 tang, inout vec3 bitang, inout float cAcc) {
  float ph = dot(pos, dir) * freq + time * speed + warp;
  float s = sin(ph);
  float c = cos(ph);
  // Keep the Gerstner steepness anchored to nonzero BASE amplitude. The old
  // q = steep/(freq*amp*6) divided by zero once the horizon fade hit zero;
  // it also left horizontal displacement unfaded until that point.
  float amp = baseAmp * attenuation;
  float q = steep / (freq * baseAmp * 6.0);
  disp.x += q * amp * dir.x * c;
  disp.z += q * amp * dir.y * c;
  disp.y += amp * s;
  cAcc += max(0.0, s) * amp * steep;
  float wa = freq * amp;
  tang += vec3(-q * dir.x * dir.x * wa * s, dir.x * wa * c, -q * dir.x * dir.y * wa * s);
  bitang += vec3(-q * dir.x * dir.y * wa * s, dir.y * wa * c, -q * dir.y * dir.y * wa * s);
}

void main(){
  vec3 p = position;
  vShore = shoreDist;
  // Fade vertex displacement cleanly at far horizon to avoid shimmering silhouette
  float nearMask = 1.0 - smoothstep(480.0, 2400.0, length(p.xz));

  // Shoaling profile: swell energy builds over the reef shelf, then breaks at
  // the wall. Only the last metre is flattened so the surface never slices up
  // the masonry; the contact itself is kept churned by short chop and foam.
  float offshore = smoothstep(1.5, 34.0, shoreDist);
  float ampScale = mix(0.50, 1.0, offshore);
  float contactZone = 1.0 - smoothstep(0.0, 6.0, shoreDist);
  float shelfLift = (1.0 - offshore) * smoothstep(-14.0, 2.0, shoreDist);

  vec3 disp = vec3(0.0);
  vec3 tang = vec3(1.0, 0.0, 0.0);
  vec3 bitang = vec3(0.0, 0.0, 1.0);
  float cAcc = 0.0;

  // Two low-frequency warp fields: long swell bends around the island, short
  // chop mushes into broken water.
  float warpLo = (vnoise(p.xz * 0.0042 + vec2(time * 0.008, -time * 0.006)) - 0.5) * 5.2;
  float warpHi = (vnoise(p.xz * 0.0135 - vec2(time * 0.011, time * 0.007)) - 0.5) * 2.4;

  // 7 wind-driven East China Sea storm swells (prevailing WNW gale + steep short chop)
  addSwell(p.xz, normalize(vec2(0.86, 0.51)), 0.034, 0.52, nearMask * ampScale, 0.62, -1.62, warpLo, disp, tang, bitang, cAcc);
  addSwell(p.xz, normalize(vec2(0.62, -0.78)), 0.050, 0.36, nearMask * ampScale, 0.56, -1.96, warpHi, disp, tang, bitang, cAcc);
  addSwell(p.xz, normalize(vec2(-0.42, 0.91)), 0.071, 0.23, nearMask * ampScale, 0.50, 2.24, warpLo * 0.6, disp, tang, bitang, cAcc);
  addSwell(p.xz, normalize(vec2(0.95, -0.31)), 0.113, 0.15, nearMask * ampScale, 0.44, -2.82, warpHi * 1.3, disp, tang, bitang, cAcc);
  addSwell(p.xz, normalize(vec2(-0.79, -0.61)), 0.159, 0.10, nearMask * ampScale, 0.38, 3.26, warpLo * 1.6, disp, tang, bitang, cAcc);
  addSwell(p.xz, normalize(vec2(0.28, 0.96)), 0.021, 0.38, nearMask * ampScale, 0.44, -1.08, warpLo * 0.4, disp, tang, bitang, cAcc);
  addSwell(p.xz, normalize(vec2(-0.17, 0.98)), 0.238, 0.055, nearMask * ampScale, 0.30, 3.85, warpHi * 2.1, disp, tang, bitang, cAcc);

  p += disp;

  // Short, gusty chop close in, where the mesh can actually resolve it.
  float chop = time * 2.2 + dot(p.xz, vec2(0.38, 0.31));
  float gust = 0.55 + 0.45 * vnoise(p.xz * 0.085 + vec2(time * 0.16, -time * 0.11));
  p.y += (sin(chop) * 0.55 + sin(chop * 1.61 - p.z * 0.47 + time * 1.13) * 0.45)
       * 0.085 * nearMask * (1.15 - offshore * 0.5) * gust * (1.0 + contactZone * 2.2);

  // Broken water bunching at the seawall foot, capped below the surf ribbon so
  // it never reads as a plane climbing the wall.
  float runUp = (0.5 + 0.5 * sin(time * 1.05 + p.x * 0.09 + p.z * 0.07)) * shelfLift;
  p.y += runUp * 0.085;
  // Tuck the very last metre under the contact whitewater so the waterline is
  // not a ruler-straight plane edge pressed against the masonry.
  p.y -= contactZone * 0.075;

  wn = normalize(cross(bitang, tang));
  crest = clamp(cAcc * 1.45 + shelfLift * 0.30 + contactZone * 0.35, 0.0, 1.0);
  wp = (modelMatrix * vec4(p, 1.0)).xyz;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `uniform float time;
uniform float isDaylight;
varying vec3 wp;
varying vec3 wn;
varying float crest;
varying float vShore;
#include <fog_pars_fragment>

float hash21(vec2 p){
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbmSea(vec2 p){
  return vnoise(p) * 0.50
       + vnoise(p * 2.17 + vec2(4.3, -2.1)) * 0.28
       + vnoise(p * 4.53 + vec2(-6.7, 8.9)) * 0.14
       + vnoise(p * 9.11 + vec2(3.1, 5.4)) * 0.08;
}

void main(){
  vec3 v = normalize(cameraPosition - wp);
  float dist = length(cameraPosition - wp);
  float distFade = 1.0 / (1.0 + length(fwidth(wp.xz)) * 1.15);

  // 4-octave anisotropic wind-driven storm chop & capillary ripples (zero striped artifacts!)
  vec2 windCoord = vec2(wp.x * 0.86 + wp.z * 0.51, -wp.x * 0.51 + wp.z * 0.86);
  vec2 uvA = windCoord * vec2(0.15, 0.36) + vec2(-time * 0.58, time * 0.22);
  vec2 uvB = windCoord * vec2(0.44, 0.92) + vec2(-time * 0.88, -time * 0.38);
  vec2 uvC = wp.xz * vec2(1.35, 1.05) + vec2(time * 0.82, -time * 0.61);

  float h0 = fbmSea(uvA) * 0.52 + fbmSea(uvB) * 0.31 + vnoise(uvC) * 0.17;
  float hx = fbmSea(uvA + vec2(0.22, 0.0)) * 0.52 + fbmSea(uvB + vec2(0.26, 0.0)) * 0.31 + vnoise(uvC + vec2(0.34, 0.0)) * 0.17;
  float hz = fbmSea(uvA + vec2(0.0, 0.22)) * 0.52 + fbmSea(uvB + vec2(0.0, 0.26)) * 0.31 + vnoise(uvC + vec2(0.0, 0.34)) * 0.17;
  vec3 chopPerturb = vec3((h0 - hx) * 2.15, 0.0, (h0 - hz) * 2.15) * distFade;
  vec3 n = normalize(wn + chopPerturb);
  float chopRough = clamp(length(chopPerturb) * 0.55, 0.0, 1.0);

  // Rough storm-sea Fresnel: steep chop scatters the sky reflection instead of mirroring it.
  float NdotV = max(dot(n, v), 0.0);
  float fresnel = mix(0.018 + 0.34 * pow(1.0 - NdotV, 5.2), 0.04 + 0.72 * pow(1.0 - NdotV, 4.2), isDaylight);
  fresnel *= 1.0 - chopRough * 0.35;
  // Churned shallows scatter reflection: no mirror sheen pressed against the seawall.
  float offshore = smoothstep(0.0, 20.0, vShore);
  fresnel *= mix(0.40, 1.0, offshore);
  float reflY = clamp(reflect(-v, n).y, 0.0, 1.0);

  // Cold North Kyushu storm sea: near-black charcoal body, only a trace of cold steel in the crests
  vec3 nightDeep = vec3(0.0022, 0.0032, 0.0040);
  vec3 nightCrest = vec3(0.0055, 0.0088, 0.0100);
  vec3 nightSkyRefl = mix(vec3(0.0150, 0.0172, 0.0196), vec3(0.0032, 0.0040, 0.0048), pow(reflY, 0.5));

  vec3 dayDeep = vec3(0.032, 0.068, 0.095);
  vec3 dayCrest = vec3(0.055, 0.105, 0.125);
  vec3 daySkyRefl = mix(vec3(0.32, 0.39, 0.44), vec3(0.16, 0.23, 0.30), pow(reflY, 0.6));

  vec3 deepWater = mix(nightDeep, dayDeep, isDaylight);
  vec3 crestTint = mix(nightCrest, dayCrest, isDaylight);
  vec3 reflectSky = mix(nightSkyRefl, daySkyRefl, isDaylight);

  // Darken wave troughs for heavy maritime volume & depth
  float troughShadow = smoothstep(-0.65, 0.30, wp.y);
  // Real shoreline distance drives shallows, breaker surge and wall contact.
  float coastBand = 1.0 - smoothstep(0.4, 16.0, vShore);
  float coastalSurge = 1.0 - smoothstep(0.5, 12.0, vShore);
  float shallows = 1.0 - smoothstep(-1.0, 22.0, vShore);

  vec3 waterBody = mix(deepWater * (0.55 + 0.45 * troughShadow), crestTint, crest * 0.52 + coastalSurge * 0.24);
  // Turbid, air-churned shallows sit darker and colder than the open sea.
  waterBody = mix(waterBody, waterBody * vec3(0.78, 0.94, 0.92) * 0.74, shallows * 0.36);
  // Retaining walls and rock aprons swallow the light right at the contact line.
  waterBody *= 1.0 - coastBand * 0.30;

  // Broken, neutral moon glints: shattered by chop, nearly extinguished in the troughs.
  vec3 moonDir = normalize(vec3(125.0, 165.0, 85.0));
  vec3 halfV = normalize(v + moonDir);
  float specTight = pow(max(dot(n, halfV), 0.0), 240.0) * (0.22 + 0.38 * isDaylight);
  float specBroad = pow(max(dot(n, halfV), 0.0), 30.0) * (0.016 + 0.04 * isDaylight);
  vec3 moonSpec = mix(vec3(0.175, 0.190, 0.205), vec3(0.65, 0.72, 0.78), isDaylight)
    * (specTight + specBroad) * (0.32 + 0.68 * troughShadow) * (0.28 + 0.72 * offshore) * distFade;

  // Fine, wispy, wind-driven storm spindrift & breaking crest lace (NO big blotchy pale patches!)
  float foamStreak = fbmSea(windCoord * vec2(0.14, 0.85) + vec2(-time * 0.62, time * 0.10));
  float foamFine = fbmSea(wp.xz * 1.45 + vec2(-time * 0.52, time * 0.34));
  float foamMicro = vnoise(wp.xz * 3.8 + vec2(-time * 0.8, -time * 0.4));
  float lace = smoothstep(0.58, 0.90, foamFine) * (0.50 + 0.50 * foamMicro);
  float crestFoam = smoothstep(0.62, 0.98, crest + (foamFine - 0.5) * 0.28) * lace;
  float windLace = pow(smoothstep(0.74, 0.96, foamStreak), 1.8) * (0.12 + 0.50 * crest) * (1.0 - smoothstep(40.0, 340.0, dist));
  float surgeFoam = coastalSurge * smoothstep(0.54, 0.90, foamFine * 0.7 + foamMicro * 0.3 + crest * 0.24) * 0.26;
  // Contact whitewater: irregular run-up and backwash against the seawall, never a line.
  float swash = fbmSea(wp.xz * 0.85 + vec2(-time * 0.85, time * 0.55));
  float backwash = vnoise(wp.xz * 0.34 - vec2(time * 0.42, -time * 0.26));
  float contactFoam = (1.0 - smoothstep(0.2, 4.5, vShore))
    * smoothstep(0.34, 0.74, swash * 0.60 + backwash * 0.40 + crest * 0.20) * 0.34;
  float swashEdge = (1.0 - smoothstep(0.0, 1.2, vShore)) * (0.14 + 0.20 * backwash);
  float foamMask = clamp((crestFoam * 0.16 + windLace * 0.09 + surgeFoam + contactFoam + swashEdge) * distFade, 0.0, 0.48);
  vec3 foamCol = mix(vec3(0.034, 0.039, 0.044), vec3(0.54, 0.59, 0.62), isDaylight);

  vec3 c = mix(waterBody, reflectSky, fresnel) + moonSpec;
  c = mix(c, foamCol, foamMask);

  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
      }),
    [daylightInspect],
  );
  useFrame(({ clock }) => {
    material.uniforms.time.value = clock.elapsedTime;
  });
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      name="Hashima surrounding sea"
    />
  );
}

function Surf({ daylightInspect }: { daylightInspect: boolean }) {
  const ref = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => {
    const p: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const signedArea2 = PERIMETER.reduce((area, [x, z], i) => {
      const [nx, nz] = PERIMETER[(i + 1) % PERIMETER.length];
      return area + x * nz - nx * z;
    }, 0);
    const outwardSign = signedArea2 < 0 ? 1 : -1;
    let accumulatedDistance = 0;
    for (let i = 0; i < PERIMETER.length; i++) {
      const a = PERIMETER[i];
      const b = PERIMETER[(i + 1) % PERIMETER.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-5) continue;
      const nx = (-dz / len) * outwardSign;
      const nz = (dx / len) * outwardSign;
      const n = Math.ceil(len / 1.8);
      const start = p.length / 3;
      for (let j = 0; j <= n; j++) {
        for (const edge of [0, 1]) {
          const x = a[0] + (dx * j) / n;
          const z = a[1] + (dz * j) / n;
          // Starts just outside the battered wall foot (+1.72m), with foam dispersing toward 7.4m
          const off = edge === 0 ? 1.73 : 7.4;
          // Ride the ribbon just above the chop so the whitewater line stays visible.
          p.push(x + nx * off, edge === 0 ? 0.62 : 0.22, z + nz * off);
          uv.push(accumulatedDistance + (j * len) / n, edge);
        }
      }
      for (let j = 0; j < n; j++) {
        const midT = (j + 0.5) / n;
        const midX = a[0] + dx * midT, midZ = a[1] + dz * midT;
        if (midX > 85 && midZ > 53.2 && midZ < 62.8) continue;
        const q = start + j * 2;
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
      accumulatedDistance += len;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }, []);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.uniforms.time.value = clock.elapsedTime;
  });
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} renderOrder={1}>
      <shaderMaterial
        ref={ref}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        uniforms={{
          time: { value: 0 },
          isDaylight: { value: daylightInspect ? 1.0 : 0.0 },
        }}
        vertexShader={`varying vec2 vUv;varying vec3 vWp;uniform float time;
float sHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float sNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(sHash(i),sHash(i+vec2(1,0)),f.x),mix(sHash(i+vec2(0,1)),sHash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vUv = uv;
  vec3 pos = position;
  // Wave sets arrive unevenly: run-up pulses, backwash drags, and the ribbon
  // heaves in patches instead of undulating as one sheet along the whole wall.
  float along = vUv.x;
  float set = 0.45 + 0.55 * sNoise(vec2(along * 0.035 - time * 0.16, time * 0.09));
  float surge = sin(along * 0.115 - time * 1.35 + sin(along * 0.031 + time * 0.35) * 1.9) * 0.34
              + sin(-along * 0.21 + time * 2.05 + sNoise(vec2(along * 0.06, time * 0.12)) * 2.4) * 0.16;
  float sheet = 0.55 + 0.45 * sNoise(vec2(along * 0.09 + time * 0.22, 3.7));
  pos.y += surge * set * sheet * (1.0 - uv.y * 0.85);
  pos.y += (sNoise(vec2(along * 0.28 - time * 0.9, uv.y * 2.4)) - 0.5) * 0.09 * (1.0 - uv.y);
  vWp = (modelMatrix * vec4(pos, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`}
        fragmentShader={`varying vec2 vUv;varying vec3 vWp;uniform float time;uniform float isDaylight;
float shHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float shNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(shHash(i),shHash(i+vec2(1,0)),f.x),mix(shHash(i+vec2(0,1)),shHash(i+vec2(1,1)),f.x),f.y);}
float shFbm(vec2 p){return shNoise(p)*0.55+shNoise(p*2.3+vec2(3.1,-1.7))*0.30+shNoise(p*5.1-vec2(2.4,4.8))*0.15;}
void main(){
  float along = vUv.x;
  // Irregular arrival sets split the contact foam into separate breaking patches.
  float setA = shNoise(vec2(along * 0.045 - time * 0.21, 1.3));
  float setB = shNoise(vec2(along * 0.11 + time * 0.17, 5.1));
  float wave = 0.5 + 0.5 * sin(time * 1.25 + along * 0.16 + sin(along * 0.038 - time * 0.55) * 2.4 + setA * 2.0);
  float churn = shFbm(vec2(along * 0.36, vUv.y * 3.6 - time * 0.72));
  float lace = shFbm(vec2(along * 1.15 - time * 0.42, vUv.y * 6.8 - time * 1.05));
  float edgeBreak = 1.0 - smoothstep(0.05, 0.44 + wave * 0.34 + (churn - 0.5) * 0.30, vUv.y);
  float wallSpray = (1.0 - smoothstep(0.0, 0.20, vUv.y)) * (0.35 + 0.65 * wave) * smoothstep(0.42, 0.78, setB);
  float alpha = clamp((edgeBreak * smoothstep(0.42, 0.84, churn * 0.58 + lace * 0.52 + setA * 0.22) + wallSpray * 0.30) * mix(0.30, 0.58, isDaylight), 0.0, 0.60);
  vec3 col = mix(vec3(0.062, 0.070, 0.078), vec3(0.64, 0.69, 0.72), isDaylight);
  gl_FragColor = vec4(col, alpha);
}`}
      />
    </mesh>
  );
}

function MaritimeNightSky() {
  const geo = useMemo(() => new THREE.SphereGeometry(8000, 36, 20), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          time: { value: 0 },
          zenith: { value: new THREE.Color("#010203") },
          midSky: { value: new THREE.Color("#040507") },
          horizon: { value: new THREE.Color("#080a0d") },
          moonDir: { value: new THREE.Vector3(125, 165, 85).normalize() },
        },
        vertexShader:
          "varying vec3 direction;void main(){direction=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform float time;uniform vec3 zenith;uniform vec3 midSky;uniform vec3 horizon;uniform vec3 moonDir;varying vec3 direction;
        float nHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
        float nVal(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(nHash(i),nHash(i+vec2(1,0)),f.x),mix(nHash(i+vec2(0,1)),nHash(i+vec2(1,1)),f.x),f.y);}
        float fbmCloud(vec2 p){
          return nVal(p)*0.48
               + nVal(p*2.09+vec2(4.1,2.7))*0.27
               + nVal(p*4.31+vec2(9.2,5.8))*0.15
               + nVal(p*8.73-vec2(3.7,6.2))*0.10;
        }
        void main(){
          float h = clamp(direction.y, 0.0, 1.0);
          // Cold, heavily overcast night air: charcoal zenith, faint squall haze at the horizon.
          vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.30, h));
          sky = mix(sky, zenith, pow(h, 0.40));

          // Layered storm deck: broken stratus over dense nimbus with low tearing scud.
          vec2 cUv = direction.xz / (max(h, 0.05) + 0.185);
          vec2 driftA = vec2(time * 0.0042, -time * 0.0019);
          vec2 driftB = vec2(time * 0.0088, -time * 0.0041);

          float mDot = max(dot(direction, moonDir), 0.0);
          float warp = fbmCloud(cUv * 0.42 + driftA);
          vec2 cloudUv = cUv * 1.02 + vec2(warp * 0.72, -warp * 0.46);

          // Thick upper stratus: only the deepest gaps let the cold upper air through.
          float upperCloud = fbmCloud(cloudUv * 0.86 + driftA * 0.7);
          float upperMask = smoothstep(0.26, 0.68, upperCloud) * smoothstep(0.0, 0.10, h);

          // Dense rain-laden nimbus underbelly and low scud shredding across it.
          float lowerCloud = fbmCloud(cloudUv * 1.46 + vec2(-1.8, 3.4) + driftB);
          float lowerMask = smoothstep(0.34, 0.72, lowerCloud) * smoothstep(0.005, 0.15, h);
          float scud = fbmCloud(cloudUv * 2.65 - vec2(3.1, -2.2) + driftB * 1.5);
          float scudMask = smoothstep(0.52, 0.84, scud) * smoothstep(0.015, 0.11, h) * (1.0 - lowerMask * 0.5);

          // Cloud-body self-shading: the mass facing the smothered moon lifts faintly,
          // the underbelly stays near-black, internal breaks give the deck tonal depth.
          float body = clamp(0.50 + (upperCloud - lowerCloud) * 1.05, 0.0, 1.0);
          vec3 upperTint = mix(vec3(0.0120, 0.0142, 0.0168), vec3(0.046, 0.052, 0.060), pow(mDot, 2.6));
          vec3 lowerTint = mix(vec3(0.0050, 0.0062, 0.0076), vec3(0.0165, 0.0195, 0.0230), pow(mDot, 4.2));
          upperTint *= 0.70 + 0.58 * body;
          lowerTint *= 0.76 + 0.44 * body;

          vec3 c = mix(sky, upperTint, upperMask * 0.88);
          c = mix(c, lowerTint, lowerMask * 0.90);
          c = mix(c, upperTint * 1.12, scudMask * 0.22);

          // Moonlight diffused through thick overcast: neutral and dim, never a glowing disc.
          float moonVeil = (pow(mDot, 8.0) * 0.024 + pow(mDot, 40.0) * 0.034) * (1.0 - lowerMask * 0.86);
          float moonCore = smoothstep(0.9986, 0.9996, mDot) * (1.0 - lowerMask * 0.92) * (1.0 - upperMask * 0.72) * 0.11;
          c += vec3(0.140, 0.148, 0.158) * moonVeil;
          c += vec3(0.30, 0.31, 0.33) * moonCore;

          // Heavy marine squall haze: a dark, desaturated band between sea and overcast.
          float mist = exp(-abs(direction.y) * 11.0);
          c = mix(c, horizon * 0.92, mist * 0.62);

          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    [],
  );
  useFrame(({ clock }) => {
    mat.uniforms.time.value = clock.elapsedTime;
  });
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  return (
    <mesh
      geometry={geo}
      material={mat}
      renderOrder={-100}
      frustumCulled={false}
    />
  );
}

function SunShadowLight({ daylightInspect }: { daylightInspect: boolean }) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const bakeFrames = useRef(0);
  // Trigger shadow-map rebake for 3 frames after mount so EVERY instanced mesh
  // matrix (uploaded via useLayoutEffect) is baked in exact world position, then
  // freeze the static shadow map for zero per-frame shadow rendering cost!
  useFrame(() => {
    if (bakeFrames.current < 3 && lightRef.current) {
      lightRef.current.shadow.needsUpdate = true;
      bakeFrames.current++;
    }
  });
  return (
    <directionalLight
      ref={lightRef}
      position={[125, 165, 85]}
      intensity={daylightInspect ? 1.85 : 0.50}
      color={daylightInspect ? "#e6ebee" : "#a2a8ad"}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-155}
      shadow-camera-right={155}
      shadow-camera-top={275}
      shadow-camera-bottom={-275}
      shadow-camera-far={760}
      shadow-normalBias={0.045}
      shadow-autoUpdate={false}
      shadow-needsUpdate={true}
    />
  );
}

export default function HashimaEnvironment() {
  // Optional neutral-daylight diagnostic inspection mode (?daylightInspect=1);
  // default gameplay environment is dark, stormy Nagasaki maritime night.
  const daylightInspect = useMemo(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).has("daylightInspect"),
    [],
  );

  return (
    <>
      <color
        attach="background"
        args={[daylightInspect ? "#9fb0b8" : "#040608"]}
      />
      <fogExp2
        attach="fog"
        args={[
          daylightInspect ? "#9fb0b8" : "#080b0e",
          daylightInspect ? 0.00018 : 0.00158,
        ]}
      />
      {!daylightInspect && <MaritimeNightSky />}
      {/* Veiled storm-night moonlight key (or neutral daylight key in ?daylightInspect=1) */}
      <SunShadowLight daylightInspect={daylightInspect} />
      {/* Shadowless indirect NW storm-sky fill */}
      <directionalLight
        position={[-135, 95, -80]}
        intensity={daylightInspect ? 0.58 : 0.13}
        color={daylightInspect ? "#cad7e0" : "#323a41"}
      />
      <hemisphereLight
        args={
          daylightInspect
            ? ["#cddae0", "#6c6b60", 1.25]
            : ["#1b2026", "#060708", 0.32]
        }
      />
      <Island />
      <HashimaArchitecture />
      <HashimaIndustrialAndLandmarks />
      <HashimaVegetation />
      <ColliderProxies />
      <CoastalWater daylightInspect={daylightInspect} />
      <Surf daylightInspect={daylightInspect} />
      <CoastalRocks />
    </>
  );
}
