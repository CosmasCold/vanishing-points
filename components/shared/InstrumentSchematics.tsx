"use client";

import { useEffect, useState } from "react";
import { vpTheme } from "./investigatorTheme";

export interface InstrumentSchematicProps {
  id: string;
  active?: boolean;
  size?: "compact" | "card" | "inspect";
}

const DIMENSIONS = {
  compact: { width: 84, height: 54 },
  card: { width: 120, height: 76 },
  inspect: { width: 240, height: 152 },
} as const;

function resolveKind(rawId: string): string {
  const id = rawId.toLowerCase();
  if (id.includes("prism") || id.includes("laser")) return "laser-prism";
  if (id.includes("hydrophone") || id.includes("wader")) return "hydrophone";
  if (id.includes("uv") || id.includes("ultraviolet")) return "uv-lamp";
  if (id.includes("timing") || id.includes("calibrator") || id.includes("oscillator")) return "timing-calibrator";
  if (id.includes("hydrostatic") || id.includes("logger") || id.includes("pressure")) return "hydrostatic-logger";
  if (id.includes("turnkey") || id.includes("maintenance") || id.includes("stethoscope")) return "maintenance-turnkey";
  if (id.includes("key") || id.includes("vault") || id.includes("custody")) return "custody-key";
  if (id.includes("flash") || id.includes("torch")) return "flashlight";
  if (id.includes("tablet") || id.includes("survey")) return "survey-tablet";
  return "generic";
}

