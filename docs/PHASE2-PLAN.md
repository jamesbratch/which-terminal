# Phase 2 plan: Astro migration, data model and URL scheme

Status: **PLAN ONLY, awaiting approval.** Nothing below has been implemented.
Branch: `phase-2-astro`, created from `origin/main` @ `7855bea` (Phase 1 merged; `staging` has identical content).
Based on: `docs/AUDIT.md` §3.2, §3.4, §4, §5 and the Phase 2 brief.

---

## 0. Preconditions and versions

| Item | Plan | Basis |
|---|---|---|
| Node.js locally | **Not installed on this Mac.** I need to install Node 24 to build (proposed: `brew install node@24`, or `fnm`). I'll ask before installing. | `node: command not found` |
| `.node-version` | `24.x.y`, pinned to an exact patch (the latest 24.x at implementation time). Exact version, because the docs don't say whether a bare `24` is accepted. | Cloudflare Pages build image page (modified 2026-11-28): default Node **22.23.4**; supported versions **"Any version"** via `.nvmrc`/`.node-version`/`NODE_VERSION`; codenames and `package.json` `engines` are *not* honoured. Your brief says 24 unless a newer one is confirmed. "Any version" technically covers 26, but nothing names it, so I'm staying on 24 (an LTS line). |
| Astro | Latest stable 7.x at implementation time, pinned exactly in `package-lock.json`. | A search shows `astro@7.4.2` (21 Oct 2026) raised the minimum Node to 22.23.4. Node 24 satisfies that. I'll re-check the exact version with `npm view astro version` before installing. |
| Dependencies | `astro`, `@astrojs/sitemap`. **Nothing else.** Zod comes from `astro/zod`. No Tailwind, no UI framework, no TS runner (Node 24 runs `.ts` directly via type-stripping). | Brief |
| Puppeteer | **Not** added to `package.json`. Otherwise every Cloudflare build would download Chromium. The workflow keeps installing it ad hoc. | Build speed |

---

## 1. File structure (after migration)

```
astro.config.mjs            output:'static', site:'https://whichterminal.com',
                            build.format:'file', trailingSlash:'never', integrations:[sitemap(...)]
package.json                scripts: dev, build, preview, validate (+ "check:migration", one-off)
package-lock.json
.node-version               24.x.y
tsconfig.json               extends astro/tsconfigs/strict

data/                       ← data separated from code (single source of truth)
  airlines.json             one record per carrier, keyed by stable id (slug)
  airports/mnl.json
  airports/bkk.json
  airports/dmk.json

src/
  content.config.ts         content collections: airlines (file loader), airports (glob loader)
  lib/schema.ts             zod schemas (imported by content.config.ts AND scripts/validate-data.ts)
  lib/data.ts               joins/lookups: assignmentsForAirport, airportsForAirline,
                            hasShownSource(), isIndexable(), resolveTerminal(airport, airline, type)
  lib/calculator.ts         pure function: buildTimeline(input, data) → steps, margin, risk
                            (no DOM; the same file is bundled for the browser)
  layouts/BaseLayout.astro  <head> (title, description, canonical, OG/Twitter, robots, JSON-LD),
                            header, footer, global CSS, pwa-status script
  components/
    SiteHeader.astro  SiteFooter.astro  Breadcrumbs.astro  JsonLd.astro
    TerminalSummary.astro   (cards rendered from airport.terminals)
    AirlineDirectory.astro  (pre-rendered list + filter pills + search box)
    AirlineCard.astro       (name, IATA, terminal tag, notes, optional "Last checked · Source")
    TransferFacts.astro     (renders airport.transfers with their sources)
    DeparturesBoard.astro   (Avionio iframe, title, loading="lazy", offline placeholder)
    Calculator.astro        (accessible form + timeline output; data inlined as JSON)
    HubCards.astro          (homepage)
  content/guides/           airport prose (markdown), one file per airport, rendered
                            inside the airport page. Wording is copied from today's guide
                            boxes; numbers come from data via TransferFacts, so they aren't duplicated.
  pages/
    index.astro
    [airport].astro         getStaticPaths → manila-naia-airport, bangkok-suvarnabhumi-airport,
                            bangkok-don-mueang-airport
    airline/[slug].astro    one page per PASSENGER airline
    tools/self-transfer-calculator.astro
    about.astro  contact.astro  privacy.astro  404.astro
    sw.js.ts                generates /sw.js at build time with a per-build cache name
  scripts/                  client-side TS, bundled and minified by Astro (small, deferred)
    directory-filter.ts     search + filter pills over the pre-rendered list; keeps ?q= / ?t=
    global-search.ts        homepage search over a compact inlined index
    calculator-ui.ts        wires the form to lib/calculator.ts
    pwa-status.ts           SW registration + "Works Offline" badge (Phase 1 logic)
  styles/global.css         today's style.css, unchanged, plus classes replacing repeated inline styles

public/
  _redirects  robots.txt  site.webmanifest  assets/(logo, favicon, icons)

scripts/                    Node tooling (not shipped)
  validate-data.ts          npm run validate
  migrate-legacy-data.mjs   one-off: hubs/*-database.js → data/*.json (committed for traceability)
  check-migration.mjs       one-off: old rows vs new data/dist, prints the per-airport count table
  scrape-terminals.js       logic unchanged; T4 handling and cargo filter kept
  audit-db.js               rewritten to read/patch data/airports/mnl.json + data/airlines.json

docs/  AUDIT.md  PHASE2-PLAN.md  DATA-QUESTIONS.md (new)
```

