# Worn

Your wardrobe, remembered. A mobile-first PWA for cataloguing clothes, building outfits, tracking wear/wash state, and using AI to enrich new items from a product link or photo — plus an AI "should I buy this?" advisor that checks a candidate item against your existing wardrobe.

## Tech stack

- **Frontend**: React 18 + TypeScript, Vite 6
- **Routing**: react-router-dom 7
- **Data/state**: @tanstack/react-query 5 (server state), Zustand 5 (client state)
- **Styling**: Tailwind CSS 3, Framer Motion for transitions
- **Backend**: Cloudflare — D1 (SQLite database), R2 (private photo storage), Access (sign-in)
- **AI**: Groq API (LLM calls for item enrichment, outfit suggestions, purchase-compatibility analysis), proxied through the Worker so the key never reaches the browser
- **Scraping**: Jina Reader (`r.jina.ai`), proxied through the Worker to avoid browser-origin bot detection
- **Hosting**: Cloudflare Workers — static assets for the SPA, plus `/api/*` routes in `worker/`

## Project structure

```
src/
  screens/            One component per route (Home, Catalog, AddItem, ItemDetail, Outfits, OutfitBuilder, OutfitDetail, Advisor), plus Splash
  components/ui/       Reusable presentational components (cards, badges, nav, sheets)
  components/features/ Larger feature components used by screens (ItemIngestion, OutfitComposer, AdvisorResult, DailySuggestion)
  hooks/                React Query hooks wrapping the data layer, plus useAuth/useAdvisor/useSuggestion
  lib/
    data/               Thin data-access functions per table (items, outfits, wearlog, wishlist) + images
    groq.ts             All Groq LLM calls live here (model IDs, prompts)
    api.ts              apiFetch / apiJson — every call to the Worker's /api/*
    scraper.ts          Client-side product page scraping logic
    weather.ts, utils.ts
  store/useAppStore.ts  Zustand store (current user, active occasion filter, cached daily suggestion)
  types/index.ts        Shared TypeScript types/interfaces
worker/                 Cloudflare Worker — the /api: Access auth, D1 data, R2 photos, Groq + Jina proxies
migrations/             D1 schema
wrangler.jsonc          Worker, static assets, D1 + R2 bindings
```

## Local setup

```bash
npm install
cp .dev.vars.example .dev.vars                  # DEV_USER_EMAIL + GROQ_API_KEY
npx wrangler d1 migrations apply worn --local   # create the local database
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

`npm run build` runs `tsc -b && vite build`, producing `dist/client` (the SPA) and `dist/worker`. `npm run deploy` builds and runs `wrangler deploy`, configured in `wrangler.jsonc`. First-deploy steps, including Cloudflare Access, are in `.claude/COMMANDS.md`.

## Recent fixes (Aug 2026)

_History from before the November 2026 move off Supabase and Vercel._

### 1. Login failing — Supabase project paused

**Symptom**: Users couldn't log in at all; auth calls failed outright.
**Cause**: The Supabase project (`worn`, id `oknbougartrczdjjmsnu`) had gone inactive/paused (Supabase auto-pauses free-tier projects after a period of no activity).
**Fix**: Restored the project via the Supabase dashboard/MCP. No code change was needed. If this happens again, check the project's status in the Supabase dashboard first — a paused project causes every backend call (auth, DB, storage) to fail at once, which looks like a total outage but isn't a code bug.

### 2. AI analysis and "Add Item" broken — decommissioned Groq models

**Symptom**: Item enrichment (link/photo) and the buy-advisor stopped working. Browser console showed `api.groq.com/openai/v1/chat/completions` returning `404`. Since the Add Item flow requires a successful AI enrichment call to render its save-able preview card, adding items was blocked entirely.
**Cause**: `src/lib/groq.ts` hardcoded two Groq model IDs that Groq subsequently decommissioned:
  - `llama-3.3-70b-versatile` (shut down 2026-08-16)
  - `meta-llama/llama-4-scout-17b-16e-instruct` (shut down 2026-07-17)
**Fix** (commit `8abb489`, branch `fix/groq-deprecated-models`): swapped in currently-supported models across all four `groqChat(...)` call sites in `src/lib/groq.ts`:
  - Text-only calls (`enrichFromText`, `generateSuggestion`, `analyzeCompatibility`) → `openai/gpt-oss-120b`
  - Vision call (`enrichFromPhoto`, needs multimodal support) → `qwen/qwen3.6-27b`

**Note for future development**: Groq periodically deprecates models on fairly short notice. If AI features start returning `404`s again, it's almost always this — check Groq's model deprecation page (in the docs) for current shutdown dates and supported replacements before assuming it's an app bug. Keep the text-only vs. vision distinction in mind when picking a replacement: `enrichFromPhoto` sends `image_url` content and needs a model that supports vision input, the other three are text/JSON-mode only.

## Known constraints worth knowing before you dig in

- `enrichFromPhoto` and `enrichFromText` both expect the model to return raw JSON (`response_format: json_object`) matching the schema documented in `ENRICH_SYSTEM` inside `groq.ts` — if a replacement model doesn't support JSON mode reliably, parsing will start failing silently (the app just treats a bad response as "AI unavailable").
- `src/lib/scraper.ts` has site-specific handling (Amazon image CDN pattern, sites that block scraping outright like AJIO/Myntra/Flipkart) — if you add support for a new retailer, check whether it needs similar special-casing.
- Weather is cached in `localStorage` per day (`src/lib/weather.ts`) — useful to know if you're debugging why a weather change isn't showing up.
