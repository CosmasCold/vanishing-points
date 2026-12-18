/**
 * Centralized input/context/pointer-lock authority for Vanishing Points.
 * No React state, no per-frame allocations; persistent refs and stable subscriptions.
 */

import { locomotionState } from "@/components/shared/UnifiedLocomotion";

export type InputContext =
  | "EXPLORATION"
  | "AWAITING_POINTER_LOCK"
  | "TERMINAL"
  | "SURVEY"
  | "DOSSIER"
  | "INVENTORY"
  | "EQUIPMENT"
  | "PAUSED"
  | "SETTINGS"
  | "LOADING"
  | "TRANSITION";

export type ActionId =
  | "moveForward"
  | "moveBackward"
  | "moveLeft"
  | "moveRight"
  | "run"
  | "crouch"
  | "crouchToggle"
  | "crawl"
  | "jumpOrAscend"
  | "sidle"
  | "interact"
  | "flashlight"
  | "survey"
  | "journal"
  | "inventory"
  | "equipment"
  | "equipmentWheel"
  | "equipmentNext"
  | "equipmentPrev"
  | "equipmentSelect1"
  | "equipmentSelect2"
  | "equipmentSelect3"
  | "equipmentSelect4"
  | "equipmentMode"
  | "escape";

export type BindingMap = Record<ActionId, string[]>;

export const DEFAULT_BINDINGS: BindingMap = {
  moveForward: ["KeyW", "ArrowUp"],
  moveBackward: ["KeyS", "ArrowDown"],
  moveLeft: ["KeyA", "ArrowLeft"],
  moveRight: ["KeyD", "ArrowRight"],
  run: ["ShiftLeft", "ShiftRight"],
  crouch: ["ControlLeft", "ControlRight"],
  crouchToggle: ["KeyC"],
  crawl: ["KeyX"],
  jumpOrAscend: ["Space"],
  sidle: ["KeyQ"],
  interact: ["KeyE"],
  flashlight: ["KeyF"],
  survey: ["KeyM"],
  journal: ["KeyJ"],
  inventory: ["KeyI"],
  equipment: ["Tab"],
  equipmentWheel: ["KeyG"],
  equipmentNext: ["BracketRight"],
  equipmentPrev: ["BracketLeft"],
  equipmentSelect1: ["Digit1"],
  equipmentSelect2: ["Digit2"],
  equipmentSelect3: ["Digit3"],
  equipmentSelect4: ["Digit4"],
  equipmentMode: ["KeyN"],
  escape: ["Escape"],
};

export type CrouchMode = "toggle" | "hold";
export type RunMode = "hold" | "toggle";

export interface ControlSettings {
  bindings: BindingMap;
  mouseSensitivity: number;
  invertY: boolean;
  crouchMode: CrouchMode;
  runMode: RunMode;
  cameraMotionStrength: number;
}

const STORAGE_KEY = "vp.controls.v1";

function cloneBindings(b: BindingMap): BindingMap {
  const out = {} as BindingMap;
  (Object.keys(b) as ActionId[]).forEach((k) => {
    out[k] = [...b[k]];
  });
  return out;
}

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  bindings: cloneBindings(DEFAULT_BINDINGS),
  mouseSensitivity: 0.0022,
  invertY: false,
  crouchMode: "toggle",
  runMode: "hold",
  cameraMotionStrength: 1,
};

function isActionId(v: string): v is ActionId {
  return Object.prototype.hasOwnProperty.call(DEFAULT_BINDINGS, v);
}

function loadSettings(): ControlSettings {
  if (typeof window === "undefined") {
    return { ...DEFAULT_CONTROL_SETTINGS, bindings: cloneBindings(DEFAULT_BINDINGS) };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTROL_SETTINGS, bindings: cloneBindings(DEFAULT_BINDINGS) };
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    const bindings = cloneBindings(DEFAULT_BINDINGS);
    if (parsed.bindings && typeof parsed.bindings === "object") {
      for (const [k, v] of Object.entries(parsed.bindings)) {
        if (isActionId(k) && Array.isArray(v) && v.every((x) => typeof x === "string")) {
          bindings[k] = [...v];
        }
      }
    }
    return {
      bindings,
      mouseSensitivity:
        typeof parsed.mouseSensitivity === "number"
          ? Math.min(0.01, Math.max(0.0005, parsed.mouseSensitivity))
          : DEFAULT_CONTROL_SETTINGS.mouseSensitivity,
      invertY: typeof parsed.invertY === "boolean" ? parsed.invertY : false,
      crouchMode: parsed.crouchMode === "hold" ? "hold" : "toggle",
      runMode: parsed.runMode === "toggle" ? "toggle" : "hold",
      cameraMotionStrength:
        typeof parsed.cameraMotionStrength === "number"
          ? Math.min(1, Math.max(0, parsed.cameraMotionStrength))
          : 1,
    };
  } catch {
    return { ...DEFAULT_CONTROL_SETTINGS, bindings: cloneBindings(DEFAULT_BINDINGS) };
  }
}

