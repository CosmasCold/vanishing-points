"use client";

import styles from "./CrtChrome.module.css";

/**
 * Monochrome institutional graphics shared by every terminal.
 * Drawn on a 16-unit grid so the marks stay crisp at CRT raster sizes.
 */

export type CrtIconName =
  | "file"
  | "folder"
  | "search"
  | "lock"
  | "person"
  | "terminal"
  | "incident"
  | "photo"
  | "survey"
  | "chevron"
  | "caret";

export function CrtIcon({ name, size = 1.5 }: { name: CrtIconName; size?: number }) {
  const common = {
    width: `${size}cqw`,
    height: `${size}cqw`,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1,
    "aria-hidden": true as const,
    className: styles.icon,
  };
  switch (name) {
    case "file":
      return (
        <svg {...common}>
          <path d="M3.5 2.5h5l4 4v7h-9z" />
          <path d="M8.5 2.5v4h4" />
        </svg>
      );
    case "folder":
      return (
        <svg {...common}>
          <path d="M2.5 4.5h4l1.5 2h5.5v7h-11z" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="3.6" />
          <path d="M9.7 9.7 13.5 13.5" />
        </svg>
      );
    case "lock":
      return (
        <svg {...common}>
          <rect x="4" y="7" width="8" height="6" />
          <path d="M6 7V5.2a2 2 0 0 1 4 0V7" />
        </svg>
      );
    case "person":
      return (
        <svg {...common}>
          <circle cx="8" cy="5.5" r="2.3" />
          <path d="M3.8 13.2c0-2.4 1.9-4 4.2-4s4.2 1.6 4.2 4" />
        </svg>
      );
    case "terminal":
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="11" height="9" />
          <path d="M4.8 7l1.8 1.6-1.8 1.6M8.6 10.4h3" />
        </svg>
      );
    case "incident":
      return (
        <svg {...common}>
          <path d="M8 2.6 14 13H2z" />
          <path d="M8 6.4v3.1M8 11.2v.4" />
        </svg>
      );
    case "photo":
      return (
        <svg {...common}>
          <rect x="2.5" y="4.5" width="11" height="8" />
          <path d="M2.5 10.5 6 7.6l2.2 1.9 2-1.6 3.2 2.6" />
          <circle cx="10.8" cy="6.7" r="0.9" />
        </svg>
      );
    case "survey":
      return (
        <svg {...common}>
          <path d="M2.5 13.5V4l4.5-1.6V13M7 13V6.2l6.5-1.6v8.9" />
          <path d="M2 13.5h12" />
        </svg>
      );
    case "chevron":
      return (
        <svg {...common}>
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      );
    case "caret":
      return (
        <svg {...common}>
          <path d="M5 6.5 8 9.5l3-3" />
        </svg>
      );
  }
}

/** The institution's press mark: an aperture over a keystone. */
export function CrtInstitutionMark({ size = 3.4 }: { size?: number }) {
  return (
    <svg
      width={`${size}cqw`}
      height={`${size}cqw`}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.15}
      className={styles.mark}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="13" />
      <circle cx="16" cy="16" r="8.4" opacity={0.55} />
      <path d="M12.4 9.6h7.2l-1 12.8h-5.2z" />
      <path d="M3 16h4.2M24.8 16H29M16 3v3.4M16 25.6V29" opacity={0.7} />
      <path d="M12.4 22.4h7.2" />
    </svg>
  );
}

/** Blinking hardware caret. CSS only, and still under reduced motion. */
export function CrtCursor({ className }: { className?: string }) {
  return <span className={`${styles.cursor} ${className ?? ""}`} aria-hidden="true" />;
}

/** Segmented instrument bar, used for physical condition read-outs. */
export function CrtMeter({ value, segments = 12, tone = "normal" }: { value: number; segments?: number; tone?: "normal" | "alarm" }) {
  const filled = Math.round(Math.min(1, Math.max(0, value)) * segments);
  return (
    <span className={`${styles.meter} ${tone === "alarm" ? styles.meterAlarm : ""}`} aria-hidden="true">
      {Array.from({ length: segments }, (_, index) => (
        <span key={index} className={index < filled ? styles.meterOn : styles.meterOff} />
      ))}
    </span>
  );
}

/** Inline photographic plate with its register caption. */
export function CrtPlate({ src, alt, plate, caption }: { src: string; alt: string; plate: string; caption: string }) {
  return (
    <figure className={styles.plate}>
      <div className={styles.plateFrame}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" decoding="async" />
      </div>
      <figcaption className={styles.plateCaption}>
        <span>{plate}</span>
        <span>{caption}</span>
      </figcaption>
    </figure>
  );
}
