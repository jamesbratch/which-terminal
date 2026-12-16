# WhichTerminal.com: website audit (Phase 1)

**Audit date:** 15 December 2026
**Branch audited:** `phase-3-content` @ `2e0f5c7` (16 commits ahead of `main`; the live site matches it)
**Status:** read-only audit. This report is the only change made: no code, content or configuration was edited.

The earlier `docs/AUDIT.md` (2 December 2026) audited the old hand-written site, before the Astro migration. Most of its findings have since been fixed. This report covers the site as it is now.

---

## 1. How this audit was done

**What was run:**

| Check | How | Result |
|---|---|---|
| Data validation | `npm run validate` | Passes. 86 airlines, 3 airports, 143 assignments, 8 warnings (all about missing sources and dates) |
| Production build | `npm run build` (local Node 26.14.0) | Passes. 103 pages built |
| Titles, descriptions, headings, canonicals, robots, JSON-LD, image alt text, internal links | Script over every built page in `dist/` | Results in §4 |
| Live status codes and redirects | `curl` against whichterminal.com: 40+ current, legacy and made-up URLs | Results in §4.1 |
| Legacy URLs | Every page file, `sitemap.xml` and `_redirects` version in git history | Results in §4.1 |
| External links | Every external link in `dist/` (141 unique) | 139 return 200; 2 problems (§4.7) |
| Internal link graph | In-body links between key pages, excluding header and footer | Results in §4.6 |
| Pending data from the weekly scraper | Branch `origin/auto-terminal-update` @ `124bcbb` (14 Dec 2026) compared with this branch | Results in §4.5 |

**Not done, so no result is claimed:**

- **Visual and responsive testing:** no screenshots were taken on desktop, tablet or mobile.
- **Lighthouse:** not run. Page weights were measured from the build instead.
- **Accessibility tools:** no screen reader or keyboard-only testing, and no automated tool such as axe was run. The accessibility findings come from reading the code.
- **Google Search Console:** not available to me, so I can't see which old URLs Google still requests, or which of them have backlinks.
- **Terminal assignments:** none were checked against airport or airline websites. §5 lists what still needs checking.

---

## 2. Summary

The technical SEO foundation is in good shape:

- real 404s
- correct canonicals
- clean, consistent URLs with no trailing slash
- working 301s for the old hub URLs
- a sitemap that leaves out noindex pages
- valid JSON-LD
- no broken internal links
- no images without alt text

**No Critical issues were found.** The main problems are content, trust and messaging, not crawling.

**The biggest issues:**

1. **Little of the core answer shows a "last checked" date** (High). Of 143 airline/terminal rows, **4 show a "Last checked" date**: 0 of 52 at Manila, 1 of 71 at Suvarnabhumi, 3 of 20 at Don Mueang. No airport page shows when its information was last checked. The weekly scraper has already confirmed 49 Manila rows against NNIC (14 Dec 2026), but that result hasn't been merged.
2. **The pending scraper branch conflicts with this branch** (High). It re-adds PAL Express (2P) as a separate airline, undoing commit `2e0f5c7`. Merged as it stands, it would create an `/airline/pal-express` page that the existing 301 redirect hides.
3. **The homepage claims more than the site covers** (High). The H1 is "Southeast Asia Airport Terminal Finder", but the site covers three airports in two cities. The homepage's "Why Terminal Verification Matters" box also says that Manila and Bangkok airports "require exiting security and transferring across busy municipal roads". That is not true for Suvarnabhumi (SAT-1 is reached airside by train) or Don Mueang (the terminals are connected on foot).
4. **The Don Mueang page is thin** (High). Its guide section is two short sub-sections. It has nothing on getting into the city, places to stay, or immigration and baggage on a connection.
5. **All three airport pages are missing some traveller topics** (High). None covers getting into the city or to the airport by rail, bus or taxi. Suvarnabhumi and Don Mueang say nothing about places to stay. Connections on a single ticket at Suvarnabhumi aren't explained. These need research from official sources before anything is written (§5).
6. **The homepage doesn't link to the guides, the airline A–Z or the calculator page** (Medium). Five published guides are reachable only from the header, the footer and the airport pages.

---

## 3. Already working (no change proposed)

