"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { inputManager, type ActionId, DEFAULT_BINDINGS } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";
import { useInventoryStore, type InventoryCategory } from "@/stores/inventoryStore";
import { FIELD_EQUIPMENT_REGISTRY, FIELD_EQUIPMENT_IDS } from "@/lib/equipment/equipmentRegistry";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";
import {
  ownedEquipmentIds,
  stowActiveEquipment,
  switchToEquipment,
  equipmentStorageState,
  setEquipmentStorage,
  activeEquipmentStatus,
} from "@/lib/equipment/equipmentSwitching";
import { syncEquipmentInventory } from "@/lib/equipment/equipmentCustody";
import { getExpeditionSettings, saveExpeditionSettings } from "@/lib/expedition/settings";
import { InstrumentSchematic } from "./InstrumentSchematics";
import { InstrumentStudioViewer } from "./InstrumentStudioViewer";
import InvestigationLightTable from "./InvestigationLightTable";
import { RotaryVernierDial, DetentSwitch, PresetSelector } from "./MechanicalControls";
import { playTick, playSelect, playStamp, playAlert } from "./investigatorAudio";
import { withdrawExpedition } from "@/lib/expedition/manager";
import { vpTheme, vpGlobalStyles } from "./investigatorTheme";

type Section =
  | "main"
  | "inventory"
  | "equipment"
  | "investigation"
  | "map"
  | "settings"
  | "controls";

const NAV_ITEMS: Array<{ id: Exclude<Section, "main">; index: string; label: string; sub: string }> = [
  { id: "inventory", index: "01", label: "Inventory", sub: "Field pack & archive storage" },
  { id: "equipment", index: "02", label: "Equipment", sub: "Survey & optical instruments" },
  { id: "investigation", index: "03", label: "Investigation", sub: "Evidence & field observations" },
  { id: "map", index: "04", label: "Survey Tablet", sub: "Field cartography & context" },
  { id: "settings", index: "05", label: "Settings", sub: "Expedition, input & system" },
  { id: "controls", index: "06", label: "Controls", sub: "Key bindings & remapping" },
];

const ACTION_GROUPS: Array<{ title: string; actions: Array<{ id: ActionId; label: string }> }> = [
  {
    title: "Movement & Traversal",
    actions: [
      { id: "moveForward", label: "Move forward" },
      { id: "moveBackward", label: "Move backward" },
      { id: "moveLeft", label: "Strafe left" },
      { id: "moveRight", label: "Strafe right" },
      { id: "run", label: "Run / faster swim" },
      { id: "crouch", label: "Crouch / descend (hold)" },
      { id: "crouchToggle", label: "Toggle crouch" },
      { id: "crawl", label: "Toggle crawl" },
      { id: "jumpOrAscend", label: "Ascend / traversal" },
      { id: "sidle", label: "Sidle" },
    ],
  },
  {
    title: "Field Instruments & Interface",
    actions: [
      { id: "interact", label: "Interact / examine" },
      { id: "flashlight", label: "Flashlight" },
      { id: "survey", label: "Survey tablet" },
      { id: "journal", label: "Journal / dossier" },
      { id: "inventory", label: "Inventory" },
      { id: "equipment", label: "Equipment" },
      { id: "equipmentWheel", label: "Equipment quick-select wheel (hold)" },
      { id: "equipmentNext", label: "Next equipment" },
      { id: "equipmentPrev", label: "Previous equipment" },
      { id: "equipmentSelect1", label: "Select hydrophone" },
      { id: "equipmentSelect2", label: "Select laser prism" },
      { id: "equipmentSelect3", label: "Select UV lamp" },
      { id: "equipmentSelect4", label: "Select timing calibrator" },
      { id: "equipmentMode", label: "Toggle active instrument mode" },
      { id: "escape", label: "Close / pause" },
    ],
  },
];

const ALL_ACTIONS = ACTION_GROUPS.flatMap((g) => g.actions.map((a) => a.id));

function formatKeyCode(code: string) {
  if (!code) return "UNBOUND";
  return code
    .replace(/^Key/, "")
    .replace(/^Digit/, "")
    .replace("Left", "")
    .replace("Right", "")
    .replace("Control", "Ctrl")
    .replace("BracketLeft", "[")
    .replace("BracketRight", "]")
    .replace("Escape", "Esc")
    .replace("ArrowUp", "↑")
    .replace("ArrowDown", "↓")
    .replace("ArrowLeft", "←")
    .replace("ArrowRight", "→");
}

function CornerTicks() {
  const tick: React.CSSProperties = {
    position: "absolute",
    width: 9,
    height: 9,
    pointerEvents: "none",
  };
  return (
    <>
      <span style={{ ...tick, top: -1, left: -1, borderTop: `1px solid ${vpTheme.color.amberLine}`, borderLeft: `1px solid ${vpTheme.color.amberLine}` }} />
      <span style={{ ...tick, top: -1, right: -1, borderTop: `1px solid ${vpTheme.color.amberLine}`, borderRight: `1px solid ${vpTheme.color.amberLine}` }} />
      <span style={{ ...tick, bottom: -1, left: -1, borderBottom: `1px solid ${vpTheme.color.amberLine}`, borderLeft: `1px solid ${vpTheme.color.amberLine}` }} />
      <span style={{ ...tick, bottom: -1, right: -1, borderBottom: `1px solid ${vpTheme.color.amberLine}`, borderRight: `1px solid ${vpTheme.color.amberLine}` }} />
    </>
  );
}

