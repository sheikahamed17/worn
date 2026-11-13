# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** the owner. One person, using Worn on their phone as an installed PWA.
- **Later:** possibly other people, each with their own wardrobe. Worn is single-user today, behind Cloudflare Access. How others would sign in is undecided, and the current sign-in stays as it is until then.

## Product Purpose

Worn remembers a wardrobe so its owner doesn't have to: what they own, what they wore and when, what needs washing, and whether a new purchase earns its place. It does four jobs, and they are peers:

1. **Daily outfit decision.** Home suggests an outfit that is clean, suits the weather and occasion, and hasn't been worn recently, with a short reason. "Wearing this" logs the wear.
2. **Knowing what I own.** Items come in from a product link, a photo, or by hand. AI fills in the structured details and the owner confirms them before saving.
3. **Wear and wash tracking.** Every wear updates counts and wash state. Items marked *Needs wash* drop out of suggestions. Wardrobe health surfaces what needs washing, what's never worn, what's overused, and gaps.
4. **Smarter buying.** "Should I buy this?" checks a candidate item against the wardrobe for pairings, redundancy and gap fill, and gives a verdict. The wishlist tracks it from *Considering* to *Bought* or *Skipped*.

Success means the owner gets dressed faster, wears more of what they already own, and stops buying near-duplicates.

## Positioning

Every suggestion and verdict reasons over the owner's actual catalog and wear history, not generic style advice. Pasting a product link or taking a photo is enough to catalog an item. Worn is a personal tool with nothing to sell: no shop, no affiliate links, no feed.

## Operating Context

- **Device:** a phone, with a 390px-wide layout as the base.
- **When it's used** (confirmed):
  - mornings while getting dressed, in a hurry, phone in hand;
  - while shopping online, pasting a link copied from a shop's app or site;
  - after buying or unpacking, adding new items from a link or photo;
  - occasional sit-down reviews of wardrobe health, outfits and the wishlist.
- **Shops** the owner imports from: Amazon India, Myntra, AJIO, Flipkart, Zara, Uniqlo. Some block automated reading, so link import can fail and the Manual tab is the fallback.
- **Weather** comes from Open-Meteo, defaulting to Chennai, where temperatures above 30°C are common. The owner can override it by hand.
- **Occasions:** Work, Casual, Formal, Gym.
- **Rating:** after a wear, Worn asks for a 1–5 rating on the next app open, between 4 and 48 hours later.

## Capabilities and Constraints

- **Terminology:**
  - Item, Outfit, Wear log, Occasion, Wardrobe health.
  - Wash state: *Clean* / *Worn* / *Needs wash*.
  - Wishlist states: *Considering* / *Bought* / *Skipped*.
  - Advisor verdicts: *strong-buy* / *consider* / *already-own-this* / *skip*.
- **Mobile-first at 390px.** Never break the mobile layout for desktop. The bottom nav stays at four tabs; extra screens (Wishlist, Wardrobe health) are reached from screen headers.
- **AI assists and never blocks.** Groq's free tier allows about two photo enrichments a minute, and Groq retires models on short notice. Every AI step has a manual path, and an AI failure has to read as recoverable.
- **Sign-in:** Cloudflare Access is the current sign-in, and the owner chose to keep it (November 2026).
- **Out of scope, never to be built:** social features or sharing outfits, e-commerce or affiliate links, subscriptions or payments, a desktop-first layout, barcode scanning.
- **Planned, not built:**
  - calendar-aware suggestions (spec: `docs/superpowers/specs/2026-09-25-calendar-aware-suggestions-design.md`);
  - a morning push notification.

## Brand Commitments

- **Name:** Worn.
- **Tagline:** *Your wardrobe, remembered.*
- **Voice, as seen in the current copy:** plain, calm, second person and short. It says why rather than scolding, e.g. "These are excluded from outfit suggestions until they are clean."
- **Visual identity:** recorded in `DESIGN.md`.

## Evidence on Hand

- **No usage evidence:** no users besides the owner, and no testimonials, metrics or reviews. Don't fabricate any.
- **Data:** production data started fresh in November 2026, after the move to Cloudflare.
- **Assets:** app icons in `public/icons/`.

## Product Principles

1. **Four peers, none buried.** Home serves the morning pick, but cataloguing, the buying check and review stay one tap away.
2. **Answer in the moment.** The morning pick and the shopping check happen in a hurry and one-handed, so each must answer in seconds.
3. **The wardrobe is the source of truth.** Suggestions and verdicts come from what the owner actually owns and wears, and they say why.
4. **AI helps, the owner decides.** AI pre-fills and recommends; nothing is saved without confirmation, and every AI step can be done by hand.
5. **Personal now, open later.** Build for one owner without hard-coding assumptions that would stop other people from having their own wardrobe later.
