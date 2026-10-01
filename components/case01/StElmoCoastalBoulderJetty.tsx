
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";

/**
 * ST ELMO COASTAL BOULDER JETTY v8
 *
 * More rocks + substantially larger rocks.
 * This is intentionally isolated from StElmoLocationTerrain so shoreline
 * density can be tuned without touching the terrain/cliff geometry.
 *
 * Asset sources:
 *   /objects/case01/forest_boulder.glb
 *   /objects/case01/rock.glb
 *
 * Ocean surface: Y = -6.48
 * Coastal lip:   Z ~= 19.5
 * Coastal toe:   Z ~= 32-35
 */

const BOULDER_PATH = "/objects/case01/forest_boulder.glb";
const SECONDARY_PATH = "/objects/case01/rock.glb";

type RockPlacement = {
  x: number;
  y: number;
  z: number;
  size: number;
  yaw: number;
  pitch: number;
  roll: number;
  kind: "boulder" | "secondary";
};

function seeded(n: number): number {
  const v = Math.sin(n * 91.173 + 17.37) * 43758.5453123;
  return v - Math.floor(v);
}

type RockPrototype = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
};

function prepareMaterial(raw: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
  const mats = Array.isArray(raw) ? raw : [raw];

  const prepared = mats.map((mat) => {
    if ((mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
      const basic = mat as THREE.MeshBasicMaterial;
      const standard = new THREE.MeshStandardMaterial({
        map: basic.map ?? null,
        color: basic.color.clone(),
        alphaMap: basic.alphaMap ?? null,
        transparent: basic.transparent,
        opacity: basic.opacity,
        alphaTest: basic.alphaTest,
        side: basic.side,
        vertexColors: basic.vertexColors,
        roughness: 0.92,
        metalness: 0.04,
      });
      standard.depthWrite = basic.depthWrite;
      standard.depthTest = basic.depthTest;
      standard.premultipliedAlpha = basic.premultipliedAlpha;
      return standard;
    }

    const clone = mat.clone();
    if ((clone as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      const standard = clone as THREE.MeshStandardMaterial;
      standard.roughness = 0.92;
      standard.metalness = 0.04;
    }
    return clone;
  });

  return prepared.length === 1 ? prepared[0] : prepared;
}

function extractPrototypes(source: THREE.Group): RockPrototype[] {
  source.updateMatrixWorld(true);

  const meshes: THREE.Mesh[] = [];
  source.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
  });

  if (!meshes.length) return [];

  // Normalize the COMPLETE asset, not just its first mesh.
  // rock.glb contains more than one renderable part, and using
  // only meshes[0] produces the broken white/fractured-looking result.
  const sourceBox = new THREE.Box3().setFromObject(source);
  const center = sourceBox.getCenter(new THREE.Vector3());
  const size = sourceBox.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(maxDim) || maxDim <= 0) return [];

  return meshes.map((mesh) => {
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.translate(-center.x, -sourceBox.min.y, -center.z);
    geometry.scale(1 / maxDim, 1 / maxDim, 1 / maxDim);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    return {
      geometry,
      material: prepareMaterial(mesh.material),
    };
  });
}

