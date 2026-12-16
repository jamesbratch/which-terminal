// scripts/audit-db.mjs — weekly NAIA terminal audit against the official NNIC airline list.
// Usage:
//   node scripts/audit-db.mjs                         # dry run: report only, writes nothing
//   node scripts/audit-db.mjs --write                 # patch drifted terminals + stamp confirmed rows
//   node scripts/audit-db.mjs --write --add-missing   # …and add airlines on the live list but not in the data
//
// Reads/writes data/airports/mnl.json and data/airlines.json (plain JSON, no eval).
// - Drift: an MNL assignment whose terminal differs from the live list is patched (only when
//   the airline has a single assignment at MNL; split domestic/international rows go to review).
// - Confirmation: rows the live list confirms get source = NNIC page, kind airport-official,
//   checkedBy "auto-scrape", checkedOn = today, status "confirmed" (disputed rows keep their
//   status). Stamps are refreshed only when older than STAMP_MAX_AGE_DAYS, to avoid a PR every week.
// - Cargo filter: names that look like cargo/freighter operators are never auto-added.
// - Merged airlines: live entries whose code is in an airline's `mergedIata` (e.g. PAL Express
//   "2P" → philippine-airlines) count as that airline and are never added as separate airlines.
// - Terminals: only terminals present in mnl.json (T1–T3) are ever assigned; Terminal 4 is closed.
// - Nothing is ever removed: airlines missing from the live list are only reported.
// BKK and DMK have no automated official source, so they are not audited.
import fs from 'node:fs';
import { scrape } from './scrape-terminals.mjs';
import { slugify } from './lib/slug.mjs';

const WRITE = process.argv.includes('--write');
const ADD_MISSING = process.argv.includes('--add-missing');
const AIRPORT_FILE = 'data/airports/mnl.json';
const AIRLINES_FILE = 'data/airlines.json';
const NNIC_URL = 'https://newnaia.com.ph/flights/airline-information';
const STAMP_MAX_AGE_DAYS = Number(process.env.STAMP_MAX_AGE_DAYS || 28);
const TODAY = new Date().toISOString().slice(0, 10);

// Freighter-only operators must never be auto-added to the passenger directory.
// Name-based only: a cargo carrier whose name has none of these words still needs a human check.
const CARGO_RE = /cargo|\bfreight|\blogistics\b/i; // "cargo" unanchored to catch e.g. "SkyCargo", "Cargolux"
export const isCargoCarrier = (name) => CARGO_RE.test(name || '');

const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const liveToId = (terminal) => {
  const m = /^terminal\s*(\d)/i.exec(terminal || '');
  return m ? `T${m[1]}` : null;
};
const daysSince = (iso) => (iso ? (Date.parse(TODAY) - Date.parse(iso)) / 86400000 : Infinity);

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n', 'utf8');

function nnicSource() {
  return { url: NNIC_URL, title: 'New NAIA (NNIC) airline information', kind: 'airport-official', checkedOn: TODAY, checkedBy: 'auto-scrape' };
}

function buildLiveIndex(airlines) {
  const byCode = new Map();
  const byName = new Map();
  for (const a of airlines) {
    byCode.set(a.code.toUpperCase(), a);
    byName.set(norm(a.name), a);
  }
  return { byCode, byName };
}

function findLive(index, airline) {
  if (airline.iata && index.byCode.has(airline.iata)) return index.byCode.get(airline.iata);
  for (const n of [airline.name, ...airline.aliases]) {
    const hit = index.byName.get(norm(n));
    if (hit) return hit;
  }
  // Fall back to a merged airline's old code (e.g. PR listed only as "2P" on the live list).
  for (const code of airline.mergedIata ?? []) {
    if (index.byCode.has(code)) return index.byCode.get(code);
  }
  return null;
}

/** Every live-list code that belongs to this airline: its own, plus merged codes and name aliases. */
function liveCodesFor(index, airline) {
  const codes = new Set();
  if (airline.iata && index.byCode.has(airline.iata)) codes.add(airline.iata);
  for (const code of airline.mergedIata ?? []) if (index.byCode.has(code)) codes.add(code);
  for (const n of [airline.name, ...airline.aliases]) {
    const hit = index.byName.get(norm(n));
    if (hit) codes.add(hit.code.toUpperCase());
  }
  return codes;
}

