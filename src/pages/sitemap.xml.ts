import type { APIRoute } from 'astro';
import { categoryUrl, getCategories, getProducts, productUrl } from '@/lib/catalog';

// Новую страницу добавлять сюда: тест сверяет список со сборкой.
const pages = ['/', '/catalog/', '/documents/', '/about/', '/contacts/', '/privacy/'];

export const GET: APIRoute = async ({ site }) => {
  const urls = [
    ...pages,
    ...(await getCategories()).map((category) => categoryUrl(category.id)),
    ...(await getProducts()).map(productUrl),
  ];
  const items = urls.map((url) => `  <url><loc>${new URL(url, site)}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
