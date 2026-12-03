# Phase 3 (part A) plan: trust pages, guides infrastructure, draft content

Status: **PLAN ONLY, awaiting approval.** Nothing below is built yet.
Branch: `phase-3-content`, from `main` @ `aded6c0` (Phase 2 merged + Node 22.23.4 pin).
Based on: `docs/AUDIT.md` §3.5 (AdSense and affiliate readiness) and the Phase 3 brief.

---

## 0. Ground rules I'll apply

- **Language:** British English (organise, travellers, colour), short paragraphs, plain headings. No "ultimate", "everything you need to know" or similar.
- **Facts:** every time, location, hour or rule comes from either:
  - `data/airports/*.json`, rendered through components so numbers can't drift, or
  - a source I have **read** before citing it.

  Each guide lists its sources in front matter and shows them at the end. Editorial estimates are labelled "estimate". If a candidate source below doesn't say what I expect when I read it, I drop the claim rather than keep it unsourced.
- **First-hand gaps:** a `<Placeholder>` component containing the literal text `JAMES:` (searchable). It shows as a visible yellow box in dev and preview builds and renders **nothing** in production. MDX can't use `<!-- -->` comments, so a component replaces them. All placeholders will be listed in the final summary.
- **Images:** an `<ImageSlot alt="…" shot="…">` component. In dev and preview it shows a dashed box with the alt text and suggested shot; in production it renders nothing. No stock or AI images.
- **Not legal advice:** Terms and Privacy will be careful, plain-English drafts. I'll recommend a quick professional review before AdSense goes live (see Q3 on jurisdiction).

---

## 1. Trust pages

| Page | Change | Content outline |
|---|---|---|
| `/about` | Rewrite | **Who runs it:** James Bratch, a Jersey-based travel creator behind the Searching Paradise YouTube channel (Southeast Asia travel), who built it after dealing with self-transfers himself. **What the site covers:** MNL, BKK, DMK, and why self-transfers specifically. **How data is collected and checked:** official airport operators (NNIC, AOT), airline sites and press releases, a weekly automated check of NNIC's Manila airline list, the "Last checked" dates (shown only where we have a source and date), and the editorial estimates being labelled. **How to report a mistake:** link to /contact. **How the site is funded:** advertising and affiliate links, with no effect on terminal data, and links will be labelled. All "zero ads"/"ad-free" wording removed. |
| `/terms` | **New** | Information only, no guarantee. Terminals, procedures, shuttles and rules change; always confirm with your airline and the airport. No liability for missed flights or connections, losses, or decisions made using the site. Calculator results are estimates. Third-party content (Avionio departures board, affiliate partners, external links) is the third party's responsibility. Acceptable use. Changes to the terms. Governing law (Q3). Contact. "Last updated" date. |
| `/privacy` | Rewrite | Who we are and how to contact us (contact@whichterminal.com). What we collect (nothing directly; no accounts or forms). Cloudflare Web Analytics (cookieless, no personal data, aggregated). Server and security logs from Cloudflare hosting. The Avionio iframe, which loads from avionio.com under their policy. Service worker and local cache. **Advertising (planned):** Google AdSense; Google's use of cookies and advertising identifiers ([policies.google.com/technologies/partner-sites](https://policies.google.com/technologies/partner-sites)); opting out of personalised ads ([adssettings.google.com](https://adssettings.google.com)); consent for UK/EEA visitors before any non-essential cookies. **Affiliate links:** partners may set cookies when you click through, and we receive a commission. **Rights:** under UK GDPR / EU GDPR (or Jersey law, Q3): access, rectification, erasure, restriction, objection, portability, withdrawal of consent, and complaint to the supervisory authority. Legal bases (legitimate interests for analytics and security; consent for ad cookies). Retention. Changes. "Last updated: 3 December 2026". |
| `/contact` | Extend | New "Report a terminal mistake" section listing what to include: airline and flight number, airport and terminal you were told or saw, date of travel, how you know (boarding pass, signage, airline email, airport website) plus a link, and optionally a photo. Explains that reports are checked against an official source before the data changes. Existing text kept. |
| Footer | Edit | Add **Terms** next to Privacy. All trust pages stay indexable and in the sitemap. |

