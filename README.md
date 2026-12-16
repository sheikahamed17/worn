<p align="center">
  <img src="docs/logo.svg" width="420" alt="Worn. Your wardrobe, remembered.">
</p>

# Worn

A wardrobe manager that runs as an app on your phone. You catalogue your clothes, build outfits, and log what you wear and what needs washing. It suggests an outfit each morning for the occasion and the weather, fills in a new item's details from a shop link or a photo, and tells you whether something you're about to buy goes with what you already own.

**Live:** https://worn.sdsheikahamed.workers.dev. It's a single-user app behind Cloudflare Access, where you sign in with a one-time code sent by email. To install it on a phone, open that URL and use *Add to Home Screen*.

**Demo:** https://worn-demo.sdsheikahamed.workers.dev. A sample wardrobe anyone can open without signing in. The AI answers are simulated, photos are off, and it resets every 4 hours. See [Demo](#demo).

## Run your own

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sheikahamed17/worn)

**Deploy your own private Worn in one click**: your Cloudflare account, your data, your keys, all on free plans. The button copies this repo to your GitHub, creates a fresh D1 database and R2 bucket, asks for your Groq and Jina keys, applies the migrations and deploys. Worn then walks you through turning on sign-in with Cloudflare Access. Prefer to do it by hand? Click **Use this template** above. Both paths are in **[SELF-HOSTING.md](SELF-HOSTING.md)**.

## Screenshots

| Home | Wardrobe | Item |
|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="240" alt="Home: today's suggested outfit"> | <img src="docs/screenshots/wardrobe.png" width="240" alt="Wardrobe grid"> | <img src="docs/screenshots/item.png" width="240" alt="Item detail with wash state"> |
| **Outfits** | **Outfit** | **Wardrobe health** |
| <img src="docs/screenshots/outfits.png" width="240" alt="Saved outfits"> | <img src="docs/screenshots/outfit.png" width="240" alt="Outfit detail"> | <img src="docs/screenshots/health.png" width="240" alt="Wardrobe health gaps"> |
| **Add item** | **Should I buy this?** | |
| <img src="docs/screenshots/add.png" width="240" alt="Add item from a link, photo or by hand"> | <img src="docs/screenshots/advisor.png" width="240" alt="Pre-purchase advisor"> | |

## How it works

![How Worn moves: from sign-in to the five tabs, what each screen does, where the AI steps in, and where the data is saved](docs/worn-app-flow.png)

From sign-in to the five tabs: what each screen lets you do, where the AI steps in, and where every change is saved. The panel at the bottom is the architecture: the app talks only to the Worker's `/api`, which checks the Access sign-in, scopes every query to your user, and is the only thing that reaches D1, R2, Groq and Jina. Weather comes straight from Open-Meteo.

## Design

Worn looks like a garment's care label joined to a lookbook page: a white page, black print, ruled rows, square corners, one red, and a large serif for names. The photographs carry the colour. The full system is in [`DESIGN.md`](DESIGN.md), and who it's for is in [`PRODUCT.md`](PRODUCT.md).

The logo is that label. A stitched red band sews it in, the name is set in Bodoni Moda, and the three tubs are the wash states the app tracks: clean, worn, needs wash.

| File | Used for |
|---|---|
| `docs/logo.svg` | The full logo, shown above |
| `public/icons/icon.svg` | The square mark, and the browser tab icon |
| `public/icons/icon-192.png`, `icon-512.png` | The home-screen icon, rendered from `icon.svg` |

Both SVGs are outlines, so they render without the fonts installed. If you change `icon.svg`, render the two PNGs from it again.

## Tech stack

- **Frontend**: React 18 + TypeScript, Vite 6
- **Routing**: react-router-dom 7
- **Data/state**: @tanstack/react-query 5 (server state), Zustand 5 (client state)
- **Styling**: Tailwind CSS 3 with the tokens in `tailwind.config.ts`, Framer Motion for transitions
- **Type**: Bodoni Moda and Archivo Narrow, from Google Fonts
- **Backend**: Cloudflare — D1 (SQLite database), R2 (private photo storage)
- **Sign-in**: Cloudflare Access in front of the whole Worker. The Worker also verifies Access's signed token and an email allowlist, and fails closed if either is missing.
- **AI**: Groq API (LLM calls for item enrichment, outfit suggestions, purchase-compatibility analysis), proxied through the Worker so the key never reaches the browser
- **Scraping**: Jina Reader (`r.jina.ai`), proxied through the Worker to avoid browser-origin bot detection
- **Hosting**: Cloudflare Workers — static assets for the SPA, plus `/api/*` routes in `worker/`

