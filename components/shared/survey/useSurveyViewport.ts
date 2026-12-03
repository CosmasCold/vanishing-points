"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { SurveyBBox } from "./surveyTypes";

export interface ViewportOptions {
  /** Full drawing field (plan bounds plus drafting margin), in world metres. */
  bbox: SurveyBBox;
  minZoom?: number;
  maxZoom?: number;
  initialZoom?: number;
  containerRef: RefObject<HTMLElement | null>;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Architectural-sheet viewport. The drawing is laid out by an SVG viewBox that
 * always fits the sheet, so zoom starts at a true fit (100%) and pan is
 * expressed in world metres. Dragging carries the sheet with the cursor and
 * releases with light inertia; buttons and the wheel ease between scales.
 */
export function useSurveyViewport({
  bbox,
  minZoom = 1,
  maxZoom = 6,
  initialZoom = 1,
  containerRef,
}: ViewportOptions) {
  const [zoom, setZoomState] = useState(() => clamp(initialZoom, minZoom, maxZoom));
  const [pan, setPanState] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const zoomRef = useRef(zoom);
  const dragRef = useRef<{
    lastX: number;
    lastY: number;
    vx: number;
    vy: number;
    time: number;
  } | null>(null);
  const inertiaRef = useRef<number | null>(null);

  zoomRef.current = zoom;

  const stopInertia = useCallback(() => {
    if (inertiaRef.current !== null) {
      cancelAnimationFrame(inertiaRef.current);
      inertiaRef.current = null;
    }
  }, []);

  useEffect(() => stopInertia, [stopInertia]);

  const clampPan = useCallback(
    (next: { x: number; y: number }, scale: number) => {
      const limitX = (bbox.width * scale) / 2;
      const limitY = (bbox.height * scale) / 2;
      return { x: clamp(next.x, -limitX, limitX), y: clamp(next.y, -limitY, limitY) };
    },
    [bbox.height, bbox.width],
  );

  const worldPerPixel = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return 1;
    const fit = Math.min(rect.width / bbox.width, rect.height / bbox.height);
    return 1 / Math.max(fit * zoomRef.current, 1e-6);
  }, [bbox.height, bbox.width, containerRef]);

  const handleMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (event.button !== 0) return;
      stopInertia();
      setIsDragging(true);
      dragRef.current = {
        lastX: event.clientX,
        lastY: event.clientY,
        vx: 0,
        vy: 0,
        time: performance.now(),
      };
    },
    [stopInertia],
  );

  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const perPixel = worldPerPixel();
      const now = performance.now();
      const dt = Math.max(8, now - drag.time);
      const dx = (event.clientX - drag.lastX) * perPixel;
      const dy = (event.clientY - drag.lastY) * perPixel;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.vx = (dx / dt) * 16;
      drag.vy = (dy / dt) * 16;
      drag.time = now;
      setPanState((previous) => clampPan({ x: previous.x + dx, y: previous.y + dy }, zoomRef.current));
    },
    [clampPan, worldPerPixel],
  );

  const handleMouseUp = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    setIsDragging(false);
    if (!drag) return;
    let vx = drag.vx;
    let vy = drag.vy;
    if (Math.hypot(vx, vy) < 0.002) return;
    const step = () => {
      vx *= 0.9;
      vy *= 0.9;
      if (Math.hypot(vx, vy) < 0.0015) {
        inertiaRef.current = null;
        return;
      }
      setPanState((previous) => clampPan({ x: previous.x + vx, y: previous.y + vy }, zoomRef.current));
      inertiaRef.current = requestAnimationFrame(step);
    };
    inertiaRef.current = requestAnimationFrame(step);
  }, [clampPan]);

  const handleWheel = useCallback(
    (event: React.WheelEvent) => {
      stopInertia();
      const factor = event.deltaY < 0 ? 1.16 : 0.86;
      setZoomState((previous) => Number(clamp(previous * factor, minZoom, maxZoom).toFixed(3)));
    },
    [maxZoom, minZoom, stopInertia],
  );

  const zoomIn = useCallback(() => {
    stopInertia();
    setZoomState((previous) => Number(clamp(previous * 1.3, minZoom, maxZoom).toFixed(3)));
  }, [maxZoom, minZoom, stopInertia]);

  const zoomOut = useCallback(() => {
    stopInertia();
    setZoomState((previous) => Number(clamp(previous / 1.3, minZoom, maxZoom).toFixed(3)));
  }, [maxZoom, minZoom, stopInertia]);

  const setZoom = useCallback(
    (next: number) => setZoomState(clamp(next, minZoom, maxZoom)),
    [maxZoom, minZoom],
  );

  const resetView = useCallback(() => {
    stopInertia();
    setZoomState(clamp(initialZoom, minZoom, maxZoom));
    setPanState({ x: 0, y: 0 });
  }, [initialZoom, maxZoom, minZoom, stopInertia]);

  const centerOn = useCallback(
    (worldX: number, worldZ: number) => {
      stopInertia();
      const scale = clamp(initialZoom, minZoom, maxZoom);
      setZoomState(scale);
      const centreX = bbox.minX + bbox.width / 2;
      const centreZ = bbox.minZ + bbox.height / 2;
      setPanState(clampPan({ x: -(worldX - centreX) * scale, y: -(worldZ - centreZ) * scale }, scale));
    },
    [bbox.height, bbox.minX, bbox.minZ, bbox.width, clampPan, initialZoom, maxZoom, minZoom, stopInertia],
  );

  const setPan = useCallback(
    (next: { x: number; y: number }) => setPanState(clampPan(next, zoomRef.current)),
    [clampPan],
  );

  return {
    zoom,
    pan,
    isDragging,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleWheel,
    zoomIn,
    zoomOut,
    resetView,
    centerOn,
    setZoom,
    setPan,
    minZoom,
    maxZoom,
  };
}
