#!/usr/bin/env node
// scripts/migrate-legacy-data.mjs — ONE-OFF conversion of the legacy hubs/*/*-database.js
// arrays into data/airlines.json + data/airports/{mnl,bkk,dmk}.json (docs/PHASE2-PLAN.md §2.1).
// Kept in the repo for traceability. Reads the legacy files from git (LEGACY_REF, default
// origin/main) so it still works after hubs/ is deleted.
//
// Rules (from the Phase 2 brief):
// - No invented sources/dates/check-in areas: rows without a recorded source are
//   status "unverified", source.url "", checkedOn null.
// - MNL rows auto-appended by the NNIC scraper get the NNIC URL + checkedBy "auto-scrape",
//   checkedOn null (date unknown).
// - "(Domestic)"/"(International)" in names → flightType.
// - Human-written notes kept verbatim; the scraper's boilerplate note is dropped.
// - Disputed rows keep their values, status "disputed".
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const LEGACY_REF = process.env.LEGACY_REF || 'origin/main';
const NNIC_URL = 'https://newnaia.com.ph/flights/airline-information';
const AUTO_NOTE = 'Auto-appended from live official source.';
const CHECKED = '2026-12-02';

// Rows deliberately not migrated / later removed (decided by the site owner).
// check-migration.mjs uses this list so intentional removals aren't reported as missing.
export const EXCLUDED = [
  { hub: 'mnl', code: '3K', reason: 'Jetstar Asia ceased operations on 31 July 2025 (https://www.jetstar.com/au/en/jetstar-asia-information)' },
  { hub: 'bkk', code: 'XJ', reason: 'Thai AirAsia X moved all operations back to Don Mueang from 1 Oct 2024 (https://newsroom.airasia.com/news/thai-airasia-x-to-move-all-flight-operations-back-to-don-mueang-airport-from-1-october-2024); removed 2026-12-03' },
];
// Values kept unchanged but flagged for the owner (docs/DATA-QUESTIONS.md).
const DISPUTED = new Set(['bkk:XJ:any', 'dmk:XJ:any', 'bkk:BA:any', 'dmk:PG:domestic']);
// One airline per IATA code; canonical display name + aliases where spellings differed.
const NAME_OVERRIDES = {
  JQ: { name: 'Jetstar Airways', aliases: ['Jetstar'] },
  JX: { name: 'STARLUX Airlines', aliases: ['Starlux Airlines'] },
};
export const TERMINAL_IDS = {
  mnl: { 'Terminal 1': 'T1', 'Terminal 2': 'T2', 'Terminal 3': 'T3' },
  bkk: { 'Main Terminal': 'MAIN', 'SAT-1 Concourse': 'SAT1' },
  dmk: { 'Terminal 1': 'T1', 'Terminal 2': 'T2' },
};