function makePlacements(): RockPlacement[] {
  const rocks: RockPlacement[] = [];
  let n = 1200;

  /*
   * Six overlapping bands:
   *   1. Extra seam-lock belt: dense coverage directly over the seam
   *   2. Upper transition: directly below the grassy lip
   *   3. Main transition: big interlocking rocks
   *   4. Lower transition: heavier rocks approaching the toe
   *   5. Outer breaker row: large exposed rocks around the waterline
   *   6. Inner scatter: fills obvious holes without making a uniform wall
   *
   * Deliberately irregular. The goal is geological accumulation, not a
   * perfectly spaced artificial jetty.
   */

  // PRIMARY LAND / COASTAL-APRON LIP COVER
  // This is the actual line that remains visible at the player's feet: the
  // inland edge of the coastal apron sits around Z ~= 15.15 with a slight
  // X-dependent geological waviness. Cover THAT line directly. Do not move
  // the whole transition inland and do not rely on the wider rock fields.
  // Two staggered rows straddle the lip so the boundary disappears under
  // overlapping boulders instead of reading as a clean geometric edge.
  const coastalLipZ = (x: number) =>
    15.15 +
    0.22 * Math.sin(x * 0.052) +
    0.10 * Math.sin(x * 0.137 + 0.8);

  for (let i = 0; i < 176; i += 1) {
    const t = i / 175;
    const x = -125 + t * 250;
    const lip = coastalLipZ(x);
    const z =
      lip - 0.34 +
      seeded(n++) * 0.92 +
      Math.sin(t * Math.PI * 13.0 + 0.55) * 0.18 +
      (seeded(n++) - 0.5) * 0.30;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 2.6,
      y: -0.06 - seeded(n++) * 0.34,
      z,
      size: 1.02 + seeded(n++) * 1.35,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.38,
      roll: (seeded(n++) - 0.5) * 0.34,
      kind: "boulder",
    });
  }

  // A second, slightly smaller row sits just seaward of the lip. This keeps
  // the black/linear edge from reappearing through gaps between the first row.
  for (let i = 0; i < 126; i += 1) {
    const t = i / 125;
    const x = -124 + t * 248;
    const lip = coastalLipZ(x);
    const z =
      lip + 0.34 +
      seeded(n++) * 0.86 +
      Math.sin(t * Math.PI * 10.5 + 1.8) * 0.16 +
      (seeded(n++) - 0.5) * 0.28;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 2.9,
      y: -0.14 - seeded(n++) * 0.42,
      z,
      size: 0.88 + seeded(n++) * 1.18,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.40,
      roll: (seeded(n++) - 0.5) * 0.36,
      kind: "boulder",
    });
  }

  // FARTHER-INLAND ROCK ENCROACHMENT
  // Push the geological transition well into the inland bluff. These are
  // smaller, lower-profile boulders that partially disappear into the ground
  // so the transition reads as scattered exposed bedrock rather than a wall.
  for (let i = 0; i < 156; i += 1) {
    const t = i / 155;
    const x = -125 + t * 250;
    const z =
      12.85 +
      seeded(n++) * 4.35 +
      Math.sin(t * Math.PI * 10.5 + 0.9) * 0.55 +
      (seeded(n++) - 0.5) * 1.15;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 3.2,
      y: -0.22 - seeded(n++) * 0.72,
      z,
      size: 0.78 + seeded(n++) * 1.45,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.28,
      roll: (seeded(n++) - 0.5) * 0.26,
      kind: "boulder",
    });
  }

  // DEEP INLAND SCATTER
  // A looser continuation of the geological encroachment farther into the
  // forest. These are smaller and more widely spaced than the shoulder belt
  // so the coast does not read as a hard line of rocks. They sit partially
  // buried in the ground and use only the known-good boulder asset.
  for (let i = 0; i < 86; i += 1) {
    const t = i / 85;
    const x = -121 + t * 242;
    const z =
      9.55 +
      seeded(n++) * 3.65 +
      Math.sin(t * Math.PI * 8.5 + 2.1) * 0.62 +
      (seeded(n++) - 0.5) * 1.25;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 4.6,
      y: -0.16 - seeded(n++) * 0.62,
      z,
      size: 0.62 + seeded(n++) * 1.35,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.30,
      roll: (seeded(n++) - 0.5) * 0.28,
      kind: "boulder",
    });
  }

  // INLAND SHOULDER BELT
  // Push the transition farther inland so the grass-to-rock boundary is
  // buried under a natural scatter of partially embedded boulders.
  // These stay on the inland side of the coastal lip and use only the
  // known-good boulder asset.
  for (let i = 0; i < 122; i += 1) {
    const t = i / 121;
    const x = -123 + t * 246;
    const z =
      16.35 +
      seeded(n++) * 3.15 +
      Math.sin(t * Math.PI * 9.0 + 1.15) * 0.48 +
      (seeded(n++) - 0.5) * 0.75;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 2.5,
      y: -0.10 - seeded(n++) * 0.48,
      z,
      size: 0.95 + seeded(n++) * 1.55,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.30,
      roll: (seeded(n++) - 0.5) * 0.28,
      kind: "boulder",
    });
  }

  // EXTRA SEAM-LOCK BELT
  // Dense, low-to-medium boulders packed directly over the grass/rock
  // transition. This intentionally overlaps the upper transition instead
  // of leaving a readable horizontal seam. Use the known-good boulder asset
  // only here so the transition cannot inherit the broken secondary asset.
  for (let i = 0; i < 138; i += 1) {
    const t = i / 137;
    const x = -124 + t * 248;
    const z =
      19.15 +
      seeded(n++) * 3.05 +
      Math.sin(t * Math.PI * 11.0 + 0.35) * 0.42 +
      (seeded(n++) - 0.5) * 0.9;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 2.8,
      y: -0.12 - seeded(n++) * 0.78,
      z,
      size: 1.05 + seeded(n++) * 1.65,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.34,
      roll: (seeded(n++) - 0.5) * 0.30,
      kind: "boulder",
    });
  }

  // SEAM INFILL BELT
  // Additional small-to-medium boulders packed tightly along the actual
  // land-to-coastal-rock contact. This is deliberately narrower than the
  // main transition so it fills visible pockets without building a wall.
  // Use only the known-good forest boulder asset for stable visual continuity.
  for (let i = 0; i < 112; i += 1) {
    const t = i / 111;
    const x = -124 + t * 248;
    const z =
      18.25 +
      seeded(n++) * 2.65 +
      Math.sin(t * Math.PI * 12.5 + 1.1) * 0.34 +
      (seeded(n++) - 0.5) * 0.72;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 2.35,
      y: -0.08 - seeded(n++) * 0.62,
      z,
      size: 0.82 + seeded(n++) * 1.35,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.32,
      roll: (seeded(n++) - 0.5) * 0.28,
      kind: "boulder",
    });
  }

  // Upper transition, dense enough to visually erase the grass/rock seam.
  for (let i = 0; i < 118; i += 1) {
    const t = i / 117;
    const x = -120 + t * 240;
    const jitterX = (seeded(n++) - 0.5) * 3.8;
    const z = 19.9 + seeded(n++) * 4.9 + Math.sin(t * Math.PI * 8.0) * 0.65;

    rocks.push({
      x: x + jitterX,
      y: -0.02 - seeded(n++) * 0.20,
      z,
      size: 1.45 + seeded(n++) * 2.15,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.38,
      roll: (seeded(n++) - 0.5) * 0.34,
      kind: seeded(n++) < 0.34 ? "secondary" : "boulder",
    });
  }

  // COASTAL APRON COVER
  // This is the critical seam-covering band. The apron itself is a broad
  // exposed surface, so the rocks need to occupy the apron, not just sit on
  // its inland edge. Pack medium/large boulders across the upper and middle
  // apron to break up the visible linear transition seen from the player.
  // Keep the field irregular and overlapping so it reads as natural
  // accumulated coastal rock rather than a constructed border.
  for (let i = 0; i < 176; i += 1) {
    const t = i / 175;
    const x = -124 + t * 248;
    const z =
      20.55 +
      seeded(n++) * 7.25 +
      Math.sin(t * Math.PI * 10.0 + 0.7) * 0.52 +
      (seeded(n++) - 0.5) * 1.25;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 3.8,
      y: -0.72 - seeded(n++) * 1.35,
      z,
      size: 1.45 + seeded(n++) * 2.15,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.44,
      roll: (seeded(n++) - 0.5) * 0.40,
      kind: "boulder",
    });
  }

  // APRON EDGE BREAKUP
  // Extra low-profile stones sit directly over the most visible inland lip.
  // Their purpose is to destroy the long readable edge without forming a
  // continuous row.
  for (let i = 0; i < 118; i += 1) {
    const t = i / 117;
    const x = -125 + t * 250;
    const z =
      20.15 +
      seeded(n++) * 2.25 +
      Math.sin(t * Math.PI * 13.0 + 1.8) * 0.38 +
      (seeded(n++) - 0.5) * 0.9;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 3.0,
      y: -0.38 - seeded(n++) * 0.72,
      z,
      size: 1.05 + seeded(n++) * 1.65,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.40,
      roll: (seeded(n++) - 0.5) * 0.36,
      kind: "boulder",
    });
  }

  // Main transition. These are intentionally much larger than v2's belt.
  for (let i = 0; i < 104; i += 1) {
    const t = i / 103;
    const x = -123 + t * 246;
    const z = 23.0 + seeded(n++) * 5.4 + Math.sin(t * Math.PI * 5.5 + 0.7) * 0.9;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 4.8,
      y: -1.35 - seeded(n++) * 1.55,
      z,
      size: 2.15 + seeded(n++) * 2.75,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.48,
      roll: (seeded(n++) - 0.5) * 0.42,
      kind: seeded(n++) < 0.30 ? "secondary" : "boulder",
    });
  }

  // Lower transition, fewer but very chunky.
  for (let i = 0; i < 78; i += 1) {
    const t = i / 77;
    const x = -124 + t * 248;
    const z = 27.0 + seeded(n++) * 5.8;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 5.8,
      y: -3.65 - seeded(n++) * 1.85,
      z,
      size: 2.8 + seeded(n++) * 3.15,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.52,
      roll: (seeded(n++) - 0.5) * 0.48,
      kind: seeded(n++) < 0.26 ? "secondary" : "boulder",
    });
  }

  // Outer breaker row. Large enough to visibly emerge around the waterline.
  for (let i = 0; i < 72; i += 1) {
    const t = i / 71;
    const x = -126 + t * 252;
    const z = 30.5 + seeded(n++) * 4.6;

    rocks.push({
      x: x + (seeded(n++) - 0.5) * 6.5,
      y: -5.65 - seeded(n++) * 0.58,
      z,
      size: 3.0 + seeded(n++) * 3.4,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.55,
      roll: (seeded(n++) - 0.5) * 0.52,
      kind: seeded(n++) < 0.22 ? "secondary" : "boulder",
    });
  }

  // Larger "keystone" masses. Sparse enough to prevent a picket-fence rhythm.
  for (let i = 0; i < 42; i += 1) {
    const x = -118 + seeded(n++) * 236;
    const z = 21.0 + seeded(n++) * 11.5;

    rocks.push({
      x,
      y: -0.65 - seeded(n++) * 4.55,
      z,
      size: 3.8 + seeded(n++) * 3.6,
      yaw: seeded(n++) * Math.PI * 2,
      pitch: (seeded(n++) - 0.5) * 0.58,
      roll: (seeded(n++) - 0.5) * 0.55,
      kind: seeded(n++) < 0.25 ? "secondary" : "boulder",
    });
  }

  return rocks;
}

