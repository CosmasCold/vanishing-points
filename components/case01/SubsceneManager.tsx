"use client";

import React, { lazy, Suspense } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import StElmoEnvironment from "./StElmoEnvironment";

const MemoStElmoEnvironment = React.memo(StElmoEnvironment);

export type ActiveSubscene =
  | "exterior"
  | "keeper-house-interior"
  | "keeper-house-cellar"
  | "lighthouse-interior"
  | "shed-interior";

// Lazy-loaded dynamic imports for the 4 heavy indoor subscenes
const LazyKeeperHouseInterior = lazy(() => import("./KeeperHouseInterior"));
const LazyLighthouseInterior = lazy(() => import("./LighthouseInterior"));
const LazyShedInterior = lazy(() => import("./StElmoShedInterior"));
const LazyKeeperHouseCellar = lazy(() => import("./KeeperHouseCellar"));

// Deduped module loading cache to guarantee modules are imported at most once
const loadedSubscenes = new Set<string>();
const loadingPromises = new Map<string, Promise<unknown>>();

/**
 * Initiates the dynamic import of an interior subscene bundle on demand.
 * Cached promises ensure concurrent or repeated requests never duplicate work.
 */
export function preloadSubscene(sceneId: ActiveSubscene): Promise<unknown> | null {
  if (sceneId === "exterior") return null;
  if (loadedSubscenes.has(sceneId)) return null;
  if (loadingPromises.has(sceneId)) return loadingPromises.get(sceneId)!;

  let promise: Promise<unknown>;
  switch (sceneId) {
    case "keeper-house-interior":
      promise = import("./KeeperHouseInterior");
      break;
    case "keeper-house-cellar":
      promise = import("./KeeperHouseCellar");
      break;
    case "lighthouse-interior":
      promise = import("./LighthouseInterior");
      break;
    case "shed-interior":
      promise = import("./StElmoShedInterior");
      break;
    default:
      return null;
  }

  loadingPromises.set(sceneId, promise);
  promise
    .then(() => {
      loadedSubscenes.add(sceneId);
      loadingPromises.delete(sceneId);
    })
    .catch((err) => {
      console.warn(`[SubsceneManager] Failed to preload interior '${sceneId}':`, err);
      loadingPromises.delete(sceneId);
    });

  return promise;
}

// Diagnostic/test inspection helpers attached to window
if (typeof window !== "undefined") {
  (window as unknown as { __stElmoPreloadSubscene?: typeof preloadSubscene }).__stElmoPreloadSubscene = preloadSubscene;
  (window as unknown as { __stElmoLoadedSubscenes?: Set<string> }).__stElmoLoadedSubscenes = loadedSubscenes;
}

import * as THREE from "three";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { ST_ELMO_GLB_PATHS } from "./StElmoShell";

/**
 * Subscene container with WebGL resource disposal on unmount.
 * When switching between exterior and interior subscenes, unmounting subscenes
 * have their geometries, materials, textures, and GLTF caches fully disposed
 * to prevent VRAM accumulation.
 */
function SubsceneContainer({
  name,
  children,
  glbPaths,
}: {
  name: string;
  children: React.ReactNode;
  glbPaths?: string[];
}) {
  const groupRef = React.useRef<THREE.Group>(null);
  const activeGroupRef = React.useRef<THREE.Group | null>(null);
  const { gl } = useThree();

  React.useEffect(() => {
    const group = groupRef.current;
    activeGroupRef.current = group;
    window.dispatchEvent(new CustomEvent("st-elmo:scene-updated"));
    return () => {
      if (activeGroupRef.current === group) activeGroupRef.current = null;
      // Strict Mode immediately runs setup again for the same group in dev.
      // Defer disposal one task and cancel implicitly if that group is live again.
      window.setTimeout(() => {
        if (!group || activeGroupRef.current === group) return;
        deepDisposeScene(group, gl, glbPaths);
      }, 0);
    };
  }, [gl, glbPaths]);

  return <group ref={groupRef} name={name}>{children}</group>;
}

interface SubsceneManagerProps {
  subScene: ActiveSubscene;
}

/**
 * SubsceneManager manages the conditional mounting and deliberate lazy-loading of
 * the outdoor island grounds and the 4 indoor subscenes.
 *
 * Indoors are completely unmounted while the player explores the outdoor trail.
 * Interior bundles are only imported on-demand when targeted by player interaction or
 * entered, eliminating the multi-bundle compile spike on exterior entry.
 */
export default function SubsceneManager({ subScene }: SubsceneManagerProps) {
  // If an active interior is requested directly, ensure its module is loading/loaded
  React.useEffect(() => {
    if (subScene !== "exterior") {
      void preloadSubscene(subScene);
    }
  }, [subScene]);

  // 1. Outdoors: render the outdoor environment pass
  if (subScene === "exterior") {
    return (
      <SubsceneContainer name="st-elmo-exterior-boundary" glbPaths={ST_ELMO_GLB_PATHS}>
        <MemoStElmoEnvironment />
      </SubsceneContainer>
    );
  }

  // 2. Active Interior Subscene: Mount solely the requested interior
  return (
    <>
      {subScene === "keeper-house-interior" && (
        <Suspense fallback={null}>
          <SubsceneContainer name="st-elmo-keeper-house-boundary">
            <LazyKeeperHouseInterior />
          </SubsceneContainer>
        </Suspense>
      )}

      {subScene === "keeper-house-cellar" && (
        <Suspense fallback={null}>
          <SubsceneContainer name="st-elmo-keeper-house-cellar-boundary">
            <LazyKeeperHouseCellar />
          </SubsceneContainer>
        </Suspense>
      )}

      {subScene === "lighthouse-interior" && (
        <Suspense fallback={null}>
          <SubsceneContainer name="st-elmo-lighthouse-boundary">
            <LazyLighthouseInterior />
          </SubsceneContainer>
        </Suspense>
      )}

      {subScene === "shed-interior" && (
        <Suspense fallback={null}>
          <SubsceneContainer name="st-elmo-shed-boundary">
            <LazyShedInterior />
          </SubsceneContainer>
        </Suspense>
      )}
    </>
  );
}
