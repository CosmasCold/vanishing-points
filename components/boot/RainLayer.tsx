 "use client";

import {
  useEffect,
  useRef,
} from "react";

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
  streaks: number;
  rotation: number;
};

function createDrop(
  width: number,
  height: number,
): RainDrop {
  const depth = Math.random();

  return {
    x: Math.random() * width,
    y: Math.random() * height,
    speed: 180 + depth * 360,
    length: 9 + depth * 30,
    width: 0.55 + depth * 0.85,
    opacity: 0.08 + depth * 0.20,
    drift: -(24 + depth * 32),
    phase: Math.random() * Math.PI * 2,
    depth,
  };
}

function createImpact(
  width: number,
  height: number,
): ScreenImpact {
  return {
    x: width * (0.04 + Math.random() * 0.92),
    y: height * (0.06 + Math.random() * 0.82),
    radius: 2 + Math.random() * 5,
    age: 0,
    lifetime: 650 + Math.random() * 900,
    opacity: 0.18 + Math.random() * 0.24,
    streaks: 3 + Math.floor(Math.random() * 4),
    rotation: Math.random() * Math.PI * 2,
  };
}

export default function RainLayer({
  className = "",
  "aria-hidden": ariaHidden = true,
}: RainLayerProps) {
  const canvasRef =
    useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    console.log("[RainLayer] MOUNT");

    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d", {
      alpha: true,
    });

    if (!context) {
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (reduceMotion.matches) {
      context.clearRect(
        0,
        0,
        canvas.width,
        canvas.height,
      );
      return;
    }

    let width = 0;
    let height = 0;
    let dpr = 1;
    let animationFrame = 0;
    let previousTime = performance.now();
    let drops: RainDrop[] = [];
    let impacts: ScreenImpact[] = [];
    let nextImpactIn =
      1200 + Math.random() * 2400;

    const resize = () => {
      const rect =
        canvas.getBoundingClientRect();

      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(
        window.devicePixelRatio || 1,
        2,
      );

      canvas.width =
        Math.round(width * dpr);
      canvas.height =
        Math.round(height * dpr);

      context.setTransform(
        dpr,
        0,
        0,
        dpr,
        0,
        0,
      );

      const count = Math.round(
        Math.min(
          58,
          Math.max(
            28,
            (width * height) / 42000,
          ),
        ),
      );

      drops = Array.from(
        { length: count },
        () => createDrop(width, height),
      );

      impacts = [];
    };

    const resetDrop = (
      drop: RainDrop,
    ) => {
      drop.x =
        Math.random() *
          (width + 120) -
        60;

      drop.y =
        -drop.length -
        Math.random() * 220;

      drop.speed =
        180 +
        drop.depth * 360 +
        Math.random() * 70;

      drop.length =
        9 +
        drop.depth * 30 +
        Math.random() * 10;

      drop.width =
        0.55 +
        drop.depth * 0.85;

      drop.opacity =
        0.08 +
        drop.depth * 0.20;

      drop.drift =
        -(24 + drop.depth * 32);

      drop.phase =
        Math.random() * Math.PI * 2;
    };

    const drawImpact = (
      impact: ScreenImpact,
    ) => {
      const progress =
        Math.min(
          1,
          impact.age / impact.lifetime,
        );

      const fade =
        1 - progress;

      context.save();

      context.translate(
        impact.x,
        impact.y,
      );

      context.rotate(
        impact.rotation,
      );

      context.globalAlpha =
        impact.opacity * fade;

      context.filter =
        `blur(${0.35 + progress * 0.8}px)`;

      const glow =
        context.createRadialGradient(
          0,
          0,
          0,
          0,
          0,
          impact.radius * 2.8,
        );

      glow.addColorStop(
        0,
        "rgba(225, 239, 246, 0.34)",
      );

      glow.addColorStop(
        0.34,
        "rgba(207, 229, 238, 0.13)",
      );

      glow.addColorStop(
        1,
        "rgba(207, 229, 238, 0)",
      );

      context.fillStyle = glow;
      context.beginPath();
      context.arc(
        0,
        0,
        impact.radius * 2.8,
        0,
        Math.PI * 2,
      );
      context.fill();

      context.filter =
        `blur(${0.2 + progress * 0.5}px)`;

      context.strokeStyle =
        "rgba(221, 237, 244, 0.40)";

      context.lineWidth =
        0.55 + impact.radius * 0.09;

      for (
        let i = 0;
        i < impact.streaks;
        i += 1
      ) {
        const angle =
          (Math.PI * 2 * i) /
            impact.streaks +
          0.25;

        const inner =
          impact.radius *
          (0.72 + progress * 0.25);

        const outer =
          impact.radius *
          (1.55 + progress * 2.15);

        context.beginPath();
        context.moveTo(
          Math.cos(angle) * inner,
          Math.sin(angle) * inner,
        );
        context.lineTo(
          Math.cos(angle) * outer,
          Math.sin(angle) * outer,
        );
        context.stroke();
      }

      context.filter =
        `blur(${0.15 + progress * 0.35}px)`;

      context.fillStyle =
        "rgba(231, 242, 247, 0.32)";

      context.beginPath();
      context.ellipse(
        0,
        0,
        impact.radius *
          (0.42 + progress * 0.12),
        impact.radius *
          (0.72 + progress * 0.18),
        0,
        0,
        Math.PI * 2,
      );
      context.fill();

      context.restore();
    };

    const draw = (
      now: number,
    ) => {
      console.count("[RainLayer] FRAME");

      const delta = Math.min(
        (now - previousTime) / 1000,
        0.04,
      );

      previousTime = now;

      context.clearRect(
        0,
        0,
        width,
        height,
      );

      nextImpactIn -= delta * 1000;

      if (
        nextImpactIn <= 0 &&
        impacts.length < 3
      ) {
        impacts.push(
          createImpact(width, height),
        );

        nextImpactIn =
          1600 +
          Math.random() * 4200;
      }

      for (const drop of drops) {
        drop.y +=
          drop.speed * delta;

        drop.x +=
          drop.drift * delta;

        const shimmer =
          0.88 +
          Math.sin(
            now * 0.0014 +
              drop.phase,
          ) *
            0.12;

        if (
          drop.y >
            height + drop.length ||
          drop.x < -100
        ) {
          resetDrop(drop);
        }

        const endX =
          drop.x +
          drop.drift *
            (drop.length /
              drop.speed);

        const endY =
          drop.y +
          drop.length;

        context.beginPath();

        context.moveTo(
          drop.x,
          drop.y,
        );

        context.lineTo(
          endX,
          endY,
        );

        context.lineWidth =
          drop.width;

        context.strokeStyle =
          `rgba(215, 226, 234, ${
            drop.opacity * shimmer
          })`;

        context.stroke();
      }

      impacts = impacts.filter(
        (impact) => {
          impact.age +=
            delta * 1000;

          if (
            impact.age >=
            impact.lifetime
          ) {
            return false;
          }

          drawImpact(impact);
          return true;
        },
      );

      animationFrame =
        window.requestAnimationFrame(
          draw,
        );
    };

    resize();

    const observer =
      new ResizeObserver(resize);

    observer.observe(canvas);

    window.addEventListener(
      "resize",
      resize,
      { passive: true },
    );

    console.log("[RainLayer] RAF START");

    animationFrame =
      window.requestAnimationFrame(draw);

    return () => {
      console.log(
        "[RainLayer] UNMOUNT / CLEANUP",
      );

      window.cancelAnimationFrame(
        animationFrame,
      );

      observer.disconnect();

      window.removeEventListener(
        "resize",
        resize,
      );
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
