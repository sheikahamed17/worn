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

import { countRows } from './data'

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
/** Bump when the sample wardrobe changes: the next visit then replaces the old one at once. */
const SEED_VERSION = 'photos-1'

const day = 86_400_000
const ago = (days: number, hours = 0) => new Date(Date.now() - days * day - hours * 3_600_000).toISOString()

type Seed = {
  id: string
  /** Its photo in public/demo/. */
  photo: string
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

// Sample pieces, each pictured by a free Unsplash photo saved in public/demo/ (sources in
// public/demo/CREDITS.md), so the demo shows no shop's product photos and no logos.
const ITEMS: Seed[] = [
  { id: 'demo-oxford', photo: 'white-oxford.jpg', name: 'White Oxford Shirt', category: 'tops', color: ['White'], occasions: ['work', 'formal', 'date'], season: ['all-season'], tags: ['Full Sleeve', 'Button-Down Collar'], material: '100% Cotton', fit: 'Slim Fit', pattern: 'Solid', wears: 9, lastWorn: 3, added: 120 },
  { id: 'demo-linen', photo: 'navy-shirt.jpg', name: 'Navy Linen Shirt', category: 'tops', color: ['Navy Blue'], occasions: ['work', 'casual'], season: ['summer'], tags: ['Full Sleeve', 'Spread Collar'], material: '100% Linen', fit: 'Regular Fit', pattern: 'Solid', wears: 6, lastWorn: 9, added: 90 },
  { id: 'demo-tee-blue', photo: 'pale-blue-tee.jpg', name: 'Pale Blue Crew Tee', category: 'tops', color: ['Light Blue'], occasions: ['casual', 'travel', 'gym'], season: ['summer', 'all-season'], tags: ['Short Sleeve', 'Crew Neck'], material: '100% Cotton', fit: 'Regular Fit', pattern: 'Solid', wash: 'worn', wears: 14, lastWorn: 1, added: 200 },
  { id: 'demo-tee-black', photo: 'black-slogan-tee.jpg', name: 'Black Slogan Tee', category: 'tops', color: ['Black'], occasions: ['casual', 'party'], season: ['all-season'], tags: ['Short Sleeve', 'Round Neck'], material: 'Cotton Jersey', fit: 'Regular Fit', pattern: 'Graphic', wash: 'needs_wash', wears: 5, lastWorn: 2, added: 60 },
  { id: 'demo-polo', photo: 'green-polo.jpg', name: 'Green Pique Polo', category: 'tops', color: ['Green'], occasions: ['casual', 'date'], season: ['summer'], tags: ['Short Sleeve', 'Polo Collar'], material: 'Cotton Pique', fit: 'Slim Fit', pattern: 'Solid', wears: 0, added: 45 },
  { id: 'demo-jeans', photo: 'dark-jeans.jpg', name: 'Dark Blue Jeans', category: 'bottoms', color: ['Denim'], occasions: ['casual', 'date', 'travel'], season: ['all-season'], tags: ['Mid Rise', 'Slim', 'Zip Fly'], material: '98% Cotton, 2% Elastane', fit: 'Slim Fit', pattern: 'Solid', wash: 'worn', wears: 18, lastWorn: 1, added: 300 },
  { id: 'demo-chinos', photo: 'khaki-chinos.jpg', name: 'Khaki Chinos', category: 'bottoms', color: ['Khaki'], occasions: ['work', 'casual', 'travel'], season: ['all-season'], tags: ['Mid Rise', 'Tapered'], material: 'Cotton Twill', fit: 'Tapered', pattern: 'Solid', wears: 11, lastWorn: 9, added: 180 },
  { id: 'demo-trousers', photo: 'grey-check-trousers.jpg', name: 'Grey Check Trousers', category: 'bottoms', color: ['Grey'], occasions: ['work', 'formal'], season: ['all-season', 'winter'], tags: ['High Rise', 'Wide Leg'], material: 'Wool Blend', fit: 'Relaxed Fit', pattern: 'Checked', wears: 8, lastWorn: 3, added: 160 },
  { id: 'demo-sneakers', photo: 'white-sneakers.jpg', name: 'White Leather Sneakers', category: 'footwear', color: ['White'], occasions: ['casual', 'date', 'travel'], season: ['all-season'], tags: ['Sneaker', 'Slip-On', 'Round Toe'], material: 'Leather', wears: 22, lastWorn: 1, added: 250 },
  { id: 'demo-loafers', photo: 'tan-loafers.jpg', name: 'Tan Suede Loafers', category: 'footwear', color: ['Tan'], occasions: ['work', 'party', 'date'], season: ['all-season'], tags: ['Loafer', 'Slip-On', 'Horsebit'], material: 'Suede', wears: 10, lastWorn: 9, added: 210 },
  { id: 'demo-derby', photo: 'black-derby.jpg', name: 'Black Derby Shoes', category: 'footwear', color: ['Black'], occasions: ['work', 'formal'], season: ['all-season'], tags: ['Derby', 'Lace-Up'], material: 'Leather', wears: 8, lastWorn: 3, added: 220 },
  { id: 'demo-runners', photo: 'grey-runners.jpg', name: 'Grey Running Shoes', category: 'footwear', color: ['Grey'], occasions: ['gym', 'travel'], season: ['all-season'], tags: ['Running Shoe', 'Lace-Up'], material: 'Mesh', wears: 7, lastWorn: 2, added: 100 },
  { id: 'demo-blazer', photo: 'navy-blazer.jpg', name: 'Navy Blazer', category: 'outerwear', color: ['Navy Blue'], occasions: ['work', 'formal', 'party', 'date'], season: ['winter', 'all-season'], tags: ['Full Sleeve', 'Notch Lapel', 'Lined'], material: 'Wool Blend', fit: 'Slim Fit', pattern: 'Solid', wears: 3, lastWorn: 17, added: 240 },
  { id: 'demo-belt', photo: 'brown-belt.jpg', name: 'Brown Woven Belt', category: 'accessories', color: ['Brown'], occasions: ['work', 'formal', 'casual'], season: ['all-season'], tags: ['Buckle', 'Woven'], material: 'Leather', wears: 0, added: 240 },
]

const OUTFITS = [
  { id: 'demo-outfit-office', name: 'Monday Meeting', items: ['demo-oxford', 'demo-trousers', 'demo-derby', 'demo-blazer'], occasions: ['work', 'formal'], wears: 5, lastWorn: 3, rating: 4 },
  { id: 'demo-outfit-linen', name: 'Linen Friday', items: ['demo-linen', 'demo-chinos', 'demo-loafers'], occasions: ['work', 'casual'], wears: 4, lastWorn: 9, rating: 5 },
  { id: 'demo-outfit-weekend', name: 'Weekend Easy', items: ['demo-tee-blue', 'demo-jeans', 'demo-sneakers'], occasions: ['casual', 'travel'], wears: 9, lastWorn: 1, rating: 4 },
  { id: 'demo-outfit-night', name: 'Night Out', items: ['demo-tee-black', 'demo-jeans', 'demo-loafers'], occasions: ['party', 'date'], wears: 2, lastWorn: 12, rating: 3 },
  { id: 'demo-outfit-dinner', name: 'Smart Dinner', items: ['demo-oxford', 'demo-blazer', 'demo-jeans', 'demo-loafers'], occasions: ['date', 'party'], wears: 2, lastWorn: 20 },
  { id: 'demo-outfit-travel', name: 'Airport Easy', items: ['demo-tee-blue', 'demo-chinos', 'demo-runners'], occasions: ['travel', 'casual'], wears: 3, lastWorn: 2 },
]

const WEAR_LOGS = [
  { outfit: 'demo-outfit-weekend', days: 1, temp: 29, desc: 'Partly cloudy', occasion: 'casual' },
  { outfit: 'demo-outfit-travel', days: 2, temp: 27, desc: 'Clear', occasion: 'travel' },
  { outfit: 'demo-outfit-office', days: 3, temp: 31, desc: 'Sunny', occasion: 'work', rating: 4 },
  { outfit: 'demo-outfit-linen', days: 9, temp: 33, desc: 'Sunny', occasion: 'work', rating: 5 },
  { outfit: 'demo-outfit-night', days: 12, temp: 28, desc: 'Clear', occasion: 'party', rating: 3 },
  { outfit: 'demo-outfit-office', days: 17, temp: 30, desc: 'Cloudy', occasion: 'work', rating: 4 },
  { outfit: 'demo-outfit-dinner', days: 20, temp: 27, desc: 'Light rain', occasion: 'date' },
]

const WISHLIST = [
  {
    id: 'demo-wish-overshirt',
    name: 'Rust Corduroy Overshirt',
    candidate: { name: 'Rust Corduroy Overshirt', category: 'outerwear', color: ['Rust'], occasion_tags: ['casual', 'date'], season: ['winter', 'all-season'], style_tags: ['Full Sleeve', 'Button-Down'] },
    analysis: {
      pairCount: 4, redundancyScore: 15, gapFillScore: 75, outfitUnlocks: 6, verdict: 'strong-buy',
      pairedItemIds: ['demo-tee-blue', 'demo-tee-black', 'demo-jeans', 'demo-sneakers'],
      reasoning: 'Your only jacket is a formal blazer; this gives your casual outfits a layer.',
    },
    price: 2499,
  },
  {
    id: 'demo-wish-poplin',
    name: 'White Poplin Shirt',
    candidate: { name: 'White Poplin Shirt', category: 'tops', color: ['White'], occasion_tags: ['work', 'formal'], season: ['all-season'], style_tags: ['Full Sleeve', 'Spread Collar'] },
    analysis: {
      pairCount: 4, redundancyScore: 85, gapFillScore: 10, outfitUnlocks: 0, verdict: 'already-own-this',
      pairedItemIds: ['demo-trousers', 'demo-blazer', 'demo-derby', 'demo-chinos'],
      reasoning: 'Your white oxford already does this job; it would mostly sit in the closet.',
    },
    price: 1899,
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
      i.id, u, i.name, `/demo/${i.photo}`, json(i.color), i.pattern ?? null, i.material ?? null, i.fit ?? null, i.category,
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
 * DEMO_RESET_HOURS ago, or seeded from an older SEED_VERSION. Two visitors arriving together may both reset; that is harmless.
 */
export async function resetIfStale(env: { DEMO_MODE?: string; DB: D1Database }): Promise<void> {
  if (!isDemo(env)) return
  const marker = await env.DB
    .prepare('SELECT name, created_at FROM wishlist WHERE id = ? AND user_id = ?')
    .bind(MARKER_ID, MARKER_USER)
    .first<{ name: string; created_at: string }>()
  const age = marker ? Date.now() - Date.parse(marker.created_at) : Infinity
  if (marker?.name === SEED_VERSION && age < DEMO_RESET_HOURS * 3_600_000) return

  const wipe = TABLES.map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(DEMO_USER))
  const mark = env.DB
    .prepare('INSERT OR REPLACE INTO wishlist (id, user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .bind(MARKER_ID, MARKER_USER, SEED_VERSION, new Date().toISOString(), new Date().toISOString())
  // One batch is one transaction: nobody sees the wardrobe half-gone.
  await env.DB.batch([...wipe, ...seedStatements(env.DB), mark])
}

/**
 * Most rows a visitor may grow each table to before the next reset. The seed has 14
 * items, 6 outfits, 7 wear logs and 2 wishlist entries; these leave room to try every
 * feature, and stop anyone filling the database.
 */
const ROW_CAPS: Record<string, number> = { items: 40, outfits: 25, wear_logs: 100, wishlist: 15 }

/**
 * Anyone on the internet can write to the demo, and its database shares this Cloudflare
 * account's daily D1 limits with every other Worker on it. So demo writes are rate
 * limited per IP (the DEMO_WRITES binding, when the account provides it) and each table
 * is capped. Returns why a write is refused, or null to let it through.
 */
export async function demoWriteRefusal(
  request: Request,
  env: { DB: D1Database; DEMO_WRITES?: RateLimit },
  resource: string,
  id: string | undefined,
  action: string | undefined,
): Promise<{ status: number; message: string } | null> {
  if (request.method === 'GET' || request.method === 'HEAD') return null

  if (env.DEMO_WRITES) {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    const { success } = await env.DEMO_WRITES.limit({ key: ip })
    if (!success) return { status: 429, message: 'Too many changes at once in the demo. Wait a minute and try again' }
  }

  // Only a new row grows a table: a create, a wear (which logs one), or "I bought it"
  // (which adds the item).
  let grows: string | null = null
  if (request.method === 'POST') {
    grows = !id ? resource
      : resource === 'outfits' && action === 'wear' ? 'wear_logs'
      : resource === 'wishlist' && action === 'bought' ? 'items'
      : null
  }
  if (grows && Object.hasOwn(ROW_CAPS, grows) && (await countRows(env.DB, grows, DEMO_USER)) >= ROW_CAPS[grows]) {
    return { status: 403, message: `The demo is full. It resets every ${DEMO_RESET_HOURS} hours` }
  }
  return null
}
