"use client";

import { useState, useCallback, useRef, RefObject } from "react";
import { SurveyBBox } from "./surveyTypes";

export interface ViewportOptions {
  bbox: SurveyBBox;
  minZoom?: number;
  maxZoom?: number;
  initialZoom?: number;
  containerRef: RefObject<HTMLElement | null>;
}

export function useSurveyViewport({
  bbox,
  minZoom = 0.6,
  maxZoom = 5.0,
  initialZoom = 1.0,
  containerRef,
}: ViewportOptions) {
  const [zoom, setZoom] = useState(initialZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    },
    [pan],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    },
    [isDragging, dragStart],
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      setZoom((prevZoom) => {
        const nextZoom = Math.min(Math.max(prevZoom * factor, minZoom), maxZoom);
        return Number(nextZoom.toFixed(3));
      });
    },
    [minZoom, maxZoom],
  );

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(Number((z * 1.25).toFixed(3)), maxZoom));
  }, [maxZoom]);

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(Number((z / 1.25).toFixed(3)), minZoom));
  }, [minZoom]);

  const resetView = useCallback(() => {
    setZoom(initialZoom);
    setPan({ x: 0, y: 0 });
  }, [initialZoom]);

  const centerOn = useCallback(
    (worldX: number, worldZ: number) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const scaleX = rect.width / bbox.width;
      const scaleY = rect.height / bbox.height;
      const scale = Math.min(scaleX, scaleY) * zoom;

      const mapCenterX = bbox.minX + bbox.width / 2;
      const mapCenterZ = bbox.minZ + bbox.height / 2;

      const dx = (mapCenterX - worldX) * scale;
      const dy = (mapCenterZ - worldZ) * scale;

      setPan({ x: dx, y: dy });
    },
    [bbox, containerRef, zoom],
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
  };
}
