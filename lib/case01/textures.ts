import * as THREE from "three";

/**
 * Creates high-detail procedural PBR textures for St. Elmo Lighthouse Station.
 * Generates rich albedo, bump/normal, and roughness maps for:
 * - Painted Victorian clapboard siding
 * - Cedar shake / asphalt roof shingles
 * - Weathered coastal brick masonry
 * - Whitewashed lighthouse stone coursing
 * - Wet coastal gravel path
 * - Weathered coastal timber
 * - Damp Pacific Northwest grass and coastal soil
 */

function createNoise(ctx: CanvasRenderingContext2D, width: number, height: number, density: number, opacity: number) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (Math.random() < density) {
      const n = (Math.random() - 0.5) * 50 * opacity;
      data[i] = Math.min(255, Math.max(0, data[i] + n));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/** 1. Victorian Horizontal Clapboard Siding (Green) */
export function createClapboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Base green tone (#3a5238 / #354c31)
  ctx.fillStyle = "#3c543a";
  ctx.fillRect(0, 0, 512, 512);

  const boardHeight = 32; // 16 boards per tile
  for (let y = 0; y < 512; y += boardHeight) {
    // Top highlight of board lap
    ctx.fillStyle = "rgba(110, 145, 105, 0.6)";
    ctx.fillRect(0, y, 512, 3);

    // Subtle gradient along the board face
    const grad = ctx.createLinearGradient(0, y, 0, y + boardHeight);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.12)");
    grad.addColorStop(0.7, "rgba(0, 0, 0, 0.0)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, boardHeight);

    // Bottom drop-shadow of overlapping board
    ctx.fillStyle = "rgba(10, 16, 10, 0.9)";
    ctx.fillRect(0, y + boardHeight - 4, 512, 4);
  }

  // Fine wood grain and weather spatter
  createNoise(ctx, 512, 512, 0.6, 0.25);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.18, 0.18);
  return tex;
}

/** 2. Weathered Cedar / Slate Roof Shingles */
export function createRoofShingleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#4a2325"; // Weathered dark red-cedar slate
  ctx.fillRect(0, 0, 512, 512);

  const rowHeight = 24;
  const shingleWidth = 32;

  for (let row = 0; row < 512 / rowHeight; row++) {
    const y = row * rowHeight;
    const offset = (row % 2) * (shingleWidth / 2);

    for (let x = -shingleWidth; x < 512 + shingleWidth; x += shingleWidth) {
      const sx = x + offset;
      // Individual shingle color variance
      const colorVar = (Math.sin(row * 13 + sx * 7) * 0.5 + 0.5) * 20 - 10;
      const r = Math.min(255, Math.max(0, 75 + colorVar));
      const g = Math.min(255, Math.max(0, 32 + colorVar * 0.6));
      const b = Math.min(255, Math.max(0, 35 + colorVar * 0.6));
      ctx.fillStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      ctx.fillRect(sx, y, shingleWidth - 2, rowHeight - 2);

      // Shingle shadow
      ctx.fillStyle = "rgba(15, 8, 8, 0.6)";
      ctx.fillRect(sx, y + rowHeight - 3, shingleWidth, 3);
      // Side gap
      ctx.fillRect(sx + shingleWidth - 2, y, 2, rowHeight);
    }
  }

  createNoise(ctx, 512, 512, 0.7, 0.3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.12, 0.12);
  return tex;
}

/** 3. Weathered Coastal Brick (Chimneys & Foundation) */
export function createBrickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Mortar background
  ctx.fillStyle = "#a89f91";
  ctx.fillRect(0, 0, 512, 512);

  const brickH = 20;
  const brickW = 48;

  for (let row = 0; row < 512 / brickH; row++) {
    const y = row * brickH;
    const offset = (row % 2) * (brickW / 2);

    for (let x = -brickW; x < 512 + brickW; x += brickW) {
      const bx = x + offset;
      const v = (Math.sin(row * 31 + bx * 19) * 0.5 + 0.5) * 30 - 15;
      const r = Math.min(255, Math.max(0, 145 + v));
      const g = Math.min(255, Math.max(0, 75 + v * 0.7));
      const b = Math.min(255, Math.max(0, 60 + v * 0.6));
      ctx.fillStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      ctx.fillRect(bx + 2, y + 2, brickW - 4, brickH - 4);
    }
  }

  createNoise(ctx, 512, 512, 0.65, 0.35);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.25, 0.25);
  return tex;
}