async function runAudit() {
  console.log(`🔍 Running NAIA live audit (${WRITE ? 'WRITE' : 'dry run'})...\n`);

  let live;
  try {
    live = await scrape(); // throws (before any file is touched) if the terminal split looks wrong
  } catch (err) {
    console.error(`❌ Live scrape rejected: ${err.message}`);
    console.error('No files were modified. See scrape-debug/ for a screenshot and the page HTML.');
    process.exit(1);
  }
  console.log(`🌐 Extracted ${live.airlines.length} airlines (strategy: ${live.strategy})`, live.counts, '\n');

  const airport = readJson(AIRPORT_FILE);
  const airlines = readJson(AIRLINES_FILE);
  const airlineById = new Map(airlines.map((a) => [a.id, a]));
  const index = buildLiveIndex(live.airlines);
  // Codes merged into another airline (e.g. 2P → philippine-airlines) are never added as airlines.
  const mergedInto = new Map(airlines.flatMap((a) => (a.mergedIata ?? []).map((c) => [c, a.id])));
  // Only terminals that exist in our data (T1–T3; Terminal 4 is closed) can ever be assigned.
  const knownTerminals = new Set(airport.terminals.map((t) => t.id));

  const drift = [];
  const review = [];
  const stale = [];
  const confirmed = [];
  const matchedLive = new Set();

  const rowsByAirline = new Map();
  for (const as of airport.assignments) {
    if (!rowsByAirline.has(as.airline)) rowsByAirline.set(as.airline, []);
    rowsByAirline.get(as.airline).push(as);
  }

  for (const [airlineId, rows] of rowsByAirline) {
    const airline = airlineById.get(airlineId);
    if (!airline || airline.type === 'cargo') continue;
    const hit = findLive(index, airline);
    if (!hit) {
      stale.push({ airline: airline.name, code: airline.iata || '(none)', dbTerminal: rows.map((r) => r.terminal).join(' / ') });
      continue;
    }
    matchedLive.add(hit.code.toUpperCase());
    for (const code of liveCodesFor(index, airline)) matchedLive.add(code);
    const liveIds = hit.terminals.map(liveToId).filter((t) => t && knownTerminals.has(t));

    if (rows.length > 1 || hit.terminals.length > 1) {
      // Split domestic/international rows or an airline listed under several terminals:
      // one live row can't decide each flight type, so flag disagreements for a human.
      const dbIds = rows.map((r) => r.terminal);
      if (!dbIds.every((t) => liveIds.includes(t))) {
        review.push({ airline: airline.name, dbTerminal: dbIds.join(' / '), liveTerminal: hit.terminals.join(' / '), reason: 'split rows / several live terminals' });
      }
      continue;
    }

    const row = rows[0];
    const expected = liveIds[0];
    if (!expected) continue;
    if (row.terminal !== expected) {
      drift.push({ airline: airline.name, dbTerminal: row.terminal, officialTerminal: expected });
      if (WRITE) {
        row.terminal = expected;
        row.source = nnicSource();
        if (row.status !== 'disputed') row.status = 'confirmed';
      }
    } else if (daysSince(row.source.checkedOn) > STAMP_MAX_AGE_DAYS || row.source.url !== NNIC_URL) {
      confirmed.push(airline.name);
      if (WRITE) {
        row.source = nnicSource();
        if (row.status !== 'disputed') row.status = 'confirmed';
      }
    }
  }

  const merged = live.airlines
    .filter((a) => mergedInto.has(a.code.toUpperCase()))
    .map((a) => ({ airline: a.name, code: a.code, mergedInto: mergedInto.get(a.code.toUpperCase()) }));
  const missing = live.airlines
    .filter((a) => a.terminals.length === 1 && !matchedLive.has(a.code.toUpperCase()) && !mergedInto.has(a.code.toUpperCase()))
    .map((a) => ({ airline: a.name, code: a.code, officialTerminal: liveToId(a.terminals[0]), cargo: isCargoCarrier(a.name) ? 'yes (never auto-added)' : '' }))
    .map((m) => (knownTerminals.has(m.officialTerminal) ? m : { ...m, unknownTerminal: 'yes (never auto-added)' }));

  console.log('\n==================================================');
  console.log(`Total Mismatched Discrepancies: ${drift.length}`);
  console.log(`Total Missing Airlines Found: ${missing.length}`);
  console.log(`In DB but not on live list (possibly no longer serve MNL): ${stale.length}`);
  console.log(`Rows (re)confirmed by the live list: ${confirmed.length}`);
  console.log('==================================================\n');

  if (stale.length) {
    console.log('⚠️  Possibly no longer serving MNL (report only, never auto-removed).');
    console.log('    Check each one: seasonal or renamed airlines can drop off the list temporarily.');
    console.table(stale);
  }
  if (review.length) {
    console.log('Needs manual review (not auto-patched):');
    console.table(review);
  }
  if (drift.length) console.table(drift);
  if (missing.length) console.table(missing);
  if (merged.length) {
    console.log('ℹ️  Live entries under a merged code (counted as the airline they were merged into, never added):');
    console.table(merged);
  }

  if (!WRITE) {
    console.log('Dry run: nothing written. Re-run with --write to patch/stamp (add --add-missing to add new airlines).');
    if (process.argv.includes('--strict') && (drift.length || missing.length)) process.exitCode = 2;
    return;
  }

  if (ADD_MISSING) {
    for (const m of missing) {
      if (m.cargo) {
        console.log(`⏭️  Skipped "${m.airline}" (${m.code}): looks like a cargo/freighter operator.`);
        continue;
      }
      if (m.unknownTerminal) {
        console.log(`⏭️  Skipped "${m.airline}" (${m.code}): terminal "${m.officialTerminal}" is not in ${AIRPORT_FILE}.`);
        continue;
      }
      let airline = airlines.find((a) => a.iata === m.code);
      if (!airline) {
        let id = slugify(m.airline);
        if (airlineById.has(id)) id = `${id}-${m.code.toLowerCase()}`;
        airline = { id, name: m.airline, iata: m.code, icao: null, type: 'passenger', website: null, checkInCloseMins: null, aliases: [], indexable: false };
        airlines.push(airline);
        airlineById.set(id, airline);
      }
      airport.assignments.push({
        airline: airline.id, flightType: 'any', terminal: m.officialTerminal,
        effectiveFrom: null, effectiveTo: null, exceptions: [], notes: '',
        source: nnicSource(), status: 'confirmed',
      });
      console.log(`✨ Added "${m.airline}" (${m.code}) at ${m.officialTerminal}`);
    }
    airlines.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }

  writeJson(AIRPORT_FILE, airport);
  writeJson(AIRLINES_FILE, airlines);
  console.log('\n💾 Done. Run `npm run validate` before opening a PR.');
}

if (import.meta.url === `file://${process.argv[1]}`) runAudit();
