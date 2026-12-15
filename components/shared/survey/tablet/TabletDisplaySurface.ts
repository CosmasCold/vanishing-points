/**
 * TabletDisplaySurface — VP-OS Field Survey Instrument Display (1280×800 OLED).
 *
 * Renders the modern dark-mode field survey interface onto the offscreen canvas
 * sampled by `TabletPresenter` on the 3D rugged field tablet's display quad.
 * All data flows from the host game's registered providers (`tabletData.ts`);
 * no parallel store is introduced.
 */
import {
  TABLET_MONO,
  TABLET_SANS,
  TABLET_THEME as T,
  monoFont,
  sansFont,
} from "./tabletGodotTheme";

export const DISPLAY_WIDTH = 1280;
export const DISPLAY_HEIGHT = 800;

export type TabletAppId = "map" | "docs" | "status" | "inbox";

export interface TabletPlanStructure {
  rect: [number, number, number, number]; // x, y, w, h in world metres
  name: string;
  kind: "field" | "utility";
}
export interface TabletWaypoint {
  pos: [number, number];
  name: string;
  kind: "benchmark" | "sample" | "water";
  elev?: string;
}
export interface TabletPlanData {
  kicker: string;
  title: string;
  subtitle: string;
  structures: TabletPlanStructure[];
  tracks: Array<Array<[number, number]>>;
  waypoints: TabletWaypoint[];
  water?: Array<[number, number]>;
  /** Draw the demo's procedural contour rings (demo data only). */
  contours?: boolean;
  fitZoom: number;
  fitCenter: [number, number];
  footerLegend?: string;
  scaleNote?: string;
  player?: { pos: [number, number]; yaw: number } | null;
}
export interface TabletDoc {
  id: string;
  title: string;
  tag: string;
  body: string; // [b]..[/b] supported, \n\n paragraphs
}
export interface TabletGauge {
  name: string;
  value: number; // 0..1
  unit: string;
  state: string;
  detail: string;
}
export interface TabletLogEntry {
  time: string;
  text: string;
  kind: "info" | "warn" | "ok";
}
export interface TabletThread {
  from: string;
  subject: string;
  time: string;
  unread: boolean;
  messages: Array<{ from: string; time: string; text: string }>;
}
export interface TabletAppMeta {
  title: string;
  subtitle: string;
}
export interface TabletUiData {
  apps: Record<TabletAppId, TabletAppMeta>;
  plan: TabletPlanData;
  docs: TabletDoc[];
  docsKicker: string;
  gauges: TabletGauge[];
  pillText: string;
  logEntries: TabletLogEntry[];
  threads: TabletThread[];
  threadsKicker: string;
}

interface HitRect {
  x: number;
  y: number;
  w: number;
  h: number;
  action: string;
  arg?: number | string;
}

const HEADER_H = 56;
const HOST_Y = HEADER_H;
const HOST_H = DISPLAY_HEIGHT - HEADER_H; // 744
const DOCK_H = 54;
const DOCK_BOTTOM_MARGIN = 18;
const DOCK_Y = DISPLAY_HEIGHT - DOCK_H - DOCK_BOTTOM_MARGIN; // 728
const APP_SAFE_BOTTOM = HOST_H - (DOCK_H + DOCK_BOTTOM_MARGIN + 14); // 658

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function niceStep(targetMeters: number): number {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  for (const s of steps) {
    if (s >= targetMeters) return s;
  }
  return 1000;
}

function headingDegrees(yaw: number): number {
  return Math.round((((-yaw * 180) / Math.PI) % 360 + 360) % 360);
}

