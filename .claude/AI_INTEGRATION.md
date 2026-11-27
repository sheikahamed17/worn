# AI Integration — Groq API

## Models

> **Groq decommissions models on short notice.** These IDs are the ones live in
> `src/lib/groq.ts` — that file is the source of truth, this doc follows it.
> If AI features start returning `404`, see MISTAKES.md #2 before debugging code.

- Text / JSON mode: `openai/gpt-oss-120b` — `enrichFromText`, `generateSuggestion`, `analyzeCompatibility`, `composeOutfit`
- Vision: `qwen/qwen3.8-27b` — `enrichFromPhoto` only

Retired (do not reuse): `qwen/qwen3.6-27b` (2026-09), `llama-3.3-70b-versatile` (2026-08-16),
`meta-llama/llama-4-scout-17b-16e-instruct` (2026-07-17), `llama-3.1-8b-instant`.

## Client Setup (`src/lib/groq.ts`)

The browser never holds the Groq key. `groqChat` posts to the Worker's `/api/groq`
(`worker/groq.ts`), which requires a signed-in user, only forwards models listed in
`src/lib/models.json`, caps `max_tokens`, and passes Groq's status, body and
`retry-after` straight back — except 401/403 (Groq refusing the key), which become 502
because the app reads any 401 as "sign in again".

```typescript
async function groqChat(model: string, messages: unknown[], jsonMode = false) {
  const res = await apiFetch('/api/groq', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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

Model: `qwen/qwen3.8-27b` (vision — must support `image_url` input)
JSON mode: true

```
System: (same schema and rules as enrichFromText)

User: [image content]
"Identify this clothing item and extract all metadata. Return only the JSON schema."
```

`imageUrl` is a `data:` URL from `fileToDataUrl()`, never a stored photo's URL: stored
photos sit behind Cloudflare Access at `/api/images/…`, which Groq cannot fetch
(MISTAKES.md #1). Images are compressed to ~0.8MB first; Qwen takes at most 3 per call.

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
  "pairCount": number,          // how many wardrobe items it pairs well with: 0 to the number listed
  "redundancyScore": number,    // integer 0-100: 0 = nothing like it, 100 = an exact duplicate
  "gapFillScore": number,       // integer 0-100: 100 = fills a clear gap, 0 = fills none
  "outfitUnlocks": number,      // estimated number of new outfits it makes possible
  "verdict": "strong-buy" | "consider" | "already-own-this" | "skip",
  "pairedItemIds": string[],    // ids of the wardrobe items it pairs with, only from the list
  "reasoning": string           // at most 25 words, plain language, second person
}
The scores, the verdict and the reasoning must agree. pairCount must equal the length of pairedItemIds.

User:
Candidate item to buy:
{JSON.stringify(candidate)}

Current wardrobe ({userItems.length} items):
{userItems.map(i => `ID:${i.id} | ${i.name} | ${i.brand} | ${i.category} | colors:${i.color.join(',')} | occasions:${i.occasion_tags.join(',')}`).join('\n')}

Consider colour, style, occasion overlap and redundancy.
```

Guarantees enforced in code (`tidyAnalysis`), not left to the model:
- Scores are whole numbers from 0 to 100; a model that answers on a 0-1 scale is rescaled.
- `pairedItemIds` keeps only ids that were sent, and `pairCount` is their count.
- The wardrobe is capped at `ADVISOR_POOL` (60) items, and the screen counts pairings out of that same number.

---

## Function: `composeOutfit(items, occasions, weather): Promise<{ itemIds, name, reasoning } | null>`

Model: `openai/gpt-oss-120b`
JSON mode: true

Powers the "Generate for me" button in Build Outfit. Composes ONE outfit from the
user's own wardrobe for a chosen occasion, then pre-fills the composer — nothing
is written to the database until the user presses Save.

```
System:
You are a personal stylist. Compose ONE outfit from the wardrobe given.

Rules:
- Use exactly one "tops", one "bottoms" and one "footwear" item, whenever the wardrobe contains that category.
- Optionally add at most one "outerwear" and at most one "accessories".
- Only use ids that appear in the wardrobe list. Never invent an id.
- Prefer items with a low worn count so neglected pieces get used.
- The outfit must suit the stated occasion and weather.

Return ONLY the JSON. No markdown. No explanation. No extra fields.
{ "itemIds": string[], "name": string, "reasoning": string }

User:
Occasion: {occasions}.
Weather: {temp}°C, {description}, {city}.

Wardrobe:
{id | name | category | colors:... | occasions:... | worn:N}

Compose one outfit.
```

Guarantees enforced in code, not left to the model:
- `wash_state === 'needs_wash'` items are filtered out **before** the prompt is built,
  so a dirty item can never be suggested even if the model asks for one.
- Returned ids are validated against the pool that was actually sent. Unknown ids are
  dropped; fewer than 2 survivors returns null, since `handleSave` needs 2 items.
- The pool is capped at 60 items, occasion matches first then least-worn, so a large
  wardrobe cannot blow up the prompt.

---

## Token Efficiency Rules
1. Never pass full Item objects to Groq — strip to essential fields only (id, name, brand, category, color, occasion_tags)
2. Cache enrichment results — never re-enrich the same URL twice (check wishlist table first)
3. Daily suggestion: only pass top 5 candidates, not full outfit catalog
4. Advisor analysis: pass items as compact strings, not JSON objects
5. Max 1024 tokens output for all functions above
6. All three text calls share `openai/gpt-oss-120b`. Only `enrichFromPhoto` needs a separate model, because it is the one call that sends an image — keep that split in mind when swapping IDs.

## Error Handling
- Groq rate limit (429): wait for Groq's `retry-after` (plus 15%) and retry once; give up at once if that wait would pass 15s (MISTAKES.md #10)
- Worn's own limit: the Worker allows 30 `/api/groq` + `/api/scrape` calls a minute per user (`AI_CALLS` binding, `aiLimited` in `worker/index.ts`) and answers 429 with `retry-after: 60`, which groqChat gives up on at once
- Every failure returns null, and `groqFailureMessage()` turns the reason into toast copy (rate limited, model gone, bad image, network, or "AI analysis failed")
- JSON parse fail: return null, no retry. `groqChat` resets the failure reason at the start of each call, so a parse failure never repeats an older call's reason
- Product links: `lib/linkReader.ts:readItemFromLink()` is the single path from a URL to item fields, for Add item and the Advisor alike. It returns why it failed: `blocked` (a walled shop: both suggest a photo), `unreadable` (Add item suggests Manual, the Advisor a photo) or `ai` (`groqFailureMessage()`)
- Network fail: show toast, let user save item without AI enrichment
- Never block the UX waiting for Groq — always show optimistic UI first
