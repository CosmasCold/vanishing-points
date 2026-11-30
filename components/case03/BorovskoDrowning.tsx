"use client";

import { useEffect, useRef } from "react";
import { playerWaterState } from "@/components/shared/PlayerWaterState";
import { drowningPresentation } from "./BorovskoDrowningState";

export default function BorovskoDrowning() {
  const tunnel = useRef<HTMLDivElement>(null);
  const blackout = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let currentTunnel = 0, currentBlack = 0;
    const update = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1); last = now;
      const state = drowningPresentation(playerWaterState.oxygen, playerWaterState.underwater, playerWaterState.drowningElapsed);
      const blend = 1 - Math.exp(-dt * 10);
      currentTunnel += (state.tunnel - currentTunnel) * blend;
      currentBlack += (state.blackout - currentBlack) * blend;
      if (tunnel.current) tunnel.current.style.opacity = String(currentTunnel);
      if (blackout.current) blackout.current.style.opacity = String(currentBlack);
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div data-borovsko-drowning aria-hidden style={{position:"absolute",inset:0,pointerEvents:"none",zIndex:20}}>
    <div ref={tunnel} style={{position:"absolute",inset:0,opacity:0,
      background:"radial-gradient(ellipse at 50% 48%, transparent 18%, rgba(0,0,0,.55) 51%, #000 88%)"}} />
    <div ref={blackout} style={{position:"absolute",inset:0,opacity:0,background:"#000"}} />
  </div>;
}
