
"use client";

import React, { lazy, Suspense } from "react";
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

/**
 * Resource-safe subscene boundary.
 *
 * This wrapper deliberately does not traverse or dispose descendants.
 * Drei/React Three Fiber owns declaratively-created geometry/material cleanup,
 * while shared GLTF resources must opt out at their own primitive boundary.
 * A parent-level deep disposer cannot distinguish those ownership models and
 * can invalidate cached resources still used elsewhere.
 */
function ResourceSafeSubscene({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    window.dispatchEvent(new CustomEvent("st-elmo:scene-updated"));
  }, []);
  return <group name="st-elmo-subscene-boundary">{children}</group>;
}

interface SubsceneManagerProps {
  subScene: ActiveSubscene;
}

/**
 * SubsceneManager manages the conditional mounting and lazy-loading of
 * the outdoor island grounds and the 4 indoor subscenes.
 *
 * Indoors are completely unmounted while the player explores the outdoor trail.
 * Resource cleanup is handled by React Three Fiber for declarative resources
 * and by individual owners for shared or manually-created resources.
 */
export default function SubsceneManager({ subScene }: SubsceneManagerProps) {
  React.useEffect(() => {
    // Preload interior subscene bundles during idle exterior gameplay
    const timer = window.setTimeout(() => {
      void import("./KeeperHouseInterior");
      void import("./LighthouseInterior");
      void import("./StElmoShedInterior");
      void import("./KeeperHouseCellar");
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // 1. Outdoors: render the outdoor environment pass
  if (subScene === "exterior") {
    return <MemoStElmoEnvironment />;
  }

  // 2. Active Interior Subscene: Mount solely the requested interior
  return (
    <>
      {subScene === "keeper-house-interior" && (
        <Suspense fallback={null}>
          <ResourceSafeSubscene>
            <LazyKeeperHouseInterior />
          </ResourceSafeSubscene>
        </Suspense>
      )}

      {subScene === "keeper-house-cellar" && (
        <Suspense fallback={null}>
          <ResourceSafeSubscene>
            <LazyKeeperHouseCellar />
          </ResourceSafeSubscene>
        </Suspense>
      )}

      {subScene === "lighthouse-interior" && (
        <Suspense fallback={null}>
          <ResourceSafeSubscene>
            <LazyLighthouseInterior />
          </ResourceSafeSubscene>
        </Suspense>
      )}

      {subScene === "shed-interior" && (
        <Suspense fallback={null}>
          <ResourceSafeSubscene>
            <LazyShedInterior />
          </ResourceSafeSubscene>
        </Suspense>
      )}
    </>
  );
}