---

## 2. Guides infrastructure

### 2.1 Content collection

`src/content/guides/*.mdx`, with this schema in `src/content.config.ts`:

```ts
guides: defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(170),
    slug: z.string().regex(SLUG),                    // must match the file name
    airports: z.array(z.enum(['mnl', 'bkk', 'dmk'])).min(1),
    updated: z.string().regex(ISO_DATE),
    sources: z.array(z.object({ title: z.string(), url: z.string().regex(/^https:\/\//) })).min(1),
    draft: z.boolean(),
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }).strict(),
})
```

- **New dependency: `@astrojs/mdx` 8.1.6** (peer `astro ^7.2.10`, engines `node >=22.23.4`), needed so guides can embed components (Q1).

### 2.2 Drafts: production vs dev/preview

| Build | Drafts built? | Draft pages | `/guides` index | Sitemap |
|---|---|---|---|---|
| `astro dev` | yes | `noindex` + visible "Draft" banner, placeholders visible | lists drafts (marked Draft) | n/a |
| **Preview** (`INCLUDE_DRAFTS=1`, or any Cloudflare branch other than `main`) | yes | same as dev | lists drafts | drafts excluded by the sitemap filter |
| **Production** (Cloudflare `CF_PAGES_BRANCH=main`, or plain `npm run build`) | **no**: no HTML emitted | — | published guides only | published guides only |

- One helper, `includeDrafts()`, decides this: true in dev, when `INCLUDE_DRAFTS=1`, or when `CF_PAGES_BRANCH` is set and isn't `main`.
- The wrangler preview will be built with `INCLUDE_DRAFTS=1 npm run build`.
- **`/guides` while every guide is a draft (Q5).** In production the index would be empty, which is a thin page. Proposal: while there are 0 published guides, `/guides` renders a short "Guides are on the way" page with `noindex` and stays out of the sitemap, and the header/footer/airport links to it are hidden. Everything switches on automatically when the first guide has `draft: false`.

### 2.3 Guide layout (`src/layouts/GuideLayout.astro`, on top of BaseLayout)

Order on the page:
1. **Breadcrumb:** visible Home › Guides › title (plus BreadcrumbList JSON-LD, as today).
2. **Header:** h1, description, "Updated 3 Dec 2026", and the airports covered (links).
3. **Table of contents:** from the MDX headings (`render()` returns them), h2 and h3.
4. **Body:** MDX.
5. **FAQ section:** visible, plus `FAQPage` JSON-LD, only when `faqs` is non-empty.
6. **Sources:** numbered list of `sources`, plus any data sources used by embedded `TransferTimeline`s, with their "Last checked" dates.
7. **Related airports:** "Related airport pages" links.
8. **"Something wrong? Tell us":** links to `/contact#report-a-mistake`.

`Article` JSON-LD is **not** planned. It would need an author and dates, which is fine, but nothing requires it; I can add it if you want (Q8).

### 2.4 Components (`src/components/content/`)

| Component | Purpose |
|---|---|
| `FAQ.astro` | Visible Q&A (`<details>`/`<summary>`, works without JS) + `FAQPage` JSON-LD. Used by guides **and** airport pages. |
| `Callout.astro` | `type="tip" \| "warning"`, titled box. |
| `StepList.astro` | Numbered steps (ordered list with styled counters). |
| `TransferTimeline.astro` | Props `transfer="bkk-dmk-shuttle"` (+ optional `from`/`to`). Renders steps and times **from `data/airports/*.json`** (`planMins`, `facts`, `advice`, sources), so guides and airport pages can't drift. Can also run a worked example through `src/lib/calculator.ts` (e.g. "intl arrival with bags at BKK → domestic at DMK"), so the guide's timeline equals the calculator's. |
| `Placeholder.astro` | The `JAMES:` box (dev/preview only). |
| `ImageSlot.astro` | The image placeholder (dev/preview only). |
| `TableOfContents.astro`, `SourceList.astro`, `GuideCard.astro` | Layout pieces; `GuideCard` is used on `/guides` and the airport pages. |

