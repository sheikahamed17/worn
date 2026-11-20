/**
 * The public demo (worn-demo, see wrangler.jsonc env.demo).
 *
 * DEMO_MODE makes a deployment a shared sandbox: there is no sign-in, every visitor is
 * the same demo user and sees the same sample wardrobe, and it is wiped and reseeded
 * every few hours. It is off everywhere except the demo's own config, so production
 * never sees any of this. The wipe also checks DEMO_MODE itself, so demo code pointed
 * at the wrong database still cannot touch anyone's data.
 *
 * The reset happens on a visit, not on a cron: the free plan allows five crons per
 * account and they are taken. When the app asks /api/me and the last reset is older
 * than DEMO_RESET_HOURS, the sample wardrobe goes back first.
 *
 * In the demo the Worker never calls Groq or Jina and never stores photos: the AI
 * answers are worked out in the browser (src/lib/demoAI.ts), so the demo costs nothing
 * and a stranger cannot spend the key or fill the bucket.
 */

export const DEMO_USER = 'demo@worn.app'
export const DEMO_RESET_HOURS = 4

export function isDemo(env: { DEMO_MODE?: string }): boolean {
  return env.DEMO_MODE === 'true'
}

const TABLES = ['wear_logs', 'outfits', 'items', 'wishlist'] as const

/**
 * When the demo was last reset: one wishlist row owned by a user id no visitor can be,
 * so no route can read or change it (every query filters on the demo user). Using an
 * existing table keeps the demo off the migrations production shares.
 */
const MARKER_USER = 'demo-reset-marker'
const MARKER_ID = 'demo-reset-marker'

const day = 86_400_000
const ago = (days: number, hours = 0) => new Date(Date.now() - days * day - hours * 3_600_000).toISOString()

type Seed = {
  id: string
  name: string
  category: 'tops' | 'bottoms' | 'footwear' | 'outerwear' | 'accessories'
  color: string[]
  occasions: string[]
  season: string[]
  tags: string[]
  material?: string
  fit?: string
  pattern?: string
  wash?: 'clean' | 'worn' | 'needs_wash'
  wears: number
  lastWorn?: number
  /** Days since it was added. */
  added: number
}

