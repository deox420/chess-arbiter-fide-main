// One-off favicon generator. Reads ../public/brand/logo-circle.png and writes
// 16/32/48/180/192/512 PNGs into ../public/brand/favicons/.
// Run from the server/ folder:   node scripts/generate-favicons.js
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(__dirname, '..', '..', 'public', 'brand', 'logo-circle.png');
const OUT = path.resolve(__dirname, '..', '..', 'public', 'brand', 'favicons');

fs.mkdirSync(OUT, { recursive: true });

const SIZES = [16, 32, 48, 180, 192, 512];

for (const size of SIZES) {
  const file = path.join(OUT, `favicon-${size}.png`);
  await sharp(SRC).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(file);
  console.log('wrote', file);
}

// Also drop favicon.ico (32x32 single-image ico)
await sharp(SRC).resize(32, 32).toFile(path.join(OUT, 'favicon.ico'));
console.log('wrote favicon.ico');