## Project structure

```
src/
  screens/             One component per route (Home, Catalog, AddItem, ItemDetail, Outfits, OutfitBuilder,
                       OutfitDetail, Advisor, Wishlist, WardrobeHealth), plus Splash
  components/ui/       Presentational components with no hooks: ItemCard, ItemPhoto, WashBadge, Stitch, the nav,
                       sheets, tabs, and the icon set (icons.tsx)
  components/features/ Larger feature components (ItemIngestion, OutfitComposer, AdvisorResult, DailySuggestion,
                       RatingPrompt, WeatherOverrideSheet)
  hooks/               React Query hooks wrapping the data layer, plus useAuth, useAdvisor, useSuggestion, useWeather
  lib/
    data/              Data access per table (items, outfits, wearlog, wishlist) + images
    api.ts             apiFetch / apiJson: every call to /api/*, and the re-sign-in when the Access session lapses
    groq.ts            All Groq calls and prompts (sent through the Worker)
    models.json        The Groq model ids, the one place to change them
    scraper.ts         Turns the Worker's Jina read of a product page into text + a photo URL
    linkReader.ts      Product link → item fields, with why it failed; shared by Add item and the Advisor
    swatch.ts          Item colour words → the swatch shown when an item has no photo
    weather.ts, wardrobeHealth.ts, utils.ts
  store/useAppStore.ts Zustand store (current user, active occasion filter, cached daily suggestion)
  types/index.ts       Shared TypeScript types/interfaces
worker/
  index.ts             The /api router, plus /api/login (the return trip after an Access sign-in)
  auth.ts              Verifies the Access token and the ALLOWED_EMAILS allowlist
  data.ts              D1 reads/writes, every query scoped to the signed-in user
  images.ts            R2 photo upload and serving
  groq.ts, scrape.ts   Groq and Jina proxies (the API keys stay on the server)
migrations/            D1 schema
scripts/               check-models.mjs: asks Groq whether the model ids are still live
wrangler.jsonc         Worker, static assets, D1 + R2 bindings
```

## Local setup

```bash
npm install
cp .dev.vars.example .dev.vars                  # DEV_USER_EMAIL + GROQ_API_KEY
npx wrangler d1 migrations apply DB --local     # create the local database
npm run dev                                     # runs the Worker too
```

Locally there is no Cloudflare Access; `DEV_USER_EMAIL` stands in for the signed-in user,
on localhost only.

Worker secrets (`.dev.vars` locally, `npx wrangler secret put <NAME>` in production):

| Secret | Purpose |
|---|---|
| `ACCESS_TEAM_DOMAIN` | Production: `https://<team>.cloudflareaccess.com` |
| `ACCESS_AUD` | Production: the Access application's AUD tag |
| `ALLOWED_EMAILS` | Production: comma-separated emails that may use Worn — a second lock behind the Access policy |
| `GROQ_API_KEY` | Groq API key (AI enrichment/suggestions/advisor) |
| `JINA_API_KEY` | Link import. Optional locally, needed in production: keyless Jina limits by IP, and Workers share Cloudflare's IPs |
| `DEV_USER_EMAIL` | Local dev only — who you are on localhost |

Optional build-time variables (`.env.example`): `VITE_DEFAULT_LAT` / `VITE_DEFAULT_LON`, fallback
coordinates for the weather widget.

## Deploying

There are two Wrangler configs. `wrangler.jsonc` is the **template**: no resource ids, so the Deploy button and self-hosters get fresh resources; `npm run deploy` uses it. `wrangler.prod.jsonc` carries **this** instance's real ids, and only the upstream deploys use it:

```bash
npm run check:models          # are the Groq model ids still live?
npm run deploy:prod           # worn: build → apply migrations → deploy
npm run deploy:prod-demo      # worn-demo, the same way
```

- **Pushing to GitHub doesn't deploy** this instance. Only `npm run deploy:prod` changes the live site. (A copy made with the Deploy button does redeploy on every push.)
- **Secrets apply right away.** `npx wrangler secret put <NAME>` creates a new version on its own, so it needs no redeploy.
- **The PWA updates one visit late.** After a deploy, the installed app runs the old bundle until it's closed and reopened.
- **A new home-screen icon needs a reinstall.** Phones keep the icon from when the app was added; remove it and add it again.
- **First-time setup** for a new instance (resources, secrets, Cloudflare Access) is in [SELF-HOSTING.md](SELF-HOSTING.md).

## Demo