**Removed at the end** (only after build, redirects and checks pass): `hubs/` (HTML and `*-database.js`), root `*.html`, `style.css`, `sw.js`, `connection-*.js`, `scripts/pwa-status.js`, `scripts/lib/db-utils.js`, `sitemap.xml` (replaced by `@astrojs/sitemap`), `data/bkk-dmk-verification.json` (empty placeholder, superseded), `_redirects` (moves to `public/`).

**Why `build.format: 'file'` + `trailingSlash: 'never'`:** Astro emits `manila-naia-airport.html`, and Cloudflare Pages serves it at `/manila-naia-airport`, the same extensionless behaviour you have today. With `'directory'`, Pages would 308-redirect to a trailing slash, and canonicals would need slashes.

---

## 2. Data model

The schema follows AUDIT.md §4, with small additions marked ★. It is defined once in `src/lib/schema.ts`.

```ts
// data/airlines.json  — { [id]: Airline }   (id === slug, stable, kebab-case)
Airline = {
  id: string,                 // "cebu-pacific"
  name: string,               // canonical display name
  iata: string | null,        // "5J"
  icao: string | null,        // null unless known (none recorded today)
  type: "passenger" | "cargo",
  website: string | null,     // null (none recorded today)
  checkInCloseMins: { domestic?: number, international?: number } | null,  // null today
  aliases: string[]           // ★ other spellings seen in old data, used by search + scraper matching
}

// data/airports/{mnl,bkk,dmk}.json
Airport = {
  id: "mnl" | "bkk" | "dmk", iata: "MNL", name, shortName ★, slug, city, country, operator, timezone,
  avionioCode ★: "mnl",                          // departures widget
  terminals: [{ id, name, checkIn: boolean, role ★, summary ★, accessFrom?, accessNote? }],
  transfers: [Transfer],                          // terminal-pair and inter-airport matrix
  processDefaults ★: {                            // calculator step durations (see §5)
    deplaneMins, arrivalImmigrationMins, baggageMins,
    checkInClose: { domestic, international },
    source: Source
  },
  assignments: [Assignment],
  faqs: [],                                       // empty: no visible FAQ yet, so no FAQ schema
  updatedAt: string | null
}

Transfer = {
  from: "BKK:MAIN", to: "BKK:SAT1",               // ★ airport-qualified terminal refs, so
                                                  //   BKK:MAIN → DMK:T1 works across airports
  mode: "apm" | "walk" | "shuttle" | "aot-shuttle" | "road",
  minMins?, typicalMins, maxMins?,
  details ★: { hours?, frequency?, pickup?, eligibility?, distance? },
  advice ★?: string,                              // e.g. "allow at least 3.5–4 hours with checked bags"
  source: Source[] ★,                             // array: several sources back some values
  status: "confirmed" | "unverified" | "disputed"
}

Assignment = {
  airline: "<airline id>",
  flightType: "domestic" | "international" | "any",
  terminal: "<terminal id>",
  checkInTerminal?: string, checkInArea?: string, // only where recorded (none today)
  effectiveFrom: null, effectiveTo: null,
  exceptions: [],
  notes: string,                                  // human-written notes, kept verbatim
  source: { url: string, kind: "airport-official"|"airline-official"|"observed"|"user-report"|"editorial"|"",
            checkedOn: string | null, checkedBy: string | null },
  status: "confirmed" | "unverified" | "disputed"
}
```

