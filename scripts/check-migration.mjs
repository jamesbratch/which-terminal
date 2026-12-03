#!/usr/bin/env node
// scripts/check-migration.mjs — `npm run check:migration` (run after `npm run build`).
// 1. Every legacy row (hubs/*/*-database.js at LEGACY_REF, default origin/main) maps to an
//    assignment on the right airport with the right terminal + flightType, and appears as a
//    card on the built airport page — in the HTML itself, without JavaScript.
// 2. Every passenger airline has a built /airline/[slug] page.
// 3. Every URL from the old sitemaps has a redirect or is a live page.
// 4. SEO lint on all built pages.
// Exits 1 on any failure. Prints the per-airport count table.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { EXCLUDED, TERMINAL_IDS, legacyRows, splitFlightType } from './migrate-legacy-data.mjs';

const SITE = 'https://whichterminal.com';
const OLD_SITEMAP_REFS = ['origin/main', 'f2e648a']; // current sitemap + pre-Phase-1 sitemap
const failures = [];
const fail = (m) => failures.push(m);

if (!existsSync('dist/index.html')) {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(1);
}

const airlines = JSON.parse(readFileSync('data/airlines.json', 'utf8'));
const airlineByIata = new Map(airlines.map((a) => [a.iata, a]));
const airports = Object.fromEntries(['mnl', 'bkk', 'dmk'].map((id) => [id, JSON.parse(readFileSync(`data/airports/${id}.json`, 'utf8'))]));

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const stripScripts = (html) => html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
function cardsIn(html) {
  // Parse airline cards from HTML with scripts removed (i.e. what a no-JS crawler sees).
  return [...stripScripts(html).matchAll(/<div class="airline-card"([^>]*)>/g)].map((m) => {
    const attrs = Object.fromEntries([...m[1].matchAll(/data-([\w-]+)="([^"]*)"/g)].map((a) => [a[1], decode(a[2])]));
    return attrs;
  });
}

// ---------- 1. legacy rows → data → built HTML ----------
const rows = legacyRows();
const table = [];
for (const hub of ['mnl', 'bkk', 'dmk']) {
  const ap = airports[hub];
  const html = readFileSync(`dist/${ap.slug}.html`, 'utf8');
  const cards = cardsIn(html);
  const visibleText = decode(stripScripts(html));
  const legacy = rows.filter((r) => r.hub === hub);
  let excluded = 0, mapped = 0, rendered = 0, mismatches = 0;
  for (const r of legacy) {
    if (EXCLUDED.some((x) => x.hub === hub && x.code === r.code)) { excluded++; continue; }
    const { flightType } = splitFlightType(r.name);
    const airline = airlineByIata.get(r.code);
    const terminal = TERMINAL_IDS[hub][r.terminal];
    const as = airline && ap.assignments.find((a) => a.airline === airline.id && a.flightType === flightType);
    if (!as) { mismatches++; fail(`${hub}: legacy row "${r.name}" (${r.code}) has no assignment`); continue; }
    if (as.terminal !== terminal) { mismatches++; fail(`${hub}: "${r.name}" terminal ${as.terminal} ≠ legacy ${terminal}`); continue; }
    mapped++;
    const expectedName = flightType === 'any' ? airline.name : `${airline.name} (${flightType === 'domestic' ? 'Domestic' : 'International'})`;
    const card = cards.find((c) => c.name === expectedName && c.terminal === terminal && c.iata === r.code);
    if (!card) { mismatches++; fail(`${hub}: no pre-rendered card for "${expectedName}" at ${terminal} in dist/${ap.slug}.html`); continue; }
    // The visible name must be in the HTML text too (not only in attributes).
    if (!visibleText.includes(`>${airline.name}<span class="link-cue" aria-hidden="true">›</span></a>`)) { mismatches++; fail(`${hub}: visible name "${airline.name}" missing`); continue; }
    if (flightType !== 'any' && card['flight-type'] !== flightType) { mismatches++; fail(`${hub}: "${expectedName}" card lacks data-flight-type=${flightType}`); continue; }
    rendered++;
  }
  table.push({ airport: ap.iata, 'legacy rows': legacy.length, excluded, 'new assignments': ap.assignments.length, mapped, 'cards in HTML (no JS)': cards.length, 'legacy rows rendered': rendered, mismatches });
  if (cards.length !== ap.assignments.length) fail(`${hub}: ${cards.length} cards rendered but ${ap.assignments.length} assignments`);
  // Every split row must show a visible Domestic/International badge.
  const split = ap.assignments.filter((a) => a.flightType !== 'any').length;
  const badges = (visibleText.match(/<span class="flight-type-tag">(Domestic|International)<\/span>/g) || []).length;
  if (badges !== split) fail(`${hub}: ${badges} flight-type badges for ${split} split rows`);
}
console.log('\nPer-airport migration check');
console.table(table);

// ---------- 2. airline pages ----------
const used = new Set(Object.values(airports).flatMap((ap) => ap.assignments.map((a) => a.airline)));
const passenger = airlines.filter((a) => a.type === 'passenger' && used.has(a.id));
const missingPages = passenger.filter((a) => !existsSync(`dist/airline/${a.id}.html`));
missingPages.forEach((a) => fail(`missing airline page dist/airline/${a.id}.html`));
const cargoPages = airlines.filter((a) => a.type === 'cargo' && existsSync(`dist/airline/${a.id}.html`));
cargoPages.forEach((a) => fail(`cargo airline has a page: ${a.id}`));
console.log(`Airline pages: ${passenger.length - missingPages.length}/${passenger.length} built (cargo pages: ${cargoPages.length})`);

// ---------- 3. redirects for old sitemap URLs ----------
const redirects = new Map(readFileSync('dist/_redirects', 'utf8').split('\n')
  .map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)).map(([from, to, code]) => [from, { to, code }]));
