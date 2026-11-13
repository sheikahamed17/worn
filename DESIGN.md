---
name: Worn
description: Your wardrobe, remembered.
colors:
  bg: "#0D0D0D"
  surface: "#161616"
  surface2: "#1E1E1E"
  border: "#2A2A2A"
  text1: "#F0EBE0"
  text2: "#8B8681"
  accent: "#C9A96E"
  accent-bg: "#C9A96E1A"
  accent-border: "#C9A96E33"
  success: "#4CAF82"
  success-bg: "#4CAF821A"
  success-border: "#4CAF8233"
  warning: "#E8A030"
  warning-bg: "#E8A0301A"
  warning-border: "#E8A03033"
  danger: "#E05C5C"
  danger-bg: "#E05C5C1A"
  danger-border: "#E05C5C33"
typography:
  display:
    fontFamily: "Cormorant Garamond, serif"
    fontSize: "48px"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Cormorant Garamond, serif"
    fontSize: "26px"
    fontWeight: 300
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Cormorant Garamond, serif"
    fontSize: "18px"
    fontWeight: 300
    lineHeight: 1.25
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    letterSpacing: "0.08em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  card: "20px"
  sheet: "24px"
  pill: "9999px"
spacing:
  tight: "6px"
  sm: "8px"
  md: "12px"
  input-x: "16px"
  card: "18px"
  gutter: "20px"
  nav-clearance: "72px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.bg}"
    rounded: "{rounded.lg}"
    height: "52px"
    width: "100%"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text1}"
    rounded: "{rounded.lg}"
    height: "52px"
    width: "100%"
  button-compact:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.bg}"
    rounded: "{rounded.lg}"
    height: "44px"
  button-compact-secondary:
    backgroundColor: "{colors.surface2}"
    textColor: "{colors.text2}"
    rounded: "{rounded.lg}"
    height: "44px"
  button-destructive:
    backgroundColor: "{colors.danger-bg}"
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
    height: "44px"
  input:
    backgroundColor: "{colors.surface2}"
    textColor: "{colors.text1}"
    rounded: "{rounded.lg}"
    padding: "14px 16px"
  chip:
    backgroundColor: "{colors.surface2}"
    textColor: "{colors.text2}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  chip-active:
    backgroundColor: "{colors.accent-bg}"
    textColor: "{colors.accent}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  badge-clean:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.success}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  badge-worn:
    backgroundColor: "{colors.warning-bg}"
    textColor: "{colors.warning}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  badge-needs-wash:
    backgroundColor: "{colors.danger-bg}"
    textColor: "{colors.danger}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "18px"
  item-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
  segmented:
    backgroundColor: "{colors.surface2}"
    rounded: "{rounded.lg}"
    padding: "4px"
  segmented-active:
    backgroundColor: "{colors.accent-bg}"
    textColor: "{colors.accent}"
    rounded: "{rounded.sm}"
    height: "40px"
  bottom-nav:
    backgroundColor: "{colors.bg}"
    height: "72px"
  bottom-sheet:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.sheet}"
    padding: "12px 20px 32px"
---

# Design System: Worn

## Overview

**Creative North Star: "The Quiet Atelier"**

Worn is a tailor's workroom after hours. The room is dark and still; the cloth is laid out in layers of charcoal; the only light is warm, and a single thread of gold runs through the work. Every screen should feel like that room: precise, unhurried, and lit just enough to do the job. The owner opens it half-dressed in the morning and in a shop's checkout queue, so the calm is functional, not decorative: one clear action per moment, everything else stepping back.

The system is dark-only and flat. Depth comes from three close tones of near-black cloth separated by hairline seams, never from shadows. Type carries the editorial voice: a light, high-contrast serif names things (items, outfits, screens) and a small, sturdy sans does the work (labels, metadata, buttons). Champagne Gold is reserved for the places the owner acts or the place they are; the three status colours speak only about laundry and verdicts.

