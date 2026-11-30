import * as THREE from "three";

/**
 * PBR Materials for Veyrsk Soviet High Arctic Settlement.
 *
 * Grounded in material properties of:
 * - Weathered Soviet brick masonry with salt efflorescence
 * - Exposed reinforced concrete spalled by extreme freeze-thaw cycles
 * - Siberian larch timber aged by Arctic winds
 * - Galvanized corrugated steel and zinc sheet roofing
 * - Painted industrial machinery (Soviet machinery green / industrial teal)
 * - Heavy oxidized structural steel & cast iron
 * - High Arctic compacted snow crust & fjord sea ice
 * - Karelian red granite monument pedestal
 * - Stratified black bituminous coal & dark shale rock
 * - Two-tone mint-green institutional interior walls & glazed tiles
 */

export interface VeyrskMaterials {
  // Exterior Architecture
  brick: THREE.MeshStandardMaterial;
  brickDark: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  concreteStained: THREE.MeshStandardMaterial;
  timberWeathered: THREE.MeshStandardMaterial;
  timberPlanks: THREE.MeshStandardMaterial;
  zincRoof: THREE.MeshStandardMaterial;
  corrugatedSteel: THREE.MeshStandardMaterial;
  ironRusted: THREE.MeshStandardMaterial;
  machineryGreen: THREE.MeshStandardMaterial;
  machineryTeal: THREE.MeshStandardMaterial;

  // Arctic Terrain & Nature
  snow: THREE.MeshStandardMaterial;
  snowDrift: THREE.MeshStandardMaterial;
  tundraRock: THREE.MeshStandardMaterial;
  coalSeam: THREE.MeshStandardMaterial;
  fjordWater: THREE.MeshStandardMaterial;
  seaIce: THREE.MeshStandardMaterial;

  // Monument & Civic
  redGranite: THREE.MeshStandardMaterial;
  statueBronze: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;

  // Interior Architectural Finishes
  mintWall: THREE.MeshStandardMaterial;
  creamPlaster: THREE.MeshStandardMaterial;
  woodParquet: THREE.MeshStandardMaterial;
  terrazzoFloor: THREE.MeshStandardMaterial;
  poolTileBlue: THREE.MeshStandardMaterial;
  sanitaryWhiteTile: THREE.MeshStandardMaterial;
  theaterVelvet: THREE.MeshStandardMaterial;
  auditoriumWood: THREE.MeshStandardMaterial;
  blackboardSlate: THREE.MeshStandardMaterial;

  // Glazing, Fixtures & Lights
  frostGlass: THREE.MeshPhysicalMaterial;
  enamelWhite: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  pipeInsulation: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  lanternWarm: THREE.MeshStandardMaterial;
  windowPlate: THREE.MeshStandardMaterial;
}

/** Procedural canvas texture helper — no image assets, deterministic enough for
 *  a batching-friendly scene. */
