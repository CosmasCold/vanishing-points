"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./crt.module.css";

/**
 * The physical glass, filled with real DOM.
 *
 * The renderer that owns the terminal projects the four corners of the glass
 * each frame and hands them here as a CSS transform; this component only sizes
 * the surface and draws the raster. Content is laid out in container units, so
 * it scales with the projected screen instead of being fixed to the viewport.
 */

export interface CrtQuadHandle {
  /** `null` hides the surface (screen turned away or off-plane). */
  setQuad: (transform: string | null, width: number, height: number) => void;
}

export interface CrtTheme {
  background: string;
  surface: string;
  text: string;
  dim: string;
  faint: string;
  line: string;
  accent: string;
  alarm: string;
  glow: string;
}

interface CrtScreenFrameProps {
  theme: CrtTheme;
  label: string;
  terminalId: string;
  children: ReactNode;
}

export const CrtScreenFrame = forwardRef<CrtQuadHandle, CrtScreenFrameProps>(function CrtScreenFrame(
  { theme, label, terminalId, children },
  ref,
) {
  const mapRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const last = useRef({ transform: "", width: 0, height: 0 });
  const focusedOnShow = useRef(false);

  useImperativeHandle(
    ref,
    () => ({
      setQuad(transform, width, height) {
        const map = mapRef.current;
        if (!map) return;
        if (!transform) {
          map.style.visibility = "hidden";
          return;
        }
        map.style.visibility = "visible";
        const w = Math.max(2, Math.round(width));
        const h = Math.max(2, Math.round(height));
        if (w !== last.current.width || h !== last.current.height) {
          map.style.width = `${w}px`;
          map.style.height = `${h}px`;
          map.style.setProperty("--crt-w", `${w}px`);
          map.style.setProperty("--crt-h", `${h}px`);
          last.current.width = w;
          last.current.height = h;
        }
        if (transform !== last.current.transform) {
          map.style.transform = transform;
          last.current.transform = transform;
        }
        // Elements inside `visibility: hidden` ignore .focus() on mount, so move
        // focus onto the visible CRT dialog on the first projected frame.
        if (!focusedOnShow.current) {
          focusedOnShow.current = true;
          const screen = screenRef.current;
          if (screen && !screen.contains(document.activeElement)) {
            screen.focus({ preventScroll: true });
          }
        }
      },
    }),
    [],
  );

  useEffect(() => {
    const screen = screenRef.current;
    if (screen && mapRef.current?.style.visibility === "visible") {
      screen.focus({ preventScroll: true });
    }
  }, []);

  if (typeof document === "undefined") return null;

  const themeVars = {
    "--crt-bg": theme.background,
    "--crt-surface": theme.surface,
    "--crt-text": theme.text,
    "--crt-dim": theme.dim,
    "--crt-faint": theme.faint,
    "--crt-line": theme.line,
    "--crt-accent": theme.accent,
    "--crt-alarm": theme.alarm,
    "--crt-glow": theme.glow,
  } as CSSProperties;

  return createPortal(
    <div
      className={`${styles.host} archiveInspectionRoot`}
      data-archive-terminal={terminalId}
      data-archive-terminal-controls={terminalId}
    >
      <div ref={mapRef} className={styles.map} style={{ visibility: "hidden" }}>
        <div
          ref={screenRef}
          className={styles.screen}
          style={themeVars}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          tabIndex={-1}
          data-crt-screen={terminalId}
        >
          <div className={styles.content}>{children}</div>
          <div className={styles.scanlines} aria-hidden="true" />
          <div className={styles.grille} aria-hidden="true" />
          <div className={styles.vignette} aria-hidden="true" />
          <div className={styles.sheen} aria-hidden="true" />
          <div className={styles.curve} aria-hidden="true" />
        </div>
      </div>
    </div>,
    document.body,
  );
});
