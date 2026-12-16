# WhichTerminal.com: fixes made (Phases 2–7)

**Dates:** Phases 2–3 on 15 December 2026; Phase 5 on 15 December 2026; Phase 6 on 16 December 2026 · **Branch:** `phase-3-content` (uncommitted; nothing pushed or deployed)
**Scope approved:** Phase 2 (technical SEO), Phase 3 (homepage), Phase 4 (airport guides), Phase 5 (404, mobile, accessibility, social). Phase 6 (launch readiness) is awaiting review. Issue IDs refer to `WHICHTERMINAL_AUDIT.md`.

The Phase 4 airport-guide research (sources, conflicts, what changed on each airport page) is recorded in `docs/DATA-QUESTIONS.md` under "Phase 4 research". Phases 5 and 6 are at the end of this file.

## Scraper and Manila data (audit TR-1, TR-3; your answers 1 and 6)

| File | Change | Why |
|---|---|---|
| `data/airlines.json` | `philippine-airlines` gets `"mergedIata": ["2P"]` | Records the PAL Express merge in the data itself, so the scraper and validation both know about it. |
| `src/lib/schema.ts` | New optional airline field `mergedIata` (2-character codes) | Schema for the above. |
| `scripts/audit-db.mjs` | Live entries with a merged code count as the parent airline and are **never added** as new airlines (listed in an "ℹ️ merged code" table instead). If the live list shows only 2P, it still matches Philippine Airlines. Only terminals that exist in `mnl.json` can be assigned or added: an airline listed at Terminal 4 is skipped and reported. | Stops the weekly job re-creating PAL Express; a second guard on top of the scraper's existing Terminal 4 filter. |
| `scripts/validate-data.ts` | Fails if any airline uses a code another airline has merged, or if a merged code is listed twice | The workflow runs `validate` before opening its PR, so a run that re-added 2P would fail instead of opening a PR. |
| `data/airports/mnl.json` | The 48 "confirmed on 2026-12-14" stamps from `origin/auto-terminal-update` @ `124bcbb`, applied only where the terminal matched (all 48 did). Its PAL Express row was **not** taken. | Manila rows showing "Last checked": 0 → 48 of 52. |
| `docs/DATA-QUESTIONS.md` | Logged the 2P, Terminal 4 and confirmation decisions; updated the coverage numbers | Was out of date (said 3 rows were date-checked). |

**Tested:** a stub live list containing PR, PAL Express (2P) at Terminal 2 and a made-up airline at Terminal 4, run with `--write --add-missing` against copies of the data. Result: 2P not added, the Terminal 4 airline skipped, 48 rows confirmed. A separate test that re-added a `pal-express` airline with code 2P made `validate` fail with the expected error.

## Phase 2: technical SEO