New CSS goes in a clearly marked block in `global.css`, reusing the existing tokens (card background, borders, accent blue) so it matches the site.

### 2.5 Links from airport pages

A "Guides for this airport" section on each airport page, above the guide box, listing guides whose `airports` include that airport. It's hidden when there are none: in production that means it stays hidden until the first guide is published.

### 2.6 Validation

`npm run validate` additions:
- **Fail if:**
  - a **non-draft** guide still contains a `JAMES:` placeholder or an `<ImageSlot>`, so unfinished content can't go live by accident;
  - a slug doesn't match its file name;
  - a slug is duplicated;
  - a source URL isn't https;
  - a `TransferTimeline` references an unknown transfer id.
- **Report:** a count of placeholders and image slots per guide.

---

## 3. Guide drafts (all `draft: true`, 900–1,500 words, 3–6 FAQs each)

Sources marked **(data)** are already recorded in `data/airports/*.json`. The others are **candidates I'll read before citing**: any that don't support the claim get dropped, and the claim with them.

### 3.1 `/guides/bkk-dmk-self-transfer`: Suvarnabhumi ↔ Don Mueang
- **Outline:**
  - When you need this (separate tickets; bags; re-check-in)
  - The free AOT shuttle: pick-up points, hours, frequency, eligibility (`TransferTimeline` / facts)
  - Taxi and Grab alternatives: where to queue, and only what an official page says about fares/surcharges/tolls
  - Step by step, BKK → DMK
  - Step by step, DMK → BKK
  - Worked timeline (calculator example)
  - Our 3.5–4 h recommendation (labelled editorial)
  - If you miss the shuttle or the flight (links to guide 5)
- **Placeholders:** shuttle journey you actually had; queue length at Gate 3; taxi experience.
- **Image slots:** "BKK Main Terminal Level 2 Gate 3 shuttle stop sign"; "DMK Terminal 1 Level 1 Gate 6 shuttle stop"; "Inside the AOT shuttle bus / boarding-pass check".
- **FAQs (draft):** Is the shuttle free? Who can use it? How long does it take? What if I don't have a boarding pass yet? Is a taxi faster?
- **Sources:**
  - (data) thailand.go.th shuttle page; donmueang.airportthai.co.th shuttle page
  - Candidates: Suvarnabhumi and Don Mueang official public-taxi pages on airportthai.co.th; Grab Thailand airport pickup help page

### 3.2 `/guides/naia-terminal-transfers`: Manila T1/T2/T3
- **Outline:**
  - The three terminals and who uses them, generated from data: key carriers per terminal, linking to the full directory
  - The free NNIC inter-terminal shuttle (data)
  - Grab/taxi to and from T3 (editorial estimate 30–60 min, labelled)
  - Domestic ↔ international connections: PAL and AirAsia split terminals, Cebu Pacific all at T3
  - Worked timelines (PAL intl T1 → Cebu Pacific T3; AirAsia intl T1 → AirAsia domestic T2)
  - Arrival formalities, linking to official eTravel and Bureau of Immigration pages
- **Placeholders:** shuttle stop location and wait; Grab pickup experience at T3.
- **Image slots:** "NNIC inter-terminal shuttle stop at T1"; "T3 arrivals Grab pickup area".
- **FAQs:** Is there a free shuttle between terminals? How long from T1 to T3? Which terminal does Cebu Pacific use? Do PAL domestic and international use the same terminal?
- **Sources:**
  - (data) AirAsia Newsroom (shuttle 24/7), InsiderPH (every 15–30 min), newnaia.com.ph airline list
  - Candidates: newnaia.com.ph shuttle/transport page; etravel.gov.ph; immigration.gov.ph

### 3.3 `/guides/self-transfer-checklist`
- **Outline:**
  - What "self-transfer" means and what isn't protected
  - **Before booking:** layover length (link to the calculator), the same airport or not (BKK/DMK), baggage allowances on both tickets, check-in cut-offs (CEB example from data)
  - **Before flying:** entry rules for the transit country (official links only, no advice), arrival cards (Thailand TDAC, Philippines eTravel), insurance with missed-connection/travel-delay cover (what to look for, linking to a UK consumer guide), offline copies, SIM/eSIM
  - **On the day:** bags, check-in deadlines, where to go
  - Printable checklist (StepList)