The demo is the same code deployed a second time as `worn-demo`, with its own D1 database and R2 bucket (`env.demo` in the Wrangler configs). `DEMO_MODE=true` changes four things, all in `worker/demo.ts` and `src/lib/demo*.ts`:

- **No sign-in.** Every visitor is the one shared demo user, so it doesn't sit behind Cloudflare Access.
- **No paid or keyed calls.** The Worker refuses `/api/groq`, `/api/scrape` and photo uploads. The app works the AI's answers out from simple rules instead (`src/lib/demoAI.ts`), and reads a pasted link's words rather than the page.
- **Sample data.** The first visit seeds 14 pieces, 6 outfits, a wear history and a wishlist. The photos are free Unsplash ones in `public/demo/` (sources in `public/demo/CREDITS.md`), not shop photos. After changing the sample data, bump `SEED_VERSION` in `worker/demo.ts` so the live demo replaces the old data on the next visit.
- **Resets.** The first visit after 4 hours wipes and reseeds it. There's no cron, because the free plan's five are in use.

```bash
npm run dev:demo           # the demo locally; needs no .dev.vars
npm run deploy:demo        # your own demo, from the template config (first time: npm run build:demo && npx wrangler deploy)
npm run deploy:prod-demo   # this repo's demo, from wrangler.prod.jsonc
```

Don't put a demo behind Access and don't give it any secrets: it needs none.

## Troubleshooting

Live logs: `npx wrangler tail worn --format json`. More gotchas are in `.claude/MISTAKES.md`.

| Symptom | Likely cause | Fix |
|---|---|---|
| Splash says *"Almost there"* with setup steps | `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` or `ALLOWED_EMAILS` is missing or still `pending` (a fresh deploy). The Worker lets nobody in. | Follow the steps; they're also in [SELF-HOSTING.md](SELF-HOSTING.md) |
| Splash says *"Couldn't reach Worn"* right after signing in | `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is set but wrong, so the token never verifies | Copy both again from Zero Trust and re-set the secrets |
| Splash says *"This account doesn't have access"* | Signed in with an email that isn't in `ALLOWED_EMAILS` | Sign out, or add the email to the secret |
| The installed app shows no icon | Access answers `/manifest.webmanifest` and `/icons/*` with its login page. The phone fetches them without your session, and Android builds the icon on Google's servers. | Make those paths public on the Access application ([SELF-HOSTING.md](SELF-HOSTING.md) → Give the installed app its icon) and reinstall the app |
| No sign-in code arrives | The Access policy doesn't match the email, so Access silently sends nothing. A common cause is an *Email domain* selector holding a full address. | Policy → Include → *Emails* |
| App reloads and asks for the code every few minutes | The Access application session or the global session is too short | Set both to 24h in Zero Trust (MISTAKES #11) |
| Adding an item: *"Groq refused the Worker's API key"* | `GROQ_API_KEY` was revoked or rotated | `npx wrangler secret put GROQ_API_KEY` |
| AI features fail with a 404 | Groq retired a model, which it does on short notice | `npm run check:models`, then update `src/lib/models.json`. The vision model must accept images. |
| AI rate-limit error after a couple of photos | Groq's free tier allows about 7-8k tokens a minute, roughly two photo enrichments | Wait a minute |
| *"Too many AI requests"* | Worn allows 30 AI and link-import calls a minute per person, so a leaked session can't spend your keys | Wait a minute |
| Link import: *"Couldn't read that page"* | `/api/scrape` returned 429 because `JINA_API_KEY` isn't set, or 422 because Jina couldn't load the page | Set the key; for 422, use the *By hand* tab (MISTAKES #12) |
| A fix doesn't show up after deploying | The PWA is still serving the old bundle | Close and reopen the app |

## Known constraints worth knowing before you dig in

- `enrichFromPhoto` and `enrichFromText` both expect the model to return raw JSON (`response_format: json_object`) matching the schema documented in `ENRICH_SYSTEM` inside `groq.ts`. If a replacement model doesn't support JSON mode reliably, parsing starts failing silently, because the app treats a bad response as "AI unavailable".
- Link import has site-specific handling in two places. Before adding a retailer, check whether it needs the same:
  - `worker/scrape.ts` trims Amazon pages to the product section before Jina reads them, because Jina bills per token returned.
  - `src/lib/scraper.ts` knows Amazon's image CDN pattern and skips microlink for sites that block it (AJIO, Myntra, Flipkart).
- Weather is cached in `localStorage` per day (`src/lib/weather.ts`). Check there if a weather change isn't showing up.
- D1 has no row-level security. Every query in `worker/` must filter on the verified `user_id`.