| Area | Finding |
|---|---|
| 404 handling | `dist/404.html` exists. Unknown URLs return **HTTP 404** on the live site, not a soft 200. |
| Canonicals | Every indexable page has an absolute canonical with no trailing slash, matching its final URL. The 404 page has none (correct). |
| Trailing slashes | `trailingSlash: 'never'` + `build.format: 'file'`. Live `/x/` gets a 308 to `/x` (checked on airport, guide and about pages). |
| Legacy hub URLs | `/hubs/{mnl,bkk,dmk}/{x}` (with and without `.html`), `/mnl`, `/bkk`, `/dmk`, `/bkk.html`, `/dmk.html`, `/home`, `/index.html`, `/about.html`, `/contact.html`, `/privacy.html` and `/sitemap.xml` all return a single 301 to the right page. |
| www and http | `www.whichterminal.com` and `http://` both 301 to `https://whichterminal.com/`. |
| robots.txt | Allows everything and points to `/sitemap-index.xml`. |
| Sitemap | 16 URLs. Leaves out the 404 page, the 86 noindex airline pages and draft guides. Every URL in it returns 200. |
| noindex | Only the 404 page and the airline pages (which are thin, ~96–150 words each) are noindex. No important page is accidentally noindex. |
| Titles and descriptions | All unique. No duplicates across the 103 pages. |
| Headings | Exactly one H1 on every page. No skipped heading levels. |
| Images | No `<img>` without `alt`. Video thumbnails use `alt=""` inside a button with an `aria-label` (correct). |
| Structured data | All JSON-LD parses. Types: WebSite, Organization, BreadcrumbList, Airport, FAQPage, Article. No ratings, reviews, prices or invented addresses. FAQ JSON-LD matches visible FAQs. |
| Pre-rendering | Airline directories are in the HTML, so crawlers don't need JavaScript to see them. |
| Performance basics | One CSS file (21 KB), one small calculator script (5.6 KB). The Avionio iframe is lazy-loaded. YouTube embeds are click-to-load. Airport pages are 11–15 KB gzipped. |
| Editorial honesty | Estimates are labelled as estimates. Advice such as "allow at least 3.5–4 hours" for BKK↔DMK is marked "our estimate, not an official figure". **No universal minimum connection time is stated anywhere.** |

---

## 4. Issues

Each issue lists the problem, the page or file affected, why it matters, the recommended fix and a priority.

### 4.1 URLs and redirects

#### URL-1 · Five legacy URLs from the old site return 404 · Low

- **Problem:** `/mnl/`, `/bkk/`, `/dmk/` and `/home/` were live routes in October 2026 (200 rewrites in the old `_redirects`). `/mnl.html` existed at the root between 19 and 21 October 2026. All five now return 404.
- **Affected:** `public/_redirects`
- **Why it matters:** any bookmark or backlink to these URLs is lost. Each has a genuine replacement. The risk is small: they were never in a sitemap and were live only briefly.
- **Fix:** add 301s: `/mnl/` and `/mnl.html` → `/manila-naia-airport`, `/bkk/` → `/bangkok-suvarnabhumi-airport`, `/dmk/` → `/bangkok-don-mueang-airport`, `/home/` → `/`. Check Search Console's "Not found (404)" report for any other old URLs before deciding on more.

#### URL-2 · Two removed airlines redirect to the airline list · Low (your decision)

- **Problem:** `/airline/airswift` and `/airline/sunlight-air` 301 to `/airlines`. Those airlines left NAIA, so there's no equivalent page.
- **Affected:** `public/_redirects`
- **Why it matters:** your rules say to redirect only to a genuine equivalent. `/airlines` is a parent page, not an equivalent. The pages were noindex and never in the sitemap, so there's little SEO effect either way.
- **Fix:** either keep the redirects (a reasonable fallback for the few people with a bookmark), or remove them so the URLs return a real 404. I'd keep them, but it's your call. CebGo → Cebu Pacific and PAL Express → Philippine Airlines are genuine equivalents and should stay.

### 4.2 Sitemap

#### SM-1 · No `lastmod` values · Medium

- **Problem:** `sitemap-0.xml` has no `<lastmod>`.
- **Affected:** `astro.config.mjs` (sitemap integration)
- **Why it matters:** Google uses `lastmod` when it's consistently accurate. Each guide already records a real `updated` date in its front matter.
- **Fix:** set `lastmod` from `updated` for the five guides only. Leave it off airport and other pages until their content changes are tracked (see TR-2). Don't use the build date.

### 4.3 Titles and meta descriptions

#### META-1 · Airport page titles are inconsistent and the descriptions use jargon · Medium

- **Problem:** the three airport pages use three different title patterns:
  - "Manila NAIA Terminal Guide & Airline Directory"
  - "Bangkok Suvarnabhumi Airport (BKK) Terminal Finder" (66 characters with the suffix, so Google truncates it)
  - "Don Mueang Airport (DMK) Terminal Finder"

  The descriptions start with "Instant airline terminal mappings…" and "…gate mappings instantly", which isn't how travellers search.
