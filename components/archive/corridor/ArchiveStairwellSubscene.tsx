import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { applyBrassPatina } from "../shaders/ArchiveAgingShaders";
import {
  excludeArchiveCoolAmbient,
  getStairwellConcreteMaterial,
  STAIR_CONCRETE_TILE_METRES,
} from "./ArchiveCorridorMaterials";
import { BASEMENT_HEIGHT } from "@/lib/archive/archiveBasementLayout";
import { registerShadowLight } from "@/hooks/useShadowOptimization";

export { STAIR_CONCRETE_TILE_METRES };

export interface StairwellSubsceneProps {
  position?: [number, number, number];
  rotationY?: number;
}

/**
 * ARCHIVE FIVE-LEVEL SWITCHBACK STAIRWELL
 * 
 * Five levels connected by four switchback storeys (4.00m rise per storey):
 * - Floor 4: +4.00m (Observatory & Attic)
 * - Floor 3:  0.00m (Main Archive)
 * - Floor 2: -4.00m (General Archives)
 * - Floor 1: -8.00m (Restricted Records & Administration)
 * - Basement B: -12.00m (Basement & Archival Vault)
 * 
 * Each storey has:
 * - Flight A (Left, x in [-1.10, -0.10]): 12 risers (0.1667m), 11 treads (0.28m), 2.00m vertical rise, 3.08m run.
 *   Descends in +Z from Floor Landing (z = 1.20m) to Intermediate Landing (z = 4.28m).
 * - Intermediate Landing (z in [4.28, 5.48]): 1.20m deep x 2.20m wide at Y = baseY - 2.00m.
 * - Flight B (Right, x in [+0.10, +1.10]): 12 risers, 11 treads, 2.00m vertical rise, 3.08m run.
 *   Descends in -Z from Intermediate Landing (z = 4.28m) to Lower Floor Landing (z = 1.20m).
 * - Floor Landing (z in [0.00, 1.20]): 1.20m deep x 2.20m wide at Y = baseY - 4.00m.
 * - Central well gap: 0.20m (x in [-0.10, +0.10]) with continuous railings and newel posts.
 */

import { STOREY_RISE, HALF_RISE, NUM_RISERS, RISER_HEIGHT, NUM_TREADS, TREAD_DEPTH, FLIGHT_RUN, FLIGHT_WIDTH, WELL_GAP, SHAFT_CLEAR_WIDTH, HALF_CLEAR_W, LANDING_DEPTH, SHAFT_CLEAR_LENGTH, WALL_THICKNESS, FLOOR_THICKNESS, FLOOR_LEVELS, STOREYS } from '@/lib/archive/archiveStairwellLayout';
export { STOREY_RISE, HALF_RISE, NUM_RISERS, RISER_HEIGHT, NUM_TREADS, TREAD_DEPTH, FLIGHT_RUN, FLIGHT_WIDTH, WELL_GAP, SHAFT_CLEAR_WIDTH, HALF_CLEAR_W, LANDING_DEPTH, SHAFT_CLEAR_LENGTH, WALL_THICKNESS, FLOOR_THICKNESS, FLOOR_LEVELS, STOREYS } from '@/lib/archive/archiveStairwellLayout';

function createBox(
  pos: [number, number, number],
  size: [number, number, number],
  mat: THREE.Material,
  name?: string,
  isCollider = false,
  castShadow = false
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...pos);
  if (name) mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (isCollider) {
    mesh.userData.isStairCollider = true;
    mesh.userData.archiveStairwellCollider = true;
  }
  return mesh;
}

/** The shaft walls are single tall boxes, so their authored 0..1 UVs would stretch
 * one texture across ~16 m. Bake stairwell-aligned planar UVs instead, using the
 * vertex's dominant world normal: u/v are metres along the two tangent axes, so
 * every wall section shares one continuous, equal-density mapping. `originX/Z`
 * place a wall authored outside the shaft into the same tiling phase. */
export function applyStairConcreteWorldUVs(
  mesh: THREE.Mesh,
  tile = STAIR_CONCRETE_TILE_METRES,
  originX = 0,
  originZ = 0,
) {
  mesh.updateWorldMatrix(true, false);
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  if (!position || !normal) return;
  const uv = new Float32Array(position.count * 2);
  const point = new THREE.Vector3();
  const vertexNormal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    vertexNormal.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
    const ax = Math.abs(vertexNormal.x), ay = Math.abs(vertexNormal.y), az = Math.abs(vertexNormal.z);
    let u: number, v: number;
    if (ax >= ay && ax >= az) { u = point.z - originZ; v = point.y; }
    else if (ay >= ax && ay >= az) { u = point.x - originX; v = point.z - originZ; }
    else { u = point.x - originX; v = point.y; }
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Refined architectural breadloaf handrail cross-section with beveled/eased top edges */
function createHandrailGeometry(
  length: number,
  width = 0.06,
  height = 0.06,
  bevel = 0.012
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const halfW = width / 2;
  const halfH = height / 2;
  // Breadloaf architectural profile with chamfered upper corners
  shape.moveTo(-halfW, -halfH);
  shape.lineTo(halfW, -halfH);
  shape.lineTo(halfW, halfH - bevel);
  shape.lineTo(halfW - bevel, halfH);
  shape.lineTo(-halfW + bevel, halfH);
  shape.lineTo(-halfW, halfH - bevel);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geom.translate(0, 0, -length / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Refined newel post with architectural plinth base, necking bead, and chamfered finial cap */
function createNewelPost(
  pos: [number, number, number],
  mat: THREE.Material,
  name?: string
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...pos);
  if (name) group.name = name;

  // 1. Grounded Plinth Base Block
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.10), mat);
  plinth.position.set(0, 0.06, 0);
  plinth.castShadow = false;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Transition collar
  const baseCollar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.09), mat);
  baseCollar.position.set(0, 0.13, 0);
  baseCollar.castShadow = false;
  baseCollar.receiveShadow = true;
  group.add(baseCollar);

  // 2. Main Post Shaft (0.08m square, height 0.85m)
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), mat);
  shaft.position.set(0, 0.14 + 0.85 / 2, 0);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // 3. Necking Moulding at rail junction height
  const necking = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.024, 0.092), mat);
  necking.position.set(0, 1.002, 0);
  necking.castShadow = false;
  necking.receiveShadow = true;
  group.add(necking);

  // 4. Molded Cap Plate
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.028, 0.104), mat);
  cap.position.set(0, 1.028, 0);
  cap.castShadow = false;
  cap.receiveShadow = true;
  group.add(cap);

  // 5. Faceted Finial Peak
  const finial = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.075), mat);
  finial.position.set(0, 1.0545, 0);
  finial.castShadow = false;
  finial.receiveShadow = true;
  group.add(finial);

  return group;
}