export default function InvestigatorPauseMenu() {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section>("main");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tiltTarget = useRef({ x: 0, y: 0 });
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [apertureKey, setApertureKey] = useState(0);
  const [confirmReturn, setConfirmReturn] = useState(false);
  const [railIndex, setRailIndex] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const phase = useGameStore((state) => state.session.phase);
  const currentCaseId = useGameStore((state) => state.session.currentCaseId);
  const returnToArchive = useGameStore((state) => state.returnToArchive);
  const evidenceCount = useGameStore((state) => Object.keys(state.evidence).length);
  const observationCount = useGameStore((state) => state.observations.length);
  const activeToolId = useEquipmentStore((state) => state.activeToolId);

  const close = useCallback(() => {
    setOpen(false);
    setSection("main");
    setConfirmReturn(false);
    if (inputManager.getContext() === "PAUSED") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
    }
    inputManager.requestGameplayPointerLock();
  }, []);

  const openMenu = useCallback(() => {
    if (phase === "boot") return;
    setOpen(true);
    setSection("main");
    setConfirmReturn(false);
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {}
    }
    inputManager.setContext("PAUSED");
  }, [phase]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || event.repeat) return;
      const target = event.target as HTMLElement | null;
      const typing =
        !!target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (typing) return;
      if (open) {
        event.preventDefault();
        if (section !== "main") {
          setSection("main");
        } else {
          close();
        }
      } else {
        const ctx = inputManager.getContext();
        if (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK") {
          event.preventDefault();
          openMenu();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, section, close, openMenu]);

  useEffect(() => {
    if (!open || section === "main") return;
    playSelect();
  }, [open, section]);

  useEffect(() => {
    setApertureKey((k) => k + 1);
  }, [section]);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const loop = () => {
      setTilt((prev) => ({
        x: prev.x + (tiltTarget.current.x - prev.x) * 0.08,
        y: prev.y + (tiltTarget.current.y - prev.y) * 0.08,
      }));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onMove = (event: MouseEvent) => {
      const nx = (event.clientX / window.innerWidth - 0.5) * 2;
      const ny = (event.clientY / window.innerHeight - 0.5) * 2;
      setParallax({
        x: Math.max(-6, Math.min(6, -nx * 6)),
        y: Math.max(-6, Math.min(6, -ny * 6)),
      });
      tiltTarget.current = {
        x: Math.max(-1.2, Math.min(1.2, -ny * 1.2)),
        y: Math.max(-1.2, Math.min(1.2, nx * 1.2)),
      };
      if (rootRef.current) {
        rootRef.current.style.setProperty("--vp-mx", `${((event.clientX / window.innerWidth) * 100).toFixed(2)}%`);
        rootRef.current.style.setProperty("--vp-my", `${((event.clientY / window.innerHeight) * 100).toFixed(2)}%`);
      }
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [open]);

  useEffect(() => {
    if (!open || section !== "main") return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (typing) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setRailIndex((i) => {
          const next = Math.min(i + 1, NAV_ITEMS.length - 1);
          setSection(NAV_ITEMS[next].id);
          return next;
        });
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setRailIndex((i) => {
          const next = Math.max(i - 1, 0);
          setSection(NAV_ITEMS[next].id);
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, section]);

  if (!open) return null;

  const isWorkspaceOpen = section !== "main";
  const siteLabel = currentCaseId ? currentCaseId.replace(/-/g, " ").toUpperCase() : "MERIDIAN ARCHIVE";

  return (
    <>
      <style>{vpGlobalStyles}</style>
      <div
        ref={rootRef}
        className="vp-root"
        role="dialog"
        aria-label="Investigator Interface"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 80,
          display: "grid",
          gridTemplateColumns: "320px 1fr",
          background: isWorkspaceOpen
            ? "linear-gradient(90deg, rgba(10,12,14,0.96) 0%, rgba(12,14,17,0.92) 45%, rgba(10,12,14,0.88) 100%)"
            : "linear-gradient(90deg, rgba(10,12,14,0.94) 0%, rgba(10,12,14,0.72) 34%, rgba(10,12,14,0.18) 100%)",
          backdropFilter: isWorkspaceOpen
            ? "blur(12px) saturate(0.76) contrast(1.06) brightness(0.74)"
            : "blur(2px)",
          fontFamily: vpTheme.font.ui,
          color: vpTheme.color.text,
          transition: vpTheme.transitionSlow,
        }}
      >
        {/* Specular sheen */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 1,
            background: "radial-gradient(circle 240px at var(--vp-mx, 50%) var(--vp-my, 50%), rgba(234,228,215,0.08), transparent 60%)",
            mixBlendMode: "screen",
            opacity: 0.7,
          }}
        />
        {/* Brass-amber aperture sweep */}
        <div key={apertureKey} aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, zIndex: 4, background: "linear-gradient(90deg, transparent 0%, #c99a45 50%, transparent 100%)", transformOrigin: "left center", animation: "vpAperture 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards", pointerEvents: "none" }} />
        {/* Parallax survey-grid / reticle layer */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: "-24px",
            pointerEvents: "none",
            zIndex: 0,
            opacity: 0.42,
            transform: `translate(${parallax.x}px, ${parallax.y}px)`,
            transition: "transform 120ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: "100%", height: "100%" }}>
            <defs>
              <pattern id="vp-grid" width="8" height="8" patternUnits="userSpaceOnUse">
                <path d="M 8 0 L 0 0 0 8" fill="none" stroke="rgba(232,226,213,0.08)" strokeWidth="0.15" />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#vp-grid)" />
            <circle cx="50" cy="50" r="18" fill="none" stroke="rgba(201,154,69,0.18)" strokeWidth="0.2" />
            <circle cx="50" cy="50" r="30" fill="none" stroke="rgba(232,226,213,0.08)" strokeWidth="0.15" strokeDasharray="1 2" />
            <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(232,226,213,0.06)" strokeWidth="0.15" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(232,226,213,0.06)" strokeWidth="0.15" />
          </svg>
        </div>
        {/* Left Editorial Navigation Rail */}
        <aside
                    style={{
            display: "flex",
            zIndex: 1,
            flexDirection: "column",
            padding: "40px 32px 32px 40px",
            background: isWorkspaceOpen
              ? "radial-gradient(ellipse at 20% 30%, rgba(201,154,69,0.06), transparent 60%), linear-gradient(180deg, rgba(14,16,19,0.6) 0%, rgba(10,12,14,0.35) 100%)"
              : "transparent",
          }}
        >
          {/* Curved azimuth arc behind the navigation rail */}
          <svg aria-hidden="true" style={{ position: "absolute", left: 0, top: 120, width: 260, height: 420, pointerEvents: "none", opacity: 0.35 }}>
            <path d="M 40 0 Q 120 210 40 420" fill="none" stroke="rgba(201,154,69,0.22)" strokeWidth="0.8" />
            {Array.from({ length: 13 }).map((_, i) => {
              const t = i / 12;
              const y = t * 420;
              const x = 40 + Math.sin(t * Math.PI) * 80;
              return <line key={i} x1={x - 6} y1={y} x2={x + 6} y2={y} stroke="rgba(232,226,213,0.22)" strokeWidth="0.6" />;
            })}
          </svg>
          {/* Identity Header */}
          <div style={{ marginBottom: 38 }}>
            <div
              style={{
                fontFamily: vpTheme.font.mono,
                fontSize: 9,
                letterSpacing: "0.28em",
                textTransform: "uppercase",
                color: vpTheme.color.amber,
                marginBottom: 8,
              }}
            >
              MERIDIAN TRUST · FIELD SYSTEM
            </div>
            <div
              style={{
                fontFamily: vpTheme.font.editorial,
                fontSize: 34,
                fontWeight: 400,
                letterSpacing: "0.02em",
                lineHeight: 1.04,
                color: vpTheme.color.text,
              }}
            >
              Vanishing Points
            </div>
            <div
              style={{
                marginTop: 10,
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontFamily: vpTheme.font.mono,
                fontSize: 10,
                letterSpacing: "0.14em",
                color: vpTheme.color.textMuted,
              }}
            >
              <span style={{ width: 6, height: 6, background: vpTheme.color.amber, display: "inline-block" }} />
              <span>{siteLabel}</span>
            </div>
          </div>

          {/* Primary Resume Action */}
                    <button
            type="button"
            onClick={close}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 22px",
              marginBottom: 28,
              border: "none",
              borderRadius: 999,
              background: "radial-gradient(circle at 30% 50%, rgba(201,154,69,0.28), rgba(201,154,69,0.08) 70%)",
              color: "#f4ecdc",
              fontFamily: vpTheme.font.mono,
              fontSize: 10,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: "inset 0 1px 0 rgba(255,240,200,0.12), 0 8px 24px rgba(201,154,69,0.18)",
              transition: vpTheme.transition,
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "inset 0 1px 0 rgba(255,240,200,0.18), 0 0 0 6px rgba(201,154,69,0.12), 0 10px 30px rgba(201,154,69,0.28)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = "inset 0 1px 0 rgba(255,240,200,0.12), 0 8px 24px rgba(201,154,69,0.18)"; }}
          >
            <span>Resume Fieldwork</span>
            <span style={{ opacity: 0.7 }}>ESC</span>
          </button>

          {/* Editorial Section Index */}
          <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vp-rail-btn${active ? " active" : ""}`}
                  onMouseEnter={() => playTick()}
                  onClick={() => setSection(active ? "main" : item.id)}
                >
                  <span
                    className="vp-rail-idx"
                    style={{
                      fontFamily: vpTheme.font.mono,
                      fontSize: 10,
                      letterSpacing: "0.12em",
                      color: active ? vpTheme.color.amber : vpTheme.color.textDim,
                    }}
                  >
                    {item.index}
                  </span>
                  <span>
                    <div
                      style={{
                        fontFamily: vpTheme.font.editorial,
                        fontSize: 22,
                        lineHeight: 1.15,
                        letterSpacing: "0.01em",
                      }}
                    >
                      {item.label}
                    </div>
                    <div
                      style={{
                        fontFamily: vpTheme.font.mono,
                        fontSize: 9,
                        letterSpacing: "0.08em",
                        color: vpTheme.color.textMuted,
                        marginTop: 2,
                      }}
                    >
                      {item.sub}
                    </div>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Utility & Archive Return */}
          <div style={{ marginTop: "auto", paddingTop: 24 }}>
            {phase === "case" && (
              <div style={{ marginBottom: 14 }}>
                {confirmReturn ? (
                  <div style={{ display: "grid", gap: 8 }}>
                    <div
                      style={{
                        fontFamily: vpTheme.font.mono,
                        fontSize: 10,
                        lineHeight: 1.5,
                        color: vpTheme.color.textSecondary,
                      }}
                    >
                      Conclude current site survey and return to Archive?
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="vp-btn vp-btn-danger"
                        style={{ flex: 1 }}
                        onClick={() => {
                          close();
                          returnToArchive();
                        }}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="vp-btn"
                        onClick={() => setConfirmReturn(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="vp-btn"
                    style={{ width: "100%", justifyContent: "space-between" }}
                    onClick={() => setConfirmReturn(true)}
                  >
                    <span>Return to Archive</span>
                    <span style={{ color: vpTheme.color.textMuted }}>↗</span>
                  </button>
                )}
              </div>
            )}
            <div
              style={{
                fontFamily: vpTheme.font.mono,
                fontSize: 9,
                letterSpacing: "0.14em",
                color: vpTheme.color.textDim,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>SESSION PAUSED</span>
              <span>{phase.toUpperCase()}</span>
            </div>
          </div>
        </aside>

        {/* Right Stage: Either Atmospheric Open View or Editorial Workspace */}
        <main
          className="vp-scroll"
          style={{
            position: "relative",
            overflowY: "auto",
            zIndex: 1,
            perspective: "1600px",
            transform: isWorkspaceOpen ? `rotateX(${tilt.x.toFixed(3)}deg) rotateY(${tilt.y.toFixed(3)}deg)` : undefined,
            transition: "transform 120ms cubic-bezier(0.22, 1, 0.36, 1)",
            padding: isWorkspaceOpen ? "40px 56px 48px 56px" : "40px 48px",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {!isWorkspaceOpen ? (
            /* Atmospheric Flagship Pause View — lets the 3D world breathe */
            <div
              className="vp-stage-enter"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: "100%",
                pointerEvents: "none",
              }}
            >
              {/* Top-Right Minimal Telemetry Strip */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 28 }}>
                <TelemetryStat label="EVIDENCE" value={String(evidenceCount).padStart(2, "0")} />
                <TelemetryStat label="OBSERVATIONS" value={String(observationCount).padStart(2, "0")} />
                <TelemetryStat
                  label="ACTIVE INSTRUMENT"
                  value={activeToolId && activeToolId in FIELD_EQUIPMENT_REGISTRY ? FIELD_EQUIPMENT_REGISTRY[activeToolId]?.shortLabel.toUpperCase() ?? "EQUIPPED" : "NONE"}
                  highlight={!!activeToolId}
                />
              </div>

              {/* Bottom-Right Subtle Contextual Caption */}
              <div style={{ alignSelf: "flex-end", textAlign: "right", maxWidth: 380 }}>
                <div
                  style={{
                    fontFamily: vpTheme.font.mono,
                    fontSize: 9,
                    letterSpacing: "0.22em",
                    textTransform: "uppercase",
                    color: vpTheme.color.amber,
                    marginBottom: 6,
                  }}
                >
                  FIELD SUSPENSION ACTIVE
                </div>
                <div
                  style={{
                    fontSize: 13,
                    lineHeight: 1.6,
                    color: vpTheme.color.textSecondary,
                  }}
                >
                  Select an index on the left to inspect carried specimens, field instruments, or investigation records.
                </div>
              </div>
            </div>
          ) : (
            <div key={section} className="vp-stage-enter" style={{ maxWidth: 1080, width: "100%" }}>
              {section === "inventory" && <InventoryWorkspace />}
              {section === "equipment" && <EquipmentWorkspace />}
              {section === "investigation" && <InvestigationWorkspace />}
              {section === "map" && <MapWorkspace siteLabel={siteLabel} onResume={close} />}
              {section === "settings" && <SettingsWorkspace onOpenControls={() => setSection("controls")} />}
              {section === "controls" && <ControlsWorkspace />}
            </div>
          )}
        </main>
        <div className="vp-vernier-bottom" aria-hidden="true" />
      </div>
    </>
  );
}

function TelemetryStat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div style={{ textAlign: "right" }}>
      <div
        style={{
          fontFamily: vpTheme.font.mono,
          fontSize: 9,
          letterSpacing: "0.2em",
          color: vpTheme.color.textMuted,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: vpTheme.font.mono,
          fontSize: 13,
          letterSpacing: "0.08em",
          marginTop: 4,
          color: highlight ? vpTheme.color.amberBright : vpTheme.color.text,
        }}
      >
        {value}
      </div>
    </div>
  );
}

function WorkspaceHeader({ index, title, subtitle }: { index: string; title: string; subtitle: string }) {
  return (
    <header
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        paddingBottom: 20,
        marginBottom: 28,
      }}
    >
      <div>
        <div
          style={{
            fontFamily: vpTheme.font.mono,
            fontSize: 10,
            letterSpacing: "0.24em",
            textTransform: "uppercase",
            color: vpTheme.color.amber,
            marginBottom: 6,
          }}
        >
          SECTION {index}
        </div>
        <h1
          style={{
            margin: 0,
            fontFamily: vpTheme.font.editorial,
            fontSize: 38,
            fontWeight: 400,
            lineHeight: 1.04,
            letterSpacing: "0.01em",
            color: vpTheme.color.text,
          }}
        >
          {title}
        </h1>
      </div>
      <div
        style={{
          fontFamily: vpTheme.font.mono,
          fontSize: 10,
          letterSpacing: "0.12em",
          color: vpTheme.color.textMuted,
          textTransform: "uppercase",
        }}
      >
        {subtitle}
      </div>
    </header>
  );
}

/* ============================================================================
   01. INVENTORY WORKSPACE (5 Categories + Examination Dossier)
   ============================================================================ */
type InventoryFilter = "all" | "equipment" | InventoryCategory;

const INVENTORY_TABS: Array<{ id: InventoryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "equipment", label: "Equipment" },
  { id: "physical", label: "Physical Objects" },
  { id: "sample", label: "Samples" },
  { id: "document", label: "Documents" },
  { id: "access", label: "Access Items" },
];

function InventoryWorkspace() {
  const [stampKey, setStampKey] = useState(0);
  const items = useInventoryStore((state) => state.items);
  const examineItem = useInventoryStore((state) => state.examineItem);
  const setStorage = useInventoryStore((state) => state.setStorage);
  const activeToolId = useEquipmentStore((state) => state.activeToolId);
  const narrativeTools = useGameStore((state) => state.narrativeTools);
  const ownedIds = useMemo(() => ownedEquipmentIds(), [narrativeTools, items]);

  // Make sure narrative tool grants exist as real equipment inventory records.
  useEffect(() => {
    syncEquipmentInventory();
  }, [narrativeTools]);

  const [filter, setFilter] = useState<InventoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.instanceId ?? null);

  const filteredItems = useMemo(() => {
    if (filter === "equipment") return items.filter((item) => item.category === "equipment");
    if (filter === "all") return items;
    return items.filter((item) => item.category === filter);
  }, [items, filter]);

  const selectedItem = useMemo(
    () => filteredItems.find((i) => i.instanceId === selectedId) ?? filteredItems[0] ?? null,
    [filteredItems, selectedId],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (typing || filteredItems.length === 0) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const idx = Math.max(0, filteredItems.findIndex((i) => i.instanceId === selectedItem?.instanceId));
        const nextIdx = event.key === "ArrowDown" ? Math.min(idx + 1, filteredItems.length - 1) : Math.max(idx - 1, 0);
        setSelectedId(filteredItems[nextIdx].instanceId);
      } else if (event.key === "Enter" && selectedItem && !selectedItem.examined) {
        event.preventDefault();
        examineItem(selectedItem.instanceId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filteredItems, selectedItem, examineItem]);

  return (
    <div>
      <WorkspaceHeader
        index="01"
        title="Field Inventory"
        subtitle={`${items.filter((i) => i.storage === "carried").length} Carried · ${items.filter((i) => i.storage === "archive").length} Archived`}
      />

      {/* Category Filter Strip */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 24 }}>
        {INVENTORY_TABS.map((tab) => {
          const active = filter === tab.id;
          const count =
            tab.id === "all"
              ? items.length
              : tab.id === "equipment"
                ? items.filter((i) => i.category === "equipment").length
                : items.filter((i) => i.category === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              className={`vp-btn${active ? " vp-btn-primary" : ""}`}
              onClick={() => setFilter(tab.id)}
              style={{ padding: "7px 13px" }}
            >
              <span>{tab.label}</span>
              <span style={{ opacity: 0.55 }}>{String(count).padStart(2, "0")}</span>
            </button>
          );
        })}
      </div>

      {filter === "equipment" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
          {FIELD_EQUIPMENT_IDS.map((id) => {
            const def = FIELD_EQUIPMENT_REGISTRY[id];
            const isOwned = ownedIds.includes(id);
            const isEquipped = activeToolId === id && isOwned;
            return (
              <div
                key={id}
                style={{
                  position: "relative",
                  padding: 18,
                  borderRadius: 14,
                  background: isEquipped ? vpTheme.color.surfaceActive : vpTheme.color.surfaceSubtle,
                  boxShadow: isEquipped ? "0 10px 28px rgba(201,154,69,0.18), inset 0 0 0 1px rgba(201,154,69,0.3)" : "0 6px 18px rgba(0,0,0,0.22)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: isEquipped ? vpTheme.color.amber : vpTheme.color.textMuted }}>
                  {isEquipped ? "EQUIPPED · FIELD" : isOwned ? "ACQUIRED · FIELD" : "NOT ACQUIRED"}
                </div>
                <InstrumentSchematic id={id} active={isEquipped} size="compact" />
              </div>
              <div style={{ fontFamily: vpTheme.font.editorial, fontSize: 22, marginTop: 6 }}>{def.name}</div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, color: vpTheme.color.textSecondary, marginTop: 4 }}>
                  {def.shortLabel}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.15fr", gap: 28, alignItems: "start" }}>
          {/* Left Specimen List */}
          <div className="vp-stagger" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {filteredItems.length === 0 ? (
              <div style={{ padding: "36px 0", fontFamily: vpTheme.font.mono, fontSize: 11, color: vpTheme.color.textMuted }}>
                No catalogued items in this category.
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedItem?.instanceId === item.instanceId;
                return (
                  <button
                    key={item.instanceId}
                    type="button"
                    className={`vp-row-item${isSelected ? " selected" : ""}`}
                    onClick={() => setSelectedId(item.instanceId)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                      <span style={{ fontSize: 14, fontWeight: 500, color: vpTheme.color.text }}>{item.name}</span>
                      <span
                        style={{
                          fontFamily: vpTheme.font.mono,
                          fontSize: 9,
                          letterSpacing: "0.14em",
                          textTransform: "uppercase",
                          color: item.storage === "carried" ? vpTheme.color.amber : vpTheme.color.textMuted,
                        }}
                      >
                        {item.storage === "carried" ? "CARRIED" : "ARCHIVE"}
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: 5,
                        fontFamily: vpTheme.font.mono,
                        fontSize: 10,
                        letterSpacing: "0.08em",
                        color: vpTheme.color.textMuted,
                        textTransform: "uppercase",
                      }}
                    >
                      {item.category} · {item.examined ? "EXAMINED" : "UNEXAMINED"}
                      {item.caseId ? ` · ${item.caseId}` : ""}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Examination Sheet */}
          <div
            style={{
              position: "relative",
              padding: 32,
              borderRadius: 20,
              background: "radial-gradient(circle at 30% 20%, rgba(234,228,215,0.06), transparent 60%), rgba(22,25,29,0.88)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)",
              minHeight: 320,
            }}
          >
            {selectedItem ? (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <span style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", color: vpTheme.color.amber }}>
                    {selectedItem.category} RECORD
                  </span>
                  <span style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.16em", color: vpTheme.color.textMuted }}>
                    {selectedItem.examined ? "STATUS: EXAMINED" : "STATUS: UNEXAMINED"}
                  </span>
                </div>

                <h2 style={{ margin: 0, fontFamily: vpTheme.font.editorial, fontSize: 30, fontWeight: 400, lineHeight: 1.1 }}>
                  {selectedItem.name}
                </h2>

                <p style={{ marginTop: 16, fontSize: 13.5, lineHeight: 1.72, color: vpTheme.color.textSecondary }}>
                  {selectedItem.description}
                </p>

                <div
                  style={{
                    marginTop: 22,
                    paddingTop: 16,
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 14,
                  }}
                >
                  <div>
                    <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted }}>CUSTODY</div>
                    <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, marginTop: 4 }}>
                      {selectedItem.storage === "carried" ? "Field Pack (Carried)" : "Meridian Archive Storage"}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted }}>PROVENANCE</div>
                    <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, marginTop: 4 }}>
                      {selectedItem.caseId ? selectedItem.caseId.toUpperCase() : "GENERAL ARCHIVE"}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, marginTop: 20, alignItems: "center" }}>
                  {!selectedItem.examined && (
                    <button
                      type="button"
                      className="vp-btn vp-btn-primary"
                      onClick={() => {
                        examineItem(selectedItem.instanceId);
                        setStampKey((k) => k + 1);
                        playStamp();
                      }}
                    >
                      Examine Specimen
                    </button>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted, marginBottom: 6 }}>CUSTODY TRANSFER</div>
                    <div style={{ display: "flex", gap: 8, overflow: "hidden" }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedItem.storage !== "carried") {
                            setStorage(selectedItem.instanceId, "carried");
                            playStamp();
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: "8px 10px",
                          fontFamily: vpTheme.font.mono,
                          fontSize: 10,
                          letterSpacing: "0.12em",
                                                    color: selectedItem.storage === "carried" ? vpTheme.color.text : vpTheme.color.textMuted,
                          background: selectedItem.storage === "carried" ? vpTheme.color.amberWash : "rgba(234,228,215,0.04)",
                          border: "none",
                          borderRadius: 999,
                          boxShadow: selectedItem.storage === "carried" ? "0 6px 16px rgba(201,154,69,0.18)" : "none",
                          cursor: "pointer",
                        }}
                      >
                        FIELD PACK
                      </button>
                      <div style={{ width: 1, background: vpTheme.color.border }} />
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedItem.storage !== "archive") {
                            setStorage(selectedItem.instanceId, "archive");
                            playStamp();
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: "8px 10px",
                          fontFamily: vpTheme.font.mono,
                          fontSize: 10,
                          letterSpacing: "0.12em",
                                                    color: selectedItem.storage === "archive" ? vpTheme.color.text : vpTheme.color.textMuted,
                          background: selectedItem.storage === "archive" ? vpTheme.color.amberWash : "rgba(234,228,215,0.04)",
                          border: "none",
                          borderRadius: 999,
                          boxShadow: selectedItem.storage === "archive" ? "0 6px 16px rgba(201,154,69,0.18)" : "none",
                          cursor: "pointer",
                        }}
                      >
                        ARCHIVE VAULT
                      </button>
                    </div>
                  </div>
                </div>

                {/* Archival status seal */}
                <div key={stampKey} style={{ marginTop: 18, display: "flex", justifyContent: "flex-end" }}>
                  <div
                    style={{
                      width: 74,
                      height: 74,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                      background: selectedItem.examined ? "radial-gradient(circle at 35% 30%, rgba(201,154,69,0.28), rgba(201,154,69,0.08))" : "rgba(234,228,215,0.04)",
                      boxShadow: selectedItem.examined ? "inset 0 0 0 1px rgba(201,154,69,0.45), 0 8px 20px rgba(201,154,69,0.18)" : "inset 0 0 0 1px rgba(232,226,213,0.12)",
                      fontFamily: vpTheme.font.mono,
                      fontSize: 9,
                      letterSpacing: "0.16em",
                      color: selectedItem.examined ? vpTheme.color.amber : vpTheme.color.textMuted,
                      animation: stampKey > 0 ? "vpStamp 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards" : undefined,
                    }}
                  >
                    {selectedItem.examined ? "EXAMINED" : "UNEXAMINED"}
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, color: vpTheme.color.textMuted }}>
                Select an item from the index to inspect its metadata and custody status.
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   02. EQUIPMENT LOADOUT WORKSPACE
   ============================================================================ */
function EquipmentWorkspace() {
  const activeToolId = useEquipmentStore((state) => state.activeToolId);
  const stage = useEquipmentStore((state) => state.stage);
  const narrativeTools = useGameStore((state) => state.narrativeTools);
  const invItems = useInventoryStore((state) => state.items);
  const ownedIds = useMemo(() => ownedEquipmentIds(), [narrativeTools, invItems]);
  const [inspectedId, setInspectedId] = useState<string>(activeToolId ?? FIELD_EQUIPMENT_IDS[0]);

  // Reconcile narrative tool grants into real equipment inventory records.
  useEffect(() => {
    syncEquipmentInventory();
  }, [narrativeTools]);

  useEffect(() => {
    if (activeToolId) setInspectedId(activeToolId);
  }, [activeToolId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (typing) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const idx = FIELD_EQUIPMENT_IDS.indexOf(inspectedId as any);
        const next =
          event.key === "ArrowRight"
            ? Math.min(idx + 1, FIELD_EQUIPMENT_IDS.length - 1)
            : Math.max(idx - 1, 0);
        setInspectedId(FIELD_EQUIPMENT_IDS[next]);
        playTick();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectedId]);

  const inspected = FIELD_EQUIPMENT_REGISTRY[inspectedId as keyof typeof FIELD_EQUIPMENT_REGISTRY];
  const inspectedEqId = inspectedId as (typeof FIELD_EQUIPMENT_IDS)[number];
  const inspectedOwned = ownedIds.includes(inspectedEqId);
  const isActive = activeToolId === inspectedId && inspectedOwned;
  const activeOwned = activeToolId ? ownedIds.includes(activeToolId) : false;
  const inspectedStorage = inspectedOwned ? equipmentStorageState(inspectedEqId) : null;
  const inspectedStoredAtArchive = inspectedStorage === "archive";
  const inspectedInField = inspectedOwned && !inspectedStoredAtArchive;
  const inspectedUsage = inspectedOwned
    ? isActive
      ? `${activeEquipmentStatus(inspectedEqId).status.toUpperCase()} · EQUIPPED`
      : inspectedStoredAtArchive
        ? "IN RESERVE · ARCHIVE"
        : "STOWED · FIELD PACK"
    : "UNAVAILABLE";

  return (
    <div>
      <WorkspaceHeader
        index="02"
        title="Equipment Loadout"
        subtitle={activeToolId && activeOwned ? `Active: ${FIELD_EQUIPMENT_REGISTRY[activeToolId]?.shortLabel}` : "No Instrument Equipped"}
      />

      {/* Calibration Bench Stage */}
      <div
        style={{
          position: "relative",
          padding: 28,
          marginBottom: 20,
          borderRadius: 24,
          background: isActive ? vpTheme.color.surfaceActive : vpTheme.color.surfaceElevated,
          boxShadow: isActive ? "0 18px 48px rgba(201,154,69,0.18), inset 0 0 0 1px rgba(201,154,69,0.25)" : "0 14px 40px rgba(0,0,0,0.35)",
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 28, alignItems: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", minHeight: 220 }}>
            <div style={{ width: 260, height: 260, borderRadius: "50%", overflow: "hidden", position: "relative", boxShadow: "inset 0 0 0 1px rgba(201,154,69,0.28), 0 12px 36px rgba(0,0,0,0.45)" }}>
              <InstrumentStudioViewer modelUrl={inspected?.modelUrl} active schematicId={inspectedId} />
            </div>
          </div>
          <div style={{ position: "relative" }}>
            <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.22em", color: isActive ? vpTheme.color.amber : vpTheme.color.textMuted }}>
              {isActive
                ? activeToolId === "hydrophone-kit"
                  ? `EQUIPPED · ${stage.toUpperCase()}`
                  : "EQUIPPED"
                : inspectedOwned
                  ? inspectedStoredAtArchive
                    ? "OWNED · ARCHIVE STORAGE"
                    : "OWNED · FIELD PACK"
                  : "NOT ACQUIRED"}
            </div>
            <div style={{ fontFamily: vpTheme.font.editorial, fontSize: 30, marginTop: 6, lineHeight: 1.1 }}>
              {inspected?.name}
            </div>
            <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, color: vpTheme.color.textSecondary, marginTop: 8 }}>
              {inspected?.shortLabel}
            </div>
            <div style={{ marginTop: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted }}>OWNERSHIP</div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, marginTop: 4 }}>{inspectedOwned ? "OWNED" : "NOT ACQUIRED"}</div>
              </div>
              <div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted }}>STORAGE</div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, marginTop: 4 }}>
                  {!inspectedOwned ? "—" : inspectedStoredAtArchive ? "ARCHIVE STORAGE" : "FIELD PACK (CARRIED)"}
                </div>
              </div>
              <div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted }}>USAGE</div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, marginTop: 4, color: isActive ? vpTheme.color.amber : vpTheme.color.textMuted }}>{inspectedUsage}</div>
              </div>
              <div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.18em", color: vpTheme.color.textMuted }}>NARRATIVE ID</div>
                <div style={{ fontFamily: vpTheme.font.mono, fontSize: 11, marginTop: 4 }}>{inspected?.narrativeToolId ? inspected.narrativeToolId.toUpperCase() : "STANDARD"}</div>
              </div>
            </div>
            {/* Curved callout leader arcs */}
            <svg aria-hidden="true" width="100%" height="60" viewBox="0 0 300 60" style={{ marginTop: 12, opacity: 0.7 }}>
              <path d="M 0 30 Q 40 30 60 12" fill="none" stroke={vpTheme.color.amberLine} strokeWidth="0.8" />
              <circle cx="60" cy="12" r="2" fill={vpTheme.color.amber} />
              <path d="M 0 30 Q 40 30 60 48" fill="none" stroke={vpTheme.color.borderStrong} strokeWidth="0.8" />
              <circle cx="60" cy="48" r="2" fill={vpTheme.color.textMuted} />
            </svg>
          </div>
        </div>
      </div>

      {/* Instrument Tray */}
      <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 8 }} className="vp-stagger">
        {FIELD_EQUIPMENT_IDS.map((id) => {
          const def = FIELD_EQUIPMENT_REGISTRY[id];
          const owned = ownedIds.includes(id);
          const active = activeToolId === id && owned;
          const selected = inspectedId === id;
          const storedAtArchive = owned && equipmentStorageState(id) === "archive";
          return (
            <button
              key={id}
              type="button"
              onClick={() => { setInspectedId(id); playTick(); }}
              data-owned={owned ? "true" : "false"}
              data-storage={owned ? (storedAtArchive ? "archive" : "carried") : "none"}
              style={{
                flex: "0 0 120px",
                padding: 12,
                opacity: owned ? 1 : 0.55,
                borderRadius: 16,
                background: selected ? vpTheme.color.surfaceActive : vpTheme.color.surfaceElevated,
                border: "none",
                boxShadow: selected ? "0 10px 26px rgba(201,154,69,0.18), inset 0 0 0 1px rgba(201,154,69,0.3)" : "0 6px 18px rgba(0,0,0,0.25)",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <InstrumentSchematic id={id} active={active} size="compact" />
              {selected && <div style={{ height: 3, marginTop: 6, borderRadius: 999, background: vpTheme.color.amber, boxShadow: "0 0 8px rgba(201,154,69,0.6)" }} />}
              <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, marginTop: 6, color: active ? vpTheme.color.amber : vpTheme.color.textMuted }}>
                {active ? "EQUIPPED" : owned ? (storedAtArchive ? "ARCHIVE" : "IN FIELD") : "NOT ACQUIRED"}
              </div>
              <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, color: vpTheme.color.textMuted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {def.shortLabel}
              </div>
            </button>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "14px 18px",
          borderRadius: 14,
          background: vpTheme.color.surfaceSubtle,
          fontFamily: vpTheme.font.mono,
          fontSize: 11,
          color: vpTheme.color.textSecondary,
        }}
      >
        <span>
          {!inspectedOwned
            ? "This instrument has not been acquired. It cannot be equipped or selected in the field."
            : inspectedStoredAtArchive
              ? "Stored at the Archive. Take it into the field pack to carry and equip it."
              : "Carried in the field pack. Equip or stow here; the field quick-select stays in sync."}
        </span>
        {inspectedOwned && (
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              data-testid="equipment-storage-toggle"
              className="vp-btn"
              onClick={() => {
                setEquipmentStorage(inspectedEqId, inspectedStoredAtArchive ? "carried" : "archive");
                playStamp();
              }}
              disabled={!inspectedStoredAtArchive && isActive}
              style={{ opacity: !inspectedStoredAtArchive && isActive ? 0.5 : 1 }}
            >
              {inspectedStoredAtArchive ? "TAKE INTO FIELD" : "RETURN TO ARCHIVE"}
            </button>
            {inspectedInField && (
              <button
                type="button"
                data-testid="equipment-workspace-toggle"
                className={isActive ? "vp-btn" : "vp-btn vp-btn-primary"}
                onClick={() => {
                  if (isActive) stowActiveEquipment();
                  else switchToEquipment(inspectedEqId);
                  playStamp();
                }}
              >
                {isActive ? "STOW INSTRUMENT" : "EQUIP INSTRUMENT"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   03. INVESTIGATION WORKSPACE
   ============================================================================ */
function InvestigationWorkspace() {
  const evidence = useGameStore((state) => state.evidence);
  const observations = useGameStore((state) => state.observations);
  return (
    <div>
      <WorkspaceHeader
        index="03"
        title="Investigation Dossier"
        subtitle={`${Object.keys(evidence).length} Evidence · ${observations.length} Observations`}
      />
      <InvestigationLightTable />
    </div>
  );
}


/* ============================================================================
   04. SURVEY TABLET / MAP INTEGRATION
   ============================================================================ */
function MapWorkspace({ siteLabel, onResume }: { siteLabel: string; onResume: () => void }) {
  const surveyKey = formatKeyCode(inputManager.settings.bindings.survey?.[0] ?? "KeyM");
  return (
    <div>
      <WorkspaceHeader index="04" title="Survey Tablet" subtitle={siteLabel} />
      <div
        style={{
          position: "relative",
                    padding: 32,
          borderRadius: 20,
          background: vpTheme.color.surfaceElevated,
          boxShadow: "0 14px 40px rgba(0,0,0,0.35)",
          maxWidth: 680,
        }}
      >

        <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, letterSpacing: "0.22em", color: vpTheme.color.amber }}>
          PHYSICAL FIELD INSTRUMENT
        </div>
        <p style={{ marginTop: 14, fontSize: 14, lineHeight: 1.72, color: vpTheme.color.textSecondary }}>
          Cartography, elevation readings, and case annotations live directly on your handheld Survey Tablet in first-person.
          Resume fieldwork and press <strong style={{ color: vpTheme.color.text, fontFamily: vpTheme.font.mono }}>[{surveyKey}]</strong> to raise the tablet.
        </p>
        <button type="button" className="vp-btn vp-btn-primary" style={{ marginTop: 20 }} onClick={onResume}>
          Resume & Raise Tablet
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   05. SETTINGS WORKSPACE (Working Controls Only)
   ============================================================================ */
function SettingsWorkspace({ onOpenControls }: { onOpenControls: () => void }) {
  const [, setTick] = useState(0);
  const [exp, setExp] = useState(() => getExpeditionSettings());
  const settings = inputManager.settings;

  const updateInput = (patch: Parameters<typeof inputManager.saveSettings>[0]) => {
    inputManager.saveSettings(patch);
    setTick((t) => t + 1);
  };

  const updateExp = (patch: Parameters<typeof saveExpeditionSettings>[0]) => {
    saveExpeditionSettings(patch);
    setExp(getExpeditionSettings());
    window.dispatchEvent(new CustomEvent("vp:expedition-settings-changed"));
  };

  return (
    <div>
      <WorkspaceHeader index="05" title="Settings" subtitle="Input · Expedition · System" />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 36 }}>
        {/* Left: Input & Camera */}
        <section>
          <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, letterSpacing: "0.22em", color: vpTheme.color.amber, marginBottom: 16 }}>
            INPUT & CAMERA
          </div>
          <SettingRow label="Mouse sensitivity" value={settings.mouseSensitivity.toFixed(4)}>
            <RotaryVernierDial value={settings.mouseSensitivity} min={0.0005} max={0.01} step={0.0005} onChange={(v) => updateInput({ mouseSensitivity: v })} format={(v) => v.toFixed(4)} />
          </SettingRow>
          <SettingRow label="Camera motion strength" value={settings.cameraMotionStrength.toFixed(2)}>
            <RotaryVernierDial value={settings.cameraMotionStrength} min={0} max={1} step={0.05} onChange={(v) => updateInput({ cameraMotionStrength: v })} format={(v) => v.toFixed(2)} />
          </SettingRow>
          <SettingRow label="Invert vertical look">
            <DetentSwitch value={settings.invertY ? "ON" : "OFF"} options={["OFF", "ON"]} onChange={(v) => updateInput({ invertY: v === "ON" })} />
          </SettingRow>
          <SettingRow label="Crouch behavior">
            <DetentSwitch value={settings.crouchMode.toUpperCase()} options={["HOLD", "TOGGLE"]} onChange={(v) => updateInput({ crouchMode: v.toLowerCase() as any })} />
          </SettingRow>
          <SettingRow label="Run behavior">
            <DetentSwitch value={settings.runMode.toUpperCase()} options={["HOLD", "TOGGLE"]} onChange={(v) => updateInput({ runMode: v.toLowerCase() as any })} />
          </SettingRow>
          <div style={{ marginTop: 20 }}>
            <button type="button" className="vp-btn" onClick={onOpenControls}>
              Open Key Bindings →
            </button>
          </div>
        </section>

        {/* Right: Expedition & System Status */}
        <section>
          <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, letterSpacing: "0.22em", color: vpTheme.color.amber, marginBottom: 16 }}>
            EXPEDITION & ACCESSIBILITY
          </div>
          <SettingRow label="Physical consequence">
            <PresetSelector value={exp.preset} options={["exploration", "standard", "immersive"]} onChange={(v) => updateExp({ preset: v as any })} />
          </SettingRow>
          <SettingRow label="Injury camera effects">
            <DetentSwitch value={exp.injuryCameraEffects ? "ON" : "OFF"} options={["OFF", "ON"]} onChange={(v) => updateExp({ injuryCameraEffects: v === "ON" })} />
          </SettingRow>
          <SettingRow label="Condition indicator">
            <DetentSwitch value={exp.showConditionIndicator ? "ON" : "OFF"} options={["OFF", "ON"]} onChange={(v) => updateExp({ showConditionIndicator: v === "ON" })} />
          </SettingRow>
          <SettingRow label="Breath hold" value={`${Math.round(exp.breathHoldSeconds)} s`}>
            <RotaryVernierDial value={exp.breathHoldSeconds} min={12} max={90} step={1} onChange={(v) => updateExp({ breathHoldSeconds: v })} format={(v) => `${Math.round(v)} s`} />
          </SettingRow>
          <SettingRow label="Distress audio" value={`${Math.round(exp.distressAudioIntensity * 100)}%`}>
            <RotaryVernierDial value={exp.distressAudioIntensity} min={0} max={1} step={0.05} onChange={(v) => updateExp({ distressAudioIntensity: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </SettingRow>

          {/* Honest System Status for Unwired Controls */}
          <div
            style={{
              marginTop: 24,
              padding: "14px 16px",
              borderRadius: 14,
              background: vpTheme.color.surfaceSubtle,
              fontFamily: vpTheme.font.mono,
              fontSize: 10,
              lineHeight: 1.65,
              color: vpTheme.color.textMuted,
            }}
          >
            DISPLAY & MASTER AUDIO BUS · Managed natively by the renderer and browser audio engine in this build. Only live, functional settings are exposed above.
          </div>
        </section>
      </div>
    </div>
  );
}

function SettingRow({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <>
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        padding: "12px 0",
      }}
    >
      <div>
        <div style={{ fontSize: 13, color: vpTheme.color.text }}>{label}</div>
        {value && (
          <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, color: vpTheme.color.amber, marginTop: 2 }}>
            {value}
          </div>
        )}
      </div>
      <div>{children}</div>
    </div>
    {value && (
      <div
        aria-hidden="true"
        style={{
          height: 8,
          marginTop: 4,
          background: "repeating-linear-gradient(90deg, rgba(232,226,213,0.28) 0 1px, transparent 1px 12px, rgba(201,154,69,0.35) 0 1px)",
          mask: "linear-gradient(180deg, black, transparent)",
        }}
      />
    )}
    </>
  );
}

/* ============================================================================
   06. CONTROLS & KEY-BINDING WORKSPACE
   ============================================================================ */
function ControlsWorkspace() {
  const [armed, setArmed] = useState<ActionId | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => inputManager.subscribe(() => setVersion((v) => v + 1)), []);
  const settings = inputManager.settings;

  useEffect(() => {
    if (!armed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.code === "Escape") {
        setArmed(null);
        return;
      }
      const next = { ...settings.bindings, [armed]: [event.code] };
      const dupe = ALL_ACTIONS.find((a) => a !== armed && next[a].includes(event.code));
      if (dupe) {
        setConflict(`${formatKeyCode(event.code)} is already bound to ${dupe}`);
        setArmed(null);
        return;
      }
      setConflict(null);
      setArmed(null);
      inputManager.saveSettings({ bindings: next });
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [armed, settings.bindings, version]);

  const duplicates = useMemo(() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const action of ALL_ACTIONS) {
      for (const code of settings.bindings[action]) {
        if (seen.has(code)) dupes.add(code);
        else seen.add(code);
      }
    }
    return dupes;
  }, [settings.bindings, version]);

  return (
    <div>
      <WorkspaceHeader
        index="06"
        title="Controls & Bindings"
        subtitle={armed ? "Press any key to assign · ESC to cancel" : "Centralized InputManager"}
      />

      {conflict && (
        <div
          style={{
            marginBottom: 20,
            padding: "10px 14px",
            border: `1px solid ${vpTheme.color.dangerLine}`,
            background: vpTheme.color.dangerWash,
            fontFamily: vpTheme.font.mono,
            fontSize: 11,
            color: vpTheme.color.danger,
          }}
        >
          CONFLICT · {conflict}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 36 }}>
        {ACTION_GROUPS.map((group) => (
          <section key={group.title}>
            <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, letterSpacing: "0.22em", color: vpTheme.color.amber, marginBottom: 12 }}>
              {group.title.toUpperCase()}
            </div>
            {group.actions.map(({ id, label }) => {
              const code = settings.bindings[id][0] ?? "";
              const isArmed = armed === id;
              const isConflict = settings.bindings[id].some((c) => duplicates.has(c));
              return (
                <div
                  key={id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 0",
                    borderBottom: `1px solid ${vpTheme.color.borderFaint}`,
                  }}
                >
                  <span style={{ fontSize: 13, color: vpTheme.color.textSecondary }}>{label}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      data-action={id}
                      className={`vp-keycap${isArmed ? " armed" : isConflict ? " conflict" : ""}`}
                      onClick={() => {
                        setConflict(null);
                        setArmed(isArmed ? null : id);
                        if (!isArmed) playAlert();
                      }}
                    >
                      {isArmed ? "PRESS…" : formatKeyCode(code)}
                    </button>
                    <button
                      type="button"
                      className="vp-btn"
                      style={{ padding: "4px 8px" }}
                      title="Clear binding"
                      onClick={() => inputManager.saveSettings({ bindings: { ...settings.bindings, [id]: [] } })}
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>

      <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 16 }}>
        <button
          type="button"
          className="vp-btn vp-btn-primary"
          onClick={() => {
            inputManager.resetSettings();
            setConflict(null);
            setArmed(null);
          }}
        >
          Restore Default Bindings
        </button>
        <span style={{ fontFamily: vpTheme.font.mono, fontSize: 10, color: vpTheme.color.textMuted }}>
          DEFAULT INTERACT: [{formatKeyCode(DEFAULT_BINDINGS.interact[0])}]
        </span>
      </div>
    </div>
  );
}