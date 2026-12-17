import type { CSSProperties } from "react";

export const vpTheme = {
  color: {
    // Core surfaces
    obsidian: "#0a0c0e",
    surface: "rgba(15, 17, 20, 0.94)",
    surfaceElevated: "rgba(22, 25, 29, 0.92)",
    surfaceSubtle: "rgba(255, 252, 245, 0.028)",
    surfaceHover: "rgba(232, 226, 213, 0.055)",
    surfaceActive: "rgba(201, 154, 69, 0.09)",

    // Ink & paper
    text: "#eae4d7",
    textSecondary: "rgba(234, 228, 215, 0.72)",
    textMuted: "rgba(210, 202, 188, 0.48)",
    textDim: "rgba(190, 182, 168, 0.32)",

    // Hairlines & registration marks
    border: "rgba(232, 226, 213, 0.11)",
    borderStrong: "rgba(232, 226, 213, 0.24)",
    borderFaint: "rgba(232, 226, 213, 0.06)",

    // Surgical accents
    amber: "#c99a45",
    amberBright: "#dfb462",
    amberLine: "rgba(201, 154, 69, 0.45)",
    amberWash: "rgba(201, 154, 69, 0.10)",
    danger: "#d47a5e",
    dangerLine: "rgba(212, 122, 94, 0.45)",
    dangerWash: "rgba(212, 122, 94, 0.10)",
    sage: "#8ca393",
  },
  font: {
    editorial: 'var(--font-survey-display), "Cormorant Garamond", "Iowan Old Style", Georgia, serif',
    ui: 'var(--font-inter), "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    mono: 'var(--font-jetbrains-mono), "JetBrains Mono", "IBM Plex Mono", ui-monospace, Menlo, monospace',
  },
  space: {
    xs: 6,
    sm: 10,
    md: 18,
    lg: 28,
    xl: 44,
  },
  transition: "all 180ms cubic-bezier(0.22, 1, 0.36, 1)",
  transitionSlow: "all 320ms cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

// Preserved legacy exports for backward compatibility across the codebase
export const vpPanelStyle: CSSProperties = {
  background: vpTheme.color.surface,
  border: `1px solid ${vpTheme.color.border}`,
  color: vpTheme.color.text,
  boxShadow: "0 24px 72px rgba(0, 0, 0, 0.55)",
};

export const vpTitleStyle: CSSProperties = {
  fontFamily: vpTheme.font.editorial,
  fontSize: 32,
  fontWeight: 400,
  letterSpacing: "0.02em",
  lineHeight: 1.08,
  color: vpTheme.color.text,
};

export const vpSectionStyle: CSSProperties = {
  fontFamily: vpTheme.font.mono,
  fontSize: 10,
  fontWeight: 500,
  letterSpacing: "0.22em",
  textTransform: "uppercase",
  color: vpTheme.color.textMuted,
};

export const vpMetaStyle: CSSProperties = {
  fontFamily: vpTheme.font.mono,
  fontSize: 11,
  letterSpacing: "0.06em",
  color: vpTheme.color.textSecondary,
};

export const vpButtonStyle: CSSProperties = {
  fontFamily: vpTheme.font.mono,
  fontSize: 11,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: vpTheme.color.text,
  background: vpTheme.color.surfaceSubtle,
  border: `1px solid ${vpTheme.color.border}`,
  padding: "10px 14px",
  cursor: "pointer",
  textAlign: "left",
  transition: vpTheme.transition,
};

export const vpDividerStyle: CSSProperties = {
  border: "none",
  borderTop: `1px solid ${vpTheme.color.border}`,
  margin: "18px 0 24px 0",
};

export const vpGlobalStyles = `
  @keyframes vpFadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes vpSlideIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes vpPulse {
    0%, 100% { border-color: rgba(201, 154, 69, 0.9); box-shadow: 0 0 0 0 rgba(201, 154, 69, 0.25); }
    50% { border-color: rgba(223, 180, 98, 1); box-shadow: 0 0 0 4px rgba(201, 154, 69, 0.08); }
  }
  @keyframes vpAperture {
    from { transform: scaleX(0); opacity: 0.2; }
    to { transform: scaleX(1); opacity: 1; }
  }
  @keyframes vpStamp {
    0% { transform: scale(1.18) rotate(-6deg); opacity: 0; }
    60% { transform: scale(0.96) rotate(2deg); opacity: 1; }
    100% { transform: scale(1) rotate(0deg); opacity: 1; }
  }

  .vp-root {
    animation: vpFadeIn 240ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  .vp-stage-enter {
    animation: vpSlideIn 260ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .vp-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
  .vp-scroll::-webkit-scrollbar-track { background: transparent; }
  .vp-scroll::-webkit-scrollbar-thumb { background: rgba(232, 226, 213, 0.16); }
  .vp-scroll::-webkit-scrollbar-thumb:hover { background: rgba(201, 154, 69, 0.5); }

  .vp-rail-btn {
    position: relative;
    display: flex;
    align-items: baseline;
    gap: 14px;
    width: 100%;
    padding: 12px 18px;
    margin: 2px 0;
    background: transparent;
    border: none;
    border-radius: 12px;
    color: rgba(234, 228, 215, 0.62);
    text-align: left;
    cursor: pointer;
    transition: all 200ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .vp-rail-btn:nth-child(1) { transform: translateX(0px); }
  .vp-rail-btn:nth-child(2) { transform: translateX(6px); }
  .vp-rail-btn:nth-child(3) { transform: translateX(10px); }
  .vp-rail-btn:nth-child(4) { transform: translateX(12px); }
  .vp-rail-btn:nth-child(5) { transform: translateX(10px); }
  .vp-rail-btn:nth-child(6) { transform: translateX(6px); }
  .vp-rail-btn:hover {
    color: #eae4d7;
    background: rgba(234, 228, 215, 0.05);
    transform: translateX(18px);
  }
  .vp-rail-btn.active {
    color: #eae4d7;
    background: rgba(201, 154, 69, 0.10);
    box-shadow: 0 0 0 1px rgba(201, 154, 69, 0.28), 0 8px 24px rgba(0, 0, 0, 0.35);
  }
  .vp-rail-btn.active .vp-rail-idx {
    color: #c99a45;
  }

  .vp-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 9px 16px;
    font-family: ${vpTheme.font.mono};
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: ${vpTheme.color.text};
    background: rgba(234, 228, 215, 0.045);
    border: none;
    border-radius: 999px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 2px 8px rgba(0, 0, 0, 0.25);
    cursor: pointer;
    transition: ${vpTheme.transition};
  }
  .vp-btn:hover {
    background: rgba(234, 228, 215, 0.09);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 4px 14px rgba(0, 0, 0, 0.3);
  }
  .vp-btn-primary {
    color: #f4ecdc;
    background: rgba(201, 154, 69, 0.14);
    box-shadow: inset 0 1px 0 rgba(255, 240, 200, 0.08), 0 4px 14px rgba(201, 154, 69, 0.18);
  }
  .vp-btn-primary:hover {
    background: rgba(201, 154, 69, 0.24);
  }
  .vp-btn-primary {
    color: #f4ecdc;
    background: rgba(201, 154, 69, 0.12);
    border-color: rgba(201, 154, 69, 0.45);
  }
  .vp-btn-primary:hover {
    background: rgba(201, 154, 69, 0.22);
    border-color: #c99a45;
  }
  .vp-btn-danger {
    color: #f0cfc4;
    background: rgba(212, 122, 94, 0.10);
    border-color: rgba(212, 122, 94, 0.38);
  }
  .vp-btn-danger:hover {
    background: rgba(212, 122, 94, 0.20);
    border-color: #d47a5e;
  }

  .vp-row-item {
    width: 100%;
    text-align: left;
    background: transparent;
    border: none;
    border-radius: 10px;
    padding: 14px 16px;
    margin: 4px 0;
    cursor: pointer;
    transition: ${vpTheme.transition};
  }
  .vp-row-item:hover {
    background: rgba(234, 228, 215, 0.05);
    transform: translateX(4px);
  }
  .vp-row-item.selected {
    background: rgba(201, 154, 69, 0.10);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28), inset 0 0 0 1px rgba(201, 154, 69, 0.25);
  }

  .vp-keycap {
    min-width: 54px;
    padding: 5px 10px;
    font-family: ${vpTheme.font.mono};
    font-size: 10px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${vpTheme.color.text};
    background: linear-gradient(180deg, rgba(34, 38, 44, 0.95), rgba(16, 18, 22, 0.98));
    border: none;
    border-radius: 7px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), inset 0 -1px 0 rgba(0, 0, 0, 0.35), 0 2px 0 rgba(0, 0, 0, 0.4);
    cursor: pointer;
    transition: ${vpTheme.transition};
  }
  .vp-keycap:hover {
    border-color: rgba(201, 154, 69, 0.65);
  }
  .vp-keycap.armed {
    color: #fff6e5;
    background: rgba(201, 154, 69, 0.24);
    animation: vpPulse 1.3s ease-in-out infinite;
  }
  .vp-keycap.conflict {
    color: #f0b6a3;
    border-color: rgba(212, 122, 94, 0.7);
    background: rgba(212, 122, 94, 0.12);
  }

  .vp-slider {
    -webkit-appearance: none;
    appearance: none;
    height: 2px;
    background: rgba(232, 226, 213, 0.18);
    outline: none;
  }
  .vp-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 10px;
    height: 16px;
    background: #c99a45;
    border: 1px solid #f4ecdc;
    cursor: pointer;
  }
  .vp-slider::-moz-range-thumb {
    width: 10px;
    height: 16px;
    border-radius: 0;
    background: #c99a45;
    border: 1px solid #f4ecdc;
    cursor: pointer;
  }

  .vp-root {
    position: relative;
  }
  .vp-root::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.035;
    mix-blend-mode: overlay;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='0.9'/></svg>");
    background-size: 120px 120px;
    z-index: 2;
  }
  .vp-root::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 10px;
    pointer-events: none;
    z-index: 2;
    background:
      repeating-linear-gradient(90deg, rgba(201,154,69,0.35) 0 1px, transparent 1px 12px),
      linear-gradient(180deg, rgba(201,154,69,0.12), transparent);
    mask: linear-gradient(180deg, black, transparent);
  }
  .vp-root .vp-vernier-bottom {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 10px;
    pointer-events: none;
    z-index: 2;
    background: repeating-linear-gradient(90deg, rgba(232,226,213,0.22) 0 1px, transparent 1px 8px);
    mask: linear-gradient(0deg, black, transparent);
  }

  .vp-stagger > * {
    animation: vpSlideIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .vp-stagger > *:nth-child(1) { animation-delay: 0ms; }
  .vp-stagger > *:nth-child(2) { animation-delay: 25ms; }
  .vp-stagger > *:nth-child(3) { animation-delay: 50ms; }
  .vp-stagger > *:nth-child(4) { animation-delay: 75ms; }
  .vp-stagger > *:nth-child(5) { animation-delay: 100ms; }
  .vp-stagger > *:nth-child(6) { animation-delay: 125ms; }
  .vp-stagger > *:nth-child(7) { animation-delay: 150ms; }
  .vp-stagger > *:nth-child(8) { animation-delay: 175ms; }

  @keyframes vpDraft {
    from { stroke-dashoffset: 420; opacity: 0.35; }
    to { stroke-dashoffset: 0; opacity: 1; }
  }
  .vp-schematic path,
  .vp-schematic line,
  .vp-schematic circle,
  .vp-schematic rect,
  .vp-schematic polyline,
  .vp-schematic polygon {
    stroke-dasharray: 420;
    stroke-dashoffset: 420;
    animation: vpDraft 360ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
`;