// Fictional pieces. Each is pictured by a drawing in public/demo/ named after its id
// (scripts/demo-art.mjs), so the demo shows no shop's photos.
const ITEMS: Seed[] = [
  { id: 'demo-oxford', name: 'White Oxford Shirt', category: 'tops', color: ['White'], occasions: ['work', 'formal'], season: ['all-season'], tags: ['Full Sleeve', 'Button-Down Collar'], material: '100% Cotton', fit: 'Slim Fit', pattern: 'Solid', wears: 9, lastWorn: 3, added: 120 },
  { id: 'demo-linen', name: 'Navy Linen Shirt', category: 'tops', color: ['Navy Blue'], occasions: ['work', 'casual'], season: ['summer'], tags: ['Full Sleeve', 'Spread Collar'], material: '100% Linen', fit: 'Regular Fit', pattern: 'Solid', wears: 6, lastWorn: 9, added: 90 },
  { id: 'demo-tee-grey', name: 'Grey Crew Tee', category: 'tops', color: ['Grey'], occasions: ['casual', 'travel'], season: ['summer', 'all-season'], tags: ['Short Sleeve', 'Crew Neck'], material: '100% Cotton', fit: 'Regular Fit', pattern: 'Solid', wash: 'worn', wears: 14, lastWorn: 1, added: 200 },
  { id: 'demo-tee-black', name: 'Black Graphic Tee', category: 'tops', color: ['Black'], occasions: ['casual', 'party'], season: ['all-season'], tags: ['Short Sleeve', 'Round Neck'], material: 'Cotton Jersey', fit: 'Oversized', pattern: 'Graphic', wears: 5, lastWorn: 12, added: 60 },
  { id: 'demo-polo', name: 'Olive Pique Polo', category: 'tops', color: ['Olive Green'], occasions: ['casual', 'date'], season: ['summer'], tags: ['Short Sleeve', 'Polo Collar'], material: 'Cotton Pique', fit: 'Slim Fit', pattern: 'Solid', wears: 0, added: 45 },
  { id: 'demo-kurta', name: 'Maroon Cotton Kurta', category: 'tops', color: ['Maroon'], occasions: ['party', 'formal'], season: ['all-season'], tags: ['Full Sleeve', 'Mandarin Collar'], material: '100% Cotton', fit: 'Regular Fit', pattern: 'Solid', wears: 2, lastWorn: 20, added: 150 },
  { id: 'demo-jeans', name: 'Dark Indigo Jeans', category: 'bottoms', color: ['Indigo'], occasions: ['casual', 'date', 'travel'], season: ['all-season'], tags: ['Mid Rise', 'Slim', 'Zip Fly'], material: '98% Cotton, 2% Elastane', fit: 'Slim Fit', pattern: 'Solid', wash: 'worn', wears: 18, lastWorn: 1, added: 300 },
  { id: 'demo-chinos', name: 'Beige Chinos', category: 'bottoms', color: ['Beige'], occasions: ['work', 'casual', 'party'], season: ['all-season'], tags: ['Mid Rise', 'Tapered'], material: 'Cotton Twill', fit: 'Tapered', pattern: 'Solid', wears: 11, lastWorn: 9, added: 180 },
  { id: 'demo-trousers', name: 'Charcoal Trousers', category: 'bottoms', color: ['Charcoal'], occasions: ['work', 'formal'], season: ['all-season'], tags: ['Mid Rise', 'Straight'], material: 'Poly Viscose', fit: 'Regular Fit', pattern: 'Solid', wears: 8, lastWorn: 3, added: 160 },
  { id: 'demo-joggers', name: 'Black Joggers', category: 'bottoms', color: ['Black'], occasions: ['gym', 'travel'], season: ['all-season'], tags: ['Jogger', 'Drawstring'], material: 'Cotton Fleece', fit: 'Relaxed Fit', pattern: 'Solid', wash: 'needs_wash', wears: 7, lastWorn: 2, added: 100 },
  { id: 'demo-sneakers', name: 'White Leather Sneakers', category: 'footwear', color: ['White'], occasions: ['casual', 'date', 'travel'], season: ['all-season'], tags: ['Sneaker', 'Lace-Up', 'Round Toe'], material: 'Leather', wears: 22, lastWorn: 1, added: 250 },
  { id: 'demo-loafers', name: 'Brown Suede Loafers', category: 'footwear', color: ['Brown'], occasions: ['work', 'party', 'date'], season: ['all-season'], tags: ['Loafer', 'Slip-On'], material: 'Suede', wears: 10, lastWorn: 9, added: 210 },
  { id: 'demo-derby', name: 'Black Derby Shoes', category: 'footwear', color: ['Black'], occasions: ['work', 'formal'], season: ['all-season'], tags: ['Derby', 'Lace-Up'], material: 'Leather', wears: 8, lastWorn: 3, added: 220 },
  { id: 'demo-runners', name: 'Grey Running Shoes', category: 'footwear', color: ['Grey'], occasions: ['gym'], season: ['all-season'], tags: ['Running Shoe', 'Lace-Up', 'EVA'], material: 'Mesh', wears: 7, lastWorn: 2, added: 100 },
  { id: 'demo-blazer', name: 'Navy Blazer', category: 'outerwear', color: ['Navy Blue'], occasions: ['work', 'formal', 'party'], season: ['winter', 'all-season'], tags: ['Full Sleeve', 'Notch Lapel', 'Lined'], material: 'Wool Blend', fit: 'Slim Fit', pattern: 'Solid', wears: 3, lastWorn: 17, added: 240 },
  { id: 'demo-belt', name: 'Brown Leather Belt', category: 'accessories', color: ['Brown'], occasions: ['work', 'formal', 'casual'], season: ['all-season'], tags: ['Buckle'], material: 'Leather', wears: 0, added: 240 },
]

const OUTFITS = [
  { id: 'demo-outfit-office', name: 'Monday Meeting', items: ['demo-oxford', 'demo-trousers', 'demo-derby', 'demo-blazer'], occasions: ['work', 'formal'], wears: 5, lastWorn: 3, rating: 4 },
  { id: 'demo-outfit-linen', name: 'Linen Friday', items: ['demo-linen', 'demo-chinos', 'demo-loafers'], occasions: ['work', 'casual'], wears: 4, lastWorn: 9, rating: 5 },
  { id: 'demo-outfit-weekend', name: 'Weekend Easy', items: ['demo-tee-grey', 'demo-jeans', 'demo-sneakers'], occasions: ['casual', 'travel'], wears: 9, lastWorn: 1, rating: 4 },
  { id: 'demo-outfit-night', name: 'Night Out', items: ['demo-tee-black', 'demo-jeans', 'demo-loafers'], occasions: ['party', 'date'], wears: 2, lastWorn: 12, rating: 3 },
  { id: 'demo-outfit-festive', name: 'Festive Dinner', items: ['demo-kurta', 'demo-chinos', 'demo-loafers'], occasions: ['party', 'formal'], wears: 2, lastWorn: 20 },
  { id: 'demo-outfit-gym', name: 'Morning Run', items: ['demo-tee-grey', 'demo-joggers', 'demo-runners'], occasions: ['gym'], wears: 6, lastWorn: 2 },
]

const WEAR_LOGS = [
  { outfit: 'demo-outfit-weekend', days: 1, temp: 29, desc: 'Partly cloudy', occasion: 'casual' },
  { outfit: 'demo-outfit-gym', days: 2, temp: 27, desc: 'Clear', occasion: 'gym' },
  { outfit: 'demo-outfit-office', days: 3, temp: 31, desc: 'Sunny', occasion: 'work', rating: 4 },
  { outfit: 'demo-outfit-linen', days: 9, temp: 33, desc: 'Sunny', occasion: 'work', rating: 5 },
  { outfit: 'demo-outfit-night', days: 12, temp: 28, desc: 'Clear', occasion: 'party', rating: 3 },
  { outfit: 'demo-outfit-office', days: 17, temp: 30, desc: 'Cloudy', occasion: 'work', rating: 4 },
  { outfit: 'demo-outfit-festive', days: 20, temp: 27, desc: 'Light rain', occasion: 'party' },
]

