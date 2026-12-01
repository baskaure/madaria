/**
 * Données structurées JSON-LD de l'accueil. Reçoit les données affichées
 * (FAQ, packs) pour ne jamais être désynchronisé. Pas d'avis, pas de note
 * agrégée, pas de dateModified (interdit par scripts/check-build.mjs).
 */
import { contact } from './site';

type Pack = { id: string; nom: string; prix: number; accroche: string; delai?: string };

const SITE = 'https://madaria.fr';

export function jsonldAccueil({ faq, packs }: { faq: string[][]; packs: Pack[] }): object[] {
  const org = {
    '@type': 'Organization',
    '@id': `${SITE}/#organisation`,
    name: 'Madaria',
    url: SITE,
    logo: `${SITE}/icon-512.png`,
    image: `${SITE}/og.png`,
    email: contact.email,
    founder: { '@type': 'Person', name: 'Aurélien Branco' },
  };
  return [
    { '@context': 'https://schema.org', ...org },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE}/#site`,
      url: SITE,
      name: 'Madaria',
      inLanguage: 'fr-FR',
      publisher: { '@id': `${SITE}/#organisation` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${SITE}/#service`,
      name: 'Emails automatiques Klaviyo pour boutiques Shopify',
      serviceType: 'Email marketing automation (emails automatiques Klaviyo)',
      description:
        'Installation de séquences d’emails automatiques (bienvenue, panier abandonné, après-achat, relance) dans le compte Klaviyo de boutiques Shopify.',
      areaServed: { '@type': 'Country', name: 'France' },
      provider: { '@id': `${SITE}/#organisation` },
      url: SITE,
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Packs d’emails automatiques',
        itemListElement: packs.map((p) => ({
          '@type': 'Offer',
          name: p.nom,
          description: p.accroche,
          price: String(p.prix),
          priceCurrency: 'EUR',
          url: `${SITE}/#prix`,
          availability: 'https://schema.org/InStock',
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })),
    },
  ];
}
