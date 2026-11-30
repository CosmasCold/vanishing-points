const fs = require('fs');
const content = fs.readFileSync('components/archive/corridor/ArchiveRecordsRoom.tsx', 'utf8');
const regex = /['"](\/[^'"]+\.(?:jpg|png|webp|glb|gltf))['"]/g;
let match;
const paths = new Set();
while ((match = regex.exec(content)) !== null) {
  paths.add(match[1]);
}
for (const p of paths) {
  const local = 'public' + p;
  const exists = fs.existsSync(local);
  console.log(exists ? 'OK' : 'MISSING:', p);
}
