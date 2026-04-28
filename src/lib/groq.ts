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
    max_tokens: 1024,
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

const ENRICH_SYSTEM = `You are a fashion metadata extractor. Given product text, extract structured clothing data.
Return ONLY valid JSON. No markdown. No explanation.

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
  season: string[],
  occasion_tags: string[],
  care: string | null,
  image_url: string | null
}`

export async function enrichFromText(text: string): Promise<Partial<Item> | null> {
  const raw = await groqChat('llama-3.1-8b-instant', [
    { role: 'system', content: ENRICH_SYSTEM },
    { role: 'user', content: text },
  ], true)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export async function enrichFromPhoto(imageUrl: string): Promise<Partial<Item> | null> {
  const raw = await groqChat('meta-llama/llama-4-scout-17b-16e-instruct', [
    {
      role: 'user',
      content: [
        { type: 'image_url', image_url: { url: imageUrl } },
        { type: 'text', text: `Extract clothing metadata. Return only the JSON schema.\n\n${ENRICH_SYSTEM}` },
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

  const raw = await groqChat('llama-3.3-70b-versatile', [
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

  const raw = await groqChat('llama-3.3-70b-versatile', [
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
