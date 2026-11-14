# Features — Worn

## Must Have (Phase 1–5)

### 1. Smart Catalog — Item Ingestion
Three entry modes, all produce a structured Item object.

**Link mode:**
- User pastes any product URL (Amazon, Myntra, Zara, Uniqlo, etc.)
- `scraper.ts` calls Jina reader: `https://r.jina.ai/{url}` → returns markdown
- `groq.ts:enrichFromText(markdown)` extracts: name, brand, color, material, category, style_tags, occasion_tags, season, care, image_url
- User sees pre-populated form, can edit any field
- "Save" → `data/items.ts:createItem()`

**Photo mode:**
- User uploads image or takes photo
- Image compressed client-side to <1MB (use browser-image-compression)
- Uploaded to R2 via the Worker → private `/api/images/…` URL; Groq gets the photo inline as a data URL
- `groq.ts:enrichFromPhoto(imageUrl)` → same structured output
- Same confirm-and-save flow

**By hand:**
- The form opens empty: photo, name, brand, size, category
- "Fill in the rest from the name" → `groq.ts:enrichFromText(name)`. What the owner
  already typed wins over the AI's guess; a failure says why (`groqFailureMessage()`)

**Shared:**
- All three modes end in the same form ("Check the details"). Name, brand, size,
  category and photo can be corrected there; the AI's other fields show as rows
- Save is disabled until there is a name and a category, and says which is missing
- A failed photo read keeps the uploaded photo and hands over to the form
- An item with no photo is shown as a swatch of its own colour (`lib/swatch.ts`)
- On save: item added, navigate to ItemDetail

---

### 2. Outfit Builder
- Select items from catalog (filterable by category)
- Name the outfit (serif input on a ruled line)
- Tag with occasion(s)
- **Suggest an outfit** — AI composes an outfit from your wardrobe for the selected
  occasion(s) and pre-fills the composer (name + items + one-line reasoning).
  Disabled until an occasion is picked. Skips items in the wash. Nothing is saved
  until you press Save. See `groq.ts:composeOutfit`.
- The save bar says what is still missing (2 items, a name) instead of failing on tap
- Save → new outfit row + navigate to OutfitDetail
- Edit existing outfits from OutfitDetail screen

---

### 3. Wear Log + Wash State
- Home screen suggestion card: "Wearing this" → logs wear event
  - Sets outfit.last_worn_at, outfit.wear_count++
  - Sets each item.wear_count++
  - Sets each item.wash_state = 'worn' (if was 'clean')
  - Creates wear_log row
- ItemDetail segmented control: manually set Clean / Worn / Needs Wash
- Wash state shows everywhere an item appears: the laundry tub symbol and a word; only Needs wash is red
- Items with wash_state = 'needs_wash' are excluded from suggestions

---

### 4. Daily Suggestion Engine
Runs on app open (Home screen). Logic in `useSuggestion` hook.

**Step 1 — Candidate pool:**
- Fetch all outfits where all item_ids have wash_state != 'needs_wash'

**Step 2 — Recency filter:**
- Deprioritize outfits where last_worn_at < 7 days ago
- Sort remaining by last_worn_at ASC (least recently worn first)

**Step 3 — Context filter:**
- Apply active occasion filter (from Zustand store)
- Apply weather filter: if temp > 30°C, deprioritize outerwear-heavy outfits

**Step 4 — AI reasoning:**
- Top 5 candidate outfits → `groq.ts:generateSuggestion(candidates, weather, occasion)`
- Returns: chosen outfit + 1-2 sentence reasoning string

**Step 5 — Display:**
- Lead photo, outfit name, the reasoning as plain text, two actions, then the pieces
- "Another" → asks for a fresh pick
- Once an outfit is logged today, Home shows "You're wearing this today" for it instead
  of suggesting again; "Pick something else" asks for a new pick
- Empty states name the real reason (no items, no outfits, everything in the wash,
  nothing for this occasion, or the pick failed) and offer the one way forward
