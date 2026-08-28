# AI Integration — Groq API

## Models

> **Groq decommissions models on short notice.** These IDs are the ones live in
> `src/lib/groq.ts` — that file is the source of truth, this doc follows it.
> If AI features start returning `404`, see MISTAKES.md #2 before debugging code.

- Text / JSON mode: `openai/gpt-oss-120b` — `enrichFromText`, `generateSuggestion`, `analyzeCompatibility`
- Vision: `qwen/qwen3.6-27b` — `enrichFromPhoto` only

Retired (do not reuse): `llama-3.3-70b-versatile` (2026-08-16),
`meta-llama/llama-4-scout-17b-16e-instruct` (2026-07-17), `llama-3.1-8b-instant`.

## Client Setup (`src/lib/groq.ts`)

```typescript
const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions'
const headers = {
  'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
  'Content-Type': 'application/json',
}

async function groqChat(model: string, messages: unknown[], jsonMode = false) {
  const res = await fetch(GROQ_BASE, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages,
      max_tokens: 1024,
      ...(jsonMode && { response_format: { type: 'json_object' } }),
    }),
  })
  const data = await res.json()
  return data.choices[0].message.content
}
```

---

## Function: `enrichFromText(text: string): Promise<Partial<Item>>`

Model: `openai/gpt-oss-120b`
JSON mode: true

```
System:
You are a fashion metadata extractor. Given product text, extract structured clothing data.
Return ONLY valid JSON. No markdown. No explanation.

Schema: {
  name: string,
  brand: string | null,
  color: string[],         // e.g. ["off-white", "cream"]
  pattern: string | null,  // solid | stripes | checks | floral | graphic | plain
  material: string | null, // linen | cotton | denim | leather | polyester | wool | etc.
  fit: string | null,      // regular | slim | oversized | relaxed | tapered
  category: "tops" | "bottoms" | "footwear" | "outerwear" | "accessories",
  style_tags: string[],    // pick from: minimal | streetwear | smart-casual | formal | ethnic | sporty | preppy
  season: string[],        // pick from: summer | winter | monsoon | all-season
  occasion_tags: string[], // pick from: work | casual | formal | gym | party | date | travel
  care: string | null,     // machine-wash | hand-wash | dry-clean
  image_url: string | null // extract if present in text
}

User: {text}
```

---

## Function: `enrichFromPhoto(imageUrl: string): Promise<Partial<Item>>`

Model: `qwen/qwen3.6-27b` (vision — must support `image_url` input)
JSON mode: true

```
System: (same schema and rules as enrichFromText)

User: [image content]
"Identify this clothing item and extract all metadata. Return only the JSON schema."
```

Image passed as:
```typescript
messages: [{
  role: 'user',
  content: [
    { type: 'image_url', image_url: { url: imageUrl } },
    { type: 'text', text: 'Extract clothing metadata. Return only the JSON schema.' }
  ]
}]
```

---

## Function: `generateSuggestion(candidates, weather, occasion): Promise<{outfitId, reasoning}>`

Model: `openai/gpt-oss-120b`
JSON mode: true

```
System:
You are a personal stylist AI. Pick the best outfit for today and explain why briefly.
Return ONLY JSON: { "outfitId": string, "reasoning": string }
reasoning must be max 15 words, casual tone, no markdown.

User:
Today: {occasion} occasion, {weather.temp}°C, {weather.description}, {weather.city}.
Candidate outfits:
{candidates.map(o => `ID: ${o.id} | Name: ${o.name} | Items: ${o.items.map(i => i.name).join(', ')}`).join('\n')}

Pick the best outfit for today. Consider weather and occasion.
```

---

## Function: `analyzeCompatibility(candidate, userItems): Promise<AdvisorAnalysis>`

Model: `openai/gpt-oss-120b`
JSON mode: true

```
System:
You are a wardrobe compatibility analyst. Analyze whether a new item is worth buying.
Return ONLY JSON matching this schema exactly:
{
  "pairCount": number,          // how many existing items pair well (0 to userItems.length)
  "redundancyScore": number,    // 0-100: how redundant (0=unique, 100=exact duplicate)
  "gapFillScore": number,       // 0-100: how much it fills wardrobe gaps (100=fills critical gap)
  "outfitUnlocks": number,      // estimated new outfit combos this enables
  "verdict": "strong-buy" | "consider" | "already-own-this" | "skip",
  "pairedItemIds": string[],    // ids of existing items that pair well
  "reasoning": string           // max 20 words explaining verdict
}

User:
Candidate item to buy:
{JSON.stringify(candidate)}

Current wardrobe ({userItems.length} items):
{userItems.map(i => `ID:${i.id} | ${i.name} | ${i.brand} | ${i.category} | colors:${i.color.join(',')} | occasions:${i.occasion_tags.join(',')}`).join('\n')}

Analyze compatibility. Consider: color theory, style coherence, occasion overlap, redundancy.
```

---

## Token Efficiency Rules
1. Never pass full Item objects to Groq — strip to essential fields only (id, name, brand, category, color, occasion_tags)
2. Cache enrichment results — never re-enrich the same URL twice (check wishlist table first)
3. Daily suggestion: only pass top 5 candidates, not full outfit catalog
4. Advisor analysis: pass items as compact strings, not JSON objects
5. Max 1024 tokens output for all functions above
6. All three text calls share `openai/gpt-oss-120b`. Only `enrichFromPhoto` needs a separate model, because it is the one call that sends an image — keep that split in mind when swapping IDs.

## Error Handling
- Groq rate limit (429): retry once after 2s, then show "AI unavailable" toast
- JSON parse fail: retry once with stricter system prompt, then return null
- Network fail: show toast, let user save item without AI enrichment
- Never block the UX waiting for Groq — always show optimistic UI first
