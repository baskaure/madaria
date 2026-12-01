import type { APIRoute } from 'astro';
import { packs, faq } from '../data/automatisations';
import { contact, presentation } from '../data/site';

export const prerender = true;

const eur = (n: number) => `${n.toLocaleString('fr-FR').replace(/ | /g, ' ')} €`;

export const GET: APIRoute = () => {
  const corps = `# Madaria

> Madaria installe des emails automatiques (bienvenue, panier abandonné, après-achat, relance) dans le compte Klaviyo de boutiques Shopify françaises. Prix fixes, payés une fois, sans abonnement. Cible : e-commerçants Shopify à 30 000-150 000 € de chiffre d'affaires mensuel.

Prix nets : franchise en base de TVA (art. 293 B du CGI), pas de TVA applicable.

## Packs

${packs.map((p) => `- ${p.nom} (${eur(p.prix)}) : ${p.accroche}${p.delai ? ` En ligne ${p.delai}.` : ''}`).join('\n')}

Détail et comparaison : https://madaria.fr/#prix

## Questions fréquentes

${faq.map(([q, r]) => `### ${q}\n${r}`).join('\n\n')}

## Contact

- Appel de 15 minutes : ${presentation.lien}
- Email : ${contact.email}
- Site : https://madaria.fr/
- Mentions légales : https://madaria.fr/mentions-legales/
- CGV : https://madaria.fr/cgv/
`;
  return new Response(corps, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