Components are tailored and quiet. Edges are gently rounded, borders are a single pixel of Seam Gray, active states are a gold tint rather than a gold fill, and press feedback is a small, firm shrink. Nothing glows except the floating round add buttons.

**Key Characteristics:**
- Dark-only: near-black page, two lifted surface tones, 1px seams.
- Linen Cream text on dark, never pure white.
- Light Cormorant Garamond for names and headings; DM Sans for everything functional.
- One accent, Champagne Gold, used where you act or where you are.
- Status colours (green, amber, red) carry wash state and verdicts only.
- Mobile-first at 390px with a 20px gutter; flat, bordered cards stacked on a calm rhythm.

## Colors

Warm neutrals on near-black, with one gold accent and a status trio that never decorates.

### Primary
- **Champagne Gold** (accent): primary buttons, the nav's Add button, active tab icon and label, active chips and segments (as text and edge on a tint), focus borders on inputs, and the hairline that marks AI reasoning. It is the colour of "do this" and "you are here".
- **Champagne Wash** (accent-bg, gold at 10%): the fill behind active chips, the selected segment and highlight boxes such as the Advisor's outfit-unlock note.
- **Champagne Edge** (accent-border, gold at 20%): the border that pairs with Champagne Wash.

### Neutral
- **Atelier Black** (bg): the page itself, the bottom nav and the desktop rail.
- **Charcoal Cloth** (surface): cards, the bottom sheet, unselected occasion filters.
- **Graphite Felt** (surface2): inputs, tag pills, the segmented control track, image placeholders and skeletons.
- **Seam Gray** (border): every divider and card edge, plus the empty track of score bars.
- **Linen Cream** (text1): headings, item names, primary text, ghost-button labels.
- **Warm Ash** (text2): metadata, section labels, inactive tabs, placeholders, secondary copy. It's tuned to clear 4.5:1 on all three cloth tones (4.6:1 on Graphite Felt, the lightest), so never fade it further with opacity.

### Status
- **Clean Green** (success, with success-bg and success-border): the *Clean* wash badge and strong scores.
- **Worn Amber** (warning, with its tint and edge): the *Worn* wash badge.
- **Wash Red** (danger, with its tint and edge): the *Needs wash* badge, weak scores, destructive actions.

### Named Rules
**The One Thread Rule.** Champagne Gold is the only accent. Solid gold is for the action you're meant to take; tinted gold (Wash + Edge + gold text) is for what's selected. Never use gold as decoration, a background wash or a heading colour.

