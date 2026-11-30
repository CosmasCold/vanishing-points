import * as THREE from "three";

export interface KalyraMaterials {
  agedConcrete: THREE.MeshStandardMaterial;
  spalledConcrete: THREE.MeshStandardMaterial;
  whiteStucco: THREE.MeshStandardMaterial;
  terracottaStucco: THREE.MeshStandardMaterial;
  oliveStucco: THREE.MeshStandardMaterial;
  terracottaTiles: THREE.MeshStandardMaterial;
  terrazzoFloor: THREE.MeshStandardMaterial;
  agedTerrazzo: THREE.MeshStandardMaterial;
  poolMosaic: THREE.MeshStandardMaterial;
  poolAlgae: THREE.MeshStandardMaterial;
  seaSaltGlass: THREE.MeshStandardMaterial;
  clearGlass: THREE.MeshStandardMaterial;
  oxidizedBrass: THREE.MeshStandardMaterial;
  rustedSteel: THREE.MeshStandardMaterial;
  aluminumFrame: THREE.MeshStandardMaterial;
  beachSand: THREE.MeshStandardMaterial;
  wetSand: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  promenadePaving: THREE.MeshStandardMaterial;
  limestoneSeawall: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  cypressNeedle: THREE.MeshStandardMaterial;
  bougainvilleaBract: THREE.MeshStandardMaterial;
  oleanderLeaf: THREE.MeshStandardMaterial;
  woodTeak: THREE.MeshStandardMaterial;
  weatheredTeak: THREE.MeshStandardMaterial;
  vintageLeather: THREE.MeshStandardMaterial;
  vintageFabric: THREE.MeshStandardMaterial;
  formicaCounter: THREE.MeshStandardMaterial;
  cinemaVelvet: THREE.MeshStandardMaterial;
  archivePaper: THREE.MeshStandardMaterial;
  culvertConcrete: THREE.MeshStandardMaterial;
  seaWater: THREE.MeshStandardMaterial;
  greenMarble: THREE.MeshStandardMaterial;
  retroCarpet: THREE.MeshStandardMaterial;
  terracottaVelvet: THREE.MeshStandardMaterial;
  mustardTile: THREE.MeshStandardMaterial;
  stainlessSteel: THREE.MeshStandardMaterial;
}

