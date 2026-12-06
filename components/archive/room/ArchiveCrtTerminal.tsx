"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createArchiveCrtSurface } from "./ArchiveCrtSurface";
import { archiveTerminalPose, type ArchiveTerminalFocus } from "./ArchiveInteractionMotion";
import { CrtScreenFrame, type CrtQuadHandle } from "@/components/shared/crt/CrtScreenFrame";
import { playCrtCue, setCrtHum } from "@/components/shared/crt/crtAudio";
import { CarrelWorkstation } from "../terminals/CarrelWorkstation";
import { ArisTerminal } from "../terminals/ArisTerminal";
import {
  archiveTerminalForInteractable,
  type ArchiveTerminalDefinition,
} from "@/lib/archive/terminals/archiveTerminals";
import { projectCornerToCss, quadBounds, quadTransform } from "@/lib/crt/screenProjection";
import { inputManager } from "@/lib/input/InputManager";
import { useExpeditionStore } from "@/lib/expedition/store";
import type { ExpeditionRecord } from "@/lib/expedition/types";

/**
 * One physical CRT in the Archive.
 *
 * The casing is the shipped GLB; the glass carries a static standby plate drawn
 * once into a canvas texture. When the investigator engages the machine the DOM
 * display is mounted, its four glass corners are projected each frame and the
 * content is mapped onto them with a projective transform, so the application
 * lives *inside* the monitor rather than in a page over the game.
 *
 * Identity arrives with the interaction id: this component never owns the
 * workstation, it owns the machine this casing is. Two terminals cannot be
 * engaged at once, and closing one never touches another.
 */

/** Only one machine may hold the screen at a time across the whole Archive. */
let engagedTerminalId: string | null = null;

/** Inset from the bounding box so content sits inside the visible glass curve. */
const GLASS_INSET = 0.958;
const STANDBY_LEVEL = 0.36;

export default function ArchiveCrtTerminal({
  object,
  interactableId = "archive-terminal",
}: {
  object: THREE.Object3D;
  interactableId?: string;
}) {
  const terminal = archiveTerminalForInteractable(interactableId);
  if (!terminal) {
    console.warn(`ArchiveCrtTerminal: no terminal is registered for "${interactableId}"`);
    return null;
  }
  return <TerminalGlass object={object} terminal={terminal} />;
}

