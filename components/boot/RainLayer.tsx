"use client";

import { useEffect, useRef } from "react";

type RainLayerProps = {
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

type RainDrop = {
  x: number;
  y: number;
  speed: number;
  length: number;
  width: number;
  opacity: number;
  drift: number;
  phase: number;
  depth: number;
};

type ScreenImpact = {
  x: number;
  y: number;
  radius: number;
  age: number;
  lifetime: number;
  opacity: number;
};

type GlassDroplet = {
  x: number;
  y: number;
  radius: number;
  opacity: number;
  driftY: number;
  phase: number;
};

function createDrop(width: number, height: number): RainDrop {
  const depth = Math.random();

  return {
    x: Math.random() * (width + 80) - 40,
    y: Math.random() * height,
    speed: 200 + depth * 380,
    length: 12 + depth * 28,
    width: 0.55 + depth * 0.75,
    opacity: 0.07 + depth * 0.19,
    drift: -(22 + depth * 30),
    phase: Math.random() * Math.PI * 2,
    depth,
  };
}

function createImpact(width: number, height: number): ScreenImpact {
  return {
    x: width * (0.05 + Math.random() * 0.90),
    y: height * (0.08 + Math.random() * 0.80),
    radius: 2.5 + Math.random() * 4.5,
    age: 0,
    lifetime: 700 + Math.random() * 800,
    opacity: 0.22 + Math.random() * 0.24,
  };
}

function createGlassDroplets(width: number, height: number, count = 10): GlassDroplet[] {
  return Array.from({ length: count }, () => ({
    x: width * (0.04 + Math.random() * 0.92),
    y: height * (0.06 + Math.random() * 0.86),
    radius: 1.0 + Math.random() * 1.8,
    opacity: 0.12 + Math.random() * 0.18,
    driftY: 0.2 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
  }));
}

export default function RainLayer({
  className = "",
  "aria-hidden": ariaHidden = true,
}: RainLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let width = 0;
    let height = 0;
    let dpr = 1;
    let animationFrame = 0;
    let previousTime = performance.now();
    let drops: RainDrop[] = [];
    let impacts: ScreenImpact[] = [];
    let glassDroplets: GlassDroplet[] = [];
    let nextImpactIn = 1400 + Math.random() * 2600;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round(Math.min(52, Math.max(26, (width * height) / 44000)));
      drops = Array.from({ length: count }, () => createDrop(width, height));
      glassDroplets = createGlassDroplets(width, height, 12);
      impacts = [];
    };

    const resetDrop = (drop: RainDrop) => {
      drop.x = Math.random() * (width + 120) - 60;
      drop.y = -drop.length - Math.random() * 180;
      drop.speed = 200 + drop.depth * 380 + Math.random() * 60;
      drop.length = 12 + drop.depth * 28 + Math.random() * 8;
      drop.width = 0.55 + drop.depth * 0.75;
      drop.opacity = 0.07 + drop.depth * 0.19;
      drop.drift = -(22 + drop.depth * 30);
      drop.phase = Math.random() * Math.PI * 2;
    };

    /**
     * Optimized impact rendering:
     * Uses zero context.filter calls. Soft diffusion is achieved purely
     * via hardware-accelerated radial gradients and thin alpha rings.
     */
    const drawImpact = (impact: ScreenImpact) => {
      const progress = Math.min(1, impact.age / impact.lifetime);
      const fade = 1 - progress;

      // 1. Soft radial splash gradient
      const outerRadius = impact.radius * (1.2 + progress * 0.9);
      const glow = context.createRadialGradient(
        impact.x,
        impact.y,
        0,
        impact.x,
        impact.y,
        outerRadius
      );
      glow.addColorStop(0, `rgba(220, 236, 246, ${impact.opacity * fade * 0.42})`);
      glow.addColorStop(0.45, `rgba(185, 210, 224, ${impact.opacity * fade * 0.16})`);
      glow.addColorStop(1, "rgba(185, 210, 224, 0)");

      context.fillStyle = glow;
      context.beginPath();
      context.arc(impact.x, impact.y, outerRadius, 0, Math.PI * 2);
      context.fill();

      // 2. Delicate expanding ripple on the glass
      const rippleRadius = impact.radius * (0.7 + progress * 1.5);
      context.strokeStyle = `rgba(215, 235, 246, ${impact.opacity * fade * 0.32})`;
      context.lineWidth = 0.6;
      context.beginPath();
      context.arc(impact.x, impact.y, rippleRadius, 0, Math.PI * 2);
      context.stroke();

      // 3. Central droplet bead
      const beadRadius = Math.max(0.4, impact.radius * 0.22 * (1 - progress * 0.4));
      context.fillStyle = `rgba(235, 245, 252, ${impact.opacity * fade * 0.55})`;
      context.beginPath();
      context.arc(impact.x, impact.y, beadRadius, 0, Math.PI * 2);
      context.fill();
    };

    /**
     * Lingering glass micro-beads:
     * Simulates rain droplets clinging to and trickling down the window pane.
     */
    const drawGlassDroplet = (droplet: GlassDroplet, now: number) => {
      const shimmer = 0.85 + Math.sin(now * 0.0018 + droplet.phase) * 0.15;
      const alpha = droplet.opacity * shimmer;

      // Soft water bead core
      context.fillStyle = `rgba(215, 232, 242, ${alpha * 0.45})`;
      context.beginPath();
      context.arc(droplet.x, droplet.y, droplet.radius, 0, Math.PI * 2);
      context.fill();

      // Specular pinprick on top edge of droplet
      context.fillStyle = `rgba(255, 255, 255, ${alpha * 0.75})`;
      context.beginPath();
      context.arc(
        droplet.x - droplet.radius * 0.3,
        droplet.y - droplet.radius * 0.3,
        droplet.radius * 0.35,
        0,
        Math.PI * 2
      );
      context.fill();
    };

    const draw = (now: number) => {
      const delta = Math.min((now - previousTime) / 1000, 0.04);
      previousTime = now;

      context.clearRect(0, 0, width, height);

      // Spawn occasional subtle impacts on the window surface
      nextImpactIn -= delta * 1000;
      if (nextImpactIn <= 0 && impacts.length < 3) {
        impacts.push(createImpact(width, height));
        nextImpactIn = 1800 + Math.random() * 3400;
      }

      // 1. Draw lingering window droplets
      for (const droplet of glassDroplets) {
        droplet.y += droplet.driftY * delta * 4;
        if (droplet.y > height + 10) {
          droplet.y = -5;
          droplet.x = width * (0.04 + Math.random() * 0.92);
        }
        drawGlassDroplet(droplet, now);
      }

      // 2. Draw falling streaks (layered background & foreground)
      for (const drop of drops) {
        drop.y += drop.speed * delta;
        drop.x += drop.drift * delta;

        const shimmer = 0.88 + Math.sin(now * 0.0015 + drop.phase) * 0.12;

        if (drop.y > height + drop.length || drop.x < -80) {
          resetDrop(drop);
        }

        const endX = drop.x + drop.drift * (drop.length / drop.speed);
        const endY = drop.y + drop.length;

        context.beginPath();
        context.moveTo(drop.x, drop.y);
        context.lineTo(endX, endY);
        context.lineWidth = drop.width;
        context.strokeStyle = `rgba(215, 228, 238, ${drop.opacity * shimmer})`;
        context.stroke();
      }

      // 3. Draw active surface impacts
      impacts = impacts.filter((impact) => {
        impact.age += delta * 1000;
        if (impact.age >= impact.lifetime) {
          return false;
        }
        drawImpact(impact);
        return true;
      });

      animationFrame = window.requestAnimationFrame(draw);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("resize", resize, { passive: true });

    animationFrame = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-hidden={ariaHidden}
    />
  );
}
