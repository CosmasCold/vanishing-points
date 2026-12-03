class ArchiveAudioController {
  private basementVoices: { source: AudioScheduledSourceNode; gain: GainNode; filter: BiquadFilterNode; x: number; z: number; level: number }[] = [];

  /** Plant sources share the Archive audio lifecycle and are silent outside this storey. */
  updateBasementListener(x: number, y: number, z: number) {
    const ctx = this.context;
    if (!ctx || !this.started || y > -8.8 || document.hidden) {
      this.stopBasement();
      return;
    }
    if (!this.basementVoices.length) {
      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      let seed = 42317;
      for (let i = 0; i < samples.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; samples[i] = seed / 2147483648 - 1; }
      const specs = [
        { x: 13.14, z: 2.6, level: .022, frequency: 48, noise: false },
        { x: 17.34, z: 8.55, level: .035, frequency: 180, noise: true },
        { x: 12.44, z: 12.1, level: .025, frequency: 620, noise: true },
        { x: 17.34, z: 18.45, level: .012, frequency: 100, noise: false },
      ];
      for (const spec of specs) {
        const source = spec.noise ? ctx.createBufferSource() : ctx.createOscillator();
        if (source instanceof AudioBufferSourceNode) { source.buffer = noise; source.loop = true; }
        else { source.frequency.value = spec.frequency; source.type = "sine"; }
        const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = spec.frequency * 2; filter.Q.value = .6;
        const gain = ctx.createGain(); gain.gain.value = 0;
        source.connect(filter); filter.connect(gain); gain.connect(ctx.destination); source.start();
        this.basementVoices.push({ source, filter, gain, ...spec });
      }
    }
    for (const voice of this.basementVoices) {
      const distance = Math.hypot(x - voice.x, z - voice.z);
      // Massive vault wall isolates the repositories from plant noise.
      const isolation = x > 23.44 ? .12 : 1;
      voice.gain.gain.setTargetAtTime(voice.level * isolation / (1 + distance * distance / 9), ctx.currentTime, .25);
    }
  }

  stopBasement() {
    for (const voice of this.basementVoices) { voice.source.stop(); voice.source.disconnect(); voice.filter.disconnect(); voice.gain.disconnect(); }
    this.basementVoices = [];
  }
  private audio: HTMLAudioElement | null = null;

  private context: AudioContext | null = null;

  private source:
    | MediaElementAudioSourceNode
    | null = null;

  private masterGain: GainNode | null = null;

  private started = false;

  private initializing = false;

  private gestureHandler:
    | (() => void)
    | null = null;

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
    if (
      this.audio &&
      this.masterGain
    ) {
      return;
    }

    const context =
      this.getAudioContext();

    if (!context) {
      return;
    }

    const audio = new Audio(
      "/audio/archive/archive-room-tone.mp3",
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
      0.0001,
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

  async start() {
    if (
      typeof window === "undefined"
    ) {
      return;
    }

    if (
      this.started ||
      this.initializing
    ) {
      return;
    }

    this.initializing = true;

    this.createGraph();

    if (
      !this.audio ||
      !this.context ||
      !this.masterGain
    ) {
      this.initializing = false;
      return;
    }

    try {
      await this.context.resume();

      await this.audio.play();

      this.started = true;
      this.initializing = false;

      this.fadeIn();

      this.removeGestureListeners();
    } catch {
      this.initializing = false;

      /*
       * If autoplay is blocked, keep listening
       * for a genuine user interaction.
       */
      this.installGestureListeners();
    }
  }

  private installGestureListeners() {
    if (this.gestureHandler) {
      return;
    }

    this.gestureHandler = () => {
      void this.start();
    };

    window.addEventListener(
      "pointerdown",
      this.gestureHandler,
      {
        passive: true,
        capture: true,
      },
    );

    window.addEventListener(
      "keydown",
      this.gestureHandler,
      {
        passive: true,
        capture: true,
      },
    );

    window.addEventListener(
      "touchstart",
      this.gestureHandler,
      {
        passive: true,
        capture: true,
      },
    );
  }

  private removeGestureListeners() {
    if (!this.gestureHandler) {
      return;
    }

    window.removeEventListener(
      "pointerdown",
      this.gestureHandler,
      true,
    );

    window.removeEventListener(
      "keydown",
      this.gestureHandler,
      true,
    );

    window.removeEventListener(
      "touchstart",
      this.gestureHandler,
      true,
    );

    this.gestureHandler = null;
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

    this.masterGain.gain
      .cancelScheduledValues(now);

    this.masterGain.gain.setValueAtTime(
      0.0001,
      now,
    );

    /*
     * Deliberately elevated for the first
     * playback test. We will reduce this
     * after confirming the room tone works.
     */
    this.masterGain.gain
      .exponentialRampToValueAtTime(
        0.18,
        now + 5,
      );
  }

  stop() {
    this.stopBasement();
    if (
      !this.context ||
      !this.masterGain
    ) {
      this.started = false;
      this.initializing = false;
      return;
    }

    const now =
      this.context.currentTime;

    this.masterGain.gain
      .cancelScheduledValues(now);

    this.masterGain.gain.setValueAtTime(
      Math.max(
        0.0001,
        this.masterGain.gain.value,
      ),
      now,
    );

    this.masterGain.gain
      .exponentialRampToValueAtTime(
        0.0001,
        now + 1.2,
      );

    const audio = this.audio;
    this.audio = null;
    this.source = null;
    this.masterGain = null;
    const ctx = this.context;
    this.context = null;

    window.setTimeout(() => {
      try {
        if (audio) {
          audio.pause();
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

      if (ctx) {
        void ctx.close().catch(() => {});
      }
    }, 1250);

    this.started = false;
    this.initializing = false;
  }
}

export const archiveAudio =
  new ArchiveAudioController();
