/**
 * Procedural in-world CRT plate.
 *
 * The physical glass carries a crisp, high-contrast scan of the machine's
 * actual live state: Carrel 7-B's local index, case folders, print-queue and
 * provenance status, or A.R.I.S.'s read-only registry summary. Rendered only
 * on state change (or a slow cursor blink) into a CanvasTexture; the glass
 * shader adds phosphor scanlines, Fresnel reflection and edge falloff.
 */
import type { ArchiveTerminalDefinition } from "./archiveTerminals";

export interface CrtPlateState {
  /** Active Carrel directory label (in-world plate mirrors the open section). */
  routeLabel: string;
  switchboardEngaged: boolean;
  receptionLogged: boolean;
  arisQueried: boolean;
  completedCases: readonly string[];
  openedCases: readonly string[];
  observedEvidence: number;
  totalEvidence: number;
  narrativeHoldings: number;
  printQueueEntries: number;
  ledgerEntries: number;
  expeditionCount: number;
  endingStamped: boolean;
  folderRows: readonly { code: string; label: string; status: string; active: boolean }[];
}

const MONO = '"JetBrains Mono", "IBM Plex Mono", ui-monospace, "Courier New", monospace';
const LOGICAL_WIDTH = 1024;

function font(px: number, weight = 400): string {
  return `${weight} ${px}px ${MONO}`;
}

/** Canvas-safe rgba() from a hex or rgba token. */
function withAlpha(color: string, alpha: number): string {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const raw = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1];
    const value = Number.parseInt(raw, 16);
    return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
  }
  const rgba = color.trim().match(/^rgba?\(([^)]+)\)$/i);
  if (rgba) {
    const [r, g, b] = rgba[1].split(",");
    return `rgba(${r.trim()}, ${g.trim()}, ${b.trim()}, ${alpha})`;
  }
  return color;
}

/** Draw spaced capitals so the canvas matches the DOM terminal's tracking. */
function tracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing = 2,
  align: CanvasTextAlign = "left",
) {
  const chars = [...text];
  const width = chars.reduce((total, char) => total + ctx.measureText(char).width, 0) + Math.max(0, chars.length - 1) * spacing;
  let cursor = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  const previous = ctx.textAlign;
  ctx.textAlign = "left";
  for (const char of chars) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + spacing;
  }
  ctx.textAlign = previous;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) clipped = clipped.slice(0, -1);
  return `${clipped}…`;
}

function frame(ctx: CanvasRenderingContext2D, W: number, H: number, terminal: ArchiveTerminalDefinition) {
  const { background, accent, dim, faint, line, glow } = terminal.phosphor;

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);

  // Deep tube glass: warm phosphor bloom in the centre, falling away to obsidian edges.
  const bloom = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.02, W * 0.5, H * 0.5, W * 0.78);
  bloom.addColorStop(0, withAlpha(accent, 0.07));
  bloom.addColorStop(0.45, "rgba(0,0,0,0)");
  bloom.addColorStop(1, "rgba(0,0,0,0.72)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, H);

  // Fine raster grain baked lightly into the plate so it stays alive at distance.
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = line;
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.restore();

  // Recessed screen mask: 1-pixel inner hairline and registration corners.
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.strokeStyle = faint;
  ctx.lineWidth = 3;
  const c = 26;
  for (const [x, y, sx, sy] of [
    [40, 40, 1, 1],
    [W - 40, 40, -1, 1],
    [40, H - 40, 1, -1],
    [W - 40, H - 40, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x + sx * c, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * c);
    ctx.stroke();
  }

  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.textBaseline = "alphabetic";
  return { accent, dim, faint, line, glow };
}

function headerRule(ctx: CanvasRenderingContext2D, W: number, y: number, color: string) {
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, y);
  ctx.lineTo(W - 56, y);
  ctx.stroke();
  // Right-side tick marks: a print register, not a generic divider.
  ctx.globalAlpha = 0.55;
  for (let x = W - 58; x > W - 170; x -= 10) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + (Math.round((W - x) / 10) % 4 === 0 ? 9 : 5));
    ctx.stroke();
  }
  ctx.restore();
}