**Display rule:** a row shows `Last checked {date} · Source` only when `source.url` is non-empty **and** `checkedOn` is set. Otherwise nothing is shown: no "unverified" badges. Disputed rows render like any other row (see open question Q3).

### 2.1 Migration mapping (from the current `hubs/*/*-database.js`)

Current data: **148 rows** (MNL 57, BKK 71, DMK 20) → **91 unique airlines**, all passenger.

| Old field | New location | Rule |
|---|---|---|
| `name` | `airlines[id].name` + `aliases` | Strip `" (Domestic)"`/`" (International)"`. Name variants for one IATA code are merged: **JQ** "Jetstar" (MNL) / "Jetstar Airways" (BKK) → name "Jetstar Airways", alias "Jetstar". **JX** "STARLUX Airlines" / "Starlux Airlines" → "STARLUX Airlines". Both are listed in DATA-QUESTIONS for you to confirm. |
| `(Domestic)`/`(International)` in name | `assignment.flightType` | 14 rows (PR×2, 2P, Z2×2 at MNL; VZ×2 at BKK; FD×2, DD×2, SL×2, PG at DMK). All other rows → `"any"`. |
| `code` | `airlines[id].iata` | All 91 codes are distinct across carriers; no `XX` codes are present. |
| — | `airlines[id].id` | Slug of the canonical name: `cebu-pacific`, `philippine-airlines`, `pal-express`, `all-nippon-airways-ana` → **`all-nippon-airways`** (parenthetical abbreviations dropped from slugs; the display name keeps them). The build fails on any duplicate id. |
| `terminal` | `assignment.terminal` (terminal id) | MNL `Terminal 1/2/3` → `T1/T2/T3`; BKK `Main Terminal` → `MAIN`, `SAT-1 Concourse` → `SAT1`; DMK `Terminal 1/2` → `T1/T2`. |
| `tag` | dropped | It was a CSS colour class. Colour now comes from the terminal id (same colours as today). |
| `hubName`, `hubCode`, `link` | dropped | Derived from the airport file. |
| `notes` | `assignment.notes` | Kept verbatim. The 12 MNL rows with `"Auto-appended from live official source."` → `notes: ""` (not human-written). |
| — | `assignment.source` / `status` | **MNL auto-appended rows (12):** `url` = `https://newnaia.com.ph/flights/airline-information`, `kind: "airport-official"`, `checkedBy: "auto-scrape"`, `checkedOn: null`, `status: "unverified"`. **Every other row (136):** `url: ""`, `kind: ""`, `checkedOn: null`, `checkedBy: null`, `status: "unverified"`. **Disputed (unchanged values, status `"disputed"`):** XJ@BKK, XJ@DMK, BA@BKK, PG@DMK. No sources or dates are invented, so **no row will show a "Last checked" line after migration.** |
| — | `airlines[id].type` | `"passenger"` for all 91 (Hong Kong Air Cargo was removed in Phase 1). The schema still supports `"cargo"`. Cargo airlines are excluded from every page, the search index, the calculator and the sitemap. |

I can't tell from the repo which non-auto-appended MNL rows the weekly scraper has *confirmed*. The workflow keeps no record, so those rows stay `unverified`. From Phase 2 on, the weekly job writes the run date for rows it confirms (§6).

### 2.2 Transfers and process values moved out of HTML comments and `connection-config.js`