- **Affected:** `src/lib/airport-copy.ts`
- **Why it matters:** the titles and descriptions are the search snippet. A consistent pattern that names the airport, its code and the question ("which terminal") matches what people search for.
- **Proposed** (all under 60 characters with " — WhichTerminal"):

  | Page | Title | Description (draft, ≤155 characters) |
  |---|---|---|
  | MNL | Manila NAIA (MNL) Terminal Guide | Which terminal your airline uses at Manila NAIA, how to get between Terminals 1, 2 and 3, and how to plan a connection, including on separate tickets. |
  | BKK | Bangkok Suvarnabhumi (BKK) Terminal Guide | Which airlines use Suvarnabhumi's Main Terminal and SAT-1, how to reach the SAT-1 gates, and how to transfer to Don Mueang. |
  | DMK | Bangkok Don Mueang (DMK) Terminal Guide | Don Mueang's international Terminal 1 and domestic Terminal 2: which airlines use each, moving between them, and the free shuttle to Suvarnabhumi. |

  Each description only states what is already on the page.

#### META-2 · Guide titles are too long for search results · Medium

- **Problem:** with the suffix, guide titles run 62–91 characters (e.g. "Suvarnabhumi to Don Mueang: how to self-transfer between Bangkok's airports — WhichTerminal" is 91). Four descriptions and the privacy page are 162–169 characters.
- **Affected:** `src/content/guides/*.mdx`, `src/pages/privacy.astro`, `src/layouts/GuideLayout.astro`
- **Why it matters:** Google truncates at roughly 60 characters (it measures pixel width), so the end of the title and the brand get cut.
- **Fix:** add an optional `seoTitle` front-matter field for the `<title>`, keep the H1 as it is, and trim the descriptions to about 155 characters. Proposed `seoTitle`s:
  - "Suvarnabhumi to Don Mueang Transfer Guide"
  - "BKK or DMK? Which Bangkok Airport Is Your Flight?"
  - "NAIA Terminal Transfers: T1, T2 and T3"
  - "Missed a Self-Transfer Connection? What to Do"
  - "Self-Transfer Checklist: Manila and Bangkok"

#### META-3 · Homepage title and H1 overclaim coverage · High

- **Problem:** the title and H1 are "Southeast Asia Airport Terminal Finder". The site covers MNL, BKK and DMK.
- **Affected:** `src/pages/index.astro`
- **Why it matters:** your brief says not to claim coverage of every Southeast Asian airport. Visitors searching for Singapore, Kuala Lumpur or Cebu would land on a page that can't help them, and leave.
- **Fix:** see HOME-1. Proposed title: "Manila & Bangkok Airport Terminal Finder".

### 4.4 Homepage

#### HOME-1 · The main message isn't stated · High

- **Problem:** the hero reads "Southeast Asia Airport Terminal Finder" and "Airline terminal mappings, transfer logistics, and travel warnings for complex regional transit hubs". It doesn't say plainly what the site helps you do, or which airports it covers.
- **Affected:** `src/pages/index.astro`
- **Fix** (wording only, same layout and styles):
  - **H1:** "Find your airport terminal and plan your connection with confidence"
  - **Subtext:** "Terminal guides for Manila NAIA, Bangkok Suvarnabhumi and Bangkok Don Mueang: which terminal your airline uses, how to change terminals or airports, and how much time to allow."

  The search box stays where it is.

#### HOME-2 · An inaccurate generalisation and unsourced figures · High

- **Problem:** the "Why Terminal Verification Matters in SEA" box makes three claims:
  - "airports like Manila and Bangkok require exiting security and transferring across busy municipal roads": wrong for BKK, where SAT-1 is airside, and for DMK, where the terminals are connected on foot.
  - "can delay you 45–60 minutes in ground traffic": no source.
  - "Budget airlines … frequently shift terminals": plausible, but no source.
- **Affected:** `src/pages/index.astro`
- **Why it matters:** an accuracy site shouldn't open with an inaccurate claim.
- **Fix:** replace the box with a short "How connections work" section built only on facts already on the site:
  - **Same ticket vs separate tickets:** link to the self-transfer checklist.
  - **Changing terminal:** Manila T1/T2/T3 is a road transfer; Suvarnabhumi SAT-1 is airside by train; Don Mueang T1↔T2 is a walk.
  - **Changing airport (BKK↔DMK):** link to the transfer guide.
  - **What decides how long you need:** airline, ticket type, bags and immigration, stated without a universal minimum.

  For the "terminals change" point, cite the March 2026 NAIA reassignments, which are already sourced in the NAIA guide.

#### HOME-3 · No links to guides, airline A–Z or the calculator page · Medium

- **Problem:** the homepage body links only to the three airport pages. The five guides, `/airlines` and `/tools/self-transfer-calculator` are reachable only from the header and footer.
- **Affected:** `src/pages/index.astro`
- **Why it matters:** these are the pages that answer "how do I transfer" questions. Links from the homepage help both visitors and crawlers find them.
- **Fix:** add a "Transfer guides" row of the existing `GuideCard`s (published guides only) and an "All airlines A–Z" link under the search box. The calculator stays embedded.

#### HOME-4 · Airport card copy is jargon-heavy · Low

- **Problem:** "inter-terminal transfer logistics across physically separated runway zones", "full-service vs. LCC carrier splits", "2 Airports Split".
- **Affected:** `src/pages/index.astro`
- **Fix:** plain-English one-liners. For example: "Terminals 1, 2 and 3, which airline uses each, and the free shuttle between them." Keep the card design.

