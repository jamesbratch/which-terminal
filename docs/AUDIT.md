# WhichTerminal — Site Audit

Audit date: 2 December 2026 · Branch audited: `main` @ `f2e648a` (identical to `staging`) · Read-only: no code was changed.

Method: every tracked file was read (30 files). The live site (whichterminal.com) was checked with plain HTTP requests to see what it actually serves. Node.js is not installed on this machine, so the audit/scrape scripts and the calculator were **not executed**. Their behaviour below comes from reading the code. Where something can't be determined from the repo, this document says so.

---

## 1. Summary (biggest problems first)

1. **The live site returns the homepage, with HTTP 200, for every unknown URL.** Cloudflare Pages is serving `index.html` as a catch-all. That means `/robots.txt`, `/ads.txt`, `/terms.html`, `/bkk.html`, `/dmk.html`, `/icon-192.png`, `/assets/og-preview.png` and `/apple-touch-icon.png` all "exist" but return the homepage HTML. This is a soft-404 problem for Google and will break `ads.txt` and `robots.txt` once you add them unless you also add a `404.html`.
2. **Canonical URLs point at the wrong pages.** BKK and DMK canonicalise to `/bkk.html` and `/dmk.html`, which serve the homepage. MNL canonicalises to `/`. All three hub pages are effectively telling Google "I am the homepage", and they are the only pages with real content.
3. **`_redirects.txt` does nothing.** Cloudflare and Netlify only read a file named exactly `_redirects` (no extension), so `/bkk`, `/mnl`, `/dmk` and `/home` serve the homepage. The service worker precaches those routes, so it is caching the homepage under the wrong keys.
4. **The "Verified" and "Live" claims aren't backed by anything.** BKK and DMK say "Schedule Verified • October 2026" and "Data verified with Airports of Thailand (AOT)". However, `data/bkk-dmk-verification.json` has `verifiedOn: null, source: ""`, and the BKK/DMK "audit" compares the database against a hard-coded 8-airline map in the script itself. No entry stores a source or a last-checked date.
5. **The data model can't express what self-transfer passengers need.** There's one flat row per airline (or per airline + domestic/international, encoded in the *name*). It has no per-route or per-flight-number exceptions, no source URL and no last-checked date. Thai AirAsia X is listed at **both** BKK SAT-1 and DMK T1 with nothing to say which flights go where.
6. **The service worker serves stale data forever.** It is cache-first with no revalidation, so returning visitors never get database or JS updates until someone manually bumps `CACHE_NAME`. That is a bad fit for a site whose selling point is data accuracy. It is also the most likely cause of "the calculator shows no result" (see §3.1).
7. **The calculator has a visible bug and simplistic logic.** The breakdown prints `Immigration: undefinedm | Baggage: undefinedm` on every result. The logic ignores deplaning, arrival immigration vs departure emigration, inbound delay buffers and the difference between T1↔T2 and T1↔T3 at NAIA.
8. **AdSense blockers:** no Terms page, no cookie consent, no real `ads.txt`, very thin original content (about 100–365 words per page), and the About page promises "**zero ads**" and "ad-free".
9. **Branding and accuracy inconsistencies:** "TransitHub SEA" in the homepage footer. "MIAA Operations" is credited for Manila, but the scraper uses newnaia.com.ph (the NNIC operator). BKK says "20-Min APM Train Ride" in one place and "~3 minutes ride time" in another. A **cargo airline** (Hong Kong Air Cargo) was auto-added to the passenger directory.
10. **All content is rendered client-side.** The airline lists, which are the core answer, are injected by JavaScript from `*-database.js`. Crawlers that don't execute JS, and Google's first-wave indexing, see an empty `<div id="airlineList">`.

---

## 2. Stack and setup