export function legacyRows(ref = LEGACY_REF) {
  const rows = [];
  for (const hub of ['mnl', 'bkk', 'dmk']) {
    const src = execFileSync('git', ['show', `${ref}:hubs/${hub}/${hub}-database.js`], { encoding: 'utf8' });
    const start = src.indexOf('[', src.search(/const\s+\w+\s*=\s*\[/));
    const end = src.indexOf('];', start);
    const arr = new Function(`return ${src.slice(start, end + 1)}`)();
    arr.forEach((r, i) => rows.push({ hub, index: i, ...r }));
  }
  return rows;
}

export function splitFlightType(name) {
  const m = /\s*\((Domestic|International)\)\s*$/.exec(name);
  return m ? { base: name.slice(0, m.index), flightType: m[1].toLowerCase() } : { base: name, flightType: 'any' };
}

export function slugify(name) {
  return name
    .replace(/\s*\([^)]*\)/g, '') // drop "(ANA)", "(JAL)"
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const emptySource = () => ({ url: '', kind: '', checkedOn: null, checkedBy: null });

function buildAirlines(rows) {
  const byCode = new Map();
  for (const r of rows) {
    const { base } = splitFlightType(r.name);
    if (!byCode.has(r.code)) byCode.set(r.code, { names: [] });
    const e = byCode.get(r.code);
    if (!e.names.includes(base)) e.names.push(base);
  }
  const airlines = [];
  for (const [code, { names }] of byCode) {
    const o = NAME_OVERRIDES[code];
    const name = o ? o.name : names[0];
    if (!o && names.length > 1) throw new Error(`Unresolved name variants for ${code}: ${names.join(' / ')}`);
    airlines.push({
      id: slugify(name),
      name,
      iata: code,
      icao: null,
      type: 'passenger',
      website: null,
      checkInCloseMins: null,
      aliases: o ? o.aliases : [],
      indexable: false,
    });
  }
  // Cebu Pacific check-in close (site owner supplied source, 2026-12-02; article dated 15 Dec 2024).
  const ceb = airlines.find((a) => a.iata === '5J');
  ceb.checkInCloseMins = {
    domestic: 45,
    international: 60,
    source: {
      url: 'https://tribune.net.ph/2024/12/14/ceb-issues-peak-holiday-travel-reminders',
      title: 'Daily Tribune (Cebu Pacific advisory)',
      kind: 'news',
      checkedOn: CHECKED,
      checkedBy: 'editor',
      note: 'Counters close 45 min before domestic and 1 hour before international departures (article dated 15 Dec 2024).',
    },
  };
  airlines.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return airlines;
}

function buildAssignments(rows, airlines, hub) {
  const idByCode = Object.fromEntries(airlines.map((a) => [a.iata, a.id]));
  return rows
    .filter((r) => r.hub === hub)
    .map((r) => {
      const { flightType } = splitFlightType(r.name);
      const terminal = TERMINAL_IDS[hub][r.terminal];
      if (!terminal) throw new Error(`Unknown terminal "${r.terminal}" at ${hub}`);
      const auto = r.notes === AUTO_NOTE;
      const disputed = DISPUTED.has(`${hub}:${r.code}:${flightType}`);
      return {
        airline: idByCode[r.code],
        flightType,
        terminal,
        effectiveFrom: null,
        effectiveTo: null,
        exceptions: [],
        notes: auto ? '' : r.notes,
        source: auto
          ? { url: NNIC_URL, title: 'New NAIA (NNIC) airline information', kind: 'airport-official', checkedOn: null, checkedBy: 'auto-scrape' }
          : emptySource(),
        status: disputed ? 'disputed' : 'unverified',
      };
    });
}

// ---------- Airport metadata (copied verbatim from the pre-Astro pages) ----------
const editorial = (note) => ({ url: '', kind: 'editorial', checkedOn: null, checkedBy: null, note });

const processDefaults = {
  deplaneMins: 15,
  deplaneNote: 'About 10 minutes with an air bridge, 20+ minutes from a remote stand.',
  arrivalImmigrationMins: 45,
  baggageMins: 30,
  sameTerminalTransferMins: 10,
  checkInClose: { domestic: 45, international: 60 },
  source: editorial(
    'Editorial defaults. Deplane 15 min and check-in close 45 min domestic / 60 min international approved by the site owner on 2026-12-02. Arrival immigration 45 min, baggage 30 min and same-terminal transfer 10 min carried over from the previous calculator config (connection-config.js).'
  ),
};

const SHUTTLE_SOURCES = [
  {
    url: 'https://www.thailand.go.th/issue-focus-detail/001_01_090',
    title: 'Thailand.go.th',
    kind: 'government',
    checkedOn: CHECKED,
    checkedBy: 'site owner',
    note: 'Free BKK↔DMK shuttle: hours, frequency, eligibility, pick-up points, journey time.',
  },
  {
    url: 'https://donmueang.airportthai.co.th/service/way-to-airport/detail/95',
    title: 'Don Mueang Airport (AOT)',
    kind: 'airport-official',
    checkedOn: CHECKED,
    checkedBy: 'site owner',
    note: 'Free BKK↔DMK shuttle details.',
  },
];

const AIRPORTS = {
  mnl: {
    id: 'mnl',
    iata: 'MNL',
    name: 'Ninoy Aquino International Airport',
    shortName: 'Manila NAIA',
    slug: 'manila-naia-airport',
    city: 'Manila',
    country: 'PH',
    operator: 'New NAIA Infra Corp (NNIC)',
    timezone: 'Asia/Manila',
    avionioCode: 'mnl',
    terminals: [
      { id: 'T1', name: 'Terminal 1', checkIn: true, tone: 't1', summary: { tag: '⚠️ Landside Transfer Only', tagTone: 'warning', role: "Legacy Foreign & Int'l Hub", transitLabel: 'Transit Note', transitText: 'Requires shuttle or taxi via public roads (no airside walkway).', highlight: "Mainly PAL Int'l, AirAsia Int'l & major foreign carriers." } },
      { id: 'T2', name: 'Terminal 2', checkIn: true, tone: 't2', summary: { tag: '💡 Strictly Domestic', tagTone: 'info', role: 'Domestic Terminal', transitLabel: 'Transit Note (from T1)', transitTransfer: 'mnl-t1-t2', highlight: 'Domestic flights, including PAL and AirAsia domestic. See the Airlines Index below for every airline at T2.' } },
      { id: 'T3', name: 'Terminal 3', checkIn: true, tone: 't3', summary: { tag: '✓ Major Hub / Walkway', tagTone: 'success', role: "Cebu Pacific Hub & Major Int'l", transitLabel: 'Transit Note', transitText: 'Direct access via Runway Manila footbridge to Newport World.', highlight: "Main hub for Cebu Pacific (Int'l/Dom) & key international airlines." } },
    ],
    transfers: [
      {
        id: 'mnl-t1-t2',
        between: [['MNL:T1', 'MNL:T2']],
        mode: 'shuttle',
        label: 'Terminal 1 ↔ Terminal 2',
        summary: 'A short shuttle ride (T1 and T2 are about 1 km apart) on the free NNIC inter-terminal shuttle, which runs 24/7 every 15–30 min. Allow 15–30 minutes including waiting.',
        minMins: 15,
        maxMins: 30,
        planMins: 30,
        facts: [],
        sources: [
          { url: 'https://newsroom.airasia.com/stories/2026/3/28/airasia-philippines-is-all-set-for-its-international-operations-transfer-to-naia-t1-in-time-for-the-holy-week-travel-peak', title: 'AirAsia Newsroom', kind: 'news', checkedOn: CHECKED, checkedBy: 'site owner', note: '24/7 free NNIC shuttle linking T1/T2/T3.' },
          { url: 'https://insiderph.com/airasia-completes-naia-terminal-1-shift-for-global-flights', title: 'InsiderPH', kind: 'news', checkedOn: CHECKED, checkedBy: 'site owner', note: 'Shuttle every 15–30 min.' },
          { url: '', kind: 'user-report', checkedOn: CHECKED, checkedBy: 'site owner', note: 'T1 and T2 about 1 km apart; allow 15–30 min including waiting.' },
        ],
        status: 'confirmed',
      },
      {
        id: 'mnl-t1-t2-to-t3',
        between: [['MNL:T1', 'MNL:T3'], ['MNL:T2', 'MNL:T3']],
        mode: 'road',
        label: 'Terminal 1/2 ↔ Terminal 3',
        summary: 'about 30–60 minutes by Grab or taxi (estimate, depends on traffic)',
        minMins: 30,
        maxMins: 60,
        planMins: 60,
        facts: [],
        sources: [editorial('Editorial estimate, no official figure found.')],
        status: 'unverified',
      },
    ],
  },
  bkk: {
    id: 'bkk',
    iata: 'BKK',
    name: 'Suvarnabhumi Airport',
    shortName: 'Bangkok Suvarnabhumi',
    slug: 'bangkok-suvarnabhumi-airport',
    city: 'Bangkok',
    country: 'TH',
    operator: 'Airports of Thailand (AOT)',
    timezone: 'Asia/Bangkok',
    avionioCode: 'bkk',
    terminals: [
      { id: 'MAIN', name: 'Main Terminal', checkIn: true, tone: 't1', summary: { tag: '💡 Central Hub', tagTone: 'info', role: 'Check-in, Arrivals & Full-Service', transitLabel: 'Transit Note', transitText: 'All bag drops, customs, and immigration take place here.', highlight: 'Check-in hall for all departures regardless of final gate assignment.' } },
      { id: 'SAT1', name: 'SAT-1 Concourse', checkIn: false, checkInAt: 'MAIN', tone: 't3', summary: { tag: '🚆 Allow ~20 min to SAT-1', tagTone: 'warning', role: 'Remote Satellite Gates (S101–S128)', transitLabel: 'Transit Note', transitTransfer: 'bkk-main-sat1', highlight: 'Used by select international carriers (e.g., Thai AirAsia X, Vietjet).' } },
    ],
    transfers: [
      {
        id: 'bkk-main-sat1',
        between: [['BKK:MAIN', 'BKK:SAT1']],
        mode: 'apm',
        label: 'Main Terminal ↔ SAT-1',
        summary: 'About 2 minutes on the APM train (runs 24/7, every ~3 min) from the APM station on Level B2, after security. Allow about 20 minutes from the Main Terminal to SAT-1 gates (S101–S128).',
        planMins: 20,
        facts: [
          { label: 'APM Train', text: 'About 2 minutes on the APM train (runs 24/7, every ~3 min).' },
          { label: 'Transfer Buffer', text: 'Allow about 20 minutes from the Main Terminal to SAT-1 gates (S101–S128).' },
        ],
        sources: [
          { url: 'https://suvarnabhumi.airportthai.co.th/', title: 'Suvarnabhumi Airport (AOT)', kind: 'airport-official', checkedOn: CHECKED, checkedBy: 'site owner', note: 'APM ride about 2 min, 24/7, every ~3 min; APM station on Level B2.' },
          { url: '', kind: 'airport-official', checkedOn: CHECKED, checkedBy: 'site owner', note: 'AOT guidance: allow about 20 min from the Main Terminal to SAT-1 gates.' },
        ],
        status: 'confirmed',
      },
      {
        id: 'bkk-dmk-shuttle',
        between: [['BKK:MAIN', 'DMK:T1']],
        mode: 'aot-shuttle',
        label: 'Suvarnabhumi (BKK) ↔ Don Mueang (DMK)',
        summary: 'Free AOT shuttle bus, 05:00–24:00, about every 30 minutes; about 45–60+ minutes depending on traffic.',
        minMins: 45,
        maxMins: 90,
        planMins: 90,
        facts: [
          { label: 'Free AOT Shuttle Bus', text: 'Runs 05:00–24:00, about every 30 minutes.' },
          { label: 'Who Can Ride', text: 'You must show a boarding pass or ticket for an onward flight from the other airport (within 24 hours).' },
          { label: 'BKK → DMK Pick-up', text: 'Suvarnabhumi Main Terminal, Level 2, Gate 3.' },
          { label: 'DMK → BKK Pick-up', text: 'Don Mueang Terminal 1 (International), Level 1, Gate 6.' },
          { label: 'Journey Time', text: 'About 45–60+ minutes depending on traffic.' },
        ],
        advice: {
          label: 'Our recommendation for BKK↔DMK with checked bags',
          text: 'allow at least 3.5–4 hours.',
          source: editorial('Editorial estimate: deplane + immigration + bags + shuttle wait (up to 30 min) + 45–60+ min trip + check-in close.'),
        },
        sources: SHUTTLE_SOURCES,
        status: 'confirmed',
      },
    ],
  },
  dmk: {
    id: 'dmk',
    iata: 'DMK',
    name: 'Don Mueang International Airport',
    shortName: 'Bangkok Don Mueang',
    slug: 'bangkok-don-mueang-airport',
    city: 'Bangkok',
    country: 'TH',
    operator: 'Airports of Thailand (AOT)',
    timezone: 'Asia/Bangkok',
    avionioCode: 'dmk',
    terminals: [
      { id: 'T1', name: 'Terminal 1', checkIn: true, tone: 't1', summary: { tag: '✈️ International', tagTone: 'info', role: 'International Departures & Arrivals', transitLabel: 'Transit Note', transitText: 'Directly connected to T2 via an internal covered walkway.', highlight: "Main hub for AirAsia Int'l, Thai Lion Air Int'l & regional LCCs." } },
      { id: 'T2', name: 'Terminal 2', checkIn: true, tone: 't2', summary: { tag: '🇹🇭 Domestic', tagTone: 'success', role: 'Domestic Flights', transitLabel: 'Transit Note', transitTransfer: 'dmk-t1-t2', highlight: 'Handles domestic AirAsia, Nok Air, and Thai Lion Air.' } },
    ],
    transfers: [
      {
        id: 'dmk-t1-t2',
        between: [['DMK:T1', 'DMK:T2']],
        mode: 'walk',
        label: 'Terminal 1 ↔ Terminal 2',
        summary: '3–5 min indoor walk from T1.',
        minMins: 3,
        maxMins: 5,
        planMins: 5,
        facts: [],
        sources: [editorial('Editorial estimate (kept as-is by the site owner, 2026-12-02); no source recorded.')],
        status: 'unverified',
      },
    ],
  },
};

function stableAirport(meta, assignments) {
  // Fixed key order keeps diffs from the weekly audit job readable.
  return {
    id: meta.id, iata: meta.iata, name: meta.name, shortName: meta.shortName, slug: meta.slug,
    city: meta.city, country: meta.country, operator: meta.operator, timezone: meta.timezone,
    avionioCode: meta.avionioCode, terminals: meta.terminals, transfers: meta.transfers,
    processDefaults, assignments, faqs: [], updatedAt: null,
  };
}

function main() {
  const all = legacyRows();
  const excluded = all.filter((r) => EXCLUDED.some((x) => x.hub === r.hub && x.code === r.code));
  const rows = all.filter((r) => !excluded.includes(r));
  const airlines = buildAirlines(rows);
  mkdirSync('data/airports', { recursive: true });
  writeFileSync('data/airlines.json', JSON.stringify(airlines, null, 2) + '\n');
  for (const hub of ['mnl', 'bkk', 'dmk']) {
    const doc = stableAirport(AIRPORTS[hub], buildAssignments(rows, airlines, hub));
    writeFileSync(`data/airports/${hub}.json`, JSON.stringify(doc, null, 2) + '\n');
  }
  console.log(`Legacy rows: ${all.length}; excluded: ${excluded.length} (${excluded.map((r) => `${r.hub}:${r.code}`).join(', ')}); migrated: ${rows.length}; airlines: ${airlines.length}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
