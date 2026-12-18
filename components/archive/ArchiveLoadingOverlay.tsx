"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useArchiveLifecycle, type ArchiveLifecycleStage } from "./room/ArchiveLifecycleStore";
import { vpTheme, vpGlobalStyles } from "@/components/shared/investigatorTheme";

interface ArchiveLoadingOverlayProps {
  onTransitionComplete?: () => void;
}

const STAGE_LABEL: Record<ArchiveLifecycleStage, string> = {
  "loading-assets": "RETRIEVING CARREL 7-B HOLDINGS",
  "initializing-renderer": "WARMING TERMINAL PHOSPHOR",
  "warming-shaders": "RECONCILING PROVENANCE LEDGER",
  "initializing-postprocessing": "BALANCING CARREL LAMP OPTICS",
  "validating-final-frame": "VERIFYING CUSTODY INDEX",
  ready: "CARREL 7-B · UNLOCKED",
  error: "HOLDING RETRIEVAL INTERRUPTED",
};

const STAGE_SUBNOTE: Record<ArchiveLifecycleStage, string> = {
  "loading-assets": "Pulling physical case folders, regional survey plates, and unindexed field notes.",
  "initializing-renderer": "Bringing Carrel 7-B workstation telemetry and archival print queues online.",
  "warming-shaders": "Cross-checking field observations against Meridian Trust custody records.",
  "initializing-postprocessing": "Settling low-light tungsten exposure across the repository desk and wall map.",
  "validating-final-frame": "Confirming file continuity before releasing the carrel door.",
  ready: "Carrel 7-B is open. All current holdings are on the desk.",
  error: "Repository access was interrupted before the carrel could be prepared.",
};

/**
 * Builds a chamfered, flat-band machined ring (far more realistic than a round torus tube).
 */
function createMachinedBandGeometry(
  innerR: number,
  outerR: number,
  depth: number,
  bevel: number,
  segments = 96,
): THREE.LatheGeometry {
  const halfD = depth * 0.5;
  const pts = [
    new THREE.Vector2(innerR, -halfD + bevel),
    new THREE.Vector2(innerR + bevel, -halfD),
    new THREE.Vector2(outerR - bevel, -halfD),
    new THREE.Vector2(outerR, -halfD + bevel),
    new THREE.Vector2(outerR, halfD - bevel),
    new THREE.Vector2(outerR - bevel, halfD),
    new THREE.Vector2(innerR + bevel, halfD),
    new THREE.Vector2(innerR, halfD - bevel),
    new THREE.Vector2(innerR, -halfD + bevel),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a lightweight procedural PMREM environment matching the Archive corridor:
 * warm tungsten doorway lamp on the upper-left, deep cool-slate hallway on the right.
 */
function createCorridorEnvMap(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090b0f);

  // Warm tungsten doorway light panel (upper-left)
  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.35, 1.15), side: THREE.DoubleSide }),
  );
  warmPanel.position.set(-5.5, 2.2, 3.0);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  // Secondary warm bounce strip (lower-left floor reflection)
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 2.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.9, 0.42), side: THREE.DoubleSide }),
  );
  floorBounce.position.set(-2.5, -4.5, 2.0);
  floorBounce.lookAt(0, 0, 0);
  envScene.add(floorBounce);

  // Cool slate corridor window glint (far right)
  const coolRim = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 7),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.78, 1.05), side: THREE.DoubleSide }),
  );
  coolRim.position.set(6.0, 1.0, -2.5);
  coolRim.lookAt(0, 0, 0);
  envScene.add(coolRim);

  // Overhead dim ceiling strip
  const topStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 1.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.75, 0.6), side: THREE.DoubleSide }),
  );
  topStrip.position.set(0, 6.0, 1.0);
  topStrip.lookAt(0, 0, 0);
  envScene.add(topStrip);

  const envRT = pmrem.fromScene(envScene, 0.04);

  // Dispose temporary env scene resources
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();

  return envRT;
}

/**
 * Compact, self-disposing 3D machined brass & smoked-glass meridian astrolabe.
 * Uses a procedural PMREM environment map for authentic metallic reflections,
 * chamfered flat-band geometry, and physical trunnion pivot axles.
 */
