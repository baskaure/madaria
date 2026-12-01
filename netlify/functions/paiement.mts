/**
 * Paiement des packs par Stripe (Checkout intégré à la page, « ui_mode: embedded »).
 *   POST /api/paiement  { pack: 'essentiel' | 'croissance' | 'complet' } → { clientSecret }
 *   GET  /api/paiement?session_id=cs_…                                 → { statut, email }
 * Les prix viennent de src/data/automatisations.ts (jamais du navigateur).
 * Clé secrète : variable d'environnement Netlify STRIPE_SECRET_KEY (jamais dans le code).
 * Pas de compte « produits » à tenir dans Stripe : chaque session porte son prix.
 * Micro-entreprise en franchise : aucune TVA, mention 293 B sur la facture.
 */
import { packs } from '../../src/data/automatisations.ts';

const API = 'https://api.stripe.com/v1';
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function stripe(chemin: string, cle: string, params?: URLSearchParams) {
  const r = await fetch(`${API}${chemin}`, {
    method: params ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || `Stripe ${r.status}`);
  return d;
}

export default async (req: Request) => {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) return json({ erreur: 'Paiement non configuré' }, 503);
  const url = new URL(req.url);

  try {
    // statut d'un paiement (page merci)
    if (req.method === 'GET') {
      const id = url.searchParams.get('session_id') || '';
      if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json({ erreur: 'Session invalide' }, 400);
      const s = await stripe(`/checkout/sessions/${id}`, cle);
      return json({ statut: s.status, paye: s.payment_status === 'paid', email: s.customer_details?.email || null, pack: s.metadata?.pack || null });
    }

    if (req.method !== 'POST') return json({ erreur: 'Méthode non autorisée' }, 405);
    const { pack: id } = await req.json().catch(() => ({}));
    const pack = packs.find((p) => p.id === id);
    if (!pack) return json({ erreur: 'Pack inconnu' }, 400);
    const jours = pack.delai.match(/\d+/)?.[0] || '7';

    const p = new URLSearchParams({
      mode: 'payment',
      ui_mode: 'embedded',
      locale: 'fr',
      return_url: `${url.origin}/merci/?session_id={CHECKOUT_SESSION_ID}`,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][unit_amount]': String(pack.prix * 100),
      'line_items[0][price_data][product_data][name]': `Pack ${pack.nom} · emails automatiques Klaviyo`,
      'line_items[0][price_data][product_data][description]': pack.accroche,
      billing_address_collection: 'required',
      'tax_id_collection[enabled]': 'true',
      'custom_fields[0][key]': 'boutique',
      'custom_fields[0][label][type]': 'custom',
      'custom_fields[0][label][custom]': 'Adresse de ta boutique',
      'custom_fields[0][type]': 'text',
      'invoice_creation[enabled]': 'true',
      'invoice_creation[invoice_data][description]': `Mise en ligne ${jours} jours après réception de vos accès Klaviyo et Shopify.`,
      'invoice_creation[invoice_data][footer]': 'TVA non applicable, art. 293 B du CGI. Madaria, Aurélien Branco EI, SIREN 989 121 843.',
      'metadata[pack]': pack.id,
      'payment_intent_data[description]': `Madaria · pack ${pack.nom}`,
    });
    const s = await stripe('/checkout/sessions', cle, p);
    return json({ clientSecret: s.client_secret });
  } catch (e) {
    console.error('paiement', e);
    return json({ erreur: 'Le paiement est indisponible pour le moment' }, 502);
  }
};

export const config = { path: '/api/paiement' };
