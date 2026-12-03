import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function I({ size = 16, children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export function IconArchive({ size, ...p }: IconProps) {
  return <I size={size} {...p}><path d="M4 7.5L12 3l8 4.5-8 4.5L4 7.5Z"/><path d="M4 7.5V16.5L12 21l8-4.5V7.5"/><path d="M12 12v9"/><path d="M20 7.5l-8 4.5-8-4.5"/></I>;
}
export function IconClose({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M6 6l12 12M18 6 6 18"/></I>; }
export function IconPlus({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M12 5v14M5 12h14"/></I>; }
export function IconMinus({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M5 12h14"/></I>; }
export function IconFit({ size, ...p }: IconProps) {
  return <I size={size} {...p}><path d="M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M8 21H4a1 1 0 0 1-1-1v-4M16 21h4a1 1 0 0 0 1-1v-4"/><rect x="8" y="8" width="8" height="8" rx="0.5"/></I>;
}
export function IconRecenter({ size, ...p }: IconProps) {
  return <I size={size} {...p}><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></I>;
}
export function IconLayers({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></I>; }
export function IconRoute({ size, ...p }: IconProps) { return <I size={size} {...p}><circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h4a4 4 0 0 1 0 8h0a4 4 0 0 0 0 8h4"/></I>; }
export function IconPin({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></I>; }
export function IconDoor({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M5 3h11a1 1 0 0 1 1 1v16H4V4a1 1 0 0 1 1-1Z"/><path d="M14 12v.01"/></I>; }
export function IconStairs({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M4 20h4v-4h4v-4h4V8h4"/></I>; }
export function IconLock({ size, ...p }: IconProps) { return <I size={size} {...p}><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V8a4 4 0 1 1 8 0v3"/></I>; }
export function IconHazard({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v4M12 16v.01"/></I>; }
export function IconInfo({ size, ...p }: IconProps) { return <I size={size} {...p}><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></I>; }
export function IconNote({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></I>; }
export function IconGrid({ size, ...p }: IconProps) { return <I size={size} {...p}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></I>; }
export function IconChevronRight({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="m9 6 6 6-6 6"/></I>; }
export function IconTarget({ size, ...p }: IconProps) { return <I size={size} {...p}><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/></I>; }
export function IconEye({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></I>; }
export function IconCompass({ size, ...p }: IconProps) { return <I size={size} {...p}><circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z" fill="currentColor" stroke="none"/></I>; }

export function IconMap({ size, ...p }: IconProps) {
  return <I size={size} {...p}><path d="M9 4 3 6.5v14L9 18l6 2.5 6-2.5v-14L15 6.5 9 4Z"/><path d="M9 4v14M15 6.5v14"/><path d="M5.5 14.5 8 12l2 1.5 3-4" opacity="0.8"/></I>;
}
export function IconDossier({ size, ...p }: IconProps) {
  return <I size={size} {...p}><rect x="3" y="5" width="14" height="11" rx="1.2"/><path d="m5.5 13 3-3 2.2 2.2 2-2.4 3.3 4"/><path d="M20.5 8.5v9.2a1.3 1.3 0 0 1-1.3 1.3H7" opacity="0.75"/><circle cx="7.4" cy="8.6" r="1" fill="currentColor" stroke="none"/></I>;
}
export function IconNotes({ size, ...p }: IconProps) {
  return <I size={size} {...p}><path d="M6 3h9.5L20 7.5V21H6V3Z"/><path d="M15 3v5h5"/><path d="M9 12.5h7M9 16h5" opacity="0.85"/><path d="M3 6v15h12" opacity="0.4"/></I>;
}
export function IconPower({ size, ...p }: IconProps) {
  return <I size={size} {...p}><path d="M12 3v8"/><path d="M7.4 6.2a7 7 0 1 0 9.2 0"/></I>;
}
export function IconChevronDown({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="m6 9 6 6 6-6"/></I>; }
export function IconChevronUp({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="m6 15 6-6 6 6"/></I>; }
export function IconArrowUpRight({ size, ...p }: IconProps) { return <I size={size} {...p}><path d="M7 17 17 7M8 7h9v9"/></I>; }
export function IconBattery({ size, ...p }: IconProps) {
  return <I size={size} {...p}><rect x="2.5" y="7" width="17" height="10" rx="1.6"/><path d="M21.5 10.5v3"/><path d="M5 10h7v4H5z" fill="currentColor" stroke="none" opacity="0.9"/></I>;
}
export function IconSignal({ size, ...p }: IconProps) {
  return <I size={size} {...p}><path d="M4 19v-3M9 19v-6M14 19v-9M19 19V6"/></I>;
}
export function IconClock({ size, ...p }: IconProps) {
  return <I size={size} {...p}><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></I>;
}

/** Small inline icon for map legends / details. */
export function LegendMark({ color, shape = "square", dashed }: { color: string; shape?: "square" | "line" | "dot" | "diamond"; dashed?: boolean }) {
  const common = { width: 12, height: 12, viewBox: "0 0 12 12", "aria-hidden": true as const, style: { flex: "0 0 auto" } };
  if (shape === "line") return <svg {...common}><line x1="0" y1="6" x2="12" y2="6" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "2.5 2" : undefined} /></svg>;
  if (shape === "dot") return <svg {...common}><circle cx="6" cy="6" r="3.5" fill={color} /></svg>;
  if (shape === "diamond") return <svg {...common}><path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" fill={color} /></svg>;
  return <svg {...common}><rect x="1.5" y="1.5" width="9" height="9" fill={color} opacity="0.9" /></svg>;
}