const oldUrls = new Set();
for (const ref of OLD_SITEMAP_REFS) {
  const xml = execFileSync('git', ['show', `${ref}:sitemap.xml`], { encoding: 'utf8' });
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) oldUrls.add(m[1].replace(SITE, '') || '/');
}
const pageFor = (p) => (p === '/' ? 'dist/index.html' : `dist${p.replace(/\.html$/, '')}.html`);
const redirectRows = [...oldUrls].sort().map((u) => {
  const r = redirects.get(u);
  if (r) {
    if (!existsSync(pageFor(r.to))) fail(`redirect ${u} → ${r.to} points at a page that doesn't exist`);
    return { 'old URL': u, handling: `${r.code} → ${r.to}` };
  }
  if (existsSync(pageFor(u)) && !u.endsWith('.html')) return { 'old URL': u, handling: 'live page' };
  fail(`old URL ${u} has no redirect and no page`);
  return { 'old URL': u, handling: 'MISSING' };
});
console.log('\nOld sitemap URLs');
console.table(redirectRows);

// ---------- 4. SEO lint ----------
const htmlFiles = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) htmlFiles.push(p); } })('dist');
const sitemap = readdirSync('dist').filter((f) => /^sitemap-\d+\.xml$/.test(f)).map((f) => readFileSync(`dist/${f}`, 'utf8')).join('');
const inSitemap = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
let noindexCount = 0;
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const is404 = file === 'dist/404.html';
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fail(`${file}: ${h1} <h1> elements`);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  if (!decode(title).endsWith(' — WhichTerminal')) fail(`${file}: title "${title}" does not end with " — WhichTerminal"`);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!is404) {
    if (!canonical || !canonical.startsWith(`${SITE}/`)) fail(`${file}: missing/relative canonical`);
    else if (canonical !== `${SITE}/` && canonical.endsWith('/')) fail(`${file}: canonical has a trailing slash`);
  }
  const noindex = /<meta name="robots" content="noindex/.test(html);
  if (noindex) {
    noindexCount++;
    if (canonical && inSitemap.has(canonical)) fail(`${file}: noindex page is in the sitemap`);
  } else if (!is404 && canonical && !inSitemap.has(canonical)) {
    fail(`${file}: indexable page missing from the sitemap (${canonical})`);
  }
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { fail(`${file}: JSON-LD does not parse`); }
  }
  for (const m of stripScripts(html).matchAll(/\s(?:src|href)="([^"]+)"/g)) {
    const v = m[1];
    if (!/^(\/|https?:\/\/|#|mailto:)/.test(v)) fail(`${file}: relative URL "${v}"`);
  }
}
console.log(`\nSEO lint: ${htmlFiles.length} HTML files checked, ${noindexCount} noindex, ${inSitemap.size} URLs in sitemap`);

if (failures.length) {
  for (const f of failures) console.error(`❌ ${f}`);
  console.error(`\ncheck:migration FAILED (${failures.length})`);
  process.exit(1);
}
console.log('\n✅ check:migration passed');