- **Placeholders:** your own checklist habits.
- **Image slots:** none (text-only).
- **FAQs:** Do I need a visa to self-transfer in Thailand/the Philippines? Will my bags be transferred? Does travel insurance cover missed self-transfers?
- **Sources (candidates):** gov.uk FCDO travel advice (Thailand, Philippines) entry requirements; tdac.immigration.go.th; etravel.gov.ph; Thai MFA visa exemption page; MoneyHelper (UK government-backed) travel insurance guidance; UK CAA page on missed connections on separate bookings

### 3.4 `/guides/bkk-or-dmk`: which Bangkok airport?
- **Outline:**
  - The codes (BKK vs DMK) and where they appear (ticket, booking email, boarding pass)
  - Which airlines use which, generated from data: airlines at **both** airports (9 today: Thai AirAsia, AirAsia Malaysia, Bangkok Airways, 9 Air, Spring Airlines, Cebu Pacific, Batik Air Malaysia, Air Macau, Myanmar Airways International), so the code matters
  - Common mistakes: "Bangkok (any)" bookings, codeshares, mixing up airport names in taxis
  - What to do if you're at the wrong airport (shuttle facts from data; link to guide 1)
- **Placeholders:** a real mix-up story, if any.
- **Image slots:** "Boarding pass with the airport code highlighted" (your own, redacted).
- **FAQs:** How do I know if my flight is BKK or DMK? Does Thai AirAsia fly from both? What if I go to the wrong airport? How far apart are they?
- **Sources:** (data) only, plus the two AOT airport sites and the airline sources already in data (AirAsia newsroom ×2, Bangkok Airways)

### 3.5 `/guides/missed-self-transfer-connection`
- **Outline:**
  - Why self-transfers aren't protected (separate contracts)
  - What to do at the airport, step by step: contact the second airline, ask about rebooking/no-show fees, check whether the first airline's delay gives you rights on *that* ticket
  - Refunds/claims basics with official links: UK CAA (UK261), EU "Your Europe" air passenger rights, Philippines CAB Air Passenger Bill of Rights, Thailand CAAT passenger rights, each summarised only as far as the official page says
  - Insurance claims (keep evidence)
  - Reducing the risk next time: buffer, calculator, avoiding cross-airport same-day connections, daytime connections
- **Placeholders:** if you've missed one, what happened.
- **Image slots:** none.
- **FAQs:** Will the second airline rebook me for free? Can I claim compensation? Does insurance pay for a new ticket? What evidence should I keep?
- **Sources (candidates):** caa.co.uk delays/cancellations and missed connections; europa.eu air passenger rights; cab.gov.ph passenger bill of rights; caat.or.th passenger rights page

---

## 4. Airport page FAQs (built from data, visible, `FAQPage` JSON-LD)

Answers are generated from the JSON at build time, so they change when the data changes. Estimates are labelled.

| Airport | Questions (4–6) |
|---|---|
| MNL | Which terminal does Cebu Pacific use? (assignment) · Which terminal do Philippine Airlines domestic and international flights use? (split rows) · Is there a free shuttle between Terminals 1, 2 and 3? (`mnl-t1-t2` + NNIC) · How long does it take to get from Terminal 1 or 2 to Terminal 3? (`mnl-t1-t2-to-t3`, "estimate") · Which terminal does AirAsia use? (split rows) |
| BKK | Where do I check in for SAT-1 flights? (`SAT1.checkInAt = MAIN`) · How long does it take to reach the SAT-1 gates? (`bkk-main-sat1`) · Which airlines use SAT-1? (assignments) · Is there a free shuttle between Suvarnabhumi and Don Mueang? (`bkk-dmk-shuttle`) · How long should I allow for a BKK↔DMK self-transfer? (advice, "our recommendation") |
| DMK | Which terminal is for international flights? · How do I get between Terminal 1 and Terminal 2? (`dmk-t1-t2`, "estimate") · Where does the free shuttle to Suvarnabhumi leave from? (shuttle facts) · Does Thai AirAsia fly from Don Mueang or Suvarnabhumi? (both, from data) |

