"use client";

/**
 * Declares a mounted effect composer's active passes to the rendering framework.
 *
 * Declaration only: the effect composer still owns its order and its objects.
 * This gives the framework a truthful pass graph for diagnostics and ordering
 * tests across compatibility layers.
 */

import { useEffect } from "react";
import {
  getRenderingFramework,
  type RenderStage,
} from "@/lib/rendering/RenderingFramework";

export interface DeclaredRenderingPass {
  id: string;
  stage?: RenderStage;
  dependsOn?: readonly string[];
  purpose?: string;
  /** Post-composer passes are local; the composer owns their execution. */
  execution?: "framework" | "local";
  maySkip?: boolean;
}

export function useRenderingFrameworkPasses(
  namespace: string,
  passes: readonly DeclaredRenderingPass[],
  caseIdOverride?: string,
): void {
  const key = passes.map((pass) => pass.id).join("|");
  useEffect(() => {
    const framework = getRenderingFramework();
    const caseId = caseIdOverride ?? framework.activeCaseId ?? namespace;
    const ids: string[] = [];
    for (const pass of passes) {
      const id = `${namespace}:${pass.id}`;
      ids.push(id);
      framework.registerPass({
        id,
        caseId,
        stage: pass.stage ?? "post",
        dependsOn: pass.dependsOn?.map((dependency) =>
          dependency.includes(":") ? dependency : `${namespace}:${dependency}`,
        ),
        owner: "shared",
        execution: pass.execution ?? "local",
        maySkip: pass.maySkip ?? false,
        purpose: pass.purpose,
      });
    }
    return () => {
      for (const id of ids) framework.unregisterPass(id);
    };
    // `key` captures the active pass set; the array identity changes each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [namespace, key, caseIdOverride]);
}
