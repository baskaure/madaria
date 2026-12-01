// Régénère les icônes PNG/ICO depuis public/assets/logo-boucle/favicon.svg
// Usage : node scripts/icones-logo.mjs
import sharp from 'sharp';
import fs from 'node:fs';
const src = fs.readFileSync('public/assets/logo-boucle/favicon.svg');
const png = (n) => sharp(src, { density: 600 }).resize(n, n).png().toBuffer();
for (const [f, n] of [['favicon-48.png', 48], ['favicon-96.png', 96], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]])
  fs.writeFileSync(`public/${f}`, await png(n));
// ICO contenant des PNG 16, 32, 48 (format valide depuis Windows Vista)
const tailles = [16, 32, 48], imgs = await Promise.all(tailles.map(png));
const tete = Buffer.alloc(6 + 16 * imgs.length); tete.writeUInt16LE(1, 2); tete.writeUInt16LE(imgs.length, 4);
let off = tete.length;
imgs.forEach((b, i) => { const o = 6 + 16 * i, n = tailles[i];
  tete.writeUInt8(n, o); tete.writeUInt8(n, o + 1); tete.writeUInt16LE(1, o + 4); tete.writeUInt16LE(32, o + 6);
  tete.writeUInt32LE(b.length, o + 8); tete.writeUInt32LE(off, o + 12); off += b.length; });
fs.writeFileSync('public/favicon.ico', Buffer.concat([tete, ...imgs]));
console.log('icônes régénérées');