function TerminalGlass({ object, terminal }: { object: THREE.Object3D; terminal: ArchiveTerminalDefinition }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const size = useThree((state) => state.size);
  const surface = useMemo(() => createArchiveCrtSurface(object), [object]);
  const spillTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.copy(surface.center);
    target.position.z += 1;
    return target;
  }, [surface]);

  /** drei's <Html> mounts the screen into a DOM container inside <body>. */
  const portalTarget = useMemo(() => ({ current: document.body }), []);

  const spill = useRef<THREE.SpotLight>(null);
  const frame = useRef<CrtQuadHandle>(null);
  const [engaged, setEngaged] = useState(false);
  const engagedRef = useRef(false);
  const exitingRef = useRef(false);
  const engageAmount = useRef(0);
  const pendingRecord = useRef<ExpeditionRecord | null>(null);

  /* Local-space corners of the glass display, top-left first. */
  const corners = useMemo(() => {
    const halfWidth = surface.width * 0.5 * GLASS_INSET;
    const halfHeight = surface.height * 0.5 * GLASS_INSET;
    const z = surface.geometry.boundingBox?.max.z ?? surface.center.z;
    const { x, y } = surface.center;
    return [
      [x - halfWidth, y + halfHeight, z],
      [x + halfWidth, y + halfHeight, z],
      [x + halfWidth, y - halfHeight, z],
      [x - halfWidth, y - halfHeight, z],
    ] as const;
  }, [surface]);

  /* Standby plate: static, redrawn only when the register changes. */
  const canvas = useMemo(() => {
    const plate = document.createElement("canvas");
    plate.width = 1024;
    plate.height = 768;
    return plate;
  }, []);
  const texture = useMemo(() => {
    const next = new THREE.CanvasTexture(canvas);
    next.colorSpace = THREE.SRGBColorSpace;
    next.minFilter = THREE.LinearMipmapLinearFilter;
    next.magFilter = THREE.LinearFilter;
    return next;
  }, [canvas]);
  const expeditionCount = useExpeditionStore((state) => state.records.length);

  useEffect(() => {
    drawStandbyPlate(canvas, terminal, expeditionCount);
    texture.needsUpdate = true;
  }, [canvas, texture, terminal, expeditionCount]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uDisplay: { value: texture }, uLevel: { value: 0 } },
        vertexShader: `varying vec2 vCrtUv;void main(){vCrtUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `uniform sampler2D uDisplay;uniform float uLevel;varying vec2 vCrtUv;
          void main(){
            if(uLevel<.002)discard;
            vec2 p=vCrtUv-.5;
            vec3 phosphor=texture2D(uDisplay,clamp(vCrtUv,.001,.999)).rgb;
            float scanFilter=1.0-smoothstep(.25,.8,fwidth(vCrtUv.y)*720.0);
            float scan=1.0-.06*scanFilter*(.5+.5*cos(vCrtUv.y*4523.893));
            float falloff=1.0-.25*dot(p*1.4,p*1.4);
            gl_FragColor=vec4(phosphor*1.45*scan*falloff*uLevel,1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [texture],
  );

  /* ── Engagement ───────────────────────────────────────────────────── */

  const engage = useCallback(() => {
    if (engagedRef.current || engagedTerminalId) return;
    const parent = object.parent;
    if (!parent) return;
    parent.updateWorldMatrix(true, false);

    const center = surface.center.clone().applyMatrix4(parent.matrixWorld);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(parent.matrixWorld);
    const scale = parent.getWorldScale(new THREE.Vector3());
    const focus: ArchiveTerminalFocus = {
      center: center.toArray(),
      normal: normal.toArray(),
      width: surface.width * Math.abs(scale.x),
      height: surface.height * Math.abs(scale.y),
    };
    const distance = archiveTerminalPose(camera, focus).position.distanceTo(center);

    engagedTerminalId = terminal.id;
    engagedRef.current = true;
    exitingRef.current = false;
    setEngaged(true);
    inputManager.clearAllInput();
    inputManager.setContext("TERMINAL");
    document.exitPointerLock?.();
    playCrtCue("power-on");
    setCrtHum(terminal.id, 1);
    window.dispatchEvent(new CustomEvent("archive:inspection-start", { detail: { distance } }));
    window.dispatchEvent(new CustomEvent("archive:terminal-focus", { detail: focus }));
  }, [camera, object, surface, terminal.id]);

  const exit = useCallback(() => {
    if (!engagedRef.current || exitingRef.current) return;
    exitingRef.current = true;
    playCrtCue("power-off");
    setCrtHum(terminal.id, 0);
    // The room owner brings the camera back and announces `terminal-closed`.
    window.dispatchEvent(new CustomEvent("archive:terminal-exit"));
  }, [terminal.id]);

  /* Close the machine and continue into the shared expedition document. */
  const openExpeditionRecord = useCallback(
    (record: ExpeditionRecord) => {
      pendingRecord.current = record;
      exit();
    },
    [exit],
  );

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ terminalId?: string } | undefined>).detail;
      if (detail?.terminalId !== terminal.id) return;
      engage();
    };
    const onClosed = () => {
      if (!engagedRef.current) return;
      engagedRef.current = false;
      exitingRef.current = false;
      setEngaged(false);
      if (engagedTerminalId === terminal.id) engagedTerminalId = null;
      setCrtHum(terminal.id, 0);
      if (inputManager.getContext() === "TERMINAL") {
        inputManager.clearAllInput();
        inputManager.setContext("AWAITING_POINTER_LOCK");
      }
      const record = pendingRecord.current;
      pendingRecord.current = null;
      if (record) {
        // The camera has returned and the room owns input again; hand the
        // record to the shared dossier with a clean context.
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent("vp:open-expedition-record", { detail: record }));
        }, 90);
      }
    };
    window.addEventListener("archive:terminal-open", onOpen);
    window.addEventListener("archive:terminal-closed", onClosed);
    return () => {
      window.removeEventListener("archive:terminal-open", onOpen);
      window.removeEventListener("archive:terminal-closed", onClosed);
    };
  }, [engage, terminal.id]);

  useEffect(
    () => () => {
      // Leaving the room while a machine is open must not strand the shared
      // input context: a TERMINAL context owned by an unmounted terminal would
      // leave every control dead with no interface left to close.
      if (engagedTerminalId === terminal.id) engagedTerminalId = null;
      engagedRef.current = false;
      exitingRef.current = false;
      setCrtHum(terminal.id, 0);
      if (inputManager.getContext() === "TERMINAL") {
        inputManager.clearAllInput();
        inputManager.setContext("AWAITING_POINTER_LOCK");
      }
    },
    [terminal.id],
  );

  /* Renderer ownership: the plate, its texture and its glass quads are ours. */
  useEffect(
    () => () => {
      material.dispose();
      texture.dispose();
      surface.geometry.dispose();
    },
    [material, texture, surface],
  );

  /* ── Per-frame: standby power and glass projection ────────────────── */

  const scratch = useMemo(
    () => ({
      world: new THREE.Vector3(),
      view: new THREE.Vector3(),
      css: [
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ] as [number, number][],
    }),
    [],
  );

  useFrame((_, delta) => {
    const step = Math.max(0, Math.min(delta, 0.05));
    engageAmount.current = THREE.MathUtils.damp(engageAmount.current, engagedRef.current ? 1 : 0, 6.5, step);
    const amount = engageAmount.current;
    material.uniforms.uLevel.value = STANDBY_LEVEL * (1 - amount);
    if (spill.current) spill.current.intensity = 0.014 * (1 - amount) + 0.05 * amount;

    const handle = frame.current;
    if (!handle) return;
    if (!engagedRef.current) {
      handle.setQuad(null, 0, 0);
      return;
    }

    const parent = object.parent;
    if (!parent) {
      handle.setQuad(null, 0, 0);
      return;
    }
    parent.updateWorldMatrix(true, false);
    const viewport = size.width > 0 && size.height > 0 ? size : { width: window.innerWidth, height: window.innerHeight };
    let visible = true;

    for (let index = 0; index < 4; index++) {
      const [x, y, z] = corners[index];
      scratch.world.set(x, y, z).applyMatrix4(parent.matrixWorld);
      scratch.view.copy(scratch.world).applyMatrix4(camera.matrixWorldInverse);
      if (scratch.view.z > -camera.near) {
        visible = false;
        break;
      }
      scratch.world.project(camera);
      const css = projectCornerToCss([scratch.world.x, scratch.world.y], viewport.width, viewport.height);
      scratch.css[index][0] = css[0];
      scratch.css[index][1] = css[1];
    }

    if (!visible) {
      handle.setQuad(null, 0, 0);
      return;
    }

    const quad = scratch.css as unknown as readonly [
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
    ];
    const bounds = quadBounds(quad);
    handle.setQuad(quadTransform(quad, { width: bounds.width, height: bounds.height }), bounds.width, bounds.height);
  });

  return (
    <>
      <mesh name="archive-crt-phosphor" geometry={surface.geometry} material={material} />
      <primitive object={spillTarget} />
      <spotLight
        ref={spill}
        name="archive-crt-screen-spill"
        position={[surface.center.x, surface.center.y, surface.geometry.boundingBox!.max.z + 0.002]}
        target={spillTarget}
        angle={Math.PI / 2.05}
        penumbra={0.6}
        color={terminal.id === "archive-records-room" ? "#9dbd9a" : "#c6b98e"}
        intensity={0}
        distance={0.7}
        decay={2}
      />
      {engaged && (
        <Html
          fullscreen
          portal={portalTarget}
          style={{ pointerEvents: "none" }}
          zIndexRange={[155, 150]}
          calculatePosition={(_, __, viewport) => [viewport.width / 2, viewport.height / 2]}
        >
          <CrtScreenFrame
            ref={frame}
            theme={terminal.phosphor}
            terminalId={terminal.id}
            label={`${terminal.systemName} — ${terminal.systemSubtitle}. Escape steps back.`}
          >
            {terminal.app === "carrel-workstation" ? (
              <CarrelWorkstation
                terminal={terminal}
                onExit={exit}
                onOpenExpeditionRecord={openExpeditionRecord}
              />
            ) : (
              <ArisTerminal terminal={terminal} onExit={exit} onOpenExpeditionRecord={openExpeditionRecord} />
            )}
          </CrtScreenFrame>
        </Html>
      )}
    </>
  );
}

