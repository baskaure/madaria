// Génère les SVG du logo « Boucle » dans public/assets/logo-boucle/.
// Usage : npm i --no-save opentype.js@1.3.4 puis node scripts/logo-boucle.cjs . <Manrope-ExtraBold.ttf> public/assets/logo-boucle && node scripts/verifier-logos.mjs
const ot=require(process.argv[2]+'/node_modules/opentype.js'),fs=require('fs');
const font=ot.loadSync(process.argv[3]), out=process.argv[4]; fs.mkdirSync(out,{recursive:true});
const C={nuit:'#0D0820',violet:'#7B3CFF',lilas:'#A98BFF',rose:'#FF6FD8',blanc:'#FFFFFF'};
const M='M16 84 V46 a17 17 0 0 1 34 0 V84 M50 46 a17 17 0 0 1 34 0 V60';
const sym=(a,b,extra='')=>`<path d="${M}" fill="none" stroke="${a}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"${extra}/><circle cx="84" cy="81" r="7.5" fill="${b}"/>`;
// mot vectorisé, taille 100, interlettrage -0.035em
function word(size){let x=0,d='';const sc=size/font.unitsPerEm;
 for(const ch of 'madaria'){const g=font.charToGlyph(ch);d+=g.getPath(x,0,size).toPathData(2);x+=g.advanceWidth*sc-0.035*size}
 return {d,w:x+0.035*size}}
const W=word(100), bb=new ot.Path(); // bornes réelles
const p=font.getPath('madaria',0,0,100); const B=p.getBoundingBox();
const svg=(vb,body,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="madaria"><title>${title||'madaria'}</title>${body}</svg>\n`;
// symbole seul : contenu 9.5..91.5 x 22.5..90.5
const VBS='8 21 85 71';
const w=(f,s)=>fs.writeFileSync(out+'/'+f,s);
w('madaria-symbole.svg',svg(VBS,sym(C.nuit,C.rose)));
w('madaria-symbole-fond-sombre.svg',svg(VBS,sym(C.lilas,C.rose)));
w('madaria-symbole-blanc.svg',svg(VBS,sym(C.blanc,C.blanc)));
// horizontal : symbole à l'échelle k, bas posé sur la ligne de base (y=0)
const k=1.08, gap=30, sx=-9.5*k, sy=-90.5*k, tx=82*k+gap, top=Math.min(-68*k,B.y1)-2, total=tx+W.w+2;
const lock=(a,b,t)=>`<g transform="translate(${sx.toFixed(2)} ${sy.toFixed(2)}) scale(${k})">${sym(a,b)}</g><path d="${W.d}" fill="${t}" transform="translate(${tx.toFixed(2)} 0)"/>`;
const VBH=`-2 ${top.toFixed(1)} ${(total+2).toFixed(1)} ${(-top+Math.max(4,B.y2+2)).toFixed(1)}`;
w('madaria-logo.svg',svg(VBH,lock(C.nuit,C.rose,C.nuit)));
w('madaria-logo-fond-sombre.svg',svg(VBH,lock(C.lilas,C.rose,C.blanc)));
w('madaria-logo-blanc.svg',svg(VBH,lock(C.blanc,C.blanc,C.blanc)));
w('madaria-logo-nuit.svg',svg(VBH,lock(C.nuit,C.nuit,C.nuit)));
// empilé : symbole 2x au-dessus, mot centré
const ks=1.9, symW=82*ks, cx=Math.max(symW,W.w)/2, sh=68*ks;
const stack=(a,b,t)=>`<g transform="translate(${(cx-symW/2-9.5*ks).toFixed(2)} ${(-22.5*ks).toFixed(2)}) scale(${ks})">${sym(a,b)}</g><path d="${W.d}" fill="${t}" transform="translate(${(cx-W.w/2).toFixed(2)} ${(sh+40+75).toFixed(2)})"/>`;
const VBE=`-4 -4 ${(cx*2+8).toFixed(1)} ${(sh+40+75+B.y2+8).toFixed(1)}`;
w('madaria-logo-empile.svg',svg(VBE,stack(C.nuit,C.rose,C.nuit)));
w('madaria-logo-empile-fond-sombre.svg',svg(VBE,stack(C.lilas,C.rose,C.blanc)));
// favicon / icône d'app
w('favicon.svg',svg('0 0 100 100',`<rect width="100" height="100" rx="22" fill="${C.nuit}"/><g transform="translate(13.5 7.5) scale(.82)">${sym(C.blanc,C.rose)}</g>`));
// animations (CSS dans le SVG, fonctionne aussi en <img>)
const css=`<style>.m{stroke-dasharray:1;stroke-dashoffset:1;animation:t 3.2s cubic-bezier(.6,0,.2,1) infinite}.p{transform-box:fill-box;transform-origin:center;transform:scale(0);animation:p 3.2s infinite}@keyframes t{0%{stroke-dashoffset:1}45%,100%{stroke-dashoffset:0}}@keyframes p{0%,44%{transform:scale(0);opacity:1}54%{transform:scale(1.35)}62%,80%{transform:scale(1);opacity:1}100%{transform:translate(30px,-30px) scale(1);opacity:0}}@media (prefers-reduced-motion:reduce){.m,.p{animation:none;stroke-dashoffset:0;transform:none}}</style>`;
const asym=(a,b)=>`<path class="m" pathLength="1" d="${M}" fill="none" stroke="${a}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle class="p" cx="84" cy="81" r="7.5" fill="${b}"/>`;
w('madaria-symbole-anime.svg',svg('0 0 130 100',css+asym(C.lilas,C.rose)).replace('viewBox="0 0 130 100"','viewBox="6 -12 120 110"'));
w('madaria-symbole-anime-fond-clair.svg',svg('6 -12 120 110',css+asym(C.nuit,C.rose)));
const alock=(a,b,t)=>`<g transform="translate(${sx.toFixed(2)} ${sy.toFixed(2)}) scale(${k})">${asym(a,b)}</g><path d="${W.d}" fill="${t}" transform="translate(${tx.toFixed(2)} 0)"/>`;
const VBA=`-2 ${(top-30).toFixed(1)} ${(total+2).toFixed(1)} ${(-top+30+Math.max(4,B.y2+2)).toFixed(1)}`;
w('madaria-logo-anime-fond-sombre.svg',svg(VBA,css+alock(C.lilas,C.rose,C.blanc)));
w('madaria-logo-anime-fond-clair.svg',svg(VBA,css+alock(C.nuit,C.rose,C.nuit)));
console.log(fs.readdirSync(out).join('\n'));
