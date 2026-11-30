"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { applyPhysicalMaterialFinish } from "./PhysicalMaterialFinish";
import { practicalOutput } from "@/lib/cinematics/physicalMotion";

/** One integration point for existing scene assets; no added lights or draws. */
export default function ScenePhotographicFinish({ samples }: { samples: number }) {
  const { scene } = useThree();
  const practicals = useRef(new Map<THREE.PointLight, { base: number; last: number; phase: number }>());
  useLayoutEffect(() => {
    const objects = new Set<THREE.Object3D>();
    const coverage = new Map<THREE.Material, boolean>();
    const visit = (object: THREE.Object3D) => {
      if (objects.has(object)) return;
      objects.add(object);
      object.addEventListener("childadded", onChild);
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        applyPhysicalMaterialFinish(material);
        if (samples > 0 && material.alphaTest > 0 && !material.transparent && !coverage.has(material)) {
          coverage.set(material, material.alphaToCoverage);
          material.alphaToCoverage = true;
          material.needsUpdate = true;
        }
      }
      const light = object as THREE.PointLight;
      if (light.isPointLight && light.color.r > light.color.b * 1.2) {
        let parent: THREE.Object3D | null = object;
        let practical = false;
        while (parent && parent !== scene) {
          practical ||= /lamp|sconce|lantern|practical/i.test(parent.name);
          parent = parent.parent;
        }
        if (practical) practicals.current.set(light, { base: light.intensity, last: light.intensity, phase: light.id * 1.618 });
      }
      object.children.forEach(visit);
    };
    const onChild = (event: THREE.Object3DEventMap["childadded"]) => visit(event.child);
    visit(scene);
    const lights = practicals.current;
    return () => {
      objects.forEach(object => object.removeEventListener("childadded", onChild));
      objects.clear();
      coverage.forEach((value, material) => { material.alphaToCoverage = value; material.needsUpdate = true; });
      lights.forEach((state, light) => { if (light.intensity === state.last) light.intensity = state.base; });
      lights.clear();
    };
  }, [scene, samples]);
  useFrame(({ clock }) => {
    practicals.current.forEach((state, light) => {
      // Accept gameplay switching/dimming as the new base, including zero.
      if (light.intensity !== state.last) state.base = light.intensity;
      state.last = state.base * practicalOutput(clock.elapsedTime, state.phase);
      light.intensity = state.last;
    });
  });
  return null;
}
