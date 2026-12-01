/** Packs et FAQ de la landing /. Source unique : index.astro, seo.ts et llms.txt.ts les importent. */
export const packs = [
  { id: 'essentiel', nom: 'Essentiel', prix: 390, accroche: 'Les 3 séquences qui manquent à presque toutes les boutiques.', delai: '7 jours après réception de tes accès', nb: 5, label: 'Inclus' },
  { id: 'croissance', nom: 'Croissance', prix: 690, badge: 'Recommandé', accroche: 'Tout ce qui fait revenir un client, sans un euro de pub en plus.', delai: '7 jours après réception de tes accès', nb: 8, label: 'Tout Essentiel +' },
  { id: 'complet', nom: 'Complet', prix: 1790, accroche: 'Les 6 séquences, puis 3 mois de campagnes pilotées pour toi.', delai: '10 jours après réception de tes accès', label: 'Tout Croissance +',
    extra: ['1 campagne email par mois pendant 3 mois', 'Bilan chiffré chaque mois', 'Ajustements selon les résultats', 'Un contact direct par message'] },
];

export const faq = [
  ["Il faut avoir Klaviyo ?", "On travaille dans Klaviyo, l'outil email le plus utilisé par les boutiques Shopify. Tu l'as déjà ? On part de ce qui existe. Tu ne l'as pas ? On en parle pendant l'appel."],
  ["Ça marche avec autre chose que Shopify ?", "Le service est pensé pour Shopify. Pour une autre plateforme, dis-le pendant l'appel : on te répond franchement si c'est faisable."],
  ["Qui écrit les textes des emails ?", "Nous. Pas de modèle copié-collé : on lit ton site, tes fiches produit et tes avis, puis on écrit dans le ton de ta marque. Tu valides avant la mise en ligne."],
  ["Quand est-ce que c'est en ligne ?", "7 jours après réception de tes accès Klaviyo et Shopify pour Essentiel et Croissance, 10 jours pour Complet. Le délai court à partir du moment où on a les accès."],
  ["À qui appartiennent les séquences ?", "À toi. Tout est construit dans ton propre compte Klaviyo : si on arrête de travailler ensemble, tout reste en place et continue de tourner."],
  ["Je dois m'engager sur plusieurs mois ?", "Non. Chaque pack a un prix fixe, payé une fois, sans abonnement. Le pack Complet inclut 3 mois de campagnes, déjà compris dans son prix."],
];