**The Linen, Not White Rule.** Text is Linen Cream (text1) or Warm Ash (text2). Pure white (#FFFFFF) and Tailwind's stock palette (`red-500` and friends) don't belong in the UI.

**The Status Trio Rule.** Green, amber and red only ever mean something: wash state, score quality, or destruction. Each appears as a tint fill, a 20% edge and full-strength text, never as a solid block. Larger surfaces keep the same meanings: on Wardrobe health the wash queue is tinted red and items worn too often are tinted amber. The one illustrative exception is the small amber sun on Home's weather chip.

## Typography

**Display Font:** Cormorant Garamond (with serif)
**Body Font:** DM Sans (with sans-serif)

**Character:** A light, high-contrast serif gives names the feel of a garment label or a magazine caption; the plain, sturdy sans keeps every control legible at small sizes. Both load from Google Fonts at exactly the weights in use (Cormorant 300 only, DM Sans 400 and 500).

### Hierarchy
- **Display** (Cormorant 300, 48px, line-height 1, -0.02em): the Worn wordmark on the splash screen only.
- **Headline** (Cormorant 300, 26px, -0.01em): titles of the main tabs (Wardrobe, Outfits). Detail screens step down to 24px (Home's greeting, an item's name, "Should I buy this?"); task screens such as Add Item and Build Outfit use 20px.
- **Title** (Cormorant 300, 18–22px, line-height 1.25): card headings, suggestion outfit names, empty-state lines. Item names under thumbnails are the smallest serif use: 16px in the wardrobe grid, 14px in an outfit's item row. Nothing in Cormorant goes below 14px.
- **Body** (DM Sans 400, 13px, line-height 1.5): descriptions, helper text, metadata. 14px for inputs and denser reading; 12px for brand names and fine print.
- **Label** (DM Sans 500, 11px, 0.08em tracking, uppercase, Warm Ash): section labels above groups ("SELECTED ITEMS"-style). Badges use the same 11px medium without capitals; nav labels are 10px medium.
- **Buttons** (DM Sans 500): 15px on full-width buttons, 13–14px on compact ones.

### Named Rules
**The Light Serif Rule.** Cormorant is always weight 300. A heavier serif reads as a different, louder brand.

**The Serif Names, Sans Works Rule.** The serif is for nouns the owner cares about: the names of items, outfits and screens, and big numbers. Anything you tap, read as metadata or parse quickly is DM Sans.

**The AI Voice Rule.** AI reasoning is DM Sans italic, 13px, Warm Ash, set off by a 2px Champagne Gold rule on its left at 25% opacity. That treatment belongs to AI output and nothing else.

## Layout

The base is a 390px phone. Content sits on a 20px gutter (gutter), and full-bleed cards are inset by that same 20px with a 20px gap below each (mx-5 mb-5), so screens read as one calm column of stacked cloth. Inside cards the padding is 18px (card); inside inputs it's 14px by 16px.

Every scrolling screen leaves 72px at the bottom (nav-clearance) for the fixed bottom nav. Filters and paired-item rows scroll horizontally on a single line with the scrollbar hidden, rather than wrapping. The wardrobe grid is two columns of item cards on a phone.

Gaps come from a small ladder: 6px between tightly related bits (tight), 8px between chips and inline controls (sm), 12px between cards in a grid and between stacked groups (md).

At 1024px and wider, the bottom nav is replaced by a 240px left rail and content centres in a column up to 1280px, with the wardrobe grid widening to three columns (four from 1280px). Desktop is an adaptation of the phone layout, never the starting point.

## Elevation & Depth

Worn is flat. Depth is tonal: Atelier Black (page) → Charcoal Cloth (cards and sheets) → Graphite Felt (inputs and controls inside them), with a 1px Seam Gray border wherever two surfaces meet. Overlays darken what's behind them rather than lifting what's in front: the bottom sheet's backdrop is black at 60% with a light blur, and the round back and menu buttons on top of item photos are black at 60% with a medium blur.

### Shadow Vocabulary
- **Gold glow** (`box-shadow: 0 4px 20px #C9A96E40`, Tailwind `shadow-glow`): only under the floating round add buttons: the Add button in the bottom nav and the Outfits screen's 52px "New outfit" button. They're the only lit objects in the room.

### Named Rules
**The Flat Cloth Rule.** No drop shadows on cards, sheets, buttons or menus. If something needs to stand forward, move it one tone lighter and give it a seam.

## Shapes

Gently rounded rectangles throughout, with corners growing as the object grows:
- 8px (sm): selected segments, small 52px outfit thumbnails.
- 10px (md): 64–72px item thumbnails and the compact ghost buttons on the suggestion card.
- 12px (lg): buttons, inputs, the segmented-control track and tinted highlight boxes.
- 16px (xl): item cards in the wardrobe grid.
- 20px (card): full-width content cards on Home and Advisor.
- 24px (sheet): the top corners of the bottom sheet.
- Fully round (pill): tag pills, occasion filters, wash badges, the sheet's drag handle, the nav's Add button and the round photo-overlay buttons.

Borders are 1px; selected or emphasised thumbnails use 1.5px, solid gold when chosen and dashed Seam Gray for an empty "add photo" slot. Item photos are cropped to 3:4 portrait, like a garment on a hanger. An item's colour swatch is an 18px SVG circle with a Seam Gray edge, filled with the garment's own colour from its data (Linen Cream for off-white and cream). The colour goes in as an SVG `fill` attribute, because no token can know it in advance and inline styles are off-limits.

## Components

### Buttons
Tailored and quiet: flat, full-width on forms, with a small firm shrink when pressed.
- **Shape:** gently rounded (12px).
- **Primary:** Champagne Gold fill, Atelier Black label, DM Sans 500 15px, 52px tall, full width. Disabled drops to 50% opacity.
- **Ghost:** transparent with a 1px Seam Gray border and a Linen Cream label; otherwise identical to primary. It pairs with primary for the secondary choice.
- **Compact:** 44px tall, 13–14px label, used in pairs side by side (gold primary + Graphite Felt secondary with a Warm Ash label, or two ghosts on the suggestion card at 10px corners).
- **Destructive:** never a solid red fill. A delete's final button is a compact one in the Wash Red tint (danger-bg fill, danger-border edge, Wash Red label), paired with a ghost Cancel; menu rows that lead to it are plain Wash Red text with a trash icon.
- **Press:** scale to 0.97 (Framer Motion `whileTap`). There's no hover lift; colour changes are 150ms transitions.

### Chips
- **Style:** fully round, 1px border, DM Sans 500. Tag pills are 12px text at 4px × 12px padding on Graphite Felt; occasion filters are 12px text at 6px × 16px padding on Charcoal Cloth.
- **State:** unselected is a Seam Gray border with a Warm Ash label; selected is Champagne Wash fill, Champagne Gold border and gold text.

### Cards / Containers
- **Corner Style:** 20px for full-width content cards, 16px for grid item cards.
- **Background:** Charcoal Cloth, with Graphite Felt for placeholders inside.
- **Shadow Strategy:** none (see The Flat Cloth Rule).
- **Border:** 1px Seam Gray.
- **Internal Padding:** 18px on content cards (20px on the denser Advisor form card); 12px under the photo on item cards.

### Inputs / Fields
- **Style:** Graphite Felt fill, 1px Seam Gray border, 12px corners, 14px × 16px padding, DM Sans 14px in Linen Cream with a Warm Ash placeholder.
- **Focus:** the border turns Champagne Gold; there's no glow or ring. The caret is gold too.
- **Naming field:** outfit names use an underline-only field: Cormorant 300 at 20px, a Seam Gray bottom border, and text that brightens from Warm Ash to Linen Cream on focus.
- **Search:** the search field is borderless inside its container, DM Sans 13–14px.

### Navigation
- **Bottom nav (phone):** fixed, 72px tall, Atelier Black with a Seam Gray top seam. Tabs are a 22px outline icon (1.5px stroke) over a 10px DM Sans 500 label; active is Champagne Gold, inactive Warm Ash. The centre slot is the Add action: a 44px gold circle with the gold glow, rather than a tab.
- **Rail (desktop, 1024px and up):** a 240px Atelier Black column with a right seam, the Worn wordmark in Cormorant 300 at 26px at the top, and the same tabs as a vertical list.
- **Overlay buttons on photos:** 36px round, black at 60% with blur, Linen Cream glyph.
- **Floating add button:** the Outfits screen's "New outfit" is a 52px gold circle with the gold glow, sitting 88px from the bottom on a phone (above the nav) and 32px from the corner on desktop. Only a screen whose main action differs from the nav's Add gets one; a screen never repeats the nav's Add.

### Accessibility in the controls
- **Keyboard focus:** every focusable element gets a 1px Champagne Gold outline 2px out (`:focus-visible`), the same gold as the input focus border. Text selection uses Champagne Edge behind Linen Cream.
- **Touch targets:** small controls (header chips, the round photo and account buttons, the composer's remove badge) keep their look but grow their hit area to at least 44px with the `tap-target` utility (8px a side by default, more via `--tap-grow`). Chevron-only back buttons get the same effect from padding cancelled by a negative margin.
- **Names:** every icon-only button has an `aria-label` ("Back", "Item actions", "Outfit actions", "Add item", "New outfit", "Account"), and the current tab carries `aria-current="page"`.
- **Icons are drawn, not typed:** controls use SVG line icons (1.5–2px stroke). Glyphs survive only as text marks: ✓ ↺ ⚠ in wash state (⚠ with U+FE0E so iOS doesn't turn it into an emoji) and ★ for ratings.

### Wash Badge (signature)
The laundry state everywhere an item appears. A fully round pill with a tint fill, a 20% edge and full-strength text plus a small glyph: *Clean* in Clean Green (✓), *Worn* in Worn Amber (↺), *Needs wash* in Wash Red (⚠). DM Sans 500 at 11px with 2px × 10px padding, or 10px with 2px × 8px when small.

### Segmented Control
Used for setting wash state on an item. A Graphite Felt track with 12px corners and 4px padding; segments are 40px tall with 8px corners, DM Sans 500 13px. The active segment is Champagne Wash with a 30% gold border and gold text; inactive segments are bare Warm Ash text.

### Score Bar
The Advisor's measures. A 6px fully round Seam Gray track; the fill is Clean Green, Champagne Gold or Wash Red by score, and it grows from zero over 700ms ease-out when the result appears.

### Bottom Sheet
Charcoal Cloth with 24px top corners, padded 12px top, 20px sides and 32px bottom, with a 36 × 4px round Seam Gray handle. It springs up (stiffness 400, damping 40) over a black 60% blurred backdrop. Every sheet in the app (item and outfit actions, edit item, account, weather) uses this one component, so don't hand-roll another. Deleting an item or outfit asks once more inside the sheet itself, which swaps its menu for the confirmation; never a browser `confirm()`.

### Motion
Quiet and quick. Screens cross-fade in 150ms. Cards that arrive with data rise 8px as they fade in, and the wardrobe grid staggers them by 60ms. Sheets slide up from the bottom on a firm, well-damped spring (stiffness 400, damping 40). Nothing bounces, and nothing loops except loading skeletons.

## Do's and Don'ts

### Do:
- **Do** build every new surface from the three cloth tones (bg → surface → surface2) and 1px Seam Gray borders.
- **Do** keep one solid gold action per view (besides the nav's Add) and show selection with the gold tint (Champagne Wash + Edge + gold text).
- **Do** set names and headings in Cormorant Garamond at weight 300, and everything you tap or scan in DM Sans.
- **Do** label groups with the 11px, 500-weight, 0.08em-tracked uppercase label in Warm Ash.
- **Do** design at 390px first: a 20px gutter, 72px clearance for the bottom nav, single-line horizontal rails for filters.
- **Do** mark AI-written text with the italic Warm Ash reasoning block and its gold left rule.
- **Do** use 52px full-width buttons for a screen's main action and 44px compact pairs inside cards.

### Don't:
- **Don't** add drop shadows to cards, sheets or buttons; the gold glow belongs only to the floating round add buttons.
- **Don't** use pure white text or Tailwind's default colours (`text-white`, `red-500`) in the interface; use Linen Cream, Warm Ash and the status tokens.
- **Don't** use green, amber or red for decoration or as solid fills; they only mean wash state, score quality or destruction.
- **Don't** set Cormorant at weight 400 or heavier, and don't use it for buttons, labels or metadata.
- **Don't** introduce a light theme, gradients or new accent colours.
- **Don't** add a fifth tab to the bottom nav; reach new screens from a screen's header, the way Wishlist and Wardrobe health are.
- **Don't** start from desktop. The 1024px rail layout is an adaptation, and the phone layout must never be compromised for it.