| Airport | Transfer | Values | Source / status |
|---|---|---|---|
| BKK | MAIN ↔ SAT1 | APM ~2 min, 24/7, every ~3 min; station Level B2; allow ~20 min to S101–S128 | `suvarnabhumi.airportthai.co.th` + "AOT guidance (allow 20 min)", checkedOn **2026-12-02**, confirmed |
| BKK/DMK | BKK:MAIN ↔ DMK:T1 | Free AOT shuttle 05:00–24:00, ~every 30 min, 45–60+ min; pick-up BKK L2 Gate 3, DMK T1 (Intl) L1 Gate 6; onward ticket within 24 h | `thailand.go.th/issue-focus-detail/001_01_090` + `donmueang.airportthai.co.th/service/way-to-airport/detail/95`, checkedOn **2026-12-02**, confirmed. Stored once in `bkk.json`; the DMK page and calculator read it from there. |
| BKK/DMK | advice on that transfer | "Our recommendation … with checked bags: allow at least 3.5–4 hours" | `kind: "editorial"` (deplane + immigration + bags + wait + trip + check-in close), url empty, checkedOn null |
| MNL | T1 ↔ T2 | Free NNIC shuttle 24/7, every 15–30 min; ~1 km; allow 15–30 min incl. waiting | AirAsia newsroom + InsiderPH, checkedOn **2026-12-02**, confirmed. "1 km" and "15–30 min allow" are recorded as `kind: "user-report"` (confirmed by you). |
| MNL | T1/T2 ↔ T3 | about 30–60 min by Grab/taxi | `kind: "editorial"`, "no official figure found", url empty, checkedOn null, unverified |
| DMK | T1 ↔ T2 | "3–5 min indoor walk" (today's page text) | no source → `editorial`, unverified (see Q6) |
| all | same-terminal transfer | 10 min (from `connection-config.js`) | `editorial`, unverified |

---

## 3. URLs and redirects

### 3.1 New pages

| URL | Source | Indexed / in sitemap |
|---|---|---|
| `/` | `index.astro` | yes |
| `/manila-naia-airport` | `[airport].astro` | yes |
| `/bangkok-suvarnabhumi-airport` | `[airport].astro` | yes |
| `/bangkok-don-mueang-airport` | `[airport].astro` | yes |
| `/airline/[slug]` (91 pages) | `airline/[slug].astro` | **indexed only if the airline has human-written notes at ≥2 airports: 43 airlines today.** The other 48 get `noindex,follow` and stay out of the sitemap. |
| `/tools/self-transfer-calculator` | page | proposed **yes**, with a short explainer of the method (Q4) |
| `/about`, `/contact`, `/privacy` | pages (same content as now) | yes |
| 404 | `404.astro` → `dist/404.html` | no (`noindex`, excluded) |

No KUL pages and no `/guides` pages.

### 3.2 `public/_redirects` (all 301)

| From | To |
|---|---|
| `/hubs/mnl/mnl` · `/hubs/mnl/mnl.html` · `/mnl` | `/manila-naia-airport` |
| `/hubs/bkk/bkk` · `/hubs/bkk/bkk.html` · `/bkk` · `/bkk.html` ★ | `/bangkok-suvarnabhumi-airport` |
| `/hubs/dmk/dmk` · `/hubs/dmk/dmk.html` · `/dmk` · `/dmk.html` ★ | `/bangkok-don-mueang-airport` |
| `/home` · `/index.html` | `/` |
| `/about.html` · `/contact.html` · `/privacy.html` | `/about` · `/contact` · `/privacy` |

★ `/bkk.html` and `/dmk.html` were the canonicals before Phase 1, so they may be in Google's index.

**Coverage check:** a script compares every `<loc>` in today's `sitemap.xml` and the pre-Phase-1 sitemap (from git history) with `_redirects`/the new pages, and fails if any old URL is unhandled. Query strings (`?q=`, `?t=`) still work on the new airport pages. Whether Cloudflare carries the query through the 301 gets checked on the preview.

---

## 4. Pages, SEO, performance

- **BaseLayout** props: `title`, `description`, `path`, `noindex?`, `breadcrumbs`, `jsonLd?`.
  - Title format `"{Page} — WhichTerminal"`. Home: `"Southeast Asia Airport Terminal Finder — WhichTerminal"`.
  - Canonical: `https://whichterminal.com{path}`, no trailing slash.
  - OG: `og:title`, `og:description`, `og:url`, `og:type`, `og:site_name`, and `twitter:card=summary`. **No `og:image`** until a real image exists.
- **JSON-LD:**
  - Home: `WebSite` (name and url only; no SearchAction, because search is client-side) and `Organization` (name, url, logo `/assets/logo.png`).
  - `BreadcrumbList` on every page except 404.
  - Airport pages: `Airport` with `name`, `iataCode`, `url` and `address` (`addressLocality`, `addressCountry`). No geo coordinates (not in our data).
  - No FAQ schema.
- **Pre-rendering:**
  - Airport pages render the full airline directory as HTML. The client script only filters (hide/show) and handles `?q=`/`?t=`.
  - Airline pages, terminal cards, transfer facts and guide prose are all static.
  - Check: `grep` `dist/*.html` for every airline name with JS disabled (§8).
- **Design parity:** `style.css` is copied verbatim to `src/styles/global.css`. Repeated inline `style=""` attributes become classes with the same declarations. Markup and class names stay as close to today's as possible. Visual check: old site vs preview screenshots (Q8).
- **Performance budget:**
  - CSS stays one file. Astro inlines it if small, otherwise emits it hashed.
  - Client JS: one small deferred module per page type (no framework). Calculator data is inlined as compact JSON on pages that have the calculator: BKK+DMK on both Bangkok pages, all three on the tool page.
  - The logo keeps explicit width/height (fixing the 866×288 vs 180×40 aspect mismatch noted in the audit, to keep CLS at 0).
  - The Avionio iframe stays `loading="lazy"`.
- **Sitemap:** `@astrojs/sitemap` with a `filter` excluding 404 and noindex airline pages. `robots.txt` stays (in `public/`) and points at `/sitemap-index.xml`. ★ The Astro plugin's output name differs from today's `sitemap.xml`, so I'll add a `/sitemap.xml → /sitemap-index.xml` 301 so Search Console keeps working.
- **Departures board:** same Avionio iframe, labelled "Departures board (via Avionio)", with `title` and `loading="lazy"`, plus the offline placeholder.

---

## 5. Calculator

**Inputs** (all with `<label for>`; result region `aria-live="polite"`):
- Airport scope (tool page only: Manila / Bangkok BKK+DMK)
- Incoming airline + inbound type (domestic/international)
- Outgoing airline + outbound type
- Layover hours/minutes (validated: 0–48 h, 0–59 min)
- Checked bags (yes/no)

**Option values:** `"{airportId}:{airlineId}"`, e.g. `"dmk:thai-airasia"`, never array indices. The terminal is resolved from the selected *type*: an assignment with matching `flightType`, else `"any"`.
- Airlines with domestic/international rows now appear once in the list.
- If no assignment matches (e.g. a domestic flight picked for an airline with only an international row), the result says so instead of guessing.

**Model (critical path to the outbound check-in deadline):**

```
deplane                      processDefaults.deplaneMins
+ arrival immigration        if inbound = international       processDefaults.arrivalImmigrationMins
+ baggage reclaim            if checked bags                   processDefaults.baggageMins
+ transfer                   transfers[from→to].typicalMins    (same terminal / terminal pair / BKK↔DMK)
+ check-in close             processDefaults.checkInClose[outbound type]   (airline value if ever recorded)
= required minutes ;  buffer = layover − required
```

- Departure security/emigration happens *after* check-in and is covered by the check-in deadline, so it isn't counted twice.
- **Result:** "Estimated risk: Low/Moderate/High" by the same thresholds as today (buffer ≥50 / ≥20 / ≥0). **Buffer < 0 = "Not feasible".**
- **Timeline:** each step shows its minutes, plus a "buffer" row. Steps that don't apply are omitted.
- **Advice:** a transfer's `advice` (the 3.5–4 h recommendation) is shown under the BKK↔DMK result. A short "estimate only" note remains.
- **Where BKK↔DMK works:** both Bangkok pages and the tool page.
- **Testing:** `lib/calculator.ts` is pure, so I'll add a few table-driven checks to `npm run validate`: known inputs → expected totals and risk.

**Values I need from you (Q1, Q2):**
- `deplaneMins` is a new step with no existing value.
- The check-in deadlines by flight type: today's config uses one 45 min value (60 for cross-airport), not split by domestic/international.

Until you answer, I'll carry today's numbers (immigration 45, baggage 30, check-in 45/60) as `editorial` values, and leave the new deplane step at a placeholder that you set.

---

## 6. Scraper, audit script and workflow

| Piece | Change |
|---|---|
| `scripts/scrape-terminals.js` | Logic unchanged (still `newnaia.com.ph`, T4 dropped, validation). Only the optional standalone output path changes. |
| `scripts/audit-db.js` | Reads `data/airports/mnl.json` + `data/airlines.json` with plain `JSON.parse`, so no more `eval`/bracket-matching. Matches live rows by IATA code, then by name/aliases. **Drift:** patches `assignment.terminal` (mapped `Terminal N` → `TN`). Rows with `flightType` domestic/international that disagree go to manual review, as today. **Rows the live list confirms:** sets `source.url` = NNIC page, `kind` = airport-official, `checkedBy` = auto-scrape, **`checkedOn` = the run date** (a known date at that point), `status` = confirmed. **`--add-missing`:** adds the airline to `airlines.json` (type passenger, slug id) + an assignment (`flightType: "any"`, notes empty). The **cargo filter is kept**: cargo-looking names are skipped and reported. **Stale report:** unchanged. **BKK/DMK:** the hard-coded "static map" check is removed (it never verified anything); the report says BKK/DMK have no automated source. Writes JSON with stable key order and 2-space indent, so PR diffs stay readable. |
| `.github/workflows/terminal-audit.yml` | Same schedule, still checks out `staging` and opens a PR to `staging`. Adds `actions/setup-node` with `node-version-file: .node-version`. Runs `npm ci` then `npm install --no-save puppeteer`. Runs `npm run validate` after the audit, so a bad write fails before the PR. `add-paths`: `data/airports/mnl.json`, `data/airlines.json`. Issue text updated to point at the JSON file. |

---

## 7. Service worker

- `/sw.js` is generated at build (`src/pages/sw.js.ts`), with `CACHE_NAME = "wt-" + <build id>` (git short SHA, else a timestamp). Every deploy gets a new cache, and `activate` deletes all other caches.
- **Precache = app shell only:** `/`, the 404/offline page, the hashed CSS/JS that Astro emits (list read from the build output), `/assets/logo.png`, `/assets/favicon.png`, `/site.webmanifest`. Airport and airline pages are cached at runtime when visited.
- **Network-first** for navigations, scripts, styles and JSON. **Cache-first** only for images and Astro's content-hashed `/_astro/*` files (immutable by name, so they can't go stale).
- **Never cached:** `/data/flights/*`, `/api/*`, and cross-origin requests.
- **Stale data after a deploy:** online visitors always get the network response, and each build's new cache name evicts old entries on the next visit. An offline visitor can only see the last copy they loaded, which is the purpose of offline mode.
- `skipWaiting` + `clients.claim`. The "Works Offline" badge keeps its Phase 1 rule (shown only when a worker controls the page).
- **Old v17 cache:** existing visitors have it. The new worker at the same `/sw.js` URL replaces it and deletes the cache on activate.

