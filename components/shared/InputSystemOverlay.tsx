"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { inputManager, type ActionId, DEFAULT_BINDINGS } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";
import { playAlert, playTick } from "./investigatorAudio";
import { vpTheme, vpGlobalStyles } from "./investigatorTheme";
import { getExpeditionSettings, saveExpeditionSettings } from "@/lib/expedition/settings";
import { withdrawExpedition } from "@/lib/expedition/manager";

const ACTION_LABELS: Record<ActionId, string> = {
  moveForward: "Move forward",
  moveBackward: "Move backward",
  moveLeft: "Strafe left",
  moveRight: "Strafe right",
  run: "Run / faster swim",
  crouch: "Crouch / descend (hold)",
  crouchToggle: "Toggle crouch",
  crawl: "Toggle crawl",
  jumpOrAscend: "Ascend / traversal",
  sidle: "Sidle",
  interact: "Interact",
  flashlight: "Flashlight",
  survey: "Survey tablet",
  journal: "Journal / dossier",
  inventory: "Inventory",
  equipment: "Equipment (equip / stow)",
  equipmentWheel: "Equipment quick-select wheel (hold)",
  equipmentNext: "Next equipment",
  equipmentPrev: "Previous equipment",
  equipmentSelect1: "Select hydrophone",
  equipmentSelect2: "Select laser prism",
  equipmentSelect3: "Select UV lamp",
  equipmentSelect4: "Select timing calibrator",
  equipmentMode: "Toggle active instrument mode",
  escape: "Close / pause",
};

const ACTION_ORDER = Object.keys(ACTION_LABELS) as ActionId[];

function labelFor(code: string) {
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

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        padding: "8px 0",
      }}
    >
      <span style={{ color: vpTheme.color.textSecondary, fontSize: 12.5 }}>{label}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>{children}</span>
    </div>
  );
}

export default function InputSystemOverlay() {
  const [open, setOpen] = useState(false);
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
      const dupe = ACTION_ORDER.find(
        (action) => action !== armed && next[action].includes(event.code),
      );
      if (dupe) {
        setConflict(`${labelFor(event.code)} is already used by ${ACTION_LABELS[dupe]}`);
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
    const seen = new Map<string, ActionId>();
    const dupes = new Set<string>();
    for (const action of ACTION_ORDER) {
      for (const code of settings.bindings[action]) {
        const prev = seen.get(code);
        if (prev) dupes.add(code);
        else seen.set(code, action);
      }
    }
    return dupes;
  }, [settings.bindings, version]);

  const close = useCallback(() => {
    setArmed(null);
    setOpen(false);
    if (inputManager.getContext() === "SETTINGS") inputManager.setContext("AWAITING_POINTER_LOCK");
  }, []);

  const setBinding = useCallback(
    (action: ActionId, code: string | null) => {
      const next = { ...settings.bindings, [action]: code ? [code] : [] };
      inputManager.saveSettings({ bindings: next });
    },
    [settings.bindings],
  );

  if (!open) return null;

  return (
    <>
      <style>{vpGlobalStyles}</style>
      <div
        className="vp-root"
        role="dialog"
        aria-label="Controls"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 70,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(8, 10, 12, 0.78)",
          backdropFilter: "blur(8px)",
          fontFamily: vpTheme.font.ui,
        }}
      >
        <div
          className="vp-scroll"
          style={{
            width: "min(640px, 92vw)",
            maxHeight: "86vh",
            overflowY: "auto",
            padding: "28px 32px",
            background: vpTheme.color.surface,
            border: "none",
            borderRadius: 20,
            color: vpTheme.color.text,
            boxShadow: "0 28px 80px rgba(0, 0, 0, 0.65)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              paddingBottom: 16,
              marginBottom: 20,
            }}
          >
            <div>
              <div style={{ fontFamily: vpTheme.font.mono, fontSize: 9, letterSpacing: "0.24em", color: vpTheme.color.amber }}>
                INPUT & EXPEDITION
              </div>
              <div style={{ fontFamily: vpTheme.font.editorial, fontSize: 30, lineHeight: 1.1, marginTop: 4 }}>
                Controls
              </div>
            </div>
            <button type="button" className="vp-btn" onClick={close}>
              CLOSE [ESC]
            </button>
          </div>

          <ExpeditionSection onClose={close} />

          <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, letterSpacing: "0.22em", color: vpTheme.color.amber, marginBottom: 10 }}>
            KEY BINDINGS
          </div>
          {ACTION_ORDER.map((action) => {
            const code = settings.bindings[action][0] ?? "";
            const isConflict = settings.bindings[action].some((c) => duplicates.has(c));
            const isArmed = armed === action;
            return (
              <Row key={action} label={ACTION_LABELS[action]}>
                <button
                  type="button"
                  data-action={action}
                  className={`vp-keycap${isArmed ? " armed" : isConflict ? " conflict" : ""}`}
                  onClick={() => {
                    setConflict(null);
                    setArmed(isArmed ? null : action);
                    if (!isArmed) playAlert();
                  }}
                >
                  {isArmed ? "PRESS…" : labelFor(code)}
                </button>
                <button
                  type="button"
                  className="vp-btn"
                  style={{ padding: "4px 8px" }}
                  onClick={() => setBinding(action, null)}
                  title="Clear binding"
                >
                  ×
                </button>
              </Row>
            );
          })}

          {conflict && (
            <div style={{ marginTop: 12, fontFamily: vpTheme.font.mono, fontSize: 10, color: vpTheme.color.danger }}>
              {conflict}
            </div>
          )}

          <div style={{ marginTop: 22 }}>
            <Row label={`Mouse sensitivity · ${settings.mouseSensitivity.toFixed(4)}`}>
              <input
                type="range"
                className="vp-slider"
                min={0.0005}
                max={0.01}
                step={0.0005}
                value={settings.mouseSensitivity}
                onChange={(e) => inputManager.saveSettings({ mouseSensitivity: Number(e.target.value) })}
                style={{ width: 150 }}
              />
            </Row>
            <Row label={`Camera motion strength · ${settings.cameraMotionStrength.toFixed(2)}`}>
              <input
                type="range"
                className="vp-slider"
                min={0}
                max={1}
                step={0.05}
                value={settings.cameraMotionStrength}
                onChange={(e) => inputManager.saveSettings({ cameraMotionStrength: Number(e.target.value) })}
                style={{ width: 150 }}
              />
            </Row>
            <Row label="Invert vertical look">
              <button
                type="button"
                className={`vp-btn${settings.invertY ? " vp-btn-primary" : ""}`}
                onClick={() => inputManager.saveSettings({ invertY: !settings.invertY })}
              >
                {settings.invertY ? "ON" : "OFF"}
              </button>
            </Row>
            <Row label="Crouch">
              <button
                type="button"
                className="vp-btn"
                onClick={() =>
                  inputManager.saveSettings({
                    crouchMode: settings.crouchMode === "toggle" ? "hold" : "toggle",
                  })
                }
              >
                {settings.crouchMode === "toggle" ? "TOGGLE" : "HOLD"}
              </button>
            </Row>
            <Row label="Run">
              <button
                type="button"
                className="vp-btn"
                onClick={() =>
                  inputManager.saveSettings({
                    runMode: settings.runMode === "hold" ? "toggle" : "hold",
                  })
                }
              >
                {settings.runMode === "hold" ? "HOLD" : "TOGGLE"}
              </button>
            </Row>
          </div>

          <div style={{ display: "flex", gap: 12, marginTop: 22, alignItems: "center" }}>
            <button
              type="button"
              className="vp-btn vp-btn-primary"
              onClick={() => {
                inputManager.resetSettings();
                setConflict(null);
              }}
            >
              Restore Defaults
            </button>
            <span style={{ fontFamily: vpTheme.font.mono, fontSize: 10, color: vpTheme.color.textMuted }}>
              Default interact: [{labelFor(DEFAULT_BINDINGS.interact[0])}]
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

