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

  private gestureListenersInstalled =
    false;

  private readyToneTimeout: number | null =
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

    if (this.initializing) {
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

    try {
      await this.context.resume();
      await this.audio.play();

      this.started = true;
      this.initializing = false;

      this.fadeIn();
      this.removeGestureListeners();

      this.setStatus("online");
    } catch {
      this.initializing = false;
      this.installGestureListeners();
    }
  }

  private async unlockFromInteraction() {
    if (this.started) {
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

    try {
      await this.context.resume();
      await this.audio.play();

      this.started = true;

      this.fadeIn();
      this.removeGestureListeners();

      this.setStatus("online");
    } catch {
      /*
       * Leave the listener active.
       * A later interaction can try again.
       */
    }
  }

  private installGestureListeners() {
    if (this.gestureListenersInstalled) {
      return;
    }

    this.gestureListenersInstalled = true;

    const handler = () => {
      void this.unlockFromInteraction();
    };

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

  private removeGestureListeners() {
    /*
     * The handlers become inert after
     * `started` becomes true.
     */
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

  stop() {
    if (this.readyToneTimeout !== null) {
      window.clearTimeout(
        this.readyToneTimeout,
      );
      this.readyToneTimeout = null;
    }

    const audio = this.audio;

    /*
     * Boot ambience must not leak into the
     * Archive room. Stop it immediately rather
     * than fading across the scene transition.
     */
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
      }
    } catch {
      /*
       * Audio cleanup must never interfere
       * with navigation.
       */
    }

    this.started = false;
    this.initializing = false;

    this.setStatus("offline");
  }

  async playInitializationTone() {
    await this.playSystemTone({
      startFrequency: 360,
      endFrequency: 385,
      duration: 0.12,
      volume: 0.018,
      harmonic: 0.32,
    });
  }

  async playReadyTone() {
    await this.playSystemTone({
      startFrequency: 430,
      endFrequency: 470,
      duration: 0.18,
      volume: 0.024,
      harmonic: 0.28,
    });

    this.readyToneTimeout =
      window.setTimeout(() => {
        this.readyToneTimeout = null;

        if (!this.started) {
          return;
        }

        void this.playSystemTone({
          startFrequency: 570,
          endFrequency: 610,
          duration: 0.22,
          volume: 0.018,
          harmonic: 0.20,
        });
      }, 125);
  }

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
