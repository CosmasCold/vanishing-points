import * as THREE from "three";
import { applyGroundContact } from "@/components/shared/GroundContact";

/**
 * Procedural PBR materials for Voron-2.
 *
 * Textures are painted once on small canvases (256–512 px) and shared by every
 * mesh that uses the material, so the whole site costs a handful of textures
 * rather than a texture per building. All maps carry colour variation that
 * follows real exposure: leaf litter in the forest, water streaks below sills,
 * mortar joints in the brick, oxide bleeding from fixings.
 */

type Painter = (ctx: CanvasRenderingContext2D, size: number) => void;

const cache = new Map<string, THREE.Texture>();

function canvasTexture(key: string, painter: Painter, size = 256): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const existing = cache.get(key);
  if (existing) return existing;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  painter(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

function loadImageTexture(url: string, srgb: boolean): THREE.Texture | null {
  if (typeof window === "undefined") return null;
  const key = `img:${url}:${srgb ? "srgb" : "lin"}`;
  const existing = cache.get(key);
  if (existing) return existing;
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  // Share UV0 so packed ARM textures work for aoMap, roughnessMap, and metalnessMap
  tex.channel = 0;
  cache.set(key, tex);
  return tex;
}

/**
 * Projects world-space tri-axial UVs onto PBR metal materials so boxes and
 * instanced members of varying scales share consistent physical texel density
 * with zero rectangular stretching.
 */
function applyWorldMetalUV(mat: THREE.MeshStandardMaterial, tileMeters: number, keyTag: string) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMetalTile = { value: tileMeters };
    shader.vertexShader = `
      uniform float uMetalTile;
      ${shader.vertexShader}
    `.replace(
      "#include <project_vertex>",
      `vec4 wPosM = vec4(transformed, 1.0);
      vec3 wNormM = objectNormal;
      #ifdef USE_INSTANCING
        wPosM = instanceMatrix * wPosM;
        wNormM = mat3(instanceMatrix) * wNormM;
      #endif
      wPosM = modelMatrix * wPosM;
      wNormM = normalize(mat3(modelMatrix) * wNormM);
      vec3 absNM = abs(wNormM);
      vec2 triUv = absNM.y >= absNM.x && absNM.y >= absNM.z
        ? wPosM.xz
        : (absNM.x >= absNM.z ? wPosM.zy : wPosM.xy);
      triUv /= uMetalTile;
      #ifdef USE_MAP
        vMapUv = triUv;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv = triUv;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = triUv;
      #endif
      #ifdef USE_METALNESSMAP
        vMetalnessMapUv = triUv;
      #endif
      #ifdef USE_AOMAP
        vAoMapUv = triUv;
      #endif
      #include <project_vertex>
      `,
    );
  };
  mat.customProgramCacheKey = () => `voron-world-metal-${keyTag}-${tileMeters}`;
}

/**
 * World-space tri-axial UV projection + subtle soil-contact & dampness weathering
 * for aged concrete curbs, fence foundations, and the gatehouse platform.
 */
