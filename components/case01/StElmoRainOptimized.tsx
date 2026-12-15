"use client";

import React, { useCallback } from "react";
import { CoastalRain } from "@/components/shared/CoastalRain";

export interface StElmoRainOptimizedProps {
  count?: number;
  areaSize?: number;
  speed?: number;
  opacity?: number;
  flashlightOn?: boolean;
  lightPos?: [number, number, number];
  cameraDir?: [number, number, number];
}

export const StElmoRainOptimized: React.FC<StElmoRainOptimizedProps> = (props) => {
  const interiorCheck = useCallback(() => {
    const controls =
      typeof window !== "undefined"
        ? (window as unknown as {
            __stElmoSubsceneActive?: boolean;
            __stElmoIsInterior?: boolean;
            __stElmoCameraControls?: { isInterior?: () => boolean };
          })
        : undefined;
    return Boolean(
      controls?.__stElmoSubsceneActive ||
        controls?.__stElmoIsInterior ||
        controls?.__stElmoCameraControls?.isInterior?.(),
    );
  }, []);

  return <CoastalRain {...props} interiorCheck={interiorCheck} meshName="st-elmo-rain" />;
};

export default StElmoRainOptimized;
