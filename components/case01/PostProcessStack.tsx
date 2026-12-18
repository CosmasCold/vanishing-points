"use client";

import React, { useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import SharedPostProcessing, { ScenePostProfile, ScenePostPreset } from "@/components/shared/SharedPostProcessing";
import CameraScreenRain from "@/components/shared/CameraScreenRain";
import OutdoorLensRain from "@/components/shared/OutdoorLensRainEffect";
import { type EffectComposer as PostprocessingComposer } from "postprocessing";
import { setStElmoRenderTarget, getStElmoRenderTarget } from "./lifecycle/StElmoShaderWarmup";

export interface PostProcessStackProps {
  preset?: ScenePostPreset;
  enableDroplets?: boolean;
  dropletIntensity?: number;
  bloomThreshold?: number;
  bloomIntensity?: number;
  bloomSmoothing?: number;
  bloomRadius?: number;
}

export default function PostProcessStack({
  preset,
  enableDroplets = true,
  dropletIntensity = 1.75,
  bloomThreshold = 0.80,
  bloomIntensity = 0.18,
  bloomSmoothing = 0.38,
  bloomRadius = 0.72,
}: PostProcessStackProps) {
  const [isInterior, setIsInterior] = useState(false);
  const composerRef = React.useRef<PostprocessingComposer | null>(null);

  React.useEffect(() => {
    if (composerRef.current) {
      const composer = composerRef.current;
      (window as unknown as { __stElmoEffectComposer?: unknown }).__stElmoEffectComposer = composer;
      setStElmoRenderTarget(composer.inputBuffer);
    }
    return () => {
      delete (window as unknown as { __stElmoEffectComposer?: unknown }).__stElmoEffectComposer;
      delete (window as unknown as { __cameraRainDroplets?: unknown }).__cameraRainDroplets;
      setStElmoRenderTarget(null);
    };
  }, []);

  useFrame(() => {
    if (composerRef.current && !getStElmoRenderTarget()) {
      setStElmoRenderTarget(composerRef.current.inputBuffer);
    }
    if (preset) return;
    const controls = typeof window !== "undefined" ? (window as any) : undefined;
    if (!controls) return;
    const active = Boolean(
      controls.__stElmoSubsceneActive ||
        controls.__stElmoIsInterior ||
        controls.__stElmoCameraControls?.isInterior?.(),
    );
    if (active !== isInterior) {
      setIsInterior(active);
    }
  });

  const effectivePreset: ScenePostPreset = preset ?? (isInterior ? "keeper" : "stElmo");

  const getRainExposure = React.useCallback(() => {
    if (typeof window === "undefined") return 1;
    const w = window as unknown as {
      __tabletOverlayOpen?: boolean;
      __stElmoSubsceneActive?: boolean;
      __stElmoIsInterior?: boolean;
      __stElmoCameraControls?: { isInterior?: () => boolean };
    };
    if (w.__tabletOverlayOpen) return 0;
    const interior = Boolean(
      w.__stElmoSubsceneActive ||
        w.__stElmoIsInterior ||
        w.__stElmoCameraControls?.isInterior?.(),
    );
    return interior ? 0 : 1;
  }, []);

  const overrides = useMemo<Partial<ScenePostProfile>>(
    () => ({
      bloom: {
        enabled: true,
        luminanceThreshold: bloomThreshold,
        luminanceSmoothing: bloomSmoothing,
        intensity: bloomIntensity,
        radius: bloomRadius,
      },
    }),
    [bloomThreshold, bloomSmoothing, bloomIntensity, bloomRadius],
  );

  return (
    <SharedPostProcessing
      composerRef={composerRef}
      preset={effectivePreset}
      overrides={overrides}
      prePasses={
        enableDroplets ? (
          <>
            <CameraScreenRain
              intensity={dropletIntensity}
              refraction={1}
              speed={1}
              wind={[-1.8, 0, -0.75]}
              getExposure={getRainExposure}
            />
            <OutdoorLensRain
              intensity={1.0}
              getExposure={getRainExposure}
            />
          </>
        ) : null
      }
      autofocus
      depthOfField={{
        enabled: true,
        focusDistance: 4.5,
        focalLength: 0.046,
        bokehScale: 0.65,
      }}
    />
  );
}

export const HorrorPostProcessing = PostProcessStack;
