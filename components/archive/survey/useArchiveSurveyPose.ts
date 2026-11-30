"use client";

import { useEffect, useState } from "react";
import type { PlayerPose } from "@/components/shared/survey/surveyTypes";
import type { ArchiveCameraControls } from "./archiveSurveyTypes";

declare global {
  interface Window { __archiveCameraControls?: ArchiveCameraControls }
}

function readPose(): PlayerPose | undefined {
  const controls = window.__archiveCameraControls;
  if (!controls) return undefined;
  const position = controls.getPosition();
  const feetY = controls.getStairFloorElevation();
  const yaw = controls.getYaw();
  if (![position.x, position.y, position.z, feetY, yaw].every(Number.isFinite)) return undefined;
  return { ...position, feetY, yaw };
}

/** Low-frequency DOM overlay pose; gameplay motion remains owned by Archive controls. */
export function useArchiveSurveyPose(enabled: boolean, override?: PlayerPose): PlayerPose | undefined {
  const [livePose, setLivePose] = useState<PlayerPose>();
  useEffect(() => {
    if (!enabled || override) return;
    let frame = 0;
    let last = 0;
    const update = (now: number) => {
      if (now - last >= 80) { last = now; setLivePose(readPose()); }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [enabled, override]);
  return enabled ? override ?? livePose : undefined;
}
