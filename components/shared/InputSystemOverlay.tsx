"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { inputManager, type ActionId, DEFAULT_BINDINGS } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";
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
  jumpOrAscend: "Ascend / traversal",
  sidle: "Sidle",
  interact: "Interact",
  flashlight: "Flashlight",
  survey: "Architectural survey",
  journal: "Journal / dossier",
  inventory: "Inventory",
  equipment: "Equipment",
  escape: "Close / pause",
};

const ACTION_ORDER = Object.keys(ACTION_LABELS) as ActionId[];

function labelFor(code: string) {
  return code
    .replace(/^Key/, "")
    .replace(/^Digit/, "")
    .replace("Left", "")
    .replace("Right", "")
    .replace("Control", "Ctrl")
    .replace("Escape", "Esc")
    .replace("ArrowUp", "↑")
    .replace("ArrowDown", "↓")
    .replace("ArrowLeft", "←")
    .replace("ArrowRight", "→");
}

function ResumePrompt() {
  const [context, setContext] = useState(() => inputManager.getContext());
  useEffect(() => inputManager.subscribe(() => setContext(inputManager.getContext())), []);
  if (context !== "AWAITING_POINTER_LOCK") return null;
  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        left: "50%",
        top: "50%",
        transform: "translate(-50%, 42px)",
        zIndex: 60,
        padding: "6px 14px",
        border: "1px solid rgba(220, 205, 170, 0.22)",
        background: "rgba(10, 8, 6, 0.55)",
        color: "rgba(235, 225, 205, 0.88)",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 10,
        letterSpacing: "0.18em",
        textTransform: "uppercase",
        pointerEvents: "none",
        userSelect: "none",
      }}
    >
      Click to resume
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        padding: "5px 0",
        borderBottom: "1px solid rgba(220, 205, 170, 0.10)",
      }}
    >
      <span style={{ color: "rgba(232, 222, 202, 0.82)", fontSize: 11 }}>{label}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>{children}</span>
    </div>
  );
}

function KeyButton({
  action,
  code,
  conflict,
  armed,
  onArm,
  onClear,
}: {
  action: ActionId;
  code: string;
  conflict: boolean;
  armed: boolean;
  onArm: () => void;
  onClear: () => void;
}) {
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      <button
        type="button"
        data-action={action}
        onClick={onArm}
        style={{
          minWidth: 46,
          padding: "3px 8px",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 10,
          letterSpacing: "0.10em",
          color: armed ? "rgba(255, 245, 220, 1)" : conflict ? "#e8a07a" : "rgba(232, 222, 202, 0.9)",
          background: armed ? "rgba(120, 92, 40, 0.45)" : "rgba(28, 24, 19, 0.85)",
          border: `1px solid ${conflict ? "rgba(232, 160, 122, 0.7)" : "rgba(220, 205, 170, 0.28)"}`,
          cursor: "pointer",
        }}
        title={conflict ? "Conflicts with another action" : "Click, then press a key"}
      >
        {armed ? "PRESS…" : labelFor(code)}
      </button>
      <button
        type="button"
        onClick={onClear}
        title="Clear binding"
        style={{
          padding: "3px 6px",
          fontSize: 10,
          color: "rgba(200, 188, 168, 0.7)",
          background: "transparent",
          border: "1px solid rgba(220, 205, 170, 0.16)",
          cursor: "pointer",
        }}
      >
        ×
      </button>
    </span>
  );
}

