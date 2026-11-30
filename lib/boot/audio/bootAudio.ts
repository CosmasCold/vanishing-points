export type BootAudioStatus =
  | "offline"
  | "initializing"
  | "online";

type Listener = (
  status: BootAudioStatus,
) => void;

class BootAudioController {
  private audio: HTMLAudioElement | null =
    null;

  private context: AudioContext | null =
    null;

  private source:
    | MediaElementAudioSourceNode
    | null = null;

  private masterGain: GainNode | null =
    null;

  private listeners = new Set<Listener>();

  private started = false;

  private initializing = false;

  private unlocking = false;

  private gestureListenersInstalled =
    false;

  private readyToneTimeout: number | null =
    null;

  private stopGeneration = 0;

  private gestureHandler: (() => void) | null =
    null;

  subscribe(listener: Listener) {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private setStatus(
    status: BootAudioStatus,
  ) {
    for (const listener of this.listeners) {
      listener(status);
    }
  }

  private getAudioContext() {
    if (typeof window === "undefined") {
      return null;
    }

    if (this.context) {
      return this.context;
    }

    const AudioContextConstructor =
      window.AudioContext ||
      (
        window as typeof window & {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;

    if (!AudioContextConstructor) {
      return null;
    }

    this.context =
      new AudioContextConstructor();

    return this.context;
  }

  private createGraph() {
    if (this.audio && this.masterGain) {
      return;
    }

    const context =
      this.getAudioContext();

    if (!context) {
      return;
    }

    const audio = new Audio(
      "/audio/boot/boot-ambience.wav",
    );

    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 1;

    const source =
      context.createMediaElementSource(
        audio,
      );

    const masterGain =
      context.createGain();

    masterGain.gain.setValueAtTime(
      0,
      context.currentTime,
    );

    source.connect(masterGain);
    masterGain.connect(
      context.destination,
    );

    this.audio = audio;
    this.source = source;
    this.masterGain = masterGain;
  }

  async initialize() {
    if (typeof window === "undefined") {
      return;
    }

    if (this.started) {
      this.setStatus("online");
      return;
    }

    if (this.initializing || this.unlocking) {
      return;
    }

    this.initializing = true;
    this.setStatus("initializing");

    this.createGraph();

    if (
      !this.audio ||
      !this.context ||
      !this.masterGain
    ) {
      this.initializing = false;
      this.setStatus("offline");
      return;
    }

    const generation = ++this.stopGeneration;

    try {
      await this.context.resume();

      if (generation !== this.stopGeneration) {
        return;
      }

      await this.audio.play();

      if (generation !== this.stopGeneration) {
        return;
      }

      if (this.initializing !== true && generation !== this.stopGeneration) {
        return;
      }

      this.started = true;
      this.initializing = false;

      if (generation !== this.stopGeneration) {
        this.started = false;
        this.initializing = true;
        return;
      }

      this.fadeIn();
      this.removeGestureListeners();

      if (generation !== this.stopGeneration) {
        this.started = false;
        return;
      }

      this.setStatus("online");

      if (generation !== this.stopGeneration) {
        return;
      }
    } catch {
      if (generation !== this.stopGeneration) {
        return;
      }
      this.initializing = false;
      this.installGestureListeners();
    }
  }

  private async unlockFromInteraction() {
    if (this.started) {
      return;
    }

    if (this.initializing || this.unlocking) {
      return;
    }

    if (
      !this.audio ||
      !this.context ||
      !this.masterGain
    ) {
      this.createGraph();
    }

    if (
      !this.audio ||
      !this.context ||
      !this.masterGain
    ) {
      return;
    }

    this.unlocking = true;

    const generation = ++this.stopGeneration;

    try {
      await this.context.resume();

      if (generation !== this.stopGeneration) {
        return;
      }

      await this.audio.play();

      if (generation !== this.stopGeneration) {
        return;
      }

      this.started = true;
      this.unlocking = false;

      if (generation !== this.stopGeneration) {
        this.started = false;
        this.unlocking = true;
        return;
      }

      this.fadeIn();
      this.removeGestureListeners();

      if (generation !== this.stopGeneration) {
        this.started = false;
        return;
      }

      this.setStatus("online");

      if (generation !== this.stopGeneration) {
        return;
      }
    } catch {
      if (generation !== this.stopGeneration) {
        return;
      }
      this.unlocking = false;
      /*
       * Leave the listener active.
       * A later interaction can try again.
       */
    }
  }

  private installGestureListeners(): void {
    if (this.gestureListenersInstalled || this.gestureHandler) {
      return;
    }

    this.gestureListenersInstalled = true;

    const handler = () => {
      void this.unlockFromInteraction();
    };

    this.gestureHandler = handler;

    window.addEventListener(
      "pointerdown",
      handler,
      {
        passive: true,
        capture: true,
      },
    );

    window.addEventListener(
      "keydown",
      handler,
      {
        passive: true,
        capture: true,
      },
    );

    window.addEventListener(
      "touchstart",
      handler,
      {
        passive: true,
        capture: true,
      },
    );
  }

  private removeGestureListeners(): void {
    if (!this.gestureHandler) {
      this.gestureListenersInstalled = false;
      return;
    }

    const handler = this.gestureHandler;

    window.removeEventListener(
      "pointerdown",
      handler,
      {
        capture: true,
      } as EventListenerOptions,
    );

    window.removeEventListener(
      "keydown",
      handler,
      {
        capture: true,
      } as EventListenerOptions,
    );

    window.removeEventListener(
      "touchstart",
      handler,
      {
        capture: true,
      } as EventListenerOptions,
    );

    this.gestureHandler = null;
    this.gestureListenersInstalled = false;
  }

  private fadeIn() {
    if (
      !this.context ||
      !this.masterGain
    ) {
      return;
    }

    const now =
      this.context.currentTime;

    this.masterGain.gain.cancelScheduledValues(
      now,
    );

    this.masterGain.gain.setValueAtTime(
      0,
      now,
    );

    this.masterGain.gain.linearRampToValueAtTime(
      0.18,
      now + 3,
    );
  }

  fadeOut(durationSeconds = 1.2): Promise<void> {
    if (this.readyToneTimeout !== null) {
      window.clearTimeout(this.readyToneTimeout);
      this.readyToneTimeout = null;
    }

    if (!this.context || !this.masterGain) {
      this.stop();
      return Promise.resolve();
    }

    const now = this.context.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0, now + durationSeconds);

    return new Promise<void>((resolve) => {
      window.setTimeout(() => {
        this.stop();
        resolve();
      }, Math.round(durationSeconds * 1000));
    });
  }

  stop(): void {
    this.removeGestureListeners();

    ++this.stopGeneration;

    if (this.readyToneTimeout !== null) {
      window.clearTimeout(
        this.readyToneTimeout,
      );
      this.readyToneTimeout = null;
    }

    const audio = this.audio;

    if (this.context && this.masterGain) {
      const now =
        this.context.currentTime;

      this.masterGain.gain.cancelScheduledValues(
        now,
      );

      this.masterGain.gain.setValueAtTime(
        0,
        now,
      );
    }

    try {
      audio?.pause();

      if (audio) {
        audio.currentTime = 0;
        audio.removeAttribute("src");
        audio.src = "";
        audio.load();
      }
    } catch {
      /*
       * Audio cleanup must never interfere
       * with navigation.
       */
    }

    this.audio = null;
    this.source = null;
    this.masterGain = null;

    if (this.context) {
      void this.context.close().catch(() => {});
      this.context = null;
    }

    this.started = false;
    this.initializing = false;
    this.unlocking = false;

    this.setStatus("offline");
  }

  /*
   * Procedural diagnostic beeps have been removed in favor of quiet,
   * natural acoustic ambience. Stubbed as no-ops to preserve interface stability.
   */
  async playInitializationTone(): Promise<void> {}

  async playReadyTone(): Promise<void> {}

  private async playSystemTone({
    startFrequency,
    endFrequency,
    duration,
    volume,
    harmonic,
  }: {
    startFrequency: number;
    endFrequency: number;
    duration: number;
    volume: number;
    harmonic: number;
  }) {
    if (!this.context) {
      return;
    }

    try {
      await this.context.resume();

      const now =
        this.context.currentTime;

      const oscillator =
        this.context.createOscillator();

      const harmonicOscillator =
        this.context.createOscillator();

      const gain =
        this.context.createGain();

      const harmonicGain =
        this.context.createGain();

      const output =
        this.context.createGain();

      oscillator.type = "sine";
      harmonicOscillator.type = "sine";

      oscillator.frequency.setValueAtTime(
        startFrequency,
        now,
      );

      oscillator.frequency.exponentialRampToValueAtTime(
        endFrequency,
        now + duration,
      );

      harmonicOscillator.frequency.setValueAtTime(
        startFrequency * 2,
        now,
      );

      harmonicOscillator.frequency.exponentialRampToValueAtTime(
        endFrequency * 2,
        now + duration,
      );

      harmonicGain.gain.setValueAtTime(
        0.0001,
        now,
      );

      harmonicGain.gain.exponentialRampToValueAtTime(
        volume * harmonic,
        now + 0.012,
      );

      harmonicGain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + duration,
      );

      gain.gain.setValueAtTime(
        0.0001,
        now,
      );

      gain.gain.exponentialRampToValueAtTime(
        volume,
        now + 0.014,
      );

      gain.gain.exponentialRampToValueAtTime(
        volume * 0.22,
        now + duration * 0.68,
      );

      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + duration,
      );

      output.gain.setValueAtTime(
        0.82,
        now,
      );

      oscillator.connect(gain);
      harmonicOscillator.connect(
        harmonicGain,
      );

      gain.connect(output);
      harmonicGain.connect(output);

      output.connect(
        this.context.destination,
      );

      oscillator.start(now);
      harmonicOscillator.start(now);

      oscillator.stop(
        now + duration + 0.025,
      );

      harmonicOscillator.stop(
        now + duration + 0.025,
      );
    } catch {
      /*
       * System tones are decorative.
       * Audio failure must never stop boot.
       */
    }
  }
}

export const bootAudio =
  new BootAudioController();
