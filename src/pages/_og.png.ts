// Source de public/og.png (figée : le rendu du texte dépend des polices de la machine).
// Pour régénérer : renommer en og.png.ts, npm run build, copier dist/og.png vers public/og.png, renommer à nouveau.
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import logoBrut from '../../public/assets/logo-boucle/madaria-logo.svg?raw';

export const prerender = true;

// Logo inliné : on lui donne une position et une taille (viewBox 501,4 × 79,5)
const logo = logoBrut.replace('<svg ', '<svg x="80" y="90" width="460" height="73" ');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#5B3BE8"/>
      <stop offset=".35" stop-color="#A23BC9"/>
      <stop offset=".7" stop-color="#E2367A"/>
      <stop offset="1" stop-color="#FF5A2C"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#F6F6F4"/>
  ${logo}
  <g font-family="Inter, DejaVu Sans, sans-serif" font-weight="700" fill="#0D0820">
    <text x="80" y="340" font-size="84" letter-spacing="-2">Tes clients reviennent.</text>
    <text x="80" y="440" font-size="84" letter-spacing="-2">Tout seuls.</text>
  </g>
  <text x="80" y="510" font-family="Inter, DejaVu Sans, sans-serif" font-size="34" fill="#4A4660">Emails automatiques Shopify &amp; Klaviyo · dès 390 €</text>
  <rect x="0" y="590" width="1200" height="40" fill="url(#g)"/>
</svg>`;

export const GET: APIRoute = async () => {
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
