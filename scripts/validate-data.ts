// scripts/validate-data.ts — `npm run validate`
// FAILS (exit 1) on: schema errors, duplicate ids, broken references, calculator self-test failures.
// WARNS on: assignments/transfers without a source URL or checked date.
// Runs with Node's built-in TypeScript type stripping (no extra dependencies).
import { readFileSync, readdirSync } from 'node:fs';
import { airlineSchema, airportSchema } from '../src/lib/schema.ts';
import type { Airline, Airport } from '../src/lib/schema.ts';
import { runCalculatorSelfTests } from './calculator-selftest.ts';

const errors: string[] = [];
const warnings: string[] = [];
const fmtIssues = (issues: { path: PropertyKey[]; message: string }[]) =>
  issues.map((i) => `${i.path.map(String).join('.') || '(root)'}: ${i.message}`).join('; ');

// ---------- airlines ----------
const rawAirlines: unknown = JSON.parse(readFileSync('data/airlines.json', 'utf8'));
const airlines: Airline[] = [];
if (!Array.isArray(rawAirlines)) {
  errors.push('data/airlines.json must be an array of airline objects');
} else {
  rawAirlines.forEach((raw, i) => {
    const r = airlineSchema.safeParse(raw);
    if (r.success) airlines.push(r.data);
    else errors.push(`airlines[${i}] (${(raw as { id?: string })?.id ?? '?'}): ${fmtIssues(r.error.issues)}`);
  });
}
const seenIds = new Map<string, number>();
const seenIata = new Map<string, string>();
for (const a of airlines) {
  seenIds.set(a.id, (seenIds.get(a.id) ?? 0) + 1);
  if (a.iata) {
    if (seenIata.has(a.iata)) errors.push(`duplicate IATA code ${a.iata}: ${seenIata.get(a.iata)} and ${a.id}`);
    else seenIata.set(a.iata, a.id);
  }
}
for (const [id, n] of seenIds) if (n > 1) errors.push(`duplicate airline id "${id}" (${n}×)`);
// Merged codes (e.g. 2P → philippine-airlines) must not come back as separate airlines, and
// each merged code belongs to one airline only.
const mergedOwner = new Map<string, string>();
for (const a of airlines) {
  for (const code of a.mergedIata ?? []) {
    if (mergedOwner.has(code)) errors.push(`merged IATA code ${code} is listed on both ${mergedOwner.get(code)} and ${a.id}`);
    else mergedOwner.set(code, a.id);
    if (seenIata.has(code)) errors.push(`IATA code ${code} is merged into ${a.id} but airline "${seenIata.get(code)}" still uses it`);
  }
}
const airlineById = new Map(airlines.map((a) => [a.id, a]));

// ---------- airports ----------
const airports: Airport[] = [];
for (const file of readdirSync('data/airports').filter((f) => f.endsWith('.json')).sort()) {
  const raw = JSON.parse(readFileSync(`data/airports/${file}`, 'utf8'));
  const r = airportSchema.safeParse(raw);
  if (!r.success) {
    errors.push(`airports/${file}: ${fmtIssues(r.error.issues)}`);
    continue;
  }
  if (`${r.data.id}.json` !== file) errors.push(`airports/${file}: id "${r.data.id}" does not match the file name`);
  airports.push(r.data);
}

const terminalRefs = new Set(airports.flatMap((ap) => ap.terminals.map((t) => `${ap.iata}:${t.id}`)));
const transferIds = new Map<string, string>();
const slugs = new Set<string>();

for (const ap of airports) {
  const where = `airports/${ap.id}.json`;
  if (slugs.has(ap.slug)) errors.push(`${where}: duplicate slug ${ap.slug}`);
  slugs.add(ap.slug);

  const termIds = new Set<string>();
  for (const t of ap.terminals) {
    if (termIds.has(t.id)) errors.push(`${where}: duplicate terminal id ${t.id}`);
    termIds.add(t.id);
  }
  for (const t of ap.terminals) {
    if (t.checkInAt && !termIds.has(t.checkInAt)) errors.push(`${where}: terminal ${t.id} checkInAt "${t.checkInAt}" is not a terminal`);
    if (!t.summary.transitText && !t.summary.transitTransfer) errors.push(`${where}: terminal ${t.id} needs transitText or transitTransfer`);
  }

  for (const tr of ap.transfers) {
    if (transferIds.has(tr.id)) errors.push(`${where}: duplicate transfer id "${tr.id}" (also in ${transferIds.get(tr.id)})`);
    transferIds.set(tr.id, where);
    for (const [a, b] of tr.between) {
      for (const ref of [a, b]) if (!terminalRefs.has(ref)) errors.push(`${where}: transfer ${tr.id} references unknown terminal ${ref}`);
    }
    if (tr.minMins !== undefined && tr.maxMins !== undefined && tr.minMins > tr.maxMins) errors.push(`${where}: transfer ${tr.id} minMins > maxMins`);
    const shown = tr.sources.filter((s) => s.url && s.checkedOn).length;
    if (!shown) warnings.push(`${where}: transfer ${tr.id} has no source with both a URL and a checked date`);
  }

  const seenAssign = new Set<string>();
  let noUrl = 0;
  let noDate = 0;
  for (const [i, as] of ap.assignments.entries()) {
    const airline = airlineById.get(as.airline);
    if (!airline) errors.push(`${where}: assignments[${i}] unknown airline "${as.airline}"`);
    else if (airline.type === 'cargo') warnings.push(`${where}: ${as.airline} is a cargo operator (excluded from pages)`);
    if (!termIds.has(as.terminal)) errors.push(`${where}: assignments[${i}] (${as.airline}) unknown terminal "${as.terminal}"`);
    if (as.checkInTerminal && !termIds.has(as.checkInTerminal)) errors.push(`${where}: assignments[${i}] unknown checkInTerminal`);
    for (const ex of as.exceptions) if (!termIds.has(ex.terminal)) errors.push(`${where}: assignments[${i}] exception → unknown terminal`);
    const key = `${as.airline}|${as.flightType}`;
    if (seenAssign.has(key)) errors.push(`${where}: duplicate assignment for ${as.airline} (${as.flightType})`);
    seenAssign.add(key);
    if (!as.source.url) noUrl++;
    if (!as.source.checkedOn) noDate++;
  }
  if (noUrl) warnings.push(`${where}: ${noUrl}/${ap.assignments.length} assignments have no source URL`);
  if (noDate) warnings.push(`${where}: ${noDate}/${ap.assignments.length} assignments have no checkedOn date`);

  for (const t of ap.terminals) {
    if (t.summary.transitTransfer && !ap.transfers.some((tr) => tr.id === t.summary.transitTransfer)) {
      errors.push(`${where}: terminal ${t.id} transitTransfer "${t.summary.transitTransfer}" not found in this airport's transfers`);
    }
  }
}

