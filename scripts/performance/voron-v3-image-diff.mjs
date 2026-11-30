import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.join("docs", "case14", "v3-vegetation");
const views = ["checkpoint", "roadside-forest", "dense-forest", "radar-distance",
  "beneath-radar", "between-arrays", "technical-compound", "building-entrance",
  "receiver-interior", "underground"];
const results = [];
for (const view of views) {
  const before = await sharp(path.join(root, "v2-legacy", `${view}.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const after = await sharp(path.join(root, "v2-tight", `${view}.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = before.info;
  if (width !== after.info.width || height !== after.info.height || channels !== after.info.channels) {
    throw new Error(`${view}: image dimensions differ`);
  }
  const diff = Buffer.alloc(width * height * 3);
  let sum = 0, changed = 0, pixels = 0;
  for (let y = 110; y < height - 110; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * channels;
      const delta = (Math.abs(before.data[offset] - after.data[offset])
        + Math.abs(before.data[offset + 1] - after.data[offset + 1])
        + Math.abs(before.data[offset + 2] - after.data[offset + 2])) / 3;
      sum += delta;
      if (delta > 24) changed++;
      pixels++;
      const heat = Math.min(255, delta * 4);
      diff[offset] = heat;
      diff[offset + 1] = Math.round(heat * 0.18);
      diff[offset + 2] = 0;
    }
  }
  await sharp(diff, { raw: { width, height, channels: 3 } })
    .png().toFile(path.join(root, `diff-${view}.png`));
  results.push({ view, meanAbsoluteRgbDifference: +(sum / pixels).toFixed(3),
    fractionAbove24: +(changed / pixels).toFixed(5) });
}
await fs.writeFile(path.join(root, "image-diff.json"), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