const WISHLIST = [
  {
    id: 'demo-wish-overshirt',
    name: 'Rust Corduroy Overshirt',
    candidate: { name: 'Rust Corduroy Overshirt', category: 'outerwear', color: ['Rust'], occasion_tags: ['casual', 'date'], season: ['winter', 'all-season'], style_tags: ['Full Sleeve', 'Button-Down'] },
    analysis: {
      pairCount: 4, redundancyScore: 15, gapFillScore: 75, outfitUnlocks: 6, verdict: 'strong-buy',
      pairedItemIds: ['demo-tee-grey', 'demo-tee-black', 'demo-jeans', 'demo-sneakers'],
      reasoning: 'You have one jacket and it is formal; this gives your casual outfits a layer.',
    },
    price: 2499,
  },
  {
    id: 'demo-wish-tee',
    name: 'Grey Slub Tee',
    candidate: { name: 'Grey Slub Tee', category: 'tops', color: ['Grey'], occasion_tags: ['casual'], season: ['summer'], style_tags: ['Short Sleeve', 'Crew Neck'] },
    analysis: {
      pairCount: 3, redundancyScore: 85, gapFillScore: 10, outfitUnlocks: 0, verdict: 'already-own-this',
      pairedItemIds: ['demo-jeans', 'demo-chinos', 'demo-sneakers'],
      reasoning: 'Your grey crew tee already does this job; it would mostly sit in the drawer.',
    },
    price: 799,
  },
]

function seedStatements(db: D1Database): D1PreparedStatement[] {
  const u = DEMO_USER
  const json = JSON.stringify
  const out: D1PreparedStatement[] = []

  for (const i of ITEMS) {
    out.push(db.prepare(
      `INSERT OR IGNORE INTO items (id, user_id, name, image_url, color, pattern, material, fit, category, style_tags, season, occasion_tags, wash_state, wear_count, last_worn_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      i.id, u, i.name, `/demo/${i.id.replace(/^demo-/, '')}.svg`, json(i.color), i.pattern ?? null, i.material ?? null, i.fit ?? null, i.category,
      json(i.tags), json(i.season), json(i.occasions), i.wash ?? 'clean', i.wears,
      i.lastWorn === undefined ? null : ago(i.lastWorn, 10), ago(i.added), ago(i.added),
    ))
  }

  OUTFITS.forEach((o, n) => {
    out.push(db.prepare(
      `INSERT OR IGNORE INTO outfits (id, user_id, name, item_ids, occasion_tags, rating, wear_count, last_worn_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(o.id, u, o.name, json(o.items), json(o.occasions), o.rating ?? null, o.wears, ago(o.lastWorn, 10), ago(60 - n), ago(60 - n)))
  })

  WEAR_LOGS.forEach((w, n) => {
    const outfit = OUTFITS.find((o) => o.id === w.outfit)!
    out.push(db.prepare(
      `INSERT OR IGNORE INTO wear_logs (id, user_id, outfit_id, item_ids, worn_at, occasion, weather_temp, weather_desc, rating, skipped)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    ).bind(`demo-wear-${n}`, u, w.outfit, json(outfit.items), ago(w.days, 10), w.occasion, w.temp, w.desc, w.rating ?? null))
  })

  WISHLIST.forEach((w, n) => {
    out.push(db.prepare(
      `INSERT OR IGNORE INTO wishlist (id, user_id, name, price, currency, candidate_item, analysis, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'INR', ?, ?, 'considering', ?, ?)`,
    ).bind(w.id, u, w.name, w.price, json(w.candidate), json(w.analysis), ago(5 + n), ago(5 + n)))
  })

  return out
}

/**
 * Puts the sample wardrobe back if it has never been seeded or was last reset more than
 * DEMO_RESET_HOURS ago. Two visitors arriving together may both reset; that is harmless.
 */
export async function resetIfStale(env: { DEMO_MODE?: string; DB: D1Database }): Promise<void> {
  if (!isDemo(env)) return
  const marker = await env.DB
    .prepare('SELECT created_at FROM wishlist WHERE id = ? AND user_id = ?')
    .bind(MARKER_ID, MARKER_USER)
    .first<{ created_at: string }>()
  const age = marker ? Date.now() - Date.parse(marker.created_at) : Infinity
  if (age < DEMO_RESET_HOURS * 3_600_000) return

  const wipe = TABLES.map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(DEMO_USER))
  const mark = env.DB
    .prepare('INSERT OR REPLACE INTO wishlist (id, user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .bind(MARKER_ID, MARKER_USER, 'Last demo reset', new Date().toISOString(), new Date().toISOString())
  // One batch is one transaction: nobody sees the wardrobe half-gone.
  await env.DB.batch([...wipe, ...seedStatements(env.DB), mark])
}