const CHUNK_SIZE = 40;

function getChunkKey(x: number, z: number): string {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  return `${cx},${cz}`;
}

function buildChunkedInstancedMeshes(
  prototype: RockPrototype,
  placements: RockPlacement[],
  namePrefix: string,
): THREE.InstancedMesh[] {
  const chunkMap = new Map<string, RockPlacement[]>();
  for (const p of placements) {
    const key = getChunkKey(p.x, p.z);
    let list = chunkMap.get(key);
    if (!list) {
      list = [];
      chunkMap.set(key, list);
    }
    list.push(p);
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  const chunkMeshes: THREE.InstancedMesh[] = [];

  for (const [chunkKey, chunkPlacements] of chunkMap.entries()) {
    if (!chunkPlacements.length) continue;
    const inst = new THREE.InstancedMesh(
      prototype.geometry,
      prototype.material,
      chunkPlacements.length,
    );
    inst.name = `${namePrefix}-${chunkKey}`;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = true;

    chunkPlacements.forEach((p, i) => {
      position.set(p.x, p.y, p.z);
      euler.set(p.pitch, p.yaw, p.roll, "YXZ");
      quaternion.setFromEuler(euler);
      scale.setScalar(p.size);

      matrix.compose(position, quaternion, scale);
      inst.setMatrixAt(i, matrix);
    });

    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingBox();
    inst.computeBoundingSphere();
    chunkMeshes.push(inst);
  }

  return chunkMeshes;
}

export default function StElmoCoastalBoulderJetty() {
  const boulderScene = useGLTF(BOULDER_PATH).scene as THREE.Group;
  const secondaryScene = useGLTF(SECONDARY_PATH).scene as THREE.Group;

  const meshes = useMemo(() => {
    const placements = makePlacements();

    const boulder = placements.filter((p) => p.kind === "boulder");
    const secondary = placements.filter((p) => p.kind === "secondary");

    const boulderPrototypes = extractPrototypes(boulderScene);
    const secondaryPrototypes = extractPrototypes(secondaryScene);

    const result: THREE.InstancedMesh[] = [];

    if (boulder.length) {
      boulderPrototypes.forEach((prototype, index) => {
        result.push(
          ...buildChunkedInstancedMeshes(
            prototype,
            boulder,
            `st-elmo-coastal-boulder-jetty-v4-${index}`,
          ),
        );
      });
    }

    if (secondary.length) {
      secondaryPrototypes.forEach((prototype, index) => {
        result.push(
          ...buildChunkedInstancedMeshes(
            prototype,
            secondary,
            `st-elmo-coastal-secondary-jetty-v4-${index}`,
          ),
        );
      });
    }

    return result;
  }, [boulderScene, secondaryScene]);

  return (
    <group name="st-elmo-coastal-boulder-jetty-v3-more-bigger">
      {meshes.map((mesh) => (
        <primitive key={mesh.name} object={mesh} dispose={null} />
      ))}
    </group>
  );
}

useGLTF.preload(BOULDER_PATH);
useGLTF.preload(SECONDARY_PATH);
