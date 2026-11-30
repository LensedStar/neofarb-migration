// @ts-check
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField, fontProviders } from 'astro/config';

const plexFile = (/** @type {string} */ subset) =>
  `@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-${subset}-wdth-normal.woff2`;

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
  fonts: [
    {
      name: 'IBM Plex Sans',
      cssVariable: '--font-plex',
      provider: fontProviders.local(),
      fallbacks: ['Arial', 'sans-serif'],
      options: {
        variants: [
          {
            src: [plexFile('cyrillic')],
            weight: '100 700',
            style: 'normal',
            stretch: '75% 100%',
            display: 'swap',
            unicodeRange: ['U+0301', 'U+0400-045F', 'U+0490-0491', 'U+04B0-04B1', 'U+2116'],
          },
          {
            src: [plexFile('latin')],
            weight: '100 700',
            style: 'normal',
            stretch: '75% 100%',
            display: 'swap',
            unicodeRange: [
              'U+0000-00FF', 'U+0131', 'U+0152-0153', 'U+02BB-02BC', 'U+02C6', 'U+02DA', 'U+02DC', 'U+2000-206F',
              'U+20AC', 'U+2122', 'U+2191', 'U+2193', 'U+2212', 'U+2215', 'U+FEFF', 'U+FFFD',
            ],
          },
        ],
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
