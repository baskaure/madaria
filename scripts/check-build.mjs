import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('dist');
const walk = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]);
const files = walk(root).filter(f => f.endsWith('.html'));
const pages = new Map(files.map(f => [f,fs.readFileSync(f,'utf8')]));
const attr = (tag,name) => tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
let links = 0;
for (const [file, html] of pages) {
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,`${file}: un H1`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,`${file}: IDs uniques`);
  assert.match(html,/<html lang="fr"/,file);
  if (!html.includes('name="robots" content="noindex')) assert.match(html,/<link rel="canonical" href="https:\/\/madaria.fr\//,file);
  assert.ok(!html.includes('dateModified'),`${file}: pas de date artificielle`);
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
  // image de partage : présente dans dist
  const og = html.match(/<meta property="og:image" content="https:\/\/madaria\.fr([^"]+)"/)?.[1];
  assert.ok(og && fs.existsSync(path.join(root,og)),`${file}: image de partage absente ${og}`);
  const route = '/'+path.relative(root,file).replace(/index\.html$/,'');
  for (const tag of html.matchAll(/<(?:a|img|source)\b[^>]*>/g)) {
    const value = attr(tag[0],tag[0].startsWith('<a')?'href':'src');
    if (!value || /^(https?:|mailto:|tel:|data:)/.test(value)) continue;
    const url = new URL(value.replaceAll('&amp;','&'),'https://madaria.fr'+route);
    let target = path.join(root,decodeURIComponent(url.pathname));
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target=path.join(target,'index.html');
    assert.ok(fs.existsSync(target),`${file}: ressource absente ${value}`);
    if (url.hash && pages.has(target)) assert.ok(pages.get(target).includes(`id="${decodeURIComponent(url.hash.slice(1))}"`),`${file}: ancre absente ${value}`);
    links++;
  }
}
const home = pages.get(path.join(root,'index.html'));
// Accueil = offre emails automatiques (depuis le 1er déc. 2026 ; ancien test dans archive/ancien-site/scripts/)
// paiement : Stripe si la clé publiable est renseignée (data-stripe), sinon tarifs Whop
for (const pack of ['essentiel','croissance','complet']) assert.ok(home.includes(`data-pack="${pack}"`),`Bouton Commander du pack ${pack}`);
if (/data-stripe="pk_(test|live)_/.test(home)) assert.ok(!home.includes('data-plan='),'Stripe actif : plus de bouton Whop');
else for (const plan of ['plan_2D1MJiZ7IARaX','plan_3sm32o1wpImg0','plan_uPWUbxNuhsDKm'])
  assert.ok(home.includes(`data-plan="${plan}"`),`Bouton Commander relié au tarif Whop ${plan}`);
assert.ok(!/sk_(test|live)_[A-Za-z0-9]/.test(home),'Aucune clé secrète Stripe dans la page');
assert.ok(home.includes('id="paiement"'),'Fenêtre de paiement présente');
assert.ok(home.includes('art. 293 B du CGI'),'Mention franchise de TVA');
assert.ok(!/\bHT\b/.test(home.replace(/<[^>]+>/g,' ')),'Aucun prix « HT » (franchise de TVA)');
assert.ok(!home.includes('name="robots"'),'Accueil indexable');
const types = [...home.matchAll(/"@type":"(\w+)"/g)].map(m=>m[1]);
for (const t of ['Organization','WebSite','Service','FAQPage']) assert.ok(types.includes(t),`JSON-LD ${t}`);
for (const lien of ['/mentions-legales/','/cgv/','/confidentialite/']) for (const [f,h] of pages) assert.ok(h.includes(`href="${lien}"`),`${f}: lien ${lien} dans le pied`);
assert.ok(!home.includes('/realisations/') && !home.includes('/automatisations'),'Aucun lien vers l\'ancien site');
for (const file of ['merci/index.html','404.html']) assert.match(pages.get(path.join(root,file)),/name="robots" content="noindex/);
const sitemap = fs.readFileSync(path.join(root,'sitemap-0.xml'),'utf8');
assert.ok(!sitemap.includes('/merci/'),'Merci exclue du sitemap');
assert.ok(!sitemap.includes('/404'),'404 exclue du sitemap');
assert.ok(sitemap.includes('<loc>https://madaria.fr/</loc>'),'Accueil dans le sitemap');
assert.ok(fs.existsSync(path.join(root,'og.png')) && fs.existsSync(path.join(root,'llms.txt')),'og.png et llms.txt présents');
// promesses sans fondement repérées à la relecture du 1er déc. 2026 (pas de tarif pilote ni de suivi mensuel vendus)
for (const [f,h] of pages) for (const interdit of [/tarif réduit/i,/places limitées/i,/suivi mensuel (reste|est) une option/i,/abonnement imposé/i])
  assert.ok(!interdit.test(h),`${f}: promesse sans fondement ${interdit}`);
assert.ok(!/Lyon|site internet/i.test(fs.readFileSync(path.join(root,'site.webmanifest'),'utf8')),'Manifest à jour');
console.log(`✓ ${pages.size} pages, ${links} liens internes vérifiés`);
