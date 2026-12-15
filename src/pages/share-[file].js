import card from '../../public/workshop-planner-v1.png?inline';
import icon from '../../public/favicon.ico?inline';
import vector from '../../public/favicon.svg?inline';
import touch from '../../public/apple-touch-icon.png?inline';

// Serve the preview assets through the app, including on hosts without a public directory.
const assets = new Map([
  ['workshop-planner-v3.png', [card, 'image/png']],
  ['workshop-planner-v2.png', [card, 'image/png']],
  ['workshop-planner-v1.png', [card, 'image/png']],
  ['favicon.ico', [icon, 'image/x-icon']],
  ['favicon.svg', [vector, 'image/svg+xml']],
  ['apple-touch-icon.png', [touch, 'image/png']],
]);

export function getStaticPaths() {
  return [...assets.keys()].map(file => ({ params: { file } }));
}

export function GET({ params }) {
  const asset = assets.get(params.file);
  if (!asset) return new Response(null, { status: 404 });
  const [url, type] = asset;
  if (typeof url !== 'string' || !url.startsWith('data:')) throw new Error('Expected an inline image');
  const comma = url.indexOf(',');
  const body = url.slice(comma + 1);
  const data = url.slice(0, comma).endsWith(';base64')
    ? Uint8Array.from(atob(body), c => c.charCodeAt(0))
    : decodeURIComponent(body);
  return new Response(data, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' } });
}
