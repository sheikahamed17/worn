# Architecture

## Folder Structure

```
worn/
├── public/
│   ├── icons/              # PWA icons (192, 512px)
│   └── manifest.json       # PWA manifest
├── worker/                 # Cloudflare Worker — /api/* only; static files never reach it
│   ├── index.ts            # Router; every route except /api/login needs a verified user
│   ├── auth.ts             # Verifies the Cloudflare Access token (jose)
│   ├── data.ts             # D1: generic table routes + atomic wear counters
│   ├── images.ts           # R2: photo upload + private serving
│   ├── groq.ts             # Groq proxy — holds GROQ_API_KEY, allowlists models.json
│   ├── scrape.ts           # Jina reader proxy
│   └── http.ts             # { error: { message } } responses
├── migrations/             # D1 schema, applied in order by wrangler
├── wrangler.jsonc          # Worker, static assets (SPA fallback), D1 + R2 bindings
├── src/
│   ├── main.tsx            # Entry point
│   ├── App.tsx             # Router + layout shell
│   ├── screens/            # One file per screen (route-level)
│   │   ├── Home.tsx            # Daily suggestion screen
│   │   ├── Catalog.tsx         # Wardrobe grid
│   │   ├── AddItem.tsx         # Item ingestion (link/photo/manual)
│   │   ├── ItemDetail.tsx      # Single item full view
│   │   ├── OutfitBuilder.tsx   # Create/edit outfit
│   │   ├── OutfitDetail.tsx    # Outfit wear history + stats
│   │   ├── Advisor.tsx         # Pre-purchase advisor
│   │   └── Splash.tsx          # While /api/me confirms who Access signed in
│   ├── components/
│   │   ├── ui/             # Pure UI components (no data fetching)
│   │   │   ├── ItemCard.tsx
│   │   │   ├── OutfitCard.tsx
│   │   │   ├── WashBadge.tsx
│   │   │   ├── TagPill.tsx
│   │   │   ├── ScoreBar.tsx
│   │   │   ├── BottomNav.tsx
│   │   │   └── BottomSheet.tsx
│   │   └── features/       # Components with business logic
│   │       ├── DailySuggestion.tsx
│   │       ├── ItemIngestion.tsx
│   │       ├── AdvisorResult.tsx
│   │       └── OutfitComposer.tsx
│   ├── lib/
│   │   ├── groq.ts         # ALL Groq API calls (single entry point), via /api/groq
│   │   ├── api.ts          # apiFetch / apiJson — every /api call; re-auths a lapsed Access session
│   │   ├── weather.ts      # Open-Meteo fetch + cache
│   │   ├── scraper.ts      # Jina.ai URL scraping, via /api/scrape
│   │   ├── linkReader.ts   # readItemFromLink: scrape → enrich → photo, with a failure reason
│   │   └── data/
│   │       ├── items.ts    # Items CRUD
│   │       ├── outfits.ts  # Outfits CRUD + logWear
│   │       ├── wearlog.ts  # Wear log operations
│   │       ├── wishlist.ts # Wishlist CRUD
│   │       └── images.ts   # uploadImage → R2
│   ├── hooks/
│   │   ├── useAuth.ts          # Asks /api/me who Access signed in
│   │   ├── useItems.ts         # Items query + mutations
│   │   ├── useOutfits.ts       # Outfits query + mutations
│   │   ├── useSuggestion.ts    # Daily suggestion logic
│   │   ├── useWeather.ts       # Weather with 24h cache
│   │   └── useAdvisor.ts       # Pre-purchase analysis
│   ├── store/
│   │   └── useAppStore.ts      # Zustand: auth, filters, active occasion
│   └── types/
│       └── index.ts            # All TypeScript types (Item, Outfit, WearLog, etc.)
├── .claude/                # Claude Code config + context
│   ├── *.md                # Context docs (read on demand)
│   ├── settings.json       # Shared hooks + permissions (committed)
│   ├── hooks/              # guard.mjs (PreToolUse), typecheck.mjs (PostToolUse)
│   ├── agents/             # mobile-ui-reviewer, d1-migration-auditor
│   └── skills/             # /new-migration, /new-screen
├── .dev.vars               # Never commit — Worker secrets for local dev, see .dev.vars.example
├── .env.example
├── .claudeignore
├── tailwind.config.ts      # Custom Worn design tokens
├── vite.config.ts          # React + Cloudflare + PWA plugins
└── package.json
```

## Key Entry Points
- `src/main.tsx` → mounts React, wraps with Router + QueryClientProvider
- `src/App.tsx` → defines all routes, renders BottomNav, shows Splash until `/api/me` answers
- `src/lib/groq.ts` → single file for all AI calls (enrich, suggest, advise)
- `src/lib/api.ts` → the only place the client talks to the Worker
- `worker/index.ts` → the only server code: auth gate, then routes

## Sign-in
Cloudflare Access sits in front of the whole site, so a stranger never loads the app.
The Worker still verifies Access's signed token on every `/api` call (`worker/auth.ts`),
and uses its email as `user_id` — but only if that email is in `ALLOWED_EMAILS`, so an
Access policy that is too broad still lets no stranger in (403). When the session
lapses, Access answers fetches with a 401 (`apiFetch` sends `X-Requested-With` to get
that instead of a redirect); `apiFetch` then does a full page load of
`/api/login?next=<this page>`, which renews the session through Access — silently, or
with an email code — and the Worker returns the user to that page. A 401 from `/api`
therefore always means "sign in again": the Groq and Jina proxies turn upstream
401/403 into 502. Locally there is no Access: `DEV_USER_EMAIL` in `.dev.vars` stands
in, on localhost only.

## Data Flow

**Item ingestion (link mode):**
URL input → `linkReader.ts:readItemFromLink()` → `scraper.ts` → `/api/scrape` (Jina reader) → raw markdown →
`groq.ts:enrichFromText()` → structured Item metadata →
user confirms → `data/items.ts:createItem()` → `POST /api/items` → D1.
The Advisor reads links through the same `readItemFromLink()`, so a failed link
(`blocked`, `unreadable`, `ai`) is reported the same way on both screens.

**Item ingestion (photo mode):**
photos → `compressImage` → first photo `uploadImage()` → R2, all photos
`fileToDataUrl()` → `groq.ts:enrichFromPhoto()` (Groq cannot fetch the private R2 URL)

**Daily suggestion:**
`useSuggestion` hook → fetch clean outfits (`/api/outfits` + `/api/items`) →
filter by recency (last_worn_at) + wash state →
apply occasion + weather filter →
`groq.ts:generateSuggestion()` → outfit + reasoning string →
render in Home screen

**Pre-purchase advisor:**
URL/photo input → scrape/vision → candidate Item object →
`groq.ts:analyzeCompatibility(candidate, userItems[])` →
{ pairCount, redundancyScore, gapFillScore, outfitUnlocks, verdict } →
render AdvisorResult

## State Management
- Server state: TanStack Query (useItems, useOutfits hooks)
- Client state: Zustand store (auth user, active occasion filter, nav state)
- No Redux. No Context for data — only for theme if needed.