---

## 8. Testing (after implementation)

1. `npm run validate`
   - **Fails on:** schema errors, duplicate airline ids, assignments pointing at unknown airlines or terminals, transfers pointing at unknown terminals, and calculator self-test failures.
   - **Warns on:** missing sources/dates, with counts per airport.
2. `npm run build`: no errors or warnings.
3. `npm run check:migration`
   - Re-parses the old `hubs/*-database.js` from git (`main`) and checks every old row (148) maps to an assignment on the right airport with the right terminal and flightType.
   - Checks each appears in `dist/<airport>.html`, and that each passenger airline has `dist/airline/<slug>.html`.
   - Prints the **count table per airport** (old rows / new assignments / rendered cards / mismatches).
4. **No-JS check:** strip `<script>` from the `dist/` airport pages and confirm every airline name and terminal is present in the HTML.
5. **Redirect coverage:** every old sitemap URL (current + pre-Phase-1) is in `_redirects` or is a live page.
6. **SEO lint:**
   - every page has exactly one `<h1>`, an absolute canonical and a title ending "— WhichTerminal"
   - noindex pages are absent from the sitemap
   - JSON-LD parses
   - no relative asset paths
7. **Preview deploy:** `npx wrangler pages deploy dist --project-name which-terminal --branch phase-2-astro`. You log in to wrangler when prompted; no dashboard changes.
   - Then `curl` the preview for status codes on every redirect, the 404, `robots.txt` and the sitemap.
   - Then a performance check (Lighthouse via `npx lighthouse` if Chrome is available locally, otherwise reported as not measured).
