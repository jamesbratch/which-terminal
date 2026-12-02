// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const SITE = 'https://whichterminal.com';

// Airline pages are only listed in the sitemap when the airline is explicitly marked
// "indexable" in data/airlines.json (default false: they carry noindex for now).
const airlines = JSON.parse(readFileSync(new URL('./data/airlines.json', import.meta.url), 'utf8'));
const indexableAirlinePaths = new Set(
  airlines.filter((a) => a.indexable && a.type === 'passenger').map((a) => `/airline/${a.id}`)
);

export default defineConfig({
  site: SITE,
  output: 'static',
  // "file" emits manila-naia-airport.html, which Cloudflare Pages serves at
  // /manila-naia-airport (no trailing slash), matching the canonical URLs.
  build: { format: 'file' },
  trailingSlash: 'never',
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '') || '/';
        if (path === '/404') return false;
        if (path.startsWith('/airline/')) return indexableAirlinePaths.has(path);
        return true;
      },
    }),
  ],
});
