# WhichTerminal.com: technical and test report

**Date:** 16 December 2026 · **Branch:** `phase-3-content`, uncommitted (nothing pushed, merged or deployed). The committed tip `2e0f5c7` is already in production via PR #64; see the deploy checklist's branch table.
**Build tested:** local `dist/` from `npm run build` on Node 22.23.4 (the version in `.node-version`, which Cloudflare Pages uses)

Every result below comes from a test that was actually run, unless it's marked **not tested**.

## 1. Build and data

| Test | Result |
|---|---|
| `npm run validate` | ✅ Pass. 86 airlines, 3 airports, 143 assignments, calculator self-tests pass. **2 warnings** (was 4): `bkk.json` 67/71 assignments have no source URL; 68/71 have no checked date. See §5. |
| `npm run build` | ✅ Pass. 103 pages, no errors. `sw.js` written with a per-build cache name and 7 precached URLs. |
| Calculator self-tests | ✅ Pass (run inside `validate`; exit code 0 when run alone). |

## 2. Technical SEO (checked against `dist/`)

| Check | Result |
|---|---|
| Sitemap | ✅ 16 URLs in `sitemap-0.xml` (via `sitemap-index.xml`). Every URL has a built file, isn't `noindex`, and its canonical and `og:url` equal the sitemap URL. No indexable page is missing from it. `lastmod` only on the 5 guides (from their `updated` date). |
| Canonicals | ✅ Absolute `https://whichterminal.com/...`, no trailing slash, matching `trailingSlash: 'never'` and `build.format: 'file'`. |
| robots.txt | ✅ Allows everything; points to `https://whichterminal.com/sitemap-index.xml`. |
| Titles and descriptions | ✅ All titles ≤ 60 characters, all descriptions ≤ 160, no duplicates across the 16 indexable pages and 86 airline pages. |
| Headings | ✅ Exactly one H1 on every page. |
| Internal links | ✅ No broken internal links across all 103 pages. |
| Image alt text | ✅ No images without alt. The 4 empty alts are YouTube thumbnails inside a play button with a full `aria-label`. |
| Redirect rules | ✅ Every `_redirects` target exists in the build (`/sitemap.xml` → `/sitemap-index.xml` is fine). **Live behaviour not tested:** the new rules only run on Cloudflare. Test them on a preview deployment (see the deploy checklist). |
| 404 page | ✅ `noindex`, no canonical, no BreadcrumbList, links to the three airports, A–Z, calculator, guides and homepage. |
| Airline pages | 86 pages, all `noindex` by design (not in the sitemap until marked `indexable`). |
| Social tags | ✅ Every indexable page has `og:title`, `og:description`, `og:url`, `og:type`, `og:site_name`, `og:image` (1200×630 `og-default.png`, with width, height and alt) and `twitter:card` `summary_large_image`. |
| favicon.ico | ✅ Served locally as `image/x-icon`, 200. **Live it still returns 404** until this is deployed. |
| Manifest icons | ✅ `icon-192.png` and `icon-512.png` present; icon-512 is now 99 KB (was 257 KB). |

## 3. Browser checks (headless Chrome 159)

| Check | Result |
|---|---|
| Console errors and failed requests | ✅ None on any of 18 pages (16 sitemap pages, 404, one airline page) at 1280 px and at 375 px mobile emulation. No third-party errors were logged either. |
| Horizontal overflow | ✅ None on those 18 pages at 1280 or 375 px. |
| Offline badge at narrow widths | ✅ Clears the logo at 320, 375, 390 and 480 px, online and offline (screenshots, Phase 5). |
| Filter pill row | ✅ Edge fade shows on the side with hidden pills; Tab to a hidden pill scrolls it into view with a visible outline (375 px). |
| Keyboard path (Manila page) | ✅ Skip link (visible) → logo → Airlines → Guides → breadcrumb → search, each with a visible solid outline. Enter on the skip link moves focus to the main content. |
| 404 page at 375 px | ✅ Screenshot checked: header, both link boxes and footer lay out correctly. |

## 4. Accessibility testing limits

These haven't been done and should be before calling accessibility "tested":

- **No real screen-reader testing yet.** The changes (skip link, `aria-hidden` emoji, label text, logo alt, heading order) were checked in the markup and with keyboard focus in headless Chrome, not with VoiceOver, NVDA or TalkBack. Suggested pass: VoiceOver on macOS and iOS over the homepage, one airport page (search, filter pills, directory), the calculator and one guide.
- **No Safari on iOS testing yet.** All mobile results come from Chrome's mobile emulation. Safari handles `mask-image` (pill fade; the `-webkit-` prefix is included), focus and the service worker differently. Suggested pass: iPhone Safari on the homepage, an airport page and the calculator, online and in airplane mode.
- **No full automated contrast audit yet.** `--text-dim` was fixed to pass WCAG AA earlier, and the proposed status-label colours were checked by hand (4.9:1 to 10.6:1 on the card background), but no axe or Lighthouse audit has been run, because no tool was installed for it.