function ArchiveGyroscope3D({
  progress,
  isReady,
  isError,
  reduceMotion,
}: {
  progress: number;
  isReady: boolean;
  isError: boolean;
  reduceMotion: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(progress);
  const readyRef = useRef(isReady);
  const errorRef = useRef(isError);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    readyRef.current = isReady;
  }, [isReady]);

  useEffect(() => {
    errorRef.current = isError;
  }, [isError]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = container.clientWidth || 240;
    const height = container.clientHeight || 240;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 20);
    camera.position.set(0, 0, 6.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const envRT = createCorridorEnvMap(renderer);
    scene.environment = envRT.texture;

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Directional key + rim to sharpen chamfer highlights
    const keyLight = new THREE.DirectionalLight(0xffcf87, 2.2);
    keyLight.position.set(-4.0, 3.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6c8aa8, 1.1);
    rimLight.position.set(4.5, -2.0, -2.5);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xf2b552, 1.8, 3.8);
    coreLight.position.set(0, 0, 0.15);
    scene.add(coreLight);

    // Authentic PBR materials (driven by scene.environment IBL)
    const gunmetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1e23,
        metalness: 0.92,
        roughness: 0.34,
        envMapIntensity: 1.2,
      }),
    );

    const agedBrassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc89a48,
        metalness: 0.94,
        roughness: 0.24,
        envMapIntensity: 1.35,
      }),
    );

    const brightBrassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8cc8e,
        metalness: 0.95,
        roughness: 0.16,
        envMapIntensity: 1.45,
      }),
    );

    const progressMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4cc78,
        emissive: 0xc98c2e,
        emissiveIntensity: 0.85,
        metalness: 0.8,
        roughness: 0.18,
      }),
    );

    const smokedGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1a1e24,
        metalness: 0.05,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
        transparent: true,
        opacity: 0.42,
        envMapIntensity: 1.6,
      }),
    );

    const filamentMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffdf99,
      }),
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Outer Machined Gunmetal Housing + Knurled Brass Vernier Ticks
    const outerGroup = new THREE.Group();
    root.add(outerGroup);

    const outerBand = new THREE.Mesh(
      trackGeo(createMachinedBandGeometry(1.26, 1.38, 0.11, 0.016, 96)),
      gunmetalMat,
    );
    outerGroup.add(outerBand);

    // Recessed inner brass collar inside outer housing
    const innerCollar = new THREE.Mesh(
      trackGeo(createMachinedBandGeometry(1.22, 1.265, 0.075, 0.008, 96)),
      agedBrassMat,
    );
    outerGroup.add(innerCollar);

    // 48 machined degree ticks + 4 cardinal mounting lugs
    const tickMajorGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.095, 0.032));
    const tickMinorGeo = trackGeo(new THREE.BoxGeometry(0.009, 0.052, 0.022));
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const major = i % 4 === 0;
      const tick = new THREE.Mesh(major ? tickMajorGeo : tickMinorGeo, major ? brightBrassMat : agedBrassMat);
      const r = 1.43;
      tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      tick.rotation.z = a - Math.PI / 2;
      outerGroup.add(tick);
    }

    // 2. 3D Illuminated Brass Progress Arc (seated cleanly on front face of outer bezel)
    let progressMesh: THREE.Mesh | null = null;
    let lastArcProgress = -1;
    const updateProgressArc = (p: number) => {
      const clamped = Math.max(0.02, Math.min(1, p));
      if (Math.abs(clamped - lastArcProgress) < 0.004) return;
      lastArcProgress = clamped;

      if (progressMesh) {
        root.remove(progressMesh);
        progressMesh.geometry.dispose();
      }
      const arcGeo = new THREE.TorusGeometry(
        1.32,
        0.022,
        14,
        Math.max(12, Math.round(80 * clamped)),
        clamped * Math.PI * 2,
      );
      progressMesh = new THREE.Mesh(arcGeo, progressMat);
      progressMesh.position.z = 0.056;
      progressMesh.rotation.z = Math.PI / 2;
      progressMesh.scale.x = -1;
      root.add(progressMesh);
    };
    updateProgressArc(progressRef.current);

    // 3. Middle Brushed-Brass Gimbal with Physical Trunnion Axles
    const gimbalGroup = new THREE.Group();
    root.add(gimbalGroup);

    const gimbalBand = new THREE.Mesh(
      trackGeo(createMachinedBandGeometry(0.95, 1.07, 0.095, 0.015, 88)),
      agedBrassMat,
    );
    gimbalGroup.add(gimbalBand);

    // Top & bottom trunnion pins physically bridging outer ring -> middle gimbal
    const trunnionGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.22, 16));
    const capGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.035, 16));
    for (const sign of [-1, 1]) {
      const pin = new THREE.Mesh(trunnionGeo, brightBrassMat);
      pin.position.set(0, sign * 1.13, 0);
      gimbalGroup.add(pin);

      const cap = new THREE.Mesh(capGeo, gunmetalMat);
      cap.position.set(0, sign * 1.08, 0);
      gimbalGroup.add(cap);
    }

    // 4. Inner Champagne-Brass Reticle Ring + Crosshair Needles (mounted inside middle gimbal)
    const innerGroup = new THREE.Group();
    gimbalGroup.add(innerGroup);

    const innerBand = new THREE.Mesh(
      trackGeo(createMachinedBandGeometry(0.64, 0.72, 0.065, 0.01, 72)),
      brightBrassMat,
    );
    innerGroup.add(innerBand);

    // Horizontal pivot axles bridging middle gimbal -> inner reticle
    const innerAxleGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 12));
    innerAxleGeo.rotateZ(Math.PI / 2);
    for (const sign of [-1, 1]) {
      const axle = new THREE.Mesh(innerAxleGeo, agedBrassMat);
      axle.position.set(sign * 0.83, 0, 0);
      innerGroup.add(axle);
    }

    const needleGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.012, 0.018));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const needle = new THREE.Mesh(needleGeo, brightBrassMat);
      needle.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0);
      needle.rotation.z = a;
      innerGroup.add(needle);
    }

    // 5. Smoked-Glass Optical Lens Bezel + Warm Tungsten Filament Core
    const lensBezel = new THREE.Mesh(
      trackGeo(createMachinedBandGeometry(0.28, 0.34, 0.06, 0.01, 48)),
      gunmetalMat,
    );
    innerGroup.add(lensBezel);

    const lens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.29, 32, 32)), smokedGlassMat);
    lens.scale.set(1, 1, 0.42);
    innerGroup.add(lens);

    const filament = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 20, 20)), filamentMat);
    innerGroup.add(filament);

    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothProgress = progressRef.current;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const targetP = Math.max(0, Math.min(1, progressRef.current));
      smoothProgress += (targetP - smoothProgress) * (1 - Math.exp(-dt * 6));
      updateProgressArc(smoothProgress);

      // Physically damp gimbal tilt toward optical lock as progress approaches 100%
      const lockFactor = readyRef.current ? 1 : smoothProgress * 0.76;
      const tiltScale = Math.max(0.04, 1 - lockFactor);

      if (!reduceMotion) {
        outerGroup.rotation.z = -elapsed * 0.12;
        gimbalGroup.rotation.y = Math.sin(elapsed * 0.75) * 0.62 * tiltScale + elapsed * 0.25 * tiltScale;
        gimbalGroup.rotation.x = Math.cos(elapsed * 0.55) * 0.32 * tiltScale;
        innerGroup.rotation.x = Math.sin(elapsed * 1.1) * 0.58 * tiltScale;
        innerGroup.rotation.z = elapsed * 0.22;
      }

      if (errorRef.current) {
        filamentMat.color.setHex(0xd47a5e);
        progressMat.color.setHex(0xd47a5e);
        progressMat.emissive.setHex(0x8c3b27);
        coreLight.color.setHex(0xd47a5e);
      } else {
        const pulse = readyRef.current ? 1.45 : 0.9 + Math.sin(elapsed * 3.0) * 0.14;
        coreLight.intensity = 1.6 * pulse;
        filament.scale.setScalar(readyRef.current ? 1.28 : 0.96 + Math.sin(elapsed * 3.0) * 0.07);
      }

      renderer.render(scene, camera);
      if (!reduceMotion) {
        animId = requestAnimationFrame(renderFrame);
      }
    };

    if (reduceMotion) {
      gimbalGroup.rotation.set(0.24, 0.38, 0);
      innerGroup.rotation.set(-0.28, 0, 0);
      renderer.render(scene, camera);
    } else {
      animId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(animId);
      if (progressMesh) {
        progressMesh.geometry.dispose();
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reduceMotion]);

  return <div ref={hostRef} className="archive-gyro-canvas" aria-hidden="true" />;
}

