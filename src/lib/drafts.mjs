// src/lib/drafts.mjs — one rule for "are draft guides built?", shared by astro.config.mjs
// (sitemap) and the pages. Plain JS so the config can import it.
//
//   astro dev                              → yes
//   INCLUDE_DRAFTS=1 npm run build         → yes (local preview builds for wrangler)
//   Cloudflare build on a non-main branch  → yes (CF_PAGES_BRANCH set and not "main")
//   Cloudflare production (main) / plain `npm run build` → NO (draft HTML is not emitted)
import { readdirSync, readFileSync } from 'node:fs';

export function includeDrafts(isDev = false) {
  if (isDev) return true;
  if (process.env.INCLUDE_DRAFTS === '1') return true;
  const branch = process.env.CF_PAGES_BRANCH;
  return !!branch && branch !== 'main';
}

/** Front-matter scan used by the config (content collections aren't available there). */
export function guideFrontMatter(dir = new URL('../content/guides/', import.meta.url)) {
  let files = [];
  try { files = readdirSync(dir).filter((f) => f.endsWith('.mdx')); } catch { return []; }
  return files.map((f) => {
    const src = readFileSync(new URL(f, dir), 'utf8');
    const fm = /^---\n([\s\S]*?)\n---/.exec(src)?.[1] ?? '';
    return {
      file: f,
      slug: /^slug:\s*["']?([\w-]+)/m.exec(fm)?.[1] ?? f.replace(/\.mdx$/, ''),
      draft: /^draft:\s*true\b/m.test(fm),
      // The guide's own "updated" date (YYYY-MM-DD), used as the sitemap <lastmod>.
      updated: /^updated:\s*["']?(\d{4}-\d{2}-\d{2})/m.exec(fm)?.[1] ?? null,
    };
  });
}