### 4.5 Data trust and "last checked" dates

#### TR-1 · Most rows show no "last checked" date · High

- **Problem:** rows with both a source URL and a checked date:

  | Airport | Rows with a "Last checked" date | Rows with no source URL |
  |---|---|---|
  | MNL | 0 of 52 | 39 |
  | BKK | 1 of 71 | 69 |
  | DMK | 3 of 20 | 17 |

  NAIA terminal assignments changed on 29 March 2026 (sourced in the NAIA guide), and none of the Manila rows on this branch has been date-checked since.
- **Affected:** `data/airports/*.json`
- **Why it matters:** your brief asks every guide to show when its information was last checked, and the directory is the site's main answer.
- **Fix:**
  1. Bring in the scraper's Manila confirmations (49 rows confirmed on 2026-12-14). See TR-3: it needs resolving first.
  2. For the 4 Manila split rows the scraper can't confirm (PAL and AirAsia, domestic and international), attach sources. The AirAsia Newsroom article already in `mnl.json` covers AirAsia international at T1. PAL needs an official PAL or NNIC source.
  3. Check BKK and DMK manually against AOT's airline lists (the exact pages still need finding, §5).
  4. Update the dates only for rows you actually check.

#### TR-2 · Airport pages show no page-level "information last checked" · High

- **Problem:** `updatedAt` is `null` in all three airport files, and nothing on the page says when it was last checked. Guides show "Updated 8 Dec 2026"; airport pages don't.
- **Affected:** `data/airports/*.json`, `src/pages/[airport].astro`
- **Fix:** show "Terminal list last checked: {date}" near the top of each airport page, using the most recent `checkedOn` across its rows. Show it only when a date exists, plus a count such as "49 of 52 airlines checked against NNIC". Set `updatedAt` by hand when the prose changes. Don't fill it in from the build date.

#### TR-3 · The pending scraper branch would undo the PAL Express merge · High

- **Problem:** `origin/auto-terminal-update` (`124bcbb`, 14 Dec 2026) confirms 49 Manila rows with no terminal changes. It also re-adds `pal-express` (2P) at T2, because NNIC still lists 2P. This branch merged PAL Express into Philippine Airlines (commit `2e0f5c7`) and redirects `/airline/pal-express` → `/airline/philippine-airlines`.
- **Affected:** `scripts/audit-db.mjs`, `data/airlines.json`, `data/airports/mnl.json`, `public/_redirects`
- **Why it matters:**
  - Merging the scraper PR would undo the merge.
  - The new page would be unreachable, because the redirect runs before the page is served.
  - The scraper would re-add 2P every week.
- **Fix:** before merging, teach `audit-db.mjs` to map NNIC's 2P entry to `philippine-airlines` (e.g. through `aliases`, or a small alias map), then rerun the scraper or take only the `checkedOn` updates from that branch. Don't merge the branch as it stands.

#### TR-4 · Descriptive claims on the terminal cards have no source · Medium

- **Problem:** these claims have no recorded source:
  - **MNL T3:** "Direct access via Runway Manila footbridge to Newport World."
  - **DMK:** "two physically connected passenger terminals … inside the same building". This also reads oddly next to "two terminals".
  - **DMK T1↔T2:** "3–5 min indoor walk". Already recorded as an editorial estimate, and the page and FAQ label it as one.
  - **DMK T1:** "Main hub for AirAsia Int'l, Thai Lion Air Int'l & regional LCCs."
  - **MNL T1:** "Legacy Foreign & Int'l Hub". Jargon.
- **Affected:** `data/airports/mnl.json`, `data/airports/dmk.json` (terminal `summary` fields), `src/components/guides/DmkGuide.astro`
- **Fix:** find an AOT or NNIC source for each, or reword so it states only what the directory shows (e.g. "International flights; see the list below for airlines"). Label any remaining estimate as an estimate.

#### TR-5 · A primary source wouldn't resolve, and one blocks automated checks · Medium

- **Problem:**
  - `https://www.thailand.go.th/issue-focus-detail/001_01_090` (the main source for the BKK↔DMK shuttle) didn't resolve from this machine ("Could not resolve host"). It may be a temporary or regional DNS problem.
  - `business.inquirer.net/?p=246772` (AirAsia Philippines at DMK) returned 403 to an automated request; it probably works in a normal browser.
- **Affected:** `data/airports/bkk.json`; the BKK and DMK pages and three guides
- **Fix:** open both in a browser. If thailand.go.th has moved or gone, use the AOT Don Mueang page (already cited) as the primary source.

### 4.6 Airport guides and internal linking

The full topic-by-topic gap list for each airport is in §5.

#### AG-1 · Don Mueang page is thin · High

