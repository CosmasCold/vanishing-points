import sharp from "sharp";
import fs from "fs";

const svg = `
<svg width="1200" height="700" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#2d3744" />
      <stop offset="45%" stop-color="#475569" />
      <stop offset="85%" stop-color="#7e8c9b" />
      <stop offset="100%" stop-color="#9aa6b2" />
    </linearGradient>
    <linearGradient id="groundGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e221d" />
      <stop offset="100%" stop-color="#121511" />
    </linearGradient>
    <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffbb44" stop-opacity="0.9" />
      <stop offset="35%" stop-color="#ff9922" stop-opacity="0.35" />
      <stop offset="100%" stop-color="#ff8800" stop-opacity="0.0" />
    </radialGradient>
  </defs>

  <!-- Sky -->
  <rect width="1200" height="700" fill="url(#skyGrad)" />

  <!-- Distant Brandenburg Pine Forest Silhouettes -->
  <path d="M 0 460 
           L 40 430 L 70 450 L 110 420 L 150 445 L 200 415 L 250 440
           L 300 410 L 350 435 L 400 405 L 450 430 L 520 400 L 590 425
           L 660 395 L 720 420 L 780 400 L 850 430 L 920 405 L 980 430
           L 1050 410 L 1120 435 L 1200 420 L 1200 700 L 0 700 Z" 
        fill="#1a2128" opacity="0.6" />

  <!-- Main Sanatorium Monumental Silhouette -->
  <!-- Central Pavilion -->
  <rect x="420" y="320" width="360" height="220" fill="#2c2824" />
  <!-- Hipped Clay Roof -->
  <polygon points="380,320 600,200 820,320" fill="#4a261f" />
  <!-- Clock Gable & Spirelet -->
  <rect x="575" y="180" width="50" height="50" fill="#5c2e26" />
  <polygon points="575,180 600,120 625,180" fill="#366352" />
  <line x1="600" y1="120" x2="600" y2="95" stroke="#1c1c1c" stroke-width="3" />

  <!-- West Patient Wing -->
  <rect x="180" y="360" width="240" height="180" fill="#262320" />
  <polygon points="160,360 300,280 420,360" fill="#3d1f19" />
  <!-- Liegehalle Balcony -->
  <rect x="200" y="420" width="180" height="15" fill="#42352b" />

  <!-- East Surgical Wing -->
  <rect x="780" y="360" width="240" height="180" fill="#262320" />
  <polygon points="780,360 900,280 1040,360" fill="#3d1f19" />

  <!-- Powerhouse Chimney Silhouette (Left Background) -->
  <polygon points="135,460 142,160 158,160 165,460" fill="#201a18" />

  <!-- Forest Ground & Carriage Avenue -->
  <rect x="0" y="540" width="1200" height="160" fill="url(#groundGrad)" />
  <polygon points="480,700 720,700 640,540 560,540" fill="#3a3731" />

  <!-- Foreground Scots Pine (Right) -->
  <rect x="1080" y="240" width="22" height="340" fill="#2e1f18" />
  <ellipse cx="1090" cy="220" rx="90" ry="65" fill="#1b2a22" />
  <ellipse cx="1090" cy="160" rx="75" ry="55" fill="#1e3027" />

  <!-- Victorian Return Lamp Glow (Foreground Left) -->
  <circle cx="280" cy="560" r="140" fill="url(#lampGlow)" />
  <rect x="277" y="520" width="6" height="85" fill="#1c1c1c" />
  <polygon points="271,520 289,520 286,495 274,495" fill="#ffcc44" />
  <polygon points="270,495 290,495 280,480" fill="#2a453b" />

  <!-- Institutional Typography & Frame -->
  <rect x="30" y="30" width="1140" height="640" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.3" />
  <rect x="36" y="36" width="1128" height="628" fill="none" stroke="#4ade80" stroke-width="0.8" opacity="0.5" />

  <text x="70" y="90" font-family="monospace" font-size="14" font-weight="bold" fill="#4ade80" letter-spacing="4">
    CASE 02 · ARCHIVAL RECONNAISSANCE DOSSIER
  </text>
  <text x="70" y="135" font-family="Georgia, serif" font-size="36" fill="#f8fafc" letter-spacing="2">
    FALKENRUH SANATORIUM
  </text>
  <text x="70" y="168" font-family="monospace" font-size="14" fill="#94a3b8" letter-spacing="2">
    THE QUIET WARD · BRANDENBURG FOREST, GERMANY
  </text>

  <text x="70" y="620" font-family="monospace" font-size="12" fill="#cbd5e1" letter-spacing="1.5">
    LUNGENHEILSTÄTTE &amp; HYDROTHERAPIE · 1905 ARCHITECTURAL MONOGRAPH
  </text>
  <text x="1130" y="620" font-family="monospace" font-size="12" fill="#4ade80" text-anchor="end" letter-spacing="2">
    STATUS: VACATED / HISTORIC RECORD SEALED
  </text>
</svg>
`;

async function main() {
  await sharp(Buffer.from(svg))
    .png()
    .toFile("public/images/falkenruh-field-atlas.png");
  console.log("falkenruh-field-atlas.png created successfully!");
}

main().catch(console.error);