type Listener = () => void;
export type ActionPhase = "down" | "up" | "cancel";

class InputManager {
  private context: InputContext = "LOADING";
  private contextStack: InputContext[] = [];
  private listeners = new Set<Listener>();
  private actionListeners = new Map<ActionId, Set<() => void>>();
  private phaseListeners = new Map<ActionId, Set<(phase: ActionPhase) => void>>();
  private heldActions = new Map<ActionId, Set<string>>();
  private canvas: HTMLCanvasElement | null = null;
  private keysDown = new Set<string>();
  private keysPressedThisFrame = new Set<string>();
  private lockGestureSuppress = false;
  private lockGestureCleanup: (() => void) | null = null;
  settings: ControlSettings = loadSettings();

  constructor() {
    // Stored preferences apply to the shared locomotion state on first load.
    this.publishLocomotionSettings();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  /** Subscribe to a non-repeating gameplay action through the shared key owner. */
  subscribeAction(action: ActionId, listener: () => void) {
    let listeners = this.actionListeners.get(action);
    if (!listeners) { listeners = new Set(); this.actionListeners.set(action, listeners); }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.actionListeners.delete(action);
    };
  }
  /**
   * Subscribe to hold/release phases of an action (for hold-to-open interfaces).
   * "cancel" fires without a release when focus, pointer lock or context is lost.
   */
  subscribeActionPhase(action: ActionId, listener: (phase: ActionPhase) => void) {
    let listeners = this.phaseListeners.get(action);
    if (!listeners) { listeners = new Set(); this.phaseListeners.set(action, listeners); }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        this.phaseListeners.delete(action);
        // A removed consumer must not leave an action marked as held.
        if (this.heldActions.has(action)) {
          this.heldActions.delete(action);
          listener("cancel");
        }
      }
    };
  }

  private cancelHeldActions() {
    if (!this.heldActions.size) return;
    const held = Array.from(this.heldActions.entries());
    this.heldActions.clear();
    for (const [action, codes] of held) {
      codes.clear();
      this.phaseListeners.get(action)?.forEach((fn) => fn("cancel"));
    }
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  getContext() {
    return this.context;
  }

  /** Set the active input context. Clears transient gameplay input when leaving EXPLORATION. */
  setContext(next: InputContext) {
    if (this.context === next) return;
    const prev = this.context;
    this.context = next;
    if (prev === "EXPLORATION" || next !== "EXPLORATION") {
      this.keysDown.clear();
      this.keysPressedThisFrame.clear();
      this.cancelHeldActions();
    }
    this.emit();
  }

  pushContext(next: InputContext) {
    this.contextStack.push(this.context);
    this.setContext(next);
  }

  popContext(fallback: InputContext = "EXPLORATION") {
    const prev = this.contextStack.pop();
    this.setContext(prev ?? fallback);
  }

  /** Attach the active gameplay canvas. Safe to call multiple times. */
  /**
   * Re-derive the gameplay context from the real pointer-lock state without
   * clobbering an open interface context. Component effects re-run on unrelated
   * dependency changes; they must never pull input out of TERMINAL/SURVEY/etc.
   */
  syncContextFromPointerLock() {
    if (
      this.context !== "LOADING" &&
      this.context !== "TRANSITION" &&
      this.context !== "EXPLORATION" &&
      this.context !== "AWAITING_POINTER_LOCK"
    ) {
      return;
    }
    this.setContext(this.isGameplayLocked() ? "EXPLORATION" : "AWAITING_POINTER_LOCK");
  }

  attachCanvas(canvas: HTMLCanvasElement | null) {
    if (this.canvas === canvas) return;
    this.detachCanvasListeners();
    this.canvas = canvas;
    if (canvas) this.attachCanvasListeners(canvas);
  }

  private onPointerLockChange = () => {
    const locked = this.canvas != null && document.pointerLockElement === this.canvas;
    if (!locked) {
      if (this.context === "EXPLORATION") this.setContext("AWAITING_POINTER_LOCK");
      this.keysDown.clear();
      this.keysPressedThisFrame.clear();
      this.cancelHeldActions();
    } else {
      if (this.context === "AWAITING_POINTER_LOCK") this.setContext("EXPLORATION");
    }
    this.emit();
  };

  private onPointerLockError = () => {
    this.clearLockGestureSuppression();
    if (this.context === "EXPLORATION") this.setContext("AWAITING_POINTER_LOCK");
    this.emit();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysDown.clear();
      this.keysPressedThisFrame.clear();
      this.cancelHeldActions();
    }
  };

  private onWindowBlur = () => {
    this.keysDown.clear();
    this.keysPressedThisFrame.clear();
    this.cancelHeldActions();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    this.keysDown.add(e.code);
    this.keysPressedThisFrame.add(e.code);
    if (!this.actionListeners.size && !this.phaseListeners.size) return;
    const target = e.target as HTMLElement | null;
    const typing = !!target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
    if (this.context !== "EXPLORATION" || typing || e.ctrlKey || e.metaKey || e.altKey ||
      document.querySelector('[role="dialog"],.archiveInspectionModal,.archiveInspectionRoot')) return;
    const actions = new Set<ActionId>([
      ...this.actionListeners.keys(),
      ...this.phaseListeners.keys(),
    ]);
    for (const action of actions) {
      if (!this.settings.bindings[action]?.includes(e.code)) continue;
      e.preventDefault();
      this.actionListeners.get(action)?.forEach(listener => listener());
      const phaseSet = this.phaseListeners.get(action);
      if (phaseSet && phaseSet.size) {
        let held = this.heldActions.get(action);
        if (!held) { held = new Set(); this.heldActions.set(action, held); }
        if (!held.has(e.code)) {
          held.add(e.code);
          if (held.size === 1) phaseSet.forEach(listener => listener("down"));
        }
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
    if (!this.heldActions.size) return;
    for (const [action, held] of Array.from(this.heldActions.entries())) {
      if (!held.has(e.code)) continue;
      held.delete(e.code);
      if (held.size === 0) {
        this.heldActions.delete(action);
        this.phaseListeners.get(action)?.forEach(listener => listener("up"));
      }
    }
  };

  private canvasListenersAttached = false;
  private attachCanvasListeners(canvas: HTMLCanvasElement) {
    if (this.canvasListenersAttached) return;
    this.canvasListenersAttached = true;
    document.addEventListener("pointerlockchange", this.onPointerLockChange);
    document.addEventListener("pointerlockerror", this.onPointerLockError);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    window.addEventListener("blur", this.onWindowBlur);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    canvas.addEventListener("contextmenu", this.onContextMenu);
  }

  private detachCanvasListeners() {
    if (!this.canvasListenersAttached) return;
    this.canvasListenersAttached = false;
    document.removeEventListener("pointerlockchange", this.onPointerLockChange);
    document.removeEventListener("pointerlockerror", this.onPointerLockError);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    window.removeEventListener("blur", this.onWindowBlur);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas?.removeEventListener("contextmenu", this.onContextMenu);
    this.clearLockGestureSuppression();
  }

  private onContextMenu = (e: MouseEvent) => {
    if (this.canvas && document.pointerLockElement === this.canvas) e.preventDefault();
  };

  isGameplayLocked() {
    return this.canvas != null && document.pointerLockElement === this.canvas;
  }

  /** True only when gameplay interactions may be dispatched. */
  canDispatchGameplayInteraction() {
    return this.context === "EXPLORATION" && this.isGameplayLocked() && !this.lockGestureSuppress;
  }

  /** True when movement/look input should be applied. */
  canGameplayInput() {
    return this.context === "EXPLORATION" && this.isGameplayLocked();
  }

  /**
   * Request pointer lock as a user gesture. Consumes the acquisition gesture for
   * gameplay interaction dispatch until the gesture ends.
   */
  requestGameplayPointerLock(canvas?: HTMLCanvasElement | null) {
    const target = canvas ?? this.canvas;
    if (!target) return;
    if (document.pointerLockElement === target) return;
    this.beginLockGestureSuppression();
    const result = target.requestPointerLock?.() as unknown;
    if (result && typeof (result as Promise<void>).catch === "function") {
      (result as Promise<void>).catch(() => {
        this.clearLockGestureSuppression();
        if (this.context === "EXPLORATION") this.setContext("AWAITING_POINTER_LOCK");
        this.emit();
      });
    }
  }

  private beginLockGestureSuppression() {
    this.lockGestureSuppress = true;
    this.clearLockGestureSuppressionListeners();
    const clear = () => {
      this.clearLockGestureSuppressionListeners();
      // Defer clearing so the entire gesture (pointerup/click) is consumed before
      // any gameplay interaction can be dispatched from the same user gesture.
      setTimeout(() => {
        this.lockGestureSuppress = false;
      }, 0);
    };
    window.addEventListener("pointerup", clear, true);
    window.addEventListener("click", clear, true);
    window.addEventListener("mouseup", clear, true);
    window.addEventListener("pointercancel", clear, true);
    this.lockGestureCleanup = () => {
      window.removeEventListener("pointerup", clear, true);
      window.removeEventListener("click", clear, true);
      window.removeEventListener("mouseup", clear, true);
      window.removeEventListener("pointercancel", clear, true);
    };
  }

  private clearLockGestureSuppressionListeners() {
    this.lockGestureCleanup?.();
    this.lockGestureCleanup = null;
  }

  private clearLockGestureSuppression() {
    this.lockGestureSuppress = false;
    this.clearLockGestureSuppressionListeners();
  }

  isLockGestureSuppressing() {
    return this.lockGestureSuppress;
  }

  /** True when a physical key code is bound to any gameplay action. */
  isGameplayBindingCode(code: string): boolean {
    const bindings = this.settings.bindings;
    for (const key of Object.keys(bindings) as ActionId[]) {
      if (bindings[key].includes(code)) return true;
    }
    return false;
  }

  /** Label of the action bound to this key, for prompts and HUD text. */
  actionForCode(code: string): ActionId | null {
    const bindings = this.settings.bindings;
    for (const key of Object.keys(bindings) as ActionId[]) {
      if (bindings[key].includes(code)) return key;
    }
    return null;
  }

  isDown(action: ActionId): boolean {
    if (!this.canGameplayInput()) return false;
    const codes = this.settings.bindings[action] ?? [];
    for (const c of codes) if (this.keysDown.has(c)) return true;
    return false;
  }

  /** True when a key for the action went down this frame/tick; caller should consume. */
  consumePressed(action: ActionId): boolean {
    const codes = this.settings.bindings[action] ?? [];
    for (const c of codes) {
      if (this.keysPressedThisFrame.has(c)) {
        this.keysPressedThisFrame.delete(c);
        return true;
      }
    }
    return false;
  }

  /** For non-gameplay contexts (terminals), check raw key press without gameplay gate. */
  consumePressedRaw(action: ActionId): boolean {
    return this.consumePressed(action);
  }

  endFrame() {
    this.keysPressedThisFrame.clear();
  }

  clearAllInput() {
    this.keysDown.clear();
    this.keysPressedThisFrame.clear();
    this.cancelHeldActions();
  }

  bindingLabel(action: ActionId): string {
    const code = this.settings.bindings[action]?.[0];
    if (!code) return "";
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

  saveSettings(next: Partial<ControlSettings>) {
    this.settings = {
      ...this.settings,
      ...next,
      bindings: next.bindings ? cloneBindings(next.bindings) : cloneBindings(this.settings.bindings),
    };
    this.publishLocomotionSettings();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
    this.emit();
  }

  resetSettings() {
    this.settings = { ...DEFAULT_CONTROL_SETTINGS, bindings: cloneBindings(DEFAULT_BINDINGS) };
    this.publishLocomotionSettings();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    this.emit();
  }

  /**
   * Camera-motion strength lives in the shared locomotion state that every case
   * camera already reads, so the Controls setting drives all environments.
   */
  publishLocomotionSettings() {
    locomotionState.cameraMotionStrength = this.settings.cameraMotionStrength;
  }
}

export const inputManager = new InputManager();

if (typeof window !== "undefined") {
  (window as unknown as { __vpInputManager?: InputManager }).__vpInputManager = inputManager;
}
