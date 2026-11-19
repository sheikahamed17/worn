import type { AdvisorAnalysis, Category, Item, Occasion, Outfit, Season, WeatherSnapshot } from '@/types'

/**
 * The demo's stand-in for Groq. The public demo never calls the AI (it would spend the
 * owner's key on strangers), so these work the same answers out from simple rules.
 * They return exactly what the real calls in groq.ts return, so every screen behaves
 * as it does for real. Only groq.ts and linkReader.ts call this.
 */

const CATEGORY_WORDS: Array<[Category, string[]]> = [
  ['outerwear', ['blazer', 'jacket', 'coat', 'overshirt', 'hoodie', 'cardigan', 'sweater', 'bomber', 'parka', 'gilet', 'shacket']],
  ['footwear', ['shoe', 'sneaker', 'trainer', 'loafer', 'derby', 'oxford shoe', 'boot', 'sandal', 'slipper', 'flip flop', 'heel', 'runner']],
  ['bottoms', ['jean', 'trouser', 'chino', 'pant', 'shorts', 'jogger', 'skirt', 'legging', 'cargo', 'track pant']],
  ['accessories', ['belt', 'watch', 'cap', 'hat', 'scarf', 'bag', 'wallet', 'sunglass', 'tie', 'sock']],
  ['tops', ['shirt', 'tee', 't-shirt', 'tshirt', 'polo', 'kurta', 'top', 'blouse', 'henley', 'vest', 'tank']],
]

const COLORS = [
  'off white', 'navy blue', 'light blue', 'sky blue', 'olive green', 'dark grey', 'charcoal', 'navy', 'maroon',
  'burgundy', 'mustard', 'olive', 'khaki', 'beige', 'cream', 'ivory', 'tan', 'camel', 'lavender', 'mint',
  'teal', 'coral', 'peach', 'brown', 'rust', 'black', 'white', 'grey', 'gray', 'silver', 'indigo', 'denim',
  'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple',
]

const OCCASION_WORDS: Array<[Occasion, string[]]> = [
  ['gym', ['gym', 'running', 'runner', 'training', 'jogger', 'track', 'sport', 'dry fit', 'dri-fit']],
  ['formal', ['blazer', 'suit', 'derby', 'oxford', 'formal', 'tie', 'kurta']],
  ['work', ['oxford', 'formal', 'trouser', 'chino', 'loafer', 'blazer', 'office', 'linen shirt']],
  ['party', ['party', 'kurta', 'sequin', 'satin', 'graphic', 'printed']],
  ['travel', ['cargo', 'jogger', 'sneaker', 'backpack']],
]

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase())

/** Whole words only, plurals allowed: "red" must not match "tailored", nor "boot" "bootcut". */
const has = (text: string, word: string) => new RegExp(`\\b${word.replace(/[-\s]/g, '[-\\s]?')}(s|es)?\\b`).test(text)

/** A product name from a shop link, read out of its path: /men-navy-linen-shirt/p/123 -> "Men Navy Linen Shirt". */
export function nameFromLink(url: string): string {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean)
    const best = parts
      .map((p) => decodeURIComponent(p).replace(/\.\w+$/, '').replace(/[-_+]+/g, ' ').replace(/\b\d+\b/g, '').trim())
      .filter((p) => /[a-z]{3}/i.test(p))
      .sort((a, b) => b.split(' ').length - a.split(' ').length)[0]
    // Shops start most slugs with who it is for; the item's name is the rest.
    return best ? titleCase(best.replace(/\s+/g, ' ').replace(/^(men|mens|women|womens|unisex|boys|girls)\s+/i, '')) : ''
  } catch {
    return ''
  }
}

/** Item details guessed from a name (or a page's text). Null when it names no kind of clothing. */
export function demoEnrich(text: string): Partial<Item> | null {
  const t = text.toLowerCase()
  const category = CATEGORY_WORDS.find(([, words]) => words.some((w) => has(t, w)))?.[0]
  if (!category) return null

  const color: string[] = []
  for (const c of COLORS) {
    if (has(t, c) && !color.some((k) => k.toLowerCase().includes(c))) color.push(titleCase(c === 'gray' ? 'grey' : c))
  }

  const occasions = OCCASION_WORDS.filter(([, words]) => words.some((w) => has(t, w))).map(([o]) => o)
  if (!occasions.includes('gym') && !occasions.includes('formal')) occasions.push('casual')

  const season: Season[] =
    /linen|short|sandal|tank|half sleeve/.test(t) ? ['summer']
    : /wool|fleece|knit|sweater|coat|boot|puffer/.test(t) ? ['winter']
    : ['all-season']

  const name = text.length <= 80 ? titleCase(text.trim()) : titleCase(text.trim().split(/\s+/).slice(0, 6).join(' '))
  return {
    name,
    category,
    color,
    occasion_tags: [...new Set(occasions)],
    season,
    pattern: /stripe/.test(t) ? 'Striped' : /check|plaid/.test(t) ? 'Checked' : /print|graphic/.test(t) ? 'Printed' : 'Solid',
    fit: /slim/.test(t) ? 'Slim Fit' : /oversize/.test(t) ? 'Oversized' : /relaxed|loose/.test(t) ? 'Relaxed Fit' : undefined,
    material: /linen/.test(t) ? 'Linen' : /denim|jean/.test(t) ? 'Denim' : /leather/.test(t) ? 'Leather' : /cotton/.test(t) ? 'Cotton' : undefined,
    style_tags: [],
  }
}

