import { TEXT_MODEL, VISION_MODEL } from './models'
import type { Item, AdvisorAnalysis, Outfit, WeatherSnapshot, Occasion } from '@/types'

const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions'

function headers() {
  return {
    'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
    'Content-Type': 'application/json',
  }
}

async function groqChat(model: string, messages: unknown[], jsonMode = false): Promise<string | null> {
  const body = JSON.stringify({
    model,
    messages,
    max_tokens: 2048,
    ...(jsonMode && { response_format: { type: 'json_object' } }),
  })

  try {
    const res = await fetch(GROQ_BASE, { method: 'POST', headers: headers(), body })
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2000))
      const retry = await fetch(GROQ_BASE, { method: 'POST', headers: headers(), body })
      if (!retry.ok) return null
      const d = await retry.json()
      return d.choices?.[0]?.message?.content ?? null
    }
    if (!res.ok) return null
    const d = await res.json()
    return d.choices?.[0]?.message?.content ?? null
  } catch {
    return null
  }
}

const ENRICH_SYSTEM = `You are a fashion metadata extractor. Given e-commerce product page text, extract ALL structured style and product data exhaustively.
Return ONLY valid JSON matching the schema exactly. No markdown. No explanation. No extra keys.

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

export async function enrichFromText(text: string): Promise<Partial<Item> | null> {
  const raw = await groqChat(TEXT_MODEL, [
    { role: 'system', content: ENRICH_SYSTEM },
    { role: 'user', content: text },
  ], true)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export async function enrichFromPhoto(imageUrls: string | string[]): Promise<Partial<Item> | null> {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls]
  const raw = await groqChat(VISION_MODEL, [
    {
      role: 'user',
      content: [
        ...urls.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
        { type: 'text', text: `Extract clothing metadata from all provided images — combine info across all of them. Return only the JSON schema.\n\n${ENRICH_SYSTEM}` },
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
  const itemLines = userItems.slice(0, 25)
    .map((i) => `ID:${i.id} | ${i.name} | ${i.brand ?? ''} | ${i.category} | colors:${i.color.join(',')} | occasions:${i.occasion_tags.join(',')}`)
    .join('\n')

  const raw = await groqChat(TEXT_MODEL, [
    {
      role: 'system',
      content: `You are a wardrobe compatibility analyst. Analyze whether a new item is worth buying.
Return ONLY JSON matching this schema exactly:
{
  "pairCount": number,
  "redundancyScore": number,
  "gapFillScore": number,
  "outfitUnlocks": number,
  "verdict": "strong-buy" | "consider" | "already-own-this" | "skip",
  "pairedItemIds": string[],
  "reasoning": string
}`,
    },
    {
      role: 'user',
      content: `Candidate item to buy:
${JSON.stringify(candidate)}

Current wardrobe (${userItems.length} items):
${itemLines}

Analyze compatibility. Consider: color theory, style coherence, occasion overlap, redundancy.`,
    },
  ], true)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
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
