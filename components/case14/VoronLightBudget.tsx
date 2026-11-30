"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { voronTerrainHeight } from "./voronLayout";
import {
  LARGE_LIGHT_BUDGET,
  LightCandidate,
  SMALL_LIGHT_BUDGET,
  selectLightBudget,
} from "./voronLightSelection";

const UNDERGROUND_CLEARANCE = 1.2;

interface LightEntry extends LightCandidate {
  light: THREE.PointLight;
}

/**
 * Voron's facility carries ~57 small practical point lights. Three.js uploads
 * every visible point light to every standard material, so each screen fragment
 * evaluates all of them. A point light with `distance` D contributes exactly
 * zero beyond D, so a light whose influence sphere misses the camera frustum
 * cannot affect the rendered image. Those are culled; every light that can reach
 * a visible surface stays. See `voronLightBudget.ts` for the selection rule.
 */
export default function VoronLightBudget() {
  const { scene, camera, gl } = useThree();
  const entries = useRef<LightEntry[] | null>(null);
  const candidates = useMemo<LightCandidate[]>(() => [], []);
  const applied = useRef<{ budget: number; active: number[] } | null>(null);
  const lastPosition = useRef(new THREE.Vector3(1e9, 0, 0));
  const lastQuaternion = useRef(new THREE.Quaternion());
  const lastDecision = useRef(0);
  const warmed = useRef(false);
  const forceBudget = useRef<number | null>(null);

  const frustum = useMemo(() => new THREE.Frustum(), []);
  const projectionView = useMemo(() => new THREE.Matrix4(), []);
  const worldPosition = useMemo(() => new THREE.Vector3(), []);
  const cameraPosition = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const root = scene.getObjectByName("voron-lighting");
    if (!root) return;
    const list: LightEntry[] = [];
    root.traverse((object) => {
      if (!(object as THREE.PointLight).isPointLight) return;
      const light = object as THREE.PointLight;
      light.updateWorldMatrix(true, false);
      light.getWorldPosition(worldPosition);
      const ground = voronTerrainHeight(worldPosition.x, worldPosition.z);
      list.push({
        light,
        position: worldPosition.clone(),
        distance: Math.max(0.5, light.distance),
        // Lights below the site surface belong to the underground complex and
        // can only illuminate anything while the player is down there.
        underground: worldPosition.y < ground - UNDERGROUND_CLEARANCE,
      });
    });
    entries.current = list.length ? list : null;
    candidates.length = 0;
    for (const entry of list) candidates.push(entry);

    if (typeof window !== "undefined") {
      const w = window as unknown as Record<string, unknown>;
      w.__voronLightBudget = {
        count: list.length,
        state: () => ({
          needed: (w.__voronLightBudgetNeeded as number) ?? 0,
          budget: applied.current?.budget ?? 0,
          active: applied.current?.active.length ?? 0,
        }),
        setBudget: (value: number | null) => { forceBudget.current = value; },
      };
    }
    return () => {
      if (typeof window !== "undefined") {
        delete (window as unknown as Record<string, unknown>).__voronLightBudget;
      }
    };
  }, [scene, worldPosition, candidates]);

  const decide = () => {
    const all = entries.current;
    if (!all || !candidates.length) return;
    camera.updateMatrixWorld();
    camera.getWorldPosition(cameraPosition);
    projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projectionView);

    const playerUnderground =
      cameraPosition.y < voronTerrainHeight(cameraPosition.x, cameraPosition.z) - 1.0;
    const decision = selectLightBudget(candidates, frustum, cameraPosition, {
      playerUnderground,
      forcedBudget: forceBudget.current,
    });

    if (typeof window !== "undefined") {
      (window as unknown as Record<string, unknown>).__voronLightBudgetNeeded = decision.needed;
    }

    const previous = applied.current;
    if (previous && previous.budget === decision.budget
      && previous.active.length === decision.active.length
      && previous.active.every((index, i) => index === decision.active[i])) {
      return;
    }

    const active = new Set(decision.active);
    for (let i = 0; i < all.length; i++) all[i].light.visible = active.has(i);
    applied.current = { budget: decision.budget, active: decision.active };
  };

  // Pre-compile both light-count variants while the case is still loading, so
  // moving between views never compiles a shader program mid-gameplay.
  useEffect(() => {
    let cancelled = false;
    const warm = async () => {
      for (let attempt = 0; attempt < 60 && !cancelled; attempt++) {
        if (entries.current) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (cancelled || !entries.current || warmed.current) return;
      for (const budget of [SMALL_LIGHT_BUDGET, LARGE_LIGHT_BUDGET]) {
        forceBudget.current = budget;
        decide();
        try {
          await gl.compileAsync(scene, camera);
        } catch {
          // compileAsync is best-effort; the variant still compiles on demand.
        }
      }
      forceBudget.current = null;
      warmed.current = true;
      decide();
    };
    void warm();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useFrame(() => {
    if (!entries.current) return;
    const now = performance.now();
    const positionChanged = lastPosition.current.distanceToSquared(camera.position) > 0.09;
    const rotationChanged = Math.abs(lastQuaternion.current.dot(camera.quaternion)) < 0.99995;
    if (!positionChanged && !rotationChanged && now - lastDecision.current < 750) return;
    if (now - lastDecision.current < 120) return;
    lastPosition.current.copy(camera.position);
    lastQuaternion.current.copy(camera.quaternion);
    lastDecision.current = now;
    decide();
  }, -100);

  return null;
}
