/**
 * Godot TabletTheme palette/fonts, ported verbatim from
 * rugged-field-tablet/addons/rugged_tablet/src/tablet_theme.gd.
 * Colours are the authored sRGB hexes / linear values from that file.
 */
export const TABLET_THEME = {
  BG: "#0a1014",
  SURFACE: "#101a20",
  SURFACE_HIGH: "#16242c",
  LINE: "rgba(61,93,105,0.75)", // Color(0.239,0.365,0.412,0.75)
  LINE_SOFT: "rgba(61,93,105,0.35)",
  ACCENT: "#7ad6de",
  WARM: "#e2b26c",
  TEXT: "#ecf0ec",
  MUTED: "#96a8ac",
  DIM: "#6b7c81",
  OK: "#8fe0b4",
  WARN: "#e8a45e",
  DANGER: "#e07a68",
  HEADER_BG: "#0c1519",
  BAR_BG: "#0e181d",
  LOG_BG: "#0b1418",
  SIDEBAR_BG: "#0d171c",
  DETAIL_BG: "#0a1216",
  FIELD_BG: "#0c1519",
  AMBER_RULE: "rgba(226,178,108,0.55)", // Color(0.886,0.698,0.424,0.55)
  BTN_HOVER_BG: "#1d3038",
  BTN_PRESSED_BG: "rgba(74,153,163,0.28)", // Color(0.29,0.60,0.64,0.28)
  BTN_HOVER_BORDER: "rgba(140,199,209,0.6)",
} as const;

/** Godot SystemFont stacks (tablet_theme.gd sans()/mono()). */
export const TABLET_SANS = `"Segoe UI", Inter, "Helvetica Neue", Arial, sans-serif`;
export const TABLET_MONO = `"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace`;

export const sansFont = (size: number, weight = 400) => `${weight} ${size}px ${TABLET_SANS}`;
export const monoFont = (size: number, weight = 400) => `${weight} ${size}px ${TABLET_MONO}`;