/**
 * Whisper-subtle warm dust motes drifting through the lit doorway beam on the left.
 */
function ArchiveDustLayer({ reduceMotion }: { reduceMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reduceMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const motes = Array.from({ length: 36 }).map(() => ({
      x: Math.random() * 0.52,
      y: 0.14 + Math.random() * 0.78,
      r: 0.6 + Math.random() * 1.4,
      vx: 0.002 + Math.random() * 0.005,
      vy: -0.004 - Math.random() * 0.008,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.24,
    }));

    let animId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.x += (m.vx + Math.sin(now * 0.0005 + m.phase) * 0.002) * dt;
        m.y += m.vy * dt;
        if (m.y < 0.08) {
          m.y = 0.92;
          m.x = Math.random() * 0.48;
        }
        if (m.x > 0.58) m.x = 0.04;

        const twinkle = 0.65 + 0.35 * Math.sin(now * 0.0018 + m.phase);
        const edgeFade = Math.max(0, 1 - m.x / 0.56);
        ctx.fillStyle = `rgba(242, 206, 140, ${(m.alpha * twinkle * edgeFade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [reduceMotion]);

  return <canvas ref={canvasRef} className="archive-dust" aria-hidden="true" />;
}

export default function ArchiveLoadingOverlay({ onTransitionComplete }: ArchiveLoadingOverlayProps) {
  const { stage, progress, message, errorDetail } = useArchiveLifecycle();
  const [visible, setVisible] = useState(true);
  const [opacity, setOpacity] = useState(1);
  const [reduceMotion, setReduceMotion] = useState(false);
  const hasStartedFadeRef = useRef(false);

  const isReady = stage === "ready";
  const isError = stage === "error";

  if (isReady) {
    hasStartedFadeRef.current = true;
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handler);
      return () => mediaQuery.removeEventListener("change", handler);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handler);
      return () => mediaQuery.removeListener(handler);
    }
  }, []);

  useEffect(() => {
    if (!hasStartedFadeRef.current && !isReady) return;

    const fadeTimer = setTimeout(() => {
      setOpacity(0);
    }, 120);

    const removeTimer = setTimeout(() => {
      setVisible(false);
      onTransitionComplete?.();
    }, 560);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, [isReady, onTransitionComplete]);

  if (!visible) return null;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const displayProgress = Math.round(clampedProgress * 100);
  const statusLabel = isError ? STAGE_LABEL.error : isReady ? STAGE_LABEL.ready : STAGE_LABEL[stage];
  const stageCopy = isError
    ? `Access withheld · ${message}`
    : STAGE_SUBNOTE[stage] ?? STAGE_SUBNOTE["loading-assets"];

  return (
    <>
      <style>{vpGlobalStyles}</style>
      <div
        className="vp-root archive-loading"
        aria-label="Archive Loading Screen"
        role="status"
        aria-live="polite"
        style={{
          opacity,
          transition: reduceMotion
            ? "opacity 200ms ease"
            : "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          pointerEvents: hasStartedFadeRef.current || isReady ? "none" : "all",
        }}
      >
        {/* Preserved Archive corridor background photograph with subtle atmospheric drift */}
        <div className="archive-bg" aria-hidden="true" />

        {/* Warm tungsten dust motes drifting out of the lit Archive doorway */}
        <ArchiveDustLayer reduceMotion={reduceMotion} />

        {/* Feathered directional graphite vignette + subtle warm doorway spill */}
        <div className="archive-vignette" aria-hidden="true" />

        {/* Subtle archival plate registration header */}
        <div className="archive-plate-header" aria-hidden="true">
          <span>FOLIO 07-B</span>
          <span className="archive-plate-rule" />
          <span>MERIDIAN TRUST CUSTODY</span>
        </div>

        <div className="archive-content">
          {/* Illuminated Archival Editorial Lockup */}
          <div className="archive-copy">
            <div className="archive-doorway-glow" aria-hidden="true" />

            <div className="archive-micro">
              <span className="archive-micro-dot" aria-hidden="true" />
              <span>MERIDIAN TRUST</span>
              <span className="archive-micro-slash">/</span>
              <span>ARCHIVAL REPOSITORY</span>
            </div>

            <h1 className="archive-title-lockup">
              <span className="archive-title-prefix">The</span>
              <span className="archive-title-main" data-text="Archive">
                Archive
              </span>
            </h1>

            {/* Live Progress-Driven Brass Hairline with Luminous Tip */}
            <div className="archive-progress-track" aria-hidden="true">
              <div
                className="archive-progress-fill"
                style={{
                  transform: `scaleX(${Math.max(0.06, clampedProgress)})`,
                }}
              />
            </div>

            <div className="archive-sub">
              <span>CARREL 7-B</span>
              <span className="archive-sub-sep" aria-hidden="true">·</span>
              <span>PROVENANCE &amp; FIELD HOLDINGS</span>
            </div>

            <p className="archive-copy-line">{stageCopy}</p>

            {errorDetail && (
              <div className="archive-error-detail" role="note">
                {errorDetail}
              </div>
            )}
          </div>

          {/* 3D Machined Brass & Smoked-Glass Meridian Astrolabe */}
          <div className="archive-indicator">
            <ArchiveGyroscope3D
              progress={clampedProgress}
              isReady={isReady}
              isError={isError}
              reduceMotion={reduceMotion}
            />

            <div className="archive-status">
              <div className="archive-status-label">{statusLabel}</div>
              {!isError && !isReady && (
                <div className="archive-status-pct">{String(displayProgress).padStart(2, "0")}%</div>
              )}
            </div>
          </div>
        </div>

        <style jsx>{`
          .archive-loading {
            position: fixed;
            inset: 0;
            overflow: hidden;
            z-index: 100000;
            background-color: #040506;
            font-family: ${vpTheme.font.ui};
            color: ${vpTheme.color.text};
          }

          .archive-bg {
            position: absolute;
            inset: -2.5%;
            z-index: 0;
            background-image: url("/images/archive/archiveloading.png");
            background-size: cover;
            background-position: center center;
            background-repeat: no-repeat;
            filter: brightness(0.9) contrast(1.05) saturate(0.92);
            transform-origin: 42% 52%;
            animation: archiveKenBurns 14s cubic-bezier(0.22, 0.61, 0.36, 1) both;
            will-change: transform;
          }

          .archive-dust {
            position: absolute;
            inset: 0;
            z-index: 1;
            width: 100%;
            height: 100%;
            pointer-events: none;
          }

          .archive-vignette {
            position: absolute;
            inset: 0;
            z-index: 2;
            pointer-events: none;
            background:
              radial-gradient(
                ellipse 88% 82% at 36% 44%,
                rgba(5, 6, 7, 0) 0%,
                rgba(5, 6, 7, 0.08) 46%,
                rgba(4, 5, 6, 0.56) 78%,
                rgba(3, 4, 5, 0.9) 100%
              ),
              linear-gradient(
                90deg,
                rgba(4, 5, 6, 0.7) 0%,
                rgba(4, 5, 6, 0.18) 44%,
                rgba(4, 5, 6, 0.02) 70%
              ),
              linear-gradient(0deg, rgba(4, 5, 6, 0.64) 0%, rgba(4, 5, 6, 0) 44%);
          }

          .archive-plate-header {
            position: absolute;
            top: clamp(24px, 3.8vh, 42px);
            left: clamp(32px, 6vw, 96px);
            z-index: 3;
            display: inline-flex;
            align-items: center;
            gap: 14px;
            font-family: ${vpTheme.font.mono};
            font-size: 9px;
            letter-spacing: 0.3em;
            color: rgba(218, 206, 184, 0.42);
            pointer-events: none;
            animation: archiveCopyIn 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both;
          }

          .archive-plate-rule {
            width: 44px;
            height: 1px;
            background: rgba(201, 154, 69, 0.35);
          }

          .archive-content {
            position: absolute;
            inset: 0;
            z-index: 3;
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 40px;
            padding: clamp(32px, 6vw, 96px);
            padding-bottom: clamp(44px, 8vh, 98px);
            pointer-events: none;
          }

          .archive-copy {
            position: relative;
            max-width: min(740px, 60vw);
            padding-left: 26px;
            border-left: 1px solid rgba(201, 154, 69, 0.38);
            text-align: left;
            animation: archiveCopyIn 1.3s cubic-bezier(0.22, 1, 0.36, 1) both;
            will-change: transform, opacity;
          }

          /* Subtle warm tungsten spill tying the typography to the lit doorway */
          .archive-doorway-glow {
            position: absolute;
            left: -40px;
            top: -30px;
            width: 420px;
            height: 240px;
            pointer-events: none;
            background: radial-gradient(
              ellipse 70% 65% at 24% 48%,
              rgba(232, 176, 88, 0.14) 0%,
              rgba(201, 154, 69, 0.04) 48%,
              transparent 78%
            );
            z-index: -1;
          }

          .archive-micro {
            display: inline-flex;
            align-items: center;
            gap: 9px;
            font-family: ${vpTheme.font.mono};
            font-size: 9.5px;
            letter-spacing: 0.32em;
            text-transform: uppercase;
            color: rgba(226, 182, 102, 0.92);
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.92);
            margin-bottom: clamp(14px, 2vh, 22px);
          }

          .archive-micro-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: ${vpTheme.color.amberBright};
            box-shadow: 0 0 10px rgba(223, 180, 98, 0.85);
          }

          .archive-micro-slash {
            color: rgba(232, 226, 213, 0.32);
          }

          .archive-title-lockup {
            margin: 0;
            display: flex;
            align-items: baseline;
            gap: clamp(14px, 1.8vw, 24px);
            font-family: ${vpTheme.font.editorial};
            font-weight: 300;
            line-height: 0.86;
          }

          .archive-title-prefix {
            font-style: italic;
            font-size: clamp(34px, 4.4vw, 66px);
            letter-spacing: 0.08em;
            color: rgba(236, 206, 154, 0.88);
            text-shadow:
              0 2px 10px rgba(0, 0, 0, 0.92),
              0 0 28px rgba(201, 154, 69, 0.28);
            animation: archiveOpticalPull 1.6s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
          }

          /* Directional metallic-ivory gradient lit from the upper-left doorway */
          .archive-title-main {
            position: relative;
            display: inline-block;
            font-size: clamp(66px, 9.4vw, 142px);
            letter-spacing: 0.035em;
            background: linear-gradient(
              118deg,
              #fff9eb 0%,
              #f4ead2 34%,
              #d8cbb2 68%,
              #a99d86 100%
            );
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            filter:
              drop-shadow(0 2px 8px rgba(0, 0, 0, 0.94))
              drop-shadow(0 18px 40px rgba(0, 0, 0, 0.78));
            animation: archiveOpticalPull 1.8s cubic-bezier(0.16, 1, 0.3, 1) 0.2s both;
          }

          /* Warm tungsten doorway light-sweep across "Archive" */
          .archive-title-main::after {
            content: attr(data-text);
            position: absolute;
            inset: 0;
            pointer-events: none;
            background: linear-gradient(
              108deg,
              transparent 28%,
              rgba(255, 224, 158, 0.88) 48%,
              rgba(255, 248, 228, 0.98) 52%,
              transparent 70%
            );
            background-size: 240% 100%;
            background-position: 140% 0;
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            opacity: 0;
            animation: archiveDoorwaySweep 3.4s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both;
          }

          .archive-progress-track {
            position: relative;
            width: min(360px, 62vw);
            height: 1px;
            margin: 22px 0 16px 0;
            background: rgba(232, 226, 213, 0.14);
            overflow: hidden;
          }

          .archive-progress-fill {
            width: 100%;
            height: 100%;
            transform-origin: left center;
            background: linear-gradient(
              90deg,
              rgba(201, 154, 69, 0.45) 0%,
              rgba(232, 188, 104, 0.95) 85%,
              #fff5dc 100%
            );
            box-shadow: 0 0 12px rgba(223, 180, 98, 0.72);
            transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
          }

          .archive-sub {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            font-family: ${vpTheme.font.mono};
            font-size: 10px;
            letter-spacing: 0.28em;
            text-transform: uppercase;
            color: rgba(222, 212, 194, 0.78);
          }

          .archive-sub-sep {
            color: ${vpTheme.color.amber};
          }

          .archive-copy-line {
            margin: 12px 0 0 0;
            font-size: 13.5px;
            font-weight: 300;
            line-height: 1.72;
            letter-spacing: 0.02em;
            color: rgba(234, 228, 215, 0.74);
            max-width: 470px;
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.88);
          }

          .archive-error-detail {
            margin-top: 18px;
            padding: 12px 16px;
            border-radius: 10px;
            background: rgba(10, 12, 14, 0.66);
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
            font-family: ${vpTheme.font.mono};
            font-size: 10px;
            line-height: 1.6;
            color: rgba(210, 202, 188, 0.78);
            max-width: 520px;
            word-break: break-word;
          }

          .archive-indicator {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
            flex: 0 0 auto;
            animation: archiveIndicatorIn 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both;
            will-change: transform, opacity;
          }

          .archive-gyro-canvas {
            width: clamp(204px, 19vw, 252px);
            height: clamp(204px, 19vw, 252px);
            filter: drop-shadow(0 14px 32px rgba(0, 0, 0, 0.65));
          }

          .archive-status {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
            text-align: center;
            font-family: ${vpTheme.font.mono};
            text-transform: uppercase;
          }

          .archive-status-label {
            font-size: 9px;
            letter-spacing: 0.26em;
            color: rgba(234, 228, 215, 0.78);
            text-shadow: 0 2px 10px rgba(0, 0, 0, 0.9);
          }

          .archive-status-pct {
            font-size: 12px;
            letter-spacing: 0.22em;
            font-variant-numeric: tabular-nums;
            color: ${vpTheme.color.amberBright};
          }

          @keyframes archiveKenBurns {
            from { transform: scale(1); }
            to { transform: scale(1.032); }
          }

          @keyframes archiveCopyIn {
            from { opacity: 0; transform: translateY(14px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @keyframes archiveOpticalPull {
            0% {
              opacity: 0;
              filter: blur(8px) drop-shadow(0 2px 8px rgba(0, 0, 0, 0.94));
              transform: translateY(10px) scale(1.02);
            }
            65% {
              opacity: 0.94;
              filter: blur(1px) drop-shadow(0 2px 8px rgba(0, 0, 0, 0.94));
            }
            100% {
              opacity: 1;
              filter: blur(0) drop-shadow(0 2px 8px rgba(0, 0, 0, 0.94)) drop-shadow(0 18px 40px rgba(0, 0, 0, 0.78));
              transform: translateY(0) scale(1);
            }
          }

          @keyframes archiveDoorwaySweep {
            0% {
              background-position: 140% 0;
              opacity: 0;
            }
            18% {
              opacity: 0.94;
            }
            75% {
              opacity: 0.75;
            }
            100% {
              background-position: -60% 0;
              opacity: 0;
            }
          }

          @keyframes archiveIndicatorIn {
            from { opacity: 0; transform: translateY(10px) scale(0.96); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }

          @media (max-width: 820px) {
            .archive-plate-header {
              display: none;
            }
            .archive-content {
              flex-direction: column;
              align-items: flex-start;
              justify-content: flex-end;
              gap: 24px;
              padding: 28px 24px 40px;
            }
            .archive-copy {
              max-width: 100%;
              padding-left: 16px;
            }
            .archive-title-prefix {
              font-size: clamp(28px, 7vw, 46px);
            }
            .archive-title-main {
              font-size: clamp(54px, 14vw, 88px);
            }
            .archive-indicator {
              align-items: flex-start;
            }
            .archive-gyro-canvas {
              width: 164px;
              height: 164px;
            }
            .archive-status {
              align-items: flex-start;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .archive-bg { animation: none; }
            .archive-plate-header,
            .archive-copy,
            .archive-indicator,
            .archive-title-prefix,
            .archive-title-main,
            .archive-title-main::after {
              animation: none !important;
              opacity: 1;
              filter: none;
              transform: none;
            }
            .archive-title-main::after {
              display: none;
            }
          }
        `}</style>
      </div>
    </>
  );
}