- **Problem:** the guide section is two short H3s ("Terminal Structure" and the shuttle). There's nothing on:
  - getting to Bangkok by rail, bus or taxi
  - places to stay
  - arrival immigration and bags on a connection
  - Thai AirAsia flying from both airports (this is in an FAQ, not the body)
- **Affected:** `src/components/guides/DmkGuide.astro`
- **Fix:** add sections only after the facts have been sourced (§5), using official AOT, SRT and airline pages. Use the existing `FromOurTrip` boxes only where your experience bank has real DMK material (the current bank has none).

#### AG-2 · Ground transport and accommodation are missing from all three airport pages · High

- **Problem:**
  - **MNL:** has first-hand Grab and Holiday Inn (T3) material, but no official transport options and nothing for T1 or T2.
  - **BKK:** no Airport Rail Link, no public taxi, no hotel information.
  - **DMK:** no SRT Red Line, buses or hotels.
- **Fix:** research and add only what official sources confirm (§5). Don't add prices unless an official page publishes them, and date them when you do.

#### AG-3 · Connections on a single ticket aren't explained · High (BKK), Medium (MNL)

- **Problem:** the site is built around self-transfers. Nothing explains what happens on a single ticket:
  - Suvarnabhumi transfer security
  - international → domestic on a through ticket (where you clear immigration, whether bags are re-checked)
  - the same for Manila T1 → T3
- **Fix:** add a short "Connecting on one ticket" section per airport, but only once AOT or the airlines confirm the procedure (§5). Until then, say plainly that through-ticket procedures depend on the airline and that travellers should check with it.

#### AG-4 · Guide content is buried below the board and directory · Medium

- **Problem:** on each airport page the order is:
  1. Search
  2. Terminal cards
  3. Calculator
  4. Departures board (600 px iframe)
  5. Directory (up to 71 cards on BKK)
  6. Guides
  7. Transfer guide prose
  8. FAQ

  On a phone the transfer advice is several screens down, and there's no quick way to reach it.
- **Affected:** `src/pages/[airport].astro`
- **Fix:** add an "On this page" jump list under the hero, reusing the guide TOC styles: Terminals · Calculator · Departures · Airlines · Getting between terminals · FAQ. Add IDs to the sections. Leave the order as it is, since the search-first layout suits the main use.

#### AG-5 · The NAIA guide isn't linked from the Bangkok pages · Low

- **Problem:** "Guides for this airport" correctly shows only guides for that airport, but some guides are relevant to all three. The cross-airport guides are already linked from all three pages. Only `naia-terminal-transfers` is MNL-only, which is correct.
- **Fix:** none needed. Recorded so nobody "fixes" it.

#### LINK-1 · `/airlines` is linked from only two body pages · Low

- **Problem:** in-body links to `/airlines` come from `/about` and `/guides/bkk-or-dmk` (plus the noindex airline pages).
- **Fix:** add the homepage link (HOME-3) and an "All airlines A–Z" link in each airport page's Airlines Index header.

### 4.7 Structured data

#### SD-1 · Single-item BreadcrumbList on the homepage · Low

- **Problem:** the homepage outputs a BreadcrumbList containing only "Home".
- **Affected:** `src/layouts/BaseLayout.astro`
- **Fix:** skip the BreadcrumbList when there are no crumbs after Home.

#### SD-2 · Airport pages have BreadcrumbList JSON-LD but no visible breadcrumb · Low

- **Problem:** guides show a visible Home › Guides › title trail. Airport pages output Home › Airport in JSON-LD with nothing visible.
- **Why it matters:** Google prefers structured data that reflects visible content. This is a minor inconsistency, not an error.
- **Fix:** add the same small visible breadcrumb the guides use (Home › Manila NAIA).

#### SD-3 · Article JSON-LD has no `image` · Low

- **Problem:** the guides' Article markup has no image. Google lists `image` as recommended, not required.
- **Fix:** add an image only once a real one exists (see SEO-OG). Don't invent one.

Nothing else is proposed for structured data. Organization, WebSite, Airport, FAQPage and Article contain only facts that are on the page. A `SearchAction` isn't appropriate, because search runs only in the browser.

### 4.8 Social sharing

#### SEO-OG · No `og:image` · Medium

- **Problem:** no page has an `og:image` or `twitter:image`, so links shared on WhatsApp, Facebook, Reddit and similar have no preview image.
- **Affected:** `src/layouts/BaseLayout.astro`
- **Fix:** create one static 1200×630 branded image from the existing logo and colours (a hand-made PNG in `public/assets/`, no new dependency), and reference it site-wide with `og:image`, `og:image:alt` and `twitter:card=summary_large_image`. Per-page images can come later. **Needs your approval:** earlier phases ruled out stock and AI images.

### 4.9 404 page

#### 404-1 · The 404 page could do more · Low

