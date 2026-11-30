"use client";

/**
 * InvOneFbxCharacter — loads the original Unreal Engine MetaHuman FBX export
 * directly with three.js FBXLoader. No Blender, no GLB conversion, no edits to
 * geometry or rig data; the only transform applied is a preview-only scale
 * (FBX is authored in centimetres, Z-up) so the character stands at the origin.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useLoader } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";

export const INVONE_FBX_URL = "/models/invone_fbx/InvOne_FullBody.fbx";

export interface InvOneFbxStats {
  meshes: number;
  skinnedMeshes: number;
  bones: number;
  triangles: number;
  morphTargets: string[];
  materials: string[];
  textureSlots: number;
  animations: string[];
  heightMeters: number;
  uvSets: number;
  boneNames: string[];
}

export interface InvOneFbxCharacterProps {
  url?: string;
  poseTest?: boolean;
  onStats?: (stats: InvOneFbxStats) => void;
}

type BoneRest = { bone: THREE.Bone; quaternion: THREE.Quaternion };

export function InvOneFbxCharacter({
  url = INVONE_FBX_URL,
  poseTest = false,
  onStats,
}: InvOneFbxCharacterProps) {
  const fbx = useLoader(FBXLoader, url);
  const groupRef = useRef<THREE.Group>(null);
  const [stats, setStats] = useState<InvOneFbxStats | null>(null);
  const restPose = useRef<BoneRest[]>([]);

  // preview-only normalisation: cm -> m, feet on the floor, centred on X/Z
  const root = useMemo(() => {
    console.log('[FBX] loaded ' + JSON.stringify({ type: fbx?.type, children: fbx?.children?.map(c => c.name + ':' + c.type + ':' + c.children.length) }));
    const wrapper = new THREE.Group();
    const inner = fbx;
    inner.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });

    const box = new THREE.Box3().setFromObject(inner);
    const centre = box.getCenter(new THREE.Vector3());
    inner.position.x -= centre.x;
    inner.position.z -= centre.z;
    inner.position.y -= box.min.y;
    wrapper.add(inner);
    wrapper.scale.setScalar(0.01);
    return wrapper;
  }, [fbx]);

  useEffect(() => {
    let meshes = 0;
    let skinned = 0;
    let bones = 0;
    let triangles = 0;
    let uvSets = 0;
    const morphs = new Set<string>();
    const materials = new Set<string>();
    const boneNames: string[] = [];
    let textureSlots = 0;

    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        bones += 1;
        boneNames.push(o.name);
      }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes += 1;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) skinned += 1;
      const geo = mesh.geometry as THREE.BufferGeometry;
      triangles += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
      if (geo.attributes.uv) uvSets += 1;
      for (const name of Object.keys(mesh.morphTargetDictionary ?? {})) morphs.add(name);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!m) continue;
        materials.add(m.name || "(unnamed)");
        const std = m as THREE.MeshStandardMaterial;
        for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap"]) {
          if ((std as unknown as Record<string, THREE.Texture | null>)[key]) textureSlots += 1;
        }
      }
    });

    console.log('[FBX] stats traverse ' + JSON.stringify({ meshes, bones, childCount: root.children.length, innerChildren: root.children[0]?.children?.length, names: root.children.map(c => c.name + ':' + c.type) }));
    const box = new THREE.Box3().setFromObject(root);
    const next: InvOneFbxStats = {
      meshes,
      skinnedMeshes: skinned,
      bones,
      triangles: Math.round(triangles),
      morphTargets: [...morphs].sort(),
      materials: [...materials].sort(),
      textureSlots,
      animations: fbx.animations.map((a) => a.name),
      heightMeters: box.max.y - box.min.y,
      uvSets,
      boneNames,
    };
    setStats(next);
    onStats?.(next);
  }, [root, fbx, onStats]);

  // capture rest pose once, for a non-destructive deformation test
  useEffect(() => {
    if (restPose.current.length || !stats) return;
    const wanted = /^(upperarm|lowerarm|hand|head|neck|spine_03|clavicle)/i;
    root.traverse((o) => {
      const bone = o as THREE.Bone;
      if (!bone.isBone || !wanted.test(bone.name)) return;
      if (/_l$/i.test(bone.name)) return;
      restPose.current.push({ bone, quaternion: bone.quaternion.clone() });
    });
  }, [root, stats]);

  useEffect(() => {
    const byName = (re: RegExp) => restPose.current.find((r) => re.test(r.bone.name));
    const arm = byName(/upperarm_r$/i);
    const forearm = byName(/lowerarm_r$/i);
    const head = byName(/^head$/i);
    const spine = byName(/^spine_03$/i);

    if (!poseTest) {
      for (const r of restPose.current) r.bone.quaternion.copy(r.quaternion);
      return;
    }
    const euler = new THREE.Euler();
    const set = (target: BoneRest | undefined, x: number, y: number, z: number) => {
      if (!target) return;
      euler.set(x, y, z, "XYZ");
      target.bone.quaternion.copy(target.quaternion).multiply(new THREE.Quaternion().setFromEuler(euler));
    };
    set(arm, 0, 0, -0.9);
    set(forearm, 0.35, 0, -0.35);
    set(head, 0, 0.35, 0.08);
    set(spine, 0, 0.12, 0);
  }, [poseTest, stats]);

  return <primitive ref={groupRef} object={root} />;
}
