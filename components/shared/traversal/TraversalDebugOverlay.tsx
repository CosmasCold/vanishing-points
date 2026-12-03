"use client";

/**
 * Development-only traversal debug overlay.
 *
 * Shows the shared physical classification directly in the environment and the
 * measurement/decision set behind every traversal action:
 *  - ground sampling around the investigator, colour-coded by classification
 *    (normal support, unstable footing, slippery, climbable, narrow, drop);
 *  - the active collision probes as points;
 *  - the targeted surface: class, physical properties, measurements, eligible
 *    actions and the reason each rejected action failed.
 *
 * Disabled by default, compiled out of production, and it samples only while
 * enabled, so normal gameplay pays nothing. Toggle with F7.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  SURFACE_DEBUG_COLORS,
  surfaceDebugCategory,
  type SurfaceDebugCategory,
} from "@/lib/physics/surfaceClassification";
import {
  assessTraversal,
  createTraversalAssessment,
  type TraversalAssessment,
  type TraversalProbeSource,
} from "@/lib/physics/traversalProbe";
import { drainTraversalLog, recordTraversalDecision } from "@/lib/physics/traversalDiagnostics";
import { UNIFIED_LOCOMOTION } from "../UnifiedLocomotion";
import { getCameraViewDirection } from "../ArchitecturalKeystoneProjection";

const IS_DEV = process.env.NODE_ENV !== "production";
const TOGGLE_CODE = "F7";
/** Bounded sampling grid around the investigator. */
const GRID_STEP = 0.5;
const GRID_RADIUS = 3;
const GRID_MAX = (GRID_RADIUS * 2 + 1) * (GRID_RADIUS * 2 + 1);
const REFRESH_SECONDS = 0.25;

export interface TraversalDebugOverlayProps {
  probe: TraversalProbeSource;
  /** Player feet pose. Defaults to the camera projected to the eye height. */
  getPose?: () => { x: number; z: number; feetY: number; yaw: number };
  enabled?: boolean;
}

const describeDecision = (d: { action: string; ok: boolean; code?: string; value?: number; limit?: number }) => {
  if (d.ok) return `${d.action} ✓`;
  const measured =
    d.value !== undefined ? ` ${d.value.toFixed(2)}${d.limit !== undefined ? ` / ${d.limit.toFixed(2)}` : ""}` : "";
  return `${d.action} ✗ ${d.code ?? "rejected"}${measured}`;
};

