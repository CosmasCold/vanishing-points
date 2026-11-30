"use client";
import * as THREE from "three";

/**
 * Shared Procedural Canvas PBR Textures & Signage Factory for Nara Dreamland (c. 2013–2014).
 * Preserves authentic faded pastel historical colors, surface weathering, masonry, timber,
 * kawara roof tiles, and accurate Japanese + English park signage while minimizing texture count.
 */

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function seededRand(seedInit: number) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Weathered pastel stucco/plaster with subtle rain streaks, hairline cracks & age mottling */
export function createWeatheredPlasterTexture(
  baseHex: string,
  streakHex = "#4f4a42",
  seed = 101,
  repeatX = 2,
  repeatY = 2,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Organic sun-fade & humidity mottling
  for (let i = 0; i < 180; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 8 + rand() * 34;
    ctx.fillStyle = rand() > 0.45 ? "rgba(62,56,48,0.06)" : "rgba(255,250,242,0.07)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical rain-runoff & roof-eave water staining
  ctx.fillStyle = streakHex;
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256;
    const w = 1.5 + rand() * 5.5;
    const h = 40 + rand() * 170;
    ctx.globalAlpha = 0.05 + rand() * 0.11;
    ctx.fillRect(x, 0, w, h);
  }
  ctx.globalAlpha = 1;

  // Subtle hairline plaster weathering cracks
  ctx.strokeStyle = "rgba(42,38,34,0.10)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) {
    let px = rand() * 256;
    let py = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 5; s++) {
      px += (rand() - 0.5) * 28;
      py += 6 + rand() * 18;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Dark rising damp along lower edge
  const grad = ctx.createLinearGradient(0, 200, 0, 256);
  grad.addColorStop(0, "rgba(38,42,30,0)");
  grad.addColorStop(1, "rgba(38,42,30,0.34)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 200, 256, 56);

  return finalizeTexture(c, repeatX, repeatY, true);
}

/** Dressed stone ashlar masonry (Castle lower walls, moat retaining walls, station plinths) */
export function createStoneAshlarTexture(
  stoneHex = "#cfc8bc",
  mortarHex = "#6c675e",
  repeatX = 3,
  repeatY = 3,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(204);
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  const base = new THREE.Color(stoneHex);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const colVar = base.clone().offsetHSL(0, (rand() - 0.5) * 0.03, (rand() - 0.5) * 0.09);
      ctx.fillStyle = `#${colVar.getHexString()}`;
      const bx = col * cw + offset + 2;
      const by = r * rh + 2;
      ctx.fillRect(bx, by, cw - 4, rh - 4);
      // Subtle weathered highlight/stain per block
      ctx.fillStyle = rand() > 0.5 ? "rgba(38,44,32,0.12)" : "rgba(255,252,244,0.08)";
      ctx.fillRect(bx, by, cw - 4, rh * 0.4);
    }
  }
  // Rain streaks & moss joints
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = "rgba(44,52,36,0.12)";
    ctx.fillRect(rand() * 256, rand() * 140, 2 + rand() * 6, 40 + rand() * 110);
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

/** Weathered Japanese kawara roof tiles or slate-blue Castle turret shingles */
export function createRoofShingleTexture(
  baseHex = "#3e5f7c",
  lineHex = "#24384a",
  repeatX = 4,
  repeatY = 4,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(309);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 12;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  const base = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const v = base.clone().offsetHSL(0, (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08);
      ctx.fillStyle = `#${v.getHexString()}`;
      ctx.fillRect(col * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      ctx.strokeStyle = lineHex;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(col * cw + off + 0.5, r * rh + 0.5, cw - 1, rh - 1);
    }
  }
  // Lichen & sun-bleaching spots
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = rand() > 0.6 ? "rgba(185,180,155,0.11)" : "rgba(48,58,38,0.14)";
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 3 + rand() * 11, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

/** Sun-bleached weathered Japanese timber planks (Aska structure, Castle drawbridge, Stations) */
export function createWeatheredTimberTexture(
  baseHex = "#7e6e5c",
  repeatX = 2,
  repeatY = 2,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(412);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const base = new THREE.Color(baseHex);
  const planks = 8;
  const pw = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const col = base.clone().offsetHSL(0, (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.09);
    ctx.fillStyle = `#${col.getHexString()}`;
    ctx.fillRect(i * pw, 0, pw - 1.5, 256);
    // Fine grain lines
    ctx.strokeStyle = "rgba(38,32,26,0.22)";
    ctx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      const gx = i * pw + rand() * pw;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + (rand() - 0.5) * 4, 256);
      ctx.stroke();
    }
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

/** Checkered weathered linoleum / tiled interior floor (Main Street shops, Arcade, Stations) */
export function createCheckeredTileTexture(
  colA = "#c8c2b6",
  colB = "#464d52",
  repeatX = 6,
  repeatY = 6,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(515);
  const n = 4;
  const s = 256 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colA : colB;
      ctx.fillRect(x * s, y * s, s, s);
      ctx.strokeStyle = "rgba(30,30,28,0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x * s, y * s, s, s);
    }
  }
  // Dust, grime & leaf-litter mottling
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = "rgba(62,56,42,0.14)";
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 4 + rand() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

/** Red-brick herringbone/running-bond promenade paving (Central Hub & Entrance Oval) */
export function createBrickPromenadeTexture(repeatX = 10, repeatY = 10): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(618);
  ctx.fillStyle = "#524c44";
  ctx.fillRect(0, 0, 256, 256);
  const rows = 12;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;
  const base = new THREE.Color("#8b5d4e");
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const b = base.clone().offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.1);
      ctx.fillStyle = `#${b.getHexString()}`;
      ctx.fillRect(col * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }
  // Mossy joints & dust patches
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = rand() > 0.45 ? "rgba(56,68,40,0.22)" : "rgba(110,104,92,0.16)";
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 4 + rand() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

/** Authentic Japanese + English weathered theme-park signboard texture */
export function createSignTexture(
  jpTitle: string,
  enSubtitle: string,
  bgHex: string,
  textHex: string,
  borderHex: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  const rand = seededRand(jpTitle.length * 73 + enSubtitle.length * 19);

  // Background plaque
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Decorative vintage double border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 120);

  // Japanese primary title
  ctx.fillStyle = textHex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 48px "Yu Gothic", "Hiragino Kaku Gothic ProN", "Meiryo", sans-serif';
  ctx.fillText(jpTitle, 256, 66);

  // English secondary subtitle
  ctx.font = '600 24px Georgia, "Times New Roman", serif';
  ctx.globalAlpha = 0.88;
  ctx.fillText(enSubtitle, 256, 116);
  ctx.globalAlpha = 1;

  // 2013–2014 sun-bleaching, rust drip & peeling grime
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(58,42,32,0.16)" : "rgba(220,215,205,0.12)";
    ctx.fillRect(rand() * 512, rand() * 140, 2 + rand() * 9, 12 + rand() * 55);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