function applyWorldConcreteShader(mat: THREE.MeshStandardMaterial, tileMeters = 2.2) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uConcreteTile = { value: tileMeters };
    shader.vertexShader = `
      uniform float uConcreteTile;
      varying vec3 vConcreteWorldPos;
      ${shader.vertexShader}
    `.replace(
      "#include <project_vertex>",
      `vec4 wPosC = vec4(transformed, 1.0);
      vec3 wNormC = normal;
      #ifdef USE_INSTANCING
        wPosC = instanceMatrix * wPosC;
        wNormC = mat3(instanceMatrix) * wNormC;
      #endif
      wPosC = modelMatrix * wPosC;
      wNormC = normalize(mat3(modelMatrix) * wNormC);
      vConcreteWorldPos = wPosC.xyz;
      vec3 absNC = abs(wNormC);
      vec2 triUvC = absNC.y >= absNC.x && absNC.y >= absNC.z
        ? wPosC.xz
        : (absNC.x >= absNC.z ? wPosC.zy : wPosC.xy);
      triUvC /= uConcreteTile;
      #ifdef USE_MAP
        vMapUv = triUvC;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv = triUvC;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = triUvC;
      #endif
      #ifdef USE_METALNESSMAP
        vMetalnessMapUv = triUvC;
      #endif
      #ifdef USE_AOMAP
        vAoMapUv = triUvC;
      #endif
      #include <project_vertex>
      `,
    );

    shader.fragmentShader = `
      varying vec3 vConcreteWorldPos;
      ${shader.fragmentShader}
    `.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      // Subtle low-frequency weathering & restrained soil-contact darkening
      float macroVar = 0.90 + 0.14 * sin(vConcreteWorldPos.x * 0.27 + 0.7) * cos(vConcreteWorldPos.z * 0.23 - 1.1);
      float soilContact = mix(0.72, 1.0, smoothstep(0.0, 0.11, vConcreteWorldPos.y));
      diffuseColor.rgb *= macroVar * soilContact;`,
    ).replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      float dampPatch = 0.5 + 0.5 * sin(vConcreteWorldPos.x * 0.19 - vConcreteWorldPos.z * 0.17);
      roughnessFactor = clamp(mix(0.84, 0.98, roughnessFactor) - dampPatch * 0.04, 0.78, 0.98);`,
    );
  };
  mat.customProgramCacheKey = () => `voron-cracked-concrete-v2-${tileMeters}`;
}

