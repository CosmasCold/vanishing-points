"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { bootAudio } from "@/lib/boot/audio/bootAudio";
import RainLayer from "@/components/boot/RainLayer";

type LoadingScreenProps = {
  ready: boolean;
  onEnter?: () => void;
};

export default function LoadingScreen({
  ready,
  onEnter,
}: LoadingScreenProps) {
  const [showInvitation, setShowInvitation] = useState(false);
  const [exiting, setExiting] = useState(false);
  const transitionStartedRef = useRef(false);

  /*
   * Initialize nocturnal exterior atmosphere as soon as the opening mounts.
   * bootAudio handles autoplay unlock gracefully via gesture listeners.
   */
  useEffect(() => {
    void bootAudio.initialize();

    return () => {
      // If unmounted without entering the Archive, ensure cleanup
      if (!transitionStartedRef.current) {
        bootAudio.stop();
      }
    };
  }, []);

  /*
   * Once readiness checks settle, reveal the quiet archival entry invitation.
   */
  useEffect(() => {
    if (!ready) return;

    const timer = window.setTimeout(() => {
      setShowInvitation(true);
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [ready]);

  const enterArchive = useCallback(() => {
    if (!ready || exiting || transitionStartedRef.current) {
      return;
    }

    transitionStartedRef.current = true;
    setExiting(true);

    /*
     * Implement a natural audio crossfade:
     * The nocturnal exterior audio ramps down smoothly over 1.2s rather than
     * cutting abruptly to silence.
     */
    void bootAudio.fadeOut(1.2);

    /*
     * Coordinate with the visual dissolve:
     * At 950ms the screen reaches the dark threshold, and the Archive mounts.
     */
    window.setTimeout(() => {
      onEnter?.();
    }, 950);
  }, [ready, exiting, onEnter]);

  /*
   * Keydown and pointerdown entry listeners once ready.
   */
  useEffect(() => {
    if (!ready || !onEnter || exiting) {
      return;
    }

    const handleGlobalInteraction = (event: Event) => {
      // Allow keydown (except modifier keys alone) or pointerdown to proceed
      if (event.type === "keydown") {
        const keyEvent = event as KeyboardEvent;
        if (["Shift", "Control", "Alt", "Meta"].includes(keyEvent.key)) {
          return;
        }
      }
      enterArchive();
    };

    window.addEventListener("pointerdown", handleGlobalInteraction, { once: true });
    window.addEventListener("keydown", handleGlobalInteraction, { once: true });

    return () => {
      window.removeEventListener("pointerdown", handleGlobalInteraction);
      window.removeEventListener("keydown", handleGlobalInteraction);
    };
  }, [ready, onEnter, exiting, enterArchive]);

  return (
    <main
      className={[
        "boot-screen",
        ready ? "boot-screen--ready" : "",
        exiting ? "boot-screen--exiting" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="The Archive — Vanishing Points"
    >
      <div className="boot-environment" />
      <div className="boot-atmosphere" />
      <RainLayer className="boot-foreground-rain" aria-hidden="true" />

      {/* Institutional archival header */}
      <header className="boot-header">
        <div className="boot-header__left">THE ARCHIVE</div>
        <div className="boot-header__center">RESEARCH DIVISION</div>
        <div className="boot-header__right">CARREL 7-B</div>
      </header>

      {/* Hero archival title treatment */}
      <section className="boot-title boot-title--visible" aria-label="Vanishing Points">
        <div className="boot-title__pretitle">OREGON HISTORICAL COMMISSION</div>
        <h1 className="boot-title__main">VANISHING POINTS</h1>
        <div className="boot-title__rule" />
        <div className="boot-title__subtitle">
          AN ARCHIVE OF OBSERVATION <span>·</span> RECORD <span>·</span> CONTRADICTION
        </div>

        {/* Quiet archival invitation */}
        <div
          className={[
            "boot-invitation",
            showInvitation ? "boot-invitation--visible" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <button
            type="button"
            className="boot-enter-button"
            onClick={(e) => {
              e.stopPropagation();
              enterArchive();
            }}
            aria-label="Enter the Archive"
          >
            <span className="boot-enter-label">ENTER THE ARCHIVE</span>
            <span className="boot-enter-prompt">PRESS ANY KEY OR CLICK TO ENTER</span>
          </button>
        </div>
      </section>

      {/* Institutional archival footer */}
      <footer className="boot-footer">
        <div className="boot-footer__left">HISTORICAL RECORDS COLLECTION</div>
        <div className="boot-footer__right">14 MARCH 1942</div>
      </footer>

      {/* Cinematic dissolve overlay */}
      <div className="boot-exit-fade" aria-hidden="true" />
    </main>
  );
}