function canvasTexture(
  size: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

export function createVeyrskMaterials(): VeyrskMaterials {
  // --- Procedural surfaces -------------------------------------------------
  const brickTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#7c4438";
    ctx.fillRect(0, 0, w, h);
    const rows = 18;
    const rowH = h / rows;
    const colW = w / 7;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const off = (r % 2) * colW * 0.5;
      ctx.fillStyle = "#b9a89a";
      ctx.fillRect(0, y, w, 1.6);
      for (let c = -1; c <= 7; c++) {
        const x = c * colW + off;
        const s = Math.sin(r * 91.7 + c * 47.3);
        ctx.fillStyle = s > 0.35 ? "#8f5346" : s < -0.35 ? "#6d3a30" : "#7f4639";
        ctx.fillRect(x + 1, y + 1.6, colW - 2, rowH - 1.6);
        ctx.fillStyle = "#aa9d8f";
        ctx.fillRect(x, y + 1.6, 1.4, rowH - 1.6);
      }
    }
    // Salt efflorescence and soot patches
    for (let i = 0; i < 26; i++) {
      const px = Math.random() * w;
      const py = Math.random() * h;
      const rad = 4 + Math.random() * 18;
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, "rgba(226, 220, 208, 0.22)");
      g.addColorStop(1, "rgba(226, 220, 208, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
    }
  }, 5, 4);

  const concreteTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#8f959a";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const v = 120 + Math.random() * 90;
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.18)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    // Freeze-thaw streaks running down the face
    for (let i = 0; i < 22; i++) {
      const x = Math.random() * w;
      ctx.strokeStyle = "rgba(50, 55, 60, 0.18)";
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(x, Math.random() * h * 0.4);
      ctx.lineTo(x + (Math.random() - 0.5) * 8, h);
      ctx.stroke();
    }
  }, 4, 3);

  const snowTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#dbe7f0";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = 205 + Math.random() * 45;
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 10},0.25)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2);
    }
    // Wind sastrugi: shallow parallel ridges
    for (let i = 0; i < 26; i++) {
      const y = Math.random() * h;
      ctx.strokeStyle = i % 2 ? "rgba(164, 185, 203, 0.30)" : "rgba(248, 252, 255, 0.35)";
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) {
        ctx.lineTo(x, y + Math.sin(x * 0.08 + i) * 3);
      }
      ctx.stroke();
    }
  }, 18, 14);

  const windowTex = canvasTexture(256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cols = 8;
    const cell = w / cols;
    for (let i = 0; i < cols; i++) {
      const x = i * cell + cell * 0.26;
      const ww = cell * 0.48;
      const y = h * 0.18;
      const wh = h * 0.5;
      // Reveal shadow and timber frame
      ctx.fillStyle = "rgba(16, 18, 20, 0.85)";
      ctx.fillRect(x - 3, y - 3, ww + 6, wh + 6);
      ctx.fillStyle = "#54514a";
      ctx.fillRect(x - 1, y - 1, ww + 2, wh + 2);
      const lit = i === 2 || i === 6;
      const g = ctx.createLinearGradient(0, y, 0, y + wh);
      if (lit) {
        g.addColorStop(0, "#d8a86c");
        g.addColorStop(0.6, "#a97c48");
        g.addColorStop(1, "#5f4527");
      } else {
        g.addColorStop(0, "#3c4852");
        g.addColorStop(0.45, "#1c242b");
        g.addColorStop(1, "#0d1114");
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, ww, wh);
      // Mullion and transom
      ctx.strokeStyle = "#6f6b61";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + ww / 2, y); ctx.lineTo(x + ww / 2, y + wh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + wh * 0.45); ctx.lineTo(x + ww, y + wh * 0.45); ctx.stroke();
      // Frost creeping up the lower pane
      ctx.fillStyle = "rgba(176, 198, 214, 0.16)";
      ctx.fillRect(x, y + wh * 0.76, ww, wh * 0.24);
      // Thin snow ledge
      ctx.fillStyle = "rgba(214, 228, 238, 0.42)";
      ctx.fillRect(x - 3, y + wh + 3, ww + 6, 3);
    }
  }, 1, 1);

  return {
    // Exterior Architecture
    brick: new THREE.MeshStandardMaterial({
      map: brickTex,
      color: "#d8c6bd",
      roughness: 0.9,
      metalness: 0.04,
      name: "veyrsk-soviet-brick",
    }),
    brickDark: new THREE.MeshStandardMaterial({
      color: "#5e2e28",
      roughness: 0.92,
      metalness: 0.04,
      name: "veyrsk-brick-dark-chimney",
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: "#c6cbd0",
      roughness: 0.84,
      metalness: 0.1,
      name: "veyrsk-weathered-concrete",
    }),
    concreteStained: new THREE.MeshStandardMaterial({
      color: "#6c7278",
      roughness: 0.86,
      metalness: 0.14,
      name: "veyrsk-concrete-stained",
    }),
    timberWeathered: new THREE.MeshStandardMaterial({
      color: "#7e786e",
      roughness: 0.85,
      metalness: 0.02,
      name: "veyrsk-timber-weathered",
    }),
    timberPlanks: new THREE.MeshStandardMaterial({
      color: "#8a6d4e",
      roughness: 0.76,
      metalness: 0.02,
      name: "veyrsk-timber-planks",
    }),
    zincRoof: new THREE.MeshStandardMaterial({
      color: "#5e6972",
      roughness: 0.48,
      metalness: 0.72,
      name: "veyrsk-zinc-standing-seam",
    }),
    corrugatedSteel: new THREE.MeshStandardMaterial({
      color: "#68737c",
      roughness: 0.58,
      metalness: 0.68,
      name: "veyrsk-corrugated-steel",
    }),
    ironRusted: new THREE.MeshStandardMaterial({
      color: "#463428",
      roughness: 0.82,
      metalness: 0.58,
      name: "veyrsk-rusted-iron-steel",
    }),
    machineryGreen: new THREE.MeshStandardMaterial({
      color: "#35483a",
      roughness: 0.64,
      metalness: 0.44,
      name: "veyrsk-soviet-machinery-green",
    }),
    machineryTeal: new THREE.MeshStandardMaterial({
      color: "#2c5054",
      roughness: 0.60,
      metalness: 0.46,
      name: "veyrsk-industrial-teal",
    }),

    // Arctic Terrain & Nature
    snow: new THREE.MeshStandardMaterial({
      map: snowTex,
      color: "#c6d5e1",
      roughness: 0.9,
      metalness: 0.02,
      name: "veyrsk-arctic-snow",
    }),
    snowDrift: new THREE.MeshStandardMaterial({
      color: "#d4dfe8",
      roughness: 0.92,
      metalness: 0.02,
      name: "veyrsk-snow-drift",
    }),
    tundraRock: new THREE.MeshStandardMaterial({
      color: "#383c40",
      roughness: 0.90,
      metalness: 0.15,
      name: "veyrsk-tundra-shale-rock",
    }),
    coalSeam: new THREE.MeshStandardMaterial({
      color: "#181a1c",
      roughness: 0.74,
      metalness: 0.22,
      name: "veyrsk-bituminous-coal",
    }),
    fjordWater: new THREE.MeshStandardMaterial({
      color: "#182632",
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.92,
      name: "veyrsk-frozen-fjord-water",
    }),
    seaIce: new THREE.MeshStandardMaterial({
      color: "#bfd9e4",
      roughness: 0.38,
      metalness: 0.12,
      transparent: true,
      opacity: 0.88,
      name: "veyrsk-sea-ice-floe",
    }),

    // Monument & Civic
    redGranite: new THREE.MeshStandardMaterial({
      color: "#582622",
      roughness: 0.38,
      metalness: 0.18,
      name: "veyrsk-monument-red-granite",
    }),
    statueBronze: new THREE.MeshStandardMaterial({
      color: "#3a4c42",
      roughness: 0.52,
      metalness: 0.62,
      name: "veyrsk-patinated-bronze-statue",
    }),
    asphaltRoad: new THREE.MeshStandardMaterial({
      color: "#4e5358",
      roughness: 0.84,
      metalness: 0.08,
      name: "veyrsk-precast-slab-road",
    }),

    // Interior Architectural Finishes
    mintWall: new THREE.MeshStandardMaterial({
      color: "#6c8c82",
      roughness: 0.72,
      metalness: 0.04,
      name: "veyrsk-mint-institutional-paint",
    }),
    creamPlaster: new THREE.MeshStandardMaterial({
      color: "#d8d3c5",
      roughness: 0.82,
      metalness: 0.02,
      name: "veyrsk-cream-plaster",
    }),
    woodParquet: new THREE.MeshStandardMaterial({
      color: "#8a6642",
      roughness: 0.68,
      metalness: 0.04,
      name: "veyrsk-wood-parquet",
    }),
    terrazzoFloor: new THREE.MeshStandardMaterial({
      color: "#88827c",
      roughness: 0.44,
      metalness: 0.10,
      name: "veyrsk-terrazzo-floor",
    }),
    poolTileBlue: new THREE.MeshStandardMaterial({
      color: "#28728a",
      roughness: 0.34,
      metalness: 0.18,
      name: "veyrsk-swimming-pool-tile",
    }),
    sanitaryWhiteTile: new THREE.MeshStandardMaterial({
      color: "#e2e6e8",
      roughness: 0.38,
      metalness: 0.08,
      name: "veyrsk-sanitary-white-tile",
    }),
    theaterVelvet: new THREE.MeshStandardMaterial({
      color: "#6b2226",
      roughness: 0.86,
      metalness: 0.06,
      name: "veyrsk-theater-velvet",
    }),
    auditoriumWood: new THREE.MeshStandardMaterial({
      color: "#64462e",
      roughness: 0.66,
      metalness: 0.04,
      name: "veyrsk-auditorium-seat-wood",
    }),
    blackboardSlate: new THREE.MeshStandardMaterial({
      color: "#283432",
      roughness: 0.78,
      metalness: 0.08,
      name: "veyrsk-school-blackboard",
    }),

    // Glazing, Fixtures & Lights
    frostGlass: new THREE.MeshPhysicalMaterial({
      color: "#d2e4ea",
      roughness: 0.42,
      metalness: 0.08,
      transmission: 0.75,
      transparent: true,
      opacity: 0.85,
      ior: 1.48,
      name: "veyrsk-frost-etched-glazing",
    }),
    enamelWhite: new THREE.MeshStandardMaterial({
      color: "#eaecee",
      roughness: 0.28,
      metalness: 0.14,
      name: "veyrsk-enamel-radiator-stove",
    }),
    brass: new THREE.MeshStandardMaterial({
      color: "#c29b48",
      roughness: 0.38,
      metalness: 0.78,
      name: "veyrsk-brass-fittings",
    }),
    pipeInsulation: new THREE.MeshStandardMaterial({
      color: "#62584e",
      roughness: 0.88,
      metalness: 0.04,
      name: "veyrsk-pipe-tar-insulation",
    }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: "#fff8e2",
      emissive: "#ffde9e",
      emissiveIntensity: 0.95,
      roughness: 0.22,
      name: "veyrsk-bulkhead-luminaire",
    }),
    lanternWarm: new THREE.MeshStandardMaterial({
      color: "#ffe0a0",
      emissive: "#ffaa38",
      emissiveIntensity: 1.25,
      roughness: 0.20,
      name: "veyrsk-lantern-warm-filament",
    }),
    windowPlate: new THREE.MeshStandardMaterial({
      map: windowTex,
      transparent: true,
      alphaTest: 0.4,
      roughness: 0.36,
      metalness: 0.08,
      emissive: "#2a1d10",
      emissiveIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      name: "veyrsk-soviet-window-bays",
    }),
  };
}
