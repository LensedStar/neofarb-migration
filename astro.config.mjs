// @ts-check
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';

export default defineConfig({
  site: 'https://neofarb.by',
  output: 'static',
  trailingSlash: 'always',
  env: {
    schema: {
      // Всё, что не собрано явно как production, закрыто от индексации.
      SITE_ENV: envField.enum({
        context: 'server',
        access: 'public',
        values: ['preview', 'production'],
        default: 'preview',
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