8. Old-vs-new screenshots of the 3 airport pages + home (Q8).

---

## 9. Commit sequence (on `phase-2-astro`, not pushed until you approve)

1. `docs: Phase 2 plan` (this file)
2. Tooling: `package.json`, lockfile, `.node-version`, `astro.config.mjs`, `tsconfig.json`, `.gitignore` (`dist/`, `.astro/`, `node_modules/`)
3. Schema + migration script + generated `data/*.json` + `docs/DATA-QUESTIONS.md`
4. `npm run validate` (+ calculator self-tests)
5. Layout, components, global CSS (design parity)
6. Airport pages + guide content + transfers
7. Airline pages + noindex rule
8. Home, about/contact/privacy, 404
9. Calculator rewrite + tool page
10. Service worker + offline badge
11. SEO: sitemap integration, JSON-LD, robots, `public/_redirects`
12. Scraper / audit-db / workflow → JSON
13. Migration check script + results
14. Remove legacy files (`hubs/`, root HTML/JS, old `style.css`, `sw.js`, `sitemap.xml`, etc.)

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| **Pushing `phase-2-astro` to GitHub may trigger a Cloudflare branch preview build with today's settings** (no build command, root output). That preview would serve the raw repo (`src/`, `package.json`), not the site. It's harmless (preview only) but confusing. | I won't push until you approve. The wrangler upload of `dist/` is the real preview. Alternatively, you exclude this branch from preview builds (a dashboard change, which you control). |
| **`wrangler pages deploy` to a Git-connected Pages project might be refused or might behave unexpectedly.** I can't confirm Cloudflare's current behaviour without trying. | If refused, I stop and ask. The fallback (a separate direct-upload project) would be a Cloudflare change I won't make without your OK. |
| **Production cutover:** merging before the build command (`npm run build`) and output dir (`dist`) are set would deploy the raw repo to production. | You change the settings at merge time (as you said). I'll put a checklist in the PR description. |
| Design drift when moving inline styles into classes | Same declarations, same markup/classes; screenshot comparison. |
| 43 indexable airline pages may still be thin (most notes are 2–4 words, e.g. "Seoul Incheon.") | The rule follows your brief. The count is reported. A stricter threshold (e.g. a minimum word count) is a one-line change (Q5). |
| **Disputed rows (XJ, BA, PG@DMK) stay visible as they are today** | Listed in `DATA-QUESTIONS.md`; no data changed (Q3). |
| `@astrojs/sitemap` filename change | Redirect `/sitemap.xml` → `/sitemap-index.xml`; resubmit in Search Console. |
| `_redirects` rules for paths that are also real files (e.g. `/about.html` now that `about.html` is emitted) | Pages already 308s `.html` → extensionless. The preview test confirms the final destination either way. |
| The weekly audit job could rewrite JSON in a different key order or format | Deterministic serializer + validate step before PR. |
| Node not installed locally | Install Node 24 with your approval (Q7). |