function ExpeditionSection({ onClose }: { onClose: () => void }) {
  const phase = useGameStore((state) => state.session.phase);
  const [settings, setSettings] = useState(() => getExpeditionSettings());
  const [confirming, setConfirming] = useState(false);

  const apply = (patch: Parameters<typeof saveExpeditionSettings>[0]) => {
    saveExpeditionSettings(patch);
    setSettings(getExpeditionSettings());
    window.dispatchEvent(new CustomEvent("vp:expedition-settings-changed"));
  };

  return (
    <div style={{ marginBottom: 22, paddingBottom: 16 }}>
      <div style={{ fontFamily: vpTheme.font.mono, fontSize: 10, letterSpacing: "0.22em", color: vpTheme.color.amber, marginBottom: 10 }}>
        EXPEDITION
      </div>
      <Row label="Physical consequence">
        <span style={{ display: "flex", gap: 6 }}>
          {(["exploration", "standard", "immersive"] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              className={`vp-btn${settings.preset === preset ? " vp-btn-primary" : ""}`}
              style={{ padding: "5px 9px" }}
              onClick={() => apply({ preset })}
            >
              {preset}
            </button>
          ))}
        </span>
      </Row>
      <Row label="Injury camera effects">
        <button
          type="button"
          className={`vp-btn${settings.injuryCameraEffects ? " vp-btn-primary" : ""}`}
          onClick={() => apply({ injuryCameraEffects: !settings.injuryCameraEffects })}
        >
          {settings.injuryCameraEffects ? "ON" : "OFF"}
        </button>
      </Row>
      <Row label="Condition indicator">
        <button
          type="button"
          className={`vp-btn${settings.showConditionIndicator ? " vp-btn-primary" : ""}`}
          onClick={() => apply({ showConditionIndicator: !settings.showConditionIndicator })}
        >
          {settings.showConditionIndicator ? "ON" : "OFF"}
        </button>
      </Row>
      <Row label={`Breath hold · ${Math.round(settings.breathHoldSeconds)} s`}>
        <input
          type="range"
          className="vp-slider"
          min={12}
          max={90}
          step={1}
          value={settings.breathHoldSeconds}
          onChange={(e) => apply({ breathHoldSeconds: Number(e.target.value) })}
          style={{ width: 150 }}
        />
      </Row>
      <Row label="Distress audio">
        <input
          type="range"
          className="vp-slider"
          min={0}
          max={1}
          step={0.05}
          value={settings.distressAudioIntensity}
          onChange={(e) => apply({ distressAudioIntensity: Number(e.target.value) })}
          style={{ width: 150 }}
        />
      </Row>
      {phase === "case" && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
          {confirming ? (
            <>
              <span style={{ fontFamily: vpTheme.font.mono, fontSize: 10, color: vpTheme.color.textSecondary }}>
                Conclude this expedition and return to the Archive?
              </span>
              <button
                type="button"
                data-testid="withdraw-confirm"
                className="vp-btn vp-btn-danger"
                onClick={() => {
                  setConfirming(false);
                  onClose();
                  withdrawExpedition();
                }}
              >
                RETURN TO ARCHIVE
              </button>
              <button type="button" className="vp-btn" onClick={() => setConfirming(false)}>
                STAY
              </button>
            </>
          ) : (
            <button
              type="button"
              data-testid="withdraw"
              className="vp-btn"
              onClick={() => setConfirming(true)}
            >
              RETURN TO ARCHIVE
            </button>
          )}
        </div>
      )}
    </div>
  );
}