- **Problem:** it already returns a real 404, explains the error and links to the three airports, the calculator and the homepage. It doesn't link to the guides or the airline A–Z, and has no search.
- **Affected:** `src/pages/404.astro`
- **Fix:**
  - add the published guides and "All airlines A–Z"
  - add a one-line note on what the site covers ("We cover Manila NAIA, Bangkok Suvarnabhumi and Bangkok Don Mueang")
  - optionally reuse the homepage search script
  - keep the layout and `noindex`

  The HTTP 404 status comes from Cloudflare Pages serving `404.html`, so it isn't affected.

### 4.10 Accessibility

#### A11Y-1 · No skip link · Medium

- **Problem:** keyboard users have to tab through the logo, the header nav and, on airport pages, the whole search, calculator and directory before reaching the guide content.
- **Affected:** `src/layouts/BaseLayout.astro`, `src/styles/global.css`
- **Fix:** a visually hidden "Skip to main content" link that appears on focus, targeting `<main id="main">`.

#### A11Y-2 · Logo alt text · Low

- **Problem:** `alt="WhichTerminal Logo"` on the home link. Screen readers announce "link, WhichTerminal Logo".
- **Fix:** `alt="WhichTerminal home"`.

#### A11Y-3 · Emoji and capitals in headings and labels · Low

- **Problem:** "⚡ Self-Transfer Risk Calculator" (read aloud as "high voltage, Self-Transfer…"). Calculator labels are typed in capitals ("INCOMING AIRLINE"), and some screen readers spell those out.
- **Affected:** `src/components/Calculator.astro`, `src/lib/airport-copy.ts`
- **Fix:** wrap decorative emoji in `<span aria-hidden="true">`, and write the labels in normal case with `text-transform: uppercase` in CSS. The visual result is the same.

#### A11Y-4 · Duplicate calculator heading on the tool page · Low

- **Problem:** `/tools/self-transfer-calculator` has the H1 "Self-Transfer Risk Calculator" followed immediately by the H2 "⚡ Self-Transfer Risk Calculator".
- **Fix:** let the component take a heading override and use "Estimate your connection" on the tool page.

#### A11Y-5 · Search input focus relies on a border colour change · Low

- **Problem:** `.search-field input` sets `outline: none`, so the only focus cue is the border changing to the accent blue.
- **Fix:** add a `:focus-visible` outline to match the FAQ and video buttons.

### 4.11 Performance

#### PERF-1 · The logo is 83 KB · Low

- **Problem:** `public/assets/logo.png` is 866×288 px (83 KB) but displays 80 px tall on every page.
- **Fix:** export a 2× version (about 240 px tall) and compress it, or provide WebP with a PNG fallback. That should be under 15 KB. Keep `width`/`height` in the same ratio.

#### PERF-2 · The 512 px icon is 257 KB · Low

- **Problem:** only the web manifest uses it, but it's precache-sized.
- **Fix:** compress it (lossless PNG optimisation should roughly halve it).

### 4.12 UX and mobile (from the code; not tested visually)

#### UX-1 · Departures board is a fixed 600 px tall · Low

- **Problem:** on a phone the iframe takes about a screen and a half of scrolling before the airline list.
- **Fix:** confirm on a real device in Phase 7. If needed, use a shorter height on narrow screens. Don't remove the board.

#### UX-2 · Inconsistent heading case and jargon on airport pages · Low

- **Problem:** airport pages use Title Case ("Check-in vs Departure Gate Warning", "Inter-Terminal Transit Times"); guides use sentence case. Terms like "Int'l", "LCC" and "Legacy Foreign" appear in cards.
- **Fix:** move airport page headings to sentence case and spell out abbreviations. Wording only.

### 4.13 Housekeeping

#### HK-1 · Local Node differs from the Cloudflare build · Low

- **Problem:** `.node-version` pins 22.23.4 (what Cloudflare uses), but this audit's build ran on Node 26.14.0.
- **Fix:** in Phase 8, run the build under 22.23.4 (e.g. `npx -y node@22.23.4`, or `fnm`) so test results match production.

#### HK-2 · `favicon.ico` and `apple-touch-icon.png` return 404 · Low

- **Problem:** browsers and iOS request these by default. The site declares a PNG favicon, so tabs are fine, but the requests show up as 404s in logs.
- **Fix:** add a 180×180 `apple-touch-icon.png` from the existing icon, and `<link rel="apple-touch-icon">`.

#### HK-3 · Source links are `nofollow` · Low

- **Problem:** guide and transfer source links (government, AOT, NNIC, airlines) use `rel="noopener nofollow"`.
- **Why it matters:** nofollow isn't needed for sources you cite and trust. Followed citations to official sources are normal.
- **Fix:** use `rel="noopener"` for official sources. Keep `nofollow` (or `sponsored`) for affiliate links later.

#### HK-4 · No HSTS or CSP headers · Low (outside the brief)