function statusLine(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: CanvasTextAlign = "left") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = font(18, 500);
  tracked(ctx, text, x, y, 2.2, align);
  ctx.restore();
}

function drawCarrel(ctx: CanvasRenderingContext2D, W: number, H: number, state: CrtPlateState, terminal: ArchiveTerminalDefinition, blink: boolean) {
  const { accent, dim, faint, line, glow } = frame(ctx, W, H, terminal);

  // Masthead
  ctx.fillStyle = dim;
  ctx.font = font(19, 500);
  tracked(ctx, "MERIDIAN TRUST · THE ARCHIVE", 56, 64, 3.4);
  ctx.fillStyle = faint;
  ctx.font = font(17);
  tracked(ctx, "FLOOR 3 · CARREL 7-B", W - 56, 64, 2.6, "right");
  headerRule(ctx, W, 84, line);

  ctx.fillStyle = accent;
  ctx.font = font(58, 600);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  tracked(ctx, "CARREL 7-B", 56, 158, 5.5);
  ctx.shadowBlur = 0;

  ctx.fillStyle = dim;
  ctx.font = font(21, 400);
  tracked(ctx, "INVESTIGATOR WORKSTATION · LOCAL INDEX", 58, 194, 2.4);

  // Status pill (top right)
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 264, 120, 208, 62);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(W - 240, 151, 5, 0, Math.PI * 2);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  ctx.font = font(18, 500);
  tracked(ctx, "INDEX ONLINE", W - 222, 146, 1.8);
  ctx.fillStyle = faint;
  ctx.font = font(16);
  tracked(ctx, state.endingStamped ? "CUSTODY STAMPED" : "READ-WRITE LOCAL", W - 222, 168, 1.4);
  ctx.restore();

  // Left column — canonical case folder index
  ctx.fillStyle = dim;
  ctx.font = font(19, 500);
  tracked(ctx, "CASE FOLDERS", 56, 258, 3);
  ctx.fillStyle = faint;
  ctx.font = font(16);
  tracked(ctx, `${String(state.folderRows.length).padStart(2, "0")} IN HAND`, 470, 258, 1.8, "right");
  headerRule(ctx, 500, 274, line);

  let rowY = 312;
  if (!state.folderRows.length) {
    ctx.fillStyle = dim;
    ctx.font = font(22);
    ctx.fillText("No folder issued to this carrel.", 58, rowY);
    rowY += 40;
  } else {
    for (let i = 0; i < Math.min(state.folderRows.length, 6); i++) {
      const row = state.folderRows[i];
      if (row.active) {
        ctx.fillStyle = withAlpha(accent, 0.1);
        ctx.fillRect(46, rowY - 25, 466, 38);
        ctx.fillStyle = accent;
        ctx.fillRect(46, rowY - 25, 4, 38);
      }
      ctx.fillStyle = row.active ? accent : dim;
      ctx.font = font(21, row.active ? 600 : 400);
      ctx.fillText(fitText(ctx, `${row.code}  ${row.label}`, 296), 62, rowY);
      ctx.fillStyle = row.active ? accent : faint;
      ctx.font = font(16, 500);
      tracked(ctx, row.status, 502, rowY, 1.3, "right");
      rowY += 46;
    }
  }

  // Right column — power-event print queue card
  const rx = 566;
  const rw = W - rx - 56;
  ctx.fillStyle = dim;
  ctx.font = font(19, 500);
  tracked(ctx, "PRINT QUEUE", rx, 258, 3);
  headerRule(ctx, W - 56, 274, line);

  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(rx, 294, rw, 184);
  ctx.fillStyle = accent;
  ctx.fillRect(rx, 294, 4, 184);

  ctx.fillStyle = accent;
  ctx.font = font(23, 500);
  ctx.fillText("PR-02  ST. ELMO OVERLAY", rx + 22, 334);
  ctx.fillStyle = dim;
  ctx.font = font(18);
  tracked(ctx, "00/00/0000 · LOCAL PRINT QUEUE", rx + 22, 364, 1.4);
  ctx.fillStyle = dim;
  ctx.font = font(18);
  ctx.fillText("SHEAR 8.9 m  ·  248° — UNCLOSED", rx + 22, 396);
  ctx.fillStyle = state.switchboardEngaged ? dim : terminal.phosphor.alarm;
  ctx.font = font(17, 500);
  tracked(
    ctx,
    state.switchboardEngaged ? "MAINS RESTORED · E-01 RELAYS CYCLED" : "MAINS OFFLINE · E-01 TRANSFER OPEN",
    rx + 22,
    424,
    1.1,
  );
  ctx.fillStyle = accent;
  ctx.font = font(17, 500);
  tracked(
    ctx,
    state.completedCases.includes("case-01")
      ? "LIVE TRAVERSE COMPARISON APPENDED"
      : state.receptionLogged
        ? "PR-01 UNINDEXED REEL · PLAYBACK LOGGED"
        : "PR-01 UNINDEXED REEL · HOLD",
    rx + 22,
    452,
    1.1,
  );

  // Lower band — provenance ledger + live counters
  const y = 526;
  ctx.fillStyle = dim;
  ctx.font = font(19, 500);
  tracked(ctx, "PROVENANCE LEDGER", 56, y, 3);
  headerRule(ctx, W - 56, y + 16, line);

  ctx.fillStyle = state.arisQueried ? accent : faint;
  ctx.font = font(23, state.arisQueried ? 500 : 400);
  ctx.fillText(
    state.arisQueried
      ? "REC-1994-0811  ·  CIV-2004-1019  ·  SIT-1942-0314"
      : "HELD — QUERY A.R.I.S. AT FLOOR 3 RECORDS ROOM",
    58,
    y + 56,
  );
  ctx.fillStyle = dim;
  ctx.font = font(18);
  tracked(
    ctx,
    state.arisQueried
      ? "CALLAGHAN 1994 CONTRACT · 2004 CIVIL RECORD · 1942 ST. ELMO CLOSURE"
      : `CASE EVIDENCE OBSERVED ${String(state.observedEvidence).padStart(2, "0")}/${String(state.totalEvidence).padStart(2, "0")} · HOLDINGS ${String(state.narrativeHoldings).padStart(3, "0")}`,
    58,
    y + 88,
    1.2,
  );

  // Bottom telemetry rail
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, H - 98);
  ctx.lineTo(W - 56, H - 98);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = dim;
  ctx.font = font(18, 500);
  tracked(ctx, "ACTIVE DIRECTORY", 56, H - 66, 2);
  ctx.fillStyle = accent;
  ctx.font = font(21, 500);
  ctx.fillText(state.routeLabel.toUpperCase(), 56, H - 38);
  if (blink) {
    ctx.fillStyle = accent;
    ctx.fillRect(56 + ctx.measureText(state.routeLabel.toUpperCase()).width + 10, H - 57, 12, 22);
  }

  ctx.fillStyle = faint;
  ctx.font = font(17);
  tracked(ctx, `${String(state.printQueueEntries).padStart(2, "0")} QUEUE · ${String(state.ledgerEntries).padStart(2, "0")} LEDGER · ${String(state.expeditionCount).padStart(3, "0")} EXPEDITIONS`, W - 56, H - 66, 1.2, "right");
  ctx.fillStyle = accent;
  ctx.font = font(19, 500);
  tracked(ctx, "PRESS E OR CLICK TO ENGAGE", W - 56, H - 38, 2, "right");
}

