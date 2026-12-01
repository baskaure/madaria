// Verrou (1er déc. 2026) : le paiement Whop intégré a besoin de l'API Payment
// Request pour Apple Pay / Google Pay. Un `payment=()` dans Permissions-Policy
// les bloque sans aucune erreur visible. On refuse le build si ça revient.
import fs from 'node:fs';
const toml = fs.readFileSync('netlify.toml', 'utf8');
const pp = toml.match(/Permissions-Policy\s*=\s*"(.*)"/)?.[1] ?? '';
const ok = /payment=\([^)]*whop\.com/.test(pp.replace(/\\"/g, '"'));
const fichierApple = toml.includes('/.well-known/apple-developer-merchantid-domain-association');
if (!ok || !fichierApple) {
  console.error('✗ verifier-paiement : netlify.toml doit autoriser payment pour whop.com et servir le fichier Apple Pay (voir docs.whop.com/payments/apple-pay).');
  process.exit(1);
}
console.log('✓ verifier-paiement : Apple Pay / Google Pay autorisés pour Whop');