| File | Change | Audit |
|---|---|---|
| `public/_redirects` | Added 301s: `/mnl/`, `/mnl.html` → `/manila-naia-airport`; `/bkk/` → `/bangkok-suvarnabhumi-airport`; `/dmk/` → `/bangkok-don-mueang-airport`; `/home/` → `/`. The AirSWIFT/Sunlight Air redirects are unchanged, as you asked. | URL-1, URL-2 |
| `astro.config.mjs`, `src/lib/drafts.mjs` | Sitemap `<lastmod>` for the 5 guides, from each guide's `updated` front matter. No other page gets one. | SM-1 |
| `src/lib/airport-copy.ts` | New airport `<title>`s ("Manila NAIA (MNL) Terminal Guide" and the same pattern for BKK and DMK) and plain-English meta descriptions. H1s unchanged. | META-1 |
| `src/lib/schema.ts`, `src/layouts/GuideLayout.astro`, 5 × `src/content/guides/*.mdx` | New optional `seoTitle` (max 44 characters) used for `<title>` only; the H1, breadcrumb and Article headline keep the full title. Four descriptions trimmed to ≤155 characters (they also appear as the guide subtitle). Description max lowered from 170 to 160. **No guide body text changed.** | META-2 |
| `src/pages/privacy.astro` | Meta description trimmed (162 → 155 characters) | META-2 |
| `src/layouts/BaseLayout.astro` | No BreadcrumbList JSON-LD when there's no trail (homepage) | SD-1 |
| `src/pages/[airport].astro` | Visible breadcrumb (Home › Manila NAIA) using the existing guide breadcrumb style | SD-2 |
| `public/assets/og-default.png` (new), `src/layouts/BaseLayout.astro` | 1200×630 preview card (logo, tagline and the three airports on the site's own dark card colours), rendered with the local Chrome. Adds `og:image` (+ width, height, alt), `twitter:card=summary_large_image`, `twitter:image` (+ alt) on every page. | SEO-OG |
| `src/components/TransferFacts.astro`, `src/components/SourceLine.astro`, `src/layouts/GuideLayout.astro` | Source links `rel="noopener nofollow"` → `rel="noopener"` | HK-3 |
| `public/assets/apple-touch-icon.png` (new), `src/layouts/BaseLayout.astro` | 180×180 icon from the existing 512 px icon, plus `<link rel="apple-touch-icon">` | HK-2 |
| `public/assets/logo.png`, `public/assets/logo.webp` (new), `src/components/SiteHeader.astro`, `src/styles/global.css`, `astro.config.mjs` | Logo resized to 722×240 (3× its 80 px display height): PNG 83 → 59 KB, plus a 19 KB WebP served through `<picture>`. `width`/`height` updated to match. A one-line CSS rule (`.brand-logo picture { display: contents }`) keeps the header layout identical. The service worker precaches the WebP. | PERF-1 |

## Phase 3: homepage (`src/pages/index.astro`, one CSS line in `global.css`)

- **Title:** "Southeast Asia Airport Terminal Finder" → "Manila & Bangkok Airport Terminal Finder". The description now names the three airports.
- **H1:** "Find your airport terminal and plan your connection with confidence". The subtext names the three airports covered.
- **Under the search box:** "Or browse all airlines A–Z" link (`.hero-browse`, 12 px top margin).
- **Airport cards** moved above the calculator, so the airport links are the first thing after the search box. Copy is in plain English; the section is titled "Airport guides" (count still from data); buttons read "Manila NAIA guide", "Suvarnabhumi (BKK)" and "Don Mueang (DMK)". Same card design.
- **"Why Terminal Verification Matters in SEA" replaced by "How airport connections work".** Every statement in it is already sourced elsewhere on the site, there's no universal minimum time, and it links to the checklist, NAIA, BKK, DMK and BKK–DMK guides and the calculator. The Don Mueang line doesn't repeat the unsourced "walkway" claim.
- **New "Transfer guides" section:** the published guides as cards, most recent first. It's hidden if none are published.
- **JSON-LD:** WebSite and Organization are unchanged.

## Test results

| Test | Result |
|---|---|
| `npm run validate` | ✅ Passes: 86 airlines, 3 airports, 143 assignments, 8 warnings (missing sources; Manila now 3 rows without a URL and 4 without a date, down from 39 and 52) |
| `npm run build`, Node 26.14.0 | ✅ 103 pages, no errors or warnings |
| `npm run build`, Node 22.23.4 (Cloudflare's version) | ✅ 103 pages |
| SEO check over `dist/` | One H1 per page; no duplicate titles or descriptions; no description over 160; no broken internal links; no images without alt; all JSON-LD parses; homepage and 404 have no BreadcrumbList |
| Sitemap | 16 URLs, unchanged; `lastmod` on the 5 guides only |
| Visual check | Homepage screenshotted at desktop width: layout as intended |
| Mobile width | Re-measured at 390 px and 375 px (see the correction below): no horizontal overflow on the homepage, the three airport pages, the calculator page or the NAIA guide, before or after these changes. Calculator dropdowns fit (301 px / 145 px at 375 px). |
| Live redirects | **Not tested.** The new `_redirects` rules only take effect once deployed. |

## Still outstanding

1. **Old scraper branch:** don't merge `auto-terminal-update` @ `124bcbb`. It re-adds PAL Express. Close that PR or let the next weekly run (on the fixed script) replace it. The fix only reaches the weekly job once this work is merged into `staging`, which the workflow checks out.
2. **Correction (15 Dec 2026):** an earlier version of this report said the homepage and Manila page overflowed at 390 px. That came from a faulty test page that loaded the site without its stylesheet. Measured again with the CSS loaded, neither page overflows at 390 or 375 px, so no CSS change was made. Still to look at in Phase 7:
   - The terminal filter pills sit in a horizontally scrolling row with a hidden scrollbar, so the last pill can look cut off.
   - At narrow widths, the "Works Offline" status dot overlaps the end of the logo (".com"). This is the same in the old build.
   - **Both fixed in Phase 5** (see below).
3. **NAIA Terminal 4 wording:** the data, scraper and audit can no longer assign it. The sentence on the Manila page saying it's closed is held for Phase 4, because you asked not to rewrite the airport guides yet, and it should cite a source. **Done in Phase 4.**
4. **Not done at the end of Phase 3** (status as of Phase 6 in brackets):
   - icon-512 compression: no lossless PNG optimiser is installed, and I didn't add one **(done in Phase 6 with the `sharp` copy Astro already installs; no new dependency)**
   - Article `image` **(still open)**
   - page-level "last checked" on airport pages (TR-2) **(still open; rows and transfers carry their own "Last checked" lines)**
   - skip link and other accessibility items **(done in Phase 5)**
   - 404 page improvements **(done in Phase 5)**
   - all airport guide research **(done in Phase 4; open items in `docs/DATA-QUESTIONS.md`)**
5. **Two titles shortened (approved 15 Dec 2026):** `/airlines` → "Airline Terminals A–Z: Manila and Bangkok" (57 with the suffix, was 61) in `src/pages/airlines.astro`; `/tools/self-transfer-calculator` → "Self-Transfer Risk Calculator: MNL and BKK" (58, was 68) in `src/pages/tools/self-transfer-calculator.astro`. H1s and page content unchanged.
6. **AirSWIFT/Sunlight Air:** these redirect to `/airlines`, the all-airports A–Z list. There's no separate Manila-only airline list page. If you meant the Manila directory, the target would be `/manila-naia-airport`. Say if you want that.
7. **After deploy:** check the five new redirects and the social card (e.g. with a link preview tool), and resubmit the sitemap in Search Console.

---

## Phase 5: 404, mobile, accessibility and social sharing (approved 16 Dec 2026)

### 404 page
| File | Change |
|---|---|
| `src/pages/404.astro` | Rewritten with the same layout and styles. The intro names the three airports covered. A "Find your terminal" box links to the three airport pages, All airlines A–Z, the calculator and the homepage. A "Transfer guides" box lists the published guides (newest first, pulled from the content collection so new guides appear automatically) and links to "All guides". Still `noindex`, no canonical, no BreadcrumbList, no scripts. Cloudflare Pages serves `404.html` with a real 404 status. |

### Mobile
| File | Change |
|---|---|
| `src/styles/global.css` | **"Works Offline" badge:** under 480 px it no longer shrinks to a dot over ".com". It sits as a small pill under the nav buttons, inside the 80 px header. Checked at 320, 375, 390 and 480 px, online and offline. |
| `src/styles/global.css`, `src/scripts/directory-filter.ts` | **Terminal filter pills:** when the row can scroll, the edge with more pills beyond it fades out (CSS mask; the script only toggles `more-left` / `more-right` on scroll and resize). Pills get a 2 px focus outline, and the row has 3 px padding (cancelled by negative margins) so the outline isn't clipped. When a pill gets keyboard focus, the script scrolls it clear of the fade, which the browser didn't do on its own. |

### Accessibility
| File | Change |
|---|---|
| `src/layouts/BaseLayout.astro`, `global.css` | "Skip to main content" link, visible on keyboard focus; `<main id="main" tabindex="-1">` takes the focus. |
| `src/components/SiteHeader.astro` | Logo alt "WhichTerminal Logo" → "WhichTerminal home" (it's the home link). The badge icon (✓/⚡) is separate from its text and `aria-hidden`. |
| `src/scripts/pwa-status.ts` | Sets the badge text and icon separately ("Works Offline" ✓ / "Offline Mode Active" ⚡). |
| `src/lib/emoji.ts` (new) | `splitEmoji()` separates a leading emoji from a label. |
| `src/pages/[airport].astro`, `src/components/TerminalSummary.astro`, `src/components/content/Callout.astro`, `src/pages/index.astro` | Decorative emoji (feature tags, terminal card tags, callout icons, homepage flags) are wrapped in `aria-hidden` so screen readers read only the words. |
| `src/components/Calculator.astro` | New optional `heading` prop; the ⚡ is `aria-hidden`. Labels are sentence case in the markup ("Airport hub", "Incoming airline"…) and still look uppercase through CSS, so screen readers don't spell them out. |
| `src/pages/tools/self-transfer-calculator.astro` | Calculator box heading is "Estimate your connection", so it no longer repeats the page H1 (A11Y-4). |
| `global.css` | Visible 2 px focus outlines on the search box and calculator inputs (A11Y-5). |

### Social sharing
| File | Change |
|---|---|
| `src/layouts/BaseLayout.astro` | **Correction (16 Dec):** `og:site_name` was already present, so the Phase 5 addition produced a duplicate tag; the duplicate was removed in Phase 7. `og-default.png` (1200×630, 69 KB) reviewed; every indexable page has `og:image` with size and alt, and `twitter:card` `summary_large_image`. |

## Phase 6: launch readiness (16 Dec 2026, awaiting review)

| File | Change | Why |
|---|---|---|
| `data/airports/dmk.json` | 17 rows that had no source now cite AOT's Don Mueang About Us page (Terminal 1 international, Terminal 2 domestic), checked 16 Dec 2026. Thai AirAsia's two rows cite AirAsia's own DMK guide (updated 4 Aug 2026) and are now `confirmed`; the other 15 stay `unverified`, with a note that the source confirms the terminal for the flight type, not the airline's current schedule. | Validator warnings 3 and 4 (DMK). |
| `data/airports/bkk.json` | Thai VietJet's two rows cite Vietjet's Airports and Terminals page ("Main Terminal, SAT 1"), checked 16 Dec 2026; both stay `unverified` because the page doesn't give the domestic/international split. | Validator warnings 1 and 2 (BKK); the other 67 rows couldn't be sourced. |
| `docs/DATA-QUESTIONS.md` | New "Phase 6 research" section: sources, what changed, what couldn't be verified and how to verify it. | Record of the research. |
| `public/favicon.ico` (new, 6 KB) | 16, 32 and 48 px PNG-in-ICO. The 32 px image is the existing `favicon.png`, byte for byte; 16 and 48 px are resized from `icon-512.png`. | `/favicon.ico` returned 404 (HK-2). |
| `public/assets/icon-512.png` | 257 KB → 99 KB (−61%). 256-colour palette PNG made with the `sharp` copy Astro already installs. Same 512×512 size, still opaque. Compared pixel by pixel with the original: PSNR 58.8 dB, largest change 10 of 255 on any channel; no visible difference in a 3× zoom side by side. The original is kept outside the repo, and git history has it too. | PERF-2. |
| `WHICHTERMINAL_FIXES.md` | This update. | |
| `WHICHTERMINAL_CONTENT_PLAN.md` (new) | Content opportunities from the original brief. | Final deliverable 3. |
| `WHICHTERMINAL_TEST_REPORT.md` (new) | Test results, accessibility testing limits, risks. | Final deliverable 4. |
| `WHICHTERMINAL_DEPLOY_CHECKLIST.md` (new) | Production deployment checklist. | Requested in Phase 6. |

## Phase 7: verification labels and preview indexing (16 Dec 2026, awaiting review)

| File | Change |
|---|---|
| `src/components/AirlineCard.astro` | In the airport directories, every airline card shows a label taken only from the row's `status`: "✓ Confirmed", "○ Not yet verified" or "! Conflicting reports" (icons `aria-hidden`). Not shown on the per-airline pages. |
| `src/components/SourceLine.astro` | New `status` prop. "Last checked {date} · Source" only for `confirmed` rows; any other row with a source says "Partial source, checked {date} · Source". Applies wherever the card is used. |
| `src/components/AirlineDirectory.astro` | Beneath the filter pills: "{n} of {total} airline listings confirmed" (counted from `status`) and a key explaining that Confirmed means the source supports the terminal assignment but isn't a guarantee for every flight. "Conflicting reports" is explained only when a row has it. |
| `src/styles/global.css` | Label, count and key styles (text only; existing colours). |
| `public/_headers` | `https://which-terminal.pages.dev/*` → `X-Robots-Tag: noindex`. Matches only that host; `whichterminal.com` is unaffected; preview hosts already send `noindex`. |
| `src/layouts/BaseLayout.astro` | Removed the duplicate `og:site_name` tag introduced in Phase 5. |
| `WHICHTERMINAL_TEST_REPORT.md`, `WHICHTERMINAL_DEPLOY_CHECKLIST.md`, this file | Results, corrected branch facts, indexing evidence. |

No terminal assignment or `status` value was changed.