const STAIRWELL_PLAQUE_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();

function createPlaqueTexture(line1: string, line2: string): THREE.CanvasTexture | null {
  const cacheKey = `${line1}|${line2}`;
  if (STAIRWELL_PLAQUE_TEXTURE_CACHE.has(cacheKey)) {
    return STAIRWELL_PLAQUE_TEXTURE_CACHE.get(cacheKey)!;
  }
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Rich antique brass gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, "#735728");
  grad.addColorStop(0.2, "#a88849");
  grad.addColorStop(0.5, "#d9c07e");
  grad.addColorStop(0.8, "#b09151");
  grad.addColorStop(1, "#664d23");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Border inlay
  ctx.strokeStyle = "#382912";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.strokeStyle = "#eedaa2";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 128);

  // Corner rivets
  ctx.fillStyle = "#30220e";
  for (const [rx, ry] of [[20, 20], [492, 20], [20, 140], [492, 140]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engraved text
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = "bold 32px 'Times New Roman', Georgia, serif";
  const line1Width = ctx.measureText(line1).width;
  if (line1Width > 452) {
    ctx.font = `bold ${(32 * 452 / line1Width).toFixed(1)}px 'Times New Roman', Georgia, serif`;
  }
  ctx.fillStyle = "rgba(255, 245, 220, 0.4)";
  ctx.fillText(line1, 256, 56);
  ctx.fillStyle = "#1e1408";
  ctx.fillText(line1, 255, 55);

  ctx.font = "italic 24px 'Times New Roman', Georgia, serif";
  const line2Width = ctx.measureText(line2).width;
  if (line2Width > 452) {
    ctx.font = `italic ${(24 * 452 / line2Width).toFixed(1)}px 'Times New Roman', Georgia, serif`;
  }
  ctx.fillStyle = "rgba(255, 245, 220, 0.4)";
  ctx.fillText(line2, 256, 106);
  ctx.fillStyle = "#26190a";
  ctx.fillText(line2, 255, 105);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  STAIRWELL_PLAQUE_TEXTURE_CACHE.set(cacheKey, texture);
  return texture;
}

function batchStaticMeshes(root: THREE.Group, extraObjects: THREE.Object3D[] = []): THREE.Group {
  root.updateMatrixWorld(true);
  const batchedGroup = new THREE.Group();
  batchedGroup.name = root.name;

  const geometriesByMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const specialObjects: THREE.Object3D[] = [...extraObjects];

  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;

    if (
      node.name?.includes("plaque") ||
      Array.isArray(node.material) ||
      !node.geometry
    ) {
      const specialMesh = node.clone();
      node.updateWorldMatrix(true, false);
      specialMesh.position.setFromMatrixPosition(node.matrixWorld);
      specialMesh.quaternion.setFromRotationMatrix(node.matrixWorld);
      specialMesh.scale.setFromMatrixScale(node.matrixWorld);
      specialObjects.push(specialMesh);
      return;
    }

    const mat = node.material;
    let list = geometriesByMaterial.get(mat);
    if (!list) {
      list = [];
      geometriesByMaterial.set(mat, list);
    }

    const geo = node.geometry.clone();
    node.updateWorldMatrix(true, false);
    geo.applyMatrix4(node.matrixWorld);
    list.push(geo);
  });

  geometriesByMaterial.forEach((geos, mat) => {
    if (geos.length === 1) {
      const mesh = new THREE.Mesh(geos[0], mat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      batchedGroup.add(mesh);
    } else if (geos.length > 1) {
      const hasIndexed = geos.some((g) => g.index !== null);
      const hasNonIndexed = geos.some((g) => g.index === null);
      const geosToMerge = (hasIndexed && hasNonIndexed)
        ? geos.map((g) => (g.index ? g.toNonIndexed() : g.clone()))
        : geos;

      const merged = mergeGeometries(geosToMerge, false);
      if (geosToMerge !== geos) {
        geosToMerge.forEach((g) => g.dispose());
      }
      if (merged) {
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        geos.forEach((g) => g.dispose());
        const mesh = new THREE.Mesh(merged, mat);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        batchedGroup.add(mesh);
      } else {
        geos.forEach((g) => {
          const fallbackMesh = new THREE.Mesh(g, mat);
          fallbackMesh.receiveShadow = true;
          fallbackMesh.castShadow = true;
          batchedGroup.add(fallbackMesh);
        });
      }
    }
  });

  specialObjects.forEach((obj) => batchedGroup.add(obj));
  return batchedGroup;
}

