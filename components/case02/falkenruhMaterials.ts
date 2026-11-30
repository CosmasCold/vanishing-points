"use client";

import * as THREE from "three";

/**
 * Creates a procedural noise/canvas texture for AAA PBR material definition
 */
function createProceduralCanvasTexture(
  width: number,
  height: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  if (typeof document === "undefined") {
    return new THREE.CanvasTexture({} as HTMLCanvasElement);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    painter(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface FalkenruhMaterials {
  yellowBrick: THREE.MeshStandardMaterial;
  redAccentBrick: THREE.MeshStandardMaterial;
  greenGlazedBrick: THREE.MeshStandardMaterial;
  weatheredLimestone: THREE.MeshStandardMaterial;
  agedPlaster: THREE.MeshStandardMaterial;
  herringboneParquet: THREE.MeshStandardMaterial;
  clinicalWhiteTile: THREE.MeshStandardMaterial;
  hydrotherapyTealTile: THREE.MeshStandardMaterial;
  clayRoofTile: THREE.MeshStandardMaterial;
  verdigrisCopper: THREE.MeshStandardMaterial;
  rustedSteel: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  forestLoam: THREE.MeshStandardMaterial;
  carriageGravel: THREE.MeshStandardMaterial;
  scotsPineBark: THREE.MeshStandardMaterial;
  pineNeedleBed: THREE.MeshStandardMaterial;
  clinicalGlass: THREE.MeshPhysicalMaterial;
  stainedGlass: THREE.MeshStandardMaterial;
  facadeWindow: THREE.MeshStandardMaterial;
  pineFoliage: THREE.MeshStandardMaterial;
  autumnFoliage: THREE.MeshStandardMaterial;
  windowVoid: THREE.MeshStandardMaterial;
  vintageBrass: THREE.MeshStandardMaterial;
  medicalEnamel: THREE.MeshStandardMaterial;
}

export function createFalkenruhMaterials(): FalkenruhMaterials {
  // 1. Yellow Brandenburg Clinker Brick Texture (Buff-yellow with subtle soot and lime bloom)
  const yellowBrickTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#c9a96e";
    ctx.fillRect(0, 0, w, h);
    // Brick pattern
    const rows = 16;
    const cols = 8;
    const rowH = h / rows;
    const colW = w / cols;
    ctx.strokeStyle = "#8c8270";
    ctx.lineWidth = 3;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (colW / 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();

      for (let c = -1; c <= cols + 1; c++) {
        const x = c * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();

        // Subtle variation in brick tone
        const seed = Math.sin(r * 12.9898 + c * 78.233);
        ctx.fillStyle = seed > 0.3 ? "rgba(225, 195, 135, 0.18)" : seed < -0.3 ? "rgba(145, 110, 65, 0.22)" : "rgba(180, 150, 100, 0.1)";
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
    }
  });
  yellowBrickTex.repeat.set(6, 6);

  // 2. Red Prussian Accent Brick Texture
  const redBrickTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#8a3a2a";
    ctx.fillRect(0, 0, w, h);
    const rows = 16;
    const cols = 8;
    const rowH = h / rows;
    const colW = w / cols;
    ctx.strokeStyle = "#4d3229";
    ctx.lineWidth = 3;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (colW / 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();

      for (let c = -1; c <= cols + 1; c++) {
        const x = c * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();

        const seed = Math.sin(r * 45.123 + c * 19.876);
        ctx.fillStyle = seed > 0.2 ? "rgba(165, 75, 55, 0.2)" : "rgba(95, 30, 20, 0.25)";
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
    }
  });
  redBrickTex.repeat.set(6, 6);

  // 3. Clinical White Subway / Square Tile (Operating Theaters & Sterilizers)
  const clinicalTileTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#e8ecef";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#a0a8b0";
    ctx.lineWidth = 2.5;
    const cells = 16;
    const step = w / cells;

    for (let i = 0; i <= cells; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
  });
  clinicalTileTex.repeat.set(8, 8);

  // 4. Hydrotherapy Turquoise Art-Nouveau Glazed Tile
  const tealTileTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#1e5254";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#13383a";
    ctx.lineWidth = 2.5;
    const cells = 16;
    const step = w / cells;

    for (let i = 0; i <= cells; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
  });
  tealTileTex.repeat.set(8, 8);

  // 5. Herringbone Parquet Texture
  const parquetTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#7a5431";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#4f341b";
    ctx.lineWidth = 1.5;
    const step = 32;

    for (let x = 0; x < w; x += step) {
      for (let y = 0; y < h; y += step) {
        ctx.strokeRect(x, y, step, step);
        const seed = Math.sin(x * 12.3 + y * 45.6);
        ctx.fillStyle = seed > 0 ? "rgba(150, 105, 60, 0.15)" : "rgba(80, 50, 25, 0.18)";
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
  });
  parquetTex.repeat.set(6, 6);

  // 6. Forest Loam & Soil Texture
  const forestLoamTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#2c2419";
    ctx.fillRect(0, 0, w, h);
    // Scattered pine needle flecks and damp soil variation
    for (let i = 0; i < 600; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      const len = 4 + Math.random() * 8;
      const angle = Math.random() * Math.PI * 2;
      ctx.strokeStyle = Math.random() > 0.5 ? "#5a3a1f" : "#1a150e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(angle) * len, ry + Math.sin(angle) * len);
      ctx.stroke();
    }
  });
  forestLoamTex.repeat.set(12, 12);

  // 7. Compacted Carriage Gravel Texture
  const gravelTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#635f58";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      const r = 1 + Math.random() * 2.5;
      ctx.fillStyle = Math.random() > 0.5 ? "#827c73" : "#44413b";
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  gravelTex.repeat.set(10, 10);

  // 8. Clay Roof Tile (Beaver-tail Biberschwanz)
  const clayTileTex = createProceduralCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#873b28";
    ctx.fillRect(0, 0, w, h);
    const rows = 16;
    const rowH = h / rows;
    ctx.strokeStyle = "#522116";
    ctx.lineWidth = 2.5;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  clayTileTex.repeat.set(8, 8);

  // 9. Exterior Window Bay (transparent plate tiled across a façade row).
  //    One cell = one tall Beelitz-style casement: stone surround, white frame,
  //    two-over-three panes, grime at the sill and a cold sky reflection.
  const facadeWindowTex = createProceduralCanvasTexture(256, 384, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const frameX = w * 0.24;
    const frameW = w * 0.52;
    const frameY = h * 0.06;
    const frameH = h * 0.88;

    // Recessed stone reveal behind the frame
    ctx.fillStyle = "rgba(28, 26, 22, 0.55)";
    ctx.fillRect(frameX - 10, frameY + 6, frameW + 20, frameH + 8);

    // Painted timber frame
    ctx.fillStyle = "#cfc9b8";
    ctx.fillRect(frameX - 4, frameY - 4, frameW + 8, frameH + 8);

    // Glass gradient: cold overcast sky above, dark interior below
    const grad = ctx.createLinearGradient(0, frameY, 0, frameY + frameH);
    grad.addColorStop(0, "#8d9aa4");
    grad.addColorStop(0.34, "#5f6b73");
    grad.addColorStop(0.55, "#2f3436");
    grad.addColorStop(1, "#14171a");
    ctx.fillStyle = grad;
    ctx.fillRect(frameX, frameY, frameW, frameH);

    // Muntins: 2 columns x 3 rows
    ctx.strokeStyle = "#d9d3c2";
    ctx.lineWidth = 4;
    ctx.strokeRect(frameX, frameY, frameW, frameH);
    for (let i = 1; i < 2; i++) {
      const x = frameX + (frameW / 2) * i;
      ctx.beginPath(); ctx.moveTo(x, frameY); ctx.lineTo(x, frameY + frameH); ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const y = frameY + (frameH / 3) * i;
      ctx.beginPath(); ctx.moveTo(frameX, y); ctx.lineTo(frameX + frameW, y); ctx.stroke();
    }

    // Reflection streak and dusty lower panes
    ctx.fillStyle = "rgba(235, 240, 244, 0.16)";
    ctx.beginPath();
    ctx.moveTo(frameX + frameW * 0.1, frameY);
    ctx.lineTo(frameX + frameW * 0.42, frameY);
    ctx.lineTo(frameX + frameW * 0.18, frameY + frameH * 0.72);
    ctx.lineTo(frameX + frameW * 0.02, frameY + frameH * 0.72);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = "rgba(122, 112, 92, 0.28)";
    ctx.fillRect(frameX, frameY + frameH * 0.78, frameW, frameH * 0.22);

    // One cracked pane
    ctx.strokeStyle = "rgba(210, 216, 220, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(frameX + frameW * 0.55, frameY + 6);
    ctx.lineTo(frameX + frameW * 0.68, frameY + frameH * 0.3);
    ctx.lineTo(frameX + frameW * 0.6, frameY + frameH * 0.52);
    ctx.stroke();

    // Sill shadow
    ctx.fillStyle = "rgba(18, 16, 12, 0.5)";
    ctx.fillRect(frameX - 12, frameY + frameH + 4, frameW + 24, 8);
  });
  facadeWindowTex.repeat.set(10, 1);

  return {
    yellowBrick: new THREE.MeshStandardMaterial({
      map: yellowBrickTex,
      color: "#d8be8a",
      roughness: 0.86,
      metalness: 0.04,
    }),

    redAccentBrick: new THREE.MeshStandardMaterial({
      map: redBrickTex,
      color: "#943c2c",
      roughness: 0.82,
      metalness: 0.05,
    }),

    greenGlazedBrick: new THREE.MeshStandardMaterial({
      color: "#1d4734",
      roughness: 0.28,
      metalness: 0.15,
    }),

    weatheredLimestone: new THREE.MeshStandardMaterial({
      color: "#c2bcaf",
      roughness: 0.90,
      metalness: 0.02,
    }),

    agedPlaster: new THREE.MeshStandardMaterial({
      color: "#d4cebe",
      roughness: 0.92,
      metalness: 0.01,
    }),

    herringboneParquet: new THREE.MeshStandardMaterial({
      map: parquetTex,
      color: "#825a34",
      roughness: 0.65,
      metalness: 0.08,
    }),

    clinicalWhiteTile: new THREE.MeshStandardMaterial({
      map: clinicalTileTex,
      color: "#edf0f2",
      roughness: 0.22,
      metalness: 0.12,
    }),

    hydrotherapyTealTile: new THREE.MeshStandardMaterial({
      map: tealTileTex,
      color: "#215f61",
      roughness: 0.26,
      metalness: 0.14,
    }),

    clayRoofTile: new THREE.MeshStandardMaterial({
      map: clayTileTex,
      color: "#8e3d2a",
      roughness: 0.88,
      metalness: 0.02,
    }),

    verdigrisCopper: new THREE.MeshStandardMaterial({
      color: "#4e8c75",
      roughness: 0.60,
      metalness: 0.25,
    }),

    rustedSteel: new THREE.MeshStandardMaterial({
      color: "#523c32",
      roughness: 0.85,
      metalness: 0.45,
    }),

    castIron: new THREE.MeshStandardMaterial({
      color: "#282a2d",
      roughness: 0.72,
      metalness: 0.65,
    }),

    forestLoam: new THREE.MeshStandardMaterial({
      map: forestLoamTex,
      color: "#c9bfae",
      roughness: 0.96,
      metalness: 0.01,
    }),

    carriageGravel: new THREE.MeshStandardMaterial({
      map: gravelTex,
      color: "#e8e2d6",
      roughness: 0.94,
      metalness: 0.02,
    }),

    scotsPineBark: new THREE.MeshStandardMaterial({
      color: "#4a3528",
      roughness: 0.94,
      metalness: 0.02,
    }),

    pineNeedleBed: new THREE.MeshStandardMaterial({
      color: "#543820",
      roughness: 0.95,
      metalness: 0.01,
    }),

    clinicalGlass: new THREE.MeshPhysicalMaterial({
      color: "#d8e4ea",
      transmission: 0.82,
      opacity: 0.85,
      transparent: true,
      roughness: 0.12,
      ior: 1.52,
    }),

    stainedGlass: new THREE.MeshStandardMaterial({
      color: "#7a9c80",
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    }),

    vintageBrass: new THREE.MeshStandardMaterial({
      color: "#bfa35b",
      roughness: 0.38,
      metalness: 0.78,
    }),

    medicalEnamel: new THREE.MeshStandardMaterial({
      color: "#f4f6f8",
      roughness: 0.18,
      metalness: 0.10,
    }),

    facadeWindow: new THREE.MeshStandardMaterial({
      map: facadeWindowTex,
      transparent: true,
      alphaTest: 0.35,
      roughness: 0.22,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),

    pineFoliage: new THREE.MeshStandardMaterial({
      color: "#33493a",
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    }),

    autumnFoliage: new THREE.MeshStandardMaterial({
      color: "#7d5726",
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    }),

    windowVoid: new THREE.MeshStandardMaterial({
      color: "#0d0f10",
      roughness: 0.96,
      metalness: 0.0,
    }),
  };
}