function noise(ctx: CanvasRenderingContext2D, size: number, count: number, colors: string[], rMin = 0.4, rMax = 1.6) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.globalAlpha = 0.25 + Math.random() * 0.6;
    const r = rMin + Math.random() * (rMax - rMin);
    ctx.beginPath();
    ctx.ellipse(Math.random() * size, Math.random() * size, r, r * (0.5 + Math.random()), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Texture painters                                                    */
/* ------------------------------------------------------------------ */

const paintForestFloor: Painter = (ctx, s) => {
  ctx.fillStyle = "#24251b";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 900, ["#1a1c13", "#2f3122", "#3a3524", "#201f16"], 1, 5);
  // fallen leaves
  for (let i = 0; i < 240; i++) {
    ctx.save();
    ctx.translate(Math.random() * s, Math.random() * s);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = ["#6b4a26", "#7d5527", "#8a5f2c", "#543a1e", "#63512c"][i % 5];
    ctx.globalAlpha = 0.5 + Math.random() * 0.45;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2 + Math.random() * 2.5, 1 + Math.random() * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // wet pockets
  for (let i = 0; i < 14; i++) {
    const g = ctx.createRadialGradient(
      Math.random() * s, Math.random() * s, 1,
      Math.random() * s, Math.random() * s, 12 + Math.random() * 26,
    );
    g.addColorStop(0, "rgba(20,24,22,0.55)");
    g.addColorStop(1, "rgba(20,24,22,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
};

const paintConcrete: Painter = (ctx, s) => {
  ctx.fillStyle = "#8a8b85";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 700, ["#7a7b75", "#95968f", "#6d6e68", "#a0a099"], 0.5, 2.2);
  // form-board joints
  ctx.strokeStyle = "rgba(70,72,66,0.5)";
  ctx.lineWidth = 1;
  for (let y = 0; y < s; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
  }
  // tie holes
  ctx.fillStyle = "rgba(58,60,54,0.55)";
  for (let y = 21; y < s; y += 42) {
    for (let x = 24; x < s; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // rain streaks
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * s;
    const g = ctx.createLinearGradient(x, 0, x, s);
    g.addColorStop(0, "rgba(60,66,58,0.05)");
    g.addColorStop(1, "rgba(46,52,44,0.32)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 1 + Math.random() * 4, s);
  }
};

const paintBrick: Painter = (ctx, s) => {
  ctx.fillStyle = "#8a7c68";
  ctx.fillRect(0, 0, s, s);
  const bh = 16;
  const bw = 34;
  for (let row = 0; row < s / bh; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col < s / bw + 1; col++) {
      const x = col * bw + off;
      const y = row * bh;
      const shade = 0.82 + Math.random() * 0.34;
      const r = Math.round(126 * shade);
      const g = Math.round(86 * shade);
      const b = Math.round(68 * shade);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 1.2, y + 1.2, bw - 2.4, bh - 2.4);
      if (Math.random() < 0.18) {
        ctx.fillStyle = "rgba(60,54,44,0.35)";
        ctx.fillRect(x + 3, y + 3, bw * 0.5, bh * 0.35);
      }
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * s;
    const g = ctx.createLinearGradient(x, 0, x, s);
    g.addColorStop(0, "rgba(40,40,34,0.02)");
    g.addColorStop(1, "rgba(34,36,30,0.34)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 2 + Math.random() * 7, s);
  }
  // salt / lime bloom at the base
  ctx.fillStyle = "rgba(210,208,192,0.16)";
  ctx.fillRect(0, s * 0.82, s, s * 0.18);
};

const paintRender: Painter = (ctx, s) => {
  ctx.fillStyle = "#9c9078";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 620, ["#8d8269", "#a79b82", "#7c7159", "#b0a488"], 0.7, 3);
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = "rgba(80,74,60,0.28)";
    ctx.lineWidth = 0.7 + Math.random();
    ctx.beginPath();
    let x = Math.random() * s;
    let y = Math.random() * s;
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (Math.random() - 0.5) * 26;
      y += Math.random() * 22;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // damp lower band
  const g = ctx.createLinearGradient(0, s * 0.55, 0, s);
  g.addColorStop(0, "rgba(60,64,52,0)");
  g.addColorStop(1, "rgba(56,62,48,0.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, s * 0.55, s, s * 0.45);
};

const paintSteel: Painter = (ctx, s) => {
  ctx.fillStyle = "#57605a";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 320, ["#4d564f", "#616a62", "#3f4842"], 1, 4);
  // oxide runs from fasteners
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const g = ctx.createLinearGradient(x, y, x + 3, y + 40 + Math.random() * 80);
    g.addColorStop(0, "rgba(120,70,38,0.55)");
    g.addColorStop(1, "rgba(120,70,38,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + Math.random() * 4, 60 + Math.random() * 80);
  }
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? "rgba(96,54,30,0.5)" : "rgba(70,48,32,0.4)";
    ctx.beginPath();
    ctx.ellipse(Math.random() * s, Math.random() * s, 1.5 + Math.random() * 5, 1 + Math.random() * 3, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
};

const paintRust: Painter = (ctx, s) => {
  ctx.fillStyle = "#5b3a24";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 900, ["#6d4527", "#432a1a", "#7d5229", "#382418"], 0.7, 3);
};

const paintAsphalt: Painter = (ctx, s) => {
  ctx.fillStyle = "#34393a";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 1400, ["#2b3031", "#3d4243", "#252b2c", "#464a49"], 0.4, 1.4);
  // cracks and patched repairs
  for (let i = 0; i < 10; i++) {
    ctx.strokeStyle = "rgba(20,24,25,0.75)";
    ctx.lineWidth = 0.8 + Math.random() * 1.6;
    ctx.beginPath();
    let x = Math.random() * s;
    let y = Math.random() * s;
    ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      x += (Math.random() - 0.5) * 30;
      y += (Math.random() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = "rgba(90,96,94,0.12)";
    ctx.fillRect(Math.random() * s, Math.random() * s, 30 + Math.random() * 70, 20 + Math.random() * 50);
  }
};

const paintMoss: Painter = (ctx, s) => {
  ctx.fillStyle = "#3c4a2c";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 800, ["#4a5a34", "#324024", "#5a6a3c", "#28331c"], 0.6, 2.6);
};

const paintTile: Painter = (ctx, s) => {
  ctx.fillStyle = "#7f9184";
  ctx.fillRect(0, 0, s, s);
  const t = 32;
  for (let y = 0; y < s; y += t) {
    for (let x = 0; x < s; x += t) {
      const sh = 0.9 + Math.random() * 0.18;
      ctx.fillStyle = `rgb(${Math.round(124 * sh)},${Math.round(146 * sh)},${Math.round(132 * sh)})`;
      ctx.fillRect(x + 1, y + 1, t - 2, t - 2);
    }
  }
  ctx.fillStyle = "rgba(30,36,32,0.18)";
  for (let i = 0; i < 16; i++) {
    ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 20, 4 + Math.random() * 40);
  }
};

const paintLinoleum: Painter = (ctx, s) => {
  ctx.fillStyle = "#6d6552";
  ctx.fillRect(0, 0, s, s);
  noise(ctx, s, 420, ["#7a725e", "#625a48", "#847c66", "#55503f"], 1, 4);
  ctx.strokeStyle = "rgba(50,46,38,0.35)";
  ctx.lineWidth = 1;
  for (let x = 0; x < s; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, s);
    ctx.stroke();
  }
};

