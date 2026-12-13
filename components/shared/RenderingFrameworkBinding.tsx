"use client";

/**
 * Binds one mounted case Canvas to the shared rendering framework.
 *
 * It adds no draw calls and changes no render state or order. It gives the
 * framework the frame boundary:
 *
 *  - priority -1000: open the frame before any case pass runs
 *  - priority  0:    case captures run (through `framework.runPass`)
 *  - priority  0.5:  SharedPostProcessing claims the local composite
 *  - priority  1:    the effect composer renders scene + effects
 *  - priority  2:    close the frame and verify the schedule
 *
 * Frame totals are accumulated by wrapping `renderer.render` for the lifetime of
 * this binding. A post-processing composer renders several times per frame and
 * resets `renderer.info` each time, so a single read after the frame reports only
 * the final pass. Each render is also attributed to the pass that is active, so
 * one operation is counted once and no pass is counted twice.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  getRenderingFramework,
  type CaseRenderingProfile,
} from "@/lib/rendering/RenderingFramework";
import { CASE_RENDERING_PROFILES } from "@/lib/rendering/caseRenderingProfiles";

let nextBindingId = 1;

interface FrameCounters {
  drawCalls: number;
  triangles: number;
  renders: number;
}

export function RenderingFrameworkBinding({
  caseId,
  profile,
  rendererId,
}: {
  caseId: string;
  profile?: CaseRenderingProfile;
  rendererId?: string;
}) {
  const { gl } = useThree();
  const idRef = useRef(rendererId ?? `${caseId}:renderer:${nextBindingId++}`);
  const counters = useRef<FrameCounters>({ drawCalls: 0, triangles: 0, renders: 0 });

  useEffect(() => {
    const framework = getRenderingFramework();
    const resolved = profile ?? CASE_RENDERING_PROFILES[caseId];
    framework.attachRenderer(gl, { id: idRef.current, caseId });
    if (resolved) framework.registerProfile(resolved);
    framework.registerPass({
      id: `scene:shadow:${caseId}`,
      caseId,
      stage: "shadow",
      owner: "shared",
      execution: "local",
      maySkip: true,
      purpose: "shadow maps for the active case, updated inside the scene render",
    });
    framework.registerPass({
      id: `scene:render:${caseId}`,
      caseId,
      stage: "scene",
      owner: "shared",
      dependsOn: [`scene:shadow:${caseId}`],
      execution: "local",
      purpose: "main scene render inside the composer",
    });

    // Accumulate every renderer.render call in the frame, including each
    // post-processing pass and any case capture.
    const hadOwnRender = Object.prototype.hasOwnProperty.call(gl, "render");
    const previousRender = gl.render;
    const wrapper = function (this: THREE.WebGLRenderer, ...args: Parameters<typeof previousRender>) {
      const info = gl.info;
      // Some collectors disable autoReset and reset once per frame. Read the
      // baseline accordingly so both modes report this render's own cost.
      const beforeCalls = info.autoReset ? 0 : Number(info.render.calls ?? 0);
      const beforeTriangles = info.autoReset ? 0 : Number(info.render.triangles ?? 0);
      const started = performance.now();
      const result = previousRender.apply(this, args);
      const elapsed = performance.now() - started;
      const calls = Math.max(0, Number(info.render.calls ?? 0) - beforeCalls);
      const triangles = Math.max(0, Number(info.render.triangles ?? 0) - beforeTriangles);
      counters.current.drawCalls += calls;
      counters.current.triangles += triangles;
      counters.current.renders += 1;
      framework.noteRenderCall(idRef.current, calls, triangles, elapsed);
      return result;
    };
    gl.render = wrapper as typeof gl.render;

    framework.publishDiagnostics();
    return () => {
      if (gl.render === (wrapper as typeof gl.render)) {
        if (hadOwnRender) gl.render = previousRender;
        else delete (gl as unknown as { render?: unknown }).render;
      }
      framework.detachRenderer(idRef.current);
      framework.unregisterPass(`scene:shadow:${caseId}`);
      framework.unregisterPass(`scene:render:${caseId}`);
      framework.unregisterOwner(caseId);
      framework.unregisterProfile(caseId);
      framework.releaseCaseTargets(caseId);
    };
  }, [gl, caseId, profile]);

  // Open the frame before any case pass. Only the active renderer drives frame
  // state, so overlapping canvases during a transition cannot interleave.
  useFrame(() => {
    const framework = getRenderingFramework();
    if (!framework.isActiveRenderer(idRef.current)) return;
    framework.beginFrame();
  }, -1000);

  // Close the frame after the composer (priority 1) has rendered.
  useFrame((_, delta) => {
    const framework = getRenderingFramework();
    if (!framework.isActiveRenderer(idRef.current)) return;
    const frame = counters.current;
    counters.current = { drawCalls: 0, triangles: 0, renders: 0 };
    framework.endFrame(
      {
        drawCalls: frame.drawCalls,
        triangles: frame.triangles,
        programs: gl.info.programs?.length ?? 0,
        frameMs: Math.min(delta, 0.25) * 1000,
      },
      idRef.current,
    );
  }, 2);

  return null;
}

export default RenderingFrameworkBinding;
