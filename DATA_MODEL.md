# Data Model — Supabase

## Tables

### items
Primary catalog. One row per clothing item.

```sql
create table items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,

  -- Identity
  name          text not null,
  brand         text,
  source_url    text,             -- original product URL if added via link
  image_url     text,             -- Supabase storage URL or Unsplash URL

  -- Physical attributes
  color         text[],           -- e.g. ['off-white', 'cream']
  pattern       text,             -- solid / stripes / checks / floral / etc.
  material      text,             -- linen / cotton / denim / leather / etc.
  fit           text,             -- regular / slim / oversized / relaxed

  -- Classification
  category      text not null,    -- tops | bottoms | footwear | outerwear | accessories
  style_tags    text[],           -- minimal | streetwear | smart-casual | formal | ethnic
  season        text[],           -- summer | winter | monsoon | all-season
  occasion_tags text[],           -- work | casual | formal | gym | party | date | travel
  care          text,             -- machine-wash | hand-wash | dry-clean

  -- State
  wash_state    text default 'clean', -- clean | worn | needs_wash
  wear_count    int default 0,
  last_worn_at  timestamptz,

  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);
```

### outfits
Saved combinations of items.

```sql
create table outfits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,

  name          text not null,           -- "Casual Friday"
  item_ids      uuid[],                  -- array of item.id
  occasion_tags text[],
  notes         text,
  rating        numeric(2,1),            -- 1.0 - 5.0

  wear_count    int default 0,
  last_worn_at  timestamptz,

  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);
```

### wear_logs
One row per wear event (item or outfit).

```sql
create table wear_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,

  outfit_id     uuid references outfits(id) on delete set null,
  item_ids      uuid[],                  -- items worn (even outside saved outfit)
  worn_at       timestamptz default now(),
  occasion      text,
  weather_temp  int,                     -- celsius
  weather_desc  text,                    -- humid | dry | rainy | cold
  rating        numeric(2,1),            -- user rates after wearing
  skipped       boolean default false,   -- true if suggestion was skipped
  notes         text
);
```

### wishlist
Pre-purchase advisor saved items.

```sql
create table wishlist (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid references auth.users(id) on delete cascade,

  -- Item info
  name              text,
  brand             text,
  source_url        text,
  image_url         text,
  price             numeric(10,2),
  currency          text default 'INR',

  -- AI analysis results (stored as JSON)
  candidate_item    jsonb,               -- enriched item object from AI
  analysis          jsonb,               -- { pairCount, redundancyScore, gapFillScore, outfitUnlocks, verdict, pairedItemIds[] }

  -- State machine
  status            text default 'considering', -- considering | bought | skipped
  skip_reason       text,

  created_at        timestamptz default now(),
  updated_at        timestamptz default now()
);
```

## RLS Policies
All tables: users can only read/write their own rows.
```sql
-- Example pattern (repeat for each table)
alter table items enable row level security;
create policy "Users own their items"
  on items for all
  using (auth.uid() = user_id);
```

## TypeScript Types

```typescript
// src/types/index.ts

export type WashState = 'clean' | 'worn' | 'needs_wash'
export type Category = 'tops' | 'bottoms' | 'footwear' | 'outerwear' | 'accessories'
export type Season = 'summer' | 'winter' | 'monsoon' | 'all-season'
export type Occasion = 'work' | 'casual' | 'formal' | 'gym' | 'party' | 'date' | 'travel'
export type WishlistStatus = 'considering' | 'bought' | 'skipped'

export interface Item {
  id: string
  user_id: string
  name: string
  brand?: string
  source_url?: string
  image_url?: string
  color: string[]
  pattern?: string
  material?: string
  fit?: string
  category: Category
  style_tags: string[]
  season: Season[]
  occasion_tags: Occasion[]
  care?: string
  wash_state: WashState
  wear_count: number
  last_worn_at?: string
  created_at: string
  updated_at: string
}

export interface Outfit {
  id: string
  user_id: string
  name: string
  item_ids: string[]
  items?: Item[]           // joined on fetch
  occasion_tags: Occasion[]
  notes?: string
  rating?: number
  wear_count: number
  last_worn_at?: string
  created_at: string
}

export interface WearLog {
  id: string
  user_id: string
  outfit_id?: string
  item_ids: string[]
  worn_at: string
  occasion?: Occasion
  weather_temp?: number
  weather_desc?: string
  rating?: number
  skipped: boolean
  notes?: string
}

export interface WishlistItem {
  id: string
  user_id: string
  name?: string
  brand?: string
  source_url?: string
  image_url?: string
  price?: number
  currency: string
  candidate_item?: Partial<Item>
  analysis?: AdvisorAnalysis
  status: WishlistStatus
  skip_reason?: string
  created_at: string
}

export interface AdvisorAnalysis {
  pairCount: number
  redundancyScore: number      // 0-100, lower is better (less redundant)
  gapFillScore: number         // 0-100, higher is better
  outfitUnlocks: number
  verdict: 'strong-buy' | 'consider' | 'already-own-this' | 'skip'
  pairedItemIds: string[]
  reasoning: string
}

export interface WeatherSnapshot {
  temp: number
  description: string
  city: string
}

export interface DailySuggestion {
  outfit: Outfit
  reasoning: string
  weather: WeatherSnapshot
  occasion: Occasion
}
```

## Supabase Storage Buckets
- `item-images` — public bucket, user uploads clothing photos
  - Path: `{user_id}/{item_id}.jpg`
  - Max size: 2MB (compress client-side before upload)
  - Accepted: image/jpeg, image/png, image/webp
