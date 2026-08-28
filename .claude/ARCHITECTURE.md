# Architecture

## Folder Structure

```
worn/
├── public/
│   ├── icons/              # PWA icons (192, 512px)
│   └── manifest.json       # PWA manifest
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
│   │   └── Advisor.tsx         # Pre-purchase advisor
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
│   │   ├── groq.ts         # ALL Groq API calls (single entry point)
│   │   ├── weather.ts      # Open-Meteo fetch + cache
│   │   ├── scraper.ts      # Jina.ai URL scraping
│   │   └── supabase/
│   │       ├── client.ts   # Supabase client init
│   │       ├── items.ts    # Items CRUD
│   │       ├── outfits.ts  # Outfits CRUD
│   │       ├── wearlog.ts  # Wear log operations
│   │       └── wishlist.ts # Wishlist CRUD
│   ├── hooks/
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
│   ├── agents/             # mobile-ui-reviewer, supabase-migration-auditor
│   └── skills/             # /new-migration, /new-screen
├── .env.local              # Never commit — see .env.example
├── .env.example
├── .claudeignore
├── tailwind.config.ts      # Custom Worn design tokens
├── vite.config.ts          # + PWA plugin config
└── package.json
```

## Key Entry Points
- `src/main.tsx` → mounts React, wraps with Router + QueryClientProvider
- `src/App.tsx` → defines all routes, renders BottomNav, handles auth gate
- `src/lib/groq.ts` → single file for all AI calls (enrich, suggest, advise)
- `src/lib/supabase/client.ts` → Supabase singleton

## Data Flow

**Item ingestion (link mode):**
URL input → `scraper.ts` (Jina reader) → raw markdown →
`groq.ts:enrichFromText()` → structured Item metadata →
user confirms → `supabase/items.ts:createItem()`

**Daily suggestion:**
`useSuggestion` hook → fetch clean outfits from Supabase →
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
