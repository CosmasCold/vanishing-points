/**
 * TabletDisplaySurface — the Three.js equivalent of Godot's TabletDisplay:
 * a 1280x800 offscreen surface (resolution == design_size) hosting the demo
 * shell + applications, rendered with Canvas2D replicating the Godot Control
 * layouts, TabletTheme metrics/colours/fonts from
 * rugged-field-tablet/addons/rugged_tablet/{demo_apps,src/tablet_theme.gd}.
 *
 * The presenter maps pointer positions to normalised UVs and forwards them
 * here in surface pixels, exactly as TabletDisplay.pointer_move/button do.
 * Content is data-driven by the host game (plan/docs/gauges/threads supplied
 * per draw via getData), never a parallel store.
 */
import {
  TABLET_MONO,
  TABLET_SANS,
  TABLET_THEME as T,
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
  /** Draw the Godot demo's procedural contour rings (demo data only). */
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

const HEADER_H = 84;
const TABBAR_H = 78;
const HOST_Y = HEADER_H;
const HOST_H = DISPLAY_HEIGHT - HEADER_H - TABBAR_H; // 638

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export class TabletDisplaySurface {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private hits: HitRect[] = [];
  private hover: HitRect | null = null;
  /** Y offset added to hit rects while drawing inside the host translate. */
  private hitY = 0;

  currentApp: TabletAppId = "map";
  // Map state (map_app.gd defaults: zoom 13, fit() -> 11 / pan 0)
  private zoom = 13;
  private pan: [number, number] = [0, 0];
  private selected = 0;
  private dragging = false;
  private lastMouse: [number, number] = [0, 0];
  private mapRect: { x: number; y: number; w: number; h: number } | null = null;
  private planFittedFor: TabletPlanData | null = null;

  private docIndex = 0;
  private threadIndex = 0;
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

  /** Ensure unread mirror matches thread count (host data may change). */
  private syncThreads(threads: TabletThread[]) {
    if (this.unread.length !== threads.length) {
      this.unread = threads.map((t) => t.unread);
    }
    if (this.threadIndex >= threads.length) this.threadIndex = 0;
  }

  // ------------------------------------------------------------------ input

  pointerMove(x: number, y: number): boolean {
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
    if (this.currentApp !== "map" || !this.mapRect || !this.inRect(x, y, this.mapRect)) return false;
    this.setZoom(this.zoom * (deltaY < 0 ? 1.15 : 1 / 1.15));
    return true;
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
      case "doc":
        this.docIndex = Number(hit.arg);
        break;
      case "docPrev":
        this.docIndex = (this.docIndex - 1 + data.docs.length) % data.docs.length;
        break;
      case "docNext":
        this.docIndex = (this.docIndex + 1) % data.docs.length;
        break;
      case "thread":
        this.threadIndex = Number(hit.arg);
        this.unread[this.threadIndex] = false;
        break;
    }
  }

  private setZoom(v: number) {
    // Godot map_app clampf(6, 42) suits its 80 m demo; town-scale plans
    // (570x820 m Wittenoom) fit near 0.65 px/m, so the floor extends to
    // 0.25 while the 42 ceiling stays verbatim.
    this.zoom = clamp(v, 0.25, 42);
  }
  private fit(plan: TabletPlanData) {
    this.zoom = plan.fitZoom;
    this.pan = [...plan.fitCenter] as [number, number];
    this.setZoom(this.zoom);
  }
  private pickWaypoint(x: number, y: number, plan: TabletPlanData) {
    if (!this.mapRect) return;
    const world = this.toWorld(x - this.mapRect.x, y - this.mapRect.y, this.mapRect);
    let best = -1;
    let bestD = 6 / this.zoom + 2;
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
    if (this.planFittedFor !== data.plan) {
      this.planFittedFor = data.plan;
      this.fit(data.plan);
      this.selected = 0;
    }
    c.fillStyle = T.BG;
    c.fillRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
    this.drawHeader(data, nowSeconds);
    // Amber rule under header (demo_shell.gd: y=84, h=2, alpha .55)
    c.fillStyle = T.AMBER_RULE;
    c.fillRect(0, HEADER_H, DISPLAY_WIDTH, 2);
    c.save();
    c.beginPath();
    c.rect(0, HOST_Y, DISPLAY_WIDTH, HOST_H);
    c.clip();
    c.translate(0, HOST_Y);
    this.hitY = HOST_Y;
    switch (this.currentApp) {
      case "map":
        this.drawMapApp(data.plan);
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
    this.drawTabbar();
  }

  private text(
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = "left",
    baseline: CanvasTextBaseline = "alphabetic",
  ) {
    const c = this.ctx;
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = baseline;
    c.fillText(value, x, y);
  }
  private box(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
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
  private button(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    opts: {
      pressed?: boolean;
      fontSize?: number;
      font?: string;
      color?: string;
      align?: CanvasTextAlign;
      action: string;
      arg?: number | string;
      radius?: number;
      customFill?: string;
      customBorder?: string;
    },
  ) {
    const c = this.ctx;
    const hovering = this.hover?.action === opts.action && this.hover?.x === x && this.hover?.y === y + this.hitY;
    const fill = opts.customFill ?? (opts.pressed ? T.BTN_PRESSED_BG : hovering ? T.BTN_HOVER_BG : T.SURFACE_HIGH);
    const border = opts.customBorder ?? (opts.pressed ? T.ACCENT : hovering ? T.BTN_HOVER_BORDER : T.LINE);
    this.box(x, y, w, h, fill, border, opts.radius ?? 5);
    const font = opts.font ?? `${opts.fontSize ?? 15}px ${TABLET_SANS}`;
    const align = opts.align ?? "center";
    const ty = y + h / 2;
    c.textBaseline = "middle";
    if (align === "left") {
      this.text(label, x + 16, ty, font, opts.color ?? (opts.pressed ? T.ACCENT : T.TEXT), "left", "middle");
    } else {
      this.text(label, x + w / 2, ty, font, opts.color ?? (opts.pressed ? T.ACCENT : T.TEXT), "center", "middle");
    }
    c.textBaseline = "alphabetic";
    this.hits.push({ x, y: y + this.hitY, w, h, action: opts.action, arg: opts.arg });
  }

  private drawHeader(data: TabletUiData, _now: number) {
    const c = this.ctx;
    c.fillStyle = T.HEADER_BG;
    c.fillRect(0, 0, DISPLAY_WIDTH, HEADER_H);
    // Mark 46x46 (demo_shell _draw_mark): arc r19 accent, vertical line up,
    // warm diagonal, centre dot.
    const cx = 32 + 23;
    const cy = HEADER_H / 2;
    c.strokeStyle = T.ACCENT;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, 19, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(cx, cy - 19);
    c.lineTo(cx, cy);
    c.stroke();
    c.strokeStyle = T.WARM;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + 15, cy + 9);
    c.stroke();
    c.fillStyle = T.WARM;
    c.beginPath();
    c.arc(cx, cy, 2.5, 0, Math.PI * 2);
    c.fill();

    const meta = data.apps[this.currentApp];
    const tx = 32 + 46 + 20;
    this.text(meta.title, tx, 38, `26px ${TABLET_SANS}`, T.TEXT);
    this.text(meta.subtitle, tx, 62, `13px ${TABLET_MONO}`, T.MUTED);

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    this.text(`${hh}:${mm}`, DISPLAY_WIDTH - 32, 38, `26px ${TABLET_SANS}`, T.TEXT, "right");
    const battery = 72 + (now.getMinutes() % 27);
    this.text(`BATTERY ${battery}%   LINK 4`, DISPLAY_WIDTH - 32, 62, `13px ${TABLET_MONO}`, T.ACCENT, "right");
  }

  private drawTabbar() {
    const c = this.ctx;
    const y = DISPLAY_HEIGHT - TABBAR_H;
    c.fillStyle = T.HEADER_BG;
    c.fillRect(0, y, DISPLAY_WIDTH, TABBAR_H);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(0, y, DISPLAY_WIDTH, 1);
    const tabs: Array<{ id: TabletAppId; label: string }> = [
      { id: "map", label: "MAP" },
      { id: "docs", label: "DOCS" },
      { id: "status", label: "STATUS" },
      { id: "inbox", label: "INBOX" },
    ];
    const padX = 26;
    const sep = 12;
    const totalW = DISPLAY_WIDTH - padX * 2;
    const bw = (totalW - sep * 3) / 4;
    tabs.forEach((tab, i) => {
      // Absolute surface coords (drawTabbar runs outside the host translate).
      this.button(padX + i * (bw + sep), y + 12, bw, 54, tab.label, {
        pressed: this.currentApp === tab.id,
        fontSize: 17,
        action: "app",
        arg: tab.id,
      });
    });
  }

  // ------------------------------------------------------------- MAP app

  private toScreen(wx: number, wy: number, rect = this.mapRect ?? { x: 0, y: 0, w: 0, h: 0 }) {
    return [(wx - this.pan[0]) * this.zoom + rect.w / 2, (wy - this.pan[1]) * this.zoom + rect.h / 2] as const;
  }
  private toWorld(sx: number, sy: number, rect = this.mapRect ?? { x: 0, y: 0, w: 0, h: 0 }) {
    return [(sx - rect.w / 2) / this.zoom + this.pan[0], (sy - rect.h / 2) / this.zoom + this.pan[1]] as const;
  }

  private drawMapApp(plan: TabletPlanData) {
    const c = this.ctx;
    // Bar (pad 26/12, bg #0e181d, bottom border LINE_SOFT)
    c.fillStyle = "#0e181d";
    c.fillRect(0, 0, DISPLAY_WIDTH, 66);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(0, 66, DISPLAY_WIDTH, 1);
    this.text(plan.kicker, 26, 22, `12px ${TABLET_MONO}`, T.WARM);
    this.text(plan.title, 26, 48, `22px ${TABLET_SANS}`, T.TEXT);
    const center = this.toWorld(DISPLAY_WIDTH / 2 - 0, 0); // placeholder, readout below uses canvas centre
    void center;
    const btnY = 13;
    const fitX = DISPLAY_WIDTH - 26 - 52;
    const plusX = fitX - 14 - 52;
    const minusX = plusX - 14 - 52;
    this.button(fitX, btnY, 52, 40, "FIT", { fontSize: 18, action: "fit" });
    this.button(plusX, btnY, 52, 40, "+", { fontSize: 26, action: "zoomIn" });
    this.button(minusX, btnY, 52, 40, "-", { fontSize: 26, action: "zoomOut" });

    const canvasY = 67;
    const footerH = 37;
    const canvasH = HOST_H - canvasY - footerH;
    // Absolute surface coords for pointer hit-testing (drawing is translated).
    this.mapRect = { x: 0, y: canvasY + HOST_Y, w: DISPLAY_WIDTH, h: canvasH };
    // Readout at canvas centre (map_app _refresh_readout)
    const cw = this.toWorld(DISPLAY_WIDTH / 2, canvasH / 2);
    this.text(
      `X ${cw[0].toFixed(1)} m   Y ${cw[1].toFixed(1)} m`,
      minusX - 14,
      40,
      `13px ${TABLET_MONO}`,
      T.ACCENT,
      "right",
      "middle",
    );

    c.save();
    c.beginPath();
    c.rect(0, canvasY, DISPLAY_WIDTH, canvasH);
    c.clip();
    c.translate(0, canvasY);
    this.drawPlan(plan);
    c.restore();

    // Footer
    const fy = canvasY + canvasH;
    c.fillStyle = "#0e181d";
    c.fillRect(0, fy, DISPLAY_WIDTH, footerH);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(0, fy, DISPLAY_WIDTH, 1);
    this.text(plan.footerLegend ?? "BENCHMARK  ●   SAMPLE  ▲   WATER  ■", 26, fy + 23, `12px ${TABLET_MONO}`, T.MUTED);
    const metresPerPx = 1 / this.zoom;
    const across = Math.round(56 * metresPerPx);
    this.text(
      plan.scaleNote ?? `${Math.round(90 * metresPerPx)} m  |  ${across} m across`,
      DISPLAY_WIDTH - 26,
      fy + 23,
      `12px ${TABLET_MONO}`,
      T.MUTED,
      "right",
    );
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

  private drawPlan(plan: TabletPlanData) {
    const c = this.ctx;
    const rect = this.mapRect!;
    c.fillStyle = "#081014";
    c.fillRect(0, 0, rect.w, rect.h);
    this.drawGrid(plan);
    if (plan.water?.length) this.drawWater(plan.water);
    if (plan.contours) this.drawContoursDemo();
    for (const track of plan.tracks) {
      this.polyline(track);
      c.strokeStyle = "rgba(226,178,108,0.85)";
      c.lineWidth = 2;
      c.stroke();
    }
    this.drawStructures(plan);
    this.drawWaypoints(plan);
    if (plan.player) this.drawPlayerMarker(plan.player);
    this.drawMapOverlay(plan);
  }

  private drawGrid(_plan: TabletPlanData) {
    const c = this.ctx;
    const rect = this.mapRect!;
    const step = 10;
    const [tlx, tly] = this.toWorld(0, 0);
    const [brx, bry] = this.toWorld(rect.w, rect.h);
    c.lineWidth = 1;
    c.font = `10px ${TABLET_MONO}`;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    for (let x = Math.floor(tlx / step) * step; x <= brx; x += step) {
      const sx = this.toScreen(x, 0)[0];
      c.strokeStyle = "rgba(41,61,69,0.5)";
      c.beginPath();
      c.moveTo(sx, 0);
      c.lineTo(sx, rect.h);
      c.stroke();
      c.fillStyle = "rgba(89,117,125,0.8)";
      c.fillText(`${Math.round(x)}`, sx + 4, 14);
    }
    for (let y = Math.floor(tly / step) * step; y <= bry; y += step) {
      const sy = this.toScreen(0, y)[1];
      c.strokeStyle = "rgba(41,61,69,0.5)";
      c.beginPath();
      c.moveTo(0, sy);
      c.lineTo(rect.w, sy);
      c.stroke();
      c.fillStyle = "rgba(89,117,125,0.8)";
      c.fillText(`${Math.round(y)}`, 4, sy - 3);
    }
  }

  private drawWater(water: Array<[number, number]>) {
    const c = this.ctx;
    this.polyline(water);
    this.polyline([water[0]]);
    c.closePath();
    c.fillStyle = "rgba(51,122,148,0.28)";
    c.fill();
    c.strokeStyle = "rgba(89,168,194,0.7)";
    c.lineWidth = 1.5;
    c.stroke();
  }

  private drawContoursDemo() {
    const c = this.ctx;
    c.lineWidth = 1.2;
    c.strokeStyle = "rgba(115,133,112,0.55)";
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
    for (let i = 0; i < 4; i++) {
      const off = i * 4.5;
      c.beginPath();
      for (let j = 0; j < 25; j++) {
        const t = j / 24;
        const wx = 10 + (38 - 10) * t + off * 0.4;
        const wy = 26 + (14 - 26) * t - off;
        const [sx, sy] = this.toScreen(wx, wy);
        if (j === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }
  }

  private drawStructures(plan: TabletPlanData) {
    const c = this.ctx;
    for (const s of plan.structures) {
      const [ax, ay] = this.toScreen(s.rect[0], s.rect[1]);
      const [bx, by] = this.toScreen(s.rect[0] + s.rect[2], s.rect[1] + s.rect[3]);
      const utility = s.kind === "utility";
      c.fillStyle = utility ? "rgba(77,112,122,0.35)" : "rgba(153,186,189,0.22)";
      c.fillRect(ax, ay, bx - ax, by - ay);
      c.strokeStyle = "rgba(184,209,214,0.85)";
      c.lineWidth = 1.6;
      c.strokeRect(ax, ay, bx - ax, by - ay);
      c.font = `11px ${TABLET_MONO}`;
      c.fillStyle = "rgba(219,240,224,0.9)";
      c.textAlign = "left";
      c.fillText(s.name, ax + 6, ay + 18);
    }
  }

  private drawWaypoints(plan: TabletPlanData) {
    const c = this.ctx;
    plan.waypoints.forEach((wp, i) => {
      const [px, py] = this.toScreen(wp.pos[0], wp.pos[1]);
      const selected = i === this.selected;
      let color: string = T.ACCENT;
      if (wp.kind === "sample") color = T.WARM;
      if (wp.kind === "water") color = "#6bb8db";
      if (selected) {
        c.strokeStyle = color;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(px, py, 13, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = color;
        c.globalAlpha = 0.18;
        c.beginPath();
        c.arc(px, py, 13, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      }
      c.fillStyle = color;
      c.beginPath();
      c.arc(px, py, 4, 0, Math.PI * 2);
      c.fill();
      c.font = `${selected ? 12 : 11}px ${TABLET_MONO}`;
      c.textAlign = "left";
      c.fillStyle = selected ? T.TEXT : T.MUTED;
      c.fillText(wp.name, px + 10, py - 6);
    });
  }

  private drawPlayerMarker(player: { pos: [number, number]; yaw: number }) {
    const c = this.ctx;
    const [px, py] = this.toScreen(player.pos[0], player.pos[1]);
    c.strokeStyle = T.TEXT;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(px, py, 8, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = T.TEXT;
    c.beginPath();
    c.arc(px, py, 2.5, 0, Math.PI * 2);
    c.fill();
    // Heading tick: world forward is (-sin yaw, -cos yaw) in plan (x east, y south)
    const fx = -Math.sin(player.yaw);
    const fy = -Math.cos(player.yaw);
    c.strokeStyle = T.TEXT;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + fx * 16, py + fy * 16);
    c.stroke();
  }

  private drawMapOverlay(plan: TabletPlanData) {
    const c = this.ctx;
    const size = this.mapRect!;
    // North arrow
    const ox = size.w - 54;
    const oy = 54;
    c.fillStyle = "rgba(10,18,23,0.9)";
    c.beginPath();
    c.arc(ox, oy, 26, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = T.LINE;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(ox, oy, 26, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = T.ACCENT;
    c.beginPath();
    c.moveTo(ox, oy - 17);
    c.lineTo(ox + 6, oy + 6);
    c.lineTo(ox, oy + 1);
    c.lineTo(ox - 6, oy + 6);
    c.closePath();
    c.fill();
    this.text("N", ox - 4, oy + 22, `11px ${TABLET_MONO}`, T.MUTED);

    // Scale bar bottom-left (90px, half dark)
    const bx = 24;
    const by = size.h - 34;
    c.fillStyle = "rgba(219,240,224,0.85)";
    c.fillRect(bx, by, 90, 5);
    c.fillStyle = "#1a2e33";
    c.fillRect(bx, by, 45, 5);
    c.strokeStyle = "rgba(219,240,224,0.85)";
    c.lineWidth = 1;
    c.strokeRect(bx, by, 90, 5);

    // Selected waypoint card
    const wp = plan.waypoints[this.selected];
    if (wp) {
      const cardX = 24;
      const cardY = 22;
      c.fillStyle = "rgba(13,23,28,0.92)";
      c.fillRect(cardX, cardY, 250, 54);
      c.strokeStyle = T.LINE;
      c.lineWidth = 1;
      c.strokeRect(cardX, cardY, 250, 54);
      this.text(`WAYPOINT ${wp.name}`, cardX + 10, cardY + 20, `11px ${TABLET_MONO}`, T.WARM);
      this.text(
        `E ${wp.pos[0] >= 0 ? "+" : ""}${wp.pos[0].toFixed(1)}   N ${wp.pos[1] >= 0 ? "+" : ""}${wp.pos[1].toFixed(1)}${wp.elev ? `   ELEV ${wp.elev}` : ""}`,
        cardX + 10,
        cardY + 38,
        `11px ${TABLET_MONO}`,
        T.TEXT,
      );
    }
  }

  // ------------------------------------------------------------- DOCS app

  private drawDocsApp(data: TabletUiData) {
    const c = this.ctx;
    const docs = data.docs;
    if (!docs.length) return;
    this.docIndex = ((this.docIndex % docs.length) + docs.length) % docs.length;
    const doc = docs[this.docIndex];
    // Sidebar 360 (#0d171c, pad 22/18, right border)
    c.fillStyle = "#0d171c";
    c.fillRect(0, 0, 360, HOST_H);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(359, 0, 1, HOST_H);
    this.text(data.docsKicker, 22, 32, `12px ${TABLET_MONO}`, T.WARM);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(22, 44, 360 - 44, 1);
    docs.forEach((d, i) => {
      this.button(22, 56 + i * 56, 360 - 44, 50, d.title, {
        pressed: i === this.docIndex,
        fontSize: 15,
        align: "left",
        action: "doc",
        arg: i,
      });
    });

    // Page margins 26
    const px = 360 + 26;
    const pw = DISPLAY_WIDTH - px - 26;
    let y = 26;
    this.text(doc.tag, px, y + 12, `12px ${TABLET_MONO}`, T.WARM);
    y += 30;
    this.text(doc.title, px, y + 30, `30px ${TABLET_SANS}`, T.TEXT);
    y += 52;
    c.fillStyle = "rgba(226,178,108,0.45)";
    c.fillRect(px, y, pw, 2);
    y += 22;
    this.drawRichBody(doc.body, px, y, pw, HOST_H - y - 44 - 26);
    // Nav row bottom
    const navY = HOST_H - 26 - 44;
    this.button(px, navY, 170, 44, "PREVIOUS", { fontSize: 15, action: "docPrev" });
    this.button(px + 182, navY, 170, 44, "NEXT", { fontSize: 15, action: "docNext" });
    this.text(`${this.docIndex + 1} / ${docs.length}`, DISPLAY_WIDTH - 26, navY + 28, `13px ${TABLET_MONO}`, T.MUTED, "right");
  }

  /** RichTextLabel approximation: [b]bold[/b], wrap 16px, line separation 6. */
  private drawRichBody(body: string, x: number, y: number, maxW: number, maxH: number) {
    const c = this.ctx;
    const lineH = 16 * 1.32 + 6;
    const paragraphs = body.split("\n");
    let cy = y;
    for (const para of paragraphs) {
      if (cy > y + maxH) break;
      if (para.trim() === "") {
        cy += lineH * 0.6;
        continue;
      }
      // Tokenise into bold / regular runs.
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
      // Word-wrap runs into lines.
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
        let lx = x;
        c.textBaseline = "alphabetic";
        for (const w of line) {
          c.font = `${w.bold ? "700" : "400"} 16px ${TABLET_SANS}`;
          if (w.spaceBefore && lx > x) lx += c.measureText(" ").width;
          c.fillStyle = T.TEXT;
          c.textAlign = "left";
          c.fillText(w.text, lx, cy + 16);
          lx += c.measureText(w.text).width;
        }
        line = [];
        cy += lineH;
      };
      for (const w of words) {
        c.font = `${w.bold ? "700" : "400"} 16px ${TABLET_SANS}`;
        const ww = c.measureText(w.text).width + (w.spaceBefore ? c.measureText(" ").width : 0);
        const lineW = line.reduce((acc, lw) => acc + c.measureText(lw.text).width + (lw.spaceBefore ? c.measureText(" ").width : 0), 0);
        if (line.length && lineW + ww > maxW) flush();
        line.push(w);
        if (cy > y + maxH) break;
      }
      flush();
    }
  }

  // ------------------------------------------------------------- STATUS app

  private drawStatusApp(data: TabletUiData, now: number) {
    const c = this.ctx;
    // Bar (#0e181d pad26/14 bottom border)
    c.fillStyle = "#0e181d";
    c.fillRect(0, 0, DISPLAY_WIDTH, 58);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(0, 58, DISPLAY_WIDTH, 1);
    this.text("SYSTEM HEALTH", 26, 20, `12px ${TABLET_MONO}`, T.WARM);
    this.text("Deployment equipment", 26, 46, `22px ${TABLET_SANS}`, T.TEXT);
    // Pill top-right
    const pillText = data.pillText;
    c.font = `12px ${TABLET_MONO}`;
    const pw = c.measureText(pillText).width + 28;
    const nominal = pillText.includes("NOMINAL");
    const okc = nominal ? T.OK : T.WARN;
    this.box(DISPLAY_WIDTH - 26 - pw, 15, pw, 28, nominal ? "rgba(143,224,180,0.10)" : "rgba(232,164,94,0.10)", nominal ? "rgba(143,224,180,0.45)" : "rgba(232,164,94,0.45)", 12);
    this.text(pillText, DISPLAY_WIDTH - 26 - pw / 2, 29, `12px ${TABLET_MONO}`, okc, "center", "middle");

    // Cards grid 4 cols, pad24 sep16
    const gridY = 58;
    const logH = 63;
    const gridH = HOST_H - gridY - logH;
    const cols = Math.max(1, data.gauges.length);
    const gap = 16;
    const cw = (DISPLAY_WIDTH - 48 - gap * (cols - 1)) / cols;
    data.gauges.forEach((g, i) => {
      const x = 24 + i * (cw + gap);
      const y = gridY + 24;
      const h = gridH - 48;
      this.box(x, y, cw, h, T.SURFACE, T.LINE_SOFT, 4);
      this.text(g.name, x + 16, y + 28, `12px ${TABLET_MONO}`, T.MUTED);
      // Gauge (status_app _draw_gauge): centre (0.5w, 0.62h) of gauge area
      const gaugeAreaY = y + 36;
      const gaugeH = Math.max(90, h - 110);
      const centerX = x + cw / 2;
      const centerY = gaugeAreaY + gaugeH * 0.62;
      const radius = Math.min(cw * 0.3, gaugeH * 0.52);
      const start = (140 * Math.PI) / 180;
      const end = (400 * Math.PI) / 180;
      const value = clamp(g.value + Math.sin(now * 0.9 + i) * 0.012, 0, 1);
      const color = g.state !== "NOMINAL" ? T.WARN : T.ACCENT;
      c.strokeStyle = "rgba(255,255,255,0.10)";
      c.lineWidth = 9;
      c.beginPath();
      c.arc(centerX, centerY, radius, start, end);
      c.stroke();
      c.strokeStyle = color;
      c.beginPath();
      c.arc(centerX, centerY, radius, start, start + (end - start) * value);
      c.stroke();
      const pct = `${Math.round(value * 100)}`;
      c.font = `30px ${TABLET_SANS}`;
      c.fillStyle = T.TEXT;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText(pct, centerX, centerY + radius * 0.42);
      this.text(g.unit, centerX, centerY + radius * 0.42 + 18, `11px ${TABLET_MONO}`, T.DIM, "center");
      const stateColor = g.state === "NOMINAL" ? T.OK : T.WARN;
      this.text(g.state, x + 16, gaugeAreaY + gaugeH + 24, `12px ${TABLET_MONO}`, stateColor);
      this.wrapText(g.detail, x + 16, gaugeAreaY + gaugeH + 44, cw - 32, `11px ${TABLET_MONO}`, T.DIM, 15);
    });

    // Event log panel
    const ly = HOST_H - logH;
    c.fillStyle = "#0b1418";
    c.fillRect(0, ly, DISPLAY_WIDTH, logH);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(0, ly, DISPLAY_WIDTH, 1);
    let lx = 26;
    const lmid = ly + logH / 2;
    this.text("EVENT LOG", lx, lmid, `12px ${TABLET_MONO}`, T.WARM, "left", "middle");
    lx += 90;
    for (const e of data.logEntries) {
      const color = e.kind === "warn" ? T.WARN : e.kind === "ok" ? T.OK : T.MUTED;
      const s = `${e.time}  ${e.text}`;
      this.text(s, lx, lmid, `12px ${TABLET_MONO}`, color, "left", "middle");
      c.font = `12px ${TABLET_MONO}`;
      lx += c.measureText(s).width + 26;
    }
  }

  private wrapText(text: string, x: number, y: number, maxW: number, font: string, color: string, lineH: number) {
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
        c.fillText(line, x, cy);
        cy += lineH;
        line = w;
      } else line = test;
    }
    if (line) c.fillText(line, x, cy);
    return cy;
  }

  // ------------------------------------------------------------- INBOX app

  private drawInboxApp(data: TabletUiData) {
    const c = this.ctx;
    const threads = data.threads;
    if (!threads.length) return;
    this.syncThreads(threads);
    const thread = threads[this.threadIndex];
    // Sidebar 420
    c.fillStyle = "#0d171c";
    c.fillRect(0, 0, 420, HOST_H);
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(419, 0, 1, HOST_H);
    this.text(data.threadsKicker, 22, 36, `12px ${TABLET_MONO}`, T.WARM);
    threads.forEach((th, i) => {
      const y = 52 + i * 78;
      const pressed = i === this.threadIndex;
      const hovering = this.hover?.action === "thread" && this.hover?.arg === i;
      if (pressed) this.box(0, y, 420, 78, "rgba(74,153,163,0.16)", T.ACCENT, 0);
      else if (hovering) this.box(0, y, 420, 78, "rgba(255,255,255,0.04)", "transparent", 0);
      const c1 = this.unread[i] ? T.TEXT : T.MUTED;
      const c2 = this.unread[i] ? T.TEXT : T.DIM;
      this.text(`${this.unread[i] ? "●  " : ""}${th.subject}`, 22, y + 32, `15px ${TABLET_SANS}`, c1);
      this.text(`${th.from}   ${th.time}`, 22, y + 56, `12px ${TABLET_MONO}`, c2);
      this.hits.push({ x: 0, y: y + this.hitY, w: 420, h: 78, action: "thread", arg: i });
    });

    // Detail bg #0a1216 pad 28
    c.fillStyle = "#0a1216";
    c.fillRect(420, 0, DISPLAY_WIDTH - 420, HOST_H);
    const dx = 420 + 28;
    const dw = DISPLAY_WIDTH - dx - 28;
    let y = 28;
    this.text(thread.subject, dx, y + 26, `26px ${TABLET_SANS}`, T.TEXT);
    y += 44;
    this.text(`${thread.from.toUpperCase()}  ·  ${thread.time}`, dx, y + 12, `12px ${TABLET_MONO}`, T.WARM);
    y += 26;
    c.fillStyle = T.LINE_SOFT;
    c.fillRect(dx, y, dw, 1);
    y += 22;
    for (const msg of thread.messages) {
      const meta = `${msg.from}  ·  ${msg.time}`;
      const lines = this.measureWrap(msg.text, dw - 36, `15px ${TABLET_SANS}`);
      const bh = 28 + 12 + lines.length * 21 + 14;
      this.box(dx, y, Math.min(dw, 560), bh, T.SURFACE_HIGH, T.LINE_SOFT, 6);
      this.text(meta, dx + 18, y + 24, `11px ${TABLET_MONO}`, T.ACCENT);
      let ty = y + 24 + 24;
      c.font = `15px ${TABLET_SANS}`;
      c.fillStyle = T.TEXT;
      c.textAlign = "left";
      for (const line of lines) {
        c.fillText(line, dx + 18, ty);
        ty += 21;
      }
      y += bh + 12;
      if (y > HOST_H - 30) break;
    }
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
