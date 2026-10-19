class ArchiveAudioController {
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