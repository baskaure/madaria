// Vérifie qu'aucun SVG du logo n'est rogné : le bord de l'image rendue doit être transparent.
// (Bug du 20 nov. 2026 : viewBox trop court, le haut du logo était coupé en <img>.)
import sharp from 'sharp';
import fs from 'node:fs';
const dir = 'public/assets/logo-boucle';
let ko = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.svg') && f !== 'favicon.svg')) {
  const { data, info } = await sharp(`${dir}/${f}`, { density: 300 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, a = (x, y) => data[(y * w + x) * 4 + 3];
  let bord = 0;
  for (let x = 0; x < w; x++) bord = Math.max(bord, a(x, 0), a(x, h - 1));
  for (let y = 0; y < h; y++) bord = Math.max(bord, a(0, y), a(w - 1, y));
  if (bord > 8) { ko++; console.error(`✗ ${f} : dessin coupé au bord`); }
}
if (ko) process.exit(1);
console.log('✓ logos : aucun bord coupé');