export default function InputSystemOverlay() {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState<ActionId | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => inputManager.subscribe(() => setVersion((v) => v + 1)), []);
  const settings = inputManager.settings;

  // Escape opens/closes Controls only while no other interface owns input.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || event.repeat) return;
      if (armed) {
        event.preventDefault();
        setArmed(null);
        return;
      }
      const ctx = inputManager.getContext();
      if (open) {
        if (ctx === "SETTINGS") {
          event.preventDefault();
          setOpen(false);
          inputManager.setContext("AWAITING_POINTER_LOCK");
        }
        return;
      }
      if (ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK") {
        event.preventDefault();
        setOpen(true);
        inputManager.setContext("SETTINGS");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, armed]);

  // Capture the next key while a binding is armed.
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

  return (
    <>
      <ResumePrompt />
      {open && (
        <div
          role="dialog"
          aria-label="Controls"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(6, 5, 4, 0.72)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          <div
            style={{
              width: "min(560px, 92vw)",
              maxHeight: "84vh",
              overflowY: "auto",
              padding: "20px 22px",
              background: "rgba(16, 13, 10, 0.96)",
              border: "1px solid rgba(220, 205, 170, 0.22)",
              color: "rgba(238, 230, 214, 0.94)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                marginBottom: 14,
              }}
            >
              <span style={{ fontSize: 12, letterSpacing: "0.22em", textTransform: "uppercase" }}>
                Controls
              </span>
              <button
                type="button"
                onClick={close}
                style={{
                  fontSize: 10,
                  letterSpacing: "0.14em",
                  color: "rgba(232, 222, 202, 0.8)",
                  background: "transparent",
                  border: "1px solid rgba(220, 205, 170, 0.24)",
                  padding: "4px 9px",
                  cursor: "pointer",
                }}
              >
                CLOSE [ESC]
              </button>
            </div>

            <ExpeditionSection onClose={close} />

            {ACTION_ORDER.map((action) => (
              <Row key={action} label={ACTION_LABELS[action]}>
                <KeyButton
                  action={action}
                  code={settings.bindings[action][0] ?? ""}
                  conflict={settings.bindings[action].some((code) => duplicates.has(code))}
                  armed={armed === action}
                  onArm={() => {
                    setConflict(null);
                    setArmed(armed === action ? null : action);
                  }}
                  onClear={() => setBinding(action, null)}
                />
              </Row>
            ))}

            {conflict && (
              <div style={{ marginTop: 10, fontSize: 10, color: "#e8a07a" }}>{conflict}</div>
            )}
            {duplicates.size > 0 && !conflict && (
              <div style={{ marginTop: 10, fontSize: 10, color: "#e8a07a" }}>
                Duplicate bindings: {[...duplicates].map(labelFor).join(", ")}
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <Row label={`Mouse sensitivity · ${settings.mouseSensitivity.toFixed(4)}`}>
                <input
                  type="range"
                  min={0.0005}
                  max={0.01}
                  step={0.0005}
                  value={settings.mouseSensitivity}
                  onChange={(e) =>
                    inputManager.saveSettings({ mouseSensitivity: Number(e.target.value) })
                  }
                  style={{ width: 150 }}
                />
              </Row>
              <Row label={`Camera motion strength · ${settings.cameraMotionStrength.toFixed(2)}`}>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.cameraMotionStrength}
                  onChange={(e) =>
                    inputManager.saveSettings({ cameraMotionStrength: Number(e.target.value) })
                  }
                  style={{ width: 150 }}
                />
              </Row>
              <Row label="Invert vertical look">
                <Toggle
                  on={settings.invertY}
                  onClick={() => inputManager.saveSettings({ invertY: !settings.invertY })}
                />
              </Row>
              <Row label="Crouch">
                <Toggle
                  on={settings.crouchMode === "toggle"}
                  label={settings.crouchMode === "toggle" ? "TOGGLE" : "HOLD"}
                  onClick={() =>
                    inputManager.saveSettings({
                      crouchMode: settings.crouchMode === "toggle" ? "hold" : "toggle",
                    })
                  }
                />
              </Row>
              <Row label="Run">
                <Toggle
                  on={settings.runMode === "hold"}
                  label={settings.runMode === "hold" ? "HOLD" : "TOGGLE"}
                  onClick={() =>
                    inputManager.saveSettings({
                      runMode: settings.runMode === "hold" ? "toggle" : "hold",
                    })
                  }
                />
              </Row>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button
                type="button"
                onClick={() => {
                  inputManager.resetSettings();
                  setConflict(null);
                }}
                style={{
                  fontSize: 10,
                  letterSpacing: "0.14em",
                  color: "rgba(240, 232, 214, 0.95)",
                  background: "rgba(60, 48, 26, 0.6)",
                  border: "1px solid rgba(220, 205, 170, 0.3)",
                  padding: "6px 12px",
                  cursor: "pointer",
                }}
              >
                RESTORE DEFAULTS
              </button>
              <span style={{ fontSize: 10, color: "rgba(200, 188, 168, 0.55)", alignSelf: "center" }}>
                Defaults: {labelFor(DEFAULT_BINDINGS.interact[0])} interact
              </span>
            </div>
          </div>
        </div>
      )}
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

  const inField = phase === "case";

  return (
    <div style={{ marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid rgba(220, 205, 170, 0.14)" }}>
      <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(226, 214, 190, 0.72)", marginBottom: 8 }}>
        EXPEDITION
      </div>
      <Row label="Physical consequence">
        <span style={{ display: "flex", gap: 6 }}>
          {(["exploration", "standard", "immersive"] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => apply({ preset })}
              style={{
                fontSize: 9,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                padding: "4px 8px",
                cursor: "pointer",
                color: settings.preset === preset ? "rgba(255,245,220,1)" : "rgba(232,222,202,0.7)",
                background: settings.preset === preset ? "rgba(94,76,36,0.55)" : "rgba(28,24,19,0.8)",
                border: "1px solid rgba(220,205,170,0.26)",
              }}
            >
              {preset}
            </button>
          ))}
        </span>
      </Row>
      <Row label="Injury camera effects">
        <Toggle
          on={settings.injuryCameraEffects}
          onClick={() => apply({ injuryCameraEffects: !settings.injuryCameraEffects })}
        />
      </Row>
      <Row label="Condition indicator">
        <Toggle
          on={settings.showConditionIndicator}
          onClick={() => apply({ showConditionIndicator: !settings.showConditionIndicator })}
        />
      </Row>
      <Row label={`Breath hold · ${Math.round(settings.breathHoldSeconds)} s`}>
        <input
          type="range"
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
          min={0}
          max={1}
          step={0.05}
          value={settings.distressAudioIntensity}
          onChange={(e) => apply({ distressAudioIntensity: Number(e.target.value) })}
          style={{ width: 150 }}
        />
      </Row>
      {inField && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
          {confirming ? (
            <>
              <span style={{ fontSize: 10, color: "rgba(232, 210, 180, 0.9)" }}>
                Conclude this expedition and return to the Archive?
              </span>
              <button
                type="button"
                data-testid="withdraw-confirm"
                onClick={() => {
                  setConfirming(false);
                  onClose();
                  withdrawExpedition();
                }}
                style={{
                  fontSize: 10,
                  letterSpacing: "0.12em",
                  padding: "6px 12px",
                  cursor: "pointer",
                  color: "rgba(255,245,220,1)",
                  background: "rgba(96, 62, 32, 0.7)",
                  border: "1px solid rgba(220,205,170,0.34)",
                }}
              >
                RETURN TO ARCHIVE
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                style={{
                  fontSize: 10,
                  padding: "6px 10px",
                  cursor: "pointer",
                  color: "rgba(232,222,202,0.75)",
                  background: "transparent",
                  border: "1px solid rgba(220,205,170,0.2)",
                }}
              >
                STAY
              </button>
            </>
          ) : (
            <button
              type="button"
              data-testid="withdraw"
              onClick={() => setConfirming(true)}
              style={{
                fontSize: 10,
                letterSpacing: "0.14em",
                padding: "6px 12px",
                cursor: "pointer",
                color: "rgba(240,230,208,0.95)",
                background: "rgba(42, 34, 22, 0.8)",
                border: "1px solid rgba(220,205,170,0.26)",
              }}
            >
              RETURN TO ARCHIVE
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Toggle({
  on,
  onClick,
  label,
}: {
  on: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        minWidth: 46,
        padding: "3px 8px",
        fontSize: 10,
        letterSpacing: "0.10em",
        color: on ? "rgba(255, 245, 220, 1)" : "rgba(232, 222, 202, 0.75)",
        background: on ? "rgba(94, 76, 36, 0.5)" : "rgba(28, 24, 19, 0.8)",
        border: "1px solid rgba(220, 205, 170, 0.26)",
        cursor: "pointer",
      }}
    >
      {label ?? (on ? "ON" : "OFF")}
    </button>
  );
}