- **Problem:** `public/_headers` sets caching only. `nosniff` and a referrer policy are already served.
- **Fix:** consider `Strict-Transport-Security` once you're sure every subdomain is HTTPS. A CSP would need care because of the Avionio and YouTube iframes. Not part of this work unless you want it.

---

## 5. Airport guide gap review (Phase 4 checklist)

✅ = covered on the airport page · ◐ = partly, or only in a guide · ❌ = missing.
"Source needed" means the fact must come from an official page before it's written.

### Manila NAIA (MNL)

| Topic | Status | Notes and source needed |
|---|---|---|
| The terminals | ✅ | T1, T2 and T3 cards. **Unverified:** whether any other terminal (e.g. T4) still handles passenger flights after turboprops moved to Clark on 29 March 2026. Source needed: NNIC. |
| Which airlines use each terminal | ◐ | 52 rows, none date-checked on this branch (TR-1). The scraper has confirmed 49 against NNIC. |
| Transfers between terminals | ✅ | NNIC shuttle (sourced) + T1/2↔T3 road estimate (labelled). |
| Shuttle or road transfer arrangements | ✅ | As above. Source needed: NNIC's own shuttle page, if one exists (currently AirAsia Newsroom and InsiderPH). |
| International → domestic | ◐ | PAL/AirAsia split on the page; worked examples only in the NAIA guide. |
| Domestic → international | ◐ | Only in the NAIA guide. |
| Baggage and immigration | ◐ | First-hand T3 arrival notes; the general rule for separate tickets is only in the guides. |
| Separate-ticket connections | ◐ | Guides only. Add a short summary and link on the airport page. |
| Connecting on one ticket | ❌ | Source needed: PAL and Cebu Pacific transfer pages. |
| Airport transport options | ◐ | Grab (first-hand). Source needed: NNIC/MIAA ground-transport page (taxis, buses). |
| Nearby accommodation | ◐ | Holiday Inn by T3 (first-hand, 2025). Nothing for T1/T2. Source needed: NNIC, or the hotels' own sites for the walkway claim. |
| Last checked shown | ❌ | TR-2 |

### Bangkok Suvarnabhumi (BKK)

| Topic | Status | Notes and source needed |
|---|---|---|
| Main terminal | ✅ | Check-in, immigration and bags all in the Main Terminal (sourced to AOT). |
| SAT-1 | ✅ | APM, S101–S128, allow about 20 min (AOT). |
| Airlines and terminals | ◐ | 71 rows, 1 date-checked. **No automated source.** Source needed: AOT airline/check-in list. |
| International connections (one ticket) | ❌ | Source needed: AOT transfer procedure (transfer security, transfer counters). |
| Domestic connections | ❌ | Source needed: AOT and Thai Airways (where international→domestic passengers clear immigration, bag handling). |
| Immigration and baggage | ◐ | First-hand arrival notes, labelled as one trip. |
| Transfers to Don Mueang | ✅ | AOT shuttle, sourced (TR-5: recheck thailand.go.th). |
| Airport rail and ground transport | ❌ | Source needed: SRT/Airport Rail Link official page; AOT public taxi page. Taxi fares/surcharges only if an official page states them. |
| Nearby accommodation | ❌ | Source needed: AOT, and the hotel's own site for anything connected to the terminal. |
| Last checked shown | ❌ | TR-2 |

### Bangkok Don Mueang (DMK)

| Topic | Status | Notes and source needed |
|---|---|---|
| Terminal 1 and Terminal 2 | ✅ (thin) | The "same building" wording needs a source or rewording (TR-4). |
| International and domestic operations | ✅ | T1 international, T2 domestic. |
| Airline information | ◐ | 20 rows, 3 date-checked. Source needed: AOT DMK airline list. |
| Transfers between terminals | ◐ | 3–5 min walk, labelled as an estimate. Source needed: AOT. |
| Connections involving Suvarnabhumi | ✅ | Shuttle, sourced. |
| Baggage and immigration | ❌ | Source needed: AOT (and the airlines for through-ticket transfers). |
| Airport transport | ❌ | Source needed: SRT Red Line (Don Mueang station) official page; AOT bus/taxi pages. |
| Nearby accommodation | ❌ | Source needed: AOT; the hotel's own site for any walkway claim. |
| Last checked shown | ❌ | TR-2 |

---

## 6. Information that couldn't be verified in this audit

None of these is known to be wrong. Each needs a source, or must stay labelled as an estimate.

