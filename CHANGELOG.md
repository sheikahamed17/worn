# Changelog

All notable changes to Worn are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Each release is also published with notes on
[GitHub Releases](https://github.com/sheikahamed17/worn/releases). How to cut one is in
`.claude/COMMANDS.md` → Releasing.

## [Unreleased]

## [2.2.3] — 2026-12-16

A maintenance release: dependency security updates and a safer Cloudflare Access setup. The
app's features and data are unchanged; there are no migrations and no new settings. If you
made the icons public with a separate *Bypass* application, see `SELF-HOSTING.md` → Give the
installed app its icon for how to replace it.

### Security
- **Dependency advisories cleared** (`npm audit` is back to 0). `react-router` 7.18.7 is the
  only updated package that ships in the app; its three advisories concern server rendering,
  which Worn doesn't use. The rest are build tools, including `wrangler` 4.171,
  `@cloudflare/vite-plugin` 1.72.2 and `cross-spawn` 7.1.2 (critical, Windows only).

### Docs
- `SELF-HOSTING.md`: set the Access cookie's **Same Site Attribute** to Lax during setup.
- `SELF-HOSTING.md`, `README.md` and `.claude/COMMANDS.md`: make the icons and manifest public
  with path overrides on the main Access application, instead of a separate Bypass
  application, which Cloudflare's Security Center flags as critical.
- `SECURITY_TEST_PLAN.md` and `SECURITY_REPORT.md`: the two-account security test behind
  v2.2.2, with its evidence and the final result (66 pass, 0 fail).

## [2.2.2] — 2026-11-27

A security release, from a full test of the app with two test accounts. No other user's
data was reachable; this hardens the AI proxies, adds a per-user AI limit and makes
"I bought it" safe to tap twice. No schema changes. Deploying adds the `AI_CALLS`
rate-limit binding (namespace 47102), which `wrangler deploy` creates.

### Security
- **API responses can never run as a page.** Every `/api` response now carries
  `Content-Security-Policy: default-src 'none'; sandbox`, and the Groq and Jina proxies
  answer only JSON or plain text instead of passing on the upstream content type.
- **A per-user limit on AI calls.** `/api/groq` and `/api/scrape` allow 30 calls a minute
  per user (the new `AI_CALLS` rate-limit binding), so a stolen session or a runaway retry
  cannot spend the Groq or Jina quota. Normal use stays far below it.
- **Dates must exist.** Times like `2026-02-30` were accepted because `Date.parse` rolls
  them over; they are now refused.
- **`.gitignore` covers every Vite env file** (`.env.prod`, `.env.demo`, `*.local`), not just
  `.env` and `.env.local`.

### Fixed
- **"I bought it" can no longer add an item twice.** A double tap or a second tab used to
  create two items. The Worker now converts the wish in one transaction
  (`POST /api/wishlist/:id/bought`); a second tap quietly gets "already bought".

### Removed
- The unused `groq-sdk` and `lucide-react` dependencies.

## [2.2.1] — 2026-11-23

A security release, from an audit against the common attacks on AI-built apps. Other
users' data, the API keys and the admin surface were already safe; this closes the gaps
around them. No schema changes; nothing to do for an existing install beyond deploying.

### Security
- **The Worker checks every value it stores.** Counts must be whole numbers of 0 or more,
  ratings stay on their scale, prices can't go negative, wash state, status and category
  must be ones the app knows, lists must be lists, dates must be ISO times, and text has a
  length limit. Bodies over 64 KB are refused. Before, anything that was text or a number
  was saved as sent.
- **Links must be http(s).** `source_url` and `image_url` refuse `javascript:`, `data:` and
  the like, and the wishlist only links to http(s) pages.
- **Cross-site writes are refused.** A write must come from Worn's own pages and be JSON,
  so a page on another site can't make changes using your signed-in session.
- **The public demo has limits.** Writes are rate-limited per visitor, and each table has a
  cap until the next reset, so nobody can flood the demo's database, which shares the
  Cloudflare account's daily limits.
- **Security headers** on every page and API response: a Content-Security-Policy, no
  framing, `nosniff`, and a referrer policy. API responses are never cached.
- **Uploads must really be images.** A photo's bytes have to match the JPEG, PNG or WebP it
  claims to be, and photos are served so they can never run as a page.
- **The AI proxy forwards only the fields the app uses**, so a hand-made request can't raise
  the token cap or ask for extra answers.
- **Error messages no longer show database internals**, only which field was wrong.
- A wear log can only point at your own outfit.

### Changed
- The app trims what the AI reads off a photo or a shop page to the lengths the Worker
  stores, and drops a photo link that isn't http(s), so one long field can't fail a save.
- Photo compression runs in the page instead of a web worker that loaded a script from
  cdn.jsdelivr.net, so the app no longer loads code from a third party.

## [2.2.0] — 2026-11-20

Worn is now a **public template** you can run yourself. A **Deploy to Cloudflare** button
creates your own copy, its database and photo storage, and deploys it. A first-run screen then
walks you through turning on sign-in. Nothing changes for an existing install.

### Added
- **Deploy to Cloudflare button** in the README and `SELF-HOSTING.md`. It copies the repo to
  your GitHub, creates a fresh D1 database and R2 bucket in your Cloudflare account, asks for
  the secrets listed in `.dev.vars.example` (with the help text in `package.json` →
  `cloudflare.bindings`), applies the migrations and deploys. Every push to your copy then
  redeploys it.
- **Template repository.** *Use this template* gives you your own copy to deploy by hand;
  `SELF-HOSTING.md` covers both paths, Cloudflare Access, the icon bypass and updating.
- **First-run setup screen.** Until Cloudflare Access and `ALLOWED_EMAILS` are configured (or
  while an Access value is still `pending`), Worn shows *Almost there* with the four steps to
  finish, instead of "Couldn't reach Worn". It still lets nobody in.
- **`npm run db:migrate`**, and `npm run deploy` now builds, applies pending migrations and
  deploys in one go.

### Changed
- **Two Wrangler configs.** `wrangler.jsonc` is now the id-less template the button and
  self-hosters use. The upstream instance's ids moved to `wrangler.prod.jsonc`, deployed with
  `npm run deploy:prod` and `npm run deploy:prod-demo`.
- Database commands address D1 by its binding, `DB`, so they work whatever a copy names its
  database.

### Security
- **`npm audit` reports 0 vulnerabilities.** typescript-eslint 8.73 moves its glob matching
  onto minimatch 11, clearing a moderate denial-of-service advisory
  ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)). Dev tooling
  only: nothing shipped to the browser or the Worker changes.

