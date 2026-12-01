// Bloque le build si une règle CSS mélange background-clip:text et background-blend-mode :
// dans Chrome/Brave le texte disparaît au repaint (bug du 20 nov. 2026 sur /automatisations).
import fs from 'node:fs';
import path from 'node:path';
const fichiers = [];
const parcourir = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) parcourir(p); else if (/\.(astro|css)$/.test(e.name)) fichiers.push(p);
});
parcourir('src');
let ko = 0;
for (const f of fichiers) {
  const css = fs.readFileSync(f, 'utf8');
  for (const regle of css.match(/[^{}]*\{[^{}]*\}/g) || []) {
    if (/background-clip:\s*text/.test(regle) && /background-blend-mode/.test(regle)) {
      ko++; console.error(`✗ ${f} : background-clip:text + background-blend-mode → ${regle.trim().slice(0, 80)}`);
    }
  }
}
if (ko) process.exit(1);
console.log('✓ css : pas de texte en dégradé fragile');