const paintWood: Painter = (ctx, s) => {
  ctx.fillStyle = "#6a5036";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(${50 + Math.random() * 40},${36 + Math.random() * 30},${20 + Math.random() * 20},0.35)`;
    ctx.lineWidth = 0.6 + Math.random() * 2;
    ctx.beginPath();
    const y = Math.random() * s;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(s * 0.3, y + (Math.random() - 0.5) * 6, s * 0.7, y + (Math.random() - 0.5) * 6, s, y);
    ctx.stroke();
  }
  for (let x = 0; x < s; x += 64) {
    ctx.strokeStyle = "rgba(30,24,16,0.55)";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, s);
    ctx.stroke();
  }
};

const paintLeafLitter: Painter = (ctx, s) => {
  ctx.clearRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) {
    ctx.save();
    ctx.translate(Math.random() * s, Math.random() * s);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = ["#7a5426", "#8d642c", "#5c3f1d", "#9a7233", "#6d4a22"][i % 5];
    ctx.globalAlpha = 0.55 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.6 + Math.random() * 2.4, 0.8 + Math.random() * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};

const paintWireScreen: Painter = (ctx, s) => {
  ctx.clearRect(0, 0, s, s);
  // Authentic Soviet diamond chain-link wire mesh (Рабица)
  // 50mm cell size standard, drawn with galvanized zinc core, shadow underlap and specular wire highlights
  const step = 32;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Under-shadow for physical wire depth
  ctx.lineWidth = 5.2;
  ctx.strokeStyle = "rgba(14, 18, 16, 0.85)";
  for (let k = -s; k <= s * 2; k += step) {
    ctx.beginPath();
    ctx.moveTo(k + 1.5, 1.5);
    ctx.lineTo(k + s + 1.5, s + 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(k + 1.5, s + 1.5);
    ctx.lineTo(k + s + 1.5, 1.5);
    ctx.stroke();
  }

  // Galvanized zinc wire core
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = "rgba(182, 196, 188, 0.98)";
  for (let k = -s; k <= s * 2; k += step) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + s, s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(k, s);
    ctx.lineTo(k + s, 0);
    ctx.stroke();
  }

  // Specular wire highlight along crown of strands
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(238, 248, 242, 0.92)";
  for (let k = -s; k <= s * 2; k += step) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + s, s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(k, s);
    ctx.lineTo(k + s, 0);
    ctx.stroke();
  }

  // Knuckle crimp locks at wire intersections
  ctx.fillStyle = "rgba(205, 218, 212, 1.0)";
  for (let y = 0; y <= s; y += step / 2) {
    const xOff = (y / (step / 2)) % 2 === 0 ? 0 : step / 2;
    for (let x = xOff; x <= s; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

/* ------------------------------------------------------------------ */
/* Material set                                                        */
/* ------------------------------------------------------------------ */

export interface VoronMaterials {
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  concreteFloor: THREE.MeshStandardMaterial;
  crackedConcrete: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  render: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  galvanized: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  metalPlate: THREE.MeshStandardMaterial;
  rustyMetal: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  forestFloor: THREE.MeshStandardMaterial;
  leafLitter: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  plaster: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  linoleum: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  canvasCloth: THREE.MeshStandardMaterial;
  machineGreen: THREE.MeshStandardMaterial;
  machineGrey: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  lamp: THREE.MeshStandardMaterial;
  lampWarm: THREE.MeshStandardMaterial;
  bulb: THREE.MeshStandardMaterial;
  beacon: THREE.MeshStandardMaterial;
  wireScreen: THREE.MeshStandardMaterial;
  cableBlack: THREE.MeshStandardMaterial;
  paintRed: THREE.MeshStandardMaterial;
  paintWhite: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
}

const repeat = (tex: THREE.Texture | null, x: number, y: number) => {
  if (!tex) return null;
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(x, y);
  return t;
};

const mapOr = (tex: THREE.Texture | null, rx: number, ry: number) => {
  const t = repeat(tex, rx, ry);
  return t ? { map: t } : {};
};

export function createVoronMaterials(): VoronMaterials {
  const floorTex = canvasTexture("voron-floor", paintForestFloor, 512);
  const concreteTex = canvasTexture("voron-concrete", paintConcrete, 512);
  const brickTex = canvasTexture("voron-brick", paintBrick, 512);
  const renderTex = canvasTexture("voron-render", paintRender, 512);
  const steelTex = canvasTexture("voron-steel", paintSteel, 512);
  const rustTex = canvasTexture("voron-rust", paintRust, 256);
  const asphaltTex = canvasTexture("voron-asphalt", paintAsphalt, 512);
  const mossTex = canvasTexture("voron-moss", paintMoss, 256);
  const tileTex = canvasTexture("voron-tile", paintTile, 256);
  const linoTex = canvasTexture("voron-lino", paintLinoleum, 256);
  const woodTex = canvasTexture("voron-wood", paintWood, 512);
  const litterTex = canvasTexture("voron-litter", paintLeafLitter, 256);
  const wireTex = canvasTexture("voron-wire-diamond", paintWireScreen, 512);
  const wireRep = wireTex ? wireTex.clone() : null;
  if (wireRep) {
    wireRep.wrapS = THREE.RepeatWrapping;
    wireRep.wrapT = THREE.RepeatWrapping;
    wireRep.repeat.set(3.5, 2.7);
    wireRep.needsUpdate = true;
  }

  const metalPlateDiff = loadImageTexture("/textures/voron/metal/metal_plate_02_diff_2k.jpg", true);
  const metalPlateNor = loadImageTexture("/textures/voron/metal/metal_plate_02_nor_gl_2k.jpg", false);
  const metalPlateArm = loadImageTexture("/textures/voron/metal/metal_plate_02_arm_2k.jpg", false);

  const rustyMetalDiff = loadImageTexture("/textures/voron/metal/rusty_metal_04_diff_2k.jpg", true);
  const rustyMetalNor = loadImageTexture("/textures/voron/metal/rusty_metal_04_nor_gl_2k.jpg", false);
  const rustyMetalArm = loadImageTexture("/textures/voron/metal/rusty_metal_04_arm_2k.jpg", false);

  const crackedConcreteDiff = loadImageTexture("/textures/voron/concrete/cracked_concrete_02/cracked_concrete_02_diff_2k.jpg", true);
  const crackedConcreteNor = loadImageTexture("/textures/voron/concrete/cracked_concrete_02/cracked_concrete_02_nor_gl_2k.jpg", false);
  const crackedConcreteArm = loadImageTexture("/textures/voron/concrete/cracked_concrete_02/cracked_concrete_02_arm_2k.jpg", false);

  const crackedConcrete = new THREE.MeshStandardMaterial({
    color: "#c6c6be",
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.16,
    ...(crackedConcreteDiff ? { map: crackedConcreteDiff } : {}),
    ...(crackedConcreteNor ? { normalMap: crackedConcreteNor, normalScale: new THREE.Vector2(0.72, 0.72) } : {}),
    ...(crackedConcreteArm
      ? {
          roughnessMap: crackedConcreteArm,
          metalnessMap: crackedConcreteArm,
          aoMap: crackedConcreteArm,
          aoMapIntensity: 0.85,
        }
      : { roughness: 0.92, metalness: 0.0 }),
    name: "voron-cracked-concrete-02",
  });
  applyWorldConcreteShader(crackedConcrete, 2.2);

  const metalPlate = new THREE.MeshStandardMaterial({
    color: "#d4dad6",
    roughness: 1.0,
    metalness: 1.0,
    ...(metalPlateDiff ? { map: metalPlateDiff } : {}),
    ...(metalPlateNor ? { normalMap: metalPlateNor, normalScale: new THREE.Vector2(0.9, 0.9) } : {}),
    ...(metalPlateArm
      ? {
          roughnessMap: metalPlateArm,
          metalnessMap: metalPlateArm,
          aoMap: metalPlateArm,
          aoMapIntensity: 0.85,
        }
      : { roughness: 0.52, metalness: 0.78 }),
    name: "voron-metal-plate-02",
  });
  applyWorldMetalUV(metalPlate, 1.5, "plate02");

  const rustyMetal = new THREE.MeshStandardMaterial({
    color: "#cfc8c0",
    roughness: 1.0,
    metalness: 1.0,
    ...(rustyMetalDiff ? { map: rustyMetalDiff } : {}),
    ...(rustyMetalNor ? { normalMap: rustyMetalNor, normalScale: new THREE.Vector2(1.0, 1.0) } : {}),
    ...(rustyMetalArm
      ? {
          roughnessMap: rustyMetalArm,
          metalnessMap: rustyMetalArm,
          aoMap: rustyMetalArm,
          aoMapIntensity: 0.9,
        }
      : { roughness: 0.86, metalness: 0.32 }),
    name: "voron-rusty-metal-04",
  });
  applyWorldMetalUV(rustyMetal, 1.4, "rusty04");

  const materials: VoronMaterials = {
    concrete: new THREE.MeshStandardMaterial({
      color: "#b9bab2",
      roughness: 0.93,
      metalness: 0.03,
      ...mapOr(concreteTex, 2, 2),
      name: "voron-reinforced-concrete",
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      color: "#6e726d",
      roughness: 0.95,
      metalness: 0.04,
      ...mapOr(concreteTex, 3, 3),
      name: "voron-concrete-stained",
    }),
    concreteFloor: new THREE.MeshStandardMaterial({
      color: "#9a9b93",
      roughness: 0.86,
      metalness: 0.05,
      ...mapOr(concreteTex, 5, 5),
      name: "voron-concrete-floor",
    }),
    crackedConcrete,
    brick: new THREE.MeshStandardMaterial({
      color: "#b7a894",
      roughness: 0.94,
      metalness: 0.02,
      ...mapOr(brickTex, 3, 3),
      name: "voron-soviet-brick",
    }),
    render: new THREE.MeshStandardMaterial({
      color: "#b3a88e",
      roughness: 0.92,
      metalness: 0.02,
      ...mapOr(renderTex, 3, 3),
      name: "voron-rendered-facade",
    }),
    steel: new THREE.MeshStandardMaterial({
      color: "#7d867e",
      roughness: 0.68,
      metalness: 0.52,
      ...mapOr(steelTex, 4, 4),
      name: "voron-painted-structural-steel",
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: "#525a54",
      roughness: 0.72,
      metalness: 0.55,
      ...mapOr(steelTex, 5, 5),
      name: "voron-dark-structural-steel",
    }),
    galvanized: new THREE.MeshStandardMaterial({
      color: "#9aa2a2",
      roughness: 0.48,
      metalness: 0.78,
      ...mapOr(steelTex, 6, 6),
      name: "voron-galvanised-sheet",
    }),
    rust: new THREE.MeshStandardMaterial({
      color: "#8a6440",
      roughness: 0.91,
      metalness: 0.22,
      ...mapOr(rustTex, 3, 3),
      name: "voron-oxidised-iron",
    }),
    metalPlate,
    rustyMetal,
    roof: new THREE.MeshStandardMaterial({
      color: "#54554f",
      roughness: 0.82,
      metalness: 0.28,
      ...mapOr(asphaltTex, 3, 3),
      name: "voron-bituminous-roofing",
    }),
    asphalt: new THREE.MeshStandardMaterial({
      color: "#7c807e",
      roughness: 0.78,
      metalness: 0.09,
      ...mapOr(asphaltTex, 8, 8),
      name: "voron-wet-asphalt",
    }),
    gravel: new THREE.MeshStandardMaterial({
      color: "#7a776a",
      roughness: 0.96,
      metalness: 0.04,
      ...mapOr(asphaltTex, 10, 10),
      name: "voron-gravel-hardstanding",
    }),
    forestFloor: new THREE.MeshStandardMaterial({
      color: "#8b8874",
      roughness: 0.97,
      metalness: 0.02,
      ...mapOr(floorTex, 48, 48),
      name: "voron-forest-soil",
    }),
    leafLitter: new THREE.MeshStandardMaterial({
      color: "#b09a74",
      roughness: 0.95,
      metalness: 0.01,
      transparent: true,
      depthWrite: false,
      ...mapOr(litterTex, 16, 16),
      name: "voron-fallen-leaves",
    }),
    moss: new THREE.MeshStandardMaterial({
      color: "#7f9160",
      roughness: 0.98,
      metalness: 0.01,
      ...mapOr(mossTex, 6, 6),
      name: "voron-moss",
    }),
    timber: new THREE.MeshStandardMaterial({
      color: "#9a7a52",
      roughness: 0.87,
      metalness: 0.02,
      ...mapOr(woodTex, 2, 2),
      name: "voron-weathered-timber",
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: "#a9b8b8",
      roughness: 0.24,
      metalness: 0.05,
      transparent: true,
      opacity: 0.35,
      transmission: 0.5,
      ior: 1.5,
      name: "voron-dirty-glazing",
    }),
    plaster: new THREE.MeshStandardMaterial({
      color: "#b4b49e",
      roughness: 0.9,
      metalness: 0.02,
      ...mapOr(renderTex, 3, 2),
      name: "voron-interior-plaster",
    }),
    tile: new THREE.MeshStandardMaterial({
      color: "#a8b8ab",
      roughness: 0.42,
      metalness: 0.10,
      ...mapOr(tileTex, 3, 2),
      name: "voron-glazed-wall-tile",
    }),
    linoleum: new THREE.MeshStandardMaterial({
      color: "#9b8f74",
      roughness: 0.66,
      metalness: 0.05,
      ...mapOr(linoTex, 4, 4),
      name: "voron-historic-linoleum",
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: "#26262a",
      roughness: 0.88,
      metalness: 0.03,
      name: "voron-industrial-rubber",
    }),
    canvasCloth: new THREE.MeshStandardMaterial({
      color: "#5a5c46",
      roughness: 0.96,
      metalness: 0.0,
      name: "voron-canvas-tarpaulin",
    }),
    machineGreen: new THREE.MeshStandardMaterial({
      color: "#435244",
      roughness: 0.62,
      metalness: 0.42,
      name: "voron-machinery-green",
    }),
    machineGrey: new THREE.MeshStandardMaterial({
      color: "#6a6d68",
      roughness: 0.55,
      metalness: 0.48,
      name: "voron-instrument-grey",
    }),
    copper: new THREE.MeshStandardMaterial({
      color: "#8a5a36",
      roughness: 0.42,
      metalness: 0.8,
      name: "voron-copper-busbar",
    }),
    lamp: new THREE.MeshStandardMaterial({
      color: "#2c2e2a",
      roughness: 0.6,
      metalness: 0.55,
      name: "voron-lamp-housing",
    }),
    lampWarm: new THREE.MeshStandardMaterial({
      color: "#ffd9a0",
      emissive: "#ffb85c",
      // Lamps are switched off: the diffuser keeps its glass tone but emits no light.
      emissiveIntensity: 0,
      roughness: 0.4,
      name: "voron-lamp-diffuser",
    }),
    bulb: new THREE.MeshStandardMaterial({
      color: "#fff3d6",
      emissive: "#ffd18a",
      emissiveIntensity: 0,
      roughness: 0.2,
      name: "voron-bulb",
    }),
    beacon: new THREE.MeshStandardMaterial({
      color: "#ff2000",
      emissive: "#ff1800",
      emissiveIntensity: 0,
      roughness: 0.25,
      name: "voron-aviation-beacon",
    }),
    wireScreen: new THREE.MeshStandardMaterial({
      color: "#ccd8d0",
      roughness: 0.32,
      metalness: 0.75,
      transparent: true,
      alphaTest: 0.32,
      depthWrite: true,
      side: THREE.DoubleSide,
      map: wireRep,
      alphaMap: wireRep,
      name: "voron-reflector-wire-screen",
    }),
    cableBlack: new THREE.MeshStandardMaterial({
      color: "#1c1e1d",
      roughness: 0.85,
      metalness: 0.08,
      name: "voron-cable-sheath",
    }),
    paintRed: new THREE.MeshStandardMaterial({
      color: "#7d2f22",
      roughness: 0.72,
      metalness: 0.15,
      name: "voron-red-lead-primer",
    }),
    paintWhite: new THREE.MeshStandardMaterial({
      color: "#c9c8bc",
      roughness: 0.74,
      metalness: 0.08,
      name: "voron-whitewash",
    }),
    paper: new THREE.MeshStandardMaterial({
      color: "#c8c1a8",
      roughness: 0.94,
      metalness: 0.0,
      name: "voron-document-paper",
    }),
  };

  // Ground contact for every exterior surface that meets the forest floor or a
  // concrete apron. This is the shared treatment extracted from Borovsko's
  // bridge deposit shader: a noise-broken damp band at the base plus shallow
  // staining above it. Interiors, glazing and painted markings are excluded.
  const exterior: [keyof VoronMaterials, string][] = [
    ["concrete", "concrete"],
    ["concreteDark", "concrete-dark"],
    ["concreteFloor", "concrete-floor"],
    ["brick", "brick"],
    ["render", "render"],
    ["gravel", "gravel"],
    ["steel", "steel"],
    ["steelDark", "steel-dark"],
    ["galvanized", "galvanized"],
    ["rust", "rust"],
    ["metalPlate", "metal-plate"],
    ["rustyMetal", "rusty-metal"],
    ["timber", "timber"],
  ];
  for (const [key, tag] of exterior) {
    applyGroundContact(materials[key], {
      groundY: 0,
      reach: key === "gravel" ? 0.55 : 1.15,
      strength: key === "gravel" ? 0.3 : 0.36,
      tint: key === "gravel" ? [0.68, 0.65, 0.57] : [0.6, 0.57, 0.5],
      streaks: key === "brick" || key === "render" || key === "concrete" ? 0.45 : 0.25,
      key: tag,
    });
  }

  return materials;
}
