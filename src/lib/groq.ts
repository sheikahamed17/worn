import { TEXT_MODEL, VISION_MODEL } from './models'
import { apiFetch } from './api'
import { isDemo } from './demo'
import { demoAnalyze, demoCompose, demoEnrich, demoSuggestion } from './demoAI'
import type { Item, AdvisorAnalysis, Outfit, WeatherSnapshot, Occasion } from '@/types'

/** Groq's retry-after is the earliest safe moment; a little slack avoids a second 429. */
const RETRY_PADDING = 1.15
/** Beyond this the spinner is worse than an honest failure. */
const MAX_RETRY_WAIT_MS = 15_000

export type GroqFailure = 'rate-limited' | 'model-gone' | 'bad-image' | 'network' | 'demo' | 'unknown'

/**
 * Why the most recent call failed, so the UI can say something true instead of a
 * blanket "AI analysis failed". Module-level state is safe enough here: the app
 * runs one enrichment at a time behind a spinner, and callers read it immediately
 * after awaiting a null.
 */
let lastFailure: GroqFailure = 'unknown'
export const getLastGroqFailure = (): GroqFailure => lastFailure

/** Human-readable, already suited to a toast. */
export function groqFailureMessage(f: GroqFailure = lastFailure): string {
  switch (f) {
    case 'rate-limited': return 'The AI is busy. Wait a few seconds and try again'
    case 'model-gone':   return 'The AI model has been retired. Worn needs an update before this works'
    case 'bad-image':    return "The AI couldn't read that image. Try a different photo"
    case 'network':      return "Couldn't reach the AI. Check your connection and try again"
    case 'demo':         return "The demo's AI is simulated and can't read photos. Add the item by hand instead"
    default:             return "The AI didn't give a usable answer. Try again"
  }
}