## [2.1.1] — 2026-11-20

Takes the unfinished Studio off the live app, and adds the architecture and app-flow
diagram to the README. No schema changes.

### Added
- **"How it works" in the README**: `docs/worn-app-flow.png` maps every screen from sign-in
  to the five tabs, where the AI steps in and which table each change is saved to, with the
  architecture underneath (app → Worker `/api` → D1, R2, Groq, Jina; Open-Meteo direct).

### Removed
- **The Studio 3D try-on preview is off the live app.** It was deployed for testing but
  never part of a release: the avatar looked unrealistic, shoes didn't show, and doing it
  properly needs paid services. Its `/studio` screens and links are gone, and its
  `avatars` table was never created in production, so nothing is left behind.

### Fixed
- **Colour swatches for "slate blue" and "dark grey".** An item with no photo described as
  slate blue showed charcoal, and dark grey showed light grey; they now show blue and
  charcoal.

## [2.1.0] — 2026-11-20

A **public demo** anyone can open without signing in, at
[worn-demo.sdsheikahamed.workers.dev](https://worn-demo.sdsheikahamed.workers.dev), plus
screenshots in the README and a fix for the home-screen icon. No schema changes.

### Added
- **Public demo.** The same app deployed a second time as `worn-demo` (`env.demo` in
  `wrangler.jsonc`), with its own D1 database and R2 bucket, so it can never reach
  production's data. `DEMO_MODE` turns off sign-in (every visitor is one shared demo
  user), refuses the Groq, Jina and photo-upload routes so strangers can't spend the keys
  or fill the bucket, and answers the AI questions from simple rules in
  `src/lib/demoAI.ts` instead: the daily pick, *Suggest an outfit*, the Advisor's verdict,
  and reading a pasted link from the words in its URL. A banner says it's a demo.
  `npm run dev:demo` runs it locally with no secrets; `npm run deploy:demo` ships it.
  ([249195e](https://github.com/sheikahamed17/worn/commit/249195e))
- **A sample wardrobe with real photos.** 14 pieces, 6 outfits, a wear history and two
  wishlist entries, pictured with free Unsplash photos chosen without brand logos or faces
  (`public/demo/CREDITS.md`). ([7266c02](https://github.com/sheikahamed17/worn/commit/7266c02))
- **The demo resets itself.** The first visit after 4 hours puts the sample wardrobe back.
  It runs on a visit rather than a cron, because the free plan's five cron triggers are
  already in use. Bumping `SEED_VERSION` in `worker/demo.ts` makes the live demo pick up a
  changed sample wardrobe on the next visit.
  ([91ac9aa](https://github.com/sheikahamed17/worn/commit/91ac9aa))
- **Screenshots in the README**: Home, Wardrobe, Item, Outfits, Outfit, Wardrobe health,
  Add item and the Advisor. ([5201539](https://github.com/sheikahamed17/worn/commit/5201539),
  [213b4cf](https://github.com/sheikahamed17/worn/commit/213b4cf))

### Fixed
- **The installed app had no icon.** Cloudflare Access answered the manifest and icon
  requests with its login page: browsers fetch the manifest without cookies, and Android
  builds the home-screen icon on Google's servers, which have no session. The manifest link
  now asks for credentials, and a separate Access application with a *Bypass* policy lets
  `/icons/*` and `/manifest.webmanifest` through (steps in `.claude/COMMANDS.md` → PWA).
  Remove and re-add the app on your phone to pick up the icon.

## [2.0.0] — 2026-11-15

Worn moves off Supabase and Vercel onto **Cloudflare**: one Worker serves the app and the
API, data lives in D1, photos in private R2, and Cloudflare Access handles sign-in. The
interface is rebuilt as the **Label Lookbook**, and the Worn logo arrives.

This is a major version because hosting, sign-in and the database all changed: an
existing install has to be set up again on Cloudflare (`.claude/COMMANDS.md` → Deploy), and
the old `worn-closet.vercel.app` address is retired.

### Changed
- **Runs on Cloudflare Workers, D1, R2 and Access.** The Supabase free project paused and
  took sign-in with it. The Worker serves the SPA and `/api/*`; every query filters on the
  verified user because D1 has no row-level security; photos are private R2 objects served
  only to their owner. Access sits in front of the whole site, and the Worker also checks
  its signed token and an `ALLOWED_EMAILS` list, failing closed if either is missing.
  Groq and Jina are proxied, so the Groq key no longer ships in the browser.
  ([d093e9f](https://github.com/sheikahamed17/worn/commit/d093e9f))
- **The Label Lookbook.** The near-black and gold look is replaced by a garment care label
  joined to a lookbook page: white page, black print, ruled rows, square corners, one
  stitched red band, and the laundry-tub symbol for wash state. An item with no photo
  shows as a swatch of its own colour. ([ce25ef1](https://github.com/sheikahamed17/worn/commit/ce25ef1),
  [c4f48ec](https://github.com/sheikahamed17/worn/commit/c4f48ec))
- **One link reader with honest errors.** Add item and the Advisor read product links the
  same way, and say whether the shop blocked it, the page was unreadable, or the AI failed
  (with Groq's real reason). ([710c4ee](https://github.com/sheikahamed17/worn/commit/710c4ee))
- Add item ends in one editable form for all three modes; save buttons say what's missing
  instead of failing on tap; Home shows the outfit you logged today instead of suggesting
  another; the Advisor defines its 0–100 scores and enforces them in code.

### Added
- **The Worn logo**: the care label with a stitched band, the name in Bodoni Moda, and the
  three wash-state tubs; used for the README, favicon and home-screen icon.
  ([a500227](https://github.com/sheikahamed17/worn/commit/a500227))
- **Delete an outfit**, with the confirmation inside the sheet instead of a browser
  dialog. Past wears are kept. ([bfba01f](https://github.com/sheikahamed17/worn/commit/bfba01f))
- `PRODUCT.md` and `DESIGN.md` record who Worn is for and the full design system.

### Fixed
- **A lapsed sign-in sent you back to Home.** Re-signing in now returns you to the page you
  were on, and can't be used as an open redirect.
  ([a7c6f12](https://github.com/sheikahamed17/worn/commit/a7c6f12))
- **Amazon link import** failed with 429 and 422 errors and arrived without a photo. Pages
  are also trimmed to the product details before Jina reads them, cutting a ~60k-token page
  to ~5k. ([feb506f](https://github.com/sheikahamed17/worn/commit/feb506f))

### Security
- High-severity dev-dependency advisories cleared, and wrangler, the Vite plugin and Vite
  updated; production dependencies report 0 known vulnerabilities.

## [1.1.0] — 2026-09-25

Finishes Phase 5 and adds the **Wardrobe health** dashboard.

### Added
- **Wishlist** (`/wishlist`, from the Advisor): what you're considering, with the verdict
  and pair count, then what you bought or skipped. *I bought it* adds the item to your
  wardrobe. ([3deb8a4](https://github.com/sheikahamed17/worn/commit/3deb8a4))
- **Rate what you wore.** The next time you open the app, 4 to 48 hours after logging an
  outfit, Home asks for a star rating, which fills the rating on the outfit's page.
- **Wardrobe health** (`/health`, from the Wardrobe header): what needs washing, what you
  never wear, what you wear too often, and gaps such as no footwear for an occasion you
  dress for. ([a309c88](https://github.com/sheikahamed17/worn/commit/a309c88))
- **`npm run check:models`** asks Groq whether each model id in `src/lib/models.json` is
  still live. ([371fac6](https://github.com/sheikahamed17/worn/commit/371fac6))

### Fixed
- **Photo upload stopped working** when Groq retired the vision model.
  ([ebe029e](https://github.com/sheikahamed17/worn/commit/ebe029e))
- **Photo analysis failed on rate limits** without saying why; it now waits as long as Groq
  asks and names the reason when it gives up. A photo-specific prompt cuts its tokens.
  ([2cd5d42](https://github.com/sheikahamed17/worn/commit/2cd5d42),
  [e16aa61](https://github.com/sheikahamed17/worn/commit/e16aa61))

## [1.0.0] — 2026-08-29

First tagged release, then live at `worn-closet.vercel.app`: add items from a link or a
photo with AI filling in the details, build outfits by hand or with *Generate for me*, a
daily suggestion for the occasion and the weather, the purchase Advisor, and the wear log
and wash state. Fixed the daily suggestion that never appeared and wrong location, weather
and dates. See the [v1.0.0 release](https://github.com/sheikahamed17/worn/releases/tag/v1.0.0).

[Unreleased]: https://github.com/sheikahamed17/worn/compare/v2.2.3...HEAD
[2.2.3]: https://github.com/sheikahamed17/worn/compare/v2.2.2...v2.2.3
[2.2.2]: https://github.com/sheikahamed17/worn/compare/v2.2.1...v2.2.2
[2.2.1]: https://github.com/sheikahamed17/worn/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/sheikahamed17/worn/compare/v2.1.1...v2.2.0
[2.1.1]: https://github.com/sheikahamed17/worn/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/sheikahamed17/worn/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/sheikahamed17/worn/compare/v1.1.0...v2.0.0
[1.1.0]: https://github.com/sheikahamed17/worn/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/sheikahamed17/worn/releases/tag/v1.0.0