for (const a of airlines) {
  const used = airports.some((ap) => ap.assignments.some((as) => as.airline === a.id));
  if (!used) warnings.push(`airlines.json: ${a.id} is not assigned to any airport (no page will be built)`);
  if (a.checkInCloseMins && !(a.checkInCloseMins.source.url && a.checkInCloseMins.source.checkedOn)) {
    warnings.push(`airlines.json: ${a.id} check-in override has no source URL/date`);
  }
}

// ---------- guides (src/content/guides/*.mdx) ----------
// Text checks only (Astro validates the front matter schema at build time).
const GUIDE_DIR = 'src/content/guides';
const guideRows: { file: string; draft: boolean; placeholders: number; imageSlots: number; faqs: number; mdxProseWords: number }[] = [];
const allTransferIds = new Set(airports.flatMap((ap) => ap.transfers.map((t) => t.id)));
let guideFiles: string[] = [];
try { guideFiles = readdirSync(GUIDE_DIR).filter((f) => f.endsWith('.mdx')).sort(); } catch { /* no guides yet */ }
const guideSlugs = new Map<string, string>();
for (const file of guideFiles) {
  const src = readFileSync(`${GUIDE_DIR}/${file}`, 'utf8');
  const fm = /^---\n([\s\S]*?)\n---/.exec(src)?.[1];
  if (!fm) { errors.push(`guides/${file}: missing front matter`); continue; }
  const body = src.slice(src.indexOf('---', 3) + 3);
  const slug = /^slug:\s*["']?([\w-]+)/m.exec(fm)?.[1];
  const draft = /^draft:\s*true\b/m.test(fm);
  if (!slug) errors.push(`guides/${file}: no slug`);
  else {
    if (`${slug}.mdx` !== file) errors.push(`guides/${file}: slug "${slug}" does not match the file name`);
    if (guideSlugs.has(slug)) errors.push(`guides/${file}: duplicate slug "${slug}" (also ${guideSlugs.get(slug)})`);
    guideSlugs.set(slug, file);
  }
  for (const m of fm.matchAll(/^\s*url:\s*["']?([^"'\s]+)/gm)) {
    if (!m[1].startsWith('https://')) errors.push(`guides/${file}: source URL is not https: ${m[1]}`);
  }
  for (const m of body.matchAll(/<TransferTimeline[^>]*\btransfer=["']([^"']+)["']/g)) {
    if (!allTransferIds.has(m[1])) errors.push(`guides/${file}: TransferTimeline references unknown transfer "${m[1]}"`);
  }
  const placeholders = (body.match(/JAMES:/g) || []).length;
  const imageSlots = (body.match(/<ImageSlot\b/g) || []).length;
  if (!draft && (placeholders || imageSlots)) {
    errors.push(`guides/${file}: published (draft: false) but still has ${placeholders} JAMES placeholder(s) and ${imageSlots} image slot(s)`);
  }
  const faqs = (fm.match(/^\s*-\s*q:/gm) || []).length;
  // Rough MDX prose count (excludes text inside component props and data-rendered facts, so the
  // rendered page is longer). Use the built HTML for an exact visible word count.
  const prose = body.replace(/^import .*$/gm, '').replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/[#*_`>|-]/g, ' ');
  const words = (prose.match(/[A-Za-z0-9][\w'’.–-]*/g) || []).length;
  if (faqs && (faqs < 3 || faqs > 6)) warnings.push(`guides/${file}: ${faqs} FAQs (aim for 3–6)`);
  guideRows.push({ file, draft, placeholders, imageSlots, faqs, mdxProseWords: words });
}

// ---------- calculator self-tests (only if the data itself is valid) ----------
if (!errors.length) errors.push(...runCalculatorSelfTests(airlines, airports));

// ---------- report ----------
for (const w of warnings) console.warn(`⚠️  ${w}`);
if (guideRows.length) {
  console.log('\nGuides');
  console.table(guideRows);
}
if (errors.length) {
  for (const e of errors) console.error(`❌ ${e}`);
  console.error(`\nValidation FAILED: ${errors.length} error(s), ${warnings.length} warning(s).`);
  process.exit(1);
}
console.log(`\n✅ Data valid: ${airlines.length} airlines, ${airports.length} airports, ` +
  `${airports.reduce((n, ap) => n + ap.assignments.length, 0)} assignments (${warnings.length} warning(s)).`);