| Claim | Where | Status |
|---|---|---|
| 131 of 143 terminal assignments | `data/airports/*.json` | No source URL (MNL 39, BKK 69, DMK 17; the other 13 MNL rows link to NNIC but have no date) |
| Manila airports "require exiting security and transferring across busy municipal roads" | Homepage | Inaccurate for BKK/DMK (HOME-2) |
| "can delay you 45–60 minutes in ground traffic" | Homepage | No source |
| Runway Manila footbridge from T3 to Newport World | MNL T3 card | No source |
| DMK terminals "inside the same building" | DMK guide | No source |
| DMK T1↔T2 "3–5 min" | DMK data, page and FAQ | Editorial estimate, labelled |
| MNL T1/2↔T3 "30–60 min" | MNL data, page and FAQ | Editorial estimate, labelled |
| BKK↔DMK "allow at least 3.5–4 hours" | BKK page, FAQ, guide | Editorial recommendation, labelled "not an official figure" |
| Calculator step times (deplane 15, immigration 45, bags 30, check-in close 45/60) | `processDefaults` | Editorial, approved by you on 2026-12-03, explained on the calculator page |
| British Airways at BKK SAT-1 | `bkk.json` | Route sourced; terminal unsourced (in `docs/DATA-QUESTIONS.md`) |
| Thai AirAsia domestic at BKK Main Terminal | `bkk.json` | Route sourced; terminal inferred (in `docs/DATA-QUESTIONS.md`) |
| Whether NAIA Terminal 4 still has passenger flights | — | Unknown |
| The Bangkok trip in the `FromOurTrip` boxes | BKK page and 3 guides | No year or video link (in `docs/CONTENT-TODO.md`) |

---

## 7. Proposed changes for approval

Nothing below has been done. Grouped by phase in your brief. **(D)** marks items that need a decision or input from you.

### Phase 2: technical SEO (low risk, no content facts)

1. `_redirects`: add the five legacy 301s (URL-1). Decide on the AirSWIFT/Sunlight Air redirects **(D)** (URL-2).
2. Sitemap `lastmod` for guides from their `updated` date (SM-1).
3. Airport page titles and descriptions (META-1). Guide `seoTitle` field and trimmed descriptions (META-2).
4. Drop the single-item homepage BreadcrumbList; add a visible breadcrumb on airport pages (SD-1, SD-2).
5. Site-wide `og:image` from the logo **(D)** (SEO-OG).
6. Source links: drop `nofollow` on official sources (HK-3).
7. Apple touch icon; compress the logo and the 512 px icon (HK-2, PERF-1, PERF-2).

### Phase 3: homepage (wording and links, same design)

8. New H1, subtext and title (HOME-1, META-3).
9. Replace the "Why Terminal Verification Matters" box with a sourced "How connections work" section (HOME-2).
10. Add guide cards and an airline A–Z link (HOME-3); plain-English airport cards (HOME-4).

### Phase 4: airport guides

11. Resolve the scraper/PAL Express conflict, then bring in the 49 Manila confirmations (TR-3, TR-1).
12. Page-level "Terminal list last checked" line (TR-2).
13. "On this page" jump list on airport pages (AG-4).
14. Research official sources for the ❌ items in §5, then write the DMK expansion, the transport and accommodation sections, and the single-ticket connection notes (AG-1 to AG-3). **(D)** I'll bring you a source list for approval before any of that copy is written.
15. Source or reword the terminal-card claims (TR-4); recheck the two source links (TR-5).

### Phase 5: 404

16. Add guides, airline A–Z and the coverage line; optional search (404-1).

### Phase 6: content plan

17. Write `WHICHTERMINAL_CONTENT_PLAN.md` covering the eight article ideas in your brief, with search intent, audience, outline, target airport page and the official sources to research. Nothing gets published.

### Phase 7: UX and accessibility

18. Skip link, logo alt, emoji `aria-hidden`, label case, duplicate heading, focus outline (A11Y-1 to A11Y-5).
19. Sentence-case headings and spelled-out abbreviations on airport pages (UX-2).
20. Visual check on desktop, tablet and mobile (UX-1). **(D)** Is Claude in Chrome available, or will you check the preview yourself?

### Phase 8: testing

21. `npm run validate` and `npm run build` under Node 22.23.4, then repeat every check in §1 against the new build and write `WHICHTERMINAL_TEST_REPORT.md`.

**Nothing in this plan deletes pages, removes functionality or changes the design.** The only removals proposed are the two optional AirSWIFT/Sunlight Air redirects (your call) and the homepage "Why Terminal Verification Matters" box, which would be replaced.

---

## 8. Questions for you

1. **Scraper branch:** OK to fix the 2P mapping in `audit-db.mjs` and take only the `checkedOn` confirmations, rather than merging `auto-terminal-update` as it stands?
2. **AirSWIFT and Sunlight Air:** keep the redirects to `/airlines`, or let those URLs return 404?
3. **Social image:** OK to make one branded `og:image` from the existing logo and colours?
4. **Research:** for the missing transport, accommodation and single-ticket sections, may I search for and read official AOT, SRT, NNIC and airline pages? I'll list what each says, with links, for your approval before writing any copy.
5. **Search Console:** can you export the "Not found (404)" and "Page with redirect" reports? They're the only reliable way to find other old URLs that have backlinks.
6. **NAIA Terminal 4:** do you know whether any passenger airline still uses it after 29 March 2026?