/** 4. Whitewashed Coastal Lighthouse Masonry */
export function createLighthouseMasonryTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  // Aged off-white weathered stone (#d6d1c7)
  ctx.fillStyle = "#d8d3c8";
  ctx.fillRect(0, 0, 512, 1024);

  // Horizontal stone coursing bands
  const courseH = 32;
  for (let y = 0; y < 1024; y += courseH) {
    ctx.fillStyle = "rgba(70, 65, 58, 0.35)";
    ctx.fillRect(0, y, 512, 2);

    // Subtle stone block variations
    const blockW = 64;
    const offset = ((y / courseH) % 2) * (blockW / 2);
    for (let x = -blockW; x < 512 + blockW; x += blockW) {
      ctx.fillStyle = "rgba(60, 55, 50, 0.2)";
      ctx.fillRect(x + offset, y, 2, courseH);
    }
  }

  // Vertical rain wash streaks and salt weathering
  for (let s = 0; s < 35; s++) {
    const sx = Math.random() * 512;
    const sw = 4 + Math.random() * 16;
    const sLen = 200 + Math.random() * 500;
    const sY = Math.random() * (1024 - sLen);
    const grad = ctx.createLinearGradient(sx, sY, sx, sY + sLen);
    grad.addColorStop(0, "rgba(80, 75, 68, 0.0)");
    grad.addColorStop(0.3, "rgba(60, 58, 52, 0.15)");
    grad.addColorStop(0.7, "rgba(50, 48, 44, 0.22)");
    grad.addColorStop(1, "rgba(80, 75, 68, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sY, sw, sLen);
  }

  createNoise(ctx, 512, 1024, 0.6, 0.2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

/** 5. Wet Coastal Gravel Path Texture */
export function createGravelPathTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Damp earth/soil base (#423a30)
  ctx.fillStyle = "#3e372e";
  ctx.fillRect(0, 0, 512, 512);

  // Small gravel pebbles of various shades
  for (let i = 0; i < 4000; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 1.5 + Math.random() * 3.5;
    const shade = 60 + Math.random() * 85;
    ctx.fillStyle = `rgb(${Math.round(shade * 1.05)}, ${Math.round(shade)}, ${Math.round(shade * 0.9)})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wet sheen specular highlights
  for (let i = 0; i < 300; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    ctx.fillStyle = "rgba(200, 215, 225, 0.25)";
    ctx.beginPath();
    ctx.arc(px, py, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  createNoise(ctx, 512, 512, 0.5, 0.15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/** 6. Weathered Coastal Timber Rail / Post Texture */
export function createWeatheredTimberTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Damp weathered cedar (#453b32)
  ctx.fillStyle = "#463c33";
  ctx.fillRect(0, 0, 256, 512);

  // Longitudinal wood grain lines
  for (let x = 0; x < 256; x += 3) {
    const alpha = 0.1 + Math.random() * 0.2;
    ctx.fillStyle = `rgba(25, 20, 16, ${alpha})`;
    ctx.fillRect(x, 0, 1.5, 512);
  }

  // Weathered cracks and knots
  for (let k = 0; k < 6; k++) {
    const kx = 30 + Math.random() * 190;
    const ky = 50 + Math.random() * 410;
    ctx.fillStyle = "rgba(18, 14, 10, 0.7)";
    ctx.beginPath();
    ctx.ellipse(kx, ky, 6, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  createNoise(ctx, 256, 512, 0.6, 0.25);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

/** 7. Damp Coastal Grass & Turf Texture */
export function createCoastalGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Deep damp coastal peat turf (#2e382b)
  ctx.fillStyle = "#2d372a";
  ctx.fillRect(0, 0, 512, 512);

  // Mottled organic grass blade clumps
  for (let i = 0; i < 6000; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const bladeLen = 3 + Math.random() * 6;
    const angle = (Math.random() - 0.5) * 0.8;
    const greenShade = 40 + Math.random() * 35;
    ctx.strokeStyle = `rgb(${Math.round(greenShade * 0.85)}, ${Math.round(greenShade * 1.2)}, ${Math.round(greenShade * 0.7)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.sin(angle) * bladeLen, gy - Math.cos(angle) * bladeLen);
    ctx.stroke();
  }

  // Wet soil patches
  for (let p = 0; p < 25; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 12 + Math.random() * 28;
    ctx.fillStyle = "rgba(35, 28, 20, 0.35)";
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  createNoise(ctx, 512, 512, 0.5, 0.2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  return tex;
}

/** 8. Weathered Basalt Sea-Cliff Rock Texture */
export function createBasaltCliffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Dark wet basalt (#1e2226)
  ctx.fillStyle = "#1e2226";
  ctx.fillRect(0, 0, 512, 512);

  // Columnar jointing and rock fracture lines
  for (let f = 0; f < 30; f++) {
    ctx.strokeStyle = "rgba(10, 12, 15, 0.85)";
    ctx.lineWidth = 1.5 + Math.random() * 2.5;
    ctx.beginPath();
    let cx = Math.random() * 512;
    let cy = 0;
    ctx.moveTo(cx, cy);
    while (cy < 512) {
      cy += 20 + Math.random() * 40;
      cx += (Math.random() - 0.5) * 25;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Wet mineral sheen streaks
  for (let m = 0; m < 20; m++) {
    const mx = Math.random() * 512;
    const my = Math.random() * 512;
    ctx.fillStyle = "rgba(140, 160, 175, 0.15)";
    ctx.fillRect(mx, my, 8 + Math.random() * 24, 30 + Math.random() * 80);
  }

  createNoise(ctx, 512, 512, 0.7, 0.3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}
