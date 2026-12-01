// Génère logo-madaria/ : variantes de couleurs du logo Boucle (SVG + PNG + aperçu)
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
const SRC = 'public/assets/logo-boucle', OUT = 'logo-madaria';
const C = { nuit:'#0D0820', violet:'#7B3CFF', lilas:'#A98BFF', rose:'#FF6FD8', brume:'#F3EEFF', blanc:'#FFFFFF', noir:'#000000' };
// [nom, trait du m, point, texte, fond (null = transparent), description]
const V = [
  ['01-principal', C.nuit, C.rose, C.nuit, null, 'Officiel, sur fond clair'],
  ['02-principal-fond-sombre', C.lilas, C.rose, C.blanc, null, 'Officiel, sur fond sombre'],
  ['03-violet', C.violet, C.rose, C.nuit, null, 'Variante violette, fond clair'],
  ['04-fond-nuit', C.lilas, C.rose, C.blanc, C.nuit, 'Bloc avec fond nuit'],
  ['05-fond-violet', C.blanc, C.rose, C.blanc, C.violet, 'Bloc avec fond violet'],
  ['06-fond-brume', C.violet, C.rose, C.nuit, C.brume, 'Bloc avec fond brume'],
  ['07-fond-rose', C.nuit, C.blanc, C.nuit, C.rose, 'Bloc avec fond rose'],
  ['08-mono-nuit', C.nuit, C.nuit, C.nuit, null, 'Une couleur : nuit'],
  ['09-mono-violet', C.violet, C.violet, C.violet, null, 'Une couleur : violet'],
  ['10-mono-noir', C.noir, C.noir, C.noir, null, 'Noir pur (impression, tampon)'],
  ['11-mono-blanc', C.blanc, C.blanc, C.blanc, null, 'Blanc pur, sur photo ou fond foncé'],
  ['12-noir-point-rose-fond-blanc', C.noir, C.rose, C.noir, C.blanc, 'Noir + point rose, bloc fond blanc'],
  ['13-blanc-point-rose-fond-noir', C.blanc, C.rose, C.blanc, C.noir, 'Blanc + point rose, bloc fond noir'],
];
const FORMES = { horizontal:'madaria-logo.svg', empile:'madaria-logo-empile.svg', symbole:'madaria-symbole.svg' };
fs.rmSync(OUT, { recursive:true, force:true }); fs.mkdirSync(OUT);
const recolor = (svg, [, m, p, t, bg]) => {
  let s = svg.replace(/stroke="#[0-9A-Fa-f]{6}"/, `stroke="${m}"`)
             .replace(/<circle([^>]*)fill="#[0-9A-Fa-f]{6}"/, `<circle$1fill="${p}"`)
             .replace(/(<path(?![^>]*stroke)[^>]*)fill="#[0-9A-Fa-f]{6}"/, `$1fill="${t}"`);
  if (bg) { const [x,y,w,h] = s.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const pad = Math.max(w,h)*0.12, vb = [x-pad, y-pad, w+2*pad, h+2*pad];
    s = s.replace(/viewBox="[^"]+"/, `viewBox="${vb.join(' ')}"`)
         .replace(/(<title>[^<]*<\/title>)/, `$1<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" rx="${Math.min(vb[2],vb[3])*0.08}" fill="${bg}"/>`); }
  return s;
};
const cartes = [];
for (const v of V) {
  fs.mkdirSync(path.join(OUT, v[0]));
  for (const [forme, f] of Object.entries(FORMES)) {
    const svg = recolor(fs.readFileSync(path.join(SRC, f), 'utf8'), v);
    const base = path.join(OUT, v[0], `madaria-${forme}`);
    fs.writeFileSync(base + '.svg', svg);
    await sharp(Buffer.from(svg), { density: 600 }).resize({ width: forme === 'symbole' ? 1024 : 2000 }).png().toFile(base + '.png');
  }
  cartes.push(v);
}
const apercuFond = v => v[4] ? '#E9E6EF' : ([C.blanc, C.lilas].includes(v[1]) ? C.nuit : '#FFFFFF');
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Logo Madaria – variantes</title>
<style>body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#F6F4F9;color:#0D0820;padding:24px}h1{margin:0 0 4px}p.s{margin:0 0 24px;color:#5b5670}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}.c{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px #0001}
.z{display:flex;align-items:center;justify-content:center;gap:18px;padding:22px;min-height:120px}.z img{max-height:70px;max-width:60%}.z img.s{max-height:56px}
.i{padding:10px 14px;border-top:1px solid #eee}.i b{display:block}.i span{color:#5b5670;font-size:13px}.k{display:flex;gap:6px;margin-top:6px}.k i{width:16px;height:16px;border-radius:50%;border:1px solid #0002}
.e{padding:0 14px 14px}.e img{max-height:90px}</style></head><body>
<h1>Logo Madaria — variantes de couleurs</h1><p class="s">Chaque dossier contient : horizontal, empilé, symbole, en SVG (vectoriel) et PNG (transparent ou avec fond).</p><div class="g">
${cartes.map(v=>`<div class="c"><div class="z" style="background:${apercuFond(v)}"><img src="${v[0]}/madaria-horizontal.svg"><img class="s" src="${v[0]}/madaria-symbole.svg"></div>
<div class="z" style="background:${apercuFond(v)};padding-top:0"><img src="${v[0]}/madaria-empile.svg" style="max-height:110px"></div>
<div class="i"><b>${v[0]}</b><span>${v[5]}</span><div class="k">${[v[1],v[2],v[3],v[4]].filter(Boolean).map(c=>`<i style="background:${c}" title="${c}"></i>`).join('')}</div></div></div>`).join('\n')}
</div></body></html>`;
fs.writeFileSync(path.join(OUT, 'apercu.html'), html);
fs.writeFileSync(path.join(OUT, 'LISEZMOI.txt'), `Logo Madaria « Boucle » — variantes de couleurs\nOuvrir apercu.html pour tout voir.\n\nCouleurs : nuit #0D0820, violet #7B3CFF, lilas #A98BFF, rose #FF6FD8 (point seulement), brume #F3EEFF.\nSVG = pour le web et l'impression. PNG = pour réseaux sociaux, documents, Canva.\n\nRégénérer : node scripts/logo-variantes.mjs\n`);
console.log('ok', cartes.length, 'variantes');
