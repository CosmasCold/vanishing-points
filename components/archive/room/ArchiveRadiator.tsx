"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGLTF } from "@react-three/drei";
import { excludeArchiveCoolAmbient } from "../corridor/ArchiveCorridorMaterials";

const RADIATOR_GLB_PATH = "/objects/archive/radiator_-_11mb.glb";
const RADIATOR_HEIGHT = 1.0;

let sharedRadiatorTemplate: THREE.Group | null = null;
let sharedRadiatorTemplateExcludeCool: THREE.Group | null = null;
let sharedRadiatorPipeGeo: THREE.BufferGeometry | null = null;
let sharedRadiatorPipeMat: THREE.MeshStandardMaterial | null = null;
let sharedRadiatorPipeMatExcludeCool: THREE.MeshStandardMaterial | null = null;
const sharedRadiatorMaterials = new Map<string, THREE.Material>();

function createAgedBronzeRadiatorMaterial(source: THREE.Material): THREE.Material {
  const material = source.clone();
  if (!(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial)) {
    return material;
  }

  // Remap dark source scan to aged bronze-painted cast iron (#50483B)
  // rather than multiplying dark-on-dark with a glossy metallic response.
  material.color = new THREE.Color("#ffffff");
  material.metalness = 1.0;
  material.roughness = 1.0;
  material.envMapIntensity = 0.42;
  if (material.normalMap) material.normalScale.set(0.62, 0.62);
  material.userData = { ...material.userData, isArchitecturalMaterial: true, preventSanitization: true };

  const targetBronze = new THREE.Color("#50483B");
  const dustColor = new THREE.Color("#666055");
  const oxideColor = new THREE.Color("#453A2C");
  const chippedIron = new THREE.Color("#2D2A27");
  const valveDiscolor = new THREE.Color("#3D362C");

  const vec3Lit = (c: THREE.Color) =>
    `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;

  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRadLocalPos;
        varying vec3 vRadLocalNorm;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vRadLocalPos = position;
        vRadLocalNorm = normal;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRadLocalPos;
        varying vec3 vRadLocalNorm;

        float radHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float radNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = radHash(i);
          float n100 = radHash(i + vec3(1.0, 0.0, 0.0));
          float n010 = radHash(i + vec3(0.0, 1.0, 0.0));
          float n110 = radHash(i + vec3(1.0, 1.0, 0.0));
          float n001 = radHash(i + vec3(0.0, 0.0, 1.0));
          float n101 = radHash(i + vec3(1.0, 0.0, 1.0));
          float n011 = radHash(i + vec3(0.0, 1.0, 1.0));
          float n111 = radHash(i + vec3(1.0, 1.0, 1.0));
          float nx00 = mix(n000, n100, f.x);
          float nx10 = mix(n010, n110, f.x);
          float nx01 = mix(n001, n101, f.x);
          float nx11 = mix(n011, n111, f.x);
          return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 radN = normalize(vRadLocalNorm);
        float radLuma = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.001);
        float castGrain = radNoise(vRadLocalPos * 1.9);
        float fineGrain = radNoise(vRadLocalPos * 6.5 + 13.7);
        float chipNoise = radNoise(vRadLocalPos * 0.45 + 5.1);

        // Remap dark scan to aged bronze-painted cast iron (~#50483B)
        vec3 bronzeBase = ${vec3Lit(targetBronze)} * clamp(pow(radLuma / 0.055, 0.45), 0.56, 1.34);
        bronzeBase *= 0.94 + castGrain * 0.12;

        // Subtle oxidation in recessed inner section valleys
        float recessMask = smoothstep(0.18, 0.04, radLuma) * 0.65 + (1.0 - smoothstep(0.03, 0.10, abs(vRadLocalPos.z - 14.0) * 0.0126)) * 0.35;
        recessMask = clamp(recessMask, 0.0, 1.0);
        bronzeBase = mix(bronzeBase, ${vec3Lit(oxideColor)}, recessMask * 0.32);

        // Dust accumulation between sections on upward-facing surfaces
        float dustMask = smoothstep(0.25, 0.78, radN.y) * smoothstep(0.35, 0.85, fineGrain) * clamp(recessMask + 0.35, 0.0, 1.0);
        bronzeBase = mix(bronzeBase, ${vec3Lit(dustColor)}, dustMask * 0.38);

        // Slight thermal/mineral discoloration near supply/return valve ends
        float endDist = smoothstep(22.0, 38.0, abs(vRadLocalPos.x));
        float valveZone = endDist * (smoothstep(24.0, 4.0, vRadLocalPos.y) + smoothstep(56.0, 74.0, vRadLocalPos.y));
        bronzeBase = mix(bronzeBase, ${vec3Lit(valveDiscolor)}, clamp(valveZone, 0.0, 1.0) * 0.36);

        // Minor paint chips along exposed outer edges
        float exposedEdge = smoothstep(0.55, 0.92, abs(radN.x) + abs(radN.z) * 0.4) * smoothstep(0.06, 0.14, radLuma);
        float radChipMask = step(0.84, chipNoise) * exposedEdge * step(0.62, fineGrain);
        diffuseColor.rgb = mix(bronzeBase, ${vec3Lit(chippedIron)}, radChipMask * 0.85);`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        // Painted cast iron is mostly dielectric satin paint; reserve metalness for tiny paint chips
        metalnessFactor = mix(0.08, 0.55, radChipMask);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(0.66, 0.82, roughnessFactor) + castGrain * 0.04 + dustMask * 0.16, 0.58, 0.96);
        roughnessFactor = mix(roughnessFactor, 0.48, radChipMask);`,
      )
      .replace(
        "material.roughness += geometryRoughness;",
        `#if defined( USE_NORMALMAP ) || defined( USE_CLEARCOAT_NORMALMAP )
        vec3 dNdx = dFdx( normal );
        vec3 dNdy = dFdy( normal );
        geometryRoughness = max( geometryRoughness, clamp( 0.35 * sqrt( dot( dNdx, dNdx ) + dot( dNdy, dNdy ) ), 0.0, 0.20 ) );
        #endif
        material.roughness += geometryRoughness;`,
      );
  };
  material.customProgramCacheKey = () => "archive-radiator-aged-bronze-cast-iron-v1";
  return material;
}

function getRadiatorPipeGeometry(): THREE.BufferGeometry {
  if (sharedRadiatorPipeGeo) return sharedRadiatorPipeGeo;

  const geos: THREE.BufferGeometry[] = [];
  const addCyl = (rTop: number, rBot: number, h: number, segs: number, pos: [number, number, number], rot?: [number, number, number]) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, segs).toNonIndexed();
    if (rot) {
      g.rotateX(rot[0]);
      g.rotateY(rot[1]);
      g.rotateZ(rot[2]);
    }
    g.translate(pos[0], pos[1], pos[2]);
    if (g.attributes.tangent) g.deleteAttribute("tangent");
    geos.push(g);
  };

  // Left side (-X = -0.47): Supply riser from floor escutcheon up to upper valve + lower boss stub
  addCyl(0.036, 0.040, 0.014, 12, [-0.475, 0.007, 0.0]); // Floor escutcheon
  addCyl(0.015, 0.015, 0.86, 10, [-0.475, 0.43, 0.0]);   // Supply riser pipe
  addCyl(0.022, 0.022, 0.06, 10, [-0.445, 0.86, 0.0], [0, 0, Math.PI / 2]); // Upper inlet union
  addCyl(0.028, 0.028, 0.038, 10, [-0.475, 0.86, 0.0]); // Valve body
  addCyl(0.007, 0.007, 0.05, 8, [-0.475, 0.895, 0.0]);  // Valve stem
  addCyl(0.034, 0.034, 0.010, 12, [-0.475, 0.922, 0.0]); // Valve handwheel

  // Right side (+X = +0.47): Lower return pipe + union elbow + floor escutcheon
  addCyl(0.036, 0.040, 0.014, 12, [0.475, 0.007, 0.0]); // Floor escutcheon
  addCyl(0.015, 0.015, 0.145, 10, [0.475, 0.0725, 0.0]); // Return vertical pipe
  addCyl(0.022, 0.022, 0.065, 10, [0.442, 0.14, 0.0], [0, 0, Math.PI / 2]); // Return union elbow

  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  sharedRadiatorPipeGeo = merged;
  return merged;
}

function getRadiatorPipeMaterial(excludeCoolAmbient = false): THREE.MeshStandardMaterial {
  if (excludeCoolAmbient && sharedRadiatorPipeMatExcludeCool) return sharedRadiatorPipeMatExcludeCool;
  if (!excludeCoolAmbient && sharedRadiatorPipeMat) return sharedRadiatorPipeMat;
  const mat = new THREE.MeshStandardMaterial({
    name: excludeCoolAmbient ? "archive-radiator-pipe-hardware-nocool" : "archive-radiator-pipe-hardware",
    color: "#4B4235",
    roughness: 0.56,
    metalness: 0.48,
    envMapIntensity: 0.5,
  });
  if (excludeCoolAmbient) {
    excludeArchiveCoolAmbient(mat);
    sharedRadiatorPipeMatExcludeCool = mat;
    return mat;
  }
  sharedRadiatorPipeMat = mat;
  return mat;
}

function getRadiatorTemplate(scene: THREE.Group, excludeCoolAmbient = false): THREE.Group {
  if (excludeCoolAmbient && sharedRadiatorTemplateExcludeCool) return sharedRadiatorTemplateExcludeCool;
  if (!excludeCoolAmbient && sharedRadiatorTemplate) return sharedRadiatorTemplate;

  scene.updateMatrixWorld(true);
  const template = scene.clone(true);
  template.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    // Keep high-poly radiator fins out of shadow maps; pipe + compact core box provide grounded shadow.
    child.castShadow = false;
    child.receiveShadow = true;

    const sourceMaterials = Array.isArray(child.material) ? child.material : [child.material];
    const materials = sourceMaterials.map((source) => {
      const key = `${source.uuid}:${source.name}:${source.type}:${excludeCoolAmbient ? "nocool" : "std"}`;
      const cached = sharedRadiatorMaterials.get(key);
      if (cached) return cached;
      const material = createAgedBronzeRadiatorMaterial(source);
      if (excludeCoolAmbient) excludeArchiveCoolAmbient(material);
      sharedRadiatorMaterials.set(key, material);
      return material;
    });
    child.material = Array.isArray(child.material) ? materials : materials[0];
  });

  const bounds = new THREE.Box3().setFromObject(template);
  const size = bounds.getSize(new THREE.Vector3());
  const uniformScale = RADIATOR_HEIGHT / Math.max(size.y, 0.0001);
  template.scale.setScalar(uniformScale);
  template.updateMatrixWorld(true);

  const fittedBounds = new THREE.Box3().setFromObject(template);
  const fittedCenter = fittedBounds.getCenter(new THREE.Vector3());
  template.position.set(-fittedCenter.x, -fittedBounds.min.y, -fittedCenter.z);
  template.updateMatrixWorld(true);

  // Preserve the fitted root transform and source-local shader coordinates.
  // Clones already share geometry and material resources across all radiators.
  if (excludeCoolAmbient) {
    sharedRadiatorTemplateExcludeCool = template;
  } else {
    sharedRadiatorTemplate = template;
  }
  return template;
}

export interface ArchiveRadiatorProps {
  position: [number, number, number];
  rotationY?: number;
  excludeCoolAmbient?: boolean;
}

export function ArchiveRadiator({ position, rotationY = 0, excludeCoolAmbient = false }: ArchiveRadiatorProps) {
  const { scene } = useGLTF(RADIATOR_GLB_PATH);
  const object = useMemo(
    () => getRadiatorTemplate(scene, excludeCoolAmbient).clone(true),
    [scene, excludeCoolAmbient],
  );
  const pipeGeo = useMemo(() => getRadiatorPipeGeometry(), []);
  const pipeMat = useMemo(() => getRadiatorPipeMaterial(excludeCoolAmbient), [excludeCoolAmbient]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="archive-painted-cast-iron-radiator">
      <primitive object={object} />
      <mesh geometry={pipeGeo} material={pipeMat} castShadow receiveShadow />
    </group>
  );
}

useGLTF.preload(RADIATOR_GLB_PATH);