| Item | Finding |
|---|---|
| Framework | None. Hand-written static HTML + vanilla JS + one CSS file. |
| Language | HTML5, ES2015+ browser JS, Node (CommonJS) for maintenance scripts. |
| Build tool | None. No `package.json`, no bundler, no build step. **There is nothing to build**, so there were no build errors or warnings to report. |
| Package versions | No dependencies are declared. The GitHub Action installs `puppeteer` ad hoc (`npm install --no-save puppeteer`, unpinned) on Node 22. |
| Hosting | **Cloudflare**, almost certainly Cloudflare Pages. The live response headers show `server: cloudflare`, and `/hubs/bkk/bkk.html` returns `308 → /hubs/bkk/bkk` (Pages "pretty URL" behaviour). Unknown paths get the SPA fallback (Pages does this when there is no `404.html`). No `wrangler.toml` or Pages config is in the repo, so the production branch and build settings live in the Cloudflare dashboard and can't be verified from code. |
| CI | `.github/workflows/terminal-audit.yml`: weekly (Mon 00:00 UTC). It checks out `staging`, scrapes newnaia.com.ph with Puppeteer, patches `hubs/*/*-database.js`, opens a PR against `staging` and raises an issue for possibly-stale airlines. |
| Run locally | `python3 -m http.server 8000` from the repo root, then open `http://localhost:8000/`. Must be served over HTTP, not `file://`, for the service worker. Note: locally, unknown paths 404 properly, unlike production. |
| Maintenance scripts | `node scripts/audit-db.js` (dry run) / `--write` / `--add-missing`. Needs `npm i puppeteer`. Not run during this audit (Node isn't installed). |

### Folder structure

```
/                      index.html, about.html, contact.html, privacy.html, style.css, sw.js,
                       connection-config.js, connection-calculator.js, sitemap.xml,
                       manifest.json + site.webmanifest (two manifests), _redirects.txt
/hubs/{mnl,bkk,dmk}/   {hub}.html + {hub}-database.js (data AND page UI logic in one file)
/scripts/              audit-db.js, scrape-terminals.js, pwa-status.js, lib/db-utils.js
/data/                 bkk-dmk-verification.json (empty placeholder)
/assets/               logo.png, favicon.png, icon-192.png, icon-512.png
/.github/workflows/    terminal-audit.yml
```

**How routes are generated:** each page is a physical HTML file. Cloudflare strips `.html` (308), so live URLs are `/about`, `/hubs/bkk/bkk`, and so on. The three hub pages are near-identical copies of each other (about 90% shared markup), so every layout change has to be made three times.

### Environment variables and secrets

| Where | Variable | Notes |
|---|---|---|
| `scripts/scrape-terminals.js:25-29` | `NAIA_URL`, `OUT`, `DEBUG_DIR`, `MIN_AIRLINES` | Optional overrides, not secrets. |
| `.github/workflows/terminal-audit.yml:43` | `GH_TOKEN: ${{ github.token }}` | The built-in Actions token. Fine. |
| Git history (commits `362fb4d`, `70b722f`, `cb06ea6`) | `AVIATIONSTACK_KEY` | A deleted workflow read this from `${{ secrets.AVIATIONSTACK_KEY }}`. It was referenced via GitHub Secrets only. **No literal key value was found in the current tree or in history.** |

**No secrets are committed.** Check whether an `AVIATIONSTACK_KEY` repository secret still exists in GitHub settings and delete it if unused (can't be verified from here).

---

## 3. Findings by section

Severity: **High** = harms users, SEO or AdSense approval now. **Medium** = should fix before growth. **Low** = polish.

### 3.1 Features

#### Self-Transfer Risk Calculator (`connection-calculator.js`, `connection-config.js`)

**How it works.** The dropdowns list every airline row from the hub database. The option `value` is the row's **array index**. On submit, the calculator looks up both rows and picks a rule set:

- **Cross-airport** if their `airport` tags differ (only possible on the homepage's combined BKK+DMK option).
- **Cross-terminal** if their `terminal` strings differ.
- **Same terminal** otherwise.

It then sums `transitMins + checkInCutoff (+ immigrationMins if "Intl") (+ baggageMins if "Bags")` and compares the total with the layover. A margin under −15 gives "Very high", under 20 "High", under 50 "Moderate", and anything else "Low".

| Sev | Location | Problem | Fix |
|---|---|---|---|
| High | `connection-calculator.js:240` | The breakdown reads `hubConfig.immigrationMins` and `hubConfig.baggageMins`, but those fields live on `activeRule`, not `hubConfig`. Every result shows "Immigration: undefinedm \| Baggage: undefinedm". | Use `immigrationMins` and `baggageBuffer`, and only show the lines that were actually added. |
| High | `sw.js:3-36, 98-101` | **Likely cause of "no result".** The service worker is cache-first and also runtime-caches anything fetched. Once a visitor has `connection-calculator.js` cached, they keep that version until `CACHE_NAME` changes. If the HTML and JS drift apart (e.g. commit `f08d6bb` removed 68 lines from the calculator), returning users run mismatched code. | Network-first (or stale-while-revalidate) for HTML/JS/data, and version the cache from a build hash. |
| High | `sw.js:3-36` | `connection-config.js` is **not precached**. On a first offline visit `window.TRANSIT_CONFIG` is undefined, so `hubConfig` is undefined and line 164 throws a TypeError. Nothing renders. | Add it to the precache list (better: generate the list). |
| Medium | `connection-calculator.js:151-153` | If a database didn't load, the only feedback is an `alert()`. The dropdown shows "⚠️ Database not loaded" with an empty value. | Show the error inline in `#calcResult`. |
| Medium | `connection-calculator.js:184-186` | The model ignores: deplaning (10–20 min), **arrival immigration plus departure emigration** for intl→intl (counted once), an inbound-delay buffer, and bag-belt variance. The check-in cutoff is a flat 45 min, but it is airline-specific (often 60 min for international). | Model the steps explicitly: deplane → arrival immigration (if inbound intl) → bags → landside transfer → check-in cutoff → security/emigration (if outbound intl) → buffer. Add per-airline `checkInCloseMins`. |
| Medium | `connection-calculator.js:131, 170` | A single "Intl Flight" checkbox can't express domestic→intl. Cross-airport forces `isIntl = true` even for a domestic BKK→domestic DMK connection. | Two inputs: inbound type and outbound type. |
| Medium | `connection-config.js:4-6` | MNL `crossTerminal` is a flat 40 min. Your own MNL page says T1↔T2 is 5–10 min and T1/2↔T3 is 30–60 min (`hubs/mnl/mnl.html:238-239`). | Use a terminal-pair matrix instead of a single value. |
| Medium | `connection-calculator.js:203-218` | A layover 1–15 min *shorter* than required shows "HIGH RISK – Critical window" rather than "not feasible". | Anything below 0 should say it is not feasible. |
| Medium | `hubs/bkk/bkk.html`, `hubs/dmk/dmk.html` | BKK↔DMK is your headline use case, but it can only be calculated on the **homepage**. Each hub page loads only its own database. | Load both Bangkok databases on both pages, or link to the homepage calculator pre-set. |
| Low | `connection-calculator.js:69, 106` | Using array indices as option values breaks silently whenever the database order changes (e.g. auto-appends) while an old JS or HTML version is cached. | Use a stable `id` per entry. |
| Low | index/hub HTML | The hours/minutes inputs aren't validated (negative values, minutes > 59). | Clamp the values or validate on submit. |

**Is the logic sound?** It is directionally useful but too coarse to present as a "real-world" risk score. Reword it as an "estimate" and show the step-by-step timeline, so users can see and adjust the assumptions.

#### "Live Board"

| Sev | Location | Problem | Fix |
|---|---|---|---|
| Medium | `hubs/*/*.html` ≈ lines 160-175 | There is **no data source of your own.** It's an `<iframe>` of avionio.com's free widget (`/widget/en/{mnl,bkk,dmk}/departures`). It loads fine today (HTTP 200), but you don't control its accuracy, uptime or layout. | Keep it until your own job exists (§3.6). Label it "Departures board by Avionio". |
| Medium | same | Departures only. The homepage cards say "Real-time departures & arrivals tracking" (`index.html:142`). | Fix the copy or add the arrivals widget. |
| Low | same | The iframe has no `title` (accessibility), no `loading="lazy"`, a fixed 600 px height and uses the deprecated `frameborder`. | Add `title="BKK departures"`, `loading="lazy"`. |

#### "Works Offline"

There **is** a real service worker (`sw.js`, registered from each `*-database.js` and from `index.html:303-311`). Hub pages switch to an offline placeholder via `body.is-offline` (`style.css` around line 541). So it's more than a badge, but:

| Sev | Location | Problem | Fix |
|---|---|---|---|
| High | `sw.js` | Cache-first with no revalidation means stale terminal data (see above). | Use stale-while-revalidate and show "data as of" from the cached JSON. |
| Medium | `sw.js:13-19` | It precaches `/mnl`, `/bkk`, `/dmk`, `/home`, `/about`… Because `_redirects.txt` is inert, those keys hold **the homepage**. | Remove them or fix the redirects. |
| Medium | `sw.js:113-115` | Every uncached navigation while offline falls back to the homepage, which is confusing on a hub URL. | Add a proper offline page. |
| Medium | `manifest.json:11,16` | Icons point to `/icon-192.png` and `/icon-512.png`, which don't exist (the live site returns the HTML homepage for them). `index.html:302` uses this manifest; hub pages use `site.webmanifest`, which has the correct `/assets/` paths. | Delete `manifest.json` and use one manifest everywhere. |
| Low | `about.html`, `contact.html`, `privacy.html` | The badge says "✓ Works Offline" on every page, before anything has been cached. | Show it only once `navigator.serviceWorker.controller` exists. |

#### Broken links, placeholders, dead UI

| Sev | Location | Problem |
|---|---|---|
| High | `hubs/bkk/bkk.html:225-226`, `hubs/dmk/dmk.html:222-223` | Footer links `/bkk.html` and `/dmk.html` lead to the homepage (soft 404). |
| High | `hubs/*/*.html:17-21`, `hubs/mnl/mnl.html:18-23` | `og:image` `/assets/og-preview.png`, `/apple-touch-icon.png` and `/favicon-32x32.png` don't exist. Social previews and iOS icons get HTML instead. |
| Medium | `_redirects.txt` | Wrong filename, so it is never applied. |
| Medium | `index.html:167-179` | KUL card: "Updating Assignments / Coming Soon". It has no page and no data, but `index.html:10-11` (meta description, keywords) advertises KUL/KLIA. |
| Low | `hubs/mnl/mnl.html:211` | Hard-coded `45` in `#matchCount` (there are 58 entries). It is overwritten by JS, but it's wrong for crawlers and no-JS users. |
| Low | `hubs/mnl/mnl.html:61-62` | A stray duplicate `</header>`. |
| Low | `about/contact/privacy.html:16-17` | `../../index.html` and `../../assets/logo.png` from root-level pages. This only works because browsers clamp `..` at the root. It is fragile. |
| Low | `bkk-database.js:85-89` | The duplicated comment "Dual global exposure…" appears twice. |

No `TODO`/`FIXME`/lorem ipsum strings were found.

### 3.2 Terminal data

**Where it lives:** hard-coded JS arrays in `hubs/mnl/mnl-database.js` (58 rows), `hubs/bkk/bkk-database.js` (71 rows) and `hubs/dmk/dmk-database.js` (20 rows). Each file **also** contains that page's search/filter/render UI and the SW registration, so the data and the code are tangled together. The audit script has to parse JS with a bracket-matcher and `eval`/`new Function` (`scripts/audit-db.js:61-71`, `scripts/lib/db-utils.js:32-43`).

**Current model:**

```js
{ name, code, terminal, tag, hubName, hubCode, link, notes }
```

| Can it represent… | Answer |
|---|---|
| airline + domestic/international → terminal | Only by duplicating the row and putting "(Domestic)"/"(International)" in `name` (e.g. `mnl-database.js:4-5`). Nothing machine-readable. |
| airport → terminal | Yes, implicitly, by which file the row is in. |
| per-flight-number / per-route exceptions | **No.** |
| source URL per entry | **No.** |
| "last checked" date per entry | **No.** Dates exist only as page text ("October 2026"). |
| check-in area vs departure gate (BKK SAT-1) | Partly, as free text in `notes`. |
| effective dates (future moves) | **No.** |

`tag` is a CSS colour class, not data. For example, BKK's SAT-1 rows use `t3` purely for the colour.

#### Coverage

- **MNL (58):** T1, T2, T3. No T4 entries, although the scraper expects T1–T4 (`scrape-terminals.js:28`). Domestic/international split rows exist for PR, Z2 and PR's 2P. Includes **"Hong Kong Air Cargo" (RH), `mnl-database.js:61`**, a freighter operator that was auto-appended by the workflow.
- **BKK (71):** Main Terminal and SAT-1 Concourse. Domestic/international split only for Thai VietJet.
- **DMK (20):** T1 (intl) and T2 (domestic).
- **KUL/KLIA:** no data and no page, shown as "Coming Soon".

#### Data-quality flags (to verify against primary sources, not confirmed wrong by this audit)

| Sev | Location | Issue |
|---|---|---|
| High | `mnl-database.js:61` | Hong Kong Air Cargo is a cargo airline listed in the passenger directory. The `--add-missing` auto-append has no passenger/cargo filter. |
| High | `bkk-database.js:8` vs `dmk-database.js:11` | Thai AirAsia X is listed at BKK SAT-1 **and** at DMK T1, with no route split. A user can't tell which applies to them. |
| Medium | `bkk-database.js:13` | British Airways notes "London Gatwick". BA's Bangkok service is generally from Heathrow. Verify. |
| Medium | `dmk-database.js:7` | "Bangkok Airways (Domestic)" at DMK T2. Bangkok Airways is normally a BKK operator. Verify. |
| Medium | `mnl-database.js:53-65` | 13 rows with the note "Auto-appended from live official source": no human-written notes, and no date or source stored on the row. |
| Medium | `hubs/mnl/mnl.html:100` vs DB | The T2 card says "Exclusively handles PAL Domestic & AirAsia Domestic", but the DB also places CebGo, AirSWIFT and Sunlight Air at T2. |
| Medium | `hubs/bkk/bkk.html:88` vs `:208` | "20-Min APM Train Ride" vs "~3 minutes ride time". |
| Medium | `scripts/audit-db.js:133-146` | The BKK/DMK "audit" compares against an 8-entry hard-coded map, not a live source. It can never detect real drift. |
| Low | `bkk-database.js` | Check-in rows (H/J, F, N, T) are only in free-text notes and only for some airlines. |

The proposed schema is in §4.

### 3.3 Misleading or inconsistent content

#### "Verified", "Live", "Real-time", "Offline", "ad-free" claims

| File:line | Text | Backed by? |
|---|---|---|
| `index.html:10` | "Verified airline terminal listings…" (meta) | No per-entry verification |
| `index.html:34` | "Verified airline terminal mappings" | No |
| `index.html:48` | "Data Updated: October 2026" | Hard-coded text |
| `index.html:140`, `:157` | "Live Board(s) Included" | Third-party iframe |
| `index.html:142` | "Real-time departures & arrivals tracking, verified terminal directory" | Departures only, third-party |
| `index.html:159` | "Live flight tracking for Suvarnabhumi & Don Mueang" | Third-party |
| `hubs/mnl/mnl.html:10, 17, 49, 59` | "verified…", "Data Verified: October 2026 Schedule" | Partly: MNL is scraped weekly, but no date is stored |
| `hubs/mnl/mnl.html:54, 185-186, 198` | "Live Departures", "Real-time arrivals and departures" | Third-party, departures only |
| `hubs/mnl/mnl.html:244` | "Verification data sourced from MIAA Operations" | The scraper uses newnaia.com.ph (NNIC), not MIAA |
| `hubs/bkk/bkk.html:9, 46, 56` | "Verified…", "Schedule Verified • October 2026" | **No.** `data/bkk-dmk-verification.json` is `null` |
| `hubs/bkk/bkk.html:51, 159-160, 171` | "Live Departures", "Real-time…" | Third-party |
| `hubs/bkk/bkk.html:222` | "Data verified with Airports of Thailand (AOT)" | **No evidence** |
| `hubs/dmk/dmk.html:9, 46, 56, 219` | same as BKK | **No evidence** |
| `hubs/dmk/dmk.html:51, 160-161, 172` | "Live…", "Real-time…" | Third-party |
| `about.html:8` | "ad-free" (meta description) | Conflicts with the AdSense plan |
| `about.html:35` | "verified terminal mappings… zero ads… full offline capability" | Conflicts with AdSense; offline is partial |
| `about.html:41` | "Verified Schedules: Updated regularly to reflect official airport authority…" | Only MNL is automated |
| `about/contact/privacy.html:46/45/53` | "Verification data sourced from official airport operations." | Partial |
| `contact.html:41` | "processed within 24–48 hours" | A service promise; make sure you can keep it |
| `site.webmanifest:4` | "Verified airport terminal directory utility." | — |
| `mnl-database.js:53-65` (13 rows) | "Auto-appended from live official source." | True, but undated |
| Every page header (~line 22/38) | "✓ Works Offline" | Shown before anything is cached |

**Fix:** replace blanket "Verified" with a per-airline "Last checked 12 Nov 2026 · Source: [link]" generated from data, and use "Departures board (via Avionio)" instead of "Live/Real-time".

#### Branding

| File:line | Text |
|---|---|
| `index.html:195` | `© 2026 TransitHub SEA. All rights reserved.` ← the only "TransitHub" occurrence |
| `site.webmanifest:2` | `WhichTerminal.com` |
| `manifest.json:2` | `WhichTerminal` |
| All `<title>`s | `WhichTerminal.com — …` except about/contact/privacy (`… — WhichTerminal.com`, reversed order) |
| `hubs/mnl/mnl.html:6` | Title includes "(2026)"; the others don't |

The page title naming is inconsistent (MNL "Terminal Guide & Airline Directory", BKK/DMK "Terminal Finder"). H1s say "Terminal Guide".

#### Duplication

- **Two manifests** (`manifest.json` used by `index.html:302`; `site.webmanifest` used by the hub pages) with different names, background colours and icon paths.
- **Three near-identical hub HTML files** and **three near-identical UI blocks** inside the database files (`*-database.js` lines ~73-216; diffs show only comment differences).
- Duplicate `checkNetworkStatus` logic (in each DB file) plus `scripts/pwa-status.js`, which do overlapping jobs.
- `findDbArray` is duplicated in `scripts/audit-db.js:25-43` and `scripts/lib/db-utils.js:13-30`.
- The calculator markup is pasted into four pages with inline styles.

### 3.4 SEO

#### Per-page metadata

| Page | `<title>` | Description | Canonical | OG | Twitter | H1 |
|---|---|---|---|---|---|---|
| `index.html` | ✓ | ✓ (mentions KUL, which doesn't exist) | `/` ✓ | **none** | none | ✓ 1 |
| `about.html` | ✓ | ✓ ("ad-free") | `/about.html` → 308 | none | none | ✓ |
| `contact.html` | ✓ | ✓ | `/contact.html` → 308 | none | none | ✓ |
| `privacy.html` | ✓ | ✓ | `/privacy.html` → 308 | none | none | ✓ |
| `hubs/mnl/mnl.html` | ✓ | ✓ | **`/` (homepage) — High** | og:url `/`, image 404 | none | ✓ |
| `hubs/bkk/bkk.html` | ✓ | ✓ | **`/bkk.html` (serves homepage) — High** | og:url same, image 404 | none | ✓ |
| `hubs/dmk/dmk.html` | ✓ | ✓ | **`/dmk.html` (serves homepage) — High** | og:url same, image 404 | none | ✓ |

`index.html:11` uses `meta keywords` (ignored by Google, harmless). Canonicals should match the final 200 URL (currently `/hubs/bkk/bkk`), or better, the new URL scheme below.

#### URL structure (recommended)

```
/                                         home + global search + calculator
/manila-naia-airport                      MNL hub  (and /manila-naia-airport/terminal-1 … later)
/bangkok-suvarnabhumi-airport             BKK hub
/bangkok-don-mueang-airport               DMK hub
/kuala-lumpur-klia-airport                KUL hub (only when it has data)
/airline/cebu-pacific                     one page per airline, listing every hub/terminal it uses
/airline/thai-airasia-x
/guides/bkk-to-dmk-transfer               long-form original guides
/guides/naia-terminal-transfer
/guides/self-transfer-checklist
/tools/self-transfer-calculator
/about  /contact  /privacy  /terms  /cookies
```

Add 301s from `/hubs/*/…`, `/bkk`, `/mnl`, `/dmk` in a correctly named `_redirects` file. Use absolute (`/style.css`) asset paths so pages work at any depth. The current `../../` and bare relative script paths (`<script src="bkk-database.js">`) would break under rewrites.

#### Crawl files and structured data

| Item | Status | Sev |
|---|---|---|
| `sitemap.xml` | Exists. Lists `/hubs/*/*.html` and `/about.html` etc., which all 308-redirect. All `lastmod` 2026-10-23. | Medium: list the final URLs and generate `lastmod` |
| `robots.txt` | **Missing.** The live URL returns the homepage HTML with 200. | High |
| `404.html` | **Missing**, which causes the soft-404 catch-all on Cloudflare Pages. | High |
| JSON-LD | **None** (no `FAQPage`, `BreadcrumbList`, `Airport`, `Organization`, `WebSite`). | Medium |
| FAQs | No FAQ sections on any page. | Medium |

#### Rendering

Static HTML holds the headings, terminal summary cards and the guide box. **The airline directory, the main answer, is client-rendered** from JS (`renderCards` in each `*-database.js`). Google usually renders JS, but slower and less reliably, and other crawlers (Bing partially, social cards, AdSense's content review) may see an empty list. **Fix:** generate the airline list into the HTML at build time (see §5).

#### Performance

| Sev | Finding |
|---|---|
| Medium | `assets/logo.png`: 866×288 px, 83 KB PNG, displayed at `height: 80px` (`style.css:36-40`), while the HTML attributes say `180×40`, so the aspect-ratio hint is wrong (CLS). Use an SVG or WebP at 2× size with correct width/height. |
| Low | `icon-512.png`: 257 KB. Compress it. |
| Good | No web fonts (system stack), one CSS file, scripts at end of `<body>` (not render-blocking). |
| Low | Inline `style=""` on most elements (thousands of bytes repeated per page). Move into `style.css`. |
| Low | The Avionio iframe (≈30–55 KB HTML + its assets) loads eagerly. Add `loading="lazy"`. |

#### Accessibility

| Sev | Finding |
|---|---|
| Medium | The calculator `<label>`s have no `for=` attribute and don't wrap their inputs (except the checkboxes), so screen readers don't associate them. |
| Medium | The iframe has no `title`. |
| Medium | Emoji used as meaning carriers in badges ("☠️ VERY HIGH RISK") without text alternatives in some places. Fine for most screen readers, but check. |
| Low | `--text-dim: #64748b` on `--bg-main: #0c0e12` is about 4.0:1, which fails WCAG AA for small text (used for the result breakdown and "Coming Soon"). |
| Low | Homepage "Airport Hub Directories" is a `<span>`, not a heading. The hub page heading order is otherwise fine. |
| Low | The search results update with no `aria-live` region. |
| Good | Logo has alt text, `lang="en"` set, viewport set. |

### 3.5 AdSense and affiliate readiness

| Requirement | Status | Sev |
|---|---|---|
| About | Exists, 140 words. Says "zero ads". No information about who runs the site or how data is checked. | High |
| Contact | Exists, 97 words, a mailto only. Fine for AdSense, but a form or a named person helps trust. | Low |
| Privacy Policy | Exists, 182 words. **Doesn't mention** Google AdSense, third-party cookies, personalised ads, Google's partner-sites disclosure, affiliate tracking, the Avionio iframe, or UK/EU rights (GDPR/UK GDPR, legal basis, contact for data requests). It says "may use… analytics", but no analytics script is present. | High |
| Terms of Use | **Missing** (and `/terms.html` soft-404s to the homepage). Needs a "for information only, verify with your airline" disclaimer, which matters for a site giving connection-time advice. | High |
| Affiliate disclosure | Missing. Required once affiliate links exist (FTC/ASA). | Medium (later) |
| Cookie consent | **None.** Required for UK/EEA visitors once AdSense runs. Use a Google-certified CMP (Google's own "Privacy & messaging" in AdSense is the simplest) with Consent Mode v2. | High |
| `ads.txt` | **Missing.** The live `/ads.txt` returns the HTML homepage, which AdSense will treat as invalid. Add `/ads.txt` containing `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` once you have a publisher ID. | High |
| Original content volume | Thin. See below. | High |

**Approximate original word count (static HTML, excluding scripts):**

| Page | Static words | Plus JS-rendered airline notes |
|---|---|---|
| index | 246 | – |
| about | 140 | – |
| contact | 97 | – |
| privacy | 182 | – |
| MNL hub | 291 | +198 (58 rows, mostly 2–4 words each) |
| BKK hub | 365 | +243 (71 rows) |
| DMK hub | 276 | +73 (20 rows) |
| **Total** | **≈1,600** | **≈2,100** |

Much of the hub text is UI labels, and the three hub pages share most of their wording. AdSense reviewers commonly reject sites like this as "low-value content". Aim for 800–1,500 words of genuinely original, first-hand content per airport page, plus 5–10 standalone guides, before applying.

#### Ad slot placement (without hurting the main answer)

Keep the search result and terminal summary **ad-free and above the fold**. Suggested slots per hub page:

1. **After the Terminal Quick Summary, before the calculator.** The user already has their answer here.
2. **After the calculator result**, with an affiliate unit rather than display ads (see below).
3. **Between the departures board and the Airlines Index.**
4. **Inside long guide content**, after every ~3–4 paragraphs on `/guides/*`.
5. Footer/anchor (mobile auto ads) as an option. Avoid interstitials on a "quick answer" tool.

Never place ads directly next to the calculator's submit button or the search input (risk of accidental clicks, a policy issue).

#### Affiliate placement (natural fits)

| Spot | Offer |
|---|---|
| Under a **High/Very High risk** calculator result | Travel insurance with missed-connection cover; "book a hotel near BKK/MNL" |
| BKK↔DMK transfer section (`bkk.html:212-218`, `dmk.html:210-215`) | Private airport transfers (Klook, GetYourGuide, Kiwitaxi, 12Go) |
| MNL inter-terminal section (`mnl.html:235-240`) | Transfers, terminal hotels (e.g. near T3) |
| Terminal summary cards | Lounge access (Priority Pass, lounge day-passes), fast track |
| Homepage / hub hero (secondary, below the answer) | eSIMs (Airalo, Holafly) for "arriving without data" |
| New `/guides/*` pages | All of the above, in context |

Build one reusable `AffiliateCard` partial (with `rel="sponsored noopener"` and a disclosure line) rather than pasting links into each page.

### 3.6 Readiness for the scheduled flight-board job

**Recommended shape (no API key in the browser):**

```
GitHub Actions cron (every 10–15 min)            or   Cloudflare Worker Cron Trigger
  └─ scripts/fetch-flights.mjs                          └─ same logic; key in Worker secret
       env: AIRLABS_API_KEY (GitHub secret)                   writes to KV / R2
       → data/flights/{mnl,bkk,dmk}-departures.json           → served at /api/flights/bkk.json
       → data/flights/{…}-arrivals.json
  └─ commit to a `flight-data` branch or upload as Pages asset
Browser: fetch('/data/flights/bkk-departures.json') → render table, show "updated HH:MM"
```

**Recommendation: a Cloudflare Worker with a Cron Trigger, writing to KV/R2.** You're already on Cloudflare. Committing JSON to git every 10 minutes from GitHub Actions would trigger a Pages rebuild and deploy each time, bloat the git history, and Actions cron is best-effort (it is often delayed 5–30 min). GitHub Actions is fine if you refresh hourly or less often.

**Where it would live in this repo:**

- `scripts/flights/fetch-flights.mjs` (or `workers/flight-board/` if using a Worker, with its own `wrangler.toml`).
- Output: `data/flights/*.json` (Actions) or a Worker route `/api/flights/:airport` (Worker).
- Front end: a small `scripts/flight-board.js` that replaces the Avionio iframe, filters by airline (so it can link to the terminal from your own DB), and shows "as of" plus a graceful empty state.

**Blockers in the current setup:**

| Sev | Issue |
|---|---|
| High | The cache-first service worker would serve the **first** flights JSON forever. Exclude `/data/flights/` and `/api/` from the SW cache, or use network-first with a short TTL. |
| High | The soft-404 catch-all means a missing JSON file returns the homepage HTML with 200, so `fetch().json()` throws. Add `404.html`, and have the client check `content-type`. |
| Medium | No `package.json`, so there's nowhere to pin dependencies or Node versions for the job. |
| Medium | The existing workflow already writes to `staging` via PR. A flight job must **not** go through PRs. Keep it separate. |
| Medium | The AirLabs free/low tiers have request quotas. Three airports × (departures + arrivals) every 10 min is about 26k calls/month. Check the plan limits (can't be determined from the repo). |
| Low | The privacy policy will need to mention the flight data provider if you show its attribution. |

---

## 4. Proposed data schema

Separate the data from the UI: one JSON (or YAML) file per airport plus one airline registry, consumed by a build step **and** by the client.

```jsonc
// data/airlines.json — one record per carrier, shared by all airports
{
  "TG": {
    "iata": "TG",
    "icao": "THA",
    "name": "Thai Airways",
    "slug": "thai-airways",
    "type": "passenger",            // passenger | cargo  ← lets the scraper reject freighters
    "website": "https://www.thaiairways.com",
    "checkInCloseMins": { "domestic": 40, "international": 60 },
    "aliases": ["Thai", "Thai Airways International"]
  }
}
```

```jsonc
// data/airports/bkk.json
{
  "iata": "BKK",
  "name": "Bangkok Suvarnabhumi Airport",
  "slug": "bangkok-suvarnabhumi-airport",
  "city": "Bangkok",
  "country": "TH",
  "operator": "Airports of Thailand (AOT)",
  "timezone": "Asia/Bangkok",
  "terminals": [
    { "id": "MAIN", "name": "Main Terminal", "checkIn": true },
    { "id": "SAT1", "name": "SAT-1 Concourse", "checkIn": false,
      "accessFrom": "MAIN", "accessNote": "APM train airside after security", "accessMins": 15 }
  ],
  "transfers": [                                     // terminal-pair matrix for the calculator
    { "from": "MAIN", "to": "SAT1", "mode": "apm", "minMins": 10, "typicalMins": 15, "maxMins": 25 },
    { "from": "BKK",  "to": "DMK",  "mode": "aot-shuttle", "minMins": 50, "typicalMins": 75, "maxMins": 120,
      "pickup": "Level 2, Gate 3",
      "source": { "url": "https://…aot…", "checkedOn": "2026-11-20" } }
  ],
  "assignments": [
    {
      "airline": "XJ",
      "flightType": "international",                 // domestic | international | any
      "terminal": "SAT1",
      "checkInTerminal": "MAIN",
      "checkInArea": "Row N",
      "effectiveFrom": "2025-10-26",
      "effectiveTo": null,                            // set when a move is announced
      "exceptions": [
        { "flightNumbers": ["XJ600-XJ699"], "terminal": "MAIN", "note": "…" },
        { "routes": ["BKK-KIX"], "terminal": "MAIN" }
      ],
      "notes": "Human-written, original guidance for this airline at this airport.",
      "source": {
        "url": "https://www.airportthai.co.th/…",
        "kind": "airport-official",                  // airport-official | airline-official | observed | user-report
        "checkedOn": "2026-11-20",
        "checkedBy": "auto-scrape | james"
      },
      "status": "confirmed"                          // confirmed | unverified | disputed
    }
  ],
  "faqs": [ { "q": "…", "a": "…" } ],
  "updatedAt": "2026-11-20"
}
```

Lookup precedence: flight-number exception → route exception → (airline, flightType) → (airline, any). Show `source.checkedOn` beside every answer. The build fails if any `checkedOn` is older than N days or `source.url` is empty.

---

## 5. Prioritised action plan

### Fix now (days; mostly small)

1. Add `404.html` (stops the soft-404 catch-all) and a real `robots.txt` (with a `Sitemap:` line).
2. Fix the canonicals and `og:url` on all three hub pages to their real URLs. Fix the footer links `/bkk.html` and `/dmk.html`.
3. Rename `_redirects.txt` to `_redirects` and correct its targets (and drop the dead routes from `sw.js`).
4. Change the service worker to network-first or stale-while-revalidate for HTML/JS/data. Add `connection-config.js`. Bump the cache name.
5. Fix `connection-calculator.js:240` (`undefined` in the breakdown) and the "<0 margin = High risk" wording.
6. Remove the "Hong Kong Air Cargo" row. Add a cargo filter to `--add-missing`.
7. Change "TransitHub SEA" to "WhichTerminal". Replace "MIAA" with the actual source. Reconcile the APM time (20 min vs 3 min) and the MNL T2 card vs the DB.
8. Remove or soften the unbacked "Verified • October 2026" and "data verified with AOT" claims on BKK/DMK until there is a source per row.
9. Delete `manifest.json` and use `site.webmanifest` everywhere. Add the missing icon and `og-preview.png` files or remove the references.

### Before AdSense application

1. Migrate the data to the §4 schema (JSON), with source + `checkedOn` per assignment. Re-verify every BKK/DMK row against AOT and airline sites, and resolve Thai AirAsia X, BA and Bangkok Airways at DMK.
2. Add a tiny build step (Eleventy or Astro, both deploy to Cloudflare Pages) that **pre-renders** airline lists, airport pages, `/airline/*` pages, the sitemap and JSON-LD from the data. This also removes the triple-copied hub HTML.
3. Move to the new URL scheme with 301s.
4. Write original content: 800–1,500 words per airport (terminal layout, transfer walkthroughs with real times, check-in rows, immigration tips, what to do if you miss the connection, FAQs), plus 5–10 guides (BKK↔DMK, NAIA terminal transfers, self-transfer checklist…).
5. Add Terms (with a "verify with your airline" disclaimer), rewrite Privacy for AdSense, cookies, affiliates and UK/EU rights, and rewrite About (who runs it, how data is checked, monetisation honesty: remove "zero ads").
6. Add a Google-certified CMP with Consent Mode v2, and `ads.txt` with your publisher ID.
7. Accessibility fixes (labels, iframe title, contrast) and logo optimisation.
8. Rebuild the calculator as a step timeline with inbound/outbound type and a terminal-pair matrix. Make BKK↔DMK available on both Bangkok pages.

### Later

1. Scheduled flight-board job (Cloudflare Worker cron → KV/R2 → `/api/flights/*`), replacing the Avionio iframe, with a "your flight → your terminal" link-up.
2. Affiliate components (insurance on high-risk results, transfers on transfer sections, lounges, eSIMs, hotels) plus a disclosure.
3. KUL/KLIA (only once it has verified data; remove KUL from the meta description until then).
4. Scrapers or official sources for BKK/DMK so their verification is real, plus a "last checked" freshness check in CI.
5. Pin Puppeteer, add `package.json`, and add basic tests for the calculator and the data validation.

---

## 6. Open questions for you

1. **Cloudflare Pages settings:** which branch deploys to production (`main` or `staging`)? Is there any build command set in the dashboard? (Not in the repo.)
2. Is the "Verified • October 2026" on BKK/DMK based on a manual check you did? If so, which sources, so they can be recorded per row?
3. Does the `AVIATIONSTACK_KEY` GitHub secret still exist? Delete it if you're moving to AirLabs.
4. Does NAIA Terminal 4 matter to you? The scraper expects it, but the site shows "3 Terminals".
5. Are you open to adding a lightweight static-site generator (Eleventy or Astro), or must the site stay as hand-written HTML with no build?
6. Which affiliate networks do you already have accounts with (Klook, GetYourGuide, Airalo, SafetyWing, Booking/Agoda, Priority Pass)? This decides the component design.
7. Is `contact@whichterminal.com` a working mailbox? And can you commit to the "24–48 hours" response promise?
8. Do you want analytics (e.g. Cloudflare Web Analytics, cookieless)? The privacy page implies some, but none is installed.
9. Who is the named owner/operator for the About and Privacy pages (person or company)? AdSense and UK GDPR both benefit from a real identity.