- Result cached in Zustand for session (don't re-run on every render)

---

### 5. Pre-Purchase Advisor
Flow in Advisor screen.

**Input:** URL or photo → same enrichment pipeline as Add Item
**Output:** AdvisorAnalysis object via `groq.ts:analyzeCompatibility()`

**Analysis logic (AI prompt):**
Given candidate item + user's full item catalog:
1. Pair count: how many existing items complement this (color theory + style coherence + occasion overlap)
2. Redundancy score: similarity to existing items in same category + color range
3. Gap fill score: does this fill a missing category/occasion/color in the wardrobe
4. Outfit unlocks: estimate new outfit combinations possible
5. Verdict: strong-buy | consider | already-own-this | skip

**Result card shows:**
- The verdict as the heading, beside the item's photo, then the AI's reason (25 words at most)
- 3 score bars (pairs with, overlap, fills a gap) and the number of new outfits
- "Goes with" horizontal scroll (pairedItemIds → item photos)
- Two actions: Save to wishlist (once; it then reads "On your wishlist") / I bought it (→ creates the item)
- `groq.ts:tidyAnalysis` enforces the numbers in code: scores are 0-100, paired ids are
  ones that were sent, and the pair count matches them

---

## Should Have (Phase 4–5)

### Occasion + Weather Filtering
- Occasion filter (joined tabs) on Home screen (All / Work / Casual / Formal / Gym)
- Persisted in Zustand store per session
- Weather: fetched once per day via Open-Meteo, cached in localStorage
  - `weather.ts`: `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,weathercode`
  - Chennai default coords: lat=12.9716, lon=80.2209
  - Cache key: `worn_weather_{date}` in localStorage

### Outfit Rating + Skip Tracking — built
- Star rating (1-5) is asked for on the **next app open**, not 30s after tapping
  "Wearing this". Thirty seconds in you have picked an outfit but not worn it, so
  the answer would measure the pick rather than the day.
- `getPendingRating` (`lib/data/wearlog.ts`) returns the most recent wear_log
  that is unrated, not skipped, and worn between **4 and 48 hours ago**. The lower
  bound stops it asking about a pick from minutes ago; the upper bound keeps the
  memory fresh and lets a wear survive until the next morning.
- `RatingPrompt` renders above the suggestion card on Home and returns null when
  nothing is pending. Dismissals are kept in localStorage (`worn_rating_dismissed`,
  last 20 ids) — declining is not a signal worth storing.
- Skip = implicit negative signal (stored in wear_log.skipped)
- This is what finally populates the ★ tile on OutfitDetail, which could never
  show anything but — while nothing wrote a rating.
- Future: use rating + skip signals to reorder suggestion candidates

### Wishlist State Machine — built
- Wishlist screen at `/wishlist`, reached from the Advisor header (not in BottomNav)
- States: Considering → Bought (auto-add to catalog) | Skipped
- "I bought it" calls `convertToBought`, which creates the Item and navigates to it
- "Skip" calls `updateWishlistStatus` — that function existed from the start but had
  no caller until this screen, so wishlist rows were write-only
- Advisor's own save paths invalidate the `['wishlist', userId]` query, otherwise the
  count in its header goes stale
- `wishlist.skip_reason` exists in the schema but is unused; asking why you skipped
  is a separate feature

---

## Later (Phase 6+)

### Wardrobe Health Dashboard — built
`/health`, reached from a button in the Wardrobe header. BottomNav stays at four
tabs; a fifth is too tight at 390px.

Rules live in `lib/wardrobeHealth.ts` as one pure function, `buildHealthReport`,
so they can be tested directly instead of through a rendered screen. `now` is a
parameter for the same reason.

- **Needs washing**: `wash_state === 'needs_wash'`
- **Never worn**: `wear_count === 0` AND owned longer than 30 days. The age gate
  matters — something bought last week has not had a fair chance to be worn.
- **Overused**: more than 10 wears in 30 days, counted by tallying `item_ids`
  across `wear_logs`. Not `item.wear_count`, which is a lifetime total and cannot
  answer a windowed question. Skipped logs do not count.
- **Gaps**: for each occasion the wardrobe actually uses (one appearing on at
  least one item), check there is at least one `tops`, `bottoms` and `footwear`
  tagged with it. Plus a wardrobe-wide check for zero outerwear. Occasions you
  never dress for are deliberately not reported — telling someone with no
  gym-tagged items that they lack gym shoes is noise, not a finding.
  FEATURES.md originally said only "no footwear for formal, no outerwear, etc.";
  this is the concrete rule chosen for it.

Uses `getWearLogsSince` rather than `getWearLogs`, which is capped at 20 rows for
an outfit's history panel and far too few to count across a wardrobe.

A wardrobe with nothing wrong says so, rather than showing four empty cards.

### Calendar-Aware Suggestions
- Google Calendar integration (OAuth)
- Pull today's events → infer occasion type
- Feed into suggestion engine context

### Push Notifications
- Daily morning notification at user-set time
- "Your outfit for today is ready →"
- Web Push API via a Worker Cron Trigger

---

## Out of Scope (never build these)
- Social features / sharing outfits with others
- E-commerce / affiliate links
- Subscription tiers / payments
- Desktop-first layout
- Barcode scanning