export function InstrumentSchematic({
  id,
  active = false,
  size = "card",
}: InstrumentSchematicProps) {
  const { width, height } = DIMENSIONS[size];
  const kind = resolveKind(id);
  const [draft, setDraft] = useState(0);
  useEffect(() => setDraft((d) => d + 1), [id]);

  const primary = active ? vpTheme.color.amberBright : "rgba(234, 228, 215, 0.78)";
  const secondary = active ? "rgba(201, 154, 69, 0.52)" : "rgba(234, 228, 215, 0.32)";
  const guide = active ? "rgba(201, 154, 69, 0.24)" : "rgba(234, 228, 215, 0.12)";
  const accent = vpTheme.color.amber;

  return (
    <svg
      key={draft}
      className="vp-schematic"
      width={width}
      height={height}
      viewBox="0 0 120 76"
      fill="none"
      aria-hidden="true"
      style={{
        display: "block",
        flexShrink: 0,
        background: active
          ? "linear-gradient(135deg, rgba(201,154,69,0.08), rgba(10,12,14,0.55))"
          : "linear-gradient(135deg, rgba(234,228,215,0.025), rgba(10,12,14,0.5))",
        border: `1px solid ${active ? vpTheme.color.amberLine : vpTheme.color.border}`,
      }}
    >
      {/* Subtle CAD datum frame & registration ticks */}
      <path d="M0 10H4M116 10H120M0 66H4M116 66H120M60 0V4M60 72V76" stroke={guide} strokeWidth="0.8" />
      <line x1="10" y1="38" x2="110" y2="38" stroke={guide} strokeWidth="0.6" strokeDasharray="2 3" />

      {kind === "laser-prism" && (
        <g>
          {/* Sightline beam axis */}
          <line x1="60" y1="24" x2="112" y2="24" stroke={active ? accent : secondary} strokeWidth="0.9" strokeDasharray="3 2" />
          <circle cx="107" cy="24" r="1.8" fill={active ? accent : secondary} />
          {/* Optical prism housing */}
          <rect x="42" y="13" width="32" height="20" stroke={primary} strokeWidth="1.2" />
          <rect x="37" y="17" width="5" height="12" stroke={secondary} strokeWidth="1" />
          {/* Front objective & coated optic */}
          <circle cx="58" cy="23" r="6.5" stroke={primary} strokeWidth="1.1" />
          <circle cx="58" cy="23" r="3" stroke={active ? accent : secondary} strokeWidth="0.9" />
          {/* Top bubble level & yoke */}
          <rect x="52" y="9.5" width="12" height="3.5" stroke={secondary} strokeWidth="0.9" />
          <path d="M51 33V39H65V33" stroke={secondary} strokeWidth="1" />
          {/* Collapsible tripod legs */}
          <path d="M58 39V63M58 43L40 66M58 43L76 66" stroke={primary} strokeWidth="1.1" />
          <line x1="47" y1="56" x2="69" y2="56" stroke={secondary} strokeWidth="0.9" />
          <circle cx="40" cy="66" r="1.4" fill={secondary} />
          <circle cx="76" cy="66" r="1.4" fill={secondary} />
        </g>
      )}

      {kind === "hydrophone" && (
        <g>
          {/* Acoustic wave rings */}
          <path d="M22 28C17 33 17 43 22 48" stroke={active ? accent : secondary} strokeWidth="0.9" strokeDasharray="2 2" />
          <path d="M16 23C9 31 9 45 16 53" stroke={guide} strokeWidth="0.9" />
          {/* Submersible piezo transducer capsule */}
          <rect x="28" y="29" width="24" height="18" rx="8" stroke={primary} strokeWidth="1.2" />
          <line x1="35" y1="29" x2="35" y2="47" stroke={secondary} strokeWidth="0.9" />
          <line x1="45" y1="29" x2="45" y2="47" stroke={secondary} strokeWidth="0.9" />
          {/* Armored signal cable to handheld monitor */}
          <path d="M52 38C60 38 60 54 69 54C77 54 77 38 83 38" stroke={secondary} strokeWidth="1.1" />
          {/* Field pre-amp / recorder unit */}
          <rect x="83" y="22" width="24" height="32" stroke={primary} strokeWidth="1.2" />
          <rect x="87" y="26" width="16" height="10" stroke={secondary} strokeWidth="0.9" />
          <polyline points="88,32 91,29 94,34 97,28 100,32 102,31" stroke={active ? accent : primary} strokeWidth="0.9" />
          <circle cx="91" cy="45" r="2.5" stroke={secondary} strokeWidth="0.9" />
          <circle cx="99" cy="45" r="2.5" stroke={secondary} strokeWidth="0.9" />
        </g>
      )}

      {kind === "uv-lamp" && (
        <g>
          {/* UV emission cone */}
          <polygon points="68,26 112,11 112,65 68,50" fill={active ? "rgba(201,154,69,0.08)" : "rgba(234,228,215,0.03)"} />
          <line x1="68" y1="26" x2="112" y2="12" stroke={active ? accent : secondary} strokeWidth="0.8" strokeDasharray="3 2" />
          <line x1="68" y1="50" x2="112" y2="64" stroke={active ? accent : secondary} strokeWidth="0.8" strokeDasharray="3 2" />
          {/* Filter lens head */}
          <path d="M54 25L68 22V54L54 51V25Z" stroke={primary} strokeWidth="1.2" />
          <line x1="64" y1="23" x2="64" y2="53" stroke={active ? accent : secondary} strokeWidth="1" />
          {/* Knurled handle & switch */}
          <rect x="18" y="30" width="36" height="16" stroke={primary} strokeWidth="1.2" />
          <line x1="25" y1="30" x2="25" y2="46" stroke={secondary} strokeWidth="0.9" />
          <line x1="31" y1="30" x2="31" y2="46" stroke={secondary} strokeWidth="0.9" />
          <line x1="37" y1="30" x2="37" y2="46" stroke={secondary} strokeWidth="0.9" />
          <rect x="44" y="27" width="6" height="3" stroke={active ? accent : secondary} strokeWidth="0.9" />
        </g>
      )}

      {kind === "timing-calibrator" && (
        <g>
          {/* Instrument chassis */}
          <rect x="20" y="16" width="80" height="44" stroke={primary} strokeWidth="1.2" />
          {/* Oscilloscope readout window */}
          <rect x="26" y="22" width="44" height="20" stroke={secondary} strokeWidth="1" />
          <polyline
            points="28,32 34,32 37,25 41,39 45,28 49,35 53,32 68,32"
            stroke={active ? accent : primary}
            strokeWidth="1.1"
          />
          {/* Vernier rotary dials */}
          <circle cx="84" cy="29" r="7" stroke={primary} strokeWidth="1.1" />
          <line x1="84" y1="29" x2="88" y2="24" stroke={active ? accent : primary} strokeWidth="1.1" />
          <circle cx="84" cy="48" r="5" stroke={secondary} strokeWidth="1" />
          <line x1="84" y1="48" x2="87" y2="45" stroke={secondary} strokeWidth="1" />
          {/* BNC / sync ports */}
          <circle cx="31" cy="51" r="2.5" stroke={secondary} strokeWidth="1" />
          <circle cx="41" cy="51" r="2.5" stroke={secondary} strokeWidth="1" />
          <line x1="51" y1="51" x2="66" y2="51" stroke={secondary} strokeWidth="1" />
        </g>
      )}

      {kind === "hydrostatic-logger" && (
        <g>
          {/* Pressure depth datum scale */}
          <line x1="26" y1="14" x2="26" y2="62" stroke={secondary} strokeWidth="0.9" />
          <path d="M23 18H29M24 28H28M23 38H29M24 48H28M23 58H29" stroke={secondary} strokeWidth="0.8" />
          {/* Cylindrical pressure probe */}
          <rect x="44" y="14" width="18" height="48" rx="3" stroke={primary} strokeWidth="1.2" />
          <line x1="44" y1="23" x2="62" y2="23" stroke={secondary} strokeWidth="0.9" />
          <line x1="44" y1="53" x2="62" y2="53" stroke={secondary} strokeWidth="0.9" />
          {/* Diaphragm intake */}
          <circle cx="53" cy="38" r="5" stroke={active ? accent : primary} strokeWidth="1" />
          <circle cx="53" cy="38" r="1.5" fill={active ? accent : secondary} />
          {/* Phase-lag readout dial */}
          <circle cx="86" cy="38" r="14" stroke={primary} strokeWidth="1.1" />
          <path d="M77 44C74 39 76 31 82 28C88 26 94 29 96 35" stroke={secondary} strokeWidth="0.9" strokeDasharray="2 2" />
          <line x1="86" y1="38" x2="94" y2="31" stroke={active ? accent : primary} strokeWidth="1.2" />
          <line x1="62" y1="38" x2="72" y2="38" stroke={secondary} strokeWidth="1" />
        </g>
      )}

      {kind === "maintenance-turnkey" && (
        <g>
          {/* Machined T-handle turnkey */}
          <rect x="24" y="16" width="38" height="7" rx="1.5" stroke={primary} strokeWidth="1.2" />
          <rect x="40" y="23" width="6" height="32" stroke={primary} strokeWidth="1.2" />
          {/* Square/hex drive tip */}
          <path d="M38 55H48V61H38V55Z" stroke={active ? accent : primary} strokeWidth="1.1" />
          <line x1="43" y1="23" x2="43" y2="55" stroke={guide} strokeWidth="0.8" />
          {/* Acoustic stethoscope diaphragm */}
          <circle cx="84" cy="44" r="11" stroke={primary} strokeWidth="1.2" />
          <circle cx="84" cy="44" r="6" stroke={active ? accent : secondary} strokeWidth="0.9" />
          <path d="M84 33V23C84 18 92 18 92 23V28" stroke={secondary} strokeWidth="1.1" />
        </g>
      )}

      {kind === "custody-key" && (
        <g>
          {/* Meridian bow (hexagonal custody head) */}
          <polygon points="36,24 46,30 46,46 36,52 26,46 26,30" stroke={primary} strokeWidth="1.2" />
          <circle cx="36" cy="38" r="4" stroke={active ? accent : secondary} strokeWidth="1" />
          {/* Shaft & dual custody bit */}
          <line x1="46" y1="38" x2="94" y2="38" stroke={primary} strokeWidth="1.4" />
          <path d="M74 38V49H80V44H85V49H92V38" stroke={primary} strokeWidth="1.2" />
          <path d="M80 38V31H88V38" stroke={active ? accent : secondary} strokeWidth="1" />
          {/* Serial registration line */}
          <line x1="54" y1="34" x2="68" y2="34" stroke={secondary} strokeWidth="0.9" />
        </g>
      )}

      {kind === "flashlight" && (
        <g>
          {/* Beam axis */}
          <line x1="76" y1="38" x2="112" y2="38" stroke={active ? accent : secondary} strokeWidth="0.9" strokeDasharray="3 2" />
          <line x1="76" y1="28" x2="110" y2="18" stroke={guide} strokeWidth="0.8" />
          <line x1="76" y1="48" x2="110" y2="58" stroke={guide} strokeWidth="0.8" />
          {/* Bezel & lens */}
          <path d="M62 29L74 26V50L62 47V29Z" stroke={primary} strokeWidth="1.2" />
          <line x1="71" y1="27" x2="71" y2="49" stroke={active ? accent : secondary} strokeWidth="1" />
          {/* Knurled tactical barrel */}
          <rect x="20" y="31" width="42" height="14" stroke={primary} strokeWidth="1.2" />
          <path d="M27 31V45M33 31V45M39 31V45M45 31V45M51 31V45" stroke={secondary} strokeWidth="0.8" />
          {/* Tail cap */}
          <rect x="14" y="32.5" width="6" height="11" stroke={secondary} strokeWidth="1" />
        </g>
      )}

      {kind === "survey-tablet" && (
        <g>
          {/* Rugged bezel */}
          <rect x="24" y="14" width="72" height="48" rx="2" stroke={primary} strokeWidth="1.2" />
          {/* Active display frame */}
          <rect x="30" y="20" width="56" height="36" stroke={secondary} strokeWidth="0.9" />
          {/* Topographic contour lines */}
          <path d="M32 46C42 40 48 44 58 35C66 28 74 32 84 25" stroke={active ? accent : primary} strokeWidth="1" />
          <path d="M32 52C45 48 54 49 66 42C74 37 79 39 84 35" stroke={secondary} strokeWidth="0.8" />
          {/* Crosshair pin */}
          <circle cx="58" cy="35" r="2.2" stroke={active ? accent : primary} strokeWidth="1" />
          {/* Side physical keys */}
          <line x1="90" y1="26" x2="92" y2="26" stroke={secondary} strokeWidth="1.4" />
          <line x1="90" y1="33" x2="92" y2="33" stroke={secondary} strokeWidth="1.4" />
          <line x1="90" y1="40" x2="92" y2="40" stroke={secondary} strokeWidth="1.4" />
        </g>
      )}

      {kind === "generic" && (
        <g>
          <circle cx="60" cy="38" r="16" stroke={primary} strokeWidth="1.1" />
          <circle cx="60" cy="38" r="6" stroke={active ? accent : secondary} strokeWidth="1" />
          <path d="M60 16V26M60 50V60M38 38H48M72 38H82" stroke={secondary} strokeWidth="0.9" />
        </g>
      )}

      {/* Micro plate index */}
      <text
        x="7"
        y="71"
        fill={secondary}
        fontSize="6"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="1.2"
      >
        {kind.toUpperCase()}
      </text>

      {/* Corner coordinate ticks */}
      <g stroke={guide} strokeWidth="0.6">
        <path d="M2 2H8M2 2V8M118 2H112M118 2V8M2 74H8M2 74V68M118 74H112M118 74V68" />
      </g>

      {active && (
        <circle cx="60" cy="38" r="2.2" fill={vpTheme.color.amber} opacity="0.9">
          <animate attributeName="r" values="2.2;3.4;2.2" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0.35;0.9" dur="1.8s" repeatCount="indefinite" />
        </circle>
      )}
    </svg>
  );
}