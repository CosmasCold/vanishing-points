/**
 * VP Field Survey Instrument — Modern Dark-Mode OLED Theme.
 *
 * Calibrated specifically for `rdDisplayLift` in `TabletPresenter.tsx`:
 * deep obsidian bases stay near true black while hairline glass highlights,
 * cool ice-cyan instrumentation, and warm archival brass accents glow crisply
 * without blooming out text or thin vector strokes.
 */
export const TABLET_THEME = {
  // Core OLED surfaces
  BG: "#05080c",
  BG_ELEVATED: "#090f16",
  SURFACE: "#0b121a",
  SURFACE_HIGH: "#111b26",
  GLASS_TOP: "rgba(15, 25, 35, 0.88)",
  GLASS_BOT: "rgba(7, 12, 18, 0.94)",
  GLASS_SPECULAR: "rgba(210, 236, 248, 0.09)",

  // Hairlines & framing
  LINE: "rgba(128, 174, 198, 0.24)",
  LINE_SOFT: "rgba(116, 160, 184, 0.13)",
  LINE_STRONG: "rgba(118, 206, 224, 0.42)",

  // Brand & semantic accents (Ice-Cyan instrumentation + Archival Brass metadata)
  ACCENT: "#62cfe0",
  ACCENT_SOFT: "rgba(98, 207, 224, 0.14)",
  ACCENT_GLOW: "rgba(98, 207, 224, 0.36)",
  WARM: "#dba962",
  WARM_SOFT: "rgba(219, 169, 98, 0.14)",

  // Typography hierarchy
  TEXT: "#ebf1f6",
  MUTED: "#8da2b0",
  DIM: "#526573",

  // Status indicators
  OK: "#5ed19a",
  OK_SOFT: "rgba(94, 209, 154, 0.12)",
  WARN: "#e09f4f",
  WARN_SOFT: "rgba(224, 159, 79, 0.14)",
  DANGER: "#dd6b5c",
  DANGER_SOFT: "rgba(221, 107, 92, 0.14)",

  // Legacy-compatible surface slots
  HEADER_BG: "#070c11",
  BAR_BG: "#080e14",
  LOG_BG: "#070c12",
  SIDEBAR_BG: "#070c12",
  DETAIL_BG: "#05090e",
  FIELD_BG: "#060b10",
  AMBER_RULE: "rgba(219, 169, 98, 0.42)",
  BTN_HOVER_BG: "rgba(98, 207, 224, 0.10)",
  BTN_PRESSED_BG: "rgba(98, 207, 224, 0.18)",
  BTN_HOVER_BORDER: "rgba(126, 214, 228, 0.46)",
} as const;

export const TABLET_SANS = `"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`;
export const TABLET_MONO = `"JetBrains Mono", "Cascadia Mono", Consolas, Menlo, "SF Mono", monospace`;

export const sansFont = (size: number, weight = 400) => `${weight} ${size}px ${TABLET_SANS}`;
export const monoFont = (size: number, weight = 400) => `${weight} ${size}px ${TABLET_MONO}`;