function createProceduralTexture(
  width: number,
  height: number,
  render: (ctx: CanvasRenderingContext2D) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  render(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createKalyraMaterials(): KalyraMaterials {
  // 1. Procedural Concrete Map (Aggregates, horizontal formwork board lines, subtle rain stains)
  const concreteMap = createProceduralTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#bdb9ad";
    ctx.fillRect(0, 0, 512, 512);
    // Subtle formwork board lines
    for (let y = 64; y < 512; y += 64) {
      ctx.fillStyle = "rgba(75, 70, 62, 0.18)";
      ctx.fillRect(0, y - 1, 512, 2);
    }
    // Aggregate grain & micro-stippling
    let seed = 42;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 24000; i++) {
      ctx.fillStyle = rnd() > 0.4 ? `rgba(45, 42, 38, ${rnd() * 0.15})` : `rgba(235, 230, 220, ${rnd() * 0.18})`;
      ctx.fillRect(rnd() * 512, rnd() * 512, rnd() * 2.5 + 0.5, rnd() * 2.5 + 0.5);
    }
    // Rain weathering drip stains
    for (let i = 0; i < 28; i++) {
      const rx = rnd() * 512;
      const len = rnd() * 180 + 40;
      const grad = ctx.createLinearGradient(rx, 0, rx, len);
      grad.addColorStop(0, "rgba(50, 46, 40, 0.22)");
      grad.addColorStop(1, "rgba(50, 46, 40, 0.0)");
      ctx.fillStyle = grad;
      ctx.fillRect(rx, 0, rnd() * 4 + 1, len);
    }
  }, 4, 4);

  // 2. Procedural Stucco Map (Mediterranean lime-washed stippled plaster)
  const stuccoMap = createProceduralTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#eae5dc";
    ctx.fillRect(0, 0, 512, 512);
    let seed = 137;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 30000; i++) {
      ctx.fillStyle = rnd() > 0.5 ? `rgba(180, 172, 160, ${rnd() * 0.14})` : `rgba(255, 252, 245, ${rnd() * 0.16})`;
      ctx.fillRect(rnd() * 512, rnd() * 512, rnd() * 3 + 1, rnd() * 2 + 1);
    }
  }, 6, 6);

  // 3. Procedural Terracotta Map (Sun-baked clay, subtle shade variation)
  const terracottaMap = createProceduralTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#c86d44";
    ctx.fillRect(0, 0, 256, 256);
    let seed = 88;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = rnd() > 0.5 ? `rgba(140, 60, 30, ${rnd() * 0.16})` : `rgba(230, 140, 90, ${rnd() * 0.14})`;
      ctx.fillRect(rnd() * 256, rnd() * 256, rnd() * 3 + 1, rnd() * 3 + 1);
    }
  }, 4, 4);

  // 4. Procedural Road Asphalt Map (Coastal crushed basalt tarmac, tar joints)
  const asphaltMap = createProceduralTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#3e3e3e";
    ctx.fillRect(0, 0, 512, 512);
    let seed = 211;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 28000; i++) {
      ctx.fillStyle = rnd() > 0.4 ? `rgba(25, 25, 25, ${rnd() * 0.22})` : `rgba(120, 120, 120, ${rnd() * 0.18})`;
      ctx.fillRect(rnd() * 512, rnd() * 512, rnd() * 2.5 + 0.5, rnd() * 2 + 0.5);
    }
    // Faint tar sealant cracks
    ctx.strokeStyle = "rgba(20, 20, 20, 0.45)";
    ctx.lineWidth = 1.2;
    for (let c = 0; c < 6; c++) {
      let x = rnd() * 512;
      let y = rnd() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += (rnd() - 0.5) * 45;
        y += (rnd() - 0.5) * 45;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 6, 6);

  // 5. Procedural Promenade Paving Map (Square limestone pavers with recessed sandy mortar joints)
  const promenadeMap = createProceduralTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#cfbeab";
    ctx.fillRect(0, 0, 512, 512);
    // Draw individual paver slabs with color variance
    let seed = 305;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const tileSize = 64;
    for (let x = 0; x < 512; x += tileSize) {
      for (let y = 0; y < 512; y += tileSize) {
        const shade = rnd() * 20 - 10;
        ctx.fillStyle = `rgb(${207 + shade}, ${190 + shade}, ${171 + shade})`;
        ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
      }
    }
    // Recessed mortar joints
    ctx.strokeStyle = "rgba(75, 68, 58, 0.4)";
    ctx.lineWidth = 2.0;
    for (let i = 0; i <= 512; i += tileSize) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }, 8, 8);

  // 6. Procedural Beach Sand Map (Golden quartz grains, wind ripple undulations)
  const sandMap = createProceduralTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#dcbe8c";
    ctx.fillRect(0, 0, 512, 512);
    // Gentle horizontal wind ripples
    for (let y = 0; y < 512; y += 32) {
      const grad = ctx.createLinearGradient(0, y, 0, y + 32);
      grad.addColorStop(0, "rgba(195, 165, 115, 0.25)");
      grad.addColorStop(0.5, "rgba(235, 205, 155, 0.18)");
      grad.addColorStop(1, "rgba(195, 165, 115, 0.25)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 512, 32);
    }
    // Fine quartz speckles
    let seed = 419;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 20000; i++) {
      ctx.fillStyle = rnd() > 0.5 ? `rgba(165, 138, 95, ${rnd() * 0.14})` : `rgba(255, 238, 195, ${rnd() * 0.15})`;
      ctx.fillRect(rnd() * 512, rnd() * 512, rnd() * 2 + 0.5, rnd() * 2 + 0.5);
    }
  }, 10, 10);

  // 7. Procedural Date Palm Trunk Texture (Fibrous overlapping scale rings)
  const palmTrunkMap = createProceduralTexture(256, 512, (ctx) => {
    ctx.fillStyle = "#554232";
    ctx.fillRect(0, 0, 256, 512);
    // Overlapping leaf base scale ridges
    for (let y = 0; y < 512; y += 18) {
      ctx.fillStyle = "rgba(40, 28, 18, 0.55)";
      ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = "rgba(125, 98, 75, 0.35)";
      ctx.fillRect(0, y + 4, 256, 8);
    }
  }, 1, 6);

  // 8. Procedural Water Normal / Wave Texture
  const waterNormalMap = createProceduralTexture(256, 256, (ctx) => {
    const imgData = ctx.createImageData(256, 256);
    for (let x = 0; x < 256; x++) {
      for (let y = 0; y < 256; y++) {
        const u = (x / 256) * Math.PI * 8;
        const v = (y / 256) * Math.PI * 8;
        // Two crossing sine wave gradients
        const dx = Math.sin(u + v * 0.5) * 0.4 + Math.sin(u * 2 - v) * 0.2;
        const dy = Math.cos(v + u * 0.5) * 0.4 + Math.cos(v * 2 - u) * 0.2;
        const idx = (y * 256 + x) * 4;
        imgData.data[idx] = Math.floor((dx + 1) * 127.5); // Normal X (Red)
        imgData.data[idx + 1] = Math.floor((dy + 1) * 127.5); // Normal Y (Green)
        imgData.data[idx + 2] = 255; // Normal Z (Blue)
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, 12, 12);

  return {
    agedConcrete: new THREE.MeshStandardMaterial({
      color: 0xc4bfb4,
      map: concreteMap ?? undefined,
      roughness: 0.85,
      metalness: 0.05,
    }),
    spalledConcrete: new THREE.MeshStandardMaterial({
      color: 0x8a847b,
      map: concreteMap ?? undefined,
      roughness: 0.95,
      metalness: 0.1,
    }),
    whiteStucco: new THREE.MeshStandardMaterial({
      color: 0xede9e1,
      map: stuccoMap ?? undefined,
      roughness: 0.78,
      metalness: 0.02,
    }),
    terracottaStucco: new THREE.MeshStandardMaterial({
      color: 0xd49672,
      map: stuccoMap ?? undefined,
      roughness: 0.75,
      metalness: 0.02,
    }),
    oliveStucco: new THREE.MeshStandardMaterial({
      color: 0x9aa494,
      map: stuccoMap ?? undefined,
      roughness: 0.78,
      metalness: 0.02,
    }),
    terracottaTiles: new THREE.MeshStandardMaterial({
      color: 0xbe5c34,
      map: terracottaMap ?? undefined,
      roughness: 0.76,
      metalness: 0.04,
    }),
    terrazzoFloor: new THREE.MeshStandardMaterial({
      color: 0xe0d9cd,
      roughness: 0.32,
      metalness: 0.12,
    }),
    agedTerrazzo: new THREE.MeshStandardMaterial({
      color: 0xc4bdaf,
      roughness: 0.48,
      metalness: 0.08,
    }),
    poolMosaic: new THREE.MeshStandardMaterial({
      color: 0x2e9fb0,
      roughness: 0.38,
      metalness: 0.15,
    }),
    poolAlgae: new THREE.MeshStandardMaterial({
      color: 0x2b5e5a,
      roughness: 0.75,
      metalness: 0.05,
    }),
    seaSaltGlass: new THREE.MeshStandardMaterial({
      color: 0xa8c8cc,
      transparent: true,
      opacity: 0.58,
      roughness: 0.22,
      metalness: 0.25,
    }),
    clearGlass: new THREE.MeshStandardMaterial({
      color: 0xc8dce0,
      transparent: true,
      opacity: 0.35,
      roughness: 0.08,
      metalness: 0.35,
    }),
    oxidizedBrass: new THREE.MeshStandardMaterial({
      color: 0xa69352,
      metalness: 0.75,
      roughness: 0.42,
    }),
    rustedSteel: new THREE.MeshStandardMaterial({
      color: 0x633e2a,
      metalness: 0.55,
      roughness: 0.88,
    }),
    aluminumFrame: new THREE.MeshStandardMaterial({
      color: 0x8a9298,
      metalness: 0.72,
      roughness: 0.35,
    }),
    beachSand: new THREE.MeshStandardMaterial({
      color: 0xd6bf92,
      map: sandMap ?? undefined,
      roughness: 0.95,
      metalness: 0.0,
    }),
    wetSand: new THREE.MeshStandardMaterial({
      color: 0x9e8864,
      roughness: 0.55,
      metalness: 0.08,
    }),
    asphaltRoad: new THREE.MeshStandardMaterial({
      color: 0x424242,
      map: asphaltMap ?? undefined,
      roughness: 0.88,
      metalness: 0.05,
    }),
    promenadePaving: new THREE.MeshStandardMaterial({
      color: 0xd2c0ac,
      map: promenadeMap ?? undefined,
      roughness: 0.72,
      metalness: 0.02,
    }),
    limestoneSeawall: new THREE.MeshStandardMaterial({
      color: 0xb8b1a5,
      map: concreteMap ?? undefined,
      roughness: 0.85,
      metalness: 0.04,
    }),
    palmTrunk: new THREE.MeshStandardMaterial({
      color: 0x584638,
      map: palmTrunkMap ?? undefined,
      roughness: 0.88,
      metalness: 0.0,
    }),
    palmFrond: new THREE.MeshStandardMaterial({
      color: 0x4a7036,
      roughness: 0.52,
      metalness: 0.04,
    }),
    cypressNeedle: new THREE.MeshStandardMaterial({
      color: 0x22351f,
      roughness: 0.75,
      metalness: 0.02,
    }),
    bougainvilleaBract: new THREE.MeshStandardMaterial({
      color: 0xc82668,
      roughness: 0.62,
      metalness: 0.04,
    }),
    oleanderLeaf: new THREE.MeshStandardMaterial({
      color: 0x384a34,
      roughness: 0.68,
      metalness: 0.02,
    }),
    woodTeak: new THREE.MeshStandardMaterial({
      color: 0x6e482b,
      roughness: 0.58,
      metalness: 0.05,
    }),
    weatheredTeak: new THREE.MeshStandardMaterial({
      color: 0x6e482b,
      roughness: 0.58,
      metalness: 0.05,
    }),
    vintageLeather: new THREE.MeshStandardMaterial({
      color: 0x764e32,
      roughness: 0.62,
      metalness: 0.05,
    }),
    vintageFabric: new THREE.MeshStandardMaterial({
      color: 0xb28c42,
      roughness: 0.82,
      metalness: 0.0,
    }),
    formicaCounter: new THREE.MeshStandardMaterial({
      color: 0xe2d9c8,
      roughness: 0.38,
      metalness: 0.06,
    }),
    cinemaVelvet: new THREE.MeshStandardMaterial({
      color: 0x6e1a26,
      roughness: 0.88,
      metalness: 0.0,
    }),
    archivePaper: new THREE.MeshStandardMaterial({
      color: 0xd8cca8,
      roughness: 0.78,
      metalness: 0.0,
    }),
    culvertConcrete: new THREE.MeshStandardMaterial({
      color: 0x3f3d3a,
      map: concreteMap ?? undefined,
      roughness: 0.95,
      metalness: 0.05,
    }),
    seaWater: new THREE.MeshStandardMaterial({
      color: 0x1b7a94,
      normalMap: waterNormalMap ?? undefined,
      transparent: true,
      opacity: 0.88,
      roughness: 0.08,
      metalness: 0.28,
    }),
    greenMarble: new THREE.MeshStandardMaterial({
      color: 0x1d3c34,
      roughness: 0.22,
      metalness: 0.15,
    }),
    retroCarpet: new THREE.MeshStandardMaterial({
      color: 0x8a7042,
      roughness: 0.88,
      metalness: 0.0,
    }),
    terracottaVelvet: new THREE.MeshStandardMaterial({
      color: 0xb55a30,
      roughness: 0.85,
      metalness: 0.0,
    }),
    mustardTile: new THREE.MeshStandardMaterial({
      color: 0xd4a034,
      roughness: 0.35,
      metalness: 0.1,
    }),
    stainlessSteel: new THREE.MeshStandardMaterial({
      color: 0xc8d0d4,
      roughness: 0.32,
      metalness: 0.85,
    }),
  };
}
