import * as THREE from "three";

/**
 * KAMEN-12 materials. Procedural canvas maps only — no external assets, so the
 * case loads without extra network cost and shares GPU memory across modules.
 */

export interface KamenMaterials {
  concrete: THREE.MeshStandardMaterial;
  concreteWet: THREE.MeshStandardMaterial;
  concreteSoffit: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  limestoneDark: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  runwayConcrete: THREE.MeshStandardMaterial;
  markingWhite: THREE.MeshStandardMaterial;
  markingYellow: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  blastDoor: THREE.MeshStandardMaterial;
  blastDoorInner: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  duct: THREE.MeshStandardMaterial;
  pipe: THREE.MeshStandardMaterial;
  cableTray: THREE.MeshStandardMaterial;
  floorSlab: THREE.MeshStandardMaterial;
  pitFloor: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  lamp: THREE.MeshStandardMaterial;
  emergencyLamp: THREE.MeshStandardMaterial;
  enamelWhite: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  forest: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  mapPaper: THREE.MeshStandardMaterial;
  instrument: THREE.MeshStandardMaterial;
  radarDish: THREE.MeshStandardMaterial;
}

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

export function createKamenMaterials(): KamenMaterials {
  const concreteTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#8e8f8a";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      const v = 118 + Math.random() * 60;
      ctx.fillStyle = `rgba(${v},${v},${v - 2},0.2)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
    // formwork panel joints and tie holes
    ctx.strokeStyle = "rgba(58, 60, 58, 0.32)";
    ctx.lineWidth = 1.4;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let gx = 32; gx < w; gx += 64) {
      for (let gy = 32; gy < h; gy += 64) {
        ctx.fillStyle = "rgba(48, 50, 48, 0.5)";
        ctx.beginPath(); ctx.arc(gx, gy, 1.8, 0, Math.PI * 2); ctx.fill();
        // damp streak below each tie
        const grad = ctx.createLinearGradient(gx, gy, gx, gy + 30);
        grad.addColorStop(0, "rgba(40, 44, 42, 0.22)");
        grad.addColorStop(1, "rgba(40, 44, 42, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(gx - 3, gy, 6, 30);
      }
    }
  }, 7, 5);

  const calcLeachTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#9a9384";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = 120 + Math.random() * 70;
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 14},0.22)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2);
    }
    // vertical calcium leaching and rust runs
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w;
      const len = 30 + Math.random() * 160;
      const grad = ctx.createLinearGradient(x, 0, x, len);
      grad.addColorStop(0, "rgba(228, 224, 210, 0.5)");
      grad.addColorStop(1, "rgba(228, 224, 210, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, Math.random() * h * 0.4, 1 + Math.random() * 4, len);
    }
  }, 2, 2);

  const limestoneTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#9a968b";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const v = 120 + Math.random() * 80;
      ctx.fillStyle = `rgba(${v},${v - 3},${v - 12},0.18)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 3);
    }
    // bedding planes (limestone strata) and vertical joints
    for (let i = 0; i < 9; i++) {
      const y = Math.random() * h;
      ctx.strokeStyle = `rgba(72, 70, 62, ${0.2 + Math.random() * 0.3})`;
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 14) ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 4);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * w;
      ctx.strokeStyle = "rgba(60, 58, 52, 0.42)";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 20, h); ctx.stroke();
    }
  }, 6, 5);

  const asphaltTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#4c4f51";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 55 + Math.random() * 55;
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    // patched repairs and sealed cracks
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = "rgba(32, 34, 35, 0.35)";
      ctx.fillRect(Math.random() * w, Math.random() * h, 24 + Math.random() * 60, 10 + Math.random() * 30);
    }
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = "rgba(26, 27, 28, 0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (Math.random() - 0.5) * 26;
        y += (Math.random() - 0.5) * 26;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 20, 20);

  const concreteSlabTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#7d7f7c";
    ctx.fillRect(0, 0, w, h);
    // 6 m paving bays with bitumen-filled joints
    ctx.strokeStyle = "rgba(38, 40, 39, 0.7)";
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = 0; i < 900; i++) {
      const v = 90 + Math.random() * 60;
      ctx.fillStyle = `rgba(${v},${v},${v - 2},0.18)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2);
    }
  }, 30, 30);

  const steelTex = canvasTexture(128, (ctx, w, h) => {
    ctx.fillStyle = "#5b6065";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      const v = 70 + Math.random() * 40;
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.25)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
    }
  }, 2, 2);

  const blastDoorTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#4a4f50";
    ctx.fillRect(0, 0, w, h);
    // vertical stiffener ribs
    for (let x = 12; x < w; x += 34) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, "rgba(28, 30, 30, 0.65)");
      grad.addColorStop(0.5, "rgba(110, 114, 112, 0.5)");
      grad.addColorStop(1, "rgba(24, 26, 26, 0.6)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, h);
    }
    // rivet lines
    for (let x = 6; x < w; x += 34) {
      for (let y = 8; y < h; y += 18) {
        ctx.fillStyle = "rgba(150, 150, 146, 0.45)";
        ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    // corrosion bloom and damp staining
    for (let i = 0; i < 30; i++) {
      const px = Math.random() * w, py = Math.random() * h;
      const r = 4 + Math.random() * 22;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${110 + Math.random() * 40},${62 + Math.random() * 20},${34},0.28)`);
      g.addColorStop(1, "rgba(110, 62, 34, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }, 3, 1);

  const floorTex = canvasTexture(256, (ctx, w, h) => {
    ctx.fillStyle = "#6f706b";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      const v = 90 + Math.random() * 55;
      ctx.fillStyle = `rgba(${v},${v},${v - 2},0.16)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2);
    }
    // expansion joints
    ctx.strokeStyle = "rgba(42, 44, 42, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.stroke();
    // oil staining
    for (let i = 0; i < 6; i++) {
      const px = Math.random() * w, py = Math.random() * h, r = 6 + Math.random() * 22;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(24, 24, 22, 0.4)");
      g.addColorStop(1, "rgba(24, 24, 22, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }, 8, 8);

  const forestTex = canvasTexture(128, (ctx, w, h) => {
    ctx.fillStyle = "#2e3a28";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const g = 40 + Math.random() * 45;
      ctx.fillStyle = `rgba(${g * 0.7},${g},${g * 0.55},0.4)`;
      const r = 1 + Math.random() * 4;
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2); ctx.fill();
    }
  }, 6, 6);

  const snowTex = canvasTexture(128, (ctx, w, h) => {
    ctx.fillStyle = "#dfe6ea";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      const v = 215 + Math.random() * 40;
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 6},0.3)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
  }, 12, 12);

  return {
    concrete: new THREE.MeshStandardMaterial({
      map: concreteTex, color: "#8f9491", roughness: 0.92, metalness: 0.03,
      name: "kamen-reinforced-concrete",
    }),
    concreteWet: new THREE.MeshStandardMaterial({
      map: calcLeachTex, color: "#8f8a7d", roughness: 0.86, metalness: 0.04,
      name: "kamen-damp-concrete",
    }),
    concreteSoffit: new THREE.MeshStandardMaterial({
      map: concreteTex, color: "#6e736f", roughness: 0.95, metalness: 0.02,
      name: "kamen-concrete-soffit",
    }),
    limestone: new THREE.MeshStandardMaterial({
      map: limestoneTex, color: "#b9b6ab", roughness: 0.96, metalness: 0.01,
      name: "kamen-limestone",
    }),
    limestoneDark: new THREE.MeshStandardMaterial({
      map: limestoneTex, color: "#767a72", roughness: 0.98, metalness: 0.01,
      name: "kamen-limestone-weathered",
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: asphaltTex, color: "#8f9294", roughness: 0.9, metalness: 0.04,
      name: "kamen-asphalt",
    }),
    runwayConcrete: new THREE.MeshStandardMaterial({
      map: concreteSlabTex, color: "#9fa19d", roughness: 0.88, metalness: 0.03,
      name: "kamen-runway-slabs",
    }),
    markingWhite: new THREE.MeshStandardMaterial({
      color: "#d9dbd6", roughness: 0.82, metalness: 0.02, transparent: true, opacity: 0.78,
      name: "kamen-runway-marking-white",
    }),
    markingYellow: new THREE.MeshStandardMaterial({
      color: "#c9a13f", roughness: 0.84, metalness: 0.02, transparent: true, opacity: 0.72,
      name: "kamen-runway-marking-yellow",
    }),
    steel: new THREE.MeshStandardMaterial({
      map: steelTex, color: "#9da3a6", roughness: 0.55, metalness: 0.72,
      name: "kamen-structural-steel",
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: "#3c4245", roughness: 0.62, metalness: 0.55,
      name: "kamen-steel-dark",
    }),
    rust: new THREE.MeshStandardMaterial({
      color: "#6d452f", roughness: 0.88, metalness: 0.32,
      name: "kamen-corroded-steel",
    }),
    blastDoor: new THREE.MeshStandardMaterial({
      map: blastDoorTex, color: "#8f9492", roughness: 0.72, metalness: 0.55,
      name: "kamen-blast-door",
    }),
    blastDoorInner: new THREE.MeshStandardMaterial({
      color: "#4a4f4d", roughness: 0.8, metalness: 0.45,
      name: "kamen-blast-door-inner",
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: "#23262a", roughness: 0.92, metalness: 0.02,
      name: "kamen-door-seal-rubber",
    }),
    duct: new THREE.MeshStandardMaterial({
      color: "#6d7478", roughness: 0.6, metalness: 0.6,
      name: "kamen-galvanised-duct",
    }),
    pipe: new THREE.MeshStandardMaterial({
      color: "#5c564c", roughness: 0.8, metalness: 0.35,
      name: "kamen-service-pipe",
    }),
    cableTray: new THREE.MeshStandardMaterial({
      color: "#4d5356", roughness: 0.65, metalness: 0.6, wireframe: false,
      name: "kamen-cable-tray",
    }),
    floorSlab: new THREE.MeshStandardMaterial({
      map: floorTex, color: "#7b7e79", roughness: 0.92, metalness: 0.03,
      name: "kamen-industrial-floor",
    }),
    pitFloor: new THREE.MeshStandardMaterial({
      map: floorTex, color: "#585b57", roughness: 0.94, metalness: 0.02,
      name: "kamen-pit-floor",
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: "#b9cdd2", roughness: 0.18, metalness: 0.12, transmission: 0.55,
      transparent: true, opacity: 0.5, ior: 1.5,
      name: "kamen-dirty-glazing",
    }),
    lamp: new THREE.MeshStandardMaterial({
      color: "#fff3d6", emissive: "#ffd9a0", emissiveIntensity: 1.5, roughness: 0.3,
      name: "kamen-service-luminaire",
    }),
    emergencyLamp: new THREE.MeshStandardMaterial({
      color: "#d6ffd9", emissive: "#57ff86", emissiveIntensity: 1.4, roughness: 0.4,
      name: "kamen-emergency-luminaire",
    }),
    enamelWhite: new THREE.MeshStandardMaterial({
      color: "#d9dcd8", roughness: 0.32, metalness: 0.12,
      name: "kamen-enamel-fixtures",
    }),
    timber: new THREE.MeshStandardMaterial({
      color: "#6f5a42", roughness: 0.88, metalness: 0.02,
      name: "kamen-timber",
    }),
    forest: new THREE.MeshStandardMaterial({
      map: forestTex, color: "#5e6e51", roughness: 1, metalness: 0,
      name: "kamen-forest-floor",
    }),
    soil: new THREE.MeshStandardMaterial({
      color: "#4a4238", roughness: 1, metalness: 0,
      name: "kamen-soil",
    }),
    snow: new THREE.MeshStandardMaterial({
      map: snowTex, color: "#c9d3d8", roughness: 0.94, metalness: 0.01,
      name: "kamen-snow",
    }),
    canvas: new THREE.MeshStandardMaterial({
      color: "#6f7357", roughness: 0.95, metalness: 0.02,
      name: "kamen-canvas-cover",
    }),
    mapPaper: new THREE.MeshStandardMaterial({
      color: "#b9ac8a", roughness: 0.95, metalness: 0,
      name: "kamen-map-paper",
    }),
    instrument: new THREE.MeshStandardMaterial({
      color: "#2b3230", roughness: 0.55, metalness: 0.3,
      name: "kamen-instrument-panel",
    }),
    radarDish: new THREE.MeshStandardMaterial({
      color: "#8d9497", roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide,
      name: "kamen-radar-dish",
    }),
  };
}
