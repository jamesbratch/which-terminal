// @ts-check
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import { guideFrontMatter } from './src/lib/drafts.mjs';

const SITE = 'https://whichterminal.com';

// Airline pages are only listed in the sitemap when the airline is explicitly marked
// "indexable" in data/airlines.json (default false: they carry noindex for now).
const airlines = JSON.parse(readFileSync(new URL('./data/airlines.json', import.meta.url), 'utf8'));
// Draft guides are never in the sitemap (they're noindex and only built in dev/preview), and
// /guides itself stays out while no guide is published (it's noindex then).
const guides = guideFrontMatter(new URL('./src/content/guides/', import.meta.url));
const draftGuidePaths = new Set(guides.filter((g) => g.draft).map((g) => `/guides/${g.slug}`));
const hasPublishedGuides = guides.some((g) => !g.draft);
// <lastmod> only where a real content date is tracked: each guide's front-matter "updated" date.
// Other pages get none (a build date would be inaccurate, and Google ignores unreliable lastmod).
const guideUpdated = new Map(guides.filter((g) => g.updated).map((g) => [`/guides/${g.slug}`, g.updated]));
const indexableAirlinePaths = new Set(
  airlines.filter((a) => a.indexable && a.type === 'passenger').map((a) => `/airline/${a.id}`)
);

// Writes dist/sw.js from src/sw/sw-template.js after every build:
// - CACHE_NAME is unique per build (commit SHA + build time), so a deploy always evicts old caches.
// - The precache list is the app shell plus the content-hashed CSS/JS Astro actually emitted.
function serviceWorker() {
  return {
    name: 'whichterminal-service-worker',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        let sha = process.env.CF_PAGES_COMMIT_SHA || '';
        if (!sha) {
          try { sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { sha = 'local'; }
        }
        const cacheName = `wt-${sha.slice(0, 8)}-${Date.now().toString(36)}`;
        const hashed = readdirSync(join(out, '_astro')).filter((f) => /\.(css|js)$/.test(f)).sort().map((f) => `/_astro/${f}`);
        const precache = ['/', '/site.webmanifest', '/assets/logo.webp', '/assets/logo.png', '/assets/favicon.png', ...hashed];
        const template = readFileSync(new URL('./src/sw/sw-template.js', import.meta.url), 'utf8');
        const sw = template
          .replace("'__CACHE_NAME__'", JSON.stringify(cacheName))
          .replace('__PRECACHE_URLS__', JSON.stringify(precache, null, 2));
        writeFileSync(join(out, 'sw.js'), sw);
        logger.info(`sw.js written: cache ${cacheName}, ${precache.length} precached URLs`);
      },
    },
  };
}

export default defineConfig({
  site: SITE,
  output: 'static',
  // "file" emits manila-naia-airport.html, which Cloudflare Pages serves at
  // /manila-naia-airport (no trailing slash), matching the canonical URLs.
  build: { format: 'file' },
  trailingSlash: 'never',
  integrations: [
    mdx(),
    serviceWorker(),
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '') || '/';
        if (path === '/404') return false;
        if (path.startsWith('/airline/')) return indexableAirlinePaths.has(path);
        if (path === '/guides') return hasPublishedGuides;
        if (draftGuidePaths.has(path)) return false;
        return true;
      },
      serialize: (item) => {
        const path = new URL(item.url).pathname.replace(/\/$/, '') || '/';
        const updated = guideUpdated.get(path);
        return updated ? { ...item, lastmod: updated } : item;
      },
    }),
  ],
});
