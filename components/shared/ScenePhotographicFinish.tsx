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
    const bindings = new Map<THREE.Object3D, THREE.Material[]>();
    const pendingRemoval = new Set<THREE.Object3D>();
    let removalQueued = false;
    let alive = true;
    const visit = (object: THREE.Object3D) => {
      if (objects.has(object)) return;
      objects.add(object);
      object.addEventListener("childadded", onChild);
      object.addEventListener("childremoved", onRemoved);
      const mesh = object as THREE.Mesh;
      const materials = mesh.isMesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
      bindings.set(object, materials);
      for (const material of materials) {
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
        if (practical && !practicals.current.has(light)) practicals.current.set(light, { base: light.intensity, last: light.intensity, phase: light.id * 1.618 });
      }
      object.children.forEach(visit);
    };
    const onChild = (event: THREE.Object3DEventMap["childadded"]) => visit(event.child);
    const onRemoved = (event: THREE.Object3DEventMap["childremoved"]) => {
      event.child.traverse(object => pendingRemoval.add(object));
      if (removalQueued) return;
      removalQueued = true;
      // Reparenting retained lights remains within this shared scene. Capture
      // before React clears children, and release only actual departing owners.
      queueMicrotask(() => {
        removalQueued = false;
        if (!alive) return;
        for (const object of pendingRemoval) {
          let parent: THREE.Object3D | null = object;
          while (parent && parent !== scene) parent = parent.parent;
          if (parent === scene) continue;
          object.removeEventListener("childadded", onChild);
          object.removeEventListener("childremoved", onRemoved);
          objects.delete(object); bindings.delete(object);
          practicals.current.delete(object as THREE.PointLight);
        }
        pendingRemoval.clear();
        const liveMaterials = new Set([...bindings.values()].flat());
        for (const [material, original] of coverage) if (!liveMaterials.has(material)) {
          material.alphaToCoverage = original; material.needsUpdate = true; coverage.delete(material);
        }
      });
    };
    visit(scene);
    const lights = practicals.current;
    return () => {
      alive = false;
      objects.forEach(object => { object.removeEventListener("childadded", onChild); object.removeEventListener("childremoved", onRemoved); });
      objects.clear();
      bindings.clear();
      pendingRemoval.clear();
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
