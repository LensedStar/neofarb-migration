import type { APIRoute } from 'astro';
import { SITE_ENV } from 'astro:env/server';

// Превью закрывает noindex. Disallow тут мешал бы: робот не увидел бы noindex на страницах.
export const GET: APIRoute = ({ site }) => {
  const lines = ['User-agent: *', 'Allow: /'];
  if (SITE_ENV === 'production') lines.push('', `Sitemap: ${new URL('/sitemap.xml', site)}`);
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