export function TraversalDebugOverlay({ probe, getPose, enabled = false }: TraversalDebugOverlayProps) {
  const { camera } = useThree();
  const [active, setActive] = useState(enabled);
  const [report, setReport] = useState<string[]>([]);
  const [legend, setLegend] = useState<{ category: SurfaceDebugCategory; count: number }[]>([]);
  const assessment = useRef<TraversalAssessment>(createTraversalAssessment());
  const timer = useRef(0);

  const buffers = useMemo(() => {
    const positions = new Float32Array(GRID_MAX * 3);
    const colors = new Float32Array(GRID_MAX * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setDrawRange(0, 0);
    const material = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      sizeAttenuation: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.9,
    });
    return { positions, colors, geometry, material };
  }, []);

  useEffect(
    () => () => {
      buffers.geometry.dispose();
      buffers.material.dispose();
    },
    [buffers],
  );

  useEffect(() => {
    if (!IS_DEV) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== TOGGLE_CODE || event.repeat) return;
      event.preventDefault();
      setActive((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Dev console/automation surface; never present in production builds.
  useEffect(() => {
    if (!IS_DEV) return;
    const api = {
      get enabled() {
        return active;
      },
      setEnabled: (value: boolean) => setActive(value),
      toggle: () => setActive((value) => !value),
      snapshot: () => ({ enabled: active, report, legend, assessment: assessment.current }),
      log: () => drainTraversalLog(),
    };
    const target = window as unknown as { __traversalDebug?: typeof api };
    target.__traversalDebug = api;
    return () => {
      delete target.__traversalDebug;
    };
  }, [active, report, legend]);

  useFrame((_, delta) => {
    if (!IS_DEV || !active) return;
    timer.current -= delta;
    if (timer.current > 0) return;
    timer.current = REFRESH_SECONDS;

    const pose = getPose
      ? getPose()
      : {
          x: camera.position.x,
          z: camera.position.z,
          feetY: camera.position.y - UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING,
          yaw: camera.rotation.y,
        };

    let count = 0;
    const counts = new Map<SurfaceDebugCategory, number>();
    for (let ix = -GRID_RADIUS; ix <= GRID_RADIUS; ix++) {
      for (let iz = -GRID_RADIUS; iz <= GRID_RADIUS; iz++) {
        const x = pose.x + ix * GRID_STEP;
        const z = pose.z + iz * GRID_STEP;
        const ground = probe.sample(x, z);
        if (!ground.solid || !Number.isFinite(ground.height)) continue;
        const sample = probe.surface?.(x, z, ground.height) ?? null;
        const category: SurfaceDebugCategory = sample
          ? surfaceDebugCategory(sample.physics)
          : Math.abs(ground.height - pose.feetY) > 0.25
            ? "drop"
            : "support";
        counts.set(category, (counts.get(category) ?? 0) + 1);
        const color = new THREE.Color(SURFACE_DEBUG_COLORS[category]);
        buffers.positions[count * 3] = x;
        buffers.positions[count * 3 + 1] = ground.height + 0.02;
        buffers.positions[count * 3 + 2] = z;
        buffers.colors[count * 3] = color.r;
        buffers.colors[count * 3 + 1] = color.g;
        buffers.colors[count * 3 + 2] = color.b;
        count++;
      }
    }
    buffers.geometry.setDrawRange(0, count);
    (buffers.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (buffers.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;

    // Targeted surface: where the camera looks, clamped to arm's length.
    const dir = new THREE.Vector3();
    getCameraViewDirection(camera, dir);
    const tx = pose.x + dir.x * 1.6;
    const tz = pose.z + dir.z * 1.6;
    const result = assessTraversal(
      { x: tx, z: tz, feetY: pose.feetY, yaw: pose.yaw, speed: 0 },
      probe,
      assessment.current,
    );
    setReport([
      `target ${result.surface.id}${result.surface.regionId ? ` [${result.surface.regionId}]` : ""}`,
      `traction ${result.traction.toFixed(2)} · slip ${result.slip.toFixed(2)} · trip ${result.trip.toFixed(2)} · softness ${result.softness.toFixed(2)}`,
      `support ${result.support.supported ? "yes" : "NO"} · passage ${Number.isFinite(result.passage.width) ? result.passage.width.toFixed(2) : "open"} m · headroom ${Number.isFinite(result.clearance.headroom) ? result.clearance.headroom.toFixed(2) : "?"} m`,
      `obstacle ${result.obstacle.present ? `${result.obstacle.rise.toFixed(2)} m at ${result.obstacle.distance.toFixed(2)} m` : "none"} · top ${result.obstacle.topSupported ? `depth ${result.obstacle.topDepth.toFixed(2)} m` : "unsupported"} · drop ${result.drop.ahead.toFixed(2)} m`,
      ...result.decisions.map(describeDecision),
    ]);
    setLegend([...counts.entries()].map(([category, value]) => ({ category, count: value })));
    for (const decision of result.decisions) {
      if (decision.ok) continue;
      recordTraversalDecision({
        action: decision.action,
        code: decision.code ?? "no-feature",
        value: decision.value,
        limit: decision.limit,
        surface: result.surface.id,
      });
    }
  });

  if (!IS_DEV || !active) return null;

  const panel = (
    <div
      data-testid="traversal-debug"
      style={{
        position: "fixed",
        top: 96,
        left: 16,
        zIndex: 60,
        width: 340,
        padding: "10px 12px",
        borderRadius: 8,
        background: "rgba(6,10,14,0.86)",
        border: "1px solid rgba(148,163,184,0.35)",
        color: "#e2e8f0",
        font: "11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace",
        pointerEvents: "none",
        whiteSpace: "pre-wrap",
      }}
    >
      <strong style={{ color: "#f8fafc" }}>Physical traversal · F7</strong>
      <div style={{ margin: "4px 0 6px" }}>
        {(Object.keys(SURFACE_DEBUG_COLORS) as SurfaceDebugCategory[]).map((category) => (
          <span key={category} style={{ marginRight: 8 }}>
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                borderRadius: 2,
                background: SURFACE_DEBUG_COLORS[category],
                marginRight: 4,
              }}
            />
            {category}
            {legend.find((entry) => entry.category === category)
              ? ` ${legend.find((entry) => entry.category === category)!.count}`
              : ""}
          </span>
        ))}
      </div>
      {report.map((line) => (
        <div key={line}>{line}</div>
      ))}
      <div style={{ marginTop: 6, color: "#94a3b8" }}>
        probe points: support ring, obstacle, passage, drop · decisions from the shared standard
      </div>
    </div>
  );

  return (
    <>
      {typeof document !== "undefined" ? createPortal(panel, document.body) : null}
      <points geometry={buffers.geometry} material={buffers.material} frustumCulled={false} />
    </>
  );
}