function cardinalFromDeg(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

export class TabletDisplaySurface {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private hits: HitRect[] = [];
  private hover: HitRect | null = null;
  private hitY = 0;

  currentApp: TabletAppId = "map";
  private zoom = 12;
  private pan: [number, number] = [0, 0];
  private selected = 0;
  private dragging = false;
  private lastMouse: [number, number] = [0, 0];
  private pointerPos: [number, number] | null = null;
  private mapRect: { x: number; y: number; w: number; h: number } | null = null;
  private fittedPlanKey: string | null = null;

  private docIndex = 0;
  private docListScroll = 0;
  private docBodyScroll = 0;
  private threadIndex = 0;
  private threadListScroll = 0;
  private unread: boolean[] = [];

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = DISPLAY_WIDTH;
    this.canvas.height = DISPLAY_HEIGHT;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("TabletDisplaySurface: 2d context unavailable");
    this.ctx = ctx;
  }

  setApp(id: TabletAppId) {
    this.currentApp = id;
  }

  cycleApp(delta: number) {
    const order: TabletAppId[] = ["map", "docs", "status", "inbox"];
    const i = order.indexOf(this.currentApp);
    this.setApp(order[(i + delta + order.length) % order.length]);
  }

  home() {
    this.setApp("map");
  }

  private syncThreads(threads: TabletThread[]) {
    if (this.unread.length !== threads.length) {
      this.unread = threads.map((t) => t.unread);
    }
    if (this.threadIndex >= threads.length) this.threadIndex = 0;
  }

  // ------------------------------------------------------------------ input

  pointerMove(x: number, y: number): boolean {
    this.pointerPos = [x, y];
    this.hover = this.hitAt(x, y);
    if (this.dragging && this.currentApp === "map" && this.mapRect) {
      this.pan[0] -= (x - this.lastMouse[0]) / this.zoom;
      this.pan[1] -= (y - this.lastMouse[1]) / this.zoom;
      this.lastMouse = [x, y];
      return true;
    }
    this.lastMouse = [x, y];
    return false;
  }

  pointerDown(x: number, y: number, data: TabletUiData): boolean {
    this.pointerPos = [x, y];
    const hit = this.hitAt(x, y);
    if (hit) {
      this.activate(hit, data);
      return true;
    }
    if (this.currentApp === "map" && this.mapRect && this.inRect(x, y, this.mapRect)) {
      this.dragging = true;
      this.lastMouse = [x, y];
      this.pickWaypoint(x, y, data.plan);
      return true;
    }
    return false;
  }

  pointerUp(): boolean {
    const was = this.dragging;
    this.dragging = false;
    return was;
  }

  wheel(x: number, y: number, deltaY: number): boolean {
    if (this.currentApp === "map" && this.mapRect && this.inRect(x, y, this.mapRect)) {
      this.setZoom(this.zoom * (deltaY < 0 ? 1.16 : 1 / 1.16));
      return true;
    }
    if (this.currentApp === "docs" && y >= HOST_Y && y < DOCK_Y) {
      if (x < 372) {
        this.docListScroll = Math.max(0, this.docListScroll + deltaY * 0.65);
      } else {
        this.docBodyScroll = Math.max(0, this.docBodyScroll + deltaY * 0.65);
      }
      return true;
    }
    if (this.currentApp === "inbox" && y >= HOST_Y && y < DOCK_Y && x < 412) {
      this.threadListScroll = Math.max(0, this.threadListScroll + deltaY * 0.65);
      return true;
    }
    return false;
  }

  private inRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  }

  private hitAt(x: number, y: number): HitRect | null {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      if (this.inRect(x, y, this.hits[i])) return this.hits[i];
    }
    return null;
  }

  private isHovered(action: string, arg?: number | string): boolean {
    if (!this.hover || this.hover.action !== action) return false;
    return arg === undefined ? true : this.hover.arg === arg;
  }

  private activate(hit: HitRect, data: TabletUiData) {
    switch (hit.action) {
      case "app":
        this.setApp(hit.arg as TabletAppId);
        break;
      case "zoomIn":
        this.setZoom(this.zoom * 1.35);
        break;
      case "zoomOut":
        this.setZoom(this.zoom / 1.35);
        break;
      case "fit":
        this.fit(data.plan);
        break;
      case "centerPlayer":
        if (data.plan.player) {
          this.pan = [data.plan.player.pos[0], data.plan.player.pos[1]];
          this.setZoom(Math.max(this.zoom, 10));
        }
        break;
      case "doc":
        this.docIndex = Number(hit.arg);
        this.docBodyScroll = 0;
        break;
      case "docPrev":
        if (data.docs.length) {
          this.docIndex = (this.docIndex - 1 + data.docs.length) % data.docs.length;
          this.docBodyScroll = 0;
        }
        break;
      case "docNext":
        if (data.docs.length) {
          this.docIndex = (this.docIndex + 1) % data.docs.length;
          this.docBodyScroll = 0;
        }
        break;
      case "thread":
        this.threadIndex = Number(hit.arg);
        this.unread[this.threadIndex] = false;
        break;
    }
  }

  private setZoom(v: number) {
    this.zoom = clamp(v, 0.25, 42);
  }

  private fit(plan: TabletPlanData) {
    this.zoom = plan.fitZoom;
    this.pan = [...plan.fitCenter] as [number, number];
    this.setZoom(this.zoom);
  }

  private pickWaypoint(x: number, y: number, plan: TabletPlanData) {
    if (!this.mapRect || !plan.waypoints.length) return;
    const world = this.toWorld(x - this.mapRect.x, y - this.mapRect.y, this.mapRect);
    let best = -1;
    let bestD = 18 / this.zoom + 1.5;
    plan.waypoints.forEach((wp, i) => {
      const d = Math.hypot(wp.pos[0] - world[0], wp.pos[1] - world[1]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) this.selected = best;
  }

  // ------------------------------------------------------------------ draw

  draw(data: TabletUiData, nowSeconds: number) {
    const c = this.ctx;
    this.hits = [];
    this.syncThreads(data.threads);

    // Key plan fit by stable survey identity so per-frame data rebuilds never
    // reset user pan, zoom, or selected waypoint.
    const planKey = `${data.apps.map.title}|${data.plan.title}|${data.plan.kicker}`;
    if (this.fittedPlanKey !== planKey) {
      this.fittedPlanKey = planKey;
      this.fit(data.plan);
      this.selected = 0;
    }
    if (data.plan.waypoints.length && this.selected >= data.plan.waypoints.length) {
      this.selected = 0;
    }

    // Deep obsidian OLED base with subtle ambient radial lift
    const bgGrad = c.createRadialGradient(
      DISPLAY_WIDTH * 0.5,
      DISPLAY_HEIGHT * 0.22,
      40,
      DISPLAY_WIDTH * 0.5,
      DISPLAY_HEIGHT * 0.5,
      DISPLAY_WIDTH * 0.72,
    );
    bgGrad.addColorStop(0, "#091119");
    bgGrad.addColorStop(0.55, T.BG);
    bgGrad.addColorStop(1, "#030508");
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);

    // Workspace content
    c.save();
    c.beginPath();
    c.rect(0, HOST_Y, DISPLAY_WIDTH, HOST_H);
    c.clip();
    c.translate(0, HOST_Y);
    this.hitY = HOST_Y;
    switch (this.currentApp) {
      case "map":
        this.drawMapApp(data.plan, nowSeconds);
        break;
      case "docs":
        this.drawDocsApp(data);
        break;
      case "status":
        this.drawStatusApp(data, nowSeconds);
        break;
      case "inbox":
        this.drawInboxApp(data);
        break;
    }
    c.restore();
    this.hitY = 0;

    // Top status bar + floating bottom navigation dock (drawn last for top hit priority)
    this.drawHeader(data, nowSeconds);
    this.drawFloatingDock(data);
  }

  // ------------------------------------------------------------- primitives

  private text(
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = "left",
    baseline: CanvasTextBaseline = "alphabetic",
    maxWidth?: number,
  ) {
    const c = this.ctx;
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = baseline;
    const out = maxWidth !== undefined ? this.truncateText(value, maxWidth, font) : value;
    c.fillText(out, x, y);
  }

  private truncateText(value: string, maxWidth: number, font: string): string {
    if (maxWidth <= 0) return "";
    const c = this.ctx;
    c.font = font;
    if (c.measureText(value).width <= maxWidth) return value;
    const ellipsis = "…";
    const ellW = c.measureText(ellipsis).width;
    if (ellW >= maxWidth) return ellipsis;
    let lo = 0;
    let hi = value.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (c.measureText(value.slice(0, mid)).width + ellW <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return `${value.slice(0, lo).trimEnd()}${ellipsis}`;
  }

  private box(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string | CanvasGradient,
    border?: string,
    radius = 0,
    borderWidth = 1,
  ) {
    const c = this.ctx;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    if (fill !== "transparent") {
      c.fillStyle = fill;
      c.fill();
    }
    if (border && borderWidth > 0) {
      c.strokeStyle = border;
      c.lineWidth = borderWidth;
      c.stroke();
    }
  }

  private glassPanel(
    x: number,
    y: number,
    w: number,
    h: number,
    radius = 12,
    border: string = T.LINE,
    shadow = true,
  ) {
    const c = this.ctx;
    c.save();
    if (shadow) {
      c.shadowColor = "rgba(0, 0, 0, 0.58)";
      c.shadowBlur = 20;
      c.shadowOffsetY = 8;
    }
    const grad = c.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, T.GLASS_TOP);
    grad.addColorStop(1, T.GLASS_BOT);
    this.box(x, y, w, h, grad, border, radius, 1);
    c.restore();

    // Subtle top specular edge catch
    if (w > radius * 2 + 8) {
      c.fillStyle = T.GLASS_SPECULAR;
      c.fillRect(x + radius, y + 1, w - radius * 2, 1);
    }
  }

  private pillBadge(
    x: number,
    y: number,
    label: string,
    color: string,
    bg: string,
    border: string,
    align: "left" | "right" = "left",
    dot = false,
  ): number {
    const c = this.ctx;
    const font = monoFont(10.5, 600);
    c.font = font;
    const tw = c.measureText(label).width;
    const padL = dot ? 20 : 10;
    const padR = 10;
    const w = tw + padL + padR;
    const h = 22;
    const px = align === "right" ? x - w : x;
    this.box(px, y, w, h, bg, border, 11, 1);
    if (dot) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(px + 10, y + h / 2, 3, 0, Math.PI * 2);
      c.fill();
    }
    this.text(label, px + padL, y + h / 2 + 0.5, font, color, "left", "middle");
    return w;
  }

  private registerHit(x: number, y: number, w: number, h: number, action: string, arg?: number | string) {
    this.hits.push({ x, y: y + this.hitY, w, h, action, arg });
  }

  // ------------------------------------------------------------- header & dock

  private drawHeader(data: TabletUiData, nowSeconds: number) {
    const c = this.ctx;

    const hdrGrad = c.createLinearGradient(0, 0, 0, HEADER_H);
    hdrGrad.addColorStop(0, "rgba(10, 16, 23, 0.96)");
    hdrGrad.addColorStop(1, "rgba(6, 10, 15, 0.90)");
    c.fillStyle = hdrGrad;
    c.fillRect(0, 0, DISPLAY_WIDTH, HEADER_H);

    // Subtle hairline gradient divider (warm archival brass -> cyan -> subtle slate)
    const ruleGrad = c.createLinearGradient(0, HEADER_H - 1, DISPLAY_WIDTH, HEADER_H - 1);
    ruleGrad.addColorStop(0, "rgba(219, 169, 98, 0.08)");
    ruleGrad.addColorStop(0.18, "rgba(219, 169, 98, 0.45)");
    ruleGrad.addColorStop(0.55, "rgba(98, 207, 224, 0.22)");
    ruleGrad.addColorStop(1, "rgba(116, 160, 184, 0.08)");
    c.fillStyle = ruleGrad;
    c.fillRect(0, HEADER_H - 1, DISPLAY_WIDTH, 1);

    // Left: Precision VP Instrument Reticle Emblem
    const cx = 34;
    const cy = HEADER_H / 2;
    c.save();
    c.strokeStyle = "rgba(98, 207, 224, 0.30)";
    c.lineWidth = 1.25;
    c.beginPath();
    c.arc(cx, cy, 13.5, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = T.ACCENT;
    c.lineWidth = 1.75;
    c.beginPath();
    c.arc(cx, cy, 13.5, -Math.PI * 0.72, Math.PI * 0.18);
    c.stroke();

    c.strokeStyle = T.WARM;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(cx, cy - 16);
    c.lineTo(cx, cy - 9);
    c.moveTo(cx, cy);
    c.lineTo(cx + 9.5, cy + 5.5);
    c.stroke();

    c.fillStyle = T.WARM;
    c.beginPath();
    c.arc(cx, cy, 2.2, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Title & Case Metadata inline
    const meta = data.apps[this.currentApp];
    const tx = 60;
    const titleFont = sansFont(15.5, 600);
    c.font = titleFont;
    const titleW = Math.min(360, c.measureText(meta.title).width);
    this.text(meta.title, tx, cy + 0.5, titleFont, T.TEXT, "left", "middle", 360);

    // Subtle vertical divider + muted subtitle
    const sepX = tx + titleW + 16;
    c.fillStyle = T.LINE;
    c.fillRect(sepX, cy - 8, 1, 16);
    this.text(
      meta.subtitle,
      sepX + 14,
      cy + 1,
      monoFont(11, 500),
      T.MUTED,
      "left",
      "middle",
      DISPLAY_WIDTH - sepX - 360,
    );

    // Right: Live status pill, signal bars, battery icon, digital clock
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const battery = 74 + (now.getMinutes() % 23);

    let rx = DISPLAY_WIDTH - 24;
    this.text(`${hh}:${mm}`, rx, cy + 1, monoFont(16, 600), T.TEXT, "right", "middle");
    rx -= 64;

    // Hairline separator
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(rx, cy - 8, 1, 16);
    rx -= 14;

    // Battery percentage + vector battery glyph
    this.text(`${battery}%`, rx, cy + 1, monoFont(11.5, 500), T.MUTED, "right", "middle");
    rx -= 36;
    const batW = 22;
    const batH = 11;
    const batX = rx - batW;
    const batY = cy - batH / 2;
    this.box(batX, batY, batW, batH, "transparent", "rgba(141, 162, 176, 0.55)", 2.5, 1.2);
    c.fillStyle = "rgba(141, 162, 176, 0.55)";
    c.fillRect(batX + batW + 1, cy - 2.5, 2, 5);
    const fillW = Math.max(3, Math.round((batW - 4) * (battery / 100)));
    c.fillStyle = T.OK;
    c.fillRect(batX + 2, batY + 2, fillW, batH - 4);
    rx = batX - 16;

    // Signal bars (4 bars)
    for (let i = 0; i < 4; i++) {
      const bh = 4 + i * 2.8;
      const bx = rx - (4 - i) * 5;
      c.fillStyle = i < 3 ? T.ACCENT : "rgba(98, 207, 224, 0.35)";
      c.fillRect(bx, cy + 5.5 - bh, 2.8, bh);
    }
    rx -= 34;

    // Live telemetry badge with gentle pulse
    const pulse = 0.55 + 0.45 * Math.sin(nowSeconds * 2.4);
    const pillLabel = "LINK 4 · LIVE";
    const pillW = this.pillBadge(
      rx,
      cy - 11,
      pillLabel,
      T.ACCENT,
      "rgba(98, 207, 224, 0.08)",
      "rgba(98, 207, 224, 0.24)",
      "right",
      false,
    );
    // Custom pulsing dot inside the pill
    const dotX = rx - pillW - 14;
    c.fillStyle = `rgba(98, 207, 224, ${(0.18 * pulse).toFixed(2)})`;
    c.beginPath();
    c.arc(dotX, cy, 6.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = T.ACCENT;
    c.beginPath();
    c.arc(dotX, cy, 2.7, 0, Math.PI * 2);
    c.fill();
  }

  private drawFloatingDock(data: TabletUiData) {
    const c = this.ctx;
    const tabs: Array<{ id: TabletAppId; label: string }> = [
      { id: "map", label: "MAP" },
      { id: "docs", label: "DOCS" },
      { id: "status", label: "STATUS" },
      { id: "inbox", label: "INBOX" },
    ];

    const unreadCount = this.unread.filter(Boolean).length;
    const dockW = 548;
    const dockX = Math.round((DISPLAY_WIDTH - dockW) / 2);
    const dockY = DOCK_Y;

    this.glassPanel(dockX, dockY, dockW, DOCK_H, 16, "rgba(128, 178, 202, 0.24)", true);

    const pad = 6;
    const gap = 6;
    const bw = (dockW - pad * 2 - gap * (tabs.length - 1)) / tabs.length;
    const bh = DOCK_H - pad * 2;

    tabs.forEach((tab, i) => {
      const bx = dockX + pad + i * (bw + gap);
      const by = dockY + pad;
      const active = this.currentApp === tab.id;
      const hovering = this.isHovered("app", tab.id);

      if (active) {
        const activeGrad = c.createLinearGradient(bx, by, bx, by + bh);
        activeGrad.addColorStop(0, "rgba(98, 207, 224, 0.22)");
        activeGrad.addColorStop(1, "rgba(98, 207, 224, 0.08)");
        this.box(bx, by, bw, bh, activeGrad, "rgba(98, 207, 224, 0.45)", 11, 1);

        // Luminous bottom accent bar
        c.fillStyle = T.ACCENT;
        c.beginPath();
        c.roundRect(bx + bw * 0.28, by + bh - 2.5, bw * 0.44, 2.5, 1.5);
        c.fill();
      } else if (hovering) {
        this.box(bx, by, bw, bh, "rgba(255, 255, 255, 0.05)", "rgba(128, 174, 198, 0.22)", 11, 1);
      }

      const iconColor = active ? T.ACCENT : hovering ? T.TEXT : T.MUTED;
      const textColor = active ? T.TEXT : hovering ? T.TEXT : T.MUTED;
      const centerX = bx + bw / 2;
      const centerY = by + bh / 2;

      this.drawTabIcon(tab.id, centerX - 28, centerY, iconColor);
      this.text(
        tab.label,
        centerX - 10,
        centerY + 0.5,
        monoFont(12.5, active ? 600 : 500),
        textColor,
        "left",
        "middle",
      );

      // Unread dot on INBOX tab
      if (tab.id === "inbox" && unreadCount > 0) {
        c.fillStyle = T.WARM;
        c.beginPath();
        c.arc(bx + bw - 14, by + 11, 3.5, 0, Math.PI * 2);
        c.fill();
      }

      this.registerHit(bx, by, bw, bh, "app", tab.id);
    });

    // Subtle contextual footer whispers flanking the floating dock
    const hint =
      this.currentApp === "map"
        ? "DRAG PAN  ·  SCROLL ZOOM"
        : this.currentApp === "docs"
          ? `${data.docs.length} ARCHIVAL RECORD${data.docs.length === 1 ? "" : "S"}`
          : this.currentApp === "status"
            ? "BIOMETRIC TELEMETRY ACTIVE"
            : `${data.threads.length} FIELD LOG ENTR${data.threads.length === 1 ? "Y" : "IES"}`;
    this.text(hint, 26, dockY + DOCK_H / 2 + 1, monoFont(10.5, 500), T.DIM, "left", "middle");
    this.text("VP-OS 2.4  ·  ESC CLOSE", DISPLAY_WIDTH - 26, dockY + DOCK_H / 2 + 1, monoFont(10.5, 500), T.DIM, "right", "middle");
  }

  private drawTabIcon(id: TabletAppId, cx: number, cy: number, color: string) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 1.5;
    c.lineCap = "round";
    c.lineJoin = "round";

    if (id === "map") {
      // Folded topographic map
      c.beginPath();
      c.moveTo(cx - 7, cy - 5);
      c.lineTo(cx - 2.3, cy - 7);
      c.lineTo(cx + 2.3, cy - 5);
      c.lineTo(cx + 7, cy - 7);
      c.lineTo(cx + 7, cy + 5);
      c.lineTo(cx + 2.3, cy + 7);
      c.lineTo(cx - 2.3, cy + 5);
      c.lineTo(cx - 7, cy + 7);
      c.closePath();
      c.moveTo(cx - 2.3, cy - 7);
      c.lineTo(cx - 2.3, cy + 5);
      c.moveTo(cx + 2.3, cy - 5);
      c.lineTo(cx + 2.3, cy + 7);
      c.stroke();
    } else if (id === "docs") {
      // Archival dossier page
      c.beginPath();
      c.moveTo(cx - 5.5, cy - 7);
      c.lineTo(cx + 1.5, cy - 7);
      c.lineTo(cx + 5.5, cy - 3);
      c.lineTo(cx + 5.5, cy + 7);
      c.lineTo(cx - 5.5, cy + 7);
      c.closePath();
      c.moveTo(cx + 1.5, cy - 7);
      c.lineTo(cx + 1.5, cy - 3);
      c.lineTo(cx + 5.5, cy - 3);
      c.moveTo(cx - 2.8, cy + 0.5);
      c.lineTo(cx + 2.8, cy + 0.5);
      c.moveTo(cx - 2.8, cy + 3.5);
      c.lineTo(cx + 1.2, cy + 3.5);
      c.stroke();
    } else if (id === "status") {
      // Telemetry pulse waveform
      c.beginPath();
      c.moveTo(cx - 7.5, cy);
      c.lineTo(cx - 4, cy);
      c.lineTo(cx - 2, cy - 6);
      c.lineTo(cx + 1, cy + 6);
      c.lineTo(cx + 3.2, cy - 2);
      c.lineTo(cx + 5, cy);
      c.lineTo(cx + 7.5, cy);
      c.stroke();
    } else {
      // Field log terminal tray
      c.beginPath();
      c.roundRect(cx - 7, cy - 5.5, 14, 11, 2);
      c.moveTo(cx - 7, cy - 2);
      c.lineTo(cx, cy + 2);
      c.lineTo(cx + 7, cy - 2);
      c.stroke();
    }
    c.restore();
  }

  // ------------------------------------------------------------- MAP app

  private toScreen(wx: number, wy: number, rect = this.mapRect ?? { x: 0, y: 0, w: DISPLAY_WIDTH, h: HOST_H }) {
    return [(wx - this.pan[0]) * this.zoom + rect.w / 2, (wy - this.pan[1]) * this.zoom + rect.h / 2] as const;
  }

  private toWorld(sx: number, sy: number, rect = this.mapRect ?? { x: 0, y: 0, w: DISPLAY_WIDTH, h: HOST_H }) {
    return [(sx - rect.w / 2) / this.zoom + this.pan[0], (sy - rect.h / 2) / this.zoom + this.pan[1]] as const;
  }

  private drawMapApp(plan: TabletPlanData, nowSeconds: number) {
    const c = this.ctx;
    this.mapRect = { x: 0, y: HOST_Y, w: DISPLAY_WIDTH, h: HOST_H };

    // 1. Full-bleed cartographic canvas
    this.drawPlan(plan, nowSeconds);

    // Subtle edge vignette so floating glass HUD stands out cleanly
    const vig = c.createRadialGradient(
      DISPLAY_WIDTH * 0.5,
      HOST_H * 0.48,
      HOST_H * 0.32,
      DISPLAY_WIDTH * 0.5,
      HOST_H * 0.5,
      DISPLAY_WIDTH * 0.68,
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(2, 4, 7, 0.56)");
    c.fillStyle = vig;
    c.fillRect(0, 0, DISPLAY_WIDTH, HOST_H);

    // 2. Top-Left Floating Survey Title Plate
    const plateX = 24;
    const plateY = 22;
    const plateW = 342;
    const plateH = plan.subtitle ? 78 : 64;
    this.glassPanel(plateX, plateY, plateW, plateH, 12, T.LINE, true);
    // Warm archival brass left accent stripe
    c.fillStyle = T.WARM;
    c.beginPath();
    c.roundRect(plateX + 1, plateY + 12, 3, plateH - 24, 1.5);
    c.fill();

    this.text(plan.kicker, plateX + 16, plateY + 21, monoFont(10, 600), T.WARM, "left", "alphabetic", plateW - 28);
    this.text(plan.title, plateX + 16, plateY + 47, sansFont(21, 600), T.TEXT, "left", "alphabetic", plateW - 28);
    if (plan.subtitle) {
      this.text(plan.subtitle, plateX + 16, plateY + 66, monoFont(10.5, 400), T.MUTED, "left", "alphabetic", plateW - 28);
    }

    // 3. Top-Right Floating Compass & Live Telemetry Card
    const telW = 248;
    const telH = 74;
    const telX = DISPLAY_WIDTH - 24 - telW;
    const telY = 22;
    this.glassPanel(telX, telY, telW, telH, 12, T.LINE, true);

    // Mini precision compass rose inside left side of telemetry card
    const compX = telX + 36;
    const compY = telY + telH / 2;
    this.drawCompassRose(compX, compY, 22, plan.player?.yaw ?? null);

    // Coordinates readout (live pointer if over map, else center)
    let readCoords: readonly [number, number] = this.toWorld(DISPLAY_WIDTH / 2, HOST_H / 2);
    let coordTag = "GRID CENTER";
    if (
      this.pointerPos &&
      this.inRect(this.pointerPos[0], this.pointerPos[1], this.mapRect) &&
      !this.hover
    ) {
      readCoords = this.toWorld(this.pointerPos[0], this.pointerPos[1] - HOST_Y);
      coordTag = "CURSOR";
    } else if (plan.player) {
      readCoords = plan.player.pos;
      coordTag = "INVESTIGATOR";
    }

    const tx = telX + 72;
    this.text(coordTag, tx, telY + 21, monoFont(9.5, 600), T.DIM, "left", "alphabetic");
    if (plan.player) {
      const deg = headingDegrees(plan.player.yaw);
      this.text(
        `${String(deg).padStart(3, "0")}° ${cardinalFromDeg(deg)}`,
        telX + telW - 14,
        telY + 21,
        monoFont(10.5, 600),
        T.ACCENT,
        "right",
        "alphabetic",
      );
    }
    const xSign = readCoords[0] >= 0 ? "+" : "";
    const zSign = readCoords[1] >= 0 ? "+" : "";
    this.text(
      `E ${xSign}${readCoords[0].toFixed(1)} m`,
      tx,
      telY + 41,
      monoFont(12.5, 500),
      T.TEXT,
      "left",
      "alphabetic",
    );
    this.text(
      `N ${zSign}${readCoords[1].toFixed(1)} m`,
      tx,
      telY + 59,
      monoFont(12.5, 500),
      T.MUTED,
      "left",
      "alphabetic",
    );

    // 4. Right-Edge Floating Vertical Map Controls Pod
    const podW = 46;
    const hasPlayer = Boolean(plan.player);
    const btnCount = hasPlayer ? 4 : 3;
    const btnSize = 36;
    const btnGap = 5;
    const podPad = 5;
    const podH = podPad * 2 + btnCount * btnSize + (btnCount - 1) * btnGap + 24;
    const podX = DISPLAY_WIDTH - 24 - podW;
    const podY = HOST_H - 96 - podH;
    this.glassPanel(podX, podY, podW, podH, 12, T.LINE, true);

    const tools: Array<{ action: string; icon: "plus" | "minus" | "fit" | "locate" }> = [
      { action: "zoomIn", icon: "plus" },
      { action: "zoomOut", icon: "minus" },
      { action: "fit", icon: "fit" },
      ...(hasPlayer ? [{ action: "centerPlayer", icon: "locate" as const }] : []),
    ];

    tools.forEach((tool, idx) => {
      const bx = podX + podPad;
      const by = podY + podPad + idx * (btnSize + btnGap);
      const hov = this.isHovered(tool.action);
      this.box(
        bx,
        by,
        btnSize,
        btnSize,
        hov ? T.BTN_HOVER_BG : "rgba(255, 255, 255, 0.025)",
        hov ? T.BTN_HOVER_BORDER : T.LINE_SOFT,
        8,
        1,
      );
      this.drawToolIcon(tool.icon, bx + btnSize / 2, by + btnSize / 2, hov ? T.ACCENT : T.TEXT);
      this.registerHit(bx, by, btnSize, btnSize, tool.action);
    });

    // Zoom scale readout at bottom of pod
    const scalePct = Math.round((this.zoom / Math.max(0.1, plan.fitZoom)) * 100);
    this.text(
      `${clamp(scalePct, 10, 999)}%`,
      podX + podW / 2,
      podY + podH - 10,
      monoFont(9.5, 600),
      T.MUTED,
      "center",
      "alphabetic",
    );

    // 5. Bottom-Left Floating Scale Bar + Selected Waypoint / Status Card
    const scaleY = HOST_H - 104;
    this.drawMetricScaleBar(24, scaleY);

    const wp = plan.waypoints[this.selected];
    if (wp) {
      const cardW = 320;
      const cardH = 64;
      const cardX = 24;
      const cardY = scaleY - cardH - 12;
      this.glassPanel(cardX, cardY, cardW, cardH, 11, T.LINE, true);
      const wpColor = wp.kind === "sample" ? T.WARM : wp.kind === "water" ? "#6ec3ec" : T.ACCENT;
      c.fillStyle = wpColor;
      c.beginPath();
      c.arc(cardX + 18, cardY + 23, 4, 0, Math.PI * 2);
      c.fill();
      this.text(
        wp.name,
        cardX + 30,
        cardY + 27,
        sansFont(14, 600),
        T.TEXT,
        "left",
        "alphabetic",
        cardW - 44,
      );
      const coords = `E ${wp.pos[0] >= 0 ? "+" : ""}${wp.pos[0].toFixed(1)} m   N ${wp.pos[1] >= 0 ? "+" : ""}${wp.pos[1].toFixed(1)} m${wp.elev ? `   ${wp.elev}` : ""}`;
      this.text(coords, cardX + 30, cardY + 48, monoFont(11, 400), T.MUTED, "left", "alphabetic", cardW - 44);
    } else if (plan.structures.length === 0) {
      // Uncharted field site indicator
      const cardW = 296;
      const cardH = 38;
      const cardX = 24;
      const cardY = scaleY - cardH - 12;
      this.glassPanel(cardX, cardY, cardW, cardH, 10, T.LINE_SOFT, true);
      c.fillStyle = T.ACCENT;
      c.beginPath();
      c.arc(cardX + 16, cardY + cardH / 2, 3, 0, Math.PI * 2);
      c.fill();
      this.text(
        "LIVE TRACKING  ·  AWAITING FIELD SURVEY",
        cardX + 28,
        cardY + cardH / 2 + 0.5,
        monoFont(10.5, 500),
        T.MUTED,
        "left",
        "middle",
      );
    }
  }

  private drawCompassRose(cx: number, cy: number, r: number, playerYaw: number | null) {
    const c = this.ctx;
    c.save();
    // Outer ring
    c.strokeStyle = T.LINE;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();

    // 8 subtle compass ticks
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const inner = i % 2 === 0 ? r - 5 : r - 3;
      c.strokeStyle = i === 6 ? T.ACCENT : "rgba(141, 162, 176, 0.35)";
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      c.stroke();
    }

    // North needle (always Grid North = up)
    c.fillStyle = T.ACCENT;
    c.beginPath();
    c.moveTo(cx, cy - r + 5);
    c.lineTo(cx + 3.5, cy + 1);
    c.lineTo(cx, cy - 1.5);
    c.lineTo(cx - 3.5, cy + 1);
    c.closePath();
    c.fill();

    // South tail
    c.fillStyle = "rgba(141, 162, 176, 0.35)";
    c.beginPath();
    c.moveTo(cx, cy + r - 6);
    c.lineTo(cx + 2.8, cy + 1);
    c.lineTo(cx - 2.8, cy + 1);
    c.closePath();
    c.fill();

    // Live investigator heading arc indicator on perimeter
    if (playerYaw !== null) {
      const fx = -Math.sin(playerYaw);
      const fy = -Math.cos(playerYaw);
      const ang = Math.atan2(fy, fx);
      c.strokeStyle = T.WARM;
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(cx, cy, r + 2.5, ang - 0.28, ang + 0.28);
      c.stroke();
    }
    c.restore();
  }

  private drawMetricScaleBar(x: number, y: number) {
    const c = this.ctx;
    const targetMeters = 100 / Math.max(this.zoom, 0.05);
    const meters = niceStep(targetMeters);
    const barPx = clamp(meters * this.zoom, 54, 150);

    this.glassPanel(x, y, barPx + 36, 30, 8, T.LINE_SOFT, true);
    const bx = x + 12;
    const by = y + 19;

    c.strokeStyle = T.TEXT;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(bx, by - 5);
    c.lineTo(bx, by);
    c.lineTo(bx + barPx, by);
    c.lineTo(bx + barPx, by - 5);
    // Mid tick
    c.moveTo(bx + barPx / 2, by - 3);
    c.lineTo(bx + barPx / 2, by);
    c.stroke();

    c.fillStyle = T.ACCENT;
    c.fillRect(bx, by - 2.5, barPx / 2, 2.5);

    this.text(`${meters} m`, bx + barPx + 6, y + 16, monoFont(10.5, 600), T.TEXT, "left", "middle");
  }

  private drawToolIcon(icon: "plus" | "minus" | "fit" | "locate", cx: number, cy: number, color: string) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 1.6;
    c.lineCap = "round";
    c.lineJoin = "round";
    if (icon === "plus") {
      c.beginPath();
      c.moveTo(cx - 5.5, cy);
      c.lineTo(cx + 5.5, cy);
      c.moveTo(cx, cy - 5.5);
      c.lineTo(cx, cy + 5.5);
      c.stroke();
    } else if (icon === "minus") {
      c.beginPath();
      c.moveTo(cx - 5.5, cy);
      c.lineTo(cx + 5.5, cy);
      c.stroke();
    } else if (icon === "fit") {
      const r = 6;
      const t = 3.2;
      c.beginPath();
      c.moveTo(cx - r, cy - r + t); c.lineTo(cx - r, cy - r); c.lineTo(cx - r + t, cy - r);
      c.moveTo(cx + r - t, cy - r); c.lineTo(cx + r, cy - r); c.lineTo(cx + r, cy - r + t);
      c.moveTo(cx + r, cy + r - t); c.lineTo(cx + r, cy + r); c.lineTo(cx + r - t, cy + r);
      c.moveTo(cx - r + t, cy + r); c.lineTo(cx - r, cy + r); c.lineTo(cx - r, cy + r - t);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(cx, cy, 5, 0, Math.PI * 2);
      c.moveTo(cx, cy - 8); c.lineTo(cx, cy - 5.5);
      c.moveTo(cx, cy + 5.5); c.lineTo(cx, cy + 8);
      c.moveTo(cx - 8, cy); c.lineTo(cx - 5.5, cy);
      c.moveTo(cx + 5.5, cy); c.lineTo(cx + 8, cy);
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  private polyline(points: Array<[number, number]>) {
    const c = this.ctx;
    if (!points.length) return;
    c.beginPath();
    points.forEach(([x, y], i) => {
      const [sx, sy] = this.toScreen(x, y);
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    });
  }

  private drawPlan(plan: TabletPlanData, nowSeconds: number) {
    const c = this.ctx;
    const rect = this.mapRect!;

    // Deep cartographic field background
    const mapBg = c.createRadialGradient(rect.w * 0.5, rect.h * 0.45, 40, rect.w * 0.5, rect.h * 0.5, rect.w * 0.65);
    mapBg.addColorStop(0, "#0a131c");
    mapBg.addColorStop(0.65, "#060b10");
    mapBg.addColorStop(1, "#04070a");
    c.fillStyle = mapBg;
    c.fillRect(0, 0, rect.w, rect.h);

    this.drawAdaptiveGrid();
    if (plan.water?.length) this.drawWater(plan.water);
    if (plan.contours) this.drawContoursDemo();

    // Dual-stroke tracks / roads
    for (const track of plan.tracks) {
      if (track.length < 2) continue;
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";
      this.polyline(track);
      c.strokeStyle = "rgba(4, 8, 12, 0.75)";
      c.lineWidth = 5;
      c.stroke();
      this.polyline(track);
      c.strokeStyle = "rgba(219, 169, 98, 0.72)";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    this.drawStructures(plan);
    this.drawWaypoints(plan, nowSeconds);
    if (plan.player) this.drawPlayerMarker(plan.player, nowSeconds);
  }

  private drawAdaptiveGrid() {
    const c = this.ctx;
    const rect = this.mapRect!;
    const majorStep = niceStep(95 / Math.max(this.zoom, 0.05));
    const minorStep = majorStep / 5;
    const showMinor = minorStep * this.zoom >= 14;

    const [tlx, tly] = this.toWorld(0, 0);
    const [brx, bry] = this.toWorld(rect.w, rect.h);

    c.save();
    // Minor grid
    if (showMinor) {
      c.lineWidth = 1;
      c.strokeStyle = "rgba(74, 110, 130, 0.10)";
      c.beginPath();
      for (let x = Math.floor(tlx / minorStep) * minorStep; x <= brx; x += minorStep) {
        const sx = Math.round(this.toScreen(x, 0)[0]) + 0.5;
        c.moveTo(sx, 0);
        c.lineTo(sx, rect.h);
      }
      for (let y = Math.floor(tly / minorStep) * minorStep; y <= bry; y += minorStep) {
        const sy = Math.round(this.toScreen(0, y)[1]) + 0.5;
        c.moveTo(0, sy);
        c.lineTo(rect.w, sy);
      }
      c.stroke();
    }

    // Major grid lines
    c.lineWidth = 1;
    c.strokeStyle = "rgba(92, 138, 162, 0.20)";
    c.beginPath();
    const majorXs: number[] = [];
    const majorYs: number[] = [];
    for (let x = Math.floor(tlx / majorStep) * majorStep; x <= brx; x += majorStep) {
      const sx = Math.round(this.toScreen(x, 0)[0]) + 0.5;
      majorXs.push(x);
      c.moveTo(sx, 0);
      c.lineTo(sx, rect.h);
    }
    for (let y = Math.floor(tly / majorStep) * majorStep; y <= bry; y += majorStep) {
      const sy = Math.round(this.toScreen(0, y)[1]) + 0.5;
      majorYs.push(y);
      c.moveTo(0, sy);
      c.lineTo(rect.w, sy);
    }
    c.stroke();

    // Precision crosshair ticks at major intersections
    c.strokeStyle = "rgba(130, 186, 210, 0.34)";
    c.beginPath();
    for (const x of majorXs) {
      const sx = Math.round(this.toScreen(x, 0)[0]) + 0.5;
      for (const y of majorYs) {
        const sy = Math.round(this.toScreen(0, y)[1]) + 0.5;
        c.moveTo(sx - 3, sy);
        c.lineTo(sx + 3, sy);
        c.moveTo(sx, sy - 3);
        c.lineTo(sx, sy + 3);
      }
    }
    c.stroke();

    // Accented datum origin axes (X=0, Z=0)
    const [ox, oy] = this.toScreen(0, 0);
    c.strokeStyle = "rgba(98, 207, 224, 0.22)";
    c.setLineDash([5, 5]);
    c.beginPath();
    if (ox >= 0 && ox <= rect.w) {
      c.moveTo(Math.round(ox) + 0.5, 0);
      c.lineTo(Math.round(ox) + 0.5, rect.h);
    }
    if (oy >= 0 && oy <= rect.h) {
      c.moveTo(0, Math.round(oy) + 0.5);
      c.lineTo(rect.w, Math.round(oy) + 0.5);
    }
    c.stroke();
    c.setLineDash([]);

    // Clean coordinate ruler labels along top & left viewport edges (avoiding top HUD plates)
    c.font = monoFont(9.5, 500);
    c.fillStyle = "rgba(130, 162, 180, 0.52)";
    c.textAlign = "left";
    c.textBaseline = "top";
    for (const x of majorXs) {
      const sx = this.toScreen(x, 0)[0];
      if (sx > 380 && sx < rect.w - 290) {
        c.fillText(`${Math.round(x)}`, sx + 5, 8);
      }
    }
    c.textBaseline = "bottom";
    for (const y of majorYs) {
      const sy = this.toScreen(0, y)[1];
      if (sy > 116 && sy < rect.h - 170) {
        c.fillText(`${Math.round(y)}`, 8, sy - 4);
      }
    }
    c.restore();
  }

  private drawWater(water: Array<[number, number]>) {
    const c = this.ctx;
    c.save();
    this.polyline(water);
    c.closePath();
    c.fillStyle = "rgba(44, 118, 152, 0.24)";
    c.fill();
    c.strokeStyle = "rgba(96, 186, 220, 0.62)";
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  private drawContoursDemo() {
    const c = this.ctx;
    c.save();
    c.lineWidth = 1.1;
    c.strokeStyle = "rgba(110, 148, 140, 0.36)";
    for (let ring = 0; ring < 7; ring++) {
      const radius = 6 + ring * 5.4;
      c.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (Math.PI * 2 * i) / 72;
        const wobble = 1 + 0.16 * Math.sin(a * 3 + ring * 0.7) + 0.08 * Math.cos(a * 5);
        const wx = Math.cos(a) * radius * wobble - 3;
        const wy = Math.sin(a) * 0.82 * radius * wobble - 22;
        const [sx, sy] = this.toScreen(wx, wy);
        if (i === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }
    c.restore();
  }

  private drawStructures(plan: TabletPlanData) {
    const c = this.ctx;
    for (const s of plan.structures) {
      const [ax, ay] = this.toScreen(s.rect[0], s.rect[1]);
      const [bx, by] = this.toScreen(s.rect[0] + s.rect[2], s.rect[1] + s.rect[3]);
      const w = bx - ax;
      const h = by - ay;
      if (w < 2 || h < 2) continue;

      const utility = s.kind === "utility";
      c.save();
      c.fillStyle = utility ? "rgba(74, 114, 132, 0.22)" : "rgba(128, 176, 192, 0.16)";
      c.fillRect(ax, ay, w, h);

      // Subtle inner architectural stroke
      c.strokeStyle = utility ? "rgba(116, 168, 188, 0.52)" : "rgba(176, 214, 224, 0.72)";
      c.lineWidth = 1.4;
      c.strokeRect(ax, ay, w, h);

      // Crisp corner brackets on larger rooms/structures
      if (w > 28 && h > 22) {
        const t = Math.min(7, w * 0.18, h * 0.18);
        c.strokeStyle = utility ? T.ACCENT : T.WARM;
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(ax, ay + t); c.lineTo(ax, ay); c.lineTo(ax + t, ay);
        c.moveTo(bx - t, ay); c.lineTo(bx, ay); c.lineTo(bx, ay + t);
        c.moveTo(bx, by - t); c.lineTo(bx, by); c.lineTo(bx - t, by);
        c.moveTo(ax + t, by); c.lineTo(ax, by); c.lineTo(ax, by - t);
        c.stroke();

        // Centered clean room/structure label
        this.text(
          s.name,
          ax + w / 2,
          ay + h / 2,
          monoFont(10.5, 500),
          "rgba(226, 238, 244, 0.88)",
          "center",
          "middle",
          Math.max(0, w - 12),
        );
      }
      c.restore();
    }
  }

  private drawWaypoints(plan: TabletPlanData, nowSeconds: number) {
    const c = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(nowSeconds * 3.2);

    plan.waypoints.forEach((wp, i) => {
      const [px, py] = this.toScreen(wp.pos[0], wp.pos[1]);
      const selected = i === this.selected;
      let color: string = T.ACCENT;
      if (wp.kind === "sample") color = T.WARM;
      if (wp.kind === "water") color = "#6ec3ec";

      c.save();
      if (selected) {
        c.strokeStyle = color;
        c.lineWidth = 1.5;
        c.globalAlpha = 0.45 + 0.45 * pulse;
        c.beginPath();
        c.arc(px, py, 12 + pulse * 3, 0, Math.PI * 2);
        c.stroke();

        c.fillStyle = color;
        c.globalAlpha = 0.16;
        c.beginPath();
        c.arc(px, py, 11, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      }

      // Distinct geometric marker per waypoint class
      c.fillStyle = color;
      c.strokeStyle = "#05090e";
      c.lineWidth = 1.5;
      if (wp.kind === "sample") {
        c.beginPath();
        c.moveTo(px, py - 5.5);
        c.lineTo(px + 5.5, py);
        c.lineTo(px, py + 5.5);
        c.lineTo(px - 5.5, py);
        c.closePath();
        c.fill();
        c.stroke();
      } else if (wp.kind === "water") {
        c.beginPath();
        c.arc(px, py, 4.8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      } else {
        c.beginPath();
        c.arc(px, py, 4.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Crisp pill-backed label for selected waypoint, subtle shadowed label otherwise
      const labelFont = monoFont(selected ? 11.5 : 10.5, selected ? 600 : 500);
      if (selected) {
        c.font = labelFont;
        const lw = c.measureText(wp.name).width;
        this.box(px + 11, py - 11, lw + 12, 20, "rgba(7, 13, 19, 0.88)", color, 5, 1);
        this.text(wp.name, px + 17, py - 0.5, labelFont, T.TEXT, "left", "middle");
      } else {
        c.shadowColor = "rgba(0, 0, 0, 0.85)";
        c.shadowBlur = 4;
        this.text(wp.name, px + 10, py - 4, labelFont, "rgba(182, 202, 214, 0.82)", "left", "alphabetic");
      }
      c.restore();
    });
  }

  private drawPlayerMarker(player: { pos: [number, number]; yaw: number }, nowSeconds: number) {
    const c = this.ctx;
    const [px, py] = this.toScreen(player.pos[0], player.pos[1]);
    // World forward is (-sin yaw, -cos yaw) in plan (x east, y south)
    const fx = -Math.sin(player.yaw);
    const fy = -Math.cos(player.yaw);
    const ang = Math.atan2(fy, fx);

    c.save();

    // Subtle metric range rings around investigator (gives instant spatial scale)
    const ringMeters = niceStep(60 / Math.max(this.zoom, 0.1));
    c.setLineDash([4, 6]);
    c.lineWidth = 1;
    for (let k = 1; k <= 2; k++) {
      const rPx = ringMeters * k * this.zoom;
      if (rPx < 28 || rPx > 460) continue;
      c.strokeStyle = k === 1 ? "rgba(98, 207, 224, 0.18)" : "rgba(98, 207, 224, 0.09)";
      c.beginPath();
      c.arc(px, py, rPx, 0, Math.PI * 2);
      c.stroke();
      this.text(
        `${ringMeters * k}m`,
        px + rPx * 0.707 + 4,
        py - rPx * 0.707 - 2,
        monoFont(9, 500),
        "rgba(98, 207, 224, 0.36)",
        "left",
        "alphabetic",
      );
    }
    c.setLineDash([]);

    // Soft directional vision cone
    const coneRadius = 64;
    const coneGrad = c.createRadialGradient(px, py, 4, px, py, coneRadius);
    coneGrad.addColorStop(0, "rgba(98, 207, 224, 0.34)");
    coneGrad.addColorStop(0.55, "rgba(98, 207, 224, 0.10)");
    coneGrad.addColorStop(1, "rgba(98, 207, 224, 0)");
    c.fillStyle = coneGrad;
    c.beginPath();
    c.moveTo(px, py);
    c.arc(px, py, coneRadius, ang - 0.46, ang + 0.46);
    c.closePath();
    c.fill();

    // Animated telemetry pulse ring
    const pulseT = (nowSeconds * 0.45) % 1;
    c.strokeStyle = `rgba(98, 207, 224, ${((1 - pulseT) * 0.48).toFixed(2)})`;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(px, py, 10 + pulseT * 26, 0, Math.PI * 2);
    c.stroke();

    // Crisp outer halo + directional chevron
    c.translate(px, py);
    c.rotate(ang);
    c.fillStyle = "rgba(5, 10, 15, 0.9)";
    c.beginPath();
    c.arc(0, 0, 9.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = T.ACCENT;
    c.lineWidth = 1.8;
    c.stroke();

    // Forward arrow tip
    c.fillStyle = T.TEXT;
    c.beginPath();
    c.moveTo(7.5, 0);
    c.lineTo(-3.8, -4.4);
    c.lineTo(-1.8, 0);
    c.lineTo(-3.8, 4.4);
    c.closePath();
    c.fill();
    c.restore();
  }

  // ------------------------------------------------------------- DOCS app

  private drawDocsApp(data: TabletUiData) {
    const c = this.ctx;
    const docs = data.docs;
    if (!docs.length) return;
    this.docIndex = ((this.docIndex % docs.length) + docs.length) % docs.length;
    const doc = docs[this.docIndex];

    const pad = 22;
    const panelH = APP_SAFE_BOTTOM - pad;
    const sideW = 356;

    // Left Index Panel
    this.glassPanel(pad, pad, sideW, panelH, 14, T.LINE, true);
    this.text(data.docsKicker, pad + 20, pad + 30, monoFont(11, 600), T.WARM, "left", "alphabetic", sideW - 96);
    this.pillBadge(
      pad + sideW - 18,
      pad + 14,
      `${String(docs.length).padStart(2, "0")}`,
      T.ACCENT,
      T.ACCENT_SOFT,
      "rgba(98, 207, 224, 0.28)",
      "right",
    );
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(pad + 18, pad + 48, sideW - 36, 1);

    // Scrollable doc card list
    const listTop = pad + 58;
    const listH = panelH - 70;
    const rowH = 66;
    const rowGap = 8;
    const maxScroll = Math.max(0, docs.length * (rowH + rowGap) - listH);
    this.docListScroll = clamp(this.docListScroll, 0, maxScroll);

    c.save();
    c.beginPath();
    c.rect(pad + 10, listTop, sideW - 20, listH);
    c.clip();

    docs.forEach((d, i) => {
      const ry = listTop + i * (rowH + rowGap) - this.docListScroll;
      if (ry + rowH < listTop || ry > listTop + listH) return;
      const rx = pad + 14;
      const rw = sideW - 28;
      const active = i === this.docIndex;
      const hov = this.isHovered("doc", i);

      const bg = active
        ? "rgba(98, 207, 224, 0.13)"
        : hov
          ? "rgba(255, 255, 255, 0.04)"
          : "rgba(255, 255, 255, 0.015)";
      const border = active ? "rgba(98, 207, 224, 0.42)" : hov ? T.LINE : T.LINE_SOFT;
      this.box(rx, ry, rw, rowH, bg, border, 10, 1);

      if (active) {
        c.fillStyle = T.ACCENT;
        c.beginPath();
        c.roundRect(rx + 1, ry + 12, 3, rowH - 24, 1.5);
        c.fill();
      }

      const idxStr = String(i + 1).padStart(2, "0");
      this.text(idxStr, rx + 14, ry + 23, monoFont(10, 600), active ? T.ACCENT : T.DIM, "left", "alphabetic");
      this.text(d.tag, rx + 36, ry + 23, monoFont(9.5, 600), active ? T.WARM : T.MUTED, "left", "alphabetic", rw - 50);
      this.text(d.title, rx + 14, ry + 46, sansFont(14, active ? 600 : 500), active ? T.TEXT : T.MUTED, "left", "alphabetic", rw - 28);

      this.registerHit(rx, ry, rw, rowH, "doc", i);
    });
    c.restore();

    // Right Editorial Reading Stage
    const rx = pad + sideW + 18;
    const rw = DISPLAY_WIDTH - rx - pad;
    this.glassPanel(rx, pad, rw, panelH, 14, T.LINE, true);

    const ix = rx + 32;
    const iw = rw - 64;
    let cy = pad + 32;

    this.pillBadge(ix, cy - 4, doc.tag, T.WARM, T.WARM_SOFT, "rgba(219, 169, 98, 0.36)", "left");
    this.text(
      `RECORD ${String(this.docIndex + 1).padStart(2, "0")} / ${String(docs.length).padStart(2, "0")}`,
      rx + rw - 32,
      cy + 7,
      monoFont(11, 500),
      T.DIM,
      "right",
      "middle",
    );
    cy += 38;

    this.text(doc.title, ix, cy + 22, sansFont(28, 600), T.TEXT, "left", "alphabetic", iw);
    cy += 42;

    const divGrad = c.createLinearGradient(ix, cy, ix + iw, cy);
    divGrad.addColorStop(0, T.WARM);
    divGrad.addColorStop(0.35, "rgba(98, 207, 224, 0.35)");
    divGrad.addColorStop(1, "rgba(116, 160, 184, 0.05)");
    c.fillStyle = divGrad;
    c.fillRect(ix, cy, iw, 1.5);
    cy += 24;

    const bodyH = panelH - (cy - pad) - 74;
    this.drawRichBody(doc.body, ix, cy, iw, bodyH, this.docBodyScroll);

    // Bottom Navigation Row inside detail card
    const navY = pad + panelH - 54;
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(ix, navY - 12, iw, 1);

    this.drawActionPill(ix, navY, 134, 36, "‹  PREVIOUS", "docPrev");
    this.drawActionPill(ix + 146, navY, 134, 36, "NEXT  ›", "docNext");

    // Compact pagination dots on right
    const maxDots = Math.min(docs.length, 10);
    const dotSpacing = 12;
    const startDotX = rx + rw - 32 - (maxDots - 1) * dotSpacing;
    for (let i = 0; i < maxDots; i++) {
      const isCur = i === this.docIndex % maxDots;
      c.fillStyle = isCur ? T.ACCENT : "rgba(141, 162, 176, 0.25)";
      c.beginPath();
      c.arc(startDotX + i * dotSpacing, navY + 18, isCur ? 3.5 : 2.2, 0, Math.PI * 2);
      c.fill();
    }
  }

  private drawActionPill(x: number, y: number, w: number, h: number, label: string, action: string) {
    const hov = this.isHovered(action);
    this.box(
      x,
      y,
      w,
      h,
      hov ? T.BTN_HOVER_BG : "rgba(255, 255, 255, 0.03)",
      hov ? T.BTN_HOVER_BORDER : T.LINE,
      9,
      1,
    );
    this.text(label, x + w / 2, y + h / 2 + 0.5, monoFont(11.5, 600), hov ? T.ACCENT : T.TEXT, "center", "middle");
    this.registerHit(x, y, w, h, action);
  }

  private drawRichBody(body: string, x: number, y: number, maxW: number, maxH: number, scrollY = 0) {
    const c = this.ctx;
    const lineH = 26;
    const paragraphs = body.split("\n");

    c.save();
    c.beginPath();
    c.rect(x, y, maxW, maxH);
    c.clip();

    let cy = y - scrollY;
    for (const para of paragraphs) {
      if (para.trim() === "") {
        cy += 14;
        continue;
      }

      type Run = { text: string; bold: boolean };
      const runs: Run[] = [];
      const re = /\[b\]([\s\S]*?)\[\/b\]/g;
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(para)) !== null) {
        if (m.index > last) runs.push({ text: para.slice(last, m.index), bold: false });
        runs.push({ text: m[1], bold: true });
        last = m.index + m[0].length;
      }
      if (last < para.length) runs.push({ text: para.slice(last), bold: false });

      type Word = { text: string; bold: boolean; spaceBefore: boolean };
      const words: Word[] = [];
      for (const run of runs) {
        const parts = run.text.split(/(\s+)/).filter((s) => s.length > 0);
        for (const part of parts) {
          if (/^\s+$/.test(part)) continue;
          words.push({ text: part, bold: run.bold, spaceBefore: words.length > 0 });
        }
      }

      let line: Word[] = [];
      const flush = () => {
        if (!line.length) return;
        if (cy + lineH >= y && cy <= y + maxH) {
          let lx = x;
          c.textBaseline = "alphabetic";
          for (const w of line) {
            c.font = w.bold ? monoFont(13.5, 600) : sansFont(15.5, 400);
            if (w.spaceBefore && lx > x) lx += c.measureText(" ").width;
            c.fillStyle = w.bold ? T.ACCENT : "rgba(226, 234, 240, 0.90)";
            c.textAlign = "left";
            c.fillText(w.text, lx, cy + 16);
            lx += c.measureText(w.text).width;
          }
        }
        line = [];
        cy += lineH;
      };

      for (const w of words) {
        c.font = w.bold ? monoFont(13.5, 600) : sansFont(15.5, 400);
        const ww = c.measureText(w.text).width + (w.spaceBefore ? c.measureText(" ").width : 0);
        const lineW = line.reduce((acc, lw) => {
          c.font = lw.bold ? monoFont(13.5, 600) : sansFont(15.5, 400);
          return acc + c.measureText(lw.text).width + (lw.spaceBefore ? c.measureText(" ").width : 0);
        }, 0);
        if (line.length && lineW + ww > maxW) flush();
        line.push(w);
      }
      flush();
    }
    c.restore();
  }

  // ------------------------------------------------------------- STATUS app

  private drawStatusApp(data: TabletUiData, now: number) {
    const c = this.ctx;
    const pad = 24;

    // Top summary row
    this.text("INVESTIGATOR TELEMETRY", pad, 34, monoFont(11, 600), T.WARM, "left", "alphabetic");
    this.text("Field readiness & biometric diagnostics", pad, 60, sansFont(23, 600), T.TEXT, "left", "alphabetic");

    const nominal = data.pillText.includes("NOMINAL");
    this.pillBadge(
      DISPLAY_WIDTH - pad,
      36,
      data.pillText,
      nominal ? T.OK : T.WARN,
      nominal ? T.OK_SOFT : T.WARN_SOFT,
      nominal ? "rgba(94, 209, 154, 0.36)" : "rgba(224, 159, 79, 0.42)",
      "right",
      true,
    );

    // Modern radial gauge cards
    const cardsY = 82;
    const logH = 128;
    const cardsH = APP_SAFE_BOTTOM - cardsY - logH - 18;
    const cols = Math.max(1, data.gauges.length);
    const gap = 18;
    const cw = (DISPLAY_WIDTH - pad * 2 - gap * (cols - 1)) / cols;

    data.gauges.forEach((g, i) => {
      const x = pad + i * (cw + gap);
      const isOk = g.state === "NOMINAL";
      const accent = isOk ? T.ACCENT : T.WARN;
      this.glassPanel(x, cardsY, cw, cardsH, 14, isOk ? T.LINE : "rgba(224, 159, 79, 0.34)", true);

      // Card header + semantic pill
      this.text(g.name, x + 22, cardsY + 30, monoFont(11.5, 600), T.MUTED, "left", "alphabetic");
      this.pillBadge(
        x + cw - 20,
        cardsY + 16,
        g.state,
        isOk ? T.OK : T.WARN,
        isOk ? T.OK_SOFT : T.WARN_SOFT,
        isOk ? "rgba(94, 209, 154, 0.32)" : "rgba(224, 159, 79, 0.38)",
        "right",
      );

      // Multi-layered high-precision radial gauge
      const gaugeTop = cardsY + 54;
      const gaugeH = Math.max(150, cardsH - 150);
      const cx = x + cw / 2;
      const cy = gaugeTop + gaugeH * 0.54;
      const radius = Math.min(cw * 0.30, gaugeH * 0.46);
      const start = (138 * Math.PI) / 180;
      const end = (402 * Math.PI) / 180;
      const value = clamp(g.value + Math.sin(now * 0.9 + i * 1.4) * 0.008, 0, 1);
      const curAngle = start + (end - start) * value;

      c.save();
      // Outer fine precision tick marks
      const tickCount = 24;
      for (let t = 0; t <= tickCount; t++) {
        const a = start + ((end - start) * t) / tickCount;
        const lit = t / tickCount <= value;
        c.strokeStyle = lit ? "rgba(98, 207, 224, 0.45)" : "rgba(141, 162, 176, 0.16)";
        c.lineWidth = t % 6 === 0 ? 1.6 : 1;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * (radius + 9), cy + Math.sin(a) * (radius + 9));
        c.lineTo(cx + Math.cos(a) * (radius + (t % 6 === 0 ? 15 : 12.5)), cy + Math.sin(a) * (radius + (t % 6 === 0 ? 15 : 12.5)));
        c.stroke();
      }

      // Base track arc
      c.lineCap = "round";
      c.strokeStyle = "rgba(141, 162, 176, 0.12)";
      c.lineWidth = 10;
      c.beginPath();
      c.arc(cx, cy, radius, start, end);
      c.stroke();

      // Active value arc with soft glow
      c.shadowColor = isOk ? "rgba(98, 207, 224, 0.45)" : "rgba(224, 159, 79, 0.45)";
      c.shadowBlur = 12;
      c.strokeStyle = accent;
      c.lineWidth = 10;
      c.beginPath();
      c.arc(cx, cy, radius, start, curAngle);
      c.stroke();

      // Glowing indicator tip dot
      const tx = cx + Math.cos(curAngle) * radius;
      const ty = cy + Math.sin(curAngle) * radius;
      c.fillStyle = T.TEXT;
      c.beginPath();
      c.arc(tx, ty, 3.2, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Numeric readout centered inside dial
      this.text(`${Math.round(value * 100)}%`, cx, cy + 6, sansFont(36, 600), T.TEXT, "center", "middle");
      this.text(g.unit, cx, cy + 34, monoFont(10.5, 500), T.DIM, "center", "middle");

      // Divider & detail copy
      const detY = cardsY + cardsH - 68;
      c.fillStyle = T.LINE_SOFT;
      c.fillRect(x + 22, detY - 12, cw - 44, 1);
      this.wrapText(g.detail, x + 22, detY + 6, cw - 44, sansFont(12.5, 400), T.MUTED, 18, cardsY + cardsH - 14);
    });

    // Bottom Diagnostics & Event Log Glass Panel
    const ly = cardsY + cardsH + 18;
    this.glassPanel(pad, ly, DISPLAY_WIDTH - pad * 2, logH, 14, T.LINE, true);

    this.text("SYSTEM EVENT STREAM", pad + 22, ly + 28, monoFont(10.5, 600), T.WARM, "left", "alphabetic");

    // Subtle live biometric waveform on the right of the log panel
    const waveX = DISPLAY_WIDTH - pad - 240;
    const waveY = ly + 22;
    const waveW = 216;
    c.save();
    c.strokeStyle = "rgba(98, 207, 224, 0.42)";
    c.lineWidth = 1.4;
    c.beginPath();
    for (let px = 0; px <= waveW; px += 3) {
      const phase = px * 0.085 - now * 4.2;
      const spike = Math.pow(Math.max(0, Math.sin(phase)), 12) * -10;
      const ripple = Math.sin(phase * 2.7) * 1.4;
      const py = waveY + spike + ripple;
      if (px === 0) c.moveTo(waveX + px, py);
      else c.lineTo(waveX + px, py);
    }
    c.stroke();
    c.restore();

    c.fillStyle = T.LINE_SOFT;
    c.fillRect(pad + 22, ly + 42, DISPLAY_WIDTH - pad * 2 - 44, 1);

    // Event pills row
    let ex = pad + 22;
    const ey = ly + 62;
    const maxEx = DISPLAY_WIDTH - pad - 22;
    for (const e of data.logEntries) {
      const color = e.kind === "warn" ? T.WARN : e.kind === "ok" ? T.OK : T.ACCENT;
      const label = `${e.time}  ·  ${e.text}`;
      c.font = monoFont(12, 500);
      const pw = Math.min(maxEx - ex, c.measureText(label).width + 34);
      if (pw < 80) break;
      this.box(ex, ey, pw, 40, "rgba(255, 255, 255, 0.025)", T.LINE_SOFT, 9, 1);
      c.fillStyle = color;
      c.beginPath();
      c.arc(ex + 14, ey + 20, 3.5, 0, Math.PI * 2);
      c.fill();
      this.text(label, ex + 26, ey + 20.5, monoFont(12, 500), T.TEXT, "left", "middle", pw - 34);
      ex += pw + 12;
      if (ex > maxEx - 90) break;
    }
  }

  private wrapText(text: string, x: number, y: number, maxW: number, font: string, color: string, lineH: number, maxY?: number) {
    const c = this.ctx;
    c.font = font;
    c.fillStyle = color;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const words = text.split(/\s+/).filter(Boolean);
    let line = "";
    let cy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (c.measureText(test).width > maxW && line) {
        if (maxY !== undefined && cy > maxY) return cy;
        c.fillText(line, x, cy);
        cy += lineH;
        line = w;
      } else line = test;
    }
    if (line && (maxY === undefined || cy <= maxY)) c.fillText(line, x, cy);
    return cy;
  }

  // ------------------------------------------------------------- INBOX app

  private drawInboxApp(data: TabletUiData) {
    const c = this.ctx;
    const threads = data.threads;
    if (!threads.length) return;
    this.syncThreads(threads);
    const thread = threads[this.threadIndex];

    const pad = 22;
    const panelH = APP_SAFE_BOTTOM - pad;
    const sideW = 394;

    // Left Thread List Panel
    this.glassPanel(pad, pad, sideW, panelH, 14, T.LINE, true);
    this.text(data.threadsKicker, pad + 20, pad + 30, monoFont(11, 600), T.WARM, "left", "alphabetic", sideW - 96);
    this.pillBadge(
      pad + sideW - 18,
      pad + 14,
      `${String(threads.length).padStart(2, "0")}`,
      T.ACCENT,
      T.ACCENT_SOFT,
      "rgba(98, 207, 224, 0.28)",
      "right",
    );
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(pad + 18, pad + 48, sideW - 36, 1);

    const listTop = pad + 58;
    const listH = panelH - 70;
    const rowH = 74;
    const rowGap = 8;
    const maxScroll = Math.max(0, threads.length * (rowH + rowGap) - listH);
    this.threadListScroll = clamp(this.threadListScroll, 0, maxScroll);

    c.save();
    c.beginPath();
    c.rect(pad + 10, listTop, sideW - 20, listH);
    c.clip();

    threads.forEach((th, i) => {
      const ry = listTop + i * (rowH + rowGap) - this.threadListScroll;
      if (ry + rowH < listTop || ry > listTop + listH) return;
      const rx = pad + 14;
      const rw = sideW - 28;
      const active = i === this.threadIndex;
      const hov = this.isHovered("thread", i);
      const isUnread = this.unread[i];

      const bg = active
        ? "rgba(98, 207, 224, 0.13)"
        : hov
          ? "rgba(255, 255, 255, 0.04)"
          : "rgba(255, 255, 255, 0.015)";
      const border = active ? "rgba(98, 207, 224, 0.42)" : hov ? T.LINE : T.LINE_SOFT;
      this.box(rx, ry, rw, rowH, bg, border, 10, 1);

      if (active) {
        c.fillStyle = T.ACCENT;
        c.beginPath();
        c.roundRect(rx + 1, ry + 14, 3, rowH - 28, 1.5);
        c.fill();
      }

      if (isUnread) {
        c.fillStyle = T.WARM;
        c.beginPath();
        c.arc(rx + 16, ry + 26, 3.5, 0, Math.PI * 2);
        c.fill();
      }

      const tx = isUnread ? rx + 28 : rx + 16;
      this.text(
        th.subject,
        tx,
        ry + 30,
        sansFont(14.5, active || isUnread ? 600 : 500),
        active || isUnread ? T.TEXT : T.MUTED,
        "left",
        "alphabetic",
        rw - (tx - rx) - 16,
      );
      this.text(th.from.toUpperCase(), rx + 16, ry + 54, monoFont(10.5, 500), active ? T.ACCENT : T.DIM, "left", "alphabetic", rw - 90);
      this.text(th.time, rx + rw - 14, ry + 54, monoFont(10.5, 500), T.DIM, "right", "alphabetic");

      this.registerHit(rx, ry, rw, rowH, "thread", i);
    });
    c.restore();

    // Right Message Reader Panel
    const dx = pad + sideW + 18;
    const dw = DISPLAY_WIDTH - dx - pad;
    this.glassPanel(dx, pad, dw, panelH, 14, T.LINE, true);

    const ix = dx + 32;
    const iw = dw - 64;
    let cy = pad + 32;

    this.pillBadge(ix, cy - 4, thread.from.toUpperCase(), T.ACCENT, T.ACCENT_SOFT, "rgba(98, 207, 224, 0.30)", "left");
    this.text(thread.time, dx + dw - 32, cy + 7, monoFont(11.5, 500), T.MUTED, "right", "middle");
    cy += 38;

    this.text(thread.subject, ix, cy + 20, sansFont(25, 600), T.TEXT, "left", "alphabetic", iw);
    cy += 40;

    c.fillStyle = T.LINE_SOFT;
    c.fillRect(ix, cy, iw, 1);
    cy += 22;

    c.save();
    c.beginPath();
    c.rect(ix, cy, iw, panelH - (cy - pad) - 20);
    c.clip();

    for (const msg of thread.messages) {
      const cardW = Math.min(iw, 680);
      const lines = this.measureWrap(msg.text, cardW - 44, sansFont(15, 400));
      const bh = 44 + lines.length * 23 + 18;
      this.box(ix, cy, cardW, bh, "rgba(255, 255, 255, 0.025)", T.LINE_SOFT, 11, 1);

      // Left archival brass stripe on observation cards
      c.fillStyle = T.WARM;
      c.beginPath();
      c.roundRect(ix + 1, cy + 14, 3, bh - 28, 1.5);
      c.fill();

      this.text(msg.from.toUpperCase(), ix + 22, cy + 26, monoFont(10.5, 600), T.ACCENT, "left", "alphabetic");
      this.text(msg.time, ix + cardW - 18, cy + 26, monoFont(10.5, 500), T.DIM, "right", "alphabetic");

      let ty = cy + 52;
      c.font = sansFont(15, 400);
      c.fillStyle = "rgba(232, 239, 244, 0.92)";
      c.textAlign = "left";
      for (const line of lines) {
        c.fillText(line, ix + 22, ty);
        ty += 23;
      }
      cy += bh + 14;
      if (cy > pad + panelH - 30) break;
    }
    c.restore();
  }

  private measureWrap(text: string, maxW: number, font: string): string[] {
    const c = this.ctx;
    c.font = font;
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (c.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  /** Debug/verification snapshot. */
  debugState() {
    return {
      app: this.currentApp,
      zoom: this.zoom,
      pan: [...this.pan],
      selected: this.selected,
      docIndex: this.docIndex,
      threadIndex: this.threadIndex,
    };
  }
}