export default function ArchiveStairwellSubscene({ position = [0, 0, 0], rotationY = 0 }: StairwellSubsceneProps) {
  const materials = useMemo(() => {
    // One concrete material for the whole stairwell system; the corridor network
    // binds the same instance to the stairwell face of its separating wall.
    const plaster = getStairwellConcreteMaterial();

    const floor = new THREE.MeshStandardMaterial({
      color: "#3a281a",
      roughness: 0.78,
      metalness: 0.08,
    });

    const treadWood = new THREE.MeshStandardMaterial({
      color: "#362417",
      roughness: 0.72,
      metalness: 0.06,
    });
    treadWood.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTreadLocalPos;
        varying vec3 vTreadLocalNorm;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTreadLocalPos = position;
        vTreadLocalNorm = normal;
        // Physical shallow concave tread wear hollow (5-7mm deep) on top surface
        if (normal.y > 0.70) {
          float footTrafficX = 1.0 - smoothstep(0.12, 0.40, abs(position.x));
          float edgeRunZ = smoothstep(0.01, 0.12, abs(position.z));
          float hollow = 0.006 * footTrafficX * edgeRunZ;
          transformed.y -= hollow;
        }`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTreadLocalPos;
        varying vec3 vTreadLocalNorm;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float isTreadTop = smoothstep(0.70, 0.95, vTreadLocalNorm.y);
        float footTraffic = 1.0 - smoothstep(0.12, 0.40, abs(vTreadLocalPos.x));
        float frontEdge = smoothstep(0.01, 0.12, abs(vTreadLocalPos.z));
        float hollowMask = isTreadTop * footTraffic * frontEdge;

        // Smoother, polished worn amber oak in central footfall zone (#543622)
        vec3 wornAmberOak = vec3(0.33, 0.21, 0.13);
        diffuseColor.rgb = mix(diffuseColor.rgb, wornAmberOak, hollowMask * 0.72);

        // Accumulated corner dust & grime near stringers (|x| > 0.40) and risers
        float stringerGrime = isTreadTop * smoothstep(0.36, 0.48, abs(vTreadLocalPos.x));
        vec3 grimeTone = vec3(0.14, 0.10, 0.07);
        diffuseColor.rgb = mix(diffuseColor.rgb, grimeTone, stringerGrime * 0.65);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float isTreadTopR = smoothstep(0.70, 0.95, vTreadLocalNorm.y);
        float footTrafficR = 1.0 - smoothstep(0.12, 0.40, abs(vTreadLocalPos.x));
        float frontEdgeR = smoothstep(0.01, 0.12, abs(vTreadLocalPos.z));
        float hollowMaskR = isTreadTopR * footTrafficR * frontEdgeR;
        // Worn path is polished smooth (~0.35 roughness)
        roughnessFactor = mix(roughnessFactor, 0.35, hollowMaskR * 0.85);
        // Stringer/riser crevices accumulate dust (~0.95 roughness)
        float stringerGrimeR = isTreadTopR * smoothstep(0.36, 0.48, abs(vTreadLocalPos.x));
        roughnessFactor = mix(roughnessFactor, 0.95, stringerGrimeR * 0.80);`
      );
    };
    treadWood.customProgramCacheKey = () => "archive-stairwell-tread-wear-v1";

    const riserWood = new THREE.MeshStandardMaterial({
      color: "#24170d",
      roughness: 0.88,
      metalness: 0.02,
    });
    const stringerWood = new THREE.MeshStandardMaterial({
      color: "#22150b",
      roughness: 0.82,
      metalness: 0.04,
    });
    const soffitPlaster = new THREE.MeshStandardMaterial({
      color: "#4e473b",
      roughness: 0.92,
      metalness: 0.02,
    });

    const railWood = new THREE.MeshStandardMaterial({
      color: "#2c1b0f",
      roughness: 0.58,
      metalness: 0.12,
    });
    railWood.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRailLocalNorm;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vRailLocalNorm = objectNormal;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRailLocalNorm;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Upper crown hand contact line has warm polished amber wood (#4a2a16)
        // Lower underside & crevices have dark crazed varnish (#1e1208)
        float gripFactor = smoothstep(0.15, 0.70, vRailLocalNorm.y);
        vec3 gripAmber = vec3(0.29, 0.16, 0.09);
        vec3 darkVarnish = vec3(0.12, 0.07, 0.03);
        diffuseColor.rgb = mix(darkVarnish, gripAmber, gripFactor);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float gripFactorR = smoothstep(0.15, 0.70, vRailLocalNorm.y);
        // Polished hand contact line ~0.28 roughness vs dark crazed varnish ~0.85
        roughnessFactor = mix(0.85, 0.28, gripFactorR);`
      );
    };
    railWood.customProgramCacheKey = () => "archive-stairwell-rail-wear-v1";

    const metalTrim = new THREE.MeshStandardMaterial({
      color: "#221d18",
      roughness: 0.55,
      metalness: 0.50,
    });
    const doorWood = new THREE.MeshStandardMaterial({
      color: "#302013",
      roughness: 0.80,
      metalness: 0.05,
    });
    const doorFrameWood = new THREE.MeshStandardMaterial({
      color: "#22150c",
      roughness: 0.84,
      metalness: 0.02,
    });
    const vaultMetal = new THREE.MeshStandardMaterial({
      color: "#1c1c1f",
      roughness: 0.55,
      metalness: 0.70,
    });

    const brassHardware = new THREE.MeshStandardMaterial({
      color: "#c29b46",
      roughness: 0.38,
      metalness: 0.75,
    });
    applyBrassPatina(brassHardware, { keySuffix: "stairwell-hardware" });

    const lampGlass = new THREE.MeshStandardMaterial({
      color: "#fff1d0",
      emissive: "#e69b3f",
      emissiveIntensity: 1.05,
      roughness: 0.30,
    });

    const stairwellMats = {
      plaster,
      floor,
      treadWood,
      riserWood,
      stringerWood,
      soffitPlaster,
      railWood,
      metalTrim,
      doorWood,
      doorFrameWood,
      vaultMetal,
      brassHardware,
      lampGlass,
    };
    Object.entries(stairwellMats).forEach(([k, m]) => {
      if (k !== "lampGlass") excludeArchiveCoolAmbient(m);
    });
    return stairwellMats;
  }, []);

  const architecture = useMemo(() => {
    const root = new THREE.Group();
    root.name = "archive-stairwell-five-level-switchback";
    const {
      plaster,
      floor,
      treadWood,
      riserWood,
      stringerWood,
      soffitPlaster,
      railWood,
      metalTrim,
      doorWood,
      doorFrameWood,
      vaultMetal,
      brassHardware,
    } = materials;

    const shaftWallBottom = -12.00 - 0.20;
    const shaftWallTop = 4.00 + STOREY_RISE;
    const totalHeight = shaftWallTop - shaftWallBottom;
    const centerY = (shaftWallTop + shaftWallBottom) / 2;

    // 1. OUTER SHAFT ENCLOSING WALLS
    // Side walls and slabs start flush at z = 0.00 (where they interface cleanly with
    // the corridor-to-stairwell separating wall) and extend to z = SHAFT_CLEAR_LENGTH + WALL_THICKNESS.
    // They never protrude into negative Z (corridor territory), eliminating corridor crenels.
    const shaftEnclosureLength = SHAFT_CLEAR_LENGTH + WALL_THICKNESS;
    const shaftEnclosureCenterZ = shaftEnclosureLength / 2;

    // West Wall (Left): inner face at x = -HALF_CLEAR_W (-1.10)
    root.add(
      createBox(
        [-HALF_CLEAR_W - WALL_THICKNESS / 2, centerY, shaftEnclosureCenterZ],
        [WALL_THICKNESS, totalHeight, shaftEnclosureLength],
        plaster,
        "west-shaft-wall",
        false,
        true
      )
    );
    // East Wall (Right): inner face at x = +HALF_CLEAR_W (+1.10)
    root.add(
      createBox(
        [HALF_CLEAR_W + WALL_THICKNESS / 2, centerY, shaftEnclosureCenterZ],
        [WALL_THICKNESS, totalHeight, shaftEnclosureLength],
        plaster,
        "east-shaft-wall",
        false,
        true
      )
    );
    // North Wall (Back): inner face at z = SHAFT_CLEAR_LENGTH (5.48)
    root.add(
      createBox(
        [0, centerY, SHAFT_CLEAR_LENGTH + WALL_THICKNESS / 2],
        [SHAFT_CLEAR_WIDTH + WALL_THICKNESS * 2, totalHeight, WALL_THICKNESS],
        plaster,
        "north-shaft-wall",
        false,
        true
      )
    );
    // Shaft Ceiling (top slab at +8.00)
    root.add(
      createBox(
        [0, 4.00 + 4.00 + FLOOR_THICKNESS / 2, shaftEnclosureCenterZ],
        [SHAFT_CLEAR_WIDTH + WALL_THICKNESS * 2, FLOOR_THICKNESS, shaftEnclosureLength],
        plaster,
        "shaft-ceiling-slab"
      )
    );
    // Shaft Basement Foundation (bottom slab below Level -3)
    root.add(
      createBox(
        [0, -12.00 - 0.20 - FLOOR_THICKNESS / 2, shaftEnclosureCenterZ],
        [SHAFT_CLEAR_WIDTH + WALL_THICKNESS * 2, FLOOR_THICKNESS, shaftEnclosureLength],
        floor,
        "shaft-foundation-slab"
      )
    );

    // 2. SOUTH WALL (FRONT) WITH LEVEL PORTALS & DESTINATION DOORS
    // Inner face at z = 0.00
    for (const lvl of FLOOR_LEVELS) {
      const y = lvl.y;


      // Each completed floor owns its portal wall and interactive door.
      // Engraved Brass Identification Plaque
      const plaqueTex = createPlaqueTexture(lvl.code, lvl.name);
      if (plaqueTex) {
        const plaqueMat = new THREE.MeshStandardMaterial({
          map: plaqueTex,
          roughness: 0.35,
          metalness: 0.65,
        });
        const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.12), plaqueMat);
        plaque.position.set(0, y + 2.55, 0.01);
        root.add(plaque);
      }
    }

    // 2b. SOUTH STOREY CLOSURES
    // Every floor's stairwall is 3.2 m tall (the basement's 3.65 m) while a
    // switchback storey rises 4.00 m. Without these concrete bands the open
    // shaft looks into the inter-storey floor void above each landing wall.
    // The ground storey is closed by the corridor separating wall (4.00 m) and
    // the attic wall already reaches the shaft ceiling.
    for (const lvl of FLOOR_LEVELS) {
      if (lvl.level === 0 || lvl.level === 1) continue;
      const landingWallTop = lvl.level === -3 ? BASEMENT_HEIGHT : 3.2;
      const bandHeight = STOREY_RISE - landingWallTop;
      if (bandHeight <= 0.001) continue;
      root.add(
        createBox(
          [0, lvl.y + landingWallTop + bandHeight / 2, -WALL_THICKNESS / 2],
          [SHAFT_CLEAR_WIDTH + WALL_THICKNESS * 2, bandHeight, WALL_THICKNESS],
          plaster,
          `south-storey-closure-lvl${lvl.level}`
        )
      );
    }

    // 3. FIVE FLOOR LANDINGS (z in [0.00, 1.20])
    for (const lvl of FLOOR_LEVELS) {
      const y = lvl.y;
      // Landing deck slab (z in [0.00, 1.15m] to abut the 0.05m oak nosing without coplanar overlap)
      const deckDepth = LANDING_DEPTH - 0.05; // 1.15m
      root.add(
        createBox(
          [0, y - FLOOR_THICKNESS / 2, deckDepth / 2],
          [SHAFT_CLEAR_WIDTH, FLOOR_THICKNESS, deckDepth],
          floor,
          `floor-landing-deck-lvl${lvl.level}`,
          true
        )
      );
      // Oak nosing strip along landing rear edge (z in [1.15, 1.20])
      root.add(
        createBox(
          [0, y - 0.015, LANDING_DEPTH - 0.025],
          [SHAFT_CLEAR_WIDTH, 0.03, 0.05],
          treadWood,
          `landing-nosing-lvl${lvl.level}`
        )
      );
      // Skirting board along side walls with architectural stepped cap moulding
      root.add(createBox([-HALF_CLEAR_W + 0.015, y + 0.08, LANDING_DEPTH / 2], [0.03, 0.16, LANDING_DEPTH], doorFrameWood));
      root.add(createBox([-HALF_CLEAR_W + 0.018, y + 0.165, LANDING_DEPTH / 2], [0.036, 0.02, LANDING_DEPTH], doorFrameWood));
      root.add(createBox([+HALF_CLEAR_W - 0.015, y + 0.08, LANDING_DEPTH / 2], [0.03, 0.16, LANDING_DEPTH], doorFrameWood));
      root.add(createBox([+HALF_CLEAR_W - 0.018, y + 0.165, LANDING_DEPTH / 2], [0.036, 0.02, LANDING_DEPTH], doorFrameWood));

      // Guardrail across central well opening at z = 1.20 (x in [-0.10, +0.10]), anchoring cleanly into newel posts
      root.add(createBox([0, y + 0.90, LANDING_DEPTH + 0.02], [WELL_GAP + 0.06, 0.06, 0.06], railWood));
      root.add(createBox([-WELL_GAP / 4, y + 0.45, LANDING_DEPTH + 0.02], [0.03, 0.84, 0.03], railWood));
      root.add(createBox([+WELL_GAP / 4, y + 0.45, LANDING_DEPTH + 0.02], [0.03, 0.84, 0.03], railWood));

      // Level +1 Dead-End Safety Guard (blocks right side x in [0.10, 1.10] where no stair exists above +4.00)
      if (lvl.level === 1) {
        const guardW = FLIGHT_WIDTH;
        const guardX = +HALF_CLEAR_W - guardW / 2; // +0.60
        root.add(createBox([guardX, y + 0.92, LANDING_DEPTH], [guardW, 0.06, 0.06], railWood, "lvl1-safety-rail"));
        for (let bx = 0.15; bx <= 1.05; bx += 0.15) {
          root.add(createBox([bx, y + 0.45, LANDING_DEPTH], [0.03, 0.84, 0.03], railWood));
        }
      }

    }

    // 4. FOUR INTERMEDIATE HALF-LANDINGS (z in [4.28, 5.48])
    for (const storey of STOREYS) {
      const yMid = storey.yMid;
      const midDeckDepth = LANDING_DEPTH - 0.05; // 1.15m (z in [4.33, 5.48])
      const midDeckCenterZ = LANDING_DEPTH + FLIGHT_RUN + 0.05 + midDeckDepth / 2; // 4.28 + 0.05 + 0.575 = 4.065
      // Intermediate landing slab
      root.add(
        createBox(
          [0, yMid - FLOOR_THICKNESS / 2, midDeckCenterZ],
          [SHAFT_CLEAR_WIDTH, FLOOR_THICKNESS, midDeckDepth],
          floor,
          `mid-landing-deck-storey${storey.index}`,
          true
        )
      );
      // Oak nosing strip along intermediate landing front edge (z in [4.28, 3.49])
      root.add(
        createBox(
          [0, yMid - 0.015, LANDING_DEPTH + FLIGHT_RUN + 0.025],
          [SHAFT_CLEAR_WIDTH, 0.03, 0.05],
          treadWood,
          `mid-landing-nosing-storey${storey.index}`
        )
      );
      // Skirting board along back and side walls with architectural stepped cap moulding
      root.add(createBox([0, yMid + 0.08, SHAFT_CLEAR_LENGTH - 0.015], [SHAFT_CLEAR_WIDTH, 0.16, 0.03], doorFrameWood));
      root.add(createBox([0, yMid + 0.165, SHAFT_CLEAR_LENGTH - 0.018], [SHAFT_CLEAR_WIDTH, 0.02, 0.036], doorFrameWood));
      root.add(createBox([-HALF_CLEAR_W + 0.015, yMid + 0.08, midDeckCenterZ], [0.03, 0.16, midDeckDepth], doorFrameWood));
      root.add(createBox([-HALF_CLEAR_W + 0.018, yMid + 0.165, midDeckCenterZ], [0.036, 0.02, midDeckDepth], doorFrameWood));
      root.add(createBox([+HALF_CLEAR_W - 0.015, yMid + 0.08, midDeckCenterZ], [0.03, 0.16, midDeckDepth], doorFrameWood));
      root.add(createBox([+HALF_CLEAR_W - 0.018, yMid + 0.165, midDeckCenterZ], [0.036, 0.02, midDeckDepth], doorFrameWood));

      // Guardrail across central well opening at z = 4.28 (x in [-0.10, +0.10]), anchoring cleanly into newel posts
      root.add(createBox([0, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.02], [WELL_GAP + 0.06, 0.06, 0.06], railWood));
      root.add(createBox([-WELL_GAP / 4, yMid + 0.45, LANDING_DEPTH + FLIGHT_RUN - 0.02], [0.03, 0.84, 0.03], railWood));
      root.add(createBox([+WELL_GAP / 4, yMid + 0.45, LANDING_DEPTH + FLIGHT_RUN - 0.02], [0.03, 0.84, 0.03], railWood));
    }

    // 5. EIGHT STAIR FLIGHTS (4 Storeys x 2 Switchback Flights)
    const stairTreadGeo = new THREE.BoxGeometry(FLIGHT_WIDTH - 0.02, 0.035, TREAD_DEPTH + 0.025);
    const stairScotiaGeo = new THREE.BoxGeometry(FLIGHT_WIDTH - 0.02, 0.012, 0.012);
    const stairRiserGeo = new THREE.BoxGeometry(FLIGHT_WIDTH - 0.02, RISER_HEIGHT, 0.022);

    const totalTreads = STOREYS.length * 2 * NUM_TREADS;
    const totalRisers = STOREYS.length * 2 * NUM_RISERS;

    const treadsInstanced = new THREE.InstancedMesh(stairTreadGeo, treadWood, totalTreads);
    treadsInstanced.name = "stairwell-treads-instanced";
    treadsInstanced.castShadow = true;
    treadsInstanced.receiveShadow = true;

    const scotiasInstanced = new THREE.InstancedMesh(stairScotiaGeo, treadWood, totalTreads);
    scotiasInstanced.name = "stairwell-scotias-instanced";
    scotiasInstanced.castShadow = true;
    scotiasInstanced.receiveShadow = true;

    const risersInstanced = new THREE.InstancedMesh(stairRiserGeo, riserWood, totalRisers);
    risersInstanced.name = "stairwell-risers-instanced";
    risersInstanced.castShadow = true;
    risersInstanced.receiveShadow = true;

    let treadIdx = 0;
    let riserIdx = 0;

    for (const storey of STOREYS) {
      const { index, yUpper, yMid, yLower } = storey;

      // ============================================================
      // FLIGHT A (LEFT): Descends in +Z from yUpper to yMid
      // X in [-1.10, -0.10], center x = -0.60, width 1.00m
      // Z in [1.20, 4.28], run 3.08m
      // ============================================================
      const flightAX = -HALF_CLEAR_W + FLIGHT_WIDTH / 2; // -0.60
      const innerRailX_A = -WELL_GAP / 2 - 0.02; // -0.12
      const wallRailX_A = -HALF_CLEAR_W + 0.04; // -1.06

      // Sloped underside soffit panel
      const flightLen = Math.hypot(FLIGHT_RUN, HALF_RISE); // ~2.7525m
      const flightAngle = Math.atan2(HALF_RISE, FLIGHT_RUN); // ~35.54 deg
      const tanA = Math.tan(flightAngle);
      const cosA = Math.cos(flightAngle);
      const soffitMeshA = new THREE.Mesh(new THREE.BoxGeometry(FLIGHT_WIDTH - 0.02, 0.05, flightLen), soffitPlaster);
      soffitMeshA.position.set(flightAX, (yUpper + yMid) / 2 - 0.22, LANDING_DEPTH + FLIGHT_RUN / 2);
      soffitMeshA.rotation.x = flightAngle;
      root.add(soffitMeshA);

      // Stringers (Outer 2mm inside wall to avoid z-fighting, Inner along central well)
      const outerStringerA = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, flightLen), stringerWood);
      outerStringerA.position.set(-HALF_CLEAR_W + 0.022, (yUpper + yMid) / 2 - 0.12, LANDING_DEPTH + FLIGHT_RUN / 2);
      outerStringerA.rotation.x = flightAngle;
      root.add(outerStringerA);

      const innerStringerA = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, flightLen), stringerWood);
      innerStringerA.position.set(-WELL_GAP / 2 - 0.02, (yUpper + yMid) / 2 - 0.12, LANDING_DEPTH + FLIGHT_RUN / 2);
      innerStringerA.rotation.x = flightAngle;
      root.add(innerStringerA);

      // 8 Individual Treads + 9 Risers with Scotia Nosing Mouldings
      const railCenterY_A = (yUpper + yMid) / 2 + 0.90;
      const railCenterZ_A = LANDING_DEPTH + FLIGHT_RUN / 2;

      for (let i = 0; i < NUM_TREADS; i++) {
        const stepY = yUpper - (i + 1) * RISER_HEIGHT;
        const stepZ = LANDING_DEPTH + (i + 0.5) * TREAD_DEPTH;

        // Tread: 0.305m deep with 0.025m front nosing overhang (overhanging in +Z)
        treadsInstanced.setMatrixAt(
          treadIdx,
          new THREE.Matrix4().setPosition(flightAX, stepY - 0.0175, stepZ + 0.0125)
        );

        // Architectural Scotia cove fillet supporting tread nosing directly under overhang
        scotiasInstanced.setMatrixAt(
          treadIdx,
          new THREE.Matrix4().setPosition(flightAX, stepY - 0.041, stepZ + 0.146)
        );
        treadIdx++;

        // Riser behind tread
        risersInstanced.setMatrixAt(
          riserIdx++,
          new THREE.Matrix4().setPosition(flightAX, stepY + RISER_HEIGHT / 2 - 0.0175, LANDING_DEPTH + i * TREAD_DEPTH + 0.011)
        );

        // Balusters on inner stringer (fitted precisely under handrail bottom mortise)
        for (const boff of [-0.07, 0.07]) {
          const bz = stepZ + boff;
          const yRailAtBz = railCenterY_A - tanA * (bz - railCenterZ_A);
          const yRailBottom = yRailAtBz - (0.03 / cosA);
          const bTop = yRailBottom + 0.003;
          const bBottom = stepY;
          const bHeight = Math.max(0.1, bTop - bBottom);
          const bCenterY = (bTop + bBottom) / 2;
          root.add(createBox([innerRailX_A, bCenterY, bz], [0.03, bHeight, 0.03], railWood));
        }
      }
      // Riser 9 connecting Step 8 down to intermediate landing
      risersInstanced.setMatrixAt(
        riserIdx++,
        new THREE.Matrix4().setPosition(flightAX, yMid + RISER_HEIGHT / 2, LANDING_DEPTH + FLIGHT_RUN - 0.011)
      );

      // Stringer landing plinth blocks (transitioning stringers into floor decks and newel bases)
      root.add(createBox([-HALF_CLEAR_W + 0.02, yUpper + 0.07, LANDING_DEPTH + 0.04], [0.045, 0.18, 0.08], stringerWood));
      root.add(createBox([innerRailX_A, yUpper + 0.07, LANDING_DEPTH + 0.04], [0.045, 0.18, 0.08], stringerWood));
      root.add(createBox([-HALF_CLEAR_W + 0.02, yMid + 0.07, LANDING_DEPTH + FLIGHT_RUN - 0.04], [0.045, 0.18, 0.08], stringerWood));
      root.add(createBox([innerRailX_A, yMid + 0.07, LANDING_DEPTH + FLIGHT_RUN - 0.04], [0.045, 0.18, 0.08], stringerWood));

      // Inner Handrail (Continuous, 0.90m above pitch line, refined breadloaf profile)
      const handrailGeomA = createHandrailGeometry(flightLen, 0.065, 0.06, 0.014);
      const handrailA = new THREE.Mesh(handrailGeomA, railWood);
      handrailA.position.set(innerRailX_A, railCenterY_A, railCenterZ_A);
      handrailA.rotation.x = flightAngle;
      handrailA.castShadow = true;
      handrailA.receiveShadow = true;
      root.add(handrailA);

      // Handrail horizontal return collars into newel posts
      root.add(createBox([innerRailX_A, yUpper + 0.90, LANDING_DEPTH + 0.04], [0.07, 0.065, 0.08], railWood));
      root.add(createBox([innerRailX_A, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.04], [0.07, 0.065, 0.08], railWood));

      // Wall Handrail (outer wall, refined profile)
      const wallRailGeomA = createHandrailGeometry(flightLen, 0.05, 0.05, 0.010);
      const wallRailA = new THREE.Mesh(wallRailGeomA, railWood);
      wallRailA.position.set(wallRailX_A, railCenterY_A, railCenterZ_A);
      wallRailA.rotation.x = flightAngle;
      wallRailA.castShadow = true;
      wallRailA.receiveShadow = true;
      root.add(wallRailA);

      // Wall Handrail returns into wall at top and bottom
      root.add(createBox([-HALF_CLEAR_W + 0.02, yUpper + 0.90, LANDING_DEPTH + 0.06], [0.04, 0.05, 0.05], railWood));
      root.add(createBox([-HALF_CLEAR_W + 0.005, yUpper + 0.90, LANDING_DEPTH + 0.06], [0.01, 0.08, 0.08], brassHardware));
      root.add(createBox([-HALF_CLEAR_W + 0.02, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.06], [0.04, 0.05, 0.05], railWood));
      root.add(createBox([-HALF_CLEAR_W + 0.005, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.06], [0.01, 0.08, 0.08], brassHardware));

      // Wall Handrail cast brass mounting brackets
      for (const fz of [LANDING_DEPTH + FLIGHT_RUN * 0.33, LANDING_DEPTH + FLIGHT_RUN * 0.67]) {
        const fy = railCenterY_A - tanA * (fz - railCenterZ_A);
        root.add(createBox([-HALF_CLEAR_W + 0.02, fy - 0.03, fz], [0.04, 0.025, 0.025], metalTrim));
        root.add(createBox([-HALF_CLEAR_W + 0.005, fy - 0.03, fz], [0.01, 0.06, 0.06], brassHardware));
      }

      // Newel Posts at top and bottom of Flight A with architectural plinth base, necking bead, and chamfered finial cap
      root.add(createNewelPost([innerRailX_A, yUpper, LANDING_DEPTH + 0.04], railWood, `newel-A-top-s${index}`));
      root.add(createNewelPost([innerRailX_A, yMid, LANDING_DEPTH + FLIGHT_RUN - 0.04], railWood, `newel-A-bot-s${index}`));

      // ============================================================
      // FLIGHT B (RIGHT): Descends in -Z from yMid to yLower
      // X in [+0.10, +1.10], center x = +0.60, width 1.00m
      // Z in [1.20, 4.28], run 3.08m
      // ============================================================
      const flightBX = +HALF_CLEAR_W - FLIGHT_WIDTH / 2; // +0.60
      const innerRailX_B = +WELL_GAP / 2 + 0.02; // +0.12
      const wallRailX_B = +HALF_CLEAR_W - 0.04; // +1.06

      // Sloped underside soffit panel (reversed slope)
      const soffitMeshB = new THREE.Mesh(new THREE.BoxGeometry(FLIGHT_WIDTH - 0.02, 0.05, flightLen), soffitPlaster);
      soffitMeshB.position.set(flightBX, (yMid + yLower) / 2 - 0.22, LANDING_DEPTH + FLIGHT_RUN / 2);
      soffitMeshB.rotation.x = -flightAngle;
      root.add(soffitMeshB);

      // Stringers (Outer 2mm inside wall to avoid z-fighting, Inner along central well)
      const outerStringerB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, flightLen), stringerWood);
      outerStringerB.position.set(+HALF_CLEAR_W - 0.022, (yMid + yLower) / 2 - 0.12, LANDING_DEPTH + FLIGHT_RUN / 2);
      outerStringerB.rotation.x = -flightAngle;
      root.add(outerStringerB);

      const innerStringerB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, flightLen), stringerWood);
      innerStringerB.position.set(+WELL_GAP / 2 + 0.02, (yMid + yLower) / 2 - 0.12, LANDING_DEPTH + FLIGHT_RUN / 2);
      innerStringerB.rotation.x = -flightAngle;
      root.add(innerStringerB);

      // 8 Individual Treads + 9 Risers with Scotia Nosing Mouldings (descending in -Z)
      const railCenterY_B = (yMid + yLower) / 2 + 0.90;
      const railCenterZ_B = LANDING_DEPTH + FLIGHT_RUN / 2;

      for (let i = 0; i < NUM_TREADS; i++) {
        const stepY = yMid - (i + 1) * RISER_HEIGHT;
        const stepZ = LANDING_DEPTH + FLIGHT_RUN - (i + 0.5) * TREAD_DEPTH;

        // Tread: 0.305m deep with 0.025m front nosing overhang (overhanging in -Z)
        treadsInstanced.setMatrixAt(
          treadIdx,
          new THREE.Matrix4().setPosition(flightBX, stepY - 0.0175, stepZ - 0.0125)
        );

        // Architectural Scotia cove fillet supporting tread nosing directly under overhang
        scotiasInstanced.setMatrixAt(
          treadIdx,
          new THREE.Matrix4().setPosition(flightBX, stepY - 0.041, stepZ - 0.146)
        );
        treadIdx++;

        // Riser behind tread (at greater Z)
        risersInstanced.setMatrixAt(
          riserIdx++,
          new THREE.Matrix4().setPosition(flightBX, stepY + RISER_HEIGHT / 2 - 0.0175, LANDING_DEPTH + FLIGHT_RUN - i * TREAD_DEPTH - 0.011)
        );

        // Balusters (fitted precisely under handrail bottom mortise)
        for (const boff of [-0.07, 0.07]) {
          const bz = stepZ + boff;
          const yRailAtBz = railCenterY_B + tanA * (bz - railCenterZ_B);
          const yRailBottom = yRailAtBz - (0.03 / cosA);
          const bTop = yRailBottom + 0.003;
          const bBottom = stepY;
          const bHeight = Math.max(0.1, bTop - bBottom);
          const bCenterY = (bTop + bBottom) / 2;
          root.add(createBox([innerRailX_B, bCenterY, bz], [0.03, bHeight, 0.03], railWood));
        }
      }
      // Riser 9 connecting Step 8 down to lower floor landing
      risersInstanced.setMatrixAt(
        riserIdx++,
        new THREE.Matrix4().setPosition(flightBX, yLower + RISER_HEIGHT / 2, LANDING_DEPTH + 0.011)
      );

      // Stringer landing plinth blocks
      root.add(createBox([+HALF_CLEAR_W - 0.02, yMid + 0.07, LANDING_DEPTH + FLIGHT_RUN - 0.04], [0.045, 0.18, 0.08], stringerWood));
      root.add(createBox([innerRailX_B, yMid + 0.07, LANDING_DEPTH + FLIGHT_RUN - 0.04], [0.045, 0.18, 0.08], stringerWood));
      root.add(createBox([+HALF_CLEAR_W - 0.02, yLower + 0.07, LANDING_DEPTH + 0.04], [0.045, 0.18, 0.08], stringerWood));
      root.add(createBox([innerRailX_B, yLower + 0.07, LANDING_DEPTH + 0.04], [0.045, 0.18, 0.08], stringerWood));

      // Inner Handrail (Continuous, 0.90m above pitch line, refined breadloaf profile)
      const handrailGeomB = createHandrailGeometry(flightLen, 0.065, 0.06, 0.014);
      const handrailB = new THREE.Mesh(handrailGeomB, railWood);
      handrailB.position.set(innerRailX_B, railCenterY_B, railCenterZ_B);
      handrailB.rotation.x = -flightAngle;
      handrailB.castShadow = true;
      handrailB.receiveShadow = true;
      root.add(handrailB);

      // Handrail horizontal return collars into newel posts
      root.add(createBox([innerRailX_B, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.04], [0.07, 0.065, 0.08], railWood));
      root.add(createBox([innerRailX_B, yLower + 0.90, LANDING_DEPTH + 0.04], [0.07, 0.065, 0.08], railWood));

      // Wall Handrail
      const wallRailGeomB = createHandrailGeometry(flightLen, 0.05, 0.05, 0.010);
      const wallRailB = new THREE.Mesh(wallRailGeomB, railWood);
      wallRailB.position.set(wallRailX_B, railCenterY_B, railCenterZ_B);
      wallRailB.rotation.x = -flightAngle;
      wallRailB.castShadow = true;
      wallRailB.receiveShadow = true;
      root.add(wallRailB);

      // Wall Handrail returns into wall at top and bottom
      root.add(createBox([+HALF_CLEAR_W - 0.02, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.06], [0.04, 0.05, 0.05], railWood));
      root.add(createBox([+HALF_CLEAR_W - 0.005, yMid + 0.90, LANDING_DEPTH + FLIGHT_RUN - 0.06], [0.01, 0.08, 0.08], brassHardware));
      root.add(createBox([+HALF_CLEAR_W - 0.02, yLower + 0.90, LANDING_DEPTH + 0.06], [0.04, 0.05, 0.05], railWood));
      root.add(createBox([+HALF_CLEAR_W - 0.005, yLower + 0.90, LANDING_DEPTH + 0.06], [0.01, 0.08, 0.08], brassHardware));

      // Wall Handrail cast brass mounting brackets
      for (const fz of [LANDING_DEPTH + FLIGHT_RUN * 0.33, LANDING_DEPTH + FLIGHT_RUN * 0.67]) {
        const fy = railCenterY_B + tanA * (fz - railCenterZ_B);
        root.add(createBox([+HALF_CLEAR_W - 0.02, fy - 0.03, fz], [0.04, 0.025, 0.025], metalTrim));
        root.add(createBox([+HALF_CLEAR_W - 0.005, fy - 0.03, fz], [0.01, 0.06, 0.06], brassHardware));
      }

      // Newel Posts with architectural plinth base, necking bead, and chamfered finial cap
      root.add(createNewelPost([innerRailX_B, yMid, LANDING_DEPTH + FLIGHT_RUN - 0.04], railWood, `newel-B-top-s${index}`));
      root.add(createNewelPost([innerRailX_B, yLower, LANDING_DEPTH + 0.04], railWood, `newel-B-bot-s${index}`));
    }

    // Concrete wall sections only; stairs, rails, doors, brass and floor keep
    // their authored materials and UVs.
    root.updateWorldMatrix(true, true);
    root.traverse((object) => {
      if (object instanceof THREE.Mesh && object.material === plaster) applyStairConcreteWorldUVs(object);
    });

    treadsInstanced.instanceMatrix.needsUpdate = true;
    treadsInstanced.computeBoundingBox();
    treadsInstanced.computeBoundingSphere();

    scotiasInstanced.instanceMatrix.needsUpdate = true;
    scotiasInstanced.computeBoundingBox();
    scotiasInstanced.computeBoundingSphere();

    risersInstanced.instanceMatrix.needsUpdate = true;
    risersInstanced.computeBoundingBox();
    risersInstanced.computeBoundingSphere();

    return batchStaticMeshes(root, [treadsInstanced, scotiasInstanced, risersInstanced]);
  }, [materials]);

  // RESTRAINED PRACTICAL LIGHTING (3 Lights across the entire shaft to protect shader uniforms)
  const lamps = useMemo(() => {
    const root = new THREE.Group();
    root.name = "stairwell-practical-lights";
    const { metalTrim, brassHardware, lampGlass } = materials;

    const decorativeRoot = new THREE.Group();
    decorativeRoot.name = "stairwell-sconces-decorative";

    // Sconces placed on each floor landing and intermediate landing for visual atmosphere
    for (const lvl of FLOOR_LEVELS) {
      const y = lvl.y;
      const lx = -HALF_CLEAR_W + 0.03;
      const lz = LANDING_DEPTH / 2;
      const ly = y + 2.25;

      const backplate = createBox([lx + 0.02, ly, lz], [0.04, 0.18, 0.12], metalTrim);
      backplate.castShadow = false;
      decorativeRoot.add(backplate);
      const arm = createBox([lx + 0.10, ly + 0.04, lz], [0.14, 0.03, 0.03], brassHardware);
      arm.castShadow = false;
      decorativeRoot.add(arm);
      const collar = createBox([lx + 0.18, ly + 0.08, lz], [0.08, 0.04, 0.08], brassHardware);
      collar.castShadow = false;
      decorativeRoot.add(collar);
      const shade = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), lampGlass);
      shade.position.set(lx + 0.18, ly + 0.02, lz);
      shade.castShadow = false;
      decorativeRoot.add(shade);
    }

    for (const storey of STOREYS) {
      const yMid = storey.yMid;
      const lz = SHAFT_CLEAR_LENGTH - 0.03;
      const lx = 0.00;
      const ly = yMid + 2.25;

      const midPlate = createBox([lx, ly, lz - 0.02], [0.12, 0.18, 0.04], metalTrim);
      midPlate.castShadow = false;
      decorativeRoot.add(midPlate);
      const midArm = createBox([lx, ly + 0.04, lz - 0.10], [0.03, 0.03, 0.14], brassHardware);
      midArm.castShadow = false;
      decorativeRoot.add(midArm);
      const shade = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), lampGlass);
      shade.position.set(lx, ly + 0.02, lz - 0.18);
      shade.castShadow = false;
      decorativeRoot.add(shade);
    }

    root.add(batchStaticMeshes(decorativeRoot));

    // Dedicated landing sconce lights for each of the five levels
    for (const lvl of FLOOR_LEVELS) {
      const y = lvl.y;
      const lx = -HALF_CLEAR_W + 0.25;
      const lz = LANDING_DEPTH / 2;
      const ly = y + 2.25;
      const col = lvl.level === -3 ? "#e8b87a" : lvl.level === 1 ? "#fae2be" : "#f5d7a6";
      const light = new THREE.PointLight(col, 1.45, 6.0, 2.0);
      light.position.set(lx, ly, lz);
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
      light.shadow.camera.near = 0.16;
      light.shadow.bias = -0.0002;
      light.shadow.normalBias = 0.018;
      light.shadow.autoUpdate = false;
      light.shadow.needsUpdate = false;
      root.add(light);
    }

    // Intermediate landing sconce lights along back wall
    for (const storey of STOREYS) {
      const yMid = storey.yMid;
      const lz = SHAFT_CLEAR_LENGTH - 0.25;
      const lx = 0.00;
      const ly = yMid + 2.25;
      const midLight = new THREE.PointLight("#eed1a0", 1.18, 5.2, 2.0);
      midLight.position.set(lx, ly, lz);
      midLight.castShadow = true;
      midLight.shadow.mapSize.set(512, 512);
      midLight.shadow.camera.near = 0.16;
      midLight.shadow.bias = -0.0002;
      midLight.shadow.normalBias = 0.018;
      midLight.shadow.autoUpdate = false;
      midLight.shadow.needsUpdate = false;
      root.add(midLight);
    }

    return root;
  }, [materials]);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    lamps.traverse((obj) => {
      const light = obj as THREE.PointLight;
      if (light.isPointLight && light.castShadow) {
        cleanups.push(registerShadowLight(light, "stairwell"));
      }
    });
    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [lamps]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="archive-stairwell-subscene">
      <primitive object={architecture} />
      <primitive object={lamps} />
    </group>
  );
}