/** Groq via our Worker, which holds the key - a VITE_ key would ship inside the bundle. */
function postToGroq(body: string): Promise<Response> {
  return apiFetch('/api/groq', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
}

/**
 * Every failure here returns null, because callers degrade gracefully on null.
 * But null on its own is undiagnosable: a decommissioned model, an expired key,
 * an unreachable image and a network drop all look identical from the UI, which
 * is how a dead model once went unnoticed for days. So each path says why, to the
 * console, before returning.
 */
async function fail(reason: string, model: string, res?: Response): Promise<null> {
  let detail = ''
  if (res) {
    // Groq puts the useful part in error.message - "model does not exist",
    // "failed to retrieve media", "invalid api key".
    const body = await res.json().catch(() => null)
    const msg: string = body?.error?.message ?? ''
    detail = msg ? ` - ${msg}` : ''
    lastFailure =
      res.status === 429 ? 'rate-limited'
      : res.status === 404 || body?.error?.code === 'model_decommissioned' ? 'model-gone'
      : /retrieve media|invalid image/i.test(msg) ? 'bad-image'
      : 'unknown'
    console.error(`[groq] ${reason} (model ${model}, HTTP ${res.status})${detail}`)
    if (res.status === 404 || body?.error?.code === 'model_decommissioned') {
      console.error('[groq] That model id is gone. Run `npm run check:models`, then update src/lib/models.json.')
    }
    return null
  }
  if (reason.startsWith('network error')) lastFailure = 'network'
  console.error(`[groq] ${reason} (model ${model})`)
  return null
}

async function groqChat(model: string, messages: unknown[], jsonMode = false): Promise<string | null> {
  const body = JSON.stringify({
    model,
    messages,
    max_tokens: 2048,
    ...(jsonMode && { response_format: { type: 'json_object' } }),
  })
  // A call that gets through but returns unparseable JSON never reaches fail(), so
  // without this reset groqFailureMessage() would repeat an older call's reason.
  lastFailure = 'unknown'

  try {
    const res = await postToGroq(body)
    if (res.status === 429) {
      // Groq says exactly how long to wait. A fixed 2s guess is usually too short -
      // the free tier's token budget often needs ~10s - so the retry failed too and
      // the caller saw a bare null.
      const askedSec = Number(res.headers.get('retry-after'))
      const waitMs = Math.ceil((Number.isFinite(askedSec) && askedSec > 0 ? askedSec : 2) * 1000 * RETRY_PADDING)
      if (waitMs > MAX_RETRY_WAIT_MS) {
        return fail(`rate limited, need to wait ${Math.round(waitMs / 1000)}s - too long to hold the UI`, model, res)
      }
      console.warn(`[groq] rate limited, retrying in ${Math.round(waitMs / 1000)}s (model ${model})`)
      await new Promise((r) => setTimeout(r, waitMs))
      const retry = await postToGroq(body)
      if (!retry.ok) return fail('rate limited, retry also failed', model, retry)
      const d = await retry.json()
      return d.choices?.[0]?.message?.content ?? fail('empty response after retry', model)
    }
    if (!res.ok) return fail('request rejected', model, res)
    const d = await res.json()
    return d.choices?.[0]?.message?.content ?? fail('response had no content', model)
  } catch (err) {
    return fail(`network error: ${err instanceof Error ? err.message : String(err)}`, model)
  }
}

const ENRICH_SYSTEM = `You are a fashion metadata extractor. Given e-commerce product page text, extract ALL structured style and product data exhaustively.
Return ONLY valid JSON matching the schema exactly. No markdown. No explanation. No extra keys.
Write every colour and style_tag in Title Case, exactly as spelled below.

Extraction rules:
- color: every color variant listed anywhere on the page — e.g. ["Black", "Navy Blue", "Olive Green", "Off White"]
- material: full fiber composition string — e.g. "83% Cotton, 16% Polyester, 1% Spandex"
- fit: the primary fit descriptor — Slim Fit, Regular Fit, Relaxed Fit, Oversized, Skinny, Tapered, etc.
- pattern: Solid, Striped, Checked, Printed, Floral, Abstract, Camouflage, Colourblock, Graphic — null only if unspecified
- size: size range if listed ("28-42", "XS-3XL"); single size if only one; null only if completely absent
- care: wash/care instructions verbatim if present
- style_tags: be EXHAUSTIVE — pull every labelled attribute from the product details / style / specifications section.
    TOPS & OUTERWEAR must include: sleeve type (Full Sleeve, Half Sleeve, Short Sleeve, Sleeveless, 3/4 Sleeve, Cap Sleeve), neck/collar style (Round Neck, V-Neck, Polo Collar, Crew Neck, Turtleneck, Spread Collar, Button-Down Collar, Hooded, Mandarin Collar, Shirt Collar), closure (Button-Down, Zip, Pullover, Snap), lining, pocket style, weight/fabric feel
    BOTTOMS must include: rise (High Rise, Mid Rise, Low Rise), leg style (Skinny, Slim, Straight, Regular, Tapered, Flare, Wide Leg, Bootcut, Jogger, Relaxed), closure (Zip Fly, Button Fly, Drawstring, Elastic Waist), pocket count/style, hemline
    FOOTWEAR must include: shoe type (Sneaker, Running Shoe, Training Shoe, Walking Shoe, Loafer, Derby, Oxford, Moccasin, Boot, Ankle Boot, Sandal, Slipper, Flip Flop), closure (Lace-Up, Slip-On, Velcro, Zip, Buckle), sole type (Rubber, EVA, Foam), toe style (Round Toe, Pointed Toe, Square Toe, Open Toe), cushioning/technology, sport or activity type
    ALL categories: include brand-specific style/collection name, any labelled occasion attribute, and any other named attribute from the specifications table
- season: cotton/linen → summer; wool/fleece/heavy knit → winter; medium-weight versatile → all-season; infer don't guess
- occasion_tags: map precisely — activewear → gym; office shirt → work; going-out dress → party/date; everyday tee → casual

Schema: {
  name: string,
  brand: string | null,
  color: string[],
  pattern: string | null,
  material: string | null,
  fit: string | null,
  size: string | null,
  category: "tops" | "bottoms" | "footwear" | "outerwear" | "accessories",
  style_tags: string[],
  season: ("summer" | "winter" | "monsoon" | "all-season")[],
  occasion_tags: ("work" | "casual" | "formal" | "gym" | "party" | "date" | "travel")[],
  care: string | null
}`

/**
 * Photo-specific system prompt.
 *
 * ENRICH_SYSTEM is written for e-commerce page text and spends much of its budget
 * on things a photograph cannot contain: colour variants "listed anywhere on the
 * page", size ranges, care instructions verbatim, and attributes pulled from a
 * specifications table. For a photo those lines are dead weight, and the free tier
 * allows only ~7-8k input tokens per minute against ~1,800 per image.
 *
 * What is kept is what helps most with an image: the controlled vocabulary for
 * attributes that ARE visible - sleeve, neck, closure, leg shape, shoe type - plus
 * the schema and the JSON-only instruction (MISTAKES.md #4).
 */
const ENRICH_PHOTO_SYSTEM = `You are a fashion metadata extractor. Describe the garment in the image(s).
Return ONLY valid JSON matching the schema exactly. No markdown. No explanation. No extra keys.

Rules:
- Describe only what is visible. Use null rather than guessing.
- color: the colours shown, most prominent first. Be specific - "Navy Blue" not "blue", "Off White" not "white".
- pattern: Solid, Striped, Checked, Printed, Floral, Abstract, Camouflage, Colourblock, Graphic.
- fit: Slim Fit, Regular Fit, Relaxed Fit, Oversized, Skinny, Tapered.
- material: only if the weave or texture makes it obvious (denim, leather, knit, linen).
- size / care: almost never visible in a photo - null unless a label is legible.
- style_tags: name every visible construction detail, using these words:
    TOPS & OUTERWEAR: sleeve (Full Sleeve, Half Sleeve, Short Sleeve, Sleeveless), neck or collar (Round Neck, V-Neck, Polo Collar, Crew Neck, Turtleneck, Spread Collar, Button-Down Collar, Hooded, Mandarin Collar), closure (Button-Down, Zip, Pullover), pockets, hood, lining
    BOTTOMS: rise (High Rise, Mid Rise, Low Rise), leg (Skinny, Slim, Straight, Regular, Tapered, Flare, Wide Leg, Bootcut, Jogger), closure (Zip Fly, Button Fly, Drawstring, Elastic Waist), pockets, hem
    FOOTWEAR: type (Sneaker, Running Shoe, Loafer, Derby, Oxford, Boot, Ankle Boot, Sandal, Slipper, Flip Flop), closure (Lace-Up, Slip-On, Velcro, Zip, Buckle), sole, toe shape
- season: infer from the garment itself, not just fabric - tees/shorts/sandals -> summer; coats/knitwear/boots -> winter; shirts/jeans/trainers -> all-season.
- occasion_tags: activewear -> gym; tailored or office -> work; going-out -> party/date; everyday -> casual.

Schema: {
  name: string,
  brand: string | null,
  color: string[],
  pattern: string | null,
  material: string | null,
  fit: string | null,
  size: string | null,
  category: "tops" | "bottoms" | "footwear" | "outerwear" | "accessories",
  style_tags: string[],
  season: ("summer" | "winter" | "monsoon" | "all-season")[],
  occasion_tags: ("work" | "casual" | "formal" | "gym" | "party" | "date" | "travel")[],
  care: string | null
}`

export async function enrichFromText(text: string): Promise<Partial<Item> | null> {
  if (isDemo()) {
    lastFailure = 'unknown'
    return demoEnrich(text)
  }
  const raw = await groqChat(TEXT_MODEL, [
    { role: 'system', content: ENRICH_SYSTEM },
    { role: 'user', content: text },
  ], true)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export async function enrichFromPhoto(imageUrls: string | string[]): Promise<Partial<Item> | null> {
  if (isDemo()) {
    lastFailure = 'demo'
    return null
  }
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls]
  const raw = await groqChat(VISION_MODEL, [
    {
      role: 'user',
      content: [
        ...urls.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
        { type: 'text', text: `Extract clothing metadata from the image(s). Combine information across all of them into one item.

${ENRICH_PHOTO_SYSTEM}` },
      ],
    },
  ], true)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export async function generateSuggestion(
  candidates: Pick<Outfit, 'id' | 'name' | 'items'>[],
  weather: WeatherSnapshot,
  occasion: Occasion | 'all'
): Promise<{ outfitId: string; reasoning: string } | null> {
  if (isDemo()) return demoSuggestion(candidates, weather)
  const outfitLines = candidates
    .map((o) => `ID: ${o.id} | Name: ${o.name} | Items: ${(o.items ?? []).map((i) => i.name).join(', ')}`)
    .join('\n')

  const raw = await groqChat(TEXT_MODEL, [
    {
      role: 'system',
      content: `You are a personal stylist AI. Pick the best outfit for today and explain why briefly.
Return ONLY JSON: { "outfitId": string, "reasoning": string }
reasoning must be max 15 words, casual tone, no markdown.`,
    },
    {
      role: 'user',
      content: `Today: ${occasion} occasion, ${weather.temp}°C, ${weather.description}, ${weather.city}.
Candidate outfits:
${outfitLines}

Pick the best outfit for today. Consider weather and occasion.`,
    },
  ], true)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export async function analyzeCompatibility(
  candidate: Partial<Item>,
  userItems: Item[]
): Promise<AdvisorAnalysis | null> {
  if (isDemo()) return demoAnalyze(candidate, userItems.slice(0, ADVISOR_POOL))
  // The screen says "N of your M items", so the model must see the same M it is counted against.
  const pool = userItems.slice(0, ADVISOR_POOL)
  const itemLines = pool
    .map((i) => `ID:${i.id} | ${i.name} | ${i.brand ?? ''} | ${i.category} | colors:${i.color.join(',')} | occasions:${i.occasion_tags.join(',')}`)
    .join('\n')

  const raw = await groqChat(TEXT_MODEL, [
    {
      role: 'system',
      content: `You are a wardrobe compatibility analyst. Decide whether a new item is worth buying.
Return ONLY JSON matching this schema exactly. No markdown. No extra fields.
{
  "pairCount": number,        // how many wardrobe items it pairs well with: 0 to the number listed
  "redundancyScore": number,  // integer 0-100. 0 = nothing like it in the wardrobe, 100 = an exact duplicate
  "gapFillScore": number,     // integer 0-100. 100 = fills a clear gap, 0 = fills none
  "outfitUnlocks": number,    // estimated number of new outfits it makes possible
  "verdict": "strong-buy" | "consider" | "already-own-this" | "skip",
  "pairedItemIds": string[],  // ids of the wardrobe items it pairs with. Only ids from the list
  "reasoning": string         // at most 25 words, plain language, second person: the main reason for the verdict
}
The scores, the verdict and the reasoning must agree with each other. pairCount must equal the length of pairedItemIds.`,
    },
    {
      role: 'user',
      content: `Candidate item to buy:
${JSON.stringify(candidate)}

Current wardrobe (${pool.length} items):
${itemLines}

Consider colour, style, occasion overlap and redundancy.`,
    },
  ], true)
  if (!raw) return null
  try {
    return tidyAnalysis(JSON.parse(raw), new Set(pool.map((i) => i.id)))
  } catch {
    return null
  }
}

/** The most wardrobe items the Advisor sends, so a large wardrobe cannot blow up the prompt. */
export const ADVISOR_POOL = 60

/**
 * Guarantees enforced in code, not left to the model: scores are whole numbers from 0
 * to 100 (a model that answers on a 0-1 scale is rescaled), paired ids are ones that
 * were actually sent, and the pair count matches them.
 */
function tidyAnalysis(a: AdvisorAnalysis, known: Set<string>): AdvisorAnalysis | null {
  if (!a || typeof a.verdict !== 'string') return null
  const score = (n: unknown) => {
    const v = Number(n)
    if (!Number.isFinite(v)) return 0
    return Math.round(Math.min(100, Math.max(0, v > 0 && v < 1 ? v * 100 : v)))
  }
  const pairedItemIds = Array.isArray(a.pairedItemIds) ? a.pairedItemIds.filter((id) => known.has(id)) : []
  return {
    ...a,
    pairedItemIds,
    pairCount: pairedItemIds.length,
    redundancyScore: score(a.redundancyScore),
    gapFillScore: score(a.gapFillScore),
    outfitUnlocks: Math.max(0, Math.round(Number(a.outfitUnlocks) || 0)),
    reasoning: typeof a.reasoning === 'string' ? a.reasoning.trim() : '',
  }
}

const COMPOSE_SYSTEM = `You are a personal stylist. Compose ONE outfit from the wardrobe given.

Rules:
- Use exactly one "tops", one "bottoms" and one "footwear" item, whenever the wardrobe contains that category.
- Optionally add at most one "outerwear" and at most one "accessories".
- Only use ids that appear in the wardrobe list. Never invent an id.
- Prefer items with a low worn count so neglected pieces get used.
- The outfit must suit the stated occasion and weather.

Return ONLY the JSON. No markdown. No explanation. No extra fields.
{ "itemIds": string[], "name": string, "reasoning": string }
name: 2-4 words, no quotes.
reasoning: max 15 words, casual tone, explains why these pieces work together.`

/** Keeps the prompt bounded on large wardrobes: occasion matches first, then least-worn. */
const COMPOSE_POOL_LIMIT = 60

export async function composeOutfit(
  items: Item[],
  occasions: Occasion[],
  weather: WeatherSnapshot
): Promise<{ itemIds: string[]; name: string; reasoning: string } | null> {
  // Wash state is a hard rule, so enforce it here instead of asking the model to.
  if (isDemo()) return demoCompose(items, occasions, weather)
  const wearable = items.filter((i) => i.wash_state !== 'needs_wash')
  if (wearable.length < 2) return null

  const pool = [...wearable]
    .sort((a, b) => {
      const aMatch = a.occasion_tags.some((t) => occasions.includes(t)) ? 0 : 1
      const bMatch = b.occasion_tags.some((t) => occasions.includes(t)) ? 0 : 1
      return aMatch - bMatch || a.wear_count - b.wear_count
    })
    .slice(0, COMPOSE_POOL_LIMIT)

  const itemLines = pool
    .map(
      (i) =>
        `${i.id} | ${i.name} | ${i.category} | colors:${i.color.join('/') || '-'} | occasions:${
          i.occasion_tags.join('/') || '-'
        } | worn:${i.wear_count}`
    )
    .join('\n')

  const raw = await groqChat(TEXT_MODEL, [
    { role: 'system', content: COMPOSE_SYSTEM },
    {
      role: 'user',
      content: `Occasion: ${occasions.join(', ')}.
Weather: ${weather.temp}°C, ${weather.description}, ${weather.city}.

Wardrobe:
${itemLines}

Compose one outfit.`,
    },
  ], true)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as { itemIds?: unknown; name?: unknown; reasoning?: unknown }
    // Validate ids against the real pool - a hallucinated id must never reach the composer.
    const known = new Set(pool.map((i) => i.id))
    const itemIds = Array.isArray(parsed.itemIds)
      ? parsed.itemIds.filter((id): id is string => typeof id === 'string' && known.has(id))
      : []
    // handleSave requires at least 2 items, so anything less is not a usable outfit.
    if (itemIds.length < 2) return null

    const name = typeof parsed.name === 'string' ? parsed.name.trim().slice(0, 60) : ''
    return {
      itemIds,
      name: name || 'New outfit',
      reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning.trim() : '',
    }
  } catch {
    return null
  }
}