**Expectation:** since 2023, Google shows FAQ rich results mainly for government and health sites, so the `FAQPage` markup is valid but unlikely to produce rich results here. The visible FAQs still help readers and add page content.

---

## 5. Files

```
src/content/guides/{bkk-dmk-self-transfer,naia-terminal-transfers,self-transfer-checklist,bkk-or-dmk,missed-self-transfer-connection}.mdx
src/content.config.ts               + guides collection
src/lib/guides.ts                   includeDrafts(), getGuides(), guidesForAirport()
src/lib/airport-faqs.ts             data → FAQ items per airport
src/layouts/GuideLayout.astro
src/components/content/{FAQ,Callout,StepList,TransferTimeline,Placeholder,ImageSlot,TableOfContents,SourceList,GuideCard}.astro
src/pages/guides/index.astro
src/pages/guides/[slug].astro
src/pages/terms.astro               new
src/pages/{about,privacy,contact}.astro   rewritten/extended
src/pages/[airport].astro           + FAQ + "Guides for this airport"
src/components/SiteFooter.astro     + Terms (+ Guides when ≥1 published)
astro.config.mjs                    + mdx(); sitemap filter excludes draft guide URLs
scripts/validate-data.ts            + guide checks
docs/PHASE3-PLAN.md                 this file
```

---

## 6. Testing

1. `npm run validate` and `npm run build` pass on Node 22.23.4.
2. **Production build** (`npm run build`, no flag): no `dist/guides/<draft>.html`; `sitemap-0.xml` has no `/guides/…` drafts; `/guides` is noindex while empty; no `JAMES` or ImageSlot markup anywhere in `dist/`.
3. **Preview build** (`INCLUDE_DRAFTS=1 npm run build`): drafts are built, carry `noindex`, are absent from the sitemap, and placeholders are visible.
4. Word count per guide (900–1,500) and FAQ count (3–6), reported in a table.
5. JSON-LD parses; FAQ JSON-LD appears only where `faqs` exist; one `<h1>` per page; absolute canonicals.
6. Lighthouse on home, one airport page, `/about` and one draft guide (preview): performance ~100, CLS 0.
7. Deploy the preview with wrangler (`--branch phase-3-content`) **after** any push, then re-check the alias (the Git build issue from Phase 2).
8. I'll redo `check:migration`'s legacy ref (it can't read `hubs/` from `main` any more) only if you want it; otherwise I'll leave it out of this phase.

---

## 7. Open questions

1. **MDX:** OK to add `@astrojs/mdx` 8.1.6 as the only new dependency?
2. **Searching Paradise:** what's the channel URL (and any other profiles you want linked)? I'll use it on /about and as `sameAs` in the Organization JSON-LD. I won't guess the handle.
3. **Jurisdiction:** you're Jersey-based, and Jersey isn't part of the UK. It has its own data protection law (Data Protection (Jersey) Law 2018, regulator: the Jersey Office of the Information Commissioner) and its own courts. Your brief says "UK law" and "UK GDPR/EU GDPR". Should Terms say **"laws of Jersey"** or **"laws of England and Wales"**, and should Privacy name the **JOIC** (plus the ICO/EU authorities for visitors' own countries)? I'll draft whichever you choose, with a note recommending a professional check.
4. **Business identity:** is the site run by you personally or by a company? Privacy policies normally name the data controller.
5. **Empty `/guides` in production:** OK with the proposal in §2.2 (noindex + links hidden until the first guide is published)?
6. **Placeholders:** OK that `JAMES:` boxes and image slots are visible in dev/preview only, and that `validate` **fails** if a published guide still contains one?
7. **Analytics:** confirm Cloudflare Web Analytics is enabled on the production site (the policy will say we use it).
8. **Article JSON-LD** on guides (author James Bratch, dates): add it or not?
