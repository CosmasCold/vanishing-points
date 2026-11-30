import * as THREE from "three";
import { applyPhysicalMaterialFinish } from "../shared/PhysicalMaterialFinish";

export type VallencourtMatKey =
  | "limestoneExterior"
  | "medievalRubble"
  | "slateRoof"
  | "brickChimney"
  | "wetGravel"
  | "dampGrassEarth"
  | "cobbleStone"
  | "waterPuddle"
  | "marbleChecker"
  | "parquetOak"
  | "oakPanel"
  | "fadedDamask"
  | "peelingPlaster"
  | "cellarVaultStone"
  | "serviceTile"
  | "wroughtIron"
  | "tarnishedBrass"
  | "glassPane"
  | "stainedGlass"
  | "dustSheet";

export interface VallencourtMaterialSet {
  materials: Record<VallencourtMatKey, THREE.MeshStandardMaterial>;
  dispose: () => void;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasPair(
  drawColor: (ctx: CanvasRenderingContext2D, rng: () => number, w: number, h: number) => void,
  drawRough?: (ctx: CanvasRenderingContext2D, rng: () => number, w: number, h: number) => void,
  seed = 101,
  size = 256,
) {
  const colCanvas = document.createElement("canvas");
  colCanvas.width = size;
  colCanvas.height = size;
  const cctx = colCanvas.getContext("2d")!;
  drawColor(cctx, makeRng(seed), size, size);

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  let roughnessMap: THREE.CanvasTexture | undefined;
  if (drawRough) {
    const rCanvas = document.createElement("canvas");
    rCanvas.width = size;
    rCanvas.height = size;
    const rctx = rCanvas.getContext("2d")!;
    drawRough(rctx, makeRng(seed + 911), size, size);
    roughnessMap = new THREE.CanvasTexture(rCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.anisotropy = 4;
  }

  return { map, roughnessMap };
}

function drawAshlar(
  ctx: CanvasRenderingContext2D,
  rng: () => number,
  w: number,
  h: number,
  baseRGB: [number, number, number],
  mortarColor: string,
  rows = 6,
  cols = 3,
  dripDark = true,
) {
  ctx.fillStyle = mortarColor;
  ctx.fillRect(0, 0, w, h);
  const rh = h / rows;
  const cw = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const shade = (rng() - 0.5) * 18;
      const cr = Math.min(255, Math.max(0, Math.round(baseRGB[0] + shade)));
      const cg = Math.min(255, Math.max(0, Math.round(baseRGB[1] + shade * 0.96)));
      const cb = Math.min(255, Math.max(0, Math.round(baseRGB[2] + shade * 0.9)));
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(c * cw + offset + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }

  // Subtle dampness & weather staining
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.45 ? "rgba(32,36,28,0.06)" : "rgba(255,248,235,0.03)";
    ctx.fillRect(x, y, 2 + rng() * 4, 2 + rng() * (dripDark ? 12 : 4));
  }
}

export function createVallencourtMaterials(): VallencourtMaterialSet {
  const textures: THREE.Texture[] = [];

  const track = (
    p: { map: THREE.CanvasTexture; roughnessMap?: THREE.CanvasTexture },
    opts: THREE.MeshStandardMaterialParameters,
  ) => {
    textures.push(p.map);
    if (p.roughnessMap) textures.push(p.roughnessMap);
    const mat = new THREE.MeshStandardMaterial({
      map: p.map,
      roughnessMap: p.roughnessMap ?? null,
      ...opts,
    });
    applyPhysicalMaterialFinish(mat);
    return mat;
  };

  // 1. French Tuffeau / Limestone Ashlar (fine coursed masonry)
  const limestoneExterior = track(
    makeCanvasPair(
      (ctx, rng, w, h) => drawAshlar(ctx, rng, w, h, [156, 149, 133], "#93897a", 22, 9, true),
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#d8d8d8";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 300; i++) {
          ctx.fillStyle = rng() > 0.5 ? "rgba(180,180,180,0.18)" : "rgba(110,110,110,0.16)";
          ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 14, 6 + rng() * 20);
        }
      },
      11,
    ),
    { roughness: 0.88, metalness: 0.02 },
  );

  // 2. Phase I Medieval Rubble Stone
  const medievalRubble = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#3f3d37";
        ctx.fillRect(0, 0, w, h);
        for (let row = 0; row < 8; row++) {
          const y0 = (row * h) / 8;
          let x = 0;
          while (x < w) {
            const bw = 20 + rng() * 28;
            const bh = h / 8 - 3;
            const v = Math.round(78 + rng() * 34);
            ctx.fillStyle = `rgb(${v},${v - 2},${v - 7})`;
            ctx.fillRect(x + 1.5, y0 + 1.5, bw - 3, bh);
            if (rng() > 0.72) {
              ctx.fillStyle = "rgba(48,58,34,0.22)";
              ctx.fillRect(x + 2, y0 + 2, bw - 4, 4);
            }
            x += bw;
          }
        }
      },
      undefined,
      19,
    ),
    { roughness: 0.92, metalness: 0.03 },
  );

  // 3. Ardoise Slate Roof Tiles
  const slateRoof = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#3b444f";
        ctx.fillRect(0, 0, w, h);
        const rows = 10;
        const cols = 6;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
          const off = r % 2 === 0 ? 0 : cw * 0.5;
          for (let c = -1; c <= cols; c++) {
            const lum = Math.round(66 + rng() * 26);
            ctx.fillStyle = `rgb(${lum - 4},${lum + 2},${lum + 9})`;
            ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
          }
        }
      },
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#8a8a8a";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 200; i++) {
          ctx.fillStyle = rng() > 0.5 ? "rgba(255,255,255,0.12)" : "rgba(40,40,40,0.15)";
          ctx.fillRect(rng() * w, rng() * h, 6, 12);
        }
      },
      29,
    ),
    { roughness: 0.5, metalness: 0.18 },
  );

  // 4. Aged Heritage Brick & Soot Chimneys
  const brickChimney = track(
    makeCanvasPair((ctx, rng, w, h) => drawAshlar(ctx, rng, w, h, [118, 69, 54], "#4b433c", 12, 4, false), undefined, 37),
    { roughness: 0.9, metalness: 0.03 },
  );

  // 5. Damp Crushed Gravel (organic speckled aggregate without artificial stripes)
  const wetGravel = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#6e695c";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2400; i++) {
          const v = Math.round(78 + rng() * 64);
          ctx.fillStyle = `rgb(${v + 4},${v},${v - 8})`;
          ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 2.5, 1.5 + rng() * 2.5);
        }
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = "rgba(42,38,32,0.09)";
          ctx.beginPath();
          ctx.arc(rng() * w, rng() * h, 4 + rng() * 10, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      undefined,
      43,
    ),
    { roughness: 0.78, metalness: 0.04 },
  );

  // 6. Late-November Sodden Grass & Mulch Ground
  const dampGrassEarth = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#393e28";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 1500; i++) {
          const r = rng();
          ctx.fillStyle =
            r < 0.35 ? "rgba(74,64,40,0.42)" : r < 0.75 ? "rgba(46,56,31,0.45)" : "rgba(96,74,42,0.35)";
          ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 4, 2 + rng() * 4);
        }
      },
      undefined,
      53,
    ),
    { roughness: 0.94, metalness: 0.0 },
  );

  // 7. Mossy Granite Cobblestones
  const cobbleStone = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#33392b";
        ctx.fillRect(0, 0, w, h);
        const rows = 8;
        const cols = 8;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (w / cols) * 0.5;
          for (let c = -1; c <= cols; c++) {
            const v = Math.round(78 + rng() * 26);
            ctx.fillStyle = `rgb(${v},${v + 2},${v - 2})`;
            ctx.fillRect((c * w) / cols + off + 2, (r * h) / rows + 2, w / cols - 4, h / rows - 4);
          }
        }
      },
      undefined,
      61,
    ),
    { roughness: 0.64, metalness: 0.08 },
  );

  // 8. Soft Shallow Damp Puddle Mirror
  const waterPuddle = new THREE.MeshStandardMaterial({
    color: 0x354049,
    roughness: 0.14,
    metalness: 0.16,
    transparent: true,
    opacity: 0.64,
    envMapIntensity: 0.9,
  });

  // 9. Marble Checkerboard Hall Floor
  const marbleChecker = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        const s = w / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            const dark = (r + c) % 2 === 0;
            ctx.fillStyle = dark ? "#2a2b2d" : "#cbc3b1";
            ctx.fillRect(c * s, r * s, s, s);
          }
        }
        // Subtle veining & dust haze
        for (let i = 0; i < 240; i++) {
          ctx.fillStyle = rng() > 0.5 ? "rgba(180,175,162,0.08)" : "rgba(25,24,22,0.08)";
          ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 14, 2 + rng() * 8);
        }
      },
      (ctx, _rng, w, h) => {
        ctx.fillStyle = "#7a7a7a";
        ctx.fillRect(0, 0, w, h);
      },
      71,
    ),
    { roughness: 0.44, metalness: 0.08 },
  );

  // 10. Aged Oak Herringbone Parquet
  const parquetOak = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#483322";
        ctx.fillRect(0, 0, w, h);
        const rows = 8;
        const cols = 4;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const tone = Math.round(72 + rng() * 24);
            ctx.fillStyle = `rgb(${tone + 14},${tone - 4},${tone - 22})`;
            ctx.fillRect((c * w) / cols + 1, (r * h) / rows + 1, w / cols - 2, h / rows - 2);
          }
        }
        // Water wear & dust near margins
        for (let i = 0; i < 250; i++) {
          ctx.fillStyle = "rgba(20,14,10,0.08)";
          ctx.fillRect(rng() * w, rng() * h, 10 + rng() * 24, 2);
        }
      },
      undefined,
      79,
    ),
    { roughness: 0.58, metalness: 0.04 },
  );

  // 11. Carved Dark Walnut / Oak Panelling
  const oakPanel = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#362619";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#22160d";
        ctx.lineWidth = 5;
        ctx.strokeRect(18, 22, w / 2 - 28, h - 44);
        ctx.strokeRect(w / 2 + 10, 22, w / 2 - 28, h - 44);
        ctx.fillStyle = "#433021";
        ctx.fillRect(26, 30, w / 2 - 44, h - 60);
        ctx.fillRect(w / 2 + 18, 30, w / 2 - 44, h - 60);
        for (let i = 0; i < 120; i++) {
          ctx.fillStyle = "rgba(18,12,8,0.12)";
          ctx.fillRect(rng() * w, rng() * h, 2, 16 + rng() * 26);
        }
      },
      undefined,
      83,
    ),
    { roughness: 0.54, metalness: 0.05 },
  );

  // 12. Faded Regency Damask Wallpaper with Tide Stain
  const fadedDamask = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#4d5649";
        ctx.fillRect(0, 0, w, h);
        // Repeating damask diamond motif
        ctx.fillStyle = "rgba(86,95,78,0.34)";
        for (let y = 0; y < h; y += 32) {
          for (let x = 0; x < w; x += 32) {
            ctx.fillRect(x + 12, y + 6, 8, 20);
            ctx.fillRect(x + 6, y + 12, 20, 8);
          }
        }
        // Peeling moisture stain patches
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = rng() > 0.5 ? "rgba(130,124,108,0.18)" : "rgba(42,38,30,0.16)";
          ctx.fillRect(rng() * w, rng() * h, 6 + rng() * 14, 8 + rng() * 22);
        }
      },
      undefined,
      97,
    ),
    { roughness: 0.86, metalness: 0.02 },
  );

  // 13. Peeling Lathe & Damp Plaster
  const peelingPlaster = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#979184";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 320; i++) {
          ctx.fillStyle = rng() > 0.65 ? "rgba(62,56,48,0.2)" : "rgba(175,170,158,0.16)";
          ctx.fillRect(rng() * w, rng() * h, 5 + rng() * 18, 4 + rng() * 16);
        }
      },
      undefined,
      103,
    ),
    { roughness: 0.91, metalness: 0.01 },
  );

  // 14. Subterranean Wet Vault Stone
  const cellarVaultStone = track(
    makeCanvasPair(
      (ctx, rng, w, h) => {
        drawAshlar(ctx, rng, w, h, [88, 86, 78], "#2b2c27", 7, 3, true);
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = rng() > 0.6 ? "rgba(38,52,32,0.22)" : "rgba(210,214,204,0.08)";
          ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 10, 6 + rng() * 18);
        }
      },
      (ctx, rng, w, h) => {
        ctx.fillStyle = "#909090";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 120; i++) {
          ctx.fillStyle = "rgba(40,40,40,0.28)";
          ctx.fillRect(rng() * w, rng() * h, 8 + rng() * 18, 10 + rng() * 24);
        }
      },
      109,
    ),
    { roughness: 0.7, metalness: 0.06 },
  );

  // 15. Quarry Service Tile
  const serviceTile = track(
    makeCanvasPair(
      (ctx, rng, w, h) => drawAshlar(ctx, rng, w, h, [118, 72, 54], "#403732", 4, 4, false),
      undefined,
      113,
    ),
    { roughness: 0.68, metalness: 0.04 },
  );

  const wroughtIron = new THREE.MeshStandardMaterial({ color: 0x22272c, metalness: 0.82, roughness: 0.44 });
  applyPhysicalMaterialFinish(wroughtIron);
  const tarnishedBrass = new THREE.MeshStandardMaterial({ color: 0x8f7946, metalness: 0.86, roughness: 0.36 });
  applyPhysicalMaterialFinish(tarnishedBrass);
  // Windows read as dark, sky-reflecting voids from outside: the rooms behind are unlit and the
  // glass carries the overcast environment, the way Biltmore's sash glazing does on an overcast day.
  const glassPane = new THREE.MeshStandardMaterial({
    color: 0x1e282e,
    roughness: 0.08,
    metalness: 0.82,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  const stainedGlass = new THREE.MeshStandardMaterial({
    color: 0x627488,
    emissive: 0x222d3d,
    emissiveIntensity: 0.35,
    roughness: 0.26,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const dustSheet = new THREE.MeshStandardMaterial({ color: 0xaba596, roughness: 0.94, metalness: 0.0 });
  applyPhysicalMaterialFinish(dustSheet);

  const materials: Record<VallencourtMatKey, THREE.MeshStandardMaterial> = {
    limestoneExterior,
    medievalRubble,
    slateRoof,
    brickChimney,
    wetGravel,
    dampGrassEarth,
    cobbleStone,
    waterPuddle,
    marbleChecker,
    parquetOak,
    oakPanel,
    fadedDamask,
    peelingPlaster,
    cellarVaultStone,
    serviceTile,
    wroughtIron,
    tarnishedBrass,
    glassPane,
    stainedGlass,
    dustSheet,
  };

  return {
    materials,
    dispose: () => {
      for (const tex of textures) tex.dispose();
      for (const mat of Object.values(materials)) mat.dispose();
    },
  };
}