function weatherLine(weather: WeatherSnapshot): string {
  if (weather.temp >= 30) return `Light and breathable for ${weather.temp}°C`
  if (weather.temp <= 18) return `Warm enough for a cool ${weather.temp}°C`
  return `Easy for ${weather.temp}°C and ${weather.description.toLowerCase()}`
}

/** The candidates arrive least-recently-worn first (useSuggestion), so the first one is the pick. */
export function demoSuggestion(
  candidates: Pick<Outfit, 'id' | 'name' | 'items'>[],
  weather: WeatherSnapshot,
): { outfitId: string; reasoning: string } | null {
  const pick = candidates[Math.floor(Math.random() * Math.min(2, candidates.length))]
  if (!pick) return null
  return { outfitId: pick.id, reasoning: `${weatherLine(weather)}, and you haven't worn it in a while.` }
}

/** One top, bottom and pair of shoes: the occasion's least-worn, never anything waiting for the wash. */
export function demoCompose(
  items: Item[],
  occasions: Occasion[],
  weather: WeatherSnapshot,
): { itemIds: string[]; name: string; reasoning: string } | null {
  const wearable = items.filter((i) => i.wash_state !== 'needs_wash')
  const fits = (i: Item) => i.occasion_tags.some((o) => occasions.includes(o))
  const best = (category: Category) =>
    wearable
      .filter((i) => i.category === category)
      .sort((a, b) => Number(fits(b)) - Number(fits(a)) || a.wear_count - b.wear_count)[0]

  const picked = (['tops', 'bottoms', 'footwear'] as Category[]).map(best).filter((i): i is Item => !!i)
  const layer = weather.temp < 22 ? best('outerwear') : undefined
  if (layer && fits(layer)) picked.push(layer)
  if (picked.length < 2) return null

  const occasion = occasions[0] ?? 'casual'
  return {
    itemIds: picked.map((i) => i.id),
    name: `${titleCase(occasion)} ${picked[0].color[0] ?? 'Mix'}`.slice(0, 40),
    reasoning: `${weatherLine(weather)}, built from pieces you wear least.`,
  }
}

/** Pairs, overlap and gaps by category, colour and occasion: the same questions the AI is asked. */
export function demoAnalyze(candidate: Partial<Item>, items: Item[]): AdvisorAnalysis {
  const occasions = candidate.occasion_tags?.length ? candidate.occasion_tags : ['casual' as Occasion]
  const colors = (candidate.color ?? []).map((c) => c.toLowerCase())
  const sameCategory = items.filter((i) => i.category === candidate.category)
  const sameColor = sameCategory.filter((i) => i.color.some((c) => colors.some((k) => c.toLowerCase().includes(k) || k.includes(c.toLowerCase()))))

  const paired = items
    .filter((i) => i.category !== candidate.category && i.category !== 'accessories')
    .filter((i) => i.occasion_tags.some((o) => occasions.includes(o)))
    .slice(0, 8)

  const redundancyScore = sameColor.length ? 85 : sameCategory.length >= 3 ? 45 : 15
  const gapFillScore = sameCategory.length === 0 ? 90 : sameCategory.length < 2 ? 70 : sameColor.length ? 10 : 40
  const verdict: AdvisorAnalysis['verdict'] =
    redundancyScore >= 80 ? 'already-own-this'
    : gapFillScore >= 70 && paired.length >= 3 ? 'strong-buy'
    : paired.length >= 2 ? 'consider'
    : 'skip'

  const what = candidate.category ?? 'piece'
  const reasoning =
    verdict === 'already-own-this' ? `You already own a ${sameColor[0].name.toLowerCase()}; this would mostly repeat it.`
    : verdict === 'strong-buy' ? `Nothing like it among your ${what}, and it goes with ${paired.length} things you own.`
    : verdict === 'consider' ? `It works with ${paired.length} of your pieces, but fills no clear gap.`
    : `Little in your wardrobe suits the same occasions, so it would be hard to wear.`

  return {
    pairCount: paired.length,
    redundancyScore,
    gapFillScore,
    outfitUnlocks: verdict === 'already-own-this' ? 0 : Math.round(paired.length * 1.5),
    verdict,
    pairedItemIds: paired.map((i) => i.id),
    reasoning,
  }
}