function drawAris(ctx: CanvasRenderingContext2D, W: number, H: number, state: CrtPlateState, terminal: ArchiveTerminalDefinition, blink: boolean) {
  const { accent, dim, faint, line, glow } = frame(ctx, W, H, terminal);

  ctx.fillStyle = dim;
  ctx.font = font(19, 500);
  tracked(ctx, "MERIDIAN TRUST · THE ARCHIVE · REGISTRY COMPUTING", 56, 64, 2.8);
  ctx.fillStyle = faint;
  ctx.font = font(17);
  tracked(ctx, "FLOOR 3 · RECORDS ROOM", W - 56, 64, 2.4, "right");
  headerRule(ctx, W, 84, line);

  ctx.fillStyle = accent;
  ctx.font = font(66, 600);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 16;
  tracked(ctx, "A.R.I.S.", 56, 168, 7);
  ctx.shadowBlur = 0;

  ctx.fillStyle = dim;
  ctx.font = font(22, 500);
  tracked(ctx, "ARCHIVAL RECORDS INFORMATION SYSTEM", 58, 204, 2.6);
  ctx.fillStyle = faint;
  ctx.font = font(17);
  tracked(ctx, "READ-ONLY CATALOGUE · INDEX ONLINE", 58, 236, 2);

  // Four live counters
  const stats = [
    [String(state.narrativeHoldings).padStart(3, "0"), "NARRATIVE HOLDINGS"],
    [String(state.observedEvidence).padStart(2, "0"), "EVIDENCE LOGGED"],
    [String(state.openedCases.length).padStart(2, "0"), "FILES OPENED"],
    [String(state.completedCases.length).padStart(2, "0"), "CASES ARCHIVED"],
  ] as const;
  const sw = (W - 112 - 3 * 18) / 4;
  stats.forEach(([value, label], index) => {
    const x = 56 + index * (sw + 18);
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 274, sw, 122);
    ctx.fillStyle = index === 0 ? accent : dim;
    ctx.font = font(46, 500);
    ctx.fillText(value, x + 18, 338);
    ctx.fillStyle = faint;
    ctx.font = font(15, 500);
    tracked(ctx, label, x + 18, 372, 1.4);
  });

  // Query / provenance recall panel
  const py = 438;
  ctx.fillStyle = dim;
  ctx.font = font(19, 500);
  tracked(ctx, "PROVENANCE RECALL", 56, py, 3);
  headerRule(ctx, W - 56, py + 16, line);

  if (state.arisQueried) {
    ctx.fillStyle = accent;
    ctx.font = font(24, 500);
    ctx.fillText("CALLAGHAN / ST ELMO — 3 REGISTRY ENTRIES RELEASED", 58, py + 62);
    const entries = [
      "REC-1994-0811   CALLAGHAN CONTRACT · UNRECONCILED",
      "CIV-2004-1019   CIVIL RECORD · ASTORIA, OREGON",
      "SIT-1942-0314   ST. ELMO CLOSURE · 14 MARCH 1942",
    ];
    ctx.fillStyle = dim;
    ctx.font = font(21);
    entries.forEach((entry, index) => ctx.fillText(entry, 58, py + 102 + index * 36));
    ctx.fillStyle = faint;
    ctx.font = font(17);
    tracked(ctx, "RETRIEVE BY DESIGNATION OR KEYWORD · PR-03 RELEASED", 58, py + 222, 1.3);
  } else {
    ctx.fillStyle = dim;
    ctx.font = font(24);
    ctx.fillText("QUERY AWAITING INPUT", 58, py + 62);
    ctx.fillStyle = faint;
    ctx.font = font(20);
    ctx.fillText("RETRIEVE BY DESIGNATION OR KEYWORD · CALLAGHAN / ST ELMO", 58, py + 102);
    ctx.fillText("CALLAGHAN CONTRACT · CIVIL RECORD · 1942 CLOSURE", 58, py + 136);
  }

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, H - 98);
  ctx.lineTo(W - 56, H - 98);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = dim;
  ctx.font = font(18, 500);
  tracked(ctx, "REGISTRAR TERMINAL", 56, H - 64, 2.2);
  ctx.fillStyle = faint;
  ctx.font = font(17);
  tracked(ctx, "READ-ONLY · FLOOR 3 RECORDS ROOM · A.R.I.S.", 56, H - 38, 1.4);

  if (blink) {
    ctx.fillStyle = accent;
    ctx.fillRect(W - 76, H - 57, 12, 22);
  }
  ctx.fillStyle = accent;
  ctx.font = font(19, 500);
  tracked(ctx, "PRESS E OR CLICK TO ENGAGE", W - 94, H - 38, 2, "right");
}

/** Redraw the physical glass canvas from the machine's live state. */
export function drawLiveTerminalPlate(
  canvas: HTMLCanvasElement,
  terminal: ArchiveTerminalDefinition,
  state: CrtPlateState,
  blink = true,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = LOGICAL_WIDTH;
  const H = (canvas.height / canvas.width) * W;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (terminal.app === "carrel-workstation") drawCarrel(ctx, W, H, state, terminal, blink);
  else drawAris(ctx, W, H, state, terminal, blink);
}