## 5. Remaining risks

| Risk | Impact | Notes / mitigation |
|---|---|---|
| **67 of 71 Suvarnabhumi airline rows are unsourced.** | A traveller could rely on a wrong Main/SAT-1 label. | AOT doesn't publish an airline list for SAT-1, and gates change per flight. Everyone checks in at the Main Terminal, so the check-in advice holds. Ways to verify are in `docs/DATA-QUESTIONS.md` (Phase 6 research). |
| Most Suvarnabhumi rows are `unverified`. | Now visible: each airport directory shows a label on every row and "0 of 71 airline listings confirmed" for Suvarnabhumi. | Labels come only from `status`. Unverified rows with a source now say "Partial source, checked …". Labels appear in the airport directories only, not on the per-airline pages (those show the reworded source line). |
| 15 Don Mueang rows are sourced for the terminal rule only. | An airline listed may no longer fly to DMK. | Notes say so; status stays `unverified`. |
| Other open research items | Manila shuttle frequency (disputed), DMK international→domestic procedure, Red Line walk (AirAsia only), Runway Manila status, PAL guide dated Aug 2024. | All listed in `docs/DATA-QUESTIONS.md`. |
| `which-terminal.pages.dev` serves the full site without `noindex`. | Possible duplicate in search results. | **Fixed in the uncommitted changes** (`public/_headers`, host-specific rule). Tested locally with `wrangler pages dev` and `Host` headers; confirm live after the production deploy. Previews already send `noindex`. |
| Redirects untested live | Old URLs could 404 if a rule is wrong. | Test on a preview deployment before merging to `main`. |
| Every branch builds a preview; the latest preview is `auto-terminal-update` (`124bcbb`). | That branch re-adds PAL Express. | Don't merge it; close the PR or let the fixed weekly job replace it. |
| The weekly scraper workflow checks out `staging`. | Until these changes reach `staging`, it runs the old script. | Merge into `staging` as well as `main` (see checklist). |
| No HSTS or CSP headers | Low; outside the brief. | `www` and `http` already 301 to `https://whichterminal.com`. |
| Service worker caching | Returning visitors see the old version until the new service worker activates. | Cache name changes every build and `sw.js` is `no-cache`, so the update is picked up on the next visit. |
| AOT pages are mostly undated | Hard to know when they last changed. | Each row records the date we read it (`checkedOn`). |

## 6. Verification labels and indexing rule (16 Dec 2026)

| Check | Result |
|---|---|
| Labels match the data | ✅ All 143 directory cards checked one by one: each label equals the row's `status`, and the source wording is "Last checked" only for `confirmed` rows with a source and "Partial source, checked" for other rows with a source. Manila 52/52 Confirmed; Suvarnabhumi 71 Not yet verified (3 with partial source); Don Mueang 5 Confirmed, 15 Not yet verified (all with partial source). |
| Count line | ✅ "52 of 52", "0 of 71", "5 of 20 airline listings confirmed", beneath the filter pills. It counts the whole directory and doesn't change when a filter is applied (by design). |
| Rendering | ✅ Screenshots of all three directories at 1280 px and 375 px: labels sit after the terminal/flight-type tags, wrap cleanly, legend readable. |
| Filters and search | ✅ SAT-1 filter shows 7 cards and the badge updates to 7. |
| Console and overflow | ✅ No errors, no horizontal overflow on the three airport pages, an airline page and the homepage at 1280 and 375 px. |
| Contrast (by hand) | ✅ Confirmed green 9.2:1, Not yet verified grey 4.9:1, Conflicting reports amber 10.6:1 on the card background. |
| `X-Robots-Tag` rule | ✅ In `dist/_headers`. Local `wrangler pages dev` test: `which-terminal.pages.dev` gets `noindex`; `whichterminal.com` doesn't. No page has a `noindex` meta tag except the 404 and the airline pages, as before. |
| Duplicate `og:site_name` | Fixed: Phase 5 had added a second tag; every page now has exactly one. |
| Not tested | How VoiceOver/NVDA read the labels and legend; Safari on iOS; automated contrast audit (see §4). |

## 7. Change summary by phase

See `WHICHTERMINAL_FIXES.md` (Phases 2, 3, 5, 6) and `docs/DATA-QUESTIONS.md` (Phase 4 and Phase 6 research).
