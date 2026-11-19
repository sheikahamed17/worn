export type WashState = 'clean' | 'worn' | 'needs_wash'
export type Category = 'tops' | 'bottoms' | 'footwear' | 'outerwear' | 'accessories'
export type Season = 'summer' | 'winter' | 'monsoon' | 'all-season'
export type Occasion = 'work' | 'casual' | 'formal' | 'gym' | 'party' | 'date' | 'travel'
export type WishlistStatus = 'considering' | 'bought' | 'skipped'

/** Whoever Cloudflare Access signed in. `id` is the email - it is every row's user_id. */
export interface AppUser {
  id: string
  email: string
  /** True on the public demo: one shared sample wardrobe, no sign-in, simulated AI. */
  demo?: boolean
}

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
  size?: string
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
  items?: Item[]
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
  redundancyScore: number
  gapFillScore: number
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
