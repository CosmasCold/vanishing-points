"use client";

/**
 * Registers a world definition and its asset manifest with the shared lifecycle.
 *
 * It adds no draw calls and does not change any loader. Existing loaders remain
 * the owners:
 *  - textures in `lib/sharedTextureCache.ts`;
 *  - GLBs in the `useGLTF` cache;
 *  - environment leases in `lib/engine/engineLifecycle.ts`.
 *
 * This binding supplies the missing world-level identity, ownership and
 * readiness view, and publishes a live snapshot with a scene memory estimate.
 * It is the integration point used by Borovsko and Wittenoom.
 */

import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import {
  getAssetLifecycle,
  type AssetDescriptor,
} from "@/lib/assets/AssetLifecycle";
import {
  estimateObjectMemory,
  formatBytes,
  type MemoryEstimate,
} from "@/lib/framework/AssetManager";
import {
  registerWorldDefinition,
  unregisterWorldDefinition,
} from "@/lib/framework/WorldRegistry";
import {
  validateWorldDefinition,
  type WorldDefinition,
  type WorldDefinitionIssue,
} from "@/lib/world/WorldDefinition";

export interface WorldAssetDiagnostics {
  worldId: string;
  definition: WorldDefinition;
  issues: WorldDefinitionIssue[];
  assets: ReturnType<ReturnType<typeof getAssetLifecycle>["snapshot"]>;
  sceneMemory: (MemoryEstimate & { formatted: string }) | null;
  rendererMemory: { geometries: number; textures: number; programs: number } | null;
  updatedAt: number;
}

declare global {
  interface Window {
    __vpAssetPipeline?: {
      get snapshot(): WorldAssetDiagnostics;
      get worlds(): string[];
    };
  }
}

export interface WorldAssetPayload {
  definition: WorldDefinition;
  assets: readonly AssetDescriptor[];
}

export function WorldAssetBinding({
  worldId,
  createWorld,
}: {
  worldId: string;
  /** Called once per mount; returns the definition and its manifest. */
  createWorld: () => WorldAssetPayload;
}) {
  const { scene, gl } = useThree();
  const [payload] = useState(createWorld);
  const { definition, assets } = payload;

  useEffect(() => {
    const lifecycle = getAssetLifecycle();
    registerWorldDefinition(definition);
    const registration = lifecycle.registerAll(assets);
    lifecycle.activateWorld(worldId);
    if (registration.errors.length > 0) {
      console.warn(`[assets] ${worldId} registration:`, registration.errors);
    }

    let sceneMemory: WorldAssetDiagnostics["sceneMemory"] = null;
    const timer = window.setTimeout(() => {
      const estimate = estimateObjectMemory(scene);
      sceneMemory = { ...estimate, formatted: formatBytes(estimate.bytes) };
      publish();
    }, 4000);

    const publish = () => {
      const diagnostics: WorldAssetDiagnostics = {
        worldId,
        definition,
        issues: validateWorldDefinition(definition),
        assets: lifecycle.snapshot(),
        sceneMemory,
        rendererMemory: {
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          programs: gl.info.programs?.length ?? 0,
        },
        updatedAt: Date.now(),
      };
      window.__vpAssetPipeline = {
        get snapshot() {
          return {
            ...diagnostics,
            assets: lifecycle.snapshot(),
            rendererMemory: {
              geometries: gl.info.memory.geometries,
              textures: gl.info.memory.textures,
              programs: gl.info.programs?.length ?? 0,
            },
          };
        },
        get worlds() {
          return lifecycle.snapshot().worlds;
        },
      };
    };
    publish();

    return () => {
      window.clearTimeout(timer);
      lifecycle.deactivateWorld(worldId);
      unregisterWorldDefinition(worldId);
      if (window.__vpAssetPipeline?.snapshot.worldId === worldId) {
        delete window.__vpAssetPipeline;
      }
    };
  }, [worldId, definition, assets, scene, gl]);

  return null;
}

export default WorldAssetBinding;
