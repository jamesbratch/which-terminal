# WhichTerminal.com: production deployment checklist

**Prepared:** 16 December 2026 · **Nothing has been deployed.** Each step needs your go-ahead.

## Current setup (read from Cloudflare, read-only, 16 Dec 2026)

| Setting | Value |
|---|---|
| Pages project | `which-terminal`, connected to the GitHub repo `which-terminal` |
| Production branch | `main` (pushing to `main` deploys to production) |
| Preview deployments | On for **all** branches (`<branch>.which-terminal.pages.dev`) |
| Build command | `npm run build` (runs `validate` first, so bad data fails the build) |
| Output directory | `dist` |
| Root directory | (repo root) |
| Node version | From `.node-version`: 22.23.4 |
| Production environment variables | None (none needed) |
| Custom domain | `whichterminal.com`; `www.whichterminal.com` and `http://` both 301 to `https://whichterminal.com/` (checked live) |
| Latest deployment | A preview of `auto-terminal-update` @ `124bcbb` (14 Dec). Don't merge that branch. |

## Branch state (rechecked 16 Dec 2026 after `git fetch`; corrects the first version of this checklist)

| Branch | Tip | Relationship |
|---|---|---|
| `origin/main` (production) | `12a5b6a` Merge PR #64 from `phase-3-content` (8 Dec) | Contains every commit on `phase-3-content`. Live on `whichterminal.com` (deployment `e1b2cd40`). |
| `origin/staging` | `f307818` Merge PR #65 from `main` (8 Dec) | `main` + 3 merge commits only (#60, #62, #65). **Same files as `main`.** |
| `phase-3-content` (local only; deleted on GitHub after PR #64) | `2e0f5c7` (8 Dec) | Ancestor of `main` and `staging`; **same files as both.** |
| `origin/auto-terminal-update` | `124bcbb` (14 Dec, scraper bot) | 1 commit on top of `staging`. Re-adds PAL Express (2P) to `airlines.json` and `mnl.json`, plus NNIC confirmations. **Don't merge.** |
| local `main`, local `staging` | `aded6c0`, `890f52d` | Out of date (17 and 18 commits behind GitHub). Not used. |

- **All Phase 2–6 work is uncommitted** in the working tree on top of `2e0f5c7`. Because that commit has the same files as `origin/main`, the changes apply cleanly to production's current state.
- The weekly scraper workflow checks out `staging`, so the fixed scraper only runs once these changes reach `staging`.
- The uncommitted `mnl.json` already includes the NNIC confirmations that `auto-terminal-update` brings, without PAL Express, so nothing from that branch is needed.

## Before deploying

- [ ] Review the uncommitted diff (`git status`, `git diff`). New files to include: `public/favicon.ico`, `public/assets/apple-touch-icon.png`, `public/assets/logo.webp`, `public/assets/og-default.png`, `src/lib/emoji.ts`, and the `WHICHTERMINAL_*.md` reports (these sit at the repo root and are not published to the site).
- [ ] Run locally on Node 22.23.4: `npm ci`, `npm run validate`, `npm run build`. Expect 103 pages and 2 warnings (BKK sources).
- [ ] Commit the changes on a branch based on `origin/main` (e.g. recreate `phase-3-content` from `origin/main`, or a new branch) and push it. This makes a **preview deployment** at `<branch>.which-terminal.pages.dev`, not production. Open a PR to `main`.
- [ ] Close or ignore the `auto-terminal-update` PR. Don't merge it (it re-adds PAL Express).

## Check the preview deployment

On `https://phase-3-content.which-terminal.pages.dev`:

- [ ] **Build log:** Node 22.23.4, `validate` passed, 103 pages.
- [ ] **Pages:** homepage, the three airport pages, `/airlines`, `/guides`, one guide, the calculator, `/about`, `/privacy`, `/terms` load with no console errors.
- [ ] **No trailing slash:** `/manila-naia-airport/` and `/manila-naia-airport.html` 308 to `/manila-naia-airport`.
- [ ] **Redirects** (`public/_redirects`; each should return 301 to the target shown):
  - `/mnl`, `/mnl/`, `/mnl.html`, `/hubs/mnl/mnl` → `/manila-naia-airport`
  - `/bkk`, `/bkk/`, `/bkk.html`, `/hubs/bkk/bkk` → `/bangkok-suvarnabhumi-airport`
  - `/dmk`, `/dmk/`, `/dmk.html`, `/hubs/dmk/dmk` → `/bangkok-don-mueang-airport`
  - `/home`, `/index.html` → `/`; `/about.html` → `/about`; `/contact.html` → `/contact`; `/privacy.html` → `/privacy`
  - `/sitemap.xml` → `/sitemap-index.xml`
  - `/airline/cebgo` → `/airline/cebu-pacific`; `/airline/pal-express` → `/airline/philippine-airlines`
  - `/airline/airswift`, `/airline/sunlight-air` → `/airlines`
  - Quick test: `curl -sI https://phase-3-content.which-terminal.pages.dev/mnl | grep -iE "^(HTTP|location)"`
- [ ] **404:** a made-up URL (e.g. `/no-such-page`) returns status **404** (not 200) and shows the new 404 page.
- [ ] **`/favicon.ico`** returns 200.
- [ ] **`/robots.txt`** allows all and lists `https://whichterminal.com/sitemap-index.xml`.
- [ ] **`/sitemap-index.xml`** → `sitemap-0.xml` with 16 URLs, all `https://whichterminal.com/...`.
- [ ] **Canonical:** view source on two pages; `<link rel="canonical">` points at `https://whichterminal.com/...` (not the preview host).
- [ ] **Preview noindex:** Cloudflare adds `X-Robots-Tag: noindex` to preview URLs: `curl -sI <preview URL> | grep -i x-robots`.
- [ ] **Social card:** `og:image` URLs point at the production domain, so the image only resolves for real once production is live. Check it after deploying (below).
- [ ] **Offline mode:** load a page, go offline in dev tools, reload. The badge changes to "Offline Mode Active" and the page still loads.
- [ ] **Verification labels:** on the three airport pages, every airline card shows Confirmed / Not yet verified, the count line reads 52 of 52 (Manila), 0 of 71 (Suvarnabhumi), 5 of 20 (Don Mueang), and unverified rows with a source say "Partial source, checked …".
- [ ] **Real devices and accessibility** (not yet done; see the test report): iPhone Safari, a screen-reader pass with VoiceOver, and an automated contrast audit (axe or Lighthouse in Chrome dev tools).

## Deploy to production (only with your approval)

- [ ] Merge `phase-3-content` into `main` (PR or fast-forward). Cloudflare builds and deploys `main` to `whichterminal.com`.
- [ ] Merge the same work into `staging`, so the weekly scraper runs the fixed script.
- [ ] Watch the production build in the Cloudflare dashboard until it succeeds.

## After deploying

- [ ] Repeat the redirect, 404, favicon, robots and sitemap checks on `https://whichterminal.com`.
- [ ] Test the social card with a link-preview tool (e.g. paste a page URL into a Slack or WhatsApp message, or use a card validator) and confirm the image and title appear.
- [ ] In Google Search Console: resubmit `https://whichterminal.com/sitemap-index.xml`; inspect the homepage and one airport page; watch "Not found (404)" and "Page with redirect" over the next few weeks.
- [ ] Open the site once on a phone that visited before, to confirm the service worker picks up the new version.

## Optional Cloudflare settings (not changed; each needs your decision)

| Setting | Why | How |
|---|---|---|
| Preview deployments | Every branch, including the bot's `auto-terminal-update`, gets a public preview URL. | Pages → Settings → Builds → Preview branches: limit to chosen branches if you prefer. |
| HSTS | `https` is already enforced by redirect; HSTS also tells browsers to never try `http`. | SSL/TLS → Edge Certificates → HSTS (start with a short max-age). |
| Content-Security-Policy | Hardening; needs care because of the YouTube video embeds and the Avionio departures board widget (iframes). | Only after testing in report-only mode. |

## Search indexing of Cloudflare hosts (checked live, 16 Dec 2026)

| Host | Serves | `X-Robots-Tag` today |
|---|---|---|
| `whichterminal.com` | production | none (correct: this is the site to index) |
| `which-terminal.pages.dev` | production, on the Pages subdomain | **none**: the only gap |
| `e1b2cd40.which-terminal.pages.dev` (production deployment's own URL) | production | `noindex` (added by Cloudflare) |
| `phase-3-content.`, `staging.`, `auto-terminal-update.which-terminal.pages.dev` and every `<hash>.which-terminal.pages.dev` | previews | `noindex` (added by Cloudflare) |

So preview deployments are already kept out of search by Cloudflare, and every page's canonical points to `https://whichterminal.com/...`. The remaining risk is the bare `which-terminal.pages.dev` host.

**Fix (approved 16 Dec; implemented in the uncommitted changes, not yet deployed):** a host-specific rule in `public/_headers`:

```
https://which-terminal.pages.dev/*
  X-Robots-Tag: noindex
```

- Cloudflare Pages matches rules that start with a full URL against that host only, so `whichterminal.com` is unaffected. Preview hosts already send `noindex`, so nothing changes for them.
- Don't use `robots.txt` for this. It's one file served on every host, so a `Disallow` would also block production. Blocking crawling would also stop search engines from seeing the `noindex` and the canonicals.
- **Tested locally (16 Dec)** with `wrangler pages dev dist` (an already-installed copy; nothing deployed), sending different `Host` headers: `which-terminal.pages.dev` → `X-Robots-Tag: noindex` on `/`, an airport page and `robots.txt`; `whichterminal.com` → no `X-Robots-Tag`; `phase-3-content.which-terminal.pages.dev` → `noindex` (wrangler, like Cloudflare, treats `*.which-terminal.pages.dev` as previews). The production-host rule can only be confirmed live after a production deploy: previews are served on other hostnames.
- **Verify after the production deploy:** `curl -sI https://which-terminal.pages.dev/ | grep -i x-robots` should show `noindex`, and `curl -sI https://whichterminal.com/ | grep -i x-robots` should show nothing.
- **Alternative:** a Cloudflare Bulk Redirect from `which-terminal.pages.dev` to `whichterminal.com`. It's stronger, but it's dashboard configuration outside the repo, and Pages `_redirects` can't do host-level redirects.

## Rollback

- In Cloudflare Pages → Deployments, use **Rollback** on the previous production deployment. It takes effect immediately; no rebuild is needed.
- Or revert the merge commit on `main` and push.
