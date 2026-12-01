// Verrou (1er déc. 2026) : le paiement Whop intégré a besoin de l'API Payment
// Request pour Apple Pay / Google Pay. Un `payment=()` dans Permissions-Policy
// les bloque sans aucune erreur visible. On refuse le build si ça revient.
import fs from 'node:fs';
const toml = fs.readFileSync('netlify.toml', 'utf8');
const pp = toml.match(/Permissions-Policy\s*=\s*"(.*)"/)?.[1] ?? '';
const pol = pp.replace(/\\"/g, '"');
const ok = /payment=\([^)]*whop\.com/.test(pol) && /payment=\([^)]*js\.stripe\.com/.test(pol);
// Stripe : le serveur de paiement doit exister et ne jamais contenir de clé secrète en dur
const fn = fs.existsSync('netlify/functions/paiement.mts') ? fs.readFileSync('netlify/functions/paiement.mts', 'utf8') : '';
if (!fn || /sk_(test|live)_[A-Za-z0-9]/.test(fn) || /sk_(test|live)_[A-Za-z0-9]/.test(fs.readFileSync('src/data/site.ts', 'utf8'))) {
  console.error('✗ verifier-paiement : netlify/functions/paiement.mts absent, ou clé secrète Stripe écrite dans le code (elle va dans Netlify → STRIPE_SECRET_KEY).');
  process.exit(1);
}
const fichierApple = toml.includes('/.well-known/apple-developer-merchantid-domain-association');
if (!ok || !fichierApple) {
  console.error('✗ verifier-paiement : netlify.toml doit autoriser payment pour js.stripe.com et whop.com et servir le fichier Apple Pay (voir docs.whop.com/payments/apple-pay).');
  process.exit(1);
}
console.log('✓ verifier-paiement : Apple Pay / Google Pay autorisés (Stripe, Whop), aucune clé secrète dans le code');