---

## 11. Open questions (answers needed before or during implementation)

1. **Deplane time:** what default per airport? (No existing value. I won't invent one; the step stays blank until you set it, or you approve a figure.)
2. **Check-in close:** what defaults for domestic vs international outbound? Today's config uses 45 min (same airport) and 60 min (cross-airport), not split by flight type.
3. **Disputed rows** (Thai AirAsia X at BKK *and* DMK, BA "Gatwick", Bangkok Airways at DMK): render unchanged with no marker (my default), or add a neutral "check with the airline" line?
4. **Tool page in the sitemap?** I propose yes, with a short method explainer, because it's a real tool.
5. **Airline page indexing:** keep the rule as briefed (human notes at ≥2 airports → 43 indexed), or also require a minimum note length?
6. **DMK T1↔T2 "3–5 min indoor walk"**: keep it as an editorial estimate, or do you have a source?
7. **May I install Node 24 locally** (Homebrew `node@24`)?
8. **Visual comparison:** can I use Claude in Chrome (if you have it connected) to screenshot old vs preview, or will you eyeball the preview yourself?
9. **Wrangler project name:** is the Pages project really called `which-terminal`?

### Expected contents of `docs/DATA-QUESTIONS.md` (created in commit 3)

- **Disputed:** Thai AirAsia X listed at BKK SAT-1 *and* DMK T1 with no route split; British Airways note says "London Gatwick"; "Bangkok Airways (Domestic)" at DMK T2.
- **Name merges to confirm:** JQ "Jetstar" vs "Jetstar Airways"; JX "STARLUX" vs "Starlux".
- **Possibly stale:** Jetstar Asia (3K) at MNL T3. As far as I know, Jetstar Asia ceased operations in mid-2025. Please verify; data unchanged.
- **Unsourced editorial values:** MNL T1/2↔T3 30–60 min, DMK T1↔T2 walk, same-terminal 10 min, calculator defaults, BKK↔DMK 3.5–4 h advice.
- **Coverage:** 136 of 148 rows have no source at all; the 12 auto-scraped MNL rows have a source URL but no date.
