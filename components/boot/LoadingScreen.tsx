"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  bootAudio,
  type BootAudioStatus,
} from "@/lib/boot/audio/bootAudio";

import RainLayer from "@/components/boot/RainLayer";

type TaskState =
  | "pending"
  | "running"
  | "complete";

type LoadingTask = {
  id: string;
  label: string;
  state: TaskState;
};

type LoadingScreenProps = {
  tasks: LoadingTask[];
  audioStatus: BootAudioStatus;
  ready: boolean;
  onEnter?: () => void;
};

export default function LoadingScreen({
  tasks,
  audioStatus,
  ready,
  onEnter,
}: LoadingScreenProps) {
  const [
    showTitle,
    setShowTitle,
  ] = useState(false);

  const [
    showReady,
    setShowReady,
  ] = useState(false);

  const [
    exiting,
    setExiting,
  ] = useState(false);

  /*
   * Start the boot ambience as soon as the
   * loading screen mounts.
   *
   * bootAudio handles autoplay restrictions
   * internally and installs its own gesture
   * recovery listeners when necessary.
   */
  useEffect(() => {
    void bootAudio.initialize();

    return () => {
      /*
       * If LoadingScreen is unmounted without
       * entering the Archive, make sure the boot
       * ambience cannot leak into another scene.
       */
      bootAudio.stop();
    };
  }, []);

  useEffect(() => {
    if (!ready) {
      const resetTimer =
        window.setTimeout(() => {
          setShowTitle(false);
          setShowReady(false);
          setExiting(false);
        }, 0);

      return () => {
        window.clearTimeout(resetTimer);
      };
    }

    /*
     * The ready tone belongs to the moment the
     * initialization sequence completes.
     */
    void bootAudio.playReadyTone();

    const readyTimer =
      window.setTimeout(() => {
        setShowReady(true);
      }, 450);

    const titleTimer =
      window.setTimeout(() => {
        setShowTitle(true);
      }, 1250);

    return () => {
      window.clearTimeout(
        readyTimer,
      );

      window.clearTimeout(
        titleTimer,
      );
    };
  }, [ready]);

  const enterArchive = useCallback(() => {
    if (!ready || exiting) {
      return;
    }

    setExiting(true);

    /*
     * The boot ambience is deliberately stopped
     * at the beginning of the transition.
     *
     * bootAudio.stop() immediately sets the master
     * gain to zero, pauses the WAV, and resets its
     * playback position.
     */
    bootAudio.stop();

    window.setTimeout(() => {
      onEnter?.();
    }, 1100);
  }, [
    ready,
    exiting,
    onEnter,
  ]);

  useEffect(() => {
    if (!ready || !onEnter || exiting) {
      return;
    }

    const timeout =
      window.setTimeout(() => {
        window.addEventListener(
          "pointerdown",
          enterArchive,
          {
            once: true,
          },
        );

        window.addEventListener(
          "keydown",
          enterArchive,
          {
            once: true,
          },
        );
      }, 1900);

    return () => {
      window.clearTimeout(timeout);

      window.removeEventListener(
        "pointerdown",
        enterArchive,
      );

      window.removeEventListener(
        "keydown",
        enterArchive,
      );
    };
  }, [
    ready,
    onEnter,
    exiting,
    enterArchive,
  ]);

  const audioLabel =
    useMemo(() => {
      switch (audioStatus) {
        case "online":
          return "AUDIO CHANNEL ONLINE";

        case "initializing":
          return "AUDIO CHANNEL INITIALIZING";

        default:
          return "AUDIO CHANNEL OFFLINE";
      }
    }, [audioStatus]);

  return (
    <main
      className={[
        "boot-screen",
        ready
          ? "boot-screen--ready"
          : "",
        exiting
          ? "boot-screen--exiting"
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="The Archive"
    >
      <div
        className="boot-environment"
      />

      <div
        className="boot-atmosphere"
      />

      <RainLayer
        className="boot-foreground-rain"
        aria-hidden="true"
      />

      <header className="boot-header">
        <div className="boot-header__left">
          THE ARCHIVE
        </div>

        <div className="boot-header__center">
          ARCHIVE SYSTEM INITIALIZATION
        </div>

        <div className="boot-header__right">
          {audioLabel}
        </div>
      </header>

      <section
        className="boot-status"
        aria-label="Archive initialization status"
      >
        <div className="boot-status__eyebrow">
          ARCHIVE ENVIRONMENT
        </div>

        <div className="boot-status__heading">
          ESTABLISHING ACCESS
        </div>

        <div className="boot-status__description">
          Verifying records, persistence,
          and observation systems.
        </div>

        <div className="boot-status__rule" />

        <div className="boot-tasks">
          {tasks.map((task) => (
            <div
              key={task.id}
              className={`boot-task boot-task--${task.state}`}
            >
              <span className="boot-task__marker">
                {task.state ===
                "complete"
                  ? "●"
                  : task.state ===
                      "running"
                    ? "◉"
                    : "○"}
              </span>

              <span className="boot-task__label">
                {task.label}
              </span>

              <span className="boot-task__state">
                {task.state ===
                "complete"
                  ? "VERIFIED"
                  : task.state ===
                      "running"
                    ? "CHECKING"
                    : "WAITING"}
              </span>
            </div>
          ))}
        </div>

        <div
          className={[
            "boot-status__bottom",
            showReady
              ? "boot-status__bottom--visible"
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <span>
            ARCHIVE ACCESS ESTABLISHED
          </span>

          <span className="boot-status__bottom-code">
            7-B
          </span>
        </div>
      </section>

      <section
        className={[
          "boot-title",
          showTitle
            ? "boot-title--visible"
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-hidden={!showTitle}
      >
        <div className="boot-title__pretitle">
          THE ARCHIVE PRESENTS
        </div>

        <div
          className="boot-title__main"
          data-title="VANISHING POINTS"
        >
          VANISHING POINTS
        </div>

        <div className="boot-title__rule" />

        <div className="boot-title__subtitle">
          AN ARCHIVE OF OBSERVATION
          <span>·</span>
          RECORD
          <span>·</span>
          CONTRADICTION
        </div>
      </section>

      <footer className="boot-footer">
        <div>
          ARCHIVE ENVIRONMENT
        </div>

        <div>
          {exiting
            ? "CONNECTING"
            : ready
              ? "ACCESS ESTABLISHED"
              : "ACCESS PENDING"}
        </div>
      </footer>

      <div
        className="boot-exit-fade"
        aria-hidden="true"
      />
    </main>
  );
}