/**
 * The face of an unattended machine: institution mark, system name and the
 * prompt that invites the investigator to sit down. Drawn once, never per frame.
 */
export function drawStandbyPlate(
  canvas: HTMLCanvasElement,
  terminal: ArchiveTerminalDefinition,
  expeditions: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  const { accent, dim, faint, line } = terminal.phosphor;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);

  // Recessed raster field, barely lit.
  const glow = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, width * 0.72);
  glow.addColorStop(0, "rgba(60,70,55,0.20)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 48, width - 108, height - 96);

  // Institution mark: a punched ring with a horizontal rule, matching the casing.
  const cx = width / 2;
  ctx.strokeStyle = faint;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 236, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, 236, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 66, 236);
  ctx.lineTo(cx - 50, 236);
  ctx.moveTo(cx + 50, 236);
  ctx.lineTo(cx + 66, 236);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = "600 54px ui-monospace, 'Courier New', monospace";
  ctx.fillText(terminal.standby[0] ?? terminal.systemName, cx, 366);

  ctx.fillStyle = dim;
  ctx.font = "26px ui-monospace, 'Courier New', monospace";
  (terminal.standby.slice(1) ?? []).forEach((lineText, index) => {
    ctx.fillText(lineText, cx, 412 + index * 38);
  });

  ctx.fillStyle = faint;
  ctx.font = "22px ui-monospace, 'Courier New', monospace";
  ctx.fillText(terminal.station.toUpperCase(), cx, 528);

  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 190, 566);
  ctx.lineTo(cx + 190, 566);
  ctx.stroke();

  ctx.fillStyle = dim;
  ctx.font = "24px ui-monospace, 'Courier New', monospace";
  ctx.fillText("CLICK OR PRESS E TO ENGAGE", cx, 612);

  ctx.textAlign = "left";
  ctx.fillStyle = faint;
  ctx.font = "20px ui-monospace, 'Courier New', monospace";
  ctx.fillText(terminal.designation, 70, height - 74);
  ctx.textAlign = "right";
  ctx.fillText(
    terminal.app === "carrel-workstation" ? `${String(expeditions).padStart(3, "0")} REGISTER ENTRIES` : "INDEX ONLINE",
    width - 70,
    height - 74,
  );
  ctx.textAlign = "left";
}
