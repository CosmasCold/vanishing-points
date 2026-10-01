const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const WIDTH = 1024;
const HEIGHT = 1024;
const CELL = 32;      // 32px per waffle hole cell
const HOLE = 18;      // 18px square perforation hole
const RIM = 3;        // 3px beveled rim

async function generateGratingTextures() {
  const diffBuffer = Buffer.alloc(WIDTH * HEIGHT * 4);
  const bumpBuffer = Buffer.alloc(WIDTH * HEIGHT * 4);

  for (let y = 0; y < HEIGHT; y++) {
    const cy = y % CELL;
    const isHoleY = cy >= (CELL - HOLE) / 2 && cy < (CELL + HOLE) / 2;
    const isRimY = cy >= (CELL - HOLE) / 2 - RIM && cy < (CELL + HOLE) / 2 + RIM;

    for (let x = 0; x < WIDTH; x++) {
      const cx = x % CELL;
      const isHoleX = cx >= (CELL - HOLE) / 2 && cx < (CELL + HOLE) / 2;
      const isRimX = cx >= (CELL - HOLE) / 2 - RIM && cx < (CELL + HOLE) / 2 + RIM;

      const idx = (y * WIDTH + x) * 4;

      // Check if we are on a main plate seam (every 256px)
      const isPlateSeam = (x % 256 === 0 || y % 256 === 0);

      // Check for rivets along plate seams
      const rivetSpacing = 64;
      let isRivet = false;
      let rivetDist = 999;
      if (x % 256 === 16 || x % 256 === 240) {
        const ry = y % rivetSpacing - rivetSpacing / 2;
        rivetDist = Math.hypot(0, ry);
        if (rivetDist < 6) isRivet = true;
      }

      if (isPlateSeam) {
        // Deep groove between cast-iron plates
        diffBuffer[idx + 0] = 22; // R
        diffBuffer[idx + 1] = 18; // G
        diffBuffer[idx + 2] = 16; // B
        diffBuffer[idx + 3] = 255;

        bumpBuffer[idx + 0] = 40;
        bumpBuffer[idx + 1] = 40;
        bumpBuffer[idx + 2] = 40;
        bumpBuffer[idx + 3] = 255;
      } else if (isRivet) {
        // Raised rounded rivet head
        const factor = Math.max(0, 1 - rivetDist / 6);
        diffBuffer[idx + 0] = Math.round(75 + factor * 40);
        diffBuffer[idx + 1] = Math.round(65 + factor * 35);
        diffBuffer[idx + 2] = Math.round(55 + factor * 30);
        diffBuffer[idx + 3] = 255;

        const b = Math.round(180 + factor * 75);
        bumpBuffer[idx + 0] = b;
        bumpBuffer[idx + 1] = b;
        bumpBuffer[idx + 2] = b;
        bumpBuffer[idx + 3] = 255;
      } else if (isHoleX && isHoleY) {
        // Recessed perforation hole (dark hollow)
        const holeNoise = (Math.random() - 0.5) * 6;
        diffBuffer[idx + 0] = Math.max(10, Math.round(18 + holeNoise));
        diffBuffer[idx + 1] = Math.max(8, Math.round(15 + holeNoise));
        diffBuffer[idx + 2] = Math.max(6, Math.round(13 + holeNoise));
        diffBuffer[idx + 3] = 255;

        bumpBuffer[idx + 0] = 0;
        bumpBuffer[idx + 1] = 0;
        bumpBuffer[idx + 2] = 0;
        bumpBuffer[idx + 3] = 255;
      } else if (isRimX && isRimY) {
        // Beveled metallic rim around each hole
        const isTopLeft = (cx < CELL / 2 || cy < CELL / 2);
        const rimR = isTopLeft ? 120 : 70;
        const rimG = isTopLeft ? 108 : 62;
        const rimB = isTopLeft ? 95 : 54;
        diffBuffer[idx + 0] = rimR;
        diffBuffer[idx + 1] = rimG;
        diffBuffer[idx + 2] = rimB;
        diffBuffer[idx + 3] = 255;

        const b = isTopLeft ? 210 : 150;
        bumpBuffer[idx + 0] = b;
        bumpBuffer[idx + 1] = b;
        bumpBuffer[idx + 2] = b;
        bumpBuffer[idx + 3] = 255;
      } else {
        // Top cast iron walking surface
        const grain = (Math.random() - 0.5) * 12;
        diffBuffer[idx + 0] = Math.round(62 + grain);
        diffBuffer[idx + 1] = Math.round(54 + grain);
        diffBuffer[idx + 2] = Math.round(48 + grain);
        diffBuffer[idx + 3] = 255;

        const b = Math.round(240 + (Math.random() - 0.5) * 15);
        bumpBuffer[idx + 0] = b;
        bumpBuffer[idx + 1] = b;
        bumpBuffer[idx + 2] = b;
        bumpBuffer[idx + 3] = 255;
      }
    }
  }

  const outDir = path.join(__dirname, '..', 'public', 'textures', 'lighthouse');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  await sharp(diffBuffer, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } })
    .png()
    .toFile(path.join(outDir, 'cast_iron_grating_diff.png'));

  await sharp(bumpBuffer, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } })
    .png()
    .toFile(path.join(outDir, 'cast_iron_grating_bump.png'));

  console.log('Successfully generated cast_iron_grating_diff.png and bump.png!');
}

generateGratingTextures();

