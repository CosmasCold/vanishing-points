"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { createAnatomicalGeometries, type BoneKind } from "./sedlecAnatomy";
import {
  createSedlecAssemblies,
  type Assembly,
} from "./sedlecAssemblies";
const URLS = Array.from(
  { length: 9 },
  (_, i) =>
    `/objects/sedlec/derived/skull-${Math.floor(i / 3) + 1}-lod${i % 3}.glb`,
);
function boneMaterial() {
  const m = new T.MeshStandardMaterial({ color: "#aaa18b", roughness: 0.94 });
  m.onBeforeCompile = (s) => {
    s.vertexShader='varying vec3 sedlecBoneWorld;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 bp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    bp=instanceMatrix*bp;
    #endif
    sedlecBoneWorld=(modelMatrix*bp).xyz;`);
    s.fragmentShader='varying vec3 sedlecBoneWorld;\n'+s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 float pore=sin(sedlecBoneWorld.x*480.)*sin(sedlecBoneWorld.y*370.)*sin(sedlecBoneWorld.z*425.);
 float poreFade=1./(1.+dot(fwidth(sedlecBoneWorld),vec3(480.))*3.);
 diffuseColor.rgb*=.98+pore*.018*poreFade;`,
    );
  };
  m.customProgramCacheKey = () => "sedlec-cortical-bone-v2";
  return m;
}
function Batch({
  geometries,
  material,
  matrices,
  colors,
  assembly,
  shadow,
}: {
  geometries: T.BufferGeometry[];
  material: T.Material;
  matrices: T.Matrix4[];
  colors: T.Color[];
  assembly: Assembly;
  shadow: boolean;
}) {
  const refs = useRef<(T.InstancedMesh | null)[]>([]),
    last = useRef(-1),
    center = useMemo(() => new T.Vector3(...assembly.center), [assembly]);
  useEffect(()=>{
    const mounted=refs.current.filter((mesh):mesh is T.InstancedMesh=>Boolean(mesh));
    // InstancedMesh owns GPU matrix/color attributes independently of the shared
    // geometry/material resources disposed by the parent assembly.
    return()=>mounted.forEach(mesh=>mesh.dispose());
  },[]);
  useLayoutEffect(() => {
    refs.current.forEach((m) => {
      if (!m) return;
      matrices.forEach((v, i) => {
        m.setMatrixAt(i, v);
        m.setColorAt(i, colors[i]);
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingBox();
      m.computeBoundingSphere();
    });
  }, [matrices, colors]);
  useFrame(({ camera }) => {
    const d = camera.position.distanceTo(center) - assembly.radius;
    const highDistance=assembly.id.startsWith('obelisk-')?2.0:.65;
    const next = geometries.length === 1 ? 0 : d < highDistance ? 0 : d < 5.5 ? 1 : 2;
    if (last.current !== next) {
      refs.current.forEach((m, i) => {
        if (m) m.visible = i === next;
      });
      last.current = next;
    }
  });
  return (
    <group userData={{sedlecLodCenter:assembly.center,sedlecLodRadius:assembly.radius,sedlecLodHighDistance:assembly.id.startsWith('obelisk-')?2.0:.65}}>
      {geometries.map((g, i) => (
        <instancedMesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          args={[g, material, matrices.length]}
          visible={i === 0}
          castShadow={shadow}
          receiveShadow
          dispose={null}
        />
      ))}
    </group>
  );
}
export default function SedlecBonework() {
  const root=useRef<T.Group|null>(null);
  useFrame(({camera})=>{
    // The solid inter-storey floor fully occludes the lower installations from
    // the upper nave. Keep them for exterior basement-window views and descent.
    if(root.current)root.current.visible=!(camera.position.y>5.6&&camera.position.x> -7.0&&camera.position.x<11.4&&Math.abs(camera.position.z)<4.5);
  });
  const loaded = useGLTF(URLS);
  const data = useMemo(() => {
    const anatomy = [0, 1, 2].map((q) => createAnatomicalGeometries(q)),
      skulls: T.BufferGeometry[][] = [],
      skullMaterials: T.MeshStandardMaterial[] = [];
    for (let v = 0; v < 3; v++) {
      const levels: T.BufferGeometry[] = [];
      let source: T.MeshStandardMaterial | undefined;
      for (let l = 0; l < 3; l++)
        loaded[v * 3 + l].scene.traverse((o) => {
          if (o instanceof T.Mesh) {
            levels.push(o.geometry.clone());
            source ??= o.material as T.MeshStandardMaterial;
          }
        });
      skulls.push(levels);
      const m = new T.MeshStandardMaterial({
        map: source!.map?.clone() ?? null,
        normalMap: source!.normalMap?.clone() ?? null,
        roughnessMap: source!.roughnessMap?.clone() ?? null,
        aoMap: source!.aoMap?.clone() ?? null,
        roughness: 0.95,
        metalness: 0,
        color: "white",
      });
      if (m.normalMap) m.normalScale.set(0.75, 0.75);
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
 float boneLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(pow(boneLuma,.65))*vec3(1.075,1.025,.92),.93)*1.1;`,
        );
      };
      m.customProgramCacheKey = () => "sedlec-skull-neutralization-v2";
      skullMaterials.push(m);
    }
    const unit = new T.BoxGeometry(1, 1, 1),
      bone = boneMaterial(),
      wood = new T.MeshStandardMaterial({ color: "white", roughness: 0.88 }),
      iron = new T.MeshStandardMaterial({
        color: "white",
        roughness: 0.7,
        metalness: 0.65,
      }),
      gold = new T.MeshStandardMaterial({
        color: "white",
        roughness: 0.43,
        metalness: 0.68,
      }),
      wax = new T.MeshStandardMaterial({ color: "white", roughness: 0.82 });
    const assemblies = createSedlecAssemblies(),
      batches = assemblies.flatMap((a) => {
        const kinds = [...new Set(a.pieces.map((p) => p.kind))];
        return kinds.map((kind) => {
          const pieces = a.pieces.filter((p) => p.kind === kind),
            skull = kind.startsWith("skull") ? Number(kind.at(-1)) : -1,
            core = a.id.startsWith("pyramid-core"),
            pile = a.id.startsWith("pyramid");
          const geometries =
            skull >= 0
              ? core
                ? [skulls[skull][2]]
                : skulls[skull]
              : anatomy[0][kind as BoneKind]
                ? pile
                  ? [
                      anatomy[1][kind as BoneKind],
                      anatomy[2][kind as BoneKind],
                      anatomy[2][kind as BoneKind],
                    ]
                  : anatomy.map((level) => level[kind as BoneKind])
                : [unit];
          return {
            key: `${a.id}:${kind}`,
            assembly: a,
            kind,
            geometries,
            material:
              skull >= 0
                ? skullMaterials[skull]
                : kind === "wood"
                  ? wood
                  : kind === "iron"
                    ? iron
                    : kind === "gold"
                      ? gold
                      : kind === "wax"
                        ? wax
                        : bone,
            matrices: pieces.map((p) => p.matrix),
            colors: pieces.map((p) => p.color),
            shadow:
              a.id === "chandelier" ||
              a.id === "schwarzenberg-crest" ||
              (skull >= 0 && pile && !core),
          };
        });
      });
    return {
      anatomy,
      unit,
      skulls,
      materials: [...skullMaterials, bone, wood, iron, gold, wax],
      batches,
      assemblies,
    };
  }, [loaded]);
  useEffect(() => {
    const w = window as unknown as { __sedlecBones?: unknown };
    w.__sedlecBones = data.assemblies.map((a) => ({
      id: a.id,
      pieces: a.pieces.length,
      skulls: a.pieces.filter((p) => p.kind.startsWith("skull")).length,
      bones: a.pieces.filter(
        (p) => !["wood", "iron", "wax", "gold"].includes(p.kind),
      ).length,
    }));
    return () => {
      delete w.__sedlecBones;
      data.anatomy.forEach((level) =>
        Object.values(level).forEach((g) => g.dispose()),
      );
      data.skulls.flat().forEach((g) => g.dispose());
      data.unit.dispose();
      data.materials.forEach((m) => {
        for (const t of [m.map, m.normalMap, m.roughnessMap, m.aoMap])
          t?.dispose();
        m.dispose();
      });
    };
  }, [data]);
  return (
    <group ref={root} name="sedlec-skeletal-installations" dispose={null}>
      {data.batches.map(({ key, ...b }) => (
        <group key={key} name={`sedlec-${key}`}>
          <Batch {...b} />
        </group>
      ))}
    </group>
  );
}
